import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sendLivePing } from "@/hooks/use-live";
import { Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { StateBox } from "@/components/kit";
import { TranslateControl } from "@/components/translate-control";
import { SectionLabel } from "@/components/repo-bits";
import { getSupabase } from "@/integrations/supabase/lazy";
import { SIGNAL_KINDS } from "@/lib/pulse";
import { postErrorText } from "@/lib/posting";
import { useSessionUser } from "@/lib/session";
import { timeAgo } from "@/lib/signals";

import { useT, useTimeAgo } from "@/i18n";
export const repoRoom = (fullName: string) => `repo:${fullName.toLowerCase()}`;
export const sectorRoom = (sector: string) => `sector:${sector}`;

const MAX = 1000;

/** A discussion room. Anyone can read; signed-in visitors can post and delete their own posts. */
export function Discussion({ room, title, intro }: { room: string; title: string; intro: string }) {
  const ago = useTimeAgo();
  const tr = useT();
  const user = useSessionUser();
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const key = ["community", "room", room];

  const {
    data: messages,
    isPending,
    isError,
    refetch,
    dataUpdatedAt,
  } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const supabase = await getSupabase();
      // The table itself is private; this feed returns only the public parts of each post.
      const { data, error } = await supabase.rpc("room_messages", {
        room_name: room,
        max_rows: 50,
      });
      if (error) throw error;
      return data;
    },
    // Live pings refresh the room the moment someone posts; this is only a fallback.
    refetchInterval: 2 * 60_000,
  });

  const done = () => {
    sendLivePing({ kind: "room", room });
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ["community", "latest"] });
  };
  const post = useMutation({
    mutationFn: async (text: string) => {
      const supabase = await getSupabase();
      const { error } = await supabase.from("messages").insert({ room, body: text });
      if (error) throw error;
    },
    onSuccess: () => {
      setBody("");
      done();
      toast("Posted.");
    },
    onError: (e) => toast(postErrorText(e)),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const supabase = await getSupabase();
      const { error } = await supabase.from("messages").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      setConfirming(null);
      done();
      toast("Post deleted.");
    },
    onError: () => toast("That post couldn't be deleted."),
  });

  const now = dataUpdatedAt || Date.now();
  const text = body.trim();
  const left = MAX - body.length;
  const people = new Set((messages ?? []).map((m) => m.author_name)).size;
  const last = messages?.[0]?.created_at;
  const submit = () => {
    if (text && !post.isPending) post.mutate(text);
  };

  return (
    <section id="discussion" className="scroll-mt-[calc(var(--header-h)+4rem)]">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <SectionLabel>{title}</SectionLabel>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{intro}</p>
        </div>
        <p className="label-mono flex items-center gap-2 text-muted-foreground" aria-live="polite">
          <span
            aria-hidden="true"
            className="size-1.5 animate-pulse bg-signal motion-reduce:animate-none"
          />
          {isPending
            ? tr("Tuning in")
            : [
                (messages?.length ?? 0) === 1
                  ? tr("1 post")
                  : tr("{count} posts", { count: messages?.length ?? 0 }),
                people === 1 ? tr("1 person") : tr("{count} people", { count: people }),
                ...(last ? [tr("last {when}", { when: ago(last, now) })] : []),
              ].join(" · ")}
        </p>
      </div>

      {user ? (
        <form
          className="mt-4 border border-border bg-surface p-3 focus-within:border-signal"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor={`post-${room}`} className="sr-only">
            {tr("Your message")}
          </label>
          <textarea
            id={`post-${room}`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                submit();
              }
            }}
            maxLength={MAX}
            rows={3}
            aria-describedby={`post-hint-${room}`}
            placeholder={tr("What are you seeing? Setup notes, benchmarks, why it's rising…")}
            className="block w-full resize-y bg-background p-3 text-sm outline-hidden"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <span id={`post-hint-${room}`} className="label-mono text-muted-foreground">
              <span className={left < 100 ? "text-warn" : undefined}>
                {tr("{left} left", { left })}
              </span>
              <span className="hidden sm:inline"> {tr("· Ctrl + Enter to post")}</span>
            </span>
            <button
              type="submit"
              disabled={!text || post.isPending}
              className="label-mono min-h-11 bg-signal px-5 py-2 font-bold text-primary-foreground transition-opacity disabled:opacity-50"
            >
              {post.isPending ? tr("Posting…") : tr("Post")}
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-dashed border-border p-4 text-sm text-muted-foreground">
          <span>{tr("Reading is open to everyone. Sign in to join the conversation.")}</span>
          <Link to="/auth" className="btn-line">
            {tr("Sign in to post")}
          </Link>
        </div>
      )}

      <div className="mt-4">
        {isPending ? (
          <StateBox kind="loading">{tr("Tuning in…")}</StateBox>
        ) : isError ? (
          <StateBox kind="error" onRetry={() => void refetch()}>
            {tr("The discussion couldn't load.")}
          </StateBox>
        ) : messages.length === 0 ? (
          <StateBox>
            {tr("Quiet channel. Be the first blip: what made you open this page?")}
          </StateBox>
        ) : (
          <ol className="divide-y divide-border border-y border-border">
            {messages.map((m) => (
              <li
                key={m.id}
                className={`grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 py-4 ${m.mine ? "border-l-2 border-l-signal pl-3" : ""}`}
              >
                {m.author_avatar ? (
                  <img
                    src={m.author_avatar}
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
                    {m.author_name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="label-mono truncate text-muted-foreground">
                    <span className="text-foreground">{m.author_name}</span>
                    {m.mine ? <span className="text-signal"> {tr("· you")}</span> : null} ·{" "}
                    <time dateTime={m.created_at} title={new Date(m.created_at).toUTCString()}>
                      {ago(m.created_at, now)}
                    </time>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {m.body}
                  </p>
                  <TranslateControl text={m.body} what={tr("this post")} compact />
                </div>
                {user && m.mine ? (
                  confirming === m.id ? (
                    <span className="flex items-start gap-1">
                      <button
                        type="button"
                        onClick={() => remove.mutate(m.id)}
                        disabled={remove.isPending}
                        className="label-mono border border-hot px-2 py-1 text-hot hover:bg-hot hover:text-background"
                      >
                        {remove.isPending ? tr("Deleting…") : tr("Delete")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirming(null)}
                        className="label-mono px-2 py-1 text-muted-foreground hover:text-foreground"
                      >
                        {tr("Keep")}
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={tr("Delete your post")}
                      onClick={() => setConfirming(m.id)}
                      className="self-start p-2 text-muted-foreground hover:text-hot"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

const KINDS = SIGNAL_KINDS;

/** Self-reported signals from signed-in visitors. Shown as 7-day totals. */
export function CommunitySignals({ fullName }: { fullName: string }) {
  const tr = useT();
  const user = useSessionUser();
  const qc = useQueryClient();
  const name = fullName.toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  const countsKey = ["community", "votes", name];
  const mineKey = ["community", "votes", name, "mine", user?.id ?? null, today];

  const { data: counts } = useQuery({
    queryKey: countsKey,
    queryFn: async () => {
      const supabase = await getSupabase();
      const { data, error } = await supabase.rpc("repo_vote_counts", { repo: name });
      if (error) throw error;
      return data;
    },
  });
  const { data: mine } = useQuery({
    queryKey: mineKey,
    enabled: user !== null,
    queryFn: async () => {
      const supabase = await getSupabase();
      const { data, error } = await supabase
        .from("repo_votes")
        .select("kind")
        .eq("full_name", name)
        .eq("day", today);
      if (error) throw error;
      return data.map((v) => v.kind);
    },
  });

  const toggle = useMutation({
    mutationFn: async (kind: string) => {
      const supabase = await getSupabase();
      const res = mine?.includes(kind)
        ? await supabase
            .from("repo_votes")
            .delete()
            .eq("full_name", name)
            .eq("kind", kind)
            .eq("day", today)
        : await supabase.from("repo_votes").insert({ full_name: name, kind });
      if (res.error) throw res.error;
    },
    onSuccess: () => {
      sendLivePing({ kind: "votes" });
      void qc.invalidateQueries({ queryKey: countsKey });
      void qc.invalidateQueries({ queryKey: ["community", "public-counts"] });
    },
    onError: (error) =>
      toast(
        error.message.includes("Daily vote cap")
          ? "You've used today's 10 votes."
          : "That vote didn't register. Try again.",
      ),
  });

  return (
    <section>
      <SectionLabel>{tr("Community signals · last 7 days")}</SectionLabel>
      <ul className="mt-4 grid grid-cols-2 border-l border-t border-border sm:grid-cols-5">
        {KINDS.map(([kind, label]) => {
          const votes = counts?.find((c) => c.kind === kind)?.votes ?? 0;
          const on = mine?.includes(kind) ?? false;
          return (
            <li key={kind} className="border-b border-r border-border bg-background">
              <button
                type="button"
                disabled={!user || toggle.isPending}
                aria-pressed={on}
                onClick={() => toggle.mutate(kind)}
                title={
                  user
                    ? on
                      ? tr("You voted {label} today. Press to take it back.", { label })
                      : tr("Vote {label}", { label })
                    : tr("Sign in to vote")
                }
                className={`block h-full w-full p-4 text-left transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:hover:bg-background ${on ? "bg-signal/10 text-signal shadow-[inset_0_-2px_0_var(--color-signal)]" : ""}`}
              >
                <span className="num block text-2xl">{votes}</span>
                <span className="label-mono text-muted-foreground">{label}</span>
                <span
                  className={`label-mono mt-1 block text-[0.65rem] ${on ? "text-signal" : "text-muted-foreground/70"}`}
                >
                  {!user ? tr("Sign in") : on ? tr("✓ Your vote") : tr("+ Vote")}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        {tr(
          "Self-reported by signed-in visitors, not measured data. One vote per repo and kind per day, 10 votes a day.",
        )}
        {user ? null : (
          <>
            {" "}
            <Link to="/auth" className="text-signal underline underline-offset-4">
              {tr("Sign in")}
            </Link>{" "}
            {tr("to vote.")}
          </>
        )}
      </p>
    </section>
  );
}
