"use client";

// Карточки объявлений: услуга (предложение мастера) и заказ (заявка клиента)

import Link from "next/link";
import { Calendar, MapPin, MessageCircle, Wallet } from "lucide-react";
import { Avatar, FavButton, NewBadge, PhotoPlaceholder, ProBadge, Rating, TopBadge, Verified } from "./ui";
import { useI18n } from "@/lib/i18n";
import { placeLabel } from "@/data/cities";
import { findSub } from "@/data/catalog";
import { formatPrice, type Order, type Service } from "@/data/mock";
import { useData } from "@/lib/data";

export function usePriceText() {
  const { t } = useI18n();
  return (from?: number, to?: number, negotiable?: boolean) => {
    if (negotiable || (!from && !to)) return t("common.negotiable");
    if (from && to && from === to) return formatPrice(from);
    if (from && to) return `${formatPrice(from).replace(" ₸", "")} – ${formatPrice(to)}`;
    if (from) return `${t("common.from")} ${formatPrice(from)}`;
    return `${t("common.to")} ${formatPrice(to!)}`;
  };
}

export function ServiceCard({ service }: { service: Service }) {
  const { tr, lang } = useI18n();
  const price = usePriceText();
  const { findPerson } = useData();
  const owner = findPerson(service.ownerId);
  const cat = findSub(service.subId)?.category;

  return (
    <Link
      href={`/services/${service.id}`}
      className="group flex min-w-0 gap-3 rounded-3xl border border-line bg-white p-2.5 transition hover:border-brand-200 hover:shadow-md"
    >
      <div className="relative h-32 w-32 shrink-0 overflow-hidden rounded-2xl sm:h-36 sm:w-36">
        <PhotoPlaceholder icon={cat?.icon ?? "wrench"} src={service.photoUrls?.[0]} thumb className="h-full w-full" />
        {service.top && (
          <span className="absolute left-2 top-2">
            <TopBadge />
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col py-1 pr-1">
        <div className="flex items-start gap-2">
          <h3 className="line-clamp-3 flex-1 font-bold leading-snug [overflow-wrap:anywhere]">{tr(service.title)}</h3>
          <FavButton id={service.id} className="-mr-1 -mt-1 h-8 w-8" />
        </div>
        {owner && (
          <div className="mt-2 flex items-center gap-2">
            <Avatar name={owner.name} size={28} company={owner.type === "company"} personId={service.ownerId} />
            <div className="min-w-0">
              <div className="flex items-center gap-1 truncate text-sm font-semibold">
                <span className="truncate">{owner.name}</span>
                {owner.verified && <Verified />}
                {owner.pro && <ProBadge />}
              </div>
              <Rating rating={owner.rating} reviews={owner.reviews} small />
            </div>
          </div>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-2">
          <span className="flex min-w-0 items-center gap-1 text-xs text-muted">
            <MapPin size={13} className="shrink-0" aria-hidden="true" /> <span className="truncate">{placeLabel(service.city, service.district, lang)}</span>
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-xl bg-brand-50 px-2 py-1 text-[13px] font-bold text-brand-dark">
            {price(service.priceFrom, service.priceTo, service.negotiable)}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function OrderCard({ order }: { order: Order }) {
  const { t, tr, lang } = useI18n();
  const price = usePriceText();
  const cat = findSub(order.subId)?.category;

  return (
    <Link
      href={`/orders/${order.id}`}
      className="group flex min-w-0 flex-col gap-3 rounded-3xl border border-line bg-white p-3 transition hover:border-brand-200 hover:shadow-md"
    >
      <div className="flex gap-3">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl">
          <PhotoPlaceholder icon={cat?.icon ?? "wrench"} src={order.photoUrls?.[0]} thumb className="h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <NewBadge urgent={order.when === "urgent"} />
            <FavButton id={order.id} className="-mr-1 -mt-1 h-8 w-8" />
          </div>
          <h3 className="mt-1 line-clamp-3 font-bold leading-snug [overflow-wrap:anywhere]">{tr(order.title)}</h3>
          <p className="line-clamp-2 text-sm text-muted">{tr(order.description)}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1">
          <MapPin size={13} aria-hidden="true" /> {placeLabel(order.city, order.district, lang)}
        </span>
        <span className="flex items-center gap-1">
          <Calendar size={13} aria-hidden="true" /> {tr(order.deadline)}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <span className="flex items-center gap-1.5 whitespace-nowrap text-sm">
          <Wallet size={15} className="text-brand" aria-hidden="true" />
          <span className="text-muted">{t("common.budget")}:</span>
          <span className="font-bold">{price(order.budgetFrom, order.budgetTo, order.negotiable)}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-dark">
          <MessageCircle size={15} aria-hidden="true" /> {t("common.respond")}
        </span>
      </div>
    </Link>
  );
}
