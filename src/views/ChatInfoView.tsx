"use client";

// Информация о чате: собеседник, ссылка на объявление, удаление чата (только у себя — по ТЗ).
// «Заблокировать» и «Пожаловаться» появятся вместе с админ-панелью.

import { useState } from "react";
import { notFound, useRouter } from "next/navigation";
import { Link2, Trash2, User } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { Avatar, BackHeader, Card, ListRow, Rating } from "@/components/ui";
import { LoadingPage } from "@/components/Loading";
import { ConfirmDelete } from "@/components/ConfirmDialog";
import { ReportButton } from "@/components/ReportButton";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/data";
import { useChats } from "@/lib/chats";
import { supabase } from "@/lib/supabase";

export function ChatInfoView({ id }: { id: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { findPerson, loading } = useData();
  const { chats, loading: chatsLoading, reload } = useChats();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading || chatsLoading) return <LoadingPage header={false} />;
  const chat = chats.find((c) => c.id === id);
  if (!chat) notFound();
  const person = findPerson(chat.otherId) ?? { id: "", name: "—", type: "user" as const };
  const refHref = chat.kind === "service" ? `/services/${chat.refId}` : `/orders/${chat.refId}`;

  const remove = async () => {
    setBusy(true);
    await supabase.rpc("hide_chat", { p_chat: id });
    await reload();
    router.replace("/chats");
  };

  return (
    <AppShell header={false}>
      <BackHeader title={t("chat.info")} fallback={`/chats/${id}`} />
      <Page className="max-w-2xl space-y-4 pt-4">
        <Card className="flex items-center gap-3 p-4">
          <Avatar name={person.name} size={56} company={person.type === "company"} personId={chat.otherId} />
          <div>
            <div className="text-lg font-bold">{person.name}</div>
            {"rating" in person && person.rating !== undefined ? (
              <Rating rating={person.rating} reviews={person.reviews} />
            ) : (
              <div className="flex items-center gap-1 text-sm text-muted">
                <User size={14} /> {t("card.customer")}
              </div>
            )}
          </div>
        </Card>
        <Card className="divide-y divide-line overflow-hidden">
          {chat.kind !== "support" && <ListRow icon={<Link2 size={20} />} title={t("chat.adLink")} href={refHref} />}
        </Card>
        <Card className="divide-y divide-line overflow-hidden">
          <ListRow icon={<Trash2 size={20} />} title={t("chat.delete")} onClick={() => setAsk(true)} danger />
        </Card>
        {chat.kind !== "support" && <ReportButton kind="user" targetId={chat.otherId} />}
      </Page>
      <ConfirmDelete open={ask} busy={busy} title={t("chat.deleteQ")} sub={t("chat.deleteSub")} onCancel={() => setAsk(false)} onConfirm={remove} />
    </AppShell>
  );
}
