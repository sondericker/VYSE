// Click or tap to walk (src/ui/walk.ts): the hex under the pointer, and the route found by playing the room forward.
import { describe, expect, test as it } from "vitest";
import { LevelDef, buildState } from "../src/core/level";
import { hexX, hexY, ROW } from "../src/core/hex";
import { State, clone, has, stateKey, step, tileAt } from "../src/core/sim";
import { Q } from "../src/core/words";
import { ALL_LEVELS } from "../src/levels";
import { hexAtPoint, lawSig, leader, planWalk, wayTo } from "../src/ui/walk";

const room = (map: string[], carved: string[] = [], legend: Record<string, string> = {}): State =>
  buildState({ id: "t", name: "t", map, legend, carved: ["VYSE IS I", ...carved] } as LevelDef);
const real = (id: string) => buildState(ALL_LEVELS.find((r) => r.id === id)!);
const HH = 2 / Math.sqrt(3);
/** Where the renderer draws hex (x, y)'s centre (RoomView.cx, cy). */
const centre = (x: number, y: number, ox: number, oy: number, T: number) => [ox + (hexX(x, y) + 0.5) * T, oy + (hexY(y) + HH / 2) * T];
/** Play a plan for real, checking each beat lands where it was planned. */
function play(s: State, steps: { input: any; key: string }[]): State {
  for (const st of steps) { step(s, st.input); expect(stateKey(s)).toBe(st.key); }
  return s;
}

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

