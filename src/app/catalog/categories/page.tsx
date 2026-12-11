"use client";

// Все категории и подкатегории каталога (18 и 270)

import Link from "next/link";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { BackHeader } from "@/components/ui";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useI18n } from "@/lib/i18n";
import { allSubcategories, categories } from "@/data/catalog";

export default function CategoriesPage() {
  const { t, tr } = useI18n();
  const [open, setOpen] = useState<string | null>(categories[0].id);

  return (
    <AppShell header={false}>
      <BackHeader title={t("cat.allCategories")} fallback="/catalog" />
      <Page className="pt-4">
        <p className="mb-4 text-sm text-muted">
          {categories.length} {t("cat.categoriesWord")} · {allSubcategories.length} {t("cat.subsWord")}
        </p>
        <div className="grid gap-3 md:grid-cols-2 md:items-start">
          {categories.map((c) => {
            const isOpen = open === c.id;
            return (
              <div key={c.id} className="overflow-hidden rounded-3xl border border-line bg-white">
                <button type="button"
                  onClick={() => setOpen(isOpen ? null : c.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center gap-3 p-4 text-left hover:bg-brand-50/60"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
                    <CategoryIcon name={c.icon} />
                  </span>
                  <span className="flex-1">
                    <span className="block font-bold">{tr(c.name)}</span>
                    <span className="text-sm text-muted">
                      {c.subs.length} {t("cat.services145")}
                    </span>
                  </span>
                  <ChevronDown size={20} className={`text-muted transition ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <ul className="border-t border-line">
                    {c.subs.map((s) => (
                      <li key={s.id}>
                        <Link href={`/catalog?category=${c.id}&sub=${s.id}`} className="block px-5 py-3 text-sm hover:bg-brand-50">
                          {tr(s.name)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </Page>
    </AppShell>
  );
}
