import { ResponsesView } from "@/views/ResponsesView";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ResponsesView id={id} />;
}
