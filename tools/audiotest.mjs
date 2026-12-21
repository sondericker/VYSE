// Render the score offline in Chrome and write WAV files, to measure the mix. Dev server must be running.
//   node tools/audiotest.mjs <outdir> [seconds]
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync } from "node:fs";

const out = process.argv[2] ?? "audio-out";
const secs = Number(process.argv[3] ?? 60);
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new" });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("pageerror: " + e.message));
await page.goto("http://localhost:5199/", { waitUntil: "networkidle0" });
const cases = [
  ["menu", "menu", 0, secs, []], ["room", "room", 0.05, secs, []], ["tense", "tense", 0.05, secs, []], ["alien", "room", 0.9, secs, []],
  ...["step", "skitter", "push", "bump", "wait", "undo", "reset", "sink", "die", "dark", "light", "door", "select", "move", "on", "off", "enter", "back", "locked", "erase", "win", "stair"]
    .map((n) => ["sfx-" + n, "sfxonly", 0, 4, [n]]),
];
for (const [name, mood, alien, s, sfx] of cases) {
  const r = await page.evaluate((m, a, s, f) => window.__render(m, a, s, f), mood, alien, s, sfx);
  const pcm = Buffer.from(r.pcm, "base64");
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(r.sr, 24); h.writeUInt32LE(r.sr * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  writeFileSync(`${out}/${name}.wav`, Buffer.concat([h, pcm]));
  console.log(name, "peak", r.peak.toFixed(3));
}
await browser.close();
