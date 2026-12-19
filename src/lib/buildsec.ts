// CI/CD and build integrity, cloud identity, and secrets hygiene: chapter 2 of the technology-watch plan,
// after supply chain, AI and agent security, and identity and passkeys.
// Client-safe pure rules. Inputs are public GitHub files read live (workflow YAML, file names in the
// repo tree, release asset names, .gitignore, pre-commit config) and never stored. Nothing here feeds
// any score. "No evidence found" means Omnivarus did not see it; it is never a vulnerability finding.

export type CheckState = "good" | "partial" | "review" | "none" | "na";

export type BuildCheck = {
  id: string;
  label: string;
  what: string;
  state: CheckState;
  /** One line on what was seen, in plain words. */
  detail: string;
  /** A risk-pattern check: "good" then means no such pattern was seen, not that the repo is safe. */
  risk?: boolean;
};

export const STATE_WORD: Record<CheckState, string> = {
  good: "Evidence found",
  partial: "Partly",
  review: "Pattern to review",
  none: "No evidence found",
  na: "Doesn't apply",
};

export function stateWord(c: Pick<BuildCheck, "state" | "risk">): string {
  if (c.risk && c.state === "good") return "Not seen";
  return STATE_WORD[c.state];
}

export type Workflow = { path: string; text: string };

const FIRST_PARTY = /^(?:actions|github)\//i;
const SHA = /@[0-9a-f]{40}$/i;

/** Every `uses:` reference in a workflow, without local actions. */
export function actionRefs(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/^\s*-?\s*uses:\s*["']?([^"'\s#]+)/gm)) {
    const ref = m[1]!;
    if (ref.startsWith("./") || ref.startsWith("../")) continue;
    out.push(ref);
  }
  return out;
}

export function isPinned(ref: string): boolean {
  if (ref.startsWith("docker://")) return /@sha256:[0-9a-f]{64}$/i.test(ref);
  return SHA.test(ref);
}

type Perms = "readonly" | "write" | "write-all" | "missing";

