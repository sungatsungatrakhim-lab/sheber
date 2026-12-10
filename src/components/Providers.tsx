"use client";

import type { ReactNode } from "react";
import { I18nProvider } from "@/lib/i18n";
import { StoreProvider } from "@/lib/store";
import { DataProvider } from "@/lib/data";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <DataProvider>
        <StoreProvider>{children}</StoreProvider>
      </DataProvider>
    </I18nProvider>
  );
}
