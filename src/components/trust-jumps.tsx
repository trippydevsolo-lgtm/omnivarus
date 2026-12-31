// Jump links at the top of a dossier's Trust & security tab. The tab holds a dozen panels and runs
// to 6,000px or more on a phone, so one row of links you swipe sideways lets a reader go straight
// to the check they came for. Links only: no panel is folded or hidden by this row.
import { useRef } from "react";

import { EdgeArrows } from "@/components/page-tabs";
import { msg, useT } from "@/i18n";
import { STRIP_SNAP } from "@/lib/tab-strip";
import { fadeClass, useScrollEdges } from "@/lib/use-edge-fade";
import { cn } from "@/lib/utils";

/** Panels every repo gets on Trust & security, in the order they appear on a phone. */
export const TRUST_JUMPS = [
  { id: "trust-integrity", label: msg("Star integrity") },
  { id: "trust-anomaly", label: msg("Anomaly radar") },
  { id: "trust-why", label: msg("Why stars lie") },
  { id: "sector-coverage", label: msg("Coverage for this sector") },
  { id: "built-for-this-repo", label: msg("Built for this repo") },
  { id: "trust-supply", label: msg("Supply chain") },
  { id: "trust-build", label: msg("Build integrity") },
  { id: "trust-secrets", label: msg("Secrets hygiene") },
  { id: "trust-stargazers", label: msg("Star check") },
] as const;

/** Space a jumped-to panel leaves for the site header and the sticky tab bar above it. */
export const TRUST_JUMP_OFFSET = "scroll-mt-[calc(var(--header-h)+5.375rem)]";

export function TrustJumpRow() {
  const tr = useT();
  const strip = useRef<HTMLUListElement>(null);
  const edges = useScrollEdges(strip, null);
  return (
    <nav aria-label={tr("On this page")} className="-mx-4 mb-8 sm:-mx-6">
      <div className="relative">
        <ul
          ref={strip}
          className={cn(
            "flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:px-6 lg:flex-wrap",
            STRIP_SNAP,
            fadeClass(edges),
          )}
        >
          {TRUST_JUMPS.map((j) => (
            <li key={j.id} className="shrink-0 snap-start">
              <a href={`#${j.id}`} className="chip min-h-11 whitespace-nowrap">
                {tr(j.label)}
              </a>
            </li>
          ))}
        </ul>
        <EdgeArrows edges={edges} />
      </div>
    </nav>
  );
}