/** Top-level `permissions:` of a workflow (column 0), read without a YAML parser. */
export function topPermissions(text: string): Perms {
  const lines = text.split(/\r?\n/);
  const i = lines.findIndex((l) => /^permissions\s*:/.test(l));
  if (i < 0) return "missing";
  const inline = lines[i]!.replace(/^permissions\s*:/, "")
    .replace(/#.*$/, "")
    .trim();
  if (inline) {
    if (/^["']?write-all["']?$/i.test(inline)) return "write-all";
    if (/write/i.test(inline)) return "write";
    return "readonly"; // read-all, {} or an inline map with reads only
  }
  let write = false;
  for (const l of lines.slice(i + 1)) {
    if (/^\S/.test(l)) break; // next top-level key
    if (/:\s*["']?write["']?\s*(?:#.*)?$/i.test(l) && !/^\s*id-token\s*:/i.test(l)) write = true;
  }
  return write ? "write" : "readonly";
}

/** Whether every job in a workflow with no top-level block declares its own permissions. */
function jobsDeclarePermissions(text: string): boolean {
  const jobs = /^jobs\s*:\s*$/m.exec(text);
  if (!jobs) return false;
  const body = text.slice(jobs.index).split(/\r?\n/).slice(1);
  const indent = body.find((l) => /^\s+\S/.test(l) && !/^\s*#/.test(l))?.match(/^(\s+)/)?.[1];
  if (!indent) return false;
  let jobCount = 0;
  let declared = 0;
  let inJob = false;
  let jobHas = false;
  for (const l of body) {
    if (/^\S/.test(l)) break;
    if (l.startsWith(indent) && /^\S/.test(l.slice(indent.length)) && /:\s*$/.test(l)) {
      if (inJob && jobHas) declared++;
      jobCount++;
      inJob = true;
      jobHas = false;
    } else if (inJob && /^\s+permissions\s*:/.test(l)) jobHas = true;
  }
  if (inJob && jobHas) declared++;
  return jobCount > 0 && declared === jobCount;
}

const UNTRUSTED =
  /\$\{\{\s*(?:github\.event\.(?:issue\.(?:title|body)|pull_request\.(?:title|body|head\.ref|head\.label)|comment\.body|review\.body|review_comment\.body|discussion\.(?:title|body)|head_commit\.(?:message|author\.(?:name|email))|commits\[[^\]]*\]\.message|pages\[[^\]]*\]\.page_name)|github\.head_ref)\s*\}\}/;

/** Lines inside `run:` steps that paste text anyone can write (PR titles, issue bodies, branch names) into a shell. */
export function untrustedInRun(text: string): number {
  const lines = text.split(/\r?\n/);
  let hits = 0;
  let runIndent = -1;
  for (const l of lines) {
    const indent = l.match(/^(\s*)/)![1]!.length;
    if (runIndent >= 0) {
      if (l.trim() === "" || indent > runIndent) {
        if (UNTRUSTED.test(l)) hits++;
        continue;
      }
      runIndent = -1;
    }
    const run = /^(\s*)-?\s*run\s*:\s*(.*)$/.exec(l);
    if (run) {
      const rest = run[2]!.trim();
      if (/^[|>][+-]?\s*$/.test(rest)) runIndent = indent;
      else if (UNTRUSTED.test(rest)) hits++;
    }
  }
  return hits;
}

function triggers(text: string, name: string): boolean {
  return new RegExp(`(?:^|[\\s\\[,{-])${name}\\s*(?::|,|\\]|$)`, "m").test(
    text.slice(0, (/^jobs\s*:/m.exec(text)?.index ?? text.length) + 1),
  );
}

const PR_HEAD_CHECKOUT =
  /ref\s*:\s*\$\{\{\s*github\.event\.pull_request\.head\.(?:sha|ref)\s*\}\}|ref\s*:\s*refs\/pull\/\$\{\{/;

const SIGNING_TOOLS: { label: string; re: RegExp }[] = [
  {
    label: "GitHub artifact attestations",
    re: /uses:\s*["']?actions\/attest(?:-build-provenance|-sbom)?@/i,
  },
  { label: "SLSA generator", re: /slsa-framework\/slsa-github-generator/i },
  { label: "Sigstore cosign", re: /sigstore\/cosign-installer|\bcosign\s+sign/i },
  { label: "Sigstore (Python)", re: /sigstore\/gh-action-sigstore-python/i },
  {
    label: "npm provenance",
    re: /npm\s+publish[^\n]*--provenance|NPM_CONFIG_PROVENANCE\s*:\s*["']?true/i,
  },
  {
    label: "PyPI attestations",
    re: /pypa\/gh-action-pypi-publish[\s\S]{0,400}attestations\s*:\s*true/i,
  },
  { label: "GPG-signed artifacts", re: /\bgpg\b[^\n]*--(?:detach-sign|armor)/i },
];

export const SIGNATURE_ASSET = /\.(?:sig|asc|intoto\.jsonl|sigstore(?:\.json)?|bundle|minisig)$/i;

const OIDC_CLOUD: { label: string; re: RegExp }[] = [
  {
    label: "AWS role",
    re: /aws-actions\/configure-aws-credentials[\s\S]{0,600}role-to-assume\s*:/i,
  },
  {
    label: "Google workload identity",
    re: /google-github-actions\/auth[\s\S]{0,600}workload_identity_provider\s*:/i,
  },
  {
    label: "Azure federated login",
    re: /azure\/login@[^\n]*\n(?:(?!\s*-\s)[^\n]*\n){0,8}?\s*client-id\s*:/i,
  },
  { label: "PyPI trusted publishing", re: /pypa\/gh-action-pypi-publish/i },
  { label: "npm trusted publishing", re: /npm\s+publish[^\n]*--provenance/i },
  { label: "HashiCorp Vault JWT", re: /hashicorp\/vault-action[\s\S]{0,400}method\s*:\s*jwt/i },
];

const STORED_KEYS =
  /secrets\.(?:AWS_SECRET_ACCESS_KEY|AWS_ACCESS_KEY_ID|GCP_SA_KEY|GCP_CREDENTIALS|GOOGLE_CREDENTIALS|GOOGLE_APPLICATION_CREDENTIALS|GCLOUD_SERVICE_KEY|AZURE_CREDENTIALS|ARM_CLIENT_SECRET|AZURE_CLIENT_SECRET|DIGITALOCEAN_ACCESS_TOKEN|PYPI_API_TOKEN|PYPI_TOKEN|PYPI_PASSWORD)\b|credentials_json\s*:\s*\$\{\{\s*secrets\.|azure\/login@[^\n]*\n(?:(?!\s*-\s)[^\n]*\n){0,8}?\s*creds\s*:/i;

export type BuildInput = {
  workflows: Workflow[];
  /** Workflow files found, including any not read because of the cap. */
  workflowCount: number;
  releaseAssets: string[] | null;
};

export type BuildIntegrity = {
  hasWorkflows: boolean;
  workflowCount: number;
  read: number;
  checks: BuildCheck[];
  /** Kept separate from the CI/CD checks: cloud identity is only partly visible in workflow files. */
  cloud: BuildCheck;
};

export function buildIntegrity(input: BuildInput): BuildIntegrity {
  const wf = input.workflows;
  const n = wf.length;
  const plural = (k: number, w: string) => `${k} ${w}${k === 1 ? "" : "s"}`;
  const checks: BuildCheck[] = [];

  // 1. Token permissions
  const perms = wf.map((w) => ({
    top: topPermissions(w.text),
    jobs: jobsDeclarePermissions(w.text),
  }));
  const writeAll = perms.filter((p) => p.top === "write-all").length;
  const declared = perms.filter((p) => p.top !== "missing" || p.jobs).length;
  checks.push({
    id: "permissions",
    label: "Token permissions",
    what: "Workflows say what the GitHub token may do, so a hijacked step can't push code or publish.",
    state:
      n === 0
        ? "na"
        : writeAll > 0
          ? "review"
          : declared === n
            ? "good"
            : declared > 0
              ? "partial"
              : "none",
    detail:
      n === 0
        ? "No workflows"
        : writeAll > 0
          ? `${plural(writeAll, "workflow")} grant write-all`
          : `${declared} of ${n} workflows declare permissions`,
  });

  // 2. Pinned actions
  const refs = wf.flatMap((w) => actionRefs(w.text));
  const third = refs.filter((r) => !FIRST_PARTY.test(r));
  const thirdPinned = third.filter(isPinned).length;
  const allPinned = refs.filter(isPinned).length;
  checks.push({
    id: "pinned",
    label: "Pinned actions",
    what: "Third-party actions are pinned to a commit, so a moved tag can't swap in new code.",
    state:
      refs.length === 0
        ? "na"
        : third.length === 0
          ? allPinned === refs.length
            ? "good"
            : "na"
          : thirdPinned === third.length
            ? "good"
            : thirdPinned > 0
              ? "partial"
              : "none",
    detail:
      refs.length === 0
        ? "No actions used"
        : third.length === 0
          ? `Only GitHub's own actions (${allPinned} of ${refs.length} pinned)`
          : `${thirdPinned} of ${third.length} third-party actions pinned to a commit`,
  });

  // 3. pull_request_target with PR code
  const prt = wf.filter((w) => triggers(w.text, "pull_request_target"));
  const risky = prt.filter((w) => PR_HEAD_CHECKOUT.test(w.text));
  checks.push({
    id: "prt",
    risk: true,
    label: "Fork pull requests",
    what: "pull_request_target runs with the repo's secrets; checking out the pull request's own code there lets a fork run it.",
    state: n === 0 ? "na" : risky.length > 0 ? "review" : "good",
    detail:
      n === 0
        ? "No workflows"
        : risky.length > 0
          ? `${plural(risky.length, "workflow")} check out PR code under pull_request_target`
          : prt.length > 0
            ? `pull_request_target in ${plural(prt.length, "workflow")}, without checking out PR code`
            : "pull_request_target not used",
  });

  // 4. Script injection
  const inj = wf.reduce((s, w) => s + untrustedInRun(w.text), 0);
  checks.push({
    id: "injection",
    risk: true,
    label: "Untrusted text in scripts",
    what: "Shell steps don't paste text anyone can write (PR titles, issue bodies, branch names) straight into a command.",
    state: n === 0 ? "na" : inj > 0 ? "review" : "good",
    detail:
      n === 0
        ? "No workflows"
        : inj > 0
          ? `${plural(inj, "line")} paste such text into a run step`
          : "No such text pasted into run steps",
  });

  // 5. Signed releases and provenance
  const tools = SIGNING_TOOLS.filter((t) => wf.some((w) => t.re.test(w.text))).map((t) => t.label);
  const sigAssets = (input.releaseAssets ?? []).filter((a) => SIGNATURE_ASSET.test(a)).length;
  checks.push({
    id: "provenance",
    label: "Signed releases and provenance",
    what: "Releases come with signatures or build provenance, so users can check where a download was built.",
    state: sigAssets > 0 || tools.length > 0 ? "good" : "none",
    detail:
      sigAssets > 0 && tools.length > 0
        ? `${plural(sigAssets, "signature file")} on recent releases · ${tools.join(", ")}`
        : sigAssets > 0
          ? `${plural(sigAssets, "signature file")} on recent releases`
          : tools.length > 0
            ? tools.join(", ")
            : input.releaseAssets === null
              ? "No releases with files, and no signing step in workflows"
              : "No signature files on recent releases, and no signing step in workflows",
  });

  // Cloud identity: short-lived OIDC versus long-lived stored keys
  const oidc = OIDC_CLOUD.filter((o) => wf.some((w) => o.re.test(w.text))).map((o) => o.label);
  const keys = wf.filter((w) => STORED_KEYS.test(w.text)).length;
  const cloud: BuildCheck = {
    id: "cloud",
    label: "Cloud and publishing identity",
    what: "Deploy and publish steps use short-lived identity (OIDC) instead of long-lived keys stored as secrets.",
    state:
      oidc.length > 0 && keys === 0
        ? "good"
        : oidc.length > 0
          ? "partial"
          : keys > 0
            ? "review"
            : "na",
    detail:
      oidc.length > 0 && keys > 0
        ? `${oidc.join(", ")}, plus long-lived keys in ${plural(keys, "workflow")}`
        : oidc.length > 0
          ? oidc.join(", ")
          : keys > 0
            ? `Long-lived cloud or registry keys in ${plural(keys, "workflow")}`
            : "No cloud deploy or package publish step found",
  };

  return {
    hasWorkflows: input.workflowCount > 0,
    workflowCount: input.workflowCount,
    read: n,
    checks,
    cloud,
  };
}

// ---------------------------------------------------------------- Secrets hygiene

export type SecretsInput = {
  /** Every file path in the default branch, or null when GitHub didn't return the tree. */
  paths: string[] | null;
  /** GitHub cut the tree short (very large repos). */
  truncated: boolean;
  workflows: Workflow[];
  gitignore: string | null;
  precommit: string | null;
};

const SCANNERS: { label: string; re: RegExp }[] = [
  { label: "Gitleaks", re: /gitleaks/i },
  { label: "TruffleHog", re: /trufflehog|trufflesecurity/i },
  { label: "detect-secrets", re: /detect-secrets/i },
  { label: "GitGuardian", re: /ggshield|gitguardian/i },
  { label: "secretlint", re: /secretlint/i },
  { label: "Talisman", re: /talisman/i },
];

const SCANNER_FILES =
  /(?:^|\/)(?:\.gitleaks\.toml|gitleaks\.toml|\.gitleaksignore|\.secrets\.baseline|\.secretlintrc(?:\.\w+)?|\.gitguardian\.ya?ml|\.talismanrc|\.trufflehogignore)$/i;

/** Kinds of file that often hold secrets. Names only: Omnivarus never opens them. */
export const SECRET_FILE_KINDS: { kind: string; re: RegExp }[] = [
  {
    kind: "environment file (.env)",
    re: /(?:^|\/)\.env(?:\.(?:local|prod|production|staging|secret|secrets)|\.[\w-]+\.local)?$/i,
  },
  { kind: "private SSH key", re: /(?:^|\/)id_(?:rsa|dsa|ecdsa|ed25519)$/i },
  { kind: "key or certificate bundle", re: /\.(?:p12|pfx|jks|keystore)$/i },
  {
    kind: "cloud credentials file",
    re: /(?:^|\/)(?:credentials\.json|service[-_]?account[\w.-]*\.json|gcloud[\w.-]*key[\w.-]*\.json)$/i,
  },
  { kind: "package registry credentials", re: /(?:^|\/)(?:\.pypirc|\.netrc|\.htpasswd)$/i },
  { kind: "Terraform state", re: /(?:^|\/)terraform\.tfstate(?:\.backup)?$/i },
];

/** Paths for tests, fixtures and examples, which often hold fake secrets on purpose. */
const SAMPLE_PATH =
  /(?:^|\/)(?:tests?|__tests__|spec|fixtures?|testdata|test-data|examples?|samples?|mocks?|demo)(?:\/|$)/i;

export type SecretsHygiene = {
  checked: boolean;
  truncated: boolean;
  checks: BuildCheck[];
  /** Kinds of secret-prone file found, with counts. Paths are never kept or shown. */
  riskyKinds: { kind: string; count: number }[];
};

export function secretsHygiene(input: SecretsInput): SecretsHygiene {
  const paths = input.paths ?? [];
  const checks: BuildCheck[] = [];

  const inCi = SCANNERS.filter((s) => input.workflows.some((w) => s.re.test(w.text))).map(
    (s) => s.label,
  );
  checks.push({
    id: "ci-scan",
    label: "Secret scanning in CI",
    what: "A workflow runs a secret scanner (Gitleaks, TruffleHog, detect-secrets, GitGuardian) on new commits.",
    state: inCi.length > 0 ? "good" : "none",
    detail: inCi.length > 0 ? inCi.join(", ") : "No scanner step in workflows",
  });

  const hookTools = input.precommit
    ? SCANNERS.filter((s) => s.re.test(input.precommit!)).map((s) => s.label)
    : [];
  const configs = paths.filter((p) => SCANNER_FILES.test(p)).length;
  checks.push({
    id: "hook",
    label: "Scanner before commit",
    what: "A pre-commit hook or scanner config catches secrets before they're pushed.",
    state: hookTools.length > 0 || configs > 0 ? "good" : "none",
    detail:
      hookTools.length > 0
        ? `pre-commit: ${hookTools.join(", ")}`
        : configs > 0
          ? "Scanner config file in the repo"
          : "No pre-commit scanner or scanner config",
  });

  const ignores = input.gitignore
    ? /^\s*(?:\/|\*\*\/)?(?:\.env(?:[.*][^\s]*)?|\*\.env|\.env\*)\s*$/m.test(input.gitignore)
    : false;
  const example = paths.some((p) =>
    /(?:^|\/)\.env\.(?:example|sample|template|dist|defaults)$/i.test(p),
  );
  checks.push({
    id: "gitignore",
    label: "Environment files kept out",
    what: ".gitignore keeps .env files out of git; a .env.example shows settings without real values.",
    state: ignores && example ? "good" : ignores || example ? "partial" : "none",
    detail:
      [ignores ? ".gitignore lists .env" : null, example ? ".env.example present" : null]
        .filter(Boolean)
        .join(" · ") || "No .env rule in .gitignore, no .env.example",
  });

  const counts = new Map<string, number>();
  for (const p of paths) {
    if (SAMPLE_PATH.test(p)) continue;
    const k = SECRET_FILE_KINDS.find((x) => x.re.test(p));
    if (k) counts.set(k.kind, (counts.get(k.kind) ?? 0) + 1);
  }
  const riskyKinds = [...counts].map(([kind, count]) => ({ kind, count }));
  const total = riskyKinds.reduce((s, k) => s + k.count, 0);
  checks.push({
    id: "committed",
    risk: true,
    label: "Secret-prone files committed",
    what: "Files whose names often hold secrets (.env, private keys, credentials, Terraform state). Names only: Omnivarus never opens them.",
    state: input.paths === null ? "na" : total > 0 ? "review" : "good",
    detail:
      input.paths === null
        ? "Couldn't read the file list"
        : total > 0
          ? riskyKinds.map((k) => `${k.count} ${k.kind}`).join(" · ")
          : input.truncated
            ? "None in the part of the file list GitHub returned"
            : "None outside tests and examples",
  });

  return { checked: input.paths !== null, truncated: input.truncated, checks, riskyKinds };
}

export function tally(checks: BuildCheck[]) {
  const applies = checks.filter((c) => c.state !== "na");
  return {
    applies: applies.length,
    good: applies.filter((c) => c.state === "good").length,
    review: applies.filter((c) => c.state === "review").length,
  };
}
