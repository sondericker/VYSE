// The order of things, painted at the back of VYSE's notebook: wordless murals of how the world resolves a turn,
// who wins when the light disagrees, and what matter does to matter. Each rule has a place (a slot) on a register
// of a spread; the place is bare plaster until the player has seen that rule happen, then it is painted.
//
// This module is the registry: which slots there are, in what order, on which spread, and where each one sits.
// The art for each slot lives in src/render/journal.ts (the artist's file); the drawing of the spreads is
// src/ui/journal.ts; what counts as having seen a rule is src/core/witness.ts.
//
// Layout is in book units: the open notebook is 940 x 610 of them (src/ui/notebook.ts multiplies by its scale u).
// A spread is both pages of the open book. Registers are horizontal bands, read left to right; a spread's flow
// says whether a register runs on across the gutter ("rows") or the left page is read before the right ("pages").
// A spread marked `up` is a stack: its registers are read from the bottom up, each laid over the one below and
// winning over it (the grammar, with MUST at the top). Chapters may run over several spreads; the order runs on
// from one spread to the next.
import { save } from "../save";
import { ROOM_RULES } from "./journal-rooms";

export type Chapter = "turn" | "grammar" | "matter";
/** A slot in a register. w: its share of the register's width (default 1). dormant: a rule the engine has but no
 *  room shows yet: it takes no place (not even bare plaster, which would stay bare for ever) unless the player
 *  has seen it, in which case it takes its place in the order like any other. Written "?id" in the layout below. */
export interface SlotDef { id: string; w?: number; dormant?: boolean }
/** A register: a band of slots on its ground line. h: its share of the page's height (default 1). mark: a count
 *  painted at its head in Egyptian numerals (strokes for ones, the hobble for tens), for a numbered procession.
 *  apart: set off from the sequence (no arrow leads to or from it): a thing shown beside the order, not in it.
 *  inset: book units taken off the register's width, so courses can narrow up a stepped stack. In a spread read
 *  in rows it comes off the outer side only (the course stays whole across the gutter); otherwise half each side. */
export interface RegisterDef { h?: number; mark?: number; apart?: boolean; inset?: number; slots: SlotDef[] }
export interface PageDef { registers: RegisterDef[] }
/** ground: the height of the band under each register (default GROUND), thinner for a stack of courses. */
export interface SpreadDef { chapter: Chapter; flow: "rows" | "pages"; up?: boolean; ground?: number; pages: PageDef[] }

export interface Rect { x: number; y: number; w: number; h: number }
export interface Slot {
  id: string;
  chapter: Chapter;
  /** Index of its spread in SPREADS. */
  spread: number;
  /** Its place in its chapter's reading order (0 first), and in the whole book's. */
  order: number;
  seq: number;
  page: number;
  reg: number;
  /** Its place in its register (0 leftmost) and how many share the register. */
  col: number;
  cols: number;
  /** Where the panel is painted, in book units from the book's top-left corner. */
  rect: Rect;
}
export interface RegisterBox { chapter: Chapter; spread: number; page: number; reg: number; mark?: number; apart?: boolean; up?: boolean; inset: number;
  /** The whole register, panels and the band under them; the band's height; the head strip for its count. */
  rect: Rect; ground: number; head?: Rect; slots: Slot[] }

export const BOOK_W = 940, BOOK_H = 610;
/** Each page's painted wall, in book units: under the notebook's headings, above its turned-up corner. */
export const PAGE_RECTS: Rect[] = [{ x: 24, y: 62, w: 430, h: 492 }, { x: 486, y: 62, w: 430, h: 492 }];
/** The painted border round each wall, the band under each register, the gap between slots, a head strip. */
export const BORDER = 11, GROUND = 10, DIVIDE = 0, HEAD = 20;

// ------------------------------------------------------------------------------------------------- the layout
// From scratch/agents/journal/SPEC.md (section 6), the ids and their order exactly; the turn is spread over three
// spreads instead of two so that its panels are larger (a station that goes on over the page says so with its arrow).
// "?id" is a dormant rule (SPEC 3.6, and the four the 40,000-state search never saw): no place until it is seen.
const R = (slots: (string | [string, number])[], o: { h?: number; mark?: number; apart?: boolean; inset?: number } = {}): RegisterDef =>
  ({ ...o, slots: slots.map((s) => { const [id, w] = typeof s === "string" ? [s, undefined] : s; return id.startsWith("?") ? { id: id.slice(1), w, dormant: true } : { id, w }; }) });

