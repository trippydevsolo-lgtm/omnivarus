// Add-to-compare button and the floating tray that collects up to four repos from any page.
import { Link, useLocation } from "@tanstack/react-router";
import { GitCompareArrows, X } from "lucide-react";
import { toast } from "sonner";

import {
  clearTray,
  compareSearch,
  toggleTray,
  TRAY_MAX,
  useCompareTray,
} from "@/hooks/use-compare-tray";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";
export function CompareButton({ fullName, withLabel }: { fullName: string; withLabel?: boolean }) {
  const tr = useT();
  const tray = useCompareTray();
  const inTray = tray.some((n) => n.toLowerCase() === fullName.toLowerCase());
  return (
    <button
      type="button"
      aria-pressed={inTray}
      title={inTray ? tr("In compare") : tr("Add to compare")}
      aria-label={
        withLabel
          ? undefined
          : inTray
            ? tr("Remove {fullName} from compare", { fullName })
            : tr("Add {fullName} to compare", { fullName })
      }
      onClick={() => {
        const r = toggleTray(fullName);
        if (r === "full")
          toast(
            tr("The compare tray holds {trayMax} repos. Remove one first.", { trayMax: TRAY_MAX }),
          );
        else if (r === "added") toast(tr("Added {fullName} to compare", { fullName }));
        else if (r === "removed") toast(tr("Removed {fullName} from compare", { fullName }));
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 border px-2 py-1.5 transition-colors hover:border-signal hover:text-signal",
        withLabel ? "min-h-11 min-w-11 px-3" : "min-h-9 min-w-9",
        inTray ? "border-signal text-signal" : "border-border text-muted-foreground",
      )}
    >
      <GitCompareArrows className="size-4" aria-hidden="true" />
      {withLabel ? (
        // Phones show the icon only; the words stay for screen readers and wider screens.
        <span className="label-mono max-sm:sr-only">
          {inTray ? tr("In compare") : tr("Add to compare")}
          <span className="sr-only"> {fullName}</span>
        </span>
      ) : null}
    </button>
  );
}

export function CompareTray() {
  const tr = useT();
  const tray = useCompareTray();
  const { pathname } = useLocation();
  if (tray.length === 0 || pathname === "/compare") return null;
  return (
    <aside
      aria-label={tr("Compare tray")}
      data-above-tabbar=""
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-4 z-30 max-w-[calc(100vw-5.5rem)] overlay p-1.5 backdrop-blur-md md:bottom-6 md:left-6 md:max-w-[calc(100vw-7rem)]"
    >
      <div className="flex flex-nowrap items-center gap-1.5">
        <span className="label-mono shrink-0 whitespace-nowrap px-1 text-signal">
          {tr("Compare {length}", { length: tray.length })}/{TRAY_MAX}
        </span>
        {tray.map((n) => (
          <span
            key={n}
            className="chip hidden max-w-[11rem] gap-1 pr-1 font-mono normal-case lg:inline-flex"
          >
            <span className="truncate">{n}</span>
            <button
              type="button"
              onClick={() => toggleTray(n)}
              aria-label={tr("Remove {n} from compare", { n })}
              className="inline-flex size-6 items-center justify-center hover:text-warn"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </span>
        ))}
        <Link
          to="/compare"
          search={compareSearch(tray)}
          aria-disabled={tray.length < 2}
          onClick={(e) => {
            if (tray.length < 2) {
              e.preventDefault();
              toast("Add one more repo to compare.");
            }
          }}
          className="btn-solid shrink-0 whitespace-nowrap"
        >
          {tray.length < 2 ? tr("Add 1 more") : tr("Compare now")}
        </Link>
        <button
          type="button"
          onClick={clearTray}
          aria-label={tr("Clear the compare tray")}
          className="btn-ghost shrink-0 px-2"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
