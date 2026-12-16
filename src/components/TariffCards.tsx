"use client";

// Карточки тарифов: базовый и PRO для мастера или компании.
// Состав пакетов берётся из базы (админка → Тарифы), цены — из настроек города.
import { Check, Crown, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatTenge } from "@/lib/settings";
import { planFeatures, type Plan, type PlanId } from "@/lib/pro";
import type { CityConf } from "@/lib/subscription";

export const planPrice = (id: PlanId, conf: CityConf | null) => {
  const fallback = { master: 2000, master_pro: 3500, company: 4000, company_pro: 7000 }[id];
  if (!conf) return fallback;
  return { master: conf.master_price, master_pro: conf.master_pro_price, company: conf.company_price, company_pro: conf.company_pro_price }[id] ?? fallback;
};

export function TariffCards({
  kind,
  plans,
  conf,
  value,
  onChange,
  current,
}: {
  kind: "master" | "company";
  plans: Plan[];
  conf: CityConf | null;
  value: PlanId;
  onChange: (id: PlanId) => void;
  current?: PlanId; // действующий тариф — подписываем «Ваш тариф»
}) {
  const { t, lang } = useI18n();
  const ids: PlanId[] = kind === "master" ? ["master", "master_pro"] : ["company", "company_pro"];
  const names: Record<PlanId, string> = {
    master: t("sub.masterTariff"),
    master_pro: t("pro.masterPro"),
    company: t("sub.companyTariff"),
    company_pro: t("pro.companyPro"),
  };
  return (
    <div className="space-y-3">
      {ids.map((id) => {
        const on = value === id;
        const isPro = id.endsWith("_pro");
        const plan = plans.find((p) => p.id === id);
        return (
          <button
            type="button"
            key={id}
            onClick={() => onChange(id)}
            aria-pressed={on}
            className={`relative w-full rounded-3xl border-2 p-4 text-left transition ${
              on ? (isPro ? "border-amber-400 bg-amber-50" : "border-brand bg-brand-50") : "border-line bg-white"
            }`}
          >
            {isPro && (
              <span className="absolute -top-2.5 right-4 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold text-white">
                <Sparkles size={12} /> PRO
              </span>
            )}
            <div className="flex items-center gap-3">
              <Crown size={30} className={isPro ? "text-amber-500" : "text-brand"} />
              <div className="flex-1">
                <div className="font-bold">
                  {names[id]}
                  {current === id && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-dark">{t("pro.yours")}</span>}
                </div>
                <div className="text-2xl font-extrabold text-brand-dark">
                  {formatTenge(planPrice(id, conf))} <span className="text-base font-semibold text-muted">{t("sub.perMonth")}</span>
                </div>
              </div>
            </div>
            <ul className="mt-3 space-y-1.5">
              {planFeatures(plan, lang).map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm">
                  <Check size={16} className={`mt-0.5 shrink-0 ${isPro ? "text-amber-500" : "text-brand"}`} strokeWidth={3} /> {f}
                </li>
              ))}
            </ul>
          </button>
        );
      })}
    </div>
  );
}
