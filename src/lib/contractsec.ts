// Smart contract project hygiene: what a Web3 repo's own files show about contract tests, static
// analysis and fuzzing set up, audit report files and wallet key files checked in. This is not a
// contract audit and never says a contract is safe: it reads file names and CI workflow text only.
// Client-safe pure rules over public files read live when a dossier opens and never stored. Nothing
// is compiled, deployed or run. Nothing here feeds any score or flag.
// Counts only on public pages: file paths and line contents are never returned.
// "No evidence found" never means unsafe, and "Not seen" never means safe.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

import type { CheckState } from "./buildsec";

export type ContractCheck = {
  id: "tests" | "analysis" | "audit-files" | "wallet-keys";
  label: string;
  what: string;
  state: CheckState;
  word: string;
  detail: string;
};

// ---- finding the files ----------------------------------------------------------------------------

/** Dependency, vendored and generated code, plus examples. Tests are kept: they're a check. */
export const SKIP_PATH =
  /(?:^|\/)(?:node_modules|lib|vendor|third[_-]party|thirdparty|examples?|samples?|demo|artifacts|cache|out|build|typechain(?:-types)?|target)(?:\/|$)/i;

/** Smart contract sources: Solidity, Vyper, Move, Cairo. */
export const CONTRACT = /\.(?:sol|vy|move|cairo)$/i;
/** Project files of contract frameworks (Anchor for Solana programs, whose sources are Rust). */
export const FRAMEWORK =
  /(?:^|\/)(?:foundry\.toml|hardhat\.config\.(?:js|ts|cjs|mjs)|truffle-config\.js|Anchor\.toml|Move\.toml|Scarb\.toml|brownie-config\.ya?ml|ape-config\.ya?ml)$/i;
const TEST_DIR = /(?:^|\/)(?:tests?|spec)\//i;
const TEST_FILE = /\.t\.sol$|(?:^|\/)test_[\w-]+\.py$|\.(?:test|spec)\.[jt]s$/i;
/** Config files whose presence shows a contract analyzer or fuzzer is set up. */
const ANALYZER_FILE =
  /(?:^|\/)(?:slither\.config\.json|\.solhint(?:\.json|rc(?:\.json)?)?|echidna[\w.-]*\.ya?ml|medusa\.json|aderyn\.toml|halmos\.toml|\.mythril[\w.-]*|certora)(?:\/|$)/i;
const ANALYZER_TEXT =
  /\b(?:slither|mythril|myth\s+analyze|aderyn|echidna|medusa|halmos|certora|solhint|semgrep[^\n]*solidity|4naly3er|forge\s+test|forge\s+coverage|anchor\s+test|hardhat\s+test|npx\s+hardhat\s+coverage)\b/i;
const WORKFLOW = /^\.github\/workflows\/[^/]+\.ya?ml$/i;
/** Audit reports as files: an audits folder, or a report named audit. */
const AUDIT_FILE = /(?:^|\/)audits?\/[^/]+\.(?:pdf|md)$|(?:^|\/)[\w.-]*audit[\w.-]*\.(?:pdf|md)$/i;
/**
 * Wallet key files: Ethereum keystore (UTC--…), Solana keypair JSON, mnemonic or seed phrase files.
 * The secrets hygiene panel already covers .env files and key bundles.
 */
export const WALLET_KEY =
  /(?:^|\/)UTC--\d{4}-[\w.-]+$|(?:^|\/)(?:id|[\w-]*keypair[\w-]*|[\w-]*wallet[\w-]*-key)\.json$|(?:^|\/)[\w.-]*(?:mnemonic|seed[-_]?phrase)[\w.-]*(?:\.txt|\.json)?$|(?:^|\/)\.secret$/i;
/** Templates and docs that name key files without holding one. */
const KEY_TEMPLATE = /\.(?:example|sample|template|md)$|(?:^|\/)(?:docs?)\//i;

export const LIMITS = { workflow: 15 } as const;

export type ContractCandidates = {
  contracts: number;
  frameworks: number;
  tests: number;
  analyzerFiles: number;
  auditFiles: number;
  walletKeys: number;
  /** Key-looking files inside test folders: usually throwaway keys for a local chain. */
  testKeys: number;
  workflow: string[];
};

export function contractCandidates(paths: string[]): ContractCandidates {
  let contracts = 0;
  let frameworks = 0;
  let tests = 0;
  let analyzerFiles = 0;
  let auditFiles = 0;
  let walletKeys = 0;
  let testKeys = 0;
  // JavaScript, Rust or Python tests count only next to a contract framework (Hardhat, Anchor, Ape…).
  let scriptTests = 0;
  const workflow: string[] = [];
  for (const p of paths) {
    if (WORKFLOW.test(p)) {
      workflow.push(p);
      continue;
    }
    if (SKIP_PATH.test(p)) continue;
    const isTest = TEST_FILE.test(p) || (TEST_DIR.test(p) && CONTRACT.test(p));
    if (CONTRACT.test(p) && !isTest && !TEST_DIR.test(p)) contracts++;
    if (FRAMEWORK.test(p)) frameworks++;
    if (isTest && /\.(?:sol|vy|move|cairo)$/i.test(p)) tests++;
    else if (isTest || (TEST_DIR.test(p) && /\.(?:[jt]s|rs|py)$/i.test(p))) scriptTests++;
    if (ANALYZER_FILE.test(p)) analyzerFiles++;
    if (AUDIT_FILE.test(p)) auditFiles++;
    if (WALLET_KEY.test(p) && !KEY_TEMPLATE.test(p)) {
      if (TEST_DIR.test(p)) testKeys++;
      else walletKeys++;
    }
  }
  return {
    contracts,
    frameworks,
    tests: tests + (frameworks > 0 ? scriptTests : 0),
    analyzerFiles,
    auditFiles,
    walletKeys,
    testKeys,
    workflow: workflow.sort().slice(0, LIMITS.workflow),
  };
}

