// Drive the real game in Chrome with real key presses, and report any error. Dev server must be running.
//   node tools/drive.mjs [outdir]
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "drive-out";
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new",
  args: ["--window-size=1280,800", "--autoplay-policy=no-user-gesture-required"],
  defaultViewport: { width: 1280, height: 800 },
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
await page.goto("http://localhost:5199/", { waitUntil: "networkidle0" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle0" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => page.screenshot({ path: `${out}/${name}.png` });
const keys = async (list, gap = 160) => { for (const k of list) { await page.keyboard.press(k); await wait(gap); } };

await wait(3200); await shot("01-title");
await keys(["Enter"]); await wait(1400); await shot("02-first-room");
await keys(["ArrowRight", "ArrowRight", "ArrowRight"]); await shot("03-pushing");
await keys(["KeyZ"]); await wait(200);
await keys(["Escape"]); await wait(300); await shot("04-pause");
await keys(["ArrowDown", "ArrowDown", "Enter"]); await wait(300); await shot("05-settings");
await keys(["ArrowLeft", "Escape", "Escape"]); await wait(300);
await keys(["ArrowRight", "ArrowRight", "ArrowRight", "ArrowRight", "ArrowRight"]); await wait(1500); await shot("06-won");
await wait(3000); await shot("07-map");
await keys(["Enter"]); await wait(1500);
await keys(["ArrowUp"]); await wait(900); await shot("08-dark");
await keys(["KeyZ", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowDown"]); await wait(1200); await shot("09-won-2");
await wait(3200);
await keys(["Escape"]); await wait(1200); await shot("10-title-again");
console.log(errors.length ? errors.join("\n") : "no errors");
await browser.close();
