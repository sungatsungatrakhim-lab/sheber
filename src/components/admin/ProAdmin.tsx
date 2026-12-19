"use client";

// Админка для тарифов PRO: состав пакетов, выдача PRO пользователю, проверка спецпредложений.
import { useCallback, useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { Button, Card, Toggle, inputCls } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { usePlans, type Plan, type PlanId } from "@/lib/pro";
import { useData } from "@/lib/data";

/* ——— Состав тарифов (Админка → Тарифы) ——— */
export function PlansEditor() {
  const { t } = useI18n();
  const { plans, reload } = usePlans();
  const [edit, setEdit] = useState<(Plan & { ru: string; kk: string }) | null>(null);
  const [days, setDays] = useState(3);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    supabase
      .from("settings")
      .select("promo_days")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data }) => setDays(Number(data?.promo_days) || 3));
  }, []);

  const names: Record<PlanId, string> = { master: t("sub.masterTariff"), master_pro: t("pro.masterPro"), company: t("sub.companyTariff"), company_pro: t("pro.companyPro") };
  const order: PlanId[] = ["master", "master_pro", "company", "company_pro"];
  const n = (v: string, max: number) => Math.min(max, Number(v.replace(/\D/g, "")) || 0);

  const save = async () => {
    if (!edit) return;
    setBusy(true);
    setMsg("");
    const { error } = await supabase.rpc("admin_set_plan", {
      p_id: edit.id,
      p_features_ru: edit.ru.split("\n"),
      p_features_kk: edit.kk.split("\n"),
      p_max_services: edit.max_services,
      p_max_photos: Math.max(1, edit.max_photos),
      p_promos: edit.promos_per_month,
      p_offers: edit.offers_per_month,
      p_badge: edit.badge,
      p_priority: edit.priority,
      p_ext_stats: edit.ext_stats,
      p_promo_days: Math.min(30, Math.max(1, days)),
    });
    setBusy(false);
    if (error) return setMsg(t("deal.errGeneric"));
    setEdit(null);
    setMsg(t("adm.saved"));
    reload();
  };

  return (
    <Card className="space-y-3 p-4">
      <div>
        <div className="font-bold">{t("adm.plansTitle")}</div>
        <div className="text-xs text-muted">{t("adm.plansHint")}</div>
      </div>
      {order.map((id) => {
        const p = plans.find((x) => x.id === id);
        if (!p) return null;
        if (edit?.id === id)
          return (
            <div key={id} className="space-y-3 rounded-2xl border-2 border-brand p-3">
              <div className="font-bold">{names[id]}</div>
              <label className="block text-sm font-semibold">
                {t("adm.planFeatures")}
                <textarea className={`${inputCls} mt-1 h-36 resize-y py-3`} value={edit.ru} onChange={(e) => setEdit({ ...edit, ru: e.target.value })} />
              </label>
              <label className="block text-sm font-semibold">
                {t("adm.planFeaturesKk")}
                <textarea className={`${inputCls} mt-1 h-36 resize-y py-3`} value={edit.kk} onChange={(e) => setEdit({ ...edit, kk: e.target.value })} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ["max_services", t("adm.maxServices"), 100],
                    ["max_photos", t("adm.maxPhotos"), 50],
                    ["promos_per_month", t("adm.promos"), 100],
                    ["offers_per_month", t("adm.offers"), 20],
                  ] as const
                ).map(([k, label, max]) => (
                  <label key={k} className="block text-sm font-semibold">
                    {label}
                    <input className={`${inputCls} mt-1`} inputMode="numeric" value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: n(e.target.value, max) })} />
                  </label>
                ))}
              </div>
              {(
                [
                  ["badge", t("adm.badge")],
                  ["priority", t("adm.priority")],
                  ["ext_stats", t("adm.extStats")],
                ] as const
              ).map(([k, label]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold">{label}</span>
                  <Toggle label={label} checked={edit[k]} onChange={(v) => setEdit({ ...edit, [k]: v })} />
                </div>
              ))}
              <label className="block text-sm font-semibold">
                {t("adm.promoDays")}
                <input className={`${inputCls} mt-1`} inputMode="numeric" value={days} onChange={(e) => setDays(n(e.target.value, 30))} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => setEdit(null)}>
                  {t("common.cancel")}
                </Button>
                <Button disabled={busy} onClick={save}>
                  {t("common.save")}
                </Button>
              </div>
            </div>
          );
        return (
          <button
            type="button"
            key={id}
            onClick={() => setEdit({ ...p, ru: p.features_ru.join("\n"), kk: p.features_kk.join("\n") })}
            className="block w-full rounded-2xl border border-line p-3 text-left hover:border-brand"
          >
            <div className="font-bold">{names[id]}</div>
            <div className="mt-1 text-xs text-muted">
              {t("adm.maxServices")}: {p.max_services} · {t("adm.maxPhotos")}: {p.max_photos} · {t("adm.promos")}: {p.promos_per_month} · {t("adm.offers")}: {p.offers_per_month}
            </div>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {p.features_ru.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </button>
        );
      })}
      {msg && <p className="text-center text-sm font-semibold text-brand-dark">{msg}</p>}
    </Card>
  );
}

