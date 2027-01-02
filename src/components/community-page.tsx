// The Community pages: the latest posts at /community and the rooms at /community/rooms.
import { msg } from "@/i18n/messages";
import { docsTo } from "@/lib/docs-topics";
import { Rich } from "@/i18n/rich";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Breadcrumbs, PageHeader, StateBox } from "@/components/kit";
import { PageTabs } from "@/components/page-tabs";
import { hueStyle } from "@/components/repo-bits";
import { supabase } from "@/integrations/supabase/client";
import { SECTOR_NAMES } from "@/lib/sectors";
import { timeAgo } from "@/lib/signals";
import { useTimeAgo, useT, useNum } from "@/i18n";

/** How many recent posts the page reads to work out room activity. The feed caps at 200. */
const SAMPLE = 200;
const DAY = 86_400_000;

type Filter = "all" | "sector" | "repo";
const FILTERS: [Filter, string][] = [
  ["all", msg("All rooms")],
  ["sector", msg("Sector rooms")],
  ["repo", msg("Repo threads")],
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
      className="avatar size-8 shrink-0"
    />
  ) : (
    <span
      aria-hidden="true"
      className="avatar flex size-8 shrink-0 items-center justify-center font-mono text-xs text-signal"
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export type CommunityTab = "posts" | "rooms";

export function CommunityPage({ tab }: { tab: CommunityTab }) {
  const tr = useT();
  const num = useNum();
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
            {tab === "posts" ? (
              <span>{tr("Community")}</span>
            ) : (
              <Link to="/community">{tr("Community")}</Link>
            )}
            {tab === "rooms" ? <span>{tr("Rooms")}</span> : null}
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
        className="card mt-10 grid grid-cols-2 sm:grid-cols-4 [&>*]:shadow-[-1px_-1px_0_0_var(--border)]"
      >
        {[
          [tr("Posts · 24h"), isPending ? "…" : num(stats.day)],
          [tr("People posting · 24h"), isPending ? "…" : num(stats.people)],
          [tr("Active rooms · 24h"), isPending ? "…" : num(stats.active24)],
          [tr("Sector rooms · plus one per repo"), num(SECTOR_NAMES.length)],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0 p-4">
            <p className="num-display text-2xl text-foreground">{value}</p>
            <p className="label-mono mt-1 break-words text-muted-foreground">{label}</p>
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

      <PageTabs
        label={tr("Community pages")}
        tabs={[
          { id: "posts", label: tr("Latest posts"), to: "/community" },
          { id: "rooms", label: tr("Rooms"), to: "/community/rooms" },
        ]}
        current={tab}
        className="mt-8"
      />

      {tab === "posts" ? (
        <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section aria-labelledby="feed-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="feed-title" className="label-mono text-muted-foreground">
                <Rich text={msg("// Latest posts")} parts={[]} />
              </h2>
              <div
                role="group"
                aria-label={tr("Show posts from")}
                className="well flex gap-0.5 p-0.5"
              >
                {FILTERS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                    className={`label-mono px-3 py-1.5 ${filter === key ? "is-on" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {tr(label)}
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
                    ? tr(
                        "No repo threads yet. Open any dossier and scroll to its discussion to start one.",
                      )
                    : tr("No posts here yet. Pick a sector room and be the first blip.")}
                </StateBox>
              ) : (
                <ol className="card relative space-y-1 py-2 ps-10 pe-5 before:absolute before:inset-y-4 before:start-5 before:w-px before:bg-border">
                  {feed.map((p) => (
                    <li key={p.id} className="relative py-3">
                      <span
                        aria-hidden="true"
                        className="absolute -start-[1.5625rem] top-5 size-2 rounded-full bg-signal/70"
                      />
                      <div className="flex items-start gap-3">
                        <Avatar name={p.author_name} src={p.author_avatar} />
                        <div className="min-w-0 flex-1">
                          <p className="label-mono flex flex-wrap items-center gap-x-2 text-muted-foreground">
                            <span className="text-foreground">
                              {p.mine ? "You" : p.author_name}
                            </span>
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

          <aside>
            <section className="card p-5 text-sm text-muted-foreground">
              <h2 className="label-mono text-muted-foreground">
                <Rich text={msg("// How rooms work")} parts={[]} />
              </h2>
              <ul className="mt-3 list-disc space-y-1 ps-5">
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
                      {...docsTo("community")}
                      className="text-signal underline underline-offset-4"
                    />,
                    <Link
                      {...docsTo("disclosure")}
                      className="text-signal underline underline-offset-4"
                    />,
                  ]}
                />
              </p>
            </section>
          </aside>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <section aria-labelledby="hot-title">
            <h2 id="hot-title" className="label-mono text-muted-foreground">
              <Rich text={msg("// Busiest rooms · 24h")} parts={[]} />
            </h2>
            {stats.hot.length === 0 || stats.hot.every(([, r]) => r.day === 0) ? (
              <StateBox kind={isPending ? "loading" : "empty"} className="mt-4">
                {isPending
                  ? tr("Reading the rooms…")
                  : tr(
                      "Every room has been quiet for a day. A good moment to start the conversation.",
                    )}
              </StateBox>
            ) : (
              <ol className="card mt-4 space-y-3 p-5">
                {stats.hot
                  .filter(([, r]) => r.day > 0)
                  .map(([room, r], i) => (
                    <li key={room} className="flex items-baseline gap-3">
                      <span className="num w-5 text-muted-foreground">{i + 1}</span>
                      <RoomLink
                        room={room}
                        className="min-w-0 flex-1 break-words text-foreground hover:text-signal"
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
            <h2 id="rooms-title" className="label-mono text-muted-foreground">
              <Rich text={msg("// Sector rooms")} parts={[]} />
            </h2>
            <ul className="card mt-4 grid grid-cols-1 sm:grid-cols-2 [&>*]:shadow-[-1px_-1px_0_0_var(--border)]">
              {SECTOR_NAMES.map((name) => {
                const r = stats.rooms.get(`sector:${name}`);
                return (
                  <li key={name} className="min-w-0" style={hueStyle(name)}>
                    <Link
                      to="/sector/$name"
                      params={{ name }}
                      hash="discussion"
                      className="group flex items-center justify-between gap-3 p-4 hover:bg-accent focus-visible:bg-accent"
                    >
                      <span className="hue-text label-mono min-w-0 break-words">
                        {name}
                        <span className="sr-only">
                          {r && r.day === 0 ? tr(" room, last post") : tr(" room,")}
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
                          tr("quiet")
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
