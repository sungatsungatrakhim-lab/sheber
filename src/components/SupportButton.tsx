"use client";

// «Написать в поддержку»: открывает чат с администрацией (доступно и заблокированным)

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useChats } from "@/lib/chats";
import { useStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";

export function SupportButton({ className, children }: { className: string; children: ReactNode }) {
  const { t } = useI18n();
  const { role } = useStore();
  const { reload } = useChats();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const open = async () => {
    if (role === "guest") return router.push("/login");
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.rpc("start_support_chat");
    setBusy(false);
    if (err || !data) return setError(t("chat.startError"));
    await reload();
    router.push(`/chats/${data}`);
  };

  return (
    <>
      <button type="button" onClick={open} disabled={busy} className={`${className} disabled:opacity-60`}>
        {children}
      </button>
      {error && <p className="text-center text-sm text-danger">{error}</p>}
    </>
  );
}
