"use client";

// Форма размещения заказа или услуги. После отправки объявление идёт на модерацию.
// Правила из ТЗ: одна подкатегория на объявление, до 10 фото, цена «от/до» или «договорная».

import { useMemo, useRef, useState, type FormEvent } from "react";
import { Camera, CircleCheck, Info, Sparkles, X } from "lucide-react";
import { AppShell, Page } from "./AppShell";
import { BackHeader, Button, Field, ProBadge, Segmented, Toggle, inputCls } from "./ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { canPostServices, useStore } from "@/lib/store";
import { categories, findSub } from "@/data/catalog";
import { suggestSub } from "@/lib/suggest";
import { useMyPro } from "@/lib/pro";
import { useSiteConfig } from "@/lib/siteConfig";
import { cities, cityDistricts, DEFAULT_CITY } from "@/data/cities";
import { useCity } from "@/lib/city";
import type { OrderWhen, ServiceFormat } from "@/data/mock";
import { supabase, withThumbs } from "@/lib/supabase";
import { uploadPhoto } from "@/lib/upload";
import { toJpegIfHeic } from "@/lib/heic";
import { useData } from "@/lib/data";

// Уменьшаем фото до нужного размера (1600 px — оригинал, 480 px — копия для карточек)
async function shrink(file: Blob, side = 1600, quality = 0.82): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    return blob ?? file;
  } catch {
    return file; // браузер не умеет открыть формат (например HEIC) — грузим как есть
  }
}

export interface EditInitial {
  id: string;
  form: FormState;
  photos: { path: string; url: string }[];
}

type FormState = {
  title: string;
  categoryId: string;
  subId: string;
  description: string;
  priceFrom: string;
  priceTo: string;
  negotiable: boolean;
  city: string;
  district: string;
  when: OrderWhen;
  format: ServiceFormat;
};

