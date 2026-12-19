import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { GO_WINDOW_MS, goTarget } from "@/lib/shortcuts";

/** "g then a letter" navigation. Ignored while typing, with a modifier key held, or while a pop-up is open. */
export function Shortcuts() {
  const navigate = useNavigate();
  useEffect(() => {
    let armedAt = 0;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      const typing =
        t instanceof HTMLElement &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === "g" || e.key === "G") {
        armedAt = Date.now();
        return;
      }
      if (Date.now() - armedAt > GO_WINDOW_MS) return;
      armedAt = 0;
      const target = goTarget(e.key);
      if (!target) return;
      e.preventDefault();
      void navigate({ to: target.to });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);
  return null;
}
