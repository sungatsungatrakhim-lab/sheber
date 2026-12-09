import { orders } from "@/data/mock";
import { ResponsesView } from "@/views/ResponsesView";

export function generateStaticParams() {
  return orders.map((o) => ({ id: o.id }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ResponsesView id={id} />;
}
