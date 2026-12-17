-- Роли сотрудников по ТЗ v3, раздел 14: Владелец / Администратор / Модератор,
-- индивидуальные права (RBAC), журнал действий.

alter table public.profiles
  add column if not exists staff_role text check (staff_role in ('owner','admin','moderator')),
  add column if not exists staff_perms text[] not null default '{}',
  add column if not exists staff_suspended boolean not null default false;

-- все нынешние админы становятся владельцами (потом владелец раздаёт роли сам)
update public.profiles set staff_role = 'owner' where is_admin and staff_role is null;

create or replace function public.all_perms()
returns text[] language sql immutable set search_path = public as $$
  select array['moderation','reports','users','block','violations','passwords','help','promo',
               'tariffs','constructor','stats','finance','audit','team']
$$;

-- Есть ли у текущего пользователя право p. Владелец — все права. Сервер (не пользователь) — все права.
create or replace function public.has_perm(p text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth.role(), 'postgres') not in ('anon','authenticated')
      or exists (select 1 from public.profiles
                  where user_id = auth.uid() and not staff_suspended
                    and (staff_role = 'owner' or (staff_role is not null and p = any(staff_perms))))
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth.role(), 'postgres') not in ('anon','authenticated')
      or exists (select 1 from public.profiles where user_id = auth.uid() and staff_role = 'owner' and not staff_suspended)
$$;

create or replace function public.require_perm(p text)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_perm(p) then raise exception 'no_permission'; end if;
end $$;

-- «Сотрудник» = любая активная роль. Видит закрытые для всех разделы (объявления на проверке и т. п.)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth.role(), 'postgres') not in ('anon','authenticated')
      or exists (select 1 from public.profiles where user_id = auth.uid() and staff_role is not null and not staff_suspended)
$$;

-- profiles.is_admin держим в согласии с ролью (по нему сайт показывает вход в админку)
create or replace function public.sync_staff()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.staff_role is null then
    new.staff_perms := '{}';
  elsif new.staff_role = 'owner' then
    new.staff_perms := public.all_perms();
  else
    new.staff_perms := array(select unnest(new.staff_perms) intersect select unnest(public.all_perms()));
  end if;
  new.is_admin := new.staff_role is not null and not new.staff_suspended;
  return new;
end $$;
drop trigger if exists profiles_staff_sync on public.profiles;
create trigger profiles_staff_sync before insert or update on public.profiles
  for each row execute function public.sync_staff();

-- Роль и права меняет только владелец (или сервер)
create or replace function public.protect_profile_fields()
returns trigger language plpgsql set search_path = public as $$
begin
  if not (public.is_admin() or public.is_system()) then
    new.user_id := old.user_id; new.is_admin := old.is_admin; new.blocked := old.blocked;
    new.verified := old.verified; new.rating := old.rating; new.reviews_count := old.reviews_count; new.completed := old.completed;
    new.account_type := old.account_type; new.sub_until := old.sub_until; new.sub_source := old.sub_source;
    new.guarantee_until := old.guarantee_until; new.guarantee_city := old.guarantee_city;
    new.blocked_until := old.blocked_until; new.block_reason := old.block_reason;
    new.pro_until := old.pro_until; new.pro_source := old.pro_source; new.price_list := old.price_list;
  end if;
  if not (public.is_owner() or public.is_system()) then
    new.staff_role := old.staff_role; new.staff_perms := old.staff_perms; new.staff_suspended := old.staff_suspended;
  end if;
  return new;
end $$;

-- Каждой админ-функции — своё право (проверка вставляется в начало функции)
do $$
declare
  m jsonb := '{
    "admin_moderate":"moderation","admin_moderate_offer":"moderation",
    "admin_resolve_report":"reports",
    "admin_users":"users","admin_user_uid":"users",
    "admin_set_user":"block","admin_apply_violation":"block",
    "admin_violations":"violations","admin_resolve_appeal":"violations","admin_revoke_violation":"violations",
    "admin_password_resets":"passwords","admin_reset_password":"passwords","admin_close_reset":"passwords",
    "admin_promos":"promo","admin_save_promo":"promo",
    "admin_grant_pro":"tariffs","admin_set_plan":"tariffs","admin_guarantees":"tariffs","admin_set_guarantee":"tariffs",
    "admin_set_city_settings":"tariffs","admin_reset_city_settings":"tariffs","admin_update_settings":"tariffs",
    "admin_set_config":"constructor","admin_revert_config":"constructor",
    "admin_stats":"stats"}';
  k text; f oid; def text;
