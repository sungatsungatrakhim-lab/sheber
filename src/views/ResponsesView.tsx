"use client";

// Отклики на заказ: заказчик выбирает одного исполнителя

import { notFound } from "next/navigation";
import { Wallet } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { BackHeader, Card } from "@/components/ui";
import { usePriceText } from "@/components/Cards";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/data";
import { LoadingPage } from "@/components/Loading";
import { ResponderRow } from "./OrderView";

export function ResponsesView({ id }: { id: string }) {
  const { t, tr } = useI18n();
  const price = usePriceText();
  const { orders, loading } = useData();
  const order = orders.find((o) => o.id === id);
  if (loading) return <LoadingPage header={false} />;
  if (!order) notFound();

  return (
    <AppShell header={false}>
      <BackHeader title={t("card.responses")} fallback={`/orders/${id}`} />
      <Page className="max-w-2xl space-y-4 pt-4">
        <Card className="p-4">
          <h1 className="text-lg font-extrabold">{tr(order.title)}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm">
            <Wallet size={16} className="text-brand" />
            <span className="text-muted">{t("common.budget")}:</span>
            <b>{price(order.budgetFrom, order.budgetTo, order.negotiable)}</b>
          </p>
        </Card>

        <div className="rounded-3xl bg-brand-50 p-4">
          <p className="font-bold text-brand-dark">{t("card.noChoice")}</p>
          <p className="text-sm text-muted">{t("card.noChoiceSub")}</p>
        </div>

        <h2 className="font-bold">
          {t("card.responses")}: {order.responses.length}
        </h2>
        <div className="space-y-2">
          {order.responses.map((pid) => (
            <ResponderRow key={pid} personId={pid} orderId={order.id} />
          ))}
        </div>
      </Page>
    </AppShell>
  );
}
