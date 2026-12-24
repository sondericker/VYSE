// node tools/sprites/save.mjs [OUTDIR] [ONLY]
// Renders tools/sprites/index.html on the running dev server (PORT, default 5199) and writes every sprite it draws as
// a PNG under OUTDIR (default: sprites). ONLY, if given, is a comma list of top folders to draw (e.g. "tiles,critters");
// those folders are emptied first, so nothing stale is left in them. With no ONLY, every folder the page draws is
// emptied and redrawn, and the overall contact sheet is remade.
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync, rmSync, readdirSync, existsSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";

const out = process.argv[2] ?? "sprites";
const only = process.argv[3] ?? "";
const port = process.env.PORT ?? 5199;
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", protocolTimeout: 900000 });
const p = await b.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); else if (m.text().startsWith("[sprites]")) console.log(m.text()); });

const cleared = new Set();
let n = 0;
const clear = (top) => {
  if (cleared.has(top)) return;
  cleared.add(top);
  const d = join(out, top);
  if (existsSync(d)) rmSync(d, { recursive: true, force: true });
};
await p.exposeFunction("saveSprite", (name, url) => {
  clear(name.split("/")[0]);
  const f = join(out, name + ".png");
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, Buffer.from(url.split(",")[1], "base64"));
  n++;
});

await p.setViewport({ width: 1200, height: 900 });
await p.goto(`http://localhost:${port}/tools/sprites/index.html${only ? "?only=" + only : ""}`, { waitUntil: "load" });
await p.waitForFunction(() => window.SPRITES_DONE === true || window.SPRITES_ERR, { timeout: 900000, polling: 500 });
const err = await p.evaluate(() => window.SPRITES_ERR);
if (err) errs.push(err);

// the mouse cursor is a picture file of the game's own: copied as it is
if (!only || only.split(",").includes("cursor")) {
  clear("cursor");
  mkdirSync(join(out, "cursor"), { recursive: true });
  for (const f of readdirSync("src/images")) if (f.endsWith(".png")) { copyFileSync(join("src/images", f), join(out, "cursor", f)); n++; }
}
console.log(n, "files written to", out);
if (errs.length) console.log("ERRORS:\n" + errs.join("\n"));
await b.close();
