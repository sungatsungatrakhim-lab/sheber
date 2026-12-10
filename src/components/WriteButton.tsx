"use client";

// Кнопка «Написать»: открывает существующий чат или создаёт новый по услуге/заказу

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useChats } from "@/lib/chats";
import { useStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";

export function WriteButton({
  kind,
  refId,
  withId,
  className,
  children,
  ariaLabel,
}: {
  kind: "service" | "order";
  refId: string;
  withId?: string;
  className: string;
  children: ReactNode;
  ariaLabel?: string;
}) {
  const { role } = useStore();
  const { start } = useChats();
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const open = async () => {
    if (role === "guest") return router.push("/login");
    setBusy(true);
    setError("");
    const res = await start(kind, refId, withId);
    setBusy(false);
    if (res.id) router.push(`/chats/${res.id}`);
    else setError(t("chat.startError"));
  };

  return (
    <>
      <button type="button" onClick={open} disabled={busy} aria-label={ariaLabel} className={`${className} disabled:opacity-60`}>
        {children}
      </button>
      {error && <span className="col-span-2 block text-center text-xs text-danger">{error}</span>}
    </>
  );
}
