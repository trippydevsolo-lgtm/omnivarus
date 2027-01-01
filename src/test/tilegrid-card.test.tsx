import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { TileGrid, Tile } from "@/components/kit";

describe("TileGrid card surface", () => {
  it("keeps the flat notched fill by default", () => {
    const { container } = render(
      <TileGrid className="grid-cols-2">
        <Tile label="A" value="1" />
      </TileGrid>,
    );
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain("notch");
    expect(el.className).toContain("bg-surface");
    expect(el.className).not.toMatch(/\bcard\b/);
  });

  it("uses the matte card surface as a grid when card is set", () => {
    const { container } = render(
      <TileGrid card className="grid-cols-2">
        <Tile label="A" value="1" />
      </TileGrid>,
    );
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toMatch(/\bcard grid\b/);
    expect(el.className).not.toContain("bg-surface");
  });
});
