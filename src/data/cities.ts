import { districts } from "./catalog";

// Города Казахстана: ключ хранится в базе, названия — на двух языках, координаты — для «Определить автоматически»
export interface City {
  key: string;
  ru: string;
  kk: string;
  lat: number;
  lon: number;
}

export const cities: City[] = [
  { key: "astana", ru: "Астана", kk: "Астана", lat: 51.17, lon: 71.45 },
  { key: "almaty", ru: "Алматы", kk: "Алматы", lat: 43.24, lon: 76.89 },
  { key: "shymkent", ru: "Шымкент", kk: "Шымкент", lat: 42.32, lon: 69.59 },
  { key: "aktobe", ru: "Актобе", kk: "Ақтөбе", lat: 50.28, lon: 57.17 },
  { key: "aktau", ru: "Актау", kk: "Ақтау", lat: 43.65, lon: 51.17 },
  { key: "atyrau", ru: "Атырау", kk: "Атырау", lat: 47.11, lon: 51.92 },
  { key: "zhezkazgan", ru: "Жезказган", kk: "Жезқазған", lat: 47.78, lon: 67.71 },
  { key: "karaganda", ru: "Караганда", kk: "Қарағанды", lat: 49.8, lon: 73.1 },
  { key: "kokshetau", ru: "Кокшетау", kk: "Көкшетау", lat: 53.28, lon: 69.39 },
  { key: "konaev", ru: "Конаев", kk: "Қонаев", lat: 43.87, lon: 77.07 },
  { key: "kostanay", ru: "Костанай", kk: "Қостанай", lat: 53.21, lon: 63.63 },
  { key: "kyzylorda", ru: "Кызылорда", kk: "Қызылорда", lat: 44.85, lon: 65.51 },
  { key: "pavlodar", ru: "Павлодар", kk: "Павлодар", lat: 52.29, lon: 76.97 },
  { key: "petropavl", ru: "Петропавловск", kk: "Петропавл", lat: 54.87, lon: 69.15 },
  { key: "semey", ru: "Семей", kk: "Семей", lat: 50.41, lon: 80.23 },
  { key: "taldykorgan", ru: "Талдыкорган", kk: "Талдықорған", lat: 45.02, lon: 78.37 },
  { key: "taraz", ru: "Тараз", kk: "Тараз", lat: 42.9, lon: 71.37 },
  { key: "temirtau", ru: "Темиртау", kk: "Теміртау", lat: 50.05, lon: 72.96 },
  { key: "turkistan", ru: "Туркестан", kk: "Түркістан", lat: 43.3, lon: 68.25 },
  { key: "uralsk", ru: "Уральск", kk: "Орал", lat: 51.23, lon: 51.37 },
  { key: "oskemen", ru: "Усть-Каменогорск", kk: "Өскемен", lat: 49.95, lon: 82.61 },
  { key: "ekibastuz", ru: "Экибастуз", kk: "Екібастұз", lat: 51.73, lon: 75.32 },
];

export const DEFAULT_CITY = "uralsk";

export const findCity = (key?: string) => cities.find((c) => c.key === (key || DEFAULT_CITY));

// Районы есть пока только для Уральска; для остальных городов район не спрашиваем
export const cityDistricts = (key?: string) => ((key || DEFAULT_CITY) === "uralsk" ? districts : []);

// Ближайший город по координатам (расстояние по прямой); дальше 150 км — считаем, что города рядом нет
export function nearestCity(lat: number, lon: number): City | undefined {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dist = (c: City) => {
    const a = Math.sin(rad(c.lat - lat) / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(c.lat)) * Math.sin(rad(c.lon - lon) / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.sqrt(a));
  };
  const best = [...cities].sort((a, b) => dist(a) - dist(b))[0];
  return best && dist(best) <= 150 ? best : undefined;
}

// «Уральск, Центр» / «Астана» — город и район (если есть) на нужном языке
export function placeLabel(cityKey: string | undefined, district: { ru: string; kk: string } | undefined, lang: "ru" | "kk") {
  const c = findCity(cityKey);
  const d = district?.[lang] || district?.ru || "";
  return [c?.[lang] ?? "", d].filter(Boolean).join(", ");
}
