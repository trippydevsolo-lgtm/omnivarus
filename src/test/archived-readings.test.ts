import { describe, expect, it } from "vitest";
import { ARCHIVED_READ_HOUR, includeArchived } from "@/lib/early.server";

describe("archived repos", () => {
  it("are read once a day, at one UTC hour", () => {
    const hours = Array.from({ length: 24 }, (_, h) =>
      includeArchived(new Date(Date.UTC(2026, 11, 24, h, 20))),
    );
    expect(hours.filter(Boolean)).toHaveLength(1);
    expect(hours[ARCHIVED_READ_HOUR]).toBe(true);
  });
});
