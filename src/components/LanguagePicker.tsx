"use client";

import { useI18n, type Lang } from "@/lib/i18n";

function Flag({ lang }: { lang: Lang }) {
  if (lang === "ru")
    return (
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="shrink-0 overflow-hidden rounded-full">
        <rect width="40" height="13.4" fill="#fff" />
        <rect y="13.3" width="40" height="13.4" fill="#0039a6" />
        <rect y="26.6" width="40" height="13.4" fill="#d52b1e" />
      </svg>
    );
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="shrink-0 overflow-hidden rounded-full">
      <rect width="40" height="40" fill="#00afca" />
      <circle cx="20" cy="18" r="6" fill="#fec50c" />
      <path d="M11 27c3 2 15 2 18 0" stroke="#fec50c" strokeWidth="2" fill="none" />
    </svg>
  );
}

export function LanguagePicker() {
  const { lang, setLang, t } = useI18n();
  const options: { value: Lang; title: string; sub: string }[] = [
    { value: "ru", title: "Русский", sub: t("onb.ruSub") },
    { value: "kk", title: "Қазақ тілі", sub: t("onb.kkSub") },
  ];
  return (
    <div className="space-y-3" role="radiogroup">
      {options.map((o) => {
        const on = lang === o.value;
        return (
          <button type="button"
            key={o.value}
            role="radio"
            aria-checked={on}
            onClick={() => setLang(o.value)}
            className={`flex w-full items-center gap-4 rounded-3xl border-2 p-4 text-left transition ${
              on ? "border-brand bg-brand-50" : "border-line bg-white hover:border-brand-200"
            }`}
          >
            <Flag lang={o.value} />
            <span className="flex-1">
              <span className="block text-lg font-bold">{o.title}</span>
              <span className="text-sm text-muted">{o.sub}</span>
            </span>
            <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${on ? "border-brand" : "border-gray-300"}`}>
              {on && <span className="h-3 w-3 rounded-full bg-brand" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
