"use client";

// Выбор тарифа. Цены, бесплатный период и платная подписка задаются в админке по каждому городу.
// Сервер (choose_plan) сам решает: тариф бесплатный (период / гарантия / город бесплатный) или нужна оплата.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { OnbLayout } from "@/components/Onboarding";
import { Button, Segmented } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { formatTenge } from "@/lib/settings";
import { useCity } from "@/lib/city";
import { useCityConf } from "@/lib/subscription";
import { CityOffer } from "@/components/PlanStatus";
import { cities, DEFAULT_CITY } from "@/data/cities";
import { inputCls } from "@/components/ui";
import { TariffCards } from "@/components/TariffCards";
import { PromoInput } from "@/components/PromoInput";
import { usePlans, type PlanId } from "@/lib/pro";

export default function SubscriptionPage() {
  const { t, lang } = useI18n();
  const { city: headerCity } = useCity();
  const [city, setCity] = useState(headerCity === "all" ? DEFAULT_CITY : headerCity);
  const { conf, guarantee } = useCityConf(city);
  const [msg, setMsg] = useState("");
  const { setRole, role, ready } = useStore();
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [kind, setKind] = useState<"master" | "company">("master");
  const [plan, setPlan] = useState<PlanId>("master");
  const { plans } = usePlans();

  return (
    <OnbLayout step={3}>
      <div className="mt-2 text-center">
        <h1 className="text-3xl font-extrabold">{t("sub.title")}</h1>
        <p className="mx-auto mt-2 max-w-xs text-muted">{t("sub.sub")}</p>
      </div>

      <div className="mt-6">
        <Segmented
          value={kind}
          onChange={(k) => {
            setKind(k);
            setPlan(k);
          }}
          options={[
            { value: "master", label: t("sub.master") },
            { value: "company", label: t("sub.company") },
          ]}
        />
      </div>

      <div className="mt-5">
        <TariffCards kind={kind} plans={plans} conf={conf} value={plan} onChange={setPlan} />
      </div>
      {ready && role !== "guest" && (
        <div className="mt-4">
          <PromoInput plan={plan} city={city} />
        </div>
      )}

      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm font-semibold">{t("plan.city")}</span>
        <select className={inputCls} value={city} onChange={(e) => setCity(e.target.value)}>
          {[...cities]
            .sort((a, b) => a[lang].localeCompare(b[lang], lang === "kk" ? "kk" : "ru"))
            .map((c) => (
              <option key={c.key} value={c.key}>
                {c[lang]}
              </option>
            ))}
        </select>
      </label>

      <div className="mt-3">
        <CityOffer conf={conf} guarantee={guarantee} />
      </div>

      {msg && <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{msg}</p>}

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
            setMsg("");
            const res = await setRole(plan, city);
            setBusy(false);
            if (res.status === "active") router.push("/profile");
            else if (res.status === "pro_payment_required") {
              setMsg(t("pro.payRequired").replace("{price}", formatTenge(res.price ?? 0)));
            } else if (res.status === "payment_required") setMsg(t("plan.payRequired").replace("{price}", formatTenge(res.price ?? 0)));
            else setMsg(t("plan.error"));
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
