// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { workflowsPlugin } from "@lovable.dev/workflows-sdk/vite";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [
      // Scheduled work in src/lib/workflows (the daily Calls fingerprint).
      workflowsPlugin(),
      {
        // Share images (og-image.server.ts) import resvg's WebAssembly as `…wasm?module`.
        // Vite's SSR pass leaves that one import alone; nitro's own WebAssembly support
        // (unwasm) then bundles it into the Worker, which only runs WebAssembly shipped with it.
        name: "omnivarus:wasm-module-passthrough",
        enforce: "pre",
        async resolveId(id, importer) {
          if (!id.endsWith(".wasm?module") || this.environment?.name === "client") return;
          const file = await this.resolve(id.slice(0, -"?module".length), importer, {
            skipSelf: true,
          });
          return file ? { id: `${file.id}?module`, external: true } : undefined;
        },
      },
    ],
  },
});
