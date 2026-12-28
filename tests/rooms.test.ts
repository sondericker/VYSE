// Every room can be finished, in exactly the number of moves the design document gives (4-9 excepted: see its note).
// The slow rooms only replay a known solution, which shows the room can still be finished that way but not that nothing
// shorter has appeared: run them with SEARCH=1 after changing one of them or a rule of the engine.
import { describe, expect, it } from "vitest";
import { ALL_LEVELS } from "../src/levels";
import { buildState } from "../src/core/level";
import { clone, step } from "../src/core/sim";
import { parseMoves, solve } from "../src/core/solver";
import { KNOWN, LAW, SHORTEST, SLOW } from "./shortest";

// ROOMS=quick, or some codes (ROOMS=1-3,4-9), to run a part of them: parts can run side by side
const only = process.env.ROOMS, search = !!process.env.SEARCH;
describe("rooms", () => {
  it("each room has a known length", () => expect(ALL_LEVELS.map((l) => l.id).filter((id) => !(id in SHORTEST))).toEqual([]));
  it("each slow room has a known solution", () => expect(SLOW.filter((id) => !(id in KNOWN))).toEqual([]));
  for (const l of ALL_LEVELS) {
    if (only === "quick" ? SLOW.includes(l.id) : only && !only.split(",").includes(l.id)) continue;
    if (SLOW.includes(l.id) && !search) {
      it(`${l.id} ${l.name}: the known solution, ${SHORTEST[l.id]} moves`, () => {
        const s = clone(buildState(l, LAW[l.id] ?? [])), moves = parseMoves(KNOWN[l.id]);
        const won = moves.findIndex((m) => { step(s, m); return s.won; }) + 1;   // the move it is won on, 0 if never
        expect([won, moves.length]).toEqual([SHORTEST[l.id], SHORTEST[l.id]]);
      });
      continue;
    }
    it(`${l.id} ${l.name}: ${SHORTEST[l.id]} moves`, () => {
      const r = solve(buildState(l, LAW[l.id] ?? []), 3e6);
      expect([r.solved, r.moves.length]).toEqual([true, SHORTEST[l.id]]);
    }, l.id === "4-9" ? 900000 : SLOW.includes(l.id) || l.id === "9-6" ? 420000 : 180000);   // 4-9 explores 1.6M positions: minutes on a busy machine
  }
});
