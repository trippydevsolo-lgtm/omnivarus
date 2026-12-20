import { describe, expect, it } from "vitest";
import { buildEvent, isNoise, parseStack, reportError, scrub } from "./sentry";

describe("sentry reporter", () => {
  it("scrubs query strings, emails and tokens", () => {
    expect(scrub("at https://omnivarus.dev/repo/a/b?x=1#y")).toBe(
      "at https://omnivarus.dev/repo/a/b",
    );
    expect(scrub("user me@example.com failed")).toBe("user [email] failed");
    expect(scrub("token ghp_abcdefghijklmnopqrstuvwxyz123456")).toBe("token [token]");
  });

  it("parses V8 and Firefox stacks oldest frame first", () => {
    const v8 = parseStack(
      "Error: x\n    at inner (https://omnivarus.dev/a.js:1:2)\n    at outer (https://omnivarus.dev/b.js:3:4)",
    );
    expect(v8.map((f) => f.function)).toEqual(["outer", "inner"]);
    const ff = parseStack("inner@https://omnivarus.dev/a.js:1:2");
    expect(ff[0]).toMatchObject({ function: "inner", lineno: 1, colno: 2, in_app: true });
  });

  it("ignores extension noise and aborted requests", () => {
    expect(isNoise(new Error("ResizeObserver loop limit exceeded"))).toBe(true);
    const abort = new Error("aborted");
    abort.name = "AbortError";
    expect(isNoise(abort)).toBe(true);
    expect(isNoise(new Error("real bug"))).toBe(false);
  });

  it("builds an event with no IP inference and path only", () => {
    const e = buildEvent(new Error("boom"), {
      runtime: "server",
      url: "https://omnivarus.dev/screener?q=secret",
    });
    expect(e.sdk.settings.infer_ip).toBe("never");
    expect(e.tags.path).toBe("/screener");
    expect(JSON.stringify(e)).not.toContain("secret");
    expect(e).not.toHaveProperty("user");
  });

  it("sends nothing outside production hosts", () => {
    expect(
      reportError(new Error("x"), { runtime: "browser", url: "http://localhost:3000/" }),
    ).toBeUndefined();
    expect(
      reportError(new Error("x"), {
        runtime: "browser",
        url: "https://id-preview--abc.lovable.app/",
      }),
    ).toBeUndefined();
  });
});
