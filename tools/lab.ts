// The puzzle lab: measures rooms, so that "hard" and "needs this piece" are numbers and not hopes.
//
//   npx tsx tools/lab.ts <levels.ts> [id ...] [--play MOVES] [--quick]
//
// <levels.ts> is any module that exports arrays of LevelDef (src/levels/tier0.ts, or a scratch file).
// For each room it prints:
//   shortest    the fewest moves, and one such way (E S W N, "." = wait)
//   positions   how many positions the search saw before it won, and how many can be reached at all
//   accident    of 4000 players pressing arrow keys at random for 150 moves, how many finished the room
//   stumble     the same, for a player who never walks into a wall twice and never undoes a move at once
//   needs       for each kind of piece and each carved rule: can the room still be solved without it?
//               ("spare" = the room is solvable with every one of that piece taken out)
//   --play      plays MOVES and draws the room after every move, with the rules the light holds
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { LevelDef, buildState } from "../src/core/level";
import { Input, State, anyYou, cloneState, litRules, stateKey, step, tileAt, FLOOR, WALL } from "../src/core/sim";
import { movesText, solve } from "../src/core/solver";

const args = process.argv.slice(2);
const flag = (n: string) => { const i = args.indexOf(n); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const playMoves = flag("--play");
const quick = args.includes("--quick"); if (quick) args.splice(args.indexOf("--quick"), 1);
const [file, ...ids] = args;
if (!file) { console.log("usage: npx tsx tools/lab.ts <levels.ts> [id ...] [--play MOVES] [--quick]"); process.exit(1); }

const CH: Record<string, string> = {
  seeker: "@", rock: "o", ankh: "a", statue: "T", scarab: "s", door: "D", star: "*", rats: "r", water: "~", sand: ":",
  lamp: "L", mirror: "/", glass: "g", glyph: "W", sleeper: "Z", crystal: "c", plate: "_", gate: "G",
  ice: "i", coal: "k", wood: "w", floe: "f", steam: "^", brazier: "B", portal: "O", well: "U",
};

function draw(s: State): string {
  const rows: string[] = [];
  for (let y = 0; y < s.h; y++) {
    let r = "";
    for (let x = 0; x < s.w; x++) {
      const t = tileAt(s, x, y);
      if (t === WALL) { r += "#"; continue; }
      if (t !== FLOOR) { r += " "; continue; }
      const es = s.ents.filter((e) => !e.dead && e.x === x && e.y === y);
      // the thing on top: anything over a plate or water
      const top = es.find((e) => e.kind !== "plate" && e.kind !== "water" && e.kind !== "gate" && e.kind !== "floe" && e.kind !== "steam" && e.kind !== "sand" && e.kind !== "portal" && e.kind !== "well") ?? es[0];
      if (!top) { r += s.segs.some((q) => q.x === x && q.y === y) ? "·" : "."; continue; }
      r += top.kind === "mirror" ? (top.shape === "/" ? "/" : "%") : top.kind === "gate" ? (top.closed ? "G" : "=") : top.kind === "lamp" ? ">v<^"[top.dir] : top.kind === "brazier" ? (top.burning ? "b" : "B") : CH[top.kind];
    }
    rows.push(r);
  }
  const words = s.ents.filter((e) => !e.dead && e.kind === "glyph").map((e) => `${e.word}@${e.x},${e.y}`).join(" ");
  const rules = litRules(s).map((r) => `${r.text.replace(" IS ", " ━ ")}@${r.x},${r.y}`).join("  ");
  return rows.join("\n") + `\n  words: ${words || "-"}\n  lit rules: ${rules || "-"}${anyYou(s) ? "" : "\n  (no one is VYSE)"}${s.won ? "\n  WON" : ""}`;
}

function walkers(def: LevelDef, n: number, len: number, smart: boolean): number {
  let wins = 0;
  for (let k = 0; k < n; k++) {
    const s = buildState(def);
    let last = -1;
    for (let m = 0; m < len && !s.won; m++) {
      let d = Math.floor(Math.random() * 4);
      if (smart) {
        // does not bump a wall on purpose, does not step straight back
        for (let tries = 0; tries < 6; tries++) {
          const before = stateKey(s);
          const probe = cloneState(s); step(probe, d as Input);
          if ((stateKey(probe) !== before || probe.won) && d !== (last + 2) % 4) break;
          d = Math.floor(Math.random() * 4);
        }
      }
      step(s, d as Input); last = d;
    }
    if (s.won) wins++;
  }
  return wins / n;
}

function reachable(def: LevelDef, cap: number): string {
  const seen = new Set<string>();
  let frontier = [buildState(def)];
  seen.add(stateKey(frontier[0]));
  while (frontier.length && seen.size < cap) {
    const next: State[] = [];
    for (const s of frontier) for (const input of [0, 1, 2, 3, "wait"] as Input[]) {
      const n = cloneState(s); step(n, input);
      if (n.won) continue;
      const k = stateKey(n);
      if (seen.has(k)) continue;
      seen.add(k); next.push(n);
    }
    frontier = next;
  }
  return seen.size >= cap ? `${cap}+` : String(seen.size);
}

function without(def: LevelDef, ch: string): LevelDef {
  return { ...def, map: def.map.map((r) => r.split(ch).join(".")) };
}

const mod = await import(pathToFileURL(resolve(file)).href);
const defs: LevelDef[] = [];
for (const v of Object.values(mod)) if (Array.isArray(v) && v.length && (v[0] as LevelDef).map) defs.push(...(v as LevelDef[]));
if ((mod as any).default?.map) defs.push((mod as any).default);

for (const def of defs.filter((d) => !ids.length || ids.includes(d.id))) {
  console.log(`\n=== ${def.id}  ${def.name}${def.exam ? "  [exam]" : ""}`);
  if (def.hint) console.log(`    "${def.hint}"`);
  if (def.carved?.length) console.log(`    carved: ${def.carved.join(" | ").replace(/ IS /g, " ━ ")}`);
  let s0: State;
  try { s0 = buildState(def); } catch (e) { console.log("    BROKEN: " + (e as Error).message); continue; }
  console.log(draw(s0));
  if (playMoves) {
    const s = cloneState(s0);
    [...playMoves].forEach((c, i) => {
      step(s, c === "." ? "wait" : ("ESWN".indexOf(c) as Input));
      console.log(`\n-- ${i + 1}: ${c}\n${draw(s)}`);
    });
    continue;
  }
  const r = solve(s0, 1500000);
  if (!r.solved) { console.log(`  shortest:  NOT SOLVABLE (${r.states} positions searched)`); continue; }
  console.log(`  shortest:  ${r.moves.length} moves  ${movesText(r.moves)}`);
  console.log(`  positions: ${r.states} seen before the win, ${reachable(def, 300000)} reachable`);
  if (quick) continue;
  const len = 150;
  console.log(`  accident:  ${(walkers(def, 4000, len, false) * 100).toFixed(2)}% of random players finish in ${len} moves`);
  console.log(`  stumble:   ${(walkers(def, 2000, len, true) * 100).toFixed(2)}% of players who just keep moving`);
  const chars = new Set(def.map.join("").split("").filter((c) => c !== "#" && c !== "." && c !== " " && c !== "@"));
  const needs: string[] = [];
  for (const ch of chars) {
    const what = def.legend?.[ch] ?? ch;
    const rr = solve(buildState(without(def, ch)), 400000);
    needs.push(`${ch} (${what}): ${rr.solved ? `SPARE, still solvable in ${rr.moves.length}` : "needed"}`);
  }
  for (const rule of def.carved ?? []) {
    const rr = solve(buildState({ ...def, carved: def.carved!.filter((c) => c !== rule) }), 400000);
    needs.push(`carved ${rule.replace(" IS ", " ━ ")}: ${rr.solved ? `SPARE, still solvable in ${rr.moves.length}` : "needed"}`);
  }
  console.log("  needs:\n    " + needs.join("\n    "));
}
