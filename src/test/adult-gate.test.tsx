// The 18+ notice: a click-through kept in this browser only, never age verification.
import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AdultTag } from "@/components/adult-gate";
import { ADULT_OK_KEY, setAdultOk, useAdultOk } from "@/lib/adult-consent";

const adult = { full_name: "o/nsfw-gallery", description: "NSFW hentai gallery", topics: ["nsfw"] };
const plain = { full_name: "o/tool", description: "A build tool", topics: ["cli"] };

afterEach(() => window.localStorage.clear());

describe("18+ notice", () => {
  it("tags only adult repos", () => {
    const { unmount } = render(<AdultTag repo={adult} />);
    expect(screen.getByText("18+")).toBeInTheDocument();
    unmount();
    const { container } = render(<AdultTag repo={plain} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("remembers a yes in this browser only, and forgets it when cleared", () => {
    const { result } = renderHook(() => useAdultOk());
    expect(result.current.ok).toBe(false);
    act(() => result.current.confirm());
    expect(result.current.ok).toBe(true);
    expect(window.localStorage.getItem(ADULT_OK_KEY)).toBe("1");
    act(() => setAdultOk(false));
    expect(result.current.ok).toBe(false);
    expect(window.localStorage.getItem(ADULT_OK_KEY)).toBeNull();
  });
});
