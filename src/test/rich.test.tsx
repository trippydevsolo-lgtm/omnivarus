import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { renderRich } from "@/i18n/rich";

const html = (text: string, parts: React.ReactElement[]) =>
  renderToStaticMarkup(<>{renderRich(text, parts)}</>);

describe("renderRich", () => {
  it("wraps tagged words in their element", () => {
    expect(html("See <0>Snapshots</0> in the Method.", [<a href="/docs#snapshots" />])).toBe(
      'See <a href="/docs#snapshots">Snapshots</a> in the Method.',
    );
  });
  it("follows the translated order of the tags", () => {
    expect(html("<1>B</1> puis <0>A</0>", [<b />, <i />])).toBe("<i>B</i> puis <b>A</b>");
  });
  it("leaves unknown tags as text", () => {
    expect(html("x <3>y</3>", [])).toBe("x &lt;3&gt;y&lt;/3&gt;");
  });
  it("plain text passes through", () => {
    expect(html("Hello", [])).toBe("Hello");
  });
});
