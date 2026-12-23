// Highest first / Lowest first (or any pair of labels) for a ranked list. The caller keeps the choice
// in the URL. Display order only: ranks and scores never change with it.
import { ArrowDown, ArrowUp } from "lucide-react";

import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

export function OrderToggle({
  asc,
  onChange,
  labels = ["Highest first", "Lowest first"],
  className,
}: {
  asc: boolean;
  onChange: (asc: boolean) => void;
  labels?: [string, string];
  className?: string;
}) {
  const tr = useT();
  return (
    <div className={cn("inline-flex", className)} role="group" aria-label={tr("Order")}>
      {([false, true] as const).map((up) => (
        <button
          key={String(up)}
          type="button"
          aria-pressed={asc === up}
          onClick={() => onChange(up)}
          className={cn(
            "label-mono inline-flex min-h-11 items-center gap-1.5 border px-3 transition-colors md:min-h-9",
            asc === up
              ? "border-signal text-signal"
              : "border-border text-muted-foreground hover:border-signal hover:text-foreground",
          )}
        >
          {up ? (
            <ArrowUp className="size-4" aria-hidden="true" />
          ) : (
            <ArrowDown className="size-4" aria-hidden="true" />
          )}
          {tr(up ? labels[1] : labels[0])}
        </button>
      ))}
    </div>
  );
}
