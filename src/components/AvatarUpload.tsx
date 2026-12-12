"use client";

// Смена фото профиля: выбрать фото → в окне с круглой рамкой подвинуть и увеличить, как нужно →
// «Сохранить». Сайт вырезает выбранную часть (512×512 px) и загружает в хранилище (папка пользователя).
// Старое фото удаляется.

import { useCallback, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Camera, Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { Avatar, Button } from "./ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { toJpegIfHeic } from "@/lib/heic";

// Вырезаем выбранную пользователем область и сохраняем как JPEG 512×512
async function cropJpeg(src: string, area: Area, size = 512): Promise<Blob> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = src;
  });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, size, size);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("convert");
  return blob;
}

export function AvatarUpload({ name, company }: { name: string; company?: boolean }) {
  const { t } = useI18n();
  const { myId } = useStore();
  const { findPerson, reload } = useData();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = myId ? findPerson(myId)?.avatarUrl : undefined;
  // Окно обрезки
  const [source, setSource] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  const closeCropper = () => {
    if (source) URL.revokeObjectURL(source);
    setSource(null);
  };

  const setAvatar = async (path: string | null) => {
    const { data: old, error: err } = await supabase.rpc("set_my_avatar", { p_path: path });
    if (err) throw err;
    if (old) await supabase.storage.from("photos").remove([old as string]);
    await reload();
  };

  // Выбрали файл → открываем окно обрезки
  const onPick = async (picked?: File) => {
    if (!picked) return;
    setError("");
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    const file = await toJpegIfHeic(picked); // фото с iPhone (HEIC) → JPEG
    setSource(URL.createObjectURL(file));
  };

  const saveCrop = async () => {
    if (!source || !area) return;
    setBusy(true);
    setError("");
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("auth");
      const blob = await cropJpeg(source, area);
      const path = `${auth.user.id}/avatar-${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await supabase.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
      if (upErr) throw upErr;
      await setAvatar(path);
      closeCropper();
    } catch {
      setError(t("avatar.error"));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await setAvatar(null);
    } catch {
      setError(t("avatar.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2 py-2">
      <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label={t("avatar.change")} className="relative">
        <Avatar name={name || "?"} size={96} company={company} personId={myId} />
        <span className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-brand text-white shadow">
          {busy ? <Loader2 size={17} className="animate-spin" /> : <Camera size={17} />}
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          onPick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="flex items-center gap-4 text-sm font-semibold">
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="text-brand hover:underline">
          {current ? t("avatar.change") : t("avatar.add")}
        </button>
        {current && (
          <button type="button" onClick={remove} disabled={busy} className="flex items-center gap-1 text-muted hover:text-danger">
            <Trash2 size={14} /> {t("avatar.remove")}
          </button>
        )}
      </div>
      {error && !source && <p className="text-center text-sm text-danger">{error}</p>}

      {source && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={t("avatar.cropTitle")}>
          <div className="px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))] text-center text-white">
            <div className="font-bold">{t("avatar.cropTitle")}</div>
            <div className="text-sm text-white/70">{t("avatar.cropHint")}</div>
          </div>
          <div className="relative flex-1">
            <Cropper
              image={source}
              crop={crop}
              zoom={zoom}
              minZoom={1}
              maxZoom={4}
              aspect={1}
              cropShape="round"
              showGrid={false}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          </div>
          <div className="space-y-3 bg-black px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
            <div className="flex items-center gap-3 text-white">
              <Minus size={18} aria-hidden="true" />
              <input
                type="range"
                min={1}
                max={4}
                step={0.01}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                aria-label={t("avatar.zoom")}
                className="h-2 flex-1 accent-[#1a8a3a]"
              />
              <Plus size={18} aria-hidden="true" />
            </div>
            {error && <p className="text-center text-sm text-red-300">{error}</p>}
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" className="border-white/40! bg-transparent! text-white!" disabled={busy} onClick={closeCropper}>
                {t("common.cancel")}
              </Button>
              <Button disabled={busy || !area} onClick={saveCrop}>
                {busy ? t("auth.loading") : t("common.save")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
