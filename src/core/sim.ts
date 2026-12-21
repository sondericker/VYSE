// The simulation core: grid, light, law and turns. Pure and deterministic; no rendering here.
import { Color, Kind, MATERIAL_KINDS, NOUN_OF, P, PROPS, SOLID_KINDS, TALL_KINDS, reverseWord, wordColor } from "./words";

export type Dir = 0 | 1 | 2 | 3; // east, south, west, north
export const DX = [1, 0, -1, 0];
export const DY = [0, 1, 0, -1];
export type Input = Dir | "wait";

export const VOID = 0, FLOOR = 1, WALL = 2;

export interface Ent {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  dir: Dir;
  word?: string;          // glyph: the word cut through it; portal: the name it shares with its twin
  color?: Color;          // lamp
  shape?: "/" | "\\";     // mirror
  dead?: boolean;
  props: number;          // every property in force on it now
  lit: number;            // the part of props that comes from light on its tile
  neg: number;            // properties negated on it by white light
  closed?: boolean;       // gate: down across the way (no plate is held, and nothing stands in it)
  burning?: boolean;      // brazier: kindled by heat; from then on it shines like a lamp and is HOT
}

/** One tile of one beam, for the law and for drawing. din/dout -1 = starts / ends in this tile. */
export interface Seg {
  x: number; y: number;
  din: number; dout: number;
  color: Color;
  text: string;           // "" = plain light
  word: string | null;    // the real word it carries, null when plain or garbled
}

export interface Rule { noun: string; prop: string }

export interface State {
  w: number; h: number;
  tiles: Uint8Array;
  ents: Ent[];
  carved: Rule[];
  turn: number;
  won: boolean;
  segs: Seg[];
  flicker: boolean;
}

export type Event =
  | { t: "move"; id: number; fx: number; fy: number; tx: number; ty: number; pushed: boolean; warp?: boolean }
  | { t: "bump"; id: number; dir: Dir }
  | { t: "turn"; id: number }
  | { t: "die"; id: number; x: number; y: number; cause: "sink" | "evil" | "melt" | "burn" | "quench" }
  | { t: "change"; id: number; x: number; y: number; from: Kind; to: Kind }
  | { t: "win"; x: number; y: number };

const idx = (s: State, x: number, y: number) => y * s.w + x;
export const tileAt = (s: State, x: number, y: number) =>
  x < 0 || y < 0 || x >= s.w || y >= s.h ? VOID : s.tiles[idx(s, x, y)];

export function entsAt(s: State, x: number, y: number): Ent[] {
  const out: Ent[] = [];
  for (const e of s.ents) if (!e.dead && e.x === x && e.y === y) out.push(e);
  return out;
}

export const has = (e: Ent, p: number) => (e.props & p) !== 0;

/** The star-well on a tile, if any. */
function wellAt(s: State, x: number, y: number): Ent | undefined {
  for (const e of s.ents) if (!e.dead && e.kind === "well" && e.x === x && e.y === y) return e;
  return undefined;
}
/** A well's twin: the other well with the same name. */
export function wellTwin(s: State, w: Ent): Ent | undefined {
  return s.ents.find((o) => !o.dead && o.kind === "well" && o !== w && o.word === w.word);
}

/**
 * Where a step from (x, y) in direction dir lands. A step into a star-well comes out of its twin and
 * lands on the tile beyond it, still going the same way: nothing ever stands on a well. A well with
 * no twin cannot be entered (null). With no wells in the room this is just the next tile.
 * (A portal is different: what comes onto a portal stands on its twin.)
 */
export function landing(s: State, x: number, y: number, dir: Dir): { x: number; y: number } | null {
  let nx = x + DX[dir], ny = y + DY[dir];
  for (let k = 0; k < 4; k++) {
    const w = wellAt(s, nx, ny);
    if (!w) return { x: nx, y: ny };
    const q = wellTwin(s, w);
    if (!q) return null;
    nx = q.x + DX[dir]; ny = q.y + DY[dir];
  }
  return null;
}

