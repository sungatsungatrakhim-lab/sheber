"use client";

// Выбор города: строка в профиле, кнопка в каталоге + окно со списком городов Казахстана,
// «Весь Казахстан» и «Определить автоматически» (геолокация браузера)
import { useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronRight, Globe2, Languages, LocateFixed, MapPin, Search, X } from "lucide-react";
import { ListRow } from "./ui";
import { cities, findCity, nearestCity, TOP_CITIES } from "@/data/cities";
import { useCity } from "@/lib/city";
import { useI18n } from "@/lib/i18n";
import { ScrollLock } from "@/components/ScrollLock";

// Строка «Город» для профиля: город выбирается здесь, а не в шапке
export function CityRow() {
  const { t, lang } = useI18n();
  const { city } = useCity();
  const [open, setOpen] = useState(false);
  const label = city === "all" ? t("city.all") : (findCity(city)?.[lang] ?? "");
  return (
    <>
      <ListRow
        icon={<MapPin size={20} />}
        title={t("prof.city")}
        onClick={() => setOpen(true)}
        right={
          <span className="flex max-w-[45%] shrink-0 items-center gap-1 text-sm font-semibold text-brand-dark">
            <span className="truncate">{label}</span>
            <ChevronRight size={18} className="shrink-0 text-muted" />
          </span>
        }
      />
      {open && createPortal(<CityDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

// Компактная кнопка города для каталога: видно, в каком городе ищем
export function CityChip() {
  const { t, lang } = useI18n();
  const { city } = useCity();
  const [open, setOpen] = useState(false);
  const label = city === "all" ? t("city.all") : (findCity(city)?.[lang] ?? "");
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex max-w-full items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-dark"
        aria-label={t("city.choose")}
      >
        <MapPin size={15} className="shrink-0" aria-hidden="true" />
        <span className="truncate">{label}</span>
        <ChevronDown size={14} className="shrink-0" aria-hidden="true" />
      </button>
      {open && createPortal(<CityDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

// Строка «Язык» для профиля: РУС / ҚАЗ
export function LangRow() {
  const { t, lang, setLang } = useI18n();
  return (
    <ListRow
      icon={<Languages size={20} />}
      title={t("prof.language")}
      right={
        <div className="flex shrink-0 rounded-full bg-brand-50 p-0.5" role="group" aria-label="Язык / Тіл">
          {(["ru", "kk"] as const).map((l) => (
            <button
              type="button"
              key={l}
              onClick={() => setLang(l)}
              aria-pressed={lang === l}
              className={`h-8 rounded-full px-3 text-xs font-bold transition ${lang === l ? "bg-brand text-white shadow-sm" : "text-brand-dark"}`}
            >
              {l === "ru" ? "РУС" : "ҚАЗ"}
            </button>
          ))}
        </div>
      }
    />
  );
}

function CityDialog({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n();
  const { city, setCity } = useCity();
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [locating, setLocating] = useState(false);

  const pick = (key: string) => {
    setCity(key);
    onClose();
  };

  const locate = () => {
    setNote("");
    if (!navigator.geolocation) return setNote(t("city.geoNo"));
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const c = nearestCity(pos.coords.latitude, pos.coords.longitude);
        if (c) pick(c.key);
        else setNote(t("city.geoFar"));
      },
      () => {
        setLocating(false);
        setNote(t("city.geoDenied"));
      },
      { timeout: 10000, maximumAge: 600000 },
    );
  };

  const list = cities
    .filter((c) => !q || c.ru.toLowerCase().includes(q.toLowerCase()) || c.kk.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a[lang].localeCompare(b[lang], lang === "kk" ? "kk" : "ru"));

  const row = (id: string, label: string, icon?: React.ReactNode, key = id) => (
    <button
      key={id}
      type="button"
      onClick={() => pick(key)}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-brand-50 ${city === key ? "bg-brand-50 font-bold text-brand-dark" : ""}`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="fixed inset-0 overscroll-contain z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <ScrollLock />
      <div role="dialog" aria-modal="true" aria-label={t("city.choose")} className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-white p-4 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t("city.choose")}</h2>
          <button type="button" onClick={onClose} aria-label="×" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-brand-50">
            <X size={22} />
          </button>
        </div>
        <button type="button" onClick={locate} disabled={locating} className="mb-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand font-bold text-brand hover:bg-brand-50 disabled:opacity-60">
          <LocateFixed size={18} /> {locating ? t("city.locating") : t("city.locate")}
        </button>
        {note && <p className="mb-2 rounded-xl bg-amber-50 p-2 text-sm text-amber-900">{note}</p>}
        <label className="relative mb-2 block">
          <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("city.search")} className="h-11 w-full rounded-xl border border-line pr-3 pl-9" />
        </label>
        <div className="-mx-1 overflow-y-auto px-1">
          {!q && row("all", t("city.all"), <Globe2 size={18} className="text-brand" />)}
          {/* без поиска сверху три крупнейших города, ниже — все по алфавиту */}
          {!q && TOP_CITIES.map((k) => row(`top-${k}`, findCity(k)?.[lang] ?? "", undefined, k))}
          {!q && <div className="mx-3 my-1 border-t border-line" />}
          {list.map((c) => row(c.key, c[lang]))}
          {list.length === 0 && <p className="p-3 text-center text-sm text-muted">{t("city.notFound")}</p>}
        </div>
      </div>
    </div>
  );
}
