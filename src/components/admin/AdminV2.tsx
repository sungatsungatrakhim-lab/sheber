"use client";

// Админка точно по макету «Шебер — әкімшілік панель» (PDF заказчика):
// слева меню с иконками на светло-зелёном фоне, сверху плашка роли, колокольчик и аватар,
// вкладки-«пилюли», карточки с цифрами, графики, таблицы.

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Ban, BarChart3, Bell, Building2, ChevronDown, ChevronRight, ClipboardList, Coins, Crown, FileText, Flag, Gift, Headphones,
  Heart, Home, LayoutGrid, Link2, Mail, Menu, Scale, Settings, Shield, User, Users, Wrench, X, type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useNotifications } from "@/lib/notifications";
import { supabase } from "@/lib/supabase";
import { ScrollLock } from "@/components/ScrollLock";
import { useSiteConfig } from "@/lib/siteConfig";
import type { Perm, StaffRole } from "@/lib/staff";

/* ---------- Подписи на двух языках ---------- */

export function useL() {
  const { lang } = useI18n();
  return (ru: string, kk: string) => (lang === "kk" ? kk : ru);
}

/* ---------- Меню по ролям (как в макете) ---------- */

export type Screen =
  | "home" | "analytics" | "users" | "companies" | "content" | "tariffs" | "finance" | "team" | "settings"
  | "ads" | "orders" | "catalog" | "payments" | "reports" | "support" | "broadcast" | "audit"
  | "moderation" | "appeals" | "blocks" | "history" | "integrations" | "passwords";

type Item = { id: Screen; icon: LucideIcon; ru: string; kk: string; perm?: Perm | Perm[] };

const I: Record<Screen, Item> = {
  home: { id: "home", icon: Home, ru: "Главная", kk: "Басты" },
  analytics: { id: "analytics", icon: BarChart3, ru: "Аналитика", kk: "Аналитика", perm: "stats" },
  users: { id: "users", icon: Users, ru: "Пользователи", kk: "Пайдаланушылар", perm: "users" },
  companies: { id: "companies", icon: Building2, ru: "Компании", kk: "Компаниялар", perm: "users" },
  content: { id: "content", icon: FileText, ru: "Контент", kk: "Контент", perm: ["help", "constructor"] },
  tariffs: { id: "tariffs", icon: Crown, ru: "Тарифы", kk: "Тарифтер", perm: "tariffs" },
  finance: { id: "finance", icon: Coins, ru: "Финансы", kk: "Қаржы", perm: "finance" },
  team: { id: "team", icon: User, ru: "Команда", kk: "Команда", perm: "team" },
  settings: { id: "settings", icon: Settings, ru: "Настройки", kk: "Баптаулар", perm: ["constructor", "tariffs", "catalog"] },
  ads: { id: "ads", icon: FileText, ru: "Объявления", kk: "Жарнамалар", perm: "moderation" },
  orders: { id: "orders", icon: ClipboardList, ru: "Заказы", kk: "Тапсырыстар", perm: "orders" },
  catalog: { id: "catalog", icon: LayoutGrid, ru: "Каталог", kk: "Каталог", perm: "catalog" },
  payments: { id: "payments", icon: Coins, ru: "Платежи", kk: "Төлемдер", perm: "finance" },
  reports: { id: "reports", icon: Flag, ru: "Жалобы", kk: "Шағымдар", perm: "reports" },
  support: { id: "support", icon: Headphones, ru: "Поддержка", kk: "Қолдау", perm: "support" },
  broadcast: { id: "broadcast", icon: Mail, ru: "Рассылки", kk: "Жіберілімдер", perm: "notify" },
  audit: { id: "audit", icon: FileText, ru: "Журнал действий", kk: "Әрекеттер журналы", perm: "audit" },
  moderation: { id: "moderation", icon: Shield, ru: "Модерация", kk: "Модерация", perm: "moderation" },
  appeals: { id: "appeals", icon: Scale, ru: "Апелляции", kk: "Апелляциялар", perm: "violations" },
  blocks: { id: "blocks", icon: Ban, ru: "Блокировки", kk: "Бұғаттаулар", perm: "violations" },
  history: { id: "history", icon: FileText, ru: "История действий", kk: "Әрекеттер тарихы" },
  integrations: { id: "integrations", icon: Link2, ru: "Интеграции", kk: "Интеграциялар", perm: "constructor" },
  passwords: { id: "passwords", icon: Shield, ru: "Пароли", kk: "Құпиясөздер", perm: "passwords" },
};

