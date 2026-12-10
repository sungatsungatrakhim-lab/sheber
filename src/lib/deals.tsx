"use client";

// Заказы между заказчиком и мастером (ТЗ, раздел 5):
// запрос → мастер принимает/отклоняет за 24 часа → в работе → завершён/отменён → отзыв.
// Все действия выполняются функциями в базе (request_deal, respond_deal, finish_deal, leave_review),
// которые сами проверяют права. Статусы обновляются в реальном времени.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "./supabase";
import { useStore } from "./store";
import { useData } from "./data";
import { useChats } from "./chats";

export type DealStatus = "requested" | "accepted" | "declined" | "expired" | "completed" | "cancelled";

export interface Deal {
  id: string;
  clientId: string;
  proId: string;
  kind: "service" | "order";
  refId: string;
  title: string;
  status: DealStatus; // «expired» — запрос, на который мастер не ответил за 24 часа
  expiresAt: number;
  chatId: string | null;
  createdAt: number;
  cancelledBy: string | null;
}

interface DealsCtx {
  deals: Deal[];
  incoming: number; // новые запросы мне как мастеру — для значка
  request: (kind: "service" | "order", refId: string, withId?: string) => Promise<string | null>;
  respond: (id: string, accept: boolean) => Promise<string | null>;
  finish: (id: string, complete: boolean) => Promise<string | null>;
  review: (id: string, rating: number, text: string) => Promise<string | null>;
  deleteReview: (id: string) => Promise<string | null>;
}

const Ctx = createContext<DealsCtx | null>(null);

export function DealsProvider({ children }: { children: ReactNode }) {
  const { myId } = useStore();
  const { reload: reloadData } = useData();
  const { reload: reloadChats } = useChats();
  const [deals, setDeals] = useState<Deal[]>([]);

  const load = useCallback(async () => {
    if (!myId) {
      setDeals([]);
      return;
    }
    const { data } = await supabase.from("deals").select("*").order("created_at", { ascending: false });
    const now = Date.now();
    setDeals(
      (data ?? []).map((r) => {
        const expiresAt = new Date(r.expires_at).getTime();
        return {
          id: r.id,
          clientId: r.client_id,
          proId: r.pro_id,
          kind: r.kind,
          refId: r.ref_id,
          title: r.title,
          status: r.status === "requested" && expiresAt < now ? "expired" : r.status,
          expiresAt,
          chatId: r.chat_id,
          createdAt: new Date(r.created_at).getTime(),
          cancelledBy: r.cancelled_by,
        };
      }),
    );
  }, [myId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    if (!myId) return;
    const channel = supabase
      .channel(`my-deals-${myId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "deals" }, () => {
        load();
        reloadData();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [myId, load, reloadData]);

  const value = useMemo<DealsCtx>(() => {
    const run = async (fn: string, args: Record<string, unknown>) => {
      const { error } = await supabase.rpc(fn, args);
      await Promise.all([load(), reloadData(), reloadChats()]);
      return error ? error.message : null;
    };
    return {
      deals,
      incoming: deals.filter((d) => d.proId === myId && d.status === "requested").length,
      request: (kind, refId, withId) => run("request_deal", { p_kind: kind, p_ref: refId, p_with: withId ?? null }),
      respond: (id, accept) => run("respond_deal", { p_deal: id, p_accept: accept }),
      finish: (id, complete) => run("finish_deal", { p_deal: id, p_complete: complete }),
      review: (id, rating, text) => run("leave_review", { p_deal: id, p_rating: rating, p_text: text }),
      deleteReview: (id) => run("delete_review", { p_deal: id }),
    };
  }, [deals, myId, load, reloadData, reloadChats]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDeals() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useDeals must be used inside DealsProvider");
  return ctx;
}

export const isActive = (d: Deal) => d.status === "requested" || d.status === "accepted";

// Понятные сообщения об ошибках из базы
export function dealErrorKey(msg: string) {
  if (msg.includes("already_active")) return "deal.errActive" as const;
  if (msg.includes("expired")) return "deal.errExpired" as const;
  if (msg.includes("blocked")) return "deal.errBlocked" as const;
  return "deal.errGeneric" as const;
}
