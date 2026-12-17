"use client";

// Каталог: две вкладки «Услуги» и «Заказы», поиск, категории, фильтры и сортировка

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LayoutGrid, Search, SlidersHorizontal, X } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { CategoryIcon } from "@/components/CategoryIcon";
import { OrderCard, ServiceCard } from "@/components/Cards";
import { Button, Segmented, Toggle, inputCls } from "@/components/ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { categories, findSub } from "@/data/catalog";
import { cityDistricts } from "@/data/cities";
import { useCity } from "@/lib/city";
import type { OrderWhen } from "@/data/mock";
import { isPublic, useData } from "@/lib/data";
import { ScrollRow } from "@/components/ScrollRow";
import { CityChip } from "@/components/CityPicker";
import { Crown } from "lucide-react";
import { ScrollLock } from "@/components/ScrollLock";

type Tab = "services" | "orders";
type PhotoFilter = "all" | "with" | "without";

interface Filters {
  district: string; // "" = любой
  priceFrom: string;
  priceTo: string;
  onlyNegotiable: boolean;
  photo: PhotoFilter;
  minRating: number;
  when: OrderWhen | "";
  sort: string;
}

const emptyFilters: Filters = {
  district: "",
  priceFrom: "",
  priceTo: "",
  onlyNegotiable: false,
  photo: "all",
  minRating: 0,
  when: "",
  sort: "recommended",
};

const serviceSorts: DictKey[] = ["sort.recommended", "sort.new", "sort.rating", "sort.reviews", "sort.priceAsc", "sort.priceDesc"];
const orderSorts: DictKey[] = ["sort.new", "sort.urgent", "sort.priceAsc", "sort.priceDesc"];
const whenOptions: OrderWhen[] = ["urgent", "today", "tomorrow", "3days", "7days", "any"];

export default function CatalogPage() {
  return (
    <Suspense>
      <Catalog />
    </Suspense>
  );
}

