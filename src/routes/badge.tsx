import { queryOptions, useQuery } from "@tanstack/react-query";
import { previewText } from "@/lib/feeds";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";

import { EmbedPanel } from "@/components/embed-panel";
import { Breadcrumbs, DocsLink, PageHeader, Panel, StateBox } from "@/components/kit";
import { useT, useNum } from "@/i18n";
import { getBadgeRepo, getFeatured } from "@/lib/badge-page.functions";

import { fixed1 } from "@/lib/signals";
const DESCRIPTION =
  "Free README badges for any GitHub repo Omnivarus tracks: momentum, 7-day star growth, signal, Q-Day readiness, and a Featured badge that only Called and Breakout repos earn.";

const featuredQuery = queryOptions({
  queryKey: ["badge-featured"],
  queryFn: () => getFeatured(),
  staleTime: 5 * 60 * 1000,
});
const repoQuery = (repo: string) =>
  queryOptions({
    queryKey: ["badge-repo", repo.toLowerCase()],
    queryFn: () => getBadgeRepo({ data: { repo } }),
    staleTime: 5 * 60 * 1000,
  });

const searchSchema = z.object({ repo: z.string().max(300).optional().catch(undefined) });

export const Route = createFileRoute("/badge")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Get your badge — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: previewText("Get your badge — Omnivarus") },
      { property: "og:description", content: previewText(DESCRIPTION) },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loaderDeps: ({ search }) => ({ repo: search.repo }),
  // Both on the server so the page arrives whole, with no loading box swapping in.
  loader: async ({ context, deps }) => {
    const [featured, lookup] = await Promise.all([
      context.queryClient.ensureQueryData(featuredQuery).catch(() => undefined),
      deps.repo
        ? context.queryClient.ensureQueryData(repoQuery(deps.repo)).catch(() => undefined)
        : undefined,
    ]);
    return { featured, lookup };
  },
  component: BadgePage,
});

const WRAP = "mx-auto max-w-[100rem] px-4 py-12 sm:px-6";
const badgeSrc = (full: string) => {
  const [o = "", n = ""] = full.split("/");
  return `/api/public/badge/${encodeURIComponent(o)}/${encodeURIComponent(n)}?metric=featured`;
};

