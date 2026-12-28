// One Call's own page, /calls/<number>: its receipt, a link to share and its own link preview.
// Call #1 is the first call ever made. The receipt reads the same stored readings as /calls.
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Receipt, day } from "@/components/call-receipt";
import { Breadcrumbs, DocsLink, PageHeader } from "@/components/kit";
import { RouteError } from "@/components/route-states";
import { CALL_THRESHOLD } from "@/lib/early";
import { SITE_ORIGIN, shareImage, previewText } from "@/lib/feeds";
import { callQuery } from "@/lib/radar.queries";

import { msg, useT, useNum } from "@/i18n";

// Same ceiling as getCall's input check, so a too-large number is a 404, not a server error.
const MAX_CALL = 100_000;
const parseN = (s: string) =>
  /^[1-9]\d{0,5}$/.test(s) && Number(s) <= MAX_CALL ? Number(s) : null;

export const Route = createFileRoute("/calls_/$n")({
  loader: async ({ context, params }) => {
    const n = parseN(params.n);
    if (n === null) throw notFound();
    const data = await context.queryClient.ensureQueryData(callQuery(n));
    if (!data.call) throw notFound();
    return data;
  },
  head: ({ loaderData, params }) => {
    const c = loaderData?.call;
    if (!c)
      return { meta: [{ title: "Call — Omnivarus" }, { name: "robots", content: "noindex" }] };
    const title = `Call #${params.n}: ${c.full_name} — Omnivarus`;
    const desc = `Omnivarus called ${c.full_name} on ${day(c.called_at)} with an Early Signal of ${c.score} at ${c.stars_at_call.toLocaleString("en-US")} stars. Graded 7 and 30 days later, hit or miss.`;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: previewText(title) },
        { property: "og:description", content: previewText(desc) },
        { property: "og:type", content: "article" },
        ...shareImage(
          `/api/public/og/call/${params.n}`,
          `Omnivarus Call #${params.n}: ${c.full_name}`,
        ),
      ],
      links: [{ rel: "canonical", href: `${SITE_ORIGIN}/calls/${params.n}` }],
    };
  },
  component: CallPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("This call could not load. Try again shortly.")}</RouteError>
  ),
  notFoundComponent: NoCall,
});

function CallPage() {
  const tr = useT();
  const numFmt = useNum();
  const { n } = Route.useParams();
  const loaded = Route.useLoaderData();
  const { data } = useSuspenseQuery({ ...callQuery(Number(n)), initialData: loaded });
  const [copied, setCopied] = useState(false);
  const c = data.call;
  if (!c) return <NoCall />;
  const url = `${SITE_ORIGIN}/calls/${n}`;
  const num = Number(n);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  const xText = `Omnivarus called ${c.full_name} on ${day(c.called_at)} with an Early Signal of ${c.score}. Graded 7 and 30 days later, hit or miss.`;
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <Link to="/calls">{tr("Called it")}</Link>
            <span>{tr("Call #{n}", { n: num })}</span>
          </Breadcrumbs>
        }
        label={tr("Call receipt")}
        title={tr("Call #{n}", { n: num })}
        intro={tr(
          "A dated call: the repo's Early Signal reached {threshold} or more at this reading. What happened next is graded 7 and 30 days later, and misses stay on the page like hits.",
          { threshold: CALL_THRESHOLD },
        )}
      />
      {/* Desktop: receipt on the left at reading width, share and navigation beside it. */}
      <div className="mt-8 lg:grid lg:grid-cols-[minmax(0,44rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <ol>
          <Receipt c={c} n={num} standalone />
        </ol>
        <div className="lg:sticky lg:top-24">
          <div className="mt-6 flex flex-wrap items-center gap-3 lg:mt-0">
            <button
              type="button"
              onClick={copy}
              className="label-mono inline-flex min-h-11 items-center gap-2 border border-signal px-4 text-signal hover:bg-signal/10"
            >
              {copied ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copied ? tr("Link copied") : tr("Copy link")}
            </button>
            <a
              href={`https://x.com/intent/post?text=${encodeURIComponent(xText)}&url=${encodeURIComponent(url)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="label-mono inline-flex min-h-11 items-center border border-border px-4 hover:border-signal hover:text-signal"
            >
              {tr("Post on X")}
            </a>
            <Link
              to="/repo/$owner/$name"
              params={{
                owner: c.full_name.split("/")[0] ?? "",
                name: c.full_name.split("/")[1] ?? "",
              }}
              className="label-mono inline-flex min-h-11 items-center border border-border px-4 hover:border-signal hover:text-signal"
            >
              {tr("Open the dossier")}
            </Link>
          </div>
          <nav
            className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6"
            aria-label={tr("Other calls")}
          >
            {num > 1 ? (
              <Link
                to="/calls/$n"
                params={{ n: String(num - 1) }}
                className="label-mono inline-flex min-h-6 items-center hover:text-signal"
              >
                ← {tr("Call #{n}", { n: num - 1 })}
              </Link>
            ) : (
              <span />
            )}
            <Link
              to="/calls"
              className="label-mono inline-flex min-h-6 items-center text-muted-foreground hover:text-signal"
            >
              {tr("All calls ({n})", { n: numFmt(data.total) })}
            </Link>
            {num < data.total ? (
              <Link
                to="/calls/$n"
                params={{ n: String(num + 1) }}
                className="label-mono inline-flex min-h-6 items-center hover:text-signal"
              >
                {tr("Call #{n}", { n: num + 1 })} →
              </Link>
            ) : (
              <span />
            )}
          </nav>
          <p className="mt-6 text-xs text-muted-foreground">
            {tr("A call is a dated signal, not advice or a forecast.")}{" "}
            <DocsLink to="called-it">{tr("What a call does and doesn't prove")}</DocsLink>
          </p>
        </div>
      </div>
    </div>
  );
}

function NoCall() {
  const tr = useT();
  return (
    <div className="mx-auto max-w-3xl px-6 py-24">
      <p className="label-mono text-hot">{tr("No such call")}</p>
      <h1 className="mt-2 font-display text-3xl font-bold">{tr("This call doesn't exist yet")}</h1>
      <p className="mt-4 text-muted-foreground">
        {tr("Calls are numbered in the order they were made. This number hasn't been reached.")}
      </p>
      <Link
        to="/calls"
        className="label-mono mt-6 inline-block border border-signal px-4 py-2 text-signal"
      >
        {tr("See all calls")}
      </Link>
    </div>
  );
}
