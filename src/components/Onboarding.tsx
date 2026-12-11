"use client";

// Общий каркас экранов онбординга: кнопка «назад», точки шагов, контент по центру

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n";

export function OnbLayout({ children, step, back = true }: { children: ReactNode; step?: number; back?: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh justify-center bg-gradient-to-b from-brand-50 via-white to-white md:items-center md:py-10">
      <div className="flex w-full min-w-0 max-w-md flex-col px-5 pb-6 pt-2 md:rounded-[2rem] md:border md:border-line md:bg-white md:shadow-xl">
        <div className="flex h-12 items-center">
          {back && (
            <button type="button"
              onClick={() => router.back()}
              aria-label={t("common.back")}
              className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-brand-50"
            >
              <ChevronLeft size={26} />
            </button>
          )}
          {step !== undefined && (
            <div className="mx-auto flex items-center gap-1.5 pr-9" aria-label={`${step} / 4`}>
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className="flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${i <= step ? "bg-brand" : "bg-brand-200"}`} />
                  {i < 4 && <span className={`h-0.5 w-4 ${i < step ? "bg-brand" : "bg-brand-200"}`} />}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}
