-- Полная админка по макету (PDF) и ТЗ v3: поддержка, заказы, каталог, рассылки, тексты уведомлений.
-- Новые права: support (обращения), orders (заказы), catalog (каталог), notify (рассылки и тексты уведомлений).

create or replace function public.all_perms()
returns text[] language sql immutable set search_path = public as $$
  select array['moderation','reports','users','block','violations','passwords','help','promo',
               'tariffs','constructor','stats','finance','audit','team',
               'support','orders','catalog','notify']
$$;
-- владельцам дописываем новые права (триггер sync_staff заполняет их всеми)
update public.profiles set staff_role = staff_role where staff_role = 'owner';
-- модераторам и администраторам — поддержку; администраторам ещё заказы и рассылки
update public.profiles set staff_perms = array(select distinct unnest(staff_perms || array['support']))
  where staff_role in ('moderator','admin');
update public.profiles set staff_perms = array(select distinct unnest(staff_perms || array['orders','notify']))
  where staff_role = 'admin';

/* ---------- Поддержка: общая очередь обращений ---------- */

alter table public.chats add column if not exists support_status text
  check (support_status in ('new','open','closed'));
alter table public.chats add column if not exists support_assignee text references public.profiles(id) on delete set null;
update public.chats set support_status = 'new' where kind = 'support' and support_status is null;

-- Новое сообщение пользователя в поддержку: обращение снова «новое», сотрудникам — уведомление
create or replace function public.support_on_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare c chats; p profiles;
begin
  select * into c from chats where id = new.chat_id;
  if c.kind <> 'support' or new.sender_id <> c.client_id then return new; end if;
  if c.support_status is distinct from 'new' and c.support_status is distinct from 'open' then
    perform set_config('sheber.system', 'on', true);
    update chats set support_status = 'new', support_assignee = null where id = c.id;
    select * into p from profiles where id = c.client_id;
    insert into notifications (user_id, kind, params, link)
    select s.id, 'support_new', jsonb_build_object('name', coalesce(p.name, '—')), '/admin?tab=support'
    from profiles s
    where s.staff_role is not null and not s.staff_suspended and s.id <> c.pro_id
      and (s.staff_role = 'owner' or 'support' = any (s.staff_perms));
  end if;
  return new;
end $$;
drop trigger if exists messages_support on public.messages;
create trigger messages_support after insert on public.messages
  for each row execute function public.support_on_message();

-- Список обращений
create or replace function public.support_list(p_status text default 'active')
returns table (id text, client_id text, client_name text, client_phone text, status text, assignee_name text,
               last_text text, last_from_client boolean, last_at timestamptz, unread int)
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_perm('support');
  return query
  select c.id, c.client_id, p.name, p.phone, coalesce(c.support_status, 'new'), a.name,
    c.last_text, c.last_sender = c.client_id, c.last_at,
    (select count(*)::int from messages m where m.chat_id = c.id and m.sender_id = c.client_id and m.read_at is null)
  from chats c
  join profiles p on p.id = c.client_id
  left join profiles a on a.id = c.support_assignee
  where c.kind = 'support'
    and (p_status = 'all'
      or (p_status = 'active' and coalesce(c.support_status, 'new') in ('new','open'))
      or coalesce(c.support_status, 'new') = p_status)
  order by (coalesce(c.support_status, 'new') = 'new') desc, c.last_at desc
  limit 300;
end $$;

