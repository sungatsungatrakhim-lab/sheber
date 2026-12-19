-- Разовое платное продвижение для мастеров без PRO (решение заказчика 19.12):
-- 3 дня в ТОПе за сумму, которую владелец задаёт в админке «Тарифы».
-- Пока онлайн-оплата не подключена, покупка отвечает «нужна оплата» с ценой.

alter table public.settings add column if not exists promo_price int not null default 1000 check (promo_price >= 0);

create or replace function public.promo_offer()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('price', promo_price, 'days', promo_days, 'enabled', public.feature_enabled('promotions'))
    from settings where id = 1
$$;
grant execute on function public.promo_offer() to anon, authenticated;

create or replace function public.buy_promotion(p_id text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me text := public.my_profile_id(); s services; st settings;
begin
  perform public.require_feature('promotions');
  if me is null then raise exception 'auth'; end if;
  select * into s from services where id = p_id;
  if not found or s.owner_id <> me then raise exception 'not_found'; end if;
  if s.status <> 'approved' then raise exception 'not_approved'; end if;
  if s.boosted_until > now() then raise exception 'already'; end if;
  select * into st from settings where id = 1;
  -- онлайн-оплата подключается отдельно; после неё здесь будет ссылка на оплату
  return jsonb_build_object('status', 'payment_required', 'price', st.promo_price, 'days', st.promo_days);
end $$;
revoke all on function public.buy_promotion(text) from public, anon;
grant execute on function public.buy_promotion(text) to authenticated;

create or replace function public.admin_set_promo_price(p_price int)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_perm('tariffs');
  if p_price is null or p_price < 0 or p_price > 1000000 then raise exception 'bad_price'; end if;
  update settings set promo_price = p_price, updated_at = now() where id = 1;
  insert into admin_log (admin_id, action, target_kind, target_id, details)
  values (public.my_profile_id(), 'promo_price', 'settings', '1', p_price::text || ' ₸');
end $$;
revoke all on function public.admin_set_promo_price(int) from public, anon;
grant execute on function public.admin_set_promo_price(int) to authenticated;
