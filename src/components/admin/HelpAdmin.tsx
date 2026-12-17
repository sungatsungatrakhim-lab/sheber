"use client";

// Админка → «Помощь»: добавление, правка, скрытие и удаление вопросов центра помощи.
// Права проверяет сама база: менять таблицу help_articles может только администратор.

import { useCallback, useEffect, useState } from "react";
import { EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Card, Toggle, inputCls } from "@/components/ui";
import { useI18n, type DictKey } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { HELP_AUDIENCES, loadHelp, type HelpArticle, type HelpAudience } from "@/lib/help";
import { SkeletonRows } from "@/components/Skeletons";

type Draft = Omit<HelpArticle, "id"> & { id?: number };

const empty: Draft = { audience: "all", question_ru: "", question_kk: "", answer_ru: "", answer_kk: "", sort: 100, published: true };

export function HelpAdmin() {
  const { t } = useI18n();
  const [list, setList] = useState<HelpArticle[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => setList(await loadHelp()), []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const audienceLabel = (a: HelpAudience) => t(`help.${a}` as DictKey);

  const save = async () => {
    if (!draft) return;
    if (draft.question_ru.trim().length < 3 || draft.answer_ru.trim().length < 3) return setError(t("auth.errFill"));
    setBusy(true);
    setError("");
    const row = {
      audience: draft.audience,
      question_ru: draft.question_ru.trim(),
      question_kk: draft.question_kk.trim(),
      answer_ru: draft.answer_ru.trim(),
      answer_kk: draft.answer_kk.trim(),
      sort: Number(draft.sort) || 100,
      published: draft.published,
    };
    const { error: err } = draft.id
      ? await supabase.from("help_articles").update(row).eq("id", draft.id)
      : await supabase.from("help_articles").insert(row);
    setBusy(false);
    if (err) return setError(t("deal.errGeneric"));
    setDraft(null);
    load();
  };

  const remove = async (id: number) => {
    if (!window.confirm(t("adm.helpDelete"))) return;
    await supabase.from("help_articles").delete().eq("id", id);
    load();
  };

  if (!list) return <SkeletonRows />;

  if (draft)
    return (
      <Card className="space-y-3 p-4">
        <label className="block text-sm font-semibold">
          {t("adm.helpAudience")}
          <select className={`${inputCls} mt-1`} value={draft.audience} onChange={(e) => setDraft({ ...draft, audience: e.target.value as HelpAudience })}>
            {HELP_AUDIENCES.map((a) => (
              <option key={a} value={a}>
                {audienceLabel(a)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          {t("adm.helpQRu")}
          <input className={`${inputCls} mt-1`} maxLength={200} value={draft.question_ru} onChange={(e) => setDraft({ ...draft, question_ru: e.target.value })} />
        </label>
        <label className="block text-sm font-semibold">
          {t("adm.helpARu")}
          <textarea className={`${inputCls} mt-1 h-28 resize-y py-3`} maxLength={3000} value={draft.answer_ru} onChange={(e) => setDraft({ ...draft, answer_ru: e.target.value })} />
        </label>
        <label className="block text-sm font-semibold">
          {t("adm.helpQKk")}
          <input className={`${inputCls} mt-1`} maxLength={200} value={draft.question_kk} onChange={(e) => setDraft({ ...draft, question_kk: e.target.value })} />
        </label>
        <label className="block text-sm font-semibold">
          {t("adm.helpAKk")}
          <textarea className={`${inputCls} mt-1 h-28 resize-y py-3`} maxLength={3000} value={draft.answer_kk} onChange={(e) => setDraft({ ...draft, answer_kk: e.target.value })} />
        </label>
        <label className="block text-sm font-semibold">
          {t("adm.helpSort")}
          <input className={`${inputCls} mt-1`} inputMode="numeric" value={draft.sort} onChange={(e) => setDraft({ ...draft, sort: Number(e.target.value.replace(/\D/g, "").slice(0, 4)) })} />
        </label>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">{t("adm.helpPublished")}</span>
          <Toggle label={t("adm.helpPublished")} checked={draft.published} onChange={(v) => setDraft({ ...draft, published: v })} />
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => setDraft(null)}>
            {t("common.cancel")}
          </Button>
          <Button disabled={busy} onClick={save}>
            {t("common.save")}
          </Button>
        </div>
      </Card>
    );

  return (
    <div className="space-y-3">
      <p className="rounded-2xl bg-brand-50 p-3 text-sm text-brand-dark">{t("adm.helpHint")}</p>
      <Button className="w-full" onClick={() => setDraft({ ...empty })}>
        <Plus size={18} /> {t("adm.helpAdd")}
      </Button>
      {HELP_AUDIENCES.map((aud) => {
        const items = list.filter((a) => a.audience === aud);
        if (!items.length) return null;
        return (
          <section key={aud} className="space-y-2">
            <h3 className="pt-2 font-bold">{audienceLabel(aud)}</h3>
            {items.map((a) => (
              <Card key={a.id} className={`flex items-start gap-3 p-3 ${a.published ? "" : "opacity-60"}`}>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {!a.published && <EyeOff size={14} className="mr-1 inline text-muted" aria-label={t("adm.helpHidden")} />}
                    {a.question_ru}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted">{a.answer_ru}</p>
                </div>
                <button type="button" aria-label={t("prof.editBtn")} onClick={() => setDraft({ ...a })} className="rounded-xl p-2 text-brand-dark hover:bg-brand-50">
                  <Pencil size={18} />
                </button>
                <button type="button" aria-label={t("prof.delete")} onClick={() => remove(a.id)} className="rounded-xl p-2 text-danger hover:bg-red-50">
                  <Trash2 size={18} />
                </button>
              </Card>
            ))}
          </section>
        );
      })}
    </div>
  );
}
