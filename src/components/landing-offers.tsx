// The four "What Omnivarus is" tiles as framed crops of the real product, drawn live from data the
// home page already loads: the Screener's top rows in a phone, a dossier's Trust & security tab in a
// window, the latest graded Call as a receipt and the newest post-quantum scan in a terminal. No
// images to load, translate or go stale. Display only: never an input to any score, label or Call.
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

import { day } from "@/components/call-receipt";
import type { HitRecord } from "@/components/landing-called";
import { HIT_7D, rateText } from "@/lib/early";
import { starPath } from "@/lib/hero-dossier";
import type { GradedNews } from "@/lib/landing-news";
import { landingSafeChecks, safeCheckStateLabel, type SafeRepo } from "@/lib/landing-safe";
import type { LandingScan } from "@/lib/landing-scan";
import { stagger } from "@/lib/landing-fx";
import { migrationGuide, scanGrade } from "@/lib/pq";
import type { RepoRow } from "@/lib/radar.queries";
import { formatMomentum } from "@/lib/signals";

import { msg, useI18n, useNum, useT } from "@/i18n";

export const OFFERS = [
  {
    id: "rising",
    title: msg("Find what is rising"),
    text: msg(
      "A ranked radar and a filterable screener show which projects are growing, measured hourly from stars, forks and commits, by sector, language or license.",
    ),
    to: "/screener",
    cta: msg("Open the screener"),
  },
  {
    id: "trust",
    title: msg("Check before you trust"),
    text: msg(
      "Every project has a dossier: star history, whether commits and forks back the stars up, who maintains it and its license. Each dossier runs a malware guard and basic safety checks: signals, not an audit. Compare up to four side by side.",
    ),
    to: "/compare",
    cta: msg("Compare repos"),
  },
  {
    id: "calls",
    title: msg("See calls with receipts"),
    text: msg(
      "An Early Signal score from 0 to 100 flags likely breakouts. Each call is logged with a date and checked 7 and 30 days later, hits and misses alike.",
    ),
    to: "/calls",
    cta: msg("See the track record"),
  },
  {
    id: "crypto",
    title: msg("Test the cryptography"),
    text: msg(
      "A free scanner checks any public project for encryption that quantum computers will break, and suggests what to replace it with.",
    ),
    to: "/scanner",
    cta: msg("Open the scanner"),
  },
] as const;

type OfferId = (typeof OFFERS)[number]["id"];

/** Bento places: 01 across the top, 02 tall on the start side, 03 and 04 stacked beside it. */
const PLACE: Record<OfferId, string> = {
  rising: "sm:col-span-2 lg:col-span-3",
  trust: "lg:row-span-2",
  calls: "lg:col-span-2",
  crypto: "sm:col-span-2 lg:col-span-2",
};

export type OfferData = {
  top: RepoRow[];
  record: HitRecord;
  first30: number | null;
  news: GradedNews | null;
  safe: (SafeRepo & { owner: string; name: string }) | null;
  scan: LandingScan | null;
};

