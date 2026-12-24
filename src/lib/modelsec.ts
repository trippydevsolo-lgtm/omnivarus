// Model and data file safety: what a repo's own files show about model weights and data files that
// can run code when they are loaded (Python pickle and the formats built on it), the safer formats
// that can't, notebooks, and loader calls in a sample of its Python sources. For the LLMs and Data &
// Analytics sectors, whose main risk the checks every repo gets don't read.
// Client-safe pure rules over public files read live when a dossier opens and never stored. Text
// patterns only: nothing is downloaded, loaded or run. Nothing here feeds any score or flag.
// Counts only on public pages: file paths and line contents are never returned.
// "No evidence found" never means unsafe, and "Not seen" never means safe.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

import type { CheckState } from "./buildsec";

export type ModelCheck = {
  id: "pickle-files" | "safe-formats" | "unsafe-loads" | "remote-code" | "notebooks";
  label: string;
  what: string;
  state: CheckState;
  word: string;
  detail: string;
};

// ---- finding the files ----------------------------------------------------------------------------

/** Tests, examples, vendored and dependency code. */
export const SKIP_PATH =
  /(?:^|\/)(?:tests?|__tests__|testdata|test-data|fixtures?|vendor|third[_-]party|thirdparty|node_modules|site-packages|\.venv|venv|build|dist)(?:\/|$)/i;

/** Formats that can run code when loaded: pickle and what's built on it (PyTorch, joblib, Keras H5 Lambda layers). */
export const PICKLE_FILE =
  /\.(?:pkl|pickle|joblib|pt|pth|ckpt|dill|sav)$|(?:^|\/)pytorch_model[\w.-]*\.bin$/i;
/** Formats that store numbers only and can't run code when loaded. */
export const SAFE_FILE = /\.(?:safetensors|onnx|gguf|tflite)$/i;
export const NOTEBOOK = /\.ipynb$/i;
const PY = /\.py$/i;
/** Python files most likely to load models or data, read first. */
const LIKELY = /(?:load|model|infer|serv|predict|pipeline|checkpoint|util|train|app|main)/i;

export const LIMITS = { source: 30 } as const;

export type ModelCandidates = {
  pickleFiles: number;
  safeFiles: number;
  notebooks: number;
  pyFiles: number;
  /** Python sources to read, likely loaders first, then shallowest. */
  source: string[];
};

export function modelCandidates(paths: string[]): ModelCandidates {
  let pickleFiles = 0;
  let safeFiles = 0;
  let notebooks = 0;
  const py: string[] = [];
  for (const p of paths) {
    if (SKIP_PATH.test(p)) continue;
    if (PICKLE_FILE.test(p)) pickleFiles++;
    else if (SAFE_FILE.test(p)) safeFiles++;
    else if (NOTEBOOK.test(p)) notebooks++;
    else if (PY.test(p) && !/(?:^|\/)(?:setup|conftest|__init__)\.py$/i.test(p)) py.push(p);
  }
  const depth = (p: string) => p.split("/").length;
  const base = (p: string) => p.slice(p.lastIndexOf("/") + 1);
  const source = py
    .sort(
      (a, b) =>
        Number(LIKELY.test(base(b))) - Number(LIKELY.test(base(a))) ||
        depth(a) - depth(b) ||
        a.localeCompare(b),
    )
    .slice(0, LIMITS.source);
  return { pickleFiles, safeFiles, notebooks, pyFiles: py.length, source };
}

// ---- reading the sources --------------------------------------------------------------------------

