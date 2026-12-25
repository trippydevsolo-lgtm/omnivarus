import type { Locale } from "./locales";
import { en, type MessageKey } from "./en";

/** Keyed strings (en.ts) and plain English strings used as their own key, both in one file per language. */
export type Messages = Partial<Record<string, string>>;
export type Text = MessageKey | (string & {});

// Each language is its own chunk: a visitor only downloads the one they picked.
const files = import.meta.glob<{ default: Messages }>("./locales/*.json");
// Hand-written plural forms, kept apart from ./locales so the translation scripts never touch them:
// { "<English text>": { "one": "...", "few": "...", "many": "...", "other": "..." } }. A form the file
// lacks falls back to the plain translation in ./locales.
const pluralFiles = import.meta.glob<{ default: Record<string, PluralForms> }>("./plurals/*.json");
type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>>;

/** Separates a text from its plural form inside Messages ("{n} repos" + SEP + "one"). Never in real text. */
export const PLURAL_SEP = "\u001f";

/** Folds a plural file into Messages as "<text><SEP><form>" entries. */
export function withPlurals(messages: Messages, plurals: Record<string, PluralForms>): Messages {
  const out: Messages = { ...messages };
  for (const [text, forms] of Object.entries(plurals)) {
    for (const [form, value] of Object.entries(forms)) {
      if (value) out[`${text}${PLURAL_SEP}${form}`] = value;
    }
  }
  return out;
}

/** The picked language's strings. English needs none (it is the fallback); a missing file falls back too. */
export async function loadMessages(locale: Locale): Promise<Messages> {
  if (locale === "en") return {};
  const load = files[`./locales/${locale}.json`];
  if (!load) return {};
  try {
    const messages = (await load()).default;
    const loadPlurals = pluralFiles[`./plurals/${locale}.json`];
    return loadPlurals ? withPlurals(messages, (await loadPlurals()).default) : messages;
  } catch {
    return {};
  }
}

const rules = new Map<string, Intl.PluralRules>();
const seps = new Map<string, { group: string; decimal: string }>();
/** A language's digit-group and decimal marks, such as "." and "," in German. */
function separators(tag: string): { group: string; decimal: string } {
  let v = seps.get(tag);
  if (!v) {
    const parts = new Intl.NumberFormat(tag).formatToParts(12345.6);
    v = {
      group: parts.find((p) => p.type === "group")?.value ?? ",",
      decimal: parts.find((p) => p.type === "decimal")?.value ?? ".",
    };
    seps.set(tag, v);
  }
  return v;
}
/** The CLDR plural form of a number in a language: "one", "few", "many"... */
export function pluralForm(tag: string, n: number): Intl.LDMLPluralRule {
  let r = rules.get(tag);
  if (!r) rules.set(tag, (r = new Intl.PluralRules(tag)));
  return r.select(n);
}

/**
 * The number a text's noun agrees with: {count} or {n} when the text has one, else the last number
 * placeholder ("{from}–{to} of {total} repos" agrees with total). Null when the text counts nothing.
 */
export function countOf(
  key: string,
  vars?: Record<string, string | number>,
  tag = "en",
): number | null {
  if (!vars) return null;
  // Numbers arrive raw (12) or already formatted ("1,204", "1 204"): both count.
  const num = (v: unknown): number | null => {
    // Arabic-Indic digits and separators count too.
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v !== "string") return null;
    const w = v
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/\u066c/g, ",")
      .replace(/\u066b/g, ".");
    // Grouped in this language's own way: "1,204" in English, "1.204" in Portuguese and German,
    // "1 204" in French. A lone mark that is this language's decimal mark ("1,204" in German)
    // stays a decimal.
    const { group, decimal } = separators(tag);
    const grouped = /^-?\d{1,3}([,.'\u00a0\u202f\u2019 ]\d{3})+$/.test(w);
    const lone = w.replace(/[^,.'\u00a0\u202f\u2019 ]/g, "");
    const isDecimal = grouped && lone.length === 1 && lone === decimal && decimal !== group;
    const s = grouped && !isDecimal ? w.replace(/[^\d-]/g, "") : w.replace(decimal, ".");
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
  };
  // Keyed texts ("status.repos") are read through their English template.
  const text = (en as Record<string, string>)[key] ?? key;
  const names = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
  for (const name of ["count", "n"]) {
    if (names.includes(name) && num(vars[name]) !== null) return num(vars[name]);
  }
  for (let i = names.length - 1; i >= 0; i--) {
    const v = num(vars[names[i]!]);
    if (v !== null) return v;
  }
  return null;
}

/**
 * A translated string, or the English one when this language has no translation yet. With a plural
 * form ("one", "few"...), the hand-written form for it wins when the language has one.
 */
export function lookup(messages: Messages, key: Text, form?: Intl.LDMLPluralRule): string {
  if (form) {
    const p = messages[`${key}${PLURAL_SEP}${form}`];
    if (p) return p;
  }
  return messages[key] ?? (en as Record<string, string>)[key] ?? matchPattern(messages, key) ?? key;
}

type Pattern = { re: RegExp; key: string; names: string[]; fixed: number };
const patterns = new WeakMap<Messages, Pattern[]>();
const matched = new WeakMap<Messages, Map<string, string | null>>();

/**
 * Text that was filled in before it reached the page (by the server, a cache, or library code), such as
 * "3 of 5 workflows declare permissions", is matched back to its template ("{declared} of {n} workflows
 * declare permissions"), and the template's translation is filled with the same values. Values that
 * are themselves known strings are translated too. Misses return null and fall back to English.
 */
function matchPattern(messages: Messages, text: string): string | null {
  if (!text || text.length > 2000) return null;
  let seen = matched.get(messages);
  if (!seen) matched.set(messages, (seen = new Map()));
  const hit = seen.get(text);
  if (hit !== undefined) return hit;
  let list = patterns.get(messages);
  if (!list) {
    list = Object.keys(messages)
      .filter((k) => /\{\w+\}/.test(k) && !k.includes(PLURAL_SEP))
      .map((key) => {
        const names: string[] = [];
        const body = key
          .split(/(\{\w+\})/)
          .map((part) => {
            const m = /^\{(\w+)\}$/.exec(part);
            if (m) {
              names.push(m[1]!);
              return "([\\s\\S]+?)";
            }
            return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          })
          .join("");
        return {
          re: new RegExp(`^${body}$`),
          key,
          names,
          fixed: key.replace(/\{\w+\}/g, "").length,
        };
      })
      .filter((p) => p.fixed >= 4)
      .sort((a, b) => b.fixed - a.fixed);
    patterns.set(messages, list);
  }
  let out: string | null = null;
  for (const p of list) {
    const m = p.re.exec(text);
    if (!m) continue;
    let t = messages[p.key]!;
    p.names.forEach((name, i) => {
      const v = m[i + 1]!;
      t = t.split(`{${name}}`).join(messages[v] ?? v);
    });
    out = t;
    break;
  }
  if (seen.size < 5000) seen.set(text, out);
  return out;
}

/**
 * Marks English text that lives outside a component (lists, constants) for the extractor. Returns
 * it unchanged: translate it where it renders with t(text).
 */
export function msg<T extends string>(text: T): T {
  return text;
}
