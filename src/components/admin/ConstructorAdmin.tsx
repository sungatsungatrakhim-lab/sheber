"use client";

// Админка → «Конструктор»: бренд (название, логотип, цвет), главная (тексты, порядок блоков),
// баннеры, модули (вкл/выкл) и технический режим. У каждого раздела — «Сохранить» и «Откатить».
// Изменения проверяет и записывает сервер (admin_set_config), каждое попадает в журнал действий.

import { useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button, Card, Toggle, inputCls } from "@/components/ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import {
  MODULE_KEYS,
  applyBrandColor,
  useSiteConfig,
  type Banner,
  type Brand,
  type HomeBlockId,
  type HomeConf,
  type Maintenance,
  type ModuleKey,
} from "@/lib/siteConfig";
import { SkeletonRows } from "@/components/Skeletons";

type Key = "brand" | "home" | "banners" | "modules" | "maintenance";

async function uploadImage(file: File) {
  const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from("brand").upload(path, file, { contentType: file.type, upsert: false });
  if (error) return null;
  return supabase.storage.from("brand").getPublicUrl(path).data.publicUrl;
}

function Section({
  title,
  hint,
  children,
  onSave,
  onRevert,
  busy,
  msg,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  onSave: () => void;
  onRevert: () => void;
  busy: boolean;
  msg: { ok: boolean; text: string } | null;
}) {
  const { t } = useI18n();
  return (
    <Card className="space-y-3 p-4">
      <div>
        <div className="font-bold">{title}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      {children}
      {msg && <p className={`text-sm font-semibold ${msg.ok ? "text-brand-dark" : "text-danger"}`}>{msg.text}</p>}
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Button disabled={busy} onClick={onSave}>
          {t("common.save")}
        </Button>
        <Button variant="outline" disabled={busy} onClick={onRevert} aria-label={t("cms.revert")}>
          <RotateCcw size={16} /> {t("cms.revert")}
        </Button>
      </div>
    </Card>
  );
}

function ImagePick({ value, onChange, label }: { value: string; onChange: (url: string) => void; label: string }) {
  const { t } = useI18n();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-page">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value ? <img src={value} alt="" className="h-full w-full object-contain" /> : <ImagePlus className="text-muted" />}
      </div>
      <div className="flex flex-1 flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={busy} onClick={() => ref.current?.click()}>
          {busy ? t("auth.loading") : label}
        </Button>
        {value && (
          <Button size="sm" variant="ghost" onClick={() => onChange("")}>
            {t("prof.delete")}
          </Button>
        )}
        {err && <p className="w-full text-xs text-danger">{t("cms.uploadErr")}</p>}
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setErr(false);
          if (f.size > 2 * 1024 * 1024) return setErr(true);
          setBusy(true);
          const url = await uploadImage(f);
          setBusy(false);
          if (!url) return setErr(true);
          onChange(url);
        }}
      />
    </div>
  );
}

export function ConstructorAdmin() {
  const { loaded } = useSiteConfig();
  const { t } = useI18n();
  // форма берёт текущие настройки при открытии — ждём, пока они загрузятся
  if (!loaded) return <SkeletonRows />;
  return <ConstructorForm />;
}

