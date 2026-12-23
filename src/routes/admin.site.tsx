import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AdminGate } from "@/components/admin-gate";
import { Breadcrumbs, DocsLink, PageHeader, Panel, StateBox } from "@/components/kit";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  MAINTENANCE_DEFAULT,
  MAINTENANCE_MAX,
  cleanMessage,
  maintenanceView,
} from "@/lib/site-status";
import { sendDiscordTestAlert } from "@/lib/discord-test.functions";
import { getGithubRateLimit } from "@/lib/rate-limit.functions";
import { siteStatusQuery } from "@/lib/site-status.queries";

export const Route = createFileRoute("/admin/site")({
  head: () => ({
    meta: [{ title: "Omnivarus" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminSite,
});

// Access is enforced by the database: only admins can change site settings. This check only decides what to draw.
function AdminSite() {
  return (
    <AdminGate>
      <div className="mx-auto max-w-[100rem] px-4 py-10 sm:px-6">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">Radar</Link>
              <Link to="/roadmap">Roadmap</Link>
              <span>Site controls</span>
            </Breadcrumbs>
          }
          label="Admin"
          title="Site controls"
          intro="Switch the site-wide maintenance banner on or off, see how much of GitHub's hourly allowance is left, and send a test line to the Discord alerts channel. The banner is only a notice: every page keeps working while it shows."
        />
        <>
          <Maintenance />
          <GithubRateLimit />
          <DiscordTest />
        </>
      </div>
    </AdminGate>
  );
}

function Maintenance() {
  const qc = useQueryClient();
  const [on, setOn] = useState(false);
  const [message, setMessage] = useState("");
  const stored = useQuery({
    queryKey: ["admin", "site-settings", "maintenance"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("value, updated_at")
        .eq("key", "maintenance")
        .maybeSingle();
      if (error) throw error;
      const raw = (data?.value ?? null) as { on?: unknown; message?: unknown } | null;
      return {
        on: raw?.on === true,
        message: cleanMessage(raw?.message),
        updatedAt: data?.updated_at ?? null,
      };
    },
  });
  useEffect(() => {
    if (!stored.data) return;
    setOn(stored.data.on);
    setMessage(stored.data.message);
  }, [stored.data]);

  const save = useMutation({
    mutationFn: async () => {
      const value = { on, message: cleanMessage(message) };
      const { error } = await supabase
        .from("site_settings")
        .upsert({ key: "maintenance", value, updated_at: new Date().toISOString() });
      if (error) throw error;
      return value;
    },
    onSuccess: (value) => {
      // This browser shows the change at once; everyone else within about five minutes.
      qc.setQueryData(siteStatusQuery.queryKey, maintenanceView(value));
      void qc.invalidateQueries({ queryKey: ["admin", "site-settings"] });
    },
  });

  const dirty = stored.data
    ? on !== stored.data.on || cleanMessage(message) !== stored.data.message
    : false;

  return (
    <Panel
      className="mt-8 max-w-3xl"
      level={2}
      title="Maintenance banner"
      note="Shows one line under the header on every page. Visitors see a change within about five minutes."
    >
      {stored.isPending ? (
        <StateBox kind="loading">Loading the current setting</StateBox>
      ) : stored.isError ? (
        <StateBox kind="error" onRetry={() => void stored.refetch()}>
          The setting could not be loaded.
        </StateBox>
      ) : (
        <form
          className="grid gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="flex min-h-11 items-center gap-3">
            <Switch id="maintenance-on" checked={on} onCheckedChange={setOn} />
            <label htmlFor="maintenance-on" className="text-sm">
              Show the maintenance banner
            </label>
            <span className={on ? "tag border-signal text-signal" : "tag"}>
              {on ? "On" : "Off"}
            </span>
          </div>
          <div>
            <label htmlFor="maintenance-message" className="label-mono text-muted-foreground">
              Message (optional)
            </label>
            <textarea
              id="maintenance-message"
              value={message}
              maxLength={MAINTENANCE_MAX}
              rows={3}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={MAINTENANCE_DEFAULT}
              className="mt-2 block w-full border border-border bg-background p-3 text-sm outline-hidden focus-visible:border-signal"
            />
            <p className="mt-2 text-sm text-muted-foreground">
              {cleanMessage(message).length}/{MAINTENANCE_MAX} characters. Left empty, the banner
              says: “{MAINTENANCE_DEFAULT}”
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn-solid" disabled={!dirty || save.isPending}>
              {save.isPending ? "Saving" : "Save"}
            </button>
            <p role="status" className="text-sm text-muted-foreground">
              {save.isError
                ? "Not saved. Only admins can change this; try again."
                : save.isSuccess && !dirty
                  ? `Saved. The banner is ${on ? "on" : "off"}.`
                  : ""}
            </p>
            <DocsLink to="maintenance" className="sm:ml-auto">
              How this works / what it doesn't do
            </DocsLink>
          </div>
        </form>
      )}
    </Panel>
  );
}

const RESOURCE_NAME = { core: "Core API", search: "Search", graphql: "GraphQL" } as const;
const LEVEL_TAG = {
  ok: { text: "OK", className: "tag" },
  low: { text: "Low", className: "tag border-warn text-warn" },
  out: { text: "Used up", className: "tag border-destructive text-destructive" },
} as const;

function GithubRateLimit() {
  const limits = useQuery({
    queryKey: ["admin", "github-rate-limit"],
    queryFn: () => getGithubRateLimit(),
    refetchOnWindowFocus: false,
  });
  return (
    <Panel
      className="mt-8 max-w-3xl"
      level={2}
      title="GitHub rate limit"
      note="How much of GitHub's hourly allowance the readings have left. Checking does not use any of it."
    >
      {limits.isPending ? (
        <StateBox kind="loading">Asking GitHub</StateBox>
      ) : limits.isError ? (
        <StateBox kind="error" onRetry={() => void limits.refetch()}>
          The limits could not be loaded.
        </StateBox>
      ) : limits.data.buckets.length === 0 ? (
        <StateBox kind="error" onRetry={() => void limits.refetch()}>
          GitHub did not answer with its limits. Try again in a minute.
        </StateBox>
      ) : (
        <div className="grid gap-4">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">GitHub rate limits</caption>
            <thead className="label-mono text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 pr-3 font-normal">
                  Limit
                </th>
                <th scope="col" className="py-2 pr-3 font-normal">
                  Left
                </th>
                <th scope="col" className="py-2 pr-3 font-normal">
                  Resets
                </th>
                <th scope="col" className="py-2 font-normal">
                  State
                </th>
              </tr>
            </thead>
            <tbody>
              {limits.data.buckets.map((b) => (
                <tr key={b.resource} className="border-t border-border">
                  <th scope="row" className="py-2 pr-3 font-normal">
                    {RESOURCE_NAME[b.resource]}
                  </th>
                  <td className="py-2 pr-3 tabular-nums">
                    {b.remaining.toLocaleString()} of {b.limit.toLocaleString()}
                  </td>
                  <td className="py-2 pr-3 tabular-nums">
                    {new Date(b.reset * 1000).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="py-2">
                    <span className={LEVEL_TAG[b.level].className}>{LEVEL_TAG[b.level].text}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-sm text-muted-foreground">
            {limits.data.viaConnection
              ? "Readings use the Omnivarus GitHub connection."
              : "No GitHub connection is set, so GitHub's lower public limits apply."}{" "}
            Checked {new Date(limits.data.checkedAt).toLocaleTimeString()}. Below 20% left, the
            hourly job sends one warning to Sentry per limit until it resets.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => void limits.refetch()}
              disabled={limits.isFetching}
            >
              {limits.isFetching ? "Checking" : "Check again"}
            </button>
            <DocsLink to="rate-limit" className="sm:ml-auto">
              How this works / what it doesn't do
            </DocsLink>
          </div>
        </div>
      )}
    </Panel>
  );
}

const TEST_RESULT: Record<string, string> = {
  sent: "Sent. Check the alerts channel in Discord for a line starting with TEST.",
  "no webhook": "No Discord webhook is set on the server, so nothing was sent.",
  "discord refused":
    "Discord did not accept the message. The webhook may have been deleted or rate limited.",
};

function DiscordTest() {
  const send = useMutation({ mutationFn: () => sendDiscordTestAlert() });
  const r = send.data;
  return (
    <Panel
      className="mt-8 max-w-3xl"
      level={2}
      title="Discord alerts"
      note="Sends one line marked TEST to the alerts channel, to check Calls and Breakouts will reach it. No pings, and at most one test a minute."
    >
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => send.mutate()}
            disabled={send.isPending}
          >
            {send.isPending ? "Sending" : "Send test alert"}
          </button>
        </div>
        <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
          {send.isError
            ? "The test could not be sent. Try again in a minute."
            : !r
              ? ""
              : r.result === "too soon"
                ? `One test a minute. Try again in ${r.retryInSeconds} s.`
                : TEST_RESULT[r.result]}
        </p>
      </div>
    </Panel>
  );
}
