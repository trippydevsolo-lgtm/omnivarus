// A small "New" mark beside a new page or sector. It expires by date (src/lib/new-badges.ts), so it
// needs no clean-up and never reads or stores anything about the visitor.
import { isNewPage, isNewSector } from "@/lib/new-badges";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";

export function NewTag({
  path,
  sector,
  className,
}: {
  path?: string;
  sector?: string | null;
  className?: string;
}) {
  const tr = useT();
  const now = Date.now();
  const on = path ? isNewPage(path, now) : isNewSector(sector, now);
  if (!on) return null;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center border border-current px-1 font-mono text-[0.6875rem] font-bold uppercase leading-4 tracking-wider",
        className,
      )}
    >
      <span aria-hidden="true">{tr("New")}</span>
      <span className="sr-only">{tr("(new)")}</span>
    </span>
  );
}
