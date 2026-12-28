// Pointing at the room (src/ui/walk.ts): the hex under the pointer, and the one step a click asks for.
import { describe, expect, test as it } from "vitest";
import { LevelDef, buildState } from "../src/core/level";
import { Dir, hexDist, hexX, hexY, ROW, stepX, stepY } from "../src/core/hex";
import { State, has, isRooted, step } from "../src/core/sim";
import { Q } from "../src/core/words";
import { ALL_LEVELS } from "../src/levels";
import { clickInput, hexAtPoint, wayTo } from "../src/ui/walk";

const room = (map: string[], carved: string[] = [], legend: Record<string, string> = {}): State =>
  buildState({ id: "t", name: "t", map, legend, carved: ["VYSE IS I", ...carved] } as LevelDef);
const real = (id: string) => buildState(ALL_LEVELS.find((r) => r.id === id)!);
const HH = 2 / Math.sqrt(3);
/** Where the renderer draws hex (x, y)'s centre (RoomView.cx, cy). */
const centre = (x: number, y: number, ox: number, oy: number, T: number) => [ox + (hexX(x, y) + 0.5) * T, oy + (hexY(y) + HH / 2) * T];

describe("the hex under the pointer", () => {
  it("finds every hex at its centre, at any size and offset (zoom, high-DPI canvas)", () => {
    for (const [ox, oy, T] of [[0, 0, 40], [113, 57, 23], [-300, -120, 96], [40.5, 12.25, 64 * 2]]) {
      for (let y = 0; y < 9; y++) for (let x = 0; x < 11; x++) {
        const [px, py] = centre(x, y, ox, oy, T);
        expect(hexAtPoint(px, py, ox, oy, T, 11, 9)).toEqual({ x, y });
      }
    }
  });
  it("is exact to the edges: just inside each of the six sides, and the corners", () => {
    const T = 50, ox = 10, oy = 20;
    for (const [x, y] of [[3, 3], [4, 4], [2, 5]]) {
      const [cx, cy] = centre(x, y, ox, oy, T);
      for (let a = 0; a < 6; a++) {
        // the middle of each side is half a hex out; the corners a little further, T / sqrt(3)
        const side = (a * Math.PI) / 3, corner = side + Math.PI / 6;
        expect(hexAtPoint(cx + Math.cos(side) * T * 0.49, cy + Math.sin(side) * T * 0.49, ox, oy, T, 9, 9)).toEqual({ x, y });
        expect(hexAtPoint(cx + Math.cos(corner) * T * 0.56, cy + Math.sin(corner) * T * 0.56, ox, oy, T, 9, 9)).toEqual({ x, y });
      }
      // just over the east side is the neighbour to the east
      expect(hexAtPoint(cx + T * 0.51, cy, ox, oy, T, 9, 9)).toEqual({ x: x + 1, y });
    }
  });
  it("is nothing off the room", () => {
    const T = 40;
    expect(hexAtPoint(-T, -T, 0, 0, T, 5, 5)).toBeNull();
    expect(hexAtPoint(T * 0.05, T * 0.05, 0, 0, T, 5, 5)).toBeNull(); // the corner left by a pointy top
    const [px, py] = centre(4, 4, 0, 0, T);
    expect(hexAtPoint(px + T * 0.9, py, 0, 0, T, 5, 5)).toBeNull();
    expect(hexAtPoint(px, py + T * ROW * 1.1, 0, 0, T, 5, 5)).toBeNull();
  });
  it("matches the way to each neighbour", () => {
    expect(wayTo(2, 2, 3, 2)).toBe(0);
    expect(wayTo(2, 2, 2, 3)).toBe(1);
    expect(wayTo(2, 3, 3, 4)).toBe(1);
    expect(wayTo(2, 3, 3, 2)).toBe(5);
    expect(wayTo(2, 2, 4, 2)).toBe(-1);
  });
});

describe("a click in the room", () => {
  const at = (s: State, k: string) => s.ents.find((e) => e.kind === k)!;
  it("beside VYSE is one step that way, all six ways, and on him a wait", () => {
    const s = room(["#####", "#...#", "#.@.#", "#...#", "#####"]), v = at(s, "vyse");
    for (let d = 0; d < 6; d++) expect(clickInput(s, stepX(v.x, v.y, d as Dir), stepY(v.y, d as Dir))).toBe(d);
    expect(clickInput(s, v.x, v.y)).toBe("wait");
  });
  it("further off asks for nothing, in every real room", () => {
    for (const r of ALL_LEVELS) {
      const s = buildState(r), all = s.ents.filter((e) => !e.dead && has(e, Q.I) && !isRooted(e));
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const near = all.some((e) => hexDist(e.x, e.y, x, y) <= 1);
        if (!near) expect([r.id, x, y, clickInput(s, x, y)]).toEqual([r.id, x, y, null]);
      }
    }
  });
  it("gives everyone who is I the same step: VYSE south-east, the rock south-east", () => {
    const s = room(["#########", "#.@...o.#", "#.......#", "#.......#", "#########"], ["ROCK IS I"]), v = at(s, "vyse"), o = at(s, "rock");
    const to = [stepX(v.x, v.y, 1), stepY(v.y, 1)], too = [stepX(o.x, o.y, 1), stepY(o.y, 1)];
    expect(clickInput(s, to[0], to[1])).toBe(1);
    expect(clickInput(s, too[0], too[1])).toBe(1);   // beside the rock it is the same step
    step(s, 1);
    expect([v.x, v.y, o.x, o.y]).toEqual([...to, ...too]);
  });
  it("means VYSE's way on a hex beside both", () => {
    const s = room(["#######", "#o.@..#", "#######"], ["ROCK IS I"]);
    expect(clickInput(s, 2, 1)).toBe(3);             // west of VYSE, though east of the rock
  });
  it("steps the rock when only the rock is I", () => {
    const s = buildState({ id: "t", name: "t", map: ["#######", "#@..o.#", "#######"], legend: {}, carved: ["ROCK IS I"] } as LevelDef);
    expect(clickInput(s, 5, 1)).toBe(0);
    expect(clickInput(s, 2, 1)).toBeNull();
  });
});