/** Python comments and docstrings removed, so commented-out calls don't count. */
export function stripPython(src: string): string {
  return src.replace(/("""|''')[\s\S]*?\1/g, " ").replace(/(^|[^"'\w])#[^\n]*/g, "$1 ");
}

/** Libraries whose import shows the repo works with models or data files. */
const ML_IMPORT =
  /^\s*(?:import|from)\s+(?:torch|tensorflow|keras|sklearn|joblib|transformers|diffusers|safetensors|numpy|pandas|onnx|onnxruntime|llama_cpp|vllm|xgboost|lightgbm|huggingface_hub|datasets|polars)\b/m;

/** The argument list of each call to `name(`, parentheses balanced. */
function callArgs(src: string, name: RegExp): string[] {
  const out: string[] = [];
  const re = new RegExp(`${name.source}\\s*\\(`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    for (; i < src.length && depth > 0; i++) {
      if (src[i] === "(") depth++;
      else if (src[i] === ")") depth--;
    }
    out.push(src.slice(start, i - 1));
  }
  return out;
}

export type SourceHits = {
  ml: boolean;
  /** pickle.load(s), joblib.load, dill.load(s), pandas read_pickle, cloudpickle. */
  pickleLoads: number;
  /** torch.load without weights_only=True. */
  torchUnsafe: number;
  /** torch.load with weights_only=True. */
  torchSafe: number;
  /** numpy load with allow_pickle=True. */
  numpyPickle: number;
  /** trust_remote_code=True. */
  remoteCode: number;
};

export function sourceHits(text: string): SourceHits {
  const s = stripPython(text);
  const torch = callArgs(s, /\btorch\.load/);
  const torchSafe = torch.filter((a) => /\bweights_only\s*=\s*True\b/.test(a)).length;
  return {
    ml: ML_IMPORT.test(s),
    pickleLoads: (
      s.match(
        /\b(?:c?pickle|cloudpickle|dill)\.loads?\s*\(|\bjoblib\.load\s*\(|\bread_pickle\s*\(|\bUnpickler\s*\(/g,
      ) ?? []
    ).length,
    torchUnsafe: torch.length - torchSafe,
    torchSafe,
    numpyPickle: callArgs(s, /\b(?:np|numpy)\.load/).filter((a) =>
      /\ballow_pickle\s*=\s*True\b/.test(a),
    ).length,
    remoteCode: (s.match(/\btrust_remote_code\s*=\s*True\b/g) ?? []).length,
  };
}

// ---- the panel ------------------------------------------------------------------------------------

export type ModelInput = {
  paths: string[] | null;
  truncated: boolean;
  candidates: ModelCandidates | null;
  /** Texts of the Python sources read (from candidates.source). */
  sources: string[];
};

export type ModelSafety = {
  checked: boolean;
  applies: boolean;
  truncated: boolean;
  counts: { pickleFiles: number; safeFiles: number; notebooks: number; sourcesRead: number };
  checks: ModelCheck[];
};

const WORD = {
  evidence: msg("Evidence found"),
  partial: msg("Partly"),
  noEvidence: msg("No evidence found"),
  review: msg("Pattern to review"),
  notSeen: msg("Not seen"),
  none: msg("Not checked"),
  na: msg("Doesn't apply"),
};

const defs: Omit<ModelCheck, "state" | "word" | "detail">[] = [
  {
    id: "pickle-files",
    label: msg("Files that can run code when loaded"),
    what: msg(
      "Pickle, joblib and PyTorch checkpoint files in the repo. Loading one runs any code its author put in it.",
    ),
  },
  {
    id: "safe-formats",
    label: msg("Safer model formats"),
    what: msg("safetensors, ONNX, GGUF or TFLite files, which hold numbers and can't run code."),
  },
  {
    id: "unsafe-loads",
    label: msg("Loaders that unpickle"),
    what: msg(
      "Calls in the Python sample that unpickle: pickle or joblib loads, torch.load without weights_only=True, numpy with allow_pickle=True.",
    ),
  },
  {
    id: "remote-code",
    label: msg("Remote model code switched on"),
    what: msg(
      "trust_remote_code=True, which runs Python downloaded with a model from the Hugging Face Hub.",
    ),
  },
  {
    id: "notebooks",
    label: msg("Notebooks"),
    what: msg(
      "Jupyter notebooks run any code in them when you run their cells. Read before running.",
    ),
  },
];

const notSeen = (d: (typeof defs)[number], detail: string): ModelCheck => ({
  ...d,
  state: "none",
  word: WORD.notSeen,
  detail,
});

export function modelSafety(input: ModelInput): ModelSafety {
  const c = input.candidates;
  const hits = input.sources.map(sourceHits);
  const ml = hits.some((h) => h.ml);
  const counts = {
    pickleFiles: c?.pickleFiles ?? 0,
    safeFiles: c?.safeFiles ?? 0,
    notebooks: c?.notebooks ?? 0,
    sourcesRead: input.sources.length,
  };
  const applies = Boolean(
    c && (counts.pickleFiles > 0 || counts.safeFiles > 0 || counts.notebooks > 0 || ml),
  );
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
  if (!applies)
    return {
      ...base,
      checks: defs.map((d) => ({
        ...d,
        state: "na",
        word: WORD.na,
        detail: msg("No model or data files, notebooks or ML library imports outside tests"),
      })),
    };

  const sum = (k: keyof Omit<SourceHits, "ml">) => hits.reduce((n, h) => n + h[k], 0);
  const read = interpolate(msg("Python files read: {n}"), { n: counts.sourcesRead });
  const checks: ModelCheck[] = [];

  checks.push(
    counts.pickleFiles > 0
      ? {
          ...defs[0]!,
          state: "review",
          word: WORD.review,
          detail: interpolate(msg("Pickle-based files in the repo: {n}"), {
            n: counts.pickleFiles,
          }),
        }
      : notSeen(defs[0]!, msg("No pickle, joblib or checkpoint files outside tests")),
  );

  checks.push(
    counts.safeFiles > 0
      ? {
          ...defs[1]!,
          state: "good",
          word: WORD.evidence,
          detail: interpolate(msg("Safer-format files in the repo: {n}"), { n: counts.safeFiles }),
        }
      : {
          ...defs[1]!,
          state: "none",
          word: WORD.noEvidence,
          detail: msg("No safetensors, ONNX, GGUF or TFLite files in the repo"),
        },
  );

  const unsafe = sum("pickleLoads") + sum("torchUnsafe") + sum("numpyPickle");
  const safeTorch = sum("torchSafe");
  checks.push(
    counts.sourcesRead === 0
      ? {
          ...defs[2]!,
          state: "none",
          word: WORD.none,
          detail: msg("No Python files could be read"),
        }
      : unsafe > 0
        ? {
            ...defs[2]!,
            state: "review",
            word: WORD.review,
            detail: interpolate(msg("Unpickling calls: {n} · in {f} Python files read"), {
              n: unsafe,
              f: counts.sourcesRead,
            }),
          }
        : safeTorch > 0
          ? {
              ...defs[2]!,
              state: "good",
              word: WORD.evidence,
              detail: interpolate(msg("torch.load calls with weights_only=True: {n}"), {
                n: safeTorch,
              }),
            }
          : notSeen(defs[2]!, read),
  );

  const remote = sum("remoteCode");
  checks.push(
    counts.sourcesRead === 0
      ? {
          ...defs[3]!,
          state: "none",
          word: WORD.none,
          detail: msg("No Python files could be read"),
        }
      : remote > 0
        ? {
            ...defs[3]!,
            state: "review",
            word: WORD.review,
            detail: interpolate(msg("trust_remote_code=True: {n}"), { n: remote }),
          }
        : notSeen(defs[3]!, read),
  );

  checks.push(
    counts.notebooks > 0
      ? {
          ...defs[4]!,
          state: "partial",
          word: msg("Read before running"),
          detail: interpolate(msg("Notebooks in the repo: {n}"), { n: counts.notebooks }),
        }
      : notSeen(defs[4]!, msg("No notebooks outside tests")),
  );

  return { ...base, checks };
}
