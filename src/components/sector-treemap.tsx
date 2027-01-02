// Sector Heatmap: a treemap where a tile's size is how many repos the sector tracks and its colour
// is the sector's median measured growth over one window. Sectors with too few measured repos are
// hatched and say so, never coloured as if they had a reading.
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { NewTag } from "@/components/new-tag";
import { useNum, useT } from "@/i18n";
import { pct, WINDOWS, type SectorIntel, type WindowId } from "@/lib/sector-intel";
import { squarify, type TreemapRect } from "@/lib/treemap";
import { T } from "@/components/kit";
import { cn } from "@/lib/utils";

/** The layout is worked out for these boxes, in px, so labels know how much room a tile has. */
const LAYOUTS = [
  { id: "phone", w: 361, h: 700, className: "sm:hidden", box: "h-[700px]" },
  { id: "wide", w: 1232, h: 640, className: "max-sm:hidden", box: "h-[640px]" },
] as const;

const HATCH = "repeating-linear-gradient(135deg, var(--color-border) 0 1px, transparent 1px 7px)";

/** Colour strength of the faintest and the strongest growth tile, in percent of the signal colour. */
const TONE_MIN = 14;
const TONE_MAX = 46;
const mixOf = (v: string, n: number) =>
  `color-mix(in oklab, var(${v}) ${n}%, var(--color-background))`;

/** Background for a tile: signal green for growth, red for shrinking, hatched for no reading. */
export function tileTone(median: number | null, maxUp: number, maxDown: number) {
  if (median === null) return { backgroundImage: HATCH };
  if (Math.abs(median) < 0.05) return { backgroundColor: "var(--color-card)" };
  const up = median > 0;
  const t = Math.sqrt(Math.min(1, Math.abs(median) / ((up ? maxUp : maxDown) || 1)));
  const mix = Math.round(TONE_MIN + (TONE_MAX - TONE_MIN) * t);
  return {
    backgroundColor: mixOf(up ? "--color-signal" : "--color-destructive", mix),
  };
}

type Tile = { s: SectorIntel; r: TreemapRect };

/** Rough width of one bold capital at 1px font size, and the tile's side padding, in px. */
const CAP_WIDTH = 0.7;
const TILE_PAD = 18;

/** Where long words in sector names may break with a hyphen when a tile is too narrow. */
const SOFT_BREAKS: Record<string, string> = {
  Cybersecurity: "Cyber\u00adsecurity",
  Observability: "Observ\u00adability",
  Frameworks: "Frame\u00adworks",
  Networking: "Network\u00ading",
  TypeScript: "Type\u00adScript",
  Analytics: "Analyt\u00adics",
  Databases: "Data\u00adbases",
  Notebook: "Note\u00adbook",
};

/** The name with soft hyphens in its long words: they only show when the word has to break. */
export function softBreaks(name: string) {
  return name
    .split(" ")
    .map((w) => SOFT_BREAKS[w] ?? w)
    .join(" ");
}

/** Font size in px for a tile's name: the layout's size, down to its floor when the longest word needs it. */
export function tileNameSize(name: string, tileWidth: number, base = 11, floor = 9) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  const fit = (tileWidth - TILE_PAD) / (longest * CAP_WIDTH);
  return Math.max(floor, Math.min(base, Math.floor(fit * 2) / 2));
}

/** Font size for a phone tile's name: 11px, down to 9px. */
export const phoneNameSize = (name: string, tileWidth: number) => tileNameSize(name, tileWidth);

/** Whether the whole name fits on one line at this size. */
export const nameFitsOneLine = (name: string, tileWidth: number, size: number) =>
  name.length * CAP_WIDTH * size <= tileWidth - TILE_PAD;

/** Room for at least the name and the growth figure. */
const fits = (r: { w: number; h: number }) => r.w >= 60 && r.h >= 44;

