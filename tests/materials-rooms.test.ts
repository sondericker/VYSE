// The materials rooms stay solvable, in the number of moves the lab found.
import { describe, expect, it } from "vitest";
import { buildState } from "../src/core/level";
import { solve } from "../src/core/solver";
import { ALL_LEVELS } from "../src/levels";

const SHORTEST: Record<string, number> = {
  "3-2": 28, "5-1": 16, "5-2": 20, "5-3": 17, "5-4": 19, "5-5": 17, "5-6": 24, "5-7": 22,
};

describe("materials rooms", () => {
  for (const [id, n] of Object.entries(SHORTEST)) {
    const def = ALL_LEVELS.find((d) => d.id === id)!;
    it(`${id} ${def.name}`, () => {
      const r = solve(buildState(def), 1500000);
      expect(r.solved).toBe(true);
      expect(r.moves.length).toBe(n);
    }, 120000);
  }
});
