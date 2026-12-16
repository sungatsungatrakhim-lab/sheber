"use client";

// Общие маленькие компоненты интерфейса: кнопки, шапка «назад», аватар, рейтинг, строки меню и т.д.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Crown, Eye, EyeOff, Heart, Star, BadgeCheck, Image as ImageIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { CategoryIcon } from "./CategoryIcon";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { ScrollRow } from "./ScrollRow";

type BtnVariant = "primary" | "outline" | "ghost" | "danger" | "soft";

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none";
const btnVariants: Record<BtnVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand-dark shadow-sm shadow-brand/20",
  outline: "border-2 border-brand text-brand bg-white hover:bg-brand-50",
  ghost: "text-ink bg-white border border-line hover:bg-brand-50",
  danger: "bg-danger text-white hover:opacity-90",
  soft: "bg-brand-50 text-brand-dark hover:bg-brand-100",
};

export function Button({
  children,
  href,
  onClick,
  variant = "primary",
  className = "",
  type = "button",
  disabled,
  size = "lg",
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: BtnVariant;
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  size?: "lg" | "md" | "sm";
}) {
  const sizes = { lg: "h-13 px-5 text-base", md: "h-11 px-4 text-sm", sm: "h-9 px-3 text-sm rounded-xl" };
  const cls = `${btnBase} ${btnVariants[variant]} ${sizes[size]} ${className}`;
  // Неактивная ссылка показывается как неактивная кнопка (например, при достигнутом лимите)
  if (href && !disabled)
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button type={type} onClick={onClick} className={cls} disabled={disabled}>
      {children}
    </button>
  );
}

// Шапка внутренних экранов: кнопка «назад», заголовок, действия справа
export function BackHeader({ title, right, fallback = "/" }: { title?: string; right?: ReactNode; fallback?: string }) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-line">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3">
        <button type="button"
          aria-label={t("common.back")}
          onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
          className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-brand-50"
        >
          <ChevronLeft size={24} />
        </button>
        <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
        <div className="flex items-center gap-1">{right}</div>
      </div>
    </header>
  );
}

// Аватар: фото профиля, если есть (по personId или src), иначе первая буква имени
export function Avatar({ name, size = 40, company = false, personId, src }: { name: string; size?: number; company?: boolean; personId?: string | null; src?: string }) {
  const { findPerson } = useData();
  const letter = name.replace(/[«»"]/g, "").trim()[0] ?? "?";
  const photo = src ?? (personId ? findPerson(personId)?.avatarUrl : undefined);
  if (photo)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt=""
        aria-hidden="true"
        className={`shrink-0 bg-brand-100 object-cover ${company ? "rounded-xl" : "rounded-full"}`}
        style={{ width: size, height: size }}
      />
    );
  return (
    <div
      className={`flex shrink-0 items-center justify-center font-bold ${company ? "rounded-xl bg-brand text-white" : "rounded-full bg-brand-100 text-brand-dark"}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden="true"
    >
      {letter}
    </div>
  );
}

export function Rating({ rating, reviews, small = false }: { rating?: number; reviews?: number; small?: boolean }) {
  const { t } = useI18n();
  if (!rating) return null;
  return (
    <span className={`inline-flex items-center gap-1 ${small ? "text-xs" : "text-sm"} text-muted`}>
      <Star size={small ? 13 : 15} className="fill-amber-400 text-amber-400" aria-hidden="true" />
      <span className="font-semibold text-ink">{rating.toFixed(1)}</span>
      {reviews !== undefined && <span>({small ? reviews : `${reviews} ${t("common.reviews")}`})</span>}
    </span>
  );
}

export function Verified() {
  return <BadgeCheck size={15} className="shrink-0 fill-brand text-white" aria-label="✓" />;
}

// Значок тарифа PRO рядом с именем мастера/компании
export function ProBadge() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-md bg-gradient-to-r from-amber-400 to-amber-500 px-1.5 py-px text-[10px] font-extrabold tracking-wide text-white" title="PRO">
      PRO
    </span>
  );
}

export function TopBadge() {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
      <Crown size={12} aria-hidden="true" /> {t("common.top")}
    </span>
  );
}

export function NewBadge({ urgent }: { urgent?: boolean }) {
  const { t } = useI18n();
  return urgent ? (
    <span className="rounded-lg bg-red-50 px-2 py-0.5 text-xs font-bold text-danger">⚡ {t("common.urgent")}</span>
  ) : (
    <span className="rounded-lg bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-dark">{t("common.newRequest")}</span>
  );
}

// Заглушка вместо фото объявления — иконка категории на зелёном фоне
// Фото из хранилища: сначала пробуем маленькую копию, если её нет (старые фото) — берём оригинал
function PhotoImg({ src, thumb }: { src: string; thumb: boolean }) {
  const ours = src.includes("/storage/v1/object/public/photos/") && src.endsWith(".jpg") && !src.includes("/avatar-");
  const [cur, setCur] = useState(thumb && ours ? src.replace(/\.jpg$/, "_t.jpg") : src);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={cur} alt="" loading="lazy" onError={() => cur !== src && setCur(src)} className="absolute inset-0 h-full w-full object-cover" />
  );
}

export function PhotoPlaceholder({
  icon,
  photos,
  className = "",
  big = false,
  src,
  thumb = false,
}: {
  icon: string;
  photos?: number;
  src?: string; // настоящее фото; если нет — зелёная заглушка с иконкой категории
  thumb?: boolean; // показать маленькую копию (для карточек и превью)
  className?: string;
  big?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-brand-100 via-brand-50 to-white text-brand ${className}`}
    >
      {src ? (
        <PhotoImg key={src} src={src} thumb={thumb} />
      ) : (
        <CategoryIcon name={icon} size={big ? 72 : 36} className="opacity-80" />
      )}
      {photos ? (
        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-black/55 px-2 py-0.5 text-xs font-semibold text-white">
          <ImageIcon size={12} aria-hidden="true" /> {photos} {t("common.photo")}
        </span>
      ) : null}
    </div>
  );
}

export function FavButton({ id, className = "" }: { id: string; className?: string }) {
  const { isFavorite, toggleFavorite, role } = useStore();
  const { t } = useI18n();
  const router = useRouter();
  const on = isFavorite(id);
  return (
    <button type="button"
      aria-label={t("prof.favorites")}
      aria-pressed={on}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (role === "guest") router.push("/login");
        else toggleFavorite(id);
      }}
      className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/90 hover:bg-white ${className}`}
    >
      <Heart size={19} className={on ? "fill-danger text-danger" : "text-ink"} />
    </button>
  );
}

export function SectionTitle({ icon, title, sub, href }: { icon?: ReactNode; title: string; sub?: string; href?: string }) {
  const { t } = useI18n();
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="flex items-start gap-2">
        {icon && <span className="mt-0.5 text-brand">{icon}</span>}
        <div>
          <h2 className="text-base font-bold leading-tight">{title}</h2>
          {sub && <p className="text-xs text-muted">{sub}</p>}
        </div>
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-sm font-semibold text-brand hover:underline">
          {t("common.seeAll")} →
        </Link>
      )}
    </div>
  );
}

// Строка меню в профиле/настройках
export function ListRow({
  icon,
  title,
  sub,
  href,
  onClick,
  right,
  danger = false,
}: {
  icon?: ReactNode;
  title: string;
  sub?: string;
  href?: string;
  onClick?: () => void;
  right?: ReactNode;
  danger?: boolean;
}) {
  const inner = (
    <>
      {icon && (
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${danger ? "bg-red-50 text-danger" : "bg-brand-50 text-brand"}`}>
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1 text-left">
        <span className={`block font-semibold ${danger ? "text-danger" : ""}`}>{title}</span>
        {sub && <span className="block truncate text-sm text-muted">{sub}</span>}
      </span>
      {right ?? ((href || onClick) && !danger ? <ChevronRight size={20} className="shrink-0 text-muted" /> : null)}
    </>
  );
  const cls = "flex w-full items-center gap-3 px-4 py-3 min-h-14 hover:bg-brand-50/60 transition";
  if (href)
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {inner}
      </button>
    );
  return <div className={cls}>{inner}</div>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-line bg-white ${className}`}>{children}</div>;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? "bg-brand" : "bg-gray-300"}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-6" : "left-1"}`} />
    </button>
  );
}

