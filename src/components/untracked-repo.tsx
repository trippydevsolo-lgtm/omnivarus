import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { useT } from "@/i18n";
import { addRepo } from "@/lib/radar.functions";
import { repoQuery } from "@/lib/radar.queries";
import { useSessionReady, useSessionUser } from "@/lib/session";

/**
 * Shown for an owner/name Omnivarus has no file on. Signed-out visitors are asked to sign in:
 * only signed-in accounts can add a repository (Docs, "Data source"). Signed in, one
 * press looks it up on GitHub and opens its dossier.
 */
export function UntrackedRepo({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const ready = useSessionReady();
  const user = useSessionUser();
  const router = useRouter();
  const qc = useQueryClient();
  const run = useServerFn(addRepo);
  const [problem, setProblem] = useState<string | null>(null);
  const add = useMutation({
    mutationFn: () => run({ data: { owner, name } }),
    onMutate: () => setProblem(null),
    onSuccess: async (outcome) => {
      if (outcome.status === "limited") {
        setProblem(tr("You've added a lot of repos this hour. Try again later."));
        return;
      }
      if (outcome.status === "not_found") {
        setProblem(
          tr("GitHub didn't return this repository. It may be private, renamed or misspelled."),
        );
        return;
      }
      await qc.invalidateQueries({ queryKey: repoQuery(owner, name).queryKey });
      await qc.invalidateQueries({
        queryKey: repoQuery(outcome.owner, outcome.name).queryKey,
      });
      await router.navigate({
        to: "/repo/$owner/$name",
        params: { owner: outcome.owner, name: outcome.name },
        replace: true,
      });
      await router.invalidate();
    },
    onError: () => setProblem(tr("Adding didn't finish. Please try again.")),
  });

  return (
    <div className="mx-auto max-w-3xl px-6 py-24">
      <p className="label-mono text-hot">{tr("Not tracked yet")}</p>
      <h1 className="mt-2 break-words font-display text-3xl font-bold">
        {owner}/{name}
      </h1>
      <p className="mt-4 text-muted-foreground">
        {tr(
          "Omnivarus doesn't track this repository yet. Signed-in members can add any public repository: we look it up on GitHub and start taking readings.",
        )}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {!ready ? null : user ? (
          <button
            type="button"
            onClick={() => add.mutate()}
            disabled={add.isPending}
            className="label-mono min-h-11 border border-signal bg-signal px-4 py-2 text-primary-foreground disabled:opacity-60"
          >
            {add.isPending ? tr("Adding…") : tr("Add to Omnivarus")}
          </button>
        ) : (
          <Link
            to="/auth"
            className="label-mono inline-flex min-h-11 items-center border border-signal bg-signal px-4 py-2 text-primary-foreground"
          >
            {tr("Sign in to add")}
          </Link>
        )}
        <Link
          to="/screener"
          className="label-mono inline-flex min-h-11 items-center border border-signal px-4 py-2 text-signal"
        >
          {tr("Back to screener")}
        </Link>
      </div>
      {problem ? (
        <p role="alert" className="mt-4 text-sm text-hot">
          {problem}
        </p>
      ) : null}
      {ready && !user ? (
        <p className="mt-6 text-sm text-muted-foreground">
          {tr(
            "Why sign in? Each new repo costs GitHub lookups and a place in the catalogue, so adding is kept to members. Reading every tracked dossier stays free and open.",
          )}
        </p>
      ) : null}
    </div>
  );
}
