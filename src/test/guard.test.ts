import { describe, expect, it } from "vitest";

import { firstCallDay, hitRecord } from "@/lib/early";
import {
  BATCH_ID,
  batchFlags,
  guardFlags,
  publicFindings,
  textHits,
  type BatchRepo,
} from "@/lib/guard";

const clean = { description: "A fast HTTP router for Go", topics: ["go", "http"] };
const ids = (input: Parameters<typeof guardFlags>[0]) => guardFlags(input).map((f) => f.id);

describe("malware guard", () => {
  it("leaves an ordinary repo unflagged", () => {
    expect(
      guardFlags({
        ...clean,
        root: [
          { path: "src", type: "dir" },
          { path: "build.bat", type: "file" },
          { path: "go.mod", type: "file" },
        ],
      }),
    ).toEqual([]);
  });

  it("flags cracks, cheats, free premium, stealers and password-protected downloads by wording", () => {
    expect(ids({ description: "Photoshop 2026 cracked + keygen", topics: [] })).toContain(
      "text-crack",
    );
    expect(ids({ description: "Valorant aimbot, undetected", topics: [] })).toContain("text-cheat");
    expect(ids({ description: "Get free premium in one click", topics: [] })).toContain(
      "text-premium",
    );
    expect(ids({ description: "Discord token grabber and stealer", topics: [] })).toContain(
      "text-stealer",
    );
    expect(textHits("Download setup.zip, password: 2026")).toContain("text-archive");
    expect(ids({ ...clean, readmeHits: ["text-crack"] })).toEqual(["readme-crack"]);
  });

  it("does not flag defensive tools or cheat sheets", () => {
    expect(
      ids({ description: "YARA rules for stealer detection and malware analysis", topics: [] }),
    ).toEqual([]);
    expect(ids({ description: "A git cheat sheet", topics: [] })).toEqual([]);
  });

  it("flags droppers only in near-empty repos", () => {
    const bare = [{ path: "README.md", type: "file" as const }];
    expect(ids({ ...clean, root: [...bare, { path: "Setup.exe", type: "file" }] })).toEqual([
      "root-binary",
    ]);
    expect(ids({ ...clean, root: [...bare, { path: "screensaver.scr", type: "file" }] })).toEqual([
      "root-binary",
    ]);
    expect(ids({ ...clean, root: [...bare, { path: "run.bat", type: "file" }] })).toEqual([
      "root-script",
    ]);
    expect(ids({ ...clean, root: [...bare, { path: "install.ps1", type: "file" }] })).toEqual([
      "root-script",
    ]);
    expect(ids({ ...clean, root: [...bare, { path: "loader.min.js", type: "file" }] })).toEqual([
      "root-packed",
    ]);
  });

  it("flags a star spike on a brand-new account with no real commits, and only that combination", () => {
    const spike = { ...clean, gain24h: 400, ownerAgeDays: 5, commits90d: 1 };
    expect(ids(spike)).toEqual(["activity-spike"]);
    expect(ids({ ...spike, ownerAgeDays: 900 })).toEqual([]);
    expect(ids({ ...spike, commits90d: 60 })).toEqual([]);
    expect(ids({ ...spike, gain24h: null })).toEqual([]);
  });

  it("flags the fresh-account lure: new account and repo, star spike, few commits, own GitHub Pages homepage", () => {
    const lure = {
      ...clean,
      fullName: "Vega8965/foundry-ocula-5",
      homepage: "https://vega8965.github.io/foundry-ocula-5/",
      gain24h: 94,
      ownerAgeDays: 5,
      repoAgeDays: 5,
      commits90d: 8,
    };
    expect(ids(lure)).toEqual(["activity-lure"]);
    expect(ids({ ...lure, homepage: "https://example.com" })).toEqual([]);
    expect(ids({ ...lure, homepage: "https://someoneelse.github.io/x/" })).toEqual([]);
    expect(ids({ ...lure, ownerAgeDays: 400 })).toEqual([]);
    expect(ids({ ...lure, repoAgeDays: 90 })).toEqual([]);
    expect(ids({ ...lure, commits90d: 48 })).toEqual([]);
    expect(ids({ ...lure, gain24h: 20 })).toEqual([]);
    expect(ids({ ...lure, commits90d: null })).toEqual([]);
    // The older spike check already covers 3 commits or fewer; only one activity flag shows.
    expect(ids({ ...lure, commits90d: 2 })).toEqual(["activity-spike"]);
    expect(isHidden(guardFlags(lure))).toBe(true);
  });

  it("flags a dependency on a listed malicious package", () => {
    expect(ids({ ...clean, maliciousDeps: 1 })).toEqual(["osv-malicious"]);
  });

  it("describes findings on public pages as counts only", () => {
    expect(publicFindings(2, 0)).toBe("2 known-vulnerable dependencies · 0 published advisories");
    expect(publicFindings(1, null)).toBe("1 known-vulnerable dependency");
  });
});

