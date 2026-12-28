import { describe, expect, it } from "vitest";
import { guessSector, looksFormal, sweepSector } from "@/lib/sectors";

const LEAN_SWEEP = { sector: "Formal Methods", query: "language:Lean" };

describe("Lean alone doesn't decide Formal Methods (28 Dec)", () => {
  it("keeps a C++ 3D loader that GitHub counts as Lean out of Formal Methods", () => {
    const topics = ["3d", "c-plus-plus", "cpp", "loader", "wavefront"];
    const text = { name: "tinyobjloader", description: "Tiny but powerful wavefront obj library" };
    expect(looksFormal(topics, text)).toBe(false);
    expect(sweepSector(LEAN_SWEEP, topics, text)).toBeNull();
    expect(guessSector(topics, "Lean", text)).toBeNull();
  });

  it("still places the seven Lean repos that belong", () => {
    const cases: [string[], { name: string; description: string | null }][] = [
      [[], { name: "math", description: null }],
      [
        ["lean", "lean4"],
        { name: "lean4", description: "Lean 4 programming language and theorem prover" },
      ],
      [["lean4"], { name: "mathlib4", description: "The math library of Lean 4" }],
      [[], { name: "crypto-notes", description: null }],
      [[], { name: "formal-math", description: null }],
      [[], { name: "analysis", description: "A Lean companion to Analysis I" }],
    ];
    for (const [topics, text] of cases) {
      expect(sweepSector(LEAN_SWEEP, topics, text)).toBe("Formal Methods");
      expect(guessSector(topics, "Lean", text)).toBe("Formal Methods");
    }
  });

  it("accepts a proof word in the name or description when topics point elsewhere", () => {
    const topics = ["civic-tech", "india", "law"];
    expect(
      guessSector(topics, "Lean", {
        name: "leanvidhan",
        description: "Constitution formalisation",
      }),
    ).toBe("Formal Methods");
    expect(
      guessSector(["paper"], "Lean", { name: "x", description: "Machine-checked theorems" }),
    ).toBe("Formal Methods");
  });

  it("doesn't match proof words inside other words", () => {
    expect(
      looksFormal(["waterproof", "clean-code", "matrix"], { name: "x", description: null }),
    ).toBe(false);
  });

  it("leaves other language sweeps and topic sweeps unchanged", () => {
    expect(sweepSector({ sector: "Rust", query: "language:Rust" }, ["3d"])).toBe("Rust");
    expect(sweepSector({ sector: "Formal Methods", query: "topic:lean4" }, ["3d"])).toBe(
      "Formal Methods",
    );
    expect(sweepSector(LEAN_SWEEP, ["cryptography"])).not.toBe("Formal Methods");
    expect(guessSector(["3d"], "C++")).toBe("Systems");
  });
});
