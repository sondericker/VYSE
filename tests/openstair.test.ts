// A stair is the way out by nature. A chained one is not, until something says it IS OPEN.
import { beforeEach, describe, expect, it } from "vitest";
import { LevelDef, buildState } from "../src/core/level";
import { fromShut, fromUp, roomNow, speaksUp } from "../src/core/oldrule";
import { clone, has, isWayOut, stateKey, step } from "../src/core/sim";
import { parseMoves, solve } from "../src/core/solver";
import { Q } from "../src/core/words";
import { ALL_LEVELS } from "../src/levels";
import { draftFromShut, draftFromUp, emptyDraft, fromDef, fromFile, parsePart, serialize, toDef, toFile } from "../src/ui/designer/model";

const LEGEND = { C: "crystal red E socket", G: "crystal green E socket", O: "tablet OPEN socket", S: "tablet STAIR socket", X: "stair chained" };
const room = (map: string[], carved: string[] = [], legend: Record<string, string> = {}) =>
  clone(buildState({ id: "t", name: "t", map, carved: ["VYSE IS I", ...carved], legend: { ...LEGEND, ...legend } }));
type S = ReturnType<typeof room>;
const the = (s: S, k: string) => s.ents.find((e) => e.kind === k && !e.dead)!;

describe("the way out", () => {
  it("is any stair with no chain, and nothing need say so", () => {
    const s = room(["#####", "#@>.#", "#####"]);
    expect(isWayOut(the(s, "stair"))).toBe(true);
    step(s, 0);
    expect(s.won).toBe(true);
  });
  it("is not a chained stair: he may stand on it and nothing happens", () => {
    const s = room(["#####", "#@X.#", "#####"]);
    expect(isWayOut(the(s, "stair"))).toBe(false);
    step(s, 0);
    expect([the(s, "vyse").x, s.won]).toEqual([2, false]);
  });
  it("is a chained stair while its name is lit OPEN, and the chain comes back with the dark", () => {
    const s = room(["########", "#..@...#", "#.S..CO#", "#..X...#", "########"]);
    expect(isWayOut(the(s, "stair"))).toBe(true);
    const v = the(s, "vyse"); v.x = 3; v.y = 2; step(s, "wait");       // in the beam: the light speaks of him
    expect(isWayOut(the(s, "stair"))).toBe(false);
    v.y = 1; step(s, "wait");
    expect(isWayOut(the(s, "stair"))).toBe(true);
    step(s, "wait"); expect(s.won).toBe(false);
  });
  it("is climbed if it was open as he stepped onto it, though his step shuts it", () => {
    const s = room(["########", "#@X..CO#", "########"]);                // the beam itself opens it, and will speak of him
    expect(isWayOut(the(s, "stair"))).toBe(true);
    step(s, 0);
    expect([s.won, isWayOut(the(s, "stair"))]).toEqual([true, true]);     // and it is not drawn shut under him
  });
  it("is climbed the same when it walks onto him, open, and his body shuts it", () => {
    const s = room(["########", "#@X..CO#", "########"], ["STAIR IS I", "VYSE IS NOT I", "ROCK IS I"], { "@": "vyse" });
    step(s, 3); expect(s.won).toBe(false);                               // he is not I here: nobody climbs
    const r = room(["########", "#@X..CO#", "########"], ["STAIR IS I"]);
    step(r, 3); expect([the(r, "stair").x, the(r, "vyse").x, r.won]).toEqual([1, 1, true]);
  });
  it("is not climbed by someone who stands on it already as it shuts", () => {
    const s = room(["########", "#X@..CO#", "########"]);
    expect(isWayOut(the(s, "stair"))).toBe(false);                       // he stands in its light
    the(s, "vyse").x = 1; step(s, "wait");
    expect([s.won, has(the(s, "vyse"), Q.OPEN)]).toEqual([false, true]);   // OPEN is said of him, and does nothing
    const t = clone(s); the(t, "stair").props |= Q.OPEN; step(t, "wait");  // even had it stood open a moment ago
    expect(t.won).toBe(false);
  });
  it("is climbed if it opens on the very step that brings him there, and not if it is shut before and after", () => {
    const s = room(["########", "#..X@CO#", "#S....C#", "########"], [], { C: "crystal red E", O: "tablet OPEN" });
    expect(isWayOut(the(s, "stair"))).toBe(false); step(s, 3);
    expect(s.won).toBe(false);
    const r = room(["#########", "#..X....#", "#...@...#", "#.S..CO.#", "#########"]); // his step out of the beam opens it
    the(r, "vyse").y = 3; the(r, "vyse").x = 3; the(r, "stair").x = 3; the(r, "stair").y = 2; step(r, "wait");
    expect(isWayOut(the(r, "stair"))).toBe(false);
    const up = [4, 5].map((d) => { const c = clone(r); step(c, d as 4 | 5); return c.won; });
    expect(up).toContain(true);
  });
  it("is chained by green, carved or lit, though it was open by nature", () => {
    const s = room(["########", "#.S..GO#", "#@>....#", "########"]);
    expect(isWayOut(the(s, "stair"))).toBe(false);
    step(s, 0); expect(s.won).toBe(false);
    expect(isWayOut(the(room(["####", "#@>#", "####"], ["STAIR IS NOT OPEN"]), "stair"))).toBe(false);
  });
  it("is the Apex only while it is OPEN", () => {
    for (const [carved, won] of [[[], false], [["APEX IS OPEN"], true]] as const) {
      const s = room(["#####", "#@A.#", "#####"], [...carved], { A: "apex" });
      step(s, 0); expect(s.won).toBe(won);
    }
  });
  it("is nothing else: OPEN opens no door and makes no rock a way out", () => {
    const s = room(["######", "#D@o.#", "######"], ["DOOR IS OPEN", "DOOR IS CLOSED", "ROCK IS OPEN", "ROCK IS NOT STOP"]);
    expect(the(s, "door").closed).toBe(true);
    the(s, "rock").x = 2; step(s, "wait");
    expect(s.won).toBe(false);
  });
  it("walks onto him as well as he onto it; but alone it wins nothing", () => {
    const s = room(["######", "#.@X.#", "######"], ["STAIR IS I", "VYSE IS NOT I", "STAIR IS OPEN"]);
    step(s, 3);
    expect(s.won).toBe(false);                                          // he is not I, and the stair cannot meet itself
    const r = room(["######", "#.@>.#", "######"], ["ROCK IS STOP"]); step(r, 0); expect(r.won).toBe(true);
  });
  it("is open when a thing BECOMES a stair", () => {
    const s = room(["########", "#o...BS#", "#@.....#", "########"], [], { B: "crystal blue E socket" });
    step(s, "wait");
    expect(isWayOut(the(s, "stair"))).toBe(true);
  });
  it("tells a chained stair from an open one in the solver's memory", () => {
    expect(stateKey(room(["#####", "#@X.#", "#####"]))).not.toBe(stateKey(room(["#####", "#@>.#", "#####"])));
  });
  it("walks into the OPEN light in The High Landing, drops its chain there, and VYSE climbs it", () => {
    const def = ALL_LEVELS.find((l) => l.id === "1-7")!, s = clone(buildState(def));
    const moves = parseMoves("SE SE SW SW SE NE NE NE E NW NW NW NE W W W W W SW SE SW SE SE SE E E E E E E");
    expect(solve(buildState(def), 1e5).moves.length).toBe(moves.length);
    const open = [isWayOut(the(s, "stair"))];
    for (const m of moves.slice(0, -1)) { step(s, m); if (isWayOut(the(s, "stair")) !== open[open.length - 1]) open.push(!open[open.length - 1]); }
    expect(open).toEqual([true, false, true]);                           // open, chained as its word goes, open in the light
    expect([has(the(s, "stair"), Q.I), s.won]).toEqual([true, false]);
    const at = the(s, "stair").x;
    step(s, moves[moves.length - 1]);
    expect([the(s, "stair").x, the(s, "vyse").x, s.won]).toEqual([at, at, true]);
  });
});

