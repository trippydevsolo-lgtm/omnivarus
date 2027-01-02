// The shared building blocks every page uses: tiles, panels, tables, states, breadcrumbs.
import { Link } from "@tanstack/react-router";
import { docsTo } from "@/lib/docs-topics";
import { ChevronRight } from "lucide-react";
import { Children, type ReactNode } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GLOSSARY, type GlossaryKey } from "@/lib/glossary";

import { cn } from "@/lib/utils";

import { msg, useT } from "@/i18n";
/** A small "?" button that opens a plain-language explanation of a term. */
export function InfoTip({ term, className }: { term: GlossaryKey; className?: string }) {
  const tr = useT();
  const g = GLOSSARY[term];
  return (
    <Popover>
      <PopoverTrigger
        aria-label={tr("What is {title}?", { title: tr(g.title) })}
        className={cn(
          // A small filled square with the site's cut corner (v3 part 5), not a round icon. The
          // tile is an inner span because clip-path would also clip the button's 36px tap area.
          "relative inline-flex size-6 shrink-0 items-center justify-center align-middle text-muted-foreground transition-colors after:absolute after:-inset-1.5 hover:text-signal data-[state=open]:text-signal",
          className,
        )}
      >
        <span
          aria-hidden="true"
          className="well inline-flex size-[1.125rem] items-center justify-center font-mono text-[0.6875rem] leading-none font-medium"
        >
          ?
        </span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        className="w-72 max-w-[calc(100vw-1.5rem)] rounded-none border-border bg-popover p-4 text-left font-sans text-sm normal-case tracking-normal"
      >
        <p className="label-mono text-muted-foreground">{tr(g.title)}</p>
        <p className="mt-2 leading-relaxed text-popover-foreground">{tr(g.body)}</p>
        <Link
          {...docsTo(g.anchor)}
          className="label-mono mt-3 inline-block text-foreground underline underline-offset-4 hover:text-signal"
        >
          {tr("Read the method")}
        </Link>
      </PopoverContent>
    </Popover>
  );
}

/**
 * An explanation that used to live in a mouse-only title attribute. The visible value is the
 * trigger, so a tap, a click or Enter opens the note on phones and keyboards too; it is marked
 * with a dotted underline so people can tell it explains something.
 */
export function TapTip({
  note,
  children,
  className,
}: {
  note: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          "relative inline cursor-help underline decoration-dotted decoration-muted-foreground/60 underline-offset-4 after:absolute after:-inset-1.5 hover:decoration-signal data-[state=open]:decoration-signal",
          className,
        )}
      >
        {children}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        className="w-64 max-w-[calc(100vw-1.5rem)] rounded-none border-border bg-popover p-3 text-left font-sans text-sm normal-case leading-relaxed tracking-normal text-popover-foreground"
      >
        {note}
      </PopoverContent>
    </Popover>
  );
}

