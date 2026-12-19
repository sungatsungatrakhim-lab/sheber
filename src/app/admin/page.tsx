"use client";

// Админ-панель (простая версия для первой версии сайта):
// модерация объявлений, жалобы, пользователи (поиск, блокировка, проверенный), статистика.
// Все действия выполняют функции базы admin_*: они сами проверяют, что вы администратор,
// и записывают действие в журнал admin_log.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Ban, BarChart3, Check, FileText, Flag, KeyRound, Search, ShieldCheck, Users, X } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { BackHeader, Button, Card, PhotoPlaceholder, Segmented, Toggle, inputCls } from "@/components/ui";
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
import { AnalyticsAdmin, AuditLog, FinanceAdmin, RoleBanner, StaffHome, TeamAdmin } from "@/components/admin/StaffAdmin";

type Tab =
  | "home" | "moderation" | "reports" | "support" | "users" | "orders" | "violations" | "passwords" | "help" | "promo"
  | "catalog" | "broadcast" | "cms" | "settings" | "stats" | "finance" | "team" | "audit";

// Вкладка → право, без которого её не видно (сервер всё равно проверяет права сам)
const TAB_PERM: Record<Exclude<Tab, "home">, Perm> = {
  moderation: "moderation", reports: "reports", support: "support", users: "users", orders: "orders", violations: "violations", passwords: "passwords",
  catalog: "catalog", broadcast: "notify",
  help: "help", promo: "promo", cms: "constructor", settings: "tariffs", stats: "stats", finance: "finance", team: "team", audit: "audit",
};

