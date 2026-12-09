"use client";

// Состояние приложения для демо-версии: кто вошёл (роль), избранное, отклики, созданные объявления.
// Хранится в localStorage браузера. На этапе 2 заменим на Supabase (база + авторизация).

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Role = "guest" | "user" | "master" | "company";

interface DemoProfile {
  name: string;
  phone: string;
}

const defaultProfiles: Record<Exclude<Role, "guest">, DemoProfile> = {
  user: { name: "Дима", phone: "+7 701 123 45 67" },
  master: { name: "Азамат", phone: "+7 702 345 67 89" },
  company: { name: "«СтройПро» ТОО", phone: "+7 711 222 33 44" },
};

interface StoreCtx {
  role: Role;
  setRole: (r: Role) => void;
  profile: DemoProfile;
  setName: (name: string) => void;
  favorites: string[];
  toggleFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;
  responded: string[]; // id заказов, на которые откликнулся текущий мастер
  respond: (orderId: string) => void;
  chosen: Record<string, string>; // orderId -> id выбранного исполнителя
  choose: (orderId: string, personId: string) => void;
  ready: boolean;
}

const Ctx = createContext<StoreCtx | null>(null);

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role>("guest");
  const [names, setNames] = useState<Record<string, string>>({});
  const [favorites, setFavorites] = useState<string[]>([]);
  const [responded, setResponded] = useState<string[]>([]);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);

  // Читаем сохранённое состояние из браузера после загрузки страницы (иначе сервер и браузер покажут разное)
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setRoleState(load<Role>("sheber.role", "guest"));
    setNames(load("sheber.names", {}));
    setFavorites(load("sheber.favorites", ["s1", "s2", "o4"]));
    setResponded(load("sheber.responded", []));
    setChosen(load("sheber.chosen", {}));
    setReady(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const save = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

  const setRole = (r: Role) => {
    setRoleState(r);
    save("sheber.role", r);
  };

  const base = role === "guest" ? defaultProfiles.user : defaultProfiles[role];
  const profile: DemoProfile = { ...base, name: names[role] || base.name };

  const value: StoreCtx = {
    role,
    setRole,
    profile,
    setName: (name) => {
      const next = { ...names, [role]: name };
      setNames(next);
      save("sheber.names", next);
    },
    favorites,
    isFavorite: (id) => favorites.includes(id),
    toggleFavorite: (id) => {
      const next = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
      setFavorites(next);
      save("sheber.favorites", next);
    },
    responded,
    respond: (orderId) => {
      if (responded.includes(orderId)) return;
      const next = [...responded, orderId];
      setResponded(next);
      save("sheber.responded", next);
    },
    chosen,
    choose: (orderId, personId) => {
      const next = { ...chosen, [orderId]: personId };
      setChosen(next);
      save("sheber.chosen", next);
    },
    ready,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export const canPostServices = (role: Role) => role === "master" || role === "company";