export function LandingOffers(data: OfferData) {
  const tr = useT();
  return (
    <ol className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {OFFERS.map((o, i) => {
        const wide = o.id === "rising";
        return (
          <li
            key={o.id}
            className={`card fx-spot fx-deal overflow-hidden ${PLACE[o.id]}`}
            style={stagger(i)}
          >
            <span className="card-tab num" data-tone={i === 0 ? "signal" : undefined}>
              {String(i + 1).padStart(2, "0")}
            </span>
            <div
              className={`flex h-full flex-col gap-6 px-5 pt-4 pb-5 ${
                wide
                  ? "lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center lg:gap-10"
                  : ""
              }`}
            >
              <div className={`min-w-0 ${wide ? "lg:order-2" : ""}`}>
                <OfferView id={o.id} {...data} />
              </div>
              <div className={`mt-auto min-w-0 ${wide ? "lg:order-1 lg:mt-0 lg:ps-4" : ""}`}>
                <h3 className="display-sm">{tr(o.title)}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{tr(o.text)}</p>
                <Link
                  to={o.to}
                  className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm text-foreground underline decoration-border underline-offset-4 hover:text-signal hover:decoration-signal"
                >
                  {tr(o.cta)}{" "}
                  <ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function OfferView({ id, ...d }: { id: OfferId } & OfferData) {
  if (id === "rising") return <PhoneScreener top={d.top} />;
  if (id === "trust") return <DossierTrust repo={d.safe} />;
  if (id === "calls")
    return <CallReceiptView news={d.news} record={d.record} first30={d.first30} />;
  return <ScanTerminal scan={d.scan} />;
}

/** A browser or terminal window header with the page's real address. */
function Bar({ path, dots = true }: { path: string; dots?: boolean }) {
  return (
    <div className="flex min-h-8 items-center gap-2.5 border-b border-border px-3">
      {dots ? (
        <span className="flex shrink-0 gap-1" aria-hidden="true">
          <span className="size-1.5 bg-foreground/25" />
          <span className="size-1.5 bg-foreground/25" />
          <span className="size-1.5 bg-signal" />
        </span>
      ) : null}
      <span className="label-mono min-w-0 truncate text-muted-foreground" dir="ltr">
        {path}
      </span>
    </div>
  );
}

/** The frame: flat on phones and for reduced motion, a slight tilt from lg up (mirrored in RTL). */
function Frame({
  children,
  tilt,
  fade = "bottom",
  className = "",
}: {
  children: ReactNode;
  tilt?: "start" | "end";
  fade?: "bottom" | "end";
  className?: string;
}) {
  return (
    <div className={`offer-stage ${className}`} aria-hidden="true">
      <div className="offer-frame" data-tilt={tilt} data-fade={fade}>
        {children}
      </div>
    </div>
  );
}

function PhoneScreener({ top }: { top: RepoRow[] }) {
  const tr = useT();
  const rows = top.slice(0, 4);
  return (
    <Frame tilt="end" className="offer-phone mx-auto">
      <Bar path="omnivarus.dev/screener" dots={false} />
      <p className="label-mono flex justify-between border-b border-border px-3 py-2 text-muted-foreground">
        <span>{tr("Repository")}</span>
        <span>{tr("Momentum")}</span>
      </p>
      {rows.length === 0 ? (
        <p className="px-3 py-6 text-sm text-muted-foreground">—</p>
      ) : (
        <ol>
          {rows.map((r, i) => {
            const chart = r.spark && r.spark.length > 1 ? starPath(r.spark, 80, 20) : null;
            return (
              <li
                key={r.id}
                className="grid grid-cols-[1.25rem_minmax(0,1fr)_4.5rem_auto] items-center gap-2 border-b border-border px-3 py-2.5 last:border-b-0"
              >
                <span className="num text-xs text-muted-foreground">{i + 1}</span>
                <span className="min-w-0" dir="ltr">
                  <span className="block truncate font-mono text-xs text-foreground/90">
                    {r.name}
                  </span>
                  <span className="block truncate font-mono text-[11px] text-muted-foreground">
                    {r.owner}
                  </span>
                </span>
                {chart ? (
                  <svg viewBox="0 0 80 20" preserveAspectRatio="none" className="h-5 w-full">
                    <path d={chart.area} fill="var(--signal)" fillOpacity="0.12" />
                    <path d={chart.line} fill="none" stroke="var(--signal)" strokeWidth="1.5" />
                  </svg>
                ) : (
                  <span />
                )}
                <span className="num text-end text-sm text-signal">{formatMomentum(r) ?? "—"}</span>
              </li>
            );
          })}
        </ol>
      )}
    </Frame>
  );
}

const DOSSIER_TABS = [msg("Overview"), msg("Trust & security"), msg("People & risk"), msg("Code")];

function DossierTrust({ repo }: { repo: OfferData["safe"] }) {
  const tr = useT();
  const checks = repo ? landingSafeChecks(repo, Date.now()) : [];
  return (
    <Frame tilt="start" className="lg:mt-4">
      <Bar path={repo ? `omnivarus.dev/repo/${repo.owner}/${repo.name}` : "omnivarus.dev/repo"} />
      <p className="flex gap-4 overflow-hidden border-b border-border px-3 text-xs whitespace-nowrap">
        {DOSSIER_TABS.map((t, i) => (
          <span
            key={t}
            className={`py-2 ${i === 1 ? "border-b-2 border-signal text-foreground" : "text-muted-foreground"}`}
          >
            {tr(t)}
          </span>
        ))}
      </p>
      {checks.length === 0 ? (
        <p className="px-3 py-6 text-sm text-muted-foreground">—</p>
      ) : (
        <ul>
          {checks.map((c) => (
            <li
              key={c.id}
              className="flex items-center justify-between gap-3 border-b border-border px-3 py-2.5 text-sm last:border-b-0"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className={`size-1.5 shrink-0 ${
                    c.state === "unknown"
                      ? "bg-muted-foreground/50"
                      : (c.id === "guard") === (c.state === "none")
                        ? "bg-signal"
                        : "bg-foreground/40"
                  }`}
                />
                <span className="truncate">{tr(c.label)}</span>
              </span>
              <span className="label-mono shrink-0 text-muted-foreground">
                {tr(safeCheckStateLabel(c))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Frame>
  );
}

function CallReceiptView({
  news,
  record,
  first30,
}: {
  news: GradedNews | null;
  record: HitRecord;
  first30: number | null;
}) {
  const tr = useT();
  const num = useNum();
  const { tag } = useI18n();
  const full = news && typeof news.base === "number";
  const base = news?.base ?? 0;
  const line = Math.ceil(base * (1 + HIT_7D));
  const later = news?.later ?? null;
  const fill =
    full && later !== null && line > 0 ? Math.min(100, Math.max(3, (later / line) * 100)) : 0;
  return (
    <Frame tilt="end">
      <Bar path={news ? `omnivarus.dev/calls/${news.n}` : "omnivarus.dev/calls"} />
      {!news || !full ? (
        <div className="px-4 py-5">
          <p className="label-mono text-muted-foreground">{tr("Called it hit rate")}</p>
          <p className="num-display mt-1 text-3xl text-signal">
            {rateText(record.hits7, record.checked7, tr) ?? "—"}
          </p>
        </div>
      ) : (
        <div className="px-4 py-4">
          <p className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="label-mono block text-muted-foreground">
                {tr("Call #{n}", { n: num(news.n) })}
              </span>
              <span className="mt-1 block truncate font-mono text-sm" dir="ltr">
                {news.fullName}
              </span>
            </span>
            <span
              className={`offer-stamp shrink-0 ${news.hit ? "text-signal" : "text-destructive"}`}
              data-hit={news.hit ? "true" : "false"}
            >
              {tr(news.hit ? "Hit" : "Miss")}
            </span>
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">{tr("Stars at call")}</dt>
            <dd className="num text-end">{num(base)}</dd>
            <dt className="text-muted-foreground">{tr("7 days later")}</dt>
            <dd className="num text-end">{later === null ? tr("Repo gone") : num(later)}</dd>
          </dl>
          <span className="mt-3 block h-1.5 bg-muted">
            <span
              className={`block h-full ${news.hit ? "bg-signal" : "bg-destructive"}`}
              style={{ width: `${fill}%` }}
            />
          </span>
          <p className="label-mono mt-1.5 flex justify-between gap-2 text-muted-foreground">
            <span>{tr("Hit line: +{pct}% by day 7.", { pct: Math.round(HIT_7D * 100) })}</span>
            <span className="num">{tr("of {line} stars", { line: num(line) })}</span>
          </p>
          <p className="label-mono mt-3 border-t border-dashed border-border pt-2 text-muted-foreground">
            {tr("{hits} of {checked} hit at day 7", {
              hits: num(record.hits7),
              checked: num(record.checked7),
            })}
            {record.checked30 === 0 && first30 !== null
              ? ` · ${tr("First 30-day grade {d}", { d: day(first30, tag) })}`
              : null}
          </p>
        </div>
      )}
    </Frame>
  );
}

function ScanTerminal({ scan }: { scan: LandingScan | null }) {
  const tr = useT();
  const num = useNum();
  const { tag } = useI18n();
  const step = scan
    ? migrationGuide({ families: scan.families as never, deps: { crypto: [] } as never })[0]
    : undefined;
  return (
    <Frame tilt="start" fade="end">
      <Bar path={scan ? `omnivarus.dev/scanner/${scan.fullName}` : "omnivarus.dev/scanner"} />
      {!scan ? (
        <p className="px-4 py-5 font-mono text-xs text-muted-foreground">
          RSA · ECDSA → ML-KEM · ML-DSA
        </p>
      ) : (
        <div className="px-4 py-4 font-mono text-xs leading-6">
          <p className="flex justify-between gap-3 text-muted-foreground">
            <span className="truncate" dir="ltr">
              › {scan.fullName}
            </span>
            <span className="shrink-0">
              {tr("Scanned")} {day(scan.scannedAt, tag)}
            </span>
          </p>
          {scan.families.map((f) => (
            <p key={f.id} className="flex justify-between gap-3">
              <span className="min-w-0 truncate">
                <span className="text-destructive">✕</span> {tr(f.label)}
              </span>
              <span className="shrink-0 text-muted-foreground">
                {tr("{n} files", { n: num(f.hits) })}
              </span>
            </p>
          ))}
          {scan.pqc.map((f) => (
            <p key={f.id} className="flex justify-between gap-3">
              <span className="min-w-0 truncate">
                <span className="text-signal">✓</span> {tr(f.label)}
              </span>
              <span className="shrink-0 text-muted-foreground">
                {tr("{n} files", { n: num(f.hits) })}
              </span>
            </p>
          ))}
          {step ? <p className="mt-1 truncate text-signal">→ {tr(step.replacement)}</p> : null}
          <p className="mt-1 flex justify-between gap-3 border-t border-dashed border-border pt-1.5">
            <span className="text-muted-foreground">
              {tr(scanGrade(scan.score, scan.codeSearched))}
            </span>
            <span className="num text-foreground">{scan.score ?? "—"}/100</span>
          </p>
        </div>
      )}
    </Frame>
  );
}
