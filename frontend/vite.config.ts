import { defineConfig, normalizePath } from "vite";
import { fileURLToPath } from "node:url";

// The UI is the prototype bundle served verbatim from public/legacy.
// Vite only compiles src/ (the sync adapter) and serves/builds the shell.
export default defineConfig({
  plugins: [{
    name: "local-preview-font-preload",
    apply: "serve",
    transformIndexHtml(html) {
      const font = normalizePath(fileURLToPath(new URL("../prototype/fonts/figtree-latin.woff2", import.meta.url)));
      return html.replace('href="../prototype/fonts/figtree-latin.woff2"', `href="/@fs/${font}"`);
    },
  }],
  server: {
    port: 5173,
    fs: { allow: [".", "../prototype/fonts"] },
  },
  build: { outDir: "dist", sourcemap: false, rollupOptions: {
    input: { main: "index.html", workspace: "session-workspace.html" }
  } },
});
