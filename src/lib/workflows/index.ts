import { daily, defineSchedule, registerWorkflows, weekly } from "@lovable.dev/workflows-sdk";

import { callsLedger } from "./calls-ledger";
import { driveBackup } from "./drive-backup";

// Runs between 01:00 and 01:59 UTC every day, on the published site only.
const callsLedgerDaily = defineSchedule({
  id: "calls-ledger-daily",
  workflow: callsLedger,
  cadence: daily({ at: [1] }),
  timeZone: "UTC",
  input: {},
  overlapPolicy: "skip",
});

// Runs on Sundays just after 03:00 UTC, on the published site only.
const driveBackupWeekly = defineSchedule({
  id: "drive-backup-weekly",
  workflow: driveBackup,
  cadence: weekly({ on: ["sun"], at: [3] }),
  timeZone: "UTC",
  input: {},
  overlapPolicy: "skip",
});

export default registerWorkflows({
  workflows: [callsLedger, driveBackup],
  triggers: [callsLedgerDaily, driveBackupWeekly],
});
