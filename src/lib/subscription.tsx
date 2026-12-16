"use client";

// Подписка мастера/компании: настройки города (цены, бесплатный период, платная подписка),
// гарантия «первые N специалистов» и моя текущая подписка.
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export interface CityConf {
  city: string; // ключ города или "all" (общие настройки)
  master_price: number;
  company_price: number;
  free_enabled: boolean;
  free_start: string;
  free_end: string;
  paid_enabled: boolean;
  own: boolean; // у города свои настройки (а не общие)
  master_pro_price: number;
  company_pro_price: number;
}

export interface GuaranteeLeft {
  max: number;
  months: number;
  left: number;
}

export interface MySubscription {
  plan: "user" | "master" | "company";
  city: string;
  until: string | null;
  source: "free_period" | "guarantee" | "free_city" | "payment" | "admin" | null;
  guarantee_until: string | null;
  active: boolean;
  pro: boolean; // действует PRO
  pro_until: string | null;
}

const today = () => new Date().toISOString().slice(0, 10);
export const freeNow = (c?: CityConf | null) => !!c && c.free_enabled && c.free_start <= today() && today() <= c.free_end;

export async function loadCityConf(city: string): Promise<CityConf | null> {
  const { data } = await supabase.rpc("city_conf", { p_city: city });
  return (Array.isArray(data) ? data[0] : data) ?? null;
}

export function useCityConf(city: string) {
  const [conf, setConf] = useState<CityConf | null>(null);
  const [guarantee, setGuarantee] = useState<GuaranteeLeft | null>(null);
  useEffect(() => {
    let alive = true;
    loadCityConf(city).then((c) => alive && setConf(c));
    supabase.rpc("guarantee_left", { p_city: city }).then(({ data }) => alive && setGuarantee((data as GuaranteeLeft) ?? null));
    return () => {
      alive = false;
    };
  }, [city]);
  return { conf, guarantee };
}

export function useMySubscription(enabled: boolean) {
  const [sub, setSub] = useState<MySubscription | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    supabase.rpc("my_subscription").then(({ data }) => setSub((data as MySubscription) ?? null));
  }, [enabled, tick]);
  return { sub, reload: () => setTick((x) => x + 1) };
}