describe("the walk planner", () => {
  it("walks across the first room to the stair, and wins there", () => {
    const s = real("1-1"), st = s.ents.find((e) => e.kind === "stair")!;
    const p = planWalk(s, st.x, st.y)!;
    expect(p.reached).toBe(true);
    const end = play(clone(s), p.steps);
    expect(end.won).toBe(true);
  });
  it("never pushes: goes round a rock rather than through it", () => {
    const s = room(["#######", "#.....#", "#@.o..#", "#.....#", "#######"], ["ROCK IS PUSH"]);
    const rock = s.ents.find((e) => e.kind === "rock")!;
    const p = planWalk(s, 4, 2)!;
    expect(p.reached).toBe(true);
    const end = play(clone(s), p.steps);
    expect(end.ents.find((e) => e.id === rock.id)).toMatchObject({ x: rock.x, y: rock.y });
    expect(leader(end)).toMatchObject({ x: 4, y: 2 });
  });
  it("won't push to get through: in a corridor blocked by a rock it walks up to it and stops", () => {
    const s = room(["#######", "#@.o..#", "#######"], ["ROCK IS PUSH"]);
    const p = planWalk(s, 5, 1)!;
    expect(p.reached).toBe(false);
    const end = play(clone(s), p.steps);
    expect(leader(end)).toMatchObject({ x: 2, y: 1 });
    expect(end.ents.find((e) => e.kind === "rock")).toMatchObject({ x: 3, y: 1 });
  });
  it("does nothing when nowhere nearer is safe", () => {
    const s = room(["#####", "#@o.#", "#####"], ["ROCK IS PUSH"]);
    expect(planWalk(s, 3, 1)).toBeNull();
  });
  it("won't walk into water that drowns him, and finds the dry way", () => {
    const s = room(["########", "#@.~..>#", "#......#", "########"], ["WATER IS DEVOURS", "STAIR IS UP"]);
    const p = planWalk(s, 6, 1)!;
    expect(p.reached).toBe(true);
    const end = play(clone(s), p.steps);
    expect(end.won).toBe(true);
    expect(leader(end)).toBeTruthy();
  });
  it("waits for a door that opens and shuts each beat, and passes when it is open", () => {
    const s = room(["#######", "#@D...#", "#######"], ["DOOR PULSES SHUT"]);
    expect(s.ents.find((e) => e.kind === "door")!.closed).toBe(true);
    const p = planWalk(s, 5, 1)!;
    expect(p.reached).toBe(true);
    expect(p.steps.map((q) => q.input)).toEqual(["wait", 0, 0, 0, 0]);
    const end = play(clone(s), p.steps);
    expect(leader(end)).toMatchObject({ x: 5, y: 1 });
  });
  it("doesn't change the law on the way: won't cross the beam of STAIR IS UP, but may stop in it when that hex is asked for", () => {
    // 2-1 Gallery of Offerings: the beam runs along row 2, between VYSE and the top row
    const s = real("2-1"), sig = lawSig(s);
    const short = planWalk(s, 5, 1)!;
    expect(short.reached).toBe(false);
    const near = play(clone(s), short.steps);
    expect(lawSig(near)).toBe(sig);
    expect(leader(near)!.y).toBe(3);
    const into = planWalk(s, 5, 2)!;
    expect(into.reached).toBe(true);
    const end = play(clone(s), into.steps);
    expect(leader(end)).toMatchObject({ x: 5, y: 2 });
    expect(lawSig(end)).not.toBe(sig);
  });
  it("in real rooms, every plan keeps the law and his life until its last step", () => {
    for (const id of ["1-1", "1-2", "1-3", "1-4", "2-1", "2-2", "3-1", "6-4"]) {
      const r = ALL_LEVELS.find((q) => q.id === id);
      if (!r) continue;
      const s0 = buildState(r), sig = lawSig(s0), me = leader(s0)!;
      for (let y = 0; y < s0.h; y++) for (let x = 0; x < s0.w; x++) {
        const p = planWalk(s0, x, y, { ms: 40 });
        if (!p) continue;
        const c = clone(s0);
        p.steps.forEach((st, i) => {
          step(c, st.input);
          expect(stateKey(c)).toBe(st.key);
          expect(c.ents.find((e) => e.id === me.id)!.dead).toBeFalsy();
          if (i < p.steps.length - 1 || !p.reached) { expect(lawSig(c)).toBe(sig); expect(c.won).toBe(false); }
        });
        if (p.reached) expect(leader(c)).toMatchObject({ x, y });
      }
    }
  }, 60000);   // up to 40 ms of planning for every hex of eight rooms
  it("sends VYSE, not the stair, when both are I (the stair comes first in the room), and the stair walks along", () => {
    const s = room(["###########", "#.>.#.....#", "#...#.....#", "#...#@....#", "###########"], ["STAIR IS I"]);
    const at = (q: State, k: string) => q.ents.find((e) => e.kind === k)!, st = at(s, "stair"), was = [st.x, st.y];
    expect(s.ents.indexOf(st)).toBeLessThan(s.ents.indexOf(at(s, "vyse")));
    expect(leader(s)!.kind).toBe("vyse");
    let moved = false;
    for (let y = 1; y <= 3; y++) for (let x = 5; x <= 9; x++) {
      if (x === 5 && y === 3) continue;
      const p = planWalk(s, x, y)!;
      expect(p.reached).toBe(true);
      const end = play(clone(s), p.steps);
      expect(at(end, "vyse")).toMatchObject({ x, y });
      if (at(end, "stair").x !== was[0] || at(end, "stair").y !== was[1]) moved = true;
    }
    expect(moved).toBe(true);
  });
  it("in The High Landing, once the stair is I, a click still takes VYSE to any hex he can walk to", () => {
    const s = real("1-7"), w = s.ents.find((e) => e.kind === "tablet" && e.word === "STAIR")!;
    w.x = 4; w.y = 1; step(s, "wait");   // the word in the I light, as in the video that showed the fault
    const v = s.ents.find((e) => e.kind === "vyse")!, st = s.ents.find((e) => e.kind === "stair")!;
    expect(has(st, Q.I)).toBe(true);
    for (let y = 2; y <= 6; y++) for (let x = 1; x <= 5; x++) {
      if (tileAt(s, x, y) !== 1 || (x === v.x && y === v.y)) continue;
      const p = planWalk(s, x, y);
      expect([x, y, p?.reached]).toEqual([x, y, true]);
      expect(play(clone(s), p!.steps).ents.find((e) => e.kind === "vyse")).toMatchObject({ x, y });
    }
  });
  it("is nothing when he is already there", () => {
    const s = room(["#####", "#@..#", "#####"]);
    expect(planWalk(s, 1, 1)).toBeNull();
  });
});
