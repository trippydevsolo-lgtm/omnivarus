import { useQuery } from "@tanstack/react-query";
import { Check, Minus, X } from "lucide-react";

import { NoEvidenceNote, Panel, StateBox } from "@/components/kit";
import { PASSKEY_STEPS, PASSKEY_WORD, type PasskeyView } from "@/lib/passkeys";
import { getPasskeys } from "@/lib/passkeys.functions";

import { useT } from "@/i18n";
const ICON = { implemented: Check, mentioned: Minus, none: X } as const;

function Row({ m }: { m: PasskeyView }) {
  const tr = useT();
  const Icon = ICON[m.level];
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 bg-background p-3">
      <Icon
        className={`mt-0.5 size-4 ${m.level === "implemented" ? "text-signal" : "text-muted-foreground"}`}
        aria-hidden="true"
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="label-mono text-foreground">{tr(m.label)}</span>
          <span className="label-mono text-muted-foreground">{PASSKEY_WORD[m.level]}</span>
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">{tr(m.what)}</span>
      </span>
    </li>
  );
}

/** Dossier panel: identity and passkeys evidence, read live from GitHub, never stored or scored. */
export function IdentityPasskeysPanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const full = `${owner}/${name}`;
  const { data, isPending, refetch } = useQuery({
    queryKey: ["passkeys", full.toLowerCase()],
    queryFn: () => getPasskeys({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  return (
    <Panel
      title={tr("Identity and passkeys")}
      info="passkeys"
      docs="identity-passkeys"
      docsLabel={tr("How this works / what it doesn't check")}
      note={tr(
        "Read live from the repo's dependency list, README and topics. Mentioned means the words appear; Implemented means a known passkey or WebAuthn library is a dependency. Verified and Adopted stay empty: Omnivarus does not test sign-in or read source code. Never changes any Omnivarus score.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading dependencies and README…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : (
        <>
          <ol className="grid grid-cols-2 gap-px border border-border bg-border">
            {PASSKEY_STEPS.map((step, i) => {
              const reached =
                step.id === "mentioned"
                  ? data.result.mentioned
                  : step.id === "implemented"
                    ? data.result.implemented
                    : false;
              const status = reached
                ? "Reached"
                : step.id === "verified"
                  ? "No independent test yet"
                  : step.id === "adopted"
                    ? "Not measured yet"
                    : "No evidence found";
              return (
                <li key={step.id} className="bg-background p-3" title={step.rule}>
                  <p className="label-mono text-muted-foreground">
                    {String(i + 1).padStart(2, "0")} · {tr(step.label)}
                  </p>
                  <p
                    className={`label-mono mt-1.5 ${reached ? "text-signal" : "text-muted-foreground"}`}
                  >
                    <span aria-hidden="true">{reached ? "● " : "○ "}</span>
                    {status}
                  </p>
                </li>
              );
            })}
          </ol>
          {data.result.level === "none" ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {tr(
                "No passkey, WebAuthn or security-key evidence found. Most repos have no sign-in of their own, so this is not a fault",
              )}
              {data.result.depsAvailable
                ? ""
                : tr(
                    "; GitHub has no dependency list for this repo, so only the README and topics were checked",
                  )}
              .
            </p>
          ) : null}
          <ul className="mt-4 divide-y divide-border border border-border">
            {data.result.methods.map((m) => (
              <Row key={m.id} m={m} />
            ))}
          </ul>
          {!data.result.readmeRead ? (
            <p className="label-mono mt-3 text-warn">
              {tr("No README found, so Mentioned could only be checked from topics.")}
            </p>
          ) : null}
          {data.result.methods.some((m) => m.level === "none") ? <NoEvidenceNote /> : null}
        </>
      )}
    </Panel>
  );
}
