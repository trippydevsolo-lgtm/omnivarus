import { describe, expect, it } from "vitest";

import {
  baseImages,
  dockerRisks,
  finalUser,
  infraCandidates,
  infraSafety,
  isWorkloadManifest,
  privilegeRisks,
  terraformRisks,
  type InfraFile,
} from "@/lib/infrasec";

const empty = { docker: 0, compose: 0, k8s: 0, terraform: 0 };

describe("infra file discovery", () => {
  it("finds infra files by kind and leaves tests, examples and vendored code out", () => {
    const c = infraCandidates([
      "Dockerfile",
      "docker/Dockerfile.prod",
      "web.dockerfile",
      "examples/Dockerfile",
      "docker-compose.yml",
      "compose.dev.yaml",
      "infra/main.tf",
      "vendor/mod/x.tf",
      ".terraform/modules/a.tf",
      "deploy/app.yaml",
      "charts/app/templates/deployment.yaml",
      "src/config.yaml",
      "test/fixtures/Dockerfile",
    ]);
    expect(c.docker).toEqual(["Dockerfile", "docker/Dockerfile.prod", "web.dockerfile"]);
    expect(c.compose).toEqual(["docker-compose.yml", "compose.dev.yaml"]);
    expect(c.terraform).toEqual(["infra/main.tf"]);
    expect(c.k8s).toEqual(["deploy/app.yaml", "charts/app/templates/deployment.yaml"]);
  });
  it("keeps only manifests that declare a workload", () => {
    expect(isWorkloadManifest("apiVersion: apps/v1\nkind: Deployment\n")).toBe(true);
    expect(isWorkloadManifest("apiVersion: v1\nkind: ConfigMap\n")).toBe(false);
  });
});

describe("Dockerfiles", () => {
  const df = `# build
FROM node:20-alpine AS build
RUN npm ci
FROM build AS test
FROM gcr.io/distroless/nodejs20@sha256:${"a".repeat(64)}
FROM ubuntu
FROM \${BASE}
FROM scratch
USER 1000`;
  it("classifies base images and skips stages and scratch", () => {
    expect(baseImages(df)).toEqual(["tag", "digest", "latest", "variable"]);
    expect(baseImages("FROM localhost:5000/app")).toEqual(["latest"]);
    expect(baseImages("FROM --platform=$BUILDPLATFORM golang:1.22 AS b")).toEqual(["tag"]);
  });
  it("reads the final stage's user", () => {
    expect(finalUser(df)).toBe("non-root");
    expect(finalUser("FROM a:1\nUSER app\nFROM b:1")).toBeNull();
    expect(finalUser("FROM a:1\nUSER root:root")).toBe("root");
  });
  it("spots risky steps and literal secrets, not variables or placeholders", () => {
    const r = dockerRisks(`FROM a:1
RUN curl -fsSL https://x.sh/install \\
  | bash
RUN chmod -R 777 /app
ADD https://example.com/x.tgz /tmp/
ADD --checksum=sha256:abc https://example.com/y.tgz /tmp/
ENV API_KEY=sk_live_abcdef123456 NODE_ENV=production
ENV DB_PASSWORD=\${DB_PASSWORD}
ARG GITHUB_TOKEN
ENV SECRET_KEY changeme`);
    expect(r.sort()).toEqual(["pipe", "remote-add", "secret", "world-writable"]);
  });
});

describe("Compose and Kubernetes", () => {
  it("counts privilege patterns", () => {
    const compose = `services:
  app:
    privileged: true
    network_mode: host
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    cap_add:
      - SYS_ADMIN`;
    expect(privilegeRisks(compose, "compose").sort()).toEqual(
      ["all-caps", "docker-socket", "host-namespace", "privileged"].sort(),
    );
    const k8s = `kind: Deployment
spec:
  template:
    spec:
      hostNetwork: true
      containers:
        - securityContext:
            allowPrivilegeEscalation: true
            privileged: false`;
    expect(privilegeRisks(k8s, "k8s").sort()).toEqual(["escalation", "host-namespace"]);
  });
});