export function CreateForm({ mode, initial }: { mode: "order" | "service"; initial?: EditInitial }) {
  const editing = !!initial;
  const { t, tr, lang } = useI18n();
  const { role, myId, isBlocked } = useStore();
  const { reload } = useData();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [kept, setKept] = useState(initial?.photos ?? []); // уже загруженные фото (при редактировании)
  const fileInput = useRef<HTMLInputElement>(null);
  const { city: chosenCity } = useCity();
  const [form, setForm] = useState<FormState>(initial?.form ?? {
    title: "",
    categoryId: "",
    subId: "",
    description: "",
    priceFrom: "",
    priceTo: "",
    negotiable: false,
    city: chosenCity === "all" ? DEFAULT_CITY : chosenCity,
    district: "", // район необязательный
    when: "3days" as OrderWhen,
    format: "onsite" as ServiceFormat,
  });

  const category = categories.find((c) => c.id === form.categoryId);
  // Лимит фото: в заказе 10, в услуге — по тарифу (PRO — расширенное портфолио)
  const { my } = useMyPro(mode === "service");
  const maxPhotos = mode === "service" ? (my?.plan?.max_photos ?? 10) : 10;

  // Подсказка категории по названию и описанию (сама ничего не выбирает)
  const [dismissed, setDismissed] = useState("");
  const suggested = useMemo(() => suggestSub(`${form.title} ${form.description}`), [form.title, form.description]);
  const { feature } = useSiteConfig();
  const hint = feature("category_hint") && suggested && suggested !== form.subId && suggested !== dismissed ? findSub(suggested) : null;
  const blocked = mode === "service" && !canPostServices(role);

  const addFiles = async (list: File[]) => {
    if (!list.length) return;
    const ok = list.filter((f) => f.size <= 20 * 1024 * 1024);
    if (ok.length < list.length) setError(t("create.photoTooBig"));
    const ready = await Promise.all(ok.map(toJpegIfHeic));
    setFiles((prev) => [...prev, ...ready.map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, maxPhotos - kept.length));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.subId || !form.description.trim()) {
      setError(t("create.errFill"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user || !myId) throw new Error("auth");

      // 1) Загружаем фото в хранилище: папка = id пользователя
      const paths: string[] = [];
      for (const { file } of files) {
        // телефон сначала уменьшает фото (быстрее отправка), окончательную обработку делает сервер
        const blob = await shrink(file, 2000, 0.9);
        paths.push(await uploadPhoto(blob, "listing"));
      }

      // 2) Создаём объявление — оно уходит на модерацию (статус pending ставит база)
      const district = cityDistricts(form.city).find((d) => d.ru === form.district);
      const common = {
        sub_id: form.subId,
        title: form.title.trim(),
        description: form.description.trim(),
        negotiable: form.negotiable,
        city: form.city,
        district: district ? form.district : "",
        district_kk: district?.kk ?? null,
        photos: [...kept.map((k) => k.path), ...paths],
      };
      const from = form.negotiable || !form.priceFrom ? null : Number(form.priceFrom);
      const to = form.negotiable || !form.priceTo ? null : Number(form.priceTo);
      const table = mode === "order" ? "orders" : "services";
      const fields =
        mode === "order"
          ? { budget_from: from, budget_to: to, urgency: form.when, deadline: t(`when.${form.when}` as DictKey) }
          : { price_from: from, price_to: to, format: form.format };
      const { error: dbErr } = initial
        ? await supabase.from(table).update({ ...common, ...fields }).eq("id", initial.id)
        : mode === "order"
          ? await supabase.from("orders").insert({ ...common, customer_id: myId, budget_from: from, budget_to: to, urgency: form.when, deadline: t(`when.${form.when}` as DictKey) })
          : await supabase.from("services").insert({ ...common, owner_id: myId, price_from: from, price_to: to, format: form.format });
      if (dbErr) throw dbErr;
      // Удалённые при редактировании фото стираем из хранилища
      if (initial) {
        const removed = initial.photos.filter((p) => !kept.some((k) => k.path === p.path)).map((p) => p.path);
        if (removed.length) await supabase.storage.from("photos").remove(withThumbs(removed));
      }
      await reload();
      setSent(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err);
      setError(msg.includes("services_one_per_sub") || msg.includes("duplicate key") ? t("create.dupSub") : msg.includes("subscription_inactive") ? t("create.errInactive") : msg.includes("limit_reached") ? t(mode === "order" ? "create.limitOrders" : "create.limitServices") : msg.includes("too_many_photos") ? t("pro.tooManyPhotos").replace("{n}", String(maxPhotos)) : msg === "auth" ? t("create.needLogin") : t("create.errSave"));
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <AppShell header={false}>
        <BackHeader title={editing ? t("prof.editListing") : mode === "order" ? t("create.order") : t("create.service")} />
        <Page className="flex max-w-md flex-col items-center pt-16 text-center">
          <CircleCheck size={72} className="text-brand" />
          <h1 className="mt-4 text-2xl font-extrabold">{editing ? t("create.saved") : t("create.sent")}</h1>
          <p className="mt-2 text-muted">{editing ? t("create.savedSub") : t("create.sentSub")}</p>
          <p className="mt-5 w-full rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
            ⏳ {mode === "order" ? t("create.whereOrder") : t("create.whereService")}
          </p>
          <Button href={mode === "order" ? "/profile/orders?tab=moderation" : "/profile/services?tab=moderation"} className="mt-4 w-full">
            {mode === "order" ? t("prof.myOrders") : t("prof.myServices")}
          </Button>
          <Button href="/" variant="ghost" className="mt-2 w-full">
            {t("create.toHome")}
          </Button>
        </Page>
      </AppShell>
    );

  return (
    <AppShell header={false}>
      <BackHeader title={editing ? t("prof.editListing") : mode === "order" ? t("create.order") : t("create.service")} />
      <Page className="max-w-2xl pt-4">
        {role === "guest" ? (
          <div className="rounded-3xl bg-brand-50 p-6 text-center">
            <p className="font-semibold">{t("create.needLogin")}</p>
            <Button href="/login" className="mt-4">
              {t("common.login")}
            </Button>
          </div>
        ) : isBlocked ? (
          <div className="rounded-3xl bg-red-50 p-6 text-center text-danger">
            <p className="font-bold">{t("deal.errBlocked")}</p>
            <p className="mt-1 text-sm">{t("blocked.sub")}</p>
          </div>
        ) : blocked ? (
          <div className="rounded-3xl bg-brand-50 p-6 text-center">
            <p className="font-semibold">{t("create.needSubscription")}</p>
            <Button href="/subscription" className="mt-4">
              {t("prof.buy")}
            </Button>
          </div>
        ) : (
          <form
            onSubmit={submit}
            // Enter на клавиатуре телефона не должен отправлять форму — только кнопка внизу
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") e.preventDefault();
            }}
            className="space-y-5"
            noValidate
          >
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
                placeholder={mode === "order" ? t("create.descPh") : t("create.descPhService")}
              />
            </Field>

            {hint && (
              <div className="rounded-2xl border border-brand/30 bg-brand-50 p-3">
                <p className="flex items-start gap-2 text-sm">
                  <Sparkles size={18} className="mt-0.5 shrink-0 text-brand" />
                  <span>
                    <b>{t("sug.looksLike")}</b> {tr(hint.category.name)} › {tr(hint.sub.name)}
                  </span>
                </p>
                <div className="mt-2 flex gap-2 pl-6">
                  <Button className="h-9 px-4 text-sm" onClick={() => setForm({ ...form, categoryId: hint.category.id, subId: hint.sub.id })}>
                    {t("sug.choose")}
                  </Button>
                  <button type="button" className="h-9 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-white" onClick={() => setDismissed(suggested ?? "")}>
                    {t("sug.other")}
                  </button>
                </div>
              </div>
            )}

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

            <Field label={t("create.city")}>
              <select
                className={inputCls}
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value, district: "" })}
              >
                {[...cities]
                  .sort((a, b) => a[lang].localeCompare(b[lang], lang === "kk" ? "kk" : "ru"))
                  .map((c) => (
                    <option key={c.key} value={c.key}>
                      {c[lang]}
                    </option>
                  ))}
              </select>
            </Field>

            {cityDistricts(form.city).length > 0 && (
              <Field label={t("cat.district")}>
                <select className={inputCls} value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })}>
                  <option value="">{t("create.noDistrict")}</option>
                  {cityDistricts(form.city).map((d) => (
                    <option key={d.ru} value={d.ru}>
                      {tr(d)}
                    </option>
                  ))}
                </select>
              </Field>
            )}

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
              <span className="mb-1.5 block text-sm font-semibold">{t("create.photos").replace("{n}", String(maxPhotos))} {maxPhotos > 10 && <ProBadge />}</span>
              <div className="flex flex-wrap gap-2">
                {kept.map((k) => (
                  <div key={k.path} className="relative h-20 w-20 rounded-2xl bg-brand-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={k.url} alt="" className="h-full w-full rounded-2xl object-cover" />
                    <button
                      type="button"
                      aria-label="×"
                      onClick={() => setKept(kept.filter((x) => x.path !== k.path))}
                      className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                {files.map((f, i) => (
                  <div key={f.url} className="relative h-20 w-20 rounded-2xl bg-brand-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.url} alt="" className="h-full w-full rounded-2xl object-cover" />
                    <button
                      type="button"
                      aria-label="×"
                      onClick={() => setFiles(files.filter((_, j) => j !== i))}
                      className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
                {kept.length + files.length < maxPhotos && (
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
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

            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? t("auth.loading") : editing ? t("common.save") : t("create.publish")}
            </Button>
          </form>
        )}
      </Page>
    </AppShell>
  );
}
