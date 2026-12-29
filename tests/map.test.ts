// Where VYSE goes on the map when he comes out of a room just solved.
import { beforeEach, describe, expect, it } from "vitest";
(globalThis as any).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const nothing: any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nothing), apply: () => nothing, construct: () => nothing });   // drawing, which this does not need
Object.assign(globalThis as any, { location: { search: "" }, window: {}, Path2D: nothing, document: nothing, Image: nothing });
const { MapScene, doorX } = await import("../src/ui/map"), { save } = await import("../src/save"), { TIERS } = await import("../src/levels");

const light = (n: number, count = TIERS[n].rooms.length) => { for (const r of TIERS[n].rooms.slice(0, count)) save.solved[r.id] = 9; };
/** The floor and the door (both from 0) he makes for, out of the last room of floor n. */
const from = (n: number) => { const m = new MapScene(TIERS[n].rooms[TIERS[n].rooms.length - 1].id, true) as unknown as { t: number; r: number }; return [m.t, m.r]; };
const middle = (n: number) => Math.floor((TIERS[n].rooms.length - 1) / 2);

describe("out of a solved room", () => {
  beforeEach(() => { save.solved = {}; });
  it("stops in the middle of the next floor when that is all lit too, one floor at a time", () => {
    light(0); light(1); light(2);
    expect([from(0), from(1)]).toEqual([[1, middle(1)], [2, middle(2)]]);
  });
  it("goes to the lowest unlit room of a floor that is not done", () => {
    light(0); light(1); light(2); light(3, 3);
    expect(from(2)).toEqual([3, 3]);
  });
  it("stays on a floor that has a room left, and at the top", () => {
    light(0); delete save.solved[TIERS[0].rooms[1].id];
    expect(from(0)).toEqual([0, 1]);
    TIERS.forEach((_, n) => light(n));
    expect(from(TIERS.length - 1)[0]).toBe(TIERS.length - 1);
  });
});

describe("the doors of a floor", () => {
  it("stand from left to right in the order of their numbers, and the arrows go the way they point", () => {
    save.solved = {}; TIERS.forEach((_, n) => light(n));
    TIERS.forEach((tier, n) => {
      const xs = tier.rooms.map((_, j) => doorX(n, j));
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
      if (tier.rooms.length < 2) return;
      const m = new MapScene(tier.rooms[0].id) as unknown as { t: number; r: number; key(c: string): void };
      m.key("ArrowRight"); expect([m.t, m.r]).toEqual([n, 1]);
      m.key("ArrowLeft"); expect([m.t, m.r]).toEqual([n, 0]);
    });
  });
});
