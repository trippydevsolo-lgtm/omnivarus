import { RouteError } from "@/components/route-states";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { ShareProfile } from "@/components/builder-card";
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
import { formatCompact } from "@/lib/signals";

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
            { property: "og:title", content: `${loaderData.owner} on Omnivarus` },
            {
              property: "og:description",
              content: `Every tracked repository by ${loaderData.owner}, ranked by momentum.`,
            },
            { property: "og:type", content: "profile" },
            { name: "twitter:card", content: "summary" },
          ],
        }
      : {
          meta: [{ title: `${params.login} — Omnivarus` }, { name: "robots", content: "noindex" }],
        },
  component: AuthorPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>This author could not load. Try again shortly.</RouteError>
  ),
  notFoundComponent: NoAuthor,
});

function NoAuthor() {
  const { login } = Route.useParams();
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <p className="label-mono text-signal">// No contact</p>
      <h1 className="mt-2 break-words font-display text-3xl font-bold">{login}</h1>
      <p className="mt-4 text-muted-foreground">
        None of this author's repositories is on the radar yet.
      </p>
      <Link
        to="/authors"
        className="label-mono mt-6 inline-block border border-signal px-4 py-2 text-signal"
      >
        Back to authors
      </Link>
    </div>
  );
}

function AuthorPage() {
  const { login } = Route.useParams();
  const { data } = useSuspenseQuery({ ...authorQuery(login), initialData: Route.useLoaderData() });
  const author = data;
  if (!author) return null;
  const stars = author.repos.reduce((sum, r) => sum + r.stars, 0);
  const momentum = author.repos.reduce((sum, r) => sum + r.momentum, 0);
  const sectors = [...new Set(author.repos.map((r) => r.sector))];
  const launchCutoff = Date.now() - 90 * 86_400_000;
  const launches = author.repos
    .filter((r) => new Date(r.repo_created_at).getTime() >= launchCutoff)
    .sort((a, b) => b.repo_created_at.localeCompare(a.repo_created_at));
  const record = author.record;
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="max-w-5xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">Radar</Link>
              <Link to="/authors">Builders</Link>
              <span>{author.owner}</span>
            </Breadcrumbs>
          }
          label="Builder"
          title={
            <span className="flex min-w-0 items-center gap-4 normal-case">
              {author.avatar_url ? (
                <img
                  src={`${author.avatar_url}&s=128`}
                  alt=""
                  width={56}
                  height={56}
                  className="size-14 shrink-0 border border-border"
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
              GitHub profile <ArrowUpRight className="size-3.5" />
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

        <TileGrid className="mt-8 grid-cols-2 md:grid-cols-4">
          <Tile label="Tracked repos" value={author.repos.length} />
          <Tile label="Tracked stars" value={formatCompact(stars)} />
          <Tile
            label="Combined momentum"
            info="momentum"
            value={momentum.toFixed(1)}
            tone="signal"
          />
          <Tile
            label="Call hit rate"
            info="hitRate"
            pending={record.rate === null}
            value={record.rate === null ? null : `${Math.round(record.rate * 100)}%`}
            hint={
              record.rate === null
                ? record.calls === 0
                  ? "No calls on their repos yet"
                  : "Calls made, outcomes not due yet"
                : `${record.hits} of ${record.resolved} calls hit`
            }
          />
        </TileGrid>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="border border-border bg-surface p-4">
            <dt className="label-mono text-signal">Follows on Omnivarus</dt>
            <dd className="num mt-1 text-2xl">{author.follows}</dd>
            <dd className="mt-1 text-xs text-muted-foreground">
              Signed-in Omnivarus members following this builder. Totals only.
            </dd>
          </div>
          <div className="border border-border bg-surface p-4">
            <dt className="label-mono text-muted-foreground">GitHub followers</dt>
            <dd className="num mt-1 text-2xl">
              {author.followers !== null ? formatCompact(author.followers) : "—"}
            </dd>
            <dd className="mt-1 text-xs text-muted-foreground">
              {author.followers !== null
                ? "Read from GitHub. Not counted in Followers trending."
                : "Not read from GitHub yet."}
            </dd>
          </div>
        </dl>
        <DocsLink to="builders" className="mt-2">
          How follower counts work / why the two numbers differ
        </DocsLink>

        {launches.length > 0 ? (
          <div className="mt-12">
            <SectionLabel>Recent launches</SectionLabel>
            <div className="mt-4 border border-border">
              {launches.map((r, i) => (
                <RepoLine key={r.id} repo={r} rank={i + 1} />
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Repositories created in the last 90 days.
            </p>
          </div>
        ) : null}

        <div className="mt-12">
          <SectionLabel>Repositories on the radar</SectionLabel>
          {author.repos.length === 0 ? (
            <StateBox className="mt-4">
              None of this builder's own repositories is tracked. They show up here through their
              commits to tracked repos.
            </StateBox>
          ) : (
            <div className="mt-4 border border-border">
              {author.repos.map((r, i) => (
                <RepoLine key={r.id} repo={r} rank={i + 1} />
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Only repositories Omnivarus tracks are listed, not the builder's full GitHub profile.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-2">
          <Panel
            level={2}
            title="Also commits to"
            note="Tracked repos they don't own, from the last 90 days of commits Omnivarus has read."
          >
            {author.contributes.length === 0 ? (
              <StateBox>No commits to other tracked repos seen yet.</StateBox>
            ) : (
              <ul className="border border-border">
                {author.contributes.map((c) => (
                  <li
                    key={c.full_name}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border p-3 last:border-b-0"
                  >
                    <Link
                      to="/repo/$owner/$name"
                      params={{ owner: c.owner, name: c.name }}
                      className="truncate font-mono text-sm hover:text-signal"
                    >
                      {c.full_name}
                    </Link>
                    <span className="label-mono text-muted-foreground">
                      {c.commits} {c.commits === 1 ? "commit" : "commits"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel
            level={2}
            title="Builds with"
            note="People seen committing to the same tracked repos."
          >
            {author.collaborators.length === 0 ? (
              <StateBox>No shared repos seen yet.</StateBox>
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
              className="label-mono mt-4 inline-block text-signal underline underline-offset-4"
            >
              See the builder graph
            </Link>
          </Panel>
        </div>
      </div>
    </div>
  );
}
