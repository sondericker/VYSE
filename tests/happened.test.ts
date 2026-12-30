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
  it("no room shows a crate or tablet pushed before anyone has moved", () => {
    for (const d of ALL_LEVELS) { const s = buildState(d); for (const k of happened(s, s, [])) expect(k).toMatch(/^(mirror\.bend|prism\.split|splitter\.part|coal\.light|stair\.light|wood\.float|scarab\.under)$/); }
  });
});
