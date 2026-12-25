/**
 * Counts in the page language: 1,204 in English, 1.204 in German, 1 204 in French, 12,04,567 in Hindi.
 * Always Latin digits (0-9), so the server and every browser write the same thing and the page
 * hydrates without a mismatch; only the grouping and decimal marks follow the language.
 */
const formats = new Map<string, Intl.NumberFormat>();

export function formatNumber(n: number, tag = "en"): string {
  if (!Number.isFinite(n)) return String(n);
  let f = formats.get(tag);
  if (!f) {
    try {
      f = new Intl.NumberFormat(tag, { numberingSystem: "latn" });
    } catch {
      f = new Intl.NumberFormat("en-US");
    }
    formats.set(tag, f);
  }
  return f.format(n);
}

/** A whole number already written the en-US way, with comma groups: "1,204", "+12,000", "-3,500". */
const EN_GROUPED = /^([+-]?)(\d{1,3}(?:,\d{3})+)$/;

/**
 * A value handed to a translated text: a count written the en-US way ("1,204") is rewritten in the
 * page language. Everything else is left exactly as given: raw numbers (a year or a Call number must
 * never become "2.026"), numbers under 1,000 (the same in every language), decimals and words.
 */
export function localizeValue<T>(v: T, tag: string): T | string {
  if (tag === "en" || tag.startsWith("en-") || typeof v !== "string") return v;
  const m = EN_GROUPED.exec(v);
  if (!m) return v;
  return m[1] + formatNumber(Number(m[2]!.replace(/,/g, "")), tag);
}

/** All values of a text, localized as above. */
export function localizeVars<V extends Record<string, string | number>>(
  vars: V | undefined,
  tag: string,
): V | undefined {
  if (!vars || tag === "en" || tag.startsWith("en-")) return vars;
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(vars)) out[k] = localizeValue(v, tag);
  return out as V;
}
