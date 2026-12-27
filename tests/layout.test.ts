// How the rooms are laid out: what a player sees on a hex has to be all there is to know about it.
import { describe, expect, it } from "vitest";
import { ALL_LEVELS } from "../src/levels";
import { buildState } from "../src/core/level";

describe("layout", () => {
  it("never puts a door or a gate on the same hex as a stair: one would hide how the other stands", () => {
    const bad: string[] = [];
    for (const l of ALL_LEVELS) {
      const s = buildState(l, []), over = s.ents.filter((e) => e.kind === "door" || e.kind === "gate");
      for (const e of s.ents) if (e.kind === "stair" && over.some((d) => d.x === e.x && d.y === e.y)) bad.push(`${l.id} at ${e.x},${e.y}`);
    }
    expect(bad).toEqual([]);
  });
  it("starts with nothing hidden under something you can't see through", () => {
    // (ice is clear; a walker walks off; VYSE knows where he is standing)
    const works = ["plate", "portal", "stair", "door", "gate", "apex"], clear = ["ice", "walker", "vyse", "cat"], bad: string[] = [];
    for (const l of ALL_LEVELS) {
      const s = buildState(l, []);
      for (const e of s.ents) for (const o of s.ents) if (o !== e && o.x === e.x && o.y === e.y && works.includes(e.kind) && !clear.includes(o.kind)) bad.push(`${l.id}: ${o.kind} over ${e.kind} at ${e.x},${e.y}`);
    }
    expect(bad).toEqual([]);
  });
});
