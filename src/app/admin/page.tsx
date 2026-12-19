"use client";

// Админ-панель (простая версия для первой версии сайта):
// модерация объявлений, жалобы, пользователи (поиск, блокировка, проверенный), статистика.
// Все действия выполняют функции базы admin_*: они сами проверяют, что вы администратор,
// и записывают действие в журнал admin_log.

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { BadgeCheck, Ban, Building2, Check, FileText, Flag, KeyRound, ShieldCheck, Wrench, X } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { Avatar, BackHeader, Button, Card, Toggle, inputCls } from "@/components/ui";
import { loadSettings, formatDate } from "@/lib/settings";
import { loadCityConf, type CityConf } from "@/lib/subscription";
import { cities, findCity } from "@/data/cities";
import { usePriceText } from "@/components/Cards";
import { useI18n, type DictKey } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/data";
import { supabase, formatPhone } from "@/lib/supabase";
import { findSub } from "@/data/catalog";
import { LADDER, VIOLATION_KINDS, type ViolationKind } from "@/lib/violations";
import { HelpAdmin } from "@/components/admin/HelpAdmin";
import { PromoAdmin } from "@/components/admin/PromoAdmin";
import { ConstructorAdmin } from "@/components/admin/ConstructorAdmin";
import { PlansEditor, PromoPriceEditor, GrantPro, OffersModeration } from "@/components/admin/ProAdmin";
import { SkeletonRows } from "@/components/Skeletons";
import { ROLE_PRESETS, useStaff, type Perm, type StaffRole } from "@/lib/staff";
import { BroadcastAdmin, CatalogAdmin, OrdersAdmin, SupportAdmin } from "@/components/admin/MoreAdmin";
import {
  AdminHome, AdminShell, AnalyticsV2, Badge, EmptyNote, FinanceV2, H1, H2, IntegrationsV2, Kpi, MENUS, ModeratorHome, OwnerHome, Pills,
  RowItem, SearchBar, SettingsV2, Table, Thumb, fmtDay, roleName, screenPerm, useL, type Screen,
} from "@/components/admin/AdminV2";
import { usePlans, planFeatures } from "@/lib/pro";
import { AuditV2, TeamV2, actionLabel } from "@/components/admin/StaffAdmin";

// Экран → что показать. Меню и права — в components/admin/AdminV2.tsx (по макету заказчика).
type Sub = Screen | "brand" | "free" | "modules";

export default function AdminPage() {
  const { t, lang } = useI18n();
  const L = useL();
  const { profile, ready } = useStore();
  const { staff, can: canReal } = useStaff();
  const [screen, setScreen] = useState<Sub>("home");
  // Владелец может посмотреть панель так, как её видит администратор или модератор (плашка роли сверху)
  const [preview, setPreview] = useState<StaffRole>("owner");
  const [counts, setCounts] = useState<Partial<Record<Screen, number>>>({});
  useEffect(() => {
    // открыть нужный раздел по ссылке из уведомления (/admin?tab=support)
    const q = new URLSearchParams(window.location.search).get("tab");
    const map: Record<string, Sub> = { passwords: "passwords", users: "users", support: "support", reports: "reports", moderation: "moderation", violations: "blocks", appeals: "appeals" };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q && map[q]) setScreen(map[q]);
  }, []);
  useEffect(() => {
    if (!profile.isAdmin) return;
    const load = () =>
      supabase.rpc("admin_dashboard").then(({ data }) => {
        const d = (data ?? {}) as Record<string, number>;
        setCounts({
          moderation: (d.pending_services ?? 0) + (d.pending_orders ?? 0),
          ads: d.pending_services,
          reports: d.reports_new,
          appeals: d.appeals_new,
          support: d.support_new,
        });
      });
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [profile.isAdmin, screen]);

  if (!ready) return null;
  if (!profile.isAdmin || (staff && (!staff.role || staff.suspended)))
    return (
      <AppShell header={false}>
        <BackHeader title={t("adm.title")} fallback="/profile" />
        <Page className="max-w-md pt-16 text-center">
          <ShieldCheck size={48} className="mx-auto text-muted" />
          <p className="mt-3 text-muted">{staff?.suspended ? t("staff.suspended") : t("adm.noAccess")}</p>
          <Button href="/" className="mt-5">
            {t("create.toHome")}
          </Button>
        </Page>
      </AppShell>
    );
  if (!staff)
    return (
      <div className="mx-auto max-w-3xl p-6">
        <SkeletonRows />
      </div>
    );

  const isOwner = staff.role === "owner";
  const role: StaffRole = isOwner ? preview : (staff.role ?? "moderator");
  const can = (p: Perm) => (isOwner && preview !== "owner" ? ROLE_PRESETS[preview].includes(p) : canReal(p));
  const allowed = (sc: Screen) => {
    const need = screenPerm(sc, role);
    return !need || need.some(can);
  };
  const menu = MENUS[role].filter(allowed);
  // текущий раздел (для подразделов настроек подсвечиваем «Настройки»)
  const settingsSub = ["brand", "free", "modules", "integrations"].includes(screen) || (isOwner && preview === "owner" && screen === "catalog");
  const active: Screen = settingsSub ? "settings" : menu.includes(screen as Screen) ? (screen as Screen) : "home";
  const view: Sub = settingsSub || menu.includes(screen as Screen) || screen === "passwords" ? screen : "home";
  const go = (x: Sub) => {
    setScreen(x);
    window.scrollTo({ top: 0 });
  };
  const back = (to: Sub, label: string) => (
    <button type="button" onClick={() => go(to)} className="mb-3 text-sm font-semibold text-brand-dark">
      ← {label}
    </button>
  );
  const toSettings = back("settings", L("Настройки", "Баптаулар"));

  return (
    <AdminShell role={role} canSwitch={isOwner} onRole={(r) => { setPreview(r); go("home"); }} menu={menu} current={active} counts={counts} onNav={go}>
      {isOwner && preview !== "owner" && (
        <p className="mb-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
          {t("staff.previewNote").replace("{role}", roleName(preview, lang).toLowerCase())}
        </p>
      )}
      {view === "home" && (role === "owner" ? <OwnerHome /> : role === "admin" ? <AdminHome /> : <ModeratorHome actionText={(x) => actionLabel(t, x)} />)}
      {view === "analytics" && <AnalyticsV2 />}
      {view === "users" && <UsersV2 preset="all" canPasswords={can("passwords")} onPasswords={() => go("passwords")} />}
      {view === "companies" && <UsersV2 preset="company" canPasswords={false} onPasswords={() => {}} />}
      {view === "passwords" && (
        <>
          {back("users", L("Пользователи", "Пайдаланушылар"))}
          <H1>{L("Восстановление паролей", "Құпиясөзді қалпына келтіру")}</H1>
          <Passwords />
        </>
      )}
      {view === "content" && <ContentV2 canHelp={can("help")} canCms={can("constructor")} />}
      {view === "tariffs" && <TariffsV2 canPromo={can("promo")} />}
      {view === "finance" && <FinanceV2 title="finance" />}
      {view === "payments" && <FinanceV2 title="payments" />}
      {view === "team" && <TeamV2 />}
      {view === "settings" && <SettingsV2 go={(x) => go(x as Sub)} />}
      {view === "brand" && (
        <>
          {toSettings}
          <H1>{L("Основные настройки", "Негізгі баптаулар")}</H1>
          <ConstructorAdmin />
        </>
      )}
      {view === "modules" && (
        <>
          {toSettings}
          <H1>{L("Системные функции", "Жүйелік функциялар")}</H1>
          <ConstructorAdmin />
        </>
      )}
      {view === "free" && (
        <>
          {toSettings}
          <H1>{L("Бесплатный период и цены по городам", "Тегін кезең және қалалар бойынша бағалар")}</H1>
          <SettingsTab />
        </>
      )}
      {view === "integrations" && (
        <>
          {toSettings}
          <IntegrationsV2 />
        </>
      )}
      {view === "catalog" && (
        <>
          {isOwner && preview === "owner" && toSettings}
          <CatalogAdmin />
        </>
      )}
      {view === "moderation" && <ModerationV2 kinds={["service", "order"]} title={L("Модерация", "Модерация")} />}
      {view === "ads" && <ModerationV2 kinds={["service"]} title={L("Объявления", "Жарнамалар")} offers />}
      {view === "orders" && (role === "moderator" ? <ModerationV2 kinds={["order"]} title={L("Заказы на проверке", "Тексерістегі тапсырыстар")} /> : <OrdersAdmin />)}
      {view === "reports" && <ReportsV2 />}
      {view === "support" && <SupportAdmin />}
      {view === "broadcast" && <BroadcastAdmin />}
      {view === "audit" && <AuditV2 />}
      {view === "history" && <AuditV2 mine />}
      {view === "appeals" && <AppealsV2 />}
      {view === "blocks" && (
        <>
          <H1>{L("Блокировки", "Бұғаттаулар")}</H1>
          <ViolationsTab />
        </>
      )}
    </AdminShell>
  );
}

