"use client";

// Редактирование своей услуги или заказа: та же форма, что и при создании, но с заполненными полями

import { notFound } from "next/navigation";
import { CreateForm, type EditInitial } from "@/components/CreateForm";
import { LoadingPage } from "@/components/Loading";
import { useData } from "@/lib/data";
import { useStore } from "@/lib/store";
import { findSub } from "@/data/catalog";

export function EditListingView({ id, mode }: { id: string; mode: "order" | "service" }) {
  const { services, orders, loading } = useData();
  const { myId, ready } = useStore();
  if (loading || !ready) return <LoadingPage header={false} />;

  const item = mode === "service" ? services.find((s) => s.id === id) : orders.find((o) => o.id === id);
  const ownerId = item && ("ownerId" in item ? item.ownerId : item.customerId);
  if (!item || !myId || ownerId !== myId) notFound();

  const isService = "ownerId" in item;
  const from = isService ? item.priceFrom : item.budgetFrom;
  const to = isService ? item.priceTo : item.budgetTo;
  const paths = item.photoPaths ?? [];
  const initial: EditInitial = {
    id: item.id,
    photos: paths.map((path, i) => ({ path, url: item.photoUrls?.[i] ?? "" })),
    form: {
      title: item.title.ru,
      categoryId: findSub(item.subId)?.category.id ?? "",
      subId: item.subId,
      description: item.description.ru,
      priceFrom: from ? String(from) : "",
      priceTo: to ? String(to) : "",
      negotiable: !!item.negotiable,
      city: item.city ?? "uralsk",
      district: item.district.ru,
      when: isService ? "3days" : item.when,
      format: isService ? item.format : "onsite",
    },
  };
  return <CreateForm mode={mode} initial={initial} />;
}
