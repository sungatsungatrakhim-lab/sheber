"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { findCity } from "@/data/cities";

// Выбранный город (или «Весь Казахстан» = "all"). Запоминаем в браузере.
const KEY = "sheber:city";

interface CityCtx {
  city: string;
  setCity: (key: string) => void;
  cityMatch: (key?: string) => boolean;
}

const Ctx = createContext<CityCtx>({ city: "all", setCity: () => {}, cityMatch: () => true });

export function CityProvider({ children }: { children: ReactNode }) {
  const [city, setCityState] = useState("all");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved && (saved === "all" || findCity(saved))) setCityState(saved);
    } catch {}
  }, []);
  const setCity = (key: string) => {
    setCityState(key);
    try {
      localStorage.setItem(KEY, key);
    } catch {}
  };
  const cityMatch = (key?: string) => city === "all" || (key || "uralsk") === city;
  return <Ctx.Provider value={{ city, setCity, cityMatch }}>{children}</Ctx.Provider>;
}

export const useCity = () => useContext(Ctx);