// Переключатель вкладок (Услуги / Заказы и т.п.)
export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  return (
    <ScrollRow className="flex gap-1 rounded-2xl bg-brand-50 p-1" role="tablist" fade="from-brand-50">
      {options.map((o) => (
        <button type="button"
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex h-10 flex-1 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2 text-[13px] font-semibold transition sm:gap-1.5 sm:px-3 sm:text-sm ${
            value === o.value ? "bg-brand text-white shadow" : "text-brand-dark hover:bg-brand-100"
          }`}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={`rounded-full px-1.5 text-xs ${value === o.value ? "bg-white/25" : "bg-white"}`}>{o.count}</span>
          )}
        </button>
      ))}
    </ScrollRow>
  );
}

export const inputCls =
  "h-12 w-full rounded-2xl border border-line bg-white px-4 text-base outline-none transition placeholder:text-gray-400 focus:border-brand focus:ring-4 focus:ring-brand/15";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function DemoNote() {
  const { t } = useI18n();
  return <p className="py-6 text-center text-xs text-muted">{t("common.demoNote")}</p>;
}

// Поле пароля с «глазком»: можно посмотреть, что набрано (удобно для временного пароля)
export function PasswordInput({
  value,
  onChange,
  placeholder,
  autoComplete = "current-password",
  hint,
  problem,
  checks,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  hint?: string; // подсказка с правилами под полем (для нового пароля)
  problem?: string; // текст ошибки, если пароль не подходит — показываем сразу при наборе
  checks?: { label: string; ok: boolean }[]; // галочки правил под полем (для нового пароля)
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        className={`${inputCls} pr-12`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? "Скрыть пароль" : "Показать пароль"}
        aria-pressed={show}
        className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-brand-50 hover:text-ink"
      >
        {show ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
      {checks ? (
        <ul className="mt-2 space-y-1" aria-live="polite">
          {checks.map((c) => (
            <li key={c.label} className={`flex items-center gap-2 text-sm ${c.ok ? "font-semibold text-brand-dark" : "text-muted"}`}>
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${c.ok ? "bg-brand text-white" : "border border-line"}`}>
                {c.ok && <Check size={13} strokeWidth={3} />}
              </span>
              {c.label}
            </li>
          ))}
        </ul>
      ) : value && problem ? (
        <p className="mt-1.5 text-sm font-semibold text-danger">{problem}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
