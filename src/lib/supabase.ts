// Подключение к базе Supabase. Здесь только публичный ключ — он и так виден в браузере.
// Секретный ключ (service_role / sb_secret) никогда не кладём в код сайта.

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const supabase = createClient(url, key);

// Вход по номеру телефона и паролю. Supabase требует email, поэтому номер
// превращаем в служебный адрес вида 77001234567@phone.sheber.kz (письма не отправляются).
export function phoneToEmail(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = "7" + digits;
  if (digits.length === 11 && digits.startsWith("8")) digits = "7" + digits.slice(1);
  return `${digits}@phone.sheber.kz`;
}

export function formatPhone(phone: string) {
  let d = phone.replace(/\D/g, "");
  if (d.length === 10) d = "7" + d;
  if (d.length !== 11) return phone;
  return `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9, 11)}`;
}

// Маленькая копия фото для карточек: «uid/abc.jpg» → «uid/abc_t.jpg»
export function thumbPath(path: string) {
  return path.replace(/\.jpg$/, "_t.jpg");
}

// Пути к файлам вместе с их маленькими копиями — чтобы удалять всё сразу
export function withThumbs(paths: string[]) {
  return paths.flatMap((p) => (p.endsWith(".jpg") && !p.endsWith("_t.jpg") ? [p, thumbPath(p)] : [p]));
}

export function photoUrl(path: string) {
  if (path.startsWith("http")) return path;
  return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
}
