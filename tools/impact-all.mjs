// Run tools/impact.ts on every room, several at once, and gather the answers in tools/out/impact.json.
//   node tools/impact-all.mjs [jobs] [room ...]
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { cpus } from "node:os";

const src = readFileSync(new URL("../tests/shortest.ts", import.meta.url), "utf8");
const all = [...src.matchAll(/"([0-9F]-\d+)": \d+/g)].map((m) => m[1]);
const jobs = +(process.argv[2] ?? Math.max(1, cpus().length - 4));
const want = process.argv.slice(3);
const rooms = want.length ? want : all;
// the slowest first, so they don't hold up the end
const slow = ["3-9", "0-8", "1-7", "1-8", "4-5", "4-7", "4-10", "5-1", "5-3", "8-2", "8-3", "F-1"];
rooms.sort((a, b) => (slow.includes(b) ? 1 : 0) - (slow.includes(a) ? 1 : 0));
const out = [];
let next = 0, running = 0;
await new Promise((done) => {
  const go = () => {
    if (next >= rooms.length && !running) return done();
    while (running < jobs && next < rooms.length) {
      const id = rooms[next++];
      running++;
      const p = spawn(process.execPath, ["--max-old-space-size=6000", "node_modules/tsx/dist/cli.mjs", "tools/impact.ts", id], { stdio: ["ignore", "pipe", "pipe"] });
      let txt = "", err = "";
      p.stdout.on("data", (d) => (txt += d));
      p.stderr.on("data", (d) => (err += d));
      p.on("close", () => {
        running--;
        try { const r = JSON.parse(txt.trim().split("\n").pop()); out.push(r); process.stdout.write(`${id} ${r.secs}s ${Object.keys(r.fired).join(",") || "-"}\n`); }
        catch { out.push({ id, error: err.slice(-800) || txt.slice(-800) }); process.stdout.write(`${id} ERROR\n`); }
        go();
      });
    }
  };
  go();
});
mkdirSync("tools/out", { recursive: true });
out.sort((a, b) => all.indexOf(a.id) - all.indexOf(b.id));
writeFileSync("tools/out/impact.json", JSON.stringify(out, null, 1));
console.log("done", out.length);
