"use client";

// Смена фото профиля: выбрать фото → сайт обрезает его в квадрат по центру, уменьшает до 512 px
// и загружает в хранилище (папка пользователя). Старое фото удаляется.

import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { Avatar } from "./ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/data";
import { supabase } from "@/lib/supabase";

async function squareJpeg(file: File, size = 512): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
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

  const setAvatar = async (path: string | null) => {
    const { data: old, error: err } = await supabase.rpc("set_my_avatar", { p_path: path });
    if (err) throw err;
    if (old) await supabase.storage.from("photos").remove([old as string]);
    await reload();
  };

  const onPick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("auth");
      const blob = await squareJpeg(file);
      const path = `${auth.user.id}/avatar-${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await supabase.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
      if (upErr) throw upErr;
      await setAvatar(path);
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
      {error && <p className="text-center text-sm text-danger">{error}</p>}
    </div>
  );
}
