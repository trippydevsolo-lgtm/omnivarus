import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Breadcrumbs, DocsLink, PageHeader, Panel, StateBox } from "@/components/kit";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/session";
import {
  MAINTENANCE_DEFAULT,
  MAINTENANCE_MAX,
  cleanMessage,
  maintenanceView,
} from "@/lib/site-status";
import { siteStatusQuery } from "@/lib/site-status.queries";

export const Route = createFileRoute("/admin/site")({
  head: () => ({
    meta: [{ title: "Site controls — Omnivarus admin" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminSite,
});

// Access is enforced by the database: only admins can change site settings. This check only decides what to draw.
function AdminSite() {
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
        intro="Switch the site-wide maintenance banner on or off. The banner is only a notice: every page keeps working while it shows."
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
        <Maintenance />
      )}
    </div>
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