export const MENUS: Record<StaffRole, Screen[]> = {
  owner: ["home", "analytics", "users", "companies", "content", "tariffs", "finance", "team", "settings"],
  admin: ["home", "users", "ads", "orders", "companies", "catalog", "tariffs", "payments", "reports", "support", "broadcast", "analytics", "audit", "appeals", "blocks"],
  moderator: ["home", "moderation", "ads", "orders", "users", "reports", "appeals", "blocks", "history"],
};

// Право на экран; у модератора «Заказы» — это проверка новых заказов
export function screenPerm(s: Screen, role: StaffRole): Perm[] | null {
  if (role === "moderator" && s === "orders") return ["moderation"];
  const p = I[s].perm;
  return p ? (Array.isArray(p) ? p : [p]) : null;
}
export const screenLabel = (s: Screen, lang: string) => (lang === "kk" ? I[s].kk : I[s].ru);

export const roleName = (r: StaffRole, lang: string) =>
  lang === "kk" ? { owner: "Иесі", admin: "Әкімші", moderator: "Модератор" }[r] : { owner: "Владелец", admin: "Администратор", moderator: "Модератор" }[r];

/* ---------- Каркас ---------- */

export function AdminShell({
  role, canSwitch, onRole, menu, current, counts, onNav, children,
}: {
  role: StaffRole;
  canSwitch: boolean;
  onRole: (r: StaffRole) => void;
  menu: Screen[];
  current: Screen;
  counts: Partial<Record<Screen, number>>;
  onNav: (s: Screen) => void;
  children: ReactNode;
}) {
  const { lang } = useI18n();
  const L = useL();
  const { profile } = useStore();
  const { unread } = useNotifications();
  const [drawer, setDrawer] = useState(false);
  const { brand } = useSiteConfig();
  const brandName = (lang === "kk" ? brand.name_kk : brand.name_ru) || "Istap";
  const [roleOpen, setRoleOpen] = useState(false);

  const nav = (
    <nav className="space-y-0.5" aria-label={L("Меню админки", "Әкімшілік мәзірі")}>
      {menu.map((s) => {
        const it = I[s];
        const Icon = it.icon;
        const on = current === s;
        return (
          <button
            key={s}
            type="button"
            onClick={() => {
              onNav(s);
              setDrawer(false);
            }}
            aria-current={on ? "page" : undefined}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[15px] transition ${
              on ? "bg-[#dff1e4] font-bold text-ink" : "text-ink hover:bg-[#e8f5ec]"
            }`}
          >
            <Icon size={18} className={on ? "text-brand" : "text-ink/70"} />
            <span className="min-w-0 flex-1 leading-tight">{lang === "kk" ? it.kk : it.ru}</span>
            {counts[s] ? <span className="rounded-full bg-brand px-1.5 text-xs font-bold text-white">{counts[s]}</span> : null}
          </button>
        );
      })}
    </nav>
  );

  const logo = (
    <Link href="/" className="flex items-center gap-1.5 px-3 text-xl font-extrabold text-brand">
      <Home size={20} strokeWidth={2.5} /> {brandName}
    </Link>
  );

  return (
    <div className="min-h-dvh bg-[#f6f8f6] lg:p-4">
      <div className="mx-auto flex min-h-dvh max-w-[1400px] overflow-hidden bg-white lg:min-h-[calc(100dvh-2rem)] lg:rounded-[28px] lg:border lg:border-[#cfe8d6] lg:shadow-sm">
        {/* Меню слева (компьютер) */}
        <aside className="hidden w-60 shrink-0 border-r border-[#cfe8d6] bg-[#f1f8f3] px-3 py-5 lg:block">
          {logo}
          <div className="mt-6">{nav}</div>
        </aside>

        {/* Меню выезжает (телефон) */}
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setDrawer(false)}>
            <ScrollLock />
            <div className="absolute inset-0 bg-black/40" />
            <aside className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-[#f1f8f3] px-3 py-5" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                {logo}
                <button type="button" aria-label={L("Закрыть", "Жабу")} onClick={() => setDrawer(false)} className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-white">
                  <X size={20} />
                </button>
              </div>
              <div className="mt-6">{nav}</div>
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Шапка: роль, колокольчик, избранное, аватар */}
          <header className="flex items-center gap-2 px-4 pt-4 sm:px-8 sm:pt-6">
            <button type="button" aria-label={L("Меню", "Мәзір")} onClick={() => setDrawer(true)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-line lg:hidden">
              <Menu size={20} />
            </button>
            <span className="text-lg font-extrabold text-brand lg:hidden">{brandName}</span>
            <div className="ml-auto flex items-center gap-2.5">
              <div className="relative">
                <button
                  type="button"
                  disabled={!canSwitch}
                  onClick={() => setRoleOpen(!roleOpen)}
                  className="flex h-8 items-center gap-1 rounded-full bg-brand px-4 text-sm font-bold text-white disabled:cursor-default"
                  aria-haspopup={canSwitch ? "menu" : undefined}
                >
                  {roleName(role, lang)}
                  {canSwitch && <ChevronDown size={14} />}
                </button>
                {roleOpen && canSwitch && (
                  <div role="menu" className="absolute right-0 top-10 z-30 w-56 rounded-2xl border border-line bg-white p-1.5 shadow-lg">
                    <p className="px-3 pb-1 pt-1.5 text-xs text-muted">{L("Посмотреть панель как", "Панельді қалай көру")}</p>
                    {(["owner", "admin", "moderator"] as StaffRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onRole(r);
                          setRoleOpen(false);
                        }}
                        className={`block w-full rounded-xl px-3 py-2 text-left text-sm font-semibold ${role === r ? "bg-brand-50 text-brand-dark" : "hover:bg-gray-50"}`}
                      >
                        {roleName(r, lang)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <Link href="/profile/notifications" aria-label={L("Уведомления", "Хабарландырулар")} className="relative flex h-9 w-9 items-center justify-center rounded-full hover:bg-gray-50">
                <Bell size={20} className="fill-amber-300 text-amber-500" />
                {unread > 0 && <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-danger" />}
              </Link>
              <Link href="/profile/favorites" aria-label={L("Избранное", "Таңдаулылар")} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-gray-50">
                <Heart size={18} />
              </Link>
              <Link href="/profile" aria-label={L("Профиль", "Профиль")}>
                <Avatar name={profile.name || "?"} size={40} personId={profile.id} />
              </Link>
            </div>
          </header>
          <main className="min-w-0 flex-1 px-4 pb-10 pt-3 sm:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}

/* ---------- Детали оформления ---------- */

export function H1({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-extrabold sm:text-[28px]">{children}</h1>
      {right}
    </div>
  );
}
export function H2({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 mt-6 flex items-center justify-between gap-2">
      <h2 className="text-base font-extrabold sm:text-lg">{children}</h2>
      {right && <span className="text-sm">{right}</span>}
    </div>
  );
}

// Вкладки-«пилюли» с обводкой, как в макете
export function Pills<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-bold transition ${
              on ? "border-brand bg-[#dff1e4] text-brand-dark" : "border-line bg-white text-ink hover:border-brand/50"
            }`}
          >
            {o.label}
            {o.count ? <span className="rounded-full bg-brand px-1.5 text-xs text-white">{o.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export function Kpi({ value, label, delta, money }: { value: number | string; label: string; delta?: number | null; money?: boolean }) {
  const v = typeof value === "number" ? `${money ? "₸ " : ""}${value.toLocaleString("ru-RU")}` : value;
  return (
    <div className="rounded-2xl border border-line bg-white px-3 py-4 text-center">
      <div className="text-2xl font-extrabold sm:text-[28px]">{v}</div>
      <div className="mt-0.5 text-sm text-muted">{label}</div>
      {delta !== undefined && delta !== null && (
        <div className={`mt-0.5 text-sm font-bold ${delta >= 0 ? "text-brand" : "text-danger"}`}>
          {delta >= 0 ? "+" : ""}
          {delta}%
        </div>
      )}
    </div>
  );
}
export const growth = (now: number, prev: number) => (prev > 0 ? Math.round(((now - prev) / prev) * 100) : now > 0 ? 100 : 0);

// Линейный график с заливкой (активность за 30 дней)
export function LineChart({ points, label }: { points: number[]; label: string }) {
  const W = 600;
  const H = 180;
  const max = Math.max(1, ...points);
  const n = Math.max(1, points.length - 1);
  const xy = points.map((p, i) => [(i / n) * W, H - 8 - (p / max) * (H - 24)]);
  const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full sm:h-52" preserveAspectRatio="none" role="img" aria-label={label}>
      <polygon points={`0,${H} ${line} ${W},${H}`} fill="#dff1e4" />
      <polyline points={line} fill="none" stroke="#1a7f37" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// Столбики по месяцам
export function Bars({ values, labels, label, money }: { values: number[]; labels: string[]; label: string; money?: boolean }) {
  const max = Math.max(1, ...values);
  return (
    <div>
      <div className="flex h-48 items-end gap-3 border-b border-l border-line pl-2 sm:h-56 sm:gap-5" role="img" aria-label={label}>
        {values.map((v, i) => (
          <div key={i} className="flex h-full flex-1 flex-col items-center justify-end" title={money ? `₸ ${v.toLocaleString("ru-RU")}` : String(v)}>
            <div className="w-full max-w-20 rounded-t-md bg-[#1ea54b]" style={{ height: `${(v / max) * 92}%`, minHeight: v ? 6 : 2 }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3 pl-2 sm:gap-5">
        {labels.map((l, i) => (
          <span key={i} className="flex-1 text-center text-xs text-muted">
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

// Кольцевая диаграмма
export function Donut({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 120 120" className="h-32 w-32 -rotate-90 sm:h-36 sm:w-36" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(", ")}>
        <circle cx="60" cy="60" r={R} fill="none" stroke="#eef2ef" strokeWidth="22" />
        {total > 0 &&
          parts.map((p) => {
            const len = (p.value / total) * C;
            const el = <circle key={p.label} cx="60" cy="60" r={R} fill="none" stroke={p.color} strokeWidth="22" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} />;
            acc += len;
            return el;
          })}
      </svg>
      <div className="space-y-2">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-2 text-[15px]">
            <span className="h-3.5 w-3.5 rounded-full" style={{ background: p.color }} />
            <span>{p.label}</span>
            <b className="ml-1">{total ? Math.round((p.value / total) * 100) : 0}%</b>
          </div>
        ))}
      </div>
    </div>
  );
}

// Статус-«таблетка»
export function Badge({ tone, children }: { tone: "green" | "red" | "amber" | "gray" | "blue"; children: ReactNode }) {
  const c = { green: "bg-[#dff1e4] text-brand-dark", red: "bg-red-100 text-red-700", amber: "bg-amber-100 text-amber-800", gray: "bg-gray-100 text-muted", blue: "bg-blue-50 text-blue-700" }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${c}`}>{children}</span>;
}

// Таблица: на телефоне можно прокрутить вбок
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[560px] border-collapse text-left text-[15px]">
        <thead>
          <tr className="border-b border-line text-sm text-muted">
            {head.map((h) => (
              <th key={h} className="py-2.5 pr-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-line">{children}</tbody>
      </table>
    </div>
  );
}

// Строка списка «картинка — заголовок — подпись — дата — Посмотреть»
export function RowItem({ thumb, title, sub, date, action, onClick }: { thumb: ReactNode; title: string; sub?: string; date?: string; action: string; onClick: () => void }) {
  return (
    <div className="flex items-center gap-3 border-b border-line py-3">
      <span className="shrink-0">{thumb}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{title}</span>
        {sub && <span className="block truncate text-sm text-muted">{sub}</span>}
        {date && <span className="block text-sm text-muted">{date}</span>}
      </span>
      <button type="button" onClick={onClick} className="h-10 shrink-0 rounded-xl bg-brand px-4 text-[15px] font-bold text-white hover:bg-brand-dark">
        {action}
      </button>
    </div>
  );
}
export function Thumb({ src }: { src?: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" className="h-12 w-12 rounded-xl object-cover" />;
  return <span className="block h-12 w-12 rounded-xl bg-gradient-to-br from-[#d8c3a5] to-[#8b6f4e]" />;
}

export function SearchBar({ value, onChange, placeholder, onFilters, filtersOn }: { value: string; onChange: (v: string) => void; placeholder: string; onFilters?: () => void; filtersOn?: boolean }) {
  const L = useL();
  return (
    <div className="mb-3 flex gap-2">
      <input
        className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-4 text-[15px] outline-none focus:border-brand"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`🔍 ${placeholder}`}
      />
      {onFilters && (
        <button type="button" onClick={onFilters} className={`h-11 shrink-0 rounded-xl border px-4 text-[15px] font-semibold ${filtersOn ? "border-brand bg-brand-50 text-brand-dark" : "border-line bg-white"}`}>
          {L("Фильтры", "Сүзгілер")}
        </button>
      )}
    </div>
  );
}

export function BigButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mb-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-base font-bold text-white hover:bg-brand-dark">
      {children}
    </button>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line p-6 text-center text-[15px] text-muted">{children}</p>;
}

export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
export const fmtDT = (iso: string) => new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/* ---------- Главные экраны ---------- */

export type Dash = Record<string, number> & { series: { d: string; n: number }[] };

export function useDashboard() {
  const [d, setD] = useState<Dash | null>(null);
  useEffect(() => {
    supabase.rpc("admin_dashboard").then(({ data }) => setD((data as Dash) ?? null));
  }, []);
  return d;
}

export function OwnerHome() {
  const L = useL();
  const d = useDashboard();
  return (
    <>
      <H1>{L("Добро пожаловать, владелец! 👋", "Қош келдіңіз, иесі! 👋")}</H1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi value={d?.users ?? "—"} label={L("Пользователи", "Пайдаланушылар")} delta={d ? growth(d.users, d.users_prev) : null} />
        <Kpi value={d?.masters ?? "—"} label={L("Мастера", "Шеберлер")} delta={d ? growth(d.masters, d.masters_prev) : null} />
        <Kpi value={d?.companies ?? "—"} label={L("Компании", "Компаниялар")} delta={d ? growth(d.companies, d.companies_prev) : null} />
        <Kpi value={d?.orders ?? "—"} label={L("Заказы", "Тапсырыстар")} delta={d ? growth(d.orders, d.orders_prev) : null} />
      </div>
      <H2>{L("Активность за последние 30 дней", "Соңғы 30 күндегі белсенділік")}</H2>
      <LineChart points={(d?.series ?? []).map((x) => x.n)} label={L("Активность за 30 дней", "30 күндегі белсенділік")} />
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Kpi value={d?.revenue_month ?? 0} money label={L("Доход за месяц", "Айдағы түсім")} />
        <Kpi value={d ? `+${d.regs_30.toLocaleString("ru-RU")}` : "—"} label={L("Новые регистрации", "Жаңа тіркелулер")} />
        <Kpi value={d?.subs_active ?? "—"} label={L("Подписки (активные)", "Жазылымдар (белсенді)")} />
      </div>
    </>
  );
}

export function AdminHome() {
  const L = useL();
  const d = useDashboard();
  return (
    <>
      <H1>{L("Статистика за 30 дней", "30 күндегі статистика")}</H1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi value={d?.users ?? "—"} label={L("Пользователи", "Пайдаланушылар")} />
        <Kpi value={d?.masters ?? "—"} label={L("Мастера", "Шеберлер")} />
        <Kpi value={d?.companies ?? "—"} label={L("Компании", "Компаниялар")} />
        <Kpi value={d?.orders ?? "—"} label={L("Заказы", "Тапсырыстар")} />
      </div>
      <H2>{L("Активность на платформе", "Платформадағы белсенділік")}</H2>
      <LineChart points={(d?.series ?? []).map((x) => x.n)} label={L("Активность на платформе", "Платформадағы белсенділік")} />
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi value={d?.in_work ?? "—"} label={L("В работе", "Жұмыста")} />
        <Kpi value={d?.reports_new ?? "—"} label={L("Жалобы", "Шағымдар")} />
        <Kpi value={d?.appeals_new ?? "—"} label={L("Апелляции", "Апелляциялар")} />
        <Kpi value={d?.support_new ?? "—"} label={L("Поддержка", "Қолдау")} />
      </div>
    </>
  );
}

type Recent = { action: string; details: string | null; created_at: string };
const DOT: Record<string, string> = { approve: "bg-brand", offer_approve: "bg-brand", reject: "bg-danger", offer_reject: "bg-danger", block: "bg-danger", violation: "bg-danger" };

export function ModeratorHome({ actionText }: { actionText: (a: string) => string }) {
  const L = useL();
  const d = useDashboard();
  const [recent, setRecent] = useState<Recent[] | null>(null);
  const [now] = useState(() => Date.now());
  useEffect(() => {
    supabase.rpc("my_actions", { p_days: 30 }).then(({ data }) => setRecent(((data as Recent[]) ?? []).slice(0, 8)));
  }, []);
  const when = (iso: string) => {
    const dt = new Date(iso);
    const today = new Date(now);
    const y = new Date(now - 86400000);
    const hm = dt.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    if (dt.toDateString() === today.toDateString()) return `${L("Сегодня", "Бүгін")}, ${hm}`;
    if (dt.toDateString() === y.toDateString()) return `${L("Вчера", "Кеше")}, ${hm}`;
    return fmtDT(iso);
  };
  return (
    <>
      <H1>{L("Мои задачи", "Менің міндеттерім")}</H1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi value={d?.pending_services ?? "—"} label={L("Объявления", "Жарнамалар")} />
        <Kpi value={d?.pending_orders ?? "—"} label={L("Заказы", "Тапсырыстар")} />
        <Kpi value={d?.reports_new ?? "—"} label={L("Жалобы", "Шағымдар")} />
        <Kpi value={d?.appeals_new ?? "—"} label={L("Апелляции", "Апелляциялар")} />
      </div>
      <H2>{L("Последние действия", "Соңғы әрекеттер")}</H2>
      {recent?.length === 0 && <EmptyNote>{L("Действий пока нет", "Әзірге әрекет жоқ")}</EmptyNote>}
      {recent?.map((r, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-line py-3">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[r.action] ?? "bg-blue-600"}`} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px]">{actionText(r.action)}</span>
            {r.details && <span className="block truncate text-sm text-muted">{r.details}</span>}
          </span>
          <span className="shrink-0 text-sm text-muted">{when(r.created_at)}</span>
        </div>
      ))}
    </>
  );
}

/* ---------- Аналитика ---------- */

type An = { users: number; masters: number; companies: number; months: { month: string; users: number; masters: number; companies: number; orders: number }[] };

export function AnalyticsV2() {
  const L = useL();
  const { lang } = useI18n();
  const [tab, setTab] = useState<"all" | "users" | "orders" | "revenue" | "tariffs">("all");
  const [a, setA] = useState<An | null>(null);
  const [fin, setFin] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    supabase.rpc("admin_analytics", { p_period: "year" }).then(({ data }) => setA((data as An) ?? null));
    supabase.rpc("admin_finance").then(({ data }) => setFin((data as Record<string, number>) ?? null));
  }, []);
  const months = a?.months ?? [];
  const mName = (ym: string) => new Date(ym + "-01T00:00:00").toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { month: "short" }).replace(".", "");
  const labels = months.map((m) => mName(m.month));
  const series =
    tab === "users" ? months.map((m) => m.users) : tab === "orders" ? months.map((m) => m.orders) : tab === "revenue" ? months.map(() => 0) : months.map((m) => m.users + m.masters + m.companies);
  const title =
    tab === "orders" ? L("Динамика заказов", "Тапсырыстар динамикасы") : tab === "revenue" ? L("Доход по месяцам", "Айлар бойынша кіріс") : L("Динамика регистраций", "Тіркелу динамикасы");
  return (
    <>
      <H1>{L("Аналитика", "Аналитика")}</H1>
      <Pills
        value={tab}
        onChange={setTab}
        options={[
          { value: "all", label: L("Общее", "Жалпы") },
          { value: "users", label: L("Пользователи", "Пайдаланушылар") },
          { value: "orders", label: L("Заказы", "Тапсырыстар") },
          { value: "revenue", label: L("Доходы", "Кірістер") },
          { value: "tariffs", label: L("Тарифы", "Тарифтер") },
        ]}
      />
      {tab === "tariffs" ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi value={fin?.subs_active ?? "—"} label={L("Активные подписки", "Белсенді жазылымдар")} />
          <Kpi value={fin?.subs_masters ?? "—"} label={L("Мастера", "Шеберлер")} />
          <Kpi value={fin?.subs_companies ?? "—"} label={L("Компании", "Компаниялар")} />
          <Kpi value={fin?.pro_active ?? "—"} label="PRO" />
        </div>
      ) : (
        <>
          <H2 right={L("за 6 месяцев", "6 ай ішінде")}>{title}</H2>
          <Bars values={series} labels={labels} label={title} money={tab === "revenue"} />
          {tab === "revenue" && <p className="mt-2 text-sm text-muted">{L("Онлайн-оплата пока не подключена — доход появится после подключения Kaspi или банка.", "Онлайн төлем әлі қосылмаған — кіріс Kaspi немесе банк қосылғаннан кейін шығады.")}</p>}
        </>
      )}
      <H2>{L("Распределение пользователей", "Пайдаланушылардың бөлінуі")}</H2>
      <Donut
        parts={[
          { label: L("Пользователи", "Пайдаланушылар"), value: a?.users ?? 0, color: "#1a7f37" },
          { label: L("Мастера", "Шеберлер"), value: a?.masters ?? 0, color: "#22c55e" },
          { label: L("Компании", "Компаниялар"), value: a?.companies ?? 0, color: "#f5c242" },
        ]}
      />
    </>
  );
}

/* ---------- Финансы / Платежи ---------- */

export function FinanceV2({ title }: { title: "finance" | "payments" }) {
  const L = useL();
  const { lang } = useI18n();
  const [tab, setTab] = useState<"income" | "payments" | "payouts" | "refunds">(title === "payments" ? "payments" : "income");
  const [f, setF] = useState<Record<string, number | boolean> | null>(null);
  const [months, setMonths] = useState<string[]>([]);
  useEffect(() => {
    supabase.rpc("admin_finance").then(({ data }) => setF((data as Record<string, number>) ?? null));
    supabase.rpc("admin_analytics", { p_period: "year" }).then(({ data }) => setMonths(((data as An)?.months ?? []).map((m) => m.month)));
  }, []);
  const n = (k: string) => Number(f?.[k] ?? 0);
  const mName = (ym: string) => new Date(ym + "-01T00:00:00").toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { month: "short" }).replace(".", "");
  return (
    <>
      <H1>{title === "payments" ? L("Платежи", "Төлемдер") : L("Финансы", "Қаржы")}</H1>
      <Pills
        value={tab}
        onChange={setTab}
        options={[
          { value: "income", label: L("Доходы", "Кірістер") },
          { value: "payments", label: L("Платежи", "Төлемдер") },
          { value: "payouts", label: L("Выплаты", "Төлеулер") },
          { value: "refunds", label: L("Возвраты", "Қайтарымдар") },
        ]}
      />
      {f && !f.payments_connected && (
        <p className="mb-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
          {L("Онлайн-оплата пока не подключена: суммы появятся после договора с Kaspi или банком. Подписки сейчас бесплатные или выдаются вручную.", "Онлайн төлем әлі қосылмаған: сомалар Kaspi немесе банкпен келісімнен кейін шығады. Жазылымдар қазір тегін немесе қолмен беріледі.")}
        </p>
      )}
      {tab === "income" ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Kpi value={n("revenue")} money label={L("Общий доход", "Жалпы кіріс")} delta={0} />
            <Kpi value={0} money label={L("Доход от мастеров", "Шеберлерден түскен кіріс")} />
            <Kpi value={0} money label={L("Доход от компаний", "Компаниялардан түскен кіріс")} />
          </div>
          <H2>{L("Доход по месяцам", "Айлар бойынша кіріс")}</H2>
          <Bars values={months.map(() => 0)} labels={months.map(mName)} label={L("Доход по месяцам", "Айлар бойынша кіріс")} money />
          <H2>{L("Подписки", "Жазылымдар")}</H2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi value={n("subs_active")} label={L("Активные", "Белсенді")} />
            <Kpi value={n("subs_free")} label={L("Бесплатный период", "Тегін кезең")} />
            <Kpi value={n("pro_active")} label="PRO" />
            <Kpi value={n("promo_uses_month")} label={L("Промокоды за месяц", "Айдағы промокодтар")} />
          </div>
        </>
      ) : (
        <EmptyNote>
          {tab === "payments" ? L("Платежей пока нет", "Әзірге төлем жоқ") : tab === "payouts" ? L("Выплат пока нет", "Әзірге төлеу жоқ") : L("Возвратов пока нет", "Әзірге қайтарым жоқ")}
        </EmptyNote>
      )}
    </>
  );
}

/* ---------- Настройки платформы ---------- */

export function SettingsV2({ go }: { go: (s: Screen | "brand" | "free" | "modules") => void }) {
  const L = useL();
  const rows: { icon: LucideIcon; color: string; t: string; s: string; to: Screen | "brand" | "free" | "modules" }[] = [
    { icon: User, color: "text-blue-600", t: L("Основные настройки", "Негізгі баптаулар"), s: L("Название, логотип, контакты", "Атауы, логотипі, байланыстар"), to: "brand" },
    { icon: LayoutGrid, color: "text-ink", t: L("Тарифы и цены", "Тарифтер және бағалар"), s: L("Мастер / Компания, акции", "Шебер / Компания, акциялар"), to: "tariffs" },
    { icon: Gift, color: "text-red-500", t: L("Бесплатный период", "Тегін кезең"), s: L("Включение, сроки", "Қосу/өшіру, мерзімі"), to: "free" },
    { icon: Wrench, color: "text-blue-500", t: L("Каталог услуг", "Қызметтер каталогы"), s: L("Категории и подкатегории", "Санаттар мен кіші санаттар"), to: "catalog" },
    { icon: Link2, color: "text-sky-600", t: L("Интеграции", "Интеграциялар"), s: L("WhatsApp, Kaspi, платежи", "WhatsApp, Kaspi, төлемдер"), to: "integrations" },
    { icon: LayoutGrid, color: "text-ink", t: L("Системные функции", "Жүйелік функциялар"), s: L("Включение и выключение модулей", "Модульдерді қосу/өшіру"), to: "modules" },
  ];
  return (
    <>
      <H1>{L("Настройки платформы", "Платформа баптаулары")}</H1>
      <div>
        {rows.map((r) => (
          <button key={r.t} type="button" onClick={() => go(r.to)} className="flex w-full items-center gap-4 border-b border-line py-4 text-left hover:bg-gray-50/60">
            <r.icon size={26} className={`shrink-0 ${r.color}`} />
            <span className="min-w-0 flex-1">
              <span className="block text-[17px]">{r.t}</span>
              <span className="block text-sm text-muted">{r.s}</span>
            </span>
            <ChevronRight size={18} className="text-muted" />
          </button>
        ))}
      </div>
    </>
  );
}

export function IntegrationsV2() {
  const L = useL();
  const turnstile = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const rows = [
    { t: "WhatsApp (GREEN-API)", s: L("Коды подтверждения и уведомления", "Растау кодтары және хабарландырулар"), on: false },
    { t: "Telegram", s: L("Коды входа через Telegram", "Telegram арқылы кіру кодтары"), on: false },
    { t: "Kaspi Pay", s: L("Оплата подписок и продвижения", "Жазылым мен жылжыту төлемі"), on: false },
    { t: L("Банковские карты", "Банк карталары"), s: L("Оплата картой", "Картамен төлеу"), on: false },
    { t: "Cloudflare Turnstile", s: L("Капча «я не робот»", "«Мен робот емеспін» капчасы"), on: turnstile },
    { t: "Claude AI", s: L("Подсказка категории при создании", "Құру кезінде санат ұсынысы"), on: false },
  ];
  return (
    <>
      <H1>{L("Интеграции", "Интеграциялар")}</H1>
      <p className="mb-3 text-sm text-muted">
        {L("Ключи сервисов добавляются в настройки сервера (Vercel и Supabase), а не в админку и не в чат — так они в безопасности.", "Сервис кілттері сервер баптауларына (Vercel және Supabase) қосылады, әкімшілікке немесе чатқа емес — осылай қауіпсіз.")}
      </p>
      {rows.map((r) => (
        <div key={r.t} className="flex items-center gap-3 border-b border-line py-4">
          <Link2 size={22} className="shrink-0 text-sky-600" />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px]">{r.t}</span>
            <span className="block text-sm text-muted">{r.s}</span>
          </span>
          <Badge tone={r.on ? "green" : "gray"}>{r.on ? L("Подключено", "Қосылған") : L("Не подключено", "Қосылмаған")}</Badge>
        </div>
      ))}
    </>
  );
}
