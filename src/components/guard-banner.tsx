import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { EyeOff, Flag, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { DocsLink, InfoTip } from "@/components/kit";
import { isHidden, type GuardFlag } from "@/lib/guard";
import { MAX_REASON, MIN_REASON, type ReportKind } from "@/lib/repo-report";
import { submitRepoReport } from "@/lib/repo-report.functions";
import { useSessionUser } from "@/lib/session";

import { useT } from "@/i18n";
/** Warning shown at the top of a flagged repo's dossier: which checks fired, and what that does and does not mean. */
export function GuardBanner({ flags }: { flags: GuardFlag[] }) {
  const tr = useT();
  if (flags.length === 0) return null;
  if (!isHidden(flags)) {
    return (
      <section
        role="note"
        aria-labelledby="guard-title"
        className="mb-8 border border-warn/60 p-4 sm:p-5"
      >
        <h2 id="guard-title" className="display-sm flex items-center gap-2 uppercase text-warn">
          <ShieldAlert className="size-5 shrink-0" aria-hidden="true" /> {tr("Needs review")}
          <InfoTip term="needsReview" />
        </h2>
        <p className="mt-2 max-w-3xl text-sm">
          {tr(
            "A wording check matched this repo's README. It is the only signal on an established repo, so the repo is not flagged and stays in the rankings. Wording checks can misread ordinary documentation; have a look before you download anything.",
          )}
        </p>
        <ul className="mt-3 space-y-2">
          {flags.map((f) => (
            <li key={f.id} className="border-l-2 border-warn/60 pl-3">
              <p className="text-sm font-bold">{tr(f.label)}</p>
              <p className="text-sm text-muted-foreground">{tr(f.detail)}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          {tr(
            "The guard reads wording, file names and activity. It does not read or run the source code.",
          )}{" "}
          <DocsLink to="malware-guard" />
        </p>
      </section>
    );
  }
  return (
    <section
      role="alert"
      aria-labelledby="guard-title"
      className="mb-8 border-2 border-warn bg-warn/10 p-4 sm:p-5"
    >
      <h2 id="guard-title" className="display-sm flex items-center gap-2 uppercase text-warn">
        <ShieldAlert className="size-5 shrink-0" aria-hidden="true" />{" "}
        {tr("Flagged by the malware guard")}
      </h2>
      <p className="mt-2 max-w-3xl text-sm">
        {flags.length === 1
          ? tr("One automatic check")
          : tr("{flags} automatic checks", { flags: flags.length })}{" "}
        {tr(
          "fired on this repo. Do not download or run anything from it until you have checked it yourself. It is left out of the rankings, the radar and Early Signal calls.",
        )}
      </p>
      <ul className="mt-3 space-y-2">
        {flags.map((f) => (
          <li key={f.id} className="border-l-2 border-warn pl-3">
            <p className="text-sm font-bold">{tr(f.label)}</p>
            <p className="text-sm text-muted-foreground">{tr(f.detail)}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        {tr(
          "This is a warning system, not a guarantee. A flag is not proof of malware, and a repo with no flag is not proven safe. Checks look at content and activity only, never at where a repo or its owner is from. The guard does not read or run the source code.",
        )}{" "}
        <DocsLink to="malware-guard" />
      </p>
    </section>
  );
}

/**
 * Lets a signed-in visitor report a repo, or say a flag looks wrong. Reports queue for an admin's review
 * on /admin/reports and email the admin inbox a heads-up; they never flag or clear a repo on their own.
 */
export function ReportRepo({
  repoId,
  fullName,
  flagged = false,
}: {
  repoId: number;
  fullName: string;
  /** True when the malware guard flagged the repo or marked it Needs review. */
  flagged?: boolean;
}) {
  const tr = useT();
  const user = useSessionUser();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ReportKind>("problem");
  const [reason, setReason] = useState("");
  const send = useMutation({
    mutationFn: async () => {
      const r = await submitRepoReport({ data: { repoId, kind, reason: reason.trim() } });
      if (!r.ok) throw new Error(r.reason);
      return r;
    },
  });
  const button =
    "label-mono inline-flex min-h-11 items-center gap-2 border border-border px-3 py-1.5 text-foreground/80 hover:border-warn hover:text-warn";

  if (send.isSuccess)
    return (
      <p role="status" className="label-mono max-w-xl text-signal">
        {kind === "false-positive"
          ? tr(
              "Thanks. We'll recheck this flag by hand. A flag is cleared when the check that matched was wrong, never on request alone.",
            )
          : tr("Report received. Thank you.")}
      </p>
    );
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={button}>
        <Flag className="size-4" aria-hidden="true" />{" "}
        {flagged ? tr("Report or appeal") : tr("Report this repo")}
      </button>
    );
  }
  if (!user) {
    return (
      <p className="text-sm text-muted-foreground">
        <Link to="/auth" className="text-signal underline underline-offset-4">
          {tr("Sign in")}
        </Link>{" "}
        {tr("to report this repo, so reports cannot be spammed.")}
      </p>
    );
  }
  const failed = send.error?.message;
  return (
    <form
      className="panel w-full max-w-xl basis-full p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (reason.trim().length >= MIN_REASON) send.mutate();
      }}
    >
      {flagged ? (
        <fieldset className="mb-3">
          <legend className="label-mono text-muted-foreground">{tr("What is this about?")}</legend>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <label className="inline-flex min-h-10 items-center gap-2">
              <input
                type="radio"
                name="report-kind"
                checked={kind === "problem"}
                onChange={() => setKind("problem")}
              />
              {tr("Something looks wrong with the repo")}
            </label>
            <label className="inline-flex min-h-10 items-center gap-2">
              <input
                type="radio"
                name="report-kind"
                checked={kind === "false-positive"}
                onChange={() => setKind("false-positive")}
              />
              {tr("This flag looks wrong")}
            </label>
          </div>
        </fieldset>
      ) : null}
      <label htmlFor="report-reason" className="label-mono block text-muted-foreground">
        {kind === "false-positive"
          ? tr("Why is the flag on {fullName} wrong?", { fullName })
          : `${tr("What looks wrong with {fullName}", { fullName })}?`}
      </label>
      <textarea
        id="report-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={MAX_REASON}
        rows={3}
        required
        className="field mt-2 w-full p-2 text-sm"
      />
      <p className="mt-2 text-xs text-muted-foreground">
        {kind === "false-positive"
          ? tr(
              "Say which check you think misread the repo and why. If you own it, you can also use the Contact form with a longer note.",
            )
          : tr(
              "Reports are reviewed by hand. Please do not paste passwords, keys or other secrets.",
            )}{" "}
        <DocsLink to="malware-guard" />
      </p>
      {failed ? (
        <p role="alert" className="mt-2 text-sm text-warn">
          {failed === "rate-limited"
            ? tr("Too many reports in a short time. Try again in ten minutes.")
            : tr("The report could not be sent. Try again.")}
        </p>
      ) : null}
      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          disabled={send.isPending}
          className="btn-solid btn-sm disabled:opacity-60"
        >
          {tr("Send report")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={button}>
          {tr("Cancel")}
        </button>
      </div>
    </form>
  );
}

/** Dossier note for a repo kept off the Call board, the landing page and Calls (migration 0058). */
export function NotFeaturedNote() {
  const tr = useT();
  return (
    <section
      role="note"
      aria-labelledby="not-featured-title"
      data-testid="not-featured"
      className="mb-8 border border-border p-4 sm:p-5"
    >
      <h2 id="not-featured-title" className="display-sm flex items-center gap-2 uppercase">
        <EyeOff className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />{" "}
        {tr("Not featured")}
      </h2>
      <p className="mt-2 max-w-3xl text-sm">
        {tr(
          "Its name, description or topics read like a tool built to get around AI safety or software protection, so Omnivarus keeps it off the Call board, the home page and Calls, and never makes it a Call. It stays searchable and its score is unchanged.",
        )}
      </p>
      <p className="mt-3 text-xs text-muted-foreground">
        {tr("This is a wording check, not a malware verdict. It does not read or run the code.")}{" "}
        <DocsLink to="not-featured" />
      </p>
    </section>
  );
}
