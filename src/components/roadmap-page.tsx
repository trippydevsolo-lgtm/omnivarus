// The Roadmap pages: the main roadmap at /roadmap, future ideas at /roadmap/ideas and community
// requests at /roadmap/requests.
import { msg } from "@/i18n/messages";
import { docsTo } from "@/lib/docs-topics";
import { Rich } from "@/i18n/rich";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sendLivePing } from "@/hooks/use-live";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Breadcrumbs, PageHeader, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import { PageTabs } from "@/components/page-tabs";
import { SectionLabel } from "@/components/repo-bits";
import { hashId } from "@/lib/fold";
import { supabase } from "@/integrations/supabase/client";
import { submitRequest } from "@/lib/roadmap.functions";
import type { SubmitResult } from "@/lib/roadmap.server";
import {
  ALL_ITEMS,
  checkRequest,
  IDEAS,
  matchRoadmap,
  MAX_BODY,
  MAX_PER_DAY,
  MAX_TITLE,
  MIN_ACCOUNT_DAYS,
  MIN_TITLE,
  PHASES,
  STATUS_LABEL,
  type ItemStatus,
  type RoadmapItem,
} from "@/lib/roadmap";
import { useSessionUser } from "@/lib/session";
import { timeAgo } from "@/lib/signals";
import { cn } from "@/lib/utils";
import { useI18n, useT, useTimeAgo } from "@/i18n";

const WRAP = "mx-auto max-w-[100rem] px-4 sm:px-6";
const ANCHOR = "scroll-mt-[calc(var(--header-h)+1.5rem)]";
const A = "text-signal underline underline-offset-4";
const BTN =
  "label-mono inline-flex min-h-9 items-center justify-center border px-3 py-2 transition-colors disabled:opacity-50";
const FIELD = "field mt-1.5 w-full px-3 py-2.5 text-sm text-foreground";

type Totals = Map<string, { votes: number; voted: boolean }>;
type Request = {
  id: string;
  title: string;
  body: string;
  status: string;
  created_at: string;
  mine: boolean;
};

const VOTES_KEY = ["roadmap", "votes"];
const voteWord = (n: number) => `${n} ${n === 1 ? "vote" : "votes"}`;
const REQUESTS_KEY = ["roadmap", "requests"];

const STATUS_STYLE: Record<string, string> = {
  shipped: "border-signal bg-signal text-primary-foreground",
  progress: "border-signal text-signal",
  planned: "border-border text-foreground/80",
  approved: "border-border text-foreground/80",
  pending: "border-dashed border-border text-muted-foreground",
  rejected: "border-warn text-warn",
  idea: "border-dashed border-border text-muted-foreground",
};
const REQUEST_LABEL: Record<string, string> = {
  approved: "Open",
  planned: "Planned",
  shipped: "Shipped",
  pending: "Waiting for review",
  rejected: "Not accepted",
};

function Chip({ kind, children }: { kind: string; children: string }) {
  return <span className={cn("tag shrink-0", STATUS_STYLE[kind])}>{children}</span>;
}

