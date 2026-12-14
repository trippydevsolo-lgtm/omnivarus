import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { Breadcrumbs, PageHeader, StateBox } from "@/components/kit";
import { hueStyle, SectionLabel } from "@/components/repo-bits";
import { supabase } from "@/integrations/supabase/client";
import { SECTOR_NAMES } from "@/lib/sectors";
import { timeAgo } from "@/lib/signals";

export const Route = createFileRoute("/community")({
  head: () => ({
    meta: [
      { title: "Community — repo discussions and sector rooms · FirstBlip" },
      { name: "description", content: "Talk about what's breaking out in open source: a discussion on every repository and a room for every sector." },
      { property: "og:title", content: "Community — FirstBlip" },
      { property: "og:description", content: "A discussion on every repository and a room for every sector." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CommunityPage,
});

function RoomLink({ room }: { room: string }) {
  if (room.startsWith("sector:")) {
    const name = room.slice(7);
    return <Link to="/sector/$name" params={{ name }} hash="discussion" className="text-signal hover:underline">{name} room</Link>;
  }
  const [owner = "", name = ""] = room.slice(5).split("/");
  return <Link to="/repo/$owner/$name" params={{ owner, name }} hash="discussion" className="text-signal hover:underline">{owner}/{name}</Link>;
}

function CommunityPage() {
  const { data: latest, isPending, isError } = useQuery({
    queryKey: ["community", "latest"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, room, author_name, body, created_at")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30_000,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={<Breadcrumbs><Link to="/">Radar</Link><span>Community</span></Breadcrumbs>}
        label="Community"
        title="Open channel"
        intro="Every repository has its own discussion and every sector has a room. Reading is open; sign in to post."
      />

      <div className="mt-12 grid grid-cols-1 gap-12 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section>
          <SectionLabel>Latest posts</SectionLabel>
          <div className="mt-4 border border-border">
            {isPending ? (
              <StateBox kind="loading" className="border-0">Tuning in…</StateBox>
            ) : isError ? (
              <StateBox kind="error" className="border-0">Posts couldn't load. Try again shortly.</StateBox>
            ) : latest.length === 0 ? (
              <StateBox className="border-0">No posts yet. Pick a sector room and start one.</StateBox>
            ) : (
              <ul className="divide-y divide-border">
                {latest.map((m) => (
                  <li key={m.id} className="bg-background p-4">
                    <p className="label-mono text-muted-foreground">
                      <span className="text-foreground">{m.author_name}</span> in <RoomLink room={m.room} /> · {timeAgo(m.created_at, Date.now())}
                    </p>
                    <p className="mt-1 line-clamp-3 break-words text-sm">{m.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section>
          <SectionLabel>Sector rooms</SectionLabel>
          <ul className="mt-4 grid grid-cols-2 border-l border-t border-border md:grid-cols-1 lg:grid-cols-2">
            {SECTOR_NAMES.map((name) => (
              <li key={name} className="border-b border-r border-border bg-background" style={hueStyle(name)}>
                <Link to="/sector/$name" params={{ name }} hash="discussion" className="hue-text label-mono block p-4 hover:bg-accent">
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
