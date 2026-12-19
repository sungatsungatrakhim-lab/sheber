"use client";

// Внутренние экраны профиля

import { PinSettings } from "@/components/PinSettings";
import { Captcha, TURNSTILE_KEY } from "@/lib/antibot";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ClipboardCheck,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Crown,
  FileText,
  Fingerprint,
  Globe,
  Info,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Clock,
  ChevronRight,
  Pencil,
  Trash2,
  Phone,
  Plus,
  Shield,
  Star,
  ShieldCheck,
  Upload,
  User,
  XCircle,
} from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { Avatar, BackHeader, Button, Card, FavButton, Field, ListRow, PasswordInput, PhotoPlaceholder, ProBadge, Rating, Segmented, Toggle, Verified, inputCls } from "@/components/ui";
import { OrderCard, ServiceCard, usePriceText } from "@/components/Cards";
import { LanguagePicker } from "@/components/LanguagePicker";
import { hasKey, useI18n, type DictKey } from "@/lib/i18n";
import { cities, findCity, placeLabel } from "@/data/cities";
import { useCity } from "@/lib/city";
import { passwordChecks, passwordProblem } from "@/lib/password";
import { formatTenge } from "@/lib/settings";
import { useCityConf, useMySubscription } from "@/lib/subscription";
import { CityOffer, MyPlanStatus } from "@/components/PlanStatus";
import { canPostServices, useStore } from "@/lib/store";
import { findSub } from "@/data/catalog";
import { useData } from "@/lib/data";
import { phoneToEmail, supabase, withThumbs } from "@/lib/supabase";
import { StatusBadge } from "@/components/StatusBadge";
import { AvatarUpload } from "@/components/AvatarUpload";
import { fillTemplate, useNotifications } from "@/lib/notifications";
import { formatChatTime } from "@/lib/chats";
import { ConfirmDelete } from "@/components/ConfirmDialog";
import { OrderTimer } from "@/components/OrderTimer";
import { TariffCards } from "@/components/TariffCards";
import { ProTools } from "@/components/ProTools";
import { PromoInput } from "@/components/PromoInput";
import { useSiteConfig } from "@/lib/siteConfig";
import { usePlans, useMyPro, type PlanId } from "@/lib/pro";
import { SkeletonRows } from "@/components/Skeletons";

export function Shell({ title, children, fallback = "/profile" }: { title: string; children: React.ReactNode; fallback?: string }) {
  const { role, ready } = useStore();
  const { t } = useI18n();
  // Разделы профиля доступны только после входа
  if (ready && role === "guest")
    return (
      <AppShell header={false}>
        <BackHeader title={title} fallback={fallback} />
        <Page className="max-w-md pt-10 text-center">
          <p className="text-muted">{t("prof.guestSub")}</p>
          <Button href="/login" className="mt-4 w-full">
            {t("common.login")}
          </Button>
        </Page>
      </AppShell>
    );
  return (
    <AppShell header={false}>
      <BackHeader title={title} fallback={fallback} />
      <Page className="max-w-2xl space-y-4 pt-4">{children}</Page>
    </AppShell>
  );
}

// ——— Личные данные ———
export function PersonalPage() {
  const { t, lang } = useI18n();
  const { city } = useCity();
  const { profile, role } = useStore();
  const roleLabel = role === "master" ? t("prof.master") : role === "company" ? t("prof.company") : t("prof.user");
  return (
    <Shell title={t("prof.personal")}>
      <div className="flex flex-col items-center py-2 text-center">
        <Link href="/profile/edit" aria-label={t("avatar.change")} className="relative">
          <Avatar name={profile.name} size={88} company={role === "company"} personId={profile.id} />
          <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-brand text-white">
            <Camera size={15} />
          </span>
        </Link>
        <div className="mt-3 text-xl font-bold">{profile.name}</div>
        <div className="text-muted">{roleLabel}</div>
      </div>
      <Card className="divide-y divide-line overflow-hidden">
        <ListRow icon={<Phone size={20} />} title={t("prof.phone")} sub={profile.phone} right={<Check size={18} className="text-brand" />} />
        <ListRow icon={<Mail size={20} />} title="E-mail" sub={profile.email || "—"} />
        <ListRow icon={<Calendar size={20} />} title={t("auth.birth")} sub={profile.birth || "—"} />
        <ListRow icon={<MapPin size={20} />} title={t("prof.city")} sub={city === "all" ? t("city.all") : findCity(city)?.[lang]} />
      </Card>
      {profile.about && (
        <Card className="p-4">
          <div className="mb-1 font-bold">{t("prof.about")}</div>
          <p className="whitespace-pre-wrap text-sm text-muted">{profile.about}</p>
        </Card>
      )}
      <Button href="/profile/edit" className="w-full">
        {t("prof.change")}
      </Button>
    </Shell>
  );
}

// ——— Редактирование профиля ———
// ——— Ориентировочные цены в анкете мастера/компании (дополнение заказчика, п. 4) ———
type PriceRow = { name: string; from: string; to: string };

