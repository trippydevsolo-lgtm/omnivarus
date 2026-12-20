// CI/CD and build integrity, cloud identity, and secrets hygiene: chapter 2 of the technology-watch plan,
// after supply chain, AI and agent security, and identity and passkeys.
// Client-safe pure rules. Inputs are public GitHub files read live (workflow YAML, file names in the
// repo tree, release asset names, .gitignore, pre-commit config) and never stored. Nothing here feeds
// any score. "No evidence found" means Omnivarus did not see it; it is never a vulnerability finding.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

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
  good: msg("Evidence found"),
  partial: "Partly",
  review: msg("Pattern to review"),
  none: msg("No evidence found"),
  na: "Doesn't apply",
};

export function stateWord(c: Pick<BuildCheck, "state" | "risk">): string {
  if (c.risk && c.state === "good") return msg("Not seen");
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
    label: msg("GitHub artifact attestations"),
    re: /uses:\s*["']?actions\/attest(?:-build-provenance|-sbom)?@/i,
  },
  { label: msg("SLSA generator"), re: /slsa-framework\/slsa-github-generator/i },
  { label: msg("Sigstore cosign"), re: /sigstore\/cosign-installer|\bcosign\s+sign/i },
  { label: "Sigstore (Python)", re: /sigstore\/gh-action-sigstore-python/i },
  {
    label: msg("npm provenance"),
    re: /npm\s+publish[^\n]*--provenance|NPM_CONFIG_PROVENANCE\s*:\s*["']?true/i,
  },
  {
    label: msg("PyPI attestations"),
    re: /pypa\/gh-action-pypi-publish[\s\S]{0,400}attestations\s*:\s*true/i,
  },
  { label: msg("GPG-signed artifacts"), re: /\bgpg\b[^\n]*--(?:detach-sign|armor)/i },
];

export const SIGNATURE_ASSET = /\.(?:sig|asc|intoto\.jsonl|sigstore(?:\.json)?|bundle|minisig)$/i;

const OIDC_CLOUD: { label: string; re: RegExp }[] = [
  {
    label: msg("AWS role"),
    re: /aws-actions\/configure-aws-credentials[\s\S]{0,600}role-to-assume\s*:/i,
  },
  {
    label: msg("Google workload identity"),
    re: /google-github-actions\/auth[\s\S]{0,600}workload_identity_provider\s*:/i,
  },
  {
    label: msg("Azure federated login"),
    re: /azure\/login@[^\n]*\n(?:(?!\s*-\s)[^\n]*\n){0,8}?\s*client-id\s*:/i,
  },
  { label: msg("PyPI trusted publishing"), re: /pypa\/gh-action-pypi-publish/i },
  { label: msg("npm trusted publishing"), re: /npm\s+publish[^\n]*--provenance/i },
  {
    label: msg("HashiCorp Vault JWT"),
    re: /hashicorp\/vault-action[\s\S]{0,400}method\s*:\s*jwt/i,
  },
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
    label: msg("Token permissions"),
    what: msg(
      "Workflows say what the GitHub token may do, so a hijacked step can't push code or publish.",
    ),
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
        ? msg("No workflows")
        : writeAll > 0
          ? interpolate(msg("{workflow} grant write-all"), {
              workflow: plural(writeAll, "workflow"),
            })
          : interpolate(msg("{declared} of {n} workflows declare permissions"), { declared, n }),
  });

  // 2. Pinned actions
  const refs = wf.flatMap((w) => actionRefs(w.text));
  const third = refs.filter((r) => !FIRST_PARTY.test(r));
  const thirdPinned = third.filter(isPinned).length;
  const allPinned = refs.filter(isPinned).length;
  checks.push({
    id: "pinned",
    label: msg("Pinned actions"),
    what: msg("Third-party actions are pinned to a commit, so a moved tag can't swap in new code."),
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
        ? msg("No actions used")
        : third.length === 0
          ? interpolate(msg("Only GitHub's own actions ({allPinned} of {refs} pinned)"), {
              allPinned,
              refs: refs.length,
            })
          : interpolate(msg("{thirdPinned} of {third} third-party actions pinned to a commit"), {
              thirdPinned,
              third: third.length,
            }),
  });

  // 3. pull_request_target with PR code
  const prt = wf.filter((w) => triggers(w.text, "pull_request_target"));
  const risky = prt.filter((w) => PR_HEAD_CHECKOUT.test(w.text));
  checks.push({
    id: "prt",
    risk: true,
    label: msg("Fork pull requests"),
    what: msg(
      "pull_request_target runs with the repo's secrets; checking out the pull request's own code there lets a fork run it.",
    ),
    state: n === 0 ? "na" : risky.length > 0 ? "review" : "good",
    detail:
      n === 0
        ? msg("No workflows")
        : risky.length > 0
          ? interpolate(msg("{workflow} check out PR code under pull_request_target"), {
              workflow: plural(risky.length, "workflow"),
            })
          : prt.length > 0
            ? interpolate(msg("pull_request_target in {workflow}, without checking out PR code"), {
                workflow: plural(prt.length, "workflow"),
              })
            : msg("pull_request_target not used"),
  });

  // 4. Script injection
  const inj = wf.reduce((s, w) => s + untrustedInRun(w.text), 0);
  checks.push({
    id: "injection",
    risk: true,
    label: msg("Untrusted text in scripts"),
    what: msg(
      "Shell steps don't paste text anyone can write (PR titles, issue bodies, branch names) straight into a command.",
    ),
    state: n === 0 ? "na" : inj > 0 ? "review" : "good",
    detail:
      n === 0
        ? msg("No workflows")
        : inj > 0
          ? interpolate(msg("{line} paste such text into a run step"), {
              line: plural(inj, "line"),
            })
          : msg("No such text pasted into run steps"),
  });

  // 5. Signed releases and provenance
  const tools = SIGNING_TOOLS.filter((t) => wf.some((w) => t.re.test(w.text))).map((t) => t.label);
  const sigAssets = (input.releaseAssets ?? []).filter((a) => SIGNATURE_ASSET.test(a)).length;
  checks.push({
    id: "provenance",
    label: msg("Signed releases and provenance"),
    what: msg(
      "Releases come with signatures or build provenance, so users can check where a download was built.",
    ),
    state: sigAssets > 0 || tools.length > 0 ? "good" : "none",
    detail:
      sigAssets > 0 && tools.length > 0
        ? interpolate(msg("{file} on recent releases · {join}"), {
            file: plural(sigAssets, "signature file"),
            join: tools.join(", "),
          })
        : sigAssets > 0
          ? interpolate(msg("{file} on recent releases"), {
              file: plural(sigAssets, "signature file"),
            })
          : tools.length > 0
            ? tools.join(", ")
            : input.releaseAssets === null
              ? msg("No releases with files, and no signing step in workflows")
              : msg("No signature files on recent releases, and no signing step in workflows"),
  });

  // Cloud identity: short-lived OIDC versus long-lived stored keys
  const oidc = OIDC_CLOUD.filter((o) => wf.some((w) => o.re.test(w.text))).map((o) => o.label);
  const keys = wf.filter((w) => STORED_KEYS.test(w.text)).length;
  const cloud: BuildCheck = {
    id: "cloud",
    label: msg("Cloud and publishing identity"),
    what: msg(
      "Deploy and publish steps use short-lived identity (OIDC) instead of long-lived keys stored as secrets.",
    ),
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
        ? interpolate(msg("{join}, plus long-lived keys in {workflow}"), {
            join: oidc.join(", "),
            workflow: plural(keys, "workflow"),
          })
        : oidc.length > 0
          ? oidc.join(", ")
          : keys > 0
            ? interpolate(msg("Long-lived cloud or registry keys in {workflow}"), {
                workflow: plural(keys, "workflow"),
              })
            : msg("No cloud deploy or package publish step found"),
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
    kind: msg("environment file (.env)"),
    re: /(?:^|\/)\.env(?:\.(?:local|prod|production|staging|secret|secrets)|\.[\w-]+\.local)?$/i,
  },
  { kind: msg("private SSH key"), re: /(?:^|\/)id_(?:rsa|dsa|ecdsa|ed25519)$/i },
  { kind: msg("key or certificate bundle"), re: /\.(?:p12|pfx|jks|keystore)$/i },
  {
    kind: msg("cloud credentials file"),
    re: /(?:^|\/)(?:credentials\.json|service[-_]?account[\w.-]*\.json|gcloud[\w.-]*key[\w.-]*\.json)$/i,
  },
  { kind: msg("package registry credentials"), re: /(?:^|\/)(?:\.pypirc|\.netrc|\.htpasswd)$/i },
  { kind: msg("Terraform state"), re: /(?:^|\/)terraform\.tfstate(?:\.backup)?$/i },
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
    label: msg("Secret scanning in CI"),
    what: msg(
      "A workflow runs a secret scanner (Gitleaks, TruffleHog, detect-secrets, GitGuardian) on new commits.",
    ),
    state: inCi.length > 0 ? "good" : "none",
    detail: inCi.length > 0 ? inCi.join(", ") : msg("No scanner step in workflows"),
  });

  const hookTools = input.precommit
    ? SCANNERS.filter((s) => s.re.test(input.precommit!)).map((s) => s.label)
    : [];
  const configs = paths.filter((p) => SCANNER_FILES.test(p)).length;
  checks.push({
    id: "hook",
    label: msg("Scanner before commit"),
    what: msg("A pre-commit hook or scanner config catches secrets before they're pushed."),
    state: hookTools.length > 0 || configs > 0 ? "good" : "none",
    detail:
      hookTools.length > 0
        ? `pre-commit: ${hookTools.join(", ")}`
        : configs > 0
          ? msg("Scanner config file in the repo")
          : msg("No pre-commit scanner or scanner config"),
  });

  const ignores = input.gitignore
    ? /^\s*(?:\/|\*\*\/)?(?:\.env(?:[.*][^\s]*)?|\*\.env|\.env\*)\s*$/m.test(input.gitignore)
    : false;
  const example = paths.some((p) =>
    /(?:^|\/)\.env\.(?:example|sample|template|dist|defaults)$/i.test(p),
  );
  checks.push({
    id: "gitignore",
    label: msg("Environment files kept out"),
    what: msg(
      ".gitignore keeps .env files out of git; a .env.example shows settings without real values.",
    ),
    state: ignores && example ? "good" : ignores || example ? "partial" : "none",
    detail:
      [ignores ? msg(".gitignore lists .env") : null, example ? msg(".env.example present") : null]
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
    label: msg("Secret-prone files committed"),
    what: msg(
      "Files whose names often hold secrets (.env, private keys, credentials, Terraform state). Names only: Omnivarus never opens them.",
    ),
    state: input.paths === null ? "na" : total > 0 ? "review" : "good",
    detail:
      input.paths === null
        ? msg("Couldn't read the file list")
        : total > 0
          ? riskyKinds.map((k) => `${k.count} ${k.kind}`).join(" · ")
          : input.truncated
            ? msg("None in the part of the file list GitHub returned")
            : msg("None outside tests and examples"),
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