/**
 * What a material is by nature: properties it has with no rule at all. They count like carved
 * rules (light can add to them, white light can take them away).
 */
export function natureOf(e: Ent): number {
  switch (e.kind) {
    case "ice": return P.PUSH;
    case "wood": return P.PUSH;
    case "coal": return P.PUSH | P.HOT;
    case "brazier": return e.burning ? P.HOT : 0;
    default: return 0;
  }
}
const shut = (e: Ent) => has(e, P.SHUT) && !has(e, P.OPEN);

/** Does this object stop a beam (and get lit) instead of letting it pass over? */
export function isTall(e: Ent): boolean {
  if (has(e, P.CLEAR) || has(e, P.LOW)) return false;
  return TALL_KINDS.has(e.kind) || shut(e) || has(e, P.TALL) || (e.kind === "gate" && !!e.closed);
}
export function isPush(e: Ent): boolean {
  return (e.kind === "glyph" || has(e, P.PUSH)) && !has(e, P.TON);
}
export function isSolid(e: Ent): boolean {
  return SOLID_KINDS.has(e.kind) || e.kind === "glyph" || has(e, P.STOP) || has(e, P.TON) || shut(e) || (e.kind === "gate" && !!e.closed);
}

// ---------------------------------------------------------------- light

function castLight(s: State): Seg[] {
  const segs: Seg[] = [];
  const n = s.w * s.h;
  const tall = new Uint8Array(n);
  const glyphs: (Ent | undefined)[] = new Array(n);
  const mirrors: (Ent | undefined)[] = new Array(n);
  const crystals = new Uint8Array(n);
  const portals: (Ent | undefined)[] = new Array(n);
  const wells: (Ent | undefined)[] = new Array(n);
  for (const e of s.ents) {
    if (e.dead) continue;
    const i = idx(s, e.x, e.y);
    if (e.kind === "portal") portals[i] = e;
    if (e.kind === "well") wells[i] = e;
    if (e.kind === "glyph") glyphs[i] = e;
    else if (e.kind === "mirror") mirrors[i] = e;
    else if (e.kind === "crystal") crystals[i] = 1;
    if (isTall(e)) tall[i] = 1;
  }
  for (const lamp of s.ents) {
    if (lamp.dead || !(lamp.kind === "lamp" || (lamp.kind === "brazier" && lamp.burning))) continue;
    segs.push({ x: lamp.x, y: lamp.y, din: -1, dout: lamp.dir, color: lamp.color!, text: "", word: null });
    const seen = new Set<number>();
    // a crystal sends a copy of the beam out of each side, so one lamp can make several rays
    const rays: { x: number; y: number; dir: number; color: Color; text: string }[] = [{ x: lamp.x, y: lamp.y, dir: lamp.dir, color: lamp.color!, text: "" }];
    while (rays.length) {
    const ray = rays.pop()!;
    let { x, y, dir, color, text } = ray;
    for (;;) {
      x += DX[dir]; y += DY[dir];
      const t = tileAt(s, x, y);
      if (t !== FLOOR) break;
      const i = idx(s, x, y);
      const key = i * 4 + dir;
      if (seen.has(key)) break;
      seen.add(key);
      const wl = wells[i];
      if (wl) {
        // a beam that falls into a star-well comes out of its twin, going the same way, word and all
        const word = wordColor(text) ? text : null;
        segs.push({ x, y, din: dir, dout: -1, color, text, word });
        const q = wellTwin(s, wl);
        if (!q) break;
        x = q.x; y = q.y;
        const pk = idx(s, x, y) * 4 + dir;
        if (seen.has(pk)) break;
        seen.add(pk);
        segs.push({ x, y, din: -1, dout: dir, color, text, word: null });
        continue;
      }
      const m = mirrors[i];
      if (m) {
        // '/' sends east to north and south to west; '\' sends east to south and north to west
        const out = m.shape === "/" ? [3, 2, 1, 0][dir] : [1, 0, 3, 2][dir];
        const inText = text, inColor = color;
        if (text) {
          text = reverseWord(text);
          const c = wordColor(text);
          if (c) color = c;
        }
        segs.push({ x, y, din: dir, dout: -1, color: inColor, text: inText, word: wordColor(inText) ? inText : null });
        segs.push({ x, y, din: -1, dout: out, color, text, word: null });
        dir = out;
        continue;
      }
      const g = glyphs[i];
      if (g && g.word && wordColor(g.word) === color) text = g.word;
      const word = wordColor(text) ? text : null;
      if (tall[i]) {
        segs.push({ x, y, din: dir, dout: -1, color, text, word });
        break;
      }
      const p = portals[i];
      const q = p && twin(s, p);
      if (q) {
        // the beam goes into the ring and comes out of its twin, the same way, with the same word
        segs.push({ x, y, din: dir, dout: -1, color, text, word });
        x = q.x; y = q.y;
        const j = idx(s, x, y);
        if (tall[j] || seen.has(j * 4 + dir)) { segs.push({ x, y, din: -1, dout: -1, color, text, word }); break; }
        seen.add(j * 4 + dir);
        segs.push({ x, y, din: -1, dout: dir, color, text, word });
        continue;
      }
      segs.push({ x, y, din: dir, dout: dir, color, text, word });
      if (crystals[i]) {
        for (const side of [(dir + 1) % 4, (dir + 3) % 4]) {
          segs.push({ x, y, din: -1, dout: side, color, text, word: null });
          rays.push({ x, y, dir: side, color, text });
        }
      }
    }
    }
  }
  return segs;
}

