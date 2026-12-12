"use client";

// Внутренние экраны профиля

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Building2,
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
import { Avatar, BackHeader, Button, Card, Field, ListRow, PhotoPlaceholder, Segmented, Toggle, inputCls } from "@/components/ui";
import { OrderCard, ServiceCard, usePriceText } from "@/components/Cards";
import { LanguagePicker } from "@/components/LanguagePicker";
import { hasKey, useI18n, type DictKey } from "@/lib/i18n";
import { canPostServices, useStore } from "@/lib/store";
import { findSub } from "@/data/catalog";
import { useData } from "@/lib/data";
import { phoneToEmail, supabase } from "@/lib/supabase";
import { StatusBadge } from "@/components/StatusBadge";
import { AvatarUpload } from "@/components/AvatarUpload";
import { SupportButton } from "@/components/SupportButton";
import { fillTemplate, useNotifications } from "@/lib/notifications";
import { formatChatTime } from "@/lib/chats";
import { ConfirmDelete } from "@/components/ConfirmDialog";

function Shell({ title, children, fallback = "/profile" }: { title: string; children: React.ReactNode; fallback?: string }) {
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
  const { t } = useI18n();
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
        <ListRow icon={<MapPin size={20} />} title={t("prof.city")} sub={t("common.city")} />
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
export function EditPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { profile, updateProfile, ready, role } = useStore();
  const [form, setForm] = useState({ name: "", email: "", birthIso: "", about: "" });
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Подставляем текущие данные, когда профиль загрузился
  useEffect(() => {
    if (!ready || loaded || !profile.id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({ name: profile.name, email: profile.email, birthIso: profile.birthIso, about: profile.about });
    setLoaded(true);
  }, [ready, loaded, profile]);

  // Дата рождения не позже, чем 18 лет назад (ТЗ)
  const maxBirth = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().slice(0, 10);
  })();

  const save = async () => {
    setBusy(true);
    setError("");
    const err = await updateProfile(form);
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
        <input className={`${inputCls} text-muted`} value={t("common.city")} readOnly />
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
  const limit = role === "company" ? 6 : 3;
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
      <Button href="/create/service" variant="outline" className="w-full" disabled={mine.length >= limit}>
        <Plus size={20} /> {t("prof.addService")} ({mine.length}/{limit})
      </Button>
      <div className="space-y-2">
        {list.map((s) => {
          const icon = findSub(s.subId)?.category.icon ?? "wrench";
          return (
            <Card key={s.id} className="p-2.5">
              <Link href={`/services/${s.id}`} className="flex items-center gap-3">
                <PhotoPlaceholder icon={icon} src={s.photoUrls?.[0]} className="h-16 w-16 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 font-bold leading-snug">{tr(s.title)}</div>
                  <div className="text-sm font-semibold text-brand-dark">{price(s.priceFrom, s.priceTo, s.negotiable)}</div>
                  {s.status !== "approved" && <StatusBadge status={s.status} />}
                  {s.status === "rejected" && s.rejectReason && <div className="mt-1 text-xs text-danger">{s.rejectReason}</div>}
                </div>
              </Link>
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
    if (!error && target.photos.length) await supabase.storage.from("photos").remove(target.photos);
    await reload();
    setBusy(false);
    setTarget(null);
  };
  return {
    ask: (id: string, photos?: string[]) => setTarget({ id, photos: photos ?? [] }),
    dialog: <ConfirmDelete open={!!target} busy={busy} onCancel={() => setTarget(null)} onConfirm={confirmDelete} />,
  };
}

function ItemActions({ editHref, onDelete }: { editHref: string; onDelete: () => void }) {
  const { t } = useI18n();
  return (
    <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-2">
      <Link href={editHref} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand-50 text-sm font-semibold text-brand-dark hover:bg-brand-100">
        <Pencil size={16} /> {t("prof.editBtn")}
      </Link>
      <button type="button" onClick={onDelete} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-red-50 text-sm font-semibold text-danger hover:bg-red-100">
        <Trash2 size={16} /> {t("prof.delete")}
      </button>
    </div>
  );
}

// ——— Мои заказы ———
export function MyOrdersPage() {
  const { t, tr } = useI18n();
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
  // Активные — одобрены и не закрыты; на модерации — ждут проверки или отклонены; завершённые — закрыты
  const active = mine.filter((o) => o.status === "approved" && !o.closedAt);
  const moderation = mine.filter((o) => o.status !== "approved" && !o.closedAt);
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
                      {t("common.city")}, {tr(o.district)}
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
                  {tab === "active" && !executor && (
                    <span className="shrink-0 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-dark">
                      {o.responses.length > 0 ? `${t("prof.responses")}: ${o.responses.length}` : t("prof.waiting")}
                    </span>
                  )}
                </div>
              </Link>
              {/* Завершённый заказ не редактируется (ТЗ: закрытый заказ открыть повторно нельзя) */}
              {tab !== "done" && !executor && <ItemActions editHref={`/orders/${o.id}/edit`} onDelete={() => del.ask(o.id, o.photoPaths)} />}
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
  const { services, orders } = useData();
  const [tab, setTab] = useState<"services" | "orders">("services");
  const favServices = services.filter((s) => favorites.includes(s.id));
  const favOrders = orders.filter((o) => favorites.includes(o.id));
  return (
    <Shell title={t("prof.favorites")}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "services", label: t("cat.services"), count: favServices.length },
          { value: "orders", label: t("cat.orders"), count: favOrders.length },
        ]}
      />
      <div className="space-y-3">
        {tab === "services" ? favServices.map((s) => <ServiceCard key={s.id} service={s} />) : favOrders.map((o) => <OrderCard key={o.id} order={o} />)}
        {(tab === "services" ? favServices : favOrders).length === 0 && <p className="rounded-3xl bg-white p-8 text-center text-muted">—</p>}
      </div>
    </Shell>
  );
}

