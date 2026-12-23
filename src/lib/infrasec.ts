// Container and infrastructure safety: Dockerfiles, Compose files, Kubernetes manifests and Terraform.
// Part of the supply-chain chapter of the technology-watch plan, after dependency safety.
// Client-safe pure rules over public files read live when a dossier opens and never stored. Text
// patterns only: nothing is built, run, planned or applied. Nothing here feeds any score or flag.
// Counts only on public pages: file paths, line contents and values are never returned.
// "Not seen" means Omnivarus did not see it in what it reads; it never means the setup is safe.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

import type { CheckState } from "./buildsec";

export type InfraKind = "docker" | "compose" | "k8s" | "terraform";
export type InfraFile = { path: string; kind: InfraKind; text: string };

export type InfraCheck = {
  id: "base" | "user" | "build" | "privileges" | "exposure" | "encryption" | "secrets";
  label: string;
  what: string;
  state: CheckState;
  word: string;
  detail: string;
};

// ---- finding the files ----------------------------------------------------------------------------

/** Tests, examples, vendored code and dependency folders: left out, they are often unsafe on purpose. */
export const SKIP_PATH =
  /(?:^|\/)(?:tests?|__tests__|testdata|test-data|fixtures?|examples?|samples?|demo|vendor|third[_-]party|node_modules|\.terraform)(?:\/|$)/i;

const DOCKER = /(?:^|\/)(?:Dockerfile|Containerfile)(?:\.[\w.-]+)?$|\.dockerfile$/i;
const COMPOSE = /(?:^|\/)(?:docker-)?compose(?:\.[\w-]+)?\.ya?ml$/i;
const TERRAFORM = /\.tf$/i;
/** YAML that may be a Kubernetes manifest or Helm template; only kept if it declares a workload kind. */
const K8S_CANDIDATE =
  /(?:^|\/)(?:k8s|kube|kubernetes|manifests?|deploy(?:ment)?s?|helm|charts?|templates|kustomize|overlays|base)\/.*\.ya?ml$/i;

export const LIMITS = { docker: 15, compose: 10, terraform: 40, k8s: 25 } as const;

export type Candidates = Record<InfraKind, string[]> & { seen: Record<InfraKind, number> };

/** Infra files by kind from the repo's file list, outside tests and examples, capped per kind. */
export function infraCandidates(paths: string[]): Candidates {
  const out: Record<InfraKind, string[]> = { docker: [], compose: [], terraform: [], k8s: [] };
  for (const p of paths) {
    if (SKIP_PATH.test(p)) continue;
    if (DOCKER.test(p)) out.docker.push(p);
    else if (COMPOSE.test(p)) out.compose.push(p);
    else if (TERRAFORM.test(p)) out.terraform.push(p);
    else if (K8S_CANDIDATE.test(p)) out.k8s.push(p);
  }
  const seen = {
    docker: out.docker.length,
    compose: out.compose.length,
    terraform: out.terraform.length,
    k8s: out.k8s.length,
  };
  return {
    docker: out.docker.slice(0, LIMITS.docker),
    compose: out.compose.slice(0, LIMITS.compose),
    terraform: out.terraform.slice(0, LIMITS.terraform),
    k8s: out.k8s.slice(0, LIMITS.k8s),
    seen,
  };
}

const WORKLOAD =
  /^\s*kind:\s*["']?(?:Pod|Deployment|StatefulSet|DaemonSet|ReplicaSet|Job|CronJob)\b/m;
export const isWorkloadManifest = (text: string) => WORKLOAD.test(text);

// ---- Dockerfiles ----------------------------------------------------------------------------------

/** Dockerfile instructions with continuation lines joined and comments dropped. */
export function dockerInstructions(text: string): { op: string; args: string }[] {
  const out: { op: string; args: string }[] = [];
  let buf = "";
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s+/, "");
    if (!buf && (line.startsWith("#") || !line)) continue;
    if (line.endsWith("\\")) {
      buf += line.slice(0, -1) + " ";
      continue;
    }
    buf += line;
    const m = /^([A-Za-z]+)\s+([\s\S]*)$/.exec(buf.trim());
    if (m) out.push({ op: m[1]!.toUpperCase(), args: m[2]!.trim() });
    buf = "";
  }
  return out;
}

export type BaseImage = "digest" | "tag" | "latest" | "variable";

