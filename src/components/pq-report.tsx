import { InfoTip, StateBox, T } from "@/components/kit";
import { SectionLabel } from "@/components/repo-bits";
import { migrationGuide, pqGrade, type ScanResult } from "@/lib/pq";

const gradeColour = (score: number | null) =>
  score === null ? "text-muted-foreground" : score >= 80 ? "text-signal" : score >= 55 ? "text-warn" : "text-hot";

function Row({ label, value, tone }: { label: string; value: string; tone: "ok" | "warn" | "bad" | "muted" }) {
  const colour = { ok: "text-signal", warn: "text-warn", bad: "text-hot", muted: "text-muted-foreground" }[tone];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 bg-background p-4">
      <dt className="label-mono min-w-0 text-muted-foreground">{label}</dt>
      <dd className={`label-mono text-right ${colour}`}>{value}</dd>
    </div>
  );
}

export function PqReport({ fullName, score, result, scannedAt }: { fullName: string; score: number | null; result: ScanResult; scannedAt: string }) {
  const guide = migrationGuide(result);
  const classical = result.deps.crypto.filter((d) => d.kind !== "pqc");
  const pqcDeps = result.deps.crypto.filter((d) => d.kind === "pqc");
  const file = (path: string) => `https://github.com/${fullName}/blob/HEAD/${path.split("/").map(encodeURIComponent).join("/")}`;
  const advisories = result.advisories;
  const affected = result.vulnerablePackages;

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 gap-px border border-border bg-border md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="bg-surface p-6">
          <p className="label-mono flex items-center gap-1 text-muted-foreground"><span className="min-w-0 break-words">PQC readiness · {fullName}</span><InfoTip term="pqScore" /></p>
          <p className={`num mt-2 text-6xl sm:text-7xl ${gradeColour(score)}`}>{score ?? "—"}</p>
          <p className={`label-mono mt-2 ${gradeColour(score)}`}>{pqGrade(score)}</p>
          <p className="mt-3 text-xs text-muted-foreground">Scanned {scannedAt.slice(0, 16).replace("T", " ")} UTC. Results are kept for 24 hours.</p>
        </div>
        <dl className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2">
          {[...result.families, ...result.pqc].map((f) => {
            const isPqc = result.pqc.includes(f);
            return (
              <Row
                key={f.id}
                label={f.label}
                value={f.hits === 0 ? "Not found" : `${f.hits.toLocaleString("en-US")} files`}
                tone={f.hits === 0 ? "muted" : isPqc ? "ok" : "bad"}
              />
            );
          })}
          {result.codeSearched ? null : <Row label="Code search" value="Partly unavailable" tone="warn" />}
        </dl>
      </div>

      <section>
        <SectionLabel>Where it shows up in code</SectionLabel>
        <ul className="mt-4 grid grid-cols-1 gap-px border border-border bg-border md:grid-cols-2">
          {[...result.families, ...result.pqc].filter((f) => f.hits > 0).map((f) => (
            <li key={f.id} className="min-w-0 bg-background p-4">
              <p className={`label-mono ${result.pqc.includes(f) ? "text-signal" : "text-hot"}`}>{f.label}</p>
              <ul className="mt-2 space-y-1">
                {f.files.map((p) => (
                  <li key={p} className="truncate font-mono text-xs">
                    <a href={file(p)} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground">{p}</a>
                  </li>
                ))}
              </ul>
              {f.hits > f.files.length ? <p className="mt-2 text-xs text-muted-foreground">+ {f.hits - f.files.length} more files</p> : null}
            </li>
          ))}
        </ul>
        {result.families.every((f) => f.hits === 0) && result.pqc.every((f) => f.hits === 0) ? (
          <StateBox className="mt-4">No algorithm names matched in indexed code.</StateBox>
        ) : null}
      </section>

      <section>
        <SectionLabel>Crypto libraries in dependencies</SectionLabel>
        {!result.deps.available ? (
          <StateBox kind="error" className="mt-4">GitHub has no dependency list for this repository, so libraries could not be checked.</StateBox>
        ) : result.deps.crypto.length === 0 ? (
          <StateBox className="mt-4">None of the {result.deps.total.toLocaleString("en-US")} listed dependencies is a known crypto library.</StateBox>
        ) : (
          <>
            {/* Phone: cards */}
            <ul className="mt-4 grid grid-cols-1 gap-3 md:hidden">
              {[...classical, ...pqcDeps].map((d) => (
                <li key={`${d.ecosystem}:${d.name}`} className="border border-border bg-background p-4">
                  <p className="break-all font-mono text-sm">{d.name} <span className="text-muted-foreground">· {d.ecosystem} {d.version ?? ""}</span></p>
                  <p className={`label-mono mt-1 ${d.kind === "pqc" ? "text-signal" : d.kind === "mixed" ? "text-warn" : "text-hot"}`}>
                    {d.kind === "pqc" ? "Post-quantum" : d.kind === "mixed" ? "Upgradeable" : "Quantum-vulnerable"}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">{d.note}</p>
                </li>
              ))}
            </ul>
            <div className={`${T.wrap} mt-4 hidden md:block`}>
              <table className={T.table}>
                <thead className={T.head}>
                  <tr className={T.headRow}><th scope="col" className={T.th}>Library</th><th scope="col" className={T.th}>Version</th><th scope="col" className={T.th}>Reading</th><th scope="col" className={T.th}>Status</th></tr>
                </thead>
                <tbody>
                  {[...classical, ...pqcDeps].map((d) => (
                    <tr key={`${d.ecosystem}:${d.name}`} className={T.row}>
                      <td className={`${T.td} font-mono`}>{d.name} <span className="text-muted-foreground">· {d.ecosystem}</span></td>
                      <td className={`${T.td} font-mono text-muted-foreground`}>{d.version ?? "—"}</td>
                      <td className={`${T.td} text-muted-foreground`}>{d.note}</td>
                      <td className={`${T.td} label-mono ${d.kind === "pqc" ? "text-signal" : d.kind === "mixed" ? "text-warn" : "text-hot"}`}>
                        {d.kind === "pqc" ? "Post-quantum" : d.kind === "mixed" ? "Upgradeable" : "Quantum-vulnerable"}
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
        <SectionLabel>Migration guide</SectionLabel>
        {guide.length === 0 ? (
          <StateBox className="mt-4">Nothing to migrate from what this scan could see.</StateBox>
        ) : (
          <ol className="mt-4 divide-y divide-border border border-border">
            {guide.map((g, i) => (
              <li key={`${g.finding}-${i}`} className="grid grid-cols-1 gap-2 bg-background p-4 md:grid-cols-[2rem_minmax(0,1fr)_minmax(0,2fr)_auto] md:items-baseline md:gap-4">
                <span className="label-mono text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                <span className="min-w-0 break-words font-mono text-sm text-hot">{g.finding}</span>
                <span className="min-w-0 text-sm">→ {g.replacement}</span>
                <span className="label-mono text-ice">{g.standard}</span>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Order of work: anything encrypting data that must stay secret for years comes first (recorded traffic can be decrypted later), then signatures.
        </p>
      </section>

      <section>
        <SectionLabel>Other security risks</SectionLabel>
        <dl className="mt-4 grid grid-cols-1 gap-px border border-border bg-border md:grid-cols-2">
          <Row
            label="Published security advisories"
            value={advisories === null ? "Unavailable" : advisories.length === 0 ? "None published" : `${advisories.length} published`}
            tone={advisories === null ? "muted" : advisories.length === 0 ? "ok" : "warn"}
          />
          <Row
            label="Dependencies with known vulnerabilities"
            value={affected === null ? "Not checked" : `${affected.affected.length}${affected.affected.length === 25 ? "+" : ""} of ${affected.checked} checked`}
            tone={affected === null ? "muted" : affected.affected.length === 0 ? "ok" : "bad"}
          />
          <Row label="Security policy" value={result.securityPolicy ? "Present" : "Not found"} tone={result.securityPolicy ? "ok" : "warn"} />
          <Row
            label="Last push"
            value={result.archived ? "Archived" : result.lastPushDays === null ? "Unknown" : `${result.lastPushDays} days ago`}
            tone={result.archived || (result.lastPushDays ?? 0) > 365 ? "bad" : (result.lastPushDays ?? 0) > 90 ? "warn" : "ok"}
          />
        </dl>
        {advisories && advisories.length > 0 ? (
          <ul className="mt-4 divide-y divide-border border border-border">
            {advisories.slice(0, 8).map((a) => (
              <li key={a.id} className="grid grid-cols-1 gap-1 bg-background p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-4">
                <a href={`https://github.com/advisories/${a.id}`} target="_blank" rel="noreferrer" className="font-mono text-xs text-ice hover:underline">{a.id}</a>
                <span className="min-w-0 text-sm">{a.summary}</span>
                <span className="label-mono text-warn">{a.severity}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {affected && affected.affected.length > 0 ? (
          <ul className="mt-4 divide-y divide-border border border-border">
            {affected.affected.map((p) => (
              <li key={`${p.name}@${p.version}`} className="grid grid-cols-1 gap-1 bg-background p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4">
                <span className="min-w-0 break-all font-mono text-xs">{p.name}@{p.version}</span>
                <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
                  {p.ids.map((id) => (
                    <a key={id} href={`https://osv.dev/vulnerability/${id}`} target="_blank" rel="noreferrer" className="font-mono text-xs text-hot hover:underline">{id}</a>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <p className="border-l-2 border-warn pl-4 text-sm text-muted-foreground">
        This is a name-based reading of GitHub's code index and dependency list, not an audit. A match can be a test, a comment or documentation;
        a miss can hide in vendored code or a dependency's own dependencies. Dependency vulnerabilities come from the OSV database for the pinned
        versions GitHub reports and may not affect how this project uses them.
      </p>
    </div>
  );
}
