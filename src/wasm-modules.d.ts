// WebAssembly imported as a compiled module (see vite.config.ts and og-image.server.ts).
declare module "*.wasm?module" {
  const module: WebAssembly.Module;
  export default module;
}