describe("running hit rate", () => {
  it("counts only checked calls", () => {
    const record = hitRecord([
      { stars_at_call: 100, stars_7d: 115, stars_30d: null },
      { stars_at_call: 100, stars_7d: 105, stars_30d: 130 },
      { stars_at_call: 100, stars_7d: null, stars_30d: null },
    ]);
    expect(record).toEqual({ calls: 3, checked7: 2, hits7: 1, checked30: 1, hits30: 1 });
  });

  it("puts the first possible call 7 days after the first reading", () => {
    expect(firstCallDay("2026-12-14T10:13:01Z")).toBe("21 Dec");
    expect(firstCallDay(null)).toBeNull();
  });
});

import { isEstablished, isHidden, mergeHourlyFlags, type GuardFlag } from "@/lib/guard";
import { isPublicRepo } from "@/lib/visibility";

describe("malware guard: key tools and the needs-review state", () => {
  // Regression: googleapis/php-jwt was flagged and hidden because its README example uses ssh-keygen.
  const phpJwtReadme = [
    "PHP-JWT: a simple library to encode and decode JSON Web Tokens (JWT) in PHP, conforming to RFC 7519.",
    "Example with a passphrase:",
    '// Your private key file with passphrase. Can be generated with "ssh-keygen -t rsa -m pem"',
    "$privateKeyFile = '/path/to/key-with-passphrase.pem';",
    '// Public key can be generated with "ssh-keygen -t ed25519" or openssl genrsa -out private.pem 2048',
  ].join("\n");
  const phpJwt = {
    description: "PHP package for JWT",
    topics: ["jwt", "php"],
    root: [
      { path: "src", type: "dir" as const },
      { path: "tests", type: "dir" as const },
      { path: "composer.json", type: "file" as const },
      { path: "LICENSE", type: "file" as const },
      { path: "README.md", type: "file" as const },
    ],
    gain24h: 3,
    ownerAgeDays: 3900,
    commits90d: 6,
    repoAgeDays: 4200,
  };

  it("does not flag googleapis/php-jwt for its ssh-keygen example", () => {
    expect(textHits(phpJwtReadme)).toEqual([]);
    expect(guardFlags({ ...phpJwt, readmeHits: textHits(phpJwtReadme) })).toEqual([]);
  });

  it("exempts standard key-generation commands and still catches a real keygen offer", () => {
    for (const cmd of [
      "ssh-keygen -t ed25519",
      "openssl genrsa -out key.pem 4096",
      "gpg --gen-key",
      "gpg --full-generate-key",
      "age-keygen -o key.txt",
      "wg genkey",
      "keytool -genkeypair",
    ]) {
      expect(textHits(`Create a key with ${cmd} first.`)).toEqual([]);
    }
    expect(textHits("Photoshop 2026 keygen download")).toEqual(["text-crack"]);
    expect(textHits("Run ssh-keygen, then grab the Photoshop keygen")).toEqual(["text-crack"]);
  });

  it("shows Needs review, not a flag, when README wording is the only signal on an established repo", () => {
    const flags = guardFlags({ ...phpJwt, readmeHits: ["text-crack"] });
    expect(flags.map((f) => [f.id, f.level])).toEqual([["readme-crack", "review"]]);
    expect(isHidden(flags)).toBe(false);
  });

  it("still flags and hides when the repo is not established or another check fires", () => {
    expect(isHidden(guardFlags({ ...phpJwt, ownerAgeDays: 200, readmeHits: ["text-crack"] }))).toBe(
      true,
    );
    expect(
      isHidden(
        guardFlags({ ...phpJwt, commits90d: 1, repoAgeDays: 40, readmeHits: ["text-crack"] }),
      ),
    ).toBe(true);
    expect(
      isHidden(
        guardFlags({
          ...phpJwt,
          root: [...phpJwt.root, { path: "Setup.exe", type: "file" }],
          readmeHits: ["text-crack"],
        }),
      ),
    ).toBe(true);
    expect(
      isHidden(
        guardFlags({ ...phpJwt, description: "Photoshop cracked", readmeHits: ["text-crack"] }),
      ),
    ).toBe(true);
    expect(isHidden(guardFlags({ ...phpJwt, maliciousDeps: 1, readmeHits: ["text-crack"] }))).toBe(
      true,
    );
    expect(isEstablished({ ...phpJwt, root: [] })).toBe(false);
  });
});

describe("hourly malware guard", () => {
  const spike: GuardFlag = {
    id: "activity-spike",
    label: "Star spike on a brand-new account with no real commits",
    detail: "Activity check",
  };

  it("keeps a stored star-spike flag when the hourly check no longer sees a spike", () => {
    const next = mergeHourlyFlags([spike], clean, null, undefined);
    expect(next.map((f) => f.id)).toEqual(["activity-spike"]);
  });

  it("adds a star-spike flag from stored details when none was stored yet", () => {
    const next = mergeHourlyFlags([], clean, spike, undefined);
    expect(next.map((f) => f.id)).toEqual(["activity-spike"]);
  });
});