describe("Terraform", () => {
  it("finds open ingress but not open egress", () => {
    const tf = `resource "aws_security_group" "web" {
  ingress {
    from_port   = 22
    cidr_blocks = ["0.0.0.0/0"]
  }
  egress {
    cidr_blocks = ["0.0.0.0/0"]
  }
}
resource "aws_security_group_rule" "out" {
  type        = "egress"
  cidr_blocks = ["0.0.0.0/0"]
}
resource "aws_vpc_security_group_ingress_rule" "in" {
  cidr_ipv4 = "0.0.0.0/0"
}
resource "google_compute_firewall" "fw" {
  source_ranges = ["0.0.0.0/0"]
}
resource "google_compute_firewall" "out" {
  direction     = "EGRESS"
  source_ranges = ["0.0.0.0/0"]
}`;
    expect(terraformRisks(tf)).toEqual(["open-ingress", "open-ingress", "open-ingress"]);
  });
  it("finds public storage, public databases, encryption off and literal secrets", () => {
    const tf = `resource "aws_db_instance" "db" {
  publicly_accessible = true
  storage_encrypted   = false
  password            = "hunter2hunter2"
  password_length     = "16"
}
resource "aws_s3_bucket_acl" "a" { acl = "public-read" }
resource "aws_ebs_volume" "v" {
  encrypted = false
}
resource "google_storage_bucket_iam_member" "m" {
  member = "allUsers"
}
variable "db_password" { default = "" }
locals { token = var.token }
provider "aws" { access_key = "AKIAABCDEFGHIJKLMNOP" }
locals { k = "AKIAQRSTUVWXYZ234567" }
# password = "commented-out"`;
    const r = terraformRisks(tf).sort();
    expect(r).toEqual(
      [
        "public-bucket",
        "public-bucket",
        "public-db",
        "secret",
        "secret",
        "secret",
        "unencrypted",
        "unencrypted",
      ].sort(),
    );
  });
});

describe("panel", () => {
  it("says doesn't apply for repos with no infra files", () => {
    const s = infraSafety({ paths: ["README.md"], truncated: false, files: [], seen: empty });
    expect(s.checks.map((c) => c.state)).toEqual(["na", "na", "na", "na", "na", "na", "na"]);
  });
  it("says not checked when the file list couldn't be read", () => {
    const s = infraSafety({ paths: null, truncated: false, files: [], seen: empty });
    expect(s.checked).toBe(false);
    expect(new Set(s.checks.map((c) => c.state))).toEqual(new Set(["none"]));
  });
  it("counts without naming files or values", () => {
    const files: InfraFile[] = [
      {
        path: "secret/place/Dockerfile",
        kind: "docker",
        text: "FROM node:20\nENV API_TOKEN=abcd1234efgh",
      },
      {
        path: "infra/main.tf",
        kind: "terraform",
        text: 'resource "x" "y" {\n encrypted = false\n}',
      },
    ];
    const s = infraSafety({
      paths: files.map((f) => f.path),
      truncated: false,
      files,
      seen: { ...empty, docker: 1, terraform: 1 },
    });
    const by = Object.fromEntries(s.checks.map((c) => [c.id, c]));
    expect(by["base"]!.state).toBe("partial");
    expect(by["user"]!.state).toBe("review");
    expect(by["build"]!.state).toBe("good");
    expect(by["privileges"]!.state).toBe("na");
    expect(by["exposure"]!.state).toBe("good");
    expect(by["encryption"]!.state).toBe("review");
    expect(by["secrets"]!.state).toBe("review");
    const text = JSON.stringify(s);
    expect(text).not.toContain("secret/place");
    expect(text).not.toContain("abcd1234efgh");
    expect(text).not.toContain("API_TOKEN");
  });
});

describe("secret names", () => {
  it("ignores names that only contain a secret word or say where it lives", () => {
    expect(
      dockerRisks(
        "ENV TIKTOKEN_CACHE_DIR=/app/.cache\nENV TOKEN_FILE=/run/secrets/t\nENV SECRET_KEY_BASE=abcd1234abcd",
      ),
    ).toEqual(["secret"]);
    expect(
      terraformRisks(
        'x = {\n  token_url = "https://example.com/oauth"\n  db_password = "s3cr3tpass"\n}',
      ),
    ).toEqual(["secret"]);
  });
});
