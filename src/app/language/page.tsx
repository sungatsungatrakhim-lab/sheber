"use client";

import { ChevronRight } from "lucide-react";
import { OnbLayout } from "@/components/Onboarding";
import { Button } from "@/components/ui";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useI18n } from "@/lib/i18n";

export default function LanguagePage() {
  const { t } = useI18n();
  return (
    <OnbLayout step={1}>
      <div className="mt-6 text-center">
        <h1 className="text-3xl font-extrabold">{t("onb.chooseLang")}</h1>
        <p className="mt-1 text-muted">{t("onb.chooseLangAlt")}</p>
      </div>
      <div className="mt-8">
        <LanguagePicker />
      </div>
      <div className="mt-auto pt-10">
        <Button href="/register" className="w-full">
          {t("common.continue")} <ChevronRight size={20} />
        </Button>
      </div>
    </OnbLayout>
  );
}
