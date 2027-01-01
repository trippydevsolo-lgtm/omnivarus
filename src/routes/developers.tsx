import { createFileRoute, Link } from "@tanstack/react-router";

import { legalHead } from "@/components/legal";
import { CodeLine, INFO_A, InfoCard, InfoPage, InfoSection } from "@/components/info-page";
import { useT } from "@/i18n";
import { msg } from "@/i18n/messages";
import { Rich } from "@/i18n/rich";
import { docsTo } from "@/lib/docs-topics";
import { SITE_ORIGIN } from "@/lib/feeds";
import { API_LIMIT_MAX, API_SORTS } from "@/lib/public-api";
import { CSV_MAX_ROWS } from "@/lib/screener-csv";

export const Route = createFileRoute("/developers")({
  head: () =>
    legalHead(
      msg("Public API"),
      msg(
        "Omnivarus's free, read-only JSON API: no key, no sign-up. Repos, the top of the radar and every Call, plus CSV, RSS feeds and badges.",
      ),
    ),
  component: Developers,
});

const O = SITE_ORIGIN;

type Endpoint = { id: string; path: string; title: string; body: string[]; example: string };

const ENDPOINTS: Endpoint[] = [
  {
    id: "index",
    path: "/api/public/v1",
    title: msg("What's here"),
    body: [msg("Lists the endpoints and links back to this page.")],
    example: `curl ${O}/api/public/v1`,
  },
  {
    id: "repo",
    path: "/api/public/v1/repos/{owner}/{name}",
    title: msg("One repo"),
    body: [
      msg(
        "One tracked repo: stars, forks, when it was last read, 1-hour, 24-hour and 7-day growth each marked measured or not, momentum, the signal label, Early Signal and the Q-Day grade.",
      ),
      msg(
        "404 when the repo isn't tracked or is hidden by the malware rules. A repo matched by the adult filter is still returned, with adult: true.",
      ),
    ],
    example: `curl ${O}/api/public/v1/repos/owner/name`,
  },
  {
    id: "signals",
    path: `/api/public/v1/signals?sort=${API_SORTS.join("|")}&limit=1..${API_LIMIT_MAX}&sector={name}`,
    title: msg("The top of the radar"),
    body: [
      msg(
        "The leading repos, sorted by momentum (the default), Early Signal or stars. 25 by default, up to 100.",
      ),
      msg(
        "sector takes a sector name in any case, such as rust. A name that matches no sector returns 400 with the list of sectors. Adult and malware-flagged repos are left out, as on the Screener.",
      ),
    ],
    example: `curl "${O}/api/public/v1/signals?sort=early&limit=10"`,
  },
  {
    id: "calls",
    path: "/api/public/v1/calls",
    title: msg("Every Call"),
    body: [
      msg(
        "Every Call exactly as stored in the signed record, the same rows as /api/public/calls.json, hits and misses both.",
      ),
    ],
    example: `curl ${O}/api/public/v1/calls`,
  },
];

const FIELDS: [string, string][] = [
  ["growth.1h / 24h / 7d", msg("percent, and measured: false when it is an estimate")],
  ["momentum", msg("null until growth has been measured")],
  ["signal", msg("the movement label, such as climbing or breakout")],
  [
    "early_signal",
    msg(
      "warming_up for the first 7 days, insufficient_evidence while under half the formula has readings, then ready with score and confidence",
    ),
  ],
  ["qday", msg("null when the repo has never been scanned")],
  ["read_at", msg("when Omnivarus last read the repo from GitHub")],
];

