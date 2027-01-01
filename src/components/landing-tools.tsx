import { Link } from "@tanstack/react-router";

import { docsTo } from "@/lib/docs-topics";
import { LANDING_FAQ_ADVICE, LANDING_FAQ_FAKE, LANDING_TOOLS } from "@/lib/landing-tools";
import { Rich } from "@/i18n/rich";
import { useT } from "@/i18n";

const TOOL =
  "tag label-mono inline-flex min-h-11 items-center px-2.5 text-muted-foreground hover:border-signal hover:text-signal";

/** Compact wrapping row of public tools, 44px tap height on every screen. */
export function LandingTools() {
  const tr = useT();
  return (
    <nav aria-label={tr("Public tools")} className="mt-4">
      <ul className="flex flex-wrap justify-center gap-2">
        {LANDING_TOOLS.map((tool) => (
          <li key={tool.label}>
            {tool.docs ? (
              <Link {...docsTo(tool.docs)} className={TOOL}>
                {tr(tool.label)}
              </Link>
            ) : (
              <Link to={tool.to} className={TOOL}>
                {tr(tool.label)}
              </Link>
            )}
          </li>
        ))}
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
