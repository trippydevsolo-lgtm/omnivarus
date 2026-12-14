// The shared building blocks every page uses: tiles, panels, tables, states, breadcrumbs.
import { ChevronRight } from "lucide-react";
import { Children, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Page title block: optional breadcrumbs, a small label, the h1 and an intro. */
export function PageHeader({ label, title, intro, crumbs, children }: { label: string; title: ReactNode; intro?: ReactNode; crumbs?: ReactNode; children?: ReactNode }) {
  return (
    <header>
      {crumbs}
      <p className="label-mono text-signal">// {label}</p>
      <h1 className="mt-2 break-words font-display text-4xl font-black uppercase leading-none sm:text-6xl">{title}</h1>
      {intro ? <p className="mt-4 max-w-2xl text-muted-foreground">{intro}</p> : null}
      {children}
    </header>
  );
}

/** Breadcrumb trail. Pass links and a final plain label as children. */
export function Breadcrumbs({ children }: { children: ReactNode }) {
  const items = Children.toArray(children);
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="label-mono flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
        {items.map((item, i) => (
          <li key={i} className="inline-flex min-w-0 items-center gap-1.5 [&_a:hover]:text-signal [&_a]:text-foreground/80">
            {i > 0 ? <ChevronRight className="size-3 shrink-0" aria-hidden="true" /> : null}
            <span className="truncate" aria-current={i === items.length - 1 ? "page" : undefined}>{item}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Grid of tiles with hairline dividers. Empty trailing cells stay blank. */
export function TileGrid({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <dl className={cn("grid border-l border-t border-border [&>*]:border-b [&>*]:border-r [&>*]:border-border", className)}>
      {children}
    </dl>
  );
}

/** One number with a label. `pending` shows the warming-up state instead of an empty value. */
export function Tile({ label, value, hint, tone, pending, className }: {
  label: string;
  value?: ReactNode;
  hint?: string | undefined;
  tone?: "signal" | "hot" | "muted" | undefined;
  pending?: boolean | undefined;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 bg-background p-4", className)}>
      <dt className="label-mono text-muted-foreground">{label}</dt>
      {pending ? (
        <dd className="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground">
          <span className="size-1.5 animate-pulse rounded-full bg-signal" aria-hidden="true" />
          Warming up
        </dd>
      ) : (
        <dd className={cn("num mt-1 break-words text-2xl", tone === "signal" && "text-signal", tone === "hot" && "text-hot", tone === "muted" && "text-muted-foreground")}>
          {value}
        </dd>
      )}
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** A titled block with an optional footnote. */
export function Panel({ title, note, id, children, className }: { title: string; note?: string | undefined; id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={cn("min-w-0", className)}>
      <h3 className="label-mono text-signal">// {title}</h3>
      <div className="mt-4">{children}</div>
      {note ? <p className="mt-3 text-xs text-muted-foreground">{note}</p> : null}
    </section>
  );
}

/** Empty, loading, warming-up and error messages: one look everywhere. */
export function StateBox({ kind = "empty", children, className }: { kind?: "empty" | "loading" | "warming" | "error"; children: ReactNode; className?: string }) {
  return (
    <p
      role={kind === "error" ? "alert" : undefined}
      className={cn(
        "label-mono flex items-center gap-2.5 border border-dashed border-border bg-background p-6",
        kind === "error" ? "text-warn" : "text-muted-foreground",
        className,
      )}
    >
      {kind === "loading" || kind === "warming" ? <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-signal" aria-hidden="true" /> : null}
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Table styles shared by every data table. */
export const T = {
  wrap: "relative overflow-x-auto border border-border",
  table: "w-full text-sm",
  head: "bg-surface",
  headRow: "border-b border-border",
  th: "label-mono px-3 py-3 text-left font-normal text-muted-foreground",
  thNum: "label-mono px-3 py-3 text-right font-normal text-muted-foreground",
  row: "border-b border-border bg-background last:border-b-0 hover:bg-accent/50",
  td: "px-3 py-3",
  tdNum: "px-3 py-3 text-right font-mono tabular-nums",
} as const;

/** Horizontal bars for a ranked breakdown. */
export function Bars({ rows, hue }: { rows: { label: string; count: number; suffix?: string }[]; hue?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (rows.length === 0) return <StateBox>No data yet.</StateBox>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_3.5rem] items-center gap-3">
          <span className="truncate font-mono text-sm">{r.label}</span>
          <span className="h-3 bg-muted"><span className={cn("block h-full", hue ? "hue-bg" : "bg-signal")} style={{ width: `${(r.count / max) * 100}%` }} /></span>
          <span className="text-right font-mono text-sm tabular-nums text-muted-foreground">{r.suffix ?? r.count}</span>
        </li>
      ))}
    </ul>
  );
}

/** On phones the children become a swipeable row; from tablets up, a two-column grid. */
export function SwipeRow({ children }: { children: ReactNode }) {
  return (
    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 items-start gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-10 sm:gap-y-12 sm:overflow-visible sm:px-0 sm:pb-0 [&>*]:w-[86%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-auto">
      {children}
    </div>
  );
}
