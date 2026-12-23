// Dependency safety: known vulnerabilities and malicious packages from OSV, install-time scripts and
// lookalike package names. Part of the supply-chain chapter of the technology-watch plan.
// Client-safe pure rules. Inputs are read live when a dossier opens (GitHub's dependency list, the root
// package.json and setup.py, OSV answers) and never stored. Nothing here feeds any score or flag.
// "Not seen" means Omnivarus did not see it in what it reads; it never means the repo is safe.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

import type { CheckState } from "./buildsec";

export type DepCheck = {
  id: "vulns" | "malicious" | "install" | "lookalike";
  label: string;
  what: string;
  state: CheckState;
  /** Word shown beside the label. */
  word: string;
  detail: string;
};

export type Dep = { ecosystem: string; name: string; version: string | null; purl: string };

/** Max versions sent to OSV in one batch (OSV's own batch limit is 1,000). */
export const OSV_MAX = 1000;

/** One package URL (pkg:npm/%40scope/name@1.2.3) split into its parts; null for anything else. */
export function parsePurl(purl: string): Dep | null {
  const m = /^pkg:([a-z0-9.+-]+)\/(.+?)(?:@([^@/]+))?$/i.exec(purl);
  if (!m) return null;
  let name: string;
  let version: string | null;
  try {
    name = decodeURIComponent(m[2]!);
    version = m[3] ? decodeURIComponent(m[3]) : null;
  } catch {
    return null;
  }
  return { ecosystem: m[1]!.toLowerCase(), name, version, purl };
}

/** An exact version (1.2.3, v1.19.2, 1.0.1-beta), not a range, tag or "latest". */
export function isExactVersion(v: string | null): boolean {
  return v !== null && /^v?[0-9][0-9A-Za-z.+-]*$/.test(v);
}

/** Dependencies with exact versions, de-duplicated, the repo's own package and Actions left out. */
export function pinnedDeps(purls: string[]): Dep[] {
  const seen = new Set<string>();
  const out: Dep[] = [];
  for (const p of purls) {
    const d = parsePurl(p);
    if (!d || d.ecosystem === "github" || !isExactVersion(d.version)) continue;
    if (seen.has(d.purl)) continue;
    seen.add(d.purl);
    out.push(d);
  }
  return out;
}

export type OsvHit = { dep: Dep; ids: string[] };

// ---- install-time scripts -------------------------------------------------------------------------

/** npm runs these on install of the package. "prepare" also runs for git installs but is mostly tooling. */
export const NPM_INSTALL_HOOKS = ["preinstall", "install", "postinstall"] as const;

