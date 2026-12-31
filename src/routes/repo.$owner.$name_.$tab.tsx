// /repo/<owner>/<name>/<tab>: one section of a repo's dossier on its own page (Trust, People &
// risk, Code, Rivals, Community). The overview stays at /repo/<owner>/<name>.
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import { Dossier } from "@/components/dossier";
import { isAdult } from "@/lib/adult";
import { DOSSIER_TABS, type DossierTab } from "@/lib/dossier-tabs";
import { RouteError } from "@/components/route-states";
import { shareImage, previewText } from "@/lib/feeds";
import { repoQuery } from "@/lib/radar.queries";

import { msg } from "@/i18n";

const SUB = DOSSIER_TABS.filter(([id]) => id !== "signal");

const HINTS: Record<string, string> = {
  trust: "Do the stars hold up? Integrity checks, supply chain, build and secrets hygiene.",
  people: "Who builds it, licence, Q-Day readiness and what to check before you depend on it.",
  code: "What's inside, how to run it, and badges and embeds for it.",
  rivals: "The repos closest to it by shared topics and sector, side by side.",
  community: "What people who use it say: community signals and discussion.",
};

export const Route = createFileRoute("/repo/$owner/$name_/$tab")({
  loader: async ({ context, params }) => {
    const tab = SUB.find(([id]) => id === params.tab);
    if (!tab) throw notFound();
    const repo = await context.queryClient.ensureQueryData(repoQuery(params.owner, params.name));
    // Not on file: the dossier's front page explains and offers to add it.
    if (!repo)
      throw redirect({
        to: "/repo/$owner/$name",
        params: { owner: params.owner, name: params.name },
      });
    // A repo that moved or was renamed on GitHub lives at its current name; old links forward there.
    if (repo.full_name.toLowerCase() !== `${params.owner}/${params.name}`.toLowerCase())
      throw redirect({
        to: "/repo/$owner/$name/$tab",
        params: { owner: repo.owner, name: repo.name, tab: params.tab },
        statusCode: 301,
      });
    return { repo, tab: tab[0], label: tab[1] };
  },
  head: ({ loaderData }) =>
    loaderData
      ? {
          meta: [
            { title: `${loaderData.repo.full_name} — ${loaderData.label} · Omnivarus` },
            {
              name: "description",
              content: `${loaderData.repo.full_name}: ${HINTS[loaderData.tab] ?? ""}`.slice(0, 158),
            },
            {
              property: "og:title",
              content: previewText(
                `${loaderData.repo.full_name} — ${loaderData.label} · Omnivarus dossier`,
              ),
            },
            {
              property: "og:description",
              content: previewText(
                (HINTS[loaderData.tab] ?? "Repository signal dossier").slice(0, 158),
              ),
            },
            { property: "og:type", content: "article" },
            ...(isAdult(loaderData.repo) ? [{ name: "robots", content: "noindex" }] : []),
            ...shareImage(
              `/api/public/og/repo/${loaderData.repo.owner}/${loaderData.repo.name}`,
              `${loaderData.repo.full_name} on Omnivarus`,
            ),
          ],
        }
      : { meta: [{ title: "Repository — Omnivarus" }, { name: "robots", content: "noindex" }] },
  component: TabPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("This dossier could not load. Try again shortly.")}</RouteError>
  ),
});

function TabPage() {
  const { repo, tab } = Route.useLoaderData();
  const { owner, name } = Route.useParams();
  return <Dossier initial={repo} owner={owner} name={name} tab={tab as DossierTab} />;
}
