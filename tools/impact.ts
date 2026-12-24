/**
 * What would the deeper-world rules (src/core/rules.ts) change in a built room?
 *   npx tsx tools/impact.ts 3-5          one room, a JSON line on stdout
 *   node tools/impact-all.mjs            every room, side by side, into tools/out/impact.json
 * For the room: the shortest solution under the old rules; whether that solution still wins under the new
 * ones; the shortest under the new ones; which rules ever fired anywhere in that search; and, for each rule
 * that fired, the shortest with only that rule on.
 */
import { ALL_LEVELS } from "../src/levels";
import { buildState } from "../src/core/level";
import { solve, movesText } from "../src/core/solver";
import { Input, clone, step } from "../src/core/sim";
import { FIRED, RULES, RuleId, setRules } from "../src/core/rules";
import { LAW } from "../tests/shortest";

const id = process.argv[2];
const def = ALL_LEVELS.find((l) => l.id === id);
if (!def) throw new Error("no room " + id);
const CAP = 3e6;
const build = () => buildState(def, LAW[id] ?? []);

function replay(moves: Input[]): { won: boolean; at: number } {
  const s = clone(build());
  for (let k = 0; k < moves.length; k++) { step(s, moves[k]); if (s.won) return { won: true, at: k + 1 }; }
  return { won: false, at: -1 };
}

const t0 = Date.now();
setRules(false);
const base = solve(build(), CAP);
setRules(true);
FIRED.clear();
const replayed = replay(base.moves);
const firedInReplay = Object.fromEntries(FIRED);
FIRED.clear();
const now = solve(build(), CAP);
const firedInSearch = Object.fromEntries(FIRED);
const each: Record<string, { solved: boolean; moves: number; capped: boolean; replayWins: boolean }> = {};
for (const r of Object.keys(firedInSearch) as RuleId[]) {
  setRules(false);
  RULES[r] = true;
  const one = solve(build(), CAP);
  each[r] = { solved: one.solved, moves: one.moves.length, capped: one.capped, replayWins: replay(base.moves).won };
}
console.log(JSON.stringify({
  id, name: def.name,
  base: { solved: base.solved, moves: base.moves.length, states: base.states, capped: base.capped, line: movesText(base.moves) },
  replay: { ...replayed, fired: firedInReplay },
  now: { solved: now.solved, moves: now.moves.length, states: now.states, capped: now.capped, line: movesText(now.moves) },
  fired: firedInSearch, each, secs: Math.round((Date.now() - t0) / 1000),
}));
