// The materials: ice, coal, water, floe, steam, wood, braziers, sand and killing light.
import { describe, expect, it } from "vitest";
import { LevelDef, buildState } from "../src/core/level";
import { State, entsAt, step } from "../src/core/sim";
import { play } from "../src/core/solver";

const room = (map: string[], extra: Partial<LevelDef> = {}): State =>
  buildState({ id: "t", name: "t", carved: ["SEEKER IS VYSE"], map, ...extra });
const kinds = (s: State, x: number, y: number) => entsAt(s, x, y).map((e) => e.kind).sort().join("+");
const seeker = (s: State) => s.ents.find((e) => e.kind === "seeker")!;

describe("ice", () => {
  it("slides until it meets a wall", () => {
    const s = play(room(["#######", "#@i...#", "#######"]), "E");
    expect(kinds(s, 5, 1)).toBe("ice");
    expect(seeker(s).x).toBe(2);
  });
  it("stops before anything solid and never pushes it", () => {
    const s = play(room(["########", "#@i..o.#", "########"], { carved: ["SEEKER IS VYSE", "ROCK IS PUSH"] }), "E");
    expect(kinds(s, 4, 1)).toBe("ice");
    expect(kinds(s, 5, 1)).toBe("rock");
  });
  it("slides over things that are not solid, and stops on sand", () => {
    const s = play(room(["########", "#@i_.:.#", "########"]), "E");
    expect(kinds(s, 5, 1)).toBe("ice+sand");
  });
  it("freezes the first water it enters into a floe, and is used up", () => {
    const s = play(room(["########", "#@i.~~.#", "########"]), "E");
    expect(kinds(s, 4, 1)).toBe("floe");
    expect(kinds(s, 5, 1)).toBe("water");
    expect(s.ents.some((e) => e.kind === "ice" && !e.dead)).toBe(false);
  });
  it("a second ice glides over the floe and freezes the next water", () => {
    const s = play(room(["#########", "#@ii.~~.#", "#########"]), "EEE");
    expect(kinds(s, 5, 1)).toBe("floe");
    expect(kinds(s, 6, 1)).toBe("floe");
  });
  it("is tall: it cuts a beam", () => {
    const s = room(["#########", "R.K.i..@#", "#########"], { legend: { R: "lamp red E", K: "glyph SEEKER" } });
    expect(s.segs.some((g) => g.x === 5)).toBe(false);
  });
});

describe("floe", () => {
  it("anything that moves onto it slides across", () => {
    const s = play(room(["#########", "#@.ff~..#", "#########"], { carved: ["SEEKER IS VYSE", "WATER IS SINK"] }), "E");
    expect(seeker(s).x).toBe(2);
    step(s, 0);
    // across both floes and into the river beyond
    expect(seeker(s).dead).toBe(true);
  });
  it("lets you off on dry floor", () => {
    const s = play(room(["#########", "#@ff...#", "#########"]), "E");
    expect(seeker(s).x).toBe(4);
  });
});

describe("coal", () => {
  it("cannot be pushed by hand", () => {
    const s = play(room(["#######", "#@k...#", "#######"]), "E");
    expect(seeker(s).x).toBe(1);
    expect(kinds(s, 2, 1)).toBe("coal");
  });
  it("moves when something else is pushed into it", () => {
    const s = play(room(["#######", "#@ok..#", "#######"], { carved: ["SEEKER IS VYSE", "ROCK IS PUSH"] }), "E");
    expect(kinds(s, 4, 1)).toBe("coal");
  });
  it("melts ice beside it into water", () => {
    const s = room(["#######", "#@.ki.#", "#######"]);
    step(s, "wait");
    expect(kinds(s, 4, 1)).toBe("water");
  });
  it("ice pushed into a coal shoves it one step, then melts", () => {
    const s = play(room(["########", "#@ik...#", "########"]), "E");
    expect(kinds(s, 4, 1)).toBe("coal");
    expect(kinds(s, 3, 1)).toBe("water");
  });
  it("boils the water it is pushed into, leaving steam, and goes out", () => {
    const s = play(room(["#######", "#@ok~.#", "#######"], { carved: ["SEEKER IS VYSE", "ROCK IS PUSH", "WATER IS SINK"] }), "E");
    expect(kinds(s, 4, 1)).toBe("steam");
    expect(s.ents.some((e) => e.kind === "coal" && !e.dead)).toBe(false);
  });
  it("melts a floe back to water, and what stood on it sinks", () => {
    const s = play(room(["########", "#@o.fk.#", "########"], { carved: ["SEEKER IS VYSE", "ROCK IS PUSH", "WATER IS SINK"] }), "EE");
    // the floe beside the coal melted at once; the rock then went into the water and filled it
    expect(kinds(s, 4, 1)).toBe("");
  });
});

