import { msg } from "@/i18n/messages";
import { Rich } from "@/i18n/rich";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Breadcrumbs, PageHeader, StateBox } from "@/components/kit";
import { hueStyle } from "@/components/repo-bits";
import { supabase } from "@/integrations/supabase/client";
import { SECTOR_NAMES } from "@/lib/sectors";
import { timeAgo } from "@/lib/signals";
import { useTimeAgo, useT } from "@/i18n";

export const Route = createFileRoute("/community")({
  head: () => ({
    meta: [
      { title: "Community — repo discussions and sector rooms · Omnivarus" },
      {
        name: "description",
        content:
          "Talk about what's breaking out in open source: a discussion on every repository and a room for every sector.",
      },
      { property: "og:title", content: "Community — Omnivarus" },
      {
        property: "og:description",
        content: "A discussion on every repository and a room for every sector.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CommunityPage,
});

/** How many recent posts the page reads to work out room activity. The feed caps at 200. */
const SAMPLE = 200;
const DAY = 86_400_000;

type Filter = "all" | "sector" | "repo";
const FILTERS: [Filter, string][] = [
  ["all", "All rooms"],
  ["sector", "Sector rooms"],
  ["repo", "Repo threads"],
];

function roomLabel(room: string) {
  return room.startsWith("sector:") ? `${room.slice(7)} room` : room.slice(5);
}

function RoomLink({
  room,
  className = "text-signal hover:underline",
}: {
  room: string;
  className?: string;
}) {
  const tr = useT();
  if (room.startsWith("sector:")) {
    const name = room.slice(7);
    return (
      <Link to="/sector/$name" params={{ name }} hash="discussion" className={className}>
        {tr("{name} room", { name })}
      </Link>
    );
  }
  const [owner = "", name = ""] = room.slice(5).split("/");
  return (
    <Link to="/repo/$owner/$name" params={{ owner, name }} hash="discussion" className={className}>
      {owner}/{name}
    </Link>
  );
}

function Avatar({ name, src }: { name: string; src: string | null }) {
  return src ? (
    <img
      src={src}
      alt=""
      width={32}
      height={32}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="size-8 shrink-0 border border-border"
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center border border-border font-mono text-xs text-signal"
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function CommunityPage() {
  const tr = useT();
  const ago = useTimeAgo();
  const [filter, setFilter] = useState<Filter>("all");
  const {
    data: posts,
    isPending,
    isError,
    refetch,
    dataUpdatedAt,
  } = useQuery({
    queryKey: ["community", "latest"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("room_messages", { max_rows: SAMPLE });
      if (error) throw error;
      return data;
    },
    // Live pings refresh this on every post; this is only a fallback.
    refetchInterval: 2 * 60_000,
  });

  const now = dataUpdatedAt || Date.now();
  const stats = useMemo(() => {
    const rooms = new Map<string, { count: number; day: number; last: string }>();
    const people = new Set<string>();
    let day = 0;
    for (const p of posts ?? []) {
      const recent = now - new Date(p.created_at).getTime() < DAY;
      if (recent) {
        day += 1;
        people.add(p.author_name);
      }
      const r = rooms.get(p.room) ?? { count: 0, day: 0, last: p.created_at };
      r.count += 1;
      if (recent) r.day += 1;
      if (p.created_at > r.last) r.last = p.created_at;
      rooms.set(p.room, r);
    }
    const hot = [...rooms.entries()]
      .sort((a, b) => b[1].day - a[1].day || b[1].last.localeCompare(a[1].last))
      .slice(0, 5);
    const active24 = [...rooms.values()].filter((r) => r.day > 0).length;
    return { rooms, hot, day, people: people.size, active24 };
  }, [posts, now]);

  const feed = (posts ?? [])
    .filter((p) => filter === "all" || p.room.startsWith(`${filter}:`))
    .slice(0, 40);
  const capped = (posts?.length ?? 0) >= SAMPLE;

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <span>{tr("Community")}</span>
          </Breadcrumbs>
        }
        label={tr("Community")}
        title={tr("Open channel")}
        intro={tr(
          "Every repository has its own discussion and every sector has a room. Reading is open; sign in to post.",
        )}
      />

      <section
        aria-label={tr("Community pulse")}
        className="mt-10 grid grid-cols-2 gap-px bg-border sm:grid-cols-4"
      >
        {[
          ["Posts · 24h", isPending ? "…" : String(stats.day)],
          ["People posting · 24h", isPending ? "…" : String(stats.people)],
          ["Active rooms · 24h", isPending ? "…" : String(stats.active24)],
          ["Rooms open", String(SECTOR_NAMES.length) + " + every repo"],
        ].map(([label, value]) => (
          <div key={label} className="bg-background p-4">
            <p className="num text-2xl text-foreground">{value}</p>
            <p className="label-mono mt-1 text-muted-foreground">{label}</p>
          </div>
        ))}
      </section>
      <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
        <span
          aria-hidden="true"
          className="size-1.5 animate-pulse rounded-full bg-signal motion-reduce:animate-none"
        />
        {tr("Live · refreshes every 30 seconds.")}
        {capped ? ` ${tr("Counts come from the latest {n} posts.", { n: SAMPLE })}` : ""}
      </p>

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="feed-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="feed-title" className="label-mono text-signal">
              <Rich text={msg("// Latest posts")} parts={[]} />
            </h2>
            <div role="group" aria-label={tr("Show posts from")} className="flex gap-1">
              {FILTERS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className={`label-mono px-3 py-1.5 ${filter === key ? "bg-signal text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4">
            {isPending ? (
              <StateBox kind="loading">{tr("Tuning in…")}</StateBox>
            ) : isError ? (
              <StateBox kind="error" onRetry={() => void refetch()}>
                {tr("Posts couldn't load.")}
              </StateBox>
            ) : feed.length === 0 ? (
              <StateBox>
                {filter === "repo"
                  ? "No repo threads yet. Open any dossier and scroll to its discussion to start one."
                  : "No posts here yet. Pick a sector room and be the first blip."}
              </StateBox>
            ) : (
              <ol className="relative space-y-1 border-l border-border pl-5">
                {feed.map((p) => (
                  <li key={p.id} className="relative py-3">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[1.6rem] top-5 size-2 rounded-full bg-signal/70"
                    />
                    <div className="flex items-start gap-3">
                      <Avatar name={p.author_name} src={p.author_avatar} />
                      <div className="min-w-0 flex-1">
                        <p className="label-mono flex flex-wrap items-center gap-x-2 text-muted-foreground">
                          <span className="text-foreground">{p.mine ? "You" : p.author_name}</span>
                          <span aria-hidden="true">→</span>
                          <RoomLink room={p.room} />
                          <time
                            dateTime={p.created_at}
                            title={new Date(p.created_at).toUTCString()}
                          >
                            {ago(p.created_at, now)}
                          </time>
                        </p>
                        <p className="mt-1 line-clamp-4 whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {p.body}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <aside className="space-y-12">
          <section aria-labelledby="hot-title">
            <h2 id="hot-title" className="label-mono text-signal">
              <Rich text={msg("// Busiest rooms · 24h")} parts={[]} />
            </h2>
            {stats.hot.length === 0 || stats.hot.every(([, r]) => r.day === 0) ? (
              <p className="mt-4 text-sm text-muted-foreground">
                {isPending
                  ? "Reading the rooms…"
                  : "Every room has been quiet for a day. A good moment to start the conversation."}
              </p>
            ) : (
              <ol className="mt-4 space-y-3">
                {stats.hot
                  .filter(([, r]) => r.day > 0)
                  .map(([room, r], i) => (
                    <li key={room} className="flex items-baseline gap-3">
                      <span className="num w-5 text-muted-foreground">{i + 1}</span>
                      <RoomLink
                        room={room}
                        className="min-w-0 flex-1 truncate text-foreground hover:text-signal"
                      />
                      <span className="label-mono shrink-0 text-muted-foreground">
                        <span className="text-signal">{r.day}</span>{" "}
                        {r.day === 1 ? tr("post") : tr("posts")} · {ago(r.last, now)}
                      </span>
                    </li>
                  ))}
              </ol>
            )}
          </section>

          <section aria-labelledby="rooms-title">
            <h2 id="rooms-title" className="label-mono text-signal">
              <Rich text={msg("// Sector rooms")} parts={[]} />
            </h2>
            <ul className="mt-4 grid grid-cols-1 gap-px bg-border sm:grid-cols-2">
              {SECTOR_NAMES.map((name) => {
                const r = stats.rooms.get(`sector:${name}`);
                return (
                  <li key={name} className="bg-background" style={hueStyle(name)}>
                    <Link
                      to="/sector/$name"
                      params={{ name }}
                      hash="discussion"
                      className="group flex items-center justify-between gap-3 p-4 hover:bg-accent focus-visible:bg-accent"
                    >
                      <span className="hue-text label-mono truncate">
                        {name}
                        <span className="sr-only">
                          {r && r.day === 0 ? " room, last post" : " room,"}
                        </span>
                      </span>
                      <span className="label-mono shrink-0 text-muted-foreground group-hover:text-foreground">
                        {r ? (
                          r.day > 0 ? (
                            <>
                              <span className="text-signal">●</span> {tr("{n} today", { n: r.day })}
                            </>
                          ) : (
                            ago(r.last, now)
                          )
                        ) : (
                          "quiet"
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="text-sm text-muted-foreground">
            <h2 className="label-mono text-signal">
              <Rich text={msg("// How rooms work")} parts={[]} />
            </h2>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>{tr("Anyone can read. Sign in to post.")}</li>
              <li>{tr("Posts are up to 1,000 characters, and you can delete your own.")}</li>
              <li>
                {tr("Found a security problem? Please report it privately, never in a room.")}
              </li>
            </ul>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
              <Rich
                text={msg("<0>How this works</0> <1>Reporting security issues</1>")}
                parts={[
                  <Link
                    to="/docs"
                    hash="community"
                    className="text-signal underline underline-offset-4"
                  />,
                  <Link
                    to="/docs"
                    hash="disclosure"
                    className="text-signal underline underline-offset-4"
                  />,
                ]}
              />
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