// ——— Подписка и тарифы ———
export function SubscriptionManagePage() {
  const { t } = useI18n();
  const { role, setRole } = useStore();
  const [auto, setAuto] = useState(false);
  const current = role === "company" ? "company" : "master";
  return (
    <Shell title={t("prof.subscription")}>
      <p className="text-sm font-semibold text-muted">{t("prof.selectedTariff")}</p>
      <Card className="flex items-center gap-3 p-4">
        <Crown size={30} className="text-amber-500" />
        <div className="flex-1">
          <div className="font-bold">{current === "master" ? t("sub.masterTariff") : t("sub.companyTariff")}</div>
          <div className="text-sm text-muted">{t("prof.tariffActive")}</div>
        </div>
        <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-dark">{t("sub.activeBadge")}</span>
      </Card>
      <Card className="flex items-center justify-between gap-3 p-4">
        <div>
          <div className="font-bold">{t("prof.autoRenew")}</div>
          <div className="text-sm text-muted">{t("prof.autoRenewSub")}</div>
        </div>
        <Toggle checked={auto} onChange={setAuto} label={t("prof.autoRenew")} />
      </Card>
      <p className="text-sm font-semibold text-muted">{t("prof.availableTariffs")}</p>
      {(
        [
          ["master", t("sub.master"), "2 000 ₸", t("sub.m1")],
          ["company", t("sub.company"), "4 000 ₸", t("sub.c1")],
        ] as const
      ).map(([id, name, price, sub]) => (
        <button type="button" key={id} onClick={() => setRole(id)} className={`flex w-full items-center gap-3 rounded-3xl border-2 bg-white p-4 text-left ${current === id ? "border-brand" : "border-line"}`}>
          {id === "master" ? <User size={24} className="text-brand" /> : <Building2 size={24} className="text-brand" />}
          <div className="flex-1">
            <div className="font-bold">
              {name} · {price} {t("sub.perMonth")}
            </div>
            <div className="text-sm text-muted">{sub}</div>
          </div>
          <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${current === id ? "border-brand" : "border-gray-300"}`}>
            {current === id && <span className="h-3 w-3 rounded-full bg-brand" />}
          </span>
        </button>
      ))}
      <p className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
        <Info size={16} className="mt-0.5 shrink-0" /> {t("sub.paySoon")}
      </p>
      <Button className="w-full">{t("prof.extend")}</Button>
    </Shell>
  );
}

// ——— Статистика ———
export function StatsPage() {
  const { t } = useI18n();
  const bars = [32, 45, 38, 60, 52, 70, 66, 80, 74, 90, 84, 100];
  return (
    <Shell title={t("prof.stats")}>
      <p className="text-sm font-semibold text-muted">{t("prof.last30")}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["3 420", t("prof.views"), "+12%"],
            ["312", t("prof.responses"), "+8%"],
            ["24", t("prof.orders"), "+20%"],
            ["86", t("prof.favAdded"), "+5%"],
          ] as const
        ).map(([n, label, d]) => (
          <Card key={label} className="p-4">
            <div className="text-2xl font-extrabold">{n}</div>
            <div className="text-sm text-muted">{label}</div>
            <div className="text-xs font-bold text-brand">{d}</div>
          </Card>
        ))}
      </div>
      <Card className="p-4">
        <div className="mb-4 font-bold">{t("prof.viewsChart")}</div>
        <div className="flex h-40 items-end gap-2" aria-hidden="true">
          {bars.map((h, i) => (
            <div key={i} className="flex-1 rounded-t-lg bg-brand" style={{ height: `${h}%`, opacity: 0.45 + (i / bars.length) * 0.55 }} />
          ))}
        </div>
      </Card>
    </Shell>
  );
}

// ——— Документы компании ———
export function DocumentsPage() {
  const { t } = useI18n();
  const docs = [
    ["Свидетельство о регистрации ТОО", "PDF · 2.4 МБ"],
    ["БИН", "PDF · 1.1 МБ"],
    ["Устав компании", "PDF · 3.8 МБ"],
  ];
  return (
    <Shell title={t("prof.documents")}>
      <Card className="flex items-center gap-3 bg-brand-50 p-4">
        <ShieldCheck size={32} className="text-brand" />
        <div>
          <div className="font-bold">{t("prof.companyVerified")}</div>
          <div className="text-sm text-muted">{t("prof.companyVerifiedSub")}</div>
        </div>
      </Card>
      <p className="text-sm font-semibold text-muted">{t("prof.uploadedDocs")}</p>
      <Card className="divide-y divide-line overflow-hidden">
        {docs.map(([name, meta]) => (
          <ListRow key={name} icon={<FileText size={20} />} title={name} sub={meta} right={<CheckCircle2 size={20} className="text-brand" />} />
        ))}
      </Card>
      <Button variant="outline" className="w-full">
        <Upload size={20} /> {t("prof.uploadDoc")}
      </Button>
      <p className="flex items-center gap-2 text-sm text-muted">
        <Lock size={15} /> {t("prof.docsPrivate")}
      </p>
    </Shell>
  );
}

// ——— Настройки уведомлений ———
export function NotificationSettingsPage() {
  const { t } = useI18n();
  const keys: DictKey[] = ["n.newResponse", "n.serviceRequest", "n.orderStatus", "n.messages", "n.reviews", "n.subscription", "n.newOrdersCat", "n.support", "n.promo"];
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(keys.map((k) => [k, k !== "n.promo"])));
  const [channels, setChannels] = useState({ inApp: true, push: true, email: false });
  return (
    <Shell title={t("prof.notifications")}>
      <p className="text-sm font-semibold text-muted">{t("n.channels")}</p>
      <Card className="divide-y divide-line overflow-hidden">
        {(
          [
            ["inApp", t("n.inApp")],
            ["push", t("n.push")],
            ["email", t("n.email")],
          ] as const
        ).map(([k, label]) => (
          <ListRow key={k} title={label} right={<Toggle checked={channels[k]} onChange={(v) => setChannels({ ...channels, [k]: v })} label={label} />} />
        ))}
        <ListRow title="WhatsApp" sub={t("common.soon")} right={<Toggle checked={false} onChange={() => {}} label="WhatsApp" />} />
      </Card>
      <p className="text-sm font-semibold text-muted">{t("prof.notifWhat")}</p>
      <Card className="divide-y divide-line overflow-hidden">
        {keys.map((k) => (
          <ListRow key={k} title={t(k)} right={<Toggle checked={on[k]} onChange={(v) => setOn({ ...on, [k]: v })} label={t(k)} />} />
        ))}
      </Card>
    </Shell>
  );
}

// ——— Поддержка ———
export function SupportPage() {
  const { t } = useI18n();
  const faq = [1, 2, 3, 4] as const;
  return (
    <Shell title={t("prof.support")}>
      <Card className="space-y-3 p-5 text-center">
        <MessageCircle size={40} className="mx-auto text-brand" />
        <p className="font-bold">{t("support.title")}</p>
        <p className="text-sm text-muted">{t("support.sub")}</p>
        <SupportButton className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark">
          <MessageCircle size={20} /> {t("support.write")}
        </SupportButton>
      </Card>
      <h2 className="pt-2 font-bold">{t("prof.faq")}</h2>
      <Card className="divide-y divide-line overflow-hidden">
        {faq.map((n) => (
          <details key={n} className="group px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
              {t(`faq.q${n}` as DictKey)}
              <ChevronRight size={18} className="shrink-0 text-muted transition group-open:rotate-90" />
            </summary>
            <p className="mt-2 text-sm text-muted">{t(`faq.a${n}` as DictKey)}</p>
          </details>
        ))}
      </Card>
    </Shell>
  );
}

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
  const { t } = useI18n();
  const { profile } = useStore();
  const [form, setForm] = useState({ current: "", next: "", repeat: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Смена пароля: сначала проверяем текущий пароль, затем сохраняем новый
  const change = async () => {
    setMsg(null);
    if (form.next.length < 8) return setMsg({ ok: false, text: t("auth.errPassword") });
    if (form.next !== form.repeat) return setMsg({ ok: false, text: t("sec.errRepeat") });
    setBusy(true);
    const email = phoneToEmail(profile.phone);
    const check = await supabase.auth.signInWithPassword({ email, password: form.current });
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
          <input className={inputCls} type="password" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
        </Field>
        <Field label={t("sec.new")}>
          <input className={inputCls} type="password" autoComplete="new-password" placeholder={t("auth.passwordPh")} value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} />
        </Field>
        <Field label={t("sec.repeat")}>
          <input className={inputCls} type="password" autoComplete="new-password" value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value })} />
        </Field>
        {msg && (
          <p role="alert" className={`rounded-xl p-3 text-center text-sm ${msg.ok ? "bg-brand-50 text-brand-dark" : "bg-red-50 text-danger"}`}>
            {msg.text}
          </p>
        )}
        <Button className="w-full" disabled={busy || !form.current || !form.next || !form.repeat} onClick={change}>
          {busy ? t("auth.loading") : t("sec.save")}
        </Button>
      </Card>
      <Card className="divide-y divide-line overflow-hidden opacity-60">
        <ListRow icon={<Lock size={20} />} title={t("prof.pin")} sub={t("common.soon")} />
        <ListRow icon={<Fingerprint size={20} />} title={t("prof.biometry")} sub={t("common.soon")} />
      </Card>
    </Shell>
  );
}

// ——— Приватность ———
export function PrivacyPage() {
  const { t } = useI18n();
  const [open, setOpen] = useState(true);
  const [show, setShow] = useState({ phone: true, whatsapp: true, photo: true, city: true, about: true, portfolio: true });
  const [limitIncoming, setLimitIncoming] = useState(false);
  const fields: [keyof typeof show, DictKey][] = [
    ["phone", "prof.phone"],
    ["whatsapp", "prof.whatsapp"],
    ["photo", "prof.photo"],
    ["city", "prof.city"],
    ["about", "prof.about"],
    ["portfolio", "prof.portfolio"],
  ];
  return (
    <Shell title={t("prof.privacy")} fallback="/profile/settings">
      <p className="text-sm font-semibold text-muted">{t("prof.visibility")}</p>
      <Card className="divide-y divide-line overflow-hidden">
        {(
          [
            [true, t("prof.open"), t("prof.openSub")],
            [false, t("prof.closed"), t("prof.closedSub")],
          ] as const
        ).map(([value, title, sub]) => (
          <button type="button" key={title} onClick={() => setOpen(value)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-brand-50/60">
            <span className="flex-1">
              <span className="block font-semibold">{title}</span>
              <span className="text-sm text-muted">{sub}</span>
            </span>
            <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${open === value ? "border-brand" : "border-gray-300"}`}>
              {open === value && <span className="h-3 w-3 rounded-full bg-brand" />}
            </span>
          </button>
        ))}
      </Card>
      <p className="text-sm font-semibold text-muted">{t("prof.showInProfile")}</p>
      <Card className="divide-y divide-line overflow-hidden">
        {fields.map(([k, label]) => (
          <ListRow key={k} title={t(label).replace(" (необязательно)", "").replace(" (міндетті емес)", "")} right={<Toggle checked={show[k]} onChange={(v) => setShow({ ...show, [k]: v })} label={t(label)} />} />
        ))}
      </Card>
      <Card className="overflow-hidden">
        <ListRow title={t("prof.limitIncoming")} right={<Toggle checked={limitIncoming} onChange={setLimitIncoming} label={t("prof.limitIncoming")} />} />
      </Card>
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
            const text = fillTemplate(hasKey(key) ? t(key) : t("n.unknown"), n.params);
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
