#!/usr/bin/env node
/**
 * Fills src/i18n/locales/<code>.json with machine translation of two kinds of English text:
 * keyed strings in src/i18n/en.ts, and plain English found in the code as tr("…"), t("…") or msg("…"),
 * where the English itself is the key.
 * Only keys that are missing, or whose English changed since they were translated, are sent.
 * Usage: LOVABLE_API_KEY=... node scripts/translate.mjs [fr es ...]   (no codes = every language)
 * Billed to the workspace's AI usage. Prints the token counts it used.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";

const BATCH = 80;
const MODEL = process.env.TRANSLATE_MODEL ?? "google/gemini-3.8-flash";
const DIR = new URL("../src/i18n/", import.meta.url);
const LANGS = {
  fr: "French",
  es: "Spanish",
  pt: "Portuguese (Brazilian)",
  de: "German",
  zh: "Simplified Chinese",
  ja: "Japanese",
  ko: "Korean",
  hi: "Hindi",
  ar: "Arabic",
  ru: "Russian",
  af: "Afrikaans",
};

// en.ts is a plain object literal of "key": "string" pairs; evaluate it without a TS toolchain.
function readEnglish() {
  const src = readFileSync(new URL("en.ts", DIR), "utf8");
  const body = src.slice(
    src.indexOf("{", src.indexOf("export const en")),
    src.lastIndexOf("} as const") + 1,
  );
  return Function(`return (${body.replace(/\/\/.*$/gm, "")});`)();
}

// Every tr("…") / t("…") / msg("…") string literal in src: the English is the key.
function extract(keyed) {
  const found = {};
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = new URL(name, dir);
      if (statSync(path).isDirectory()) {
        if (name !== "test" && name !== "ui") walk(new URL(`${name}/`, dir));
      } else if (/\.tsx?$/.test(name) && !/\.test\./.test(name)) {
        const src = readFileSync(path, "utf8");
        // Double- or single-quoted: Prettier single-quotes a string that holds a double quote.
        for (const m of src.matchAll(
          /\b(?:tr|t|msg)\(\s*("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')/g,
        )) {
          const lit = m[1];
          const text =
            lit[0] === "'"
              ? JSON.parse(`"${lit.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"')}"`)
              : JSON.parse(lit);
          if (!(text in keyed) && /\p{L}/u.test(text)) found[text] = text;
        }
      }
    }
  };
  walk(new URL("../src/", import.meta.url));
  return found;
}

// Short notes for keys whose English alone is ambiguous. Sent with the batch, never shown.
const CONTEXT = {
  "nav.main": "accessible name of the main navigation menu (as in 'main menu'), not 'home'",
  "nav.calls":
    "name of the track-record page listing predictions Omnivarus made and how they turned out",
  "status.refreshed": "{ago} is an already-translated relative time such as '5 minutes ago'",
  "search.repos": "second half of 'Search repos', shown after the word Search on wide screens",
};

const hash = (s) => createHash("sha1").update(s).digest("hex").slice(0, 10);
const placeholders = (s) => (s.match(/\{\w+\}|<\/?\d+>/g) ?? []).sort().join(",");

const GUIDE = `You translate the interface of Omnivarus, a website that tracks open-source GitHub repositories.
Rules:
- Return only a JSON object with the same keys and translated values.
- Keep every {placeholder} exactly as written, untranslated.
- Text may hold numbered tags like <0>Snapshots</0>: keep each pair, translate the words inside it, and move the pair to where those words belong in your sentence.
- Never translate: Omnivarus, FirstBlip, GitHub, Google, Lovable, Q-Day, README, CI/CD, API, RSS, OpenSSF, Scorecard, SHA-256, repo/owner names, code, file names, URLs.
- Feature names may be translated naturally: Radar, Screener, Called it, Builders, Scanner, Watchlist, Compare, Roadmap, Method, Early Signal, Breakout, Climbing.
- Keep it short, plain and friendly, the same length as the English where you can. Menus and buttons stay brief.
- Keep the ★ symbol and any leading space or punctuation the English has.`;

// Models sometimes add a fence or trailing text: read the first complete JSON object.
function parseObject(text) {
  const start = text.indexOf("{");
  let depth = 0,
    inStr = false,
    esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return JSON.parse(text.slice(start, i + 1));
  }
  throw new Error("no complete JSON object in reply");
}

async function translateWithRetry(langName, batch, tries = 3) {
  for (let n = 1; ; n++) {
    try {
      return await translate(langName, batch);
    } catch (e) {
      if (n >= tries) throw e;
      console.warn(`${langName}: retry ${n} (${e.message.slice(0, 80)})`);
    }
  }
}

async function translate(langName, batch) {
  // Plain-English keys are long, so the model sees short numbered ids instead.
  const ids = Object.keys(batch);
  const entries = Object.fromEntries(ids.map((k, i) => [String(i + 1), batch[k]]));
  const extra = ids
    .map((k, i) => (CONTEXT[k] ? `- ${i + 1}: ${CONTEXT[k]}` : null))
    .filter(Boolean);
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.LOVABLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      response_format: { type: "json_object" },
      reasoning_effort: process.env.TRANSLATE_REASONING ?? "minimal",
      messages: [
        { role: "system", content: GUIDE },
        {
          role: "user",
          content: `Translate into ${langName}:\n${JSON.stringify(entries)}${
            extra.length
              ? `\nNotes on meaning (do not include in output):\n${extra.join("\n")}`
              : ""
          }`,
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  const data = await res.json();
  const raw = parseObject(data.choices[0].message.content);
  const out = Object.fromEntries(ids.map((k, i) => [k, raw[String(i + 1)]]));
  return { out, usage: data.usage ?? {} };
}

const keyed = readEnglish();
const en = { ...keyed, ...extract(keyed) };
const codes = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(LANGS);
const hashFile = new URL("locales/.source.json", DIR);
const sources = existsSync(hashFile) ? JSON.parse(readFileSync(hashFile, "utf8")) : {};
let tokensIn = 0,
  tokensOut = 0;

// DUMP=1 prints every English string as JSON, for scripts/translate_offline.py (free, no AI usage).
if (process.env.DUMP) {
  process.stdout.write(JSON.stringify(en));
  process.exit(0);
}

if (process.env.COUNT) {
  const v = Object.values(en);
  console.log(`${v.length} strings, ${v.join("").length} characters`);
  process.exit(0);
}

// Languages run side by side; batches inside one language run in turn.
async function run(code) {
  const file = new URL(`locales/${code}.json`, DIR);
  const current = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const seen = sources[code] ?? {};
  // A translation already in the file with no recorded hash was written by hand: keep it, record it.
  for (const [k, v] of Object.entries(en)) if (k in current && !(k in seen)) seen[k] = hash(v);
  const todo = Object.fromEntries(
    Object.entries(en).filter(([k, v]) => !(k in current) || seen[k] !== hash(v)),
  );
  const keys = Object.keys(todo);
  for (let i = 0; i < keys.length; i += BATCH) {
    const batch = Object.fromEntries(keys.slice(i, i + BATCH).map((k) => [k, todo[k]]));
    let result;
    try {
      result = await translateWithRetry(LANGS[code], batch);
    } catch (e) {
      // A batch that keeps failing is skipped: English shows for it and the next run tries again.
      console.warn(`${code}: batch at ${i} skipped (${e.message.slice(0, 80)})`);
      continue;
    }
    const { out, usage } = result;
    tokensIn += usage.prompt_tokens ?? 0;
    tokensOut += usage.completion_tokens ?? 0;
    for (const [k, v] of Object.entries(batch)) {
      const t = out[k];
      // A translation that dropped or invented a placeholder is discarded: English shows instead.
      if (typeof t !== "string" || placeholders(t) !== placeholders(v)) {
        console.warn(`${code} ${k}: rejected, falls back to English`);
        continue;
      }
      current[k] = t;
      seen[k] = hash(v);
    }
  }
  // Nothing already in the file is removed or moved; new keys go at the end. The code scan misses
  // plain string constants that are later passed to tr(), so a key it does not list can still be in
  // use (46 were, on 30 Dec 2026). Same rule as scripts/translate_offline.py.
  const sorted = current;
  writeFileSync(file, JSON.stringify(sorted, null, 2) + "\n");
  sources[code] = seen;
  console.log(
    `${code}: ${keys.length} translated, ${Object.keys(sorted).length}/${Object.keys(en).length} keys`,
  );
}
await Promise.all(codes.map(run));
writeFileSync(hashFile, JSON.stringify(sources, null, 1) + "\n");
console.log(`tokens in ${tokensIn}, out ${tokensOut}`);
