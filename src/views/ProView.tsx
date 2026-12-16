"use client";

// Публичный профиль мастера или компании: о себе, услуги, отзывы, кнопка «в избранное»

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import { Briefcase, Calendar, Info, Star, Tag } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { Avatar, BackHeader, Card, FavButton, ProBadge, Rating, Verified } from "@/components/ui";
import { ServiceCard, usePriceText } from "@/components/Cards";
import { useSiteConfig } from "@/lib/siteConfig";
import { ReportButton } from "@/components/ReportButton";
import { LoadingPage } from "@/components/Loading";
import { isPublic, useData } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";

export function ProView({ id }: { id: string }) {
  const { t, tr } = useI18n();
  const { findPerson, services, reviews, loading } = useData();
  const price = usePriceText();
  const { feature } = useSiteConfig();
  const [about, setAbout] = useState("");
  const [prices, setPrices] = useState<{ name: string; from?: number; to?: number }[]>([]);

  useEffect(() => {
    supabase
      .from("profiles")
      .select("about,price_list")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => {
        setAbout(data?.about ?? "");
        setPrices(Array.isArray(data?.price_list) ? data.price_list : []);
      });
  }, [id]);

  if (loading) return <LoadingPage />;
  const pro = findPerson(id);
  if (!pro || (pro.type !== "master" && pro.type !== "company")) notFound();

  const proServices = services.filter((s) => s.ownerId === id && isPublic(s));
  const proReviews = reviews.filter((r) => r.targetId === id && r.published !== false);

  return (
    <AppShell header={false}>
      <BackHeader title={pro.type === "company" ? t("card.companyLabel") : t("card.master")} fallback="/catalog" right={<FavButton id={`pro:${id}`} />} />
      <Page className="space-y-4 pt-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Avatar name={pro.name} size={64} company={pro.type === "company"} personId={id} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-xl font-bold">
                {pro.name} {pro.verified && <Verified />} {pro.pro && <ProBadge />}
              </div>
              <Rating rating={pro.rating} reviews={pro.reviews} />
            </div>
          </div>
          <div className={`mt-4 grid gap-3 ${(pro.years ?? 0) > 0 ? "grid-cols-2" : "grid-cols-1"}`}>
            {(pro.years ?? 0) > 0 && (
<div className="rounded-2xl bg-brand-50 p-3">
              <div className="flex items-center gap-1.5 text-xl font-extrabold text-brand-dark">
                <Briefcase size={18} /> {pro.years}+
              </div>
              <div className="text-xs text-muted">{t("card.experience")}</div>
            </div>
            )}
            <div className="rounded-2xl bg-brand-50 p-3">
              <div className="flex items-center gap-1.5 text-xl font-extrabold text-brand-dark">
                <Calendar size={18} /> {pro.completed ?? 0}
              </div>
              <div className="text-xs text-muted">{t("card.done")}</div>
            </div>
          </div>
          {about && <p className="mt-4 whitespace-pre-line leading-relaxed text-ink/90">{about}</p>}
        </Card>

        {prices.length > 0 && feature("price_list") && (
          <Card className="p-4">
            <h2 className="mb-2 flex items-center gap-1.5 font-bold">
              <Tag size={18} className="text-brand" /> {t("pr.title")}
            </h2>
            <ul className="divide-y divide-line">
              {prices.map((p, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 py-2">
                  <span className="min-w-0">{p.name}</span>
                  <b className="shrink-0 text-brand-dark">{price(p.from, p.to)}</b>
                </li>
              ))}
            </ul>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
              <Info size={14} className="mt-0.5 shrink-0" /> {t("pr.public")}
            </p>
          </Card>
        )}

        <section>
          <h2 className="mb-2 font-bold">
            {t("pro.services")} · {proServices.length}
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {proServices.map((s) => (
              <ServiceCard key={s.id} service={s} />
            ))}
          </div>
          {proServices.length === 0 && <p className="rounded-2xl bg-white p-4 text-center text-sm text-muted">{t("pro.noServices")}</p>}
        </section>

        {proReviews.length > 0 && (
          <section>
            <h2 className="mb-2 font-bold">
              {t("card.reviewsTitle")} · {pro.reviews}
            </h2>
            <div className="space-y-2">
              {proReviews.map((r) => (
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

        <ReportButton kind="user" targetId={id} />
      </Page>
    </AppShell>
  );
}
