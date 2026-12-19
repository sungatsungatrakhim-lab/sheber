-- Админка по макету (PDF): статус «В работе» у жалоб и апелляций, сводка для главной, история своих действий.

alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports add constraint reports_status_check check (status = any (array['new','in_work','resolved']));
alter table public.reports add column if not exists taken_by text references public.profiles(id) on delete set null;

alter table public.appeals drop constraint if exists appeals_status_check;
alter table public.appeals add constraint appeals_status_check check (status = any (array['new','in_work','accepted','rejected']));
alter table public.appeals add column if not exists taken_by text references public.profiles(id) on delete set null;

-- Взять жалобу в работу
create or replace function public.admin_take_report(p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare me text := public.my_profile_id();
begin
  perform public.require_perm('reports');
  update reports set status = 'in_work', taken_by = me where id = p_id and status = 'new';
  if not found then raise exception 'not_found'; end if;
  insert into admin_log (admin_id, action, target_kind, target_id) values (me, 'report_take', 'report', p_id);
end $$;

-- Взять апелляцию в работу
create or replace function public.admin_take_appeal(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare me text := public.my_profile_id();
begin
  perform public.require_perm('violations');
  update appeals set status = 'in_work', taken_by = me where id = p_id and status = 'new';
  if not found then raise exception 'not_found'; end if;
  insert into admin_log (admin_id, action, target_kind, target_id) values (me, 'appeal_take', 'appeal', p_id::text);
end $$;

-- Решать можно и апелляцию «в работе»
do $$ begin
  execute replace(pg_get_functiondef('public.admin_resolve_appeal'::regproc),
    'where id = p_id and status = ''new'' returning', 'where id = p_id and status in (''new'',''in_work'') returning');
end $$;

-- Сводка для главной: итоги, рост за 30 дней, активность по дням, задачи
create or replace function public.admin_dashboard()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb; d30 timestamptz := now() - interval '30 days';
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select jsonb_build_object(
    'users', (select count(*) from profiles where user_id is not null),
    'users_prev', (select count(*) from profiles where user_id is not null and created_at < d30),
    'masters', (select count(*) from profiles where user_id is not null and account_type = 'master'),
    'masters_prev', (select count(*) from profiles where user_id is not null and account_type = 'master' and created_at < d30),
    'companies', (select count(*) from profiles where user_id is not null and account_type = 'company'),
    'companies_prev', (select count(*) from profiles where user_id is not null and account_type = 'company' and created_at < d30),
    'orders', (select count(*) from orders),
    'orders_prev', (select count(*) from orders where created_at < d30),
    'regs_30', (select count(*) from profiles where user_id is not null and created_at >= d30),
    'subs_active', (select count(*) from profiles where user_id is not null and account_type in ('master','company') and sub_until > now()),
    'revenue_month', 0,
    'in_work', (select count(*) from deals where status = 'accepted'),
    'reports_new', (select count(*) from reports where status = 'new'),
    'appeals_new', (select count(*) from appeals where status = 'new'),
    'support_new', (select count(*) from chats where kind = 'support' and coalesce(support_status, 'new') = 'new'),
    'pending_services', (select count(*) from services where status = 'pending'),
    'pending_orders', (select count(*) from orders where status = 'pending'),
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object('d', to_char(day, 'DD.MM'), 'n', n) order by day), '[]'::jsonb)
      from (
        select g.day::date as day,
          (select count(*) from profiles p where p.user_id is not null and p.created_at::date = g.day::date)
          + (select count(*) from orders o where o.created_at::date = g.day::date)
          + (select count(*) from services s where s.created_at::date = g.day::date)
          + (select count(*) from responses x where x.created_at::date = g.day::date) as n
        from generate_series(current_date - 29, current_date, interval '1 day') g(day)
      ) t
    )
  ) into r;
  return r;
end $$;

-- История своих действий (модератору журнал всех не нужен — только свои)
create or replace function public.my_actions(p_days int default 30)
returns table (id bigint, action text, target_kind text, target_id text, details text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query select l.id, l.action, l.target_kind, l.target_id, l.details, l.created_at
    from admin_log l where l.admin_id = public.my_profile_id() and l.created_at > now() - make_interval(days => least(greatest(p_days, 1), 366))
    order by l.created_at desc limit 300;
end $$;

revoke all on function public.admin_take_report(text), public.admin_take_appeal(bigint), public.admin_dashboard(), public.my_actions(int) from public, anon;
grant execute on function public.admin_take_report(text), public.admin_take_appeal(bigint), public.admin_dashboard(), public.my_actions(int) to authenticated;
