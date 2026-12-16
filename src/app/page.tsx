"use client";

// Главная: 4 варианта по роли — гость, пользователь, мастер, компания

import Link from "next/link";
import { Briefcase, Building2, Calendar, Crown, Plus, Search } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { LogoMark } from "@/components/Logo";
import { CategoryIcon } from "@/components/CategoryIcon";
import { OrderCard, ServiceCard } from "@/components/Cards";
import { SectionTitle } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { categories } from "@/data/catalog";
import { isPublic, useData } from "@/lib/data";
import { useCity } from "@/lib/city";
import { ScrollRow } from "@/components/ScrollRow";
import { SpecialOffers } from "@/components/SpecialOffers";

export default function HomePage() {
  const { t, tr } = useI18n();
  const { role, profile } = useStore();
  const isPro = role === "master" || role === "company";
  const { services: allServices, orders: allOrders, findPerson } = useData();
  const { cityMatch } = useCity();
  const services = allServices.filter((s) => isPublic(s) && cityMatch(s.city));
  const orders = allOrders.filter((o) => isPublic(o) && cityMatch(o.city));

  const hero = {
    guest: { title: t("home.guestTitle"), sub: t("home.guestSub") },
    user: { title: `${t("home.hello")} ${profile.name}! 👋`, sub: t("home.userSub") },
    master: { title: `${t("home.hi")} ${profile.name}! 👋`, sub: t("home.masterSub") },
    company: { title: `${t("home.company")} ${profile.name} 👋`, sub: t("home.companySub") },
  }[role];

  // Сначала продвигаемые услуги, затем анкеты PRO
  const rank = (s: (typeof services)[number]) => (s.top ? 2 : findPerson(s.ownerId)?.pro ? 1 : 0);
  const topServices = [...services].sort((a, b) => rank(b) - rank(a)).slice(0, 4);
  const freshOrders = [...orders].sort((a, b) => b.createdAt - a.createdAt).slice(0, 4);

  return (
    <AppShell>
      <Page className="space-y-6 pt-4">
        {/* Баннер */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-100 via-brand-50 to-white p-5 sm:p-8">
          <div className="relative z-10 max-w-[64%] sm:max-w-[60%]">
            <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{hero.title}</h1>
            <p className="mt-2 text-sm text-muted sm:text-base">{hero.sub}</p>
          </div>
          <div className="absolute right-4 top-1/2 flex h-24 w-24 -translate-y-1/2 items-center justify-center rounded-[1.75rem] bg-brand text-white shadow-xl shadow-brand/30 sm:right-8 sm:h-32 sm:w-32">
            {role === "company" ? <Building2 className="h-14 w-14 sm:h-20 sm:w-20" /> : <LogoMark size={64} className="sm:scale-125" />}
          </div>
          <div className="relative z-10 mt-5 flex gap-1.5" aria-hidden="true">
            <span className="h-2 w-5 rounded-full bg-brand" />
            <span className="h-2 w-2 rounded-full bg-brand-200" />
            <span className="h-2 w-2 rounded-full bg-brand-200" />
          </div>
        </section>

        {/* Две главные кнопки */}
        <section className="grid grid-cols-2 gap-3">
          {isPro ? (
            <>
              <Link
                href="/profile/services"
                className="flex items-center gap-2.5 rounded-2xl bg-brand p-3 text-white shadow-sm shadow-brand/20 hover:bg-brand-dark"
              >
                <Briefcase size={22} className="shrink-0" />
                <span className="min-w-0">
                  <span className="block font-bold leading-tight">{t("home.myServices")}</span>
                  <span className="block truncate text-xs opacity-85">{t("home.myServicesSub")}</span>
                </span>
              </Link>
              <Link
                href="/catalog?tab=orders"
                className="flex items-center gap-2.5 rounded-2xl border-2 border-brand bg-white p-3 text-ink hover:bg-brand-50"
              >
                <Plus size={22} className="shrink-0 text-brand" />
                <span className="min-w-0">
                  <span className="block font-bold leading-tight">{t("home.newOrders")}</span>
                  <span className="block truncate text-xs text-muted">{t("home.newOrdersSub")}</span>
                </span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/catalog"
                className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-brand px-2 text-sm font-bold text-white sm:text-base shadow-sm shadow-brand/20 hover:bg-brand-dark"
              >
                <Search size={20} /> {t("home.findMaster")}
              </Link>
              <Link
                href={role === "guest" ? "/register" : "/create/order"}
                className="flex h-13 items-center justify-center gap-2 rounded-2xl border-2 border-brand bg-white px-2 text-sm font-bold text-brand sm:text-base hover:bg-brand-50"
              >
                <Plus size={20} /> {t("home.createOrder")}
              </Link>
            </>
          )}
        </section>

        {/* Категории */}
        <section>
          <SectionTitle title={t("home.categories")} href="/catalog/categories" />
          <ScrollRow className="-mx-4 flex gap-3 px-4 pb-1 sm:mx-0 sm:px-0">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/catalog?category=${c.id}`}
                className="flex w-[7.25rem] shrink-0 flex-col items-center gap-2 rounded-2xl border border-line bg-white px-2 py-3 text-center hover:border-brand-200"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand">
                  <CategoryIcon name={c.icon} />
                </span>
                <span className="line-clamp-3 text-[12px] font-semibold leading-tight [hyphens:auto]">{tr(c.name)}</span>
              </Link>
            ))}
          </ScrollRow>
        </section>

        {/* Рекомендации */}
        {isPro ? (
          <section>
            <SectionTitle
              icon={<Calendar size={20} />}
              title={t("home.recOrders")}
              sub={t("home.recOrdersSub")}
              href="/catalog?tab=orders"
            />
            <div className="grid gap-3 md:grid-cols-2">
              {freshOrders.map((o) => (
                <OrderCard key={o.id} order={o} />
              ))}
            </div>
            {freshOrders.length === 0 && <p className="rounded-2xl border border-dashed border-line p-4 text-center text-sm text-muted">{t("city.emptyOrders")}</p>}
          </section>
        ) : (
          <>
          <SpecialOffers cityMatch={cityMatch} />
          <section>
            <SectionTitle icon={<Crown size={20} />} title={t("home.recServices")} sub={t("home.recServicesSub")} href="/catalog" />
            <div className="grid gap-3 md:grid-cols-2">
              {topServices.map((s) => (
                <ServiceCard key={s.id} service={s} />
              ))}
            </div>
            {topServices.length === 0 && <p className="rounded-2xl border border-dashed border-line p-4 text-center text-sm text-muted">{t("city.emptyServices")}</p>}
          </section>
          </>
        )}

      </Page>
    </AppShell>
  );
}
