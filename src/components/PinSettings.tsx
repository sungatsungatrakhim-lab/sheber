"use client";

// Настройки PIN-кода и Face ID / Touch ID в разделе «Безопасность».

import { useEffect, useState } from "react";
import { Fingerprint, Lock } from "lucide-react";
import { Button, Card, ListRow, Toggle } from "./ui";
import { PinPad } from "./PinPad";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import {
  bioAvailable,
  bioDisable,
  bioEnable,
  bioEnabled,
  markUnlocked,
  pinStatus,
  removePin,
  setPin as savePin,
  type PinStatus,
} from "@/lib/pin";
import { SkeletonRows } from "@/components/Skeletons";

type Mode = "idle" | "create" | "change" | "remove";
type Step = "old" | "new" | "repeat";

export function PinSettings() {
  const { t } = useI18n();
  const { profile } = useStore();
  const uid = profile.id;
  const [st, setSt] = useState<PinStatus | null>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [step, setStep] = useState<Step>("new");
  const [value, setValue] = useState("");
  const [old, setOld] = useState("");
  const [first, setFirst] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [bioOk, setBioOk] = useState(false);
  const [bioOn, setBioOn] = useState(false);

  const [setup, setSetup] = useState(false);
  const load = () => pinStatus().then(setSt);
  useEffect(() => {
    load();
    // пришли из предложения «Защитите профиль» — сразу открываем создание PIN
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (new URLSearchParams(window.location.search).get("setup") === "1") setSetup(true);
    bioAvailable().then(setBioOk);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (uid) setBioOn(bioEnabled(uid));
  }, [uid]);

  const fail = (r: { error?: string; left?: number; locked_until?: string | null }) => {
    if (r.error === "weak") return t("pin.weak");
    if (r.locked_until) return t("pin.locked").replace("{time}", new Date(r.locked_until).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }));
    if (r.error === "wrong_pin") return t("pin.wrong").replace("{n}", String(r.left ?? 0));
    return t("auth.errNetwork");
  };

  const finishRemove = async (pin: string) => {
    setBusy(true);
    const r = await removePin(pin || undefined);
    setBusy(false);
    setValue("");
    if (!r.ok) return setMsg({ ok: false, text: fail(r) });
    bioDisable(uid);
    setBioOn(false);
    setMode("idle");
    setMsg({ ok: true, text: t("pin.removed") });
    load();
  };

  const start = (m: Mode) => {
    setMsg(null);
    setValue("");
    setOld("");
    setFirst("");
    setMode(m);
    // после свежего входа по паролю старый PIN не спрашиваем (так и сбрасывают забытый PIN)
    setStep(m === "create" || st?.fresh_login ? (m === "remove" ? "old" : "new") : "old");
    if (m === "remove" && st?.fresh_login) void finishRemove("");
  };

  const onDone = async (v: string) => {
    setMsg(null);
    if (step === "old") {
      if (mode === "remove") return finishRemove(v);
      setOld(v);
      setValue("");
      setStep("new");
      return;
    }
    if (step === "new") {
      setFirst(v);
      setValue("");
      setStep("repeat");
      return;
    }
    // repeat
    if (v !== first) {
      setValue("");
      setFirst("");
      setStep("new");
      return setMsg({ ok: false, text: t("pin.mismatch") });
    }
    setBusy(true);
    const r = await savePin(v, old || undefined);
    setBusy(false);
    setValue("");
    if (!r.ok) {
      setStep(mode === "change" && !st?.fresh_login ? "old" : "new");
      setOld("");
      setFirst("");
      return setMsg({ ok: false, text: fail(r) });
    }
    markUnlocked(uid);
    setMode("idle");
    setMsg({ ok: true, text: bioOk && !bioOn ? `${t("pin.saved")} ${t("pin.nowBio")}` : t("pin.saved") });
    load();
  };

  useEffect(() => {
    if (setup && st && !st.enabled && mode === "idle") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode("create");
      setStep("new");
      setSetup(false);
    }
  }, [setup, st, mode]);

  const toggleBio = async (on: boolean) => {
    setMsg(null);
    if (!on) {
      bioDisable(uid);
      setBioOn(false);
      return;
    }
    const ok = await bioEnable(uid, profile.name);
    setBioOn(ok);
    if (!ok) setMsg({ ok: false, text: t("pin.bioFail") });
  };

  const title = step === "old" ? t("pin.stepOld") : step === "new" ? t("pin.stepNew") : t("pin.stepRepeat");

  return (
    <Card className="space-y-4 p-4">
      <h2 className="flex items-center gap-2 font-bold">
        <Lock size={20} className="text-brand" /> {t("prof.pin")}
      </h2>
      <p className="text-sm text-muted">{t("pin.about")}</p>

      {!st ? (
        <SkeletonRows count={1} />
      ) : mode !== "idle" ? (
        <div className="space-y-4 py-2">
          <p className="text-center font-semibold">{title}</p>
          <PinPad value={value} onChange={setValue} onDone={onDone} disabled={busy} />
          <Button variant="ghost" className="w-full" onClick={() => setMode("idle")}>
            {t("common.cancel")}
          </Button>
        </div>
      ) : st.enabled ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => start("change")}>
            {t("pin.change")}
          </Button>
          <Button variant="outline" onClick={() => start("remove")}>
            {t("pin.remove")}
          </Button>
        </div>
      ) : (
        <Button className="w-full" onClick={() => start("create")}>
          {t("pin.enable")}
        </Button>
      )}

      {msg && (
        <p role="alert" className={`rounded-xl p-3 text-center text-sm ${msg.ok ? "bg-brand-50 text-brand-dark" : "bg-red-50 text-danger"}`}>
          {msg.text}
        </p>
      )}

      {st?.enabled && mode === "idle" && (
        <div className="-mx-4 border-t border-line">
          <ListRow
            icon={<Fingerprint size={20} />}
            title={t("prof.biometry")}
            sub={bioOk ? t("pin.bioSub") : t("pin.bioNo")}
            right={bioOk ? <Toggle checked={bioOn} onChange={toggleBio} label={t("prof.biometry")} /> : undefined}
          />
        </div>
      )}
    </Card>
  );
}
