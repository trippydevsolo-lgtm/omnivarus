import { classifySignal, starsGained } from "@/lib/signals";

/**
 * The plain-words paragraph at the top of a dossier's front page, also used for its meta
 * description so dossiers don't all read alike to search engines.
 *
 * Built only from what Omnivarus has stored for the repo: sector, language, counts, measured
 * growth, the stored dependency scan, stored warnings and its Call. Nothing is estimated or
 * invented: an unmeasured window says so, a missing scan says so, and finding nothing is never
 * described as a problem or as proof of safety.
 */

type Vars = Record<string, string | number>;
export type Translate = (text: string, vars?: Vars) => string;

export type SummaryRepo = {
  full_name: string;
  language: string | null;
  sector: string | null;
  stars: number;
  forks: number;
  momentum: number;
  v1h: number;
  v1h_measured: boolean;
  v24h: number;
  v24h_measured: boolean;
  v7d: number;
  v7d_measured: boolean;
  archived?: boolean | null;
  flag_reasons: unknown[];
  scan: { scanned_at: string; affected: number | null; advisories: number | null } | null;
  call: { n: number; called_at: string; stars_at_call: number; result7: string } | null;
};

const plain: Translate = (text, vars) =>
  text.replace(/\{(\w+)\}/g, (hole, k: string) => (vars && k in vars ? String(vars[k]) : hole));

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

const sorted = (sector: string | null) => !!sector && sector !== "Uncatalogued";

/** The summary as separate sentences, in order: what it is, growth, checks, Call. */
export function summarySentences(
  repo: SummaryRepo,
  t: Translate = plain,
  num: (n: number) => string = (n) => n.toLocaleString("en-US"),
): string[] {
  const out: string[] = [];
  const counts = { stars: num(repo.stars), forks: num(repo.forks) };

  // 1. What it is.
  if (sorted(repo.sector) && repo.language)
    out.push(
      t(
        "{repo} is a {language} repo in the {sector} sector, with {stars} stars and {forks} forks.",
        {
          repo: repo.full_name,
          language: repo.language,
          sector: repo.sector!,
          ...counts,
        },
      ),
    );
  else if (sorted(repo.sector))
    out.push(
      t("{repo} is a repo in the {sector} sector, with {stars} stars and {forks} forks.", {
        repo: repo.full_name,
        sector: repo.sector!,
        ...counts,
      }),
    );
  else
    out.push(
      t("{repo} has {stars} stars and {forks} forks and isn't sorted into a sector yet.", {
        repo: repo.full_name,
        ...counts,
      }),
    );
  if (repo.archived) out.push(t("Its owner has archived it on GitHub."));

  // 2. Growth, measured windows only.
  if (repo.v7d_measured) {
    const gained = starsGained(repo.stars, repo.v7d);
    out.push(
      repo.v7d < 0
        ? t("Measured over the last 7 days, it lost stars.")
        : gained === 0
          ? t("Measured over the last 7 days, its star count held steady.")
          : t("Measured over the last 7 days, it gained {gained} stars.", { gained: num(gained) }),
    );
  } else if (repo.v24h_measured) {
    const gained = starsGained(repo.stars, repo.v24h);
    out.push(
      repo.v24h < 0
        ? t("Measured over the last day, it lost stars; a 7-day reading isn't ready yet.")
        : t(
            "Measured over the last day, it gained {gained} stars; a 7-day reading isn't ready yet.",
            {
              gained: num(gained),
            },
          ),
    );
  } else out.push(t("Growth isn't measured yet: Omnivarus is still collecting its readings."));
  const signal = classifySignal(repo);
  if (signal === "BREAKOUT") out.push(t("Its measured growth puts it in Breakout."));

  // 3. Checks.
  if (repo.flag_reasons.length > 0)
    out.push(t("Omnivarus has stored warnings for this repo: read them before running anything."));
  else if (repo.scan && repo.scan.affected !== null)
    out.push(
      repo.scan.affected > 0
        ? t("The dependency scan on {date} counted {affected} packages with known advisories.", {
            date: day(repo.scan.scanned_at),
            affected: num(repo.scan.affected),
          })
        : t(
            "The dependency scan on {date} found no packages with known advisories, which is not a guarantee of safety.",
            { date: day(repo.scan.scanned_at) },
          ),
    );
  else out.push(t("No dependency scan is on file yet."));
  if (repo.sector === "Web3")
    out.push(t("These are file and dependency checks, not a smart-contract audit."));

  // 4. Call.
  if (repo.call) {
    const due = /^Due (.+)$/.exec(repo.call.result7);
    const result = due
      ? t("its 7-day grade is due {date}", { date: due[1]! })
      : repo.call.result7 === "Hit"
        ? t("it hit its 7-day target")
        : t("it missed its 7-day target");
    out.push(
      t("Omnivarus called it as Call #{n} on {date} at {stars} stars; {result}.", {
        n: repo.call.n,
        date: day(repo.call.called_at),
        stars: num(repo.call.stars_at_call),
        result,
      }),
    );
  }
  return out;
}

/** The paragraph shown on the dossier front page. */
export function dossierSummary(
  repo: SummaryRepo,
  t: Translate = plain,
  num?: (n: number) => string,
): string {
  return summarySentences(repo, t, num).join(" ");
}

/**
 * The meta description: whole sentences of the summary that fit in 158 characters, then the
 * repo's own description if there's room. Always in English, like the rest of the page head.
 */
export function summaryMeta(repo: SummaryRepo & { description: string | null }, max = 158): string {
  const parts = summarySentences(repo);
  let out = "";
  for (const s of parts) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > max) break;
    out = next;
  }
  if (!out) out = parts[0]!.slice(0, max - 1).trimEnd() + "…";
  const desc = repo.description?.trim();
  if (desc && out.length + 1 + desc.length <= max) out = `${out} ${desc}`;
  return out;
}
