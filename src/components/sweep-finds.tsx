// Everything the discovery sweep found on /calls, newest find first, 20 a page, with the time of
// each repo's first reading so anyone can see when Omnivarus found it. The page lives in the URL.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { StateBox, T } from "@/components/kit";
import { OrderToggle } from "@/components/order-toggle";
import { Pager } from "@/components/pager";
import { SectorChip } from "@/components/repo-bits";
import { earlyView } from "@/lib/early";
import { sweepFindsQuery } from "@/lib/radar.queries";
import { cn } from "@/lib/utils";

import { useT, useNum } from "@/i18n";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
const dayOnly = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

type FindsPage = Awaited<ReturnType<NonNullable<ReturnType<typeof sweepFindsQuery>["queryFn"]>>>;

export function SweepFinds({
  page,
  onPage,
  oldest = false,
  onOrder,
  initial,
}: {
  page: number;
  onPage: (p: number) => void;
  /** Oldest find first. Order only. */
  oldest?: boolean;
  onOrder?: (oldest: boolean) => void;
  /** This page as the server read it, so the first render matches the HTML. */
  initial?: FindsPage | undefined;
}) {
  const num = useNum();
  const tr = useT();
  const { data, isPending, isFetching } = useQuery({
    ...sweepFindsQuery(page, oldest),
    ...(initial ? { initialData: initial } : {}),
    placeholderData: keepPreviousData,
  });
  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const size = data?.size ?? 20;
  const pages = Math.max(1, Math.ceil(total / size));
  const offset = ((data?.page ?? page) - 1) * size;
  const go = (p: number) => {
    onPage(p);
    document.getElementById("finds")?.scrollIntoView({ block: "start" });
  };
  const failed = data && "failed" in data;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="label-mono text-muted-foreground" aria-live="polite">
          {isPending
            ? tr("Loading…")
            : total === 0
              ? tr("No finds yet")
              : total === 1
                ? tr("1 find")
                : tr("{from}–{to} of {total} finds", {
                    from: num(offset + 1),
                    to: num(Math.min(offset + size, total)),
                    total: num(total),
                  })}
          {isFetching && !isPending ? ` · ${tr("updating")}` : ""}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {onOrder ? (
            <OrderToggle
              asc={oldest}
              onChange={onOrder}
              labels={["Newest first", "Oldest first"]}
            />
          ) : null}
          <Pager
            page={page}
            pages={pages}
            onPage={go}
            label={tr("Sweep finds pages, top")}
            compact
          />
        </div>
      </div>

      {failed ? (
        <StateBox kind="error" className="mt-3">
          {tr("The finds could not load just now. Try again in a minute.")}
        </StateBox>
      ) : !isPending && rows.length === 0 ? (
        <StateBox kind="warming" className="mt-3">
          {tr("The first discovery sweep hasn't run yet.")}
        </StateBox>
      ) : (
        <div
          className={cn(
            T.wrap,
            "mt-3",
            // Hold a page's worth of room while the first page loads, so nothing below jumps.
            isPending && "min-h-[64rem] sm:min-h-[52rem]",
            isFetching && !isPending && "opacity-70",
          )}
        >
          <table className={T.table}>
            <caption className="sr-only">{tr("Repos found by the discovery sweep")}</caption>
            <thead className={T.head}>
              <tr className={T.headRow}>
                <th scope="col" className={cn(T.th, "w-12")}>
                  #
                </th>
                <th scope="col" className={T.th}>
                  {tr("Repository")}
                </th>
                <th scope="col" className={cn(T.th, "hidden sm:table-cell")}>
                  {tr("Found (UTC)")}
                </th>
                <th scope="col" className={cn(T.th, "hidden md:table-cell")}>
                  {tr("Repo created")}
                </th>
                <th scope="col" className={T.thNum}>
                  {tr("Stars, found → now")}
                </th>
                <th scope="col" className={cn(T.thNum, "hidden sm:table-cell")}>
                  {tr("Early Signal")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className={cn(T.row, "row-tap")}>
                  <td className={cn(T.td, "num text-muted-foreground")}>
                    {String(offset + i + 1).padStart(2, "0")}
                  </td>
                  <td className={cn(T.td, "w-full max-w-0 sm:w-auto sm:max-w-[20rem]")}>
                    <Link
                      to="/repo/$owner/$name"
                      params={{ owner: r.owner, name: r.name }}
                      className="block truncate font-mono hover:text-signal"
                    >
                      <span className="text-muted-foreground">{r.owner}/</span>
                      {r.name}
                    </Link>
                    <SectorChip sector={r.sector} />
                    <p className="mt-1 font-mono text-xs text-muted-foreground tabular-nums sm:hidden">
                      {tr("Found")} {r.found_at ? `${when(r.found_at)} UTC` : "—"}
                    </p>
                  </td>
                  <td
                    className={cn(
                      T.td,
                      "hidden whitespace-nowrap font-mono text-xs tabular-nums sm:table-cell",
                    )}
                  >
                    {r.found_at ? when(r.found_at) : "—"}
                  </td>
                  <td
                    className={cn(
                      T.td,
                      "hidden whitespace-nowrap font-mono text-xs text-muted-foreground tabular-nums md:table-cell",
                    )}
                  >
                    {r.repo_created_at ? dayOnly(r.repo_created_at) : "—"}
                  </td>
                  <td className={cn(T.tdNum, "whitespace-nowrap")}>
                    {r.found_stars !== null ? (
                      <span className="text-muted-foreground">{num(r.found_stars)} → </span>
                    ) : null}
                    {num(r.stars)}
                  </td>
                  <td className={cn(T.tdNum, "hidden sm:table-cell")}>
                    {(() => {
                      // Same rule as every other page: no number until 7 days of readings
                      // and enough evidence. A first-day score rests on one or two parts.
                      const view = earlyView(r);
                      if (view.state === "ready") return view.score;
                      if (view.state === "thin")
                        return <span className="text-muted-foreground">—</span>;
                      return <span className="text-muted-foreground">{tr("warming up")}</span>;
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager
        page={page}
        pages={pages}
        onPage={go}
        label={tr("Sweep finds pages")}
        className="mt-4"
      />
    </div>
  );
}
