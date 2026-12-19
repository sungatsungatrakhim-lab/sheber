import {
  BookOpen,
  Building2,
  Car,
  Droplet,
  FileText,
  HeartPulse,
  KeyRound,
  Monitor,
  PawPrint,
  Paintbrush,
  PartyPopper,
  Scissors,
  Sofa,
  Sparkles,
  Trees,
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
  tree: Trees,
  heart: HeartPulse,
  monitor: Monitor,
  paw: PawPrint,
  key: KeyRound,
};

export const ICON_NAMES = Object.keys(icons);

export function CategoryIcon({ name, size = 22, className = "" }: { name: string; size?: number; className?: string }) {
  const Icon = icons[name] ?? Wrench;
  return <Icon size={size} className={className} aria-hidden="true" />;
}