function PriceListEditor({ rows, onChange }: { rows: PriceRow[]; onChange: (r: PriceRow[]) => void }) {
  const { t } = useI18n();
  const set = (i: number, patch: Partial<PriceRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 9);
  return (
    <section className="space-y-3 rounded-3xl border border-line p-4">
      <div>
        <h2 className="font-bold">{t("pr.title")}</h2>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-muted">
          <Info size={15} className="mt-0.5 shrink-0" /> {t("pr.hint")}
        </p>
      </div>
      {rows.map((r, i) => (
        <div key={i} className="space-y-2 rounded-2xl bg-brand-50/50 p-2.5">
          <div className="flex gap-2">
            <input className={inputCls} maxLength={80} placeholder={t("pr.namePh")} value={r.name} onChange={(e) => set(i, { name: e.target.value })} />
            <button
              type="button"
              aria-label={t("prof.delete")}
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-danger hover:bg-red-50"
            >
              <Trash2 size={18} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input className={inputCls} inputMode="numeric" placeholder={t("pr.from")} value={r.from} onChange={(e) => set(i, { from: digits(e.target.value) })} />
            <input className={inputCls} inputMode="numeric" placeholder={t("pr.to")} value={r.to} onChange={(e) => set(i, { to: digits(e.target.value) })} />
          </div>
        </div>
      ))}
      {rows.length < 20 && (
        <Button variant="outline" className="w-full" onClick={() => onChange([...rows, { name: "", from: "", to: "" }])}>
          <Plus size={18} /> {t("pr.add")}
        </Button>
      )}
      <p className="text-xs text-muted">{t("pr.note")}</p>
    </section>
  );
}

export function EditPage() {
  const { t, lang } = useI18n();
  const { city, setCity } = useCity();
  const router = useRouter();
  const { profile, updateProfile, ready, role } = useStore();
  const [form, setForm] = useState({ name: "", email: "", birthIso: "", about: "" });
  const [prices, setPrices] = useState<PriceRow[]>([]);
  const { feature } = useSiteConfig();
  const isPro = canPostServices(role) && feature("price_list");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Подставляем текущие данные, когда профиль загрузился
  useEffect(() => {
    if (!ready || loaded || !profile.id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({ name: profile.name, email: profile.email, birthIso: profile.birthIso, about: profile.about });
    setLoaded(true);
    supabase
      .from("profiles")
      .select("price_list")
      .eq("id", profile.id)
      .maybeSingle()
      .then(({ data }) => {
        const list = (data?.price_list ?? []) as { name: string; from?: number; to?: number }[];
        setPrices(list.map((x) => ({ name: x.name, from: x.from?.toString() ?? "", to: x.to?.toString() ?? "" })));
      });
  }, [ready, loaded, profile]);

  // Дата рождения не позже, чем 18 лет назад (ТЗ)
  const maxBirth = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().slice(0, 10);
  })();

  const save = async () => {
    const rows = prices.filter((p) => p.name.trim());
    if (rows.some((p) => p.from && p.to && Number(p.to) < Number(p.from))) return setError(t("pr.err"));
    setBusy(true);
    setError("");
    const err = await updateProfile(form);
    if (!err && isPro) {
      const { error: pe } = await supabase.rpc("set_my_prices", {
        p_items: rows.map((p) => ({ name: p.name.trim(), from: p.from ? Number(p.from) : null, to: p.to ? Number(p.to) : null })),
      });
      if (pe) {
        setBusy(false);
        return setError(pe.message.includes("bad_prices") ? t("pr.err") : t("create.errSave"));
      }
    }
    setBusy(false);
    if (!err) return router.push("/profile/personal");
    setError(
      err.includes("bad_email") ? t("prof.errEmail") : err.includes("too_young") ? t("auth.errAge") : err.includes("bad_name") ? t("prof.errName") : t("create.errSave"),
    );
  };

  return (
    <Shell title={t("prof.edit")} fallback="/profile/personal">
      <AvatarUpload name={form.name} company={role === "company"} />
      <Field label={t("auth.name")}>
        <input className={inputCls} value={form.name} maxLength={60} autoComplete="name" onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </Field>
      <Field label="E-mail">
        <input
          className={inputCls}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="name@mail.kz"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </Field>
      <Field label={t("auth.birth")}>
        <input className={inputCls} type="date" max={maxBirth} min="1900-01-01" value={form.birthIso} onChange={(e) => setForm({ ...form, birthIso: e.target.value })} />
      </Field>
      <Field label={t("prof.city")}>
        <select className={inputCls} value={city === "all" ? "" : city} onChange={(e) => setCity(e.target.value || "all")}>
          <option value="">{t("city.all")}</option>
          {[...cities]
            .sort((a, b) => a[lang].localeCompare(b[lang], lang === "kk" ? "kk" : "ru"))
            .map((c) => (
              <option key={c.key} value={c.key}>
                {c[lang]}
              </option>
            ))}
        </select>
      </Field>
      <Field label={t("prof.about")}>
        <textarea
          className={`${inputCls} h-28 resize-none py-3`}
          maxLength={1000}
          placeholder={t("prof.aboutPh")}
          value={form.about}
          onChange={(e) => setForm({ ...form, about: e.target.value })}
        />
      </Field>
      {isPro && <PriceListEditor rows={prices} onChange={setPrices} />}
      <p className="text-xs text-muted">{t("prof.phoneNote")}</p>
      {error && <p role="alert" className="text-center text-sm text-danger">{error}</p>}
      <Button className="w-full" disabled={busy || !form.name.trim()} onClick={save}>
        {busy ? t("auth.loading") : t("common.save")}
      </Button>
    </Shell>
  );
}

