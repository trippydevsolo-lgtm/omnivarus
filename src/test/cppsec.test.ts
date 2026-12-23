import { describe, expect, it } from "vitest";

import {
  codeqlCpp,
  cppCandidates,
  cppSafety,
  hardeningFlags,
  hasFuzzText,
  hasSanitizer,
  spread,
  stripComments,
  unsafeCalls,
  warningFlags,
  type CppFile,
} from "@/lib/cppsec";

const paths = [
  "CMakeLists.txt",
  "src/CMakeLists.txt",
  "src/a.c",
  "src/b.cpp",
  "src/c.cc",
  "src/a.h",
  "tests/t.c",
  "third_party/z/z.c",
  "fuzz/parse_fuzzer.cc",
  ".clang-tidy",
  ".github/workflows/ci.yml",
  "README.md",
];

describe("finding C and C++ files", () => {
  it("counts sources outside tests and vendored code, root build files first", () => {
    const c = cppCandidates(paths);
    expect(c.sources).toBe(4);
    expect(c.headers).toBe(1);
    expect(c.build).toEqual(["CMakeLists.txt", "src/CMakeLists.txt"]);
    expect(c.workflow).toEqual([".github/workflows/ci.yml"]);
    expect(c.fuzzPaths).toBe(1);
    expect(c.analyzerFiles).toBe(1);
  });
  it("spreads the sample across the tree", () => {
    const s = spread(
      Array.from({ length: 100 }, (_, i) => i),
      4,
    );
    expect(s).toEqual([0, 25, 50, 75]);
  });
});

describe("patterns", () => {
  it("reads sanitizers, fuzzing and CodeQL", () => {
    expect(hasSanitizer("add_compile_options(-fsanitize=address,undefined)")).toBe(true);
    expect(hasSanitizer("cmake -DENABLE_SANITIZERS=ON")).toBe(true);
    expect(hasSanitizer("plain build")).toBe(false);
    expect(hasFuzzText("uses: google/oss-fuzz/infra/cifuzz/actions/build_fuzzers@master")).toBe(
      true,
    );
    expect(
      codeqlCpp("- uses: github/codeql-action/init@v3\n  with:\n    languages: c-cpp, python"),
    ).toBe(true);
    expect(codeqlCpp("- uses: github/codeql-action/init@v3\n  with:\n    languages: python")).toBe(
      false,
    );
  });
  it("reads hardening and warnings", () => {
    expect(
      hardeningFlags(
        'set(CMAKE_C_FLAGS "-fstack-protector-strong -D_FORTIFY_SOURCE=2 -Wl,-z,relro,-z,now")',
      ).sort(),
    ).toEqual(["fortify", "relro", "stack-protector"]);
    expect(hardeningFlags("set(CMAKE_POSITION_INDEPENDENT_CODE ON)")).toEqual(["pie"]);
    expect(warningFlags("CFLAGS += -Wall -Wextra -Werror")).toEqual(["all", "extra", "error"]);
    expect(warningFlags("CFLAGS += -Wno-unused")).toEqual([]);
  });
  it("counts unchecked calls, skipping comments, strings and member or namespaced names", () => {
    const src = `
      // strcpy(a, b);
      /* sprintf(x, "y"); */
      const char *m = "use strcpy( carefully";
      strcpy(dst, src);
      strcat(dst, src);
      snprintf(b, n, "%s", s);
      obj.strcpy(a, b);
      my::sprintf(a);
      gets(buf);
    `;
    expect(unsafeCalls(src)).toEqual({ strcpy: 1, strcat: 1, gets: 1 });
    expect(stripComments('a // b\nc "d"')).toBe('a  \nc ""');
  });
});

const file = (path: string, kind: CppFile["kind"], text: string): CppFile => ({
  path,
  kind,
  text,
});

describe("the panel", () => {
  it("doesn't apply with fewer than 3 C or C++ sources", () => {
    const p = ["src/index.ts", "native/a.c"];
    const r = cppSafety({ paths: p, truncated: false, files: [], candidates: cppCandidates(p) });
    expect(r.applies).toBe(false);
    expect(r.checks.every((c) => c.state === "na")).toBe(true);
  });
  it("marks everything not checked when the file list is missing", () => {
    const r = cppSafety({ paths: null, truncated: false, files: [], candidates: null });
    expect(r.checked).toBe(false);
    expect(r.checks.every((c) => c.state === "none")).toBe(true);
  });
  it("shows evidence, partial hardening and a review for gets", () => {
    const c = cppCandidates(paths);
    const lines = Array.from({ length: 300 }, () => "x++;").join("\n");
    const r = cppSafety({
      paths,
      truncated: false,
      candidates: c,
      files: [
        file(
          "CMakeLists.txt",
          "build",
          "add_compile_options(-Wall -Wextra -fstack-protector-strong)",
        ),
        file(
          ".github/workflows/ci.yml",
          "workflow",
          "run: cmake -DCMAKE_C_FLAGS=-fsanitize=address\n- uses: github/codeql-action/init@v3",
        ),
        file("src/a.c", "source", lines + "\ngets(b);"),
        file("src/b.cpp", "source", lines),
      ],
    });
    const s = Object.fromEntries(r.checks.map((x) => [x.id, x.state]));
    expect(s).toEqual({
      sanitizers: "good",
      fuzzing: "good",
      static: "good",
      hardening: "partial",
      warnings: "good",
      "unsafe-calls": "review",
    });
  });
  it("never puts a path or a line on the page", () => {
    const c = cppCandidates(paths);
    const r = cppSafety({
      paths,
      truncated: false,
      candidates: c,
      files: [file("src/secret-name.c", "source", "strcpy(TOPSECRETBUF, s);")],
    });
    const text = JSON.stringify(r);
    expect(text).not.toContain("secret-name");
    expect(text).not.toContain("TOPSECRETBUF");
  });
});
