import type { ReactNode } from "react";
import { PinGate } from "@/components/PinGate";

// Раздел закрыт PIN-кодом / Face ID, если человек их включил
export default function Layout({ children }: { children: ReactNode }) {
  return <PinGate>{children}</PinGate>;
}
