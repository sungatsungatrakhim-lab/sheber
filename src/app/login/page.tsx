"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OnbLayout } from "@/components/Onboarding";
import { LogoMark } from "@/components/Logo";
import { Button, Field, PasswordInput, inputCls } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { Captcha, HoneyPot, TURNSTILE_KEY, useHumanCheck } from "@/lib/antibot";

const errKey = { exists: "auth.errExists", wrong: "auth.errWrong", confirm: "auth.errConfirm", weak: "auth.errFill", network: "auth.errNetwork", captcha: "auth.errCaptcha", busy: "auth.errBusy" } as const;

export default function LoginPage() {
  const { t, lang } = useI18n();
  const { signIn } = useStore();
  const { looksLikeBot, trap } = useHumanCheck();
  const [captcha, setCaptcha] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (phone.replace(/\D/g, "").length < 10 || password.length < 8) {
      setError(t("auth.errFill"));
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
    const err = await signIn(phone, password, captcha);
    setBusy(false);
    if (err) {
      // токен капчи одноразовый — после ошибки берём новый
      setCaptcha("");
      setCaptchaKey((k) => k + 1);
      setError(t(errKey[err as keyof typeof errKey] ?? "auth.errNetwork"));
      return;
    }
    // ?next=/profile/security — вернуть туда, откуда отправили на вход (только внутренние адреса)
    const next = new URLSearchParams(window.location.search).get("next") ?? "";
    router.push(next.startsWith("/") && !next.startsWith("//") ? next : "/");
  };

  return (
    <OnbLayout>
      <div className="mt-4 flex flex-col items-center text-center">
        <LogoMark size={72} className="text-brand" />
        <h1 className="mt-3 text-3xl font-extrabold">{t("auth.loginTitle")}</h1>
        <p className="mt-1 text-muted">{t("auth.loginSub")}</p>
      </div>
      <form onSubmit={submit} className="relative mt-8 space-y-4" noValidate>
        <HoneyPot inputRef={trap} />
        <Field label={t("auth.phone")}>
          <div className="flex">
            <span className="flex h-12 items-center rounded-l-2xl border border-r-0 border-line bg-brand-50 px-4 font-semibold">+7</span>
            <input className={`${inputCls} rounded-l-none`} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, "").slice(0, 13))} placeholder="700 123 45 67" autoComplete="username" name="username" />
          </div>
        </Field>
        <Field label={t("auth.password")}>
          <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" />
        </Field>
        <div className="-mt-2 text-right">
          <Link href="/forgot" className="text-sm font-semibold text-brand">
            {t("auth.forgot")}
          </Link>
        </div>
        <Captcha key={captchaKey} onToken={setCaptcha} lang={lang} />
        {error && <p className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-danger" role="alert">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? t("auth.loading") : t("common.login")}
        </Button>
      </form>
      <p className="mt-6 text-center text-muted">
        {t("auth.noAccount")}{" "}
        <Link href="/welcome" className="font-bold text-brand">
          {t("auth.createAccount")}
        </Link>
      </p>
    </OnbLayout>
  );
}