describe("rooms from before 27 December 2026", () => {
  const old: LevelDef = { id: "2-1", name: "Old", map: ["######", "#@.>.#", "#.SCU#", "######"], legend: { S: "tablet STAIR", C: "crystal red E", U: "tablet UP socket" }, carved: ["VYSE IS I"], mural: ["UP", "PUSH"] };
  const carved: LevelDef = { ...old, legend: {}, map: ["######", "#@.>.#", "######"], carved: ["VYSE IS I", "STAIR IS UP", "STAIR IS NOT UP @2,1"], mural: undefined };
  it("start chained where the stair had to be told, and open where stone told it", () => {
    const a = fromUp(old), b = fromUp(carved);
    expect([speaksUp(old), speaksUp(carved), speaksUp(a), speaksUp(b)]).toEqual([true, true, false, false]);
    expect(a.legend).toMatchObject({ U: "tablet OPEN socket", ">": "stair chained" });
    expect(a.mural).toEqual(["OPEN", "PUSH"]);
    expect(b.carved).toEqual(["VYSE IS I", "STAIR IS NOT OPEN @2,1"]);
    expect(b.legend?.[">"]).toBeUndefined();
    expect(fromUp(a)).toEqual({ ...a });
    buildState(a); buildState(b);
  });
  it("chain a stair that shares its hex, or has a letter of its own", () => {
    expect(fromUp({ ...old, map: ["####", "#QZ#", "####"], legend: { Q: "vyse+stair", Z: "grille+stair" } }).legend).toEqual({ Q: "vyse+stair chained", Z: "grille+stair chained" });
  });
  it("open in the designer as they were played: files, and drafts kept", () => {
    const f = { ...toFile(fromDef(carved, 1)), version: 3, room: old, floorLaw: ["STAIR MUST UP"] };
    const d = fromFile(f);
    expect(d.law).toEqual(["STAIR MUST OPEN"]);
    expect(d.cells.flat().flatMap((c) => c.items).find((p) => p.kind === "stair")?.chained).toBe(true);
    expect(toDef(fromFile(toFile(d)))).toEqual(toDef(d));
    const kept = fromDef(old, 1); draftFromUp(kept);
    expect(stateKey(buildState(toDef(kept)))).toBe(stateKey(buildState(fromUp(old))));
    const kept2 = fromDef(carved, 1); draftFromUp(kept2);
    expect(toDef(kept2).carved).toEqual(["VYSE IS I", "STAIR IS NOT OPEN @2,1"]);
  });
  it("say CLOSED where they said SHUT, and of a stair where they said STOP", () => {
    const v4: LevelDef = { ...old, map: ["######", "#@.>.#", "#.SCU#", "######"], legend: { S: "tablet DOOR", C: "crystal red E", U: "tablet SHUT socket" }, carved: ["VYSE IS I", "STAIR IS STOP", "ROCK IS STOP", "DOOR IS NOT SHUT @2,1"], mural: ["SHUT"] };
    const now = fromShut(v4);
    expect([now.legend?.U, now.carved, now.mural]).toEqual(["tablet CLOSED socket", ["VYSE IS I", "STAIR IS CLOSED", "ROCK IS STOP", "DOOR IS NOT CLOSED @2,1"], ["CLOSED"]]);
    expect(now.legend?.[">"]).toBeUndefined();                          // its stair was open by nature already
    expect(roomNow(v4)).toEqual(now); expect(roomNow(now)).toBe(now);
    const f = { ...toFile(fromDef(now, 1)), version: 4, room: v4 };
    expect(toDef(fromFile(f)).carved).toEqual(now.carved);
    const kept = fromDef(v4, 1); draftFromShut(kept);
    expect(stateKey(buildState(toDef(kept)))).toBe(stateKey(buildState(now)));
  });
  it("write a chained stair back as it was read", () => {
    expect(serialize(parsePart("stair chained"))).toBe("stair chained");
    expect(emptyDraft(0, 7, 7).carved).toEqual(["VYSE IS I"]);
  });
});

