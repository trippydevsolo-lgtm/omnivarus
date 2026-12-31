// What the Code tab can say about a repo from its full file list and its root manifests.
// Pure: the server reads the tree and files (src/lib/code-facts.server.ts) and passes them in.
// Nothing here is run, installed or scored; it never changes any Omnivarus score, label or Call.
import { msg } from "@/i18n";

/** Folders whose files are someone else's code, never this project's tests or size. */
const VENDORED = /(^|\/)(node_modules|vendor|third_party|third-party|external|deps)\//i;
/** A folder that holds tests. Fixture folders (testdata, fixtures) don't count on their own. */
const TEST_DIR = /(^|\/)(tests?|__tests__|specs?|e2e|integration[-_]tests?)\//i;
/** A file named like a test in the common languages. */
const TEST_FILE = [
  /_test\.go$/i,
  /\.(test|spec)\.[cm]?[jt]sx?$/i,
  /(^|\/)test_[^/]+\.py$/i,
  /_test\.py$/i,
  /_(spec|test)\.rb$/i,
  /[A-Za-z0-9](Test|Tests|Spec)\.(java|kt|kts|scala|cs|swift|php)$/,
  /_test\.(exs|dart|cc|cpp|c)$/i,
  /\.(test|spec)\.(mjs|cjs|vue|svelte)$/i,
];

export function isTestFile(path: string): boolean {
  if (VENDORED.test(path)) return false;
  return TEST_DIR.test(path) || TEST_FILE.some((re) => re.test(path));
}

export type AgentFile = { label: string; path: string };

const AGENT: { label: string; re: RegExp }[] = [
  { label: "AGENTS.md", re: /^agents\.md$/i },
  { label: "CLAUDE.md", re: /^claude\.md$/i },
  { label: "GEMINI.md", re: /^gemini\.md$/i },
  { label: "Copilot instructions", re: /^\.github\/copilot-instructions\.md$/i },
  { label: "Cursor rules", re: /^(\.cursorrules|\.cursor\/rules\/.+)$/i },
  { label: "Windsurf rules", re: /^\.windsurfrules$/i },
  { label: "llms.txt", re: /^(docs\/)?llms(-full)?\.txt$/i },
  {
    label: "Dev container",
    re: /^(\.devcontainer\.json|\.devcontainer\/(.+\/)?devcontainer\.json)$/i,
  },
];

export type TreeFacts = {
  /** Files in the tree, vendored folders left out. */
  files: number;
  /** True when GitHub cut the list short (very large repos): counts are then a minimum. */
  truncated: boolean;
  /** The biggest top-level folders by file count, at most five. */
  top: { dir: string; files: number }[];
  tests: { files: number; /** A folder that holds tests, for the link. */ where: string | null };
  agent: AgentFile[];
  /** AGENTS.md files below the root, for monorepos that keep one per package. */
  nestedAgents: number;
};

export function treeFacts(paths: string[], truncated: boolean): TreeFacts {
  const own = paths.filter((p) => !VENDORED.test(p));
  const byDir = new Map<string, number>();
  const testDirs = new Map<string, number>();
  let tests = 0;
  for (const p of own) {
    const slash = p.indexOf("/");
    if (slash > 0) {
      const dir = p.slice(0, slash);
      byDir.set(dir, (byDir.get(dir) ?? 0) + 1);
    }
    if (isTestFile(p)) {
      tests += 1;
      const dir = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
      testDirs.set(dir, (testDirs.get(dir) ?? 0) + 1);
    }
  }
  const top = [...byDir.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([dir, files]) => ({ dir, files }));
  const where =
    [...testDirs.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0]?.[0] ??
    null;
  const agent: AgentFile[] = [];
  for (const a of AGENT) {
    const hit = own.find((p) => a.re.test(p));
    if (hit)
      agent.push({
        label: a.label,
        path: a.label === "Cursor rules" && hit.startsWith(".cursor/") ? ".cursor/rules" : hit,
      });
  }
  const nestedAgents = own.filter((p) => /\/agents\.md$/i.test(p)).length;
  return { files: own.length, truncated, top, tests: { files: tests, where }, agent, nestedAgents };
}

export type Registry = "npm" | "crates" | "pypi" | "go";

/** A package this repo publishes, found by name in its root manifest. */
export type PackageGuess = { registry: Registry; name: string; bin: boolean };

