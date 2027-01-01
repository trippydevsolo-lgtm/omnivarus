import { createFileRoute, Link } from "@tanstack/react-router";
import { useId, useMemo, useState } from "react";

import { legalHead, LEGAL_EMAIL, SECURITY_EMAIL } from "@/components/legal";
import { INFO_A, InfoCard, InfoPage, InfoSection } from "@/components/info-page";
import { useT } from "@/i18n";
import { msg } from "@/i18n/messages";
import { docsTo } from "@/lib/docs-topics";
import { FAQ, type HelpEntry } from "@/lib/help";

export const Route = createFileRoute("/support")({
  head: () =>
    legalHead(
      msg("Support and FAQ"),
      msg(
        "Quick answers to what people ask about Omnivarus most, and how to reach a person when the answer isn't here.",
      ),
    ),
  component: Support,
});

const GROUPS = [
  {
    id: "scores",
    title: msg("Scores, labels and Calls"),
    anchors: [
      "early-signal",
      "labels",
      "warming",
      "called-it",
      "calls-proof",
      "builders",
      "live-updates",
      "rate-limit",
    ],
  },
  {
    id: "safety",
    title: msg("Safety checks and Q-Day"),
    anchors: [
      "malware-guard",
      "supply-chain",
      "agent-security",
      "build-integrity",
      "secrets-hygiene",
      "identity-passkeys",
      "evidence-levels",
      "qday",
      "post-quantum",
      "adult-content",
      "december-2026",
      "licenses",
    ],
  },
  {
    id: "account",
    title: msg("Watchlist, alerts and your data"),
    anchors: [
      "watchlist-changes",
      "watchlist-export",
      "compare-tray",
      "your-data",
      "backups",
      "discord-alerts",
      "community",
      "roadmap",
      "translate",
      "legal",
    ],
  },
  { id: "site", title: msg("The site, repos and listings"), anchors: [] as string[] },
] as const;

/** Each answer in exactly one group; anything unlisted lands in the last one. */
function groupFaq(entries: HelpEntry[]): Record<string, HelpEntry[]> {
  const out: Record<string, HelpEntry[]> = Object.fromEntries(GROUPS.map((g) => [g.id, []]));
  for (const e of entries) {
    const g =
      GROUPS.find((x) => (x.anchors as readonly string[]).includes(e.anchor)) ??
      GROUPS[GROUPS.length - 1]!;
    out[g.id]!.push(e);
  }
  return out;
}

function Support() {
  const tr = useT();
  const inputId = useId();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const grouped = useMemo(() => {
    const hits = needle
      ? FAQ.filter((e) => `${tr(e.q)} ${tr(e.a)} ${e.q} ${e.a}`.toLowerCase().includes(needle))
      : FAQ;
    return groupFaq(hits);
  }, [needle, tr]);
  const total = Object.values(grouped).reduce((n, g) => n + g.length, 0);

  return (
    <InfoPage
      crumb={msg("Support")}
      label={msg("Help")}
      title={msg("Support and FAQ")}
      intro={msg(
        "Quick answers to what people ask most. If yours isn't here, the cards at the bottom reach a person.",
      )}
    >
      <div className="max-w-3xl">
        <label htmlFor={inputId} className="label-mono text-muted-foreground">
          {tr("Search the answers")}
        </label>
        <input
          id={inputId}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoComplete="off"
          className="field mt-1.5 min-h-11 w-full px-3 text-sm"
        />
        <p className="label-mono mt-2 text-muted-foreground" aria-live="polite">
          {total === 1 ? tr("1 answer") : tr("{n} answers", { n: total })}
        </p>
      </div>

      {GROUPS.map((g) =>
        grouped[g.id]!.length === 0 ? null : (
          <InfoSection key={g.id} id={g.id} title={g.title}>
            <ul className="card max-w-4xl divide-y divide-border">
              {grouped[g.id]!.map((e) => (
                <li key={e.q}>
                  <details className="group px-5 py-1">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 font-bold text-foreground [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 [overflow-wrap:anywhere]">{tr(e.q)}</span>
                      <span
                        aria-hidden="true"
                        className="label-mono shrink-0 text-signal transition-transform group-open:rotate-45 motion-reduce:transition-none"
                      >
                        +
                      </span>
                    </summary>
                    <div className="pb-4 text-sm leading-relaxed text-muted-foreground">
                      <p>{tr(e.a)}</p>
                      <Link
                        {...docsTo(e.anchor)}
                        className={`${INFO_A} mt-2 inline-flex min-h-6 items-center`}
                      >
                        {tr("More in Docs")}
                      </Link>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </InfoSection>
        ),
      )}

      {total === 0 ? (
        <p className="card max-w-3xl p-5 text-sm text-muted-foreground">
          {tr("No answer matches that. Try fewer words, or ask us below.")}
        </p>
      ) : null}

      <InfoSection title={msg("Still stuck?")}>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <li className="flex">
            <InfoCard
              tab={tr("Status")}
              className="w-full"
              title={tr("Is something down?")}
              foot={
                <Link to="/status" className="btn-cut min-h-11">
                  {tr("Open status")}
                </Link>
              }
            >
              <p>
                {tr("Live health of every part of the site, with uptime and maintenance notices.")}
              </p>
            </InfoCard>
          </li>
          <li className="flex">
            <InfoCard
              tab={tr("Contact")}
              tone="signal"
              className="w-full"
              title={tr("Ask a person")}
              foot={
                <Link to="/contact" className="btn-cut min-h-11">
                  {tr("Contact form")}
                </Link>
              }
            >
              <p>
                {tr("Questions, bug reports and privacy requests go through the contact form.")}
              </p>
            </InfoCard>
          </li>
          <li className="flex">
            <InfoCard
              tab={tr("Corrections")}
              className="w-full"
              title={tr("Something about you is wrong")}
              foot={
                <Link to="/takedown" className="btn-cut min-h-11">
                  {tr("Takedown and corrections")}
                </Link>
              }
            >
              <p>
                {tr("Corrections, removals and copyright notices. Or email {email}.", {
                  email: LEGAL_EMAIL,
                })}
              </p>
            </InfoCard>
          </li>
          <li className="flex">
            <InfoCard
              tab={tr("Security")}
              tone="warn"
              className="w-full"
              title={tr("Found a security problem?")}
              foot={
                <a
                  href={`mailto:${SECURITY_EMAIL}`}
                  className="btn-cut min-h-11 [overflow-wrap:anywhere]"
                >
                  {SECURITY_EMAIL}
                </a>
              }
            >
              <p>{tr("Please report it privately by email, not in a public post or issue.")}</p>
            </InfoCard>
          </li>
        </ul>
      </InfoSection>
    </InfoPage>
  );
}
