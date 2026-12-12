"use client";

// Список чатов с фильтром «Все / Услуги / Заказы»

import { useState } from "react";
import Link from "next/link";
import { CheckCheck, MessageCircle } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { Avatar, Button } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/data";
import { formatChatTime, useChats } from "@/lib/chats";

type Filter = "all" | "service" | "order";

export default function ChatsPage() {
  const { t, tr, lang } = useI18n();
  const { role, profile } = useStore();
  const { findPerson, services, orders } = useData();
  const { visible: chats, loading } = useChats();
  const [filter, setFilter] = useState<Filter>("all");

  const list = chats.filter((c) => filter === "all" || c.kind === filter);
  const refTitle = (kind: string, id: string) => {
    if (kind === "support") return profile.isAdmin ? t("support.forUser") : t("support.name");
    const item = kind === "service" ? services.find((s) => s.id === id) : orders.find((o) => o.id === id);
    return item ? tr(item.title) : "";
  };

  return (
    <AppShell>
      <Page className="max-w-2xl pt-4">
        <h1 className="mb-4 text-2xl font-extrabold">{t("chat.title")}</h1>

        {role === "guest" ? (
          <div className="rounded-3xl bg-white p-8 text-center">
            <MessageCircle size={48} className="mx-auto text-brand" />
            <p className="mt-3 text-muted">{t("chat.needLogin")}</p>
            <Button href="/login" className="mt-5">
              {t("common.login")}
            </Button>
          </div>
        ) : (
          <>
            <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
              {(
                [
                  ["all", t("chat.all"), chats.length],
                  ["service", t("chat.services"), chats.filter((c) => c.kind === "service").length],
                  ["order", t("chat.orders"), chats.filter((c) => c.kind === "order").length],
                ] as [Filter, string, number][]
              ).map(([v, label, n]) => (
                <button type="button"
                  key={v}
                  onClick={() => setFilter(v)}
                  aria-pressed={filter === v}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${filter === v ? "bg-brand text-white" : "bg-white text-ink border border-line"}`}
                >
                  {label} {n}
                </button>
              ))}
            </div>

            <ul className={`divide-y ${list.length ? "" : "hidden"}  divide-line overflow-hidden rounded-3xl border border-line bg-white`}>
              {list.map((c) => {
                const found = findPerson(c.otherId) ?? { name: "—", type: "user" as const, online: false };
                const supportForUser = c.kind === "support" && !profile.isAdmin;
                const p = supportForUser ? { ...found, name: t("support.name"), online: false } : found;
                return (
                  <li key={c.id}>
                    <Link href={`/chats/${c.id}`} className="flex items-center gap-3 p-4 hover:bg-brand-50/60">
                      <div className="relative">
                        <Avatar name={p.name} size={52} company={p.type === "company"} personId={supportForUser ? undefined : c.otherId} />
                        {p.online && <span className="absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-white bg-brand" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-bold">{p.name}</span>
                          <span className="shrink-0 text-xs text-muted">{formatChatTime(c.lastAt, lang)}</span>
                        </div>
                        <div className="truncate text-sm font-semibold text-brand-dark">{refTitle(c.kind, c.refId)}</div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm text-muted">{c.lastText || t("chat.noMessages")}</span>
                          {c.unread > 0 ? (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">{c.unread}</span>
                          ) : c.lastFromMe ? (
                            <CheckCheck size={16} className="shrink-0 text-brand" aria-label="✓✓" />
                          ) : null}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {!loading && list.length === 0 && (
              <div className="rounded-3xl bg-white p-8 text-center">
                <MessageCircle size={48} className="mx-auto text-brand" />
                <p className="mt-3 font-semibold">{t("chat.empty")}</p>
                <p className="mt-1 text-sm text-muted">{t("chat.emptySub")}</p>
                <Button href="/catalog" className="mt-5">
                  {t("nav.catalog")}
                </Button>
              </div>
            )}
          </>
        )}
      </Page>
    </AppShell>
  );
}
