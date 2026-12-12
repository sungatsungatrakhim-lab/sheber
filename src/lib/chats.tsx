"use client";

// Мои чаты и счётчик непрочитанных. Обновляются в реальном времени (Supabase Realtime):
// пришло новое сообщение — список и значок на «Чатах» обновляются сами.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "./supabase";
import { useStore } from "./store";

export interface ChatItem {
  id: string;
  kind: "service" | "order" | "support";
  refId: string;
  otherId: string;
  lastText: string;
  lastFromMe: boolean;
  lastAt: number;
  unread: number;
  hiddenAt: number | null; // когда я «удалил» чат у себя (переписка до этого момента скрыта)
}

interface ChatsCtx {
  chats: ChatItem[]; // все мои чаты, включая скрытые
  visible: ChatItem[]; // для списка: скрытые показываются снова, только если пришло новое сообщение
  unreadTotal: number;
  loading: boolean;
  reload: () => Promise<void>;
  // Открыть (или создать) чат по услуге/заказу. Возвращает id чата или код ошибки
  start: (kind: "service" | "order", refId: string, withId?: string) => Promise<{ id?: string; error?: string }>;
}

const Ctx = createContext<ChatsCtx | null>(null);

export function ChatsProvider({ children }: { children: ReactNode }) {
  const { myId } = useStore();
  const [chats, setChats] = useState<ChatItem[]>([]);
  // Для какого пользователя список уже загружен (пока не совпадает с myId — считаем, что идёт загрузка)
  const [loadedFor, setLoadedFor] = useState<string | null | undefined>(undefined);
  const loading = loadedFor !== myId;

  const reload = useCallback(async () => {
    if (!myId) {
      setChats([]);
      setLoadedFor(null);
      return;
    }
    const { data } = await supabase.rpc("my_chats");
    setChats(
      (data ?? []).map((r: { id: string; kind: "service" | "order" | "support"; ref_id: string; other_id: string; last_text: string | null; last_sender: string | null; last_at: string; unread: number; hidden_at: string | null }) => ({
        id: r.id,
        kind: r.kind,
        refId: r.ref_id,
        otherId: r.other_id,
        lastText: r.last_text ?? "",
        lastFromMe: r.last_sender === myId,
        lastAt: new Date(r.last_at).getTime(),
        unread: r.unread,
        hiddenAt: r.hidden_at ? new Date(r.hidden_at).getTime() : null,
      })),
    );
    setLoadedFor(myId);
  }, [myId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
    if (!myId) return;
    // База сама отдаёт только сообщения из моих чатов (правила доступа)
    const channel = supabase
      .channel(`my-chats-${myId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => reload())
      .on("postgres_changes", { event: "*", schema: "public", table: "chats" }, () => reload())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [myId, reload]);

  const value = useMemo<ChatsCtx>(
    () => ({
      chats,
      visible: chats.filter((c) => !c.hiddenAt || c.lastAt > c.hiddenAt),
      loading,
      reload,
      unreadTotal: chats.reduce((n, c) => n + c.unread, 0),
      start: async (kind, refId, withId) => {
        const { data, error } = await supabase.rpc("start_chat", { p_kind: kind, p_ref: refId, p_with: withId ?? null });
        if (error) return { error: error.message };
        await reload();
        return { id: data as string };
      },
    }),
    [chats, loading, reload],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChats() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useChats must be used inside ChatsProvider");
  return ctx;
}

export function formatChatTime(ts: number, lang: "ru" | "kk") {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return lang === "kk" ? "Кеше" : "Вчера";
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
}
