"use client";

// «Пожаловаться» на объявление или пользователя: жалоба попадает в админку (вкладка «Жалобы»)

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Flag } from "lucide-react";
import { Button, inputCls } from "./ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { supabase } from "@/lib/supabase";

export function ReportButton({ kind, targetId, className = "" }: { kind: "service" | "order" | "user"; targetId: string; className?: string }) {
  const { t } = useI18n();
  const { role, myId } = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const send = async () => {
    setBusy(true);
    setError("");
    const text = [reason, details.trim()].filter(Boolean).join(". ");
    const { error: err } = await supabase.from("reports").insert({ reporter_id: myId, target_kind: kind, target_id: targetId, reason: text });
    setBusy(false);
    if (err) setError(t("deal.errGeneric"));
    else setSent(true);
  };

  if (sent) return <p className={`rounded-2xl bg-brand-50 p-3 text-center text-sm font-semibold text-brand-dark ${className}`}>{t("rep.sent")}</p>;

  if (!open)
    return (
      <button
        type="button"
        onClick={() => (role === "guest" ? router.push("/login") : setOpen(true))}
        className={`mx-auto flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-danger ${className}`}
      >
        <Flag size={15} /> {t("rep.button")}
      </button>
    );

  return (
    <div className={`space-y-2 rounded-2xl border border-line bg-white p-3 ${className}`}>
      <p className="font-bold">{t("rep.title")}</p>
      <div className="flex flex-wrap gap-1.5">
        {[t("rep.r1"), t("rep.r2"), t("rep.r3"), t("rep.r4")].map((r) => (
          <button type="button" key={r} onClick={() => setReason(r)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${reason === r ? "bg-danger text-white" : "bg-page text-ink"}`}>
            {r}
          </button>
        ))}
      </div>
      <input className={inputCls} value={details} maxLength={500} onChange={(e) => setDetails(e.target.value)} placeholder={t("rep.ph")} />
      <div className="grid grid-cols-2 gap-2">
        <Button size="md" variant="danger" disabled={busy || (!reason && details.trim().length < 3)} onClick={send}>
          {t("rep.send")}
        </Button>
        <Button size="md" variant="ghost" onClick={() => setOpen(false)}>
          {t("common.cancel")}
        </Button>
      </div>
      {error && <p className="text-center text-sm text-danger">{error}</p>}
    </div>
  );
}
