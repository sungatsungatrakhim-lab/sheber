"use client";

import type { ReactNode } from "react";
import { I18nProvider } from "@/lib/i18n";
import { StoreProvider } from "@/lib/store";
import { DataProvider } from "@/lib/data";
import { ChatsProvider } from "@/lib/chats";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <DataProvider>
        <StoreProvider>
          <ChatsProvider>{children}</ChatsProvider>
        </StoreProvider>
      </DataProvider>
    </I18nProvider>
  );
}
