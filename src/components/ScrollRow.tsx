"use client";

// Горизонтальный ряд с прокруткой (категории, подкатегории, вкладки).
// На телефоне листается пальцем, а на компьютере появляются стрелки ‹ ›
// и мягкое затемнение по краям — видно, что дальше есть ещё элементы.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function ScrollRow({
  children,
  className = "",
  ariaLabel,
  role,
  fade = "from-page",
}: {
  children: ReactNode;
  className?: string; // классы самого ряда (flex, gap, отступы)
  ariaLabel?: string;
  role?: string;
  fade?: string; // цвет затемнения по краям = цвет фона под рядом
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    Array.from(el.children).forEach((c) => ro.observe(c));
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [update, children]);

  // листаем примерно на 80% видимой ширины
  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const arrow = (dir: 1 | -1) => (
    <div
      className={`pointer-events-none absolute inset-y-0 z-10 hidden w-16 items-center sm:flex ${
        dir === -1 ? `left-0 justify-start bg-gradient-to-r ${fade} to-transparent` : `right-0 justify-end bg-gradient-to-l ${fade} to-transparent`
      }`}
    >
      <button
        type="button"
        onClick={() => go(dir)}
        aria-label={dir === -1 ? "Назад" : "Дальше"}
        className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white text-ink shadow-md hover:border-brand hover:text-brand"
      >
        {dir === -1 ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}
      </button>
    </div>
  );

  return (
    <div className="relative">
      {edges.left && arrow(-1)}
      <div ref={ref} className={`no-scrollbar overflow-x-auto ${className}`} role={role} aria-label={ariaLabel}>
        {children}
      </div>
      {edges.right && arrow(1)}
    </div>
  );
}
