import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Breadcrumbs, PageHeader } from "@/components/kit";
import { SITE_ORIGIN } from "@/lib/feeds";

const URL = `${SITE_ORIGIN}/github-repository-analytics`;
const TITLE = "GitHub repository analytics, explained — Omnivarus";
const DESCRIPTION =
  "How Omnivarus measures public GitHub repositories: stored star and fork readings, velocity, momentum, signal labels and side-by-side comparison, with the limits stated.";

export const Route = createFileRoute("/github-repository-analytics")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "article" },
      { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  component: Analytics,
});

const A = "text-signal underline underline-offset-4";

const SECTIONS: { heading: string; body: ReactNode[] }[] = [
  {
    heading: "What gets measured",
    body: [
      "Omnivarus reads public repositories through the official GitHub API. GitHub reports only a repository's current star count, not when each star arrived, so Omnivarus records its own reading of stars and forks every time a repository is refreshed, at most once every 10 minutes, and keeps 30 days of history.",
      <>
        Every number about growth comes from those stored readings. The star chart on a dossier
        draws only readings that were actually taken; a stretch with no readings is hatched, never
        filled in. See{" "}
        <Link to="/docs" hash="snapshots" className={A}>
          Snapshots
        </Link>{" "}
        in the Method.
      </>,
    ],
  },
  {
    heading: "Velocity: growth over 1 hour, 24 hours and 7 days",
    body: [
      "Velocity compares today's star count with the most recent reading taken at least that long ago, as a percentage. A 24-hour figure therefore needs a reading that is at least a day old.",
      <>
        Until such a reading exists, the window is not measured. A ≈ prefix marks an estimate from
        the repository's lifetime star rate; it is not observed growth and the measured value
        replaces it automatically. A value still building reads "warming up", never 0. See{" "}
        <Link to="/docs" hash="velocity" className={A}>
          Velocity
        </Link>{" "}
        and{" "}
        <Link to="/docs" hash="warming" className={A}>
          Warming up and ≈ estimates
        </Link>
        .
      </>,
    ],
  },
  {
    heading: "Momentum and signal labels",
    body: [
      "Momentum blends the three windows and weights the short ones most, so acceleration shows early: 3 × the 1-hour velocity, plus 1.5 × the 24-hour velocity, plus 0.5 × the 7-day velocity. It is not a percentage.",
      <>
        Labels follow fixed rules. Breakout needs the measured windows alone to add up to 25 or
        more; estimates count for nothing there. Climbing is momentum of 5 or more, Steady is below
        5, and Cooling is a measured 24-hour window in which stars went down. See{" "}
        <Link to="/docs" hash="labels" className={A}>
          Signal labels
        </Link>
        .
      </>,
    ],
  },
  {
    heading: "Where to read the numbers",
    body: [
      <>
        The{" "}
        <Link to="/screener" className={A}>
          Screener
        </Link>{" "}
        searches, filters and ranks the whole catalogue by momentum, velocity, stars or age. Each
        repository has a dossier with its star chart and readings.{" "}
        <Link to="/compare" className={A}>
          Compare
        </Link>{" "}
        puts up to four repositories side by side: stars, growth, forks, commits, license, setup
        readiness and languages, with verdicts written by fixed rules, not by an AI model.
      </>,
      <>
        When a repository has 7 days of readings and reaches the Early Signal thresholds, Omnivarus
        logs a dated call and later records what happened, misses included, on the{" "}
        <Link to="/calls" className={A}>
          Called it
        </Link>{" "}
        page.
      </>,
    ],
  },
  {
    heading: "What these analytics do not tell you",
    body: [
      "Stars are public interest, not verified usage. They can be bought or botted, and a repository is refreshed when its sector comes around, so short windows can lag by up to an hour.",
      "The catalogue is a broad discovery set, not every repository on GitHub; any other public repository is fetched when you open or compare it. Only public repositories are tracked.",
      <>
        Signals are statistical readings, not advice, and the security panels and scans are
        first-pass readings, not security audits. See{" "}
        <Link to="/docs" hash="limitations" className={A}>
          Limitations
        </Link>{" "}
        and the{" "}
        <Link to="/disclaimer" className={A}>
          Disclaimer
        </Link>
        .
      </>,
    ],
  },
];

function Analytics() {
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">Radar</Link>
              <span>Repository analytics</span>
            </Breadcrumbs>
          }
          label="Explainer"
          title="GitHub repository analytics"
          intro="What Omnivarus measures on a public GitHub repository, how growth is worked out, and what the numbers can and cannot tell you."
        />
        <div className="mt-10 space-y-10">
          {SECTIONS.map((s) => (
            <section key={s.heading}>
              <h2 className="font-display text-xl font-bold">{s.heading}</h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
                {s.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/screener" className="btn-solid">
            Open the Screener
          </Link>
          <Link to="/docs" className="btn-line">
            Read the full method
          </Link>
        </div>
      </div>
    </div>
  );
}
