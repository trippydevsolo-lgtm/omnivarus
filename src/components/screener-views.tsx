// Screener tools: copy a link to the current filters, save them as a view in this browser, and
// download the matching rows as CSV. No account and nothing stored on the server.
import { Link } from "@tanstack/react-router";
import { Bookmark, Check, Download, Link2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useT } from "@/i18n";
import { sameFilters, useSavedViews, viewName, type ScreenerFilters } from "@/lib/saved-views";
import { CSV_MAX_ROWS, csvHref } from "@/lib/screener-csv";
import { cn } from "@/lib/utils";

/** Screener search for a saved view: back to page 1, layout left as the visitor has it. */
function viewSearch(f: ScreenerFilters) {
  return {
    q: f.q,
    sector: f.sector,
    lang: f.lang,
    sort: f.sort,
    asc: f.asc,
    flagged: f.flagged,
    adult: f.adult,
    page: 1,
  };
}

const chip =
  "label-mono inline-flex min-h-10 items-center gap-1.5 border px-3 transition-colors md:min-h-9";

export function ScreenerViews({
  filters,
  total,
  sortLabel,
}: {
  filters: ScreenerFilters;
  total: number;
  sortLabel: (key: string) => string;
}) {
  const tr = useT();
  const { views, save, remove } = useSavedViews();
  const [copied, setCopied] = useState(false);
  const saved = views.some((v) => sameFilters(v, filters));

  const copyLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("page");
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast(tr("Couldn't copy. Copy the address from your browser instead."));
    }
  };

  const capped = total > CSV_MAX_ROWS;

  return (
    <div className="mt-3 border-t border-border/60 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void copyLink()}
          className={cn(chip, "border-border/60 text-foreground/85 hover:text-signal")}
        >
          {copied ? (
            <Check className="size-3.5" aria-hidden="true" />
          ) : (
            <Link2 className="size-3.5" aria-hidden="true" />
          )}
          {copied ? tr("Link copied") : tr("Copy link")}
        </button>
        <button
          type="button"
          disabled={saved}
          onClick={() => {
            save(filters, viewName(filters, sortLabel));
            toast(tr("View saved in this browser"));
          }}
          className={cn(
            chip,
            "border-border/60 text-foreground/85 hover:text-signal disabled:opacity-50 disabled:hover:text-foreground/85",
          )}
        >
          <Bookmark className="size-3.5" aria-hidden="true" />
          {saved ? tr("View saved") : tr("Save view")}
        </button>
        <a
          href={csvHref(filters)}
          download
          rel="nofollow"
          className={cn(chip, "border-border/60 text-foreground/85 hover:text-signal")}
        >
          <Download className="size-3.5" aria-hidden="true" />
          {tr("Download CSV")}
        </a>
        <span className="label-mono text-xs text-muted-foreground">
          {total === 0
            ? tr("No rows to download")
            : capped
              ? tr("CSV holds the top {n} of {total}", {
                  n: CSV_MAX_ROWS,
                  total: total.toLocaleString("en-US"),
                })
              : tr("CSV holds all {total}", { total: total.toLocaleString("en-US") })}
        </span>
      </div>
      {views.length > 0 ? (
        <div className="mt-3">
          <p className="label-mono mb-2 text-muted-foreground">
            {tr("Saved views")}{" "}
            <span className="normal-case text-xs">{tr("(this browser only)")}</span>
          </p>
          <ul className="flex flex-wrap gap-1" aria-label={tr("Saved views")}>
            {views.map((v) => {
              const active = sameFilters(v, filters);
              return (
                <li key={v.id} className="inline-flex">
                  <Link
                    from="/screener"
                    to="/screener"
                    search={(prev) => ({ ...prev, ...viewSearch(v) })}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "label-mono inline-flex min-h-10 max-w-[16rem] items-center truncate border border-r-0 px-2.5 md:min-h-9",
                      active
                        ? "border-signal bg-signal text-primary-foreground"
                        : "border-border text-foreground/80 hover:border-signal hover:text-signal",
                    )}
                  >
                    <span className="truncate">{v.name}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => remove(v.id)}
                    aria-label={tr("Remove saved view {name}", { name: v.name })}
                    className={cn(
                      "inline-flex min-h-10 w-9 items-center justify-center border md:min-h-9",
                      active
                        ? "border-signal text-signal"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
