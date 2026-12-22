// Every room can be finished, in exactly the number of moves the design document gives (3-9 excepted: see its note).
import { describe, expect, it } from "vitest";
import { ALL_LEVELS } from "../src/levels";
import { buildState } from "../src/core/level";
import { solve } from "../src/core/solver";
import { LAW, SHORTEST, SLOW } from "./shortest";

const only = process.env.ROOMS;
describe("rooms", () => {
  it("each room has a known length", () => expect(ALL_LEVELS.map((l) => l.id).filter((id) => !(id in SHORTEST))).toEqual([]));
  for (const l of ALL_LEVELS) {
    if (only === "quick" ? SLOW.includes(l.id) : only && only !== l.id) continue;
    it(`${l.id} ${l.name}: ${SHORTEST[l.id]} moves`, () => {
      const r = solve(buildState(l, LAW[l.id] ?? []), 3e6);
      expect([r.solved, r.moves.length]).toEqual([true, SHORTEST[l.id]]);
    }, l.id === "3-9" ? 900000 : SLOW.includes(l.id) ? 420000 : 180000);   // 3-9 explores 1.6M positions: minutes on a busy machine
  }
});
