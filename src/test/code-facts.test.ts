import { describe, expect, it } from "vitest";

import {
  installCommand,
  isTestFile,
  launchScript,
  linksBack,
  packageGuesses,
  treeFacts,
} from "@/lib/code-facts";

describe("isTestFile", () => {
  it("finds tests beside the code and in nested folders", () => {
    expect(isTestFile("server/routes_test.go")).toBe(true);
    expect(isTestFile("packages/core/src/a.test.tsx")).toBe(true);
    expect(isTestFile("lib/foo/tests/test_api.py")).toBe(true);
    expect(isTestFile("crates/x/tests/it.rs")).toBe(true);
    expect(isTestFile("app/src/test/java/FooTest.java")).toBe(true);
    expect(isTestFile("spec/models/user_spec.rb")).toBe(true);
  });
  it("ignores vendored code, fixtures alone and look-alike names", () => {
    expect(isTestFile("node_modules/x/a.test.js")).toBe(false);
    expect(isTestFile("vendor/github.com/x/y_test.go")).toBe(false);
    expect(isTestFile("testdata/sample.json")).toBe(false);
    expect(isTestFile("src/contest.ts")).toBe(false);
    expect(isTestFile("src/Latest.java")).toBe(false);
  });
});

describe("treeFacts", () => {
  it("counts files, folders, tests and agent files", () => {
    const f = treeFacts(
      [
        "README.md",
        "AGENTS.md",
        ".github/copilot-instructions.md",
        ".devcontainer/devcontainer.json",
        "server/a.go",
        "server/a_test.go",
        "server/b_test.go",
        "cmd/main.go",
        "apps/web/AGENTS.md",
        "vendor/x/y.go",
      ],
      false,
    );
    expect(f.files).toBe(9);
    expect(f.tests).toEqual({ files: 2, where: "server" });
    expect(f.top[0]).toEqual({ dir: "server", files: 3 });
    expect(f.top.some((t) => t.dir === "vendor")).toBe(false);
    expect(f.agent.map((a) => a.label)).toEqual([
      "AGENTS.md",
      "Copilot instructions",
      "Dev container",
    ]);
    expect(f.nestedAgents).toBe(1);
  });
  it("reports no tests when none are there", () => {
    expect(treeFacts(["main.c", "Makefile"], false).tests).toEqual({ files: 0, where: null });
  });
});

describe("packageGuesses", () => {
  it("reads names from the root manifests and skips private packages", () => {
    const g = packageGuesses({
      packageJson: JSON.stringify({ name: "@scope/kit", bin: { kit: "x" } }),
      cargoToml: '[package]\nname = "fast"\nversion = "0.1.0"\n\n[dependencies]\nname = "nope"\n',
      pyproject: '[project]\nname = "pyfast"\n',
      setupPy: null,
      goMod: "module github.com/o/r\n\ngo 1.22\n",
      paths: ["src/main.rs"],
    });
    expect(g).toEqual([
      { registry: "npm", name: "@scope/kit", bin: true },
      { registry: "crates", name: "fast", bin: true },
      { registry: "pypi", name: "pyfast", bin: false },
      { registry: "go", name: "github.com/o/r", bin: false },
    ]);
    expect(
      packageGuesses({
        packageJson: '{"name":"app","private":true}',
        cargoToml: "[workspace]\nmembers = []\n",
        pyproject: null,
        setupPy: "setup(name='legacy')",
        goMod: null,
        paths: [],
      }),
    ).toEqual([{ registry: "pypi", name: "legacy", bin: false }]);
  });
  it("builds install commands", () => {
    expect(installCommand({ registry: "crates", name: "x", bin: false })).toBe("cargo add x");
    expect(installCommand({ registry: "npm", name: "x", bin: true })).toBe("npm install -g x");
  });
});

describe("linksBack", () => {
  it("accepts every form of a link to the same repo", () => {
    for (const u of [
      "git+https://github.com/Ollama/ollama.git",
      "https://github.com/ollama/ollama/tree/main/js",
      "git@github.com:ollama/ollama.git",
      "github.com/ollama/ollama/v2",
    ])
      expect(linksBack(u, "ollama/ollama")).toBe(true);
    expect(linksBack("https://github.com/ollama/ollama-js", "ollama/ollama")).toBe(false);
    expect(linksBack(null, "ollama/ollama")).toBe(false);
  });
});

it("launchScript keeps every line, cd included", () => {
  expect(launchScript("https://github.com/o/r.git", "r", "npm install", null)).toBe(
    "git clone https://github.com/o/r.git\ncd r\nnpm install",
  );
});
