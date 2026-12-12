import { supabase } from "./supabase";

// Отправляем фото на наш сервер (/api/photo): он сам уменьшает, пережимает,
// убирает данные о месте съёмки и кладёт в хранилище. Возвращает путь к файлу.
export async function uploadPhoto(file: Blob, kind: "listing" | "avatar" = "listing"): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("auth");
  const body = new FormData();
  body.append("file", file, "photo");
  body.append("kind", kind);
  const res = await fetch("/api/photo", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.path) throw new Error(json.error ?? `http_${res.status}`);
  return json.path as string;
}
