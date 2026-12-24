import { defineConfig } from "vite";
import { readFileSync } from "fs";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// Relative base: the same build runs from a web server, a sub-folder and file:// inside the desktop shell.
export default defineConfig({
  base: "./",
  // the version from package.json, shown faintly at the foot of the title
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { target: "es2022", outDir: "dist", assetsInlineLimit: 0 },
  test: { include: ["tests/**/*.test.ts"] },
} as any);
