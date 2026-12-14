"use client";

// Плашки о подписке: условия в выбранном городе и статус моей подписки
import { CalendarCheck, Gift, Info, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/settings";
import { freeNow, type CityConf, type GuaranteeLeft, type MySubscription } from "@/lib/subscription";

// Что сейчас действует в городе: гарантия первым N, бесплатный период, платно или бесплатно
export function CityOffer({ conf, guarantee }: { conf: CityConf | null; guarantee: GuaranteeLeft | null }) {
  const { t, lang } = useI18n();
  if (!conf) return null;
  return (
    <div className="space-y-2">
      {guarantee && guarantee.left > 0 && (
        <p className="flex items-start gap-2 rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" />
          <span>
            <b>
              {t("plan.guarantee").replace("{max}", String(guarantee.max)).replace("{months}", String(guarantee.months))}
            </b>
            <span className="block">{t("plan.guaranteeLeft").replace("{left}", String(guarantee.left))}</span>
          </span>
        </p>
      )}
      {freeNow(conf) ? (
        <p className="flex items-start gap-2 rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">
          <Gift size={16} className="mt-0.5 shrink-0" />
          <span>
            <b>{t("sub.freeUntil").replace("{date}", formatDate(conf.free_end, lang))}</b>
            <span className="block">{t("sub.freeUntilSub")}</span>
          </span>
        </p>
      ) : !conf.paid_enabled ? (
        <p className="flex items-start gap-2 rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">
          <Gift size={16} className="mt-0.5 shrink-0" /> {t("plan.freeCity")}
        </p>
      ) : (
        <p className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
          <Info size={16} className="mt-0.5 shrink-0" /> {t("plan.paidCity")}
        </p>
      )}
    </div>
  );
}

const SOURCE_KEY = {
  free_period: "plan.srcFree",
  guarantee: "plan.srcGuarantee",
  free_city: "plan.srcFreeCity",
  payment: "plan.srcPayment",
  admin: "plan.srcAdmin",
} as const;

// Статус моей подписки
export function MyPlanStatus({ sub }: { sub: MySubscription | null }) {
  const { t, lang } = useI18n();
  if (!sub || sub.plan === "user") return null;
  const day = (iso: string) => formatDate(iso.slice(0, 10), lang);
  if (!sub.active)
    return (
      <p className="rounded-2xl bg-red-50 p-3 text-sm text-danger">
        <b>{t("plan.inactive")}</b>
        <span className="block">{t("plan.inactiveSub")}</span>
      </p>
    );
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">
      <CalendarCheck size={16} className="mt-0.5 shrink-0" />
      <span>
        <b>{sub.until ? t("plan.activeUntil").replace("{date}", day(sub.until)) : t("plan.activeNoLimit")}</b>
        {sub.source && <span className="block">{t(SOURCE_KEY[sub.source])}</span>}
      </span>
    </p>
  );
}