export let SPREADS: SpreadDef[] = [
  // THE TURN, 1 of 2: station | (you move), || (the light is read at once), and the start of ||| (the world moves)
  { chapter: "turn", flow: "pages", pages: [
    { registers: [
      R([["turn.front", 1.4], "turn.shadowI"], { mark: 1, h: 1.2 }),
      R(["turn.sleeper", "?turn.bend", "turn.deadlyAhead", "?turn.pivot"], { h: 1.1 }),
      R(["turn.cog"], { h: 0.9 }),
    ] },
    { registers: [
      R(["turn.light1"], { mark: 2, h: 1.45 }),
      R(["turn.wheel", "?turn.wheelBeam", "?turn.cancel", ["turn.walk", 1.3]], { mark: 3, h: 1.1 }),
      R([], { h: 0.7, apart: true }),                                                    // ACCOUNT (~22%)
    ] },
  ] },
  // THE TURN, 2 of 2: the rest of ||| (rings), |||| (light again), ||||| (heat), |||||| (burning, eating, the
  // light once more) and ||||||| (the weighing)
  { chapter: "turn", flow: "pages", pages: [
    { registers: [
      R(["turn.portal"], { h: 0.95 }),                                                   // still stage |||
      R(["turn.light2"], { mark: 4, h: 1.15 }),
      R(["turn.heat"], { mark: 5, h: 1.0 }),
      R([], { h: 0.8, apart: true }),                                                    // ACCOUNT (~20%)
    ] },
    { registers: [
      R([["turn.fireLight", 1.3], "turn.float", "?turn.shadowDeadly"], { mark: 6, h: 1.05 }),
      R(["turn.light3"], { h: 0.95 }),
      R([["turn.judgment", 1.5], "turn.judgmentAny"], { mark: 7, h: 1.4 }),
    ] },
  ] },
  // THE GRAMMAR, 1 of 3: one reading of the light, in order (marks 1-5 are the steps of the reading)
  { chapter: "grammar", flow: "pages", pages: [
    { registers: [
      R(["light.night"], { mark: 1, h: 0.9 }),
      R(["light.wake", "?light.shadowGlow", "?light.filter"], { mark: 2, h: 1.1 }),
      R(["light.fire"], { mark: 3, h: 0.9 }),
      R([], { h: 0.8, apart: true }),                                                    // ACCOUNT (~22%)
    ] },
    { registers: [
      R([["light.speak", 1.2], "light.touch"], { mark: 4, h: 1.25 }),
      R(["light.touchMe", "light.cut"], { h: 1.15 }),
      R(["light.shade"], { mark: 5, h: 0.9 }),
    ] },
  ] },
  // THE GRAMMAR, 2 of 3: the stack, read from the bottom up; same insets as today. Fewer panels per course, so each
  // is wider. The account paragraph goes in the empty right halves (ECHO, NATURE).
  { chapter: "grammar", flow: "rows", up: true, ground: 6, pages: [
    { registers: [
      R(["grammar.must", "?grammar.mustBeatsCold"], { inset: 120, h: 1.05 }),     // 6 MUST
      R(["grammar.gives", "?grammar.givesBack"], { inset: 90, h: 1.05 }),         // 5 GIVES / TAKES
      R(["grammar.isnot.is"], { inset: 60, h: 1.15 }),                            // 4 IS NOT
      R(["grammar.echo"], { inset: 40, h: 0.9 }),                                 // 3 ECHO
      R(["grammar.is", "grammar.carved"], { inset: 20, h: 0.9 }),                 // 2 IS
      R(["grammar.nature"], { inset: 0, h: 0.95 }),                               // 1 NATURE
    ] },
    { registers: [
      R(["grammar.law"], { inset: 120 }),
      R(["grammar.takes", "?grammar.cold"], { inset: 90 }),
      R([["grammar.isnot.nature", 1.3], "grammar.pulseIsNot"], { inset: 60 }),
      R([], { inset: 40 }),             // ECHO's right half: PULSES' yellow ribbon, and room for the account
      R(["?grammar.standStill", "grammar.shadow", "grammar.pulseIs"], { inset: 20 }),
      R([], { inset: 0 }),              // NATURE's right half: the foundation frieze, and room for the account
    ] },
  ] },
  // THE GRAMMAR, 3 of 3: granite, apart from the stack. Three large panels and the account.
  { chapter: "grammar", flow: "pages", pages: [
    { registers: [R(["grammar.becomes"], { apart: true }), R(["grammar.paradox"], { apart: true })] },
    { registers: [
      R(["grammar.held"], { apart: true, h: 1.3 }),
      R([], { h: 0.7, apart: true }),                                                    // ACCOUNT (~35%; this page has room)
    ] },
  ] },
  // MATTER: scenes, carrying the turn's station numerals
  { chapter: "matter", flow: "pages", pages: [
    { registers: [
      R(["matter.hotHands"], { mark: 1, h: 1.1 }),
      R(["matter.steamHides", ["matter.boilFirst", 1.5]], { mark: 5, h: 1.4 }),
      R([], { h: 0.7, apart: true }),                                                    // ACCOUNT (~22%)
    ] },
    { registers: [
      R(["?matter.melt", "matter.char"], { h: 1.0 }),
      R(["?matter.shadowHot", "matter.freeze", "?matter.warmBeatsCold"], { h: 1.0 }),
    ] },
  ] },
];

