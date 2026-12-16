"use client";

// Переписка в реальном времени: сообщения хранятся в Supabase, новые приходят мгновенно (Realtime)

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { Check, CheckCheck, ChevronLeft, ChevronRight, MoreHorizontal, Phone, Send } from "lucide-react";
import { Avatar, PhotoPlaceholder, Rating } from "@/components/ui";
import { usePriceText } from "@/components/Cards";
import { LoadingPage } from "@/components/Loading";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/data";
import { useChats } from "@/lib/chats";
import { supabase } from "@/lib/supabase";
import { findSub } from "@/data/catalog";
import { useDeals } from "@/lib/deals";
import { DealCard } from "@/components/DealCard";

interface Msg {
  id: number;
  sender_id: string;
  text: string;
  created_at: string;
  read_at: string | null;
}

const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export function ChatView({ id }: { id: string }) {
  const { t, tr, lang } = useI18n();
  const router = useRouter();
  const price = usePriceText();
  const { myId, ready, isBlocked, profile } = useStore();
  const { services, orders, findPerson, loading: dataLoading } = useData();
  const { chats, loading: chatsLoading, reload: reloadChats } = useChats();
  const { deals } = useDeals();
  const [messages, setMessages] = useState<Msg[] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const chat = chats.find((c) => c.id === id);

  const markRead = useCallback(async () => {
    await supabase.rpc("mark_chat_read", { p_chat: id });
    reloadChats();
  }, [id, reloadChats]);

  // Загрузка переписки + подписка на новые сообщения этого чата
  useEffect(() => {
    if (!myId) return;
    let alive = true;
    supabase
      .from("messages")
      .select("id,sender_id,text,created_at,read_at")
      .eq("chat_id", id)
      .order("created_at")
      .then(({ data }) => {
        if (alive) setMessages(data ?? []);
      });
    markRead();
    const channel = supabase
      .channel(`chat-${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `chat_id=eq.${id}` }, (payload) => {
        const m = payload.new as Msg;
        setMessages((prev) => (prev && !prev.some((x) => x.id === m.id) ? [...prev, m] : prev));
        if (m.sender_id !== myId) markRead();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `chat_id=eq.${id}` }, (payload) => {
        const m = payload.new as Msg;
        setMessages((prev) => prev?.map((x) => (x.id === m.id ? { ...x, read_at: m.read_at } : x)) ?? prev);
      })
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [id, myId, markRead]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!ready || dataLoading || (myId && (chatsLoading || messages === null))) return <LoadingPage header={false} />;
  if (!myId)
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-muted">{t("chat.needLogin")}</p>
        <Link href="/login" className="rounded-2xl bg-brand px-6 py-3 font-bold text-white">
          {t("common.login")}
        </Link>
      </div>
    );
  if (!chat) notFound();

  // Если я удалял чат у себя — старую переписку не показываю
  const shown = messages!.filter((m) => !chat.hiddenAt || new Date(m.created_at).getTime() > chat.hiddenAt);
  // Чат поддержки: пользователь видит «Поддержка Шебер», администратор — имя пользователя
  const isSupport = chat.kind === "support";
  const supportForUser = isSupport && !profile.isAdmin;
  const realPerson = findPerson(chat.otherId) ?? { id: chat.otherId, name: "—", type: "user" as const };
  const person = supportForUser ? { ...realPerson, name: t("support.name"), type: "user" as const } : realPerson;
  const isPro = !isSupport && (person.type === "master" || person.type === "company");
  const ref = isSupport ? undefined : chat.kind === "service" ? services.find((s) => s.id === chat.refId) : orders.find((o) => o.id === chat.refId);
  const refHref = chat.kind === "service" ? `/services/${chat.refId}` : `/orders/${chat.refId}`;
  const refPrice =
    ref && "ownerId" in ref ? price(ref.priceFrom, ref.priceTo, ref.negotiable) : ref ? price(ref.budgetFrom, ref.budgetTo, ref.negotiable) : "";
  const icon = ref ? findSub(ref.subId)?.category.icon ?? "wrench" : "wrench";

  const call = async () => {
    const { data } = await supabase.rpc("contact_phone", { p_id: person.id });
    if (data) window.location.assign(`tel:+${String(data).replace(/\D/g, "")}`);
    else setError(t("card.phoneHidden"));
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    const { data, error: err } = await supabase
      .from("messages")
      .insert({ chat_id: id, sender_id: myId, text: body })
      .select("id,sender_id,text,created_at,read_at")
      .single();
    setSending(false);
    if (err || !data) {
      setError(isBlocked ? t("deal.errBlocked") : err?.message.includes("too_fast") ? t("chat.tooFast") : t("chat.sendError"));
      return;
    }
    setText("");
    setMessages((prev) => (prev && !prev.some((x) => x.id === data.id) ? [...prev, data] : prev));
    reloadChats();
  };

  // Подписи дат между сообщениями: «Сегодня», «Вчера», 08.12
  const dayLabel = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return t("chat.today");
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return t("chat.yesterday");
    return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  };

  return (
    <div className="flex h-dvh flex-col bg-page">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 px-2">
          <button type="button" onClick={() => (history.length > 1 ? router.back() : router.push("/chats"))} aria-label={t("common.back")} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-brand-50">
            <ChevronLeft size={24} />
          </button>
          <Avatar name={person.name} size={40} company={person.type === "company"} personId={supportForUser ? undefined : chat.otherId} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-bold">{person.name}</div>
            {/* мастер видит рейтинг заказчика */}
            {!isSupport && person.type === "user" && !!person.reviews && <Rating rating={person.rating} reviews={person.reviews} small />}
            {ref && <div className="truncate text-xs text-muted">{tr(ref.title)}</div>}
            {isSupport && !supportForUser && <div className="truncate text-xs text-muted">{t("support.forUser")}</div>}
          </div>
          {isPro && (
            <button type="button" onClick={call} aria-label={t("card.call")} className="flex h-11 w-11 items-center justify-center rounded-full text-brand hover:bg-brand-50">
              <Phone size={21} />
            </button>
          )}
          <Link href={`/chats/${chat.id}/info`} aria-label={t("chat.info")} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-brand-50">
            <MoreHorizontal size={22} />
          </Link>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-3 p-4">
          {ref && (
            <Link href={refHref} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-2.5 hover:border-brand-200">
              <PhotoPlaceholder icon={icon} src={ref.photoUrls?.[0]} thumb className="h-12 w-12 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 text-sm font-bold leading-snug">{tr(ref.title)}</div>
                <div className="text-sm font-semibold text-brand-dark">{refPrice}</div>
              </div>
              <ChevronRight size={18} className="text-muted" />
            </Link>
          )}

          {/* Заказ по этой переписке: принять / завершить / отзыв прямо из чата */}
          {deals
            .filter((d) => d.chatId === id && (d.status === "requested" || d.status === "accepted" || (d.status === "completed" && d.clientId === myId)))
            .slice(0, 1)
            .map((d) => (
              <DealCard key={d.id} deal={d} compact />
            ))}

          {shown.length === 0 && <p className="py-10 text-center text-sm text-muted">{t("chat.noMessages")}</p>}

          {shown.map((m, i) => {
            const mine = m.sender_id === myId;
            const label = dayLabel(m.created_at);
            const showDay = i === 0 || dayLabel(shown[i - 1].created_at) !== label;
            return (
              <div key={m.id}>
                {showDay && <div className="py-1 text-center text-xs font-semibold text-muted">{label}</div>}
                <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] rounded-3xl px-4 py-2.5 text-[15px] leading-snug ${
                      mine ? "rounded-br-lg bg-brand-100 text-ink" : "rounded-bl-lg border border-line bg-white"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                    <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted">
                      {hhmm(m.created_at)}
                      {mine &&
                        (m.read_at ? (
                          <CheckCheck size={14} className="text-brand" aria-label={lang === "kk" ? "Оқылды" : "Прочитано"} />
                        ) : (
                          <Check size={14} aria-label={lang === "kk" ? "Жіберілді" : "Отправлено"} />
                        ))}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottom} />
        </div>
      </div>

      <form onSubmit={send} className="border-t border-line bg-white" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {error && <p className="px-4 pt-2 text-center text-xs text-danger">{error}</p>}
        <div className="mx-auto flex max-w-3xl items-center gap-2 p-2">
          <label className="flex-1">
            <span className="sr-only">{t("chat.placeholder")}</span>
            <input
              value={text}
              maxLength={2000}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("chat.placeholder")}
              enterKeyHint="send"
              className="h-11 w-full rounded-full bg-page px-4 outline-none focus:ring-2 focus:ring-brand/30"
            />
          </label>
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label={lang === "kk" ? "Жіберу" : "Отправить"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-dark disabled:opacity-50"
          >
            <Send size={19} />
          </button>
        </div>
      </form>
    </div>
  );
}