function BadgePage() {
  const num = useNum();
  const tr = useT();
  const { repo } = Route.useSearch();
  const loaded = Route.useLoaderData();
  const navigate = useNavigate({ from: "/badge" });
  const [input, setInput] = useState(repo ?? "");
  const featured = useQuery(
    loaded.featured ? { ...featuredQuery, initialData: loaded.featured } : featuredQuery,
  );
  const lookup = useQuery({
    ...repoQuery(repo ?? ""),
    enabled: !!repo,
    ...(loaded.lookup ? { initialData: loaded.lookup } : {}),
  });

  return (
    <div className={WRAP}>
      <div className="max-w-3xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              <span>{tr("Get your badge")}</span>
            </Breadcrumbs>
          }
          label={tr("Free")}
          title={tr("Get your badge")}
          intro={tr(
            "Put your repo's live readings in its README. Pick a number to show, copy one line of markdown, done. Free, no sign-up, and loading a badge never calls GitHub.",
          )}
        />
        <p className="mt-3 text-sm">
          <DocsLink to="badges">{tr("How badges and embeds work")}</DocsLink>
        </p>

        <form
          className="mt-8 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            const v = input.trim();
            void navigate({ search: v ? { repo: v } : {} });
          }}
        >
          <label htmlFor="badge-repo" className="sr-only">
            {tr("GitHub repo")}
          </label>
          <input
            id="badge-repo"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="owner/name or github.com/owner/name"
            autoComplete="off"
            spellCheck={false}
            className="min-h-11 flex-1 border border-border bg-background px-3 font-mono text-sm focus:border-signal focus:outline-none"
          />
          <button type="submit" className="btn-solid min-h-11 px-5">
            {tr("Get badge")}
          </button>
        </form>
      </div>

      <div className="mt-6 max-w-3xl">
        {!repo ? null : lookup.isPending ? (
          <StateBox kind="loading">{tr("Looking it up…")}</StateBox>
        ) : lookup.isError || !lookup.data ? (
          <StateBox kind="error" onRetry={() => void lookup.refetch()}>
            {tr("Couldn't look that repo up right now.")}
          </StateBox>
        ) : lookup.data.state === "invalid" ? (
          <p className="border border-border bg-background p-3 text-sm text-muted-foreground">
            {tr("That doesn't look like a GitHub repo. Try owner/name, like tiann/iDroid.")}
          </p>
        ) : lookup.data.state === "untracked" ? (
          <p className="border border-border bg-background p-3 text-sm text-muted-foreground">
            {tr("Omnivarus doesn't track this repo yet, so there are no readings for a badge.")}{" "}
            <Link
              to="/repo/$owner/$name"
              params={{ owner: lookup.data.owner, name: lookup.data.name }}
              className="text-signal underline underline-offset-2"
            >
              {tr("Open it to add it")}
            </Link>
          </p>
        ) : lookup.data.state === "hidden" ? (
          <p className="border border-border bg-background p-3 text-sm text-muted-foreground">
            {tr(
              "This repo is hidden by the malware rules, so its badge shows its name only. If the flag looks wrong, you can appeal it from its dossier.",
            )}
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm">
              <Link
                to="/repo/$owner/$name"
                params={{ owner: lookup.data.owner, name: lookup.data.name }}
                className="font-mono text-foreground hover:text-signal"
              >
                {lookup.data.full_name}
              </Link>{" "}
              <span className="text-muted-foreground">
                {lookup.data.featured
                  ? tr("has earned the Featured badge: {what}.", { what: lookup.data.featured })
                  : tr("hasn't earned the Featured badge yet. The other badges work today.")}
              </span>
            </p>
            <EmbedPanel
              key={lookup.data.full_name}
              owner={lookup.data.owner}
              name={lookup.data.name}
              fullName={lookup.data.full_name}
              initialMetric={lookup.data.featured ? "featured" : "momentum"}
              level={2}
            />
          </div>
        )}
      </div>

      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <Panel
          id="featured-called"
          level={2}
          title={tr("Featured: Called")}
          note={tr(
            "Repos Omnivarus called on the public record. The Call stays on the badge, hit or miss.",
          )}
        >
          <FeaturedList
            rows={featured.data?.called.map((c) => ({
              full_name: c.full_name,
              meta: tr("Call #{n} · {day}", { n: c.n, day: c.day }),
            }))}
            loading={featured.isPending}
            empty={tr("No Calls yet.")}
          />
        </Panel>
        <Panel
          id="featured-breakout"
          level={2}
          title={tr("Featured: Breakout now")}
          note={tr(
            "Repos whose measured growth alone reaches Breakout, with at least 250 real stars in 7 days and 25 in the last day, ranked by stars gained. The badge drops back to Tracked when the growth does.",
          )}
        >
          <FeaturedList
            rows={featured.data?.breakout.map((b) => ({
              full_name: b.full_name,
              meta: tr("+{n} stars in 7 days · momentum {m}", {
                n: num(b.gain7d),
                m: fixed1(b.momentum),
              }),
            }))}
            loading={featured.isPending}
            empty={tr("No repo is in Breakout right now.")}
          />
        </Panel>
      </div>
      <p className="mt-6 max-w-3xl text-sm text-muted-foreground">
        {tr(
          "The Featured badge can't be bought, requested or switched on by hand. It is earned from stored readings only, and community boosts never count toward it. A badge is not an endorsement of the repo, by us or by its owner.",
        )}
      </p>
    </div>
  );
}

function FeaturedList({
  rows,
  loading,
  empty,
}: {
  rows: { full_name: string; meta: string }[] | undefined;
  loading: boolean;
  empty: string;
}) {
  const tr = useT();
  if (loading && !rows) return <StateBox kind="loading">{tr("Loading…")}</StateBox>;
  if (!rows || rows.length === 0)
    return (
      <p className="border border-border bg-background p-3 text-sm text-muted-foreground">
        {empty}
      </p>
    );
  return (
    <ul className="divide-y divide-border border border-border bg-background">
      {rows.map((r) => (
        <li key={r.full_name} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
          <span className="min-w-0 basis-full sm:basis-auto sm:flex-1">
            <span className="block truncate font-mono text-sm">{r.full_name}</span>
            <span className="label-mono text-muted-foreground">{r.meta}</span>
          </span>
          <img
            src={badgeSrc(r.full_name)}
            alt={tr("Featured badge for {repo}", { repo: r.full_name })}
            height={20}
            loading="lazy"
            className="h-5"
          />
          <Link
            to="/badge"
            search={{ repo: r.full_name }}
            className="label-mono inline-flex min-h-11 items-center text-signal hover:underline"
          >
            {tr("Get it")}
          </Link>
        </li>
      ))}
    </ul>
  );
}
