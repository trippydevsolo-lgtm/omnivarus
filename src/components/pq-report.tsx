import { useEffect, useState } from "react";

import { DocsLink, InfoTip, StateBox, T } from "@/components/kit";
import { SectionLabel } from "@/components/repo-bits";
import {
  CHROME_P256_CUTOFF,
  CURVE_WATCH_LABEL,
  CURVE_WATCH_NOTE,
  EVIDENCE_STEPS,
  curveWatch,
  pqcEvidence,
} from "@/lib/evidence";
import {
  daysAgoLabel,
  migrationGuide,
  MIN_PQC_FILES,
  NO_PQC_CAP,
  pqCap,
  pqGrade,
  scanGrade,
  THIN_PQC_CAP,
  RESCAN_AFTER_HOURS,
  scanAge,
  type ScanResult,
} from "@/lib/pq";

import { useT, useNum } from "@/i18n";
const gradeColour = (score: number | null) =>
  score === null
    ? "text-muted-foreground"
    : score >= 80
      ? "text-signal"
      : score >= 55
        ? "text-warn"
        : "text-hot";

function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "ok" | "warn" | "bad" | "muted";
}) {
  const colour = {
    ok: "text-signal",
    warn: "text-warn",
    bad: "text-hot",
    muted: "text-muted-foreground",
  }[tone];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 bg-background p-4">
      <dt className="label-mono min-w-0 text-muted-foreground">{label}</dt>
      <dd className={`label-mono text-right ${colour}`}>{value}</dd>
    </div>
  );
}