const quoted = (text: string, re: RegExp) => re.exec(text)?.[1]?.trim() ?? null;

/** The `[section]` part of a TOML file, up to the next section. */
function tomlSection(text: string, section: string): string | null {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === `[${section}]`);
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^\s*\[/.test(l));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n");
}

const PKG_NAME = /^[A-Za-z0-9@][A-Za-z0-9._\-/@]{0,213}$/;

/** Package names from the root manifests, in the order they're checked. Never more than one per registry. */
export function packageGuesses(files: {
  packageJson: string | null;
  cargoToml: string | null;
  pyproject: string | null;
  setupPy: string | null;
  goMod: string | null;
  paths: string[];
}): PackageGuess[] {
  const out: PackageGuess[] = [];
  if (files.packageJson) {
    try {
      const pkg = JSON.parse(files.packageJson) as {
        name?: unknown;
        private?: unknown;
        bin?: unknown;
      };
      if (typeof pkg.name === "string" && pkg.private !== true && PKG_NAME.test(pkg.name))
        out.push({ registry: "npm", name: pkg.name, bin: pkg.bin !== undefined });
    } catch {
      // Not valid JSON: nothing to look up.
    }
  }
  if (files.cargoToml) {
    const name = quoted(tomlSection(files.cargoToml, "package") ?? "", /^\s*name\s*=\s*"([^"]+)"/m);
    if (name && PKG_NAME.test(name)) {
      const bin =
        /^\s*\[\[bin\]\]/m.test(files.cargoToml) ||
        (files.paths.includes("src/main.rs") && !files.paths.includes("src/lib.rs"));
      out.push({ registry: "crates", name, bin });
    }
  }
  const py =
    (files.pyproject &&
      (quoted(tomlSection(files.pyproject, "project") ?? "", /^\s*name\s*=\s*["']([^"']+)["']/m) ??
        quoted(
          tomlSection(files.pyproject, "tool.poetry") ?? "",
          /^\s*name\s*=\s*["']([^"']+)["']/m,
        ))) ||
    (files.setupPy && quoted(files.setupPy, /\bname\s*=\s*["']([A-Za-z0-9._-]+)["']/));
  if (py && PKG_NAME.test(py)) out.push({ registry: "pypi", name: py, bin: false });
  if (files.goMod) {
    const mod = quoted(files.goMod, /^\s*module\s+(\S+)/m);
    if (mod && /^[A-Za-z0-9._\-/~]+$/.test(mod))
      out.push({ registry: "go", name: mod, bin: false });
  }
  return out;
}

/** True when a registry's repository link points at this GitHub repo (any URL form). */
export function linksBack(url: string | null | undefined, fullName: string): boolean {
  if (!url) return false;
  const m = /github\.com[/:]([^/\s#?]+)\/([^/\s#?]+?)(?:\.git)?(?:[/#?].*)?$/i.exec(url.trim());
  return Boolean(m && `${m[1]}/${m[2]}`.toLowerCase() === fullName.toLowerCase());
}

export type PackageFact = {
  registry: Registry;
  name: string;
  version: string | null;
  install: string;
  url: string;
};

export const REGISTRY_LABEL: Record<Registry, string> = {
  npm: "npm",
  crates: "crates.io",
  pypi: "PyPI",
  go: msg("Go module"),
};

export function installCommand(g: PackageGuess): string {
  switch (g.registry) {
    case "npm":
      return g.bin ? `npm install -g ${g.name}` : `npm install ${g.name}`;
    case "crates":
      return g.bin ? `cargo install ${g.name}` : `cargo add ${g.name}`;
    case "pypi":
      return `pip install ${g.name}`;
    case "go":
      return `go get ${g.name}`;
  }
}

export function registryUrl(g: PackageGuess): string {
  switch (g.registry) {
    case "npm":
      return `https://www.npmjs.com/package/${g.name}`;
    case "crates":
      return `https://crates.io/crates/${encodeURIComponent(g.name)}`;
    case "pypi":
      return `https://pypi.org/project/${encodeURIComponent(g.name)}/`;
    case "go":
      return `https://pkg.go.dev/${g.name}`;
  }
}

/** The whole command block of Quick launch, as one copyable text. */
export function launchScript(
  cloneUrl: string,
  dir: string,
  build: string | null,
  run: string | null,
) {
  return [`git clone ${cloneUrl}`, `cd ${dir}`, build, run].filter(Boolean).join("\n");
}
