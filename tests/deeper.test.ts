// The deeper-world rules (src/core/rules.ts), each in a tiny room of its own.
import { expect, test as it } from "vitest";
import { LevelDef, buildState } from "../src/core/level";
import { Ent, State, step } from "../src/core/sim";
import { Q } from "../src/core/words";

const room = (map: string[], legend: Record<string, string> = {}, carved: string[] = []): State =>
  buildState({ id: "t", name: "t", map, legend, carved: ["VYSE IS I", ...carved] } as LevelDef);
const kinds = (s: State) => s.ents.filter((e) => !e.dead).map((e) => e.kind);
const one = (s: State, k: string): Ent => s.ents.find((e) => !e.dead && e.kind === k)!;
const at = (s: State, k: string) => { const e = one(s, k); return e && [e.x, e.y]; };

{
  it("cold turns steam back to water", () => {
    const s = room(["#######", "#@.o^.#"], {}, ["ROCK IS COLD"]);
    step(s, "wait");
    expect(kinds(s)).toContain("water");
    expect(kinds(s)).not.toContain("steam");
  });
  it("ice that slides into steam melts it and is used up", () => {
    const s = room(["########", "#@i..^.#"]);
    step(s, 0);
    expect(kinds(s)).not.toContain("ice");
    expect(kinds(s)).toContain("water");
  });
  it("a crate floats on devouring water", () => {
    const s = room(["#######", "#@w~..#"], {}, ["WATER IS DEVOURS"]);
    step(s, 0);
    expect(kinds(s)).toContain("wood");
    expect(at(s, "wood")).toEqual([3, 1]);
  });
  it("a coal put out by water stays as a cinder, and bare hands can push it", () => {
    const s = room(["########", "#@ok~..#"], {}, ["ROCK IS PUSH"]);
    step(s, 0);
    const c = one(s, "coal");
    expect(c.out).toBe(true);
    expect(c.props & Q.HOT).toBe(0);
  });
  it("heat fuses sand into glass", () => {
    const s = room(["#######", "#@k:..#"]);
    step(s, "wait");
    expect(kinds(s)).toContain("glass");
  });
  it("a watching Eye turns toward VYSE", () => {
    const s = room(["#######", "#E....#", "#....@#", "#######"], { E: "eye W watch" });
    const before = one(s, "eye").dir;
    step(s, "wait");
    expect(one(s, "eye").dir).not.toBe(before);
  });
  it("LIGHT IS STOP: a beam is a wall", () => {
    const s = room(["########", "#@.....#", "#t.....#", "########"], { t: "torch E" }, ["LIGHT IS STOP"]);
    step(s, 1);
    expect(at(s, "vyse")).toEqual([1, 1]);
  });
  it("a scarab in daylight walks toward the sun", () => {
    const s = room(["########", "#@.....#", "#.s...S#", "########"], { S: "shaft W" });
    step(s, "wait");
    expect(at(s, "scarab")).toEqual([3, 2]);
  });
  it("the cat stalks the scarab it can see and catches it", () => {
    const s = room(["########", "#@.....#", "#C..s..#", "########"], { C: "cat E" });
    for (let k = 0; k < 4; k++) step(s, "wait");
    expect(kinds(s)).not.toContain("scarab");
  });
  it("the crocodile swims its water and turns at the bank", () => {
    const s = room(["########", "#@.....#", "#.c~~..#", "########"], { c: "croc+water E" });
    step(s, "wait"); step(s, "wait");
    expect(at(s, "croc")).toEqual([4, 2]);
    step(s, "wait");
    expect(at(s, "croc")).toEqual([3, 2]);
  });
  it("a sleeper in lamp light moves every turn", () => {
    const s = room(["#########", "#@......#", "#t.z....#", "#########"], { t: "torch E", z: "sleeper E" }, ["SLEEPER IS WALK"]);
    step(s, "wait"); step(s, "wait");
    expect(at(s, "sleeper")[0]).toBe(5);
  });
  it("a beam wakes a sleeping crystal of its own colour", () => {
    const s = room(["#########", "#@......#", "#.Tc.d..#", "#########"], { T: "tablet ROCK", c: "crystal red W", d: "crystal red W asleep" });
    const d = s.ents.find((e) => e.asleep)!;
    expect(d.awake).toBe("red");
  });
  it("coloured glass changes a sentence's verb", () => {
    const s = room(["##########", "#@.......#", "#.R.c.y.P#", "##########"], { R: "tablet ROCK", c: "crystal white E", y: "filter yellow", P: "tablet PUSH" });
    // (the room's own VYSE IS I is built in an alcove under it: only the crystal in the room is looked at)
    const c = s.ents.find((e) => e.kind === "crystal" && e.y === 2)!;
    expect(s.sentences.filter((m) => m.formed && m.src === c.id).map((m) => m.color)).toEqual(["yellow"]);
  });
  it("lamp light caught in ice wakes the crystal beside it", () => {
    const s = room(["#########", "#@......#", "#t..i...#", "#...d...#", "#########"], { t: "torch E", d: "crystal red E asleep" });
    expect(s.ents.find((e) => e.asleep)!.awake).toBe("red");
  });
  it("two walkers meeting over one hex both turn about", () => {
    const s = room(["#########", "#@......#", "#.J.K...#", "#########"], { J: "walker E", K: "walker W" });
    step(s, "wait");
    const [j, k] = s.ents.filter((e) => e.kind === "walker");
    expect([j.x, k.x, j.dir, k.dir]).toEqual([2, 4, 3, 0]);
  });
}
