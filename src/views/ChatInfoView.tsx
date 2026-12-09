"use client";

import { useState } from "react";
import { notFound } from "next/navigation";
import { Ban, Bell, Flag, Image as ImageIcon, Link2, Trash2 } from "lucide-react";
import { AppShell, Page } from "@/components/AppShell";
import { Avatar, BackHeader, Card, ListRow, Rating, Toggle } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { chats, findPerson } from "@/data/mock";

export function ChatInfoView({ id }: { id: string }) {
  const { t } = useI18n();
  const [notify, setNotify] = useState(true);
  const chat = chats.find((c) => c.id === id);
  if (!chat) notFound();
  const person = findPerson(chat.withId)!;
  const refHref = chat.kind === "service" ? `/services/${chat.refId}` : `/orders/${chat.refId}`;

  return (
    <AppShell header={false}>
      <BackHeader title={t("chat.info")} fallback={`/chats/${id}`} />
      <Page className="max-w-2xl space-y-4 pt-4">
        <Card className="flex items-center gap-3 p-4">
          <Avatar name={person.name} size={56} company={person.type === "company"} />
          <div>
            <div className="text-lg font-bold">{person.name}</div>
            <Rating rating={person.rating} reviews={person.reviews} />
          </div>
        </Card>
        <Card className="divide-y divide-line overflow-hidden">
          <ListRow icon={<Bell size={20} />} title={t("chat.notifications")} right={<Toggle checked={notify} onChange={setNotify} label={t("chat.notifications")} />} />
          <ListRow icon={<ImageIcon size={20} />} title={t("chat.media")} sub={`12 ${t("chat.files")}`} href={`/chats/${id}`} />
          <ListRow icon={<Link2 size={20} />} title={t("chat.adLink")} href={refHref} />
        </Card>
        <Card className="divide-y divide-line overflow-hidden">
          <ListRow icon={<Ban size={20} />} title={t("chat.block")} onClick={() => {}} danger />
          <ListRow icon={<Flag size={20} />} title={t("chat.report")} onClick={() => {}} danger />
          <ListRow icon={<Trash2 size={20} />} title={t("chat.delete")} onClick={() => {}} danger />
        </Card>
      </Page>
    </AppShell>
  );
}
