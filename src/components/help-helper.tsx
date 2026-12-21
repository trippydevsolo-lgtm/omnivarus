import { SHORTCUT_LIST } from "@/lib/shortcuts";
import { docsTo } from "@/lib/docs-topics";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, CircleHelp } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { type HelpResult, pageSuggestions, searchHelp } from "@/lib/help";

import { useT } from "@/i18n";
const OPEN_EVENT = "firstblip:help";

/** Opens the helper, optionally with a question already typed. */
export const openHelp = (query = "") =>
  window.dispatchEvent(new CustomEvent<string>(OPEN_EVENT, { detail: query }));

/** Header button for the helper. */
export function HelpButton() {
  const tr = useT();
  return (
    <button
      type="button"
      onClick={() => openHelp()}
      aria-keyshortcuts="Shift+/"
      aria-label={tr("Help: quick answers")}
      className="label-mono inline-flex shrink-0 items-center gap-2 border border-border px-3 py-2 text-muted-foreground transition-colors hover:border-signal hover:text-signal"
    >
      <CircleHelp className="size-3.5" aria-hidden="true" />
      <span className="hidden whitespace-nowrap sm:inline xl:hidden 2xl:inline">{tr("Help")}</span>
      <kbd className="hidden border border-border px-1 2xl:inline">?</kbd>
    </button>
  );
}

function Answer({
  r,
  onLeave,
  startOpen,
}: {
  r: HelpResult;
  onLeave: () => void;
  startOpen: boolean;
}) {
  const tr = useT();
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  return (
    <li className="border-b border-border last:border-b-0">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-start gap-3 py-3 text-left font-bold text-foreground transition-colors hover:text-signal"
        >
          <span className="min-w-0 flex-1">
            {r.kind === "term" ? (
              <span className="label-mono mr-2 border border-border px-1 text-muted-foreground">
                {tr("Term")}
              </span>
            ) : null}
            {tr(r.title)}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`mt-1 size-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          />
        </button>
      </h3>
      <div id={id} hidden={!open} className="pb-4">
        <p className="leading-relaxed text-muted-foreground">{tr(r.body)}</p>
        <Link
          {...docsTo(r.anchor)}
          onClick={onLeave}
          className="label-mono mt-2 inline-block text-signal underline-offset-4 hover:underline"
        >
          {tr("Read the full explanation →")}
        </Link>
      </div>
    </li>
  );
}

/** Rule-based quick answers in a side sheet: no AI, nothing typed leaves the browser. */
export function HelpHelper() {
  const tr = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const phone = useIsMobile();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    const onOpen = (e: Event) => {
      setText((e as CustomEvent<string>).detail ?? "");
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      const typing =
        t instanceof HTMLElement &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
      if (e.key === "?" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setText("");
        setOpen(true);
      }
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN_EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const query = text.trim();
  const results = useMemo(() => (query ? searchHelp(query) : []), [query]);
  const suggested = useMemo(() => pageSuggestions(pathname), [pathname]);
  const close = () => setOpen(false);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side={phone ? "bottom" : "right"}
        onOpenAutoFocus={(e) => {
          // Desktop: start in the question box so typing works at once.
          // Phone: keep the keyboard closed until the box is tapped.
          if (phone) return;
          e.preventDefault();
          inputRef.current?.focus();
        }}
        className={`flex flex-col gap-0 border-signal p-0 ${phone ? "max-h-[85dvh]" : "w-full sm:max-w-md"}`}
      >
        <SheetHeader className="border-b border-border p-5 text-left">
          <SheetTitle className="font-display text-xl">{tr("Quick answers")}</SheetTitle>
          <SheetDescription>
            {tr(
              "Ask in your own words. Answers come from the Method page. No AI reads your question and nothing you type leaves this browser.",
            )}
          </SheetDescription>
          <label className="mt-3 block">
            <span className="sr-only">{tr("Your question")}</span>
            <input
              ref={inputRef}
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={tr("e.g. why is a repo missing?")}
              autoComplete="off"
              className="w-full border border-border bg-background px-3 py-2.5 text-base outline-none focus-visible:border-signal focus-visible:ring-2 focus-visible:ring-signal/40 sm:text-sm"
            />
          </label>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <p aria-live="polite" className="label-mono pt-4 text-muted-foreground">
            {query
              ? results.length
                ? `${results.length} ${results.length === 1 ? "answer" : "answers"} found`
                : tr("No answer found")
              : tr("Common questions for this page")}
          </p>
          {query && results.length === 0 ? (
            <div className="mt-3 leading-relaxed text-muted-foreground">
              <p>
                {tr("Nothing matched. Try one plain word such as")} <em>{tr("malware")}</em>,{" "}
                <em>{tr("watchlist")}</em> {tr("or")} <em>{tr("estimate")}</em>.
              </p>
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                <Link
                  {...docsTo("faq")}
                  onClick={close}
                  className="text-signal underline-offset-4 hover:underline"
                >
                  {tr("Browse all quick answers")}
                </Link>
                <Link
                  to="/roadmap"
                  onClick={close}
                  className="text-signal underline-offset-4 hover:underline"
                >
                  {tr("Suggest a question")}
                </Link>
              </p>
            </div>
          ) : (
            <ul className="mt-1" key={query || pathname}>
              {(query ? results : suggested).map((r, i) => (
                <Answer
                  key={r.kind + r.title}
                  r={r}
                  onLeave={close}
                  startOpen={Boolean(query) && i === 0}
                />
              ))}
            </ul>
          )}
          {phone ? null : (
            <section aria-labelledby="help-shortcuts" className="mt-6 border-t border-border pt-4">
              <h3 id="help-shortcuts" className="label-mono text-signal">
                {tr("// keyboard shortcuts")}
              </h3>
              <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
                {SHORTCUT_LIST.map(([keys, does]) => (
                  <div key={keys} className="contents">
                    <dt>
                      <kbd className="font-mono text-xs text-signal">{keys}</kbd>
                    </dt>
                    <dd className="text-muted-foreground">{tr(does)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">
                {tr(
                  "Press g, then the letter. Shortcuts pause while you type or a pop-up is open.",
                )}
              </p>
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