export function SectorTreemap({
  sectors,
  window,
  selected,
  readAt,
}: {
  sectors: SectorIntel[];
  window: WindowId;
  selected: string[];
  readAt: string;
}) {
  const tr = useT();
  const num = useNum();
  const bySector = useMemo(() => new Map(sectors.map((s) => [s.sector, s])), [sectors]);
  const layouts = useMemo(
    () =>
      LAYOUTS.map((l) => ({
        ...l,
        tiles: squarify(
          sectors.map((s) => ({ id: s.sector, value: s.count })),
          l.w,
          l.h,
        )
          .map((r) => ({ s: bySector.get(r.id), r }))
          .filter((t): t is Tile => !!t.s),
      })),
    [sectors, bySector],
  );
  const medians = sectors
    .map((s) => s.windows[window].median)
    .filter((m): m is number => m !== null);
  const maxUp = Math.max(0, ...medians);
  const maxDown = Math.max(0, ...medians.map((m) => -m));
  const shown = sectors.filter((s) => s.windows[window].median !== null).length;
  const read = new Date(readAt);

  const label = (s: SectorIntel) => {
    const w = s.windows[window];
    const growth =
      w.median !== null
        ? tr("median growth {g} over {window} from {n} measured repos", {
            g: pct(w.median),
            window,
            n: num(w.measured),
          })
        : w.state === "insufficient"
          ? tr("too few measured repos for {window}", { window })
          : tr("no measured {window} reading yet", { window });
    return tr("{sector}: {repos} repos, {growth}", {
      sector: s.sector,
      repos: num(s.count),
      growth,
    });
  };

  return (
    <div className="mt-8">
      <nav aria-label={tr("Growth window")} className={T.bar}>
        <ul className="flex flex-wrap gap-1.5">
          {WINDOWS.map((w) => (
            <li key={w}>
              <Link
                to="/sectors"
                search={{
                  view: "heat",
                  w: w === "24h" ? undefined : w,
                  sel: selected.length > 0 ? selected : undefined,
                }}
                replace
                resetScroll={false}
                aria-current={window === w ? "true" : undefined}
                className={cn("chip min-h-9", window === w && "is-on border-signal")}
              >
                {w}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="card mt-4 p-0">
        <span className="card-tab" data-tone="signal">
          {window}
        </span>
        {layouts.map((l) => {
          // Tiles with no room for a name get a number that matches the list under the map.
          const small = l.tiles.filter((t) => !fits(t.r)).map((t) => t.s.sector);
          return (
            <ol
              key={l.id}
              aria-label={tr("Sectors sized by repos tracked")}
              className={cn(
                "relative mt-2 overflow-hidden border-t border-border",
                l.box,
                l.className,
              )}
            >
              {l.tiles.map(({ s, r }) => {
                const w = s.windows[window];
                const px = { w: r.w, h: r.h };
                const full = px.w >= 120 && px.h >= 84;
                const mid = !full && fits(px);
                // Names wrap onto a second line where the tile is tall enough, instead of being cut.
                const twoLines = px.h >= 64;
                // On phones, shrink the name a little when its longest word is wider than the tile,
                // so a word like CYBERSECURITY stays whole instead of breaking mid-word.
                const nameSize =
                  l.id === "phone"
                    ? phoneNameSize(s.sector, px.w)
                    : tileNameSize(s.sector, px.w, 14, 11);
                // The repo count only shows where it has room under a name that may take two lines.
                const showRepos =
                  full && (px.h >= 104 || nameFitsOneLine(s.sector, px.w, nameSize));
                const picked = selected.includes(s.sector);
                return (
                  <li
                    key={s.sector}
                    className="absolute"
                    style={{
                      left: `${(r.x / l.w) * 100}%`,
                      top: `${(r.y / l.h) * 100}%`,
                      width: `${(r.w / l.w) * 100}%`,
                      height: `${(r.h / l.h) * 100}%`,
                    }}
                  >
                    <Link
                      to="/sector/$name"
                      params={{ name: s.sector }}
                      aria-label={label(s)}
                      title={label(s)}
                      style={tileTone(w.median, maxUp, maxDown)}
                      className={cn(
                        "absolute inset-0 flex flex-col overflow-hidden border-b border-r border-border p-2 transition-[filter] hover:brightness-125 focus-visible:z-10 motion-reduce:transition-none sm:p-3",
                        picked && "outline outline-2 -outline-offset-2 outline-signal",
                      )}
                    >
                      {full || mid ? (
                        <span aria-hidden="true" className="flex min-w-0 flex-col gap-1">
                          <span
                            className={cn(
                              "min-w-0 hyphens-manual break-words font-sans font-bold uppercase leading-tight",
                              twoLines ? "line-clamp-2" : "line-clamp-1",
                            )}
                            style={{ fontSize: `${nameSize}px` }}
                            lang="en"
                          >
                            {softBreaks(s.sector)}
                          </span>
                          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
                            <span className="num text-sm sm:text-base">
                              {w.median !== null
                                ? pct(w.median)
                                : w.state === "insufficient"
                                  ? tr("Too few")
                                  : tr("Not yet")}
                            </span>
                            {full ? <NewTag sector={s.sector} className="text-signal" /> : null}
                          </span>
                          {showRepos ? (
                            <span className="label-mono text-foreground/85">
                              {tr("{n} repos", { n: num(s.count) })}
                            </span>
                          ) : null}
                        </span>
                      ) : l.id === "phone" ? (
                        <span
                          aria-hidden="true"
                          className="num m-auto text-[11px] leading-none text-foreground/85"
                        >
                          {small.indexOf(s.sector) + 1}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ol>
          );
        })}

        {(() => {
          const phone = layouts.find((l) => l.id === "phone");
          const small = phone ? phone.tiles.filter((t) => !fits(t.r)) : [];
          return small.length > 0 ? (
            <div className="border-t border-border px-3 pt-3 sm:hidden">
              <p className="label-mono text-muted-foreground">
                {tr("Numbered tiles, too small to label")}
              </p>
              <ul className="mt-1 divide-y divide-border">
                {small.map(({ s }, i) => {
                  const w = s.windows[window];
                  return (
                    <li key={s.sector} className="min-w-0">
                      <Link
                        to="/sector/$name"
                        params={{ name: s.sector }}
                        className="flex min-h-11 min-w-0 items-center justify-between gap-3 text-sm hover:text-signal"
                      >
                        <span className="flex min-w-0 items-baseline gap-2">
                          <span
                            aria-hidden="true"
                            className="num w-4 shrink-0 text-xs text-muted-foreground"
                          >
                            {i + 1}
                          </span>
                          <span className="min-w-0 break-words">{s.sector}</span>
                          <span className="sr-only"> {tr("sector")}</span>
                          <NewTag sector={s.sector} className="text-signal" />
                        </span>
                        <span className="num shrink-0 text-muted-foreground">
                          {w.median !== null
                            ? pct(w.median)
                            : w.state === "insufficient"
                              ? tr("Too few")
                              : tr("Not yet")}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null;
        })()}

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border p-3">
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="block size-3 border border-border"
              style={{ backgroundColor: "var(--color-card)" }}
            />
            <span className="label-mono text-muted-foreground">{tr("About 0%")}</span>
          </span>
          {maxUp > 0 && (
            <span className="flex items-center gap-2">
              <span className="label-mono text-muted-foreground">{tr("Growing")}</span>
              <span
                aria-hidden="true"
                className="block h-2 w-28 border border-border"
                style={{
                  backgroundImage: `linear-gradient(90deg, ${mixOf("--color-signal", TONE_MIN)}, ${mixOf("--color-signal", TONE_MAX)})`,
                }}
              />
              <span className="label-mono text-foreground">
                {tr("up to {g}", { g: pct(maxUp) })}
              </span>
            </span>
          )}
          {maxDown > 0 && (
            <span className="flex items-center gap-2">
              <span className="label-mono text-muted-foreground">{tr("Shrinking")}</span>
              <span
                aria-hidden="true"
                className="block h-2 w-28 border border-border"
                style={{
                  backgroundImage: `linear-gradient(90deg, ${mixOf("--color-destructive", TONE_MIN)}, ${mixOf("--color-destructive", TONE_MAX)})`,
                }}
              />
              <span className="label-mono text-foreground">
                {tr("down to {g}", { g: pct(-maxDown) })}
              </span>
            </span>
          )}
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="block size-3 border border-border"
              style={{ backgroundImage: HATCH }}
            />
            <span className="label-mono text-muted-foreground">{tr("Too few or not yet")}</span>
          </span>
        </div>
      </div>
      <p className="mt-3 max-w-prose text-xs leading-relaxed text-muted-foreground">
        {tr(
          "Tile size is how many repos a sector tracks. Colour is the median measured growth of its repos over {window}: the strongest colour is the fastest sector in this window, so shades compare sectors with each other, not with a fixed target. Under 0.05% either way stays plain; fewer than 3 measured repos is hatched instead of coloured. {shown} of {total} sectors have a {window} reading. Read {when}.",
          {
            window,
            shown: num(shown),
            total: num(sectors.length),
            when: Number.isNaN(read.getTime())
              ? "—"
              : `${read.toISOString().slice(0, 16).replace("T", " ")} UTC`,
          },
        )}
      </p>
    </div>
  );
}
