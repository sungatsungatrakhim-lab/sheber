import {
  BookOpen,
  Building2,
  Car,
  Droplet,
  FileText,
  Paintbrush,
  PartyPopper,
  Scissors,
  Sofa,
  Sparkles,
  Truck,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  paint: Paintbrush,
  building: Building2,
  droplet: Droplet,
  zap: Zap,
  sofa: Sofa,
  wrench: Wrench,
  car: Car,
  truck: Truck,
  sparkles: Sparkles,
  scissors: Scissors,
  book: BookOpen,
  party: PartyPopper,
  file: FileText,
};

export function CategoryIcon({ name, size = 22, className = "" }: { name: string; size?: number; className?: string }) {
  const Icon = icons[name] ?? Wrench;
  return <Icon size={size} className={className} aria-hidden="true" />;
}