const RISKY: { re: RegExp; what: string }[] = [
  {
    re: /\b(?:curl|wget|Invoke-WebRequest|iwr|Start-BitsTransfer)\b/i,
    what: msg("downloads a file"),
  },
  { re: /https?:\/\//i, what: msg("contacts a web address") },
  { re: /\|\s*(?:ba|z|da)?sh\b|\|\s*bash\b/i, what: msg("pipes into a shell") },
  { re: /\bpowershell\b|\bpwsh\b|Invoke-Expression|\biex\b/i, what: msg("runs PowerShell") },
  { re: /\bnode\s+(?:-e|--eval|-p|--print)\b/i, what: msg("runs inline code") },
  { re: /base64|\batob\s*\(|fromCharCode/i, what: msg("decodes hidden text") },
  { re: /\beval\s*\(|\bexec\s*\(/i, what: msg("evaluates code") },
];

export function riskyPatterns(command: string): string[] {
  return RISKY.filter((r) => r.re.test(command)).map((r) => r.what);
}

export type InstallHook = { file: string; hook: string; risky: string[] };

/** Install hooks in a package.json text. Broken JSON gives none. */
export function npmInstallHooks(text: string | null, file = "package.json"): InstallHook[] {
  if (!text) return [];
  let pkg: unknown;
  try {
    pkg = JSON.parse(text);
  } catch {
    return [];
  }
  const scripts = (pkg as { scripts?: unknown } | null)?.scripts;
  if (!scripts || typeof scripts !== "object") return [];
  const out: InstallHook[] = [];
  for (const hook of NPM_INSTALL_HOOKS) {
    const cmd = (scripts as Record<string, unknown>)[hook];
    if (typeof cmd !== "string" || !cmd.trim()) continue;
    out.push({ file, hook, risky: riskyPatterns(cmd) });
  }
  return out;
}

const PY_RISKY: { re: RegExp; what: string }[] = [
  {
    re: /\burlopen\s*\(|urllib\.request|requests\.(?:get|post)\s*\(|https?:\/\//,
    what: msg("contacts a web address"),
  },
  { re: /\bsubprocess\b|\bos\.system\s*\(|\bos\.popen\s*\(/, what: msg("runs other programs") },
  { re: /\bb64decode\b|\bbase64\b|\bcodecs\.decode\b/, what: msg("decodes hidden text") },
  { re: /\bexec\s*\(|\beval\s*\(|\bcompile\s*\(/, what: msg("evaluates code") },
];

/** A setup.py with its own install command (cmdclass), and what that code does. */
export function setupPyHook(text: string | null): InstallHook | null {
  if (!text || !/\bcmdclass\s*=/.test(text)) return null;
  if (!/\b(?:install|develop|egg_info|build_py)\b/.test(text)) return null;
  return {
    file: "setup.py",
    hook: "cmdclass",
    risky: PY_RISKY.filter((r) => r.re.test(text)).map((r) => r.what),
  };
}

// ---- lookalike names ------------------------------------------------------------------------------

/** Widely used npm package names, compared against for lookalikes. Not a ranking. */
export const POPULAR_NPM = [
  "react",
  "react-dom",
  "react-router",
  "react-router-dom",
  "next",
  "vue",
  "vue-router",
  "svelte",
  "angular",
  "preact",
  "express",
  "koa",
  "fastify",
  "hapi",
  "axios",
  "node-fetch",
  "cross-fetch",
  "lodash",
  "lodash-es",
  "underscore",
  "ramda",
  "moment",
  "dayjs",
  "date-fns",
  "luxon",
  "chalk",
  "colors",
  "color",
  "picocolors",
  "kleur",
  "debug",
  "commander",
  "yargs",
  "minimist",
  "inquirer",
  "prompts",
  "ora",
  "glob",
  "globby",
  "rimraf",
  "mkdirp",
  "fs-extra",
  "chokidar",
  "cross-env",
  "cross-spawn",
  "dotenv",
  "execa",
  "semver",
  "uuid",
  "nanoid",
  "classnames",
  "clsx",
  "typescript",
  "tslib",
  "eslint",
  "tslint",
  "prettier",
  "webpack",
  "webpack-cli",
  "rollup",
  "esbuild",
  "vite",
  "vitest",
  "parcel",
  "babel-core",
  "babel-loader",
  "jest",
  "mocha",
  "chai",
  "sinon",
  "jasmine",
  "karma",
  "cypress",
  "puppeteer",
  "playwright",
  "electron",
  "socket.io",
  "socket.io-client",
  "mongoose",
  "mongodb",
  "mysql",
  "mysql2",
  "pg",
  "redis",
  "ioredis",
  "sequelize",
  "prisma",
  "typeorm",
  "knex",
  "sqlite3",
  "better-sqlite3",
  "jsonwebtoken",
  "bcrypt",
  "bcryptjs",
  "passport",
  "cookie-parser",
  "body-parser",
  "cors",
  "helmet",
  "morgan",
  "winston",
  "pino",
  "bunyan",
  "multer",
  "nodemailer",
  "sharp",
  "jimp",
  "canvas",
  "three",
  "d3",
  "chart.js",
  "rxjs",
  "redux",
  "react-redux",
  "zustand",
  "mobx",
  "immer",
  "zod",
  "yup",
  "joi",
  "ajv",
  "graphql",
  "apollo-server",
  "styled-components",
  "tailwindcss",
  "postcss",
  "autoprefixer",
  "sass",
  "less",
  "bootstrap",
  "jquery",
  "marked",
  "markdown-it",
  "highlight.js",
  "prismjs",
  "handlebars",
  "ejs",
  "pug",
  "mustache",
  "cheerio",
  "jsdom",
  "xml2js",
  "yaml",
  "js-yaml",
  "qs",
  "query-string",
  "form-data",
  "superagent",
  "request",
  "got",
  "ws",
  "http-proxy",
  "nodemon",
  "concurrently",
  "husky",
  "lint-staged",
  "core-js",
  "regenerator-runtime",
  "web3",
  "ethers",
  "bignumber.js",
  "bn.js",
  "crypto-js",
  "tweetnacl",
  "elliptic",
  "ms",
  "async",
  "bluebird",
  "eventemitter3",
  "string-width",
  "strip-ansi",
  "ansi-styles",
  "supports-color",
  "is-number",
  "readable-stream",
  "safe-buffer",
  "inherits",
  "once",
  "object-assign",
  "path-to-regexp",
  "mime",
  "mime-types",
  "http-errors",
  "serve-static",
  "discord.js",
  "openai",
  "stripe",
  "firebase",
  "firebase-admin",
  "aws-sdk",
] as const;

/** Widely used PyPI package names (normalised: lower case, dashes). */
export const POPULAR_PYPI = [
  "requests",
  "urllib3",
  "certifi",
  "idna",
  "charset-normalizer",
  "six",
  "setuptools",
  "wheel",
  "pip",
  "numpy",
  "pandas",
  "scipy",
  "matplotlib",
  "seaborn",
  "scikit-learn",
  "torch",
  "torchvision",
  "tensorflow",
  "keras",
  "jax",
  "transformers",
  "tokenizers",
  "datasets",
  "huggingface-hub",
  "openai",
  "anthropic",
  "langchain",
  "pydantic",
  "fastapi",
  "starlette",
  "uvicorn",
  "gunicorn",
  "flask",
  "django",
  "djangorestframework",
  "celery",
  "redis",
  "sqlalchemy",
  "alembic",
  "psycopg2",
  "psycopg2-binary",
  "pymongo",
  "boto3",
  "botocore",
  "s3transfer",
  "awscli",
  "google-cloud-storage",
  "azure-storage-blob",
  "pyyaml",
  "toml",
  "tomli",
  "jinja2",
  "markupsafe",
  "click",
  "typer",
  "rich",
  "colorama",
  "tqdm",
  "python-dateutil",
  "pytz",
  "attrs",
  "packaging",
  "filelock",
  "platformdirs",
  "pytest",
  "pytest-cov",
  "coverage",
  "tox",
  "black",
  "flake8",
  "pylint",
  "mypy",
  "isort",
  "ruff",
  "httpx",
  "aiohttp",
  "websockets",
  "beautifulsoup4",
  "lxml",
  "selenium",
  "scrapy",
  "scapy",
  "pillow",
  "opencv-python",
  "cryptography",
  "pyopenssl",
  "pycryptodome",
  "pyjwt",
  "bcrypt",
  "paramiko",
  "python-dotenv",
  "protobuf",
  "grpcio",
  "networkx",
  "sympy",
  "pyarrow",
  "polars",
  "openpyxl",
  "xlrd",
  "pygments",
  "docutils",
  "sphinx",
  "jupyter",
  "ipython",
  "notebook",
  "streamlit",
  "gradio",
  "discord-py",
  "telethon",
  "web3",
  "colorlog",
  "loguru",
  "tenacity",
  "regex",
  "simplejson",
] as const;

/** Real packages one letter away from a popular one, so they are not lookalikes. */
const KNOWN_REAL = new Set([
  "npm:safer-buffer",
  "npm:object.assign",
  "npm:querystring",
  "npm:enquirer",
  "npm:colord",
  "npm:mquery",
  "npm:gaxios",
  "npm:crypt",
  "npm:eventemitter2",
  "npm:xml-js",
  "npm:axios-retry",

  "npm:preact",
  "npm:tslint",
  "npm:eslint",
  "npm:color",
  "npm:colors",
  "npm:react-dom",
  "pypi:pyaml",
  "pypi:scapy",
  "pypi:scipy",
  "pypi:requests-oauthlib",
  "pypi:jinja",
  "pypi:attr",
  "npm:pino",
  "npm:ws",
  "npm:got",
  "npm:qs",
  "npm:ms",
  "npm:pg",
  "npm:d3",
]);

const npmSet = new Set<string>(POPULAR_NPM);
const pypiSet = new Set<string>(POPULAR_PYPI);

export const normPypi = (n: string) => n.toLowerCase().replace(/[-_.]+/g, "-");
const squash = (n: string) => n.toLowerCase().replace(/[-_.]/g, "");

/** Optimal string alignment distance, stopping early once it is past 1. */
export function nearOne(a: string, b: string): boolean {
  if (a === b) return false;
  if (Math.abs(a.length - b.length) > 1) return false;
  const n = a.length;
  const m = b.length;
  let prev2: number[] = [];
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, prev2[j - 2]! + 1);
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > 1) return false;
    prev2 = prev;
    prev = cur;
  }
  return prev[m]! <= 1;
}

export type Lookalike = { ecosystem: "npm" | "pypi"; name: string; like: string };

/** Dependency names one edit (or one dash) away from a popular package of the same ecosystem. */
export function lookalikes(deps: { ecosystem: string; name: string }[]): Lookalike[] {
  const out: Lookalike[] = [];
  const seen = new Set<string>();
  for (const d of deps) {
    const eco = d.ecosystem === "npm" ? "npm" : d.ecosystem === "pypi" ? "pypi" : null;
    if (!eco || d.name.startsWith("@")) continue; // scoped npm names: the scope is the owner
    const name = eco === "pypi" ? normPypi(d.name) : d.name.toLowerCase();
    const key = `${eco}:${name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const set = eco === "npm" ? npmSet : pypiSet;
    if (set.has(name) || KNOWN_REAL.has(key) || name.length < 5) continue;
    for (const p of set) {
      if (p.length < 5) continue;
      if (nearOne(name, p) || (eco === "npm" && squash(name) === squash(p))) {
        out.push({ ecosystem: eco, name, like: p });
        break;
      }
    }
  }
  return out;
}

/** Direct dependency names the author typed: root package.json and requirements.txt. */
export function directNames(
  packageJson: string | null,
  requirements: string | null,
): { ecosystem: "npm" | "pypi"; name: string }[] {
  const out: { ecosystem: "npm" | "pypi"; name: string }[] = [];
  if (packageJson) {
    try {
      const pkg = JSON.parse(packageJson) as Record<string, unknown>;
      for (const k of [
        "dependencies",
        "devDependencies",
        "optionalDependencies",
        "peerDependencies",
      ]) {
        const block = pkg[k];
        if (block && typeof block === "object")
          for (const [name, spec] of Object.entries(block as Record<string, unknown>))
            // "x": "npm:real-name@1" is a local alias for another package, not a lookalike.
            if (!(typeof spec === "string" && spec.startsWith("npm:")))
              out.push({ ecosystem: "npm", name });
      }
    } catch {
      // broken JSON: no names
    }
  }
  if (requirements) {
    for (const line of requirements.split(/\r?\n/)) {
      const m = /^\s*([A-Za-z0-9][A-Za-z0-9._-]*)/.exec(line.replace(/#.*$/, ""));
      if (m && !/^-/.test(line.trim())) out.push({ ecosystem: "pypi", name: m[1]! });
    }
  }
  return out;
}

// ---- the panel ------------------------------------------------------------------------------------

export type DepSafetyInput = {
  /** Package URLs from GitHub's dependency list; null when GitHub gave none (none kept, or no answer). */
  purls: string[] | null;
  /** OSV answer for the pinned versions sent (same order); null when OSV didn't answer. */
  osv: { sent: Dep[]; ids: string[][] } | null;
  packageJson: string | null;
  setupPy: string | null;
  requirements?: string | null;
};

export type DepSafety = {
  listed: number | null;
  pinned: number;
  checked: number;
  checks: DepCheck[];
};

const NOT_SEEN = msg("Not seen");
const REVIEW = msg("Pattern to review");
const NOT_CHECKED = msg("Not checked");
const NA = "Doesn't apply";

const fmt = (n: number) => n.toLocaleString("en");

export function depSafety(input: DepSafetyInput): DepSafety {
  const all = (input.purls ?? []).map(parsePurl).filter((d): d is Dep => d !== null);
  const pinned = input.purls ? pinnedDeps(input.purls) : [];
  const checked = input.osv ? input.osv.sent.length : 0;
  const hits: OsvHit[] = input.osv
    ? input.osv.sent
        .map((dep, i) => ({ dep, ids: input.osv!.ids[i] ?? [] }))
        .filter((h) => h.ids.length > 0)
    : [];
  const mal = hits.filter((h) => h.ids.some((id) => id.startsWith("MAL-")));
  const vul = hits
    .map((h) => ({ dep: h.dep, ids: h.ids.filter((id) => !id.startsWith("MAL-")) }))
    .filter((h) => h.ids.length > 0);

  const osvBase = { state: "none" as CheckState, word: NOT_CHECKED };
  const noList = msg(
    "GitHub's dependency list wasn't available for this repo, so nothing was sent to OSV.",
  );
  const noPinned = msg("No exact dependency versions in GitHub's dependency list.");
  const osvDown = msg("OSV didn't answer just now.");
  const of = (n: number) =>
    checked < pinned.length
      ? interpolate(msg("{n} of the first {checked} exact versions (of {pinned})"), {
          n: fmt(n),
          checked: fmt(checked),
          pinned: fmt(pinned.length),
        })
      : interpolate(msg("{n} of {checked} exact versions"), { n: fmt(n), checked: fmt(checked) });

  const vulns: DepCheck = {
    id: "vulns",
    label: msg("Known vulnerabilities"),
    what: msg("Exact dependency versions with a published advisory in OSV."),
    ...osvBase,
    detail: noList,
  };
  const malicious: DepCheck = {
    id: "malicious",
    label: msg("Known malicious packages"),
    what: msg("Dependencies on OSV's malicious-packages list (MAL- entries)."),
    ...osvBase,
    detail: noList,
  };
  if (input.purls && pinned.length === 0) {
    for (const c of [vulns, malicious])
      Object.assign(c, { state: "na", word: NA, detail: noPinned });
  } else if (input.purls && !input.osv) {
    for (const c of [vulns, malicious]) c.detail = osvDown;
  } else if (input.purls && input.osv) {
    Object.assign(vulns, {
      state: vul.length > 0 ? "review" : "good",
      word: vul.length > 0 ? msg("Advisories found") : NOT_SEEN,
      detail: interpolate(msg("{part} have a published advisory"), { part: of(vul.length) }),
    });
    Object.assign(malicious, {
      state: mal.length > 0 ? "review" : "good",
      word: mal.length > 0 ? msg("Listed as malicious") : NOT_SEEN,
      detail: interpolate(msg("{part} are on the malicious-packages list"), {
        part: of(mal.length),
      }),
    });
  }

  const hooks = [...npmInstallHooks(input.packageJson)];
  const py = setupPyHook(input.setupPy);
  if (py) hooks.push(py);
  const risky = hooks.filter((h) => h.risky.length > 0);
  const install: DepCheck = {
    id: "install",
    label: msg("Install-time scripts"),
    what: msg(
      "Code that runs on someone's machine the moment they install this package: npm preinstall, install and postinstall, or a custom install step in setup.py.",
    ),
    state: "na",
    word: NA,
    detail: msg("No package.json or setup.py at the root."),
  };
  if (input.packageJson !== null || input.setupPy !== null) {
    if (risky.length > 0)
      Object.assign(install, {
        state: "review",
        word: REVIEW,
        detail: risky.map((h) => `${h.file} ${h.hook}: ${h.risky.join(", ")}`).join(" · "),
      });
    else if (hooks.length > 0)
      Object.assign(install, {
        state: "partial",
        word: msg("Present, nothing risky seen"),
        detail: hooks.map((h) => `${h.file} ${h.hook}`).join(" · "),
      });
    else
      Object.assign(install, {
        state: "good",
        word: NOT_SEEN,
        detail: msg("No install hooks in the root package.json or setup.py."),
      });
  }

  const named = directNames(input.packageJson, input.requirements ?? null);
  const looks = lookalikes(named);
  const comparedNames = new Set(
    named
      .filter((d) => !d.name.startsWith("@"))
      .map((d) => `${d.ecosystem}:${d.name.toLowerCase()}`),
  ).size;
  const lookalike: DepCheck = {
    id: "lookalike",
    label: msg("Lookalike names"),
    what: msg(
      "Direct dependency names one letter or one dash away from a widely used npm or PyPI package, a common trick to get the wrong package installed.",
    ),
    state: comparedNames === 0 ? "na" : looks.length > 0 ? "review" : "good",
    word: comparedNames === 0 ? NA : looks.length > 0 ? REVIEW : NOT_SEEN,
    detail:
      comparedNames === 0
        ? msg("No dependencies in a root package.json or requirements.txt.")
        : looks.length > 0
          ? interpolate(
              msg("{k} of {n} direct npm and PyPI names look like a widely used package"),
              {
                k: looks.length,
                n: comparedNames,
              },
            )
          : interpolate(
              msg("{n} direct npm and PyPI names compared with {list} widely used ones"),
              {
                n: comparedNames,
                list: POPULAR_NPM.length + POPULAR_PYPI.length,
              },
            ),
  };

  return {
    listed: input.purls ? all.filter((d) => d.ecosystem !== "github").length : null,
    pinned: pinned.length,
    checked,
    checks: [vulns, malicious, install, lookalike],
  };
}