// ---------------------------------------------------------------- law

function carvedMask(s: State): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of s.carved) m.set(r.noun, (m.get(r.noun) ?? 0) | P[r.prop as keyof typeof P]);
  return m;
}

/** Gather the law tile by tile and write props / lit / neg on every object. Returns a signature. */
function applyLaw(s: State, segs: Seg[], carved: Map<string, number>): string {
  const nouns = new Map<number, Set<string>>();
  const props = new Map<number, number>();
  const nots = new Set<number>();
  for (const g of segs) {
    if (!g.word || g.din < 0 && g.dout >= 0 && false) continue;
    const i = idx(s, g.x, g.y);
    if (g.color === "red") {
      let set = nouns.get(i);
      if (!set) nouns.set(i, (set = new Set()));
      set.add(g.word);
    } else if (g.color === "blue") {
      props.set(i, (props.get(i) ?? 0) | (P[g.word as keyof typeof P] ?? 0));
    } else if (g.color === "green" && g.word === "NOT") nots.add(i);
  }
  let sig = "";
  for (const e of s.ents) {
    if (e.dead) continue;
    const noun = NOUN_OF[e.kind];
    const i = idx(s, e.x, e.y);
    let lit = 0, neg = 0;
    if (nouns.get(i)?.has(noun)) {
      const m = props.get(i) ?? 0;
      if (nots.has(i)) neg = m; else lit = m;
    }
    e.lit = lit;
    e.neg = neg;
    e.props = ((carved.get(noun) ?? 0) | natureOf(e) | lit) & ~neg;
    sig += e.props.toString(36) + ",";
  }
  return sig;
}

