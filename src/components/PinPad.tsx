"use client";

// Ввод 6-значного PIN: 6 точек и цифровая клавиатура (на компьютере работают и клавиши).

import { useEffect } from "react";
import { Delete, Fingerprint } from "lucide-react";

export function PinPad({
  value,
  onChange,
  onDone,
  disabled,
  onBio,
  bioLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  onDone: (v: string) => void;
  disabled?: boolean;
  onBio?: () => void;
  bioLabel?: string;
}) {
  const press = (d: string) => {
    if (disabled || value.length >= 6) return;
    const next = value + d;
    onChange(next);
    if (next.length === 6) onDone(next);
  };
  const back = () => !disabled && onChange(value.slice(0, -1));

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") back();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const key = "flex h-16 items-center justify-center rounded-full text-2xl font-bold transition active:bg-brand-50 disabled:opacity-40";
  return (
    <div className="mx-auto w-full max-w-xs select-none">
      <div className="mb-8 flex justify-center gap-3" aria-label={`${value.length} / 6`}>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={`h-4 w-4 rounded-full border-2 border-brand ${i < value.length ? "bg-brand" : ""}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" className={key} disabled={disabled} onClick={() => press(d)}>
            {d}
          </button>
        ))}
        {onBio ? (
          <button type="button" className={`${key} text-brand`} disabled={disabled} onClick={onBio} aria-label={bioLabel}>
            <Fingerprint size={30} />
          </button>
        ) : (
          <span />
        )}
        <button type="button" className={key} disabled={disabled} onClick={() => press("0")}>
          0
        </button>
        <button type="button" className={key} disabled={disabled} onClick={back} aria-label="⌫">
          <Delete size={26} />
        </button>
      </div>
    </div>
  );
}
