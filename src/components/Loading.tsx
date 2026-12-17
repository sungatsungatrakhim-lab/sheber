"use client";

// Экран загрузки, пока данные приходят из базы: скелетоны карточек вместо надписи

import { AppShell, Page } from "./AppShell";
import { SkeletonCards } from "./Skeletons";
import Skeleton from "react-loading-skeleton";

export function LoadingPage({ header = true }: { header?: boolean }) {
  return (
    <AppShell header={header}>
      <Page className="space-y-4 pt-4">
        <Skeleton height={30} width={180} baseColor="#e6eee8" highlightColor="#f5f9f6" borderRadius={12} />
        <SkeletonCards count={4} />
      </Page>
    </AppShell>
  );
}
