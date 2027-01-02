import { rateText } from "@/lib/early";
import { Count } from "@/components/count";
import { previewText, shareImage } from "@/lib/feeds";
import { RouteError } from "@/components/route-states";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { ShareProfile } from "@/components/builder-card";
import { BuilderCalls } from "@/components/builder-calls";
import { BuilderGrowth } from "@/components/builder-growth";
import { ConcentrationTile, SectorFootprint } from "@/components/builder-portfolio";
import { BuilderRepoList, isNewRepo } from "@/components/builder-repos";
import { BuilderCommitters } from "@/components/builder-committers";
import { BuilderFollowers } from "@/components/builder-followers";
import { BuilderLicences } from "@/components/builder-licences";
import { BuilderSectorRank } from "@/components/builder-sector-rank";
import { BuilderMoves } from "@/components/builder-moves";
import { BuilderUpkeep } from "@/components/builder-upkeep";
import { FollowButton } from "@/components/follow-button";
import {
  DocsLink,
  Breadcrumbs,
  PageHeader,
  Panel,
  StateBox,
  Tile,
  TileGrid,
} from "@/components/kit";
import { RepoLine, SectionLabel, SectorChip } from "@/components/repo-bits";
import { authorQuery } from "@/lib/radar.queries";

import { msg, useT } from "@/i18n";
export const Route = createFileRoute("/author/$login")({
  loader: async ({ context, params }) => {
    const author = await context.queryClient.ensureQueryData(authorQuery(params.login));
    if (!author) throw notFound();
    return author;
  },
  head: ({ loaderData, params }) =>
    loaderData
      ? {
          meta: [
            { title: `${loaderData.owner} — tracked repositories · Omnivarus` },
            {
              name: "description",
              content: `${loaderData.owner} has ${loaderData.repos.length} repositories on the Omnivarus radar. Momentum, velocity and trend for each.`,
            },
            { property: "og:title", content: previewText(`${loaderData.owner} on Omnivarus`) },
            {
              property: "og:description",
              content: previewText(
                `Every tracked repository by ${loaderData.owner}, ranked by momentum.`,
              ),
            },
            { property: "og:type", content: "profile" },
            ...shareImage(
              `/api/public/og/author/${encodeURIComponent(loaderData.owner)}`,
              `${loaderData.owner} on Omnivarus`,
            ),
          ],
        }
      : {
          meta: [
            { title: `Builder ${params.login}: not on the radar yet — Omnivarus` },
            {
              name: "description",
              content: `Omnivarus tracks no repositories by ${params.login} yet.`,
            },
            { property: "og:title", content: previewText(`Builder ${params.login} — Omnivarus`) },
            {
              property: "og:description",
              content: previewText(`Omnivarus tracks no repositories by ${params.login} yet.`),
            },
            { name: "robots", content: "noindex" },
          ],
        },
  component: AuthorPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("This author could not load. Try again shortly.")}</RouteError>
  ),
  notFoundComponent: NoAuthor,
});

function NoAuthor() {
  const tr = useT();
  const { login } = Route.useParams();
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <p className="label-mono text-muted-foreground">{tr("// Builder")}</p>
      <h1 className="display-lg mt-2 break-words">
        {tr("Builder")} <span className="normal-case">{login}</span>
      </h1>
      <p className="mt-4 text-muted-foreground">
        {tr("None of this author's repositories is on the radar yet.")}
      </p>
      <Link to="/authors" className="btn-line mt-6">
        {tr("Back to authors")}
      </Link>
    </div>
  );
}

