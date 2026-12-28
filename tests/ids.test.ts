// Room codes count floors from 1 since 24 December 2026, and the first floor has a new order since 26 December: old
// saves are moved over once, and only once.
import { describe, expect, it, beforeEach } from "vitest";
import { renumber } from "../src/ids";

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};

describe("room codes", () => {
  it("renumbers old codes and leaves the rest", () => {
    expect(renumber("0-5")).toBe("1-6");       // Rubble: 0-5, then 1-5, now 1-6
    expect(renumber("1-5", 2)).toBe("1-6");
    expect(renumber("1-5", 3)).toBe("1-5");
    expect(renumber("0-7")).toBe("1-7");
    expect(renumber("6-n10")).toBe("7-n10");
    expect(renumber("8-9")).toBe("9-9");
    expect(renumber("F-1")).toBe("F-1");
    expect(renumber("4-6")).toBe("6-n2");      // Star Wells: 4-6, then 5-6, now on Floor 6
    expect([renumber("5-6", 3), renumber("8-n3", 3), renumber("9-n8", 3)]).toEqual(["6-n2", "5-n2", "8-n1"]);
    expect(renumber("5-6", 4)).toBe("5-6");
    expect(renumber("start-01")).toBe("start-01");
  });

  beforeEach(() => store.clear());

  it("moves an old save over once", async () => {
    store.set("vyse.save.v2", JSON.stringify({ slot: 0, sfx: 0.5 }));
    store.set("vyse.slot.0", JSON.stringify({ solved: { "0-1": 8, "0-2": 5, "6-n10": 33, "F-1": 40 }, last: "0-2", law: { "8-1": ["SAND MUST WALK"] } }));
    const s = await import("../src/save");
    s.loadSave();
    expect(Object.keys(s.save.solved).sort()).toEqual(["1-1", "1-4", "7-n10", "F-1"]);
    expect(s.save.last).toBe("1-4");
    expect(s.save.law["9-1"]).toEqual(["SAND MUST WALK"]);
    expect(s.save.ids).toBe(4);
    expect(s.slots()[0].floor).toBe(6);   // the highest floor reached, as an index: 7-n10 is on Floor 7
    // loading again leaves it as it is
    s.loadSave();
    expect(Object.keys(s.save.solved).sort()).toEqual(["1-1", "1-4", "7-n10", "F-1"]);
    expect(JSON.parse(store.get("vyse.slot.0")!).ids).toBe(4);
  });

  it("moves a save from the release before (numbering 2) to the new order", async () => {
    store.set("vyse.save.v2", JSON.stringify({ slot: 0 }));
    store.set("vyse.slot.0", JSON.stringify({ ids: 2, solved: { "1-2": 5, "1-3": 14, "1-4": 27, "1-5": 28, "1-6": 10, "2-1": 12 }, last: "1-6" }));
    const s = await import("../src/save");
    s.loadSave();
    expect(s.save.solved).toEqual({ "1-4": 5, "1-2": 14, "1-3": 27, "1-6": 28, "1-5": 10, "2-1": 12 });
    expect(s.save.last).toBe("1-5");
  });

  it("opens floors a few doors at a time, and never shuts a player out of a floor already begun", async () => {
    const { TIERS, roomOpen } = await import("../src/levels");
    const open = (n: number, solved: Record<string, number>) => TIERS[n].rooms.map((r) => r.id).filter((id) => !(id in solved) && roomOpen(id, solved));
    expect(open(0, {})).toEqual(["1-1"]);
    expect(open(0, { "1-1": 1 })).toEqual(["1-2"]);
    expect(open(0, { "1-1": 1, "1-2": 1 })).toEqual(["1-n1", "1-4"]);
    // every floor can be walked from start to end, whatever order its open doors are taken in
    const solved: Record<string, number> = {};
    for (const t of TIERS) for (;;) { const o = open(t.n, solved); if (!o.length) { expect(t.rooms.filter((r) => !(r.id in solved)).map((r) => r.id)).toEqual([]); break; } solved[o[o.length - 1]] = 1; }
    // 1-n3 stands in front of 1-8, but not for a player who had gone on before it was there
    const five = { "1-1": 1, "1-2": 1, "1-4": 1, "1-5": 1, "1-n1": 1, "1-7": 1 };
    expect([roomOpen("1-n3", five), roomOpen("1-8", five), roomOpen("1-8", { ...five, "1-n3": 1 }), roomOpen("1-8", { ...five, "2-n1": 1 })]).toEqual([true, false, true, true]);
    const old = Object.fromEntries([...TIERS[0].rooms.map((r) => [r.id, 1]), ["2-1", 1]]);
    expect(open(1, old)).toEqual(["2-n1", "2-2", "2-3"]);
  });

  it("opens a hall from Floor 4 up in the order its doors stand in, three at a time, and never needs all of it for the stair", async () => {
    const { TIERS, roomOpen, tierOpen } = await import("../src/levels");
    for (const t of TIERS.slice(3, 9)) {
      const solved: Record<string, number> = Object.fromEntries(TIERS.slice(0, t.n).flatMap((q) => q.rooms.map((r) => [r.id, 1])));
      const ids = t.rooms.map((r) => r.id), open = () => ids.filter((id) => !(id in solved) && roomOpen(id, solved));
      expect(open()).toEqual([ids[0]]);
      expect(t.rooms[0].first).toBe(true);
      solved[ids[0]] = 1;
      expect(open()).toEqual(ids.slice(1, 4));
      // stuck on the two rooms after the first, and on nothing else: the stair still opens
      for (const id of ids) if (!ids.slice(1, 3).includes(id) && roomOpen(id, solved)) solved[id] = 1;
      expect([t.n, tierOpen(t.n + 1, solved)]).toEqual([t.n, true]);
    }
  });

  it("gives the floor's law a place of its own that changes nothing in the room", async () => {
    const { ALL_LEVELS } = await import("../src/levels"), { buildState } = await import("../src/core/level");
    for (const l of ALL_LEVELS.filter((r) => r.lawSlot)) {
      const none = buildState(l), some = buildState(l, ["STATUE MUST WALK"]), bare = buildState({ ...l, lawSlot: undefined });
      expect([l.id, none.law?.on, some.law?.on, bare.law]).toEqual([l.id, false, true, undefined]);
      expect(none.ents.length).toBe(bare.ents.length);
      expect(some.ents.filter((e) => e.sealed && e.y === some.law!.y && e.x >= some.law!.x && e.x < some.law!.x + 3).map((e) => e.word ?? e.color)).toEqual(["STATUE", "white", "WALK"]);
    }
  });

  it("turns the developer's switches off once in an older save, then leaves them to the player", async () => {
    store.set("vyse.save.v2", JSON.stringify({ slot: 0, openAll: true, devNotebook: true, devMarks: true, relocked: true }));
    const s = await import("../src/save"), { gates } = await import("../src/levels");
    s.loadSave();
    expect([s.save.openAll, s.save.devNotebook, s.save.devMarks, gates.open]).toEqual([false, false, false, false]);
    s.save.openAll = true; s.storeSave(); s.loadSave();
    expect([s.save.openAll, gates.open]).toEqual([true, true]);
    s.save.openAll = false; gates.open = false;
  });
});
