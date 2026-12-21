import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";

import { Dossier } from "@/components/dossier";
import { RouteError } from "@/components/route-states";
import { formatCompact } from "@/lib/signals";
import { shareImage } from "@/lib/feeds";
import { repoQuery } from "@/lib/radar.queries";

import { msg, useT } from "@/i18n";

export const Route = createFileRoute("/repo/$owner/$name")({
  loader: async ({ context, params }) => {
    const repo = await context.queryClient.ensureQueryData(repoQuery(params.owner, params.name));
    if (!repo) throw notFound();
    // A repo that moved or was renamed on GitHub lives at its current name; old links forward there.
    if (repo.full_name.toLowerCase() !== `${params.owner}/${params.name}`.toLowerCase())
      throw redirect({
        to: "/repo/$owner/$name",
        params: { owner: repo.owner, name: repo.name },
        statusCode: 301,
      });
    return repo;
  },
  head: ({ loaderData }) =>
    loaderData
      ? {
          meta: [
            { title: `${loaderData.full_name} — momentum & velocity · Omnivarus` },
            {
              name: "description",
              content:
                `${loaderData.full_name}: ${formatCompact(loaderData.stars)} stars, momentum ${loaderData.momentum.toFixed(1)}. ${loaderData.description ?? ""}`.slice(
                  0,
                  158,
                ),
            },
            { property: "og:title", content: `${loaderData.full_name} — Omnivarus dossier` },
            {
              property: "og:description",
              content: (loaderData.description ?? "Repository signal dossier").slice(0, 158),
            },
            { property: "og:type", content: "article" },
            ...shareImage(
              `/api/public/og/repo/${loaderData.owner}/${loaderData.name}`,
              `${loaderData.full_name} on Omnivarus`,
            ),
          ],
        }
      : { meta: [{ title: "Repository — Omnivarus" }, { name: "robots", content: "noindex" }] },
  component: RepoPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("This dossier could not load. Try again shortly.")}</RouteError>
  ),
  notFoundComponent: NotFound,
});

function NotFound() {
  const tr = useT();
  const { owner, name } = Route.useParams();
  return (
    <div className="mx-auto max-w-3xl px-6 py-24">
      <p className="label-mono text-hot">{tr("No contact")}</p>
      <h1 className="mt-2 break-words font-display text-3xl font-bold">
        {owner}/{name}
      </h1>
      <p className="mt-4 text-muted-foreground">
        {tr(
          "This repository isn't in the catalogue and GitHub didn't return it. It may be private, renamed or misspelled.",
        )}
      </p>
      <Link
        to="/screener"
        className="label-mono mt-6 inline-block border border-signal px-4 py-2 text-signal"
      >
        {tr("Back to screener")}
      </Link>
    </div>
  );
}

function RepoPage() {
  const initial = Route.useLoaderData();
  const { owner, name } = Route.useParams();
  return <Dossier initial={initial} owner={owner} name={name} tab="signal" />;
}