// ---- the panel ------------------------------------------------------------------------------------

export type ContractInput = {
  paths: string[] | null;
  truncated: boolean;
  candidates: ContractCandidates | null;
  /** Texts of the CI workflows read (from candidates.workflow). */
  workflows: string[];
};

export type ContractSafety = {
  checked: boolean;
  applies: boolean;
  truncated: boolean;
  counts: { contracts: number; frameworks: number; workflowsRead: number };
  checks: ContractCheck[];
};

const WORD = {
  evidence: msg("Evidence found"),
  noEvidence: msg("No evidence found"),
  review: msg("Pattern to review"),
  notSeen: msg("Not seen"),
  none: msg("Not checked"),
  na: msg("Doesn't apply"),
};

const defs: Omit<ContractCheck, "state" | "word" | "detail">[] = [
  {
    id: "tests",
    label: msg("Contract tests"),
    what: msg("Test files next to the contracts: Foundry .t.sol, Hardhat, Anchor or Python tests."),
  },
  {
    id: "analysis",
    label: msg("Analyzers and fuzzers set up"),
    what: msg(
      "Config files or CI steps for Slither, Mythril, Aderyn, Echidna, Medusa, Halmos, Certora or Solhint, or CI that runs the contract tests.",
    ),
  },
  {
    id: "audit-files",
    label: msg("Audit report files"),
    what: msg(
      "Files in an audits folder or named audit. Omnivarus doesn't check who wrote them, which version they cover or whether findings were fixed.",
    ),
  },
  {
    id: "wallet-keys",
    label: msg("Wallet key files checked in"),
    what: msg(
      "Ethereum keystore files, Solana keypair JSON, or files named mnemonic or seed phrase. Anyone with one can move that wallet's funds.",
    ),
  },
];

export function contractSafety(input: ContractInput): ContractSafety {
  const c = input.candidates;
  const counts = {
    contracts: c?.contracts ?? 0,
    frameworks: c?.frameworks ?? 0,
    workflowsRead: input.workflows.length,
  };
  const applies = Boolean(c && (counts.contracts > 0 || counts.frameworks > 0));
  const base = { checked: input.paths !== null, applies, truncated: input.truncated, counts };
  if (!base.checked)
    return {
      ...base,
      applies: false,
      checks: defs.map((d) => ({
        ...d,
        state: "none",
        word: WORD.none,
        detail: msg("Couldn't read the file list"),
      })),
    };
  if (!applies || !c)
    return {
      ...base,
      checks: defs.map((d) => ({
        ...d,
        state: "na",
        word: WORD.na,
        detail: msg("No contract sources or contract framework files outside dependencies"),
      })),
    };

  const ciSteps = input.workflows.filter((t) => ANALYZER_TEXT.test(t)).length;
  const checks: ContractCheck[] = [
    c.tests > 0
      ? {
          ...defs[0]!,
          state: "good",
          word: WORD.evidence,
          detail: interpolate(msg("Test files: {n}"), { n: c.tests }),
        }
      : {
          ...defs[0]!,
          state: "none",
          word: WORD.noEvidence,
          detail: msg("No contract test files found"),
        },
    c.analyzerFiles + ciSteps > 0
      ? {
          ...defs[1]!,
          state: "good",
          word: WORD.evidence,
          detail: interpolate(msg("Config files: {n} · CI workflows that run one: {w}"), {
            n: c.analyzerFiles,
            w: ciSteps,
          }),
        }
      : {
          ...defs[1]!,
          state: "none",
          word: WORD.noEvidence,
          detail: interpolate(msg("CI workflows read: {n}"), { n: counts.workflowsRead }),
        },
    c.auditFiles > 0
      ? {
          ...defs[2]!,
          state: "partial",
          word: msg("Files present, not verified"),
          detail: interpolate(msg("Audit report files: {n}"), { n: c.auditFiles }),
        }
      : {
          ...defs[2]!,
          state: "none",
          word: WORD.notSeen,
          detail: msg("No audit report files in the repo"),
        },
    c.walletKeys > 0
      ? {
          ...defs[3]!,
          state: "review",
          word: WORD.review,
          detail: interpolate(msg("Files that look like wallet keys: {n}"), { n: c.walletKeys }),
        }
      : c.testKeys > 0
        ? {
            ...defs[3]!,
            state: "partial",
            word: msg("Only in test folders"),
            detail: interpolate(
              msg("Key-looking files in test folders, usually throwaway local-chain keys: {n}"),
              { n: c.testKeys },
            ),
          }
        : {
            ...defs[3]!,
            state: "good",
            word: WORD.notSeen,
            detail: msg("No keystore, keypair or seed phrase files by name"),
          },
  ];
  return { ...base, checks };
}