function Catalog() {
  const { city, cityMatch } = useCity();
  const params = useSearchParams();
  const { t, tr, lang } = useI18n();
  const data = useData();
  const { findPerson } = data;
  const services = useMemo(() => data.services.filter(isPublic), [data.services]);
  const orders = useMemo(() => data.orders.filter(isPublic), [data.orders]);
  const [tab, setTab] = useState<Tab>(params.get("tab") === "orders" ? "orders" : "services");
  const [query, setQuery] = useState("");
  const [cats, setCats] = useState<string[]>(params.get("category") ? [params.get("category")!] : []);
  // Выбранная подкатегория (из «Все категории»): показываем только её
  const [sub, setSub] = useState<string>(params.get("sub") && findSub(params.get("sub")!) ? params.get("sub")! : "");
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [showFilters, setShowFilters] = useState(false);

  const activeFilterCount =
    (filters.district ? 1 : 0) +
    (filters.priceFrom || filters.priceTo ? 1 : 0) +
    (filters.onlyNegotiable ? 1 : 0) +
    (filters.photo !== "all" ? 1 : 0) +
    (tab === "services" && filters.minRating ? 1 : 0) +
    (tab === "orders" && filters.when ? 1 : 0);

  const q = query.trim().toLowerCase();

  // Поиск по названию, описанию, категории и подкатегории
  const textMatch = (title: { ru: string; kk: string }, desc: { ru: string; kk: string }, subId: string) => {
    if (!q) return true;
    const found = findSub(subId);
    const hay = [title.ru, title.kk, desc.ru, desc.kk, found?.sub.name.ru, found?.sub.name.kk, found?.category.name.ru, found?.category.name.kk]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  };
  const catMatch = (subId: string) => (sub ? subId === sub : cats.length === 0 || cats.includes(findSub(subId)?.category.id ?? ""));
  // фильтр по району действует, только если такой район есть у выбранного города
  const districtOn = !!filters.district && cityDistricts(city).some((d) => d.ru === filters.district);
  const districtMatch = (d: { ru: string }) => !districtOn || d.ru === filters.district;
  const priceMatch = (from?: number, to?: number, negotiable?: boolean) => {
    if (filters.onlyNegotiable) return !!negotiable;
    const min = Number(filters.priceFrom) || 0;
    const max = Number(filters.priceTo) || Infinity;
    if (!filters.priceFrom && !filters.priceTo) return true;
    if (negotiable) return false;
    const lo = from ?? to ?? 0;
    const hi = to ?? from ?? 0;
    return hi >= min && lo <= max;
  };
  const photoMatch = (n: number) => filters.photo === "all" || (filters.photo === "with" ? n > 0 : n === 0);

  const serviceList = useMemo(() => {
    const list = services.filter(
      (s) =>
        textMatch(s.title, s.description, s.subId) &&
        catMatch(s.subId) &&
        cityMatch(s.city) &&
        districtMatch(s.district) &&
        priceMatch(s.priceFrom, s.priceTo, s.negotiable) &&
        photoMatch(s.photos) &&
        (findPerson(s.ownerId)?.rating ?? 0) >= filters.minRating,
    );
    const owner = (id: string) => findPerson(id);
    const price = (s: (typeof list)[number]) => s.priceFrom ?? s.priceTo ?? 0;
    switch (filters.sort) {
      case "new":
        return list.sort((a, b) => b.createdAt - a.createdAt);
      case "rating":
        return list.sort((a, b) => (owner(b.ownerId)?.rating ?? 0) - (owner(a.ownerId)?.rating ?? 0));
      case "reviews":
        return list.sort((a, b) => (owner(b.ownerId)?.reviews ?? 0) - (owner(a.ownerId)?.reviews ?? 0));
      case "priceAsc":
        return list.sort((a, b) => price(a) - price(b));
      case "priceDesc":
        return list.sort((a, b) => price(b) - price(a));
      default:
        // По ТЗ: без фильтров — рейтинг с учётом количества заказов.
        // Тарифы PRO: сначала продвигаемые услуги, затем анкеты PRO, затем остальные.
        return list.sort((a, b) => {
          const tier = (s: (typeof list)[number]) => (s.top ? 2 : owner(s.ownerId)?.pro ? 1 : 0);
          if (tier(a) !== tier(b)) return tier(b) - tier(a);
          const sa = (owner(a.ownerId)?.rating ?? 0) * Math.log10(10 + (owner(a.ownerId)?.completed ?? 0));
          const sb = (owner(b.ownerId)?.rating ?? 0) * Math.log10(10 + (owner(b.ownerId)?.completed ?? 0));
          return sb - sa;
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, cats, sub, filters, lang, services, orders, city]);

  const orderList = useMemo(() => {
    const whenRank: Record<OrderWhen, number> = { urgent: 0, today: 1, tomorrow: 2, "3days": 3, "7days": 4, any: 5 };
    const list = orders.filter(
      (o) =>
        textMatch(o.title, o.description, o.subId) &&
        catMatch(o.subId) &&
        cityMatch(o.city) &&
        districtMatch(o.district) &&
        priceMatch(o.budgetFrom, o.budgetTo, o.negotiable) &&
        photoMatch(o.photos) &&
        (!filters.when || filters.when === "any" || whenRank[o.when] <= whenRank[filters.when]),
    );
    const price = (o: (typeof list)[number]) => o.budgetFrom ?? o.budgetTo ?? 0;
    switch (filters.sort) {
      case "urgent":
        return list.sort((a, b) => whenRank[a.when] - whenRank[b.when]);
      case "priceAsc":
        return list.sort((a, b) => price(a) - price(b));
      case "priceDesc":
        return list.sort((a, b) => price(b) - price(a));
      default:
        return list.sort((a, b) => b.createdAt - a.createdAt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, cats, sub, filters, lang, services, orders, city]);

  const switchTab = (next: Tab) => {
    setTab(next);
    setFilters((f) => ({ ...f, sort: next === "services" ? "recommended" : "new" }));
  };

  const toggleCat = (id: string) => {
    setSub("");
    setCats((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  useEffect(() => {
    if (sub) document.getElementById(`sub-${sub}`)?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [sub]);

  const count = tab === "services" ? serviceList.length : orderList.length;

  // Топ-услуги города (продвинутые и PRO) — первым блоком каталога, пока человек ничего не ищет
  const showTop = tab === "services" && !q && cats.length === 0 && !sub && activeFilterCount === 0;
  const topList = showTop
    ? serviceList.filter((s) => s.top || findPerson(s.ownerId)?.pro).slice(0, 10)
    : [];

  return (
    <AppShell>
      <Page className="space-y-4 pt-4">
        <h1 className="text-2xl font-extrabold">{t("cat.title")}</h1>

        <Segmented
          value={tab}
          onChange={switchTab}
          options={[
            { value: "services", label: t("cat.services") },
            { value: "orders", label: t("cat.orders") },
          ]}
        />

        {topList.length > 0 && (
          <section aria-labelledby="top-title">
            <h2 id="top-title" className="mb-2 flex items-center gap-2 text-lg font-extrabold">
              <Crown size={20} className="text-amber-500" /> {t("cat.topTitle")}
            </h2>
            <ScrollRow className="-mx-4 flex gap-3 px-4 pb-1 sm:mx-0 sm:px-0">
              {topList.map((s) => (
                <div key={s.id} className="w-[calc(100vw-3.5rem)] max-w-[24rem] shrink-0">
                  <ServiceCard service={s} />
                </div>
              ))}
              <span aria-hidden="true" className="w-1 shrink-0" />
            </ScrollRow>
          </section>
        )}

        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">{t("common.search")}</span>
            <Search size={19} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === "services" ? t("cat.searchServices") : t("cat.searchOrders")}
              className={`${inputCls} pl-11`}
            />
          </label>
          <button type="button"
            onClick={() => setShowFilters(true)}
            className="relative flex h-12 shrink-0 items-center gap-2 rounded-2xl border border-line bg-white px-4 font-semibold hover:bg-brand-50"
          >
            <SlidersHorizontal size={18} className="text-brand" />
            <span className="hidden sm:inline">{t("common.filters")}</span>
            {activeFilterCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-xs text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Категории (можно выбрать несколько) */}
        <ScrollRow className="-mx-4 flex gap-2 px-4 pb-1 sm:mx-0 sm:px-0">
          {categories.map((c) => {
            const on = cats.includes(c.id);
            return (
              <button type="button"
                key={c.id}
                onClick={() => toggleCat(c.id)}
                aria-pressed={on}
                className={`flex w-[6.75rem] shrink-0 flex-col items-center gap-1.5 rounded-2xl border px-1.5 py-2.5 text-center transition ${
                  on ? "border-brand bg-brand-50" : "border-line bg-white hover:border-brand-200"
                }`}
              >
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${on ? "bg-brand text-white" : "bg-brand-50 text-brand"}`}>
                  <CategoryIcon name={c.icon} size={20} />
                </span>
                <span className="line-clamp-3 text-[11px] font-semibold leading-tight">{tr(c.name)}</span>
              </button>
            );
          })}
          <Link
            href="/catalog/categories"
            className="flex w-[6.75rem] shrink-0 flex-col items-center gap-1.5 rounded-2xl border border-line bg-white px-1.5 py-2.5 text-center hover:border-brand-200"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand">
              <LayoutGrid size={20} />
            </span>
            <span className="text-[11px] font-semibold leading-tight">{t("cat.allCategories")}</span>
          </Link>
        </ScrollRow>

        {/* Подкатегории выбранной категории — сузить поиск одним нажатием */}
        {cats.length === 1 && (() => {
          const cat = categories.find((c) => c.id === cats[0]);
          if (!cat) return null;
          const list = tab === "services" ? services : orders;
          const counts: Record<string, number> = {};
          for (const x of list) counts[x.subId] = (counts[x.subId] ?? 0) + 1;
          const chip = (on: boolean) =>
            `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-semibold transition ${
              on ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:border-brand-200"
            }`;
          return (
            <ScrollRow className="-mx-4 flex gap-2 px-4 pb-1 sm:mx-0 sm:px-0" role="group" ariaLabel={tr(cat.name)}>
              <button type="button" onClick={() => setSub("")} aria-pressed={!sub} className={chip(!sub)}>
                {t("cat.allInCategory")}
              </button>
              {cat.subs.map((x) => (
                <button
                  type="button"
                  key={x.id}
                  id={`sub-${x.id}`}
                  onClick={() => setSub(sub === x.id ? "" : x.id)}
                  aria-pressed={sub === x.id}
                  className={chip(sub === x.id)}
                >
                  {tr(x.name)}
                  {counts[x.id] ? (
                    <span className={`rounded-full px-1.5 text-xs ${sub === x.id ? "bg-white/25" : "bg-brand-50 text-brand-dark"}`}>{counts[x.id]}</span>
                  ) : null}
                </button>
              ))}
              {/* отступ в конце ряда: последняя кнопка не прилипает к краю */}
              <span aria-hidden="true" className="w-1 shrink-0" />
            </ScrollRow>
          );
        })()}

        {/* Активные категории + сортировка */}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <CityChip />
          <span className="text-muted">
            {t("cat.found")}: <b className="text-ink">{count}</b>
          </span>
          {cats.length > 1 && cats.map((id) => {
            const c = categories.find((x) => x.id === id);
            return c ? (
              <button type="button" key={id} onClick={() => toggleCat(id)} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 font-semibold text-brand-dark">
                {tr(c.name)} <X size={14} aria-label={t("common.reset")} />
              </button>
            ) : null;
          })}
          <label className="ml-auto flex items-center gap-2">
            <span className="sr-only">{t("cat.sort")}</span>
            <select
              value={filters.sort}
              onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
              className="h-10 rounded-xl border border-line bg-white px-3 text-sm font-semibold"
            >
              {(tab === "services" ? serviceSorts : orderSorts).map((key) => (
                <option key={key} value={key.replace("sort.", "")}>
                  {t(key)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {count === 0 ? (
          <p className="rounded-3xl bg-white p-8 text-center text-muted">{t("cat.nothing")}</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {tab === "services"
              ? serviceList.map((s) => <ServiceCard key={s.id} service={s} />)
              : orderList.map((o) => <OrderCard key={o.id} order={o} />)}
          </div>
        )}
      </Page>

      {showFilters && (
        <FilterSheet tab={tab} filters={filters} onClose={() => setShowFilters(false)} onApply={(f) => setFilters(f)} />
      )}
    </AppShell>
  );
}

function FilterSheet({
  tab,
  filters,
  onClose,
  onApply,
}: {
  tab: Tab;
  filters: Filters;
  onClose: () => void;
  onApply: (f: Filters) => void;
}) {
  const { t, tr } = useI18n();
  const { city } = useCity();
  const districtList = city === "all" ? [] : cityDistricts(city);
  const [f, setF] = useState<Filters>(filters);

  return (
    <div className="fixed inset-0 overscroll-contain z-50 flex items-end justify-center bg-black/40 md:items-center" onClick={onClose}>
      <ScrollLock />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("common.filters")}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 md:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t("common.filters")}</h2>
          <button type="button" onClick={onClose} aria-label="×" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-brand-50">
            <X size={22} />
          </button>
        </div>

        <div className="space-y-5">
          {districtList.length > 0 && (
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">{t("cat.district")}</span>
            <select value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })} className={inputCls}>
              <option value="">{t("cat.anyDistrict")}</option>
              {districtList.map((d) => (
                <option key={d.ru} value={d.ru}>
                  {tr(d)}
                </option>
              ))}
            </select>
          </label>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="mb-1.5 block text-sm font-semibold">{t("cat.priceFrom")}</span>
              <input inputMode="numeric" value={f.priceFrom} onChange={(e) => setF({ ...f, priceFrom: e.target.value.replace(/\D/g, "") })} className={inputCls} placeholder="0 ₸" />
            </label>
            <label>
              <span className="mb-1.5 block text-sm font-semibold">{t("cat.priceTo")}</span>
              <input inputMode="numeric" value={f.priceTo} onChange={(e) => setF({ ...f, priceTo: e.target.value.replace(/\D/g, "") })} className={inputCls} placeholder="∞" />
            </label>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">{t("cat.onlyNegotiable")}</span>
            <Toggle checked={f.onlyNegotiable} onChange={(v) => setF({ ...f, onlyNegotiable: v })} label={t("cat.onlyNegotiable")} />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-semibold">{t("cat.photos")}</span>
            <Segmented
              value={f.photo}
              onChange={(v) => setF({ ...f, photo: v })}
              options={[
                { value: "all", label: t("common.all") },
                { value: "with", label: t("cat.withPhoto") },
                { value: "without", label: t("cat.withoutPhoto") },
              ]}
            />
          </div>

          {tab === "services" ? (
            <label className="block">
              <span className="mb-1.5 flex justify-between text-sm font-semibold">
                {t("cat.minRating")} <b className="text-brand">{f.minRating ? f.minRating.toFixed(1) : "—"}</b>
              </span>
              <input
                type="range"
                min={0}
                max={5}
                step={0.1}
                value={f.minRating}
                onChange={(e) => setF({ ...f, minRating: Number(e.target.value) })}
                className="w-full accent-[var(--color-brand)]"
              />
            </label>
          ) : (
            <div>
              <span className="mb-1.5 block text-sm font-semibold">{t("cat.when")}</span>
              <div className="flex flex-wrap gap-2">
                {whenOptions.map((w) => (
                  <button type="button"
                    key={w}
                    onClick={() => setF({ ...f, when: f.when === w ? "" : w })}
                    aria-pressed={f.when === w}
                    className={`rounded-full border px-3 py-2 text-sm font-semibold ${f.when === w ? "border-brand bg-brand text-white" : "border-line bg-white"}`}
                  >
                    {t(`when.${w}` as DictKey)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="ghost" onClick={() => setF({ ...emptyFilters, sort: f.sort })}>
            {t("common.reset")}
          </Button>
          <Button
            onClick={() => {
              onApply(f);
              onClose();
            }}
          >
            {t("common.apply")}
          </Button>
        </div>
      </div>
    </div>
  );
}