/** Page title block: optional breadcrumbs, a small label, the h1 and an intro. */
export function PageHeader({
  label,
  title,
  intro,
  crumbs,
  compact,
  children,
}: {
  label: string;
  title: ReactNode;
  intro?: ReactNode;
  crumbs?: ReactNode;
  /** On phones: no label and a smaller title, for subpages whose own heading follows right below. */
  compact?: boolean;
  children?: ReactNode;
}) {
  return (
    // Centered like the landing page (1 Jan 2027): breadcrumbs, label, h1, intro and any links or
    // buttons passed in. Section headings further down each page stay aligned with their content.
    <header className="text-center [&_.flex]:justify-center [&_nav_ol]:justify-center">
      {crumbs}
      <p className={cn("label-mono text-muted-foreground", compact && "hidden sm:block")}>
        <span className="text-signal">//</span> {label}
      </p>
      <h1
        className={cn(
          "mt-2 break-words uppercase",
          compact ? "display-md sm:display-xl" : "display-xl",
        )}
      >
        {title}
      </h1>
      {intro ? <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">{intro}</p> : null}
      {children}
    </header>
  );
}

/** Breadcrumb trail. Pass links and a final plain label as children. */
export function Breadcrumbs({ children }: { children: ReactNode }) {
  const tr = useT();
  const items = Children.toArray(children);
  return (
    <nav aria-label={tr("Breadcrumb")} className="mb-6">
      <ol className="label-mono flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
        {items.map((item, i) => (
          <li
            key={i}
            className="inline-flex min-w-0 items-center gap-1.5 [&_a:hover]:text-signal [&_a]:inline-flex [&_a]:min-h-6 [&_a]:items-center [&_a]:text-foreground/80"
          >
            {i > 0 ? <ChevronRight className="size-3 shrink-0" aria-hidden="true" /> : null}
            <span className="truncate" aria-current={i === items.length - 1 ? "page" : undefined}>
              {item}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Small link to the exact Method section that explains a feature and its limits. Anchors are the section ids in docs.tsx. */
export function DocsLink({
  to,
  children,
  className,
}: {
  to: string;
  children?: ReactNode;
  className?: string;
}) {
  const tr = useT();
  return (
    <Link
      {...docsTo(to)}
      className={cn(
        "label-mono inline-flex min-h-6 items-center text-muted-foreground underline underline-offset-4 hover:text-signal",
        className,
      )}
    >
      {children ?? tr("How this works / what it doesn't check")}
    </Link>
  );
}

/** Grid of tiles: one filled, notched box with hairlines between the tiles (the Calls scoreboard
 * look, used site-wide since the 28 Dec 2026 card pass). Empty trailing cells stay blank. */
export function TileGrid({
  className,
  card,
  children,
}: {
  className?: string;
  /** Use the matte card surface (the 1 Jan 2027 card system) instead of the flat notched fill. */
  card?: boolean;
  children: ReactNode;
}) {
  // Each tile draws a hairline on its top and left edge as a shadow; the notch clips the ones on
  // the outer edge, so only the lines between tiles show and a blank trailing cell stays filled.
  return (
    <dl
      className={cn(
        card ? "card grid" : "notch grid bg-surface",
        "[&>*]:py-3 [&>*]:shadow-[-1px_-1px_0_0_var(--border)]",
        className,
      )}
    >
      {children}
    </dl>
  );
}

/** One number with a label. `pending` shows the warming-up state instead of an empty value. */
export function Tile({
  label,
  value,
  hint,
  tone,
  pending,
  info,
  className,
}: {
  label: string;
  value?: ReactNode;
  hint?: string | undefined;
  tone?: "signal" | "hot" | "muted" | undefined;
  pending?: boolean | undefined;
  info?: GlossaryKey | undefined;
  className?: string;
}) {
  const tr = useT();
  return (
    <div className={cn("min-w-0 px-4 py-1", className)}>
      <dt className="label-mono flex items-center gap-1 text-muted-foreground">
        <span className="min-w-0">{label}</span>
        {info ? <InfoTip term={info} className="-my-1" /> : null}
      </dt>
      {pending ? (
        <dd className="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground">
          <span
            className="size-1.5 animate-pulse rounded-full bg-signal motion-reduce:animate-none"
            aria-hidden="true"
          />
          {tr("Warming up")}
          <DocsLink to="warming">{tr("Why?")}</DocsLink>
        </dd>
      ) : (
        <dd
          className={cn(
            "num-display mt-1 break-words text-2xl",
            tone === "signal" && "text-signal",
            tone === "hot" && "text-hot",
            tone === "muted" && "text-muted-foreground",
          )}
        >
          {value}
        </dd>
      )}
      {hint ? <dd className="mt-1 text-xs text-muted-foreground">{hint}</dd> : null}
    </div>
  );
}

/** A titled block with an optional footnote and an optional link to the Method section that explains it (docs = section id). */
export function Panel({
  title,
  note,
  id,
  info,
  docs,
  docsLabel,
  children,
  className,
  level = 3,
}: {
  title: string;
  /** Heading level: 2 for a page's top-level sections (straight after the h1), 3 inside an h2 section. */
  level?: 2 | 3;
  note?: string | undefined;
  id?: string;
  info?: GlossaryKey | undefined;
  docs?: string;
  docsLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("min-w-0", className)}>
      <div className="flex items-center gap-1">
        {level === 2 ? (
          <h2 className="label-mono min-w-0 text-muted-foreground">// {title}</h2>
        ) : (
          <h3 className="label-mono min-w-0 text-muted-foreground">// {title}</h3>
        )}
        {info ? <InfoTip term={info} className="-my-1" /> : null}
      </div>
      <div className="mt-4">{children}</div>
      {note ? <p className="mt-3 text-xs text-muted-foreground">{note}</p> : null}
      {docs ? (
        <DocsLink to={docs} className="mt-2">
          {docsLabel}
        </DocsLink>
      ) : null}
    </section>
  );
}

/** The one line every evidence panel shows: absence of evidence is not a finding. */
export const NO_EVIDENCE_LINE = msg(
  "No evidence found means Omnivarus didn't see it in the public sources it reads. It is not a vulnerability finding, and the safeguard may exist where Omnivarus doesn't look.",
);

export function NoEvidenceNote({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  const tr = useT();
  return (
    <p
      className={cn("mt-3 border-l-2 border-border pl-3 text-xs text-muted-foreground", className)}
    >
      {children ?? tr(NO_EVIDENCE_LINE)}
    </p>
  );
}

/** Empty, loading, warming-up and error messages: one look everywhere. */
export function StateBox({
  kind = "empty",
  children,
  className,
  onRetry,
}: {
  kind?: "empty" | "loading" | "warming" | "error";
  children: ReactNode;
  className?: string;
  /** Error boxes only: shows a Try again button that refetches just this part of the page. */
  onRetry?: () => void;
}) {
  const tr = useT();
  return (
    <p
      role={kind === "error" ? "alert" : kind === "loading" ? "status" : undefined}
      className={cn(
        "card label-mono flex-row items-center gap-2.5 p-6",
        kind === "error" ? "text-warn" : "text-muted-foreground",
        className,
      )}
    >
      {kind === "loading" || kind === "warming" ? (
        <span
          className="size-1.5 shrink-0 animate-pulse rounded-full bg-signal motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : null}
      <span className="min-w-0">{children}</span>
      {kind === "error" && onRetry ? (
        <button type="button" onClick={onRetry} className="btn-line ml-auto shrink-0">
          {tr("Try again")}
        </button>
      ) : null}
    </p>
  );
}

/** Table styles shared by every data table. The Call board is the reference: sort and filter
 * controls sit in one `bar` card above the table, the count and a compact pager share the row under
 * it, ranks are two-digit display numbers, and 0-100 readings get a Meter with their line. */
export const T = {
  bar: "card flex flex-col gap-3 p-3 lg:flex-row lg:flex-wrap lg:items-center",
  rank: "px-3 py-3 num text-muted-foreground",
  wrap: "relative overflow-x-auto border-t border-border",
  table: "w-full text-sm",
  head: "",
  headRow: "border-b border-border",
  th: "label-mono px-3 py-3 text-left font-normal text-muted-foreground",
  thNum: "label-mono px-3 py-3 text-right font-normal text-muted-foreground",
  row: "border-b border-border/60 transition-colors last:border-b-0 hover:bg-foreground/[0.035]",
  td: "px-3 py-3",
  tdNum: "px-3 py-3 text-right font-mono tabular-nums",
} as const;

/** Horizontal bars for a ranked breakdown. */
export function Bars({
  rows,
  hue,
}: {
  rows: { label: string; count: number; suffix?: string }[];
  hue?: boolean;
}) {
  const tr = useT();
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (rows.length === 0) return <StateBox>{tr("No data yet.")}</StateBox>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li
          key={r.label}
          className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3.5rem] items-center gap-3"
        >
          <span className="truncate font-mono text-sm">{r.label}</span>
          <span className="track h-3">
            <span
              className={cn("block h-full", hue ? "hue-bg" : "bg-signal")}
              style={{ width: `${(r.count / max) * 100}%` }}
            />
          </span>
          <span className="text-right font-mono text-sm tabular-nums text-muted-foreground">
            {r.suffix ?? r.count}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Dossier panels. Phones stack them in one column; tablets and up flow them into two balanced
 * columns, so a short panel never leaves an empty block beside or below a tall one. (Phones used
 * to swipe sideways, which made the row as tall as its tallest panel and left big gaps.)
 */
export function SwipeRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-10 sm:block sm:columns-2 sm:gap-x-10 [&>*]:min-w-0 sm:[&>*]:mb-12 sm:[&>*]:break-inside-avoid sm:[&>*:last-child]:mb-0">
      {children}
    </div>
  );
}

/** Two-digit rank, as the Call board shows it. */
export const rank2 = (n: number) => String(n).padStart(2, "0");

/** A 0-100 bar with a thin line at the threshold that matters for the reading. */
export function Meter({ value, line, label }: { value: number; line: number; label: string }) {
  const over = value >= line;
  return (
    <span
      className="relative block h-1.5 w-full min-w-16 bg-border/60"
      role="img"
      aria-label={label}
    >
      <span
        className={cn("absolute inset-y-0 left-0", over ? "bg-signal" : "bg-foreground/45")}
        style={{ width: `${Math.max(2, Math.min(100, value))}%` }}
      />
      <span
        className="absolute -inset-y-1 w-px bg-hot"
        style={{ left: `${line}%` }}
        aria-hidden="true"
      />
    </span>
  );
}
