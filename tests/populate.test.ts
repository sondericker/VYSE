// Populate, in the puzzle designer: whatever is asked of it, the room it makes builds, keeps its size, and is won by the
// moves it gives.
import { describe, expect, it } from "vitest";
import { buildState } from "../src/core/level";
import { step } from "../src/core/sim";
import { toDef } from "../src/ui/designer/model";
import { populate } from "../src/ui/designer/populate";

describe("populate", () => {
  const asks: [number, number, number, number, number][] = [
    [13, 10, 0, 0.7, 0.4], [13, 10, 3, 1, 1], [13, 10, 5, 0, 1], [13, 10, 8, 0.5, 0], [5, 5, 9, 0.5, 0.5], [16, 12, 9, 0.7, 0.4],
  ];
  for (const [w, h, level, space, density] of asks) it(`${w} × ${h}, floor ${level + 1}, space ${space}, density ${density}`, () => {
    const r = populate({ w, h, level, space, density, seed: 11, budget: 4000 }), s = buildState(toDef(r.draft));
    expect([r.draft.w, r.draft.h, s.won]).toEqual([w, h, false]);
    for (const m of r.moves) step(s, m);
    expect(s.won).toBe(true);
  }, 60000);
});
