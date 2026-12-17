"use client";

// Скелетоны вместо надписи «Загрузка...»: серые блоки повторяют форму будущего экрана
// (библиотека react-loading-skeleton, цвета — фирменные светло-зелёные)

import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import type { ReactNode } from "react";

function Theme({ children }: { children: ReactNode }) {
  return (
    <SkeletonTheme baseColor="#e6eee8" highlightColor="#f5f9f6" borderRadius={12}>
      {children}
    </SkeletonTheme>
  );
}

// Карточки услуг / заказов
export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <Theme>
      <div className="grid gap-3 md:grid-cols-2" aria-busy="true" aria-live="polite">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="flex gap-3 rounded-3xl border border-line bg-white p-3">
            <Skeleton width={96} height={96} borderRadius={18} />
            <div className="min-w-0 flex-1">
              <Skeleton height={18} width="80%" />
              <Skeleton height={14} width="55%" className="mt-2" />
              <Skeleton height={14} width="40%" className="mt-2" />
              <Skeleton height={22} width="50%" className="mt-3" />
            </div>
          </div>
        ))}
      </div>
    </Theme>
  );
}

// Строки списка (админка, заявки, нарушения)
export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <Theme>
      <div className="space-y-3" aria-busy="true" aria-live="polite">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="rounded-3xl border border-line bg-white p-4">
            <Skeleton height={18} width="60%" />
            <Skeleton height={14} width="85%" className="mt-2" />
            <Skeleton height={14} width="45%" className="mt-2" />
          </div>
        ))}
      </div>
    </Theme>
  );
}

// Профиль: аватар, карточка тарифа, счётчики, пункты меню
export function SkeletonProfile() {
  return (
    <Theme>
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <Skeleton height={30} width={140} />
        <div className="flex items-center gap-4 rounded-3xl border border-line bg-white p-4">
          <Skeleton circle width={64} height={64} />
          <div className="flex-1">
            <Skeleton height={20} width="50%" />
            <Skeleton height={14} width="30%" className="mt-2" />
          </div>
        </div>
        <Skeleton height={88} borderRadius={24} />
        <div className="grid grid-cols-3 gap-3">
          <Skeleton height={64} borderRadius={20} />
          <Skeleton height={64} borderRadius={20} />
          <Skeleton height={64} borderRadius={20} />
        </div>
        <div className="space-y-px overflow-hidden rounded-3xl border border-line bg-white p-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 py-2">
              <Skeleton width={40} height={40} />
              <Skeleton height={16} containerClassName="flex-1" />
            </div>
          ))}
        </div>
      </div>
    </Theme>
  );
}

// Блок статистики: плитки с цифрами
export function SkeletonTiles({ count = 6 }: { count?: number }) {
  return (
    <Theme>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3" aria-busy="true" aria-live="polite">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="rounded-3xl border border-line bg-white p-4">
            <Skeleton height={28} width="40%" />
            <Skeleton height={14} width="70%" className="mt-2" />
          </div>
        ))}
      </div>
    </Theme>
  );
}
