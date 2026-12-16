"use client";

// Страница заказа (заявка клиента). Мастер видит кнопку «Откликнуться»,
// а заказчик — свои отклики.

import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Check, ChevronRight, Clock, LayoutGrid, MapPin, MessageCircle, Share2, Users, Wallet } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { Avatar, BackHeader, Card, FavButton, NewBadge, PhotoPlaceholder, Rating } from "@/components/ui";
import { usePriceText } from "@/components/Cards";
import { useI18n, type DictKey } from "@/lib/i18n";
import { placeLabel } from "@/data/cities";
import { canPostServices, useStore } from "@/lib/store";
import { findSub } from "@/data/catalog";
import { useData } from "@/lib/data";
import { LoadingPage } from "@/components/Loading";
import { RejectNote, StatusBadge } from "@/components/StatusBadge";
import { OrderTimer } from "@/components/OrderTimer";
import { WriteButton } from "@/components/WriteButton";
import { dealErrorKey, isActive, useDeals } from "@/lib/deals";
import { DealCard } from "@/components/DealCard";
import { ReportButton } from "@/components/ReportButton";
import { useState } from "react";

export function OrderView({ id }: { id: string }) {
  const { t, tr, lang } = useI18n();
  const { role, responded, respond, myId } = useStore();
  const { deals } = useDeals();
  const { orders, findPerson, loading } = useData();
  const [busy, setBusy] = useState(false);
  const price = usePriceText();
  const order = orders.find((o) => o.id === id);
  if (loading) return <LoadingPage header={false} />;
  if (!order) notFound();

  const found = findSub(order.subId);
  const customer = findPerson(order.customerId) ?? { name: "—" };
  const isMine = !!myId && order.customerId === myId;
  const isPro = canPostServices(role);
  const hasResponded = responded.includes(order.id);

  return (
    <AppShell header={false}>
      <BackHeader
        title={t("card.order")}
        fallback="/catalog?tab=orders"
        right={
          <>
            <button type="button" aria-label="Share" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-brand-50">
              <Share2 size={20} />
            </button>
            <FavButton id={order.id} />
          </>
        }
      />
      <Page className="pt-4 md:grid md:grid-cols-[1.1fr_1fr] md:gap-6">
        <div className="relative overflow-hidden rounded-3xl">
          <PhotoPlaceholder icon={found?.category.icon ?? "wrench"} src={order.photoUrls?.[0]} big className="aspect-[4/3] w-full" />
          {order.photos > 0 && (
            <span className="absolute bottom-3 right-3 rounded-lg bg-black/55 px-2 py-0.5 text-sm font-semibold text-white">1/{order.photos}</span>
          )}
        </div>

        <div className="mt-4 space-y-4 md:mt-0">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <NewBadge urgent={order.when === "urgent"} />
              {isMine && order.status !== "approved" && <StatusBadge status={order.status} />}
            </div>
            <h1 className="mt-2 text-2xl font-extrabold leading-tight">{tr(order.title)}</h1>
          </div>

          <Card className="space-y-3 p-4">
            <Row icon={<Wallet size={18} />} label={t("common.budget")} value={price(order.budgetFrom, order.budgetTo, order.negotiable)} strong />
            <Row icon={<LayoutGrid size={18} />} label={t("card.category")} value={found ? `${tr(found.category.name)} · ${tr(found.sub.name)}` : ""} />
            <Row icon={<MapPin size={18} />} label={t("create.city")} value={placeLabel(order.city, order.district, lang)} />
            <Row icon={<Calendar size={18} />} label={t("card.deadline")} value={tr(order.deadline)} />
            <Row icon={<Clock size={18} />} label={t("cat.when")} value={t(`when.${order.when}` as DictKey)} />
          </Card>

          {isMine && <RejectNote status={order.status} reason={order.rejectReason} />}
          {isMine && <OrderTimer order={order} />}

          {/* Мой заказ с исполнителем по этому объявлению (запрос/в работе/завершён) */}
          {deals
            .filter((d) => d.kind === "order" && d.refId === order.id && (isActive(d) || d.status === "completed"))
            .map((d) => (
              <DealCard key={d.id} deal={d} />
            ))}

          <section>
            <h2 className="mb-1 font-bold">{t("card.description")}</h2>
            <p className="leading-relaxed text-ink/90">{tr(order.description)}</p>
          </section>

          {isMine ? (
            <Link href={`/orders/${order.id}/responses`} className="block">
              <Card className="flex items-center gap-3 p-4 hover:border-brand-200">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand">
                  <Users size={22} />
                </span>
                <span className="flex-1">
                  <span className="block font-bold">
                    {t("card.responses")}: {order.responses.length}
                  </span>
                  <span className="text-sm text-muted">{t("card.noChoiceSub")}</span>
                </span>
                <ChevronRight className="text-muted" />
              </Card>
            </Link>
          ) : (
            <Card className="p-4">
              <h2 className="mb-3 font-bold">{t("card.customer")}</h2>
              <div className="flex items-center gap-3">
                <Avatar name={customer.name} size={48} personId={order.customerId} />
                <div>
                  <div className="font-bold">{customer.name}</div>
                  {"reviews" in customer && customer.reviews ? (
                    <Rating rating={customer.rating} reviews={customer.reviews} small />
                  ) : (
                    <div className="text-sm text-muted">{t("card.userSince")}</div>
                  )}
                </div>
              </div>
            </Card>
          )}

          {!isMine && (
            <div className="above-nav sticky z-20 -mx-4 border-t border-line bg-white px-4 py-2.5 md:mx-0 md:rounded-3xl md:border">
              {role === "guest" ? (
                <Link href="/login" className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark">
                  <MessageCircle size={20} /> {t("card.respondOrder")}
                </Link>
              ) : isPro ? (
                hasResponded ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex min-h-13 items-center justify-center gap-1.5 rounded-2xl bg-brand-50 px-2 text-center text-sm font-semibold text-brand-dark">
                      <Check size={18} className="shrink-0" /> {t("card.respondedShort")}
                    </div>
                    <WriteButton
                      kind="order"
                      refId={order.id}
                      className="flex min-h-13 items-center justify-center gap-1.5 rounded-2xl bg-brand px-2 text-sm font-bold text-white hover:bg-brand-dark"
                    >
                      <MessageCircle size={18} /> {t("card.writeCustomer")}
                    </WriteButton>
                  </div>
                ) : (
                  <button type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      const err = await respond(order.id);
                      setBusy(false);
                      if (err?.includes("too_fast")) window.alert(t("resp.tooFast"));
                    }}
                    className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark"
                  >
                    <MessageCircle size={20} /> {t("card.respondOrder")}
                  </button>
                )
              ) : (
                <div className="space-y-2 text-center">
                  <p className="text-sm text-muted">{t("card.onlyMasters")}</p>
                  <Link href="/subscription" className="flex h-12 items-center justify-center rounded-2xl border-2 border-brand font-bold text-brand hover:bg-brand-50">
                    {t("prof.buy")}
                  </Link>
                </div>
              )}
            </div>
          )}
          {!isMine && <ReportButton kind="order" targetId={order.id} className="pt-2" />}
        </div>
      </Page>
    </AppShell>
  );
}

