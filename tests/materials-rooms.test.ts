// The materials showcase rooms (levels/materials.ts) stay solvable, in the number of moves the lab found.
import { describe, expect, it } from "vitest";
import { buildState } from "../src/core/level";
import { solve } from "../src/core/solver";
import { MATERIALS } from "../levels/materials";

const SHORTEST: Record<string, number> = {
  "m-1": 16, "m-2": 20, "m-3": 17, "m-4": 19, "m-5": 28, "m-6": 17, "m-7": 24, "m-8": 22,
};

describe("materials showcase rooms", () => {
  for (const def of MATERIALS) {
    it(`${def.id} ${def.name}`, () => {
      const r = solve(buildState(def), 1500000);
      expect(r.solved).toBe(true);
      if (SHORTEST[def.id]) expect(r.moves.length).toBe(SHORTEST[def.id]);
    }, 120000);
  }
});
