import { services } from "@/data/mock";
import { ServiceView } from "@/views/ServiceView";

export function generateStaticParams() {
  return services.map((s) => ({ id: s.id }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ServiceView id={id} />;
}
