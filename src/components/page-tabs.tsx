// The tab strip shared by pages split into sub-pages (Called it, Docs, the dossier, Builders,
// Changelog, Roadmap, Community). Each tab is its own address, so each part gets the whole
// screen, a shared link opens the same part, and Back works between them.
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { fadeClass, useScrollEdges } from "@/lib/use-edge-fade";

export type PageTab = {
  id: string;
  label: string;
  /** A route path such as "/docs/$topic"; params fill its $parts. */
  to: string;
  params?: Record<string, string> | undefined;
  /** Search params, for pages whose tabs live in ?tab= (Builders). */
  search?: Record<string, string | undefined> | undefined;
};

export function PageTabs({
  label,
  tabs,
  current,
  className,
  extra,
}: {
  /** The nav's accessible name, e.g. "Docs pages". */
  label: string;
  tabs: readonly PageTab[];
  current: string;
  className?: string;
  /** Anything that sits at the end of the strip, such as a button. */
  extra?: ReactNode;
}) {
  const strip = useRef<HTMLUListElement>(null);
  // On narrow screens the strip scrolls sideways: bring the open tab into view.
  useEffect(() => {
    const ul = strip.current;
    // Select by our own marker: the router also marks parent links as active.
    const on = ul?.querySelector<HTMLElement>("[data-open-tab]");
    if (!ul || !on) return;
    const left = on.offsetLeft - (ul.clientWidth - on.offsetWidth) / 2;
    ul.scrollLeft = Math.max(0, left);
  }, [current]);
  const edges = useScrollEdges(strip, current);
  const fade = fadeClass(edges);
  return (
    <nav
      aria-label={label}
      className={cn(
        "sticky top-(--header-h) z-30 -mx-4 border-y border-border bg-background/95 px-4 backdrop-blur-md sm:-mx-6 sm:px-6",
        className,
      )}
    >
      <div className="relative">
        <ul
          ref={strip}
          className={cn("relative flex gap-1 overflow-x-auto py-2 [scrollbar-width:none]", fade)}
        >
          {tabs.map((t) => (
            <li key={t.id} className="shrink-0">
              <Link
                to={t.to as never}
                params={t.params as never}
                {...(t.search ? { search: t.search as never } : {})}
                aria-current={t.id === current ? "page" : undefined}
                activeOptions={{ exact: true }}
                data-open-tab={t.id === current ? "" : undefined}
                className={
                  t.id === current
                    ? "label-mono inline-flex min-h-11 items-center bg-signal px-3 text-primary-foreground md:min-h-9"
                    : "label-mono inline-flex min-h-11 items-center px-3 text-muted-foreground hover:text-signal md:min-h-9"
                }
              >
                {t.label}
              </Link>
            </li>
          ))}
          {extra ? <li className="ml-auto shrink-0 self-center pl-2">{extra}</li> : null}
        </ul>
        <EdgeArrows edges={edges} />
      </div>
    </nav>
  );
}

/**
 * Arrows over the cut-off ends of a sideways-scrolling strip. The fade alone was easy to miss on a
 * phone, where a label cut in half read as a typo instead of "scroll for more".
 */
export function EdgeArrows({ edges }: { edges: { start: boolean; end: boolean } }) {
  return (
    <>
      {edges.start ? (
        <span
          aria-hidden="true"
          data-testid="tabs-less"
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center bg-background px-1.5 font-mono text-lg text-signal"
        >
          ‹
        </span>
      ) : null}
      {edges.end ? (
        <span
          aria-hidden="true"
          data-testid="tabs-more"
          className="pointer-events-none absolute inset-y-0 right-0 flex items-center bg-background px-1.5 font-mono text-lg text-signal"
        >
          ›
        </span>
      ) : null}
    </>
  );
}

/** One "next stop" card linking to a sub-page, as on the Called it overview. */
export function NextCard({
  to,
  params,
  hash,
  label,
  title,
  text,
}: {
  to: string;
  params?: Record<string, string> | undefined;
  hash?: string | undefined;
  label: string;
  title: string;
  text: string;
}) {
  return (
    <li>
      <Link
        to={to as never}
        params={params as never}
        {...(hash ? { hash } : {})}
        className="group flex h-full min-h-32 flex-col border border-border bg-background p-5 hover:border-signal/60"
      >
        <span className="label-mono text-signal">// {label}</span>
        <span className="mt-2 font-display text-xl font-bold uppercase group-hover:text-signal">
          {title}&nbsp;→
        </span>
        <span className="mt-2 text-sm text-muted-foreground">{text}</span>
      </Link>
    </li>
  );
}
