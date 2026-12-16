"use client";

// Поле «Есть промокод?» на выборе тарифа. Бесплатные дни начисляются сразу,
// скидка запоминается и будет учтена при оплате (когда подключат онлайн-оплату).
import { useState } from "react";
import { Ticket } from "lucide-react";
import { Button, inputCls } from "@/components/ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { formatTenge } from "@/lib/settings";
import { supabase } from "@/lib/supabase";
import type { PlanId } from "@/lib/pro";
import { useSiteConfig } from "@/lib/siteConfig";

const ERR: Record<string, DictKey> = {
  promo_not_found: "promo.errNotFound",
  promo_expired: "promo.errExpired",
  promo_city: "promo.errCity",
  promo_plan: "promo.errPlan",
  promo_used_up: "promo.errUsedUp",
  promo_already: "promo.errAlready",
};

export function PromoInput({ plan, city, onApplied }: { plan: PlanId; city: string; onApplied?: () => void }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { feature } = useSiteConfig();

  const apply = async () => {
    setBusy(true);
    setMsg(null);
    const { data, error } = await supabase.rpc("apply_promo", { p_code: code, p_plan: plan, p_city: city });
    setBusy(false);
    if (error) {
      const key = Object.keys(ERR).find((k) => error.message.includes(k));
      return setMsg({ ok: false, text: t(key ? ERR[key] : "plan.error") });
    }
    if (data.kind === "free_days") {
      const until = new Date(data.until).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU");
      setMsg({ ok: true, text: t("promo.okDays").replace("{days}", String(data.days)).replace("{date}", until) });
    } else {
      setMsg({ ok: true, text: t("promo.okDiscount").replace("{old}", formatTenge(data.price)).replace("{new}", formatTenge(data.new_price)) });
    }
    onApplied?.();
  };

  if (!feature("promo_codes")) return null;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-2 text-sm font-semibold text-brand-dark">
        <Ticket size={18} /> {t("promo.have")}
      </button>
    );

  return (
    <div className="space-y-2 rounded-2xl border border-line bg-white p-3">
      <div className="flex gap-2">
        <input
          className={`${inputCls} uppercase`}
          maxLength={30}
          placeholder={t("promo.ph")}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
        />
        <Button className="shrink-0" disabled={busy || code.length < 3} onClick={apply}>
          {t("promo.apply")}
        </Button>
      </div>
      {msg && <p className={`text-sm font-semibold ${msg.ok ? "text-brand-dark" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