/** Steps 3 and 4 of a turn: cast the light, read the law, repeat until it settles. */
export function solveLight(s: State): void {
  const carved = carvedMask(s);
  const seen: string[] = [];
  s.flicker = false;
  // gates: up while every plate has something resting on it; a gate never comes down on what stands in it
  const plates = s.ents.filter((e) => !e.dead && e.kind === "plate");
  const weighs = (o: Ent) => !o.dead && o.kind !== "plate" && o.kind !== "gate" && o.kind !== "water" && o.kind !== "sand" && o.kind !== "steam" && o.kind !== "floe";
  const held = plates.length > 0 && plates.every((p) => s.ents.some((o) => o.x === p.x && o.y === p.y && weighs(o)));
  for (const e of s.ents) if (e.kind === "gate") e.closed = !held && !s.ents.some((o) => o !== e && o.x === e.x && o.y === e.y && weighs(o));
  for (let pass = 0; pass < 8; pass++) {
    s.segs = castLight(s);
    const sig = applyLaw(s, s.segs, carved);
    const at = seen.indexOf(sig);
    if (at === seen.length - 1 && at >= 0) return; // settled
    if (at >= 0) {
      // a paradox: the light alternates. It becomes a clock: one more pass on odd turns.
      s.flicker = true;
      if ((s.turn & 1) === 1) {
        s.segs = castLight(s);
        applyLaw(s, s.segs, carved);
      }
      return;
    }
    seen.push(sig);
  }
}

// ---------------------------------------------------------------- moving

function canMove(s: State, e: Ent, dir: Dir, depth = 0): boolean {
  if (depth > 40) return false;
  const to = landing(s, e.x, e.y, dir);
  if (!to) return false;
  const nx = to.x, ny = to.y;
  if (tileAt(s, nx, ny) !== FLOOR) return false;
  for (const o of entsAt(s, nx, ny)) {
    if (isPush(o)) { if (!canMove(s, o, dir, depth + 1)) return false; }
    else if (isSolid(o)) {
      if (has(e, P.EVIL) && has(o, P.YOU)) continue; // the guardian walks over you
      return false;
    }
  }
  return true;
}

function doMove(s: State, e: Ent, dir: Dir, ev: Event[], pushed: boolean, moved?: Map<Ent, Dir>): void {
  const to = landing(s, e.x, e.y, dir)!;
  const nx = to.x, ny = to.y;
  for (const o of entsAt(s, nx, ny)) if (isPush(o)) doMove(s, o, dir, ev, true, moved);
  ev.push({ t: "move", id: e.id, fx: e.x, fy: e.y, tx: nx, ty: ny, pushed });
  e.x = nx; e.y = ny;
  if (!pushed) e.dir = dir;
  moved?.set(e, dir);
}

// ---------------------------------------------------------------- materials

/** A portal's twin: the other ring with the same name. */
function twin(s: State, p: Ent): Ent | undefined {
  return s.ents.find((o) => !o.dead && o.kind === "portal" && o !== p && o.word === p.word);
}

/** A thing that has just come onto a portal steps out of its twin, if the twin is clear. */
function warp(s: State, e: Ent, ev: Event[]): boolean {
  if (e.kind === "portal") return false;
  const p = entsAt(s, e.x, e.y).find((o) => o.kind === "portal");
  const q = p && twin(s, p);
  if (!q || entsAt(s, q.x, q.y).some((o) => o !== e && (isSolid(o) || isPush(o)))) return false;
  ev.push({ t: "move", id: e.id, fx: e.x, fy: e.y, tx: q.x, ty: q.y, pushed: true, warp: true });
  e.x = q.x; e.y = q.y;
  return true;
}

const near = (a: Ent, b: Ent) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1;

function change(e: Ent, to: Kind, ev: Event[]) {
  ev.push({ t: "change", id: e.id, x: e.x, y: e.y, from: e.kind, to });
  e.kind = to;
}

/**
 * Sliding. Ice that has been moved keeps going; so does anything that moves while it stands on a
 * floe. A slider stops before a wall or anything solid or pushable (it never pushes), on sand, in
 * water (ice freezes the water into a floe and is used up), and, if it is not ice, the moment it
 * stands on anything but a floe.
 */
