import { createWorkflow } from "@lovable.dev/workflows-sdk";

import {
  exportPart,
  planBackup,
  prepareFolders,
  pruneCopies,
  verifyBackup,
} from "@/lib/drive-backup.server";

/** Once a week: copy the long-term tables to the owner's Google Drive as compressed CSV files. */
export const driveBackup = createWorkflow({
  id: "drive-backup",
  version: "v1",
  description:
    "Copies the long-term history tables to the owner's Google Drive once a week as compressed CSV files, checks the copy against the database, and clears out older copies.",
}).handler(async (ctx) => {
  const plan = await ctx.step("plan-copy", () => planBackup(), {
    retry: { maxAttempts: 3, backoff: "exponential", baseMs: 2000 },
    meta: {
      title: "Count the rows to copy",
      description: `Counts the rows in the five long-term tables and decides how many files each one needs.
- Covers daily star counts, daily Early Signal history, recent Early Signal scores, Calls and sector history.
- Leaves out the hourly star readings.
- Takes finished UTC days only: today's rows are still changing and go in next week's copy.
- Splits a table into several files once it passes 50,000 rows.`,
    },
  });

  const folders = await ctx.connector(
    "prepare-folder",
    ({ signal }) => prepareFolders(plan.day, signal),
    {
      connectorId: "google_drive",
      connectionId: "std_01mavmdzzvfqt81n7vqxt9zedn",
      retry: { maxAttempts: 3, backoff: "exponential", baseMs: 2000 },
      meta: {
        title: "Open the Drive folder",
        description: `Finds the "Omnivarus backups" folder in the owner's Google Drive and makes a dated folder inside it for this copy.
- Makes the "Omnivarus backups" folder if it is missing.
- Reuses today's dated folder if a run already made one today.
- Touches nothing else in the Drive.`,
      },
    },
  );

  for (const part of plan.parts)
    await ctx.connector(
      `export-${part.id}`,
      ({ signal }) => exportPart(part, plan.day, folders.copyId, signal),
      {
        connectorId: "google_drive",
        connectionId: "std_01mavmdzzvfqt81n7vqxt9zedn",
        timeout: 300000,
        retry: { maxAttempts: 3, backoff: "exponential", baseMs: 5000 },
        meta: {
          title: "Copy one file to Drive",
          description:
            "Reads one table, or one 50,000-row slice of it, from the database, compresses it as a CSV file and uploads it to this run's dated folder. A retry replaces the file instead of adding a second one.",
          group: { id: "table-files", label: "Table files" },
        },
      },
    );

  const summary = await ctx.connector(
    "check-copy",
    ({ signal }) => verifyBackup(plan, folders, signal),
    {
      connectorId: "google_drive",
      connectionId: "std_01mavmdzzvfqt81n7vqxt9zedn",
      meta: {
        title: "Check the copy",
        description: `Compares the files in Drive with the database and marks the copy as finished.
- Adds up the rows in the uploaded files for each table and counts the database again.
- Stops the run with an error if any table differs, so a wrong copy is never marked finished and nothing older is cleared.
- Adds a manifest file listing each table's files, sizes and row counts.`,
      },
    },
  );

  const cleared = await ctx.connector(
    "clear-old-copies",
    ({ signal }) => pruneCopies(folders.rootId, signal),
    {
      connectorId: "google_drive",
      connectionId: "std_01mavmdzzvfqt81n7vqxt9zedn",
      retry: { maxAttempts: 2, backoff: "fixed", baseMs: 3000 },
      meta: {
        title: "Clear older copies",
        description: `Moves older copies to the Drive bin, which Google empties after 30 days.
- Keeps the 8 newest finished copies.
- Keeps the first copy of every month for good.
- Only ever touches dated folders this backup made; nothing else in the Drive.`,
      },
    },
  );

  return { ...summary, kept: cleared.kept, removed: cleared.removed };
});