export function PqReport({
  fullName,
  score,
  result,
  scannedAt,
}: {
  fullName: string;
  score: number | null;
  result: ScanResult;
  scannedAt: string;
}) {
  const num = useNum();
  const tr = useT();
  const guide = migrationGuide(result);
  const classical = result.deps.crypto.filter((d) => d.kind !== "pqc");
  const pqcDeps = result.deps.crypto.filter((d) => d.kind === "pqc");
  const advisories = result.advisories;
  const affected = result.vulnerablePackages;
  const evidence = pqcEvidence({ repo: fullName, pqc: result.pqc, crypto: result.deps.crypto });
  const curve = curveWatch({ families: result.families, crypto: result.deps.crypto });
  const cap = score === null ? "none" : pqCap(result);
  // The age depends on the clock, so it is added after the page has loaded in the browser.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
  const age = now === null ? null : scanAge(scannedAt, now);

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 gap-px border border-border bg-border md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="bg-surface p-6">
          <p className="label-mono flex items-center gap-1 text-muted-foreground">
            <span className="min-w-0 break-words">
              {tr("PQC readiness · {fullName}", { fullName })}
            </span>
            <InfoTip term="pqScore" />
          </p>
          <p className={`num mt-2 text-6xl sm:text-7xl ${gradeColour(score)}`}>{score ?? "—"}</p>
          <p className={`label-mono mt-2 ${gradeColour(score)}`}>
            {tr(scanGrade(score, result.codeSearched))}
          </p>
          {cap === "no-pqc" ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {tr(
                "No post-quantum algorithm or library was found, so the score is capped at {NO_PQC_CAP}: classical crypto alone never reads as ready.",
                { NO_PQC_CAP },
              )}
            </p>
          ) : cap === "thin-pqc" ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {tr(
                "Post-quantum names were found in fewer than {MIN_PQC_FILES} files and no post-quantum library is a dependency, so the score is capped at {THIN_PQC_CAP}: a mention in one or two files is not broad use.",
                { MIN_PQC_FILES, THIN_PQC_CAP },
              )}
            </p>
          ) : cap === "classical-dominant" ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {tr(
                "More files name classical algorithms (RSA, elliptic curves) than post-quantum ones, so the score is capped at {THIN_PQC_CAP}: most of the code still uses quantum-vulnerable crypto.",
                { THIN_PQC_CAP },
              )}
            </p>
          ) : null}
          <p className="mt-3 text-xs text-muted-foreground">
            {tr("Scanned")} {scannedAt.slice(0, 16).replace("T", " ")} {tr("UTC")}
            {age ? ` (${tr(age.label)})` : ""}
            {tr(
              ". This report stays on file until the repo is scanned again; a signed-in visitor can rescan once it is {RESCAN_AFTER_HOURS} hours old.",
              { RESCAN_AFTER_HOURS },
            )}
          </p>
          {age?.stale ? (
            <p className="label-mono mt-2 text-warn">
              {tr("Older than {RESCAN_AFTER_HOURS} hours: the code may have changed since", {
                RESCAN_AFTER_HOURS,
              })}
            </p>
          ) : null}
        </div>
        <dl className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2">
          {[...result.families, ...result.pqc].map((f) => {
            const isPqc = result.pqc.includes(f);
            return (
              <Row
                key={f.id}
                label={tr(f.label)}
                value={f.hits === 0 ? "Not found" : `${num(f.hits)} files`}
                tone={f.hits === 0 ? "muted" : isPqc ? "ok" : "bad"}
              />
            );
          })}
          {result.codeSearched ? null : (
            <Row label={tr("Code search")} value="Partly unavailable" tone="warn" />
          )}
        </dl>
      </div>

      <section aria-labelledby="pq-evidence">
        <SectionLabel>
          <span id="pq-evidence">{tr("Post-quantum evidence")}</span>
        </SectionLabel>
        <ol className="mt-4 grid grid-cols-1 gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {EVIDENCE_STEPS.map((step, i) => {
            const reached =
              step.id === "mentioned"
                ? evidence.mentioned
                : step.id === "implemented"
                  ? evidence.implemented
                  : false;
            const status = reached
              ? step.id === "implemented" && evidence.knownLibrary
                ? "Reached · known post-quantum library"
                : "Reached"
              : step.id === "verified"
                ? "No independent test yet"
                : step.id === "adopted"
                  ? "Not measured yet"
                  : "Not found";
            return (
              <li key={step.id} className="bg-background p-4">
                <p className="label-mono text-muted-foreground">
                  {String(i + 1).padStart(2, "0")} · {tr(step.label)}
                </p>
                <p
                  className={`label-mono mt-2 ${reached ? "text-signal" : "text-muted-foreground"}`}
                >
                  <span aria-hidden="true">{reached ? "● " : "○ "}</span>
                  {status}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">{step.rule}</p>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">
          {tr("A README or doc mentioning a standard is never treated as proof the code uses it.")}{" "}
          <DocsLink to="evidence-levels" />
        </p>
      </section>

      {curve ? (
        <section aria-labelledby="pq-curve" className="border border-warn/50 p-4">
          <p id="pq-curve" className="label-mono text-warn">
            {CURVE_WATCH_LABEL[curve]}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {curve === "256"
              ? tr("This scan found Ed25519 / X25519 or a library built on a 256-bit curve.")
              : tr(
                  "This scan found ECDSA / ECDH or a multi-curve library; the curve size could not be told from names.",
                )}{" "}
            {tr(
              "{CURVE_WATCH_NOTE} Chrome stops trusting certificate chains with a P-256 CA key on",
              { CURVE_WATCH_NOTE },
            )}{" "}
            <time dateTime={new Date(CHROME_P256_CUTOFF).toISOString().slice(0, 10)}>
              {tr("15 March 2027")}
            </time>
            .
          </p>
          <p className="mt-2">
            <DocsLink to="december-2026">{tr("What changed in December 2026")}</DocsLink>
          </p>
        </section>
      ) : null}

      <section>
        <SectionLabel>{tr("Crypto libraries in dependencies")}</SectionLabel>
        {!result.deps.available ? (
          <StateBox kind="error" className="mt-4">
            {tr(
              "GitHub has no dependency list for this repository, so libraries could not be checked.",
            )}
          </StateBox>
        ) : result.deps.crypto.length === 0 ? (
          <StateBox className="mt-4">
            {tr("None of the")} {num(result.deps.total)}{" "}
            {tr("listed dependencies is a known crypto library.")}
          </StateBox>
        ) : (
          <>
            {/* Phone: cards */}
            <ul className="mt-4 grid grid-cols-1 gap-3 md:hidden">
              {[...classical, ...pqcDeps].map((d) => (
                <li
                  key={`${d.ecosystem}:${d.name}`}
                  className="border border-border bg-background p-4"
                >
                  <p className="break-all font-mono text-sm">
                    {d.name}{" "}
                    <span className="text-muted-foreground">
                      · {d.ecosystem} {d.version ?? ""}
                    </span>
                  </p>
                  <p
                    className={`label-mono mt-1 ${d.kind === "pqc" ? "text-signal" : d.kind === "mixed" ? "text-warn" : "text-hot"}`}
                  >
                    {d.kind === "pqc"
                      ? tr("Post-quantum")
                      : d.kind === "mixed"
                        ? tr("Upgradeable")
                        : tr("Quantum-vulnerable")}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">{tr(d.note)}</p>
                </li>
              ))}
            </ul>
            <div className={`${T.wrap} mt-4 hidden md:block`}>
              <table className={T.table}>
                <caption className="sr-only">
                  {tr("Dependencies with their version and post-quantum reading")}
                </caption>
                <thead className={T.head}>
                  <tr className={T.headRow}>
                    <th scope="col" className={T.th}>
                      {tr("Library")}
                    </th>
                    <th scope="col" className={T.th}>
                      {tr("Version")}
                    </th>
                    <th scope="col" className={T.th}>
                      {tr("Reading")}
                    </th>
                    <th scope="col" className={T.th}>
                      {tr("Status")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[...classical, ...pqcDeps].map((d) => (
                    <tr key={`${d.ecosystem}:${d.name}`} className={T.row}>
                      <td className={`${T.td} font-mono`}>
                        {d.name} <span className="text-muted-foreground">· {d.ecosystem}</span>
                      </td>
                      <td className={`${T.td} font-mono text-muted-foreground`}>
                        {d.version ?? "—"}
                      </td>
                      <td className={`${T.td} text-muted-foreground`}>{tr(d.note)}</td>
                      <td
                        className={`${T.td} label-mono ${d.kind === "pqc" ? "text-signal" : d.kind === "mixed" ? "text-warn" : "text-hot"}`}
                      >
                        {d.kind === "pqc"
                          ? tr("Post-quantum")
                          : d.kind === "mixed"
                            ? tr("Upgradeable")
                            : tr("Quantum-vulnerable")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section>
        <SectionLabel>{tr("Migration guide")}</SectionLabel>
        {guide.length === 0 ? (
          <StateBox className="mt-4">
            {tr("Nothing to migrate from what this scan could see.")}
          </StateBox>
        ) : (
          <ol className="mt-4 divide-y divide-border border border-border">
            {guide.map((g, i) => (
              <li
                key={`${g.finding}-${i}`}
                className="grid grid-cols-1 gap-2 bg-background p-4 md:grid-cols-[2rem_minmax(0,1fr)_minmax(0,2fr)_auto] md:items-baseline md:gap-4"
              >
                <span className="label-mono text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 break-words font-mono text-sm text-hot">{g.finding}</span>
                <span className="min-w-0 text-sm">→ {g.replacement}</span>
                <span className="label-mono text-ice">{g.standard}</span>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          {tr(
            "Order of work: anything encrypting data that must stay secret for years comes first (recorded traffic can be decrypted later), then signatures.",
          )}
        </p>
      </section>

      <section>
        <SectionLabel>{tr("Other security risks")}</SectionLabel>
        <dl className="mt-4 grid grid-cols-1 gap-px border border-border bg-border md:grid-cols-2">
          <Row
            label={tr("Published security advisories")}
            value={
              advisories === null
                ? "Unavailable"
                : advisories.length === 0
                  ? "None published"
                  : `${advisories.length} published`
            }
            tone={advisories === null ? "muted" : advisories.length === 0 ? "ok" : "warn"}
          />
          <Row
            label={tr("Dependencies with known vulnerabilities")}
            value={
              affected === null
                ? "Not checked"
                : `${affected.affected} of ${affected.checked} checked`
            }
            tone={affected === null ? "muted" : affected.affected === 0 ? "ok" : "bad"}
          />
          <Row
            label={tr("Security policy")}
            value={result.securityPolicy ? "Present" : "Not found"}
            tone={result.securityPolicy ? "ok" : "warn"}
          />
          <Row
            label={tr("Last push")}
            value={
              result.archived
                ? "Archived"
                : result.lastPushDays === null
                  ? "Unknown"
                  : daysAgoLabel(result.lastPushDays)
            }
            tone={
              result.archived || (result.lastPushDays ?? 0) > 365
                ? "bad"
                : (result.lastPushDays ?? 0) > 90
                  ? "warn"
                  : "ok"
            }
          />
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          {tr(
            "Public pages show grades and counts only: no file paths, advisory details or affected package names, and never secrets. Full findings will open to verified repo owners later.",
          )}
        </p>
      </section>

      <p className="border-l-2 border-warn pl-4 text-sm text-muted-foreground">
        {tr(
          "This is a name-based reading of GitHub's code index and dependency list, not an audit. A match can be a test, a comment or documentation; a miss can hide in vendored code or a dependency's own dependencies. Dependency vulnerabilities come from the OSV database for the pinned versions GitHub reports and may not affect how this project uses them.",
        )}
        <DocsLink to="post-quantum" />
      </p>
    </div>
  );
}
