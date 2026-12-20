import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Flag, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { getSupabase } from "@/integrations/supabase/lazy";
import { DocsLink, InfoTip } from "@/components/kit";
import { isHidden, type GuardFlag } from "@/lib/guard";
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
        <h2
          id="guard-title"
          className="flex items-center gap-2 font-display text-lg font-black uppercase text-warn"
        >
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
      <h2
        id="guard-title"
        className="flex items-center gap-2 font-display text-lg font-black uppercase text-warn"
      >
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

/** Lets a signed-in visitor report a repo. Reports queue for the owner's review; they do not flag a repo on their own. */
export function ReportRepo({ repoId, fullName }: { repoId: number; fullName: string }) {
  const tr = useT();
  const user = useSessionUser();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const send = useMutation({
    mutationFn: async () => {
      const supabase = await getSupabase();
      const { error } = await supabase
        .from("repo_reports")
        .insert({ repo_id: repoId, full_name: fullName, reason: reason.trim() });
      // A second report from the same person is already on file.
      if (error && error.code !== "23505") throw new Error("Report not sent");
    },
  });
  const button =
    "label-mono inline-flex items-center gap-2 border border-border px-3 py-1.5 text-foreground/80 hover:border-warn hover:text-warn";

  if (send.isSuccess)
    return (
      <p role="status" className="label-mono text-signal">
        {tr("Report received. Thank you.")}
      </p>
    );
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={button}>
        <Flag className="size-4" aria-hidden="true" /> {tr("Report this repo")}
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
  return (
    <form
      className="w-full max-w-xl border border-border bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (reason.trim().length >= 3) send.mutate();
      }}
    >
      <label htmlFor="report-reason" className="label-mono block text-muted-foreground">
        {tr("What looks wrong with {fullName}", { fullName })}?
      </label>
      <textarea
        id="report-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        rows={3}
        required
        className="mt-2 w-full border border-border bg-background p-2 text-sm"
      />
      <p className="mt-2 text-xs text-muted-foreground">
        {tr("Reports are reviewed by hand. Please do not paste passwords, keys or other secrets.")}
      </p>
      {send.isError ? (
        <p role="alert" className="mt-2 text-sm text-warn">
          {tr("The report could not be sent. Try again.")}
        </p>
      ) : null}
      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          disabled={send.isPending}
          className="label-mono bg-signal px-3 py-1.5 font-bold text-primary-foreground disabled:opacity-60"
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