function Developers() {
  const tr = useT();
  return (
    <InfoPage
      crumb={msg("Public API")}
      label={msg("Free · no key")}
      title={msg("Public API")}
      intro={msg(
        "Read-only JSON, free, with no key and no sign-up. Every answer comes from stored readings, so a request never calls GitHub.",
      )}
    >
      <InfoSection title={msg("Endpoints")}>
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {ENDPOINTS.map((e) => (
            <li
              key={e.id}
              id={`api-${e.id}`}
              className="flex scroll-mt-[calc(var(--header-h)+1.5rem)]"
            >
              <InfoCard
                tab="GET"
                tone="signal"
                className="w-full"
                title={<span className="font-mono text-sm [overflow-wrap:anywhere]">{e.path}</span>}
                foot={<CodeLine>{e.example}</CodeLine>}
              >
                <p className="font-bold text-foreground">{tr(e.title)}</p>
                {e.body.map((b) => (
                  <p key={b}>{tr(b)}</p>
                ))}
              </InfoCard>
            </li>
          ))}
        </ul>
      </InfoSection>

      <InfoSection
        title={msg("Fields to read carefully")}
        intro={msg("The same rules as the site: nothing unmeasured is shown as a number.")}
      >
        <InfoCard tab={tr("Repo fields")} className="max-w-4xl">
          <dl className="divide-y divide-border">
            {FIELDS.map(([k, v]) => (
              <div
                key={k}
                className="grid gap-1 py-2.5 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-4"
              >
                <dt className="font-mono text-xs text-foreground [overflow-wrap:anywhere]">{k}</dt>
                <dd>{tr(v)}</dd>
              </div>
            ))}
          </dl>
        </InfoCard>
      </InfoSection>

      <InfoSection title={msg("Caching and limits")}>
        <div className="grid max-w-5xl grid-cols-1 gap-3 md:grid-cols-2">
          <InfoCard tab={tr("Caching")}>
            <p>
              {tr(
                "Answers may be reused for up to five minutes, and one hour for the Calls files, so a new reading can take that long to show.",
              )}
            </p>
            <p>{tr("Every answer carries v: 1 and can be called from a browser.")}</p>
          </InfoCard>
          <InfoCard tab={tr("Be kind")}>
            <p>
              {tr(
                "There is no key and no sign-up. Cache answers on your side and keep requests reasonable, so the API can stay free for everyone.",
              )}
            </p>
            <p>{tr("Not financial or security advice. The Terms apply.")}</p>
          </InfoCard>
        </div>
      </InfoSection>

      <InfoSection title={msg("Other ways to use the data")}>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <li className="flex">
            <InfoCard
              tab="CSV"
              className="w-full"
              title={tr("Screener download")}
              foot={<CodeLine>{`${O}/api/public/screener.csv`}</CodeLine>}
            >
              <p>
                {tr(
                  "The Screener's current filters as a CSV file, up to {n} rows. Limited to 30 downloads an hour per address.",
                  { n: CSV_MAX_ROWS },
                )}
              </p>
            </InfoCard>
          </li>
          <li className="flex">
            <InfoCard
              tab="RSS"
              className="w-full"
              title={tr("Feeds")}
              foot={<CodeLine>{`${O}/feeds/calls.xml`}</CodeLine>}
            >
              <p>
                {tr("New Calls and their grades, and every changelog entry, in any feed reader.")}
              </p>
              <p className="font-mono text-xs [overflow-wrap:anywhere]">/feeds/changelog.xml</p>
            </InfoCard>
          </li>
          <li className="flex">
            <InfoCard
              tab={tr("Badges")}
              className="w-full"
              title={tr("Badges, cards and widgets")}
              foot={
                <Link to="/badge" className="btn-cut min-h-11">
                  {tr("Get your badge")}
                </Link>
              }
            >
              <p>{tr("Show a repo's live readings in a README or on your own site.")}</p>
            </InfoCard>
          </li>
        </ul>
        <p className="mt-5 text-sm text-muted-foreground">
          <Rich
            text={msg(
              "Full rules for every field are in <0>Docs</0>. Found a bug? <1>Tell us</1>.",
            )}
            parts={[
              <Link {...docsTo("api")} className={INFO_A} />,
              <Link to="/contact" className={INFO_A} />,
            ]}
          />
        </p>
      </InfoSection>
    </InfoPage>
  );
}
