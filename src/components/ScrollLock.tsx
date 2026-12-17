"use client";

// Пока открыто окно или шторка, страница под ней не прокручивается.
// На iPhone одного overflow:hidden мало — фиксируем body и возвращаем позицию после закрытия.
// Несколько окон подряд считаются: страница разблокируется, когда закрыто последнее.

import { useEffect } from "react";

let locks = 0;
let savedY = 0;

function lock() {
  if (locks++ > 0) return;
  savedY = window.scrollY;
  const b = document.body.style;
  b.position = "fixed";
  b.top = `-${savedY}px`;
  b.left = "0";
  b.right = "0";
  b.width = "100%";
  b.overflow = "hidden";
}

function unlock() {
  if (--locks > 0) return;
  locks = 0;
  const b = document.body.style;
  b.position = "";
  b.top = "";
  b.left = "";
  b.right = "";
  b.width = "";
  b.overflow = "";
  window.scrollTo(0, savedY);
}

export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return;
    lock();
    return unlock;
  }, [active]);
}

export function ScrollLock() {
  useScrollLock(true);
  return null;
}