function slide(s: State, e: Ent, dir: Dir, ev: Event[]): void {
  for (let n = 0; n < 64; n++) {
    if (e.dead) return;
    const under = entsAt(s, e.x, e.y);
    const water = under.find((o) => o.kind === "water");
    if (e.kind === "ice" && water) {
      change(water, "floe", ev);
      kill(e, "melt", ev);
      return;
    }
    if (water || under.some((o) => o.kind === "sand")) return;
    if (e.kind !== "ice" && !under.some((o) => o.kind === "floe")) return;
    const to = landing(s, e.x, e.y, dir);
    if (!to) return;
    const nx = to.x, ny = to.y;
    if (tileAt(s, nx, ny) !== FLOOR) return;
    if (entsAt(s, nx, ny).some((o) => isSolid(o) || isPush(o))) return;
    ev.push({ t: "move", id: e.id, fx: e.x, fy: e.y, tx: nx, ty: ny, pushed: true });
    e.x = nx; e.y = ny;
    warp(s, e, ev);
  }
}

/**
 * Heat. Everything HOT warms its own tile and the four beside it; killing (fire) light warms the
 * tiles it lights. Warmth melts ice and floes into water, turns wood to coal and kindles braziers.
 * Water boils into steam only when a HOT thing stands in it; a coal that boils water goes out.
 * Repeats until nothing more changes, so fire runs along a line of wood in one turn.
 */
function heat(s: State, ev: Event[]): boolean {
  let any = false;
  for (let pass = 0; pass < 16; pass++) {
    const hot = s.ents.filter((e) => !e.dead && has(e, P.HOT));
    const fire = new Set<number>();
    for (const g of s.segs) if (g.color === "fire" && !(g.din < 0 && g.dout >= 0)) fire.add(idx(s, g.x, g.y));
    if (!hot.length && !fire.size) break;
    const warm = (o: Ent) => fire.has(idx(s, o.x, o.y)) || hot.some((h) => near(h, o));
    const todo: (() => void)[] = [];
    for (const o of s.ents) {
      if (o.dead) continue;
      if ((o.kind === "ice" || o.kind === "floe") && warm(o)) todo.push(() => change(o, "water", ev));
      else if (o.kind === "wood" && warm(o)) todo.push(() => change(o, "coal", ev));
      else if (o.kind === "brazier" && !o.burning && warm(o)) todo.push(() => { o.burning = true; ev.push({ t: "change", id: o.id, x: o.x, y: o.y, from: "brazier", to: "brazier" }); });
      else if (o.kind === "water") {
        const h = hot.find((h) => h !== o && h.x === o.x && h.y === o.y);
        if (h) todo.push(() => { change(o, "steam", ev); if (h.kind === "coal") kill(h, "quench", ev); });
      }
    }
    if (!todo.length) break;
    for (const f of todo) f();
    any = true;
    solveLight(s);
  }
  return any;
}

function kill(e: Ent, cause: "sink" | "evil" | "melt" | "burn" | "quench", ev: Event[]) {
  if (e.dead) return;
  e.dead = true;
  ev.push({ t: "die", id: e.id, x: e.x, y: e.y, cause });
}