describe("private repos", () => {
  it("accepts only repos GitHub explicitly marks public", () => {
    expect(isPublicRepo({ private: false })).toBe(true);
    expect(isPublicRepo({ private: false, visibility: "public" })).toBe(true);
    // Regression: the owner's own private repo was stored because nothing read the flag.
    expect(isPublicRepo({ private: true, visibility: "private" })).toBe(false);
    expect(isPublicRepo({ private: false, visibility: "internal" })).toBe(false);
    expect(isPublicRepo({})).toBe(false);
    expect(isPublicRepo(null)).toBe(false);
  });
});

describe("game-cheat and fake PC port wording", () => {
  const hits = (t: string) => textHits(t);
  it("matches cheat, trainer and mod-menu offers for popular games", () => {
    expect(hits("Free, open-source, fan-made VALORANT trainer with its own engine.")).toContain(
      "text-cheat",
    );
    expect(hits("Mark enemies through walls and filter valuable loot with PUBG PC Hack")).toContain(
      "text-cheat",
    );
    expect(hits("Enshrouded Cheats overlays names, health bars, distance markers")).toContain(
      "text-cheat",
    );
    expect(hits("Extend 8BP guidelines, project ghost balls 8bp modmenu")).toContain("text-cheat");
  });
  it("matches fake GTA 6 PC versions", () => {
    expect(hits("GTA 6 Launcher & GTA 6 PC Port Launcher")).toContain("text-fakeport");
    expect(hits("gta-6-for-pc gta6-pc-port-windows")).toContain("text-fakeport");
  });
  it("matches patched paid apps offered for download, not patched fonts", () => {
    expect(
      hits(
        "lossless-scal-download lossless-scaling-3-dlss4-unl-2026 lossless-scaling-git-version lossless-scaling-patched",
      ),
    ).toContain("text-crack");
    expect(hits("Patched fonts with icons, free download")).not.toContain("text-crack");
  });
  it("leaves ordinary and defensive text alone", () => {
    expect(hits("SDR receiver for the ESP32-C6")).toEqual([]);
    expect(hits("Rust game engine with a launcher and hot reload")).toEqual([]);
    expect(hits("Anti-cheat research: detect aimbots in Valorant replays")).toEqual([]);
    expect(hits("Minecraft server written in Rust")).toEqual([]);
  });
});

describe("same-day star batch", () => {
  const now = Date.parse("2027-01-02T12:00:00Z");
  const flagged = [{ id: "text-cheat", label: "x", detail: "y" }];
  const repo = (
    id: number,
    owner: string,
    stars: number,
    extra: Partial<BatchRepo> = {},
  ): BatchRepo => ({
    id,
    full_name: `${owner}/r${id}`,
    stars,
    repo_created_at: "2026-12-24T10:00:00Z",
    flag_reasons: [],
    details: { commits: { sampled: 7 } },
    ...extra,
  });
  const batch = [
    repo(1, "a", 284, { flag_reasons: flagged }),
    repo(2, "b", 285),
    repo(3, "c", 284),
    repo(4, "d", 286),
    repo(5, "e", 285),
  ];
  it("flags thin repos in a 5-owner batch with a member already hidden", () => {
    const out = batchFlags(batch, now);
    expect(out.get(2)?.id).toBe(BATCH_ID);
    expect(out.get(5)?.id).toBe(BATCH_ID);
  });
  it("never flags a repo with a real history", () => {
    const out = batchFlags(
      [...batch.slice(0, 4), repo(5, "e", 285, { details: { commits: { sampled: 100 } } })],
      now,
    );
    expect(out.get(5)).toBeNull();
  });
  it("waits when commits were not read, and needs a member hidden by another check", () => {
    expect(
      batchFlags([...batch.slice(0, 4), repo(5, "e", 285, { details: null })], now).get(5),
    ).toBeNull();
    const none = batch.map((r) => ({ ...r, flag_reasons: [] }));
    expect([...batchFlags(none, now).values()].every((f) => f === null)).toBe(true);
    const onlyBatch = batch.map((r) => ({
      ...r,
      flag_reasons: [{ id: BATCH_ID, label: "x", detail: "y" }],
    }));
    expect([...batchFlags(onlyBatch, now).values()].every((f) => f === null)).toBe(true);
  });
  it("needs five different owners and the same day", () => {
    expect(batchFlags(batch.slice(0, 4), now).get(2)).toBeNull();
    const otherDay = [
      ...batch.slice(0, 4),
      repo(5, "e", 285, { repo_created_at: "2026-12-25T01:00:00Z" }),
    ];
    expect(batchFlags(otherDay, now).get(2)).toBeNull();
  });
  it("sets, clears and keeps the stored batch flag in the hourly merge", () => {
    const f = { id: BATCH_ID, label: "x", detail: "y" };
    const text = { description: null, topics: [] };
    expect(mergeHourlyFlags([], text, undefined, undefined, f).map((x) => x.id)).toEqual([
      BATCH_ID,
    ]);
    expect(mergeHourlyFlags([f], text, undefined, undefined, null)).toEqual([]);
    expect(mergeHourlyFlags([f], text, undefined, undefined, undefined).map((x) => x.id)).toEqual([
      BATCH_ID,
    ]);
  });
});
