import { defineConfig } from "vite";

// Relative base: the same build runs from a web server, a sub-folder and file:// inside the desktop shell.
export default defineConfig({
  base: "./",
  build: { target: "es2022", outDir: "dist", assetsInlineLimit: 0 },
  test: { include: ["tests/**/*.test.ts"] },
} as any);
