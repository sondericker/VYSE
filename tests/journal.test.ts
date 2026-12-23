import { expect, test } from "vitest";
import { PAGE_RECTS, REGISTERS, SLOTS, SPREADS } from "../src/ui/journal-order";
import { buildState } from "../src/core/level";
import { Input, State, clone, stateKey, step } from "../src/core/sim";
import { standing, witness } from "../src/core/witness";
import { ALL_LEVELS } from "../src/levels";
import de from "../src/i18n/de";
import es from "../src/i18n/es";
import fr from "../src/i18n/fr";
import it from "../src/i18n/it";
import ja from "../src/i18n/ja";
import ko from "../src/i18n/ko";
import pt from "../src/i18n/pt";
import ru from "../src/i18n/ru";
import zh from "../src/i18n/zh";
const TABLES: Record<string, Record<string, string>> = { de, es, fr, it, ja, ko, pt, ru, zh };

test("every mural slot has its own id and lies inside its page's wall, without overlapping another", () => {
  expect(new Set(SLOTS.map((s) => s.id)).size).toBe(SLOTS.length);
  for (const s of SLOTS) {
    const p = PAGE_RECTS[s.page], r = s.rect;
    expect(r.w).toBeGreaterThan(40); expect(r.h).toBeGreaterThan(40);
    expect(r.x).toBeGreaterThanOrEqual(p.x); expect(r.y).toBeGreaterThanOrEqual(p.y);
    expect(r.x + r.w).toBeLessThanOrEqual(p.x + p.w + 1e-6); expect(r.y + r.h).toBeLessThanOrEqual(p.y + p.h + 1e-6);
  }
  for (const a of SLOTS) for (const b of SLOTS) {
    if (a === b || a.spread !== b.spread || a.page !== b.page) continue;
    const apart = a.rect.x + a.rect.w <= b.rect.x || b.rect.x + b.rect.w <= a.rect.x || a.rect.y + a.rect.h <= b.rect.y || b.rect.y + b.rect.h <= a.rect.y;
    expect(apart, `${a.id} overlaps ${b.id}`).toBe(true);
  }
});

test("each chapter is read in one unbroken order, and a stack is read from the bottom up", () => {
  for (const ch of ["turn", "grammar", "matter"] as const) {
    const mine = SLOTS.filter((s) => s.chapter === ch);
    expect(mine.map((s) => s.order)).toEqual(mine.map((_, i) => i));
  }
  SPREADS.forEach((sp, i) => {
    if (!sp.up) return;
    const regs = REGISTERS.filter((r) => r.spread === i && !r.apart);
    for (let k = 1; k < regs.length; k++) expect(regs[k].rect.y).toBeLessThanOrEqual(regs[k - 1].rect.y + 1e-6);
  });
});

// ------------------------------------------------------------------------------------------------ triggers

/** A one-row hall: each character a hex, east being direction 0. */
const row = (cells: string, legend: Record<string, string>, carved: string[] = ["VYSE IS I"]) =>
  buildState({ id: "t", name: "t", map: ["#".repeat(cells.length + 2), "#" + cells + "#", "#".repeat(cells.length + 2)], legend, carved });
/** Play one step as the game does, and say what was seen. */
function play(s: State, input: Input): string[] {
  const before = clone(s), k0 = stateKey(s), ev = step(s, input);
  return witness(before, s, ev, input, input !== "wait" && stateKey(s) === k0 && !s.won);
}

test("walking, pushing a row front first, and reaching the stair", () => {
  const s = row("V.RR..S", { V: "vyse", R: "rock", S: "stair" }, ["VYSE IS I", "ROCK IS PUSH", "STAIR IS UP"]);
  expect(play(s, 0)).toContain("turn.act");
  const push = play(s, 0);
  expect(push).toEqual(expect.arrayContaining(["turn.push", "turn.chain", "grammar.carved"]));
  const t = row("V.S", { V: "vyse", S: "stair" }, ["VYSE IS I", "STAIR IS UP"]);
  play(t, 0);
  expect(play(t, 0)).toContain("turn.judgment");
});

test("a bump teaches only what a bump can: hot coal will not be pushed by hand, and no turn passes", () => {
  const s = row("VC.", { V: "vyse", C: "coal" });
  const seen = play(s, 0);
  expect(seen).toContain("matter.hotHands");
  expect(seen).not.toContain("turn.act");
  expect(seen.every((id) => ["turn.grille", "matter.hotHands", "grammar.socket", "grammar.standStill", "turn.shadowWall", "turn.fixed"].includes(id))).toBe(true);
});

test("devouring water takes a pushed rock and is used up", () => {
  const s = row("VRW.", { V: "vyse", R: "rock", W: "water" }, ["VYSE IS I", "ROCK IS PUSH", "WATER IS DEVOURS"]);
  expect(play(s, 0)).toEqual(expect.arrayContaining(["turn.devour", "turn.devourSpent"]));
});

test("a coal pushed into water boils it, before any devouring", () => {
  // a rock pushes the coal: bare hands could not
  const s = row("VRCW.", { V: "vyse", R: "rock", C: "coal", W: "water" }, ["VYSE IS I", "ROCK IS PUSH", "WATER IS DEVOURS"]);
  expect(play(s, 0)).toEqual(expect.arrayContaining(["matter.boil", "matter.quench", "matter.boilFirst", "turn.heat"]));
});

test("what a room shows standing is seen on entering it, and nothing that needs a turn", () => {
  const first = ALL_LEVELS[0], s = buildState(first);
  const seen = standing(s);
  expect(seen).toEqual(expect.arrayContaining(["grammar.nature", "grammar.carved"]));
  expect(seen.some((id) => id.startsWith("turn."))).toBe(false);
});

