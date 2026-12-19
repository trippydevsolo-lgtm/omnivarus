import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "./src") },
      // Tests never draw share images; the Worker bundles the real resvg WebAssembly.
      {
        find: /^.*\.wasm\?module$/,
        replacement: path.resolve(__dirname, "./src/test/wasm-stub.ts"),
      },
    ],
  },
});
