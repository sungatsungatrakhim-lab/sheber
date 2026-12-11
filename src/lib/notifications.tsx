"use client";

// Уведомления пользователя. Создаются в базе автоматически (отклик, запрос на заказ, принятие,
// завершение, модерация, отзыв, новое сообщение) и приходят в реальном времени.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "./supabase";
import { useStore } from "./store";

export interface Notification {
  id: number;
  kind: string;
  params: Record<string, string | number | null>;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

interface NotificationsCtx {
  items: Notification[];
  unread: number;
  markAllRead: () => Promise<void>;
}

const Ctx = createContext<NotificationsCtx | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { myId } = useStore();
  const [items, setItems] = useState<Notification[]>([]);

  const load = useCallback(async () => {
    if (!myId) {
      setItems([]);
      return;
    }
    const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
    setItems(
      (data ?? []).map((r) => ({ id: r.id, kind: r.kind, params: r.params ?? {}, link: r.link, readAt: r.read_at, createdAt: r.created_at })),
    );
  }, [myId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    if (!myId) return;
    const channel = supabase
      .channel(`my-notifications-${myId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [myId, load]);

  const value = useMemo<NotificationsCtx>(
    () => ({
      items,
      unread: items.filter((n) => !n.readAt).length,
      markAllRead: async () => {
        if (!items.some((n) => !n.readAt)) return;
        await supabase.rpc("mark_notifications_read");
        await load();
      },
    }),
    [items, load],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNotifications() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useNotifications must be used inside NotificationsProvider");
  return ctx;
}

// Текст уведомления: шаблон из словаря + подстановка {name}, {title}, {reason}, {rating}, {text}
export function fillTemplate(tpl: string, params: Notification["params"]) {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ""));
}
