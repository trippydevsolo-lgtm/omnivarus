import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Minus, X } from "lucide-react";

import { NoEvidenceNote, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import type { MobileCheck } from "@/lib/mobilesec";
import { getMobileSafety } from "@/lib/mobilesec.functions";

import { useT } from "@/i18n";
const ICON = { good: Check, partial: Minus, review: AlertTriangle, none: X, na: Minus } as const;

function Row({ c }: { c: MobileCheck }) {
  const tr = useT();
  const Icon = ICON[c.state];
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 bg-background p-3">
      <Icon
        className={`mt-0.5 size-4 ${c.state === "good" ? "text-signal" : c.state === "review" ? "text-warn" : "text-muted-foreground"}`}
        aria-hidden="true"
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="label-mono text-foreground">{tr(c.label)}</span>
          <span
            className={`label-mono ${c.state === "review" ? "text-warn" : "text-muted-foreground"}`}
          >
            {tr(c.word)}
          </span>
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">{tr(c.what)}</span>
        <span className="label-mono mt-1 block break-words text-foreground/80">{tr(c.detail)}</span>
      </span>
    </li>
  );
}

/** Dossier panel: Android and iOS app safety evidence (cleartext, debug, backup, exported, signing, target API). */
export function MobileSafetyPanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const { data, isPending, refetch } = useQuery({
    queryKey: ["mobilesec", `${owner}/${name}`.toLowerCase()],
    queryFn: () => getMobileSafety({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  return (
    <Panel
      title={tr("Mobile app safety")}
      info="mobileSafety"
      docs="mobile-safety"
      docsLabel={tr("How this works / what it doesn't check")}
      note={tr(
        "Read live from the repo's own Android manifests, network security configs, Gradle files, Info.plist and entitlements files, outside tests, examples and dependencies. Nothing is built, installed or run. Never changes any Omnivarus score or flag.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading Android and iOS config files…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : !data.checked ? (
        <StateBox>{tr("Couldn't read the file list")}</StateBox>
      ) : !data.applies ? (
        <StateBox>
          {tr("Doesn't apply: no Android manifest or iOS Info.plist outside tests and examples.")}
        </StateBox>
      ) : (
        <>
          <TileGrid className="grid-cols-2 sm:grid-cols-4">
            <Tile
              label={tr("Platforms")}
              value={[data.platforms.android ? "Android" : null, data.platforms.ios ? "iOS" : null]
                .filter(Boolean)
                .join(" + ")}
            />
            <Tile label={tr("Manifests read")} value={String(data.read.manifest)} />
            <Tile label={tr("Gradle files read")} value={String(data.read.gradle)} />
            <Tile
              label={tr("iOS files read")}
              value={String(data.read.plist + data.read.entitlements)}
            />
          </TileGrid>
          <ul className="mt-4 divide-y divide-border border border-border">
            {data.checks.map((c) => (
              <Row key={c.id} c={c} />
            ))}
          </ul>
          {data.truncated ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {tr(
                "Large repo: GitHub returned only part of its file list, so some config files may not have been read.",
              )}
            </p>
          ) : null}
          {data.checks.some((c) => c.state === "review" || c.state === "partial") ? (
            <NoEvidenceNote>
              {tr(
                "A pattern here is something to look at, not a confirmed problem: http may be allowed only for a local dev server, an exported screen may be a deliberate share target, and the React Native template signs release with the debug key until the owner sets up their own.",
              )}
            </NoEvidenceNote>
          ) : null}
          {data.checks.some((c) => c.state === "none") ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {tr(
                "No evidence found means Omnivarus didn't see the setting in the files it reads. It may be set by a build plugin, a variable or the app store build, and it is not a vulnerability finding.",
              )}
            </p>
          ) : null}
          <p className="mt-3 text-xs text-muted-foreground">
            {tr(
              "Counts only: which files, screens and lines matched stays off public pages, as with every Omnivarus security finding. Owners can check the details with tools such as Android Lint, MobSF or the OWASP MASVS checklist.",
            )}
          </p>
        </>
      )}
    </Panel>
  );
}
