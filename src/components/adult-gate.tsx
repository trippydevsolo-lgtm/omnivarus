// 18+ notice for adult-content repos: a badge, a one-time "I'm 18 or older" confirmation before
// adult lists or dossiers show, and a way back for anyone who says no. A click-through warning,
// not age verification (see src/lib/adult-consent.ts).
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { DocsLink } from "@/components/kit";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { isAdult } from "@/lib/adult";
import { useAdultOk } from "@/lib/adult-consent";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";

type AdultLike = { full_name: string; description: string | null; topics: string[] | null };

/** "18+" beside a repo name, only on repos the adult filter marks. */
export function AdultTag({ repo, className }: { repo: AdultLike; className?: string }) {
  const tr = useT();
  if (!isAdult(repo)) return null;
  return (
    <span
      className={cn(
        "label-mono inline-flex shrink-0 items-center border border-warn/70 px-1.5 py-0.5 text-warn",
        className,
      )}
      title={tr("Marked as adult content by its name, description or topics")}
    >
      18+
      <span className="sr-only">{tr("adult content")}</span>
    </span>
  );
}

function NoticeText() {
  const tr = useT();
  return (
    <>
      {tr(
        "This shows repos marked as adult content, going by their names, descriptions and GitHub topics. Omnivarus doesn't open or check what they contain.",
      )}{" "}
      {tr(
        "This is a notice, not age verification. Your answer stays in this browser only and is never sent to us.",
      )}
    </>
  );
}

/**
 * Asks once before turning on adult content in a list. `open` is controlled by the page; Yes
 * stores the answer and calls onYes, No calls onNo (the page turns the filter back on).
 */
export function AdultConfirm({
  open,
  onYes,
  onNo,
}: {
  open: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const tr = useT();
  const { confirm } = useAdultOk();
  return (
    // Closing goes through the two buttons (or Escape), so Yes never reads as No.
    <AlertDialog open={open}>
      <AlertDialogContent
        className="rounded-none border-border bg-background"
        onEscapeKeyDown={onNo}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display uppercase">
            {tr("Are you 18 or older?")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            <NoticeText />
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="btn-ghost rounded-none" onClick={onNo}>
            {tr("No, keep it hidden")}
          </AlertDialogCancel>
          <AlertDialogAction
            className="btn-solid rounded-none"
            onClick={() => {
              confirm();
              onYes();
            }}
          >
            {tr("I'm 18 or older")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Shown in place of an adult repo's dossier until this browser confirms 18+. */
export function AdultDossierGate({ repo, children }: { repo: AdultLike; children: ReactNode }) {
  const tr = useT();
  const { ok, ready, confirm } = useAdultOk();
  if (!isAdult(repo) || (ready && ok)) return <>{children}</>;
  return (
    <section
      aria-labelledby="adult-gate-heading"
      className="mt-8 max-w-2xl border border-warn/50 bg-surface p-6"
    >
      <p className="label-mono text-warn">18+ · {tr("Adult content")}</p>
      <h2 id="adult-gate-heading" className="mt-2 font-display text-2xl font-bold uppercase">
        {tr("Are you 18 or older?")}
      </h2>
      <p className="mt-3 text-muted-foreground">
        {tr(
          "{repo} is marked as adult content, going by its name, description or GitHub topics. Omnivarus doesn't open or check what it contains.",
          { repo: repo.full_name },
        )}{" "}
        {tr(
          "This is a notice, not age verification. Your answer stays in this browser only and is never sent to us.",
        )}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="btn-solid min-h-11" onClick={confirm} disabled={!ready}>
          {tr("I'm 18 or older")}
        </button>
        <Link to="/screener" className="btn-ghost inline-flex min-h-11 items-center">
          {tr("No, take me back")}
        </Link>
      </div>
      <div className="mt-4">
        <DocsLink to="adult-content">{tr("How the adult filter works")}</DocsLink>
      </div>
    </section>
  );
}

/**
 * For list pages with an adult toggle in the URL: while adult content is switched on and this
 * browser hasn't confirmed 18+, ask first. No switches the filter back on through onNo.
 */
export function AdultListGate({ active, onNo }: { active: boolean; onNo: () => void }) {
  const { ok, ready } = useAdultOk();
  return <AdultConfirm open={active && ready && !ok} onYes={() => undefined} onNo={onNo} />;
}
