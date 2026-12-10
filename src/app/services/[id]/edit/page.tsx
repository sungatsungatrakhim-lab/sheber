import { EditListingView } from "@/views/EditListingView";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditListingView id={id} mode="service" />;
}
