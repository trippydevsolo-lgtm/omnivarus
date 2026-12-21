import { cloneElement, Fragment, type ReactElement, type ReactNode } from "react";

import { useT } from "./index";

/**
 * A translated sentence with links or emphasis inside it.
 * `text` marks each inner part as <0>…</0>, <1>…</1>; `parts` holds the elements those wrap,
 * in that order, and each gets the translated words inside its tag as children.
 * Translators move the tags with the words, so word order can change per language.
 */
export function Rich({
  text,
  parts,
  vars,
}: {
  text: string;
  parts: ReactElement[];
  /** {name} values filled in after translation, before the tags are split. */
  vars?: Record<string, string | number>;
}) {
  const tr = useT();
  return <>{renderRich(tr(text, vars), parts)}</>;
}

/** Splits "a <0>b</0> c" into text and the cloned elements. Unknown or broken tags stay as text. */
export function renderRich(text: string, parts: ReactElement[]): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /<(\d+)>([\s\S]*?)<\/\1>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const el = parts[Number(m[1])];
    if (!el) continue;
    if (m.index > last) out.push(<Fragment key={`t${last}`}>{text.slice(last, m.index)}</Fragment>);
    out.push(cloneElement(el, { key: `p${m.index}` }, m[2]));
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(<Fragment key={`t${last}`}>{text.slice(last)}</Fragment>);
  return out;
}
