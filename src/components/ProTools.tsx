"use client";

// Инструменты под услугой в «Мои услуги»: продвижение в ТОП и спецпредложение (PRO),
// для мастеров без PRO — разовое платное продвижение.
import { useEffect, useState } from "react";
import { BadgePercent, Rocket } from "lucide-react";
import { Button, inputCls } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { formatTenge } from "@/lib/settings";
import type { MyPro } from "@/lib/pro";
import { useSiteConfig } from "@/lib/siteConfig";
import type { Service } from "@/data/mock";

// Разовое продвижение за деньги для мастеров без PRO (цена и срок — из админки «Тарифы»)
function PaidPromotion({ service }: { service: Service }) {
  const { t, lang } = useI18n();
  const [offer, setOffer] = useState<{ price: number; days: number; enabled: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [now] = useState(() => Date.now());
  useEffect(() => {
    supabase.rpc("promo_offer").then(({ data }) => setOffer((data as { price: number; days: number; enabled: boolean }) ?? null));
  }, []);
  if (!offer?.enabled) return null;
  const boosted = service.boostedUntil && service.boostedUntil > now;
  const date = (ms: number) => new Date(ms).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric", month: "long" });
  const buy = async () => {
    setBusy(true);
    setMsg("");
    const { data, error } = await supabase.rpc("buy_promotion", { p_id: service.id });
    setBusy(false);
    if (error) return setMsg(t("pro.promoErr"));
    const r = data as { status: string; price: number; days: number };
    if (r.status === "payment_required") setMsg(t("promo.payRequired").replace("{price}", formatTenge(r.price)).replace("{days}", String(r.days)));
  };
  return (
    <div className="mt-2 space-y-2 border-t border-line pt-2">
      {boosted ? (
        <span className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-amber-50 text-sm font-semibold text-amber-800">
          <Rocket size={16} /> {t("pro.promoted").replace("{date}", date(service.boostedUntil!))}
        </span>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={buy}
          className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 text-sm font-bold text-white hover:bg-amber-500 disabled:opacity-50"
        >
          <Rocket size={16} /> {t("promo.buy").replace("{days}", String(offer.days)).replace("{price}", formatTenge(offer.price))}
        </button>
      )}
      {msg && <p className="text-sm font-semibold text-amber-900">{msg}</p>}
    </div>
  );
}

export function ProTools({ service, my, onChange }: { service: Service; my: MyPro; onChange: () => void }) {
  const { t, lang } = useI18n();
  const { reload } = useData();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [offerOpen, setOfferOpen] = useState(false);
  const [text, setText] = useState("");
  const [textKk, setTextKk] = useState("");
  const [now] = useState(() => Date.now());
  const { feature } = useSiteConfig();
  const plan = my.plan;
  const canPromote = feature("promotions") && plan && plan.promos_per_month > 0;
  const canOffer = feature("special_offers") && plan && plan.offers_per_month > 0;
  if (!my.pro) return <PaidPromotion service={service} />;
  if (!plan || (!canPromote && !canOffer)) return null;

  const promosLeft = Math.max(0, plan.promos_per_month - my.promos_used);
  const offersLeft = Math.max(0, plan.offers_per_month - my.offers_used);
  const boosted = service.boostedUntil && service.boostedUntil > now;
  const date = (ms: number) => new Date(ms).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric", month: "long" });

  const promote = async () => {
    if (!window.confirm(t("pro.promoConfirm").replace("{days}", String(my.promo_days)).replace("{left}", String(promosLeft - 1)))) return;
    setBusy(true);
    setMsg("");
    const { error } = await supabase.rpc("promote_service", { p_id: service.id });
    if (error) setMsg(error.message.includes("no_promos") ? t("pro.promoNone") : t("pro.promoErr"));
    await reload();
    onChange();
    setBusy(false);
  };

  const sendOffer = async () => {
    setBusy(true);
    setMsg("");
    const { error } = await supabase.rpc("create_special_offer", { p_service: service.id, p_text: text, p_text_kk: textKk });
    setBusy(false);
    if (error) return setMsg(error.message.includes("no_offers") ? t("offer.none") : t("offer.err"));
    setOfferOpen(false);
    setText("");
    setTextKk("");
    setMsg(t("offer.sent"));
    onChange();
  };

  return (
    <div className="mt-2 space-y-2 border-t border-line pt-2">
      <div className={`grid gap-2 ${canOffer && canPromote ? "grid-cols-2" : "grid-cols-1"}`}>
        {!canPromote ? null : boosted ? (
          <span className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-amber-50 text-sm font-semibold text-amber-800">
            <Rocket size={16} /> {t("pro.promoted").replace("{date}", date(service.boostedUntil!))}
          </span>
        ) : (
          <button
            type="button"
            disabled={busy || promosLeft === 0}
            onClick={promote}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-amber-400 text-sm font-bold text-white hover:bg-amber-500 disabled:opacity-50"
          >
            <Rocket size={16} /> {t("pro.promote")} ({promosLeft})
          </button>
        )}
        {canOffer && (
          <button
            type="button"
            disabled={busy || offersLeft === 0}
            onClick={() => setOfferOpen((v) => !v)}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-amber-50 text-sm font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
          >
            <BadgePercent size={16} /> {t("offer.btn")} ({offersLeft})
          </button>
        )}
      </div>
      {offerOpen && (
        <div className="space-y-2 rounded-2xl bg-amber-50 p-3">
          <p className="text-xs text-amber-900">{t("offer.hint")}</p>
          <input className={inputCls} maxLength={140} placeholder={t("offer.ph")} value={text} onChange={(e) => setText(e.target.value)} />
          <input className={inputCls} maxLength={140} placeholder={t("offer.phKk")} value={textKk} onChange={(e) => setTextKk(e.target.value)} />
          <Button className="w-full" disabled={busy || text.trim().length < 5} onClick={sendOffer}>
            {t("offer.send")}
          </Button>
        </div>
      )}
      {msg && <p className="text-sm font-semibold text-amber-900">{msg}</p>}
    </div>
  );
}
