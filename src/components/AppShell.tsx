"use client";

// Каркас основных разделов: верхняя шапка (логотип, город, уведомления, вход)
// и нижнее меню «Главная | Каталог | Чат | Профиль». На компьютере меню переезжает в шапку.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronDown, Home, LayoutGrid, MapPin, MessageCircle, User } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { Avatar } from "./ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useChats } from "@/lib/chats";
import { useDeals } from "@/lib/deals";
import { useNotifications } from "@/lib/notifications";

const navItems: { href: string; key: DictKey; icon: typeof Home }[] = [
  { href: "/", key: "nav.home", icon: Home },
  { href: "/catalog", key: "nav.catalog", icon: LayoutGrid },
  { href: "/chats", key: "nav.chats", icon: MessageCircle },
  { href: "/profile", key: "nav.profile", icon: User },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppShell({ children, header = true }: { children: ReactNode; header?: boolean }) {
  const pathname = usePathname();
  const { t, lang, setLang } = useI18n();
  const { role, profile } = useStore();
  const { unreadTotal } = useChats();
  const { incoming } = useDeals();
  const { unread: unreadNtf } = useNotifications();
  const unread = role === "guest" ? 0 : unreadTotal;

  return (
    <div className="min-h-screen">
      {header && (
        <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4">
            <Link href="/" aria-label="Шебер">
              <Logo />
            </Link>
            <button type="button" className="ml-1 hidden items-center gap-1 rounded-full sm:inline-flex px-2 py-1 text-sm text-muted hover:bg-brand-50">
              <MapPin size={15} className="text-brand" aria-hidden="true" />
              {t("common.city")}
              <ChevronDown size={14} aria-hidden="true" />
            </button>

            <nav className="ml-6 hidden items-center gap-1 md:flex" aria-label="Меню">
              {navItems.map(({ href, key }) => (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    isActive(pathname, href) ? "bg-brand-50 text-brand-dark" : "text-muted hover:text-ink"
                  }`}
                >
                  {t(key)}
                </Link>
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              {/* Переключатель языка — всегда виден в шапке */}
              <div className="flex rounded-full bg-brand-50 p-0.5" role="group" aria-label="Язык / Тіл">
                {(["ru", "kk"] as const).map((l) => (
                  <button
                    type="button"
                    key={l}
                    onClick={() => setLang(l)}
                    aria-pressed={lang === l}
                    className={`h-8 rounded-full px-2.5 text-xs font-bold transition ${lang === l ? "bg-brand text-white shadow-sm" : "text-brand-dark"}`}
                  >
                    {l === "ru" ? "РУС" : "ҚАЗ"}
                  </button>
                ))}
              </div>
              <Link
                href="/notifications"
                aria-label={t("n.title")}
                className="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-brand-50"
              >
                <Bell size={22} />
                {role !== "guest" && unreadNtf > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-danger px-1 text-[10px] font-bold text-white">
                    {unreadNtf > 9 ? "9+" : unreadNtf}
                  </span>
                )}
              </Link>
              {role === "guest" ? (
                <Link
                  href="/login"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border-2 border-brand px-3 text-sm font-semibold text-brand hover:bg-brand-50"
                >
                  <User size={16} aria-hidden="true" /> {t("common.login")}
                </Link>
              ) : (
                <Link href="/profile" aria-label={t("nav.profile")}>
                  <Avatar name={profile.name} size={38} company={role === "company"} personId={profile.id} />
                </Link>
              )}
            </div>
          </div>
        </header>
      )}

      <main className="pb-nav">{children}</main>

      {/* Нижнее меню — только на телефоне */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Меню"
      >
        <div className="mx-auto grid max-w-md grid-cols-4">
          {navItems.map(({ href, key, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  active ? "text-brand" : "text-muted"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={23} strokeWidth={active ? 2.4 : 2} />
                {t(key)}
                {href === "/chats" && unread > 0 && (
                  <span className="absolute left-1/2 top-2 ml-2 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-danger px-1 text-[10px] text-white">
                    {unread}
                  </span>
                )}
                {href === "/profile" && role !== "guest" && incoming > 0 && (
                  <span className="absolute left-1/2 top-2 ml-2 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-danger px-1 text-[10px] text-white">
                    {incoming}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

// Обёртка для внутренних страниц: тот же нижний отступ и ширина
export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-5xl px-4 ${className}`}>{children}</div>;
}