describe("STOP and CLOSED", () => {
  const room = (map: string[], carved: string[], legend = {}) => clone(buildState({ id: "t", name: "t", map, legend, carved: ["VYSE IS I", ...carved] } as LevelDef));
  it("what is told to STOP cannot move, by key, by push or by itself", () => {
    const s = room(["######", "#@...#", "#.>..#", "######"], ["VYSE IS STOP", "STAIR IS I"]); step(s, 0);
    expect([the(s, "vyse").x, the(s, "stair").x]).toEqual([1, 3]);
    const p = room(["######", "#@o..#", "######"], ["ROCK IS PUSH", "ROCK IS STOP"]); step(p, 0);
    expect([the(p, "vyse").x, the(p, "rock").x]).toEqual([1, 2]);
    const w = room(["######", "#k...#", "#@...#", "######"], ["STATUE IS WALK", "STATUE IS STOP"], { k: "statue E" }); step(w, "wait");
    expect(the(w, "statue").x).toBe(1);
  });
  it("a stair that is CLOSED is no way out, and one that is only STOP is", () => {
    const c = room(["#####", "#@>.#", "#####"], ["STAIR IS CLOSED", "STAIR IS OPEN"]); step(c, 0); expect(c.won).toBeFalsy();
    const o = room(["#####", "#@>.#", "#####"], ["STAIR IS STOP"]); step(o, 0); expect(o.won).toBe(true);
  });
});

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k),
};
describe("saves from before", () => {
  beforeEach(() => store.clear());
  const put = (o: object) => { store.set("vyse.save.v2", JSON.stringify({ slot: 0 })); store.set("vyse.slot.0", JSON.stringify({ ids: 4, last: null, stairs: [], ended: false, law: {}, names: {}, ...o })); };
  it("keep their solved rooms, but for the two that play otherwise", async () => {
    const { loadSave, save } = await import("../src/save");
    put({ solved: { "1-1": 5, "1-n1": 12, "1-7": 28, "6-6": 26 }, seen: ["I", "UP"], used: ["I", "UP", "verb:red"], names: { UP: "Exit", I: "Me" },
      marks: { "1-1": "v2:eo2cey", "1-n1": "v2:fegimp", "1-7": "v2:old", "6-6": "v2:old" } });
    loadSave();
    const s = (await import("../src/save")).save;
    expect(Object.keys(s.solved)).toEqual(["1-1", "1-n1"]);
    expect([s.seen, s.used, s.names]).toEqual([["I", "OPEN"], ["I", "OPEN", "verb:red"], { I: "Me" }]);
    loadSave();
    expect(Object.keys((await import("../src/save")).save.solved)).toEqual(["1-1", "1-n1"]);
    void save;
  });
  it("lose their solve of a room rebuilt since, but not a floor they had reached", async () => {
    const m = await import("../src/save"), { tierOpen } = await import("../src/levels");
    const marks = { "1-6": "v2:ymrjyp", "2-3": "v2:r49b1d", "3-1": "v2:3nhrt" };
    const some = (ids: string) => Object.fromEntries(ids.split(" ").map((id) => [id, 40]));
    // seven rooms of floor 1: six are enough without 1-6, so 1-6 is to be done again
    put({ solved: some("1-1 1-2 1-n1 1-4 1-5 1-n2 1-6 2-n1"), marks }); m.loadSave();
    expect(["1-6" in m.save.solved, tierOpen(1, m.save.solved)]).toEqual([false, true]);
    // six rooms on each floor, the rebuilt ones among them: the floors above stay open
    put({ solved: some("1-1 1-2 1-n1 1-4 1-5 1-6 2-n1 2-1 2-2 2-3 2-4 2-8 3-1"), marks }); m.loadSave();
    expect([tierOpen(1, m.save.solved), tierOpen(2, m.save.solved), "3-1" in m.save.solved]).toEqual([true, true, false]);
    const kept = Object.keys(m.save.solved).length; m.loadSave();
    expect(Object.keys(m.save.solved).length).toBe(kept);
  });
  it("know CLOSED by its old name SHUT, and keep the rooms that only changed words", async () => {
    const m = await import("../src/save");
    put({ solved: { "1-3": 30, "1-n2": 20, "2-7": 31, "1-8": 40 }, seen: ["I", "SHUT"], used: ["SHUT"], names: { SHUT: "Bolt", I: "Me" }, marks: { "1-3": "v2:m89wpn", "1-n2": "v2:18mzmpb", "2-7": "v2:wczns7", "1-8": "v2:1gq87pa" } });
    m.loadSave();
    expect([Object.keys(m.save.solved), m.save.seen, m.save.used, m.save.names]).toEqual([["1-3", "1-n2", "2-7"], ["I", "CLOSED"], ["CLOSED"], { I: "Me" }]);
  });
  it("do not know the sign OPEN before it has been met", async () => {
    const m = await import("../src/save");
    put({ solved: { "1-1": 5 }, seen: ["I", "UP"], used: ["UP"], law: { "9-1": ["STATUE MUST WALK", "APEX MUST UP"] }, marks: {} });
    m.loadSave();
    expect([m.save.seen, m.save.used, m.save.law["9-1"]]).toEqual([["I"], [], ["STATUE MUST WALK", "APEX MUST OPEN"]]);
  });
});
