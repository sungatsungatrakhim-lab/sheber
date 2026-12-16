// Тестовые данные для первой версии интерфейса.
// На следующем этапе они будут приходить из базы Supabase.

import type { Text } from "./catalog";

export type AccountType = "user" | "master" | "company";
export type ServiceFormat = "onsite" | "atMaster" | "remote";

export interface Person {
  id: string;
  name: string;
  type: AccountType;
  rating?: number;
  reviews?: number;
  years?: number;
  completed?: number;
  verified?: boolean;
  online?: boolean;
  phone?: string;
  blocked?: boolean;
  avatarUrl?: string; // фото профиля из хранилища
  pro?: boolean; // действует тариф PRO (значок PRO, приоритет в каталоге)
}

export interface Service {
  id: string;
  title: Text;
  description: Text;
  subId: string;
  ownerId: string;
  priceFrom?: number;
  priceTo?: number;
  negotiable?: boolean;
  city?: string; // ключ города (uralsk, astana…), по умолчанию Уральск
  district: Text;
  format: ServiceFormat;
  photos: number;
  photoUrls?: string[]; // настоящие фото из хранилища
  photoPaths?: string[]; // пути к файлам в хранилище (для редактирования)
  top?: boolean;
  boostedUntil?: number; // продвижение PRO действует до
  status?: ListingStatus;
  rejectReason?: string;
  createdAt: number; // для сортировки «новые»
}

export type ListingStatus = "pending" | "approved" | "rejected" | "archived" | "expired";

export type OrderWhen = "urgent" | "today" | "tomorrow" | "3days" | "7days" | "any";

export interface Order {
  id: string;
  title: Text;
  description: Text;
  subId: string;
  customerId: string;
  budgetFrom?: number;
  budgetTo?: number;
  negotiable?: boolean;
  city?: string; // ключ города (uralsk, astana…), по умолчанию Уральск
  district: Text;
  when: OrderWhen;
  deadline: Text;
  photos: number;
  photoUrls?: string[];
  photoPaths?: string[];
  responses: string[]; // id мастеров/компаний (видит только заказчик)
  responsesCount?: number;
  chosenId?: string;
  closedAt?: number; // заказ завершён или отменён
  activeUntil?: number; // до какого момента заказ в каталоге (7 дней после одобрения)
  extended?: boolean; // бесплатное продление уже использовано
  offerUntil?: number; // срок истёк: до этого момента можно продлить, потом заказ удалится
  status?: ListingStatus;
  rejectReason?: string;
  createdAt: number;
}

export interface Review {
  id: string;
  targetId: string;
  author: string;
  rating: number;
  text: Text;
  date: string;
  dealId?: string; // отзыв по завершённому заказу
  authorId?: string;
  published?: boolean; // false — ждёт оценки второй стороны (видит только автор)
}

export interface ChatMessage {
  id: string;
  fromMe: boolean;
  text: Text;
  time: string;
}

export interface Chat {
  id: string;
  withId: string;
  kind: "service" | "order";
  refId: string; // id услуги или заказа
  last: Text;
  time: Text;
  unread: number;
  messages: ChatMessage[];
}

export const people: Person[] = [
  { id: "azamat", name: "Азамат К.", type: "master", rating: 4.9, reviews: 128, years: 6, completed: 320, verified: true, online: true },
  { id: "ruslan", name: "Руслан Т.", type: "master", rating: 4.8, reviews: 96, years: 4, completed: 210, verified: true },
  { id: "timur", name: "Тимур А.", type: "master", rating: 4.7, reviews: 54, years: 4, completed: 160 },
  { id: "sergey", name: "Сергей М.", type: "master", rating: 4.7, reviews: 74, years: 5, completed: 190 },
  { id: "aigerim", name: "Айгерим С.", type: "master", rating: 5.0, reviews: 41, years: 3, completed: 95, verified: true },
  { id: "stroypro", name: "«СтройПро» ТОО", type: "company", rating: 4.8, reviews: 256, years: 9, completed: 480, verified: true },
  { id: "bk", name: "«БК» строительная компания", type: "company", rating: 4.6, reviews: 63, years: 7, completed: 140, verified: true },
  { id: "dima", name: "Дима Е.", type: "user" },
  { id: "aslan", name: "Аслан Т.", type: "user" },
  { id: "erlan", name: "Ерлан Т.", type: "user" },
  { id: "madina", name: "Мадина Ж.", type: "user" },
];

