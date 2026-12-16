"use client";

// Страница услуги (объявление мастера или компании)

import Link from "next/link";
import { notFound } from "next/navigation";
import { Briefcase, Calendar, LayoutGrid, MapPin, MessageCircle, Phone, Share2, Star, Tag, Truck } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { Avatar, BackHeader, Card, FavButton, PhotoPlaceholder, ProBadge, Rating, TopBadge, Verified } from "@/components/ui";
import { usePriceText } from "@/components/Cards";
import { useI18n, type DictKey } from "@/lib/i18n";
import { placeLabel } from "@/data/cities";
import { useStore } from "@/lib/store";
import { findSub } from "@/data/catalog";
import type { Person } from "@/data/mock";
import { WriteButton } from "@/components/WriteButton";
import { OrderServiceButton } from "@/components/OrderServiceButton";
import { ReportButton } from "@/components/ReportButton";
import { useData } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { LoadingPage } from "@/components/Loading";
import { RejectNote, StatusBadge } from "@/components/StatusBadge";
import { useEffect, useState } from "react";

export function ServiceView({ id }: { id: string }) {
  const { t, tr, lang } = useI18n();
  const { role, myId } = useStore();
  const { services, findPerson, reviews, loading } = useData();
  const [photoIdx, setPhotoIdx] = useState(0);
  const price = usePriceText();
  const service = services.find((s) => s.id === id);
  const [note, setNote] = useState("");

  // Считаем просмотр: один раз в день с одного браузера, свои просмотры сервер не считает
  const approved = service?.status === "approved";
  useEffect(() => {
    if (!approved) return;
    const key = `sheber:view:${id}:${new Date().toISOString().slice(0, 10)}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {}
    supabase.rpc("bump_service_view", { p_service: id });
  }, [id, approved]);

  if (loading) return <LoadingPage header={false} />;
  if (!service) notFound();

  const owner: Person = findPerson(service.ownerId) ?? { id: "", name: "—", type: "master", completed: 0 };
  const isMine = !!myId && service.ownerId === myId;
  const urls = service.photoUrls ?? [];

  // Номер мастера запрашиваем только при нажатии «Позвонить» и только для вошедших
  const call = async () => {
    const { data } = await supabase.rpc("contact_phone", { p_id: owner.id });
    if (data) window.location.assign(`tel:+${String(data).replace(/\D/g, "")}`);
    else setNote(t("card.phoneHidden"));
  };

  // «Поделиться»: на телефоне — системное меню, на компьютере — копируем ссылку
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) return await navigator.share({ title: tr(service.title), url });
      await navigator.clipboard.writeText(url);
      setNote(t("card.linkCopied"));
    } catch {}
  };
  const found = findSub(service.subId);
  const ownerReviews = reviews.filter((r) => r.targetId === owner.id && r.published !== false);

  return (
    <AppShell header={false}>
      <BackHeader
        title={t("card.service")}
        fallback="/catalog"
        right={
          <>
            <button type="button" aria-label="Share" onClick={share} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-brand-50">
              <Share2 size={20} />
            </button>
            <FavButton id={service.id} />
          </>
        }
      />
      <Page className="pt-4 md:grid md:grid-cols-[1.1fr_1fr] md:gap-6">
        <div>
          <div className="relative overflow-hidden rounded-3xl">
            <PhotoPlaceholder icon={found?.category.icon ?? "wrench"} src={urls[photoIdx]} big className="aspect-[4/3] w-full" />
            <span className="absolute bottom-3 right-3 rounded-lg bg-black/55 px-2 py-0.5 text-sm font-semibold text-white">
              {Math.min(photoIdx + 1, Math.max(service.photos, 1))}/{Math.max(service.photos, 1)}
            </span>
          </div>
          {service.photos > 1 && (
            <div className="no-scrollbar -mx-1 mt-1 flex gap-2 overflow-x-auto p-1">
              {Array.from({ length: urls.length || Math.min(service.photos, 6) }).map((_, i) => (
                <button key={i} type="button" onClick={() => setPhotoIdx(i)} className="shrink-0" aria-label={`${i + 1}`}>
                  <PhotoPlaceholder icon={found?.category.icon ?? "wrench"} src={urls[i]} thumb className={`h-16 w-20 rounded-xl ${i === photoIdx ? "ring-2 ring-brand ring-offset-2 ring-offset-page" : "opacity-80"}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 space-y-4 md:mt-0">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {service.top && <TopBadge />}
              {isMine && service.status !== "approved" && <StatusBadge status={service.status} />}
            </div>
            <h1 className="mt-2 text-2xl font-extrabold leading-tight">{tr(service.title)}</h1>
          </div>

          {isMine && <RejectNote status={service.status} reason={service.rejectReason} />}

          <Card className="space-y-3 p-4">
            <Row icon={<Tag size={18} />} label={t("card.price")} value={price(service.priceFrom, service.priceTo, service.negotiable)} strong />
            <Row icon={<LayoutGrid size={18} />} label={t("card.category")} value={found ? `${tr(found.category.name)} · ${tr(found.sub.name)}` : ""} />
            <Row icon={<MapPin size={18} />} label={t("create.city")} value={placeLabel(service.city, service.district, lang)} />
            <Row icon={<Truck size={18} />} label={t("card.format")} value={t(`card.fmt.${service.format}` as DictKey)} />
          </Card>

          <section>
            <h2 className="mb-1 font-bold">{t("card.description")}</h2>
            <p className="leading-relaxed text-ink/90">{tr(service.description)}</p>
          </section>

          <Card className="p-4">
            <h2 className="mb-3 font-bold">{owner.type === "company" ? t("card.companyLabel") : t("card.master")}</h2>
            <Link href={`/pros/${service.ownerId}`} className="flex items-center gap-3 rounded-2xl hover:bg-brand-50">
              <Avatar name={owner.name} size={52} company={owner.type === "company"} personId={service.ownerId} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 font-bold">
                  {owner.name} {owner.verified && <Verified />} {owner.pro && <ProBadge />}
                </div>
                <Rating rating={owner.rating} reviews={owner.reviews} />
                <span className="text-sm font-semibold text-brand-dark">{t("pro.open")} ›</span>
              </div>
            </Link>
            <div className={`mt-4 grid gap-3 ${(owner.years ?? 0) > 0 ? "grid-cols-2" : "grid-cols-1"}`}>
              {(owner.years ?? 0) > 0 && (
<div className="rounded-2xl bg-brand-50 p-3">
                <div className="flex items-center gap-1.5 text-xl font-extrabold text-brand-dark">
                  <Briefcase size={18} /> {owner.years}+
                </div>
                <div className="text-xs text-muted">{t("card.experience")}</div>
              </div>
            )}
              <div className="rounded-2xl bg-brand-50 p-3">
                <div className="flex items-center gap-1.5 text-xl font-extrabold text-brand-dark">
                  <Calendar size={18} /> {owner.completed}
                </div>
                <div className="text-xs text-muted">{t("card.done")}</div>
              </div>
            </div>
          </Card>

          {ownerReviews.length > 0 && (
            <section>
              <h2 className="mb-2 font-bold">
                {t("card.reviewsTitle")} · {owner.reviews}
              </h2>
              <div className="space-y-2">
                {ownerReviews.map((r) => (
                  <Card key={r.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{r.author}</span>
                      <span className="flex gap-0.5" aria-label={`${r.rating}/5`}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} size={14} className={i < r.rating ? "fill-amber-400 text-amber-400" : "text-gray-300"} />
                        ))}
                      </span>
                    </div>
                    <p className="mt-1 text-sm">{tr(r.text)}</p>
                    <p className="mt-1 text-xs text-muted">{r.date}</p>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {/* Кнопки действий */}
          {!isMine && (
          <div className="above-nav sticky z-20 -mx-4 grid grid-cols-2 gap-2 border-t border-line bg-white px-4 py-2.5 md:mx-0 md:rounded-3xl md:border">
            <OrderServiceButton serviceId={service.id} />
            <WriteButton
              kind="service"
              refId={service.id}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-brand font-bold text-brand hover:bg-brand-50"
            >
              <MessageCircle size={20} /> {t("card.write")}
            </WriteButton>
            {role === "guest" ? (
              <Link href="/login" className="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-brand font-bold text-brand hover:bg-brand-50">
                <Phone size={20} /> {t("card.call")}
              </Link>
            ) : (
              <button type="button" onClick={call} className="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-brand font-bold text-brand hover:bg-brand-50">
                <Phone size={20} /> {t("card.call")}
              </button>
            )}
          </div>
          )}
          {note && <p className="text-center text-sm font-semibold text-brand-dark">{note}</p>}
          {role === "guest" && <p className="text-center text-sm text-muted">{t("card.needLogin")}</p>}
          {!isMine && <ReportButton kind="service" targetId={service.id} className="pt-2" />}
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