/* ——— Выдача PRO (Админка → Пользователи) ——— */
// Цена разового продвижения для мастеров без PRO (срок — тот же, что у продвижений PRO)
export function PromoPriceEditor() {
  const { t } = useI18n();
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    supabase.rpc("promo_offer").then(({ data }) => setPrice(String((data as { price?: number } | null)?.price ?? 1000)));
  }, []);
  const save = async () => {
    setBusy(true);
    setMsg("");
    const { error } = await supabase.rpc("admin_set_promo_price", { p_price: Number(price.replace(/\D/g, "")) || 0 });
    setBusy(false);
    setMsg(error ? t("deal.errGeneric") : t("adm.saved"));
  };
  return (
    <Card className="space-y-3 p-4">
      <div>
        <div className="font-bold">{t("promo.adminTitle")}</div>
        <div className="text-xs text-muted">{t("promo.adminHint")}</div>
      </div>
      <label className="block text-sm font-semibold">
        {t("promo.adminPrice")}
        <input className={`${inputCls} mt-1`} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").slice(0, 7))} />
      </label>
      <Button className="w-full" disabled={busy || price === ""} onClick={save}>
        {t("common.save")}
      </Button>
      {msg && <p className="text-sm font-semibold text-brand-dark">{msg}</p>}
    </Card>
  );
}

export function GrantPro({ id, onDone }: { id: string; onDone: () => void }) {
  const { t, lang } = useI18n();
  const [months, setMonths] = useState(1);
  const [busy, setBusy] = useState(false);
  const [proUntil, setProUntil] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from("profiles").select("pro_until").eq("id", id).maybeSingle();
    const v: string | null = data?.pro_until ?? null;
    // показываем только действующий PRO
    setProUntil(v && new Date(v).getTime() > Date.now() ? v : null);
  }, [id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  const run = async (m: number) => {
    setBusy(true);
    await supabase.rpc("admin_grant_pro", { p_id: id, p_months: m });
    setBusy(false);
    load();
    onDone();
  };
  const active = !!proUntil;
  return (
    <div className="space-y-2 rounded-2xl bg-amber-50 p-3">
      {active && (
        <p className="text-sm font-semibold text-amber-900">
          {t("pro.until").replace("{date}", new Date(proUntil!).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU"))}
        </p>
      )}
      <div className="flex items-center gap-2">
        <select className={`${inputCls} h-10 flex-1`} aria-label={t("adm.grantMonths")} value={months} onChange={(e) => setMonths(Number(e.target.value))}>
          {[1, 2, 3, 6, 12].map((m) => (
            <option key={m} value={m}>
              {m} {t("adm.monthsShort")}
            </option>
          ))}
        </select>
        <Button size="sm" disabled={busy} onClick={() => run(months)}>
          {t("adm.grantPro")}
        </Button>
      </div>
      {active && (
        <Button size="sm" variant="outline" className="w-full" disabled={busy} onClick={() => run(0)}>
          {t("adm.revokePro")}
        </Button>
      )}
    </div>
  );
}

/* ——— Проверка спецпредложений (Админка → Модерация) ——— */
interface OfferRow {
  id: number;
  owner_id: string;
  service_id: string;
  text_ru: string;
  text_kk: string;
  created_at: string;
}

export function OffersModeration() {
  const { t, tr } = useI18n();
  const { services, findPerson } = useData();
  const [rows, setRows] = useState<OfferRow[]>([]);
  const [reason, setReason] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data } = await supabase.from("special_offers").select("*").eq("status", "pending").order("created_at");
    setRows((data as OfferRow[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  if (!rows.length) return null;

  const act = async (id: number, approve: boolean) => {
    setBusy(true);
    await supabase.rpc("admin_moderate_offer", { p_id: id, p_approve: approve, p_reason: reason[id] ?? null });
    setBusy(false);
    load();
  };

  return (
    <section className="space-y-2">
      <h3 className="font-bold">
        {t("adm.offersTitle")} ({rows.length})
      </h3>
      {rows.map((o) => {
        const s = services.find((x) => x.id === o.service_id);
        return (
          <Card key={o.id} className="space-y-2 p-3">
            <p className="font-extrabold text-amber-900">{o.text_ru}</p>
            {o.text_kk && <p className="text-sm text-amber-900">{o.text_kk}</p>}
            <p className="text-sm text-muted">
              {findPerson(o.owner_id)?.name} · {s ? tr(s.title) : o.service_id}
            </p>
            <input className={`${inputCls} h-10`} placeholder={t("adm.offerReject")} value={reason[o.id] ?? ""} onChange={(e) => setReason({ ...reason, [o.id]: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" disabled={busy} onClick={() => act(o.id, true)}>
                <Check size={16} /> {t("adm.approve")}
              </Button>
              <Button size="sm" variant="outline" disabled={busy || !(reason[o.id] ?? "").trim()} onClick={() => act(o.id, false)}>
                <X size={16} /> {t("adm.reject")}
              </Button>
            </div>
          </Card>
        );
      })}
    </section>
  );
}
