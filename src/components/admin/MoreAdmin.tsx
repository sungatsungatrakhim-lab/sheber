"use client";

// Разделы админки по макету и ТЗ v3: Поддержка (общая очередь обращений), Заказы,
// Каталог (редактор категорий), Рассылки и тексты уведомлений.
// Права проверяет сервер: support, orders, catalog, notify.

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Folder, Headphones, MoreHorizontal, Pencil, Megaphone, Plus, Send, ShoppingBag, Trash2, X } from "lucide-react";
import { Button, Card, Segmented, inputCls } from "@/components/ui";
import { SkeletonRows } from "@/components/Skeletons";
import { CategoryIcon, ICON_NAMES } from "@/components/CategoryIcon";
import { baseText, useI18n, type DictKey } from "@/lib/i18n";
import { supabase, formatPhone } from "@/lib/supabase";
import { formatTenge } from "@/lib/settings";
import { cities, findCity } from "@/data/cities";
import { adminCatalog, applyCatalogOverrides, findSub, type CatalogOverrides } from "@/data/catalog";
import { useSiteConfig } from "@/lib/siteConfig";
import { ScrollLock } from "@/components/ScrollLock";
import { useData } from "@/lib/data";
import { Badge, BigButton, EmptyNote, H1, Pills, SearchBar, Table, useL } from "@/components/admin/AdminV2";

const dt = (iso: string) => new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="rounded-3xl bg-white p-8 text-center text-muted">
      <div className="mx-auto mb-2 flex justify-center">{icon}</div>
      {text}
    </div>
  );
}

/* ---------- Поддержка ---------- */

type Ticket = {
  id: string;
  client_id: string;
  client_name: string;
  client_phone: string | null;
  status: "new" | "open" | "closed";
  assignee_name: string | null;
  last_text: string | null;
  last_from_client: boolean;
  last_at: string;
  unread: number;
};

export function SupportAdmin() {
  const { t } = useI18n();
  const [filter, setFilter] = useState<"active" | "new" | "open" | "closed">("active");
  const [list, setList] = useState<Ticket[] | null>(null);
  const [open, setOpen] = useState<Ticket | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("support_list", { p_status: filter });
    setList((data as Ticket[]) ?? []);
  }, [filter]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [load]);

  const label = { new: t("sup.stNew"), open: t("sup.open"), closed: t("sup.stClosed") };
  const color = { new: "bg-amber-100 text-amber-800", open: "bg-brand-50 text-brand-dark", closed: "bg-gray-100 text-muted" };

  if (open) return <SupportThread ticket={open} onBack={() => { setOpen(null); load(); }} />;

  return (
    <div className="space-y-3">
      <H1>{t("adm.tabSupport")}</H1>
      <Pills
        value={filter}
        onChange={setFilter}
        options={[
          { value: "active", label: t("sup.active") },
          { value: "new", label: t("sup.new") },
          { value: "open", label: t("sup.open") },
          { value: "closed", label: t("sup.closed") },
        ]}
      />
      {!list && <SkeletonRows />}
      {list?.length === 0 && <Empty icon={<Headphones size={40} />} text={t("sup.empty")} />}
      {list?.map((x) => (
        <button key={x.id} type="button" onClick={() => setOpen(x)} className="block w-full text-left">
          <Card className="space-y-1 p-4 hover:border-brand">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-bold">{x.client_name}</span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${color[x.status]}`}>{label[x.status]}</span>
            </div>
            <p className="line-clamp-2 text-sm text-muted">
              {!x.last_from_client && <b>{t("sup.you")}: </b>}
              {x.last_text ?? "—"}
            </p>
            <div className="flex items-center justify-between text-xs text-muted">
              <span>
                {dt(x.last_at)}
                {x.assignee_name && ` · ${t("sup.assignee")}: ${x.assignee_name}`}
              </span>
              {x.unread > 0 && <span className="rounded-full bg-danger px-2 font-bold text-white">{x.unread}</span>}
            </div>
          </Card>
        </button>
      ))}
    </div>
  );
}

