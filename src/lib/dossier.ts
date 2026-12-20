// Readings derived from public repository metadata for the repo dossier. Heuristics, not audits.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

export type RootEntry = { path: string; type: "file" | "dir" };

const has = (root: RootEntry[], re: RegExp) => root.some((e) => re.test(e.path));

/** Audience shape from forks ÷ stars. */
export function audienceShape(
  ratioPct: number,
): "Bookmark-heavy" | "Mixed audience" | "Builder-heavy" {
  if (ratioPct < 2) return "Bookmark-heavy";
  if (ratioPct <= 15) return msg("Mixed audience");
  return "Builder-heavy";
}

export type IntegrityCheck = { label: string; value: string; ok: boolean };

/** Three signals that corroborate star growth. Low corroboration is not evidence of manipulation. */
export function integrityChecks(r: {
  gain24h: number | null;
  commits7d: number | null;
  stars: number;
  forks: number;
}): IntegrityCheck[] {
  const ratio = r.stars > 0 ? (r.forks / r.stars) * 100 : 0;
  return [
    {
      label: msg("24h star delta"),
      value:
        r.gain24h === null
          ? msg("Not measured yet")
          : `${r.gain24h >= 0 ? "+" : ""}${r.gain24h} stars`,
      ok: r.gain24h !== null && r.gain24h > 0,
    },
    {
      label: msg("Default-branch commits / 7d"),
      value: r.commits7d === null ? "Unknown" : `${r.commits7d} commits`,
      ok: (r.commits7d ?? 0) > 0,
    },
    { label: "Forks / stars", value: `${ratio.toFixed(2)}% · threshold 2%`, ok: ratio >= 2 },
  ];
}

/** Review rule: measured ≥10% 7-day or ≥5% 24-hour star growth with no pushes for 90+ days. */
export function stagnantSpike(r: {
  v24h: number;
  v24hMeasured: boolean;
  v7d: number;
  v7dMeasured: boolean;
  daysSincePush: number | null;
}): boolean {
  const spike = (r.v7dMeasured && r.v7d >= 10) || (r.v24hMeasured && r.v24h >= 5);
  return spike && r.daysSincePush !== null && r.daysSincePush >= 90;
}

export type Setup = {
  label: string;
  time: string;
  detected: string;
  tool: string | null;
  build: string | null;
  run: string | null;
};

const MANIFESTS: {
  file: RegExp;
  tool: string;
  build: string;
  run: string;
  label: string;
  time: string;
}[] = [
  {
    file: /^Cargo\.toml$/i,
    tool: "cargo",
    build: msg("cargo build"),
    run: msg("cargo run"),
    label: msg("Package build"),
    time: "10–30 min",
  },
  {
    file: /^package\.json$/i,
    tool: "npm",
    build: msg("npm install"),
    run: msg("npm start"),
    label: msg("Package install"),
    time: "5–15 min",
  },
  {
    file: /^go\.mod$/i,
    tool: "go",
    build: msg("go build ./..."),
    run: msg("go run ."),
    label: msg("Package build"),
    time: "5–15 min",
  },
  {
    file: /^(pyproject\.toml|requirements\.txt|setup\.py)$/i,
    tool: "pip",
    build: msg("pip install -e ."),
    run: "python -m <module>",
    label: msg("Package install"),
    time: "5–15 min",
  },
  {
    file: /^(pom\.xml)$/i,
    tool: "maven",
    build: msg("mvn package"),
    run: msg("java -jar target/*.jar"),
    label: msg("Package build"),
    time: "10–30 min",
  },
  {
    file: /^(build\.gradle|build\.gradle\.kts)$/i,
    tool: "gradle",
    build: msg("./gradlew build"),
    run: msg("./gradlew run"),
    label: msg("Package build"),
    time: "10–30 min",
  },
  {
    file: /^Gemfile$/i,
    tool: "bundler",
    build: msg("bundle install"),
    run: msg("bundle exec <command>"),
    label: msg("Package install"),
    time: "5–15 min",
  },
  {
    file: /^CMakeLists\.txt$/i,
    tool: "cmake",
    build: msg("cmake -B build && cmake --build build"),
    run: "./build/<target>",
    label: msg("Native build"),
    time: "15–45 min",
  },
  {
    file: /^Makefile$/i,
    tool: "make",
    build: "make",
    run: msg("make run"),
    label: msg("Native build"),
    time: "15–45 min",
  },
];

/** File-based estimate of time-to-hello-world. Not a tested installation. */
export function setupReadiness(root: RootEntry[]): Setup {
  if (has(root, /^(docker-compose\.ya?ml|compose\.ya?ml)$/i)) {
    return {
      label: msg("Container ready"),
      time: "5–10 min",
      detected: msg("docker compose file"),
      tool: "docker",
      build: msg("docker compose build"),
      run: msg("docker compose up"),
    };
  }
  for (const m of MANIFESTS) {
    const hit = root.find((e) => e.type === "file" && m.file.test(e.path));
    if (hit)
      return {
        label: m.label,
        time: m.time,
        detected: hit.path,
        tool: m.tool,
        build: m.build,
        run: m.run,
      };
  }
  return {
    label: msg("Manual setup"),
    time: "30+ min",
    detected: msg("no root manifest"),
    tool: null,
    build: null,
    run: null,
  };
}

