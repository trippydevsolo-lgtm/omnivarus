// /calls/record: the daily fingerprint of every call, published to GitHub, and the in-browser check.
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { CallsProof } from "@/components/calls-proof";
import { CallsShell } from "@/components/calls-shell";
import { RouteError } from "@/components/route-states";
import { shareImage, previewText } from "@/lib/feeds";
import { callsQuery } from "@/lib/radar.queries";

import { msg } from "@/i18n";

export const Route = createFileRoute("/calls_/record")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({ ...callsQuery, revalidateIfStale: true }),
  head: () => ({
    meta: [
      { title: "Tamper-proof record — Called it — Omnivarus" },
      {
        name: "description",
        content:
          "Once a day Omnivarus publishes a SHA-256 fingerprint of every call to GitHub, so anyone can check no call was edited later.",
      },
      { property: "og:title", content: previewText("Tamper-proof record — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "A daily fingerprint of every call on GitHub, and a button to check it yourself.",
        ),
      },
      { property: "og:type", content: "website" },
      ...shareImage("/api/public/og/calls", "Omnivarus Calls: public track record"),
    ],
  }),
  component: RecordPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("The record could not load. Try again shortly.")}</RouteError>
  ),
});

function RecordPage() {
  const { data } = useSuspenseQuery({ ...callsQuery, initialData: Route.useLoaderData() });
  return (
    <CallsShell data={data} tab="record">
      <CallsProof
        rows={data.ledger}
        callsMade={data.calls.length}
        className="scroll-mt-[calc(var(--header-h)+5.375rem)]"
      />
    </CallsShell>
  );
}
