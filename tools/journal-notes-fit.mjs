// What of VYSE's notes does not fit at the floor size (src/ui/journal-notes.ts fitReport): panels whose notes are set
// small (read zoomed in) or left off (no room even at the least size), which paragraph each spread keeps and whether it was cut, and account leaves that
// overflow. Needs the dev server running (npm run dev) and Chrome.
//   node tools/journal-notes-fit.mjs [url=http://localhost:5199] [chrome path]
import puppeteer from "puppeteer-core";
const [, , url = "http://localhost:5199", chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe"] = process.argv;
const browser = await puppeteer.launch({ executablePath: chrome, headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.evaluate(() => localStorage.setItem("vyse.save.v2", JSON.stringify({ openAll: true, slots: [] })));
// the notebook open on a mural with everything painted, so the fonts are loaded and the layout is the one seen
await page.goto(`${url}/?map&book=5&journal=all`, { waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 2500));
const rep = await page.evaluate(() => window.__journalFit?.());
await browser.close();
if (!rep) { console.error("no window.__journalFit: is this the dev server?"); process.exit(1); }
console.log("panels set as detail (zoom to read) or with notes left off:");
for (const p of rep.panels) console.log(`  spread ${p.spread}  ${p.id.padEnd(26)} ${p.dropped ? `DROPPED ${p.dropped}` : "detail"}  smallest ${p.smallest}`);
console.log("\nspreads:");
for (const s of rep.spreads) console.log(`  ${s.spread}: on the spread ${s.on.join("; ") || "none"}; leaf ${s.leaf}${s.leaf ? ` at ${s.leafSize}` : ""}${s.leafOverflow ? " OVERFLOW" : ""}`);
process.exit(rep.panels.some((p) => p.dropped) || rep.spreads.some((s) => s.leafOverflow) ? 2 : 0);
