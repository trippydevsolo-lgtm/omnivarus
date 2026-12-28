import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sendLivePing } from "@/hooks/use-live";
import { Link } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { DocsLink } from "@/components/kit";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getSupabase } from "@/integrations/supabase/lazy";
import {
  EMPTY_COUNTS,
  SIGNAL_KINDS,
  topSignals,
  watchedLabel,
  type PublicCounts,
  type SignalKind,
} from "@/lib/pulse";
import { useSessionUser } from "@/lib/session";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";
/** Puts the sorted-by signal first among the chips, even when it has no votes yet. */
function pinSignal(
  top: ReturnType<typeof topSignals>,
  counts: PublicCounts,
  highlight: "watchers" | SignalKind | undefined,
) {
  if (!highlight || highlight === "watchers") return top;
  const label = SIGNAL_KINDS.find(([k]) => k === highlight)?.[1] ?? highlight;
  return [
    { kind: highlight, label, votes: counts[highlight] },
    ...top.filter((s) => s.kind !== highlight),
  ].slice(0, 2);
}

const COUNTS_KEY = ["community", "public-counts"] as const;

/** Watch totals and 7-day signal totals for one page of repos (up to 100). Works signed out. */
export function usePublicCounts(names: string[]) {
  const keys = names.map((n) => n.toLowerCase());
  return useQuery({
    queryKey: [...COUNTS_KEY, keys],
    enabled: keys.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const supabase = await getSupabase();
      const { data, error } = await supabase.rpc("repo_public_counts", { names: keys });
      if (error) throw error;
      const map: Record<string, PublicCounts> = {};
      for (const { full_name, ...counts } of data) map[full_name.toLowerCase()] = counts;
      return map;
    },
  });
}

/**
 * One repo's public pulse on a list row: "Watched by N", its top community signals and a Vote menu.
 * Totals only; it never shows who watched or voted.
 */
export function RepoPulse({
  fullName,
  counts,
  loading,
  className,
  highlight,
}: {
  fullName: string;
  counts: PublicCounts | undefined;
  loading?: boolean;
  className?: string;
  /** The count the list is sorted by: always shown and marked, even at 0. Display only. */
  highlight?: "watchers" | SignalKind | undefined;
}) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  const c = counts ?? EMPTY_COUNTS;
  const top = pinSignal(topSignals(c), c, highlight);
  return (
    <div className={cn("flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1.5", className)}>
      <span
        className={cn(
          "label-mono inline-flex items-center gap-1.5",
          highlight === "watchers" ? "text-signal" : "text-muted-foreground",
        )}
      >
        <Eye className="size-3.5" aria-hidden="true" />
        {loading ? tr("Watched by …") : watchedLabel(c.watchers)}
      </span>
      {top.map((s) => (
        <span
          key={s.kind}
          className={cn("tag", s.kind === highlight && "border-signal text-signal")}
          title={tr("{label}: {votes} in the last 7 days", { label: s.label, votes: s.votes })}
        >
          {s.label} · {s.votes}
        </span>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          className="label-mono inline-flex min-h-8 items-center border border-border px-2.5 text-foreground/85 transition-colors hover:border-signal hover:text-signal"
          aria-label={tr("Community signals for {fullName}: view and vote", { fullName })}
        >
          {tr("Vote")}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[min(20rem,calc(100vw-2rem))] rounded-none border-border bg-background p-4"
        >
          {open ? <VoteMenu fullName={fullName} counts={c} /> : null}
        </PopoverContent>
      </Popover>
    </div>
  );
}

function VoteMenu({ fullName, counts }: { fullName: string; counts: PublicCounts }) {
  const tr = useT();
  const user = useSessionUser();
  const qc = useQueryClient();
  const name = fullName.toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  const mineKey = ["community", "votes", name, "mine", user?.id ?? null, today];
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
      void qc.invalidateQueries({ queryKey: ["community"] });
    },
    onError: (error) =>
      toast(
        error.message.includes("Daily vote cap")
          ? "You've used today's 10 votes."
          : "That vote didn't register. Try again.",
      ),
  });

  return (
    <div>
      <p className="label-mono text-muted-foreground">{tr("Community signals · last 7 days")}</p>
      <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{fullName}</p>
      <ul className="mt-3 grid gap-1.5">
        {SIGNAL_KINDS.map(([kind, label]) => {
          const on = mine?.includes(kind) ?? false;
          return (
            <li key={kind}>
              <button
                type="button"
                disabled={!user || toggle.isPending}
                aria-pressed={on}
                aria-label={
                  !user
                    ? tr("{label}: {kind} votes. Sign in to vote", { label, kind: counts[kind] })
                    : on
                      ? tr("{label}: {kind} votes. You voted today; press to take it back", {
                          label,
                          kind: counts[kind],
                        })
                      : tr("Vote {label}: {kind} votes", { label, kind: counts[kind] })
                }
                onClick={() => toggle.mutate(kind)}
                className={cn(
                  "grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border px-3 text-left transition-colors disabled:cursor-not-allowed",
                  on
                    ? "border-signal bg-signal/10 text-signal"
                    : "border-border hover:border-signal enabled:hover:text-signal",
                )}
              >
                <span className="label-mono truncate">{label}</span>
                <span className="num text-base">{counts[kind]}</span>
                <span className="label-mono w-[5.5rem] text-right text-[0.65rem] text-muted-foreground">
                  {!user ? tr("Sign in") : on ? tr("✓ Your vote") : tr("+ Vote")}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        {tr(
          "Totals only: nobody can see who watched or voted. Self-reported opinions, never part of Early Signal, Called it or any label.",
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
      <DocsLink to="community" className="mt-2">
        {tr("How these counts work / what they leave out")}
      </DocsLink>
    </div>
  );
}
