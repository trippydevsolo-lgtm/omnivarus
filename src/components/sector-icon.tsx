import {
  Activity,
  Blocks,
  Bot,
  BrainCircuit,
  Braces,
  ChartColumn,
  Cloud,
  Cog,
  Cpu,
  Database,
  FileCode,
  Gamepad2,
  Infinity as InfinityIcon,
  KeyRound,
  Layers,
  LayoutTemplate,
  Monitor,
  Network,
  Package,
  Palette,
  Radar,
  ScanSearch,
  Server,
  ShieldCheck,
  Sigma,
  Smartphone,
  SquareTerminal,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

/** One line icon per sector, drawn in the sector's hue inside the card ring. A sector without its
 *  own icon (a staged one, say) gets the radar. Icons are decorative: the name sits beside them. */
const ICONS: Record<string, LucideIcon> = {
  "AI & Agents": Bot,
  "Coding Agents": SquareTerminal,
  LLMs: BrainCircuit,
  DevTools: Wrench,
  Frameworks: Layers,
  Rust: Cog,
  Go: Zap,
  Python: FileCode,
  TypeScript: Braces,
  Web3: Blocks,
  Cybersecurity: ShieldCheck,
  Databases: Database,
  "Cloud & Infra": Cloud,
  Frontend: LayoutTemplate,
  Mobile: Smartphone,
  GameDev: Gamepad2,
  "Data & Analytics": ChartColumn,
  Observability: Activity,
  DevOps: InfinityIcon,
  "Self-hosted": Server,
  Systems: Cpu,
  "Creative Coding": Palette,
  "Supply Chain": Package,
  "AppSec & Scanners": ScanSearch,
  "Identity & Crypto": KeyRound,
  "Formal Methods": Sigma,
  "Desktop Apps": Monitor,
  "Networking & VPN": Network,
};

export const sectorIcon = (sector: string): LucideIcon => ICONS[sector] ?? Radar;

/** The sector's icon in a cut-corner ring. Set `--hue` on a parent (hueStyle) for its colour. */
export function SectorRing({ sector, className }: { sector: string; className?: string }) {
  const Icon = sectorIcon(sector);
  return (
    <span className={cn("card-ring", className)} aria-hidden="true">
      <Icon className="size-[1.125rem]" strokeWidth={1.5} />
    </span>
  );
}
