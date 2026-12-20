import type { Locale } from "./locales";
import { en, type MessageKey } from "./en";

/** Keyed strings (en.ts) and plain English strings used as their own key, both in one file per language. */
export type Messages = Partial<Record<string, string>>;
export type Text = MessageKey | (string & {});

// Each language is its own chunk: a visitor only downloads the one they picked.
const files = import.meta.glob<{ default: Messages }>("./locales/*.json");

/** The picked language's strings. English needs none (it is the fallback); a missing file falls back too. */
export async function loadMessages(locale: Locale): Promise<Messages> {
  if (locale === "en") return {};
  const load = files[`./locales/${locale}.json`];
  if (!load) return {};
  try {
    return (await load()).default;
  } catch {
    return {};
  }
}

/** A translated string, or the English one when this language has no translation yet. */
export function lookup(messages: Messages, key: Text): string {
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
      .filter((k) => /\{\w+\}/.test(k))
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
