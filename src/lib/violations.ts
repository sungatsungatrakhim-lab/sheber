// Виды нарушений и санкции — по таблице из ТЗ (лестница считается на сервере: sanction_for)
export const VIOLATION_KINDS = ["no_show", "rude", "spam", "fake_reviews", "fraud", "fake_docs"] as const;
export type ViolationKind = (typeof VIOLATION_KINDS)[number];
export type Sanction = "warning" | "7d" | "14d" | "30d" | "permanent";

// для подсказки админу: что будет за 1-е, 2-е, 3-е нарушение
export const LADDER: Record<ViolationKind, Sanction[]> = {
  no_show: ["warning", "7d", "30d"],
  rude: ["warning", "7d", "14d"],
  spam: ["warning", "7d", "30d"],
  fake_reviews: ["7d", "30d", "permanent"],
  fraud: ["permanent"],
  fake_docs: ["permanent"],
};
