// Nav PR: the phone tab bar is tucked away while the landing hero fills the screen, comes back past
// it, and never hides on other pages. The root attribute lets floating notices drop down with it.
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useTabBarHidden } from "@/lib/use-tabbar-hidden";

let heroBottom = 0;
const addHero = () => {
  const el = document.createElement("section");
  el.setAttribute("data-hero", "");
  el.getBoundingClientRect = () => ({ bottom: heroBottom }) as DOMRect;
  document.body.append(el);
};
const scrollTo = async (bottom: number) => {
  heroBottom = bottom;
  await act(async () => {
    window.dispatchEvent(new Event("scroll"));
    await new Promise((r) => requestAnimationFrame(() => r(null)));
  });
};

afterEach(() => {
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("data-tabbar");
});

describe("phone tab bar over the landing hero", () => {
  it("hides while the hero reaches the bottom edge and returns past it", async () => {
    heroBottom = window.innerHeight + 500;
    addHero();
    const { result } = renderHook(() => useTabBarHidden("/"));
    expect(result.current).toBe(true);
    expect(document.documentElement.getAttribute("data-tabbar")).toBe("hidden");
    await scrollTo(window.innerHeight - 10);
    expect(result.current).toBe(false);
    expect(document.documentElement.hasAttribute("data-tabbar")).toBe(false);
    await scrollTo(window.innerHeight + 200);
    expect(result.current).toBe(true);
  });

  it("always shows on other pages", () => {
    heroBottom = window.innerHeight + 500;
    addHero();
    const { result } = renderHook(() => useTabBarHidden("/calls"));
    expect(result.current).toBe(false);
    expect(document.documentElement.hasAttribute("data-tabbar")).toBe(false);
  });

  it("shows when the page has no hero", () => {
    const { result } = renderHook(() => useTabBarHidden("/"));
    expect(result.current).toBe(false);
  });
});
