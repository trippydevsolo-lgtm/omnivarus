/** Fills {name} placeholders. Unknown placeholders are left as written so a gap is visible, never blank. */
export function interpolate(
  text: string,
  vars?: Record<string, string | number | null | undefined>,
): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** English with placeholders filled: the default for library code that is handed no translator. */
export const englishT: Translate = (key, vars) => interpolate(key, vars);
