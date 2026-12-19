// Turns a share-image SVG into PNG, since Discord, X, WhatsApp and most chat apps ignore SVG
// previews. resvg runs as WebAssembly; Workers only run WebAssembly that ships with the bundle,
// so the module is imported, never fetched or compiled from bytes at request time.
import { Resvg, initWasm } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm?module";

import {
  JETBRAINS_MONO_500,
  SPACE_GROTESK_500,
  SPACE_GROTESK_700,
  UNBOUNDED_800,
} from "./og-fonts.server";

let ready: Promise<void> | null = null;
let fonts: Uint8Array[] | null = null;

const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export async function svgToPng(svg: string): Promise<Uint8Array> {
  ready ??= initWasm(resvgWasm).catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  fonts ??= [UNBOUNDED_800, SPACE_GROTESK_500, SPACE_GROTESK_700, JETBRAINS_MONO_500].map(bytes);
  const png = new Resvg(svg, {
    font: { fontBuffers: fonts, loadSystemFonts: false, defaultFontFamily: "Space Grotesk Medium" },
  })
    .render()
    .asPng();
  return png;
}

/** PNG response cached at the edge for an hour, matching how often readings change. */
export function pngResponse(png: Uint8Array) {
  return new Response(png as unknown as BodyInit, {
    headers: {
      "content-type": "image/png",
      "cache-control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
