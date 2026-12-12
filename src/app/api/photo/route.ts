// Серверная обработка фото: любое загруженное фото проходит через сервер.
// Сервер поворачивает его по EXIF, уменьшает, пережимает в JPEG и стирает
// метаданные (в том числе GPS-координаты, где было снято фото).
// В хранилище фото кладётся от имени самого пользователя (его токен),
// поэтому действуют обычные правила доступа: только в свою папку.
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

export const runtime = "nodejs";

const MAX_INPUT = 15 * 1024 * 1024; // больше 15 МБ не принимаем

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return fail(401, "auth");

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth } = await supabase.auth.getUser(token);
  const uid = auth.user?.id;
  if (!uid) return fail(401, "auth");

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const kind = form?.get("kind") === "avatar" ? "avatar" : "listing";
  if (!(file instanceof Blob)) return fail(400, "no_file");
  if (file.size > MAX_INPUT) return fail(413, "too_big");

  const input = Buffer.from(await file.arrayBuffer());
  const id = crypto.randomUUID();
  const uploads: { path: string; data: Buffer }[] = [];
  try {
    // limitInputPixels защищает сервер от «бомб» — картинок огромного размера
    const base = () => sharp(input, { limitInputPixels: 60_000_000 }).rotate();
    if (kind === "avatar") {
      const data = await base().resize(512, 512, { fit: "cover" }).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
      uploads.push({ path: `${uid}/avatar-${id}.jpg`, data });
    } else {
      const big = await base().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
      const small = await base().resize(480, 480, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 75, mozjpeg: true }).toBuffer();
      uploads.push({ path: `${uid}/${id}.jpg`, data: big }, { path: `${uid}/${id}_t.jpg`, data: small });
    }
  } catch {
    return fail(415, "bad_image"); // файл не является картинкой или формат не поддерживается
  }

  for (const u of uploads) {
    const { error } = await supabase.storage.from("photos").upload(u.path, u.data, { contentType: "image/jpeg" });
    if (error) return fail(500, "storage");
  }
  return NextResponse.json({ path: uploads[0].path, size: uploads[0].data.length });
}
