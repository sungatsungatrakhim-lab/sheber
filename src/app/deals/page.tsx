"use client";

// Заявки и заказы: входящие запросы мастеру, заказы в работе, завершённые (с отзывами)

import { useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { BackHeader, Button, Segmented } from "@/components/ui";
import { DealCard } from "@/components/DealCard";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useDeals } from "@/lib/deals";

type Tab = "new" | "active" | "done";

export default function DealsPage() {
  const { t } = useI18n();
  const { role } = useStore();
  const { deals } = useDeals();
  const [tab, setTab] = useState<Tab>("new");
  // /deals?tab=done — сразу «Завершённые» (из плитки «Выполнено» в профиле)
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("tab");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (v === "done" || v === "active") setTab(v);
  }, []);

  const groups: Record<Tab, typeof deals> = {
    new: deals.filter((d) => d.status === "requested"),
    active: deals.filter((d) => d.status === "accepted"),
    done: deals.filter((d) => !["requested", "accepted"].includes(d.status)),
  };
  const list = groups[tab];

  return (
    <AppShell header={false}>
      <BackHeader title={t("deal.title")} fallback="/profile" />
      <Page className="max-w-2xl space-y-4 pt-4">
        {role === "guest" ? (
          <div className="rounded-3xl bg-white p-8 text-center">
            <p className="text-muted">{t("prof.guestSub")}</p>
            <Button href="/login" className="mt-4">
              {t("common.login")}
            </Button>
          </div>
        ) : (
          <>
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: "new", label: t("deal.tabNew"), count: groups.new.length },
                { value: "active", label: t("deal.tabActive"), count: groups.active.length },
                { value: "done", label: t("deal.tabDone"), count: groups.done.length },
              ]}
            />
            <div className="space-y-3">
              {list.map((d) => (
                <DealCard key={d.id} deal={d} />
              ))}
            </div>
            {list.length === 0 && (
              <div className="rounded-3xl bg-white p-8 text-center">
                <ClipboardCheck size={44} className="mx-auto text-brand" />
                <p className="mt-3 font-semibold">{t("deal.empty")}</p>
                <p className="mt-1 text-sm text-muted">{t("deal.emptySub")}</p>
              </div>
            )}
          </>
        )}
      </Page>
    </AppShell>
  );
}
