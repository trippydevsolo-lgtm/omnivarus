import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import { Dossier } from "@/components/dossier";
import { RouteError } from "@/components/route-states";
import { UntrackedRepo } from "@/components/untracked-repo";
import { isAdult } from "@/lib/adult";
import { formatCompact, formatMomentum } from "@/lib/signals";
import { shareImage, previewText } from "@/lib/feeds";
import { repoQuery } from "@/lib/radar.queries";

import { msg } from "@/i18n";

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
                `${loaderData.full_name}: ${formatCompact(loaderData.stars)} stars, momentum ${formatMomentum(loaderData) ?? "warming up"}. ${loaderData.description ?? ""}`.slice(
                  0,
                  158,
                ),
            },
            {
              property: "og:title",
              content: previewText(`${loaderData.full_name} — Omnivarus dossier`),
            },
            {
              property: "og:description",
              content: previewText(
                (loaderData.description ?? "Repository signal dossier").slice(0, 158),
              ),
            },
            { property: "og:type", content: "article" },
            ...(isAdult(loaderData) ? [{ name: "robots", content: "noindex" }] : []),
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
  const { owner, name } = Route.useParams();
  return <UntrackedRepo owner={owner} name={name} />;
}

function RepoPage() {
  const initial = Route.useLoaderData();
  const { owner, name } = Route.useParams();
  return <Dossier initial={initial} owner={owner} name={name} tab="signal" />;
}
