import { districts } from "./catalog";

// Города Казахстана: ключ хранится в базе, названия — на двух языках, координаты — для «Определить автоматически»
export interface City {
  key: string;
  ru: string;
  kk: string;
  lat: number;
  lon: number;
}

// Все города Казахстана (республиканские и областного/районного значения)
export const TOP_CITIES = ["astana", "almaty", "shymkent"];

export const cities: City[] = [
  { key: "astana", ru: "Астана", kk: "Астана", lat: 51.17, lon: 71.45 },
  { key: "almaty", ru: "Алматы", kk: "Алматы", lat: 43.24, lon: 76.89 },
  { key: "shymkent", ru: "Шымкент", kk: "Шымкент", lat: 42.32, lon: 69.59 },
  { key: "abai", ru: "Абай", kk: "Абай", lat: 49.63, lon: 72.86 },
  { key: "aksai", ru: "Аксай", kk: "Ақсай", lat: 51.17, lon: 52.99 },
  { key: "akkol", ru: "Акколь", kk: "Ақкөл", lat: 51.99, lon: 70.94 },
  { key: "aksu", ru: "Аксу", kk: "Ақсу", lat: 52.04, lon: 76.93 },
  { key: "aktau", ru: "Актау", kk: "Ақтау", lat: 43.65, lon: 51.17 },
  { key: "aktobe", ru: "Актобе", kk: "Ақтөбе", lat: 50.28, lon: 57.17 },
  { key: "alga", ru: "Алга", kk: "Алға", lat: 49.9, lon: 57.33 },
  { key: "altai", ru: "Алтай", kk: "Алтай", lat: 49.72, lon: 84.28 },
  { key: "aral", ru: "Аральск", kk: "Арал", lat: 46.8, lon: 61.67 },
  { key: "arkalyk", ru: "Аркалык", kk: "Арқалық", lat: 50.25, lon: 66.91 },
  { key: "arys", ru: "Арыс", kk: "Арыс", lat: 42.43, lon: 68.81 },
  { key: "atbasar", ru: "Атбасар", kk: "Атбасар", lat: 51.81, lon: 68.36 },
  { key: "atyrau", ru: "Атырау", kk: "Атырау", lat: 47.11, lon: 51.92 },
  { key: "ayagoz", ru: "Аягоз", kk: "Аягөз", lat: 47.97, lon: 80.44 },
  { key: "baikonur", ru: "Байконур", kk: "Байқоңыр", lat: 45.62, lon: 63.31 },
  { key: "balkhash", ru: "Балхаш", kk: "Балқаш", lat: 46.85, lon: 74.98 },
  { key: "bulaevo", ru: "Булаево", kk: "Булаево", lat: 54.9, lon: 70.44 },
  { key: "derzhavinsk", ru: "Державинск", kk: "Державинск", lat: 51.1, lon: 66.31 },
  { key: "ereymentau", ru: "Ерейментау", kk: "Ерейментау", lat: 51.62, lon: 73.1 },
  { key: "yesil", ru: "Есиль", kk: "Есіл", lat: 51.96, lon: 66.4 },
  { key: "yesik", ru: "Есик", kk: "Есік", lat: 43.36, lon: 77.45 },
  { key: "zhanaozen", ru: "Жанаозен", kk: "Жаңаөзен", lat: 43.34, lon: 52.86 },
  { key: "zhanatas", ru: "Жанатас", kk: "Жаңатас", lat: 43.57, lon: 69.73 },
  { key: "zharkent", ru: "Жаркент", kk: "Жаркент", lat: 44.16, lon: 80.0 },
  { key: "zhezkazgan", ru: "Жезказган", kk: "Жезқазған", lat: 47.78, lon: 67.71 },
  { key: "zhetysai", ru: "Жетысай", kk: "Жетісай", lat: 40.78, lon: 68.33 },
  { key: "zhitikara", ru: "Житикара", kk: "Жітіқара", lat: 52.19, lon: 61.2 },
  { key: "kazaly", ru: "Казалинск", kk: "Қазалы", lat: 45.76, lon: 62.1 },
  { key: "kandyagash", ru: "Кандыагаш", kk: "Қандыағаш", lat: 49.47, lon: 57.42 },
  { key: "karaganda", ru: "Караганда", kk: "Қарағанды", lat: 49.8, lon: 73.1 },
  { key: "karazhal", ru: "Каражал", kk: "Қаражал", lat: 48.0, lon: 70.79 },
  { key: "karatau", ru: "Каратау", kk: "Қаратау", lat: 43.18, lon: 70.46 },
  { key: "kaskelen", ru: "Каскелен", kk: "Қаскелең", lat: 43.2, lon: 76.62 },
  { key: "kentau", ru: "Кентау", kk: "Кентау", lat: 43.52, lon: 68.51 },
  { key: "kokshetau", ru: "Кокшетау", kk: "Көкшетау", lat: 53.28, lon: 69.39 },
  { key: "konaev", ru: "Конаев", kk: "Қонаев", lat: 43.87, lon: 77.07 },
  { key: "kostanay", ru: "Костанай", kk: "Қостанай", lat: 53.21, lon: 63.63 },
  { key: "kulsary", ru: "Кульсары", kk: "Құлсары", lat: 46.95, lon: 54.02 },
  { key: "kurchatov", ru: "Курчатов", kk: "Курчатов", lat: 50.76, lon: 78.54 },
  { key: "kyzylorda", ru: "Кызылорда", kk: "Қызылорда", lat: 44.85, lon: 65.51 },
  { key: "lenger", ru: "Ленгер", kk: "Ленгір", lat: 42.18, lon: 69.88 },
  { key: "lisakovsk", ru: "Лисаковск", kk: "Лисаковск", lat: 52.54, lon: 62.49 },
  { key: "makinsk", ru: "Макинск", kk: "Макинск", lat: 52.63, lon: 70.42 },
  { key: "mamlyutka", ru: "Мамлютка", kk: "Мамлют", lat: 54.94, lon: 68.54 },
  { key: "pavlodar", ru: "Павлодар", kk: "Павлодар", lat: 52.29, lon: 76.97 },
  { key: "petropavl", ru: "Петропавловск", kk: "Петропавл", lat: 54.87, lon: 69.15 },
  { key: "priozersk", ru: "Приозерск", kk: "Приозерск", lat: 46.03, lon: 73.7 },
  { key: "ridder", ru: "Риддер", kk: "Риддер", lat: 50.34, lon: 83.51 },
  { key: "rudny", ru: "Рудный", kk: "Рудный", lat: 52.97, lon: 63.12 },
  { key: "saran", ru: "Сарань", kk: "Саран", lat: 49.79, lon: 72.85 },
  { key: "sarkand", ru: "Сарканд", kk: "Сарқан", lat: 45.41, lon: 79.92 },
  { key: "saryagash", ru: "Сарыагаш", kk: "Сарыағаш", lat: 41.45, lon: 69.17 },
  { key: "satpaev", ru: "Сатпаев", kk: "Сәтбаев", lat: 47.9, lon: 67.53 },
  { key: "semey", ru: "Семей", kk: "Семей", lat: 50.41, lon: 80.23 },
  { key: "sergeevka", ru: "Сергеевка", kk: "Сергеевка", lat: 53.88, lon: 67.42 },
  { key: "serebryansk", ru: "Серебрянск", kk: "Серебрянск", lat: 49.69, lon: 83.31 },
  { key: "stepnogorsk", ru: "Степногорск", kk: "Степногор", lat: 52.35, lon: 71.89 },
  { key: "stepnyak", ru: "Степняк", kk: "Степняк", lat: 52.83, lon: 70.78 },
  { key: "taiynsha", ru: "Тайынша", kk: "Тайынша", lat: 53.85, lon: 69.76 },
  { key: "taldykorgan", ru: "Талдыкорган", kk: "Талдықорған", lat: 45.02, lon: 78.37 },
  { key: "talgar", ru: "Талгар", kk: "Талғар", lat: 43.3, lon: 77.24 },
  { key: "taraz", ru: "Тараз", kk: "Тараз", lat: 42.9, lon: 71.37 },
  { key: "tekeli", ru: "Текели", kk: "Текелі", lat: 44.83, lon: 78.82 },
  { key: "temir", ru: "Темир", kk: "Темір", lat: 49.14, lon: 57.12 },
  { key: "temirtau", ru: "Темиртау", kk: "Теміртау", lat: 50.05, lon: 72.96 },
  { key: "tobyl", ru: "Тобыл", kk: "Тобыл", lat: 52.7, lon: 62.58 },
  { key: "turkistan", ru: "Туркестан", kk: "Түркістан", lat: 43.3, lon: 68.25 },
  { key: "uralsk", ru: "Уральск", kk: "Орал", lat: 51.23, lon: 51.37 },
  { key: "oskemen", ru: "Усть-Каменогорск", kk: "Өскемен", lat: 49.95, lon: 82.61 },
  { key: "usharal", ru: "Ушарал", kk: "Үшарал", lat: 46.17, lon: 80.94 },
  { key: "ushtobe", ru: "Уштобе", kk: "Үштөбе", lat: 45.25, lon: 77.98 },
  { key: "fort-shevchenko", ru: "Форт-Шевченко", kk: "Форт-Шевченко", lat: 44.51, lon: 50.26 },
  { key: "khromtau", ru: "Хромтау", kk: "Хромтау", lat: 50.25, lon: 58.44 },
  { key: "shakhtinsk", ru: "Шахтинск", kk: "Шахтинск", lat: 49.71, lon: 72.59 },
  { key: "shalkar", ru: "Шалкар", kk: "Шалқар", lat: 47.83, lon: 59.62 },
  { key: "shardara", ru: "Шардара", kk: "Шардара", lat: 41.26, lon: 67.97 },
  { key: "shemonaikha", ru: "Шемонаиха", kk: "Шемонаиха", lat: 50.63, lon: 81.91 },
  { key: "shu", ru: "Шу", kk: "Шу", lat: 43.6, lon: 73.76 },
  { key: "shchuchinsk", ru: "Щучинск", kk: "Щучинск", lat: 52.94, lon: 70.2 },
  { key: "ekibastuz", ru: "Экибастуз", kk: "Екібастұз", lat: 51.73, lon: 75.32 },
  { key: "emba", ru: "Эмба", kk: "Ембі", lat: 48.83, lon: 58.14 },
];

