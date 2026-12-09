"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OnbLayout } from "@/components/Onboarding";
import { LogoMark } from "@/components/Logo";
import { Button, Field, inputCls } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";

export default function LoginPage() {
  const { t } = useI18n();
  const { setRole } = useStore();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (phone.replace(/\D/g, "").length < 10 || password.length < 8) {
      setError(t("auth.errFill"));
      return;
    }
    // Демо: вход без проверки пароля. На этапе 2 — проверка через Supabase Auth.
    setRole("user");
    router.push("/");
  };

  return (
    <OnbLayout>
      <div className="mt-4 flex flex-col items-center text-center">
        <LogoMark size={72} className="text-brand" />
        <h1 className="mt-3 text-3xl font-extrabold">{t("auth.loginTitle")}</h1>
        <p className="mt-1 text-muted">{t("auth.loginSub")}</p>
      </div>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <Field label={t("auth.phone")}>
          <div className="flex">
            <span className="flex h-12 items-center rounded-l-2xl border border-r-0 border-line bg-brand-50 px-4 font-semibold">+7</span>
            <input className={`${inputCls} rounded-l-none`} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, "").slice(0, 13))} placeholder="700 123 45 67" autoComplete="tel-national" />
          </div>
        </Field>
        <Field label={t("auth.password")}>
          <input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </Field>
        {error && <p className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-danger" role="alert">{error}</p>}
        <Button type="submit" className="w-full">
          {t("common.login")}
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