/* ---------- Контент (владелец): центр помощи и главная страница ---------- */

function ContentV2({ canHelp, canCms }: { canHelp: boolean; canCms: boolean }) {
  const L = useL();
  const [tab, setTab] = useState<"help" | "cms">(canHelp ? "help" : "cms");
  return (
    <>
      <H1>{L("Контент", "Контент")}</H1>
      <Pills
        value={tab}
        onChange={setTab}
        options={[
          ...(canHelp ? [{ value: "help" as const, label: L("Центр помощи", "Көмек орталығы") }] : []),
          ...(canCms ? [{ value: "cms" as const, label: L("Главная, баннеры, бренд", "Басты бет, баннерлер, бренд") }] : []),
        ]}
      />
      {tab === "help" ? <HelpAdmin /> : <ConstructorAdmin />}
    </>
  );
}

/* ---------- Тарифы: две карточки как в макете, ниже — настройки ---------- */

function TariffsV2({ canPromo }: { canPromo: boolean }) {
  const { lang } = useI18n();
  const L = useL();
  const { plans } = usePlans();
  const [prices, setPrices] = useState<{ master_price: number; company_price: number } | null>(null);
  const [edit, setEdit] = useState(false);
  const [tab, setTab] = useState<"prices" | "pro" | "promo">("prices");
  useEffect(() => {
    supabase
      .from("settings")
      .select("master_price,company_price")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data }) => setPrices((data as { master_price: number; company_price: number }) ?? null));
  }, []);
  const card = (id: "master" | "company", icon: ReactNode, name: string) => {
    const feats = planFeatures(plans.find((x) => x.id === id), lang);
    const price = id === "master" ? prices?.master_price : prices?.company_price;
    return (
      <div className="flex flex-col rounded-3xl border border-line bg-white p-5 text-center">
        <div className="mx-auto text-brand">{icon}</div>
        <div className="mt-2 text-xl font-extrabold">{name}</div>
        <div className="mt-1 text-2xl font-extrabold text-brand">
          ₸ {(price ?? 0).toLocaleString("ru-RU")} / {L("мес", "ай")}
        </div>
        <ul className="mt-3 flex-1 space-y-1.5 text-[15px]">
          {feats.map((f) => (
            <li key={f}>✓ {f}</li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => {
            setEdit(true);
            setTab("prices");
            setTimeout(() => document.getElementById("tariff-edit")?.scrollIntoView({ behavior: "smooth" }), 50);
          }}
          className="mt-4 h-12 rounded-2xl bg-brand text-base font-bold text-white hover:bg-brand-dark"
        >
          {L("Изменить", "Өңдеу")}
        </button>
      </div>
    );
  };
  return (
    <>
      <H1>{L("Тарифы", "Тарифтер")}</H1>
      <div className="grid gap-4 sm:grid-cols-2">
        {card("master", <Wrench size={40} />, L("Мастер", "Шебер"))}
        {card("company", <Building2 size={40} />, L("Компания", "Компания"))}
      </div>
      {!edit ? (
        <button type="button" onClick={() => setEdit(true)} className="mt-4 text-sm font-semibold text-brand-dark">
          {L("PRO, акции, промокоды и цены по городам →", "PRO, акциялар, промокодтар және қалалар бойынша бағалар →")}
        </button>
      ) : (
        <div id="tariff-edit" className="mt-6">
          <Pills
            value={tab}
            onChange={setTab}
            options={[
              { value: "prices", label: L("Цены и бесплатный период", "Бағалар және тегін кезең") },
              { value: "pro", label: L("PRO и продвижение", "PRO және жылжыту") },
              ...(canPromo ? [{ value: "promo" as const, label: L("Промокоды", "Промокодтар") }] : []),
            ]}
          />
          {tab === "prices" && <SettingsTab />}
          {tab === "pro" && (
            <div className="space-y-3">
              <PlansEditor />
              <PromoPriceEditor />
              <OffersModeration />
            </div>
          )}
          {tab === "promo" && <PromoAdmin />}
        </div>
      )}
    </>
  );
}

/* ---------- Модерация: список и проверка объявления (как в макете) ---------- */

type ModItem = { kind: "service" | "order"; item: ReturnType<typeof useData>["services"][number] | ReturnType<typeof useData>["orders"][number] };

function ModerationV2({ kinds, title, offers }: { kinds: ("service" | "order")[]; title: string; offers?: boolean }) {
  const { tr } = useI18n();
  const L = useL();
  const { services, orders, findPerson } = useData();
  const [open, setOpen] = useState<ModItem | null>(null);
  const items: ModItem[] = [
    ...(kinds.includes("service") ? services.filter((s) => s.status === "pending").map((s) => ({ kind: "service" as const, item: s })) : []),
    ...(kinds.includes("order") ? orders.filter((o) => o.status === "pending").map((o) => ({ kind: "order" as const, item: o })) : []),
  ].sort((x, y) => x.item.createdAt - y.item.createdAt); // сначала старые — по очереди

  if (open) return <ModerationDetail m={open} onBack={() => setOpen(null)} />;
  return (
    <>
      <H1>{title}</H1>
      {items.length === 0 && <EmptyNote>{L("Всё проверено — новых нет", "Барлығы тексерілді — жаңасы жоқ")}</EmptyNote>}
      {items.map((m) => {
        const ownerId = "ownerId" in m.item ? m.item.ownerId : m.item.customerId;
        return (
          <RowItem
            key={m.item.id}
            thumb={<Thumb src={m.item.photoUrls?.[0]} />}
            title={tr(m.item.title)}
            sub={`${m.kind === "service" ? L("Объявление", "Жарнама") : L("Заказ", "Тапсырыс")} · ${findPerson(ownerId)?.name ?? "—"}`}
            date={fmtDay(new Date(m.item.createdAt).toISOString())}
            action={L("Проверить", "Тексеру")}
            onClick={() => setOpen(m)}
          />
        );
      })}
      {offers && (
        <>
          <H2>{L("Спецпредложения PRO", "PRO арнайы ұсыныстары")}</H2>
          <OffersModeration />
        </>
      )}
    </>
  );
}

function ModerationDetail({ m, onBack }: { m: ModItem; onBack: () => void }) {
  const { t, tr, lang } = useI18n();
  const L = useL();
  const { findPerson, reload } = useData();
  const price = usePriceText();
  const [mode, setMode] = useState<null | "reject" | "fix">(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { kind, item } = m;
  const ownerId = "ownerId" in item ? item.ownerId : item.customerId;
  const owner = findPerson(ownerId);
  const found = findSub(item.subId);
  const priceText = "ownerId" in item ? price(item.priceFrom, item.priceTo, item.negotiable) : price(item.budgetFrom, item.budgetTo, item.negotiable);
  const cityName = findCity((item as { city?: string }).city)?.[lang] ?? "—";
  const reasons = [t("adm.r1"), t("adm.r2"), t("adm.r3"), t("adm.r4")];
  const act = async (approve: boolean) => {
    setBusy(true);
    setError("");
    const text = mode === "fix" ? `${L("Нужно исправить", "Түзету керек")}: ${reason}` : reason;
    const { error: err } = await supabase.rpc("admin_moderate", { p_kind: kind, p_id: item.id, p_approve: approve, p_reason: approve ? null : text });
    setBusy(false);
    if (err) return setError(err.message.includes("reason_required") ? t("adm.needReason") : t("deal.errGeneric"));
    await reload();
    onBack();
  };
  return (
    <div className="flex min-h-[70dvh] flex-col">
      <button type="button" onClick={onBack} className="mb-3 self-start text-sm font-semibold text-brand-dark">
        ← {L("К списку", "Тізімге")}
      </button>
      <H1>{kind === "service" ? L("Проверка объявления", "Жарнаманы тексеру") : L("Проверка заказа", "Тапсырысты тексеру")}</H1>
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="w-full shrink-0 sm:w-64">
          {item.photoUrls?.[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.photoUrls[0]} alt="" className="aspect-[4/3] w-full rounded-2xl object-cover" />
          ) : (
            <span className="block aspect-[4/3] w-full rounded-2xl bg-gradient-to-br from-[#d8c3a5] to-[#8b6f4e]" />
          )}
          {item.photoUrls && item.photoUrls.length > 1 && (
            <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
              {item.photoUrls.slice(1).map((u) => (
                // eslint-disable-next-line @next/next/no-img-element
                <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" className="h-14 w-14 rounded-lg object-cover" /></a>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-1.5 text-[15px]">
          <Link href={kind === "service" ? `/services/${item.id}` : `/orders/${item.id}`} className="block text-xl font-extrabold leading-snug hover:underline">
            {tr(item.title)}
          </Link>
          <div>
            {owner?.name ?? "—"} · {kind === "service" ? L("Мастер", "Шебер") : L("Заказчик", "Тапсырыс беруші")}
          </div>
          <div>{priceText}</div>
          <div>
            {L("Категория", "Санат")}: {found ? tr(found.category.name) : "—"}
          </div>
          <div>
            {L("Город", "Қала")}: {cityName}
          </div>
        </div>
      </div>
      <H2>{L("Описание", "Сипаттама")}</H2>
      <p className="whitespace-pre-wrap text-[15px]">{tr(item.description)}</p>

      <div className="mt-auto pt-6">
        {mode && (
          <div className="mb-3 space-y-2 rounded-2xl bg-red-50 p-3">
            <p className="text-sm font-semibold text-danger">{mode === "fix" ? L("Что нужно исправить?", "Не түзету керек?") : t("adm.reasonTitle")}</p>
            {mode === "reject" && (
              <div className="flex flex-wrap gap-1.5">
                {reasons.map((r) => (
                  <button type="button" key={r} onClick={() => setReason(r)} className={`rounded-full px-3 py-1 text-xs font-semibold ${reason === r ? "bg-danger text-white" : "bg-white text-ink"}`}>
                    {r}
                  </button>
                ))}
              </div>
            )}
            <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("adm.reasonPh")} maxLength={300} />
            <div className="grid grid-cols-2 gap-2">
              <Button size="md" variant="danger" disabled={busy || !reason.trim()} onClick={() => act(false)}>
                {mode === "fix" ? L("Отправить на правки", "Түзетуге жіберу") : t("adm.rejectConfirm")}
              </Button>
              <Button size="md" variant="ghost" onClick={() => { setMode(null); setReason(""); }}>
                {t("common.cancel")}
              </Button>
            </div>
          </div>
        )}
        {error && <p className="mb-2 text-center text-sm text-danger">{error}</p>}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <button type="button" disabled={busy} onClick={() => act(true)} className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-brand px-2 text-[15px] font-bold text-white hover:bg-brand-dark disabled:opacity-60">
            <Check size={18} /> {L("Одобрить", "Мақұлдау")}
          </button>
          <button type="button" disabled={busy} onClick={() => setMode("reject")} className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-red-300 px-2 text-[15px] font-bold text-danger hover:bg-red-50">
            <X size={18} /> {L("Отклонить", "Бас тарту")}
          </button>
          <button type="button" disabled={busy} onClick={() => setMode("fix")} className="flex h-12 items-center justify-center rounded-xl border-2 border-brand px-2 text-[15px] font-bold text-brand-dark hover:bg-brand-50">
            {L("Запросить правки", "Түзетулер сұрау")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Жалобы ---------- */

interface Report {
  id: string;
  reporter_id: string;
  target_kind: "service" | "order" | "user";
  target_id: string;
  reason: string;
  status: "new" | "in_work" | "resolved";
  created_at: string;
}

function ReportsV2() {
  const L = useL();
  const { tr } = useI18n();
  const { findPerson, services, orders } = useData();
  const [list, setList] = useState<Report[] | null>(null);
  const [tab, setTab] = useState<"new" | "in_work" | "resolved">("new");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Report | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from("reports").select("*").order("created_at", { ascending: false }).limit(300);
    setList((data as Report[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const kindTitle = (r: Report) =>
    r.target_kind === "service" ? L("Жалоба на объявление", "Жарнамаға шағым") : r.target_kind === "order" ? L("Жалоба на заказ", "Тапсырысқа шағым") : L("Жалоба на пользователя", "Пайдаланушыға шағым");
  const thumbOf = (r: Report) =>
    r.target_kind === "service" ? services.find((x) => x.id === r.target_id)?.photoUrls?.[0] : r.target_kind === "order" ? orders.find((x) => x.id === r.target_id)?.photoUrls?.[0] : findPerson(r.target_id)?.avatarUrl;
  const targetName = (r: Report) => {
    if (r.target_kind === "user") return findPerson(r.target_id)?.name ?? "—";
    const it = r.target_kind === "service" ? services.find((x) => x.id === r.target_id) : orders.find((x) => x.id === r.target_id);
    return it ? tr(it.title) : L("Удалено", "Жойылған");
  };

  if (open) return <ReportDetail r={open} title={kindTitle(open)} target={targetName(open)} onBack={() => { setOpen(null); load(); }} />;
  if (!list) return <SkeletonRows />;
  const shown = list.filter((r) => r.status === tab && (!q || (r.reason + targetName(r) + (findPerson(r.reporter_id)?.name ?? "")).toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <H1>{L("Жалобы", "Шағымдар")}</H1>
      <Pills
        value={tab}
        onChange={setTab}
        options={[
          { value: "new", label: L("Новые", "Жаңа"), count: list.filter((r) => r.status === "new").length },
          { value: "in_work", label: L("В работе", "Жұмыста") },
          { value: "resolved", label: L("Решённые", "Шешілген") },
        ]}
      />
      <SearchBar value={q} onChange={setQ} placeholder={L("Поиск по жалобам…", "Шағымдар бойынша іздеу…")} />
      {shown.length === 0 && <EmptyNote>{L("Жалоб нет", "Шағымдар жоқ")}</EmptyNote>}
      {shown.map((r) => (
        <RowItem key={r.id} thumb={<Thumb src={thumbOf(r)} />} title={kindTitle(r)} sub={r.reason} date={fmtDay(r.created_at)} action={L("Посмотреть", "Қарау")} onClick={() => setOpen(r)} />
      ))}
    </>
  );
}

function ReportDetail({ r, title, target, onBack }: { r: Report; title: string; target: string; onBack: () => void }) {
  const L = useL();
  const { findPerson, services, orders } = useData();
  const { can } = useStaff();
  const [status, setStatus] = useState(r.status);
  const [sanction, setSanction] = useState(false);
  const [busy, setBusy] = useState(false);
  const reported = r.target_kind === "user" ? r.target_id : r.target_kind === "service" ? services.find((s) => s.id === r.target_id)?.ownerId : orders.find((o) => o.id === r.target_id)?.customerId;
  const href = r.target_kind === "user" ? `/pros/${r.target_id}` : `/${r.target_kind === "service" ? "services" : "orders"}/${r.target_id}`;
  const photos = r.target_kind === "service" ? services.find((x) => x.id === r.target_id)?.photoUrls : r.target_kind === "order" ? orders.find((x) => x.id === r.target_id)?.photoUrls : undefined;
  useEffect(() => {
    // открыли новую жалобу — берём её в работу
    if (r.status === "new") supabase.rpc("admin_take_report", { p_id: r.id }).then(({ error }) => !error && setStatus("in_work"));
  }, [r.id, r.status]);
  const close = async () => {
    setBusy(true);
    await supabase.rpc("admin_resolve_report", { p_id: r.id });
    setBusy(false);
    onBack();
  };
  const row = (k: string, v: ReactNode) => (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-1.5 text-[15px] sm:grid-cols-[9rem_1fr]">
      <b>{k}:</b>
      <span>{v}</span>
    </div>
  );
  return (
    <div className="flex min-h-[70dvh] flex-col">
      <button type="button" onClick={onBack} className="mb-3 self-start text-sm font-semibold text-brand-dark">
        ← {L("К жалобам", "Шағымдарға")}
      </button>
      <H1>{L("Жалоба", "Шағым")}</H1>
      <div className="-mt-2 mb-3">
        <Badge tone={status === "resolved" ? "gray" : status === "in_work" ? "blue" : "green"}>
          {status === "resolved" ? L("Решена", "Шешілген") : status === "in_work" ? L("В работе", "Жұмыста") : L("Новая", "Жаңа")}
        </Badge>
      </div>
      {row(L("Тип", "Түрі"), title)}
      {row(L("От кого", "Кімнен"), findPerson(r.reporter_id)?.name ?? "—")}
      {row(L("На кого", "Кімге"), <Link href={href} className="underline">{target}</Link>)}
      {row(L("Причина", "Себебі"), r.reason.split("\n")[0])}
      {row(L("Описание", "Сипаттама"), r.reason)}
      {photos && photos.length > 0 &&
        row(
          L("Вложения", "Тіркемелер"),
          <span className="flex flex-wrap gap-2">
            {photos.slice(0, 4).map((u) => (
              // eslint-disable-next-line @next/next/no-img-element
              <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" className="h-16 w-20 rounded-xl object-cover" /></a>
            ))}
          </span>,
        )}
      {sanction && reported && (
        <div className="mt-4">
          <SanctionForm userId={reported} reportId={r.id} onDone={onBack} />
        </div>
      )}
      {status !== "resolved" && (
        <div className="mt-auto grid grid-cols-2 gap-3 pt-6">
          <button
            type="button"
            disabled={!reported || !can("block")}
            onClick={() => setSanction(!sanction)}
            className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-brand text-[15px] font-bold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            <Check size={18} /> {L("Применить меры", "Шара қолдану")}
          </button>
          <button type="button" disabled={busy} onClick={close} className="h-12 rounded-xl border-2 border-brand text-[15px] font-bold text-brand-dark hover:bg-brand-50">
            {L("Закрыть жалобу", "Шағымды жабу")}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Апелляции ---------- */

function AppealsV2() {
  const { t } = useI18n();
  const L = useL();
  const [list, setList] = useState<ViolationRow[] | null>(null);
  const [tab, setTab] = useState<"new" | "in_work" | "done">("new");
  const [open, setOpen] = useState<ViolationRow | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data } = await supabase.rpc("admin_violations", { p_user: null });
    setList(((data as ViolationRow[]) ?? []).filter((v) => v.appeal_id));
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  const title = (v: ViolationRow) =>
    v.sanction === "permanent" || v.sanction.endsWith("d") ? L("Апелляция на блокировку", "Бұғаттауға апелляция") : L("Апелляция на предупреждение", "Ескертуге апелляция");
  const decide = async (accept: boolean) => {
    if (!open) return;
    setBusy(true);
    await supabase.rpc("admin_resolve_appeal", { p_id: open.appeal_id, p_accept: accept, p_answer: answer });
    setBusy(false);
    setOpen(null);
    setAnswer("");
    load();
  };
  if (!list) return <SkeletonRows />;
  if (open)
    return (
      <div className="flex min-h-[70dvh] flex-col">
        <button type="button" onClick={() => setOpen(null)} className="mb-3 self-start text-sm font-semibold text-brand-dark">
          ← {L("К апелляциям", "Апелляцияларға")}
        </button>
        <H1>{title(open)}</H1>
        <div className="space-y-1.5 text-[15px]">
          <div><b>{L("Пользователь", "Пайдаланушы")}:</b> {open.user_name}</div>
          <div><b>{L("Нарушение", "Бұзушылық")}:</b> {t(`vk.${open.kind}` as DictKey)} · {t(`vs.${open.sanction}` as DictKey)}</div>
          {open.note && <div><b>{L("Комментарий модерации", "Модерация пікірі")}:</b> {open.note}</div>}
          <div><b>{L("Дата", "Күні")}:</b> {fmtDay(open.created_at)}</div>
        </div>
        <H2>{L("Текст апелляции", "Апелляция мәтіні")}</H2>
        <p className="rounded-2xl bg-amber-50 p-3 text-[15px]">«{open.appeal_text}»</p>
        {open.appeal_status === "new" || open.appeal_status === "in_work" ? (
          <div className="mt-auto space-y-3 pt-6">
            <input className={inputCls} placeholder={t("adm.answerPh")} value={answer} onChange={(e) => setAnswer(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <button type="button" disabled={busy} onClick={() => decide(true)} className="h-12 rounded-xl bg-brand text-[15px] font-bold text-white hover:bg-brand-dark">
                {L("Принять — снять санкцию", "Қабылдау — санкцияны алу")}
              </button>
              <button type="button" disabled={busy} onClick={() => decide(false)} className="h-12 rounded-xl border border-red-300 text-[15px] font-bold text-danger hover:bg-red-50">
                {L("Отклонить", "Қабылдамау")}
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-4 font-semibold">{open.appeal_status === "accepted" ? t("vio.appealAccepted") : t("vio.appealRejected")}</p>
        )}
      </div>
    );
  const shown = list.filter((v) => (tab === "new" ? v.appeal_status === "new" : tab === "in_work" ? v.appeal_status === "in_work" : v.appeal_status === "accepted" || v.appeal_status === "rejected"));
  return (
    <>
      <H1>{L("Апелляции", "Апелляциялар")}</H1>
      <Pills
        value={tab}
        onChange={setTab}
        options={[
          { value: "new", label: L("Новые", "Жаңа"), count: list.filter((v) => v.appeal_status === "new").length },
          { value: "in_work", label: L("В работе", "Жұмыста") },
          { value: "done", label: L("Решённые", "Шешілген") },
        ]}
      />
      {shown.length === 0 && <EmptyNote>{L("Апелляций нет", "Апелляциялар жоқ")}</EmptyNote>}
      {shown.map((v) => (
        <RowItem
          key={v.id}
          thumb={<span className="flex h-12 w-12 items-center justify-center text-3xl">📩</span>}
          title={title(v)}
          sub={v.user_name}
          date={fmtDay(v.created_at)}
          action={L("Посмотреть", "Қарау")}
          onClick={() => {
            setOpen(v);
            if (v.appeal_status === "new" && v.appeal_id) supabase.rpc("admin_take_appeal", { p_id: v.appeal_id }).then(() => load());
          }}
        />
      ))}
    </>
  );
}

/* ---------- Пользователи: таблица как в макете ---------- */

interface AdminUser {
  id: string;
  name: string;
  account_type: "user" | "master" | "company";
  phone: string | null;
  verified: boolean;
  blocked: boolean;
  is_admin: boolean;
  created_at: string;
  services: number;
  orders: number;
  reports: number;
}

function UsersV2({ preset, canPasswords, onPasswords }: { preset: "all" | "company"; canPasswords: boolean; onPasswords: () => void }) {
  const L = useL();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | "master" | "company" | "blocked">(preset);
  const [filters, setFilters] = useState(false);
  const [onlyReports, setOnlyReports] = useState(false);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [list, setList] = useState<AdminUser[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async (search: string) => {
    const { data } = await supabase.rpc("admin_users", { p_search: search });
    setList((data as AdminUser[]) ?? []);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => load(q), 300);
    return () => clearTimeout(timer);
  }, [q, load]);

  const typeLabel = { user: L("Пользователь", "Пайдаланушы"), master: L("Мастер", "Шебер"), company: L("Компания", "Компания") };
  const shown = (list ?? []).filter(
    (u) =>
      (kind === "all" ? true : kind === "blocked" ? u.blocked : u.account_type === kind) &&
      (!onlyReports || u.reports > 0) &&
      (!onlyVerified || u.verified),
  );
  const opened = list?.find((u) => u.id === open);
  if (opened) return <UserDetail u={opened} onBack={() => setOpen(null)} onChanged={() => load(q)} />;
  return (
    <>
      <H1 right={canPasswords ? <button type="button" onClick={onPasswords} className="text-sm font-semibold text-brand-dark">{L("Восстановление паролей →", "Құпиясөзді қалпына келтіру →")}</button> : undefined}>
        {preset === "company" ? L("Компании", "Компаниялар") : L("Пользователи", "Пайдаланушылар")}
      </H1>
      {preset === "all" && (
        <Pills
          value={kind}
          onChange={setKind}
          options={[
            { value: "all", label: L("Все", "Барлығы") },
            { value: "master", label: L("Мастера", "Шеберлер") },
            { value: "company", label: L("Компании", "Компаниялар") },
            { value: "blocked", label: L("Заблокированные", "Бұғатталғандар") },
          ]}
        />
      )}
      <SearchBar value={q} onChange={setQ} placeholder={L("Поиск по имени, телефону, ID…", "Аты, телефоны, ID бойынша іздеу…")} onFilters={() => setFilters(!filters)} filtersOn={onlyReports || onlyVerified} />
      {filters && (
        <div className="mb-3 flex flex-wrap gap-4 rounded-2xl border border-line p-3 text-[15px]">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={onlyReports} onChange={(e) => setOnlyReports(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
            {L("Есть жалобы", "Шағымдар бар")}
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={onlyVerified} onChange={(e) => setOnlyVerified(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
            {L("Проверенные", "Тексерілген")}
          </label>
        </div>
      )}
      {!list ? (
        <SkeletonRows />
      ) : shown.length === 0 ? (
        <EmptyNote>{L("Никого не нашли", "Ешкім табылмады")}</EmptyNote>
      ) : (
        <Table head={[L("Пользователь", "Пайдаланушы"), L("Тип", "Түрі"), L("Дата регистрации", "Тіркелген күні"), L("Статус", "Мәртебесі")]}>
          {shown.map((u) => (
            <tr key={u.id} className="cursor-pointer hover:bg-gray-50/70" onClick={() => setOpen(u.id)}>
              <td className="py-3 pr-3">
                <span className="flex items-center gap-2.5">
                  <Avatar name={u.name} size={36} personId={u.id} company={u.account_type === "company"} />
                  <span>
                    {u.name}
                    {u.verified && <BadgeCheck size={15} className="ml-1 inline text-brand" />}
                  </span>
                </span>
              </td>
              <td className="py-3 pr-3">{typeLabel[u.account_type]}</td>
              <td className="py-3 pr-3">{fmtDay(u.created_at)}</td>
              <td className="py-3">
                <Badge tone={u.blocked ? "red" : "green"}>{u.blocked ? L("Заблокирован", "Бұғатталған") : L("Активен", "Белсенді")}</Badge>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}

function UserDetail({ u, onBack, onChanged }: { u: AdminUser; onBack: () => void; onChanged: () => void }) {
  const { t } = useI18n();
  const L = useL();
  const { reload } = useData();
  const { can } = useStaff();
  const [busy, setBusy] = useState(false);
  const set = async (args: { p_blocked?: boolean; p_verified?: boolean }) => {
    setBusy(true);
    await supabase.rpc("admin_set_user", { p_id: u.id, p_blocked: args.p_blocked ?? null, p_verified: args.p_verified ?? null });
    onChanged();
    reload();
    setBusy(false);
  };
  const typeLabel = { user: L("Пользователь", "Пайдаланушы"), master: L("Мастер", "Шебер"), company: L("Компания", "Компания") };
  return (
    <>
      <button type="button" onClick={onBack} className="mb-3 text-sm font-semibold text-brand-dark">
        ← {L("К списку", "Тізімге")}
      </button>
      <div className="mb-4 flex items-center gap-3">
        <Avatar name={u.name} size={56} personId={u.id} company={u.account_type === "company"} />
        <div>
          <h1 className="text-2xl font-extrabold">{u.name}</h1>
          <div className="text-[15px] text-muted">
            {typeLabel[u.account_type]} · {u.phone ? formatPhone(u.phone) : "—"}
          </div>
        </div>
        <span className="ml-auto">
          <Badge tone={u.blocked ? "red" : "green"}>{u.blocked ? L("Заблокирован", "Бұғатталған") : L("Активен", "Белсенді")}</Badge>
        </span>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi value={fmtDay(u.created_at)} label={L("Регистрация", "Тіркелу")} />
        <Kpi value={u.services} label={L("Услуги", "Қызметтер")} />
        <Kpi value={u.orders} label={L("Заказы", "Тапсырыстар")} />
        <Kpi value={u.reports} label={L("Жалобы", "Шағымдар")} />
      </div>
      <div className="space-y-3">
        <Link href={`/pros/${u.id}`} className="inline-block text-sm font-semibold text-brand-dark underline">
          {L("Открыть профиль на сайте", "Сайттағы профильді ашу")}
        </Link>
        {!u.is_admin && can("block") && (
          <div className="grid grid-cols-2 gap-2">
            <Button size="md" variant={u.blocked ? "outline" : "danger"} disabled={busy} onClick={() => set({ p_blocked: !u.blocked })}>
              <Ban size={15} /> {u.blocked ? t("adm.unblock") : t("adm.block")}
            </Button>
            {u.account_type !== "user" && (
              <Button size="md" variant="outline" disabled={busy} onClick={() => set({ p_verified: !u.verified })}>
                <BadgeCheck size={15} /> {u.verified ? t("adm.unverify") : t("adm.verify")}
              </Button>
            )}
          </div>
        )}
        {!u.is_admin && can("block") && <SanctionForm userId={u.id} onDone={onChanged} />}
        {can("tariffs") && (u.account_type === "master" || u.account_type === "company") && <GrantPro id={u.id} onDone={reload} />}
        {u.account_type === "company" && <UserDocs id={u.id} />}
      </div>
    </>
  );
}

/* Документы компании: администратор открывает их по временной ссылке */
function UserDocs({ id }: { id: string }) {
  const { t } = useI18n();
  const [files, setFiles] = useState<{ path: string; name: string }[] | null>(null);
  const [open, setOpen] = useState(false);

  const load = async () => {
    setOpen(!open);
    if (files) return;
    const { data: uid } = await supabase.rpc("admin_user_uid", { p_id: id });
    if (!uid) return setFiles([]);
    const { data } = await supabase.storage.from("docs").list(String(uid));
    setFiles((data ?? []).filter((f) => f.id).map((f) => ({ path: `${uid}/${f.name}`, name: f.name.replace(/^\d+_/, "") })));
  };
  const view = async (path: string) => {
    const { data } = await supabase.storage.from("docs").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  return (
    <div>
      <button type="button" onClick={load} className="flex items-center gap-1.5 text-sm font-semibold text-brand-dark">
        <FileText size={15} /> {t("adm.docs")}
      </button>
      {open && (
        <div className="mt-2 space-y-1">
          {!files && <SkeletonRows count={2} />}
          {files?.length === 0 && <p className="text-sm text-muted">{t("adm.noDocs")}</p>}
          {files?.map((f) => (
            <button key={f.path} type="button" onClick={() => view(f.path)} className="block w-full truncate rounded-xl bg-gray-50 px-3 py-2 text-left text-sm underline">
              {f.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Тарифы и бесплатный период ---------- */

// Сдвиг даты на n месяцев (YYYY-MM-DD → YYYY-MM-DD)
function addMonths(d: string, n: number) {
  const x = new Date(`${d}T12:00:00`);
  x.setMonth(x.getMonth() + n);
  return x.toISOString().slice(0, 10);
}

function SettingsTab() {
  const { t, lang } = useI18n();
  const [city, setCity] = useState("all");
  const [s, setS] = useState<CityConf | null>(null);
  const [own, setOwn] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadOwn = useCallback(async () => {
    const { data } = await supabase.from("city_settings").select("city");
    setOwn((data ?? []).map((r: { city: string }) => r.city));
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadOwn();
  }, [loadOwn]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setS(null);
    setMsg(null);
    loadCityConf(city).then(setS);
  }, [city]);

  const cityName = (k: string) => (k === "all" ? t("adm.allKz") : (findCity(k)?.[lang] ?? k));
  const set = (patch: Partial<CityConf>) => {
    setMsg(null);
    if (s) setS({ ...s, ...patch });
  };
  const save = async () => {
    if (!s) return;
    if (s.free_end < s.free_start) return setMsg({ ok: false, text: t("adm.badDates") });
    setBusy(true);
    const { error } = await supabase.rpc("admin_set_city_settings", {
      p_city: city,
      p_master_price: s.master_price,
      p_company_price: s.company_price,
      p_free_enabled: s.free_enabled,
      p_free_start: s.free_start,
      p_free_end: s.free_end,
      p_paid_enabled: s.paid_enabled,
      p_master_pro_price: s.master_pro_price,
      p_company_pro_price: s.company_pro_price,
    });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: t("deal.errGeneric") });
    await loadSettings(true);
    loadOwn();
    loadCityConf(city).then(setS);
    setMsg({ ok: true, text: t("adm.saved") });
  };
  const reset = async () => {
    setBusy(true);
    await supabase.rpc("admin_reset_city_settings", { p_city: city });
    setBusy(false);
    loadOwn();
    loadCityConf(city).then(setS);
    setMsg({ ok: true, text: t("adm.resetDone") });
  };
  const price = (v: string) => Math.min(1000000, Number(v.replace(/\D/g, "")) || 0);

  return (
    <div className="space-y-3">
      <Card className="space-y-2 p-4">
        <span className="block text-sm font-semibold">{t("adm.settingsFor")}</span>
        <select className={inputCls} value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="all">{t("adm.allKz")}</option>
          {[...cities]
            .sort((a, b) => a[lang].localeCompare(b[lang], lang === "kk" ? "kk" : "ru"))
            .map((c) => (
              <option key={c.key} value={c.key}>
                {c[lang]}
                {own.includes(c.key) ? ` — ${t("adm.ownMark")}` : ""}
              </option>
            ))}
        </select>
        {own.length > 0 && (
          <p className="text-xs text-muted">
            {t("adm.ownList")}: {own.map(cityName).join(", ")}
          </p>
        )}
        {city !== "all" && s && !s.own && <p className="rounded-xl bg-amber-50 p-2 text-sm text-amber-900">{t("adm.usesCommon")}</p>}
        {city === "all" && <p className="text-xs text-muted">{t("adm.commonHint")}</p>}
      </Card>

      {!s ? (
        <SkeletonRows />
      ) : (
        <>
          <Card className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-bold">{t("adm.paidOn")}</div>
                <div className="text-xs text-muted">{s.paid_enabled ? t("adm.paidOnHint") : t("adm.paidOffHint")}</div>
              </div>
              <Toggle checked={s.paid_enabled} onChange={(v) => set({ paid_enabled: v })} label={t("adm.paidOn")} />
            </div>
            <div className="font-bold">{t("adm.prices")}</div>
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="mb-1 block text-sm font-semibold">{t("sub.master")}, ₸</span>
                <input className={inputCls} inputMode="numeric" value={s.master_price} onChange={(e) => set({ master_price: price(e.target.value) })} />
              </label>
              <label>
                <span className="mb-1 block text-sm font-semibold">{t("sub.company")}, ₸</span>
                <input className={inputCls} inputMode="numeric" value={s.company_price} onChange={(e) => set({ company_price: price(e.target.value) })} />
              </label>
            </div>
            <div className="font-bold">{t("adm.proPrices")}</div>
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="mb-1 block text-sm font-semibold">{t("pro.masterPro")}, ₸</span>
                <input className={inputCls} inputMode="numeric" value={s.master_pro_price} onChange={(e) => set({ master_pro_price: price(e.target.value) })} />
              </label>
              <label>
                <span className="mb-1 block text-sm font-semibold">{t("pro.companyPro")}, ₸</span>
                <input className={inputCls} inputMode="numeric" value={s.company_pro_price} onChange={(e) => set({ company_pro_price: price(e.target.value) })} />
              </label>
            </div>
          </Card>

          <Card className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="font-bold">{t("adm.freePeriod")}</div>
              <Toggle checked={s.free_enabled} onChange={(v) => set({ free_enabled: v })} label={t("adm.freeOn")} />
            </div>
            <div className={`space-y-3 ${s.free_enabled ? "" : "pointer-events-none opacity-50"}`}>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className="mb-1 block text-sm font-semibold">{t("adm.freeStart")}</span>
                  <input type="date" className={inputCls} value={s.free_start} onChange={(e) => e.target.value && set({ free_start: e.target.value })} />
                </label>
                <label>
                  <span className="mb-1 block text-sm font-semibold">{t("adm.freeEnd")}</span>
                  <input type="date" className={inputCls} value={s.free_end} min={s.free_start} onChange={(e) => e.target.value && set({ free_end: e.target.value })} />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Button size="sm" variant="outline" onClick={() => set({ free_end: addMonths(s.free_end, -1) })}>
                  {t("adm.minusMonth")}
                </Button>
                <Button size="sm" variant="outline" onClick={() => set({ free_end: addMonths(s.free_end, 1) })}>
                  {t("adm.plusMonth")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const today = new Date().toISOString().slice(0, 10);
                    set({ free_enabled: true, free_start: today, free_end: addMonths(today, 3) });
                  }}
                >
                  {t("adm.restart")}
                </Button>
              </div>
              <p className="rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">
                <b>{t("sub.freeUntil").replace("{date}", formatDate(s.free_end, lang))}</b>
                <span className="block">{t("adm.freeHint")}</span>
              </p>
            </div>
          </Card>

          {msg && <p className={`text-center text-sm font-semibold ${msg.ok ? "text-brand-dark" : "text-danger"}`}>{msg.text}</p>}
          <Button className="w-full" disabled={busy} onClick={save}>
            {busy ? t("auth.loading") : city === "all" ? t("adm.saveCommon") : `${t("adm.save")}: ${cityName(city)}`}
          </Button>
          {city !== "all" && s.own && (
            <Button variant="outline" className="w-full" disabled={busy} onClick={reset}>
              {t("adm.resetCity")}
            </Button>
          )}
        </>
      )}

      <Guarantees />
    </div>
  );
}

/* Гарантия «первые N специалистов города получают M месяцев бесплатно» */
interface GuaranteeRow {
  city: string;
  max_count: number;
  months: number;
  enabled: boolean;
  used: number;
}

function Guarantees() {
  const { t, lang } = useI18n();
  const [rows, setRows] = useState<GuaranteeRow[] | null>(null);
  const [edit, setEdit] = useState<{ city: string; max: number; months: number; enabled: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("admin_guarantees");
    setRows((data as GuaranteeRow[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const save = async () => {
    if (!edit) return;
    setBusy(true);
    await supabase.rpc("admin_set_guarantee", { p_city: edit.city, p_max: Math.max(1, edit.max), p_months: Math.min(24, Math.max(1, edit.months)), p_enabled: edit.enabled });
    setBusy(false);
    setEdit(null);
    load();
  };
  const num = (v: string) => Number(v.replace(/\D/g, "")) || 0;

  return (
    <Card className="space-y-3 p-4">
      <div>
        <div className="font-bold">{t("adm.guarantees")}</div>
        <div className="text-xs text-muted">{t("adm.guaranteesHint")}</div>
      </div>
      {rows?.map((g) => (
        <div key={g.city} className="flex items-center justify-between gap-2 rounded-2xl border border-line p-3">
          <div className="min-w-0">
            <div className="font-semibold">
              {findCity(g.city)?.[lang]} {!g.enabled && <span className="text-xs text-muted">· {t("adm.off")}</span>}
            </div>
            <div className="text-sm text-muted">
              {t("adm.guaranteeRow").replace("{used}", String(g.used)).replace("{max}", String(g.max_count)).replace("{months}", String(g.months))}
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => setEdit({ city: g.city, max: g.max_count, months: g.months, enabled: g.enabled })}>
            {t("prof.editBtn")}
          </Button>
        </div>
      ))}
      {edit ? (
        <div className="space-y-2 rounded-2xl bg-brand-50 p-3">
          <select className={inputCls} value={edit.city} onChange={(e) => setEdit({ ...edit, city: e.target.value })}>
            {[...cities]
              .sort((a, b) => a[lang].localeCompare(b[lang], lang === "kk" ? "kk" : "ru"))
              .map((c) => (
                <option key={c.key} value={c.key}>
                  {c[lang]}
                </option>
              ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="mb-1 block text-sm font-semibold">{t("adm.gMax")}</span>
              <input className={inputCls} inputMode="numeric" value={edit.max} onChange={(e) => setEdit({ ...edit, max: num(e.target.value) })} />
            </label>
            <label>
              <span className="mb-1 block text-sm font-semibold">{t("adm.gMonths")}</span>
              <input className={inputCls} inputMode="numeric" value={edit.months} onChange={(e) => setEdit({ ...edit, months: num(e.target.value) })} />
            </label>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{t("adm.gEnabled")}</span>
            <Toggle checked={edit.enabled} onChange={(v) => setEdit({ ...edit, enabled: v })} label={t("adm.gEnabled")} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" disabled={busy} onClick={save}>
              {t("adm.save")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEdit(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <Button size="sm" variant="outline" className="w-full" onClick={() => setEdit({ city: "uralsk", max: 100, months: 3, enabled: true })}>
          {t("adm.gAdd")}
        </Button>
      )}
    </Card>
  );
}

/* ---------- Санкции ---------- */

function SanctionForm({ userId, reportId, onDone }: { userId: string; reportId?: string | number; onDone?: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ViolationKind>("rude");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  const apply = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_apply_violation", { p_user: userId, p_kind: kind, p_note: note, p_report: reportId != null ? Number(reportId) : null });
    setBusy(false);
    if (error) return setDone(t("deal.errGeneric"));
    setDone(t("adm.sanctionDone").replace("{sanction}", t(`vs.${data.sanction}` as DictKey)));
    setOpen(false);
    setNote("");
    onDone?.();
  };

  if (!open)
    return (
      <div>
        <Button size="sm" variant="outline" className="w-full" onClick={() => setOpen(true)}>
          <Flag size={15} /> {t("adm.sanction")}
        </Button>
        {done && <p className="mt-1 text-center text-sm font-semibold text-brand-dark">{done}</p>}
      </div>
    );
  return (
    <div className="space-y-2 rounded-2xl border border-line p-3">
      <div className="text-sm font-bold">{t("adm.sanctionWhat")}</div>
      {VIOLATION_KINDS.map((k) => (
        <label key={k} className={`flex cursor-pointer items-start gap-2 rounded-xl p-2 ${kind === k ? "bg-brand-50" : ""}`}>
          <input type="radio" name={`vk-${userId}`} checked={kind === k} onChange={() => setKind(k)} className="mt-1" />
          <span>
            <span className="block text-sm font-semibold">{t(`vk.${k}` as DictKey)}</span>
            <span className="block text-xs text-muted">{LADDER[k].map((s) => t(`vs.${s}` as DictKey)).join(" → ")}</span>
          </span>
        </label>
      ))}
      <textarea className={`${inputCls} h-20 resize-none py-2 text-sm`} maxLength={500} placeholder={t("adm.sanctionNote")} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <Button size="sm" variant="danger" disabled={busy} onClick={apply}>
          {t("adm.sanctionApply")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}

interface ViolationRow {
  id: number;
  user_id: string;
  user_name: string;
  kind: string;
  sanction: string;
  until: string | null;
  note: string | null;
  created_at: string;
  revoked_at: string | null;
  appeal_id: number | null;
  appeal_text: string | null;
  appeal_status: "new" | "in_work" | "accepted" | "rejected" | null;
}

function ViolationsTab() {
  const { t } = useI18n();
  const [list, setList] = useState<ViolationRow[] | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("admin_violations", { p_user: null });
    setList((data as ViolationRow[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const call = async (fn: string, args: Record<string, unknown>) => {
    setBusy(true);
    await supabase.rpc(fn, args);
    setBusy(false);
    load();
  };
  const when = (iso: string) => new Date(iso).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" });

  if (!list) return <SkeletonRows />;
  if (list.length === 0) return <Empty icon={<ShieldCheck size={40} />} text={t("adm.noViolations")} />;
  return (
    <div className="space-y-3">
      {list.map((v) => (
        <Card key={v.id} className={`space-y-2 p-4 ${v.revoked_at ? "opacity-60" : ""} ${v.appeal_status === "new" ? "border-amber-300" : ""}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-bold">{v.user_name}</div>
              <div className="text-sm">{t(`vk.${v.kind}` as DictKey)}</div>
              <div className={`text-sm font-semibold ${v.sanction === "warning" ? "text-amber-700" : "text-danger"}`}>
                {t(`vs.${v.sanction}` as DictKey)}
                {v.until && !v.revoked_at ? ` · ${t("vio.until").replace("{date}", when(v.until))}` : ""}
              </div>
            </div>
            <span className="shrink-0 text-xs text-muted">{when(v.created_at)}</span>
          </div>
          {v.note && <p className="rounded-xl bg-page p-2 text-sm">{v.note}</p>}
          {v.revoked_at && <p className="text-sm font-semibold text-brand-dark">{t("vio.revoked")}</p>}
          {v.appeal_text && (
            <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm">
              <b>{t("adm.appealFrom")}:</b> «{v.appeal_text}»
              {v.appeal_status === "new" ? (
                <>
                  <input className={inputCls} placeholder={t("adm.answerPh")} value={answers[v.appeal_id!] ?? ""} onChange={(e) => setAnswers({ ...answers, [v.appeal_id!]: e.target.value })} />
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" disabled={busy} onClick={() => call("admin_resolve_appeal", { p_id: v.appeal_id, p_accept: true, p_answer: answers[v.appeal_id!] ?? "" })}>
                      {t("adm.accept")}
                    </Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => call("admin_resolve_appeal", { p_id: v.appeal_id, p_accept: false, p_answer: answers[v.appeal_id!] ?? "" })}>
                      {t("adm.reject")}
                    </Button>
                  </div>
                </>
              ) : (
                <span className="block font-semibold">{v.appeal_status === "accepted" ? t("vio.appealAccepted") : t("vio.appealRejected")}</span>
              )}
            </div>
          )}
          {!v.revoked_at && v.appeal_status !== "new" && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => call("admin_revoke_violation", { p_id: v.id })}>
              {t("adm.revoke")}
            </Button>
          )}
        </Card>
      ))}
    </div>
  );
}

/* ---------- Восстановление паролей ---------- */

interface ResetRequest {
  id: number;
  phone: string;
  name: string | null;
  status: "new" | "done" | "rejected";
  created_at: string;
  user_name: string | null;
  user_exists: boolean;
}

// Временный пароль: «Sh» + 8 цифр — легко продиктовать и подходит под правила (есть заглавная буква)
function makeTempPassword() {
  const arr = new Uint32Array(8);
  crypto.getRandomValues(arr);
  return "Sh" + Array.from(arr, (n) => n % 10).join("");
}

function Passwords() {
  const { t } = useI18n();
  const [list, setList] = useState<ResetRequest[] | null>(null);
  const [issuing, setIssuing] = useState<{ id: number; password: string } | null>(null);
  const [doneFor, setDoneFor] = useState<{ id: number; password: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("admin_password_resets");
    setList((data as ResetRequest[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const confirm = async () => {
    if (!issuing) return;
    setBusy(true);
    setError("");
    const { error: err } = await supabase.rpc("admin_reset_password", { p_request: issuing.id, p_password: issuing.password });
    setBusy(false);
    if (err) return setError(err.message.includes("no_user") ? t("adm.noUser") : t("deal.errGeneric"));
    setDoneFor(issuing);
    setIssuing(null);
    load();
  };

  const close = async (id: number) => {
    await supabase.rpc("admin_close_reset", { p_request: id });
    load();
  };

  if (!list) return <SkeletonRows />;
  return (
    <div className="space-y-3">
      <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">{t("adm.resetHint")}</p>
      {list.length === 0 && <Empty icon={<KeyRound size={40} />} text={t("adm.noResets")} />}
      {list.map((r) => (
        <Card key={r.id} className={`space-y-2 p-4 ${r.status !== "new" ? "opacity-60" : ""}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <a href={`tel:+${r.phone}`} className="text-lg font-bold text-brand-dark">
                {formatPhone(r.phone)}
              </a>
              <div className="text-sm text-muted">
                {r.name ? `«${r.name}» · ` : ""}
                {new Date(r.created_at).toLocaleString("ru-RU")}
              </div>
              <div className={`text-sm font-semibold ${r.user_exists ? "text-ink" : "text-danger"}`}>
                {r.user_exists ? `${t("adm.user")}: ${r.user_name}` : t("adm.noUser")}
              </div>
            </div>
            {r.status !== "new" && (
              <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold">{r.status === "done" ? t("adm.done") : t("adm.closed")}</span>
            )}
          </div>

          {doneFor?.id === r.id && (
            <div className="rounded-2xl bg-brand-50 p-3 text-center">
              <div className="text-sm font-semibold text-brand-dark">{t("adm.issued")}</div>
              <div className="mt-1 select-all font-mono text-2xl font-bold tracking-wider">{doneFor.password}</div>
            </div>
          )}

          {r.status === "new" && issuing?.id !== r.id && (
            <div className="grid gap-2">
              {r.user_exists ? (
                <Button size="sm" onClick={() => setIssuing({ id: r.id, password: makeTempPassword() })}>
                  <KeyRound size={15} /> {t("adm.issuePassword")}
                </Button>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => close(r.id)}>
                {t("adm.closeRequest")}
              </Button>
            </div>
          )}

          {issuing?.id === r.id && (
            <div className="space-y-2 rounded-2xl border border-line p-3">
              <div className="text-sm text-muted">{t("adm.tempPassword")}</div>
              <div className="select-all text-center font-mono text-2xl font-bold tracking-wider">{issuing.password}</div>
              {error && <p className="text-center text-sm text-danger">{error}</p>}
              <div className="grid gap-2">
                <Button size="sm" disabled={busy} onClick={confirm}>
                  {busy ? t("auth.loading") : t("adm.confirmIssue")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setIssuing(null)}>
                  {t("common.cancel")}
                </Button>
              </div>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

/* ---------- Статистика ---------- */

function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="rounded-3xl bg-white p-10 text-center text-muted">
      <div className="mx-auto mb-2 flex justify-center text-brand">{icon}</div>
      {text}
    </div>
  );
}
