"use client";

// Лента спецпредложений компаний с тарифом «Компания PRO» (проверяет администратор, висит 30 дней)
import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgePercent } from "lucide-react";
import { PhotoPlaceholder, ProBadge } from "@/components/ui";
import { ScrollRow } from "@/components/ScrollRow";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { findSub } from "@/data/catalog";
import { useSiteConfig } from "@/lib/siteConfig";

interface Offer {
  id: number;
  service_id: string;
  text_ru: string;
  text_kk: string;
  status: string;
  until: string | null;
}

export function SpecialOffers({ cityMatch }: { cityMatch: (city: string) => boolean }) {
  const { t, tr, lang } = useI18n();
  const { services, findPerson } = useData();
  const [offers, setOffers] = useState<Offer[]>([]);
  const { feature } = useSiteConfig();

  useEffect(() => {
    supabase
      .from("special_offers")
      .select("id,service_id,text_ru,text_kk,status,until")
      .eq("status", "approved")
      .gt("until", new Date().toISOString())
      .order("created_at", { ascending: false })
      .then(({ data }) => setOffers((data as Offer[]) ?? []));
  }, []);

  const list = offers
    .map((o) => ({ o, s: services.find((x) => x.id === o.service_id && x.status === "approved") }))
    .filter((x): x is { o: Offer; s: NonNullable<typeof x.s> } => !!x.s && cityMatch(x.s.city ?? ""));
  if (!list.length || !feature("special_offers")) return null;

  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold">
        <BadgePercent size={20} className="text-brand" /> {t("offer.feed")}
      </h2>
      <ScrollRow className="-mx-4 flex gap-3 px-4 pb-1 sm:mx-0 sm:px-0">
        {list.map(({ o, s }) => {
          const owner = findPerson(s.ownerId);
          return (
            <Link
              key={o.id}
              href={`/services/${s.id}`}
              className="w-64 shrink-0 overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-b from-amber-50 to-white transition hover:shadow-md"
            >
              <PhotoPlaceholder icon={findSub(s.subId)?.category.icon ?? "wrench"} src={s.photoUrls?.[0]} thumb className="h-28 w-full" />
              <div className="space-y-1 p-3">
                <p className="line-clamp-2 font-extrabold text-amber-900">{lang === "kk" && o.text_kk ? o.text_kk : o.text_ru}</p>
                <p className="line-clamp-1 text-sm font-semibold">{tr(s.title)}</p>
                {owner && (
                  <p className="flex items-center gap-1 truncate text-xs text-muted">
                    <span className="truncate">{owner.name}</span> {owner.pro && <ProBadge />}
                  </p>
                )}
              </div>
            </Link>
          );
        })}
      </ScrollRow>
    </section>
  );
}
