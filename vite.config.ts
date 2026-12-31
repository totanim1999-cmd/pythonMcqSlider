import path from "path";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// harfbuzzjs loads its .wasm next to the module, which a single-file build
// cannot serve. Inline it as a data URL instead.
const harfbuzzWasm =
  "data:application/wasm;base64," +
  readFileSync(path.join(__dirname, "node_modules/harfbuzzjs/dist/harfbuzz.wasm"), "base64");

function harfbuzz() {
  const url = JSON.stringify(harfbuzzWasm);
  return {
    name: "harfbuzz-wasm",
    transform(code: string, id: string) {
      if (/harfbuzzjs[\\/]dist[\\/]harfbuzz\.js$/.test(id.split("?")[0]))
        return code.replace(
          'new URL("harfbuzz.wasm",import.meta.url).href',
          url,
        );
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), harfbuzz(), viteSingleFile()],
  server: {
    host: "0.0.0.0",
    allowedHosts: [".e2b.app"],
  },
  // Keep HarfBuzz out of Vite's dependency pre-bundler so the transform above
  // also applies in development. Pre-bundling otherwise leaves the WASM URL
  // pointing at an HTML fallback instead of the inlined binary.
  optimizeDeps: {
    exclude: ["harfbuzzjs"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
