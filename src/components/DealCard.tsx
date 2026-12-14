"use client";

// Карточка заказа между заказчиком и мастером: статус и кнопки по ситуации
// (принять/отклонить, завершить/отменить, оставить отзыв)

import { useState } from "react";
import Link from "next/link";
import { CircleCheck, Clock, MessageCircle, Star, X } from "lucide-react";
import { Avatar, Button, inputCls } from "./ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/data";
import { dealErrorKey, useDeals, type Deal } from "@/lib/deals";

const statusStyle: Record<Deal["status"], { cls: string; key: DictKey }> = {
  requested: { cls: "bg-amber-50 text-amber-800", key: "deal.st.requested" },
  accepted: { cls: "bg-brand-50 text-brand-dark", key: "deal.st.accepted" },
  completed: { cls: "bg-gray-100 text-ink", key: "deal.st.completed" },
  declined: { cls: "bg-red-50 text-danger", key: "deal.st.declined" },
  expired: { cls: "bg-red-50 text-danger", key: "deal.st.expired" },
  cancelled: { cls: "bg-red-50 text-danger", key: "deal.st.cancelled" },
};

function hoursLeft(ts: number, lang: "ru" | "kk") {
  const ms = ts - Date.now();
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const [hh, mm] = lang === "kk" ? ["сағ", "мин"] : ["ч", "мин"];
  return h > 0 ? `${h} ${hh} ${m} ${mm}` : `${Math.max(m, 1)} ${mm}`;
}

