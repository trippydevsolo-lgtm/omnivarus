import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { docsTo } from "@/lib/docs-topics";
import { LANDING_FAQ_ADVICE, LANDING_FAQ_FAKE, LANDING_TOOLS } from "@/lib/landing-tools";
import { Rich } from "@/i18n/rich";
import { useT } from "@/i18n";

const TOOL =
  "label-mono flex min-h-11 items-center justify-between gap-2 px-3 text-foreground/85 shadow-[-1px_-1px_0_0_var(--border)] hover:bg-accent hover:text-signal";

/** Compact index of the public tools: two columns on phones, four on desktop, 44px rows. */
export function LandingTools() {
  const tr = useT();
  return (
    <nav aria-label={tr("Public tools")} className="mx-auto mt-6 max-w-4xl">
      <ul className="card grid grid-cols-2 overflow-hidden lg:grid-cols-4">
        {LANDING_TOOLS.map((tool) => {
          const inner = (
            <>
              <span className="min-w-0 truncate">{tr(tool.label)}</span>
              <ArrowUpRight
                className="size-3.5 shrink-0 text-muted-foreground rtl:-scale-x-100"
                aria-hidden="true"
              />
            </>
          );
          return (
            <li key={tool.label} className="min-w-0">
              {tool.docs ? (
                <Link {...docsTo(tool.docs)} className={TOOL}>
                  {inner}
                </Link>
              ) : (
                <Link to={tool.to} className={TOOL}>
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const A = "text-signal underline underline-offset-4";

/** The two extra home FAQ answers, with Docs and disclaimer links. */
export function LandingFaqAnswer({ q }: { q: string }) {
  if (q === LANDING_FAQ_FAKE.q) {
    return (
      <Rich
        text={LANDING_FAQ_FAKE.a}
        parts={[
          <Link {...docsTo("malware-guard")} className={A} />,
          <Link {...docsTo("star-check")} className={A} />,
        ]}
      />
    );
  }
  if (q === LANDING_FAQ_ADVICE.q) {
    return <Rich text={LANDING_FAQ_ADVICE.a} parts={[<Link to="/disclaimer" className={A} />]} />;
  }
  return null;
}
