"use client";

// Настройки сайта из админки (Админка → Конструктор): название и логотип, фирменный цвет,
// тексты и блоки главной, баннеры, модули (вкл/выкл) и технический режим.
// Хранятся в базе (таблица site_config), меняются без программиста.

import { createContext, Fragment, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Wrench } from "lucide-react";
import { supabase } from "./supabase";
import { setTextOverrides, useI18n } from "./i18n";
import { applyCatalogOverrides, type CatalogOverrides } from "@/data/catalog";
import { useStore } from "./store";

export interface Brand {
  name_ru: string;
  name_kk: string;
  logo_url: string;
  color: string;
}
export type HomeBlockId = "categories" | "offers" | "recommended";
export interface HomeConf {
  title_ru: string;
  title_kk: string;
  sub_ru: string;
  sub_kk: string;
  blocks: { id: HomeBlockId; on: boolean }[];
}
export interface Banner {
  id: string;
  image: string;
  title_ru: string;
  title_kk: string;
  link: string;
  on: boolean;
  mobile: boolean;
  desktop: boolean;
}
export type ModuleKey = "promotions" | "special_offers" | "promo_codes" | "help_center" | "category_hint" | "price_list";
export const MODULE_KEYS: ModuleKey[] = ["promotions", "special_offers", "promo_codes", "help_center", "category_hint", "price_list"];
export interface Maintenance {
  on: boolean;
  text_ru: string;
  text_kk: string;
}

export interface SiteConfig {
  brand: Brand;
  home: HomeConf;
  banners: Banner[];
  modules: Record<ModuleKey, boolean>;
  maintenance: Maintenance;
  catalog: CatalogOverrides;
  texts: Record<string, { ru?: string; kk?: string }>;
}

export const DEFAULT_CONFIG: SiteConfig = {
  brand: { name_ru: "Шебер", name_kk: "Шебер", logo_url: "", color: "#1a8a3a" },
  home: {
    title_ru: "",
    title_kk: "",
    sub_ru: "",
    sub_kk: "",
    blocks: [
      { id: "categories", on: false },
      { id: "offers", on: true },
      { id: "recommended", on: true },
    ],
  },
  banners: [],
  modules: { promotions: true, special_offers: true, promo_codes: true, help_center: true, category_hint: true, price_list: true },
  maintenance: { on: false, text_ru: "", text_kk: "" },
  catalog: {},
  texts: {},
};

interface Ctx extends SiteConfig {
  loaded: boolean;
  feature: (k: ModuleKey) => boolean;
  reload: () => Promise<void>;
}

const C = createContext<Ctx>({ ...DEFAULT_CONFIG, loaded: false, feature: () => true, reload: async () => {} });

// Оттенки фирменного цвета: смешиваем с белым (светлые) и чёрным (тёмный)
function mix(hex: string, to: number, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (to - c) * amount));
  return `#${ch.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}
export function applyBrandColor(color: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return;
  const s = document.documentElement.style;
  s.setProperty("--color-brand", color);
  s.setProperty("--color-brand-dark", mix(color, 0, 0.18));
  s.setProperty("--color-brand-50", mix(color, 255, 0.93));
  s.setProperty("--color-brand-100", mix(color, 255, 0.86));
  s.setProperty("--color-brand-200", mix(color, 255, 0.72));
}

export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [cfg, setCfg] = useState<SiteConfig>(DEFAULT_CONFIG);
  const [loaded, setLoaded] = useState(false);
  const [remount, setRemount] = useState(0);

  const reload = useCallback(async () => {
    const { data } = await supabase.from("site_config").select("key,value");
    const next: SiteConfig = { ...DEFAULT_CONFIG };
    for (const r of (data ?? []) as { key: keyof SiteConfig; value: never }[]) {
      if (r.key === "banners") next.banners = Array.isArray(r.value) ? r.value : [];
      else if (r.key in next) (next as unknown as Record<string, unknown>)[r.key] = { ...(DEFAULT_CONFIG[r.key] as object), ...(r.value as object) };
    }
    // каталог и тексты уведомлений из админки накладываем поверх встроенных
    applyCatalogOverrides(next.catalog);
    setTextOverrides(next.texts);
    setCfg(next);
    setLoaded(true);
    // если каталог менялся — один раз перерисовываем страницу, чтобы она взяла новый каталог
    if (Object.keys(next.catalog).length > 0) setRemount((k) => (k === 0 ? 1 : k));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
  }, [reload]);
  useEffect(() => {
    if (loaded && cfg.brand.color !== DEFAULT_CONFIG.brand.color) applyBrandColor(cfg.brand.color);
  }, [loaded, cfg.brand.color]);

  const feature = useCallback((k: ModuleKey) => cfg.modules[k] !== false, [cfg.modules]);
  return (
    <C.Provider value={{ ...cfg, loaded, feature, reload }}>
      <Fragment key={remount}>{children}</Fragment>
    </C.Provider>
  );
}

export const useSiteConfig = () => useContext(C);

// Технический режим: всем, кроме администраторов, показываем заглушку (вход и админка доступны)
export function MaintenanceGate({ children }: { children: ReactNode }) {
  const { maintenance, brand } = useSiteConfig();
  const { profile, ready } = useStore();
  const { lang } = useI18n();
  const path = usePathname();
  const allowed = path.startsWith("/login") || path.startsWith("/admin");
  if (!maintenance.on || !ready || profile.isAdmin || allowed) return <>{children}</>;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-brand text-white">
        <Wrench size={40} />
      </span>
      <h1 className="text-2xl font-extrabold">{lang === "kk" ? brand.name_kk : brand.name_ru}</h1>
      <p className="max-w-sm text-muted">{(lang === "kk" ? maintenance.text_kk : maintenance.text_ru) || maintenance.text_ru}</p>
    </main>
  );
}
