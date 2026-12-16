"use client";

// Регистрация. Первая версия: имя, телефон, пароль, дата рождения (18+).
// Вход по коду из WhatsApp подключим, когда будет WhatsApp Business.
// Аккаунт создаётся в Supabase Auth, профиль — автоматически в таблице profiles.

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, ChevronRight, Info, User } from "lucide-react";
import { OnbLayout } from "@/components/Onboarding";
import { Button, Field, PasswordInput, inputCls } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { Captcha, HoneyPot, TURNSTILE_KEY, useHumanCheck } from "@/lib/antibot";
import { passwordChecks, passwordProblem } from "@/lib/password";
import { isKzMobile, supabase } from "@/lib/supabase";
import { useSiteConfig } from "@/lib/siteConfig";

const errKey = { bad_phone: "auth.errPhoneKz", exists: "auth.errExists", wrong: "auth.errWrong", confirm: "auth.errConfirm", weak: "auth.errFill", network: "auth.errNetwork", captcha: "auth.errCaptcha", busy: "auth.errBusy" } as const;

function ageFrom(dateStr: string) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

export default function RegisterPage() {
  const { t, lang } = useI18n();
  const { signUp } = useStore();
  const { looksLikeBot, trap } = useHumanCheck();
  const [captcha, setCaptcha] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const { feature } = useSiteConfig();
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [form, setForm] = useState({ name: "", phone: "", password: "", birth: "", agree: false });
  const [error, setError] = useState("");
  // Промокод из ссылки блогера (/register?promo=КОД) — запоминаем, чтобы учесть регистрацию
  const [promo, setPromo] = useState("");
  useEffect(() => {
    let p = new URLSearchParams(window.location.search).get("promo") ?? "";
    try {
      if (p) localStorage.setItem("sheber.promo", p);
      else p = localStorage.getItem("sheber.promo") ?? "";
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPromo(p.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name || form.phone.replace(/\D/g, "").length < 10 || !form.password || !form.birth || !form.agree) {
      setError(t("auth.errFill"));
      return;
    }
    if (!isKzMobile(form.phone)) {
      setError(t("auth.errPhoneKz"));
      return;
    }
    const pw = passwordProblem(form.password);
    if (pw) {
      setError(t(pw));
      return;
    }
    if (ageFrom(form.birth) < 18) {
      setError(t("auth.errAge"));
      return;
    }
    if (looksLikeBot()) {
      setError(t("auth.errBot"));
      return;
    }
    if (TURNSTILE_KEY && !captcha) {
      setError(t("auth.errCaptcha"));
      return;
    }
    setBusy(true);
    setError("");
    const err = await signUp({ name: form.name.trim(), phone: form.phone, password: form.password, birth: form.birth, captcha });
    setBusy(false);
    if (err) {
      setCaptcha("");
      setCaptchaKey((k) => k + 1);
      setError(t(errKey[err as keyof typeof errKey] ?? "auth.errNetwork"));
      return;
    }
    if (promo && feature("promo_codes")) {
      await supabase.rpc("attach_promo", { p_code: promo });
      try {
        localStorage.removeItem("sheber.promo");
      } catch {}
    }
    router.push("/register/role");
  };

  return (
    <OnbLayout step={2}>
      <div className="mt-2 text-center">
        <h1 className="text-3xl font-extrabold">{t("auth.register")}</h1>
        <p className="mx-auto mt-2 max-w-xs text-muted">{t("auth.registerSub")}</p>
      </div>

      <form onSubmit={submit} className="relative mt-6 space-y-4" noValidate>
        <HoneyPot inputRef={trap} />
        <Field label={t("auth.name")}>
          <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("auth.namePh")} autoComplete="given-name" />
        </Field>
        <Field label={t("auth.phone")}>
          <div className="flex">
            <span className="flex h-12 items-center rounded-l-2xl border border-r-0 border-line bg-brand-50 px-4 font-semibold">+7</span>
            <input
              className={`${inputCls} rounded-l-none`}
              inputMode="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/[^\d ]/g, "").slice(0, 13) })}
              placeholder="700 123 45 67"
              autoComplete="tel-national"
            />
          </div>
        </Field>
        <Field label={t("auth.password")} hint={<><Info size={14} /> {t("auth.whatsappSoon")}</>}>
          <PasswordInput value={form.password} onChange={(v) => setForm({ ...form, password: v })} placeholder={t("auth.passwordPh")} autoComplete="new-password" checks={passwordChecks(form.password).map((c) => ({ label: t(c.key), ok: c.ok }))} />
        </Field>
        <Field label={t("auth.birth")} hint={<><span className="rounded-full border border-muted px-1 text-[10px] font-bold">18+</span> {t("auth.age")}</>}>
          <div className="relative">
            <Calendar size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-brand" />
            <input type="date" className={`${inputCls} pl-11`} value={form.birth} onChange={(e) => setForm({ ...form, birth: e.target.value })} max="2026-12-31" />
          </div>
        </Field>

        {feature("promo_codes") && (
        <Field label={t("promo.regLabel")}>
          <input className={`${inputCls} uppercase`} maxLength={30} value={promo} placeholder="AIDA30" onChange={(e) => setPromo(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))} />
        </Field>
        )}

        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={form.agree} onChange={(e) => setForm({ ...form, agree: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-brand)]" />
          <span>
            {t("auth.agree1")}{" "}
            <Link href="/legal/offer" className="font-semibold text-brand underline">
              {t("auth.terms")}
            </Link>{" "}
            {t("auth.and")}{" "}
            <Link href="/legal/privacy" className="font-semibold text-brand underline">
              {t("auth.privacy")}
            </Link>{" "}
            {t("auth.agree2")}
          </span>
        </label>

        <Captcha key={captchaKey} onToken={setCaptcha} lang={lang} />
        {error && <p className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-danger" role="alert">{error}</p>}

        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? t("auth.loading") : t("auth.submit")}
        </Button>
      </form>

      <div className="my-4 flex items-center gap-3 text-sm text-muted">
        <span className="h-px flex-1 bg-line" /> {t("auth.or")} <span className="h-px flex-1 bg-line" />
      </div>
      <Link href="/login" className="flex items-center gap-3 rounded-2xl bg-brand-50 p-4 hover:bg-brand-100">
        <User size={24} className="text-brand" />
        <span className="flex-1">
          <span className="block text-sm text-muted">{t("auth.haveAccount")}</span>
          <span className="font-bold">{t("common.login")}</span>
        </span>
        <ChevronRight className="text-muted" />
      </Link>
    </OnbLayout>
  );
}
