// Центр помощи: вопросы и ответы хранятся в базе (таблица help_articles),
// администратор добавляет и правит их в админке на вкладке «Помощь».

import { supabase } from "@/lib/supabase";

export type HelpAudience = "all" | "customer" | "master" | "company";

export interface HelpArticle {
  id: number;
  audience: HelpAudience;
  question_ru: string;
  question_kk: string;
  answer_ru: string;
  answer_kk: string;
  sort: number;
  published: boolean;
}

export const HELP_AUDIENCES: HelpAudience[] = ["all", "customer", "master", "company"];

export async function loadHelp(): Promise<HelpArticle[]> {
  const { data } = await supabase.from("help_articles").select("*").order("sort").order("id");
  return (data as HelpArticle[]) ?? [];
}