export const findPerson = (id: string) => people.find((p) => p.id === id);

const day = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-10T10:00:00").getTime();

export const services: Service[] = [
  {
    id: "s1",
    title: { ru: "Ремонт ванной под ключ", kk: "Жуынатын бөлмені толық жөндеу" },
    description: {
      ru: "Выполняю ремонт ванной комнаты под ключ: демонтаж, выравнивание стен, гидроизоляция, укладка плитки, сантехника, освещение и финишная отделка. Качественно и в срок — обычно 2–5 дней.",
      kk: "Жуынатын бөлмені толық жөндеп, дайын күйінде тапсырамын: бөлшектеу, қабырғаларды тегістеу, гидрооқшаулау, плитка, сантехника, жарықтандыру және әрлеу. Сапалы және мерзімінде — әдетте 2–5 күн.",
    },
    subId: "repair-1",
    ownerId: "azamat",
    priceFrom: 50000,
    priceTo: 150000,
    district: { ru: "Центр", kk: "Орталық" },
    format: "onsite",
    photos: 10,
    top: true,
    createdAt: now - 20 * day,
  },
  {
    id: "s2",
    title: { ru: "Установка кондиционеров", kk: "Кондиционер орнату" },
    description: {
      ru: "Установка и подключение кондиционеров любой сложности. Помощь в подборе оборудования, гарантия на работу.",
      kk: "Кез келген күрделіліктегі кондиционерлерді орнату және қосу. Жабдық таңдауға көмек, жұмысқа кепілдік.",
    },
    subId: "plumbing-16",
    ownerId: "ruslan",
    priceFrom: 35000,
    district: { ru: "Деркул", kk: "Деркөл" },
    format: "onsite",
    photos: 6,
    top: true,
    createdAt: now - 12 * day,
  },
  {
    id: "s3",
    title: { ru: "Натяжные потолки", kk: "Тартылмалы төбелер" },
    description: {
      ru: "Матовые, глянцевые и тканевые потолки. Замер бесплатно, монтаж за 1 день.",
      kk: "Күңгірт, жылтыр және матадан жасалған төбелер. Өлшеу тегін, монтаж 1 күнде.",
    },
    subId: "repair-7",
    ownerId: "sergey",
    priceFrom: 3500,
    district: { ru: "Самал", kk: "Самал" },
    format: "onsite",
    photos: 8,
    createdAt: now - 6 * day,
  },
  {
    id: "s4",
    title: { ru: "Электромонтажные работы", kk: "Электр монтаждау жұмыстары" },
    description: {
      ru: "Замена проводки, установка розеток и выключателей, монтаж освещения, сборка электрощитов.",
      kk: "Сымдарды ауыстыру, розетка мен ажыратқыштарды орнату, жарықтандыру монтажы, электр қалқандарын жинау.",
    },
    subId: "electric-1",
    ownerId: "timur",
    priceFrom: 20000,
    priceTo: 60000,
    district: { ru: "Желаевский", kk: "Желаев" },
    format: "onsite",
    photos: 0,
    createdAt: now - 3 * day,
  },
  {
    id: "s5",
    title: { ru: "Строительство домов под ключ", kk: "Үйлерді толық дайын күйінде салу" },
    description: {
      ru: "Строим частные дома от фундамента до отделки. Своя бригада и техника, договор и смета.",
      kk: "Жеке үйлерді іргетастан бастап әрлеуге дейін саламыз. Өз бригадамыз бен техникамыз, шарт және смета.",
    },
    subId: "construction-1",
    ownerId: "stroypro",
    negotiable: true,
    district: { ru: "Зачаганск", kk: "Зачаған" },
    format: "onsite",
    photos: 12,
    top: true,
    createdAt: now - 30 * day,
  },
  {
    id: "s6",
    title: { ru: "Маникюр и педикюр на дому", kk: "Үйде маникюр және педикюр" },
    description: {
      ru: "Аппаратный маникюр, покрытие гель-лаком, педикюр. Стерильные инструменты.",
      kk: "Аппараттық маникюр, гель-лак жабу, педикюр. Стерильді құралдар.",
    },
    subId: "beauty-3",
    ownerId: "aigerim",
    priceFrom: 6000,
    priceTo: 12000,
    district: { ru: "Центр", kk: "Орталық" },
    format: "atMaster",
    photos: 9,
    createdAt: now - 1 * day,
  },
  {
    id: "s7",
    title: { ru: "Сборка и ремонт мебели", kk: "Жиһаз құрастыру және жөндеу" },
    description: {
      ru: "Соберу шкафы, кухни, кровати любых производителей. Мелкий ремонт мебели.",
      kk: "Кез келген өндірушінің шкафтарын, ас үйлерін, төсектерін құрастырамын. Жиһазды ұсақ жөндеу.",
    },
    subId: "furniture-2",
    ownerId: "azamat",
    priceFrom: 5000,
    district: { ru: "Центр", kk: "Орталық" },
    format: "onsite",
    photos: 4,
    createdAt: now - 9 * day,
  },
  {
    id: "s8",
    title: { ru: "Ремонт офисов и коммерческих помещений", kk: "Кеңселер мен коммерциялық үй-жайларды жөндеу" },
    description: {
      ru: "Комплексный ремонт офисов: проект, смета, отделка, электрика, сдача объекта в срок.",
      kk: "Кеңселерді кешенді жөндеу: жоба, смета, әрлеу, электрика, нысанды мерзімінде тапсыру.",
    },
    subId: "repair-15",
    ownerId: "bk",
    priceFrom: 2000000,
    district: { ru: "Центр", kk: "Орталық" },
    format: "onsite",
    photos: 7,
    createdAt: now - 15 * day,
  },
];

