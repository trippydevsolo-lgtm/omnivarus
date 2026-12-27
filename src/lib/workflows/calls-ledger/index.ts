import { createWorkflow } from "@lovable.dev/workflows-sdk";

import { publishLedgerNow } from "@/lib/calls-ledger.server";

/** Once a day: publish a fingerprint of every Call to GitHub, so anyone can check Calls weren't edited later. */
export const callsLedger = createWorkflow({
  id: "calls-ledger",
  version: "v1",
  description:
    "Publishes a daily fingerprint of every Call to a public GitHub branch, so anyone can check that Calls were not edited afterwards.",
}).handler(async (ctx) => {
  return await ctx.connector(
    "publish-fingerprint",
    async () => {
      const result = await publishLedgerNow();
      console.log(`[job] ledger ${result.status} ${result.day} via Workflow`);
      return result;
    },
    {
      connectorId: "github",
      connectionId: "std_01m9szy8tqfbbtf226mt4pqrz6",
      retry: { maxAttempts: 3, backoff: "exponential", baseMs: 2000 },
      meta: {
        title: "Publish the Calls fingerprint",
        description: `Reads every Call and adds today's fingerprint file to the calls-ledger branch of the Omnivarus GitHub repository.
- Covers every Call as the public can read it, including recorded 7-day and 30-day results.
- Adds one new file per UTC day and never edits or replaces an earlier file.
- Does nothing if today's fingerprint is already recorded.
- Creates the calls-ledger branch the first time it runs.
- Records the day, the fingerprint and the file's address so the Called it page can show them.`,
      },
    },
  );
});
