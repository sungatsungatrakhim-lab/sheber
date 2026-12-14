import { ProView } from "@/views/ProView";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProView id={id} />;
}