export const DEFAULT_CITY = "uralsk";

export const findCity = (key?: string) => cities.find((c) => c.key === (key || DEFAULT_CITY));

// Районы: официальные районы Астаны, Алматы и Шымкента + список для Уральска.
// В остальных городах район не спрашиваем. Район везде необязательный.
const DISTRICTS: Record<string, { ru: string; kk: string }[]> = {
  uralsk: districts,
  astana: [
    { ru: "Алматы", kk: "Алматы" },
    { ru: "Байконыр", kk: "Байқоңыр" },
    { ru: "Есиль", kk: "Есіл" },
    { ru: "Нура", kk: "Нұра" },
    { ru: "Сарыарка", kk: "Сарыарқа" },
  ],
  almaty: [
    { ru: "Алатауский", kk: "Алатау" },
    { ru: "Алмалинский", kk: "Алмалы" },
    { ru: "Ауэзовский", kk: "Әуезов" },
    { ru: "Бостандыкский", kk: "Бостандық" },
    { ru: "Жетысуский", kk: "Жетісу" },
    { ru: "Медеуский", kk: "Медеу" },
    { ru: "Наурызбайский", kk: "Наурызбай" },
    { ru: "Турксибский", kk: "Түрксіб" },
  ],
  shymkent: [
    { ru: "Абайский", kk: "Абай" },
    { ru: "Аль-Фарабийский", kk: "Әл-Фараби" },
    { ru: "Енбекшинский", kk: "Еңбекші" },
    { ru: "Каратауский", kk: "Қаратау" },
    { ru: "Туранский", kk: "Тұран" },
  ],
};
export const cityDistricts = (key?: string) => DISTRICTS[key || DEFAULT_CITY] ?? [];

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
