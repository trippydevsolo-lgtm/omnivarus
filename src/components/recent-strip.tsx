// "Recently viewed" dossiers on the home page. Device-only; hidden until there is something to show.
import { Link } from "@tanstack/react-router";
import { History } from "lucide-react";

import { clearRecent, useRecent } from "@/hooks/use-recent";

import { useT } from "@/i18n";
export function RecentStrip({ className }: { className?: string }) {
  const tr = useT();
  const recent = useRecent();
  if (recent.length === 0) return null;
  return (
    <nav aria-label={tr("Recently viewed repositories")} className={className}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="label-mono inline-flex items-center gap-1.5 text-muted-foreground">
          <History className="size-3.5" aria-hidden="true" />
          {tr("Recently viewed")}
        </span>
        {recent.map((n) => {
          const [owner = "", name = ""] = n.split("/");
          return (
            <Link
              key={n}
              to="/repo/$owner/$name"
              params={{ owner, name }}
              title={n}
              className="chip max-w-[16rem] justify-start font-mono normal-case"
            >
              <span className="min-w-0 truncate">{n}</span>
            </Link>
          );
        })}
        <button type="button" onClick={clearRecent} className="btn-ghost">
          {tr("Clear")}
          <span className="sr-only"> {tr("recently viewed")}</span>
        </button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{tr("Kept in this browser only.")}</p>
    </nav>
  );
}
