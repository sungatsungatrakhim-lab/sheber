"use client";

// «Нарушения и блокировки»: история санкций пользователя и обжалование
import { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Shell } from "@/views/ProfilePages";
import { Button, Card, inputCls } from "@/components/ui";
import { hasKey, useI18n, type DictKey } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { SkeletonRows } from "@/components/Skeletons";

interface MyViolation {
  id: number;
  kind: string;
  sanction: string;
  until: string | null;
  note: string | null;
  created_at: string;
  revoked_at: string | null;
  appeals: { status: "new" | "accepted" | "rejected"; answer: string | null }[];
}

export function ViolationsPage() {
  const { t, lang } = useI18n();
  const { ready, myId } = useStore();
  const [list, setList] = useState<MyViolation[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("violations")
      .select("id,kind,sanction,until,note,created_at,revoked_at,appeals(status,answer)")
      .order("created_at", { ascending: false });
    setList((data as MyViolation[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (ready && myId) load();
  }, [ready, myId, load]);

  const date = (iso: string) => new Date(iso).toLocaleString(lang === "kk" ? "kk-KZ" : "ru-RU", { dateStyle: "medium", timeStyle: "short" });
  const label = (prefix: string, k: string) => (hasKey(`${prefix}.${k}` as DictKey) ? t(`${prefix}.${k}` as DictKey) : k);

  const send = async (id: number) => {
    setBusy(true);
    setErr("");
    const { error } = await supabase.rpc("submit_appeal", { p_violation: id, p_text: text });
    setBusy(false);
    if (error) return setErr(t("deal.errGeneric"));
    setOpen(null);
    setText("");
    load();
  };

  return (
    <Shell title={t("vio.title")}>
      {!list ? (
        <SkeletonRows />
      ) : list.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center">
          <ShieldCheck size={44} className="mx-auto text-brand" />
          <p className="mt-3 font-semibold">{t("vio.none")}</p>
        </div>
      ) : (
        list.map((v) => {
          const appeal = v.appeals?.[0];
          return (
            <Card key={v.id} className={`space-y-2 p-4 ${v.revoked_at ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold">{label("vk", v.kind)}</div>
                  <div className={`text-sm font-semibold ${v.sanction === "warning" ? "text-amber-700" : "text-danger"}`}>{label("vs", v.sanction)}</div>
                  {v.until && !v.revoked_at && <div className="text-sm text-muted">{t("vio.until").replace("{date}", date(v.until))}</div>}
                </div>
                <span className="shrink-0 text-xs text-muted">{date(v.created_at)}</span>
              </div>
              {v.note && <p className="rounded-xl bg-page p-3 text-sm">{v.note}</p>}
              {v.revoked_at && <p className="text-sm font-semibold text-brand-dark">{t("vio.revoked")}</p>}

              {appeal ? (
                <div className="rounded-xl bg-brand-50 p-3 text-sm">
                  <b>{appeal.status === "new" ? t("vio.appealNew") : appeal.status === "accepted" ? t("vio.appealAccepted") : t("vio.appealRejected")}</b>
                  {appeal.answer && (
                    <span className="block">
                      {t("vio.answer")}: {appeal.answer}
                    </span>
                  )}
                </div>
              ) : (
                !v.revoked_at &&
                (open === v.id ? (
                  <div className="space-y-2">
                    <textarea className={`${inputCls} h-24 resize-none py-3`} maxLength={2000} placeholder={t("vio.appealPh")} value={text} onChange={(e) => setText(e.target.value)} />
                    {err && <p className="text-sm text-danger">{err}</p>}
                    <div className="grid grid-cols-2 gap-2">
                      <Button size="sm" disabled={busy || text.trim().length < 5} onClick={() => send(v.id)}>
                        {t("vio.appealSend")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setOpen(null)}>
                        {t("common.cancel")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setOpen(v.id)}>
                    {t("vio.appeal")}
                  </Button>
                ))
              )}
            </Card>
          );
        })
      )}
    </Shell>
  );
}
