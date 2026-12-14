import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { StateBox } from "@/components/kit";
import { SectionLabel } from "@/components/repo-bits";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/session";
import { timeAgo } from "@/lib/signals";

export const repoRoom = (fullName: string) => `repo:${fullName.toLowerCase()}`;
export const sectorRoom = (sector: string) => `sector:${sector}`;

const MAX = 1000;

/** A discussion room. Anyone can read; signed-in visitors can post and delete their own posts. */
export function Discussion({ room, title, intro }: { room: string; title: string; intro: string }) {
  const user = useSessionUser();
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const key = ["community", "room", room];

  const { data: messages, isPending, isError } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, user_id, author_name, author_avatar, body, created_at")
        .eq("room", room)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    refetchInterval: 20_000,
  });

  const done = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ["community", "latest"] });
  };
  const post = useMutation({
    mutationFn: async (text: string) => {
      const { error } = await supabase.from("messages").insert({ room, body: text });
      if (error) throw error;
    },
    onSuccess: () => {
      setBody("");
      done();
    },
    onError: () => toast("Your post didn't send. Please try again."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("messages").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: done,
    onError: () => toast("That post couldn't be deleted."),
  });

  const text = body.trim();
  return (
    <section id="discussion" className="scroll-mt-[calc(var(--header-h)+4rem)]">
      <SectionLabel>{title}</SectionLabel>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{intro}</p>

      {user ? (
        <form
          className="mt-4 border border-border bg-surface p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (text && !post.isPending) post.mutate(text);
          }}
        >
          <label htmlFor={`post-${room}`} className="sr-only">Your message</label>
          <textarea
            id={`post-${room}`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={MAX}
            rows={3}
            placeholder="What are you seeing?"
            className="block w-full resize-y border border-border bg-background p-3 text-sm outline-hidden focus-visible:border-signal"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="label-mono text-muted-foreground">{body.length} / {MAX}</span>
            <button
              type="submit"
              disabled={!text || post.isPending}
              className="label-mono bg-signal px-4 py-2 font-bold text-primary-foreground disabled:opacity-50"
            >
              {post.isPending ? "Posting…" : "Post"}
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-4 border border-dashed border-border p-4 text-sm text-muted-foreground">
          Reading is open to everyone.{" "}
          <Link to="/auth" className="text-signal underline underline-offset-4">Sign in</Link> to join the conversation.
        </p>
      )}

      <div className="mt-4 border border-border">
        {isPending ? (
          <StateBox kind="loading" className="border-0">Tuning in…</StateBox>
        ) : isError ? (
          <StateBox kind="error" className="border-0">The discussion couldn't load. Try again shortly.</StateBox>
        ) : messages.length === 0 ? (
          <StateBox className="border-0">Quiet channel. Be the first blip.</StateBox>
        ) : (
          <ul className="divide-y divide-border">
            {messages.map((m) => (
              <li key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 bg-background p-4">
                {m.author_avatar ? (
                  <img src={m.author_avatar} alt="" width={32} height={32} loading="lazy" referrerPolicy="no-referrer" className="size-8 shrink-0 border border-border" />
                ) : (
                  <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center border border-border font-mono text-xs text-signal">
                    {m.author_name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="label-mono truncate text-muted-foreground">
                    <span className="text-foreground">{m.author_name}</span> · {timeAgo(m.created_at, Date.now())}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm">{m.body}</p>
                </div>
                {user?.id === m.user_id ? (
                  <button
                    type="button"
                    aria-label="Delete your post"
                    onClick={() => remove.mutate(m.id)}
                    className="self-start p-1 text-muted-foreground hover:text-hot"
                  >
                    <Trash2 className="size-4" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

const KINDS = [
  ["boost", "Boost"],
  ["prod", "Used in prod"],
  ["side", "Side project"],
  ["docs", "Great docs"],
  ["friction", "Setup friction"],
] as const;

/** Self-reported signals from signed-in visitors. Shown as 7-day totals. */
export function CommunitySignals({ fullName }: { fullName: string }) {
  const user = useSessionUser();
  const qc = useQueryClient();
  const name = fullName.toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  const countsKey = ["community", "votes", name];
  const mineKey = ["community", "votes", name, "mine", user?.id ?? null, today];

  const { data: counts } = useQuery({
    queryKey: countsKey,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("repo_vote_counts", { repo: name });
      if (error) throw error;
      return data;
    },
  });
  const { data: mine } = useQuery({
    queryKey: mineKey,
    enabled: user !== null,
    queryFn: async () => {
      const { data, error } = await supabase.from("repo_votes").select("kind").eq("full_name", name).eq("day", today);
      if (error) throw error;
      return data.map((v) => v.kind);
    },
  });

  const toggle = useMutation({
    mutationFn: async (kind: string) => {
      const res = mine?.includes(kind)
        ? await supabase.from("repo_votes").delete().eq("full_name", name).eq("kind", kind).eq("day", today)
        : await supabase.from("repo_votes").insert({ full_name: name, kind });
      if (res.error) throw res.error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: countsKey }),
    onError: (error) =>
      toast(error.message.includes("Daily vote cap") ? "You've used today's 10 votes." : "That vote didn't register. Try again."),
  });

  return (
    <section>
      <SectionLabel>Community signals · last 7 days</SectionLabel>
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
                className={`block w-full p-4 text-left hover:bg-accent disabled:hover:bg-background ${on ? "text-signal" : ""}`}
              >
                <span className="num block text-2xl">{votes}</span>
                <span className="label-mono text-muted-foreground">{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        Self-reported by signed-in visitors, not measured data. One vote per repo and kind per day, 10 votes a day.
        {user ? null : <> <Link to="/auth" className="text-signal underline underline-offset-4">Sign in</Link> to vote.</>}
      </p>
    </section>
  );
}