function ConstructorForm() {
  const { t } = useI18n();
  const cfg = useSiteConfig();
  const [brand, setBrand] = useState<Brand>(cfg.brand);
  const [home, setHome] = useState<HomeConf>(cfg.home);
  const [banners, setBanners] = useState<Banner[]>(cfg.banners);
  const [modules, setModules] = useState<Record<ModuleKey, boolean>>(cfg.modules);
  const [maint, setMaint] = useState<Maintenance>(cfg.maintenance);
  const [busy, setBusy] = useState<Key | "">("");
  const [msg, setMsg] = useState<Partial<Record<Key, { ok: boolean; text: string }>>>({});

  const save = async (key: Key, value: unknown) => {
    setBusy(key);
    setMsg({});
    const { error } = await supabase.rpc("admin_set_config", { p_key: key, p_value: value });
    setBusy("");
    if (error) return setMsg({ [key]: { ok: false, text: error.message.includes("bad_color") ? t("cms.badColor") : t("deal.errGeneric") } });
    await cfg.reload();
    if (key === "brand") applyBrandColor(brand.color);
    setMsg({ [key]: { ok: true, text: t("adm.saved") } });
  };

  const revert = async (key: Key) => {
    if (!window.confirm(t("cms.revertConfirm"))) return;
    setBusy(key);
    setMsg({});
    const { data, error } = await supabase.rpc("admin_revert_config", { p_key: key });
    setBusy("");
    if (error) return setMsg({ [key]: { ok: false, text: error.message.includes("no_history") ? t("cms.noHistory") : t("deal.errGeneric") } });
    await cfg.reload();
    if (key === "brand") {
      setBrand({ ...cfg.brand, ...data });
      applyBrandColor(data.color);
    }
    if (key === "home") setHome({ ...cfg.home, ...data });
    if (key === "banners") setBanners(data);
    if (key === "modules") setModules({ ...cfg.modules, ...data });
    if (key === "maintenance") setMaint({ ...cfg.maintenance, ...data });
    setMsg({ [key]: { ok: true, text: t("cms.reverted") } });
  };

  const blockName: Record<HomeBlockId, string> = { categories: t("home.categories"), offers: t("offer.feed"), recommended: t("cms.blockRecommended") };
  const moduleName: Record<ModuleKey, DictKey> = {
    promotions: "cms.modPromotions",
    special_offers: "cms.modOffers",
    promo_codes: "cms.modPromo",
    help_center: "cms.modHelp",
    category_hint: "cms.modHint",
    price_list: "cms.modPrices",
  };
  const move = (i: number, d: number) => {
    const b = [...home.blocks];
    const j = i + d;
    if (j < 0 || j >= b.length) return;
    [b[i], b[j]] = [b[j], b[i]];
    setHome({ ...home, blocks: b });
  };
  const setBanner = (i: number, patch: Partial<Banner>) => setBanners(banners.map((b, k) => (k === i ? { ...b, ...patch } : b)));

  return (
    <div className="space-y-3">
      <p className="rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">{t("cms.hint")}</p>

      {/* Бренд */}
      <Section title={t("cms.brand")} busy={busy === "brand"} msg={msg.brand ?? null} onSave={() => save("brand", brand)} onRevert={() => revert("brand")}>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-semibold">
            {t("cms.nameRu")}
            <input className={`${inputCls} mt-1`} maxLength={30} value={brand.name_ru} onChange={(e) => setBrand({ ...brand, name_ru: e.target.value })} />
          </label>
          <label className="block text-sm font-semibold">
            {t("cms.nameKk")}
            <input className={`${inputCls} mt-1`} maxLength={30} value={brand.name_kk} onChange={(e) => setBrand({ ...brand, name_kk: e.target.value })} />
          </label>
        </div>
        <div>
          <span className="text-sm font-semibold">{t("cms.logo")}</span>
          <p className="mb-1 text-xs text-muted">{t("cms.logoHint")}</p>
          <ImagePick value={brand.logo_url} onChange={(url) => setBrand({ ...brand, logo_url: url })} label={t("cms.upload")} />
        </div>
        <label className="flex items-center justify-between gap-3 text-sm font-semibold">
          {t("cms.color")}
          <span className="flex items-center gap-2">
            <input
              type="color"
              value={brand.color}
              onChange={(e) => {
                setBrand({ ...brand, color: e.target.value });
                applyBrandColor(e.target.value); // предпросмотр сразу на этой странице
              }}
              className="h-10 w-14 cursor-pointer rounded-lg border border-line"
            />
            <span className="font-mono text-xs text-muted">{brand.color}</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setBrand({ ...brand, color: "#1a8a3a" });
                applyBrandColor("#1a8a3a");
              }}
            >
              {t("cms.defaultColor")}
            </Button>
          </span>
        </label>
      </Section>

      {/* Главная */}
      <Section title={t("cms.home")} hint={t("cms.homeHint")} busy={busy === "home"} msg={msg.home ?? null} onSave={() => save("home", home)} onRevert={() => revert("home")}>
        {(
          [
            ["title_ru", "cms.titleRu"],
            ["title_kk", "cms.titleKk"],
            ["sub_ru", "cms.subRu"],
            ["sub_kk", "cms.subKk"],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="block text-sm font-semibold">
            {t(label)}
            <input className={`${inputCls} mt-1`} maxLength={120} value={home[k]} placeholder={t("cms.defaultText")} onChange={(e) => setHome({ ...home, [k]: e.target.value })} />
          </label>
        ))}
        <span className="block text-sm font-semibold">{t("cms.blocks")}</span>
        {home.blocks.map((b, i) => (
          <div key={b.id} className="flex items-center gap-2 rounded-2xl border border-line p-2">
            <span className={`flex-1 text-sm font-semibold ${b.on ? "" : "text-muted line-through"}`}>{blockName[b.id]}</span>
            <button type="button" aria-label="↑" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg p-1.5 hover:bg-brand-50 disabled:opacity-30">
              <ArrowUp size={18} />
            </button>
            <button type="button" aria-label="↓" disabled={i === home.blocks.length - 1} onClick={() => move(i, 1)} className="rounded-lg p-1.5 hover:bg-brand-50 disabled:opacity-30">
              <ArrowDown size={18} />
            </button>
            <Toggle label={blockName[b.id]} checked={b.on} onChange={(v) => setHome({ ...home, blocks: home.blocks.map((x, k) => (k === i ? { ...x, on: v } : x)) })} />
          </div>
        ))}
      </Section>

      {/* Баннеры */}
      <Section title={t("cms.banners")} hint={t("cms.bannersHint")} busy={busy === "banners"} msg={msg.banners ?? null} onSave={() => save("banners", banners)} onRevert={() => revert("banners")}>
        {banners.map((b, i) => (
          <div key={b.id} className={`space-y-2 rounded-2xl border border-line p-3 ${b.on ? "" : "opacity-60"}`}>
            <ImagePick value={b.image} onChange={(url) => setBanner(i, { image: url })} label={t("cms.uploadBanner")} />
            <input className={inputCls} maxLength={80} placeholder={t("cms.bannerTitleRu")} value={b.title_ru} onChange={(e) => setBanner(i, { title_ru: e.target.value })} />
            <input className={inputCls} maxLength={80} placeholder={t("cms.bannerTitleKk")} value={b.title_kk} onChange={(e) => setBanner(i, { title_kk: e.target.value })} />
            <input className={inputCls} maxLength={200} placeholder={t("cms.bannerLink")} value={b.link} onChange={(e) => setBanner(i, { link: e.target.value.trim() })} />
            <div className="grid grid-cols-3 gap-2 text-sm font-semibold">
              {(
                [
                  ["on", "cms.bannerOn"],
                  ["mobile", "cms.bannerMobile"],
                  ["desktop", "cms.bannerDesktop"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2">
                  <input type="checkbox" className="h-5 w-5 accent-[var(--color-brand)]" checked={b[k]} onChange={(e) => setBanner(i, { [k]: e.target.checked })} />
                  {t(label)}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-1">
              <button type="button" aria-label="↑" disabled={i === 0} onClick={() => setBanners(banners.map((x, k) => (k === i - 1 ? banners[i] : k === i ? banners[i - 1] : x)))} className="rounded-lg p-1.5 hover:bg-brand-50 disabled:opacity-30">
                <ArrowUp size={18} />
              </button>
              <button
                type="button"
                aria-label="↓"
                disabled={i === banners.length - 1}
                onClick={() => setBanners(banners.map((x, k) => (k === i + 1 ? banners[i] : k === i ? banners[i + 1] : x)))}
                className="rounded-lg p-1.5 hover:bg-brand-50 disabled:opacity-30"
              >
                <ArrowDown size={18} />
              </button>
              <button type="button" aria-label={t("prof.delete")} onClick={() => setBanners(banners.filter((_, k) => k !== i))} className="rounded-lg p-1.5 text-danger hover:bg-red-50">
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}
        {banners.length < 10 && (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setBanners([...banners, { id: Math.random().toString(36).slice(2, 10), image: "", title_ru: "", title_kk: "", link: "", on: true, mobile: true, desktop: true }])}
          >
            <Plus size={18} /> {t("cms.addBanner")}
          </Button>
        )}
      </Section>

      {/* Модули */}
      <Section title={t("cms.modules")} hint={t("cms.modulesHint")} busy={busy === "modules"} msg={msg.modules ?? null} onSave={() => save("modules", modules)} onRevert={() => revert("modules")}>
        {MODULE_KEYS.map((k) => (
          <div key={k} className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">{t(moduleName[k])}</span>
            <Toggle label={t(moduleName[k])} checked={modules[k]} onChange={(v) => setModules({ ...modules, [k]: v })} />
          </div>
        ))}
      </Section>

      {/* Технический режим */}
      <Section
        title={t("cms.maintenance")}
        hint={t("cms.maintenanceHint")}
        busy={busy === "maintenance"}
        msg={msg.maintenance ?? null}
        onSave={() => {
          if (maint.on && !cfg.maintenance.on && !window.confirm(t("cms.maintenanceConfirm"))) return;
          save("maintenance", maint);
        }}
        onRevert={() => revert("maintenance")}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">{t("cms.maintenanceOn")}</span>
          <Toggle label={t("cms.maintenanceOn")} checked={maint.on} onChange={(v) => setMaint({ ...maint, on: v })} />
        </div>
        <textarea className={`${inputCls} h-20 resize-y py-3`} maxLength={300} placeholder={t("cms.textRu")} value={maint.text_ru} onChange={(e) => setMaint({ ...maint, text_ru: e.target.value })} />
        <textarea className={`${inputCls} h-20 resize-y py-3`} maxLength={300} placeholder={t("cms.textKk")} value={maint.text_kk} onChange={(e) => setMaint({ ...maint, text_kk: e.target.value })} />
      </Section>
    </div>
  );
}
