import { useEffect, useState } from "react";

/**
 * On the landing page the phone tab bar stays out of the way while the hero fills the screen, and
 * slides in once the visitor scrolls past it. Other pages always show it. The hero marks itself
 * with `data-hero`; the server renders the bar hidden on "/" so it never flashes in and out.
 * On every page it also slides away while the header is tucked (scrolling down) and comes back
 * with it on scroll up; the header marks that with `data-nav-tucked` on <html>.
 */
export function useTabBarHidden(pathname: string) {
  const [overHero, setHidden] = useState(pathname === "/");
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setTucked(root.hasAttribute("data-nav-tucked"));
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ["data-nav-tucked"] });
    return () => mo.disconnect();
  }, []);
  const hidden = overHero || tucked;
  useEffect(() => {
    const root = document.documentElement;
    if (pathname !== "/") {
      setHidden(false);
      return;
    }
    let frame = 0;
    const check = () => {
      frame = 0;
      const hero = document.querySelector<HTMLElement>("[data-hero]");
      // Hidden while the hero still reaches the bottom edge of the screen.
      setHidden(hero ? hero.getBoundingClientRect().bottom > window.innerHeight : false);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      root.removeAttribute("data-tabbar");
    };
  }, [pathname]);
  useEffect(() => {
    const root = document.documentElement;
    if (hidden) root.setAttribute("data-tabbar", "hidden");
    else root.removeAttribute("data-tabbar");
  }, [hidden]);
  return hidden;
}