describe("steam", () => {
  it("can be walked through but stops light", () => {
    const s = room(["########", "R.K^..@#", "########"], { legend: { R: "lamp red E", K: "glyph SEEKER" } });
    expect(s.segs.some((g) => g.x === 4)).toBe(false);
    const t = play(s, "WWW");
    expect(seeker(t).x).toBe(3);
  });
});

describe("wood and fire", () => {
  it("is pushed like a crate", () => {
    const s = play(room(["#######", "#@w...#", "#######"]), "E");
    expect(kinds(s, 3, 1)).toBe("wood");
  });
  it("turns to coal beside heat, and fire runs down a line of wood in one turn", () => {
    const s = room(["########", "#@kwww.#", "########"]);
    step(s, "wait");
    expect([3, 4, 5].map((x) => kinds(s, x, 1))).toEqual(["coal", "coal", "coal"]);
  });
  it("a brazier is kindled by heat and then shines", () => {
    const s = room(["########", "#@.wkB.#", "#......#", "########"], { legend: { B: "brazier red S" } });
    expect(s.segs.length).toBe(0);
    step(s, "wait");
    expect(s.ents.find((e) => e.kind === "brazier")!.burning).toBe(true);
    expect(s.segs.some((g) => g.x === 5 && g.y === 2)).toBe(true);
  });
});

describe("killing light", () => {
  const map = ["#########", "F.......#", "#.o.....#", "#@......#", "#########"];
  const def = { legend: { F: "lamp fire E" }, carved: ["SEEKER IS VYSE", "ROCK IS PUSH"] };
  it("burns Vyse", () => {
    const s = play(room(map, def), "NN");
    expect(seeker(s).dead).toBe(true);
  });
  it("a rock in the beam is shelter", () => {
    const s = play(room(map, def), "ENNEN");
    expect(seeker(s).dead).toBeFalsy();
    expect([seeker(s).x, seeker(s).y]).toEqual([3, 1]);
  });
  it("melts ice it falls on, so ice is no shelter", () => {
    const s = room(["#########", "F...i...#", "#########"], { legend: { F: "lamp fire E" } });
    expect(kinds(s, 4, 1)).toBe("ice");
    step(s, "wait");
    expect(kinds(s, 4, 1)).toBe("water");
    expect(s.segs.some((g) => g.x === 7)).toBe(true);
  });
});

describe("heat by light", () => {
  it("a rock lit HOT melts the ice beside it", () => {
    const s = room(["####B###", "####H###", "R.K.oi.#", "#@.....#", "########"], {
      legend: { R: "lamp red E", K: "glyph ROCK", B: "lamp blue S", H: "glyph HOT" },
    });
    step(s, "wait");
    expect(kinds(s, 5, 2)).toBe("water");
  });
  it("a HOT rock cannot be pushed by hand, even where it is PUSH", () => {
    const s = play(room(["#######", "#@o...#", "#######"], { carved: ["SEEKER IS VYSE", "ROCK IS PUSH", "ROCK IS HOT"] }), "E");
    expect(kinds(s, 2, 1)).toBe("rock");
  });
  it("white light makes a coal NOT HOT, and then hands can push it", () => {
    const map = ["###B####", "###H####", "#..k..KR", "#@.N...#", "###G####"];
    const legend = { R: "lamp red W", K: "glyph COAL", B: "lamp blue S", H: "glyph HOT", N: "glyph NOT", G: "lamp green N" };
    const s = play(room(map, { legend }), "NEE");
    expect(kinds(s, 4, 2)).toBe("coal");
    const hot = play(room(map.map((r, i) => (i === 3 ? "#@.....#" : r)), { legend }), "NEE");
    expect(kinds(hot, 3, 2)).toBe("coal");
  });
});

describe("portals", () => {
  const legend = { A: "portal 1", B: "portal 1" };
  it("what steps onto one steps out of its twin", () => {
    const s = play(room(["#########", "#@A.#.B.#", "#########"], { legend }), "E");
    expect([seeker(s).x, seeker(s).y]).toEqual([6, 1]);
  });
  it("does not let you through when the twin is blocked", () => {
    const s = play(room(["#########", "#@A.#.Bo#", "#########"].map((r, i) => (i === 1 ? "#@A.#.C.#" : r)), { legend: { A: "portal 1", C: "portal 1+rock" } }), "E");
    expect(seeker(s).x).toBe(2);
  });
  it("sliding ice goes through and keeps sliding", () => {
    const s = play(room(["##########", "#@iA.#B..#", "##########"], { legend }), "E");
    expect(kinds(s, 8, 1)).toBe("ice");
  });
  it("a beam goes in one ring and out of the other, with its word", () => {
    const s = room(["##########", "R.KA.#B.@#", "##########"], { legend: { R: "lamp red E", K: "glyph SEEKER", ...legend } });
    expect(s.segs.some((g) => g.x === 7 && g.word === "SEEKER")).toBe(true);
    expect(s.segs.some((g) => g.x === 4)).toBe(false);
  });
});