begin
  for k in select jsonb_object_keys(m) loop
    for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.proname = k loop
      def := pg_get_functiondef(f);
      continue when def like '%require_perm(%';
      def := regexp_replace(def, '\mbegin\M', E'begin\n  perform public.require_perm(' || quote_literal(m->>k) || ');', 'i');
      execute def;
    end loop;
  end loop;
end $$;

-- Закрытые таблицы — по правам, а не «любой сотрудник»
drop policy if exists help_admin_ins on public.help_articles;
drop policy if exists help_admin_upd on public.help_articles;
drop policy if exists help_admin_del on public.help_articles;
create policy help_admin_ins on public.help_articles for insert to authenticated with check (public.has_perm('help'));
create policy help_admin_upd on public.help_articles for update to authenticated using (public.has_perm('help')) with check (public.has_perm('help'));
create policy help_admin_del on public.help_articles for delete to authenticated using (public.has_perm('help'));

drop policy if exists promo_admin on public.promo_codes;
create policy promo_admin on public.promo_codes for select to authenticated using (public.has_perm('promo'));
drop policy if exists site_config_history_admin on public.site_config_history;
create policy site_config_history_admin on public.site_config_history for select to authenticated using (public.has_perm('constructor'));
drop policy if exists "password_resets: только админ" on public.password_resets;
create policy "password_resets: только админ" on public.password_resets for select to authenticated using (public.has_perm('passwords'));
drop policy if exists "admin_log: только админ" on public.admin_log;
create policy "admin_log: только админ" on public.admin_log for select to authenticated using (public.has_perm('audit'));

drop policy if exists brand_admin_ins on storage.objects;
drop policy if exists brand_admin_upd on storage.objects;
drop policy if exists brand_admin_del on storage.objects;
create policy brand_admin_ins on storage.objects for insert to authenticated with check (bucket_id = 'brand' and public.has_perm('constructor'));
create policy brand_admin_upd on storage.objects for update to authenticated using (bucket_id = 'brand' and public.has_perm('constructor'));
create policy brand_admin_del on storage.objects for delete to authenticated using (bucket_id = 'brand' and public.has_perm('constructor'));

-- Журнал: правки центра помощи идут напрямую в таблицу — пишем их в журнал триггером
create or replace function public.log_help_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into admin_log (admin_id, action, target_kind, target_id, details)
  values (public.my_profile_id(), 'help_' || lower(tg_op), 'help', coalesce(new.id, old.id)::text,
          left(coalesce(new.question_ru, old.question_ru), 120));
  return coalesce(new, old);
end $$;
drop trigger if exists help_log on public.help_articles;
create trigger help_log after insert or update or delete on public.help_articles
  for each row execute function public.log_help_change();

-- ——— Мои права (для сайта: какие вкладки показать) ———
create or replace function public.my_staff()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('role', staff_role, 'perms', to_jsonb(staff_perms), 'suspended', staff_suspended)
    from profiles where user_id = auth.uid()
$$;