export const orders: Order[] = [
  {
    id: "o1",
    title: { ru: "Протекает труба под раковиной", kk: "Раковина астындағы құбыр ағып тұр" },
    description: {
      ru: "Нужно срочно устранить течь в ванной. Желательно сегодня.",
      kk: "Жуынатын бөлмедегі ағуды шұғыл жою керек. Бүгін болса жақсы.",
    },
    subId: "plumbing-3",
    customerId: "madina",
    budgetFrom: 10000,
    budgetTo: 25000,
    district: { ru: "4 микрорайон", kk: "4-шағынаудан" },
    when: "urgent",
    deadline: { ru: "Сегодня, до 18:00", kk: "Бүгін, 18:00-ге дейін" },
    photos: 3,
    responses: ["timur"],
    createdAt: now - 2 * 60 * 60 * 1000,
  },
  {
    id: "o2",
    title: { ru: "Сборка мебели", kk: "Жиһаз құрастыру" },
    description: {
      ru: "Нужно собрать шкаф-купе и комод. Мебель на месте.",
      kk: "Шкаф-купе мен комодты құрастыру керек. Жиһаз орнында.",
    },
    subId: "furniture-2",
    customerId: "erlan",
    budgetTo: 15000,
    district: { ru: "Центр", kk: "Орталық" },
    when: "tomorrow",
    deadline: { ru: "Завтра, после 14:00", kk: "Ертең, 14:00-ден кейін" },
    photos: 0,
    responses: [],
    createdAt: now - 5 * 60 * 60 * 1000,
  },
  {
    id: "o3",
    title: { ru: "Ремонт ванной комнаты", kk: "Жуынатын бөлмені жөндеу" },
    description: {
      ru: "Нужно сделать ремонт ванной под ключ. Демонтаж старой плитки, гидроизоляция, укладка плитки, установка сантехники, мебели и освещения. Площадь — около 5 м².",
      kk: "Жуынатын бөлмені толық жөндеу керек. Ескі плитканы бөлшектеу, гидрооқшаулау, плитка төсеу, сантехника, жиһаз бен жарықтандыруды орнату. Ауданы — шамамен 5 м².",
    },
    subId: "repair-1",
    customerId: "dima",
    budgetFrom: 150000,
    budgetTo: 150000,
    district: { ru: "Центр", kk: "Орталық" },
    when: "7days",
    deadline: { ru: "До 20 декабря", kk: "20 желтоқсанға дейін" },
    photos: 5,
    responses: ["azamat", "ruslan", "timur"],
    createdAt: now - 1 * day,
  },
  {
    id: "o4",
    title: { ru: "Строительство дома", kk: "Үй салу" },
    description: {
      ru: "Ищу бригаду для строительства частного дома под ключ.",
      kk: "Жеке үйді толық дайын күйінде салатын бригада іздеймін.",
    },
    subId: "construction-1",
    customerId: "aslan",
    budgetFrom: 5000000,
    district: { ru: "п. Зачаганск", kk: "Зачаған кенті" },
    when: "any",
    deadline: { ru: "Срок: до 2 месяцев", kk: "Мерзімі: 2 айға дейін" },
    photos: 2,
    responses: ["stroypro"],
    createdAt: now - 3 * day,
  },
  {
    id: "o5",
    title: { ru: "Ремонт офиса", kk: "Кеңсені жөндеу" },
    description: {
      ru: "Комплексный ремонт офиса 120 м².",
      kk: "Кеңсені 120 м² кешенді жөндеу.",
    },
    subId: "repair-15",
    customerId: "aslan",
    budgetFrom: 2000000,
    district: { ru: "Центр", kk: "Орталық" },
    when: "7days",
    deadline: { ru: "Срок: до 30 дней", kk: "Мерзімі: 30 күнге дейін" },
    photos: 4,
    responses: [],
    createdAt: now - 2 * day,
  },
  {
    id: "o6",
    title: { ru: "Покраска стен в квартире", kk: "Пәтердегі қабырғаларды бояу" },
    description: {
      ru: "Нужно покрасить стены в двух комнатах. Материал не предоставляется.",
      kk: "Екі бөлмедегі қабырғаларды бояу керек. Материал берілмейді.",
    },
    subId: "repair-3",
    customerId: "erlan",
    budgetFrom: 50000,
    budgetTo: 80000,
    district: { ru: "4 микрорайон", kk: "4-шағынаудан" },
    when: "3days",
    deadline: { ru: "В течение 3 дней", kk: "3 күн ішінде" },
    photos: 2,
    responses: ["sergey"],
    createdAt: now - 8 * 60 * 60 * 1000,
  },
  {
    id: "o7",
    title: { ru: "Диагностика и ремонт авто", kk: "Авто диагностика және жөндеу" },
    description: {
      ru: "Проблема с двигателем. Желательно с выездом.",
      kk: "Қозғалтқышта ақау бар. Шақыртумен болса жақсы.",
    },
    subId: "auto-1",
    customerId: "dima",
    budgetFrom: 20000,
    budgetTo: 50000,
    district: { ru: "Центр", kk: "Орталық" },
    when: "tomorrow",
    deadline: { ru: "Завтра, после 12:00", kk: "Ертең, 12:00-ден кейін" },
    photos: 0,
    responses: [],
    createdAt: now - 4 * 60 * 60 * 1000,
  },
  {
    id: "o8",
    title: { ru: "Репетитор по математике для ЕНТ", kk: "ҰБТ-ға математика репетиторы" },
    description: {
      ru: "Нужен репетитор для ученика 11 класса, 2 раза в неделю.",
      kk: "11-сынып оқушысына аптасына 2 рет репетитор керек.",
    },
    subId: "education-8",
    customerId: "madina",
    negotiable: true,
    district: { ru: "Самал", kk: "Самал" },
    when: "7days",
    deadline: { ru: "С понедельника", kk: "Дүйсенбіден бастап" },
    photos: 0,
    responses: [],
    createdAt: now - 6 * 60 * 60 * 1000,
  },
];