function AuthorPage() {
  const tr = useT();
  const { login } = Route.useParams();
  const { data } = useSuspenseQuery({ ...authorQuery(login), initialData: Route.useLoaderData() });
  const author = data;
  if (!author) return null;
  const stars = author.repos.reduce((sum, r) => sum + r.stars, 0);
  const sectors = [...new Set(author.repos.map((r) => r.sector))];
  // Enough repos to fill the main column beside a side rail of panels.
  const railed = author.repos.length >= 10;
  const record = author.record;
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div>
        <div className="mx-auto max-w-5xl">
          <PageHeader
            crumbs={
              <Breadcrumbs>
                <Link to="/">{tr("Radar")}</Link>
                <Link to="/authors">{tr("Builders")}</Link>
                <span>{author.owner}</span>
              </Breadcrumbs>
            }
            label={tr("Builder")}
            title={
              <span className="flex min-w-0 items-center gap-4 normal-case">
                {author.avatar_url ? (
                  <img
                    src={`${author.avatar_url}&s=128`}
                    alt=""
                    width={56}
                    height={56}
                    className="avatar size-14 shrink-0"
                  />
                ) : null}
                <span className="min-w-0 break-words text-3xl sm:text-5xl">{author.owner}</span>
              </span>
            }
          >
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <FollowButton login={author.owner} withLabel />
              <a
                href={`https://github.com/${author.owner}`}
                target="_blank"
                rel="noreferrer"
                className="btn-ghost gap-2"
              >
                {tr("GitHub profile")} <ArrowUpRight className="size-3.5" />
              </a>
              <ShareProfile
                login={author.owner}
                repos={author.repos.length}
                topRepo={
                  [...author.repos].sort((a, b) => b.momentum - a.momentum)[0]?.full_name ?? null
                }
              />
            </div>
            {sectors.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {sectors.map((s) => (
                  <SectorChip key={s} sector={s} />
                ))}
              </div>
            ) : null}
          </PageHeader>
        </div>

        <TileGrid className="mt-8 grid-cols-2 md:grid-cols-4">
          <Tile label={tr("Tracked repos")} value={author.repos.length} />
          <Tile label={tr("Tracked stars")} value={<Count n={stars} />} />
          <ConcentrationTile repos={author.repos} />
          <Tile
            label={tr("Call hit rate")}
            info="hitRate"
            pending={record.rate === null}
            value={rateText(record.hits, record.resolved, tr)}
            hint={
              record.rate === null
                ? record.calls === 0
                  ? tr("No calls on their repos yet")
                  : tr("Calls made, outcomes not due yet")
                : tr("{hits} of {resolved} calls hit", {
                    hits: record.hits,
                    resolved: record.resolved,
                  })
            }
          />
        </TileGrid>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 [&_dd]:max-w-[75ch]">
          <div className="card p-4">
            <dt className="label-mono text-muted-foreground">{tr("Follows on Omnivarus")}</dt>
            <dd className="num-display mt-1 text-2xl">{author.follows}</dd>
            <dd className="mt-1 text-xs text-muted-foreground">
              {tr("Signed-in Omnivarus members following this builder. Totals only.")}
            </dd>
          </div>
          <div className="card p-4">
            <dt className="label-mono text-muted-foreground">{tr("GitHub followers")}</dt>
            <dd className="num-display mt-1 text-2xl">
              {author.followers !== null ? <Count n={author.followers} /> : "—"}
            </dd>
            <dd className="mt-1 text-xs text-muted-foreground">
              {author.followers !== null
                ? tr("Read from GitHub. Not counted in Most followed.")
                : tr(
                    "Not read yet. Omnivarus reads follower counts from the people whose commits it reads, so organisations and builders with no commits read yet show none.",
                  )}
            </dd>
          </div>
        </dl>
        <DocsLink to="builders" className="mt-2">
          {tr("How follower counts work / why the two numbers differ")}
        </DocsLink>

        {/* Wide screens with a long repo list: the list takes the main column and the footprint and
            people panels sit in a rail beside it. With only a few repos the rail would tower over an
            empty left side, so the list runs full width and the panels follow in a three-column grid. */}
        {railed ? (
          <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_26rem] xl:grid-rows-[auto_1fr] xl:items-start xl:gap-x-12 2xl:grid-cols-[minmax(0,1fr)_30rem]">
            <div className="xl:col-start-2 xl:row-start-1">
              <BuilderCalls calls={author.calls} />
              <BuilderGrowth growth={author.growth} />
              <SectorFootprint repos={author.repos} />
              <BuilderUpkeep upkeep={author.upkeep} />
              <BuilderMoves moves={author.moves} />
              <BuilderFollowers history={author.followerHistory} />
              <BuilderLicences licences={author.licences} />
              <BuilderCommitters committers={author.committers} />
              <BuilderSectorRank rank={author.sectorRank} />
            </div>
            <div className="mt-12 xl:col-start-1 xl:row-span-2 xl:row-start-1">
              <SectionLabel>{tr("Repositories on the radar")}</SectionLabel>
              {author.repos.length === 0 ? (
                <StateBox className="mt-4">
                  {tr(
                    "None of this builder's own repositories is tracked. They show up here through their commits to tracked repos.",
                  )}
                </StateBox>
              ) : (
                <BuilderRepoList repos={author.repos} />
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                {author.repos.some((r) => isNewRepo(r.repo_created_at))
                  ? tr(
                      "Only repositories Omnivarus tracks are listed, not the builder's full GitHub profile. New repo means created on GitHub in the last 90 days.",
                    )
                  : tr(
                      "Only repositories Omnivarus tracks are listed, not the builder's full GitHub profile.",
                    )}
              </p>
            </div>
            <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-2 xl:col-start-2 xl:row-start-2 xl:grid-cols-1">
              <Panel
                level={2}
                title={tr("Also commits to")}
                note={tr(
                  "Tracked repos they don't own, from the last 90 days of commits Omnivarus has read.",
                )}
              >
                {author.contributes.length === 0 ? (
                  <StateBox>{tr("No commits to other tracked repos seen yet.")}</StateBox>
                ) : (
                  <ul className="card divide-y divide-border">
                    {author.contributes.map((c) => (
                      <li
                        key={c.full_name}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3"
                      >
                        <Link
                          to="/repo/$owner/$name"
                          params={{ owner: c.owner, name: c.name }}
                          className="font-mono text-sm break-all hover:text-signal"
                        >
                          {c.full_name}
                        </Link>
                        <span className="label-mono text-muted-foreground">
                          {c.commits === 1
                            ? tr("1 commit")
                            : tr("{count} commits", { count: c.commits })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel
                level={2}
                title={tr("Builds with")}
                note={tr("People seen committing to the same tracked repos.")}
              >
                {author.collaborators.length === 0 ? (
                  <StateBox>{tr("No shared repos seen yet.")}</StateBox>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {author.collaborators.map((c) => (
                      <li key={c.login}>
                        <Link
                          to="/author/$login"
                          params={{ login: c.login }}
                          className="btn-ghost gap-2"
                        >
                          {c.login}
                          {c.shared > 1 ? (
                            <span className="text-muted-foreground">×{c.shared}</span>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <Link
                  to="/graph"
                  className="label-mono mt-2 inline-flex min-h-11 items-center text-signal underline underline-offset-4"
                >
                  {tr("See the builder graph")}
                </Link>
              </Panel>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-12">
              <SectionLabel>{tr("Repositories on the radar")}</SectionLabel>
              {author.repos.length === 0 ? (
                <StateBox className="mt-4">
                  {tr(
                    "None of this builder's own repositories is tracked. They show up here through their commits to tracked repos.",
                  )}
                </StateBox>
              ) : (
                <BuilderRepoList repos={author.repos} />
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                {author.repos.some((r) => isNewRepo(r.repo_created_at))
                  ? tr(
                      "Only repositories Omnivarus tracks are listed, not the builder's full GitHub profile. New repo means created on GitHub in the last 90 days.",
                    )
                  : tr(
                      "Only repositories Omnivarus tracks are listed, not the builder's full GitHub profile.",
                    )}
              </p>
            </div>
            <div className="grid grid-cols-1 items-start md:grid-cols-2 md:gap-x-10 xl:grid-cols-3">
              <BuilderCalls calls={author.calls} />
              <BuilderGrowth growth={author.growth} />
              <SectorFootprint repos={author.repos} />
              <BuilderUpkeep upkeep={author.upkeep} />
              <BuilderMoves moves={author.moves} />
              <BuilderFollowers history={author.followerHistory} />
              <BuilderLicences licences={author.licences} />
              <BuilderCommitters committers={author.committers} />
              <BuilderSectorRank rank={author.sectorRank} />
            </div>
            <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-2">
              <Panel
                level={2}
                title={tr("Also commits to")}
                note={tr(
                  "Tracked repos they don't own, from the last 90 days of commits Omnivarus has read.",
                )}
              >
                {author.contributes.length === 0 ? (
                  <StateBox>{tr("No commits to other tracked repos seen yet.")}</StateBox>
                ) : (
                  <ul className="card divide-y divide-border">
                    {author.contributes.map((c) => (
                      <li
                        key={c.full_name}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3"
                      >
                        <Link
                          to="/repo/$owner/$name"
                          params={{ owner: c.owner, name: c.name }}
                          className="font-mono text-sm break-all hover:text-signal"
                        >
                          {c.full_name}
                        </Link>
                        <span className="label-mono text-muted-foreground">
                          {c.commits === 1
                            ? tr("1 commit")
                            : tr("{count} commits", { count: c.commits })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel
                level={2}
                title={tr("Builds with")}
                note={tr("People seen committing to the same tracked repos.")}
              >
                {author.collaborators.length === 0 ? (
                  <StateBox>{tr("No shared repos seen yet.")}</StateBox>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {author.collaborators.map((c) => (
                      <li key={c.login}>
                        <Link
                          to="/author/$login"
                          params={{ login: c.login }}
                          className="btn-ghost gap-2"
                        >
                          {c.login}
                          {c.shared > 1 ? (
                            <span className="text-muted-foreground">×{c.shared}</span>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <Link
                  to="/graph"
                  className="label-mono mt-2 inline-flex min-h-11 items-center text-signal underline underline-offset-4"
                >
                  {tr("See the builder graph")}
                </Link>
              </Panel>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
