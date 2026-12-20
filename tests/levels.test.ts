import { describe, expect, it } from "vitest";
import { buildState } from "../src/core/level";
import { movesText, solve } from "../src/core/solver";
import { ALL_LEVELS } from "../src/levels";

describe("every room can be solved", () => {
  for (const def of ALL_LEVELS) {
    it(`${def.id} ${def.name}`, () => {
      const r = solve(buildState(def));
      console.log(`${def.id} ${def.name}: ${r.solved ? r.moves.length + " moves " + movesText(r.moves) : "NOT SOLVED"} (${r.states} positions)`);
      expect(r.solved).toBe(true);
    }, 120000);
  }
});
