"use client";

// Данные сайта из базы Supabase: люди (мастера, компании, заказчики), услуги, заказы, отзывы.
// Загружаются один раз при открытии сайта и обновляются после изменений (reload).
// Для первой версии объявлений немного, поэтому грузим всё сразу и фильтруем в браузере.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase, photoUrl } from "./supabase";
import type { ListingStatus, Order, OrderWhen, Person, Review, Service, ServiceFormat } from "@/data/mock";

const PROFILE_COLS = "id,user_id,name,account_type,rating,reviews_count,years,completed,verified,online,blocked,avatar_url,pro_until";

/* eslint-disable @typescript-eslint/no-explicit-any */
const txt = (ru: string | null, kk: string | null) => ({ ru: ru ?? "", kk: kk || ru || "" });
const num = (v: any) => (v === null || v === undefined ? undefined : Number(v));

function mapPerson(r: any): Person & { userId?: string } {
  return {
    id: r.id,
    userId: r.user_id ?? undefined,
    name: r.name,
    type: r.account_type,
    rating: num(r.rating),
    reviews: r.reviews_count,
    years: num(r.years),
    completed: r.completed,
    verified: r.verified,
    online: r.online,
    blocked: r.blocked,
    avatarUrl: r.avatar_url ? photoUrl(r.avatar_url) : undefined,
    pro: !!r.pro_until && new Date(r.pro_until).getTime() > Date.now(),
  };
}

function mapService(r: any): Service {
  const urls: string[] = (r.photos ?? []).map(photoUrl);
  return {
    id: r.id,
    title: txt(r.title, r.title_kk),
    description: txt(r.description, r.description_kk),
    subId: r.sub_id,
    ownerId: r.owner_id,
    priceFrom: num(r.price_from),
    priceTo: num(r.price_to),
    negotiable: r.negotiable,
    city: r.city ?? "uralsk",
    district: txt(r.district, r.district_kk),
    format: r.format as ServiceFormat,
    photos: urls.length || r.photo_count,
    photoUrls: urls,
    photoPaths: r.photos ?? [],
    // «ТОП» — продвижение услуги (PRO) или отметка администратора
    top: r.top || (!!r.boosted_until && new Date(r.boosted_until).getTime() > Date.now()),
    boostedUntil: r.boosted_until ? new Date(r.boosted_until).getTime() : undefined,
    status: r.status as ListingStatus,
    rejectReason: r.reject_reason ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
  };
}

function mapOrder(r: any, responses: string[]): Order {
  const urls: string[] = (r.photos ?? []).map(photoUrl);
  return {
    id: r.id,
    title: txt(r.title, r.title_kk),
    description: txt(r.description, r.description_kk),
    subId: r.sub_id,
    customerId: r.customer_id,
    budgetFrom: num(r.budget_from),
    budgetTo: num(r.budget_to),
    negotiable: r.negotiable,
    city: r.city ?? "uralsk",
    district: txt(r.district, r.district_kk),
    when: r.urgency as OrderWhen,
    deadline: txt(r.deadline, r.deadline_kk),
    photos: urls.length || r.photo_count,
    photoUrls: urls,
    photoPaths: r.photos ?? [],
    responses,
    responsesCount: r.responses_count,
    chosenId: r.chosen_id ?? undefined,
    closedAt: r.closed_at ? new Date(r.closed_at).getTime() : undefined,
    activeUntil: r.active_until ? new Date(r.active_until).getTime() : undefined,
    extended: !!r.extended,
    offerUntil: r.offer_until ? new Date(r.offer_until).getTime() : undefined,
    status: r.status as ListingStatus,
    rejectReason: r.reject_reason ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
  };
}

function mapReview(r: any): Review {
  const d = new Date(r.created_at);
  const date = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  return { id: r.id, targetId: r.target_id, author: r.author_name, rating: r.rating, text: txt(r.text, r.text_kk), date, dealId: r.deal_id ?? undefined, authorId: r.author_id ?? undefined, published: r.published_at != null };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

interface DataCtx {
  people: Person[];
  services: Service[]; // одобренные + свои (любого статуса)
  orders: Order[];
  reviews: Review[];
  findPerson: (id: string) => Person | undefined;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
}

const Ctx = createContext<DataCtx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const [p, s, o, r, resp] = await Promise.all([
      supabase.from("profiles").select(PROFILE_COLS),
      supabase.from("services").select("*").order("created_at", { ascending: false }),
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
      supabase.from("reviews").select("*").order("created_at", { ascending: false }),
      // Отклики видны только заказчику и самому мастеру (правила в базе)
      supabase.from("responses").select("order_id,master_id,created_at").order("created_at"),
    ]);
    const err = p.error || s.error || o.error || r.error;
    if (err) {
      setError(err.message);
      setLoading(false);
      return;
    }
    const byOrder: Record<string, string[]> = {};
    for (const x of resp.data ?? []) (byOrder[x.order_id] ??= []).push(x.master_id);
    setPeople((p.data ?? []).map(mapPerson));
    setServices((s.data ?? []).map(mapService));
    setOrders((o.data ?? []).map((x) => mapOrder(x, byOrder[x.id] ?? [])));
    setReviews((r.data ?? []).map(mapReview));
    setError("");
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
    // После входа/выхода видимость данных меняется (свои объявления, отклики) — перечитываем
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") reload();
    });
    return () => data.subscription.unsubscribe();
  }, [reload]);

  const value = useMemo<DataCtx>(() => {
    const map = new Map(people.map((x) => [x.id, x]));
    return { people, services, orders, reviews, findPerson: (id) => map.get(id), loading, error, reload };
  }, [people, services, orders, reviews, loading, error, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useData must be used inside DataProvider");
  return ctx;
}

// Только то, что видно всем в каталоге
export const isPublic = (x: { status?: ListingStatus }) => !x.status || x.status === "approved";
