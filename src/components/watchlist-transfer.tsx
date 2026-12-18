// Export the watchlist and followed builders to a file, or import one. Everything happens in the browser:
// the file is never uploaded to FirstBlip. Importing only adds; nothing already saved is removed.
import { Download, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";

import { DocsLink } from "@/components/kit";
import { useFollows } from "@/hooks/use-follows";
import { useWatchlist } from "@/hooks/use-watchlist";
import { buildExport, exportFileName, MAX_IMPORT_BYTES, parseImport } from "@/lib/watchlist-io";
import { cn } from "@/lib/utils";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function WatchlistTransfer({ className }: { className?: string }) {
  const watch = useWatchlist();
  const follows = useFollows();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const empty = watch.list.length === 0 && follows.list.length === 0;

  function onExport() {
    const data = buildExport(watch.list, follows.list);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = exportFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus({
      tone: "ok",
      text: `Saved ${plural(data.watchlist.length, "repo", "repos")} and ${plural(data.follows.length, "builder", "builders")} to ${a.download}.`,
    });
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setStatus({ tone: "error", text: "That file is too big. Exports are well under 200 KB." });
      return;
    }
    setBusy(true);
    try {
      const parsed = parseImport(await file.text());
      if (parsed.error) {
        setStatus({ tone: "error", text: parsed.error });
        return;
      }
      const r = await watch.addMany(parsed.watchlist);
      const f = await follows.addMany(parsed.follows);
      const parts = [
        `Added ${plural(r.added, "repo", "repos")} and ${plural(f.added, "builder", "builders")}.`,
      ];
      const already =
        parsed.watchlist.length -
        r.added -
        r.skipped +
        (parsed.follows.length - f.added - f.skipped);
      if (already > 0) parts.push(`${already} already saved.`);
      if (r.skipped + f.skipped > 0)
        parts.push(
          `${r.skipped + f.skipped} left out: a device keeps up to 60 of each. Sign in to keep more.`,
        );
      if (parsed.invalid > 0)
        parts.push(
          `${plural(parsed.invalid, "line wasn't", "lines weren't")} a repo or builder name and ${parsed.invalid === 1 ? "was" : "were"} skipped.`,
        );
      setStatus({ tone: "ok", text: parts.join(" ") });
    } catch {
      setStatus({
        tone: "error",
        text: "Couldn't save the import. Check your connection and try again; nothing was removed.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="transfer-title" className={cn("border border-border p-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="transfer-title" className="label-mono text-foreground">
            Back up or move your list
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Download a file of your repos and builders, or import one. The file stays on your
            device.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-line gap-2"
            onClick={onExport}
            disabled={empty}
            aria-disabled={empty}
          >
            <Download className="size-4" aria-hidden="true" /> Export
          </button>
          <button
            type="button"
            className="btn-line gap-2"
            onClick={() => input.current?.click()}
            disabled={busy}
          >
            <Upload className="size-4" aria-hidden="true" /> {busy ? "Importing…" : "Import"}
          </button>
          <input
            ref={input}
            type="file"
            accept=".json,.txt,.csv,application/json,text/plain,text/csv"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={onFile}
          />
        </div>
      </div>
      <p
        role="status"
        aria-live="polite"
        className={cn(
          "mt-3 text-sm",
          status?.tone === "error" ? "text-destructive" : "text-signal",
          !status && "sr-only",
        )}
      >
        {status?.text ?? ""}
      </p>
      <DocsLink to="watchlist-export" className="mt-2">
        What the file holds and how import works
      </DocsLink>
    </section>
  );
}
