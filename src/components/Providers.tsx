"use client";

import type { ReactNode } from "react";
import { I18nProvider } from "@/lib/i18n";
import { StoreProvider } from "@/lib/store";
import { DataProvider } from "@/lib/data";
import { ChatsProvider } from "@/lib/chats";
import { DealsProvider } from "@/lib/deals";
import { NotificationsProvider } from "@/lib/notifications";
import { CityProvider } from "@/lib/city";
import { MaintenanceGate, SiteConfigProvider } from "@/lib/siteConfig";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <SiteConfigProvider>
      <CityProvider>
      <DataProvider>
        <StoreProvider>
          <ChatsProvider>
            <DealsProvider>
              <NotificationsProvider>
                <MaintenanceGate>{children}</MaintenanceGate>
              </NotificationsProvider>
            </DealsProvider>
          </ChatsProvider>
        </StoreProvider>
      </DataProvider>
      </CityProvider>
      </SiteConfigProvider>
    </I18nProvider>
  );
}
