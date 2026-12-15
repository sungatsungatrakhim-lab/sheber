"use client";

// «Забыли пароль?»: заявка администратору. Он связывается по номеру и выдаёт временный пароль.

import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { OnbLayout } from "@/components/Onboarding";
import { Button, Field, inputCls } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { isKzMobile, supabase } from "@/lib/supabase";

export default function ForgotPage() {
  const { t } = useI18n();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (digits.length !== 10) return setError(t("fp.errPhone"));
    if (!isKzMobile(digits)) return setError(t("auth.errPhoneKz"));
    setBusy(true);
    setError("");
    const { error: err } = await supabase.rpc("request_password_reset", { p_phone: "7" + digits, p_name: name });
    setBusy(false);
    if (err) return setError(err.message.includes("bad_phone") ? t("fp.errPhone") : t("auth.errNetwork"));
    setSent(true);
  };

  if (sent)
    return (
      <OnbLayout>
        <div className="mt-10 text-center">
          <CheckCircle2 size={64} className="mx-auto text-brand" />
          <h1 className="mt-4 text-2xl font-extrabold">{t("fp.sent")}</h1>
          <p className="mt-2 text-muted">{t("fp.sentSub")}</p>
          <Button href="/login" className="mt-8 w-full">
            {t("common.login")}
          </Button>
        </div>
      </OnbLayout>
    );

  return (
    <OnbLayout>
      <h1 className="mt-2 text-center text-3xl font-extrabold">{t("fp.title")}</h1>
      <p className="mt-2 text-center text-muted">{t("fp.sub")}</p>
      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Field label={t("auth.phone")}>
          <div className="flex">
            <span className="flex h-12 items-center rounded-l-2xl border border-r-0 border-line bg-brand-50 px-4 font-semibold">+7</span>
            <input
              className={`${inputCls} rounded-l-none`}
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="700 123 45 67"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, "").slice(0, 13))}
            />
          </div>
        </Field>
        <Field label={t("fp.name")}>
          <input className={inputCls} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </Field>
        {error && (
          <p role="alert" className="text-center text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? t("auth.loading") : t("fp.send")}
        </Button>
      </form>
    </OnbLayout>
  );
}
