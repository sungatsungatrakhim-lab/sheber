"use client";

// Защита от ботов на формах входа и регистрации (ТЗ v3, раздел 12).
// 1) Невидимое поле-ловушка: человек его не видит, а бот заполняет все поля подряд.
// 2) Проверка времени: человек не заполняет форму быстрее, чем за 2 секунды.
// 3) Капча Cloudflare Turnstile — включается сама, когда в Vercel добавлен
//    NEXT_PUBLIC_TURNSTILE_SITE_KEY, а в Supabase (Auth → Bot protection) — секретный ключ.
//    Пока ключа нет, капча не показывается и ничего не ломает.

import { useEffect, useRef, useState, type RefObject } from "react";

export const TURNSTILE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

export function useHumanCheck() {
  const [startedAt] = useState(() => Date.now());
  const trap = useRef<HTMLInputElement>(null);
  // true — похоже на бота: заполнена ловушка или форма отправлена мгновенно
  const looksLikeBot = () => Boolean(trap.current?.value) || Date.now() - startedAt < 2000;
  return { looksLikeBot, trap };
}

// Поле-ловушка: спрятано за краем экрана и от экранных дикторов
export function HoneyPot({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  return (
    <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
      <label>
        Website
        <input ref={inputRef} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;
function loadScript() {
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("turnstile"));
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

// Капча. onToken получает одноразовый токен; без ключа компонент ничего не рисует.
export function Captcha({ onToken, lang }: { onToken: (t: string) => void; lang: "ru" | "kk" }) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef(onToken);
  useEffect(() => {
    cb.current = onToken;
  }, [onToken]);
  useEffect(() => {
    if (!TURNSTILE_KEY || !box.current) return;
    let id: string | undefined;
    let alive = true;
    loadScript()
      .then(() => {
        if (!alive || !box.current || !window.turnstile) return;
        id = window.turnstile.render(box.current, {
          sitekey: TURNSTILE_KEY,
          language: lang === "kk" ? "kk" : "ru",
          callback: (t: string) => cb.current(t),
          "expired-callback": () => cb.current(""),
          "error-callback": () => cb.current(""),
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (id && window.turnstile) window.turnstile.remove(id);
    };
  }, [lang]);
  if (!TURNSTILE_KEY) return null;
  return <div ref={box} className="flex min-h-[65px] justify-center" />;
}
