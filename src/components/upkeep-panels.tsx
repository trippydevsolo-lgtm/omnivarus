// Overview "Before you adopt" answers and the People & risk upkeep panels, read live from GitHub.
// Facts with their sample size; nothing here changes any Omnivarus score, label, flag or Call.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import { dossierTo, type DossierTab } from "@/lib/dossier-tabs";
import { getReleases, getUpkeep } from "@/lib/upkeep.functions";
import type { UpkeepReading } from "@/lib/upkeep.server";
import { spanParts, type ReleaseFacts } from "@/lib/upkeep";
import { useNum, useT } from "@/i18n";

const HOUR_MS = 3_600_000;

function useSpan() {
  const tr = useT();
  return (hours: number) => {
    const { n, unit } = spanParts(hours);
    if (unit === "h") return tr("{n} h", { n });
    if (unit === "d") return tr("{n} days", { n });
    if (unit === "w") return tr("{n} weeks", { n });
    return tr("{n} months", { n });
  };
}

type Tone = "good" | "warn" | "muted";
type Answer = { id: string; q: string; a: string; tone: Tone; tab?: DossierTab; href?: string };

function releaseAnswer(
  r: ReleaseFacts,
  tr: ReturnType<typeof useT>,
  span: (h: number) => string,
  gh: string,
): Answer {
  const q = tr("Does it ship releases?");
  if (!r.latest) {
    return {
      id: "releases",
      q,
      a: r.preview
        ? tr("Only pre-releases so far (latest {tag}). Expect breaking changes.", {
            tag: r.preview.tag,
          })
        : tr("No GitHub releases. You'd install from the default branch or a tag."),
      tone: "muted",
      href: `${gh}/tags`,
    };
  }
  const age = span((Date.now() - Date.parse(r.latest.at)) / HOUR_MS);
  const parts = [tr("Latest {tag}, {age} ago.", { tag: r.latest.tag, age })];
  if (r.gapDays !== null) parts.push(tr("Typically every {gap}.", { gap: span(r.gapDays * 24) }));
  if (r.preOne) parts.push(tr("Version 0.x: the API can still change between releases."));
  if (r.preview) parts.push(tr("Pre-release {tag} is newer.", { tag: r.preview.tag }));
  const stale = Date.now() - Date.parse(r.latest.at) > 365 * 24 * HOUR_MS;
  return {
    id: "releases",
    q,
    a: parts.join(" "),
    tone: stale || r.preOne ? "warn" : "good",
    href: r.latest.url ?? `${gh}/releases`,
  };
}

