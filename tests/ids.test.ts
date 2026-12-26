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
    expect(s.save.ids).toBe(3);
    expect(s.slots()[0].floor).toBe(6);   // the highest floor reached, as an index: 7-n10 is on Floor 7
    // loading again leaves it as it is
    s.loadSave();
    expect(Object.keys(s.save.solved).sort()).toEqual(["1-1", "1-4", "7-n10", "F-1"]);
    expect(JSON.parse(store.get("vyse.slot.0")!).ids).toBe(3);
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
    const old = Object.fromEntries([...TIERS[0].rooms.map((r) => [r.id, 1]), ["2-1", 1]]);
    expect(open(1, old)).toEqual(["2-n1", "2-2", "2-3"]);
  });

  it("turns the developer's unlocks off once in an older save, then leaves them to the player", async () => {
    store.set("vyse.save.v2", JSON.stringify({ slot: 0, openAll: true, devNotebook: true }));
    const s = await import("../src/save"), { gates } = await import("../src/levels");
    s.loadSave();
    expect([s.save.openAll, s.save.devNotebook, gates.open]).toEqual([false, false, false]);
    s.save.openAll = true; s.storeSave(); s.loadSave();
    expect([s.save.openAll, gates.open]).toEqual([true, true]);
    s.save.openAll = false; gates.open = false;
  });
});
