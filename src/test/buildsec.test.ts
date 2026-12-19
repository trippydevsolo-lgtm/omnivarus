import { describe, expect, it } from "vitest";

import {
  actionRefs,
  buildIntegrity,
  isPinned,
  secretsHygiene,
  stateWord,
  topPermissions,
  untrustedInRun,
} from "@/lib/buildsec";

const SHA = "a".repeat(40);
const wf = (text: string, path = ".github/workflows/ci.yml") => ({ path, text });
const check = (r: { checks: { id: string; state: string }[] }, id: string) =>
  r.checks.find((c) => c.id === id)?.state;
const build = (texts: string[], releaseAssets: string[] | null = null) =>
  buildIntegrity({
    workflows: texts.map((t) => wf(t)),
    workflowCount: texts.length,
    releaseAssets,
  });

describe("CI/CD and build integrity", () => {
  it("reads top-level permissions", () => {
    expect(topPermissions("on: push\njobs:\n  a:\n    runs-on: x\n")).toBe("missing");
    expect(topPermissions("permissions: read-all\n")).toBe("readonly");
    expect(topPermissions("permissions: write-all\n")).toBe("write-all");
    expect(topPermissions("permissions:\n  contents: read\n  id-token: write\njobs:\n")).toBe(
      "readonly",
    );
    expect(topPermissions("permissions:\n  contents: write\njobs:\n")).toBe("write");
  });

  it("counts job-level permissions on every job as declared", () => {
    const t =
      "on: push\njobs:\n  a:\n    permissions:\n      contents: read\n  b:\n    permissions: {}\n";
    expect(check(build([t]), "permissions")).toBe("good");
    const half =
      "on: push\njobs:\n  a:\n    permissions:\n      contents: read\n  b:\n    runs-on: x\n";
    expect(check(build([half]), "permissions")).toBe("none");
  });

  it("flags write-all for review", () => {
    expect(check(build(["permissions: write-all\n"]), "permissions")).toBe("review");
  });

  it("judges pinning on third-party actions only", () => {
    expect(isPinned(`foo/bar@${SHA}`)).toBe(true);
    expect(isPinned("foo/bar@v4")).toBe(false);
    expect(actionRefs("    - uses: ./local\n    - uses: foo/bar@v1 # tag\n")).toEqual([
      "foo/bar@v1",
    ]);
    const mixed = `steps:\n  - uses: actions/checkout@v4\n  - uses: foo/bar@${SHA}\n  - uses: baz/qux@v2\n`;
    expect(check(build([mixed]), "pinned")).toBe("partial");
    expect(check(build(["  - uses: actions/checkout@v4\n"]), "pinned")).toBe("na");
  });

  it("flags pull_request_target only with a PR head checkout", () => {
    const safe =
      "on:\n  pull_request_target:\njobs:\n  a:\n    steps:\n      - uses: actions/labeler@v5\n";
    expect(check(build([safe]), "prt")).toBe("good");
    const risky = `${safe}      - uses: actions/checkout@v4\n        with:\n          ref: \${{ github.event.pull_request.head.sha }}\n`;
    expect(check(build([risky]), "prt")).toBe("review");
  });

  it("finds untrusted text inside run steps, not in with: or env:", () => {
    const t = [
      "      - run: echo ${{ github.event.issue.title }}",
      "      - run: |",
      "          echo hi",
      "          echo ${{ github.head_ref }}",
      "      - uses: x/y@v1",
      "        with:",
      "          title: ${{ github.event.pull_request.title }}",
    ].join("\n");
    expect(untrustedInRun(t)).toBe(2);
    expect(untrustedInRun("      - run: echo ${{ github.sha }}")).toBe(0);
  });

  it("finds signing and provenance from release files or workflow steps", () => {
    expect(check(build([], ["tool.tar.gz", "tool.tar.gz.sig"]), "provenance")).toBe("good");
    expect(check(build(["  - uses: actions/attest-build-provenance@v2\n"]), "provenance")).toBe(
      "good",
    );
    expect(check(build(["on: push\n"], ["tool.tar.gz"]), "provenance")).toBe("none");
  });

  it("tells short-lived cloud identity from stored keys", () => {
    const oidc =
      "  - uses: aws-actions/configure-aws-credentials@v4\n    with:\n      role-to-assume: arn:aws:iam::1:role/x\n";
    const keys = "    env:\n      AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}\n";
    expect(build([oidc]).cloud.state).toBe("good");
    expect(build([keys]).cloud.state).toBe("review");
    expect(build([oidc, keys]).cloud.state).toBe("partial");
    expect(build(["on: push\n"]).cloud.state).toBe("na");
  });

  it("says nothing applies without workflows", () => {
    const r = build([]);
    expect(r.hasWorkflows).toBe(false);
    expect(check(r, "permissions")).toBe("na");
  });
});

describe("Secrets hygiene", () => {
  const base = { paths: [], truncated: false, workflows: [], gitignore: null, precommit: null };

  it("counts secret-prone files by kind, outside tests and examples, never by path", () => {
    const r = secretsHygiene({
      ...base,
      paths: [
        ".env",
        "app/.env.production",
        "tests/.env",
        "examples/id_rsa",
        "deploy/id_ed25519",
        "id_ed25519.pub",
        ".env.example",
      ],
    });
    expect(r.riskyKinds).toEqual([
      { kind: "environment file (.env)", count: 2 },
      { kind: "private SSH key", count: 1 },
    ]);
    expect(check(r, "committed")).toBe("review");
    expect(JSON.stringify(r)).not.toContain("deploy/");
  });

  it("finds scanners in CI, pre-commit and config files", () => {
    expect(
      check(
        secretsHygiene({ ...base, workflows: [wf("- uses: gitleaks/gitleaks-action@v2")] }),
        "ci-scan",
      ),
    ).toBe("good");
    expect(
      check(
        secretsHygiene({ ...base, precommit: "- repo: https://github.com/Yelp/detect-secrets" }),
        "hook",
      ),
    ).toBe("good");
    expect(check(secretsHygiene({ ...base, paths: [".gitleaks.toml"] }), "hook")).toBe("good");
  });

  it("reads .env rules in .gitignore", () => {
    expect(check(secretsHygiene({ ...base, gitignore: "node_modules\n.env\n" }), "gitignore")).toBe(
      "partial",
    );
    expect(
      check(
        secretsHygiene({ ...base, gitignore: ".env*\n", paths: [".env.example"] }),
        "gitignore",
      ),
    ).toBe("good");
    expect(check(secretsHygiene({ ...base, gitignore: "dist\n" }), "gitignore")).toBe("none");
  });

  it("does not apply the committed-file check when the list couldn't be read", () => {
    expect(check(secretsHygiene({ ...base, paths: null }), "committed")).toBe("na");
  });

  it("words absence as no evidence and clean risk checks as not seen", () => {
    expect(stateWord({ state: "none" })).toBe("No evidence found");
    expect(stateWord({ state: "good", risk: true })).toBe("Not seen");
  });
});