/** Upvote toggle. Totals only; signed-out visitors are sent to sign in. */
function VoteButton({ target, totals, label }: { target: string; totals: Totals; label: string }) {
  const tr = useT();
  const user = useSessionUser();
  const qc = useQueryClient();
  const state = totals.get(target) ?? { votes: 0, voted: false };
  const vote = useMutation({
    mutationFn: async () => {
      if (!user) return;
      const q = state.voted
        ? supabase.from("roadmap_votes").delete().eq("user_id", user.id).eq("target", target)
        : supabase.from("roadmap_votes").insert({ target });
      const { error } = await q;
      if (error) throw error;
    },
    onSuccess: () => {
      sendLivePing({ kind: "roadmap" });
      void qc.invalidateQueries({ queryKey: VOTES_KEY });
    },
    onError: () => toast("Your vote didn't save. Please try again."),
  });
  const cls = cn(
    BTN,
    "num shrink-0 gap-1.5 px-2.5",
    state.voted
      ? "border-signal bg-signal text-primary-foreground"
      : "border-border text-foreground/85 hover:border-signal hover:text-signal",
  );
  const inner = (
    <>
      <ChevronUp className="size-3.5" aria-hidden="true" />
      {state.votes}
    </>
  );
  if (!user) {
    return (
      <Link
        to="/auth"
        className={cls}
        aria-label={tr("Sign in to upvote {label}. {votes}", {
          label,
          votes: voteWord(state.votes),
        })}
      >
        {inner}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={() => vote.mutate()}
      disabled={vote.isPending}
      aria-pressed={state.voted}
      aria-label={`${state.voted ? "Remove your upvote from" : "Upvote"} ${label}. ${voteWord(state.votes)}`}
      className={cls}
    >
      {inner}
    </button>
  );
}

function ItemCard({
  item,
  chip,
  chipLabel,
  totals,
}: {
  item: RoadmapItem;
  chip: string;
  chipLabel: string;
  totals: Totals;
}) {
  const tr = useT();
  return (
    <li
      id={`item-${item.id}`}
      className={cn(
        ANCHOR,
        "flex min-w-0 flex-col gap-3 border-b border-r border-border bg-background p-4 target:bg-surface sm:p-5",
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h4 className="min-w-0 font-sans text-base font-bold leading-snug">{tr(item.title)}</h4>
        <VoteButton target={`item:${item.id}`} totals={totals} label={item.title} />
      </div>
      <p className="text-sm text-muted-foreground">{tr(item.text)}</p>
      <p className="mt-auto">
        <Chip kind={chip}>{chipLabel}</Chip>
      </p>
    </li>
  );
}

export type RoadmapTab = "main" | "ideas" | "requests";

/** Old links such as /roadmap#future pointed at one long page: forward them to the tab. */
const OLD: Record<string, RoadmapTab> = {
  main: "main",
  future: "ideas",
  community: "requests",
  "suggest-title": "requests",
  admin: "requests",
};
const PATH: Record<RoadmapTab, "/roadmap" | "/roadmap/ideas" | "/roadmap/requests"> = {
  main: "/roadmap",
  ideas: "/roadmap/ideas",
  requests: "/roadmap/requests",
};

function useForwardOldAnchors(tab: RoadmapTab) {
  const navigate = useNavigate();
  useEffect(() => {
    const id = hashId(window.location.hash);
    const target = OLD[id];
    if (target && target !== tab) void navigate({ to: PATH[target], replace: true });
  }, [tab, navigate]);
}

export function RoadmapPage({ tab }: { tab: RoadmapTab }) {
  const tr = useT();
  useForwardOldAnchors(tab);
  const user = useSessionUser();
  const votes = useQuery({
    queryKey: [...VOTES_KEY, user?.id ?? "anon"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("roadmap_vote_totals");
      if (error) throw error;
      return data;
    },
  });
  const totals: Totals = useMemo(
    () =>
      new Map(
        (votes.data ?? []).map((v) => [v.target, { votes: Number(v.votes), voted: v.voted }]),
      ),
    [votes.data],
  );
  const requests = useQuery({
    queryKey: [...REQUESTS_KEY, user?.id ?? "anon"],
    queryFn: async (): Promise<Request[]> => {
      const { data, error } = await supabase.rpc("roadmap_requests");
      if (error) throw error;
      return data;
    },
  });
  const admin = useQuery({
    queryKey: ["roadmap", "admin", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      return data === true;
    },
  });

  const count = (s: ItemStatus) =>
    PHASES.reduce((n, p) => n + p.items.filter((i) => i.status === s).length, 0);
  const all = requests.data ?? [];
  const shown = all
    .filter((r) => r.status === "approved" || r.status === "planned" || r.status === "shipped")
    .sort(
      (a, b) =>
        (totals.get(`req:${b.id}`)?.votes ?? 0) - (totals.get(`req:${a.id}`)?.votes ?? 0) ||
        b.created_at.localeCompare(a.created_at),
    );
  const waiting = all.filter((r) => r.mine && (r.status === "pending" || r.status === "rejected"));

  return (
    <div className="pb-20">
      <div className={`${WRAP} pt-12`}>
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              {tab === "main" ? (
                <span>{tr("Roadmap")}</span>
              ) : (
                <Link to="/roadmap">{tr("Roadmap")}</Link>
              )}
              {tab === "ideas" ? <span>{tr("Future ideas")}</span> : null}
              {tab === "requests" ? <span>{tr("Community requested")}</span> : null}
            </Breadcrumbs>
          }
          label={tr("Where Omnivarus is going")}
          title={tr("Roadmap")}
          intro={tr(
            "What is being built now, what comes next over the years, the ideas that would need funding and a team, and what the community has asked for.",
          )}
        />
        {tab === "main" ? (
          <TileGrid className="mt-8">
            <Tile
              label={tr("Shipped")}
              value={count("shipped")}
              tone="signal"
              hint={tr("On the main roadmap")}
            />
            <Tile
              label={tr("In progress")}
              value={count("progress")}
              hint={tr("Being built or checked")}
            />
            <Tile label={tr("Planned")} value={count("planned")} hint={tr("Across five phases")} />
            <Tile label={tr("Ideas")} value={IDEAS.length} hint={tr("Not promises")} />
          </TileGrid>
        ) : null}
        <PageTabs
          label={tr("Roadmap pages")}
          tabs={[
            { id: "main", label: tr("Main roadmap"), to: "/roadmap" },
            { id: "ideas", label: tr("Future ideas"), to: "/roadmap/ideas" },
            { id: "requests", label: tr("Community requested"), to: "/roadmap/requests" },
          ]}
          current={tab}
          className="mt-8"
        />
      </div>

      {/* Main roadmap */}
      {tab === "main" ? (
        <section id="main" className={cn(WRAP, ANCHOR, "mt-12")}>
          <SectionLabel>{tr("Main roadmap")}</SectionLabel>
          <h2 className="display-lg mt-2 uppercase">
            <Rich text={msg("Ten years, five phases")} parts={[]} />
          </h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            <Rich
              text={msg(
                "Time spans are aims, not deadlines. A status is changed only when the work is live and checked.",
              )}
              parts={[]}
            />
          </p>
          <RoadmapGraph totals={totals} />
        </section>
      ) : null}

      {/* Future ideas */}
      {tab === "ideas" ? (
        <section id="future" className={cn(ANCHOR, "mt-12")}>
          <div className={WRAP}>
            <SectionLabel>{tr("Future roadmap")}</SectionLabel>
            <h2 className="display-lg mt-2 uppercase">
              <Rich text={msg("Ideas, not promises")} parts={[]} />
            </h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              <Rich
                text={msg(
                  "These are things Omnivarus may build with funding and a team. None has a date, and none is guaranteed to happen. Upvotes show which ones people want most.",
                )}
                parts={[]}
              />
            </p>
            <h3 className="sr-only">{tr("Idea list")}</h3>
            <ul className="mt-8 grid grid-cols-1 border-l border-t border-border sm:grid-cols-2 lg:grid-cols-3">
              {IDEAS.map((item) => (
                <ItemCard key={item.id} item={item} chip="idea" chipLabel="Idea" totals={totals} />
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* Community */}
      {tab === "requests" ? (
        <section id="community" className={cn(WRAP, ANCHOR, "mt-12")}>
          <SectionLabel>{tr("Community requested")}</SectionLabel>
          <h2 className="display-lg mt-2 uppercase">
            <Rich text={msg("Asked for by you")} parts={[]} />
          </h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            <Rich
              text={msg(
                "Signed-in visitors can suggest a feature and upvote others. Only approved requests are listed, without names. Being listed or upvoted is not a promise to build it. <0>How requests are checked, and what the check can't do</0>",
              )}
              parts={[<Link {...docsTo("roadmap")} className={A} />]}
            />
          </p>
          <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
            <div className="min-w-0">
              {requests.isPending ? (
                <StateBox kind="loading">{tr("Loading requests")}</StateBox>
              ) : requests.isError ? (
                <StateBox kind="error" onRetry={() => void requests.refetch()}>
                  {tr("Requests couldn't be loaded.")}
                </StateBox>
              ) : shown.length === 0 ? (
                <StateBox>{tr("No approved requests yet. Yours could be the first.")}</StateBox>
              ) : (
                <ul className="border-t border-border">
                  {shown.map((r) => (
                    <RequestRow key={r.id} r={r} totals={totals} />
                  ))}
                </ul>
              )}
              {waiting.length > 0 ? (
                <Panel
                  title={tr("Your suggestions")}
                  note="Only you and the admins can see these."
                  className="mt-10"
                >
                  <ul className="border-t border-border">
                    {waiting.map((r) => (
                      <RequestRow key={r.id} r={r} totals={totals} own />
                    ))}
                  </ul>
                </Panel>
              ) : null}
            </div>
            <SuggestForm requests={all} totals={totals} />
          </div>
        </section>
      ) : null}

      {tab === "requests" && admin.data === true ? (
        <p className="mt-16">
          <Rich
            text={msg(
              "<0>Admin: repo reports and malware guard log</0> <1>Admin: maintenance banner</1> <2>Admin: look-alike groups</2>",
            )}
            parts={[
              <Link
                to="/admin/reports"
                className="label-mono text-signal underline underline-offset-4"
              />,
              <Link
                to="/admin/site"
                className="label-mono ml-6 text-signal underline underline-offset-4"
              />,
              <Link
                to="/admin/clusters"
                className="label-mono ml-6 text-signal underline underline-offset-4"
              />,
            ]}
          />
        </p>
      ) : null}
      {tab === "requests" && admin.data === true ? <AdminPanel /> : null}
    </div>
  );
}

/** The phase to open first: the earliest one with work not yet shipped. */
type Row = { item: RoadmapItem; phase: number };

/** Shipped items of a phase keep their written order, dated ones after undated ones, oldest first;
 * then the open work, then the planned work. Dates only come from our own records. */
function ordered(items: RoadmapItem[]): RoadmapItem[] {
  const rank = (i: RoadmapItem) => (i.status === "shipped" ? 0 : i.status === "progress" ? 1 : 2);
  return items
    .map((item, n) => ({ item, n }))
    .sort(
      (a, b) =>
        rank(a.item) - rank(b.item) ||
        (a.item.date ?? "").localeCompare(b.item.date ?? "") ||
        a.n - b.n,
    )
    .map((x) => x.item);
}

/** Shipped rows of the first phase shown before the rest fold away. */
const SHOW_SHIPPED = 6;

// English reads "19 Dec 2026" across the site, not the US order.
const fmtDay = (day: string, tag: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(tag.startsWith("en") ? "en-GB" : tag, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

/** The node on the rail: a filled square for shipped, a ring on its own branch lane for work in
 * progress, a dashed square for planned. Decorative: the status is also written in words. */
function Node({ status }: { status: ItemStatus }) {
  if (status === "progress") {
    return (
      <>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 28"
          className="absolute start-[11px] top-0 h-7 w-6 text-signal rtl:-scale-x-100"
        >
          <path d="M1 0 C1 14, 17 8, 17 22" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        <span
          aria-hidden="true"
          className="absolute start-[22px] top-[22px] size-3 border-2 border-signal bg-background"
        />
      </>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute start-[6px] size-3",
        status === "shipped"
          ? "top-[15px] bg-signal"
          : "top-[22px] border-2 border-dashed border-muted-foreground bg-background",
      )}
    />
  );
}

/** One stretch of the rail: solid green up to today, dashed after it. */
function Rail({ live, last }: { live: boolean; last?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute start-[11px] top-0 w-0 border-s-2",
        last ? "h-6" : "bottom-0",
        live ? "border-signal" : "border-dashed border-border",
      )}
    />
  );
}

/**
 * The main roadmap as a commit graph: one rail from the first shipped item to the last planned one.
 * Shipped items sit on the solid part as one-line commits you can open; a HEAD marker shows today;
 * work in progress branches off; planned work sits on the dashed part as cards. Old #phase and
 * #item links still land on the right row.
 */
function RoadmapGraph({ totals }: { totals: Totals }) {
  const tr = useT();
  const { tag } = useI18n();
  const [more, setMore] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const phases = useMemo(() => PHASES.map((p) => ({ ...p, items: ordered(p.items) })), []);
  const firstShipped = (phases[0]?.items ?? []).filter((i) => i.status === "shipped");
  const hidden = more ? 0 : Math.max(0, firstShipped.length - SHOW_SHIPPED);
  const folded = new Set(firstShipped.slice(0, hidden).map((i) => i.id));
  // HEAD sits after the last shipped row of the whole roadmap.
  const rows: Row[] = phases.flatMap((p, phase) => p.items.map((item) => ({ item, phase })));
  const lastShipped = rows.map((r) => r.item.status).lastIndexOf("shipped");
  const headAfter = rows[lastShipped]?.item.id;
  const headPhase = rows[lastShipped]?.phase ?? 0;

  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1)).replace(/^item-/, "");
      if (!firstShipped.some((i) => i.id === id)) return;
      setMore(true);
      setTarget(id);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
    // firstShipped is built from constant data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Open and scroll to a linked row once the folded rows are on the page.
  useEffect(() => {
    if (!target || !more) return;
    const el = document.getElementById(`item-${target}`);
    el?.querySelector("details")?.setAttribute("open", "");
    el?.scrollIntoView({ block: "start" });
    setTarget(null);
  }, [target, more]);

  return (
    <div className="mt-8 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
      <aside className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
        <nav
          aria-label={tr("Jump to a phase")}
          className="no-scrollbar -mx-1 overflow-x-auto lg:mx-0 lg:overflow-visible"
        >
          <ol className="flex min-w-max gap-1 px-1 lg:min-w-0 lg:flex-col lg:gap-0 lg:border-s lg:border-border lg:px-0">
            {phases.map((p, i) => {
              const done = p.items.filter((it) => it.status === "shipped").length;
              return (
                <li key={p.id}>
                  <a
                    href={`#${p.id}`}
                    className="flex min-h-11 flex-col justify-center border-b-2 border-transparent px-3 py-1.5 hover:border-signal hover:text-signal lg:-ms-px lg:border-b-0 lg:border-s-2 lg:py-2.5"
                  >
                    <span className="num text-xs text-muted-foreground">
                      {tr("Phase {n}", { n: i + 1 })}
                    </span>
                    <span className="label-mono">{p.name}</span>
                    <span className="num text-xs text-muted-foreground">
                      {tr("{done}/{total} shipped", { done, total: p.items.length })}
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground lg:mt-8 lg:flex-col">
          {(["shipped", "progress", "planned"] as const).map((s) => (
            <li key={s} className="relative min-h-6 ps-8">
              <span aria-hidden="true" className="absolute inset-y-0 start-0 w-7">
                {s === "progress" ? (
                  <span className="absolute start-[6px] top-[6px] size-3 border-2 border-signal" />
                ) : (
                  <span
                    className={cn(
                      "absolute start-[6px] top-[6px] size-3",
                      s === "shipped"
                        ? "bg-signal"
                        : "border-2 border-dashed border-muted-foreground",
                    )}
                  />
                )}
              </span>
              {tr(STATUS_LABEL[s])}
            </li>
          ))}
        </ul>
      </aside>

      <ol aria-label={tr("Roadmap timeline")} className="mt-6 min-w-0 max-w-5xl lg:mt-0">
        {phases.map((phase, pi) => {
          const live = pi <= headPhase;
          const done = phase.items.filter((it) => it.status === "shipped").length;
          return (
            <li key={phase.id}>
              {/* Phase header: the branch name, the aim and how much of it is live. */}
              <div id={phase.id} className={cn(ANCHOR, "relative ps-12 pb-6 pt-2")}>
                <Rail live={live} />
                <span
                  aria-hidden="true"
                  className={cn(
                    "num absolute start-0 top-3 grid size-6 place-items-center text-[0.625rem] font-bold",
                    live
                      ? "bg-signal text-primary-foreground"
                      : "border-2 border-border bg-background text-muted-foreground",
                  )}
                >
                  {pi + 1}
                </span>
                <p className="num text-xs text-muted-foreground" dir="ltr">
                  phase-{pi + 1}/{phase.id}
                </p>
                <h3 className="display-md mt-1 uppercase">{phase.name}</h3>
                <p className="label-mono mt-2 text-foreground/80">
                  {phase.when} ·{" "}
                  <span className={done === phase.items.length ? "text-signal" : undefined}>
                    {tr("{done}/{total} shipped", { done, total: phase.items.length })}
                  </span>
                </p>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{phase.aim}</p>
              </div>

              <ol>
                {pi === 0 && hidden > 0 ? (
                  <li className="relative ps-12 pb-3">
                    <Rail live />
                    <button
                      type="button"
                      onClick={() => setMore(true)}
                      className={cn(
                        BTN,
                        "border-border text-foreground/85 hover:border-signal hover:text-signal",
                      )}
                    >
                      {tr("Show {n} earlier", { n: hidden })}
                    </button>
                  </li>
                ) : null}
                {phase.items
                  .filter((item) => !folded.has(item.id))
                  .map((item, n, list) => {
                    const status = item.status ?? "planned";
                    const lastRow = pi === phases.length - 1 && n === list.length - 1;
                    return (
                      <GraphRow
                        key={item.id}
                        item={item}
                        status={status}
                        live={status === "shipped"}
                        last={lastRow}
                        totals={totals}
                        tag={tag}
                        head={item.id === headAfter}
                      />
                    );
                  })}
              </ol>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function GraphRow({
  item,
  status,
  live,
  last,
  head,
  totals,
  tag,
}: {
  item: RoadmapItem;
  status: ItemStatus;
  live: boolean;
  last: boolean;
  head: boolean;
  totals: Totals;
  tag: string;
}) {
  const tr = useT();
  return (
    <>
      <li
        id={`item-${item.id}`}
        className={cn(
          ANCHOR,
          "relative pb-3 target:[&>div]:bg-surface",
          status === "progress" ? "ps-14" : "ps-12",
        )}
      >
        <Rail live={live} last={last} />
        <Node status={status} />
        {status === "shipped" ? (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border py-2">
            <details className="group min-w-0">
              <summary className="flex min-h-9 cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-0.5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 break-words font-sans text-base font-bold">
                  {tr(item.title)}
                </span>
                {item.date ? (
                  <time dateTime={item.date} className="num text-xs text-signal">
                    {fmtDay(item.date, tag)}
                  </time>
                ) : null}
                <span className="num text-xs text-muted-foreground" dir="ltr">
                  {item.id}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="size-3.5 self-center text-muted-foreground transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="mt-1 pb-1 text-sm text-muted-foreground">{tr(item.text)}</p>
            </details>
            <VoteButton target={`item:${item.id}`} totals={totals} label={item.title} />
          </div>
        ) : (
          <div className="card p-0">
            <span className="card-tab" data-tone={status === "progress" ? "signal" : undefined}>
              {tr(STATUS_LABEL[status])}
            </span>
            <div className="flex flex-col gap-2 p-4 pt-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <h4 className="min-w-0 break-words font-sans text-base font-bold leading-snug">
                  {tr(item.title)}
                </h4>
                <VoteButton target={`item:${item.id}`} totals={totals} label={item.title} />
              </div>
              <p className="text-sm text-muted-foreground">{tr(item.text)}</p>
            </div>
          </div>
        )}
      </li>
      {head ? (
        <li className="relative ps-12 pb-6 pt-3">
          <span
            aria-hidden="true"
            className="absolute start-[11px] top-0 h-1/2 w-0 border-s-2 border-signal"
          />
          <span
            aria-hidden="true"
            className="absolute start-[11px] bottom-0 top-1/2 w-0 border-s-2 border-dashed border-border"
          />
          <span
            aria-hidden="true"
            className="absolute start-[3px] top-1/2 size-[1.125rem] -translate-y-1/2 border-2 border-signal bg-background"
          />
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="card-tab" data-tone="signal" dir="ltr">
              HEAD → main
            </span>
            <span className="label-mono text-signal">{tr("You are here")}</span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {tr("Above this line is live and checked. Below it is not built yet.")}
          </p>
        </li>
      ) : null}
    </>
  );
}

function RequestRow({ r, totals, own }: { r: Request; totals: Totals; own?: boolean }) {
  const tr = useT();
  const ago = useTimeAgo();
  return (
    <li
      id={`req-${r.id}`}
      className={cn(
        ANCHOR,
        "grid grid-cols-[auto_minmax(0,1fr)] gap-4 border-b border-border py-4 target:bg-surface",
      )}
    >
      {own ? (
        <span aria-hidden="true" className="w-12" />
      ) : (
        <VoteButton target={`req:${r.id}`} totals={totals} label={r.title} />
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h3 className="min-w-0 break-words font-sans text-base font-bold">{r.title}</h3>
          <Chip kind={r.status}>{REQUEST_LABEL[r.status] ?? r.status}</Chip>
          {r.mine && !own ? (
            <span className="label-mono text-muted-foreground">{tr("Yours")}</span>
          ) : null}
        </div>
        {r.body ? (
          <p className="mt-1.5 whitespace-pre-line break-words text-sm text-muted-foreground">
            {r.body}
          </p>
        ) : null}
        <p className="label-mono mt-2 text-muted-foreground">{ago(r.created_at, Date.now())}</p>
      </div>
    </li>
  );
}

function SuggestForm({ requests, totals }: { requests: Request[]; totals: Totals }) {
  const tr = useT();
  const user = useSessionUser();
  const qc = useQueryClient();
  const send = useServerFn(submitRequest);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [result, setResult] = useState<SubmitResult | null>(null);

  // The same check the server runs, shown while typing. The server's answer is the one that counts.
  const preview = useMemo(
    () =>
      title.trim().length >= MIN_TITLE
        ? checkRequest(
            title.trim(),
            body.trim(),
            requests.filter((r) => r.status !== "rejected"),
          )
        : null,
    [title, body, requests],
  );
  const submit = useMutation({
    mutationFn: () => send({ data: { title, body } }),
    onSuccess: (res) => {
      setResult(res);
      if (res.outcome !== "blocked" && res.outcome !== "planned") {
        setTitle("");
        setBody("");
      }
      void qc.invalidateQueries({ queryKey: REQUESTS_KEY });
      void qc.invalidateQueries({ queryKey: VOTES_KEY });
    },
    onError: () => toast("Your suggestion didn't send. Please try again."),
  });

  const plannedId =
    result?.outcome === "planned"
      ? result.itemId
      : preview?.kind === "planned"
        ? preview.itemId
        : null;
  const planned = plannedId ? ALL_ITEMS.find((i) => i.id === plannedId) : undefined;
  const dupId = preview?.kind === "duplicate" ? preview.requestId : null;
  const blocked =
    preview?.kind === "blocked" && preview.rule !== "too-short" ? preview.reason : null;

  return (
    <aside
      aria-labelledby="suggest-title"
      className="min-w-0 self-start border border-signal bg-background p-5 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]"
    >
      <h3 id="suggest-title" className="display-sm uppercase">
        <Rich text={msg("Suggest a feature")} parts={[]} />
      </h3>
      {!user ? (
        <p className="mt-3 text-sm text-muted-foreground">
          <Rich
            text={msg(
              "<0>Sign in</0> to suggest a feature or upvote one. Reading the roadmap needs no account.",
            )}
            parts={[<Link to="/auth" className={A} />]}
          />
        </p>
      ) : (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            setResult(null);
            submit.mutate();
          }}
        >
          <label className="label-mono block text-foreground/85" htmlFor="req-title">
            <Rich text={msg("What would you like?")} parts={[]} />
          </label>
          <input
            id="req-title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setResult(null);
            }}
            maxLength={MAX_TITLE}
            required
            minLength={MIN_TITLE}
            placeholder={tr("Keyboard shortcuts in the screener")}
            className={FIELD}
          />
          <label className="label-mono mt-4 block text-foreground/85" htmlFor="req-body">
            <Rich text={msg("Details (optional)")} parts={[]} />
          </label>
          <textarea
            id="req-body"
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              setResult(null);
            }}
            maxLength={MAX_BODY}
            rows={4}
            placeholder={tr("Who is it for, and what problem does it solve?")}
            className={FIELD}
          />

          <div aria-live="polite" className="mt-3 space-y-3 text-sm">
            {planned && !(result && result.outcome !== "planned") ? (
              <div className="border border-signal p-3">
                <p className="font-bold text-signal">{tr("Already planned")}</p>
                <p className="mt-1 text-muted-foreground">
                  <Rich
                    text={
                      planned.where === "main"
                        ? msg(
                            "This looks like <0>{title}</0> on the main roadmap. Upvote it instead of sending a duplicate.",
                          )
                        : msg(
                            "This looks like <0>{title}</0> on the future roadmap. Upvote it instead of sending a duplicate.",
                          )
                    }
                    vars={{ title: tr(planned.title) }}
                    parts={[<a href={`#item-${planned.id}`} className={A} />]}
                  />
                </p>
                <div className="mt-2">
                  <VoteButton target={`item:${planned.id}`} totals={totals} label={planned.title} />
                </div>
              </div>
            ) : null}
            {!result && dupId ? (
              <p className="well p-3 text-muted-foreground">
                <Rich
                  text={msg(
                    "A similar request already exists: <0>{title}</0>. Sending this adds your upvote to it.",
                  )}
                  vars={{ title: preview?.kind === "duplicate" ? preview.requestTitle : "" }}
                  parts={[<a href={`#req-${dupId}`} className={A} />]}
                />
              </p>
            ) : null}
            {!result && blocked ? (
              <p role="alert" className="border border-warn p-3 text-warn">
                {blocked}
              </p>
            ) : null}
            {result?.outcome === "blocked" ? (
              <p role="alert" className="border border-warn p-3 text-warn">
                {tr("Not sent.")} {tr(result.reason)}
              </p>
            ) : null}
            {result?.outcome === "merged" ? (
              <p className="border border-signal p-3 text-foreground">
                <Rich
                  text={msg(
                    "Someone already asked for this: <0>{title}</0>. Your upvote was added to it.",
                  )}
                  vars={{ title: result.requestTitle }}
                  parts={[<a href={`#req-${result.requestId}`} className={A} />]}
                />
              </p>
            ) : null}
            {result?.outcome === "approved" ? (
              <p className="border border-signal p-3 text-foreground">
                <Rich
                  text={msg("Thanks. Your suggestion passed the checks and is <0>listed now</0>.")}
                  parts={[<a href={`#req-${result.requestId}`} className={A} />]}
                />
              </p>
            ) : null}
            {result?.outcome === "queued" ? (
              <p className="border border-signal p-3 text-foreground">
                <Rich
                  text={msg(
                    'Thanks. Your suggestion passed the checks and is waiting for an admin to review it. You can see it under "Your suggestions".',
                  )}
                  parts={[]}
                />
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={
              submit.isPending ||
              title.trim().length < MIN_TITLE ||
              Boolean(blocked) ||
              Boolean(planned && !result)
            }
            className={cn(
              BTN,
              "mt-4 w-full border-signal text-signal hover:bg-signal hover:text-primary-foreground",
            )}
          >
            {submit.isPending ? tr("Checking") : dupId ? tr("Add my upvote") : tr("Check and send")}
          </button>
          <p className="mt-3 text-xs text-muted-foreground">
            {tr(
              "Checked automatically by keyword and word matching, no AI. Up to {max} a day. Accounts under {days} days old go to review first.",
              { max: MAX_PER_DAY, days: MIN_ACCOUNT_DAYS },
            )}{" "}
            <Link {...docsTo("roadmap")} className={A}>
              {tr("House rules and limits")}
            </Link>
          </p>
        </form>
      )}
    </aside>
  );
}

// ---- Admin tools: rendered only for admins; the data behind them is admin-only in the database. ----

const ADMIN_STATUSES = [
  ["approved", "Approve"],
  ["planned", "Planned"],
  ["shipped", "Shipped"],
  ["rejected", "Reject"],
] as const;

function AdminPanel() {
  const ago = useTimeAgo();
  const tr = useT();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const queue = useQuery({
    queryKey: ["roadmap", "admin", "queue"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feature_requests")
        .select("id, title, body, status, auto, reason, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  const log = useQuery({
    queryKey: ["roadmap", "admin", "log"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("request_log")
        .select("id, title, decision, reason, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["roadmap"] });
  };
  const setStatus = useMutation({
    mutationFn: async ({ id, status, reason }: { id: string; status: string; reason: string }) => {
      const { error } = await supabase
        .from("feature_requests")
        .update({ status, auto: false, reason: reason || null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast("That change didn't save."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("feature_requests").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast("That request couldn't be removed."),
  });

  const rows = (queue.data ?? []).filter((r) => filter === "all" || r.status === "pending");
  const pending = (queue.data ?? []).filter((r) => r.status === "pending").length;

  return (
    <section id="admin" aria-labelledby="admin-title" className={cn(WRAP, ANCHOR, "mt-20")}>
      <SectionLabel>{tr("Admins only")}</SectionLabel>
      <h2 id="admin-title" className="display-lg mt-2 uppercase">
        <Rich text={msg("Request review")} parts={[]} />
      </h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        <Rich
          text={msg(
            "Only admin accounts see this section. Approve only requests that don't conflict with the main or future roadmap.",
          )}
          parts={[]}
        />
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {(["pending", "all"] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              BTN,
              filter === f
                ? "border-signal bg-signal text-primary-foreground"
                : "border-border text-foreground/85 hover:border-signal",
            )}
          >
            {f === "pending"
              ? tr("Waiting ({pending})", { pending })
              : tr("All ({queue})", { queue: queue.data?.length ?? 0 })}
          </button>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-10 xl:grid-cols-2">
        <Panel title={tr("Requests")}>
          {queue.isPending ? (
            <StateBox kind="loading">{tr("Loading")}</StateBox>
          ) : rows.length === 0 ? (
            <StateBox>{tr("Nothing here.")}</StateBox>
          ) : (
            <ul className="border-t border-border">
              {rows.map((r) => (
                <AdminRow
                  key={r.id}
                  r={r}
                  busy={setStatus.isPending || remove.isPending}
                  onStatus={(status, reason) => setStatus.mutate({ id: r.id, status, reason })}
                  onRemove={() => remove.mutate(r.id)}
                />
              ))}
            </ul>
          )}
        </Panel>
        <Panel
          title={tr("Decision log")}
          note="Every automatic decision and admin change, newest first (last 100)."
        >
          {log.isPending ? (
            <StateBox kind="loading">{tr("Loading")}</StateBox>
          ) : (log.data ?? []).length === 0 ? (
            <StateBox>{tr("No decisions logged yet.")}</StateBox>
          ) : (
            <ul
              className="max-h-[40rem] overflow-y-auto border-t border-border"
              tabIndex={0}
              aria-label={tr("Decision log")}
            >
              {(log.data ?? []).map((l) => (
                <li key={l.id} className="border-b border-border py-3 text-sm">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span
                      className={cn(
                        "label-mono",
                        l.decision === "blocked" ? "text-warn" : "text-signal",
                      )}
                    >
                      {l.decision}
                    </span>
                    <span className="label-mono text-muted-foreground">
                      {ago(l.created_at, Date.now())}
                    </span>
                  </p>
                  <p className="mt-1 break-words font-bold">{tr(l.title)}</p>
                  {l.reason ? (
                    <p className="mt-0.5 break-words text-muted-foreground">{l.reason}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </section>
  );
}

function AdminRow({
  r,
  busy,
  onStatus,
  onRemove,
}: {
  r: {
    id: string;
    title: string;
    body: string;
    status: string;
    auto: boolean;
    reason: string | null;
    created_at: string;
  };
  busy: boolean;
  onStatus: (status: string, reason: string) => void;
  onRemove: () => void;
}) {
  const ago = useTimeAgo();
  const tr = useT();
  const [reason, setReason] = useState("");
  const overlap = matchRoadmap(r.title, r.body);
  return (
    <li className="border-b border-border py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h3 className="min-w-0 break-words font-sans text-base font-bold">{r.title}</h3>
        <Chip kind={r.status}>{REQUEST_LABEL[r.status] ?? r.status}</Chip>
        {r.auto ? (
          <span className="label-mono text-muted-foreground">{tr("Automatic")}</span>
        ) : null}
      </div>
      {r.body ? (
        <p className="mt-1.5 whitespace-pre-line break-words text-sm text-muted-foreground">
          {r.body}
        </p>
      ) : null}
      <p className="mt-2 text-xs text-muted-foreground">
        {ago(r.created_at, Date.now())}
        {r.reason ? ` · ${r.reason}` : ""}
      </p>
      {overlap ? (
        <p className="mt-2 text-xs text-warn">
          {tr('Overlaps the roadmap item "{title}".', { title: tr(overlap.title) })}
        </p>
      ) : null}
      <label className="sr-only" htmlFor={`reason-${r.id}`}>
        {tr("Reason for {title}", { title: r.title })}
      </label>
      <input
        id={`reason-${r.id}`}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={200}
        placeholder={tr("Reason (optional, logged)")}
        className={cn(FIELD, "mt-3")}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {ADMIN_STATUSES.filter(([s]) => s !== r.status).map(([status, label]) => (
          <button
            key={status}
            type="button"
            disabled={busy}
            onClick={() => onStatus(status, reason.trim())}
            className={cn(
              BTN,
              status === "rejected"
                ? "border-warn text-warn hover:bg-warn hover:text-background"
                : "border-signal text-signal hover:bg-signal hover:text-primary-foreground",
            )}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (window.confirm(tr('Remove "{title}" for good?', { title: r.title }))) onRemove();
          }}
          className={cn(
            BTN,
            "border-border text-muted-foreground hover:border-warn hover:text-warn",
          )}
        >
          {tr("Remove")}
        </button>
      </div>
    </li>
  );
}
