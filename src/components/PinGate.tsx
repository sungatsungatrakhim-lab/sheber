"use client";

// Замок на профиль: если человек включил PIN, разделы профиля и админки
// открываются только после PIN или Face ID / Touch ID. Остальной сайт — без PIN (ТЗ v3, раздел 12).

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Fingerprint, Lock, ScanFace, ShieldCheck } from "lucide-react";
import { ScrollLock } from "./ScrollLock";
import { LogoMark } from "./Logo";
import { PinPad } from "./PinPad";
import { AppShell, Page } from "./AppShell";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { bioAvailable, bioEnable, bioEnabled, bioUnlock, isUnlocked, markUnlocked, pinStatus, setPin, verifyPin, watchVisibility } from "@/lib/pin";
import { SkeletonProfile } from "@/components/Skeletons";

type State = "checking" | "open" | "locked";

// Предложение защитить профиль: один раз после входа, если PIN ещё не включён
const offerKey = (uid: string) => `istap.pinOffer.${uid}`;

function PinOffer({ uid, onClose }: { uid: string; onClose: () => void }) {
  const { t } = useI18n();
  const { profile } = useStore();
  // шаги прямо в окне: предложение → придумать PIN → повторить → Face ID → готово
  const [step, setStep] = useState<"intro" | "new" | "repeat" | "bio" | "done">("intro");
  const [value, setValue] = useState("");
  const [first, setFirst] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [bioOk, setBioOk] = useState(false);
  useEffect(() => {
    bioAvailable().then(setBioOk);
  }, []);
  const remember = () => {
    try {
      localStorage.setItem(offerKey(uid), "1");
    } catch {}
  };
  const close = () => {
    remember();
    onClose();
  };
  const onDone = async (v: string) => {
    setMsg("");
    if (step === "new") {
      setFirst(v);
      setValue("");
      setStep("repeat");
      return;
    }
    if (v !== first) {
      setValue("");
      setFirst("");
      setStep("new");
      return setMsg(t("pin.mismatch"));
    }
    setBusy(true);
    const r = await setPin(v);
    setBusy(false);
    setValue("");
    if (!r.ok) {
      setFirst("");
      setStep("new");
      return setMsg(r.error === "weak" ? t("pin.weak") : t("auth.errNetwork"));
    }
    markUnlocked(uid);
    remember();
    setStep(bioOk ? "bio" : "done");
  };
  const enableBio = async () => {
    setMsg("");
    setBusy(true);
    const ok = await bioEnable(uid, profile.name);
    setBusy(false);
    if (ok) setStep("done");
    else setMsg(t("pin.bioFail"));
  };

  const icon = (el: ReactNode) => <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand">{el}</span>;
  const primary = "mt-5 h-12 w-full rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark disabled:opacity-60";
  const ghost = "mt-2 h-11 w-full rounded-2xl font-semibold text-muted hover:bg-gray-50";

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="pin-offer-title">
      <ScrollLock />
      <div className="max-h-[95dvh] w-full max-w-sm overflow-y-auto rounded-3xl bg-white p-6 text-center">
        {step === "intro" && (
          <>
            {icon(<ShieldCheck size={28} />)}
            <h2 id="pin-offer-title" className="mt-3 text-lg font-extrabold">
              {t("pin.offerTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted">{t("pin.offerText")}</p>
            <div className="mt-4 flex items-center justify-center gap-4 text-brand">
              <Lock size={22} />
              <ScanFace size={22} />
              <Fingerprint size={22} />
            </div>
            <button type="button" onClick={() => setStep("new")} className={primary}>
              {t("pin.offerYes")}
            </button>
            <button type="button" onClick={close} className={ghost}>
              {t("pin.offerLater")}
            </button>
          </>
        )}
        {(step === "new" || step === "repeat") && (
          <>
            {icon(<Lock size={26} />)}
            <h2 id="pin-offer-title" className="mt-3 text-lg font-extrabold">
              {step === "new" ? t("pin.stepNew") : t("pin.stepRepeat")}
            </h2>
            <p className="mb-4 mt-1 text-sm text-muted">{t("pin.offerPinSub")}</p>
            {msg && (
              <p role="alert" className="mb-3 rounded-xl bg-red-50 p-2 text-sm text-danger">
                {msg}
              </p>
            )}
            <PinPad value={value} onChange={setValue} onDone={onDone} disabled={busy} />
            <button type="button" onClick={close} className={ghost}>
              {t("common.cancel")}
            </button>
          </>
        )}
        {step === "bio" && (
          <>
            {icon(<ScanFace size={28} />)}
            <h2 id="pin-offer-title" className="mt-3 text-lg font-extrabold">
              {t("pin.offerBioTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted">{t("pin.offerBioText")}</p>
            {msg && (
              <p role="alert" className="mt-3 rounded-xl bg-red-50 p-2 text-sm text-danger">
                {msg}
              </p>
            )}
            <button type="button" disabled={busy} onClick={enableBio} className={primary}>
              {t("pin.offerBioYes")}
            </button>
            <button type="button" onClick={() => setStep("done")} className={ghost}>
              {t("pin.offerBioNo")}
            </button>
          </>
        )}
        {step === "done" && (
          <>
            {icon(<Check size={28} />)}
            <h2 id="pin-offer-title" className="mt-3 text-lg font-extrabold">
              {t("pin.offerDone")}
            </h2>
            <p className="mt-1 text-sm text-muted">{t("pin.offerDoneText")}</p>
            <button type="button" onClick={onClose} className={primary}>
              {t("pin.offerOk")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function PinGate({ children }: { children: ReactNode }) {
  const { t, lang } = useI18n();
  const { role, profile, ready, signOut } = useStore();
  const router = useRouter();
  const uid = profile.id;
  const [state, setState] = useState<State>("checking");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [bio, setBio] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [offer, setOffer] = useState(false);

  // часы для снятия паузы после неудачных попыток
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => watchVisibility(), []);

  useEffect(() => {
    if (!ready) return;
    if (role === "guest" || !uid) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState("open");
      return;
    }
    if (isUnlocked(uid)) {
      setState("open");
      return;
    }
    let alive = true;
    pinStatus().then((s) => {
      if (!alive) return;
      // нет ответа от сервера — не запираем человека в его же профиле
      if (!s || !s.enabled || s.fresh_login) {
        if (s?.enabled) markUnlocked(uid);
        // PIN не включён — один раз предложим защитить профиль
        let seen = false;
        try {
          seen = !!localStorage.getItem(offerKey(uid));
        } catch {}
        if (s && !s.enabled && !seen && !window.location.pathname.startsWith("/profile/security")) setOffer(true);
        setState("open");
        return;
      }
      setLockedUntil(s.locked_until);
      setBio(bioEnabled(uid));
      setState("locked");
    });
    return () => {
      alive = false;
    };
  }, [ready, role, uid]);

  const timeText = (iso: string) =>
    new Date(iso).toLocaleTimeString(lang === "kk" ? "kk-KZ" : "ru-RU", { hour: "2-digit", minute: "2-digit" });

  const check = useCallback(
    async (value: string) => {
      setBusy(true);
      setMsg("");
      const r = await verifyPin(value);
      setBusy(false);
      setPin("");
      if (r.ok) {
        markUnlocked(uid);
        setState("open");
        return;
      }
      if (r.locked_until) {
        setNow(Date.now());
        setLockedUntil(r.locked_until);
        return;
      }
      setMsg(r.error === "network" ? t("auth.errNetwork") : t("pin.wrong").replace("{n}", String(r.left ?? 0)));
    },
    [uid, t],
  );

  const unlockBio = async () => {
    setMsg("");
    if (await bioUnlock(uid)) {
      markUnlocked(uid);
      setState("open");
    } else setMsg(t("pin.bioFail"));
  };

  const forgot = async () => {
    await signOut();
    router.push("/login?next=/profile/security");
  };

  if (state === "open")
    return (
      <>
        {children}
        {offer && <PinOffer uid={uid} onClose={() => setOffer(false)} />}
      </>
    );
  if (state === "checking")
    return (
      <AppShell>
        <Page className="pt-4">
          <SkeletonProfile />
        </Page>
      </AppShell>
    );

  const locked = !!lockedUntil && new Date(lockedUntil).getTime() > now;
  return (
    <div className="mx-auto flex min-h-[80vh] max-w-sm flex-col items-center px-6 pb-10 pt-10 text-center">
      <LogoMark size={56} className="text-brand" />
      <h1 className="mt-4 flex items-center gap-2 text-2xl font-extrabold">
        <Lock size={22} className="text-brand" /> {t("pin.enterTitle")}
      </h1>
      <p className="mt-1 text-sm text-muted">{t("pin.enterSub")}</p>
      {bio && !locked && (
        <button
          type="button"
          onClick={unlockBio}
          className="mt-5 inline-flex h-12 items-center gap-2 rounded-2xl border-2 border-brand px-5 font-bold text-brand hover:bg-brand-50"
        >
          <ScanFace size={22} /> {t("pin.bioBtn")}
        </button>
      )}
      <div className="mt-8 w-full">
        <PinPad value={pin} onChange={setPin} onDone={check} disabled={busy || !!locked} onBio={bio && !locked ? unlockBio : undefined} bioLabel={t("pin.bioBtn")} />
      </div>
      <p role="alert" className="mt-5 min-h-6 text-sm font-semibold text-danger">
        {locked ? t("pin.locked").replace("{time}", timeText(lockedUntil!)) : msg}
      </p>
      <button type="button" onClick={forgot} className="mt-3 text-sm font-semibold text-brand">
        {t("pin.forgot")}
      </button>
      <Link href="/" className="mt-3 text-sm text-muted">
        {t("pin.toHome")}
      </Link>
    </div>
  );
}
