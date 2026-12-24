import { describe, expect, it } from "vitest";

import { contractCandidates, contractSafety } from "@/lib/contractsec";

const run = (paths: string[], workflows: string[] = []) =>
  contractSafety({ paths, truncated: false, candidates: contractCandidates(paths), workflows });
const state = (r: ReturnType<typeof run>, id: string) => r.checks.find((c) => c.id === id)?.state;

describe("smart contract project hygiene", () => {
  it("counts contracts but not dependencies, tests or build output", () => {
    const c = contractCandidates([
      "src/Vault.sol",
      "src/Token.sol",
      "lib/openzeppelin-contracts/contracts/ERC20.sol",
      "node_modules/@openzeppelin/contracts/token/ERC20.sol",
      "test/Vault.t.sol",
      "out/Vault.sol/Vault.json",
      "foundry.toml",
    ]);
    expect(c.contracts).toBe(2);
    expect(c.frameworks).toBe(1);
    expect(c.tests).toBe(1);
  });

  it("finds tests, analyzers in CI, audit files and wallet keys", () => {
    const r = run(
      [
        "contracts/Pool.sol",
        "hardhat.config.ts",
        "test/pool.test.ts",
        "audits/2026-firm.pdf",
        "keystore/UTC--2026-01-01T00-00-00.0Z--abc",
        "docs/mnemonic.md",
        ".github/workflows/ci.yml",
      ],
      ["jobs:\n  sec:\n    steps:\n      - uses: crytic/slither-action@v0.4.0\n"],
    );
    expect(r.applies).toBe(true);
    expect(state(r, "tests")).toBe("good");
    expect(state(r, "analysis")).toBe("good");
    expect(state(r, "audit-files")).toBe("partial");
    expect(state(r, "wallet-keys")).toBe("review");
    expect(r.checks.find((c) => c.id === "wallet-keys")?.detail).toBeTruthy();
  });

  it("treats key files in test folders as likely throwaway", () => {
    const r = run(["programs/x/src/lib.rs", "Anchor.toml", "tests/keypairs/deployer-keypair.json"]);
    expect(state(r, "wallet-keys")).toBe("partial");
  });

  it("doesn't count frontend tests without a contract framework", () => {
    expect(contractCandidates(["src/Vault.sol", "test/app.test.ts"]).tests).toBe(0);
  });

  it("doesn't apply without contracts and never calls anything safe", () => {
    const r = run(["src/main.rs", "Cargo.toml"]);
    expect(r.applies).toBe(false);
    expect(r.checks.every((c) => c.state === "na")).toBe(true);
    const words = run(["src/A.sol"])
      .checks.map((c) => `${c.word} ${c.detail}`)
      .join(" ");
    expect(words).not.toMatch(/\bsafe\b|audited/i);
  });
});