export default function AdminPage() {
  const { t } = useI18n();
  const { profile, ready } = useStore();
  const { staff, can: canReal } = useStaff();
  const [tab, setTab] = useState<Tab>("home");
  // Владелец может посмотреть панель так, как её видит модератор или администратор
  const [preview, setPreview] = useState<StaffRole>("owner");
  useEffect(() => {
    // открыть нужную вкладку по ссылке из уведомления (/admin?tab=passwords)
    const q = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q && (q === "home" || q in TAB_PERM)) setTab(q);
  }, []);
  const { services, orders } = useData();
  const pending = services.filter((s) => s.status === "pending").length + orders.filter((o) => o.status === "pending").length;
  const [supportNew, setSupportNew] = useState(0);
  useEffect(() => {
    if (!profile.isAdmin) return;
    const load = () => supabase.rpc("support_count").then(({ data }) => setSupportNew(Number(data) || 0));
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [profile.isAdmin, tab]);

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
      <AppShell header={false}>
        <BackHeader title={t("adm.title")} fallback="/profile" />
        <Page className="max-w-3xl pt-4">
          <SkeletonRows />
        </Page>
      </AppShell>
    );

  const isOwner = staff.role === "owner";
  const viewRole: StaffRole = isOwner ? preview : (staff.role ?? "moderator");
  const can = (p: Perm) => (isOwner && preview !== "owner" ? ROLE_PRESETS[preview].includes(p) : canReal(p));

  const all: { value: Tab; label: string; count?: number }[] = [
    { value: "home", label: t("adm.tabHome") },
    { value: "moderation", label: t("adm.tabModeration"), count: pending },
    { value: "reports", label: t("adm.tabReports") },
    { value: "support", label: t("adm.tabSupport"), count: supportNew || undefined },
    { value: "users", label: t("adm.tabUsers") },
    { value: "orders", label: t("adm.tabOrders") },
    { value: "violations", label: t("adm.tabViolations") },
    { value: "passwords", label: t("adm.tabPasswords") },
    { value: "help", label: t("adm.tabHelp") },
    { value: "promo", label: t("adm.tabPromo") },
    { value: "catalog", label: t("adm.tabCatalog") },
    { value: "broadcast", label: t("adm.tabBroadcast") },
    { value: "cms", label: t("adm.tabCms") },
    { value: "settings", label: t("adm.tabSettings") },
    { value: "stats", label: t("adm.tabAnalytics") },
    { value: "finance", label: t("adm.tabFinance") },
    { value: "team", label: t("adm.tabTeam") },
    { value: "audit", label: t("adm.tabAudit") },
  ];
  const tabs = all.filter((x) => x.value === "home" || can(TAB_PERM[x.value as Exclude<Tab, "home">]));
  const current = tabs.some((x) => x.value === tab) ? tab : "home";

  return (
    <AppShell header={false}>
      <BackHeader title={t("adm.title")} fallback="/profile" />
      <Page className="max-w-6xl pt-4">
       <div className="lg:flex lg:items-start lg:gap-6">
        {/* Боковое меню на компьютере, как в макете */}
        <nav className="hidden w-56 shrink-0 space-y-1 rounded-3xl bg-white p-2 lg:sticky lg:top-4 lg:block" aria-label={t("adm.title")}>
          {tabs.map((x) => (
            <button
              key={x.value}
              type="button"
              onClick={() => setTab(x.value)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold ${
                current === x.value ? "bg-brand text-white" : "text-ink hover:bg-brand-50"
              }`}
            >
              {x.label}
              {x.count ? <span className={`rounded-full px-1.5 text-xs ${current === x.value ? "bg-white/25" : "bg-brand-50 text-brand-dark"}`}>{x.count}</span> : null}
            </button>
          ))}
        </nav>
        <div className="min-w-0 flex-1 space-y-4">
        {isOwner && (
          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-muted">{t("staff.previewAs")}</span>
            <div>
              <Segmented
                value={preview}
                onChange={setPreview}
                options={[
                  { value: "owner", label: t("staff.owner") },
                  { value: "admin", label: t("staff.admin") },
                  { value: "moderator", label: t("staff.moderator") },
                ]}
              />
            </div>
          </div>
        )}
        {staff.role && <RoleBanner role={viewRole} />}
        {isOwner && preview !== "owner" && (
          <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
            {t("staff.previewNote").replace("{role}", preview === "admin" ? t("staff.admin").toLowerCase() : t("staff.moderator").toLowerCase())}
          </p>
        )}
        <div className="lg:hidden">
          <Segmented value={current} onChange={setTab} options={tabs} />
        </div>
        {current === "home" && <StaffHome go={(x) => setTab(x as Tab)} />}
        {current === "moderation" && <Moderation />}
        {current === "reports" && <Reports />}
        {current === "users" && <UsersTab />}
        {current === "violations" && <ViolationsTab />}
        {current === "passwords" && <Passwords />}
        {current === "help" && <HelpAdmin />}
        {current === "promo" && <PromoAdmin />}
        {current === "cms" && <ConstructorAdmin />}
        {current === "settings" && <SettingsTab />}
        {current === "stats" && <AnalyticsAdmin legacy={<Stats />} />}
        {current === "finance" && <FinanceAdmin />}
        {current === "team" && <TeamAdmin />}
        {current === "audit" && <AuditLog />}
        {current === "support" && <SupportAdmin />}
        {current === "orders" && <OrdersAdmin />}
        {current === "catalog" && <CatalogAdmin />}
        {current === "broadcast" && <BroadcastAdmin />}
        </div>
       </div>
      </Page>
    </AppShell>
  );
}

/* ---------- Модерация ---------- */

function Moderation() {
  const { t } = useI18n();
  const { services, orders } = useData();
  const items = [
    ...services.filter((s) => s.status === "pending").map((s) => ({ kind: "service" as const, item: s })),
    ...orders.filter((o) => o.status === "pending").map((o) => ({ kind: "order" as const, item: o })),
  ].sort((a, b) => a.item.createdAt - b.item.createdAt); // сначала старые — по очереди

  return (
    <div className="space-y-3">
      <OffersModeration />
      {items.length === 0 && <Empty icon={<Check size={40} />} text={t("adm.noPending")} />}
      {items.map(({ kind, item }) => (
        <ModerationCard key={item.id} kind={kind} item={item} />
      ))}
    </div>
  );
}

function ModerationCard({ kind, item }: { kind: "service" | "order"; item: ReturnType<typeof useData>["services"][number] | ReturnType<typeof useData>["orders"][number] }) {
  const { t, tr } = useI18n();
  const { findPerson, reload } = useData();
  const price = usePriceText();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isService = kind === "service";
  const ownerId = "ownerId" in item ? item.ownerId : item.customerId;
  const owner = findPerson(ownerId);
  const found = findSub(item.subId);
  const priceText = "ownerId" in item ? price(item.priceFrom, item.priceTo, item.negotiable) : price(item.budgetFrom, item.budgetTo, item.negotiable);
  const reasons = [t("adm.r1"), t("adm.r2"), t("adm.r3"), t("adm.r4")];

  const act = async (approve: boolean) => {
    setBusy(true);
    setError("");
    const { error: err } = await supabase.rpc("admin_moderate", { p_kind: kind, p_id: item.id, p_approve: approve, p_reason: approve ? null : reason });
    setBusy(false);
    if (err) setError(err.message.includes("reason_required") ? t("adm.needReason") : t("deal.errGeneric"));
    else reload();
  };

  return (
    <Card className="space-y-3 p-4">
      <div className="flex gap-3">
        <PhotoPlaceholder icon={found?.category.icon ?? "wrench"} src={item.photoUrls?.[0]} thumb photos={item.photos} className="h-20 w-20 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${isService ? "bg-brand-50 text-brand-dark" : "bg-blue-50 text-blue-800"}`}>
            {isService ? t("adm.service") : t("adm.order")}
          </span>
          <Link href={isService ? `/services/${item.id}` : `/orders/${item.id}`} className="mt-1 block font-bold hover:underline">
            {tr(item.title)}
          </Link>
          <div className="text-sm text-muted">{found ? `${tr(found.category.name)} → ${tr(found.sub.name)}` : item.subId}</div>
          <div className="text-sm font-semibold text-brand-dark">{priceText}</div>
          <div className="text-xs text-muted">
            {owner?.name ?? "—"} · {tr(item.district)}
          </div>
        </div>
      </div>
      <p className="line-clamp-4 rounded-xl bg-page p-3 text-sm">{tr(item.description)}</p>
      {item.photoUrls && item.photoUrls.length > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {item.photoUrls.map((u) => (
            // eslint-disable-next-line @next/next/no-img-element
            <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" /></a>
          ))}
        </div>
      )}

      {!rejecting ? (
        <div className="grid grid-cols-2 gap-2">
          <Button size="md" disabled={busy} onClick={() => act(true)}>
            <Check size={18} /> {t("adm.approve")}
          </Button>
          <Button size="md" variant="outline" disabled={busy} onClick={() => setRejecting(true)}>
            <X size={18} /> {t("adm.reject")}
          </Button>
        </div>
      ) : (
        <div className="space-y-2 rounded-2xl bg-red-50 p-3">
          <p className="text-sm font-semibold text-danger">{t("adm.reasonTitle")}</p>
          <div className="flex flex-wrap gap-1.5">
            {reasons.map((r) => (
              <button type="button" key={r} onClick={() => setReason(r)} className={`rounded-full px-3 py-1 text-xs font-semibold ${reason === r ? "bg-danger text-white" : "bg-white text-ink"}`}>
                {r}
              </button>
            ))}
          </div>
          <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("adm.reasonPh")} maxLength={300} />
          <div className="grid grid-cols-2 gap-2">
            <Button size="md" variant="danger" disabled={busy || !reason.trim()} onClick={() => act(false)}>
              {t("adm.rejectConfirm")}
            </Button>
            <Button size="md" variant="ghost" onClick={() => setRejecting(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}
      {error && <p className="text-center text-sm text-danger">{error}</p>}
    </Card>
  );
}

/* ---------- Жалобы ---------- */

interface Report {
  id: string;
  reporter_id: string;
  target_kind: "service" | "order" | "user";
  target_id: string;
  reason: string;
  status: "new" | "resolved";
  created_at: string;
}

function Reports() {
  const { can } = useStaff();
  const { t, tr } = useI18n();
  const { findPerson, services, orders } = useData();
  const [list, setList] = useState<Report[] | null>(null);
  const [showResolved, setShowResolved] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from("reports").select("*").order("created_at", { ascending: false }).limit(200);
    setList((data as Report[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const resolve = async (id: string) => {
    await supabase.rpc("admin_resolve_report", { p_id: id });
    load();
  };

  if (!list) return <SkeletonRows />;
  const shown = list.filter((r) => (showResolved ? r.status === "resolved" : r.status === "new"));

  // кому назначать санкцию: самому пользователю или автору объявления
  const reportedUser = (r: Report) =>
    r.target_kind === "user" ? r.target_id : r.target_kind === "service" ? services.find((s) => s.id === r.target_id)?.ownerId : orders.find((o) => o.id === r.target_id)?.customerId;

  const targetLabel = (r: Report) => {
    if (r.target_kind === "user") return { title: findPerson(r.target_id)?.name ?? "—", href: null as string | null };
    const item = r.target_kind === "service" ? services.find((s) => s.id === r.target_id) : orders.find((o) => o.id === r.target_id);
    return { title: item ? tr(item.title) : t("adm.deleted"), href: item ? `/${r.target_kind === "service" ? "services" : "orders"}/${r.target_id}` : null };
  };

  return (
    <div className="space-y-3">
      <Segmented
        value={showResolved ? "resolved" : "new"}
        onChange={(v) => setShowResolved(v === "resolved")}
        options={[
          { value: "new", label: t("adm.repNew"), count: list.filter((r) => r.status === "new").length },
          { value: "resolved", label: t("adm.repResolved") },
        ]}
      />
      {shown.length === 0 && <Empty icon={<Flag size={40} />} text={t("adm.noReports")} />}
      {shown.map((r) => {
        const target = targetLabel(r);
        const kindLabel = r.target_kind === "service" ? t("adm.service") : r.target_kind === "order" ? t("adm.order") : t("adm.user");
        return (
          <Card key={r.id} className="space-y-2 p-4">
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="rounded-full bg-red-50 px-2 py-0.5 font-bold text-danger">{kindLabel}</span>
              <span>{new Date(r.created_at).toLocaleString("ru-RU")}</span>
            </div>
            {target.href ? (
              <Link href={target.href} className="block font-bold hover:underline">
                {target.title}
              </Link>
            ) : (
              <div className="font-bold">{target.title}</div>
            )}
            <p className="rounded-xl bg-page p-3 text-sm">«{r.reason}»</p>
            <div className="text-xs text-muted">
              {t("adm.from")}: {findPerson(r.reporter_id)?.name ?? "—"}
            </div>
            {r.status === "new" && (
              <>
                <Button size="sm" variant="outline" onClick={() => resolve(r.id)}>
                  <Check size={16} /> {t("adm.markResolved")}
                </Button>
                {reportedUser(r) && can("block") && <SanctionForm userId={reportedUser(r)!} reportId={r.id} onDone={load} />}
              </>
            )}
          </Card>
        );
      })}
    </div>
  );
}

/* ---------- Пользователи ---------- */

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

function UsersTab() {
  const { t } = useI18n();
  const { reload } = useData();
  const [q, setQ] = useState("");
  const [list, setList] = useState<AdminUser[] | null>(null);
  const [busyId, setBusyId] = useState("");
  const [kind, setKind] = useState<"all" | "master" | "company" | "user" | "blocked">("all");
  const { can } = useStaff();

  const load = useCallback(async (search: string) => {
    const { data } = await supabase.rpc("admin_users", { p_search: search });
    setList((data as AdminUser[]) ?? []);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => load(q), 300);
    return () => clearTimeout(timer);
  }, [q, load]);

  const set = async (id: string, args: { p_blocked?: boolean; p_verified?: boolean }) => {
    setBusyId(id);
    await supabase.rpc("admin_set_user", { p_id: id, p_blocked: args.p_blocked ?? null, p_verified: args.p_verified ?? null });
    await load(q);
    reload();
    setBusyId("");
  };

  const typeLabel = { user: t("deal.client"), master: t("adm.master"), company: t("adm.company") };
  const shown = (list ?? []).filter((u) => (kind === "all" ? true : kind === "blocked" ? u.blocked : u.account_type === kind));

  return (
    <div className="space-y-3">
      <label className="relative block">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input className={`${inputCls} pl-11`} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("adm.searchPh")} />
      </label>
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: "all", label: t("adm.fAll"), count: list?.length },
          { value: "master", label: t("adm.fMasters"), count: list?.filter((u) => u.account_type === "master").length },
          { value: "company", label: t("adm.fCompanies"), count: list?.filter((u) => u.account_type === "company").length },
          { value: "user", label: t("adm.fClients"), count: list?.filter((u) => u.account_type === "user").length },
          { value: "blocked", label: t("adm.fBlocked"), count: list?.filter((u) => u.blocked).length },
        ]}
      />
      {!list && <SkeletonRows />}
      {list && shown.length === 0 && <Empty icon={<Users size={40} />} text={t("deal.empty")} />}
      {shown.map((u) => (
        <Card key={u.id} className={`space-y-2 p-4 ${u.blocked ? "border-red-200 bg-red-50/40" : ""}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-bold">
                {u.name}
                {u.verified && <BadgeCheck size={16} className="text-brand" />}
                {u.is_admin && <ShieldCheck size={16} className="text-brand" />}
              </div>
              <div className="text-sm text-muted">
                {typeLabel[u.account_type]} · {u.phone ? formatPhone(u.phone) : "—"}
              </div>
              <div className="text-xs text-muted">
                {t("adm.since")} {new Date(u.created_at).toLocaleDateString("ru-RU")} · {t("adm.servicesShort")}: {u.services} · {t("adm.ordersShort")}: {u.orders}
                {u.reports > 0 && <span className="font-bold text-danger"> · {t("adm.tabReports")}: {u.reports}</span>}
              </div>
            </div>
            {u.blocked && <span className="shrink-0 rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-white">{t("adm.blocked")}</span>}
          </div>
          {!u.is_admin && can("block") && (
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" variant={u.blocked ? "outline" : "danger"} disabled={busyId === u.id} onClick={() => set(u.id, { p_blocked: !u.blocked })}>
                <Ban size={15} /> {u.blocked ? t("adm.unblock") : t("adm.block")}
              </Button>
              {u.account_type !== "user" && (
                <Button size="sm" variant="outline" disabled={busyId === u.id} onClick={() => set(u.id, { p_verified: !u.verified })}>
                  <BadgeCheck size={15} /> {u.verified ? t("adm.unverify") : t("adm.verify")}
                </Button>
              )}
            </div>
          )}
          {!u.is_admin && can("block") && <SanctionForm userId={u.id} onDone={() => load(q)} />}
          {can("tariffs") && (u.account_type === "master" || u.account_type === "company") && <GrantPro id={u.id} onDone={reload} />}
          {u.account_type === "company" && <UserDocs id={u.id} />}
        </Card>
      ))}
    </div>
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
      <PlansEditor />
      <PromoPriceEditor />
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
  appeal_status: "new" | "accepted" | "rejected" | null;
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

function Stats() {
  const { t } = useI18n();
  const [s, setS] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    supabase.rpc("admin_stats").then(({ data }) => setS(data as Record<string, number>));
  }, []);
  if (!s) return <SkeletonRows />;
  const rows: [string, number, boolean?][] = [
    [t("adm.stUsers"), s.users],
    [t("adm.stUsersWeek"), s.users_week],
    [t("adm.stMasters"), s.masters],
    [t("adm.stServices"), s.services],
    [t("adm.stOrders"), s.orders],
    [t("adm.stPending"), s.pending, s.pending > 0],
    [t("adm.stReports"), s.reports, s.reports > 0],
    [t("adm.stDealsActive"), s.deals_active],
    [t("adm.stDealsDone"), s.deals_done],
    [t("adm.stMessages"), s.messages_today],
    [t("adm.stBlocked"), s.blocked],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {rows.map(([label, value, warn]) => (
        <Card key={label} className={`p-4 ${warn ? "border-amber-200 bg-amber-50" : ""}`}>
          <div className="text-3xl font-extrabold">{value}</div>
          <div className="mt-1 text-sm text-muted">{label}</div>
        </Card>
      ))}
      <p className="col-span-full flex items-center gap-1.5 text-xs text-muted">
        <BarChart3 size={14} /> {t("adm.stNote")}
      </p>
    </div>
  );
}

function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="rounded-3xl bg-white p-10 text-center text-muted">
      <div className="mx-auto mb-2 flex justify-center text-brand">{icon}</div>
      {text}
    </div>
  );
}
