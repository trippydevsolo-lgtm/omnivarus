import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { passkeyEvidence, PASSKEY_STEPS } from "@/lib/passkeys";

const base = { purls: [] as string[], readme: "", topics: [] as string[] };
const level = (r: ReturnType<typeof passkeyEvidence>, id: string) =>
  r.methods.find((m) => m.id === id)?.level;

describe("identity and passkeys evidence", () => {
  it("Mentioned: README prose or topics name passkeys or WebAuthn", () => {
    const readme = passkeyEvidence({ ...base, readme: "Sign in with a passkey or a YubiKey." });
    expect(readme.level).toBe("mentioned");
    expect(level(readme, "passkeys")).toBe("mentioned");
    expect(level(readme, "keys")).toBe("mentioned");
    const topic = passkeyEvidence({ ...base, topics: ["WebAuthn", "go"] });
    expect(topic.level).toBe("mentioned");
  });

  it("does not read code blocks as a claim", () => {
    const r = passkeyEvidence({ ...base, readme: "Install:\n```\nnpm i webauthn passkey\n```\n" });
    expect(r.level).toBe("none");
  });

  it("Implemented: a known passkey or WebAuthn dependency", () => {
    const r = passkeyEvidence({
      ...base,
      purls: [
        "pkg:npm/%40simplewebauthn/server@13.0.0",
        "pkg:maven/com.yubico/webauthn-server-core@2.5.0",
      ],
    });
    expect(r.level).toBe("implemented");
    expect(r.implemented).toBe(true);
    expect(r.mentioned).toBe(true);
    expect(level(r, "passkeys")).toBe("implemented");
    expect(level(r, "keys")).toBe("none");
    const go = passkeyEvidence({
      ...base,
      purls: ["pkg:golang/github.com/go-webauthn/webauthn@v0.11.2"],
    });
    expect(go.level).toBe("implemented");
  });

  it("an unrelated dependency is not evidence", () => {
    const r = passkeyEvidence({ ...base, purls: ["pkg:npm/passport@0.7.0", "pkg:npm/bcrypt@5"] });
    expect(r.level).toBe("none");
    expect(r.depsAvailable).toBe(true);
    expect(passkeyEvidence({ ...base, purls: null }).depsAvailable).toBe(false);
  });

  it("Verified and Adopted are never reached", () => {
    const r = passkeyEvidence({
      purls: ["pkg:pypi/webauthn@2.0.0"],
      readme: "FIDO2 certified, phishing-resistant, used by millions.",
      topics: ["passkeys"],
    });
    expect(r.verified).toBe(false);
    expect(r.adopted).toBeNull();
    expect(PASSKEY_STEPS.map((s) => s.label)).toEqual([
      "Mentioned",
      "Implemented",
      "Verified",
      "Adopted",
    ]);
  });

  it("is never stored and never feeds a score", () => {
    const lib = (f: string) => readFileSync(join(process.cwd(), "src/lib", f), "utf8");
    expect(lib("passkeys.server.ts")).not.toMatch(/supabase|publicDb|\.from\(/);
    for (const f of ["early.ts", "early.server.ts", "signals.ts", "pq.ts", "evidence.ts"]) {
      expect(lib(f)).not.toMatch(/passkeys/);
    }
  });
});
