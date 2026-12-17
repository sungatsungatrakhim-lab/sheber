"use client";

// Отзывы на странице мастера и услуги: переключатель «Все» / «Отрицательные» (1–2 звезды)

import { useState } from "react";
import { Star } from "lucide-react";
import { Card, Segmented } from "./ui";
import { useI18n } from "@/lib/i18n";
import type { Review } from "@/data/mock";

export function ReviewsSection({ list, total }: { list: Review[]; total: number }) {
  const { t, tr } = useI18n();
  const [only, setOnly] = useState<"all" | "neg">("all");
  if (list.length === 0) return null;
  const negative = list.filter((r) => r.rating <= 2);
  const shown = only === "neg" ? negative : list;
  return (
    <section>
      <h2 className="mb-2 font-bold">
        {t("card.reviewsTitle")} · {total}
      </h2>
      <Segmented
        value={only}
        onChange={(v) => setOnly(v as "all" | "neg")}
        options={[
          { value: "all", label: `${t("rev.all")} · ${list.length}` },
          { value: "neg", label: `${t("rev.negative")} · ${negative.length}` },
        ]}
      />
      <div className="mt-3 space-y-2">
        {shown.map((r) => (
          <Card key={r.id} className="p-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold">{r.author}</span>
              <span className="flex gap-0.5" aria-label={`${r.rating}/5`}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} size={14} className={i < r.rating ? "fill-amber-400 text-amber-400" : "text-gray-300"} />
                ))}
              </span>
            </div>
            <p className="mt-1 text-sm">{tr(r.text)}</p>
            <p className="mt-1 text-xs text-muted">{r.date}</p>
          </Card>
        ))}
        {shown.length === 0 && <p className="rounded-2xl bg-white p-4 text-center text-sm text-muted">{t("rev.noNegative")}</p>}
      </div>
    </section>
  );
}