// ------------------------------------------------------------------------------------------------- geometry
function place(woken: Set<string>): { slots: Slot[]; registers: RegisterBox[] } {
  const slots: Slot[] = [], registers: RegisterBox[] = [];
  const count: Record<Chapter, number> = { turn: 0, grammar: 0, matter: 0 };
  let seq = 0;
  SPREADS.forEach((sp, si) => {
    // the registers' heights: in a spread read in rows, a register and its fellow across the gutter share a height
    const heights = sp.pages.map((p, pi) => {
      const ref = sp.flow === "rows" ? sp.pages[0] : p;
      const hs = p.registers.map((r, i) => ref.registers[i]?.h ?? r.h ?? 1);
      const inner = PAGE_RECTS[pi].h - BORDER * 2, tot = hs.reduce((a, b) => a + b, 0);
      return hs.map((h) => (h / tot) * inner);
    });
    const boxes: RegisterBox[][] = sp.pages.map((p, pi) => {
      const pr = PAGE_RECTS[pi], marks = p.registers.some((r) => r.mark !== undefined);
      let y = pr.y + BORDER;
      return p.registers.map((r, ri) => {
        const inset = r.inset ?? 0, cut = sp.flow === "rows" ? (pi === 0 ? inset : 0) : inset / 2;
        const h = heights[pi][ri], x = pr.x + BORDER + (marks ? HEAD : 0) + cut, w = pr.w - BORDER * 2 - (marks ? HEAD : 0) - inset;
        const box: RegisterBox = { chapter: sp.chapter, spread: si, page: pi, reg: ri, mark: r.mark, apart: r.apart, up: sp.up, inset, rect: { x, y, w, h }, ground: sp.ground ?? GROUND, slots: [] };
        if (marks) box.head = { x: pr.x + BORDER, y, w: HEAD, h: h - box.ground };
        y += h;
        return box;
      });
    });
    // the reading order: page by page, or row by row across the gutter; a stack from the bottom row up
    const order: [number, number][] = [];
    const rows = Math.max(...sp.pages.map((p) => p.registers.length));
    // what stands apart from the sequence is read after it, wherever it is drawn
    const isApart = (ri: number) => sp.pages.some((p) => p.registers[ri]?.apart);
    const all = Array.from({ length: rows }, (_, i) => (sp.up ? rows - 1 - i : i));
    const rowSeq = [...all.filter((ri) => !isApart(ri)), ...all.filter(isApart).sort((a, b) => a - b)];
    if (sp.flow === "pages") sp.pages.forEach((p, pi) => rowSeq.forEach((ri) => { if (p.registers[ri]) order.push([pi, ri]); }));
    else for (const ri of rowSeq) sp.pages.forEach((p, pi) => { if (p.registers[ri]) order.push([pi, ri]); });
    for (const [pi, ri] of order) {
      const box = boxes[pi][ri], here = sp.pages[pi].registers[ri].slots.filter((d) => !d.dormant || woken.has(d.id));
      const ws = here.map((s) => s.w ?? 1), tot = ws.reduce((a, b) => a + b, 0);
      const free = box.rect.w - DIVIDE * (here.length - 1);
      let x = box.rect.x;
      const r = { slots: here };
      r.slots.forEach((d, col) => {
        const w = (ws[col] / tot) * free;
        const slot: Slot = { id: d.id, chapter: sp.chapter, spread: si, order: count[sp.chapter]++, seq: seq++, page: pi, reg: ri, col, cols: r.slots.length,
          rect: { x, y: box.rect.y, w, h: box.rect.h - box.ground } };
        slots.push(slot); box.slots.push(slot);
        x += w + DIVIDE;
      });
      registers.push(box);
    }
  });
  return { slots, registers };
}

