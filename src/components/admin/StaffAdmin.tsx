"use client";

// Панели по ролям (ТЗ v3, раздел 14; макет «Шебер — әкімшілік панель»):
// главная сотрудника, аналитика по периодам, финансы, команда, журнал действий.

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Ban, Crown, History, Settings2, ShieldCheck, UserPlus, Wallet } from "lucide-react";
import { Button, Card, Segmented, Toggle, inputCls } from "@/components/ui";
import { SkeletonRows, SkeletonTiles } from "@/components/Skeletons";
import { useI18n, type DictKey } from "@/lib/i18n";
import { formatPhone, supabase } from "@/lib/supabase";
import { ALL_PERMS, ROLE_PRESETS, type Perm, type StaffRole, useStaff } from "@/lib/staff";

const ROLE_ICON: Record<StaffRole, ReactNode> = {
  owner: <Crown size={22} />,
  admin: <Settings2 size={22} />,
  moderator: <ShieldCheck size={22} />,
};

export function roleLabel(t: (k: DictKey) => string, r: string | null | undefined) {
  return r === "owner" ? t("staff.owner") : r === "admin" ? t("staff.admin") : r === "moderator" ? t("staff.moderator") : "—";
}

// Подписи действий в журнале
const ACTION_KEY: Record<string, DictKey> = {
  approve: "audit.approve", reject: "audit.reject", offer_approve: "audit.offerApprove", offer_reject: "audit.offerReject",
  block: "audit.block", unblock: "audit.unblock", verify: "audit.verify", unverify: "audit.unverify",
  resolve_report: "audit.resolveReport", violation: "audit.violation", violation_revoke: "audit.violationRevoke",
  appeal: "audit.appeal", reset_password: "audit.resetPassword", promo: "audit.promo", grant_pro: "audit.grantPro",
  plan: "audit.plan", guarantee: "audit.guarantee", settings: "audit.settings", city_settings: "audit.citySettings",
  city_settings_reset: "audit.citySettingsReset", config: "audit.config", config_revert: "audit.configRevert",
  help_insert: "audit.helpInsert", help_update: "audit.helpUpdate", help_delete: "audit.helpDelete",
  promo_price: "audit.promoPrice", support_reply: "audit.supportReply", support_status: "audit.supportStatus", order_close: "audit.orderClose", order_delete: "audit.orderDelete", broadcast: "audit.broadcast", staff_set: "audit.staffSet", staff_remove: "audit.staffRemove", staff_suspend: "audit.staffSuspend", staff_resume: "audit.staffResume",
};
export function actionLabel(t: (k: DictKey) => string, a: string) {
  return ACTION_KEY[a] ? t(ACTION_KEY[a]) : a;
}