/** One whole turn. Mutates the state and returns what happened, for sound and animation. */
export function step(s: State, input: Input): Event[] {
  const ev: Event[] = [];
  if (s.won) return ev;
  s.turn++;

  const moved = new Map<Ent, Dir>();

  // 1. Act: everything that is YOU tries to move; the ones in front go first
  if (input !== "wait") {
    const dir = input;
    const yous = s.ents.filter((e) => !e.dead && has(e, P.YOU));
    yous.sort((a, b) => (b.x - a.x) * DX[dir] + (b.y - a.y) * DY[dir]);
    for (const e of yous) {
      if (e.dead) continue;
      e.dir = dir;
      const to = landing(s, e.x, e.y, dir);
      const ahead = to ? entsAt(s, to.x, to.y) : [];
      if (ahead.some((o) => has(o, P.EVIL) && isSolid(o) && !isPush(o))) { kill(e, "evil", ev); continue; }
      // bare hands do not touch a HOT thing: it can only be pushed by pushing something into it
      if (ahead.some((o) => isPush(o) && has(o, P.HOT))) { ev.push({ t: "bump", id: e.id, dir }); continue; }
      if (canMove(s, e, dir)) doMove(s, e, dir, ev, false, moved);
      else ev.push({ t: "bump", id: e.id, dir });
    }
  }

  // 2. World moves: living things step forward and turn around at an obstacle
  for (const e of s.ents) {
    if (e.dead || !has(e, P.LIVE) || has(e, P.YOU)) continue;
    if (!canMove(s, e, e.dir)) {
      e.dir = ((e.dir + 2) % 4) as Dir;
      ev.push({ t: "turn", id: e.id });
    }
    if (canMove(s, e, e.dir)) doMove(s, e, e.dir, ev, false, moved);
  }

  // 2b. Sliding: moved ice, and anything moved on a floe, keeps going (front ones first)
  for (const [e, dir] of moved) { warp(s, e, ev); slide(s, e, dir, ev); }

  // 3 + 4. Light and law
  solveLight(s);

  // 4b. Heat: melting, freezing back to water, burning, kindling, boiling
  heat(s, ev);

  // 5. Effects
  let again = false;
  // killing light burns anything VYSE that stands up in it; like all light it passes over low things
  for (const g of s.segs) {
    if (g.color !== "fire" || (g.din < 0 && g.dout >= 0)) continue;
    for (const e of entsAt(s, g.x, g.y)) if (has(e, P.YOU) && isTall(e)) { kill(e, "burn", ev); again = true; }
  }
  for (const a of s.ents) {
    if (a.dead) continue;
    for (const b of s.ents) {
      if (b.dead || a === b || a.x !== b.x || a.y !== b.y) continue;
      if (has(a, P.SINK) && has(a, P.FLOAT) === has(b, P.FLOAT)) { kill(a, "sink", ev); kill(b, "sink", ev); again = true; break; }
      if (has(a, P.EVIL) && has(b, P.YOU)) { kill(b, "evil", ev); again = true; }
      if (has(a, P.HOT) && has(b, P.MELT)) { kill(b, "melt", ev); again = true; }
    }
  }
  if (again) solveLight(s);

  // 6. Judgment
  for (const a of s.ents) {
    if (a.dead || !has(a, P.YOU)) continue;
    if (has(a, P.WIN) || entsAt(s, a.x, a.y).some((b) => b !== a && has(b, P.WIN))) {
      s.won = true;
      ev.push({ t: "win", x: a.x, y: a.y });
      break;
    }
  }
  return ev;
}

// ---------------------------------------------------------------- states

export function cloneState(s: State): State {
  return { ...s, ents: s.ents.map((e) => ({ ...e })), segs: s.segs };
}

const MAT_CODE: Partial<Record<Kind, string>> = { water: "w", ice: "i", coal: "c", wood: "d", steam: "s", floe: "f", brazier: "b" };

/** Everything that tells two positions apart, for the solver and the dead-end check. */
export function stateKey(s: State): string {
  let k = s.flicker ? String(s.turn & 1) : "";
  for (const e of s.ents) {
    k += e.dead ? "x" : String.fromCharCode(48 + e.x, 48 + e.y) + e.dir;
    if (!e.dead && MATERIAL_KINDS.has(e.kind)) k += MAT_CODE[e.kind] + (e.burning ? "!" : "");
  }
  return k;
}

export const anyYou = (s: State) => s.ents.some((e) => !e.dead && has(e, P.YOU));

/** Rules in force by light right now, as "NOUN IS PROP" / "NOUN IS NOT PROP" with the object's tile. */
export function litRules(s: State): { x: number; y: number; id: number; text: string; neg: boolean }[] {
  const out = [];
  for (const e of s.ents) {
    if (e.dead) continue;
    for (let i = 0; i < PROPS.length; i++) {
      const bit = 1 << i;
      if (e.lit & bit) out.push({ x: e.x, y: e.y, id: e.id, text: `${NOUN_OF[e.kind]} IS ${PROPS[i]}`, neg: false });
      if (e.neg & bit) out.push({ x: e.x, y: e.y, id: e.id, text: `${NOUN_OF[e.kind]} IS NOT ${PROPS[i]}`, neg: true });
    }
  }
  return out;
}
