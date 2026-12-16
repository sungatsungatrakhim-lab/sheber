-- PIN-код для входа в профиль (ТЗ v3, раздел 12) и защита от ботов.

-- ——— PIN ———
create table if not exists public.user_pins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_hash text not null,
  failed int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.user_pins enable row level security;
revoke all on public.user_pins from anon, authenticated;

-- Вошёл ли человек по паролю за последние 10 минут (тогда PIN можно сбросить без старого)
create or replace function public.fresh_password_login()
returns boolean language sql stable set search_path = public as $$
  select exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) a
    where a->>'method' = 'password'
      and to_timestamp((a->>'timestamp')::bigint) > now() - interval '10 minutes'
  )
$$;

create or replace function public.pin_status()
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r user_pins;
begin
  if auth.uid() is null then raise exception 'not_auth'; end if;
  select * into r from user_pins where user_id = auth.uid();
  return jsonb_build_object(
    'enabled', r.user_id is not null,
    'locked_until', case when r.locked_until > now() then r.locked_until end,
    'fresh_login', public.fresh_password_login());
end $$;

-- Проверка PIN с ограничением попыток: 5 ошибок → 5 мин, 8 → 30 мин, 10 и дальше → 1 час
create or replace function public.verify_pin(p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r user_pins; v_lock interval;
begin
  if auth.uid() is null then raise exception 'not_auth'; end if;
  select * into r from user_pins where user_id = auth.uid() for update;
  if r.user_id is null then return jsonb_build_object('ok', true, 'enabled', false); end if;
  if r.locked_until > now() then
    return jsonb_build_object('ok', false, 'locked_until', r.locked_until);
  end if;
  if coalesce(p_pin, '') ~ '^[0-9]{6}$' and r.pin_hash = crypt(p_pin, r.pin_hash) then
    update user_pins set failed = 0, locked_until = null where user_id = auth.uid();
    return jsonb_build_object('ok', true);
  end if;
  r.failed := r.failed + 1;
  v_lock := case when r.failed >= 10 then interval '1 hour'
                 when r.failed = 8 then interval '30 minutes'
                 when r.failed = 5 then interval '5 minutes' end;
  update user_pins set failed = r.failed,
         locked_until = case when v_lock is not null then now() + v_lock end
   where user_id = auth.uid();
  return jsonb_build_object('ok', false,
    'locked_until', case when v_lock is not null then now() + v_lock end,
    'left', case when r.failed < 5 then 5 - r.failed when r.failed < 8 then 8 - r.failed when r.failed < 10 then 10 - r.failed else 0 end);
end $$;

-- Установить или сменить PIN. Если PIN уже есть — нужен старый PIN или свежий вход по паролю.
create or replace function public.set_pin(p_new text, p_old text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r user_pins; chk jsonb;
begin
  if auth.uid() is null then raise exception 'not_auth'; end if;
  if coalesce(p_new, '') !~ '^[0-9]{6}$' then raise exception 'bad_pin'; end if;
  if p_new ~ '^(.)\1{5}$' or p_new in ('123456','654321','012345','543210','234567','345678','456789','987654','876543','765432') then
    raise exception 'weak_pin';
  end if;
  select * into r from user_pins where user_id = auth.uid();
  if r.user_id is not null and not public.fresh_password_login() then
    chk := public.verify_pin(p_old);
    -- ошибку возвращаем, а не бросаем: иначе откатится счётчик попыток
    if not (chk->>'ok')::boolean then return chk || jsonb_build_object('error', 'wrong_pin'); end if;
  end if;
  insert into user_pins (user_id, pin_hash) values (auth.uid(), crypt(p_new, gen_salt('bf', 8)))
  on conflict (user_id) do update set pin_hash = excluded.pin_hash, failed = 0, locked_until = null, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.remove_pin(p_pin text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare chk jsonb;
begin
  if auth.uid() is null then raise exception 'not_auth'; end if;
  if not public.fresh_password_login() then
    chk := public.verify_pin(p_pin);
    if not (chk->>'ok')::boolean then return chk || jsonb_build_object('error', 'wrong_pin'); end if;
  end if;
  delete from user_pins where user_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.pin_status(), public.verify_pin(text), public.set_pin(text, text), public.remove_pin(text), public.fresh_password_login() from public, anon;
grant execute on function public.pin_status(), public.verify_pin(text), public.set_pin(text, text), public.remove_pin(text) to authenticated;

-- ——— Защита от ботов ———

-- Регистрация: проверка 18+ на сервере и защита от массовой регистрации
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_birth date := nullif(new.raw_user_meta_data->>'birth_date','')::date;
begin
  if not public.is_kz_mobile(new.raw_user_meta_data->>'phone') then
    raise exception 'bad_phone';
  end if;
  if v_birth is null or v_birth > current_date - interval '18 years' or v_birth < date '1900-01-01' then
    raise exception 'too_young';
  end if;
  if (select count(*) from public.profiles where created_at > now() - interval '10 minutes') >= 40 then
    raise exception 'too_many';
  end if;
  insert into public.profiles (user_id, name, phone, birth_date, account_type)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), 'Пользователь'),
    new.raw_user_meta_data->>'phone',
    v_birth,
    'user'
  );
  return new;
end $$;

-- Сообщения: не чаще 15 в минуту; при 150+ за час — сигнал админу на проверку (без блокировки)
create or replace function public.message_rate_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare n_min int; n_hour int; p profiles;
begin
  select count(*) into n_min from messages where sender_id = new.sender_id and created_at > now() - interval '1 minute';
  if n_min >= 15 then raise exception 'too_fast'; end if;
  select count(*) into n_hour from messages where sender_id = new.sender_id and created_at > now() - interval '1 hour';
  if n_hour = 150 then
    select * into p from profiles where id = new.sender_id;
    if not exists (select 1 from notifications where kind = 'spam_suspect' and params->>'id' = new.sender_id and created_at > now() - interval '1 day') then
      insert into notifications (user_id, kind, params, link)
      select a.id, 'spam_suspect',
             jsonb_build_object('id', new.sender_id, 'name', coalesce(p.name, '—'), 'count', n_hour),
             '/admin?tab=users'
      from profiles a where a.is_admin;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists messages_rate on public.messages;
create trigger messages_rate before insert on public.messages for each row execute function public.message_rate_guard();

-- Отклики: не больше 30 в час
create or replace function public.response_rate_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from responses where master_id = new.master_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too_fast';
  end if;
  return new;
end $$;
drop trigger if exists responses_rate on public.responses;
create trigger responses_rate before insert on public.responses for each row execute function public.response_rate_guard();

-- Правка 5 из анализа: закрепить search_path у служебных функций
alter function public.is_system() set search_path = public;
alter function public.month_start() set search_path = public;
alter function public.sanction_for(text, integer) set search_path = public;
