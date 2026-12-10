"use client";

// Переписка. В демо сообщения хранятся в памяти страницы; на этапе 3 — Supabase Realtime.

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { CheckCheck, ChevronLeft, ChevronRight, MoreHorizontal, Paperclip, Phone, Send } from "lucide-react";
import { Avatar, PhotoPlaceholder } from "@/components/ui";
import { usePriceText } from "@/components/Cards";
import { useI18n } from "@/lib/i18n";
import { findSub } from "@/data/catalog";
import { chats, findPerson, orders, services, type ChatMessage } from "@/data/mock";

export function ChatView({ id }: { id: string }) {
  const { t, tr } = useI18n();
  const router = useRouter();
  const price = usePriceText();
  const chat = chats.find((c) => c.id === id);
  const [messages, setMessages] = useState<ChatMessage[]>(chat?.messages ?? []);
  const [text, setText] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!chat) notFound();
  const person = findPerson(chat.withId)!;
  const ref = chat.kind === "service" ? services.find((s) => s.id === chat.refId) : orders.find((o) => o.id === chat.refId);
  const refHref = chat.kind === "service" ? `/services/${chat.refId}` : `/orders/${chat.refId}`;
  const refPrice =
    ref && "ownerId" in ref ? price(ref.priceFrom, ref.priceTo, ref.negotiable) : ref ? price(ref.budgetFrom, ref.budgetTo, ref.negotiable) : "";
  const icon = ref ? findSub(ref.subId)?.category.icon ?? "wrench" : "wrench";

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    setMessages([...messages, { id: String(Date.now()), fromMe: true, text: { ru: text.trim(), kk: text.trim() }, time }]);
    setText("");
  };

  return (
    <div className="flex h-dvh flex-col bg-page">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 px-2">
          <button type="button" onClick={() => router.back()} aria-label={t("common.back")} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-brand-50">
            <ChevronLeft size={24} />
          </button>
          <Avatar name={person.name} size={40} company={person.type === "company"} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-bold">{person.name}</div>
            {person.online && <div className="text-xs font-semibold text-brand">{t("chat.online")}</div>}
          </div>
          <a href="tel:+77021234567" aria-label={t("card.call")} className="flex h-11 w-11 items-center justify-center rounded-full text-brand hover:bg-brand-50">
            <Phone size={21} />
          </a>
          <Link href={`/chats/${chat.id}/info`} aria-label={t("chat.info")} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-brand-50">
            <MoreHorizontal size={22} />
          </Link>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-3 p-4">
          {ref && (
            <Link href={refHref} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-2.5 hover:border-brand-200">
              <PhotoPlaceholder icon={icon} className="h-12 w-12 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{tr(ref.title)}</div>
                <div className="text-sm font-semibold text-brand-dark">{refPrice}</div>
              </div>
              <ChevronRight size={18} className="text-muted" />
            </Link>
          )}

          <div className="text-center text-xs font-semibold text-muted">{t("chat.today")}</div>

          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.fromMe ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-3xl px-4 py-2.5 text-[15px] leading-snug ${
                  m.fromMe ? "rounded-br-lg bg-brand-100 text-ink" : "rounded-bl-lg border border-line bg-white"
                }`}
              >
                <p className="whitespace-pre-wrap">{tr(m.text)}</p>
                <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted">
                  {m.time}
                  {m.fromMe && <CheckCheck size={14} className="text-brand" aria-label="✓✓" />}
                </p>
              </div>
            </div>
          ))}
          <div ref={bottom} />
        </div>
      </div>

      <form onSubmit={send} className="border-t border-line bg-white" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="mx-auto flex max-w-3xl items-center gap-2 p-2">
          <button type="button" aria-label="Фото / видео" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-brand hover:bg-brand-50">
            <Paperclip size={22} />
          </button>
          <label className="flex-1">
            <span className="sr-only">{t("chat.placeholder")}</span>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("chat.placeholder")}
              className="h-11 w-full rounded-full bg-page px-4 outline-none focus:ring-2 focus:ring-brand/30"
            />
          </label>
          <button type="submit" aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-dark">
            <Send size={19} />
          </button>
        </div>
      </form>
    </div>
  );
}
