// Random room search around a template. usage: npx tsx gen.ts spec.ts [trials]
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { LevelDef, buildState } from "../src/core/level";
import { Input, cloneState, stateKey, step, Event } from "../src/core/sim";
import { movesText, solve } from "../src/core/solver";

const [file, trialsS] = process.argv.slice(2);
const spec = (await import(pathToFileURL(resolve(file)).href)).SPEC as {
  base: LevelDef; free: string; pWall: number; place: string; tools: string; must?: (evs: Event[][]) => boolean; minLen?: number; maxLen?: number;
};
const trials = Number(trialsS ?? 300);
function rnd(n: number) { return Math.floor(Math.random() * n); }
function walkers(def: LevelDef, n: number, smart: boolean) {
  let wins = 0;
  for (let k = 0; k < n; k++) {
    const s = buildState(def); let last = -1;
    for (let m = 0; m < 150 && !s.won; m++) {
      let d = rnd(4);
      if (smart) for (let t = 0; t < 6; t++) { const b = stateKey(s); const p = cloneState(s); step(p, d as Input); if ((stateKey(p) !== b || p.won) && d !== (last + 2) % 4) break; d = rnd(4); }
      step(s, d as Input); last = d;
    }
    if (s.won) wins++;
  }
  return wins / n;
}
const results: { score: number; map: string[]; len: number; sol: string; st: number; acc: number }[] = [];
for (let t = 0; t < trials; t++) {
  const grid = spec.base.map.map((r) => r.split(""));
  // free cells: '?' -> wall or floor
  for (const row of grid) for (let x = 0; x < row.length; x++) if (row[x] === "?") row[x] = Math.random() < spec.pWall ? "#" : ".";
  // place items (chars in spec.place) on random '.' cells that are marked in spec.free region ('.' in base)
  const cells: [number, number][] = [];
  grid.forEach((row, y) => row.forEach((c, x) => { if (c === "." && spec.base.map[y][x] === ".") cells.push([x, y]); }));
  let ok = true;
  for (const ch of spec.place) { if (!cells.length) { ok = false; break; } const [x, y] = cells.splice(rnd(cells.length), 1)[0]; grid[y][x] = ch; }
  if (!ok) continue;
  const def: LevelDef = { ...spec.base, map: grid.map((r) => r.join("")) };
  let s0; try { s0 = buildState(def); } catch { continue; }
  const r = solve(s0, 150000);
  if (!r.solved || r.moves.length < (spec.minLen ?? 10) || r.moves.length > (spec.maxLen ?? 30)) continue;
  if (spec.must) { const s = cloneState(s0); const evs = r.moves.map((m) => step(s, m)); if (!spec.must(evs)) continue; }
  let need = true;
  for (const ch of spec.tools) {
    if (!def.map.join("").includes(ch)) continue;
    const d2 = { ...def, map: def.map.map((row) => row.split(ch).join(".")) };
    if (solve(buildState(d2), 100000).solved) { need = false; break; }
  }
  if (!need) continue;
  const st = walkers(def, 300, true);
  if (st > 0.02) continue;
  const acc = walkers(def, 300, false);
  results.push({ score: (spec as any).score ? (spec as any).score(r.moves.length, st) : r.moves.length - st * 300, map: def.map, len: r.moves.length, sol: movesText(r.moves), st, acc });
}
results.sort((a, b) => b.score - a.score);
for (const x of results.slice(0, 6)) console.log(`len ${x.len} st ${(x.st * 100).toFixed(1)}% acc ${(x.acc * 100).toFixed(1)}%  ${x.sol}\n` + x.map.map((r) => `      "${r}",`).join("\n") + "\n");
console.log(`${results.length} kept of ${trials}`);