export function DealCard({ deal, compact = false }: { deal: Deal; compact?: boolean }) {
  const { t, lang } = useI18n();
  const { myId } = useStore();
  const { findPerson, reviews } = useData();
  const { respond, finish, review, deleteReview } = useDeals();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [askCancel, setAskCancel] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const iAmPro = deal.proId === myId;
  const other = findPerson(iAmPro ? deal.clientId : deal.proId);
  const myReview = reviews.find((r) => r.dealId === deal.id && r.authorId === myId);
  const [stars, setStars] = useState(myReview?.rating ?? 5);
  const [text, setText] = useState(myReview?.text.ru ?? "");
  const st = statusStyle[deal.status];
  const href = deal.kind === "service" ? `/services/${deal.refId}` : `/orders/${deal.refId}`;

  const act = async (fn: () => Promise<string | null>) => {
    setBusy(true);
    setError("");
    const err = await fn();
    setBusy(false);
    if (err) setError(t(dealErrorKey(err)));
    return !err;
  };

  return (
    <div className="rounded-3xl border border-line bg-white p-4">
      <div className="flex items-start gap-3">
        {!compact && <Avatar name={other?.name ?? "—"} size={44} company={other?.type === "company"} personId={other?.id} />}
        <div className="min-w-0 flex-1">
          <Link href={href} className="block truncate font-bold hover:underline">
            {deal.title}
          </Link>
          {!compact && (
            <div className="text-sm text-muted">
              {iAmPro ? t("deal.client") : t("deal.pro")}: {other?.name ?? "—"}
            </div>
          )}
          <span className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${st.cls}`}>
            {deal.status === "requested" ? <Clock size={13} /> : deal.status === "accepted" ? <CircleCheck size={13} /> : null}
            {t(st.key)}
            {deal.status === "requested" && ` · ${t("deal.left")} ${hoursLeft(deal.expiresAt, lang)}`}
          </span>
        </div>
        {!compact && deal.chatId && (
          <Link href={`/chats/${deal.chatId}`} aria-label={t("card.write")} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-brand hover:bg-brand-50">
            <MessageCircle size={20} />
          </Link>
        )}
      </div>

      {/* Подсказка, что делать дальше */}
      {deal.status === "requested" && (
        <p className="mt-3 text-sm text-muted">{iAmPro ? t("deal.hintProRequested") : t("deal.hintClientRequested")}</p>
      )}

      <div className="mt-3 space-y-2">
        {deal.status === "requested" && iAmPro && (
          <div className="grid grid-cols-2 gap-2">
            <Button size="md" disabled={busy} onClick={() => act(() => respond(deal.id, true))}>
              {t("deal.accept")}
            </Button>
            <Button size="md" variant="outline" disabled={busy} onClick={() => act(() => respond(deal.id, false))}>
              {t("deal.decline")}
            </Button>
          </div>
        )}

        {deal.status === "accepted" && (
          <div className="grid grid-cols-2 gap-2">
            <Button size="md" disabled={busy} onClick={() => act(() => finish(deal.id, true))}>
              {t("deal.complete")}
            </Button>
            <Button size="md" variant="outline" disabled={busy} onClick={() => setAskCancel(true)}>
              {t("deal.cancel")}
            </Button>
          </div>
        )}

        {deal.status === "requested" && !iAmPro && (
          <Button size="md" variant="outline" className="w-full" disabled={busy} onClick={() => setAskCancel(true)}>
            {t("deal.cancelRequest")}
          </Button>
        )}

        {askCancel && (
          <div className="rounded-2xl bg-red-50 p-3 text-sm">
            <p className="font-semibold text-danger">{t("deal.cancelQ")}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button size="sm" variant="danger" disabled={busy} onClick={async () => (await act(() => finish(deal.id, false))) && setAskCancel(false)}>
                {t("deal.cancelYes")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setAskCancel(false)}>
                {t("common.cancel")}
              </Button>
            </div>
          </div>
        )}

        {/* Отзыв — обе стороны завершённого заказа: заказчик о мастере, мастер о заказчике */}
        {deal.status === "completed" && !reviewOpen && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-brand-50 p-3">
            {myReview ? (
              <span className="text-sm font-semibold">
                <span className="flex items-center gap-1">
                  {t("deal.yourReview")}: <Star size={15} className="fill-amber-400 text-amber-400" /> {myReview.rating}
                </span>
                {myReview.published === false && <span className="block text-xs font-normal text-muted">{t("rev.pending")}</span>}
              </span>
            ) : (
              <span className="text-sm font-semibold text-brand-dark">{iAmPro ? t("rev.rateClientHint") : t("deal.leaveReviewHint")}</span>
            )}
            <Button size="sm" onClick={() => setReviewOpen(true)}>
              {myReview ? t("prof.editBtn") : t("deal.leaveReview")}
            </Button>
          </div>
        )}

        {reviewOpen && (
          <div className="space-y-3 rounded-2xl border border-line p-3">
            <div className="flex items-center justify-between">
              <span className="font-bold">{t("deal.rate")}</span>
              <button type="button" aria-label="×" onClick={() => setReviewOpen(false)} className="text-muted">
                <X size={18} />
              </button>
            </div>
            <div className="flex gap-1" role="radiogroup" aria-label={t("deal.rate")}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} role="radio" aria-checked={stars === n} aria-label={`${n}`} onClick={() => setStars(n)} className="p-1">
                  <Star size={32} className={n <= stars ? "fill-amber-400 text-amber-400" : "text-gray-300"} />
                </button>
              ))}
            </div>
            <textarea className={`${inputCls} h-24 resize-none py-3`} maxLength={1000} placeholder={t("deal.reviewPh")} value={text} onChange={(e) => setText(e.target.value)} />
            <Button
              className="w-full"
              size="md"
              disabled={busy}
              onClick={async () => (await act(() => review(deal.id, stars, text))) && setReviewOpen(false)}
            >
              {t("deal.publishReview")}
            </Button>
            {myReview && (
              <Button
                className="w-full"
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={async () => (await act(() => deleteReview(deal.id))) && setReviewOpen(false)}
              >
                {t("deal.deleteReview")}
              </Button>
            )}
          </div>
        )}

        {error && <p className="text-center text-sm text-danger">{error}</p>}
      </div>
    </div>
  );
}
