"use client";

// Админка → «Промокоды»: создание и изменение промокодов, статистика регистраций, активаций и оплат.
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Ticket } from "lucide-react";
import { Button, Card, Toggle, inputCls } from "@/components/ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { cities, findCity } from "@/data/cities";
import type { PlanId } from "@/lib/pro";
import { SkeletonRows } from "@/components/Skeletons";

type Kind = "discount_pct" | "discount_fixed" | "free_days";

interface Promo {
  id: number | null;
  code: string;
  note: string;
  city: string;
  starts_on: string;
  ends_on: string;
  kind: Kind;
  value: number;
  max_uses: number | null;
  plans: PlanId[];
  enabled: boolean;
  registrations?: number;
  activations?: number;
  payments?: number;
}

const today = () => new Date().toISOString().slice(0, 10);
const plus = (d: string, days: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x.toISOString().slice(0, 10);
};
const PLAN_IDS: PlanId[] = ["master", "master_pro", "company", "company_pro"];
const KIND_KEY: Record<Kind, DictKey> = { discount_pct: "adm.kindPct", discount_fixed: "adm.kindFixed", free_days: "adm.kindDays" };

export function PromoAdmin() {
  const { t, lang } = useI18n();
  const [list, setList] = useState<Promo[] | null>(null);
  const [edit, setEdit] = useState<Promo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("admin_promos");
    setList(((data as Promo[]) ?? []).map((p) => ({ ...p, note: p.note ?? "" })));
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const planName: Record<PlanId, string> = { master: t("sub.masterTariff"), master_pro: t("pro.masterPro"), company: t("sub.companyTariff"), company_pro: t("pro.companyPro") };
  const cityName = (k: string) => (k === "all" ? t("adm.allKz") : (findCity(k)?.[lang] ?? k));
  const valueText = (p: Promo) => (p.kind === "discount_pct" ? `−${p.value}%` : p.kind === "discount_fixed" ? `−${p.value} ₸` : `+${p.value} ${t("adm.daysShort")}`);

  const save = async () => {
    if (!edit) return;
    setBusy(true);
    setError("");
    const { error: err } = await supabase.rpc("admin_save_promo", {
      p_id: edit.id,
      p_code: edit.code,
      p_note: edit.note,
      p_city: edit.city,
      p_starts: edit.starts_on,
      p_ends: edit.ends_on,
      p_kind: edit.kind,
      p_value: edit.value,
      p_max_uses: edit.max_uses,
      p_plans: edit.plans,
      p_enabled: edit.enabled,
    });
    setBusy(false);
    if (err) return setError(t("adm.promoErr"));
    setEdit(null);
    load();
  };

  if (!list) return <SkeletonRows />;

  if (edit) {
    const n = (v: string) => Number(v.replace(/\D/g, "").slice(0, 7)) || 0;
    return (
      <Card className="space-y-3 p-4">
        <label className="block text-sm font-semibold">
          {t("adm.promoCode")}
          <input className={`${inputCls} mt-1 uppercase`} maxLength={30} value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })} />
        </label>
        <label className="block text-sm font-semibold">
          {t("adm.promoNote")}
          <input className={`${inputCls} mt-1`} maxLength={200} value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
        </label>
        <label className="block text-sm font-semibold">
          {t("adm.promoCity")}
          <select className={`${inputCls} mt-1`} value={edit.city} onChange={(e) => setEdit({ ...edit, city: e.target.value })}>
            <option value="all">{t("adm.allKz")}</option>
            {[...cities]
              .sort((a, b) => a[lang].localeCompare(b[lang], lang === "kk" ? "kk" : "ru"))
              .map((c) => (
                <option key={c.key} value={c.key}>
                  {c[lang]}
                </option>
              ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-semibold">
            {t("adm.promoFrom")}
            <input type="date" className={`${inputCls} mt-1`} value={edit.starts_on} onChange={(e) => e.target.value && setEdit({ ...edit, starts_on: e.target.value })} />
          </label>
          <label className="block text-sm font-semibold">
            {t("adm.promoTo")}
            <input type="date" className={`${inputCls} mt-1`} min={edit.starts_on} value={edit.ends_on} onChange={(e) => e.target.value && setEdit({ ...edit, ends_on: e.target.value })} />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-semibold">
            {t("adm.promoKind")}
            <select className={`${inputCls} mt-1`} value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as Kind })}>
              {(Object.keys(KIND_KEY) as Kind[]).map((k) => (
                <option key={k} value={k}>
                  {t(KIND_KEY[k])}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            {t("adm.promoValue")}
            <input
              className={`${inputCls} mt-1`}
              inputMode="numeric"
              value={edit.value}
              onChange={(e) => setEdit({ ...edit, value: edit.kind === "discount_pct" ? Math.min(100, n(e.target.value)) : n(e.target.value) })}
            />
          </label>
        </div>
        <label className="block text-sm font-semibold">
          {t("adm.promoMax")}
          <input
            className={`${inputCls} mt-1`}
            inputMode="numeric"
            value={edit.max_uses ?? ""}
            onChange={(e) => setEdit({ ...edit, max_uses: e.target.value.replace(/\D/g, "") ? n(e.target.value) : null })}
          />
        </label>
        <div>
          <span className="text-sm font-semibold">{t("adm.promoPlans")}</span>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {PLAN_IDS.map((id) => {
              const on = edit.plans.includes(id);
              return (
                <button
                  type="button"
                  key={id}
                  aria-pressed={on}
                  onClick={() => setEdit({ ...edit, plans: on ? edit.plans.filter((x) => x !== id) : [...edit.plans, id] })}
                  className={`h-10 rounded-xl border-2 text-sm font-semibold ${on ? "border-brand bg-brand-50 text-brand-dark" : "border-line"}`}
                >
                  {planName[id]}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">{t("adm.promoEnabled")}</span>
          <Toggle label={t("adm.promoEnabled")} checked={edit.enabled} onChange={(v) => setEdit({ ...edit, enabled: v })} />
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => setEdit(null)}>
            {t("common.cancel")}
          </Button>
          <Button disabled={busy || edit.code.length < 3 || edit.value < 1} onClick={save}>
            {t("common.save")}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <p className="rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">{t("adm.promoHint")}</p>
      <Button
        className="w-full"
        onClick={() =>
          setEdit({ id: null, code: "", note: "", city: "all", starts_on: today(), ends_on: plus(today(), 30), kind: "free_days", value: 30, max_uses: null, plans: [], enabled: true })
        }
      >
        <Plus size={18} /> {t("adm.promoAdd")}
      </Button>
      {list.map((p) => (
        <Card key={p.id} className={`p-3 ${p.enabled ? "" : "opacity-60"}`}>
          <div className="flex items-start gap-3">
            <Ticket size={22} className="mt-0.5 shrink-0 text-brand" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <b className="font-mono text-lg">{p.code}</b>
                <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">{valueText(p)}</span>
                {!p.enabled && <span className="text-xs font-semibold text-muted">{t("adm.promoOff")}</span>}
              </div>
              {p.note && <p className="text-sm">{p.note}</p>}
              <p className="text-xs text-muted">
                {cityName(p.city)} · {p.starts_on} — {p.ends_on} · {p.plans.length ? p.plans.map((x) => planName[x]).join(", ") : t("adm.allPlans")}
              </p>
              <p className="mt-1 text-sm font-semibold">
                {t("adm.promoStats")
                  .replace("{r}", String(p.registrations ?? 0))
                  .replace("{a}", String(p.activations ?? 0))
                  .replace("{max}", p.max_uses ? ` / ${p.max_uses}` : "")
                  .replace("{p}", String(p.payments ?? 0))}
              </p>
            </div>
            <button type="button" aria-label={t("prof.editBtn")} onClick={() => setEdit(p)} className="rounded-xl p-2 text-brand-dark hover:bg-brand-50">
              <Pencil size={18} />
            </button>
          </div>
        </Card>
      ))}
    </div>
  );
}