// ——— Мои услуги ———
export function MyServicesPage() {
  const { t, tr } = useI18n();
  const { role, myId } = useStore();
  const { services, reload } = useData();
  const price = usePriceText();
  const [tab, setTab] = useState<"active" | "moderation" | "archive">("active");
  // После создания услуги открываемся сразу на вкладке «На модерации» (/profile/services?tab=moderation)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (new URLSearchParams(window.location.search).get("tab") === "moderation") setTab("moderation");
  }, []);
  const mine = services.filter((s) => s.ownerId === myId);
  const active = mine.filter((s) => s.status === "approved");
  const moderation = mine.filter((s) => s.status !== "approved");
  const { my, reload: reloadPro } = useMyPro(canPostServices(role));
  // список услуг обновился (одобрили, продвинули) — обновляем и данные PRO
  const activeKey = active.map((s) => s.id).join(",");
  useEffect(() => {
    if (canPostServices(role)) reloadPro();
  }, [activeKey, role, reloadPro]);
  const limit = my?.plan?.max_services ?? (role === "company" ? 6 : 3);
  const list = tab === "active" ? active : tab === "moderation" ? moderation : [];
  const del = useDelete("services", reload);

  if (!canPostServices(role))
    return (
      <Shell title={t("prof.myServices")}>
        <div className="rounded-3xl bg-brand-50 p-6 text-center">
          <p className="font-semibold">{t("create.needSubscription")}</p>
          <Button href="/subscription" className="mt-4">
            {t("prof.buy")}
          </Button>
        </div>
      </Shell>
    );

  return (
    <Shell title={t("prof.myServices")}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "active", label: t("common.active"), count: active.length },
          { value: "moderation", label: t("prof.onModeration"), count: moderation.length },
          { value: "archive", label: t("prof.archive"), count: 0 },
        ]}
      />
      {tab !== "moderation" && moderation.some((x) => x.status === "rejected") && (
        <button
          type="button"
          onClick={() => setTab("moderation")}
          className="flex w-full items-center gap-3 rounded-2xl bg-red-50 p-3 text-left text-sm text-danger"
        >
          <span className="flex-1">
            <b>
              {t("st.rejected")}: {moderation.filter((x) => x.status === "rejected").length}
            </b>{" "}
            — {t("prof.rejectedSub")}
          </span>
          <ChevronRight size={18} className="shrink-0" />
        </button>
      )}
      {tab !== "moderation" && moderation.some((x) => x.status === "pending") && (
        <button
          type="button"
          onClick={() => setTab("moderation")}
          className="flex w-full items-center gap-3 rounded-2xl bg-amber-50 p-3 text-left text-amber-900"
        >
          <Clock size={20} className="shrink-0" />
          <span className="flex-1 text-sm">
            <b>
              {t("prof.onCheck")}: {moderation.filter((x) => x.status === "pending").length}
            </b>
            <span className="block">{t("prof.onCheckSub")}</span>
          </span>
          <ChevronRight size={18} className="shrink-0" />
        </button>
      )}
      {tab === "moderation" && moderation.some((s) => s.status === "pending") && (
        <p className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
          <Clock size={18} className="mt-0.5 shrink-0" /> {t("prof.onCheckSub")}
        </p>
      )}
      {my && !my.pro && active.length > 0 && (
        <Link href="/profile/subscription" className="flex items-center gap-2 rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
          <ProBadge /> <span className="flex-1">{t("pro.onlyPro")}</span> <ChevronRight size={18} />
        </Link>
      )}
      <Button href="/create/service" variant="outline" className="w-full" disabled={mine.length >= limit}>
        <Plus size={20} /> {t("prof.addService")} ({mine.length}/{limit})
      </Button>
      <div className="space-y-2">
        {list.map((s) => {
          const icon = findSub(s.subId)?.category.icon ?? "wrench";
          return (
            <Card key={s.id} className="p-2.5">
              <Link href={`/services/${s.id}`} className="flex items-center gap-3">
                <PhotoPlaceholder icon={icon} src={s.photoUrls?.[0]} thumb className="h-16 w-16 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 font-bold leading-snug">{tr(s.title)}</div>
                  <div className="text-sm font-semibold text-brand-dark">{price(s.priceFrom, s.priceTo, s.negotiable)}</div>
                  {s.status !== "approved" && <StatusBadge status={s.status} />}
                  {s.status === "rejected" && s.rejectReason && <div className="mt-1 text-xs text-danger">{s.rejectReason}</div>}
                </div>
              </Link>
              {tab === "active" && my && <ProTools service={s} my={my} onChange={reloadPro} />}
              {tab === "moderation" && my?.pro && s.status === "pending" && (
                <p className="mt-2 flex items-center gap-1.5 border-t border-line pt-2 text-xs font-semibold text-amber-800">
                  <ProBadge /> {t("pro.afterApprove")}
                </p>
              )}
              <ItemActions editHref={`/services/${s.id}/edit`} onDelete={() => del.ask(s.id, s.photoPaths)} />
            </Card>
          );
        })}
        {list.length === 0 && <p className="rounded-3xl bg-white p-8 text-center text-muted">—</p>}
      </div>
      {del.dialog}
    </Shell>
  );
}

