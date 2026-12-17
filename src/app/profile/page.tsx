"use client";

// Профиль: 3 варианта (пользователь, мастер, компания) + экран для гостя

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Briefcase,
  Camera,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Crown,
  FileText,
  Hammer,
  Heart,
  LifeBuoy,
  LogOut,
  Settings,
  ShieldCheck,
  User,
} from "lucide-react";
import Link from "next/link";
import { AppShell, Page } from "@/components/AppShell";
import { Avatar, Button, Card, ListRow, ProBadge, Rating, Verified } from "@/components/ui";
import { CityRow, LangRow } from "@/components/CityPicker";
import { useData } from "@/lib/data";
import { useDeals } from "@/lib/deals";
import { SupportButton } from "@/components/SupportButton";
import { MyPlanStatus } from "@/components/PlanStatus";
import { useMySubscription } from "@/lib/subscription";
import { hasKey, useI18n, type DictKey } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { ScrollLock } from "@/components/ScrollLock";

export default function ProfilePage() {
  const { t, lang } = useI18n();
  const { role, signOut, profile, myId, ready, isBlocked } = useStore();
  const { sub } = useMySubscription(ready && (role === "master" || role === "company"));
  // причина и срок блокировки
  const [block, setBlock] = useState<{ until: string | null; reason: string | null } | null>(null);
  useEffect(() => {
    if (!isBlocked) return;
    supabase.rpc("my_block").then(({ data }) => setBlock(data ?? null));
  }, [isBlocked]);
  const { findPerson, services, orders } = useData();
  const { incoming } = useDeals();
  const me = myId ? findPerson(myId) : undefined;
  const myServices = services.filter((s) => s.ownerId === myId).length;
  const myOrders = orders.filter((o) => o.customerId === myId).length;
  const router = useRouter();
  const [confirmLogout, setConfirmLogout] = useState(false);

  if (!ready) return <AppShell><Page className="pt-10 text-center text-muted">…</Page></AppShell>;

  if (role === "guest")
    return (
      <AppShell>
        <Page className="max-w-md pt-10 text-center">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-50 text-brand">
            <User size={40} />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold">{t("prof.guestTitle")}</h1>
          <p className="mt-2 text-muted">{t("prof.guestSub")}</p>
          <div className="mt-6 space-y-3">
            <Button href="/login" className="w-full">
              {t("common.login")}
            </Button>
            <Button href="/welcome" variant="outline" className="w-full">
              {t("auth.createAccount")}
            </Button>
          </div>
          <Card className="mt-8 divide-y divide-line overflow-hidden text-left">
            <CityRow />
            <LangRow />
          </Card>
        </Page>
      </AppShell>
    );

  const isPro = role === "master" || role === "company";
  const roleLabel = role === "user" ? t("prof.user") : role === "master" ? t("prof.master") : t("prof.company");

  return (
    <AppShell>
      <Page className="max-w-2xl space-y-4 pt-4">
        <h1 className="text-2xl font-extrabold">{t("prof.title")}</h1>
        {sub && !sub.active && (
          <Link href="/profile/subscription" className="block">
            <MyPlanStatus sub={sub} />
          </Link>
        )}
        {isBlocked && (
          <div role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-danger">
            <b>{block?.until ? t("vio.blockedUntil").replace("{date}", new Date(block.until).toLocaleString(lang === "kk" ? "kk-KZ" : "ru-RU", { dateStyle: "medium", timeStyle: "short" })) : t("vio.blockedForever")}</b>
            {block?.reason && hasKey(`vk.${block.reason}` as DictKey) && (
              <span className="block">
                {t("vio.reason")}: {t(`vk.${block.reason}` as DictKey)}
              </span>
            )}
            <span className="block">{t("blocked.sub")}</span>
            <Link href="/profile/violations" className="mt-2 block font-bold underline">
              {t("vio.details")}
            </Link>
            <SupportButton className="mt-3 flex h-10 w-full items-center justify-center rounded-xl bg-white font-bold text-danger">
              {t("support.write")}
            </SupportButton>
          </div>
        )}

        <Link href="/profile/personal" className="block">
          <Card className="flex items-center gap-4 p-4 hover:border-brand-200">
            <span className="relative shrink-0">
              <Avatar name={profile.name} size={64} company={role === "company"} personId={profile.id} />
              {/* значок камеры: фото меняется в «Изменить данные» */}
              <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-brand text-white">
                <Camera size={12} />
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-lg font-bold">
                <span className="truncate">{profile.name}</span>
                {isPro && me?.verified && <Verified />}
                {isPro && sub?.pro && <ProBadge />}
              </div>
              <div className="text-sm text-muted">{roleLabel}</div>
              {isPro && me?.rating !== undefined && <Rating rating={me.rating} reviews={me.reviews} small />}
            </div>
            <ChevronRight className="text-muted" />
          </Card>
        </Link>

        {role === "user" ? (
          <div className="rounded-3xl bg-gradient-to-br from-brand-100 to-brand-50 p-5">
            <div className="flex items-center gap-2 text-lg font-bold">
              <Crown size={22} className="text-amber-500" /> {t("prof.becomeMaster")} <Hammer size={18} className="text-brand" />
            </div>
            <p className="mt-1 text-sm text-muted">{t("prof.becomeMasterSub")}</p>
            <Button href="/subscription" size="md" className="mt-4 bg-amber-500 hover:bg-amber-600 shadow-none">
              {t("prof.buy")} <ChevronRight size={18} />
            </Button>
          </div>
        ) : (
          <>
            <Link href="/profile/subscription" className="block">
              <Card className={`flex items-center gap-3 p-4 ${sub?.pro ? "border-amber-300 bg-amber-50/60 hover:border-amber-400" : "hover:border-brand-200"}`}>
                <Crown size={28} className="text-amber-500" />
                <div className="flex-1">
                  <div className="flex items-center gap-2 font-bold">
                    {sub?.pro
                      ? role === "master"
                        ? t("pro.masterPro")
                        : t("pro.companyPro")
                      : role === "master"
                        ? t("sub.masterTariff")
                        : t("sub.companyTariff")}
                    {sub?.pro && <ProBadge />}
                  </div>
                  {sub?.pro && sub.pro_until && (
                    <div className="text-sm font-semibold text-amber-800">
                      {t("pro.until").replace("{date}", new Date(sub.pro_until).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU"))}
                    </div>
                  )}
                  <div className="text-sm text-muted">
                    {!sub
                      ? "…"
                      : !sub.active
                        ? t("plan.inactive")
                        : sub.until
                          ? t("plan.activeUntil").replace("{date}", new Date(sub.until).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU"))
                          : t("plan.activeNoLimit")}
                  </div>
                </div>
                {sub?.active && <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-dark">{t("sub.activeBadge")}</span>}
              </Card>
            </Link>
            <div className={`grid gap-3 ${role === "company" ? "grid-cols-4" : "grid-cols-3"}`}>
              {(role === "company"
                ? [
                    [String(myServices), t("prof.services"), "/profile/services"],
                    [String(myOrders), t("prof.orders"), "/profile/orders"],
                    [String(me?.completed ?? 0), t("prof.done"), "/deals?tab=done"],
                    [String(me?.reviews ?? 0), t("prof.reviewsCount"), "/deals?tab=done"],
                  ]
                : [
                    [String(myServices), t("prof.services"), "/profile/services"],
                    [String(myOrders), t("prof.orders"), "/profile/orders"],
                    [String(me?.completed ?? 0), t("prof.done"), "/deals?tab=done"],
                  ]
              ).map(([n, label, href]) => (
                // Плитки кликабельные: ведут в свои разделы
                <Link key={label} href={href} className="block rounded-3xl active:scale-[0.98]">
                  <Card className="px-1 py-3 text-center transition hover:border-brand-200">
                    <div className={`whitespace-nowrap font-extrabold text-brand-dark ${role === "company" ? "text-base sm:text-xl" : "text-xl"}`}>{n}</div>
                    <div className="text-xs text-muted">{label}</div>
                  </Card>
                </Link>
              ))}
            </div>
          </>
        )}

        <Card className="divide-y divide-line overflow-hidden">
          {role === "company" && <ListRow icon={<FileText size={20} />} title={t("prof.documents")} href="/profile/documents" />}
          {isPro && <ListRow icon={<Briefcase size={20} />} title={t("prof.myServices")} href="/profile/services" />}
          {profile.isAdmin && <ListRow icon={<ShieldCheck size={20} />} title={t("adm.title")} href="/admin" />}
          <ListRow
            icon={<ClipboardCheck size={20} />}
            title={t("deal.title")}
            href="/deals"
            right={incoming > 0 ? <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-danger px-1.5 text-xs font-bold text-white">{incoming}</span> : undefined}
          />
          <ListRow icon={<ClipboardList size={20} />} title={t("prof.myOrders")} href="/profile/orders" />
          <ListRow icon={<Heart size={20} />} title={t("prof.favorites")} href="/profile/favorites" />
          {isPro && <ListRow icon={<Crown size={20} />} title={t("prof.subscription")} href="/profile/subscription" />}
          {isPro && <ListRow icon={<BarChart3 size={20} />} title={t("prof.stats")} href="/profile/stats" />}
          <ListRow icon={<Bell size={20} />} title={t("prof.notifications")} href="/profile/notifications" />
          <ListRow icon={<LifeBuoy size={20} />} title={t("prof.support")} href="/profile/support" />
          <ListRow icon={<Settings size={20} />} title={t("prof.settings")} href="/profile/settings" />
        </Card>

        <Card className="divide-y divide-line overflow-hidden">
          <CityRow />
          <LangRow />
        </Card>

        <Card className="overflow-hidden">
          <ListRow icon={<LogOut size={20} />} title={t("prof.logout")} onClick={() => setConfirmLogout(true)} danger />
        </Card>

      </Page>

      {confirmLogout && (
        <div className="fixed inset-0 overscroll-contain z-50 flex items-end justify-center bg-black/40 p-4 md:items-center" onClick={() => setConfirmLogout(false)}>
      <ScrollLock />
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-3xl bg-white p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-danger">
              <LogOut size={26} />
            </span>
            <h2 className="mt-3 text-xl font-bold">{t("prof.logoutQ")}</h2>
            <p className="mt-1 text-sm text-muted">{t("prof.logoutSub")}</p>
            <div className="mt-5 space-y-2">
              <Button
                variant="danger"
                className="w-full"
                onClick={async () => {
                  await signOut();
                  setConfirmLogout(false);
                  router.push("/");
                }}
              >
                {t("prof.logoutBtn")}
              </Button>
              <Button variant="ghost" className="w-full" onClick={() => setConfirmLogout(false)}>
                {t("common.cancel")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