-- Переписка одного обращения (сотрудник видит, кто из команды ответил)
create or replace function public.support_messages(p_chat text)
returns table (id text, from_client boolean, text text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare c chats;
begin
  perform public.require_perm('support');
  select * into c from chats where chats.id = p_chat and kind = 'support';
  if not found then raise exception 'not_found'; end if;
  perform set_config('sheber.system', 'on', true);
  update messages set read_at = now() where chat_id = p_chat and sender_id = c.client_id and read_at is null;
  return query select m.id::text, m.sender_id = c.client_id, m.text, m.created_at
    from messages m where m.chat_id = p_chat order by m.created_at limit 500;
end $$;

-- Ответ поддержки: пользователь видит одного собеседника «Поддержка», в журнал пишется, кто ответил
create or replace function public.support_reply(p_chat text, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare c chats; me text := public.my_profile_id();
begin
  perform public.require_perm('support');
  if length(trim(coalesce(p_text, ''))) = 0 or length(p_text) > 2000 then raise exception 'bad_text'; end if;
  select * into c from chats where id = p_chat and kind = 'support';
  if not found then raise exception 'not_found'; end if;
  perform set_config('sheber.system', 'on', true);
  insert into messages (chat_id, sender_id, text) values (p_chat, c.pro_id, trim(p_text));
  update chats set support_status = 'open', support_assignee = coalesce(support_assignee, me) where id = p_chat;
  insert into admin_log (admin_id, action, target_kind, target_id, details)
  values (me, 'support_reply', 'chat', p_chat, left(trim(p_text), 300));
end $$;

create or replace function public.support_set_status(p_chat text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare me text := public.my_profile_id();
begin
  perform public.require_perm('support');
  if p_status not in ('new','open','closed') then raise exception 'bad_status'; end if;
  perform set_config('sheber.system', 'on', true);
  update chats set support_status = p_status,
    support_assignee = case when p_status = 'open' then coalesce(support_assignee, me) else support_assignee end
  where id = p_chat and kind = 'support';
  if not found then raise exception 'not_found'; end if;
  insert into admin_log (admin_id, action, target_kind, target_id, details) values (me, 'support_status', 'chat', p_chat, p_status);
end $$;

/* ---------- Заказы ---------- */

create or replace function public.admin_orders(p_search text default '', p_status text default 'all')
returns table (id text, title text, customer_id text, customer_name text, customer_phone text, city text, sub_id text,
               status text, responses int, chosen boolean, created_at timestamptz, closed_at timestamptz, active_until timestamptz,
               budget_from int, budget_to int, reject_reason text)
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_perm('orders');
  return query
  select o.id, o.title, o.customer_id, p.name, p.phone, o.city, o.sub_id,
    case when o.closed_at is not null then 'closed' when o.chosen_id is not null then 'in_work' else o.status end,
    o.responses_count, o.chosen_id is not null, o.created_at, o.closed_at, o.active_until, o.budget_from, o.budget_to, o.reject_reason
  from orders o join profiles p on p.id = o.customer_id
  where (coalesce(p_search, '') = '' or o.title ilike '%' || p_search || '%' or p.name ilike '%' || p_search || '%'
         or coalesce(p.phone, '') like '%' || nullif(regexp_replace(p_search, '\D', '', 'g'), '') || '%' or o.id = p_search)
    and (p_status = 'all'
      or (p_status = 'closed' and o.closed_at is not null)
      or (p_status = 'in_work' and o.closed_at is null and o.chosen_id is not null)
      or (p_status in ('approved','pending','rejected') and o.closed_at is null and o.chosen_id is null and o.status = p_status))
  order by o.created_at desc
  limit 300;
end $$;

-- Снять заказ (закрыть) или удалить; заказчику — уведомление с причиной
create or replace function public.admin_close_order(p_id text, p_reason text, p_delete boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare o orders; me text := public.my_profile_id();
begin
  perform public.require_perm('orders');
  select * into o from orders where id = p_id;
  if not found then raise exception 'not_found'; end if;
  perform set_config('sheber.system', 'on', true);
  if p_delete then delete from orders where id = p_id;
  else update orders set closed_at = coalesce(closed_at, now()) where id = p_id;
  end if;
  insert into notifications (user_id, kind, params, link)
  values (o.customer_id, 'order_closed_admin', jsonb_build_object('title', o.title, 'reason', coalesce(nullif(trim(p_reason), ''), '—')), null);
  insert into admin_log (admin_id, action, target_kind, target_id, details)
  values (me, case when p_delete then 'order_delete' else 'order_close' end, 'order', p_id, left(o.title || ' · ' || coalesce(p_reason, ''), 500));
end $$;

/* ---------- Каталог и тексты уведомлений (хранятся в site_config, история — как у конструктора) ---------- */

create or replace function public.save_config_with_perm(p_key text, p_value jsonb, p_perm text)
returns void language plpgsql security definer set search_path = public as $$
declare me text := public.my_profile_id(); old jsonb;
begin
  perform public.require_perm(p_perm);
  if jsonb_typeof(p_value) <> 'object' then raise exception 'bad_value'; end if;
  if octet_length(p_value::text) > 200000 then raise exception 'too_big'; end if;
  select value into old from site_config where key = p_key;
  if old is not null then insert into site_config_history (key, value, admin_id) values (p_key, old, me); end if;
  insert into site_config (key, value, updated_at, updated_by) values (p_key, p_value, now(), me)
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = me;
  insert into admin_log (admin_id, action, target_kind, target_id, details) values (me, 'config', 'config', p_key, left(p_value::text, 2000));
end $$;
revoke all on function public.save_config_with_perm(text, jsonb, text) from public, anon, authenticated;

create or replace function public.admin_set_catalog(p_value jsonb)
returns void language sql security definer set search_path = public as $$
  select public.save_config_with_perm('catalog', p_value, 'catalog')
$$;
create or replace function public.admin_set_texts(p_value jsonb)
returns void language sql security definer set search_path = public as $$
  select public.save_config_with_perm('texts', p_value, 'notify')
$$;

/* ---------- Рассылки ---------- */

create table if not exists public.broadcasts (
  id bigint generated always as identity primary key,
  admin_id text references public.profiles(id) on delete set null,
  audience text not null,
  city text,
  text_ru text not null,
  text_kk text,
  link text,
  sent int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.broadcasts enable row level security;
revoke all on public.broadcasts from anon, authenticated;

-- Отправить уведомление аудитории; тем, кто отключил «Акции и новости», не отправляется
create or replace function public.admin_broadcast(p_audience text, p_city text, p_text_ru text, p_text_kk text, p_link text)
returns int language plpgsql security definer set search_path = public as $$
declare me text := public.my_profile_id(); n int;
begin
  perform public.require_perm('notify');
  if p_audience not in ('all','user','master','company') then raise exception 'bad_audience'; end if;
  if length(trim(coalesce(p_text_ru, ''))) < 3 or length(p_text_ru) > 500 or length(coalesce(p_text_kk, '')) > 500 then raise exception 'bad_text'; end if;
  if p_link is not null and p_link <> '' and p_link !~ '^/[A-Za-z0-9/_?=&.-]*$' then raise exception 'bad_link'; end if;
  if exists (select 1 from broadcasts where created_at > now() - interval '2 minutes') then raise exception 'too_fast'; end if;
  insert into notifications (user_id, kind, params, link)
  select p.id, 'broadcast', jsonb_build_object('ru', trim(p_text_ru), 'kk', coalesce(nullif(trim(p_text_kk), ''), trim(p_text_ru))), nullif(p_link, '')
  from profiles p
  where p.user_id is not null and not p.blocked
    and (p_audience = 'all' or p.account_type = p_audience)
    and (coalesce(p_city, '') in ('', 'all') or p.city = p_city)
    and not ('news' = any (coalesce(p.notify_off, '{}')));
  get diagnostics n = row_count;
  insert into broadcasts (admin_id, audience, city, text_ru, text_kk, link, sent)
  values (me, p_audience, nullif(p_city, ''), trim(p_text_ru), nullif(trim(p_text_kk), ''), nullif(p_link, ''), n);
  insert into admin_log (admin_id, action, target_kind, target_id, details)
  values (me, 'broadcast', 'notify', p_audience, n || ' · ' || left(trim(p_text_ru), 300));
  return n;
end $$;

create or replace function public.admin_broadcasts()
returns table (id bigint, admin_name text, audience text, city text, text_ru text, link text, sent int, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_perm('notify');
  return query select b.id, p.name, b.audience, b.city, b.text_ru, b.link, b.sent, b.created_at
    from broadcasts b left join profiles p on p.id = b.admin_id order by b.created_at desc limit 50;
end $$;

-- Главная сотрудника: добавляем новые обращения
create or replace function public.support_count()
returns int language sql stable security definer set search_path = public as $$
  select case when public.has_perm('support')
    then (select count(*)::int from chats where kind = 'support' and coalesce(support_status, 'new') = 'new') else 0 end
$$;

revoke all on function public.support_on_message() from public, anon, authenticated;
revoke all on function public.support_list(text), public.support_messages(text), public.support_reply(text, text),
  public.support_set_status(text, text), public.admin_orders(text, text), public.admin_close_order(text, text, boolean),
  public.admin_set_catalog(jsonb), public.admin_set_texts(jsonb), public.admin_broadcast(text, text, text, text, text),
  public.admin_broadcasts(), public.support_count() from public, anon;
grant execute on function public.support_list(text), public.support_messages(text), public.support_reply(text, text),
  public.support_set_status(text, text), public.admin_orders(text, text), public.admin_close_order(text, text, boolean),
  public.admin_set_catalog(jsonb), public.admin_set_texts(jsonb), public.admin_broadcast(text, text, text, text, text),
  public.admin_broadcasts(), public.support_count() to authenticated;

-- каталог и тексты уведомлений хранятся в site_config
alter table public.site_config drop constraint if exists site_config_key_check;
alter table public.site_config add constraint site_config_key_check
  check (key = any (array['brand','home','banners','modules','maintenance','catalog','texts']));

-- категория уведомлений «Акции и новости» (рассылки)
CREATE OR REPLACE FUNCTION public.set_my_settings(p_hide_phone boolean DEFAULT NULL::boolean, p_notify_off text[] DEFAULT NULL::text[])
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_notify_off is not null and not (p_notify_off <@ array['responses','requests','deals','messages','reviews','news']) then
    raise exception 'bad_category';
  end if;
  perform set_config('sheber.system', 'on', true);
  update profiles set
    hide_phone = coalesce(p_hide_phone, hide_phone),
    notify_off = coalesce(p_notify_off, notify_off)
  where user_id = auth.uid();
  perform set_config('sheber.system', '', true);
end $function$;
