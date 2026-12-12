"use client";

import type { ReactNode } from "react";
import { I18nProvider } from "@/lib/i18n";
import { StoreProvider } from "@/lib/store";
import { DataProvider } from "@/lib/data";
import { ChatsProvider } from "@/lib/chats";
import { DealsProvider } from "@/lib/deals";
import { NotificationsProvider } from "@/lib/notifications";
import { CityProvider } from "@/lib/city";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <CityProvider>
      <DataProvider>
        <StoreProvider>
          <ChatsProvider>
            <DealsProvider>
              <NotificationsProvider>{children}</NotificationsProvider>
            </DealsProvider>
          </ChatsProvider>
        </StoreProvider>
      </DataProvider>
      </CityProvider>
    </I18nProvider>
  );
}