export let SLOTS: readonly Slot[] = [];
export let REGISTERS: readonly RegisterBox[] = [];
export let SLOT_BY_ID = new Map<string, Slot>();
export let ALL_IDS: readonly string[] = [];
/** Every id the layout knows, dormant ones included: what fill() will record. */
export let KNOWN = new Set<string>();
/** The dormant ids, whether woken or not. */
export let DORMANT: readonly string[] = [];
let wokenKey = "";
/** Lay the spreads out (again): for a layout given here, or one a test or tool substitutes. */
export function layout(spreads: SpreadDef[] = SPREADS) {
  SPREADS = spreads;
  const defs = SPREADS.flatMap((sp) => sp.pages.flatMap((p) => p.registers.flatMap((r) => r.slots)));
  KNOWN = new Set(defs.map((d) => d.id));
  DORMANT = defs.filter((d) => d.dormant).map((d) => d.id);
  const woken = new Set(DORMANT.filter(woke));
  wokenKey = [...woken].join(",");
  const p = place(woken);
  SLOTS = p.slots; REGISTERS = p.registers;
  SLOT_BY_ID = new Map(SLOTS.map((s) => [s.id, s]));
  ALL_IDS = SLOTS.map((s) => s.id);
  const dup = defs.map((d) => d.id).filter((id, i, a) => a.indexOf(id) !== i);
  if (dup.length) console.warn("journal: slot ids used twice:", dup);
}
/** Lay out again if a dormant rule has been seen since the last time (cheap when nothing has changed). */
export function refresh() {
  if (DORMANT.filter(woke).join(",") !== wokenKey) layout();
}
export const slotsOn = (spread: number) => SLOTS.filter((s) => s.spread === spread);
export const registersOn = (spread: number) => REGISTERS.filter((r) => r.spread === spread);
/** The first spread of each chapter, for the tabs. */
export const chapterStart = (ch: Chapter) => SPREADS.findIndex((s) => s.chapter === ch);

// ------------------------------------------------------------------------------------------------- filled or bare
/** ?journal=all | none | half | <n> (the first n of each chapter) | id,id,... shows the murals so, whatever the save says. */
type Override = { all: true } | { none: true } | { ids: Set<string> } | { half: true } | { first: number } | null;
let override: Override | undefined;
function devOverride(): Override {
  if (override !== undefined) return override;
  override = null;
  try {
    const q = typeof location !== "undefined" ? new URLSearchParams(location.search).get("journal") : null;
    if (q === "all") override = { all: true };
    else if (q === "none") override = { none: true };
    else if (q === "half") override = { half: true };
    else if (q && /^\d+$/.test(q)) override = { first: +q };
    else if (q) override = { ids: new Set(q.split(",")) };
  } catch { /* no address bar: no override */ }
  return override;
}
/** Show all: the whole wall painted, whatever the save has seen; null when off. Not saved. */
let debugSet: Set<string> | null = null;
export const debugOn = () => !!debugSet;
/** Debug on shows the whole wall painted (every rule a room shows; the dormant ones stay hidden). */
export function setDebug(on: boolean) { debugSet = on ? new Set(ALL_IDS.filter((id) => !DORMANT.includes(id))) : null; }


/** The panels the rooms cleared in this save show along their shortest solutions (tools/journal-rooms.ts). */
let roomsKey = "", fromRooms = new Set<string>();
function cleared(): Set<string> {
  const ids = Object.keys(save.solved), key = ids.join(",");
  if (key !== roomsKey) { roomsKey = key; fromRooms = new Set(ids.flatMap((id) => ROOM_RULES[id] ?? [])); }
  return fromRooms;
}

/** Has the player seen this rule happen (or cleared a room that shows it)? */
export function isFilled(id: string): boolean {
  if (debugSet) return debugSet.has(id);
  const o = devOverride();
  if (o) {
    if ("all" in o) return true;
    if ("none" in o) return false;
    if ("ids" in o) return o.ids.has(id);
    const s = SLOT_BY_ID.get(id);
    if (!s) return false;
    return "half" in o ? s.seq % 3 !== 1 && (s.seq * 7) % 5 < 3 : s.order < o.first;
  }
  return save.order.includes(id) || cleared().has(id);
}
/** Has a dormant rule been seen (in play, or named in ?journal=id,...: "all" leaves the dormant ones out)? */
function woke(id: string): boolean {
  const o = devOverride();
  return o ? "ids" in o && o.ids.has(id) : save.order.includes(id) || cleared().has(id);
}
/** Is there a dev override in force (so the save's own record is not what is shown)? */
export const overridden = () => !!debugSet || !!devOverride();

/** Record newly seen rules in the save. Returns the ones that were new. */
export function fill(ids: readonly string[]): string[] {
  const fresh = ids.filter((id) => KNOWN.has(id) && !save.order.includes(id));
  if (fresh.length) { save.order.push(...fresh); refresh(); }
  return fresh;
}

layout();
