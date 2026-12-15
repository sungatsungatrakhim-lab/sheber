"use client";

// Срок размещения заказа (ТЗ: 7 дней в каталоге, одно бесплатное продление,
// 24 часа на ответ, потом заказ удаляется). Видит только автор заказа.

import { useState } from "react";
import { Clock, Hourglass } from "lucide-react";
import { Button } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import type { Order } from "@/data/mock";

const pad = (n: number) => String(n).padStart(2, "0");
const day = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
};
const dayTime = (ms: number) => {
  const d = new Date(ms);
  return `${day(ms)} в ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function OrderTimer({ order, compact = false }: { order: Order; compact?: boolean }) {
  const { t } = useI18n();
  const { reload } = useData();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (order.closedAt) return null;

  if (order.status === "expired") {
    const extend = async () => {
      setBusy(true);
      setError("");
      const { error: err } = await supabase.rpc("extend_order", { p_id: order.id });
      if (err) setError(t("ord.extendErr"));
      await reload();
      setBusy(false);
    };
    return (
      <div className="space-y-2 rounded-2xl bg-amber-50 p-3 text-amber-900">
        <div className="flex items-start gap-2">
          <Hourglass size={18} className="mt-0.5 shrink-0" />
          <div className="text-sm">
            <b className="block">{t("ord.expiredTitle")}</b>
            {!compact && t("ord.expiredText").replace("{date}", order.offerUntil ? dayTime(order.offerUntil) : "")}
          </div>
        </div>
        {!order.extended && (
          <Button className="w-full" disabled={busy} onClick={extend}>
            {busy ? t("auth.loading") : t("ord.extend")}
          </Button>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    );
  }

  if (order.status !== "approved" || !order.activeUntil) return null;
  return (
    <div className="flex items-start gap-1.5 text-sm text-muted">
      <Clock size={15} className="mt-0.5 shrink-0" />
      <span>{order.extended ? t("ord.lastPeriod").replace("{date}", day(order.activeUntil)) : t("ord.activeUntil").replace("{date}", day(order.activeUntil))}</span>
    </div>
  );
}