-- ——— Команда ———
create or replace function public.staff_list()
returns table (id text, name text, phone text, role text, perms text[], suspended boolean, since timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_perm('team');
  return query select p.id, p.name, p.phone, p.staff_role, p.staff_perms, p.staff_suspended, p.created_at
    from profiles p where p.staff_role is not null
   order by array_position(array['owner','admin','moderator'], p.staff_role), p.name;
end $$;

create or replace function public.staff_find(p_phone text)
returns table (id text, name text, account_type text, role text)
language plpgsql stable security definer set search_path = public as $$
declare digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if not public.is_owner() then raise exception 'no_permission'; end if;
  if length(digits) = 10 then digits := '7' || digits; end if;
  if length(digits) = 11 and left(digits, 1) = '8' then digits := '7' || substr(digits, 2); end if;
  return query select p.id, p.name, p.account_type, p.staff_role from profiles p
   where p.phone = digits and p.user_id is not null limit 1;
end $$;

-- Назначить роль / права / снять роль (p_role = null). Только владелец.
create or replace function public.staff_set(p_id text, p_role text, p_perms text[])
returns void language plpgsql security definer set search_path = public as $$
declare me text := public.my_profile_id(); old_role text;
begin
  if not public.is_owner() then raise exception 'no_permission'; end if;
  if p_role is not null and p_role not in ('owner','admin','moderator') then raise exception 'bad_role'; end if;
  select staff_role into old_role from profiles where id = p_id;
  if p_id = me and coalesce(p_role, '') <> 'owner'
     and (select count(*) from profiles where staff_role = 'owner' and not staff_suspended) <= 1 then
    raise exception 'last_owner';
  end if;
  perform set_config('sheber.system', 'on', true);
  update profiles set staff_role = p_role, staff_perms = coalesce(p_perms, '{}'),
         staff_suspended = case when p_role is null then false else staff_suspended end
   where id = p_id;
  insert into admin_log (admin_id, action, target_kind, target_id, details)
  values (me, case when p_role is null then 'staff_remove' else 'staff_set' end, 'user', p_id,
          coalesce(old_role, '—') || ' → ' || coalesce(p_role, '—') || ' · ' || array_to_string(coalesce(p_perms, '{}'), ','));
end $$;

-- Приостановить / вернуть доступ. Владелец — любого (кроме себя); администратор с правом «Команда» — только модератора,
-- и владельцы получают об этом уведомление (по ТЗ решение обсуждается с владельцем).
create or replace function public.staff_suspend(p_id text, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
declare me text := public.my_profile_id(); target_role text; target_name text;
begin
  select staff_role, name into target_role, target_name from profiles where id = p_id;
  if target_role is null then raise exception 'not_staff'; end if;
  if p_id = me then raise exception 'self'; end if;
  if not public.is_owner() then
    perform public.require_perm('team');
    if target_role <> 'moderator' then raise exception 'no_permission'; end if;
    insert into notifications (user_id, kind, params, link)
    select o.id, 'staff_suspended',
           jsonb_build_object('name', target_name, 'by', (select name from profiles where id = me), 'on', p_on),
           '/admin?tab=team'
      from profiles o where o.staff_role = 'owner' and not o.staff_suspended;
  end if;
  perform set_config('sheber.system', 'on', true);
  update profiles set staff_suspended = p_on where id = p_id;
  insert into admin_log (admin_id, action, target_kind, target_id, details)
  values (me, case when p_on then 'staff_suspend' else 'staff_resume' end, 'user', p_id, target_role);
end $$;

-- ——— Журнал действий ———
create or replace function public.admin_audit(p_actor text default null, p_days int default 30, p_limit int default 300)
returns table (id bigint, created_at timestamptz, admin_id text, admin_name text, admin_role text,
               action text, target_kind text, target_id text, details text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_perm('audit');
  return query
  select l.id, l.created_at, l.admin_id, p.name, p.staff_role, l.action, l.target_kind, l.target_id, l.details
    from admin_log l left join profiles p on p.id = l.admin_id
   where (p_actor is null or l.admin_id = p_actor)
     and l.created_at > now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 3650)))
   order by l.created_at desc
   limit greatest(1, least(coalesce(p_limit, 300), 1000));
end $$;

