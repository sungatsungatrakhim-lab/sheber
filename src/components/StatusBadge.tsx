"use client";

// Статус модерации объявления — виден только автору

import { Archive, Clock, CircleCheck, CircleX, Hourglass } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { ListingStatus } from "@/data/mock";

export function StatusBadge({ status }: { status?: ListingStatus }) {
  const { t } = useI18n();
  if (!status) return null;
  const map = {
    pending: { cls: "bg-amber-50 text-amber-800", Icon: Clock, key: "st.pending" },
    approved: { cls: "bg-brand-50 text-brand-dark", Icon: CircleCheck, key: "st.approved" },
    rejected: { cls: "bg-red-50 text-danger", Icon: CircleX, key: "st.rejected" },
    archived: { cls: "bg-gray-100 text-muted", Icon: Archive, key: "st.archived" },
    expired: { cls: "bg-amber-50 text-amber-800", Icon: Hourglass, key: "st.expired" },
  } as const;
  const { cls, Icon, key } = map[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${cls}`}>
      <Icon size={13} /> {t(key)}
    </span>
  );
}

export function RejectNote({ status, reason }: { status?: ListingStatus; reason?: string }) {
  const { t } = useI18n();
  if (status !== "rejected" || !reason) return null;
  return (
    <p className="rounded-2xl bg-red-50 p-3 text-sm text-danger">
      <b>{t("st.reason")}:</b> {reason}
    </p>
  );
}
