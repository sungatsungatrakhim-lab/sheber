"use client";

// Экран загрузки, пока данные приходят из базы

import { Loader2 } from "lucide-react";
import { AppShell, Page } from "./AppShell";
import { useI18n } from "@/lib/i18n";

export function LoadingPage({ header = true }: { header?: boolean }) {
  const { t } = useI18n();
  return (
    <AppShell header={header}>
      <Page className="flex flex-col items-center gap-3 pt-24 text-muted">
        <Loader2 size={32} className="animate-spin text-brand" />
        {t("common.loading")}
      </Page>
    </AppShell>
  );
}
