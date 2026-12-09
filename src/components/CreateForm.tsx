"use client";

// Форма размещения заказа или услуги. После отправки объявление идёт на модерацию.
// Правила из ТЗ: одна подкатегория на объявление, до 10 фото, цена «от/до» или «договорная».

import { useState, type FormEvent } from "react";
import { Camera, CircleCheck, Info, X } from "lucide-react";
import { AppShell, Page } from "./AppShell";
import { BackHeader, Button, Field, Segmented, Toggle, inputCls } from "./ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { canPostServices, useStore } from "@/lib/store";
import { categories, districts } from "@/data/catalog";
import type { OrderWhen, ServiceFormat } from "@/data/mock";

export function CreateForm({ mode }: { mode: "order" | "service" }) {
  const { t, tr } = useI18n();
  const { role } = useStore();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    categoryId: "",
    subId: "",
    description: "",
    priceFrom: "",
    priceTo: "",
    negotiable: false,
    district: districts[0].ru,
    when: "3days" as OrderWhen,
    format: "onsite" as ServiceFormat,
    photos: 0,
  });

  const category = categories.find((c) => c.id === form.categoryId);
  const blocked = mode === "service" && !canPostServices(role);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.subId || !form.description.trim()) {
      setError(t("create.errFill"));
      return;
    }
    setSent(true);
  };

  if (sent)
    return (
      <AppShell header={false}>
        <BackHeader title={mode === "order" ? t("create.order") : t("create.service")} />
        <Page className="flex max-w-md flex-col items-center pt-16 text-center">
          <CircleCheck size={72} className="text-brand" />
          <h1 className="mt-4 text-2xl font-extrabold">{t("create.sent")}</h1>
          <p className="mt-2 text-muted">{t("create.sentSub")}</p>
          <Button href="/" className="mt-8 w-full">
            {t("create.toHome")}
          </Button>
        </Page>
      </AppShell>
    );

  return (
    <AppShell header={false}>
      <BackHeader title={mode === "order" ? t("create.order") : t("create.service")} />
      <Page className="max-w-2xl pt-4">
        {blocked ? (
          <div className="rounded-3xl bg-brand-50 p-6 text-center">
            <p className="font-semibold">{t("create.needSubscription")}</p>
            <Button href="/subscription" className="mt-4">
              {t("prof.buy")}
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5" noValidate>
            <Field label={t("create.title")}>
              <input
                className={inputCls}
                value={form.title}
                maxLength={80}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={mode === "order" ? t("create.titlePhOrder") : t("create.titlePhService")}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("create.category")}>
                <select className={inputCls} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value, subId: "" })}>
                  <option value="">{t("create.choose")}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {tr(c.name)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("create.sub")}>
                <select className={inputCls} value={form.subId} disabled={!category} onChange={(e) => setForm({ ...form, subId: e.target.value })}>
                  <option value="">{t("create.choose")}</option>
                  {category?.subs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {tr(s.name)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label={t("create.desc")}>
              <textarea
                className={`${inputCls} h-32 resize-none py-3`}
                value={form.description}
                maxLength={2000}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder={t("create.descPh")}
              />
            </Field>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("create.priceFrom")}>
                  <input className={inputCls} inputMode="numeric" disabled={form.negotiable} value={form.priceFrom} onChange={(e) => setForm({ ...form, priceFrom: e.target.value.replace(/\D/g, "") })} />
                </Field>
                <Field label={t("create.priceTo")}>
                  <input className={inputCls} inputMode="numeric" disabled={form.negotiable} value={form.priceTo} onChange={(e) => setForm({ ...form, priceTo: e.target.value.replace(/\D/g, "") })} />
                </Field>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold">{t("create.negotiable")}</span>
                <Toggle checked={form.negotiable} onChange={(v) => setForm({ ...form, negotiable: v })} label={t("create.negotiable")} />
              </div>
            </div>

            <Field label={t("cat.district")}>
              <select className={inputCls} value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })}>
                {districts.map((d) => (
                  <option key={d.ru} value={d.ru}>
                    {tr(d)}
                  </option>
                ))}
              </select>
            </Field>

            {mode === "order" ? (
              <div>
                <span className="mb-1.5 block text-sm font-semibold">{t("cat.when")}</span>
                <div className="flex flex-wrap gap-2">
                  {(["urgent", "today", "tomorrow", "3days", "7days", "any"] as OrderWhen[]).map((w) => (
                    <button
                      type="button"
                      key={w}
                      aria-pressed={form.when === w}
                      onClick={() => setForm({ ...form, when: w })}
                      className={`rounded-full border px-3 py-2 text-sm font-semibold ${form.when === w ? "border-brand bg-brand text-white" : "border-line bg-white"}`}
                    >
                      {t(`when.${w}` as DictKey)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <span className="mb-1.5 block text-sm font-semibold">{t("card.format")}</span>
                <Segmented
                  value={form.format}
                  onChange={(v) => setForm({ ...form, format: v })}
                  options={[
                    { value: "onsite", label: t("card.fmt.onsite") },
                    { value: "atMaster", label: t("card.fmt.atMaster") },
                    { value: "remote", label: t("card.fmt.remote") },
                  ]}
                />
              </div>
            )}

            <div>
              <span className="mb-1.5 block text-sm font-semibold">{t("create.photos")}</span>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: form.photos }).map((_, i) => (
                  <div key={i} className="relative flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-100 text-brand">
                    <Camera size={22} />
                    <button
                      type="button"
                      aria-label="×"
                      onClick={() => setForm({ ...form, photos: form.photos - 1 })}
                      className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                {form.photos < 10 && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, photos: form.photos + 1 })}
                    className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-brand-200 text-xs font-semibold text-brand hover:bg-brand-50"
                  >
                    <Camera size={22} /> {t("create.addPhoto")}
                  </button>
                )}
              </div>
            </div>

            <p className="flex items-start gap-2 rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">
              <Info size={16} className="mt-0.5 shrink-0" />
              <span>
                {t("create.moderationNote")}
                {mode === "order" && <>. {t("create.limitOrders")}.</>}
              </span>
            </p>

            {error && (
              <p className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-danger" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" className="w-full">
              {t("create.publish")}
            </Button>
          </form>
        )}
      </Page>
    </AppShell>
  );
}
