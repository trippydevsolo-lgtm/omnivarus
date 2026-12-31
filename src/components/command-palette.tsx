import { useQuery } from "@tanstack/react-query";
import { Count } from "@/components/count";
import { ownerQuery } from "@/lib/owner-search";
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
import { listQuery, ownerSearchQuery } from "@/lib/radar.queries";

import { msg, useT } from "@/i18n";
const OPEN_EVENT = "firstblip:palette";
export const openPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

const PAGES = [
  { label: msg("Radar home"), to: "/" },
  { label: msg("Screener"), to: "/screener" },
  { label: msg("Called it — track record"), to: "/calls" },
  { label: msg("Call board"), to: "/calls/board" },
  { label: msg("Already called"), to: "/calls/called" },
  { label: msg("Results"), to: "/calls/results" },
  { label: msg("Sweep finds"), to: "/calls/finds" },
  { label: msg("Weekly movers"), to: "/movers" },
  { label: msg("Builders"), to: "/authors" },
  { label: msg("Builder graph"), to: "/graph" },
  { label: msg("Most followed builders"), to: "/followers" },
  { label: msg("Your profile"), to: "/profile" },
  { label: msg("Post-quantum scanner"), to: "/scanner" },
  { label: msg("Q-Day clock"), to: "/qday" },
  { label: msg("Q-Day leaderboard"), to: "/qday/leaderboard" },
  { label: msg("Community"), to: "/community" },
  { label: msg("Roadmap and feature requests"), to: "/roadmap" },
  { label: msg("Compare"), to: "/compare" },
  { label: msg("Watchlist"), to: "/watchlist" },
  { label: msg("Methodology and quick answers"), to: "/docs" },
  { label: msg("Changelog"), to: "/changelog" },
  { label: msg("Status"), to: "/status" },
  { label: msg("Get your badge"), to: "/badge" },
  { label: msg("Contact"), to: "/contact" },
  { label: msg("Takedown and corrections"), to: "/takedown" },
] as const;

export function CommandPalette() {
  const tr = useT();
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
  const owner = ownerQuery(q);
  const { data: owners } = useQuery({ ...ownerSearchQuery(owner), enabled: open && !!owner });

  const direct = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(text.trim());
  const go = (fn: () => void) => {
    setOpen(false);
    setText("");
    fn();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden p-0 [&>button:last-child]:right-1 [&>button:last-child]:top-1">
        <DialogTitle className="sr-only">{tr("Search repositories")}</DialogTitle>
        <DialogDescription className="sr-only">
          {tr(
            "Search the monitored catalogue or type owner/name to open any repository. Adding a new one needs sign-in.",
          )}
        </DialogDescription>
        <Command shouldFilter={false}>
          <CommandInput
            value={text}
            onValueChange={setText}
            placeholder={tr("Search repos or builders, or type owner/name…")}
          />
          <CommandList>
            <CommandEmpty>
              {isFetching ? tr("Scanning…") : tr("No repositories match.")}
            </CommandEmpty>
            {direct ? (
              <CommandGroup heading={tr("Direct lookup")}>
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
                  {tr("Open")} {direct[0]} {tr("(sign in to add if new)")}
                </CommandItem>
              </CommandGroup>
            ) : null}
            {owner && owners && owners.length > 0 ? (
              <CommandGroup heading={tr("Builders")}>
                {owners.map((m) => (
                  <CommandItem
                    key={`owner-${m.login}`}
                    value={`owner-${m.login}`}
                    onSelect={() =>
                      go(() => navigate({ to: "/author/$login", params: { login: m.login } }))
                    }
                  >
                    <span className="min-w-0 flex-1 truncate font-mono">@{m.login}</span>
                    <span className="label-mono shrink-0 text-muted-foreground">
                      {m.repos === 1 ? tr("1 repo") : tr("{n} repos", { n: m.repos })}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {data && data.rows.length > 0 ? (
              <CommandGroup heading={tr("Monitored repositories")}>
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
                      ★ <Count n={r.stars} />
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {text.trim().length > 2 && searchHelp(text, 3).length > 0 ? (
              <CommandGroup heading={tr("Quick answers")}>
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
                    <span className="label-mono shrink-0 text-muted-foreground">
                      {tr("Answer")}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {!text && recent.length > 0 ? (
              <CommandGroup heading={tr("Recently viewed")}>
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
              <CommandGroup heading={tr("Pages")}>
                {PAGES.map((p) => (
                  <CommandItem
                    key={p.to}
                    value={`page-${p.to}`}
                    onSelect={() => go(() => navigate({ to: p.to }))}
                  >
                    {tr(p.label)}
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
