// A section that folds shut to keep long pages short. Links to its id (or to anything inside it)
// open it, so "How this works" links and dossier menu jumps still land on the right text.
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { FOLD_EVENT, hashId, opensFor, type FoldEventDetail } from "@/lib/fold";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";
type Props = {
  /** Anchor id; put it here, not on a child, so links to it open the fold. */
  id?: string;
  /** The always-visible row. Give it the section heading. */
  summary: ReactNode;
  /** One quiet line under the heading while the fold is shut. */
  hint?: ReactNode;
  defaultOpen?: boolean;
  /** Mount the content only once it is first opened (heavy panels that fetch). */
  lazy?: boolean;
  /** Folds with the same group open and close together from an `OpenAll` button. */
  group?: string;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
};

export function Fold({
  id,
  summary,
  hint,
  defaultOpen = false,
  lazy = false,
  group,
  className,
  bodyClassName,
  children,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [seen, setSeen] = useState(defaultOpen);
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (open) setSeen(true);
  }, [open]);

  useEffect(() => {
    const check = () => {
      const target = hashId(window.location.hash);
      const el = ref.current;
      if (!el || !target) return;
      const inner = document.getElementById(target);
      if (!opensFor(target, id, Boolean(inner && inner !== el && el.contains(inner)))) return;
      setOpen(true);
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          (document.getElementById(target) ?? el).scrollIntoView({ block: "start" }),
        ),
      );
    };
    check();
    // In-app links change the hash with pushState, which fires no hashchange: check after clicks too.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href*='#']");
      if (a) window.setTimeout(check, 60);
    };
    const onAll = (e: Event) => {
      const d = (e as CustomEvent<FoldEventDetail>).detail;
      if (group && d.group === group) setOpen(d.open);
    };
    window.addEventListener("hashchange", check);
    document.addEventListener("click", onClick);
    window.addEventListener(FOLD_EVENT, onAll);
    return () => {
      window.removeEventListener("hashchange", check);
      document.removeEventListener("click", onClick);
      window.removeEventListener(FOLD_EVENT, onAll);
    };
  }, [id, group]);

  return (
    <details
      ref={ref}
      id={id}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className={cn("group/fold scroll-mt-[calc(var(--header-h)+1.5rem)]", className)}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-4 py-2 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          {summary}
          {hint ? (
            <span className="mt-1 block text-sm text-muted-foreground group-open/fold:hidden">
              {hint}
            </span>
          ) : null}
        </span>
        <FoldChevron named className="mt-1" />
      </summary>
      <div className={bodyClassName}>{lazy && !seen ? null : children}</div>
    </details>
  );
}

/**
 * The one open/close mark every fold-out row uses: a small filled box on the
 * right with a chevron that turns over when open. `named` is for rows inside a
 * `group/fold` parent (Fold); others sit inside a plain `group`.
 */
export function FoldChevron({ named, className }: { named?: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "well inline-flex size-7 shrink-0 items-center justify-center text-muted-foreground transition-colors",
        named
          ? "group-hover/fold:bg-signal/10 group-hover/fold:text-signal"
          : "group-hover:bg-signal/10 group-hover:text-signal",
        className,
      )}
    >
      <ChevronDown
        className={cn(
          "size-4 transition-transform motion-reduce:transition-none",
          named ? "group-open/fold:rotate-180" : "group-open:rotate-180",
        )}
      />
    </span>
  );
}

/** One button that opens or closes every fold of a group. */
export function OpenAll({ group, className }: { group: string; className?: string }) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      className={cn("btn-ghost", className)}
      aria-pressed={open}
      onClick={() => {
        const next = !open;
        setOpen(next);
        window.dispatchEvent(
          new CustomEvent<FoldEventDetail>(FOLD_EVENT, { detail: { group, open: next } }),
        );
      }}
    >
      {open ? tr("Close all sections") : tr("Open all sections")}
    </button>
  );
}
