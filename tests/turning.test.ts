import { expect, test } from "vitest";
import { stepX, stepY } from "../src/core/hex";
import { buildState } from "../src/core/level";
import { step } from "../src/core/sim";

/** A bare hall with things put where a test wants them. */
function hall(w: number, h: number, put: Record<string, string>) {
  const legend: Record<string, string> = {}, map: string[] = [];
  let next = 65;
  for (let y = 0; y < h; y++) { let r = ""; for (let x = 0; x < w; x++) {
    const v = put[`${x},${y}`];
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) r += "#";
    else if (v) { const k = String.fromCharCode(next++); legend[k] = v; r += k; } else r += ".";
  } map.push(r); }
  return buildState({ id: "t", name: "t", map, legend, carved: ["VYSE IS I"] });
}
const walk = (x: number, y: number, d: number, n: number) => { for (; n > 0; n--) { const nx = stepX(x, y, d); y = stepY(y, d); x = nx; } return [x, y]; };

test("a chain of mirrors in turning light is a clock: 6 turns, then 36, then 216", () => {
  // the crystal's tip looks east; its base reads the coil. A throws to B, and B to C, which A cannot reach itself.
  const A = [12, 12], B = walk(12, 12, 1, 4), C = walk(B[0], B[1], 0, 4);
  const s = hall(26, 26, { "4,12": "tablet TURN", "5,12": "crystal red W socket", [A.join()]: "mirror 0", [B.join()]: "mirror 0", [C.join()]: "mirror 0", "2,2": "vyse" });
  const m = [A, B, C].map(([x, y]) => s.ents.find((e) => e.x === x && e.y === y)!);
  const turns = [0, 0, 0];
  const at = (n: number) => { while (s.turn < n) step(s, "wait").forEach((e) => { if (e.t === "turn") { const i = m.findIndex((q) => q.id === e.id); turns[i]++; } }); return [...turns]; };
  expect(at(6)).toEqual([6, 1, expect.any(Number)]);
  expect(at(36).slice(0, 2)).toEqual([36, 6]);
  expect(at(216)).toEqual([216, 36, 6]);
});

test("a coil shoved past mirrors turns each of them one notch", () => {
  const s = hall(14, 9, { "2,4": "vyse", "4,4": "tablet TURN", "7,3": "mirror 0", "7,5": "mirror 2" });
  const [a, b] = [3, 5].map((y) => s.ents.find((e) => e.kind === "mirror" && e.y === y)!);
  for (let i = 0; i < 8; i++) step(s, 0);
  expect([a.dir, b.dir]).toEqual([1, 3]);
});

test("the coil wound the other way turns things back, and the two together do nothing", () => {
  const s = hall(14, 7, { "2,3": "tablet UNTURN", "3,3": "crystal red W socket", "8,3": "mirror 0", "5,5": "vyse" });
  const m = s.ents.find((e) => e.kind === "mirror")!;
  step(s, "wait"); expect(m.dir).toBe(5);
  const q = hall(14, 7, { "2,3": "tablet UNTURN", "3,3": "crystal red W socket", "8,3": "mirror 0", "10,3": "crystal red E socket", "11,3": "tablet TURN", "5,5": "vyse" });
  const n = q.ents.find((e) => e.kind === "mirror")!;
  step(q, "wait"); expect(n.dir).toBe(0);
});

test("a loose crystal whose turning light comes back to it turns itself; a socket holds it", () => {
  for (const [socket, dir] of [["", 4], [" socket", 3]] as const) {
    // mirror 3 stands square to the beam and sends it home
    const s = hall(14, 7, { "2,3": "tablet TURN", "3,3": "crystal red W" + socket, "8,3": "mirror 3", "5,5": "vyse" });
    step(s, "wait");
    expect(s.ents.find((e) => e.kind === "crystal")!.dir).toBe(dir);
  }
});

test("nobody walks straight through turning light: a step out of it goes one notch round", () => {
  for (const [word, by] of [["TURN", 1], ["UNTURN", -1]] as const) {
    const s = hall(14, 9, { "2,4": "tablet " + word, "3,4": "crystal red W socket", "6,3": "vyse" });
    const v = s.ents.find((e) => e.kind === "vyse")!;
    step(s, 2); // SW, into the beam, as he meant to
    expect([v.x, v.y]).toEqual([6, 4]);
    const want = walk(6, 4, 2 + by, 1);
    step(s, 2); // SW again: the light turns him
    expect([v.x, v.y]).toEqual(want);
    const free = walk(want[0], want[1], 1, 1);
    if (want[1] !== 4) { step(s, 1); expect([v.x, v.y]).toEqual(free); }
  }
});

test("of two things that are I, only the one in the light is turned", () => {
  const s = hall(16, 9, { "2,4": "tablet TURN", "3,4": "crystal red W socket", "6,4": "vyse", "9,2": "rock" });
  s.carved.push({ noun: "ROCK", color: "red", obj: "I" });
  step(s, "wait"); step(s, 0);
  const v = s.ents.find((e) => e.kind === "vyse")!, r = s.ents.find((e) => e.kind === "rock")!;
  expect([v.x, v.y, r.x, r.y]).toEqual([...walk(6, 4, 1, 1), ...walk(9, 2, 0, 1)]);
});