/** Four answers a developer looks for before adopting a repo, each linked to its evidence. */
export function AdoptPanel({
  owner,
  name,
  archived,
  daysSincePush,
  commits90,
  tier,
  license,
  flagged,
  review,
}: {
  owner: string;
  name: string;
  archived: boolean;
  daysSincePush: number | null;
  /** Sampled commits in 90 days (the latest 100 at most), null when not read. */
  commits90: number | null;
  tier: string;
  license: string | null;
  flagged: boolean;
  review: boolean;
}) {
  const tr = useT();
  const span = useSpan();
  const gh = `https://github.com/${owner}/${name}`;
  const rel = useQuery({
    queryKey: ["releases", `${owner}/${name}`.toLowerCase()],
    queryFn: () => getReleases({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  const kept: Answer = {
    id: "kept",
    q: tr("Is it maintained?"),
    tab: "people",
    ...(archived
      ? { a: tr("No: the owner archived it on GitHub. It's read-only."), tone: "warn" as const }
      : daysSincePush === null
        ? { a: tr("Unknown: the last push wasn't read."), tone: "muted" as const }
        : daysSincePush <= 30
          ? {
              a:
                commits90 === null
                  ? tr("Yes: last push {age} ago.", {
                      age: daysSincePush === 0 ? tr("under a day") : span(daysSincePush * 24),
                    })
                  : tr("Yes: last push {age} ago, {commits} commits in 90 days.", {
                      age: daysSincePush === 0 ? tr("under a day") : span(daysSincePush * 24),
                      commits: commits90 >= 100 ? "100+" : String(commits90),
                    }),
              tone: "good" as const,
            }
          : daysSincePush <= 180
            ? {
                a: tr("Slowing: last push {age} ago.", { age: span(daysSincePush * 24) }),
                tone: "warn" as const,
              }
            : {
                a: tr("Looks inactive: last push {age} ago.", { age: span(daysSincePush * 24) }),
                tone: "warn" as const,
              }),
  };
  const releases: Answer =
    rel.data?.status === "ok"
      ? releaseAnswer(rel.data, tr, span, gh)
      : {
          id: "releases",
          q: tr("Does it ship releases?"),
          a: rel.isPending ? tr("Reading releases…") : tr("Releases couldn't be read just now."),
          tone: "muted",
          href: `${gh}/releases`,
        };
  const use: Answer = {
    id: "license",
    q: tr("Can I use it in my project?"),
    tab: "people",
    ...(tier === "Permissive"
      ? {
          a: tr("Permissive license ({spdx}): use, change and ship it, keeping the notice.", {
            spdx: license ?? "",
          }),
          tone: "good" as const,
        }
      : tier === "Weak copyleft"
        ? {
            a: tr("Weak copyleft ({spdx}): changes to its own files must be shared.", {
              spdx: license ?? "",
            }),
            tone: "warn" as const,
          }
        : tier === "Strong copyleft"
          ? {
              a: tr("Strong copyleft ({spdx}): shipping it can require sharing your code too.", {
                spdx: license ?? "",
              }),
              tone: "warn" as const,
            }
          : tier === "Unspecified"
            ? {
                a: tr("No license: by default nobody may reuse it. Ask the owner first."),
                tone: "warn" as const,
              }
            : {
                a: tr("{tier} license: read its terms before you ship it.", { tier: tr(tier) }),
                tone: "warn" as const,
              }),
  };
  const safe: Answer = {
    id: "safety",
    q: tr("Any safety warnings?"),
    tab: "trust",
    ...(flagged
      ? {
          a: tr("Yes: Omnivarus hid it from lists. Read the warning first."),
          tone: "warn" as const,
        }
      : review
        ? {
            a: tr("A check matched and needs review. Read the warning first."),
            tone: "warn" as const,
          }
        : {
            a: tr("None from the wording and activity checks. That's not an audit."),
            tone: "good" as const,
          }),
  };

  const rows = [kept, releases, use, safe];
  return (
    <Panel
      title={tr("Before you adopt")}
      docs="dossier"
      docsLabel={tr("Where the answers come from")}
      note={tr(
        "Read from GitHub: pushes, commits, releases, the license and Omnivarus checks. Not legal advice, an audit or a recommendation.",
      )}
    >
      <ul className="card block">
        {rows.map((r) => {
          const dot =
            r.tone === "good" ? "bg-signal" : r.tone === "warn" ? "bg-warn" : "bg-muted-foreground";
          const body = (
            <>
              <span aria-hidden className={`mt-2 size-2 shrink-0 ${dot}`} />
              <span className="min-w-0 flex-1">
                <span className="label-mono block text-muted-foreground">{r.q}</span>
                <span className="mt-1 block text-sm">{r.a}</span>
              </span>
              {r.href ? (
                <ArrowUpRight aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground" />
              ) : null}
            </>
          );
          const cls =
            "flex items-start gap-3 p-4 transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/5";
          return (
            <li key={r.id} className="shadow-[0_-1px_0_0_var(--border)] first:shadow-none">
              {r.tab ? (
                <Link {...dossierTo(owner, name, r.tab)} className={cls}>
                  {body}
                </Link>
              ) : (
                <a href={r.href} target="_blank" rel="noreferrer" className={cls}>
                  {body}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function useUpkeep(owner: string, name: string) {
  return useQuery({
    queryKey: ["upkeep", `${owner}/${name}`.toLowerCase()],
    queryFn: () => getUpkeep({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}

/** Merge and close times from the latest closed pull requests and issues. */
export function PullsIssuesPanel({
  owner,
  name,
  openIssues,
}: {
  owner: string;
  name: string;
  /** GitHub's open_issues, which counts open pull requests too. */
  openIssues: number;
}) {
  const tr = useT();
  const num = useNum();
  const span = useSpan();
  const q = useUpkeep(owner, name);
  const gh = `https://github.com/${owner}/${name}`;
  const data =
    q.data?.status === "ok" ? (q.data as Extract<UpkeepReading, { status: "ok" }>) : null;
  const p = data?.pulls ?? null;
  const i = data?.issues ?? null;
  return (
    <Panel
      title={tr("Pull requests & issues")}
      docs="dossier"
      docsLabel={tr("How these are measured")}
      note={tr(
        "From the latest 30 closed pull requests and up to 30 closed issues. Typical means the middle value; fewer than 5 give none. Bots don't count as outside contributors.",
      )}
    >
      {q.isPending ? (
        <StateBox kind="loading">{tr("Reading pull requests and issues…")}</StateBox>
      ) : !data ? (
        <StateBox kind="error" onRetry={() => void q.refetch()}>
          {tr("Couldn't read pull requests and issues just now.")}
        </StateBox>
      ) : (
        <>
          <TileGrid card className="grid-cols-2">
            <Tile
              label={tr("Typical time to merge")}
              value={p?.mergeHours != null ? span(p.mergeHours) : "—"}
              hint={
                p
                  ? tr("{merged} of {sampled} closed were merged", {
                      merged: p.merged,
                      sampled: p.sampled,
                    })
                  : undefined
              }
              tone={p?.mergeHours == null ? "muted" : undefined}
            />
            <Tile
              label={tr("Merged from outside the team")}
              value={p?.outsidePct != null ? `${p.outsidePct}%` : "—"}
              hint={
                p && p.outsidePct != null
                  ? tr("{n} merged pull requests by people outside the team", {
                      n: p.outsideMerged,
                    })
                  : tr("Too few merged pull requests")
              }
              tone={p?.outsidePct == null ? "muted" : undefined}
            />
            <Tile
              label={tr("Typical time to close an issue")}
              value={i?.closeHours != null ? span(i.closeHours) : "—"}
              hint={
                i && i.notPlannedPct != null
                  ? tr("{pct}% closed as not planned", { pct: i.notPlannedPct })
                  : tr("{n} closed issues read", { n: i?.sampled ?? 0 })
              }
              tone={i?.closeHours == null ? "muted" : undefined}
            />
            <Tile
              label={tr("Open now")}
              value={
                data.openPulls != null
                  ? num(Math.max(0, openIssues - data.openPulls))
                  : num(openIssues)
              }
              hint={
                data.openPulls != null
                  ? tr("issues, plus {n} open pull requests", { n: num(data.openPulls) })
                  : tr("issues and pull requests together")
              }
            />
          </TileGrid>
          {p && p.sampled >= 10 && p.merged / p.sampled < 0.2 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              {tr(
                "Most closed pull requests here were closed without merging. Open an issue before you write code.",
              )}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`${gh}/pulls?q=is%3Apr+is%3Aclosed`}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost gap-2"
            >
              {tr("Closed pull requests")} <ArrowUpRight className="size-3.5" />
            </a>
            <a
              href={`${gh}/issues?q=is%3Aissue+is%3Aclosed`}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost gap-2"
            >
              {tr("Closed issues")} <ArrowUpRight className="size-3.5" />
            </a>
          </div>
        </>
      )}
    </Panel>
  );
}

/** Contributing guide, templates, code of conduct, owners and funding, found in the file list. */
export function ContributePanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const q = useUpkeep(owner, name);
  const gh = `https://github.com/${owner}/${name}`;
  const list = q.data?.status === "ok" ? q.data.contrib : null;
  return (
    <Panel
      title={tr("Ways to contribute and get help")}
      docs="dossier"
      docsLabel={tr("Which files count")}
      note={tr(
        "Files GitHub shows to contributors, found anywhere it reads them. Their contents aren't read or judged.",
      )}
    >
      {q.isPending ? (
        <StateBox kind="loading">{tr("Reading the file list…")}</StateBox>
      ) : list === null ? (
        <StateBox kind="error" onRetry={() => void q.refetch()}>
          {tr("Couldn't read the file list just now.")}
        </StateBox>
      ) : list.length === 0 ? (
        <StateBox>
          {tr(
            "No contributing guide, templates or code of conduct. Start with an issue to ask how they work.",
          )}
        </StateBox>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {list.map((c) => (
            <li key={c.id}>
              <a
                href={`${gh}/${c.path.includes("/") && !/\.\w+$/.test(c.path) ? "tree" : "blob"}/HEAD/${c.path}`}
                target="_blank"
                rel="noreferrer"
                className="label-mono inline-flex min-h-11 items-center gap-2 border border-signal px-3 text-signal hover:bg-signal/10"
              >
                {tr(c.label)} <ArrowUpRight className="size-3.5" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