/** Each external base image: pinned by digest, by tag, floating (latest or no tag), or set by a variable. */
export function baseImages(text: string): BaseImage[] {
  const stages = new Set<string>();
  const out: BaseImage[] = [];
  for (const { op, args } of dockerInstructions(text)) {
    if (op !== "FROM") continue;
    const parts = args.split(/\s+/).filter((a) => !a.startsWith("--"));
    const image = parts[0] ?? "";
    const alias = /^as$/i.test(parts[1] ?? "") ? parts[2] : undefined;
    if (image && image.toLowerCase() !== "scratch" && !stages.has(image.toLowerCase())) {
      if (/@sha256:[0-9a-f]{64}/i.test(image)) out.push("digest");
      else if (image.includes("$")) out.push("variable");
      else {
        const last = image.split("/").pop() ?? "";
        const tag = last.includes(":") ? last.split(":").pop()! : "";
        out.push(!tag || tag.toLowerCase() === "latest" ? "latest" : "tag");
      }
    }
    if (alias) stages.add(alias.toLowerCase());
  }
  return out;
}

/** The user the final stage runs as: "root", "non-root", or null when no USER is set (Docker's default is root). */
export function finalUser(text: string): "root" | "non-root" | null {
  let user: string | null = null;
  for (const { op, args } of dockerInstructions(text)) {
    if (op === "FROM") user = null;
    else if (op === "USER") user = args.split(/\s+/)[0] ?? "";
  }
  if (user === null) return null;
  const name = user.split(":")[0]!.toLowerCase();
  return name === "root" || name === "0" ? "root" : "non-root";
}

const SECRET_NAME =
  /(?:^|_)(?:PASSWORD|PASSWD|SECRET|TOKEN|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY|SECRET_?KEY|AUTH_?TOKEN)(?:_|$)/i;
/** Names that hold where a secret lives or how it's configured, not the secret itself. */
const NOT_A_SECRET =
  /_(?:ARN|ID|NAME|LENGTH|VERSION|WO_VERSION|TTL|PATH|DIR|FILE|URL|URI|ENDPOINT|HOST|PORT|ENABLED|TYPE|HEADER|EXPIRY|EXPIRES|LIFETIME|ALGORITHM|ISSUER|AUDIENCE|CACHE)$/i;
export const secretName = (k: string) => SECRET_NAME.test(k) && !NOT_A_SECRET.test(k);