// Удаление объявления с подтверждением; заодно стираем его фото из хранилища
function useDelete(table: "services" | "orders", reload: () => Promise<void>) {
  const [target, setTarget] = useState<{ id: string; photos: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const confirmDelete = async () => {
    if (!target) return;
    setBusy(true);
    const { error } = await supabase.from(table).delete().eq("id", target.id);
    if (!error && target.photos.length) await supabase.storage.from("photos").remove(withThumbs(target.photos));
    await reload();
    setBusy(false);
    setTarget(null);
  };
  return {
    ask: (id: string, photos?: string[]) => setTarget({ id, photos: photos ?? [] }),
    dialog: <ConfirmDelete open={!!target} busy={busy} onCancel={() => setTarget(null)} onConfirm={confirmDelete} />,
  };
}

function ItemActions({ editHref, onDelete }: { editHref?: string; onDelete: () => void }) {
  const { t } = useI18n();
  return (
    <div className={`mt-2 grid gap-2 border-t border-line pt-2 ${editHref ? "grid-cols-2" : "grid-cols-1"}`}>
      {editHref && (
        <Link href={editHref} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand-50 text-sm font-semibold text-brand-dark hover:bg-brand-100">
          <Pencil size={16} /> {t("prof.editBtn")}
        </Link>
      )}
      <button type="button" onClick={onDelete} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-red-50 text-sm font-semibold text-danger hover:bg-red-100">
        <Trash2 size={16} /> {t("prof.delete")}
      </button>
    </div>
  );
}

// ——— Мои заказы ———
export function MyOrdersPage() {
  const { t, tr, lang } = useI18n();
  const price = usePriceText();
  const [tab, setTab] = useState<"active" | "moderation" | "done">("active");
  // После создания заказа открываемся на вкладке «На модерации» (/profile/orders?tab=moderation)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (new URLSearchParams(window.location.search).get("tab") === "moderation") setTab("moderation");
  }, []);
  const { myId } = useStore();
  const { orders, findPerson, reload } = useData();
  const del = useDelete("orders", reload);
  const mine = orders.filter((o) => o.customerId === myId);
  // Активные — одобрены (или срок истёк и ждут продления) и не закрыты; на модерации — ждут проверки или отклонены; завершённые — закрыты
  const active = mine.filter((o) => (o.status === "approved" || o.status === "expired") && !o.closedAt);
  const moderation = mine.filter((o) => o.status !== "approved" && o.status !== "expired" && !o.closedAt);
  const done = mine.filter((o) => !!o.closedAt);
  const open = active.length + moderation.filter((o) => o.status === "pending").length; // считаются в лимит 3
  const list = tab === "active" ? active : tab === "moderation" ? moderation : done;
  const pendingCount = moderation.filter((o) => o.status === "pending").length;

  return (
    <Shell title={t("prof.myOrders")}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "active", label: t("common.active"), count: active.length },
          { value: "moderation", label: t("prof.onCheck"), count: moderation.length },
          { value: "done", label: t("prof.completed"), count: done.length },
        ]}
      />
      {tab !== "moderation" && pendingCount > 0 && (
        <button type="button" onClick={() => setTab("moderation")} className="flex w-full items-center gap-3 rounded-2xl bg-amber-50 p-3 text-left text-amber-900">
          <Clock size={20} className="shrink-0" />
          <span className="flex-1 text-sm">
            <b>
              {t("prof.onCheck")}: {pendingCount}
            </b>
            <span className="block">{t("prof.onCheckSub")}</span>
          </span>
          <ChevronRight size={18} className="shrink-0" />
        </button>
      )}
      {tab === "moderation" && pendingCount > 0 && (
        <p className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
          <Clock size={18} className="mt-0.5 shrink-0" /> {t("prof.onCheckSub")}
        </p>
      )}
      <Button href="/create/order" variant="outline" className="w-full" disabled={open >= 3}>
        <Plus size={20} /> {t("prof.addOrder")} ({open}/3)
      </Button>
      <div className="space-y-2">
        {list.map((o) => {
          const executor = o.chosenId ? findPerson(o.chosenId) : undefined;
          return (
            <Card key={o.id} className="p-2.5">
              <Link href={`/orders/${o.id}`} className="block">
                <div className="flex items-start gap-3 p-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold leading-snug">{tr(o.title)}</div>
                    {o.status !== "approved" && <StatusBadge status={o.status} />}
                    {o.status === "rejected" && o.rejectReason && <div className="mt-1 text-xs text-danger">{o.rejectReason}</div>}
                    <div className="text-sm text-muted">
                      {placeLabel(o.city, o.district, lang)}
                    </div>
                    <div className="text-sm">
                      {t("common.budget")}: <b>{price(o.budgetFrom, o.budgetTo, o.negotiable)}</b>
                    </div>
                    {executor && (
                      <div className="mt-1 text-sm text-brand-dark">
                        {t("deal.executor")}: <b>{executor.name}</b>
                      </div>
                    )}
                  </div>
                  {tab === "active" && !executor && o.status !== "expired" && (
                    <span className="shrink-0 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-dark">
                      {o.responses.length > 0 ? `${t("prof.responses")}: ${o.responses.length}` : t("prof.waiting")}
                    </span>
                  )}
                </div>
              </Link>
              {tab === "active" && (
                <div className="px-1.5 pb-1">
                  <OrderTimer order={o} />
                </div>
              )}
              {/* Завершённый заказ не редактируется (ТЗ: закрытый заказ открыть повторно нельзя); просроченный — только продлить или удалить */}
              {tab !== "done" && !executor && (
                <ItemActions editHref={o.status === "expired" ? undefined : `/orders/${o.id}/edit`} onDelete={() => del.ask(o.id, o.photoPaths)} />
              )}
            </Card>
          );
        })}
        {list.length === 0 && <p className="rounded-3xl bg-white p-8 text-center text-muted">—</p>}
      </div>
      {del.dialog}
    </Shell>
  );
}