test("a dormant rule takes no place until it has been seen, then takes its place in the order", async () => {
  const J = await import("../src/ui/journal-order");
  const { save } = await import("../src/save");
  expect(J.DORMANT).toContain("matter.melt");
  expect(J.SLOT_BY_ID.has("matter.melt")).toBe(false);
  const char = J.SLOT_BY_ID.get("matter.char")!.order;
  expect(J.fill(["matter.melt"])).toEqual(["matter.melt"]);
  expect(J.SLOT_BY_ID.get("matter.melt")!.order).toBe(char);
  expect(J.SLOT_BY_ID.get("matter.char")!.order).toBe(char + 1);
  save.order = []; J.refresh();
  expect(J.SLOT_BY_ID.has("matter.melt")).toBe(false);
});

// ------------------------------------------------------------------------------------------------- VYSE's notes
test("every painted slot has VYSE's notes, and every note belongs to a slot", async () => {
  const { NOTES, IMPORTED_PAGE_NOTES, PLATES, STAGES } = await import("../src/ui/journal-notes-data");
  const { KNOWN, DORMANT } = await import("../src/ui/journal-order");
  for (const id of KNOWN) if (!DORMANT.includes(id)) expect(NOTES[id], `no notes for ${id}`).toBeDefined();
  for (const id of Object.keys(NOTES)) expect(KNOWN.has(id), `notes for unknown slot ${id}`).toBe(true);
  for (const n of IMPORTED_PAGE_NOTES) {
    expect(SPREADS[n.spread], `page note on spread ${n.spread}`).toBeDefined();
    for (const id of [n.when, n.after]) if (id) expect(KNOWN.has(id), `page note names ${id}`).toBe(true);
  }
  for (let i = 0; i < SPREADS.length; i++) expect(PLATES[i], `plate ${i}`).toBeDefined();
  for (let s = 1; s <= 7; s++) expect(STAGES[s]).toBeDefined();
  // no authoring notes ("*[obvious: ...]*") leak into what is shown
  for (const p of Object.values(NOTES)) for (const s of [p.title ?? "", ...p.notes.map((n) => n.text)]) expect(s).not.toMatch(/\*\[|\]\*/);
});

/** Every string VYSE writes on the murals, in English. */
async function noteStrings(): Promise<string[]> {
  const d = await import("../src/ui/journal-notes-data");
  return [...Object.values(d.NOTES).flatMap((p) => [p.title ?? "", ...p.notes.map((n) => n.text)]), ...d.IMPORTED_PAGE_NOTES.map((n) => n.text),
    ...Object.values(d.STAGES), ...Object.values(d.PLATES).flatMap((p) => [p.title, p.sub ?? ""]), ...d.LIGHT_STEPS].filter(Boolean);
}

test("the notes' tokens are real signs, verbs and nouns", async () => {
  const { parse } = await import("../src/ui/journal-tokens");
  for (const s of await noteStrings()) {
    for (const m of s.matchAll(/\{([A-Za-z]+)\}/g)) expect(parse(m[0])[0].k, `${m[0]} in "${s}" is not a sign`).toBe("sign");
    for (const m of s.matchAll(/<([A-Z]+)>/g)) expect(m[1], `noun in "${s}"`).toBe("SHADOW");
    // a bracketed capital word must be one of the light's verbs, with or without its colour
    for (const m of s.matchAll(/\[([^\]]+)\]/g)) expect(parse(m[0])[0].k, `${m[0]} in "${s}"`).toBe("verb");
  }
});

test("every language keeps the notes' tokens exactly (untranslated lines stay English)", async () => {
  const { tokenSet } = await import("../src/ui/journal-tokens");
  const strings = await noteStrings();
  for (const [code, table] of Object.entries(TABLES)) {
    for (const en of strings) {
      const tr = table[en];
      if (tr) expect(tokenSet(tr), `${code}: "${en}"`).toEqual(tokenSet(en));
    }
  }
});

test("the murals' view clamps to its content and frames a rect", async () => {
  const { MuralView } = await import("../src/ui/mural-view");
  const v = new MuralView({ x: 0, y: 0, w: 940, h: 504 });
  v.setViewport({ x: 0, y: 0, w: 940, h: 504 }); v.home(true);
  expect(v.s).toBeCloseTo(1);
  // zoomed out fully, panning does nothing; zoomed in, the view stays on the content
  v.panBy(500, 500); expect(v.visible()).toEqual({ x: 0, y: 0, w: 940, h: 504 });
  v.zoomBy(2, 0, 0); v.snap(); v.panBy(5000, 5000); v.snap();
  const a = v.visible(); expect(a.x).toBeCloseTo(0); expect(a.y).toBeCloseTo(0); expect(a.w).toBeCloseTo(470);
  v.panBy(-1e5, -1e5); v.snap();
  const b = v.visible(); expect(b.x + b.w).toBeCloseTo(940); expect(b.y + b.h).toBeCloseTo(504);
  // framing: as large as fits with the margin, centred, never past the zoom limit
  v.frameRect({ x: 100, y: 100, w: 200, h: 100 }, 0); v.snap();
  expect(v.s).toBeCloseTo(Math.min(940 / 200, 504 / 100, 4));
  const c = v.visible(); expect(c.x + c.w / 2).toBeCloseTo(200); expect(c.y + c.h / 2).toBeCloseTo(150);
  v.zoomBy(100); expect(v.target.z).toBe(4);
  // a wide wall: at least its height fills the window, and it starts at its left end
  const w = new MuralView({ x: 0, y: 0, w: 6680, h: 1249 }, "height");
  w.setViewport({ x: 0, y: 0, w: 1280, h: 600 }); w.home(true);
  expect(w.s).toBeCloseTo(600 / 1249); expect(w.visible().x).toBeCloseTo(0);
});
