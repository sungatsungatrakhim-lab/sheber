"use client";

// Состояние текущего пользователя: вход/регистрация через Supabase Auth,
// его профиль (роль: заказчик / мастер / компания), избранное, отклики, выбор исполнителя.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, phoneToEmail, formatPhone } from "./supabase";
import { useData } from "./data";

export type Role = "guest" | "user" | "master" | "company";

interface MyProfile {
  id: string; // id профиля в таблице profiles
  name: string;
  phone: string;
  birth: string; // ДД.ММ.ГГГГ
  birthIso: string; // ГГГГ-ММ-ДД (для поля даты)
  email: string;
  about: string;
  isAdmin: boolean;
}

interface StoreCtx {
  role: Role;
  // смена тарифа: "user" — отключить, master/company — подключить в городе city
  setRole: (
    r: Role | "master_pro" | "company_pro",
    city?: string,
  ) => Promise<{ status: "active" | "payment_required" | "pro_payment_required" | "error"; until?: string; price?: number }>;
  profile: MyProfile;
  myId: string | null;
  setName: (name: string) => Promise<void>;
  updateProfile: (p: { name: string; email: string; birthIso: string; about: string }) => Promise<string | null>;
  favorites: string[];
  toggleFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;
  responded: string[];
  respond: (orderId: string) => Promise<string | null>;
  signUp: (p: { name: string; phone: string; password: string; birth: string; captcha?: string }) => Promise<string | null>;
  signIn: (phone: string, password: string, captcha?: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  ready: boolean;
  isBlocked: boolean; // аккаунт заблокирован администратором
}

const Ctx = createContext<StoreCtx | null>(null);

const emptyProfile: MyProfile = { id: "", name: "", phone: "", birth: "", birthIso: "", email: "", about: "", isAdmin: false };

// Переводим ошибки Supabase в понятные коды для интерфейса
function authError(message: string) {
  const m = message.toLowerCase();
  if (m.includes("already registered") || m.includes("already exists")) return "exists";
  if (m.includes("invalid login") || m.includes("invalid credentials")) return "wrong";
  if (m.includes("email not confirmed")) return "confirm";
  if (m.includes("password")) return "weak";
  if (m.includes("captcha")) return "captcha";
  if (m.includes("rate limit") || m.includes("too many")) return "busy";
  // Номер не прошёл проверку в базе (не казахстанский мобильный)
  if (m.includes("bad_phone")) return "bad_phone";
  // Ошибка из базы при регистрации: номер и возраст сайт уже проверил,
  // значит сработала защита от массовой регистрации
  if (m.includes("database error saving new user")) return "busy";
  return "network";
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { orders, reload } = useData();
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<{ id: string; name: string; type: Role; isAdmin: boolean; blocked: boolean } | null>(null);
  const [phone, setPhone] = useState("");
  const [priv, setPriv] = useState({ birthIso: "", email: "", about: "" });
  const [favorites, setFavorites] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  const loadMe = useCallback(async (s: Session | null) => {
    if (!s) {
      setMe(null);
      setPhone("");
      setFavorites([]);
      setReady(true);
      return;
    }
    const [p, priv, fav] = await Promise.all([
      supabase.from("profiles").select("id,name,account_type,is_admin,blocked").eq("user_id", s.user.id).maybeSingle(),
      supabase.rpc("my_private_profile"),
      supabase.from("favorites").select("item_id"),
    ]);
    if (p.data) setMe({ id: p.data.id, name: p.data.name, type: p.data.account_type, isAdmin: p.data.is_admin, blocked: p.data.blocked });
    const privRow = Array.isArray(priv.data) ? priv.data[0] : null;
    setPhone(privRow?.phone ?? "");
    setPriv({ birthIso: privRow?.birth_date ?? "", email: privRow?.email ?? "", about: privRow?.about ?? "" });
    setFavorites((fav.data ?? []).map((f) => f.item_id));
    setReady(true);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      loadMe(data.session);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      // Supabase советует не вызывать запросы прямо внутри обработчика — откладываем
      setTimeout(() => loadMe(s), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [loadMe]);

  const role: Role = session && me ? me.type : "guest";
  const myId = me?.id ?? null;

  // Отклики текущего мастера и выбранные исполнители берём из уже загруженных заказов
  const responded = useMemo(() => (myId ? orders.filter((o) => o.responses.includes(myId)).map((o) => o.id) : []), [orders, myId]);

  const value: StoreCtx = {
    role,
    myId,
    profile: me
      ? {
          id: me.id,
          name: me.name,
          phone: formatPhone(phone),
          birth: priv.birthIso ? priv.birthIso.split("-").reverse().join(".") : "",
          birthIso: priv.birthIso,
          email: priv.email,
          about: priv.about,
          isAdmin: me.isAdmin,
        }
      : emptyProfile,

    // Сохранить личные данные одним вызовом: база проверит 18+ и формат e-mail
    updateProfile: async ({ name, email, birthIso, about }) => {
      const { error } = await supabase.rpc("update_my_profile", { p_name: name, p_email: email, p_birth: birthIso || null, p_about: about });
      if (error) return error.message;
      if (me) setMe({ ...me, name: name.trim() });
      setPriv({ birthIso: birthIso || priv.birthIso, email: email.trim().toLowerCase(), about: about.trim() });
      reload();
      return null;
    },
    ready,
    isBlocked: !!me?.blocked,

    // Выбор тарифа. Пока без оплаты: тариф включается сразу (оплату подключим следующим этапом)
    setRole: async (r, city) => {
      if (!me || r === "guest") return { status: "error" as const };
      if (r === "user") {
        const { error } = await supabase.rpc("cancel_plan");
        if (error) return { status: "error" as const };
        setMe({ ...me, type: r });
        reload();
        return { status: "active" as const };
      }
      const { data, error } = await supabase.rpc("choose_plan", { p_plan: r, p_city: city || "uralsk" });
      if (error || !data) return { status: "error" as const };
      // pro_payment_required — базовый тариф включён, PRO ждёт оплаты
      if (data.status === "active" || data.status === "pro_payment_required") {
        setMe({ ...me, type: r.replace("_pro", "") as Role });
        reload();
      }
      return data;
    },

    setName: async (name) => {
      if (!me) return;
      const { error } = await supabase.from("profiles").update({ name }).eq("id", me.id);
      if (!error) {
        setMe({ ...me, name });
        reload();
      }
    },

    favorites,
    isFavorite: (id) => favorites.includes(id),
    toggleFavorite: (id) => {
      if (!session) return;
      const has = favorites.includes(id);
      setFavorites(has ? favorites.filter((x) => x !== id) : [...favorites, id]);
      const q = has ? supabase.from("favorites").delete().eq("item_id", id) : supabase.from("favorites").insert({ item_id: id });
      q.then(({ error }) => {
        if (error) setFavorites(favorites); // откат, если база не приняла
      });
    },

    responded,
    respond: async (orderId) => {
      if (!myId) return "auth";
      const { error } = await supabase.from("responses").insert({ order_id: orderId, master_id: myId });
      if (error && !error.message.includes("duplicate")) return error.message;
      await reload();
      return null;
    },


    signUp: async ({ name, phone, password, birth, captcha }) => {
      const digits = phoneToEmail(phone).split("@")[0];
      const { data, error } = await supabase.auth.signUp({
        email: phoneToEmail(phone),
        password,
        options: { data: { name, phone: digits, birth_date: birth }, ...(captcha ? { captchaToken: captcha } : {}) },
      });
      if (error) return authError(error.message);
      // Если в Supabase включено подтверждение email, сессии не будет
      if (!data.session) return "confirm";
      return null;
    },

    signIn: async (phoneNum, password, captcha) => {
      const { error } = await supabase.auth.signInWithPassword({
        email: phoneToEmail(phoneNum),
        password,
        ...(captcha ? { options: { captchaToken: captcha } } : {}),
      });
      return error ? authError(error.message) : null;
    },

    signOut: async () => {
      await supabase.auth.signOut();
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export const canPostServices = (role: Role) => role === "master" || role === "company";