function fmtDate(iso: string, lang: string) {
  return new Date(iso).toLocaleString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/* ---------- Шапка панели: роль ---------- */

export function RoleBanner({ role }: { role: StaffRole }) {
  const { t } = useI18n();
  const sub = role === "owner" ? t("staff.ownerSub") : role === "admin" ? t("staff.adminSub") : t("staff.moderatorSub");
  return (
    <Card className={`flex items-center gap-3 p-4 ${role === "owner" ? "border-amber-300 bg-amber-50/60" : ""}`}>
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${role === "owner" ? "bg-amber-100 text-amber-600" : "bg-brand-50 text-brand"}`}>
        {ROLE_ICON[role]}
      </span>
      <span className="min-w-0">
        <span className="block text-lg font-extrabold">{role === "owner" ? t("staff.panelOwner") : role === "admin" ? t("staff.panelAdmin") : t("staff.panelModerator")}</span>
        <span className="block text-sm text-muted">{sub}</span>
      </span>
    </Card>
  );
}

/* ---------- Главная сотрудника ---------- */

type Home = { services: number; orders: number; offers: number; reports: number; appeals: number; recent: { action: string; details: string | null; created_at: string }[] };

export function StaffHome({ go }: { go: (tab: string) => void }) {
  const { t, lang } = useI18n();
  const { can } = useStaff();
  const [h, setH] = useState<Home | null>(null);
  const [a, setA] = useState<Record<string, number> | null>(null);
  const [f, setF] = useState<Record<string, number> | null>(null);
  const canStats = can("stats");
  const canFinance = can("finance");
  useEffect(() => {
    supabase.rpc("staff_home").then(({ data }) => setH((data as Home) ?? null));
    if (canStats) supabase.rpc("admin_analytics", { p_period: "month" }).then(({ data }) => setA((data as Record<string, number>) ?? null));
    if (canFinance) supabase.rpc("admin_finance").then(({ data }) => setF((data as Record<string, number>) ?? null));
  }, [canStats, canFinance]);

  const tile = (n: number | undefined, label: string, tab?: string, warn?: boolean) => (
    <button
      type="button"
      key={label}
      onClick={() => tab && go(tab)}
      className={`rounded-3xl border bg-white p-4 text-left transition ${warn ? "border-amber-200 bg-amber-50" : "border-line"} ${tab ? "hover:border-brand-200" : "cursor-default"}`}
    >
      <span className="block text-3xl font-extrabold">{n ?? 0}</span>
      <span className="mt-1 block text-sm text-muted">{label}</span>
    </button>
  );

  return (
    <div className="space-y-5">
      <section>
        <h2 className="mb-2 font-bold">{t("staff.tasks")}</h2>
        {!h ? (
          <SkeletonTiles count={4} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tile(h.services + h.offers, t("staff.taskServices"), can("moderation") ? "moderation" : undefined, h.services + h.offers > 0)}
            {tile(h.orders, t("staff.taskOrders"), can("moderation") ? "moderation" : undefined, h.orders > 0)}
            {tile(h.reports, t("staff.taskReports"), can("reports") ? "reports" : undefined, h.reports > 0)}
            {tile(h.appeals, t("staff.taskAppeals"), can("violations") ? "violations" : undefined, h.appeals > 0)}
          </div>
        )}
      </section>

      {canStats && (
        <section>
          <h2 className="mb-2 font-bold">{t("staff.overview")}</h2>
          {!a ? (
            <SkeletonTiles count={4} />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {tile(a.users, t("an.users"), "stats")}
              {tile(a.masters, t("an.masters"), "stats")}
              {tile(a.companies, t("an.companies"), "stats")}
              {tile(a.registrations, t("an.registrations30"), "stats")}
            </div>
          )}
        </section>
      )}

      {canFinance && f && (
        <section>
          <h2 className="mb-2 font-bold">{t("fin.title")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {tile(f.revenue, t("fin.revenueMonth"), "finance")}
            {tile(f.subs_active, t("fin.subsActive"), "finance")}
            {tile(f.pro_active, t("fin.proActive"), "finance")}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 flex items-center gap-2 font-bold">
          <History size={18} className="text-brand" /> {t("staff.myRecent")}
        </h2>
        {!h ? (
          <SkeletonRows count={2} />
        ) : h.recent.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 text-center text-sm text-muted">{t("staff.noRecent")}</p>
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {h.recent.map((r, i) => (
              <div key={i} className="flex items-start gap-3 p-3">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{actionLabel(t, r.action)}</span>
                  {r.details && <span className="block truncate text-sm text-muted">{r.details}</span>}
                </span>
                <span className="shrink-0 text-xs text-muted">{fmtDate(r.created_at, lang)}</span>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}

/* ---------- Аналитика: день / неделя / месяц / год + регистрации за 6 месяцев ---------- */

type Analytics = Record<string, number> & { months: { month: string; users: number; masters: number; companies: number; orders: number }[] };

export function AnalyticsAdmin({ legacy }: { legacy: ReactNode }) {
  const { t, lang } = useI18n();
  const [period, setPeriod] = useState<"day" | "week" | "month" | "year">("month");
  const [a, setA] = useState<Analytics | null>(null);
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setA(null);
    supabase.rpc("admin_analytics", { p_period: period }).then(({ data }) => alive && setA((data as Analytics) ?? null));
    return () => {
      alive = false;
    };
  }, [period]);

  const max = a ? Math.max(1, ...a.months.map((m) => m.users + m.masters + m.companies)) : 1;
  const monthName = (ym: string) => new Date(ym + "-01T00:00:00").toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { month: "short" });
  const total = a ? a.users + a.masters + a.companies : 0;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

  return (
    <div className="space-y-5">
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { value: "day", label: t("an.day") },
          { value: "week", label: t("an.week") },
          { value: "month", label: t("an.month") },
          { value: "year", label: t("an.year") },
        ]}
      />
      {!a ? (
        <SkeletonTiles />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {(
              [
                ["registrations", "an.registrations"],
                ["services_new", "an.servicesNew"],
                ["orders_new", "an.ordersNew"],
                ["responses", "an.responses"],
                ["deals_accepted", "an.dealsAccepted"],
                ["deals_done", "an.dealsDone"],
                ["reports", "an.reports"],
                ["reports_resolved", "an.reportsResolved"],
                ["moderated", "an.moderated"],
              ] as [string, DictKey][]
            ).map(([k, label]) => (
              <Card key={k} className="p-4">
                <div className="text-3xl font-extrabold">{a[k] ?? 0}</div>
                <div className="mt-1 text-sm text-muted">{t(label)}</div>
              </Card>
            ))}
          </div>

          <Card className="p-4">
            <h3 className="font-bold">{t("an.regChart")}</h3>
            <div className="mt-4 flex h-40 items-end gap-3" role="img" aria-label={t("an.regChart")}>
              {a.months.map((m) => {
                const sum = m.users + m.masters + m.companies;
                return (
                  <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-xs font-bold">{sum}</span>
                    <div className="flex w-full max-w-10 flex-col-reverse overflow-hidden rounded-lg" style={{ height: `${(sum / max) * 100}%`, minHeight: sum ? 6 : 2 }}>
                      <span className="bg-brand" style={{ flex: m.users || 0 }} />
                      <span className="bg-[#5cb874]" style={{ flex: m.masters || 0 }} />
                      <span className="bg-amber-400" style={{ flex: m.companies || 0 }} />
                      {sum === 0 && <span className="flex-1 bg-line" />}
                    </div>
                    <span className="text-xs text-muted">{monthName(m.month)}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 space-y-1.5 text-sm">
              <Legend color="bg-brand" label={t("an.users")} value={`${a.users} · ${pct(a.users)}%`} />
              <Legend color="bg-[#5cb874]" label={t("an.masters")} value={`${a.masters} · ${pct(a.masters)}%`} />
              <Legend color="bg-amber-400" label={t("an.companies")} value={`${a.companies} · ${pct(a.companies)}%`} />
            </div>
          </Card>
        </>
      )}
      <h3 className="pt-2 font-bold">{t("an.now")}</h3>
      {legacy}
    </div>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`h-3 w-3 rounded-full ${color}`} />
      <span className="flex-1">{label}</span>
      <b>{value}</b>
    </div>
  );
}

/* ---------- Финансы ---------- */

export function FinanceAdmin() {
  const { t } = useI18n();
  const [f, setF] = useState<Record<string, number | boolean> | null>(null);
  useEffect(() => {
    supabase.rpc("admin_finance").then(({ data }) => setF((data as Record<string, number>) ?? null));
  }, []);
  if (!f) return <SkeletonTiles />;
  const n = (k: string) => Number(f[k] ?? 0);
  return (
    <div className="space-y-4">
      {!f.payments_connected && (
        <p className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
          <Wallet size={18} className="mt-0.5 shrink-0" /> {t("fin.notConnected")}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(
          [
            ["revenue", "fin.revenueMonth", true],
            ["subs_active", "fin.subsActive"],
            ["subs_free", "fin.subsFree"],
            ["subs_masters", "fin.subsMasters"],
            ["subs_companies", "fin.subsCompanies"],
            ["pro_active", "fin.proActive"],
            ["promo_uses", "fin.promoUses"],
            ["promo_uses_month", "fin.promoUsesMonth"],
          ] as [string, DictKey, boolean?][]
        ).map(([k, label, money]) => (
          <Card key={k} className="p-4">
            <div className="text-3xl font-extrabold">{money ? `₸ ${n(k).toLocaleString("ru-RU")}` : n(k)}</div>
            <div className="mt-1 text-sm text-muted">{t(label)}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ---------- Команда: роли и права ---------- */

type StaffRow = { id: string; name: string; phone: string | null; role: StaffRole; perms: Perm[]; suspended: boolean };

const PERM_KEY: Record<Perm, DictKey> = {
  moderation: "perm.moderation", reports: "perm.reports", users: "perm.users", block: "perm.block",
  violations: "perm.violations", passwords: "perm.passwords", help: "perm.help", promo: "perm.promo",
  tariffs: "perm.tariffs", constructor: "perm.constructor", stats: "perm.stats", finance: "perm.finance",
  audit: "perm.audit", team: "perm.team",
  support: "perm.support", orders: "perm.orders", catalog: "perm.catalog", notify: "perm.notify",
};

function errText(t: (k: DictKey) => string, m?: string) {
  if (!m) return "";
  if (m.includes("last_owner")) return t("staff.errLastOwner");
  if (m.includes("no_permission")) return t("staff.errNoPerm");
  if (m.includes("self")) return t("staff.errSelf");
  return t("auth.errNetwork");
}

export function TeamAdmin() {
  const { t } = useI18n();
  const { staff } = useStaff();
  const isOwner = staff?.role === "owner";
  const [list, setList] = useState<StaffRow[] | null>(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => {
    supabase.rpc("staff_list").then(({ data }) => setList((data as StaffRow[]) ?? []));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const suspend = async (r: StaffRow) => {
    setMsg("");
    const { error } = await supabase.rpc("staff_suspend", { p_id: r.id, p_on: !r.suspended });
    if (error) return setMsg(errText(t, error.message));
    load();
  };

  return (
    <div className="space-y-4">
      {isOwner && <AddStaff onDone={load} />}
      {!isOwner && <p className="rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">{t("staff.adminNote")}</p>}
      {msg && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-danger">{msg}</p>}
      {!list ? (
        <SkeletonRows />
      ) : (
        list.map((r) => (
          <StaffCard key={r.id} row={r} isOwner={isOwner} onSuspend={() => suspend(r)} onDone={load} canSuspend={isOwner || r.role === "moderator"} />
        ))
      )}
    </div>
  );
}

function StaffCard({ row, isOwner, canSuspend, onSuspend, onDone }: { row: StaffRow; isOwner: boolean; canSuspend: boolean; onSuspend: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [edit, setEdit] = useState(false);
  return (
    <Card className={`p-4 ${row.suspended ? "opacity-70" : ""}`}>
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${row.role === "owner" ? "bg-amber-100 text-amber-600" : "bg-brand-50 text-brand"}`}>
          {ROLE_ICON[row.role]}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{row.name}</span>
          <span className="block text-sm text-muted">
            {roleLabel(t, row.role)}
            {row.phone ? ` · ${formatPhone(row.phone)}` : ""}
          </span>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${row.suspended ? "bg-red-50 text-danger" : "bg-brand-50 text-brand-dark"}`}>
            {row.suspended ? t("staff.suspended") : t("staff.active")}
          </span>
        </span>
      </div>
      {row.role !== "owner" && (
        <p className="mt-2 text-xs text-muted">{row.perms.map((p) => t(PERM_KEY[p])).join(" · ") || "—"}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {isOwner && (
          <Button variant="outline" onClick={() => setEdit(!edit)}>
            {t("staff.edit")}
          </Button>
        )}
        {canSuspend && row.role !== "owner" && (
          <Button variant="outline" onClick={onSuspend}>
            <Ban size={16} /> {row.suspended ? t("staff.resume") : t("staff.suspend")}
          </Button>
        )}
      </div>
      {edit && (
        <RoleEditor
          id={row.id}
          initialRole={row.role}
          initialPerms={row.perms}
          onDone={() => {
            setEdit(false);
            onDone();
          }}
        />
      )}
    </Card>
  );
}

function RoleEditor({ id, initialRole, initialPerms, onDone }: { id: string; initialRole: StaffRole | null; initialPerms: Perm[]; onDone: () => void }) {
  const { t } = useI18n();
  const [role, setRole] = useState<StaffRole | "none">(initialRole ?? "moderator");
  const [perms, setPerms] = useState<Perm[]>(initialRole && initialRole !== "owner" ? initialPerms : ROLE_PRESETS.moderator);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const pickRole = (r: StaffRole | "none") => {
    setRole(r);
    if (r === "admin" || r === "moderator") setPerms(ROLE_PRESETS[r]);
  };
  const save = async () => {
    setBusy(true);
    setErr("");
    const { error } = await supabase.rpc("staff_set", {
      p_id: id,
      p_role: role === "none" ? null : role,
      p_perms: role === "none" || role === "owner" ? [] : perms,
    });
    setBusy(false);
    if (error) return setErr(errText(t, error.message));
    onDone();
  };

  return (
    <div className="mt-4 space-y-3 border-t border-line pt-4">
      <Segmented
        value={role}
        onChange={pickRole}
        options={[
          { value: "moderator", label: t("staff.moderator") },
          { value: "admin", label: t("staff.admin") },
          { value: "owner", label: t("staff.owner") },
          { value: "none", label: t("staff.none") },
        ]}
      />
      {role === "owner" && <p className="text-sm text-muted">{t("staff.ownerAll")}</p>}
      {(role === "admin" || role === "moderator") && (
        <div className="divide-y divide-line rounded-2xl border border-line">
          {ALL_PERMS.map((p) => (
            <label key={p} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
              <span>{t(PERM_KEY[p])}</span>
              <Toggle checked={perms.includes(p)} onChange={(on) => setPerms(on ? [...perms, p] : perms.filter((x) => x !== p))} label={t(PERM_KEY[p])} />
            </label>
          ))}
        </div>
      )}
      {err && <p role="alert" className="text-sm font-semibold text-danger">{err}</p>}
      <Button className="w-full" disabled={busy} onClick={save}>
        {t("common.save")}
      </Button>
    </div>
  );
}

function AddStaff({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const [phone, setPhone] = useState("");
  const [found, setFound] = useState<{ id: string; name: string; role: StaffRole | null } | null | undefined>(undefined);
  const find = async () => {
    const { data } = await supabase.rpc("staff_find", { p_phone: phone });
    const row = (data as { id: string; name: string; role: StaffRole | null }[] | null)?.[0];
    setFound(row ?? null);
  };
  return (
    <Card className="space-y-3 p-4">
      <h2 className="flex items-center gap-2 font-bold">
        <UserPlus size={20} className="text-brand" /> {t("staff.add")}
      </h2>
      <p className="text-sm text-muted">{t("staff.addSub")}</p>
      <div className="flex gap-2">
        <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="+7 700 123 45 67" className={`${inputCls} flex-1`} />
        <Button variant="outline" onClick={find} disabled={phone.replace(/\D/g, "").length < 10}>
          {t("common.search")}
        </Button>
      </div>
      {found === null && <p className="text-sm text-danger">{t("staff.notFound")}</p>}
      {found && (
        <div className="rounded-2xl bg-brand-50 p-3">
          <p className="font-semibold">
            {found.name} {found.role ? `· ${t("staff.already")}` : ""}
          </p>
          <RoleEditor
            id={found.id}
            initialRole={found.role}
            initialPerms={[]}
            onDone={() => {
              setFound(undefined);
              setPhone("");
              onDone();
            }}
          />
        </div>
      )}
    </Card>
  );
}

/* ---------- Журнал действий ---------- */

type AuditRow = { id: number; created_at: string; admin_id: string; admin_name: string | null; admin_role: string | null; action: string; target_kind: string | null; target_id: string | null; details: string | null };

export function AuditLog() {
  const { t, lang } = useI18n();
  const [days, setDays] = useState<"1" | "7" | "30" | "365">("30");
  const [who, setWho] = useState("");
  const [list, setList] = useState<AuditRow[] | null>(null);
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setList(null);
    supabase.rpc("admin_audit", { p_days: Number(days) }).then(({ data }) => alive && setList((data as AuditRow[]) ?? []));
    return () => {
      alive = false;
    };
  }, [days]);
  const people = list ? Array.from(new Map(list.map((r) => [r.admin_id, r.admin_name ?? "—"])).entries()) : [];
  const shown = (list ?? []).filter((r) => !who || r.admin_id === who);
  return (
    <div className="space-y-3">
      <Segmented
        value={days}
        onChange={setDays}
        options={[
          { value: "1", label: t("an.day") },
          { value: "7", label: t("an.week") },
          { value: "30", label: t("an.month") },
          { value: "365", label: t("an.year") },
        ]}
      />
      {people.length > 1 && (
        <select value={who} onChange={(e) => setWho(e.target.value)} className="h-11 w-full rounded-xl border border-line bg-white px-3 text-sm font-semibold">
          <option value="">{t("audit.everyone")}</option>
          {people.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      )}
      {!list ? (
        <SkeletonRows />
      ) : shown.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-muted">{t("audit.empty")}</p>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {shown.map((r) => (
            <div key={r.id} className="p-3">
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold">{actionLabel(t, r.action)}</span>
                <span className="shrink-0 text-xs text-muted">{fmtDate(r.created_at, lang)}</span>
              </div>
              <p className="text-sm text-muted">
                {r.admin_name ?? "—"} · {roleLabel(t, r.admin_role)}
                {r.target_id ? ` · #${r.target_id.slice(0, 8)}` : ""}
              </p>
              {r.details && <p className="mt-0.5 break-words text-sm">{r.details}</p>}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
