import { msg } from "@/i18n/messages";
import { previewText } from "@/lib/feeds";
import { docsTo } from "@/lib/docs-topics";
import { Rich } from "@/i18n/rich";
import { useT } from "@/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Breadcrumbs, PageHeader } from "@/components/kit";
const TITLE = "GitHub repository analytics, explained — Omnivarus";
const DESCRIPTION =
  "How Omnivarus measures public GitHub repositories: stored star and fork readings, velocity, momentum, signal labels and side-by-side comparison, with the limits stated.";

export const Route = createFileRoute("/github-repository-analytics")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: previewText(TITLE) },
      { property: "og:description", content: previewText(DESCRIPTION) },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Analytics,
});

const A = "text-signal underline underline-offset-4";

const SECTIONS: { heading: string; body: ReactNode[] }[] = [
  {
    heading: "What gets measured",
    body: [
      "Omnivarus reads public repositories through the official GitHub API. GitHub reports only a repository's current star count, not when each star arrived, so Omnivarus records its own reading of stars and forks every time a repository is refreshed, at most once every 10 minutes. Hourly readings are kept for 30 days, and one reading per repo per day is kept long term.",
      <Rich
        text={msg(
          "Every number about growth comes from those stored readings. The star chart on a dossier draws only readings that were actually taken; a stretch with no readings is hatched, never filled in. See <0>Snapshots</0> in the Method.",
        )}
        parts={[<Link {...docsTo("snapshots")} className={A} />]}
      />,
    ],
  },
  {
    heading: "Velocity: growth over 1 hour, 24 hours and 7 days",
    body: [
      "Velocity compares today's star count with the most recent reading taken at least that long ago, as a percentage. A 24-hour figure therefore needs a reading that is at least a day old.",
      <Rich
        text={msg(
          'Until such a reading exists, the window is not measured. A ≈ prefix marks an estimate from the repository\'s lifetime star rate; it is not observed growth and the measured value replaces it automatically. A value still building reads "warming up", never 0. See <0>Velocity</0> and <1>Warming up and ≈ estimates</1>.',
        )}
        parts={[
          <Link {...docsTo("velocity")} className={A} />,
          <Link {...docsTo("warming")} className={A} />,
        ]}
      />,
    ],
  },
  {
    heading: "Momentum and signal labels",
    body: [
      "Momentum blends the three windows and weights the short ones most, so acceleration shows early: 3 × the 1-hour velocity, plus 1.5 × the 24-hour velocity, plus 0.5 × the 7-day velocity. It is not a percentage.",
      <Rich
        text={msg(
          "Labels follow fixed rules. Breakout needs the measured windows alone to add up to 25 or more; estimates count for nothing there. Climbing is momentum of 5 or more, Steady is below 5, and Cooling is a measured 24-hour window in which stars went down. See <0>Signal labels</0>.",
        )}
        parts={[<Link {...docsTo("labels")} className={A} />]}
      />,
    ],
  },
  {
    heading: "Where to read the numbers",
    body: [
      <Rich
        text={msg(
          "The <0>Screener</0> searches, filters and ranks the whole catalogue by momentum, velocity, stars or age. Each repository has a dossier with its star chart and readings. <1>Compare</1> puts up to four repositories side by side: stars, growth, forks, commits, license, setup readiness and languages, with verdicts written by fixed rules, not by an AI model.",
        )}
        parts={[<Link to="/screener" className={A} />, <Link to="/compare" className={A} />]}
      />,
      <Rich
        text={msg(
          "When a repository has 7 days of readings and reaches the Early Signal thresholds, Omnivarus logs a dated call and later records what happened, misses included, on the <0>Called it</0> page.",
        )}
        parts={[<Link to="/calls" className={A} />]}
      />,
    ],
  },
  {
    heading: "What these analytics do not tell you",
    body: [
      "Stars are public interest, not verified usage. They can be bought or botted, and a repository is refreshed when its sector comes around, so short windows can lag by up to an hour.",
      "The catalogue is a broad discovery set, not every repository on GitHub; any other public repository is fetched when you open or compare it. Only public repositories are tracked.",
      <Rich
        text={msg(
          "Signals are statistical readings, not advice, and the security panels and scans are first-pass readings, not security audits. See <0>Limitations</0> and the <1>Disclaimer</1>.",
        )}
        parts={[
          <Link {...docsTo("limitations")} className={A} />,
          <Link to="/disclaimer" className={A} />,
        ]}
      />,
    ],
  },
];

function Analytics() {
  const tr = useT();
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              <span>{tr("Repository analytics")}</span>
            </Breadcrumbs>
          }
          label={tr("Explainer")}
          title={tr("GitHub repository analytics")}
          intro={tr(
            "What Omnivarus measures on a public GitHub repository, how growth is worked out, and what the numbers can and cannot tell you.",
          )}
        />
        <div className="mt-10 space-y-4">
          {SECTIONS.map((s) => (
            <section key={s.heading} className="card p-5 sm:p-6">
              <h2 className="display-sm">{s.heading}</h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
                {s.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <Rich
            text={msg("<0>Open the Screener</0> <1>Read the full method</1>")}
            parts={[
              <Link to="/screener" className="btn-solid" />,
              <Link to="/docs" className="btn-line" />,
            ]}
          />
        </div>
      </div>
    </div>
  );
}
