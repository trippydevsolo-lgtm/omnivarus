// Readings derived from public repository metadata for the repo dossier. Heuristics, not audits.

export type RootEntry = { path: string; type: "file" | "dir" };

const has = (root: RootEntry[], re: RegExp) => root.some((e) => re.test(e.path));

/** Audience shape from forks ÷ stars. */
export function audienceShape(
  ratioPct: number,
): "Bookmark-heavy" | "Mixed audience" | "Builder-heavy" {
  if (ratioPct < 2) return "Bookmark-heavy";
  if (ratioPct <= 15) return "Mixed audience";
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
      label: "24h star delta",
      value:
        r.gain24h === null ? "Not measured yet" : `${r.gain24h >= 0 ? "+" : ""}${r.gain24h} stars`,
      ok: r.gain24h !== null && r.gain24h > 0,
    },
    {
      label: "Default-branch commits / 7d",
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
    build: "cargo build",
    run: "cargo run",
    label: "Package build",
    time: "10–30 min",
  },
  {
    file: /^package\.json$/i,
    tool: "npm",
    build: "npm install",
    run: "npm start",
    label: "Package install",
    time: "5–15 min",
  },
  {
    file: /^go\.mod$/i,
    tool: "go",
    build: "go build ./...",
    run: "go run .",
    label: "Package build",
    time: "5–15 min",
  },
  {
    file: /^(pyproject\.toml|requirements\.txt|setup\.py)$/i,
    tool: "pip",
    build: "pip install -e .",
    run: "python -m <module>",
    label: "Package install",
    time: "5–15 min",
  },
  {
    file: /^(pom\.xml)$/i,
    tool: "maven",
    build: "mvn package",
    run: "java -jar target/*.jar",
    label: "Package build",
    time: "10–30 min",
  },
  {
    file: /^(build\.gradle|build\.gradle\.kts)$/i,
    tool: "gradle",
    build: "./gradlew build",
    run: "./gradlew run",
    label: "Package build",
    time: "10–30 min",
  },
  {
    file: /^Gemfile$/i,
    tool: "bundler",
    build: "bundle install",
    run: "bundle exec <command>",
    label: "Package install",
    time: "5–15 min",
  },
  {
    file: /^CMakeLists\.txt$/i,
    tool: "cmake",
    build: "cmake -B build && cmake --build build",
    run: "./build/<target>",
    label: "Native build",
    time: "15–45 min",
  },
  {
    file: /^Makefile$/i,
    tool: "make",
    build: "make",
    run: "make run",
    label: "Native build",
    time: "15–45 min",
  },
];

/** File-based estimate of time-to-hello-world. Not a tested installation. */
export function setupReadiness(root: RootEntry[]): Setup {
  if (has(root, /^(docker-compose\.ya?ml|compose\.ya?ml)$/i)) {
    return {
      label: "Container ready",
      time: "5–10 min",
      detected: "docker compose file",
      tool: "docker",
      build: "docker compose build",
      run: "docker compose up",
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
    label: "Manual setup",
    time: "30+ min",
    detected: "no root manifest",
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
    { label: "Dev container", path: find(/^\.devcontainer$/i) },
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
      title: "Very few forks for this many stars",
      detail: `Forks are ${ratio.toFixed(2)}% of stars; under 0.5% at 5,000+ stars is unusual.`,
    });
  }
  if (r.v24hMeasured && r.v24h >= 25 && r.stars >= 1000) {
    out.push({
      id: "steep-24h",
      title: "Unusually steep 24-hour climb",
      detail: `Measured +${r.v24h.toFixed(1)}% in a day on a repo with 1,000+ stars.`,
    });
  }
  if (stagnantSpike(r)) {
    out.push({
      id: "silent-spike",
      title: "Stars rising while the code is silent",
      detail: `Measured star growth with no push for ${r.daysSincePush} days.`,
    });
  }
  if (r.gain24h !== null && r.gain24h >= 200 && r.commits7d === 0) {
    out.push({
      id: "no-heartbeat",
      title: "Star gain without a commit heartbeat",
      detail: `+${r.gain24h} stars in 24h and no default-branch commits in 7 days.`,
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
      title: "Forks growing faster than stars",
      detail: `+${r.forkGain24h} forks against +${r.gain24h} stars in 24h.`,
    });
  }
  if (r.ageDays <= 14 && r.stars >= 5000) {
    out.push({
      id: "fast-start",
      title: "Very fast start",
      detail: `${r.stars.toLocaleString("en-US")} stars within ${r.ageDays} days of creation.`,
    });
  }
  return out;
}
