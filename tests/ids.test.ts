// Room codes count floors from 1 since 24 December 2026: old saves are moved over once, and only once.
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
    expect(renumber("0-5")).toBe("1-5");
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
    expect(Object.keys(s.save.solved).sort()).toEqual(["1-1", "1-2", "7-n10", "F-1"]);
    expect(s.save.last).toBe("1-2");
    expect(s.save.law["9-1"]).toEqual(["SAND MUST WALK"]);
    expect(s.save.ids).toBe(2);
    expect(s.slots()[0].floor).toBe(6);   // the highest floor reached, as an index: 7-n10 is on Floor 7
    // loading again leaves it as it is
    s.loadSave();
    expect(Object.keys(s.save.solved).sort()).toEqual(["1-1", "1-2", "7-n10", "F-1"]);
    expect(JSON.parse(store.get("vyse.slot.0")!).ids).toBe(2);
  });
});
