/**
 * The Intl tag for writing dates in the reader's language: month names in that language, Latin
 * digits everywhere (as counts are), and day-month-year order for English.
 */
export function dateTag(tag?: string): string {
  if (!tag || tag.startsWith("en")) return "en-GB";
  return `${tag}-u-nu-latn`;
}