/** A literal that looks like a real value, not a variable, placeholder or empty string. */
function literal(v: string): boolean {
  const s = v.trim().replace(/^["']|["']$/g, "");
  if (s.length < 4 || s.includes("$") || s.includes("{{")) return false;
  return !/^(?:changeme|change[-_]me|example|placeholder|dummy|test|xxx+|none|null|false|true|your[-_].*|<.*>|\*+)$/i.test(
    s,
  );
}

export type DockerRisk = "pipe" | "remote-add" | "world-writable" | "secret";

/** Risky build steps and secrets written into ENV or ARG lines. */
export function dockerRisks(text: string): DockerRisk[] {
  const out: DockerRisk[] = [];
  for (const { op, args } of dockerInstructions(text)) {
    if (op === "RUN") {
      if (/\b(?:curl|wget)\b[^|;&]*\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b/i.test(args)) out.push("pipe");
      if (/\bchmod\s+(?:-R\s+)?0?777\b/.test(args)) out.push("world-writable");
    } else if (op === "ADD") {
      if (/https?:\/\//i.test(args) && !/--checksum=/i.test(args)) out.push("remote-add");
    } else if (op === "ENV" || op === "ARG") {
      // ENV KEY=value KEY2="v", ENV KEY value, ARG KEY=default
      const pairs = /=/.test(args)
        ? [...args.matchAll(/([A-Za-z_][\w]*)=("[^"]*"|'[^']*'|\S+)/g)].map((m) => [m[1]!, m[2]!])
        : [[args.split(/\s+/)[0] ?? "", args.split(/\s+/).slice(1).join(" ")]];
      for (const [k, v] of pairs) if (secretName(k!) && literal(v!)) out.push("secret");
    }
  }
  return out;
}

// ---- Compose and Kubernetes -----------------------------------------------------------------------

export type PrivRisk =
  "privileged" | "host-namespace" | "docker-socket" | "escalation" | "all-caps";

export function privilegeRisks(text: string, kind: "compose" | "k8s"): PrivRisk[] {
  const out: PrivRisk[] = [];
  const count = (re: RegExp, what: PrivRisk) => {
    for (const _ of text.matchAll(re)) out.push(what);
  };
  count(/^\s*-?\s*privileged:\s*["']?true\b/gim, "privileged");
  count(/^.*\/var\/run\/docker\.sock.*$/gm, "docker-socket");
  if (kind === "compose") {
    count(/^\s*(?:network_mode|pid|ipc):\s*["']?host\b/gim, "host-namespace");
    count(/^\s*-\s*["']?(?:ALL|SYS_ADMIN)["']?\s*$/gm, "all-caps");
  } else {
    count(/^\s*(?:hostNetwork|hostPID|hostIPC):\s*["']?true\b/gim, "host-namespace");
    count(/^\s*allowPrivilegeEscalation:\s*["']?true\b/gim, "escalation");
    count(/^\s*add:\s*\[[^\]]*\b(?:ALL|SYS_ADMIN)\b/gm, "all-caps");
  }
  return out;
}

// ---- Terraform ------------------------------------------------------------------------------------

/** Top-level and nested HCL blocks as { header, body }, found by brace matching (strings respected). */
export function hclBlocks(text: string): { header: string; body: string }[] {
  const src = text.replace(/^\s*(?:#|\/\/).*$/gm, "");
  const out: { header: string; body: string }[] = [];
  const open: { header: string; start: number }[] = [];
  let inStr = false;
  let lineStart = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (c === "\n") lineStart = i + 1;
    if (c === '"' && src[i - 1] !== "\\") inStr = !inStr;
    if (inStr) continue;
    if (c === "{") open.push({ header: src.slice(lineStart, i).trim(), start: i + 1 });
    else if (c === "}") {
      const b = open.pop();
      if (b) out.push({ header: b.header, body: src.slice(b.start, i) });
    }
  }
  return out;
}

const ANYWHERE = /"(?:0\.0\.0\.0\/0|::\/0)"/;

export type TfRisk = "open-ingress" | "public-db" | "public-bucket" | "unencrypted" | "secret";

export function terraformRisks(text: string): TfRisk[] {
  const out: TfRisk[] = [];
  for (const { header, body } of hclBlocks(text)) {
    const h = header.replace(/\s+/g, " ");
    // AWS: an ingress block, an ingress rule resource, or a rule of type "ingress", open to anywhere.
    const awsIngress =
      /^ingress\b/.test(h) ||
      /^resource "aws_vpc_security_group_ingress_rule"/.test(h) ||
      (/^resource "aws_security_group_rule"/.test(h) && /type\s*=\s*"ingress"/.test(body));
    if (
      awsIngress &&
      /cidr_(?:ipv6_)?blocks?\s*=|cidr_ipv[46]\s*=/.test(body) &&
      ANYWHERE.test(body)
    )
      out.push("open-ingress");
    // GCP firewall (ingress unless direction says EGRESS).
    if (
      /^resource "google_compute_firewall"/.test(h) &&
      !/direction\s*=\s*"EGRESS"/i.test(body) &&
      /source_ranges\s*=\s*\[[^\]]*"0\.0\.0\.0\/0"/.test(body)
    )
      out.push("open-ingress");
    // Azure: an inbound allow rule from anywhere.
    if (
      /^(?:security_rule|resource "azurerm_network_security_rule")/.test(h) &&
      /direction\s*=\s*"Inbound"/i.test(body) &&
      /access\s*=\s*"Allow"/i.test(body) &&
      /source_address_prefix\s*=\s*"(?:\*|0\.0\.0\.0\/0|Internet|Any)"/i.test(body)
    )
      out.push("open-ingress");
  }
  const count = (re: RegExp, what: TfRisk) => {
    for (const _ of text.matchAll(re)) out.push(what);
  };
  count(/(?:^|\{)\s*publicly_accessible\s*=\s*true\b/gm, "public-db");
  count(/(?:^|\{)\s*acl\s*=\s*"public-read(?:-write)?"/gm, "public-bucket");
  count(
    /(?:^|\{)\s*(?:block_public_acls|block_public_policy|ignore_public_acls|restrict_public_buckets)\s*=\s*false\b/gm,
    "public-bucket",
  );
  count(/"all(?:Users|AuthenticatedUsers)"/g, "public-bucket");
  count(
    /(?:^|\{)\s*(?:encrypted|storage_encrypted|encryption_enabled|enable_encryption)\s*=\s*false\b/gm,
    "unencrypted",
  );
  // One count per line: a secret-named setting with a literal value, or an AWS access key ID anywhere.
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(?:#|\/\/)/.test(line)) continue;
    const m = /(?:^|\{)\s*([a-z0-9_]+)\s*=\s*"([^"]*)"/i.exec(line);
    const named = m && literal(m[2]!) && secretName(m[1]!);
    if (named || /"AKIA[0-9A-Z]{16}"/.test(line)) out.push("secret");
  }
  return out;
}

// ---- the panel ------------------------------------------------------------------------------------

export type InfraInput = {
  /** null when the file list couldn't be read. */
  paths: string[] | null;
  truncated: boolean;
  files: InfraFile[];
  seen: Record<InfraKind, number>;
};

export type InfraSafety = {
  checked: boolean;
  truncated: boolean;
  /** Files read, by kind (Kubernetes counts only manifests that declare a workload). */
  read: Record<InfraKind, number>;
  /** Files of each kind in the repo outside tests and examples, before the per-kind cap. */
  seen: Record<InfraKind, number>;
  checks: InfraCheck[];
};

const WORD = {
  good: msg("Not seen"),
  review: msg("Pattern to review"),
  partial: msg("Partly"),
  pinned: msg("Pinned"),
  none: msg("Not checked"),
  na: msg("Doesn't apply"),
};

function tallyText(items: string[], names: Record<string, string>): string {
  const c = new Map<string, number>();
  for (const i of items) c.set(i, (c.get(i) ?? 0) + 1);
  return [...c].map(([k, n]) => `${names[k] ?? k}: ${n}`).join(" · ");
}

export function infraSafety(input: InfraInput): InfraSafety {
  const by = (k: InfraKind) => input.files.filter((f) => f.kind === k);
  const docker = by("docker");
  const runtime = [...by("compose"), ...by("k8s")];
  const tf = by("terraform");
  const read = {
    docker: docker.length,
    compose: by("compose").length,
    k8s: by("k8s").length,
    terraform: tf.length,
  };
  const unread = input.paths === null;
  const checks: InfraCheck[] = [];
  const na = (detail: string) => ({ state: "na" as const, word: WORD.na, detail });
  const notRead = {
    state: "none" as const,
    word: WORD.none,
    detail: msg("Couldn't read the file list"),
  };
  const noDocker = msg("No Dockerfile outside tests and examples.");

  // 1. Base images
  const bases = docker.flatMap((f) => baseImages(f.text));
  const floating = bases.filter((b) => b === "latest").length;
  const digest = bases.filter((b) => b === "digest").length;
  checks.push({
    id: "base",
    label: msg("Base images pinned"),
    what: msg(
      "FROM lines pinned to an exact image digest (@sha256:…) can't change under you. A tag can be moved; latest or no tag changes whenever the image is rebuilt.",
    ),
    ...(unread
      ? notRead
      : docker.length === 0
        ? na(noDocker)
        : bases.length === 0
          ? na(msg("Only scratch or earlier build stages as bases."))
          : {
              state: floating > 0 ? "review" : digest === bases.length ? "good" : "partial",
              word:
                floating > 0 ? WORD.review : digest === bases.length ? WORD.pinned : WORD.partial,
              detail: interpolate(
                msg(
                  "Pinned by digest: {digest} of {n} base images · on latest or no tag: {floating}",
                ),
                {
                  digest,
                  n: bases.length,
                  floating,
                },
              ),
            }),
  });

  // 2. Non-root user
  const users = docker.map((f) => finalUser(f.text));
  const nonRoot = users.filter((u) => u === "non-root").length;
  checks.push({
    id: "user",
    label: msg("Runs as a non-root user"),
    what: msg(
      "The final stage sets USER to someone other than root. Without it the container runs as root, so a break-in starts with full rights inside it.",
    ),
    ...(unread
      ? notRead
      : docker.length === 0
        ? na(noDocker)
        : {
            state: nonRoot === users.length ? "good" : nonRoot > 0 ? "partial" : "review",
            word: nonRoot === users.length ? msg("Yes") : nonRoot > 0 ? WORD.partial : WORD.review,
            detail: interpolate(msg("Switch to a non-root user: {n} of {total} Dockerfiles"), {
              n: nonRoot,
              total: users.length,
            }),
          }),
  });

  // 3. Risky build steps
  const risks = docker.flatMap((f) => dockerRisks(f.text));
  const buildRisks = risks.filter((r) => r !== "secret");
  checks.push({
    id: "build",
    label: msg("Risky build steps"),
    what: msg(
      "A download piped straight into a shell, a remote file added without a checksum, or files made writable by everyone (chmod 777).",
    ),
    ...(unread
      ? notRead
      : docker.length === 0
        ? na(noDocker)
        : buildRisks.length > 0
          ? {
              state: "review",
              word: WORD.review,
              detail: tallyText(buildRisks, {
                pipe: msg("downloads piped into a shell"),
                "remote-add": msg("remote ADDs without a checksum"),
                "world-writable": "chmod 777",
              }),
            }
          : {
              state: "good",
              word: WORD.good,
              detail: interpolate(msg("Dockerfiles read: {n}"), { n: docker.length }),
            }),
  });

  // 4. Container privileges
  const priv = [
    ...by("compose").flatMap((f) => privilegeRisks(f.text, "compose")),
    ...by("k8s").flatMap((f) => privilegeRisks(f.text, "k8s")),
  ];
  checks.push({
    id: "privileges",
    label: msg("Container privileges"),
    what: msg(
      "Compose files and Kubernetes manifests that run containers privileged, share the host's network or processes, mount the Docker socket, allow privilege escalation or add all capabilities.",
    ),
    ...(unread
      ? notRead
      : runtime.length === 0
        ? na(msg("No Compose file or Kubernetes workload outside tests and examples."))
        : priv.length > 0
          ? {
              state: "review",
              word: WORD.review,
              detail: tallyText(priv, {
                privileged: msg("privileged containers"),
                "host-namespace": msg("host network or processes shared"),
                "docker-socket": msg("Docker socket mounts"),
                escalation: msg("privilege escalation allowed"),
                "all-caps": msg("all or admin capabilities added"),
              }),
            }
          : {
              state: "good",
              word: WORD.good,
              detail: interpolate(
                msg("Read: {compose} Compose files and {k8s} Kubernetes workloads"),
                {
                  compose: read.compose,
                  k8s: read.k8s,
                },
              ),
            }),
  });

  // 5-6. Terraform
  const tfr = tf.flatMap((f) => terraformRisks(f.text));
  const noTf = msg("No Terraform outside tests and examples.");
  const exposure = tfr.filter(
    (r) => r === "open-ingress" || r === "public-db" || r === "public-bucket",
  );
  checks.push({
    id: "exposure",
    label: msg("Open to the internet"),
    what: msg(
      "Terraform that lets anyone in: firewall rules open to 0.0.0.0/0, databases marked publicly accessible, or storage buckets made public.",
    ),
    ...(unread
      ? notRead
      : tf.length === 0
        ? na(noTf)
        : exposure.length > 0
          ? {
              state: "review",
              word: WORD.review,
              detail: tallyText(exposure, {
                "open-ingress": msg("inbound rules open to anywhere"),
                "public-db": msg("public databases"),
                "public-bucket": msg("public storage settings"),
              }),
            }
          : {
              state: "good",
              word: WORD.good,
              detail: interpolate(msg("Terraform files read: {n}"), { n: tf.length }),
            }),
  });
  const unenc = tfr.filter((r) => r === "unencrypted").length;
  checks.push({
    id: "encryption",
    label: msg("Encryption switched off"),
    what: msg("Terraform that sets encryption to false on disks, databases or storage."),
    ...(unread
      ? notRead
      : tf.length === 0
        ? na(noTf)
        : unenc > 0
          ? {
              state: "review",
              word: WORD.review,
              detail: interpolate(msg("Settings that turn encryption off: {n}"), { n: unenc }),
            }
          : {
              state: "good",
              word: WORD.good,
              detail: interpolate(msg("Terraform files read: {n}"), { n: tf.length }),
            }),
  });

  // 7. Secrets written in
  const secrets =
    risks.filter((r) => r === "secret").length + tfr.filter((r) => r === "secret").length;
  checks.push({
    id: "secrets",
    label: msg("Secrets written into infra files"),
    what: msg(
      "A password, token or key typed straight into a Dockerfile ENV or ARG line or a Terraform setting, instead of read from a variable or secret store.",
    ),
    ...(unread
      ? notRead
      : docker.length + tf.length === 0
        ? na(msg("No Dockerfile or Terraform outside tests and examples."))
        : secrets > 0
          ? {
              state: "review",
              word: WORD.review,
              detail: interpolate(msg("Values that look like real secrets: {n}"), { n: secrets }),
            }
          : {
              state: "good",
              word: WORD.good,
              detail: interpolate(msg("Dockerfile and Terraform files read: {n}"), {
                n: docker.length + tf.length,
              }),
            }),
  });

  return { checked: !unread, truncated: input.truncated, read, seen: input.seen, checks };
}