// ——— Избранное ———
export function FavoritesPage() {
  const { t } = useI18n();
  const { favorites } = useStore();
  const { services, orders, people } = useData();
  const [tab, setTab] = useState<"services" | "orders" | "pros">("services");
  const favServices = services.filter((s) => favorites.includes(s.id));
  const favOrders = orders.filter((o) => favorites.includes(o.id));
  // избранные мастера хранятся с приставкой «pro:» к id профиля
  const favPros = people.filter((p) => favorites.includes(`pro:${p.id}`));
  return (
    <Shell title={t("prof.favorites")}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "services", label: t("cat.services"), count: favServices.length },
          { value: "orders", label: t("cat.orders"), count: favOrders.length },
          { value: "pros", label: t("pro.favTab"), count: favPros.length },
        ]}
      />
      <div className="space-y-3">
        {tab === "services" && favServices.map((s) => <ServiceCard key={s.id} service={s} />)}
        {tab === "orders" && favOrders.map((o) => <OrderCard key={o.id} order={o} />)}
        {tab === "pros" &&
          favPros.map((p) => (
            <Link key={p.id} href={`/pros/${p.id}`} className="block">
              <Card className="flex items-center gap-3 p-4 hover:border-brand-200">
                <Avatar name={p.name} size={52} company={p.type === "company"} personId={p.id} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 font-bold">
                    {p.name} {p.verified && <Verified />}
                  </div>
                  <Rating rating={p.rating} reviews={p.reviews} />
                </div>
                <FavButton id={`pro:${p.id}`} />
              </Card>
            </Link>
          ))}
        {(tab === "services" ? favServices : tab === "orders" ? favOrders : favPros).length === 0 && (
          <p className="rounded-3xl bg-white p-8 text-center text-muted">{tab === "pros" ? t("pro.favEmpty") : "—"}</p>
        )}
      </div>
    </Shell>
  );
}

// ——— Подписка и тарифы ———
export function SubscriptionManagePage() {
  const { t, lang } = useI18n();
  const { role, setRole, ready } = useStore();
  const { sub, reload } = useMySubscription(ready && role !== "guest");
  const { conf, guarantee } = useCityConf(sub?.city ?? "uralsk");
  const { plans } = usePlans();
  const { my, reload: reloadPro } = useMyPro(ready && (role === "master" || role === "company"));
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const base = role === "company" ? "company" : "master";
  const current = (sub?.pro ? `${base}_pro` : base) as PlanId;
  const [kind, setKind] = useState<"master" | "company">(base);
  const [picked, setPicked] = useState<PlanId | null>(null);
  const chosen = picked ?? (kind === base ? current : kind);
  const date = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU") : "");

  const choose = async (plan: PlanId) => {
    setBusy(true);
    setMsg("");
    const res = await setRole(plan, sub?.city);
    setBusy(false);
    if (res.status === "pro_payment_required") setMsg(t("pro.payRequired").replace("{price}", formatTenge(res.price ?? 0)));
    else if (res.status === "payment_required") setMsg(t("plan.payRequired").replace("{price}", formatTenge(res.price ?? 0)));
    else if (res.status === "error") setMsg(t("plan.error"));
    reload();
    reloadPro();
  };

  const names: Record<PlanId, string> = { master: t("sub.masterTariff"), master_pro: t("pro.masterPro"), company: t("sub.companyTariff"), company_pro: t("pro.companyPro") };
  const plan = my?.plan;

  return (
    <Shell title={t("prof.subscription")}>
      <p className="text-sm font-semibold text-muted">{t("prof.selectedTariff")}</p>
      <Card className="space-y-2 p-4">
        <div className="flex items-center gap-3">
          <Crown size={30} className={sub?.pro ? "text-amber-500" : "text-brand"} />
          <div className="flex-1">
            <div className="flex items-center gap-2 font-bold">
              {names[current]} {sub?.pro && <ProBadge />}
            </div>
            <div className="text-sm text-muted">{findCity(sub?.city)?.[lang]}</div>
          </div>
          {sub?.active && <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-dark">{t("sub.activeBadge")}</span>}
        </div>
        {sub?.pro && <p className="text-sm font-semibold text-amber-800">{t("pro.until").replace("{date}", date(sub.pro_until))}</p>}
        {sub?.pro && plan && plan.promos_per_month > 0 && (
          <p className="text-sm text-muted">
            {t("pro.promosLeft").replace("{left}", String(Math.max(0, plan.promos_per_month - (my?.promos_used ?? 0)))).replace("{total}", String(plan.promos_per_month))}
          </p>
        )}
        {sub?.pro && plan && plan.offers_per_month > 0 && (
          <p className="text-sm text-muted">
            {t("pro.offersLeft").replace("{left}", String(Math.max(0, plan.offers_per_month - (my?.offers_used ?? 0)))).replace("{total}", String(plan.offers_per_month))}
          </p>
        )}
      </Card>
      <MyPlanStatus sub={sub} />
      {sub && !sub.active && (
        <Button className="w-full" disabled={busy} onClick={() => choose(base)}>
          {t("plan.renew")}
        </Button>
      )}
      <p className="text-sm font-semibold text-muted">{t("prof.availableTariffs")}</p>
      <Segmented
        value={kind}
        onChange={(k) => {
          setKind(k);
          setPicked(null);
        }}
        options={[
          { value: "master", label: t("sub.master") },
          { value: "company", label: t("sub.company") },
        ]}
      />
      <TariffCards kind={kind} plans={plans} conf={conf} value={chosen} onChange={setPicked} current={current} />
      <PromoInput
        plan={chosen}
        city={sub?.city ?? "uralsk"}
        onApplied={() => {
          reload();
          reloadPro();
        }}
      />
      {chosen !== current && (
        <Button className="w-full" disabled={busy} onClick={() => choose(chosen)}>
          {chosen.endsWith("_pro") ? t("pro.get") : t("sub.choose")}
        </Button>
      )}
      {msg && <p className="rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{msg}</p>}
      <CityOffer conf={conf} guarantee={guarantee} />
    </Shell>
  );
}

// ——— Статистика (реальные данные за 30 дней) ———
interface MyStats {
  views: number;
  chats: number;
  deals: number;
  favs: number;
  daily: number[];
}

export function StatsPage() {
  const { t, lang } = useI18n();
  const { ready, role } = useStore();
  const [stats, setStats] = useState<MyStats | null>(null);
  const { my } = useMyPro(ready && canPostServices(role));
  const full = !!my?.plan?.ext_stats; // график и подробности — в тарифе PRO
  useEffect(() => {
    if (!ready || role === "guest") return;
    supabase.rpc("my_stats").then(({ data }) => setStats((data as MyStats) ?? null));
  }, [ready, role]);

  const max = Math.max(1, ...(stats?.daily ?? [0]));
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 13 + i);
    return d;
  });
  return (
    <Shell title={t("prof.stats")}>
      <p className="text-sm font-semibold text-muted">{t("prof.last30")}</p>
      {!stats ? (
        <SkeletonRows />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                [stats.views, t("prof.views"), t("st.viewsSub")],
                [stats.chats, t("st.chats"), t("st.chatsSub")],
                [stats.deals, t("st.deals"), t("st.dealsSub")],
                [stats.favs, t("prof.favAdded"), t("st.favsSub")],
              ] as const
            ).map(([n, label, sub]) => (
              <Card key={label} className="p-4">
                <div className="text-2xl font-extrabold">{n.toLocaleString("ru-RU")}</div>
                <div className="text-sm font-semibold">{label}</div>
                <div className="text-xs text-muted">{sub}</div>
              </Card>
            ))}
          </div>
          {!full && (
            <Link href="/profile/subscription" className="flex items-center gap-2 rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
              <ProBadge /> <span className="flex-1">{t("pro.statsLocked")}</span> <ChevronRight size={18} />
            </Link>
          )}
          {full && (
          <Card className="p-4">
            <div className="font-bold">{t("prof.viewsChart")}</div>
            <div className="mb-3 text-xs text-muted">{t("st.chartSub")}</div>
            <div className="flex h-36 items-end gap-1.5">
              {stats.daily.map((n, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  {n > 0 && <span className="text-[10px] font-bold text-brand-dark">{n}</span>}
                  <div className="w-full rounded-t-md bg-brand" style={{ height: `${n ? Math.max(6, (n / max) * 100) : 2}%`, opacity: n ? 1 : 0.2 }} />
                </div>
              ))}
            </div>
            <div className="mt-1 flex gap-1.5 text-[10px] text-muted">
              {days.map((d, i) => (
                <span key={i} className="flex-1 text-center">
                  {i % 2 === 1 ? d.toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric" }) : ""}
                </span>
              ))}
            </div>
          </Card>
          )}
          {stats.views === 0 && <p className="rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">{t("st.empty")}</p>}
        </>
      )}
    </Shell>
  );
}

