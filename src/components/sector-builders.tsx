import { Link } from "@tanstack/react-router";

import { SectionLabel } from "@/components/repo-bits";
import { StateBox } from "@/components/kit";
import { msg, useNum, useT } from "@/i18n";
import {
  BUILDERS_MIN_REPOS,
  type BuilderVerdict,
  type SectorBuilders as Builders,
} from "@/lib/sector-builders";

const VERDICT: Record<BuilderVerdict, { title: string; body: string; tone: string }> = {
  spread: {
    title: msg("Spread out: many builders, one or two repos each"),
    body: msg(
      "The five biggest builders with more than one repo here have under a quarter of its repos.",
    ),
    tone: "text-signal",
  },
  some: {
    title: msg("A few builders stand out"),
    body: msg(
      "The five biggest builders with more than one repo here have between a quarter and two fifths of its repos.",
    ),
    tone: "text-foreground",
  },
  led: {
    title: msg("Led by a few builders"),
    body: msg(
      "The five biggest builders with more than one repo here have two fifths of its repos or more.",
    ),
    tone: "text-warn",
  },
  insufficient: {
    title: msg("Too few repos to tell"),
    body: msg("A verdict needs at least {min} repos in the sector."),
    tone: "text-muted-foreground",
  },
};

/** Who builds a sector, and which sectors share its topics. */
export function SectorBuilders({ builders: b }: { builders: Builders | null }) {
  const tr = useT();
  const num = useNum();
  if (!b) return <StateBox>{tr("Builders could not load. Try again shortly.")}</StateBox>;
  const v = VERDICT[b.verdict];
  const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)}%`);
  return (
    <div className="flex h-full flex-col">
      <SectionLabel>{tr("Who builds it, and what's next door?")}</SectionLabel>
      <div className="card mt-4 flex-1 space-y-4 p-4">
        <div>
          <p className={`font-display text-base ${v.tone}`}>{tr(v.title)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {tr(v.body, { min: BUILDERS_MIN_REPOS })}
          </p>
        </div>
        <dl className="card-stats max-md:grid-flow-row max-md:grid-cols-2 max-md:gap-y-4 [&>div]:flex [&>div]:flex-col [&>div>dt]:mb-auto max-md:[&>div:nth-child(odd)]:ps-0 max-md:[&>div:nth-child(odd)]:shadow-none border-t border-border pt-4">
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Builders")}</dt>
            <dd className="num mt-auto pt-1 text-lg">{num(b.builders)}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("With one repo here")}</dt>
            <dd className="num mt-auto pt-1 text-lg">{num(b.oneRepo)}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Also build elsewhere")}</dt>
            <dd className="num mt-auto pt-1 text-lg">{num(b.alsoElsewhere)}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Top builder's star share")}</dt>
            <dd className="num mt-auto pt-1 text-lg">{pct(b.topStarShare)}</dd>
          </div>
        </dl>
        {b.topStarOwner && b.topStarShare !== null ? (
          <p className="text-sm text-muted-foreground">
            {tr("{owner} holds the most stars here.", { owner: b.topStarOwner })}
          </p>
        ) : null}
        {b.top.length > 0 ? (
          <div>
            <p className="label-mono text-muted-foreground">{tr("Builders with 2+ repos here")}</p>
            <ol className="mt-2 space-y-1 text-sm">
              {b.top.map((t) => (
                <li key={t.owner} className="flex min-w-0 items-baseline gap-2">
                  <Link
                    to="/author/$login"
                    params={{ login: t.owner }}
                    className="block min-w-0 break-all py-0.5 font-mono hover:underline"
                  >
                    {t.owner}
                  </Link>
                  <span className="num ml-auto shrink-0 text-muted-foreground">
                    {tr("{n} repos", { n: num(t.repos) })}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
        <div>
          <p className="label-mono text-muted-foreground">{tr("Sectors next door")}</p>
          {b.neighbours.length > 0 ? (
            <ul className="mt-2 space-y-3 text-sm">
              {b.neighbours.map((n) => (
                <li key={n.sector} className="min-w-0">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                    <Link
                      to="/sector/$name"
                      params={{ name: n.sector }}
                      className="inline-block py-0.5 font-display hover:underline"
                    >
                      {n.sector}
                    </Link>
                    <span
                      className={`label-mono ${n.close ? "text-signal" : "text-muted-foreground"}`}
                    >
                      {n.close ? tr("Close neighbour") : tr("Some overlap")}
                    </span>
                    {n.sharedBuilders > 0 ? (
                      <span className="label-mono ml-auto text-muted-foreground">
                        {n.sharedBuilders === 1
                          ? tr("1 shared builder")
                          : tr("{n} shared builders", { n: num(n.sharedBuilders) })}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 break-words font-mono text-xs text-muted-foreground">
                    {n.topics.join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              {tr("No sector shares enough topics with this one to count as next door.")}
            </p>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {tr(
            "A builder is the account that owns the repo, a person or an organisation. Next door means the two sectors' repos share topics; topics found across many sectors count for less, and a topic needs at least two repos in a sector to count. Each repo sits in one sector, so a near neighbour is where to look next, not a duplicate.",
          )}
        </p>
      </div>
    </div>
  );
}
