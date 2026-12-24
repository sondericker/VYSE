// Does building a room's rules in sealed alcoves (RULES.sealed) change how it plays?
//   npx tsx tools/sealed-check.ts <id>    one JSON line: shortest without and with, and whether the old line still wins
import { ALL_LEVELS } from "../src/levels";
import { buildState } from "../src/core/level";
import { solve } from "../src/core/solver";
import { clone, step } from "../src/core/sim";
import { RULES } from "../src/core/rules";
import { LAW } from "../tests/shortest";
const id = process.argv[2], def = ALL_LEVELS.find((l) => l.id === id)!;
const CAP = +(process.env.CAP ?? 3e6);
const build = () => buildState(def, LAW[id] ?? []);
const t0 = Date.now();
RULES.sealed = false; const a = solve(build(), CAP);
RULES.sealed = true;
const s = clone(build()); let won = false;
for (const m of a.moves) { step(s, m); if (s.won) { won = true; break; } }
const b = solve(build(), CAP);
console.log(JSON.stringify({ id, before: a.solved ? a.moves.length : null, after: b.solved ? b.moves.length : null, capped: [a.capped, b.capped], replayWins: won, secs: Math.round((Date.now() - t0) / 1000) }));