function Row({ icon, label, value, strong }: { icon: React.ReactNode; label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-brand">{icon}</span>
      <span className="text-muted">{label}:</span>
      <span className={`flex-1 text-right ${strong ? "font-extrabold text-brand-dark" : "font-semibold"}`}>{value}</span>
    </div>
  );
}

export function ResponderRow({ personId, orderId }: { personId: string; orderId: string }) {
  const { t } = useI18n();
  const { findPerson } = useData();
  const { deals, request } = useDeals();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const p = findPerson(personId);
  if (!p) return null;
  // Последняя сделка с этим мастером по заказу и есть ли активная с кем-то
  const mine = deals.find((d) => d.kind === "order" && d.refId === orderId && d.proId === personId);
  const someoneActive = deals.some((d) => d.kind === "order" && d.refId === orderId && isActive(d));
  return (
    <Card className="flex flex-wrap items-center gap-3 p-3">
      <Avatar name={p.name} size={48} company={p.type === "company"} personId={p.id} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-bold">{p.name}</div>
        <Rating rating={p.rating} reviews={p.reviews} small />
      </div>
      <WriteButton
        kind="order"
        refId={orderId}
        withId={personId}
        ariaLabel={t("card.write")}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-brand text-brand hover:bg-brand-50"
      >
        <MessageCircle size={18} />
      </WriteButton>
      {mine && (mine.status === "requested" || mine.status === "accepted" || mine.status === "completed") ? (
        <span className="rounded-xl bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-dark">
          {mine.status === "requested" ? t("deal.requestSent") : t("deal.executor")}
        </span>
      ) : mine && (mine.status === "declined" || mine.status === "expired") ? (
        <span className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-danger">{t("deal.refused")}</span>
      ) : (
        <button type="button"
          disabled={someoneActive || busy}
          onClick={async () => {
            setBusy(true);
            const e = await request("order", orderId, personId);
            setBusy(false);
            setErr(e ? t(dealErrorKey(e)) : "");
          }}
          className="h-10 rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-40"
        >
          {t("card.choose")}
        </button>
      )}
      {err && <p role="alert" className="w-full text-center text-xs text-danger">{err}</p>}
    </Card>
  );
}
