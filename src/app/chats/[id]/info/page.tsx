import { chats } from "@/data/mock";
import { ChatInfoView } from "@/views/ChatInfoView";

export function generateStaticParams() {
  return chats.map((c) => ({ id: c.id }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChatInfoView id={id} />;
}
