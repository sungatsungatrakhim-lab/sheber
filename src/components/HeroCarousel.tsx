"use client";

// Верхний баннер главной: первый слайд — приветствие, дальше баннеры из админки.
// Баннер можно показывать только на телефоне или только на компьютере. Листается сам каждые 6 секунд.
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSiteConfig, type Banner } from "@/lib/siteConfig";
import { useI18n } from "@/lib/i18n";

function useIsDesktop() {
  const [desk, setDesk] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 640px)");
    const on = () => setDesk(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return desk;
}

export function HeroCarousel({ title, sub, art }: { title: string; sub: string; art: ReactNode }) {
  const { banners } = useSiteConfig();
  const { lang } = useI18n();
  const desktop = useIsDesktop();
  const list = banners.filter((b) => b.on && b.image && (desktop ? b.desktop : b.mobile));
  const total = list.length + 1;
  const [i, setI] = useState(0);
  const cur = i % total;

  useEffect(() => {
    if (total < 2) return;
    const id = setInterval(() => setI((x) => x + 1), 6000);
    return () => clearInterval(id);
  }, [total]);

  const bannerTitle = (b: Banner) => (lang === "kk" ? b.title_kk || b.title_ru : b.title_ru);

  const slide =
    cur === 0 ? (
      <section className="relative h-full overflow-hidden rounded-3xl bg-gradient-to-br from-brand-100 via-brand-50 to-white p-5 sm:p-8">
        <div className="relative z-10 max-w-[64%] sm:max-w-[60%]">
          <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-muted sm:text-base">{sub}</p>
        </div>
        <div className="absolute right-4 top-1/2 flex h-24 w-24 -translate-y-1/2 items-center justify-center rounded-[1.75rem] bg-brand text-white shadow-xl shadow-brand/30 sm:right-8 sm:h-32 sm:w-32">
          {art}
        </div>
      </section>
    ) : (
      (() => {
        const b = list[cur - 1];
        const inner = (
          <section className="relative h-full overflow-hidden rounded-3xl bg-brand-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.image} alt={bannerTitle(b)} className="absolute inset-0 h-full w-full object-cover" />
            {bannerTitle(b) && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-5 pt-10">
                <p className="text-xl font-extrabold text-white sm:text-2xl">{bannerTitle(b)}</p>
              </div>
            )}
          </section>
        );
        return b.link ? (
          <Link href={b.link} className="block h-full">
            {inner}
          </Link>
        ) : (
          inner
        );
      })()
    );

  return (
    <div>
      <div className="grid min-h-44 sm:min-h-56">{slide}</div>
      {total > 1 && (
        <div className="mt-2 flex justify-center gap-1.5">
          {Array.from({ length: total }, (_, k) => (
            <button
              type="button"
              key={k}
              aria-label={`${k + 1}`}
              onClick={() => setI(k)}
              className={`h-2 rounded-full transition-all ${k === cur ? "w-5 bg-brand" : "w-2 bg-brand-200"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
