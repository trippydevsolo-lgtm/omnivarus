import { createFileRoute } from "@tanstack/react-router";

import { SectionLabel } from "@/components/repo-bits";

export const Route = createFileRoute("/docs")({
  head: () => ({
    meta: [
      { title: "Methodology — how FirstBlip measures momentum" },
      { name: "description", content: "Data sources, snapshots, velocity and momentum formulas, signal labels and the limits of every FirstBlip metric." },
      { property: "og:title", content: "Methodology — how FirstBlip measures momentum" },
      { property: "og:description", content: "Formulas, windows and honest uncertainty behind the radar." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Docs,
});

const SECTIONS: { id: string; title: string; body: string[]; formula?: string }[] = [
  {
    id: "data-source",
    title: "Data source",
    body: [
      "All repository data comes from the official GitHub API. Each sweep searches a batch of the 20 sectors, alternating between fresh launches (created within the last year, over 250 stars) and established projects (over 3,000 stars, pushed within 30 days).",
      "This is a broad discovery catalogue, not every repository on GitHub. Any other public repository is fetched on demand when you open or compare it. Stored data stays available if GitHub is slow or unreachable.",
    ],
  },
  {
    id: "snapshots",
    title: "Snapshots",
    body: [
      "GitHub only reports a repository's current star count, not when each star happened. FirstBlip therefore records its own snapshot of stars and forks every time a repository is refreshed, at most once per 10 minutes, and keeps 30 days of history.",
    ],
  },
  {
    id: "velocity",
    title: "Velocity %",
    body: [
      "Velocity over a window compares today's star count with the most recent snapshot taken at least that long ago.",
      "Until such a snapshot exists, a ≈ prefix marks an estimate from the lifetime star rate (window hours ÷ repository age). It is not observed growth, and no fake history is ever created. The measured value replaces it automatically.",
    ],
    formula: "velocity_w = (stars_now − stars_snapshot(≤ t−w)) / stars_snapshot(≤ t−w) × 100",
  },
  {
    id: "momentum",
    title: "Momentum score",
    body: [
      "A weighted blend that rewards acceleration: short windows carry more weight so breakouts surface early. Estimates can contribute and are labelled. Momentum is not a percentage and not an investment recommendation.",
    ],
    formula: "momentum = 3·v_1h + 1.5·v_24h + 0.5·v_7d",
  },
  {
    id: "labels",
    title: "Signal labels",
    body: [
      "BREAKOUT: momentum of 25 or more. CLIMBING: 5 or more. STEADY: below 5. COOLING: a measured 24-hour window in which stars went down. Cooling is never assigned from an estimate.",
    ],
  },
  {
    id: "builder-ratio",
    title: "Builder ratio",
    body: [
      "Forks divided by stars. Stars are a lightweight save signal; forks indicate copying activity. Compare both as an audience-shape clue, not a verdict on production use.",
    ],
    formula: "builder_ratio = forks / stars × 100",
  },
  {
    id: "licenses",
    title: "License tiers",
    body: [
      "Each repository's declared SPDX identifier is grouped into Permissive, Weak copyleft, Strong copyleft, Source-available or Unspecified. This is a first pass, not legal advice.",
    ],
  },
  {
    id: "limitations",
    title: "Limitations",
    body: [
      "Stars can be bought or botted; FirstBlip does not yet filter suspicious spikes. A repository is refreshed when its sector comes around, so short windows can lag by up to an hour. Sector assignment follows the search that first found the repository. A missing license declaration is not permission to reuse code, and dependencies may carry separate terms.",
      "FirstBlip is independent and not affiliated with or endorsed by GitHub.",
    ],
  },
];

function Docs() {
  return (
    <div className="mx-auto grid grid-cols-1 max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <nav aria-label="Sections" className="hidden lg:block">
        <ul className="sticky top-40 space-y-2">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="label-mono text-muted-foreground hover:text-signal">{s.title}</a>
            </li>
          ))}
        </ul>
      </nav>
      <article className="max-w-3xl">
        <SectionLabel>Docs</SectionLabel>
        <h1 className="mt-2 font-display text-4xl font-black uppercase sm:text-6xl">Method</h1>
        <p className="mt-4 text-lg text-muted-foreground">How FirstBlip turns raw GitHub activity into signals — and where those signals stop being reliable.</p>
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="mt-12 scroll-mt-44 border-t border-border pt-8">
            <h2 className="font-display text-2xl font-bold">{s.title}</h2>
            {s.body.map((p) => (
              <p key={p.slice(0, 24)} className="mt-4 leading-relaxed text-muted-foreground">{p}</p>
            ))}
            {s.formula ? (
              <code className="mt-4 block overflow-x-auto border border-signal bg-surface p-4 font-mono text-sm text-signal">{s.formula}</code>
            ) : null}
          </section>
        ))}
      </article>
    </div>
  );
}
