import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { pageItems, parsePage } from "@/lib/pager";
import { cn } from "@/lib/utils";

import { useT, useNum } from "@/i18n";
type Props = {
  page: number;
  pages: number;
  /** Called with a valid page (1..pages). The caller updates the URL. */
  onPage: (page: number) => void;
  label: string;
  className?: string;
  /** Hide the jump box (e.g. the compact pager above the results). */
  compact?: boolean;
};

const cell =
  "label-mono inline-flex min-h-11 min-w-11 items-center justify-center border px-2 tabular-nums transition-colors md:pointer-fine:min-h-9 md:pointer-fine:min-w-9";
const idle = "border-border text-muted-foreground hover:border-signal hover:text-signal";
const off = "pointer-events-none border-border/50 opacity-40";

/** Numbered pager with First/Last, Prev/Next and a jump-to-page box.
 * Buttons are 44px for touch (phones, and tablets of any width); 36px only with a mouse on wider screens.
 * Phones get Prev/Next with the page box between them; tablets and up see the numbers too. */
export function Pager({ page, pages, onPage, label, className, compact }: Props) {
  const num = useNum();
  const tr = useT();
  const inputId = useId();
  const [draft, setDraft] = useState(String(page));
  useEffect(() => setDraft(String(page)), [page]);
  if (pages <= 1) return null;
  const first = page <= 1;
  const last = page >= pages;

  const jump = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parsePage(draft, pages);
    if (p === null) return setDraft(String(page));
    setDraft(String(p));
    if (p !== page) onPage(p);
  };

  const btn = (to: number, disabled: boolean, aria: string, child: React.ReactNode, extra = "") => (
    <button
      type="button"
      onClick={() => onPage(to)}
      disabled={disabled}
      aria-label={aria}
      className={cn(cell, disabled ? off : idle, extra)}
    >
      {child}
    </button>
  );

  return (
    <nav
      aria-label={label}
      className={cn("flex flex-wrap items-center justify-between gap-3", className)}
    >
      <div className="flex items-center gap-1.5">
        {btn(
          1,
          first,
          "First page",
          <ChevronsLeft className="size-4" aria-hidden="true" />,
          "hidden md:inline-flex",
        )}
        {btn(
          page - 1,
          first,
          "Previous page",
          <>
            <ChevronLeft className="size-4" aria-hidden="true" />
            <span className="ml-1 hidden sm:inline">{tr("Previous")}</span>
          </>,
        )}
        <ol className="hidden items-center gap-1.5 md:flex">
          {pageItems(page, pages).map((it, i) =>
            it === "gap" ? (
              <li
                key={`gap-${i}`}
                aria-hidden="true"
                className="label-mono px-1 text-muted-foreground"
              >
                …
              </li>
            ) : (
              <li key={it}>
                <button
                  type="button"
                  onClick={() => onPage(it)}
                  aria-label={tr("Page {it}", { it })}
                  aria-current={it === page ? "page" : undefined}
                  className={cn(
                    cell,
                    it === page ? "border-signal bg-signal text-background" : idle,
                  )}
                >
                  {it}
                </button>
              </li>
            ),
          )}
        </ol>
        {/* Phone: where you are, between Prev and Next */}
        <span className="label-mono px-2 text-muted-foreground md:hidden" aria-hidden="true">
          {page} / {pages}
        </span>
        {btn(
          page + 1,
          last,
          "Next page",
          <>
            <span className="mr-1 hidden sm:inline">{tr("Next")}</span>
            <ChevronRight className="size-4" aria-hidden="true" />
          </>,
        )}
        {btn(
          pages,
          last,
          "Last page",
          <ChevronsRight className="size-4" aria-hidden="true" />,
          "hidden md:inline-flex",
        )}
      </div>
      {compact ? null : (
        <form onSubmit={jump} className="flex items-center gap-1.5">
          <label htmlFor={inputId} className="label-mono text-muted-foreground">
            {tr("Go to page")}
          </label>
          <input
            id={inputId}
            inputMode="numeric"
            pattern="[0-9]*"
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, "").slice(0, 5))}
            onFocus={(e) => e.currentTarget.select()}
            aria-describedby={`${inputId}-of`}
            className="field min-h-11 w-16 px-2 text-center font-mono tabular-nums md:pointer-fine:min-h-9"
          />
          <span id={`${inputId}-of`} className="label-mono text-muted-foreground">
            {tr("of")} {num(pages)}
          </span>
          <button type="submit" className={cn(cell, idle, "px-3")}>
            {tr("Go")}
          </button>
        </form>
      )}
    </nav>
  );
}
