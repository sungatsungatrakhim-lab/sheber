import { chats } from "@/data/mock";
import { ChatView } from "@/views/ChatView";

export function generateStaticParams() {
  return chats.map((c) => ({ id: c.id }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChatView id={id} />;
}
