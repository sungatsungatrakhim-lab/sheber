"use client";

// Центр помощи: поиск, вопросы по ролям (заказчикам, мастерам, компаниям) и кнопка «Написать в поддержку».
// Открывается и без входа (/help), и из профиля (/profile/support).

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, LifeBuoy, MessageCircle, Search } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { BackHeader, Button, Card, Segmented, inputCls } from "@/components/ui";
import { SupportButton } from "@/components/SupportButton";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { loadHelp, type HelpArticle, type HelpAudience } from "@/lib/help";
import { useSiteConfig } from "@/lib/siteConfig";
import { SkeletonRows } from "@/components/Skeletons";

type TabValue = Exclude<HelpAudience, "all">;

export function HelpCenter({ fallback = "/" }: { fallback?: string }) {
  const { t, lang } = useI18n();
  const { role, ready } = useStore();
  const [list, setList] = useState<HelpArticle[] | null>(null);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<TabValue>("customer");
  const { feature } = useSiteConfig();
  const faq = feature("help_center"); // модуль выключен — остаётся только чат поддержки

  useEffect(() => {
    loadHelp().then(setList);
  }, []);
  useEffect(() => {
    // по умолчанию открываем вопросы для своей роли
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (ready && (role === "master" || role === "company")) setTab(role);
  }, [ready, role]);

  const q = (a: HelpArticle) => (lang === "kk" && a.question_kk ? a.question_kk : a.question_ru);
  const ans = (a: HelpArticle) => (lang === "kk" && a.answer_kk ? a.answer_kk : a.answer_ru);

  const shown = useMemo(() => {
    if (!list) return [];
    const needle = query.trim().toLowerCase().replace(/ё/g, "е");
    if (needle) {
      // при поиске показываем совпадения из всех разделов
      return list.filter((a) => `${q(a)} ${ans(a)}`.toLowerCase().replace(/ё/g, "е").includes(needle));
    }
    return list.filter((a) => a.audience === tab || a.audience === "all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, query, tab, lang]);

  return (
    <AppShell header={false}>
      <BackHeader title={t("help.title")} fallback={fallback} />
      <Page className="max-w-2xl space-y-4 pt-4">
        {faq && (
        <>
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input className={`${inputCls} pl-11`} placeholder={t("help.search")} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {!query && (
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "customer", label: t("help.customer") },
              { value: "master", label: t("help.master") },
              { value: "company", label: t("help.company") },
            ]}
          />
        )}

        {!list && <SkeletonRows />}
        {list && shown.length === 0 && (
          <Card className="p-5 text-center text-sm text-muted">
            <LifeBuoy size={36} className="mx-auto mb-2 text-brand" />
            {t("help.nothing")}
          </Card>
        )}
        {shown.length > 0 && (
          <Card className="divide-y divide-line overflow-hidden">
            {shown.map((a) => (
              <details key={a.id} className="group px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                  {q(a)}
                  <ChevronRight size={18} className="shrink-0 text-muted transition group-open:rotate-90" />
                </summary>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">{ans(a)}</p>
              </details>
            ))}
          </Card>
        )}
        </>
        )}

        <Card className="space-y-3 p-5 text-center">
          <MessageCircle size={36} className="mx-auto text-brand" />
          <p className="font-bold">{t("help.notFound")}</p>
          <p className="text-sm text-muted">{t("support.sub")}</p>
          {role === "guest" ? (
            <Button href="/login" className="w-full">
              {t("common.login")}
            </Button>
          ) : (
            <SupportButton className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark">
              <MessageCircle size={20} /> {t("support.write")}
            </SupportButton>
          )}
        </Card>
      </Page>
    </AppShell>
  );
}
