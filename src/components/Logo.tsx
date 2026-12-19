"use client";

// Логотип «Istap»: домик с гаечным ключом и молотком (как в утверждённом дизайне).
// Название и картинку логотипа можно заменить в админке (Конструктор → Бренд).
import { useSiteConfig } from "@/lib/siteConfig";
import { useI18n } from "@/lib/i18n";

export function LogoMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <path d="M6 22 24 7l18 15" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11 19v20a2 2 0 0 0 2 2h22a2 2 0 0 0 2-2V19" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m17 35 13-13M29.5 18.5a3.5 3.5 0 1 0 4.9 4.9l-2.1-.7-2.1-2.1-.7-2.1Z" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m31 35-13-13m-1.5-1.5 3-3 3 3-3 3-3-3Z" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  const { brand } = useSiteConfig();
  const { lang } = useI18n();
  const name = (lang === "kk" ? brand.name_kk : brand.name_ru) || "Istap";
  return (
    <span className={`inline-flex items-center gap-2 text-brand ${className}`}>
      {brand.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={brand.logo_url} alt="" className="h-[30px] w-auto max-w-[120px] object-contain" />
      ) : (
        <LogoMark size={30} />
      )}
      {/* leading-none + выравнивание: центр надписи совпадает с центром значка */}
      <span className="-translate-y-[1.5px] text-xl font-extrabold leading-none tracking-tight text-ink">{name}</span>
    </span>
  );
}