function SupportThread({ ticket, onBack }: { ticket: Ticket; onBack: () => void }) {
  const { t } = useI18n();
  const [msgs, setMsgs] = useState<{ id: string; from_client: boolean; text: string; created_at: string }[] | null>(null);
  const [text, setText] = useState("");
  const [status, setStatus] = useState(ticket.status);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("support_messages", { p_chat: ticket.id });
    setMsgs((data as typeof msgs) ?? []);
  }, [ticket.id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs?.length]);

  const send = async () => {
    setBusy(true);
    setErr("");
    const { error } = await supabase.rpc("support_reply", { p_chat: ticket.id, p_text: text });
    setBusy(false);
    if (error) return setErr(t("deal.errGeneric"));
    setText("");
    setStatus("open");
    load();
  };
  const setSt = async (s: Ticket["status"]) => {
    setBusy(true);
    const { error } = await supabase.rpc("support_set_status", { p_chat: ticket.id, p_status: s });
    setBusy(false);
    if (!error) setStatus(s);
  };

  return (
    <div className="space-y-3">
      <button type="button" onClick={onBack} className="text-sm font-semibold text-brand-dark">
        ← {t("sup.back")}
      </button>
      <Card className="p-4">
        <div className="font-bold">{ticket.client_name}</div>
        <div className="text-sm text-muted">{ticket.client_phone ? formatPhone(ticket.client_phone) : "—"}</div>
      </Card>
      <Card className="max-h-[55vh] space-y-2 overflow-y-auto overscroll-contain p-3">
        {!msgs && <SkeletonRows />}
        {msgs?.map((m) => (
          <div key={m.id} className={`flex ${m.from_client ? "justify-start" : "justify-end"}`}>
            <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${m.from_client ? "bg-gray-100" : "bg-brand text-white"}`}>
              {m.text}
              <div className={`mt-0.5 text-[11px] ${m.from_client ? "text-muted" : "text-white/75"}`}>{dt(m.created_at)}</div>
            </div>
          </div>
        ))}
        <div ref={end} />
      </Card>
      <textarea className={`${inputCls} h-24 resize-y py-3`} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("sup.replyPh")} />
      {err && <p className="text-sm text-danger">{err}</p>}
      <Button className="w-full" disabled={busy || !text.trim()} onClick={send}>
        <Send size={16} /> {t("sup.reply")}
      </Button>
      <div className="grid grid-cols-2 gap-2">
        {status !== "closed" ? (
          <Button variant="outline" size="md" disabled={busy} onClick={() => setSt("closed")}>
            {t("sup.close")}
          </Button>
        ) : (
          <Button variant="outline" size="md" disabled={busy} onClick={() => setSt("open")}>
            {t("sup.reopen")}
          </Button>
        )}
        <Button variant="outline" size="md" href={`/pros/${ticket.client_id}`}>
          {t("sup.profile")}
        </Button>
      </div>
    </div>
  );
}

/* ---------- Заказы ---------- */

type AdminOrder = {
  id: string;
  title: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string | null;
  city: string | null;
  sub_id: string;
  status: "approved" | "pending" | "rejected" | "in_work" | "closed";
  responses: number;
  created_at: string;
  active_until: string | null;
  budget_from: number | null;
  budget_to: number | null;
  reject_reason: string | null;
};

export function OrdersAdmin() {
  const { t, tr } = useI18n();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "approved" | "pending" | "in_work" | "closed">("all");
  const [list, setList] = useState<AdminOrder[] | null>(null);
  const [act, setAct] = useState<{ order: AdminOrder; del: boolean } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("admin_orders", { p_search: q.trim(), p_status: status });
    setList((data as AdminOrder[]) ?? []);
  }, [q, status]);
  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const label: Record<AdminOrder["status"], string> = {
    approved: t("ord.active"),
    pending: t("ord.pending"),
    rejected: t("ord.rejected"),
    in_work: t("ord.inWork"),
    closed: t("ord.closed"),
  };
  const color: Record<AdminOrder["status"], string> = {
    approved: "bg-brand-50 text-brand-dark",
    pending: "bg-amber-100 text-amber-800",
    rejected: "bg-red-100 text-red-700",
    in_work: "bg-blue-50 text-blue-700",
    closed: "bg-gray-100 text-muted",
  };
  const budget = (o: AdminOrder) =>
    o.budget_from || o.budget_to ? [o.budget_from, o.budget_to].filter(Boolean).map((n) => formatTenge(n!)).join(" – ") : t("ord.negotiable");

  return (
    <div className="space-y-3">
      <H1>{t("adm.tabOrders")}</H1>
      <Pills
        value={status}
        onChange={setStatus}
        options={[
          { value: "all", label: t("ord.all") },
          { value: "approved", label: t("ord.active") },
          { value: "pending", label: t("ord.pending") },
          { value: "in_work", label: t("ord.inWork") },
          { value: "closed", label: t("ord.closed") },
        ]}
      />
      <SearchBar value={q} onChange={setQ} placeholder={t("ord.searchPh")} />
      {!list && <SkeletonRows />}
      {list?.length === 0 && <Empty icon={<ShoppingBag size={40} />} text={t("deal.empty")} />}
      {list?.map((o) => {
        const sub = findSub(o.sub_id);
        return (
          <Card key={o.id} className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <a href={`/orders/${o.id}`} className="min-w-0 font-bold hover:text-brand">
                {o.title}
              </a>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${color[o.status]}`}>{label[o.status]}</span>
            </div>
            <div className="text-sm text-muted">
              {sub ? tr(sub.sub.name) : "—"} · {findCity(o.city ?? undefined)?.ru ?? "—"} · {budget(o)}
            </div>
            <div className="text-xs text-muted">
              {o.customer_name} · {o.customer_phone ? formatPhone(o.customer_phone) : "—"} · {dt(o.created_at)} · {t("ord.responses")}: {o.responses}
            </div>
            {o.status !== "closed" && (
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" variant="outline" onClick={() => setAct({ order: o, del: false })}>
                  <X size={15} /> {t("ord.close")}
                </Button>
                <Button size="sm" variant="danger" onClick={() => setAct({ order: o, del: true })}>
                  <Trash2 size={15} /> {t("ord.delete")}
                </Button>
              </div>
            )}
          </Card>
        );
      })}
      {act && <CloseOrderDialog {...act} onClose={() => setAct(null)} onDone={() => { setAct(null); load(); }} />}
    </div>
  );
}

