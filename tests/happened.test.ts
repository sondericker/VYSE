import { describe, expect, it } from "vitest";
import { ALL_LEVELS } from "../src/levels";
import { buildState } from "../src/core/level";
import { clone, step, type State } from "../src/core/sim";
import { happened } from "../src/core/happened";
import { DIR_OF } from "../src/core/hex";

const room = (map: string[], carved: string[] = [], legend: Record<string, string> = {}) => buildState({ id: "t", name: "t", map, carved: ["VYSE IS I", ...carved], legend });
/** Walk east n times; what was seen by the end of each step. */
const east = (s: State, n: number) => Array.from({ length: n }, () => { const b = clone(s), ev = step(s, DIR_OF.E); return [...happened(b, s, ev)]; });

describe("what things are seen to do by nature", () => {
  it("a crate is known to be pushed when it is pushed, not when it is met", () => {
    const s = room(["########", "#@.w...#", "########"]);
    expect([...happened(s, s, [])]).toEqual([]);
    expect(east(s, 2)).toEqual([[], ["wood.push"]]);
  });
  it("a crate is known to float once it rides the crocodile water, and not on harmless water", () => {
    const map = ["########", "#@w~...#", "########"];
    expect(east(room(map, ["WATER IS DEVOURS"]), 1)[0]).toContain("wood.float");
    expect(east(room(map), 1)[0]).not.toContain("wood.float");
  });
  it("a push that a sentence allows teaches nothing of the crate itself", () => {
    expect(east(room(["########", "#@w....#", "########"], ["WOOD IS PUSH"]), 1)[0]).not.toContain("wood.push");
    expect(east(room(["########", "#@o....#", "########"], ["ROCK IS PUSH"]), 1)[0]).toEqual([]);
  });
  it("a row of crates and ice, pushed together, both count", () => {
    expect(east(room(["#########", "#@wi....#", "#########"]), 1)[0]).toEqual(expect.arrayContaining(["wood.push", "ice.push", "ice.slide"]));
  });
  // ---- the cat: each note waits for its own event, since the later ones give away how a room is done
  const CAT = { c: "cat E", C: "grille+cat E", H: "shaft W" };
  it("a cat is known to hunt once it sets off after a beetle, and not while it sits", () => {
    expect(east(room(["#########", "#@......#", "#c...s..#", "#########"], [], CAT), 1)).toEqual([["cat.hunt"]]);
    expect(east(room(["#########", "#@......#", "#c......#", "#########"], [], CAT), 2)).toEqual([[], []]);
  });
  it("a cat that a sentence makes walk, or that is pushed, teaches nothing of its hunting", () => {
    expect(east(room(["#########", "#@......#", "#c......#", "#########"], ["CAT IS WALK"], CAT), 1)[0]).toEqual([]);
    expect(east(room(["#########", "#@c.....#", "#########"], ["CAT IS PUSH"], CAT), 1)[0]).toEqual([]);
  });
  it("it is known to eat a beetle when it reaches one in the open, and not before", () => {
    const seen = east(room(["#########", "#@......#", "#c..s...#", "#########"], [], CAT), 3);
    expect(seen.slice(0, 2).flat()).not.toContain("cat.catch");
    expect(seen[2]).toContain("cat.catch");
    expect(seen.flat()).not.toContain("cat.pounce");
  });
  it("it bats a beetle that is PUSH, and pounces only when that one is cornered", () => {
    const seen = east(room(["#########", "#@......#", "#c.s..###", "#########"], ["SCARAB IS PUSH"], CAT), 5), at = (k: string) => seen.findIndex((f) => f.includes(k));
    expect(at("cat.bat")).toBeGreaterThanOrEqual(0);
    expect(at("cat.pounce")).toBeGreaterThan(at("cat.bat"));
    expect(seen.flat()).not.toContain("cat.catch");
  });
  it("it is known to lie down in daylight once it has stayed there a step", () => {
    const seen = east(room(["#########", "#@......#", "#sc....H#", "#########"], [], CAT), 2);
    expect(seen.flat()).toContain("cat.sun");
    expect(seen.flat()).not.toContain("cat.hunt");
  });
  it("no room shows a crate or tablet pushed before anyone has moved", () => {
    for (const d of ALL_LEVELS) { const s = buildState(d); for (const k of happened(s, s, [])) expect(k).toMatch(/^(mirror\.bend|prism\.split|splitter\.part|coal\.light|stair\.light|wood\.float|scarab\.under)$/); }
  });
});
