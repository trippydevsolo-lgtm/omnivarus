import { daily, defineSchedule, registerWorkflows } from "@lovable.dev/workflows-sdk";

import { callsLedger } from "./calls-ledger";

// Runs between 01:00 and 01:59 UTC every day, on the published site only.
const callsLedgerDaily = defineSchedule({
  id: "calls-ledger-daily",
  workflow: callsLedger,
  cadence: daily({ at: [1] }),
  timeZone: "UTC",
  input: {},
  overlapPolicy: "skip",
});

export default registerWorkflows({ workflows: [callsLedger], triggers: [callsLedgerDaily] });
