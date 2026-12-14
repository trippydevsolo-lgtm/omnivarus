import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { Breadcrumbs, PageHeader, StateBox, Tile, TileGrid } from "@/components/kit";
import { RepoLine, SectionLabel } from "@/components/repo-bits";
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
            { title: `${loaderData.owner} — tracked repositories · FirstBlip` },
            { name: "description", content: `${loaderData.owner} has ${loaderData.repos.length} repositories on the FirstBlip radar. Momentum, velocity and trend for each.` },
            { property: "og:title", content: `${loaderData.owner} on FirstBlip` },
            { property: "og:description", content: `Every tracked repository by ${loaderData.owner}, ranked by momentum.` },
            { property: "og:type", content: "profile" },
            { name: "twitter:card", content: "summary" },
          ],
        }
      : { meta: [{ title: `${params.login} — FirstBlip` }, { name: "robots", content: "noindex" }] },
  component: AuthorPage,
  errorComponent: () => (
    <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6"><StateBox kind="error">This author could not load. Try again shortly.</StateBox></div>
  ),
  notFoundComponent: NoAuthor,
});

function NoAuthor() {
  const { login } = Route.useParams();
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <p className="label-mono text-signal">// No contact</p>
      <h1 className="mt-2 break-words font-display text-3xl font-bold">{login}</h1>
      <p className="mt-4 text-muted-foreground">None of this author's repositories is on the radar yet.</p>
      <Link to="/authors" className="label-mono mt-6 inline-block border border-signal px-4 py-2 text-signal">Back to authors</Link>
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
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={<Breadcrumbs><Link to="/">Radar</Link><Link to="/authors">Authors</Link><span>{author.owner}</span></Breadcrumbs>}
        label="Author"
        title={
          <span className="flex min-w-0 items-center gap-4 normal-case">
            {author.avatar_url ? <img src={`${author.avatar_url}&s=128`} alt="" width={56} height={56} className="size-14 shrink-0 border border-border" /> : null}
            <span className="min-w-0 break-words text-3xl sm:text-5xl">{author.owner}</span>
          </span>
        }
      >
        <a
          href={`https://github.com/${author.owner}`}
          target="_blank"
          rel="noreferrer"
          className="label-mono mt-6 inline-flex items-center gap-2 border border-border px-3 py-2 hover:border-signal hover:text-signal"
        >
          GitHub profile <ArrowUpRight className="size-3.5" />
        </a>
      </PageHeader>

      <TileGrid className="mt-8 grid-cols-3">
        <Tile label="Tracked repos" value={author.repos.length} />
        <Tile label="Tracked stars" value={formatCompact(stars)} />
        <Tile label="Combined momentum" info="momentum" value={momentum.toFixed(1)} tone="signal" />
      </TileGrid>

      <div className="mt-12">
        <SectionLabel>Repositories on the radar</SectionLabel>
        <div className="mt-4 border border-border">
          {author.repos.map((r, i) => <RepoLine key={r.id} repo={r} rank={i + 1} />)}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Only repositories FirstBlip tracks are listed, not the author's full GitHub profile.</p>
      </div>
    </div>
  );
}
