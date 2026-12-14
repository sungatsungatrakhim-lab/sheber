"use client";

// Выбор тарифа. Цены, бесплатный период и платная подписка задаются в админке по каждому городу.
// Сервер (choose_plan) сам решает: тариф бесплатный (период / гарантия / город бесплатный) или нужна оплата.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, Crown } from "lucide-react";
import { OnbLayout } from "@/components/Onboarding";
import { Button, Segmented } from "@/components/ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { formatTenge } from "@/lib/settings";
import { useCity } from "@/lib/city";
import { useCityConf } from "@/lib/subscription";
import { CityOffer } from "@/components/PlanStatus";
import { cities, DEFAULT_CITY } from "@/data/cities";
import { inputCls } from "@/components/ui";

export default function SubscriptionPage() {
  const { t, lang } = useI18n();
  const { city: headerCity } = useCity();
  const [city, setCity] = useState(headerCity === "all" ? DEFAULT_CITY : headerCity);
  const { conf, guarantee } = useCityConf(city);
  const [msg, setMsg] = useState("");
  const st = { master_price: conf?.master_price ?? 2000, company_price: conf?.company_price ?? 4000 };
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
            else if (res.status === "payment_required") setMsg(t("plan.payRequired").replace("{price}", formatTenge(res.price ?? 0)));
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
