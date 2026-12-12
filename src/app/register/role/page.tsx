"use client";

// Шаг после регистрации: кто вы — заказчик (бесплатно) или мастер/компания (тариф)

import { useRouter } from "next/navigation";
import { ChevronRight, Hammer, Search } from "lucide-react";
import { OnbLayout } from "@/components/Onboarding";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { formatTenge, useSettings } from "@/lib/settings";

export default function RoleChoicePage() {
  const { t } = useI18n();
  const st = useSettings();
  const { profile } = useStore();
  const router = useRouter();

  const options = [
    {
      icon: Search,
      title: t("role.clientTitle"),
      sub: t("role.clientSub"),
      badge: t("role.free"),
      href: "/",
    },
    {
      icon: Hammer,
      title: t("role.proTitle"),
      sub: t("role.proSub"),
      badge: t("role.fromPrice").replace("{price}", formatTenge(Math.min(st.master_price, st.company_price))),
      href: "/subscription",
    },
  ];

  return (
    <OnbLayout step={3} back={false}>
      <div className="mt-2 text-center">
        <h1 className="text-3xl font-extrabold">{profile.name ? `${t("role.hi")}, ${profile.name}!` : t("role.title")}</h1>
        <p className="mx-auto mt-2 max-w-xs text-muted">{t("role.sub")}</p>
      </div>

      <div className="mt-8 space-y-3">
        {options.map(({ icon: Icon, title, sub, badge, href }) => (
          <button
            type="button"
            key={href}
            onClick={() => router.push(href)}
            className="flex w-full items-center gap-4 rounded-3xl border-2 border-line bg-white p-5 text-left transition hover:border-brand hover:bg-brand-50"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand">
              <Icon size={28} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold">{title}</span>
              <span className="mt-0.5 block text-sm text-muted">{sub}</span>
              <span className="mt-2 inline-block rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-dark">{badge}</span>
            </span>
            <ChevronRight size={22} className="shrink-0 text-muted" />
          </button>
        ))}
      </div>

      <p className="mt-6 text-center text-sm text-muted">{t("role.later")}</p>
    </OnbLayout>
  );
}
