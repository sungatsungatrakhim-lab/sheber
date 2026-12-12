"use client";

// Выбор тарифа. Цены и бесплатный период задаются в админке (таблица settings).
// Оплата подключится позже — сейчас тариф включается сразу.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, Crown, Gift, Info } from "lucide-react";
import { OnbLayout } from "@/components/Onboarding";
import { Button, Segmented } from "@/components/ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { formatDate, formatTenge, useSettings } from "@/lib/settings";

export default function SubscriptionPage() {
  const { t, lang } = useI18n();
  const st = useSettings();
  const { setRole, role, ready } = useStore();
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [plan, setPlan] = useState<"master" | "company">("master");

  const tariffs = [
    { id: "master" as const, icon: Crown, title: t("sub.masterTariff"), price: formatTenge(st.master_price), items: ["sub.m1", "sub.m2", "sub.m3", "sub.m4", "sub.m5"] as DictKey[] },
    { id: "company" as const, icon: Building2, title: t("sub.companyTariff"), price: formatTenge(st.company_price), items: ["sub.c1", "sub.c2", "sub.c3", "sub.c4", "sub.c5"] as DictKey[] },
  ];

  return (
    <OnbLayout step={3}>
      <div className="mt-2 text-center">
        <h1 className="text-3xl font-extrabold">{t("sub.title")}</h1>
        <p className="mx-auto mt-2 max-w-xs text-muted">{t("sub.sub")}</p>
      </div>

      <div className="mt-6">
        <Segmented
          value={plan}
          onChange={setPlan}
          options={[
            { value: "master", label: t("sub.master") },
            { value: "company", label: t("sub.company") },
          ]}
        />
      </div>

      <div className="mt-4 space-y-3">
        {tariffs.map(({ id, icon: Icon, title, price, items }) => {
          const on = plan === id;
          return (
            <button type="button"
              key={id}
              onClick={() => setPlan(id)}
              aria-pressed={on}
              className={`w-full rounded-3xl border-2 p-4 text-left transition ${on ? "border-brand bg-brand-50" : "border-line bg-white"}`}
            >
              <div className="flex items-center gap-3">
                <Icon size={32} className={id === "master" ? "text-amber-500" : "text-brand"} />
                <div>
                  <div className="font-bold">{title}</div>
                  <div className="text-2xl font-extrabold text-brand-dark">
                    {price} <span className="text-base font-semibold text-muted">{t("sub.perMonth")}</span>
                  </div>
                </div>
              </div>
              <ul className="mt-3 space-y-1.5">
                {items.map((k) => (
                  <li key={k} className="flex items-center gap-2 text-sm">
                    <Check size={16} className="shrink-0 text-brand" strokeWidth={3} /> {t(k)}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      {st.freeNow ? (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">
          <Gift size={16} className="mt-0.5 shrink-0" />
          <span>
            <b>{t("sub.freeUntil").replace("{date}", formatDate(st.free_end, lang))}</b>
            <span className="block">{t("sub.freeUntilSub")}</span>
          </span>
        </p>
      ) : (
      <p className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
        <Info size={16} className="mt-0.5 shrink-0" /> {t("sub.paySoon")}
      </p>
      )}

      <div className="mt-6 space-y-3">
        <Button
          className="w-full"
          disabled={busy}
          onClick={async () => {
            if (ready && role === "guest") {
              router.push("/login");
              return;
            }
            setBusy(true);
            await setRole(plan);
            router.push("/profile");
          }}
        >
          {t("sub.choose")}
        </Button>
        <Button href="/" variant="outline" className="w-full">
          {t("sub.skip")}
        </Button>
      </div>
    </OnbLayout>
  );
}
