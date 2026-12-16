"use client";

// Тарифы PRO: состав пакетов (таблица plans, меняется в админке), мои продвижения и спецпредложения.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

export type PlanId = "master" | "master_pro" | "company" | "company_pro";

export interface Plan {
  id: PlanId;
  features_ru: string[];
  features_kk: string[];
  max_services: number;
  max_photos: number;
  promos_per_month: number;
  offers_per_month: number;
  badge: boolean;
  priority: boolean;
  ext_stats: boolean;
}

export interface MyPro {
  pro: boolean;
  pro_until: string | null;
  plan: Plan | null;
  promo_days: number;
  promos_used: number;
  offers_used: number;
}

export function usePlans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const load = useCallback(async () => {
    const { data } = await supabase.from("plans").select("*");
    setPlans((data as Plan[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  return { plans, find: (id: PlanId) => plans.find((p) => p.id === id), reload: load };
}

export function useMyPro(enabled: boolean) {
  const [my, setMy] = useState<MyPro | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.rpc("my_pro");
    setMy((data as MyPro) ?? null);
  }, []);
  useEffect(() => {
    if (!enabled) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // обновляем, когда пользователь возвращается на вкладку (например, после выдачи PRO в админке)
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
      window.removeEventListener("pageshow", onShow);
    };
  }, [enabled, load]);
  return { my, reload: load };
}

export const planFeatures = (p: Plan | undefined, lang: "ru" | "kk") =>
  !p ? [] : lang === "kk" && p.features_kk.length ? p.features_kk : p.features_ru;