// ——— Документы компании (приватное хранилище, видят владелец и админ) ———
interface DocFile {
  name: string;
  size: number;
}

export function DocumentsPage() {
  const { t } = useI18n();
  const { myId, ready } = useStore();
  const { findPerson } = useData();
  const verified = !!(myId && findPerson(myId)?.verified);
  const [uid, setUid] = useState("");
  const [docs, setDocs] = useState<DocFile[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toDelete, setToDelete] = useState("");

  const load = async (u: string) => {
    const { data } = await supabase.storage.from("docs").list(u, { sortBy: { column: "created_at", order: "desc" } });
    setDocs((data ?? []).filter((f) => f.id).map((f) => ({ name: f.name, size: (f.metadata?.size as number) ?? 0 })));
  };
  useEffect(() => {
    if (!ready) return;
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user.id;
      if (!u) return setDocs([]);
      setUid(u);
      load(u);
    });
  }, [ready]);

  const upload = async (file: File) => {
    if (!uid) return;
    setError("");
    if (file.size > 10 * 1024 * 1024) return setError(t("docs.tooBig"));
    setBusy(true);
    // имя файла: дата + исходное имя без опасных символов
    const safe = file.name.replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(-80);
    const { error: err } = await supabase.storage.from("docs").upload(`${uid}/${Date.now()}_${safe}`, file, { contentType: file.type });
    setBusy(false);
    if (err) return setError(t("docs.errUpload"));
    load(uid);
  };

  const open = async (name: string) => {
    const { data } = await supabase.storage.from("docs").createSignedUrl(`${uid}/${name}`, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  const remove = async () => {
    await supabase.storage.from("docs").remove([`${uid}/${toDelete}`]);
    setToDelete("");
    load(uid);
  };

  const label = (name: string) => name.replace(/^\d+_/, "");
  const size = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} МБ` : `${Math.max(1, Math.round(b / 1024))} КБ`);

  return (
    <Shell title={t("prof.documents")}>
      {verified ? (
        <Card className="flex items-center gap-3 bg-brand-50 p-4">
          <ShieldCheck size={32} className="text-brand" />
          <div>
            <div className="font-bold">{t("prof.companyVerified")}</div>
            <div className="text-sm text-muted">{t("prof.companyVerifiedSub")}</div>
          </div>
        </Card>
      ) : (
        <Card className="flex items-center gap-3 bg-amber-50 p-4">
          <Clock size={32} className="shrink-0 text-amber-600" />
          <div>
            <div className="font-bold">{t("docs.notVerified")}</div>
            <div className="text-sm text-muted">{t("docs.notVerifiedSub")}</div>
          </div>
        </Card>
      )}
      <p className="text-sm font-semibold text-muted">{t("prof.uploadedDocs")}</p>
      {!docs ? (
        <SkeletonRows />
      ) : docs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-4 text-center text-sm text-muted">{t("docs.empty")}</p>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {docs.map((d) => (
            <div key={d.name} className="flex items-center gap-2 pr-2">
              <button type="button" onClick={() => open(d.name)} className="min-w-0 flex-1 text-left">
                <ListRow icon={<FileText size={20} />} title={label(d.name)} sub={size(d.size)} />
              </button>
              <button type="button" aria-label={t("prof.delete")} onClick={() => setToDelete(d.name)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-danger hover:bg-red-50">
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </Card>
      )}
      <label className={`flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-brand font-bold text-brand hover:bg-brand-50 ${busy ? "pointer-events-none opacity-60" : ""}`}>
        <Upload size={20} /> {busy ? t("auth.loading") : t("prof.uploadDoc")}
        <input
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) upload(f);
          }}
        />
      </label>
      {error && <p className="text-center text-sm text-danger">{error}</p>}
      <p className="text-xs text-muted">{t("docs.hint")}</p>
      <p className="flex items-center gap-2 text-sm text-muted">
        <Lock size={15} /> {t("prof.docsPrivate")}
      </p>
      <ConfirmDelete open={!!toDelete} onCancel={() => setToDelete("")} onConfirm={remove} />
    </Shell>
  );
}

// ——— Мои настройки (скрытие телефона, отключённые уведомления) ———
function useMySettings() {
  const { ready, role } = useStore();
  const [s, setS] = useState<{ hide_phone: boolean; notify_off: string[] } | null>(null);
  useEffect(() => {
    if (!ready || role === "guest") return;
    supabase.rpc("my_settings").then(({ data }) => {
      const row = Array.isArray(data) ? data[0] : data;
      setS(row ?? { hide_phone: false, notify_off: [] });
    });
  }, [ready, role]);
  const save = async (patch: { hide_phone?: boolean; notify_off?: string[] }) => {
    if (!s) return;
    const prev = s;
    setS({ ...s, ...patch });
    const { error } = await supabase.rpc("set_my_settings", { p_hide_phone: patch.hide_phone ?? null, p_notify_off: patch.notify_off ?? null });
    if (error) setS(prev);
  };
  return { s, save };
}

// ——— Настройки уведомлений ———
export function NotificationSettingsPage() {
  const { t } = useI18n();
  const { role } = useStore();
  const { s, save } = useMySettings();
  const pro = role === "master" || role === "company";
  const cats: [string, DictKey][] = [
    ["messages", "n.messages"],
    ...(pro ? ([["requests", "n.serviceRequest"]] as [string, DictKey][]) : []),
    ["responses", "n.newResponse"],
    ["deals", "n.orderStatus"],
    ...(pro ? ([["reviews", "n.reviews"]] as [string, DictKey][]) : []),
    ["news", "n.promo"],
  ];
  return (
    <Shell title={t("prof.notifications")} fallback="/profile/settings">
      <p className="flex items-start gap-2 rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">
        <Bell size={16} className="mt-0.5 shrink-0" /> {t("ns.where")}
      </p>
      <p className="text-sm font-semibold text-muted">{t("prof.notifWhat")}</p>
      {!s ? (
        <SkeletonRows />
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {cats.map(([k, label]) => {
            const on = !s.notify_off.includes(k);
            return (
              <ListRow
                key={k}
                title={t(label)}
                right={<Toggle checked={on} onChange={(v) => save({ notify_off: v ? s.notify_off.filter((x) => x !== k) : [...s.notify_off, k] })} label={t(label)} />}
              />
            );
          })}
        </Card>
      )}
      <p className="text-xs text-muted">{t("ns.always")}</p>
    </Shell>
  );
}

// ——— Поддержка ———
// ——— Настройки ———
export function SettingsPage() {
  const { t, lang } = useI18n();
  return (
    <Shell title={t("prof.settings")}>
      <Card className="divide-y divide-line overflow-hidden">
        <ListRow icon={<User size={20} />} title={t("prof.account")} sub={t("prof.accountSub")} href="/profile/personal" />
        <ListRow icon={<Shield size={20} />} title={t("prof.security")} sub={t("prof.securitySub")} href="/profile/security" />
        <ListRow icon={<Lock size={20} />} title={t("prof.privacy")} sub={t("prof.privacySub")} href="/profile/privacy" />
        <ListRow icon={<MessageCircle size={20} />} title={t("prof.notifications")} sub={t("prof.notifSub")} href="/profile/notifications" />
        <ListRow icon={<Globe size={20} />} title={t("prof.language")} sub={lang === "ru" ? "Русский" : "Қазақ тілі"} href="/profile/language" />
        <ListRow icon={<Info size={20} />} title={t("prof.aboutApp")} sub={t("prof.aboutAppSub")} href="/legal/offer" />
      </Card>
      <p className="text-center text-xs text-muted">{t("prof.version")}</p>
    </Shell>
  );
}

// ——— Безопасность ———
export function SecurityPage() {
  const { t, lang } = useI18n();
  const { profile } = useStore();
  const [captcha, setCaptcha] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [form, setForm] = useState({ current: "", next: "", repeat: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Смена пароля: сначала проверяем текущий пароль, затем сохраняем новый
  const change = async () => {
    setMsg(null);
    const pw = passwordProblem(form.next);
    if (pw) return setMsg({ ok: false, text: t(pw) });
    if (form.next !== form.repeat) return setMsg({ ok: false, text: t("sec.errRepeat") });
    setBusy(true);
    const email = phoneToEmail(profile.phone);
    const check = await supabase.auth.signInWithPassword({ email, password: form.current, ...(captcha ? { options: { captchaToken: captcha } } : {}) });
    setCaptcha("");
    setCaptchaKey((k) => k + 1);
    if (check.error) {
      setBusy(false);
      return setMsg({ ok: false, text: t("sec.errCurrent") });
    }
    const { error } = await supabase.auth.updateUser({ password: form.next });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message.toLowerCase().includes("different") ? t("sec.errSame") : t("create.errSave") });
    setForm({ current: "", next: "", repeat: "" });
    setMsg({ ok: true, text: t("sec.done") });
  };

  return (
    <Shell title={t("prof.security")} fallback="/profile/settings">
      <Card className="space-y-4 p-4">
        <h2 className="flex items-center gap-2 font-bold">
          <KeyRound size={20} className="text-brand" /> {t("prof.changePassword")}
        </h2>
        <Field label={t("sec.current")}>
          <PasswordInput autoComplete="current-password" value={form.current} onChange={(v) => setForm({ ...form, current: v })} />
        </Field>
        <Field label={t("sec.new")}>
          <PasswordInput autoComplete="new-password" placeholder={t("auth.passwordPh")} value={form.next} onChange={(v) => setForm({ ...form, next: v })} checks={passwordChecks(form.next).map((c) => ({ label: t(c.key), ok: c.ok }))} />
        </Field>
        <Field label={t("sec.repeat")}>
          <PasswordInput autoComplete="new-password" value={form.repeat} onChange={(v) => setForm({ ...form, repeat: v })} />
        </Field>
        {msg && (
          <p role="alert" className={`rounded-xl p-3 text-center text-sm ${msg.ok ? "bg-brand-50 text-brand-dark" : "bg-red-50 text-danger"}`}>
            {msg.text}
          </p>
        )}
        <Captcha key={captchaKey} onToken={setCaptcha} lang={lang} />
        <Button className="w-full" disabled={busy || !form.current || !form.next || !form.repeat || (!!TURNSTILE_KEY && !captcha)} onClick={change}>
          {busy ? t("auth.loading") : t("sec.save")}
        </Button>
      </Card>
      <PinSettings />
    </Shell>
  );
}

// ——— Приватность ———
export function PrivacyPage() {
  const { t } = useI18n();
  const { role } = useStore();
  const { s, save } = useMySettings();
  const pro = role === "master" || role === "company";
  return (
    <Shell title={t("prof.privacy")} fallback="/profile/settings">
      {!pro ? (
        <p className="flex items-start gap-2 rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">
          <Lock size={16} className="mt-0.5 shrink-0" /> {t("pv.client")}
        </p>
      ) : !s ? (
        <SkeletonRows />
      ) : (
        <>
          <Card className="overflow-hidden">
            <ListRow
              icon={<Phone size={20} />}
              title={t("pv.showPhone")}
              sub={t("pv.showPhoneSub")}
              right={<Toggle checked={!s.hide_phone} onChange={(v) => save({ hide_phone: !v })} label={t("pv.showPhone")} />}
            />
          </Card>
          {s.hide_phone && <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">{t("pv.hiddenNote")}</p>}
        </>
      )}
      <p className="flex items-start gap-2 text-sm text-muted">
        <Shield size={15} className="mt-0.5 shrink-0" /> {t("pv.always")}
      </p>
    </Shell>
  );
}

// ——— Язык ———
export function LanguageSettingsPage() {
  const { t } = useI18n();
  return (
    <Shell title={t("prof.language")} fallback="/profile/settings">
      <LanguagePicker />
    </Shell>
  );
}

// ——— Уведомления (колокольчик) ———
export function NotificationsFeedPage() {
  const { t, lang } = useI18n();
  const { items, markAllRead } = useNotifications();
  const icons: Record<string, typeof MessageCircle> = {
    message: MessageCircle,
    response: User,
    deal_request: ClipboardCheck,
    deal_accepted: CheckCircle2,
    deal_declined: XCircle,
    deal_completed: CheckCircle2,
    deal_completed_client: Star,
    deal_cancelled: XCircle,
    listing_approved: CheckCircle2,
    listing_rejected: XCircle,
    review: Star,
  };
  // Открыли экран — всё прочитано (с небольшой задержкой, чтобы новые успели подсветиться)
  useEffect(() => {
    const timer = setTimeout(() => markAllRead(), 1500);
    return () => clearTimeout(timer);
  }, [markAllRead]);

  const when = (iso: string) => formatChatTime(new Date(iso).getTime(), lang);

  return (
    <Shell title={t("n.title")} fallback="/">
      {items.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center">
          <Bell size={44} className="mx-auto text-brand" />
          <p className="mt-3 font-semibold">{t("n.empty")}</p>
          <p className="mt-1 text-sm text-muted">{t("n.emptySub")}</p>
        </div>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {items.map((n) => {
            const Icon = icons[n.kind] ?? Bell;
            const key = `n.${n.kind}` as DictKey;
            // для санкций переводим ключи нарушения/санкции в понятный текст
            const params: Record<string, unknown> = { ...(n.params as Record<string, unknown>) };
            if (n.kind === "sanction") {
              const vk = `vk.${params.kind}` as DictKey;
              const vs = `vs.${params.sanction}` as DictKey;
              params.kind = hasKey(vk) ? t(vk) : params.kind;
              params.sanction = (hasKey(vs) ? t(vs) : params.sanction) + (params.until ? ` (${t("vio.until").replace("{date}", String(params.until))})` : "");
            }
            if (n.kind === "appeal_result") params.result = t(params.accepted ? "ap.accepted" : "ap.rejected");
            const text =
              n.kind === "broadcast"
                ? String(params[lang] || params.ru || "")
                : fillTemplate(hasKey(key) ? t(key) : t("n.unknown"), params as typeof n.params);
            return (
              <div key={n.id} className={n.readAt ? "" : "bg-brand-50/60"}>
                <ListRow icon={<Icon size={20} />} title={text} sub={when(n.createdAt)} href={n.link ?? undefined} />
              </div>
            );
          })}
        </Card>
      )}
    </Shell>
  );
}
