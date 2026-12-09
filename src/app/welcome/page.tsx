"use client";

import { ChevronRight, ClipboardList, HardHat, Search } from "lucide-react";
import { OnbLayout } from "@/components/Onboarding";
import { LogoMark } from "@/components/Logo";
import { Button } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

export default function WelcomePage() {
  const { t } = useI18n();
  const features = [
    { icon: Search, title: t("onb.f1t"), sub: t("onb.f1s") },
    { icon: ClipboardList, title: t("onb.f2t"), sub: t("onb.f2s") },
    { icon: HardHat, title: t("onb.f3t"), sub: t("onb.f3s") },
  ];
  return (
    <OnbLayout back={false}>
      <div className="mt-6 flex flex-col items-center text-center">
        <LogoMark size={120} className="text-brand" />
        <h1 className="mt-2 text-5xl font-extrabold tracking-tight text-brand-dark">Шебер</h1>
        <p className="mt-3 max-w-xs text-lg text-ink">{t("app.tagline")}</p>
      </div>

      <ul className="mt-10 space-y-4">
        {features.map(({ icon: Icon, title, sub }) => (
          <li key={title} className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand">
              <Icon size={28} />
            </span>
            <span>
              <span className="block font-bold">{title}</span>
              <span className="text-muted">{sub}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-10">
        <div className="mb-5 flex justify-center gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-brand" />
          <span className="h-2 w-2 rounded-full bg-brand-200" />
          <span className="h-2 w-2 rounded-full bg-brand-200" />
        </div>
        <Button href="/language" className="w-full">
          {t("onb.start")} <ChevronRight size={20} />
        </Button>
      </div>
    </OnbLayout>
  );
}
