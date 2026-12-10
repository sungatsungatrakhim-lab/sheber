"use client";

// «Заказать» на странице услуги: отправляет мастеру запрос (у него 24 часа на ответ).
// Если запрос уже отправлен или заказ в работе — показывает статус со ссылкой.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, ClipboardCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { dealErrorKey, useDeals } from "@/lib/deals";

export function OrderServiceButton({ serviceId }: { serviceId: string }) {
  const { t } = useI18n();
  const { role, myId } = useStore();
  const { deals, request } = useDeals();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const active = deals.find((d) => d.kind === "service" && d.refId === serviceId && d.clientId === myId && (d.status === "requested" || d.status === "accepted"));

  if (active)
    return (
      <Link href="/deals" className="col-span-2 flex min-h-13 items-center gap-2 rounded-2xl bg-brand-50 px-4 py-2 font-semibold text-brand-dark">
        <ClipboardCheck size={20} className="shrink-0" />
        <span className="flex-1 text-sm">{active.status === "requested" ? t("deal.orderSent") : t("deal.inWork")}</span>
        <ChevronRight size={18} />
      </Link>
    );

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          if (role === "guest") return router.push("/login");
          setBusy(true);
          const err = await request("service", serviceId);
          setBusy(false);
          setError(err ? t(dealErrorKey(err)) : "");
        }}
        className="col-span-2 flex h-13 items-center justify-center gap-2 rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark disabled:opacity-60"
      >
        <ClipboardCheck size={20} /> {busy ? t("auth.loading") : t("deal.order")}
      </button>
      {error && <p className="col-span-2 text-center text-xs text-danger">{error}</p>}
    </>
  );
}