function CloseOrderDialog({ order, del, onClose, onDone }: { order: AdminOrder; del: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("admin_close_order", { p_id: order.id, p_reason: reason, p_delete: del });
    setBusy(false);
    if (error) return setErr(t("deal.errGeneric"));
    onDone();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={onClose}>
      <ScrollLock />
      <div className="w-full max-w-md space-y-3 rounded-3xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
        <div className="font-bold">{del ? t("ord.deleteQ") : t("ord.closeQ")}</div>
        <p className="text-sm text-muted">«{order.title}» — {t("ord.notifyHint")}</p>
        <input className={inputCls} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("ord.reasonPh")} />
        {err && <p className="text-sm text-danger">{err}</p>}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="md" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant={del ? "danger" : "primary"} size="md" disabled={busy || reason.trim().length < 3} onClick={go}>
            {del ? t("ord.delete") : t("ord.close")}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Каталог ---------- */

const slug = () => Math.random().toString(36).slice(2, 8);

export function CatalogAdmin() {
  const { t, tr } = useI18n();
  const { catalog } = useSiteConfig();
  const [o, setO] = useState<CatalogOverrides>(() => structuredClone(catalog ?? {}));
  const [openCat, setOpenCat] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [dirty, setDirty] = useState(false);
  const [newCat, setNewCat] = useState<{ ru: string; kk: string; icon: string } | null>(null);
  const [view, setView] = useState<"cats" | "subs" | "services">("cats");
  const { services } = useData();
  const L = useL();

  // предпросмотр: применяем правки к каталогу на лету (сохраняются только по кнопке);
  // при уходе из раздела возвращаем сохранённый вариант
  const saved = useRef<CatalogOverrides>(catalog ?? {});
  useEffect(() => () => applyCatalogOverrides(saved.current), []);
  applyCatalogOverrides(o);
  const list = adminCatalog();

  const patch = (fn: (x: CatalogOverrides) => void) => {
    const next = structuredClone(o);
    fn(next);
    setO(next);
    setDirty(true);
    setMsg("");
  };
  const setName = (kind: "cats" | "subs", id: string, lang: "ru" | "kk", v: string) =>
    patch((x) => {
      const added = kind === "cats" ? x.newCats?.find((c) => c.id === id) : x.newSubs?.find((c) => c.id === id);
      if (added) added[lang] = v;
      else {
        x[kind] = x[kind] ?? {};
        x[kind]![id] = { ...x[kind]![id], [lang]: v };
      }
    });
  const toggle = (kind: "cats" | "subs", id: string, hidden: boolean) =>
    patch((x) => {
      x[kind] = x[kind] ?? {};
      x[kind]![id] = { ...x[kind]![id], hidden };
    });
  const removeAdded = (kind: "newCats" | "newSubs", id: string) =>
    patch((x) => {
      if (kind === "newCats") {
        x.newCats = (x.newCats ?? []).filter((c) => c.id !== id);
        x.newSubs = (x.newSubs ?? []).filter((s) => s.cat !== id);
      } else x.newSubs = (x.newSubs ?? []).filter((s) => s.id !== id);
    });

  const save = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("admin_set_catalog", { p_value: o });
    setBusy(false);
    if (error) return setMsg(t("deal.errGeneric"));
    saved.current = structuredClone(o);
    setDirty(false);
    setMsg(t("adm.saved"));
  };
  const reset = () => {
    setO(structuredClone(saved.current));
    setDirty(false);
    setMsg("");
  };

  const svcCount = (ids: string[]) => services.filter((x) => ids.includes(x.subId)).length;
  return (
    <div>
      <H1>{L("Каталог услуг", "Қызметтер каталогы")}</H1>
      <Pills
        value={view}
        onChange={setView}
        options={[
          { value: "cats", label: L("Категории", "Санаттар") },
          { value: "subs", label: L("Подкатегории", "Кіші санаттар") },
          { value: "services", label: L("Услуги", "Қызметтер") },
        ]}
      />
      {view === "cats" && (
        <>
          <BigButton onClick={() => setNewCat(newCat ? null : { ru: "", kk: "", icon: "wrench" })}>+ {L("Добавить категорию", "Санат қосу")}</BigButton>
          <p className="mb-2 text-sm text-muted">{t("cat.adminHint")}</p>
        </>
      )}
      {view === "cats" && newCat && (
        <Card className="mb-3 space-y-3 p-4">
          <div className="font-bold">{t("cat.addCat")}</div>
          <input className={inputCls} placeholder={t("cat.nameRu")} value={newCat.ru} onChange={(e) => setNewCat({ ...newCat, ru: e.target.value })} />
          <input className={inputCls} placeholder={t("cat.nameKk")} value={newCat.kk} onChange={(e) => setNewCat({ ...newCat, kk: e.target.value })} />
          <div className="flex flex-wrap gap-1.5">
            {ICON_NAMES.map((ic) => (
              <button
                key={ic}
                type="button"
                aria-label={ic}
                onClick={() => setNewCat({ ...newCat, icon: ic })}
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${newCat.icon === ic ? "bg-brand text-white" : "bg-brand-50 text-brand"}`}
              >
                <CategoryIcon name={ic} size={18} />
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="md" onClick={() => setNewCat(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              size="md"
              disabled={newCat.ru.trim().length < 2}
              onClick={() => {
                const id = `c${slug()}`;
                patch((x) => {
                  x.newCats = [...(x.newCats ?? []), { id, icon: newCat.icon, ru: newCat.ru.trim(), kk: newCat.kk.trim() }];
                  x.newSubs = [...(x.newSubs ?? []), { id: `${id}-1`, cat: id, ru: newCat.ru.trim(), kk: newCat.kk.trim() }];
                });
                setNewCat(null);
                setOpenCat(id);
              }}
            >
              {t("cat.add")}
            </Button>
          </div>
        </Card>
      )}
      {view === "cats" &&
        list.map((c) => {
          const isOpen = openCat === c.id;
          return (
            <div key={c.id} className={`border-b border-line ${c.hidden ? "opacity-60" : ""}`}>
              <div className="flex items-center gap-3 py-3.5">
                <Folder size={22} className="shrink-0 fill-amber-300 text-amber-500" />
                <span className="min-w-0 flex-1 truncate text-[17px]">
                  {tr(c.name)}
                  {c.hidden && <span className="ml-2 text-sm text-muted">· {t("cat.hidden")}</span>}
                </span>
                <span className="shrink-0 text-[15px] text-muted">
                  ({svcCount(c.subs.map((x) => x.id))} {L("услуг", "қызмет")})
                </span>
                <button type="button" aria-label={L("Изменить", "Өңдеу")} onClick={() => setOpenCat(isOpen ? null : c.id)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-gray-100">
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  aria-label={c.added ? t("cat.remove") : c.hidden ? t("cat.show") : t("cat.hide")}
                  title={c.added ? t("cat.remove") : c.hidden ? t("cat.show") : t("cat.hide")}
                  onClick={() => (c.added ? removeAdded("newCats", c.id) : toggle("cats", c.id, !c.hidden))}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-gray-100"
                >
                  {c.added ? <Trash2 size={16} /> : c.hidden ? <EyeOff size={16} /> : <MoreHorizontal size={18} />}
                </button>
              </div>
            {isOpen && (
              <div className="mb-3 space-y-3 rounded-2xl border border-line p-4">
                <div className="grid gap-2 sm:grid-cols-2">
                  <input className={inputCls} value={c.name.ru} onChange={(e) => setName("cats", c.id, "ru", e.target.value)} aria-label="RU" />
                  <input className={inputCls} value={c.name.kk} onChange={(e) => setName("cats", c.id, "kk", e.target.value)} aria-label="KK" />
                </div>
                <div className="flex gap-2">
                  {c.added ? (
                    <Button size="sm" variant="danger" onClick={() => removeAdded("newCats", c.id)}>
                      <Trash2 size={15} /> {t("cat.remove")}
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => toggle("cats", c.id, !c.hidden)}>
                      {c.hidden ? <Eye size={15} /> : <EyeOff size={15} />} {c.hidden ? t("cat.show") : t("cat.hide")}
                    </Button>
                  )}
                </div>
                <div className="divide-y divide-line rounded-2xl border border-line">
                  {c.subs.map((s) => (
                    <div key={s.id} className={`space-y-1.5 p-2.5 ${s.hidden ? "opacity-50" : ""}`}>
                      <div className="flex items-center gap-2">
                        <input className={`${inputCls} h-10 text-sm`} value={s.name.ru} onChange={(e) => setName("subs", s.id, "ru", e.target.value)} aria-label="RU" />
                        {s.added ? (
                          <button type="button" aria-label={t("cat.remove")} onClick={() => removeAdded("newSubs", s.id)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-danger hover:bg-red-50">
                            <Trash2 size={17} />
                          </button>
                        ) : (
                          <button type="button" aria-label={s.hidden ? t("cat.show") : t("cat.hide")} onClick={() => toggle("subs", s.id, !s.hidden)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-gray-100">
                            {s.hidden ? <EyeOff size={17} /> : <Eye size={17} />}
                          </button>
                        )}
                      </div>
                      <input className={`${inputCls} h-10 text-sm`} value={s.name.kk} onChange={(e) => setName("subs", s.id, "kk", e.target.value)} aria-label="KK" />
                    </div>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    patch((x) => {
                      x.newSubs = [...(x.newSubs ?? []), { id: `${c.id}-x${slug()}`, cat: c.id, ru: t("cat.newSub"), kk: "" }];
                    })
                  }
                >
                  <Plus size={15} /> {t("cat.addSub")}
                </Button>
              </div>
            )}
            </div>
          );
        })}
      {view === "subs" &&
        list.flatMap((c) =>
          c.subs.map((x) => (
            <div key={x.id} className={`flex items-center gap-3 border-b border-line py-3 ${x.hidden || c.hidden ? "opacity-50" : ""}`}>
              <Folder size={20} className="shrink-0 text-amber-500" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px]">{tr(x.name)}</span>
                <span className="block truncate text-sm text-muted">{tr(c.name)}</span>
              </span>
              <span className="shrink-0 text-[15px] text-muted">({svcCount([x.id])} {L("услуг", "қызмет")})</span>
              <button type="button" aria-label={L("Изменить", "Өңдеу")} onClick={() => { setView("cats"); setOpenCat(c.id); }} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-gray-100">
                <Pencil size={16} />
              </button>
            </div>
          )),
        )}
      {view === "services" &&
        (services.length === 0 ? (
          <EmptyNote>{L("Услуг пока нет", "Әзірге қызмет жоқ")}</EmptyNote>
        ) : (
          <Table head={[L("Услуга", "Қызмет"), L("Подкатегория", "Кіші санат"), L("Статус", "Мәртебесі")]}>
            {services.map((x) => {
              const f = findSub(x.subId);
              return (
                <tr key={x.id}>
                  <td className="py-3 pr-3">
                    <a href={`/services/${x.id}`} className="hover:text-brand">{tr(x.title)}</a>
                  </td>
                  <td className="py-3 pr-3 text-sm text-muted">{f ? tr(f.sub.name) : x.subId}</td>
                  <td className="py-3">
                    <Badge tone={x.status === "approved" ? "green" : x.status === "pending" ? "amber" : "red"}>
                      {x.status === "approved" ? L("Опубликована", "Жарияланған") : x.status === "pending" ? L("На проверке", "Тексерісте") : L("Отклонена", "Қабылданбады")}
                    </Badge>
                  </td>
                </tr>
              );
            })}
          </Table>
        ))}
      <div className="sticky bottom-20 z-10 grid grid-cols-2 gap-2 rounded-2xl bg-white/90 p-2 shadow-lg backdrop-blur sm:bottom-4">
        <Button variant="outline" size="md" disabled={!dirty || busy} onClick={reset}>
          {t("cat.undo")}
        </Button>
        <Button size="md" disabled={!dirty || busy} onClick={save}>
          {t("common.save")}
        </Button>
      </div>
      {msg && <p className="text-center text-sm font-semibold text-brand-dark">{msg}</p>}
    </div>
  );
}

/* ---------- Рассылки и тексты уведомлений ---------- */

type Sent = { id: number; admin_name: string | null; audience: string; city: string | null; text_ru: string; sent: number; created_at: string };

export function BroadcastAdmin() {
  const { t } = useI18n();
  const [view, setView] = useState<"send" | "texts">("send");
  return (
    <div className="space-y-3">
      <H1>{t("adm.tabBroadcast")}</H1>
      <Pills
        value={view}
        onChange={setView}
        options={[
          { value: "send", label: t("bc.tabSend") },
          { value: "texts", label: t("bc.tabTexts") },
        ]}
      />
      {view === "send" ? <SendBroadcast /> : <NotifyTexts />}
    </div>
  );
}

function SendBroadcast() {
  const { t, lang } = useI18n();
  const [aud, setAud] = useState<"all" | "user" | "master" | "company">("all");
  const [city, setCity] = useState("");
  const [ru, setRu] = useState("");
  const [kk, setKk] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [hist, setHist] = useState<Sent[] | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("admin_broadcasts");
    setHist((data as Sent[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const audLabel: Record<string, string> = { all: t("bc.all"), user: t("bc.clients"), master: t("bc.masters"), company: t("bc.companies") };
  const send = async () => {
    if (!window.confirm(t("bc.confirm").replace("{aud}", audLabel[aud]))) return;
    setBusy(true);
    setMsg("");
    const { data, error } = await supabase.rpc("admin_broadcast", { p_audience: aud, p_city: city, p_text_ru: ru, p_text_kk: kk, p_link: link.trim() });
    setBusy(false);
    if (error) return setMsg(error.message.includes("too_fast") ? t("bc.tooFast") : error.message.includes("bad_link") ? t("bc.badLink") : t("deal.errGeneric"));
    setMsg(t("bc.sent").replace("{n}", String(data)));
    setRu("");
    setKk("");
    setLink("");
    load();
  };

  return (
    <>
      <Card className="space-y-3 p-4">
        <div className="flex items-center gap-2 font-bold">
          <Megaphone size={18} className="text-brand" /> {t("bc.title")}
        </div>
        <p className="text-sm text-muted">{t("bc.hint")}</p>
        <Segmented
          value={aud}
          onChange={setAud}
          options={[
            { value: "all", label: t("bc.all") },
            { value: "user", label: t("bc.clients") },
            { value: "master", label: t("bc.masters") },
            { value: "company", label: t("bc.companies") },
          ]}
        />
        <select className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} aria-label={t("bc.city")}>
          <option value="">{t("bc.allCities")}</option>
          {cities.map((c) => (
            <option key={c.key} value={c.key}>
              {lang === "kk" ? c.kk : c.ru}
            </option>
          ))}
        </select>
        <textarea className={`${inputCls} h-24 resize-y py-3`} maxLength={500} placeholder={t("bc.textRu")} value={ru} onChange={(e) => setRu(e.target.value)} />
        <textarea className={`${inputCls} h-24 resize-y py-3`} maxLength={500} placeholder={t("bc.textKk")} value={kk} onChange={(e) => setKk(e.target.value)} />
        <input className={inputCls} maxLength={200} placeholder={t("bc.linkPh")} value={link} onChange={(e) => setLink(e.target.value)} />
        <Button className="w-full" disabled={busy || ru.trim().length < 3} onClick={send}>
          <Send size={16} /> {t("bc.send")}
        </Button>
        {msg && <p className="text-sm font-semibold text-brand-dark">{msg}</p>}
      </Card>
      <div className="font-bold">{t("bc.history")}</div>
      {!hist && <SkeletonRows />}
      {hist?.length === 0 && <p className="text-sm text-muted">{t("bc.noHistory")}</p>}
      {hist?.map((h) => (
        <Card key={h.id} className="space-y-1 p-4">
          <p className="whitespace-pre-wrap text-sm">{h.text_ru}</p>
          <div className="text-xs text-muted">
            {dt(h.created_at)} · {audLabel[h.audience] ?? h.audience}
            {h.city && ` · ${findCity(h.city)?.ru ?? h.city}`} · {t("bc.got")}: {h.sent} · {h.admin_name ?? "—"}
          </div>
        </Card>
      ))}
    </>
  );
}

// Тексты уведомлений, которые получают пользователи (ТЗ v3, раздел 11)
const NOTIFY_KEYS: DictKey[] = [
  "n.message", "n.response", "n.deal_request", "n.deal_accepted", "n.deal_declined", "n.deal_completed",
  "n.deal_completed_client", "n.deal_cancelled", "n.listing_approved", "n.listing_rejected", "n.review",
  "n.sanction", "n.unblocked", "n.appeal_result", "n.pro_granted", "n.offer_approved", "n.offer_rejected",
  "n.order_expiring", "n.order_deleted", "n.order_closed_admin",
];

function NotifyTexts() {
  const { t } = useI18n();
  const { texts, reload } = useSiteConfig();
  const [o, setO] = useState<Record<string, { ru?: string; kk?: string }>>(() => structuredClone(texts ?? {}));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const save = async () => {
    setBusy(true);
    // пустые поля = текст по умолчанию
    const clean = Object.fromEntries(
      Object.entries(o)
        .map(([k, v]) => [k, { ...(v.ru?.trim() ? { ru: v.ru.trim() } : {}), ...(v.kk?.trim() ? { kk: v.kk.trim() } : {}) }] as const)
        .filter(([, v]) => Object.keys(v).length > 0),
    );
    const { error } = await supabase.rpc("admin_set_texts", { p_value: clean });
    setBusy(false);
    if (error) return setMsg(t("deal.errGeneric"));
    setMsg(t("adm.saved"));
    reload();
  };

  return (
    <>
      <Card className="space-y-1 p-4">
        <div className="font-bold">{t("bc.textsTitle")}</div>
        <p className="text-sm text-muted">{t("bc.textsHint")}</p>
      </Card>
      {NOTIFY_KEYS.map((k) => (
        <Card key={k} className="space-y-2 p-4">
          {(["ru", "kk"] as const).map((l) => (
            <label key={l} className="block text-xs font-semibold text-muted">
              {l.toUpperCase()}
              <textarea
                className={`${inputCls} mt-1 h-20 resize-y py-2 text-sm`}
                placeholder={baseText(k, l)}
                value={o[k]?.[l] ?? ""}
                onChange={(e) => {
                  setO({ ...o, [k]: { ...o[k], [l]: e.target.value } });
                  setMsg("");
                }}
              />
            </label>
          ))}
        </Card>
      ))}
      <div className="sticky bottom-20 z-10 rounded-2xl bg-white/90 p-2 shadow-lg backdrop-blur sm:bottom-4">
        <Button className="w-full" size="md" disabled={busy} onClick={save}>
          {t("common.save")}
        </Button>
      </div>
      {msg && <p className="text-center text-sm font-semibold text-brand-dark">{msg}</p>}
    </>
  );
}