export function landmarks(root: RootEntry[]) {
  const find = (re: RegExp) => root.find((e) => re.test(e.path))?.path ?? null;
  return [
    { label: "README", path: find(/^readme(\.|$)/i) },
    { label: "LICENSE", path: find(/^(license|copying)(\.|$)/i) },
    { label: "Tests", path: find(/^(tests?|spec|__tests__)$/i) },
    { label: "Examples", path: find(/^(examples?|samples?|demo)$/i) },
    { label: "Docs", path: find(/^docs?$/i) },
    { label: "Dockerfile", path: find(/^dockerfile$/i) },
    { label: msg("Dev container"), path: find(/^\.devcontainer$/i) },
    { label: "Compose", path: find(/^(docker-compose|compose)\.ya?ml$/i) },
    { label: "Makefile", path: find(/^makefile$/i) },
  ];
}

/** Longest run of consecutive days, ending at the latest observed day, on which stars grew. */
export function trendingStreak(snapshots: { taken_at: string; stars: number }[]) {
  const lastPerDay = new Map<string, number>();
  for (const s of snapshots) lastPerDay.set(s.taken_at.slice(0, 10), s.stars);
  const days = [...lastPerDay.entries()].sort(([a], [b]) => a.localeCompare(b));
  const cells = days
    .slice(1)
    .map(([day, stars], i) => ({ day, gain: stars - (days[i]?.[1] ?? stars) }));
  let streak = 0;
  for (let i = cells.length - 1; i >= 0 && (cells[i]?.gain ?? 0) > 0; i -= 1) streak += 1;
  return {
    streak,
    activeDays: cells.filter((c) => c.gain > 0).length,
    observedDays: days.length,
    cells: cells.slice(-35),
  };
}

export type Anomaly = { id: string; title: string; detail: string };

/**
 * Review indicators, not evidence of manipulation. Growth rules use measured windows only;
 * estimates never trigger one.
 */
export function anomalies(r: {
  stars: number;
  forks: number;
  ageDays: number;
  v24h: number;
  v24hMeasured: boolean;
  v7d: number;
  v7dMeasured: boolean;
  gain24h: number | null;
  forkGain24h: number | null;
  commits7d: number | null;
  daysSincePush: number | null;
}): Anomaly[] {
  const out: Anomaly[] = [];
  const ratio = r.stars > 0 ? (r.forks / r.stars) * 100 : 0;
  if (r.stars >= 5000 && ratio < 0.5) {
    out.push({
      id: "thin-forks",
      title: msg("Very few forks for this many stars"),
      detail: interpolate(
        msg("Forks are {ratio}% of stars; under 0.5% at 5,000+ stars is unusual."),
        { ratio: ratio.toFixed(2) },
      ),
    });
  }
  if (r.v24hMeasured && r.v24h >= 25 && r.stars >= 1000) {
    out.push({
      id: "steep-24h",
      title: msg("Unusually steep 24-hour climb"),
      detail: interpolate(msg("Measured +{v24h}% in a day on a repo with 1,000+ stars."), {
        v24h: r.v24h.toFixed(1),
      }),
    });
  }
  if (stagnantSpike(r)) {
    out.push({
      id: "silent-spike",
      title: msg("Stars rising while the code is silent"),
      detail: interpolate(msg("Measured star growth with no push for {daysSincePush} days."), {
        daysSincePush: r.daysSincePush,
      }),
    });
  }
  if (r.gain24h !== null && r.gain24h >= 200 && r.commits7d === 0) {
    out.push({
      id: "no-heartbeat",
      title: msg("Star gain without a commit heartbeat"),
      detail: interpolate(msg("+{gain24h} stars in 24h and no default-branch commits in 7 days."), {
        gain24h: r.gain24h,
      }),
    });
  }
  if (
    r.gain24h !== null &&
    r.forkGain24h !== null &&
    r.forkGain24h >= 50 &&
    r.forkGain24h > r.gain24h
  ) {
    out.push({
      id: "forks-lead",
      title: msg("Forks growing faster than stars"),
      detail: interpolate(msg("+{forkGain24h} forks against +{gain24h} stars in 24h."), {
        forkGain24h: r.forkGain24h,
        gain24h: r.gain24h,
      }),
    });
  }
  if (r.ageDays <= 14 && r.stars >= 5000) {
    out.push({
      id: "fast-start",
      title: msg("Very fast start"),
      detail: interpolate(msg("{stars} stars within {ageDays} days of creation."), {
        stars: r.stars.toLocaleString("en-US"),
        ageDays: r.ageDays,
      }),
    });
  }
  return out;
}
