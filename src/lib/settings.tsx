"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";

// Настройки платформы из админки: цены тарифов и бесплатный период
export interface PlatformSettings {
  master_price: number;
  company_price: number;
  free_enabled: boolean;
  free_start: string; // YYYY-MM-DD
  free_end: string;
}

const FALLBACK: PlatformSettings = { master_price: 2000, company_price: 4000, free_enabled: false, free_start: "", free_end: "" };
let cache: PlatformSettings | null = null;
let pending: Promise<PlatformSettings> | null = null;

export function loadSettings(force = false): Promise<PlatformSettings> {
  if (cache && !force) return Promise.resolve(cache);
  if (!pending || force)
    pending = Promise.resolve(supabase.from("settings").select("*").eq("id", 1).maybeSingle()).then(({ data }) => {
      cache = (data as PlatformSettings) ?? FALLBACK;
      pending = null;
      return cache;
    });
  return pending;
}

export function useSettings() {
  const [s, setS] = useState<PlatformSettings>(cache ?? FALLBACK);
  useEffect(() => {
    loadSettings().then(setS);
  }, []);
  const today = new Date().toISOString().slice(0, 10);
  // бесплатный период идёт сейчас?
  const freeNow = s.free_enabled && !!s.free_start && s.free_start <= today && today <= s.free_end;
  return { ...s, freeNow };
}

export const formatTenge = (n: number) => `${n.toLocaleString("ru-RU").replace(/ /g, " ")} ₸`;
export const formatDate = (d: string, lang: string) =>
  d ? new Date(`${d}T12:00:00`).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "";
