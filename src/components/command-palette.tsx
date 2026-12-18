import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { openHelp } from "@/components/help-helper";
import { useRecent } from "@/hooks/use-recent";
import { searchHelp } from "@/lib/help";
import { listQuery } from "@/lib/radar.queries";
import { formatCompact } from "@/lib/signals";

const OPEN_EVENT = "firstblip:palette";
export const openPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

const PAGES = [
  { label: "Radar home", to: "/" },
  { label: "Screener", to: "/screener" },
  { label: "Called it — track record", to: "/calls" },
  { label: "Builders", to: "/authors" },
  { label: "Builder graph", to: "/graph" },
  { label: "Followers trending", to: "/followers" },
  { label: "Your profile", to: "/profile" },
  { label: "Post-quantum scanner", to: "/scanner" },
  { label: "Q-Day clock", to: "/qday" },
  { label: "Q-Day leaderboard", to: "/qday/leaderboard" },
  { label: "Community", to: "/community" },
  { label: "Roadmap and feature requests", to: "/roadmap" },
  { label: "Compare", to: "/compare" },
  { label: "Watchlist", to: "/watchlist" },
  { label: "Methodology and quick answers", to: "/docs" },
  { label: "Changelog", to: "/changelog" },
  { label: "Takedown and corrections", to: "/takedown" },
] as const;

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const recent = useRecent();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 200);
    return () => clearTimeout(t);
  }, [text]);

  const { data, isFetching } = useQuery({
    ...listQuery({ q, sector: "", lang: "", sort: "momentum", asc: false, page: 1, size: 8 }),
    enabled: open,
  });

  const direct = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(text.trim());
  const go = (fn: () => void) => {
    setOpen(false);
    setText("");
    fn();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden border-signal p-0">
        <DialogTitle className="sr-only">Search repositories</DialogTitle>
        <DialogDescription className="sr-only">
          Search the monitored catalogue or type owner/name to fetch any public repository.
        </DialogDescription>
        <Command shouldFilter={false}>
          <CommandInput
            value={text}
            onValueChange={setText}
            placeholder="Search repos, or type owner/name…"
          />
          <CommandList>
            <CommandEmpty>{isFetching ? "Scanning…" : "No repositories match."}</CommandEmpty>
            {direct ? (
              <CommandGroup heading="Direct lookup">
                <CommandItem
                  value={`direct-${direct[0]}`}
                  onSelect={() =>
                    go(() =>
                      navigate({
                        to: "/repo/$owner/$name",
                        params: { owner: direct[1] ?? "", name: direct[2] ?? "" },
                      }),
                    )
                  }
                >
                  Open {direct[0]} (fetched from GitHub if new)
                </CommandItem>
              </CommandGroup>
            ) : null}
            {data && data.rows.length > 0 ? (
              <CommandGroup heading="Monitored repositories">
                {data.rows.map((r) => (
                  <CommandItem
                    key={r.id}
                    value={r.full_name}
                    onSelect={() =>
                      go(() =>
                        navigate({
                          to: "/repo/$owner/$name",
                          params: { owner: r.owner, name: r.name },
                        }),
                      )
                    }
                  >
                    <span className="min-w-0 flex-1 truncate font-mono">{r.full_name}</span>
                    <span className="label-mono shrink-0 text-muted-foreground">
                      ★ {formatCompact(r.stars)}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {text.trim().length > 2 && searchHelp(text, 3).length > 0 ? (
              <CommandGroup heading="Quick answers">
                {searchHelp(text, 3).map((h) => (
                  <CommandItem
                    key={h.title}
                    value={`help-${h.title}`}
                    onSelect={() => {
                      const asked = text;
                      go(() => openHelp(asked));
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate">{h.title}</span>
                    <span className="label-mono shrink-0 text-muted-foreground">Answer</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {!text && recent.length > 0 ? (
              <CommandGroup heading="Recently viewed">
                {recent.map((n) => {
                  const [owner = "", name = ""] = n.split("/");
                  return (
                    <CommandItem
                      key={n}
                      value={`recent-${n}`}
                      onSelect={() =>
                        go(() => navigate({ to: "/repo/$owner/$name", params: { owner, name } }))
                      }
                    >
                      <span className="min-w-0 flex-1 truncate font-mono">{n}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ) : null}
            {!text ? (
              <CommandGroup heading="Pages">
                {PAGES.map((p) => (
                  <CommandItem
                    key={p.to}
                    value={`page-${p.to}`}
                    onSelect={() => go(() => navigate({ to: p.to }))}
                  >
                    {p.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