-- ——— Главная панели для любого сотрудника: мои задачи и мои последние действия ———
create or replace function public.staff_home()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me text := public.my_profile_id();
begin
  if not public.is_admin() then raise exception 'no_permission'; end if;
  return jsonb_build_object(
    'services', (select count(*) from services where status = 'pending'),
    'orders', (select count(*) from orders where status = 'pending'),
    'offers', (select count(*) from special_offers where status = 'pending'),
    'reports', (select count(*) from reports where status = 'new'),
    'appeals', (select count(*) from appeals where status = 'new'),
    'recent', coalesce((select jsonb_agg(x) from (
        select l.action, l.target_kind, l.details, l.created_at from admin_log l
         where l.admin_id = me order by l.created_at desc limit 5) x), '[]'::jsonb));
end $$;

-- ——— Аналитика (ТЗ раздел 13: день / неделя / месяц / год) ———
create or replace function public.admin_analytics(p_period text default 'month')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - case p_period when 'day' then interval '1 day' when 'week' then interval '7 days'
                                                     when 'year' then interval '1 year' else interval '30 days' end;
begin
  perform public.require_perm('stats');
  return jsonb_build_object(
    'period', p_period,
    'registrations', (select count(*) from profiles where user_id is not null and created_at > since),
    'users', (select count(*) from profiles where user_id is not null and account_type = 'user'),
    'masters', (select count(*) from profiles where user_id is not null and account_type = 'master'),
    'companies', (select count(*) from profiles where user_id is not null and account_type = 'company'),
    'services_new', (select count(*) from services where created_at > since),
    'orders_new', (select count(*) from orders where created_at > since),
    'responses', (select count(*) from responses where created_at > since),
    'deals_accepted', (select count(*) from deals where accepted_at > since),
    'deals_done', (select count(*) from deals where status = 'completed' and finished_at > since),
    'reports', (select count(*) from reports where created_at > since),
    'reports_resolved', (select count(*) from reports where resolved_at > since),
    'moderated', (select count(*) from admin_log where action in ('approve','reject','offer_approve','offer_reject') and created_at > since),
    'months', (select coalesce(jsonb_agg(m order by m->>'month'), '[]'::jsonb) from (
        select jsonb_build_object(
          'month', to_char(d, 'YYYY-MM'),
          'users', (select count(*) from profiles where user_id is not null and account_type = 'user' and date_trunc('month', created_at) = d),
          'masters', (select count(*) from profiles where user_id is not null and account_type = 'master' and date_trunc('month', created_at) = d),
          'companies', (select count(*) from profiles where user_id is not null and account_type = 'company' and date_trunc('month', created_at) = d),
          'orders', (select count(*) from orders where date_trunc('month', created_at) = d)) m
        from generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') d) s));
end $$;

-- ——— Финансы: до подключения оплаты — подписки, PRO и промокоды ———
create or replace function public.admin_finance()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_perm('finance');
  return jsonb_build_object(
    'payments_connected', false,
    'revenue', 0,
    'subs_active', (select count(*) from profiles where account_type in ('master','company') and sub_until > now()),
    'subs_free', (select count(*) from profiles where account_type in ('master','company') and sub_until > now() and sub_source in ('free_period','guarantee')),
    'subs_masters', (select count(*) from profiles where account_type = 'master' and sub_until > now()),
    'subs_companies', (select count(*) from profiles where account_type = 'company' and sub_until > now()),
    'pro_active', (select count(*) from profiles where pro_until > now()),
    'promo_uses', (select count(*) from promo_uses),
    'promo_uses_month', (select count(*) from promo_uses where created_at > now() - interval '30 days'));
end $$;

revoke all on function public.has_perm(text), public.is_owner(), public.require_perm(text), public.my_staff(),
  public.staff_list(), public.staff_find(text), public.staff_set(text, text, text[]), public.staff_suspend(text, boolean),
  public.admin_audit(text, int, int), public.staff_home(), public.admin_analytics(text), public.admin_finance(),
  public.sync_staff(), public.log_help_change() from public, anon;
grant execute on function public.has_perm(text), public.is_owner(), public.my_staff(),
  public.staff_list(), public.staff_find(text), public.staff_set(text, text, text[]), public.staff_suspend(text, boolean),
  public.admin_audit(text, int, int), public.staff_home(), public.admin_analytics(text), public.admin_finance() to authenticated;
