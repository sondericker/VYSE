// npx tsx tools/trailer/solve.mts ROOM... : the shortest solution of each room, kept in tools/trailer/solutions.json for the trailer
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { ALL_LEVELS } from "../../src/levels";
import { buildState } from "../../src/core/level";
import { solve } from "../../src/core/solver";
const file = "tools/trailer/solutions.json";
const all: Record<string, (number | "wait")[]> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
for (const id of process.argv.slice(2)) {
  const r = solve(buildState(ALL_LEVELS.find((l) => l.id === id)!), 3e6);
  if (!r.solved) { console.log(id, "not solved"); continue; }
  all[id] = r.moves as (number | "wait")[]; console.log(id, r.moves.length, "moves");
  writeFileSync(file, JSON.stringify(all, null, 1));
}