export const reviews: Review[] = [
  { id: "r1", targetId: "azamat", author: "Дима Е.", rating: 5, text: { ru: "Сделал ванную быстрее, чем обещал. Аккуратно и чисто.", kk: "Жуынатын бөлмені уәде еткеннен тез жасады. Ұқыпты және таза." }, date: "02.12.2026" },
  { id: "r2", targetId: "azamat", author: "Мадина Ж.", rating: 5, text: { ru: "Всё объяснил, помог выбрать плитку. Рекомендую!", kk: "Бәрін түсіндірді, плитка таңдауға көмектесті. Ұсынамын!" }, date: "18.11.2026" },
  { id: "r3", targetId: "ruslan", author: "Ерлан Т.", rating: 5, text: { ru: "Установил кондиционер за 2 часа, всё работает.", kk: "Кондиционерді 2 сағатта орнатты, бәрі жұмыс істейді." }, date: "10.11.2026" },
  { id: "r4", targetId: "stroypro", author: "Аслан Т.", rating: 4, text: { ru: "Хорошая бригада, немного задержали сроки.", kk: "Жақсы бригада, мерзімді сәл кешіктірді." }, date: "01.11.2026" },
];

export const chats: Chat[] = [
  {
    id: "c1",
    withId: "azamat",
    kind: "service",
    refId: "s1",
    last: { ru: "Да, договорились. Четверг, 15:00.", kk: "Иә, болады. Бейсенбіге 15:00-ге келісейік." },
    time: { ru: "10:24", kk: "10:24" },
    unread: 2,
    messages: [
      { id: "m1", fromMe: true, text: { ru: "Здравствуйте! Интересует ремонт ванной. Сколько стоит и в какие сроки?", kk: "Сәлеметсіз бе! Жуынатын бөлмені жөндеу қызықтырады. Құны қанша және қандай мерзімде?" }, time: "10:12" },
      { id: "m2", fromMe: false, text: { ru: "Здравствуйте! Стоимость зависит от объёма работ. В среднем от 50 000 до 150 000 ₸. Срок — 2–5 дней.", kk: "Сәлеметсіз бе! Құны жұмыс көлеміне байланысты. Орта есеппен 50 000 ₸-ден 150 000 ₸-ге дейін. Мерзімі — 2–5 күн." }, time: "10:18" },
      { id: "m3", fromMe: true, text: { ru: "Отлично. Сможете приехать на замер на этой неделе?", kk: "Керемет. Осы аптада өлшеуге келе аласыз ба?" }, time: "10:20" },
      { id: "m4", fromMe: false, text: { ru: "Да, могу в четверг после 15:00. Удобно?", kk: "Иә, бейсенбі күні 15:00-ден кейін келе аламын. Ыңғайлы ма?" }, time: "10:24" },
    ],
  },
  {
    id: "c2",
    withId: "ruslan",
    kind: "service",
    refId: "s2",
    last: { ru: "Пришлите адрес и удобное время.", kk: "Мекенжай мен ыңғайлы уақытты жіберіңізші." },
    time: { ru: "Вчера", kk: "Кеше" },
    unread: 1,
    messages: [
      { id: "m1", fromMe: true, text: { ru: "Добрый день! Нужно установить кондиционер в спальне.", kk: "Қайырлы күн! Жатын бөлмеге кондиционер орнату керек." }, time: "18:02" },
      { id: "m2", fromMe: false, text: { ru: "Пришлите адрес и удобное время.", kk: "Мекенжай мен ыңғайлы уақытты жіберіңізші." }, time: "18:10" },
    ],
  },
  {
    id: "c3",
    withId: "sergey",
    kind: "order",
    refId: "o6",
    last: { ru: "Спасибо! Подумаю и напишу позже.", kk: "Рахмет! Ойланып, кейін жазамын." },
    time: { ru: "20 нояб.", kk: "20 қар." },
    unread: 0,
    messages: [
      { id: "m1", fromMe: false, text: { ru: "Могу покрасить стены за 2 дня, 70 000 ₸.", kk: "Қабырғаларды 2 күнде боя аламын, 70 000 ₸." }, time: "12:40" },
      { id: "m2", fromMe: true, text: { ru: "Спасибо! Подумаю и напишу позже.", kk: "Рахмет! Ойланып, кейін жазамын." }, time: "12:55" },
    ],
  },
  {
    id: "c4",
    withId: "bk",
    kind: "order",
    refId: "o5",
    last: { ru: "Подготовим смету и отправим сегодня.", kk: "Смета дайындап, бүгін жібереміз." },
    time: { ru: "18 нояб.", kk: "18 қар." },
    unread: 0,
    messages: [
      { id: "m1", fromMe: false, text: { ru: "Подготовим смету и отправим сегодня.", kk: "Смета дайындап, бүгін жібереміз." }, time: "09:30" },
    ],
  },
];

export const formatPrice = (n: number) => n.toLocaleString("ru-RU").replace(/ |,/g, " ") + " ₸";
