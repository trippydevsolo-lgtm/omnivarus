import { Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Panel } from "@/components/kit";
import { msg, useT } from "@/i18n";
import { BADGE_LABELS, BADGE_METRICS, type BadgeMetric, type Theme } from "@/lib/embed";
import { SITE_ORIGIN } from "@/lib/feeds";

type Kind = "badge" | "card" | "widget";
const KINDS: [Kind, string][] = [
  ["badge", msg("Badge")],
  ["card", msg("Card")],
  ["widget", msg("Widget")],
];
const NOTES: Record<Kind, string> = {
  badge: msg("A small README badge. Pick what it shows."),
  card: msg("A picture card for READMEs and docs, where a widget can't run."),
  widget: msg("A live card for your own site or blog, in an iframe. No script, no cookies."),
};

function Toggle<T extends string | boolean>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
}) {
  const tr = useT();
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap border border-border">
      {options.map(([v, text]) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`label-mono min-h-10 px-3 py-1.5 ${value === v ? "bg-signal text-primary-foreground" : "text-foreground/80 hover:text-signal"}`}
        >
          {tr(text)}
        </button>
      ))}
    </div>
  );
}

/** Snippets for the README badge, the SVG card and the iframe widget, all from stored readings. */
export function EmbedPanel({
  owner,
  name,
  fullName,
  initialMetric = "momentum",
  level = 3,
}: {
  owner: string;
  name: string;
  fullName: string;
  initialMetric?: BadgeMetric;
  /** 2 when it is a top-level section of its page, as on /badge; 3 inside a dossier section. */
  level?: 2 | 3;
}) {
  const tr = useT();
  const [kind, setKind] = useState<Kind>("badge");
  const [metric, setMetric] = useState<BadgeMetric>(initialMetric);
  const [flat, setFlat] = useState(false);
  const [theme, setTheme] = useState<Theme>("dark");
  const path = `${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const dossier = `${SITE_ORIGIN}/repo/${path}`;
  const badgeQs = new URLSearchParams();
  if (metric !== "momentum") badgeQs.set("metric", metric);
  if (flat) badgeQs.set("style", "flat");
  const badgePath = `/api/public/badge/${path}${badgeQs.size ? `?${badgeQs}` : ""}`;
  const themeQs = theme === "light" ? "?theme=light" : "";
  const cardPath = `/api/public/card/${path}${themeQs}`;
  const widgetPath = `/api/public/embed/${path}${themeQs}`;
  const title = `${fullName} on Omnivarus`;
  const snippet =
    kind === "badge"
      ? `[![Omnivarus ${BADGE_LABELS[metric].toLowerCase()}](${SITE_ORIGIN}${badgePath})](${dossier})`
      : kind === "card"
        ? `[![${title}](${SITE_ORIGIN}${cardPath})](${dossier})`
        : `<iframe src="${SITE_ORIGIN}${widgetPath}" title="${title}" width="480" height="170" style="border:0;max-width:100%" loading="lazy"></iframe>`;

  return (
    <Panel
      level={level}
      id="embeds"
      title={tr("Badges and embeds")}
      note={tr("Shows stored readings only; loading one never calls GitHub.")}
      docs="badges"
      docsLabel={tr("How badges and embeds work")}
    >
      <div className="space-y-3 border border-border bg-background p-4">
        <Toggle label={tr("What to embed")} value={kind} options={KINDS} onChange={setKind} />
        <p className="text-sm text-muted-foreground">{tr(NOTES[kind])}</p>
        {kind === "badge" ? (
          <div className="flex flex-wrap gap-2">
            <Toggle
              label={tr("Badge shows")}
              value={metric}
              options={BADGE_METRICS.map((m) => [m, BADGE_LABELS[m]] as const)}
              onChange={setMetric}
            />
            <Toggle
              label={tr("Badge style")}
              value={flat}
              options={[
                [false, msg("Dark")],
                [true, msg("Flat")],
              ]}
              onChange={setFlat}
            />
          </div>
        ) : (
          <Toggle
            label={tr("Theme")}
            value={theme}
            options={[
              ["dark", msg("Dark")],
              ["light", msg("Light")],
            ]}
            onChange={setTheme}
          />
        )}
        <div className="overflow-x-auto">
          {kind === "badge" ? (
            <img src={badgePath} alt={tr("Badge preview")} height={20} className="h-5" />
          ) : kind === "card" ? (
            <img
              src={cardPath}
              alt={tr("Card preview")}
              width={480}
              height={140}
              className="h-auto max-w-full"
            />
          ) : (
            <iframe
              src={widgetPath}
              title={tr("Widget preview")}
              width={480}
              height={170}
              loading="lazy"
              className="max-w-full border-0"
            />
          )}
        </div>
        <code className="block break-all font-mono text-xs text-muted-foreground">{snippet}</code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(snippet).then(() => toast(tr("Copied")));
          }}
          className="btn-ghost gap-2"
        >
          <Copy className="size-3.5" aria-hidden="true" />{" "}
          {kind === "widget" ? tr("Copy HTML") : tr("Copy markdown")}
        </button>
      </div>
    </Panel>
  );
}
