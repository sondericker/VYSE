// Stairs rise, so they stop light like any other tall thing; feet still walk onto them.
import { describe, expect, it } from "vitest";
import { buildState } from "../src/core/level";
import { clone, has, step } from "../src/core/sim";
import { Q } from "../src/core/words";

const room = (map: string[], carved: string[], legend: Record<string, string> = {}) =>
  clone(buildState({ id: "t", name: "t", map, carved, legend: { C: "crystal red E socket", I: "tablet I socket", F: "tablet FLOAT socket", ...legend } }));
const the = (s: ReturnType<typeof room>, k: string) => s.ents.find((e) => e.kind === k)!;

describe("stairs and light", () => {
  it("stop a beam, whether or not they are I: what stands behind is not named", () => {
    for (const carved of [["VYSE IS I"], ["VYSE IS I", "STAIR IS I"], ["VYSE IS I", "STAIR IS CLEAR"]]) {
      const s = room(["#########", "#o.>..CF#", "#.......#", "#@......#", "#########"], carved);
      expect(has(the(s, "stair"), Q.FLOAT)).toBe(true);
      expect(has(the(s, "rock"), Q.FLOAT)).toBe(false);
    }
  });
  it("leave the light to whoever stands on them", () => {
    const s = room(["########", "#>@..CI#", "########"], []);
    expect(has(the(s, "vyse"), Q.I)).toBe(true);
    step(s, 3);
    expect(s.won).toBe(true);
    expect([has(the(s, "vyse"), Q.I), has(the(s, "stair"), Q.I)]).toEqual([true, false]);
  });
  it("do not burst the bars they stand in", () => {
    const s = room(["######", "#@.S.#", "######"], ["VYSE IS I"], { S: "grille+stair" });
    const t = [...s.tiles];
    step(s, "wait");
    expect([...s.tiles]).toEqual(t);
  });
});
