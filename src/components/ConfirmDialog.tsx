"use client";

// Окно подтверждения (вместо системного confirm(), который в некоторых браузерах телефона не работает)

import { Trash2 } from "lucide-react";
import { Button } from "./ui";
import { useI18n } from "@/lib/i18n";
import { ScrollLock } from "@/components/ScrollLock";

export function ConfirmDelete({ open, busy, title, sub, onCancel, onConfirm }: { open: boolean; busy?: boolean; title?: string; sub?: string; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useI18n();
  if (!open) return null;
  return (
    <div className="fixed inset-0 overscroll-contain z-50 flex items-end justify-center bg-black/40 p-4 md:items-center" onClick={onCancel}>
      <ScrollLock />
      <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-3xl bg-white p-6 text-center" onClick={(e) => e.stopPropagation()}>
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-danger">
          <Trash2 size={26} />
        </span>
        <h2 className="mt-3 text-xl font-bold">{title ?? t("prof.deleteQ")}</h2>
        {(sub ?? !title) && <p className="mt-1 text-sm text-muted">{sub ?? t("prof.deleteSub")}</p>}
        <div className="mt-5 space-y-2">
          <Button variant="danger" className="w-full" disabled={busy} onClick={onConfirm}>
            {busy ? t("auth.loading") : t("prof.delete")}
          </Button>
          <Button variant="ghost" className="w-full" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
        </div>
      </div>
    </div>
  );
}
