"use client";

// PIN-код и Face ID / Touch ID для входа в профиль (ТЗ v3, раздел 12).
// PIN проверяет сервер (хранит только хэш, считает попытки, ставит паузу).
// Face ID / Touch ID проверяет сам телефон через WebAuthn: на сервер ничего не уходит,
// в браузере хранится только номер ключа этого устройства.

import { supabase } from "./supabase";

const UNLOCK_KEY = "sheber.pinUnlocked";
const HIDDEN_KEY = "sheber.pinHiddenAt";
const RELOCK_MS = 5 * 60 * 1000; // ушёл с сайта больше чем на 5 минут — снова спросим PIN

export type PinStatus = { enabled: boolean; locked_until: string | null; fresh_login: boolean };
export type PinResult = { ok: boolean; locked_until?: string | null; left?: number; error?: string };

export async function pinStatus(): Promise<PinStatus | null> {
  const { data, error } = await supabase.rpc("pin_status");
  return error ? null : (data as PinStatus);
}

export async function verifyPin(pin: string): Promise<PinResult> {
  const { data, error } = await supabase.rpc("verify_pin", { p_pin: pin });
  return error ? { ok: false, error: "network" } : (data as PinResult);
}

export async function setPin(pin: string, old?: string): Promise<PinResult> {
  const { data, error } = await supabase.rpc("set_pin", { p_new: pin, p_old: old ?? null });
  if (error) return { ok: false, error: error.message.includes("weak_pin") ? "weak" : error.message.includes("bad_pin") ? "bad" : "network" };
  return data as PinResult;
}

export async function removePin(pin?: string): Promise<PinResult> {
  const { data, error } = await supabase.rpc("remove_pin", { p_pin: pin ?? null });
  return error ? { ok: false, error: "network" } : (data as PinResult);
}

// ——— «Профиль открыт» в этой вкладке ———
function ss() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function isUnlocked(userId: string) {
  const s = ss();
  if (!s) return false;
  const hidden = Number(s.getItem(HIDDEN_KEY) || 0);
  if (hidden && Date.now() - hidden > RELOCK_MS) {
    s.removeItem(UNLOCK_KEY);
    s.removeItem(HIDDEN_KEY);
    return false;
  }
  return s.getItem(UNLOCK_KEY) === userId;
}

export function markUnlocked(userId: string) {
  ss()?.setItem(UNLOCK_KEY, userId);
  ss()?.removeItem(HIDDEN_KEY);
}

export function lockNow() {
  ss()?.removeItem(UNLOCK_KEY);
}

// Запоминаем, когда вкладку свернули: после долгого перерыва PIN спросим снова
export function watchVisibility() {
  const h = () => {
    const s = ss();
    if (!s) return;
    if (document.visibilityState === "hidden") s.setItem(HIDDEN_KEY, String(Date.now()));
  };
  document.addEventListener("visibilitychange", h);
  return () => document.removeEventListener("visibilitychange", h);
}

// ——— Face ID / Touch ID (WebAuthn, только на этом устройстве) ———
const bioKey = (userId: string) => `sheber.bio.${userId}`;

function b64(buf: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
function unb64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

export async function bioAvailable() {
  try {
    return (
      typeof window !== "undefined" &&
      !!window.PublicKeyCredential &&
      (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    );
  } catch {
    return false;
  }
}

export function bioEnabled(userId: string) {
  try {
    return !!localStorage.getItem(bioKey(userId));
  } catch {
    return false;
  }
}

export function bioDisable(userId: string) {
  try {
    localStorage.removeItem(bioKey(userId));
  } catch {}
}

export async function bioEnable(userId: string, name: string): Promise<boolean> {
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: "Шебер", id: location.hostname },
        user: { id: new TextEncoder().encode(userId), name: name || "Шебер", displayName: name || "Шебер" },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
        timeout: 60000,
        attestation: "none",
      },
    })) as PublicKeyCredential | null;
    if (!cred) return false;
    localStorage.setItem(bioKey(userId), b64(cred.rawId));
    return true;
  } catch {
    return false;
  }
}

// true — телефон подтвердил, что это владелец (лицо или палец)
export async function bioUnlock(userId: string): Promise<boolean> {
  try {
    const id = localStorage.getItem(bioKey(userId));
    if (!id) return false;
    const cred = (await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: unb64(id) }],
        userVerification: "required",
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
    if (!cred) return false;
    // Флаг UV (бит 2) в authenticatorData — проверка пользователя действительно была
    const data = new Uint8Array((cred.response as AuthenticatorAssertionResponse).authenticatorData);
    return (data[32] & 0x04) !== 0;
  } catch {
    return false;
  }
}
