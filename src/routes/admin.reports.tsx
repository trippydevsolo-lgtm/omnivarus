import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { Breadcrumbs, DocsLink, PageHeader, Panel, StateBox } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/reports")({
  head: () => ({
    meta: [{ title: "Repo reports — Omnivarus admin" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminReports,
});

const WRAP = "mx-auto max-w-[100rem] px-4 py-10 sm:px-6";
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }) + " UTC";
type Status = "open" | "reviewed" | "dismissed";

// Access is enforced by the database: only admins can read reports and the guard log. This check only decides what to draw.
function AdminReports() {
  const user = useSessionUser();
  const admin = useQuery({
    queryKey: ["admin", "is", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      return data === true;
    },
  });

  return (
    <div className={WRAP}>
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">Radar</Link>
            <Link to="/roadmap">Roadmap</Link>
            <span>Repo reports</span>
          </Breadcrumbs>
        }
        label="Admin"
        title="Repo reports"
        intro="Reports sent with “Report this repo”, and the malware guard's decision log. A report never flags a repo on its own."
      />
      {!user ? (
        <StateBox className="mt-8">
          <Link to="/auth" className="text-signal underline underline-offset-4">
            Sign in
          </Link>{" "}
          with an admin account to see this page.
        </StateBox>
      ) : admin.isPending ? (
        <StateBox kind="loading" className="mt-8">
          Checking access
        </StateBox>
      ) : admin.data !== true ? (
        <StateBox className="mt-8">This page is for Omnivarus admins.</StateBox>
      ) : (
        <Review />
      )}
    </div>
  );
}

function Review() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const reports = useQuery({
    queryKey: ["admin", "reports"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("repo_reports")
        .select("id, repo_id, full_name, reason, status, admin_note, created_at, reviewed_at")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data;
    },
  });
  const log = useQuery({
    queryKey: ["admin", "guard-log"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("guard_log")
        .select("id, repo_id, full_name, action, reason, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  const mark = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Status }) => {
      const note = (notes[id] ?? "").trim();
      const { error } = await supabase
        .from("repo_reports")
        .update({
          status,
          reviewed_at: status === "open" ? null : new Date().toISOString(),
          ...(note ? { admin_note: note.slice(0, 500) } : {}),
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "reports"] }),
  });

  const all = reports.data ?? [];
  const shown = filter === "open" ? all.filter((r) => r.status === "open") : all;
  const tab = (active: boolean) =>
    cn(
      "label-mono min-h-11 border px-3",
      active ? "border-signal text-signal" : "border-border text-foreground/80 hover:border-signal",
    );
  const btn =
    "label-mono min-h-9 border border-border px-3 text-foreground/85 hover:border-signal hover:text-signal disabled:opacity-50";

  return (
    <>
      <div
        className="mt-8 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Which reports to show"
      >
        <button
          type="button"
          aria-pressed={filter === "open"}
          onClick={() => setFilter("open")}
          className={tab(filter === "open")}
        >
          Open ({all.filter((r) => r.status === "open").length})
        </button>
        <button
          type="button"
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
          className={tab(filter === "all")}
        >
          All ({all.length})
        </button>
        <DocsLink to="malware-guard" className="ml-2">
          What the guard checks
        </DocsLink>
      </div>

      <Panel
        className="mt-6"
        title="Reports"
        note="Marking a report reviewed or dismissed does not change the repo's flag. Flags come only from the automatic checks."
      >
        {reports.isPending ? (
          <StateBox kind="loading">Loading reports</StateBox>
        ) : reports.isError ? (
          <StateBox kind="error" onRetry={() => void reports.refetch()}>
            Reports could not be loaded.
          </StateBox>
        ) : shown.length === 0 ? (
          <StateBox>{filter === "open" ? "No open reports." : "No reports yet."}</StateBox>
        ) : (
          <ul className="divide-y divide-border border border-border">
            {shown.map((r) => {
              const [owner = "", name = ""] = r.full_name.split("/");
              return (
                <li
                  key={r.id}
                  className="grid grid-cols-1 gap-3 bg-background p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Link
                        to="/repo/$owner/$name"
                        params={{ owner, name }}
                        className="break-all font-mono text-sm text-signal underline underline-offset-4"
                      >
                        {r.full_name}
                      </Link>
                      <span
                        className={cn(
                          "tag",
                          r.status === "open"
                            ? "border-warn text-warn"
                            : "border-border text-muted-foreground",
                        )}
                      >
                        {r.status}
                      </span>
                      <span className="label-mono text-muted-foreground">{when(r.created_at)}</span>
                    </p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm">{r.reason}</p>
                    {r.admin_note ? (
                      <p className="mt-2 text-sm text-muted-foreground">Note: {r.admin_note}</p>
                    ) : null}
                    {r.reviewed_at ? (
                      <p className="label-mono mt-1 text-muted-foreground">
                        Reviewed {when(r.reviewed_at)}
                      </p>
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <label htmlFor={`note-${r.id}`} className="label-mono text-muted-foreground">
                      Admin note (optional)
                    </label>
                    <input
                      id={`note-${r.id}`}
                      value={notes[r.id] ?? ""}
                      onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                      maxLength={500}
                      className="mt-1 w-full border border-border bg-background px-2 py-1.5 text-sm"
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={mark.isPending}
                        onClick={() => mark.mutate({ id: r.id, status: "reviewed" })}
                        className={btn}
                      >
                        Mark reviewed
                      </button>
                      <button
                        type="button"
                        disabled={mark.isPending}
                        onClick={() => mark.mutate({ id: r.id, status: "dismissed" })}
                        className={btn}
                      >
                        Dismiss
                      </button>
                      {r.status !== "open" ? (
                        <button
                          type="button"
                          disabled={mark.isPending}
                          onClick={() => mark.mutate({ id: r.id, status: "open" })}
                          className={btn}
                        >
                          Reopen
                        </button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {mark.isError ? (
          <p role="alert" className="mt-3 text-sm text-warn">
            The change could not be saved.
          </p>
        ) : null}
      </Panel>

      <Panel
        className="mt-12"
        title="Malware guard log"
        note="Every time a flag is set, cleared or changed to Needs review, and every private repo removed. Latest 100."
      >
        {log.isPending ? (
          <StateBox kind="loading">Loading the log</StateBox>
        ) : (log.data ?? []).length === 0 ? (
          <StateBox>No guard decisions logged yet.</StateBox>
        ) : (
          <ul className="divide-y divide-border border border-border">
            {(log.data ?? []).map((l) => (
              <li key={l.id} className="bg-background p-3">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span
                    className={cn(
                      "tag",
                      l.action === "flagged"
                        ? "border-warn text-warn"
                        : "border-border text-foreground/85",
                    )}
                  >
                    {l.action}
                  </span>
                  <span className="break-all font-mono text-sm">
                    {l.full_name ?? `repo #${l.repo_id ?? "?"}`}
                  </span>
                  <span className="label-mono text-muted-foreground">{when(l.created_at)}</span>
                </p>
                <p className="mt-1 break-words text-sm text-muted-foreground">{l.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
