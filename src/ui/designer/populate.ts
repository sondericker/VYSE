// The puzzle designer's "Populate": fills an empty room with a simple puzzle for a chosen floor, dressed to look good.
// It does not try to be a brilliant room, only one that can be finished. A room is made backwards, from its answer:
// halls and what bars the way between them, then the sentence (or the weight on a plate) that opens each, set out as it
// must stand, and then its loose pieces pulled away along lanes they can be pushed back down. Stone and ornament go in
// last, in mirrored pairs, off the lanes. Then the game's own engine has to find a way through, or the room is thrown
// away and another is made. Nothing here is copied from a built room. No drawing: it runs in populate.worker.ts.
import { hexDist, stepX, stepY } from "../../core/hex";
import { buildState, trimMap } from "../../core/level";
import { Input, State, clone, has, stateKey, step } from "../../core/sim";
import { INPUTS } from "../../core/solver";
import { Color, Q, TAKES_SIGN } from "../../core/words";
import { Draft, Piece, emptyDraft, toDef } from "./model";

export interface PopulateAsk {
  w: number; h: number;
  /** 0 is Floor 1, 9 the Apex: which pieces and signs may be used, and how much there is to do. */
  level: number;
  /** 0..1: how much of the halls is left as open floor rather than filled with stone. */
  space: number;
  /** 0..1: how much stands on that floor. */
  density: number;
  seed: number;
  /** Stop looking after this many milliseconds (it goes on, with ever plainer rooms, until it has one that works). */
  budget?: number;
}
export interface Populated {
  draft: Draft;           // only its cells and carvings matter: the rest is an empty draft's
  moves: Input[];
  shortest: boolean;      // `moves` is known to be the shortest way
  tried: number;
}

type Cell = { x: number; y: number };
/** A sentence that must be said: subject noun, verb, sign or noun. */
interface Need { noun: string; color: Color; obj: string }
/** What bars the way (or the stair), and what lifts it. */
interface Lock { need?: Need; gate?: string; from: number; loose: { p: Piece; at: Cell; to: Cell }[] }
type Chamber = { x0: number; y0: number; x1: number; y1: number };
interface Plan { d: Draft; locks: Lock[]; doors: Cell[]; stair: Cell; owner: Int8Array }

const D6 = [0, 1, 2, 3, 4, 5];
const go = (c: Cell, d: number, n = 1): Cell => { let { x, y } = c; for (let i = 0; i < n; i++) { const nx = stepX(x, y, d); y = stepY(y, d); x = nx; } return { x, y }; };
const back = (d: number) => (d + 3) % 6;

function dice(seed: number) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = (k: number) => Math.floor(f() * k);
  const pick = <T,>(xs: readonly T[]): T => xs[n(xs.length)];
  const shuffle = <T,>(xs: readonly T[]): T[] => { const o = [...xs]; for (let i = o.length - 1; i > 0; i--) { const j = n(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  return { f, n, pick, shuffle, chance: (p: number) => f() < p };
}
type Dice = ReturnType<typeof dice>;

// ---------------------------------------------------------------- making a room

class Maker {
  readonly d: Draft;
  /** Which hall each hex belongs to, -1 for stone. */
  readonly owner: Int8Array;
  /** Hexes with something fixed or waiting on them, and hexes that must stay clear (beams, lanes, doorways). */
  private occ = new Set<number>();
  private keep = new Set<number>();
  private halls: Chamber[] = [];
  private locks: Lock[] = [];
  private doors: Cell[] = [];
  private stair: Cell = { x: 0, y: 0 };
  /** Nouns the puzzle speaks of: ornament keeps to others, so that no sentence sets the ornaments moving. */
  private spoken = new Set<string>();

  constructor(private ask: PopulateAsk, private r: Dice, private plain: number) {
    this.d = emptyDraft(ask.level, ask.w, ask.h);
    this.d.carved = ["VYSE IS I"];
    this.owner = new Int8Array(ask.w * ask.h).fill(-1);
  }
  private i(c: Cell) { return c.y * this.ask.w + c.x; }
  private inside(c: Cell) { return c.x >= 0 && c.y >= 0 && c.x < this.ask.w && c.y < this.ask.h; }
  private hall(c: Cell) { return this.inside(c) ? this.owner[this.i(c)] : -1; }
  private free(c: Cell, hall: number) { return this.hall(c) === hall && !this.occ.has(this.i(c)); }
  private clear(c: Cell, hall: number) { return this.free(c, hall) && !this.keep.has(this.i(c)); }
  private put(c: Cell, p: Piece) { this.d.cells[c.y][c.x].items.push(p); this.occ.add(this.i(c)); }
  private cellsOf(h: number): Cell[] { const o: Cell[] = []; for (let y = 0; y < this.ask.h; y++) for (let x = 0; x < this.ask.w; x++) if (this.owner[y * this.ask.w + x] === h) o.push({ x, y }); return o; }
  private carve(t: string) { if (!this.d.carved.includes(t)) this.d.carved.push(t); }

  make(): Plan | null {
    const { r } = this, L = this.ask.level;
    this.frame();
    // how many things stand in the way: more the higher the floor, fewer each time nothing has worked
    const want = Math.max(0, (L === 0 ? 1 : L < 6 ? 2 : r.chance(0.5) ? 3 : 2) - this.plain);
    const stairLock = want > 0 && (want === 3 || r.chance(L === 0 ? 0.5 : 0.35));
    const bars = this.split(want - (stairLock ? 1 : 0));
    // where he starts and where the stair is: far apart, the stair in the middle of its hall's far side
    const last = this.halls.length - 1;
    const end = this.cellsOf(last), door = this.doors[this.doors.length - 1];
    const far = (c: Cell) => (door ? hexDist(c.x, c.y, door.x, door.y) : c.x + (this.ask.h - c.y)) - this.offAxis(c, last) * 1.5;
    this.stair = end.filter((c) => this.clear(c, last)).sort((a, b) => far(b) - far(a))[0];
    if (!this.stair) return null;
    const stair: Piece = { kind: "stair", dir: 0 };
    this.put(this.stair, stair);
    if (!bars.every((b) => this.bar(b))) return null;
    if (stairLock || (!bars.length && want > 0)) {
      stair.chained = true;
      this.locks.push({ need: { noun: "STAIR", color: "red", obj: "OPEN" }, from: r.n(last + 1), loose: [] });
      this.spoken.add("STAIR");
    }
    for (const l of this.locks) if (l.need && !this.device(l)) return null;
    const start = r.shuffle(this.cellsOf(0).filter((c) => this.clear(c, 0)));
    const from = this.doors[0] ?? this.stair;
    start.sort((a, b) => hexDist(b.x, b.y, from.x, from.y) - hexDist(a.x, a.y, from.x, from.y));
    const me = start[r.n(Math.min(4, start.length))];
    if (!me) return null;
    this.put(me, { kind: "vyse", dir: 0 });
    for (const q of D6) this.keep.add(this.i(go(me, q)));
    this.stone();
    this.ornament();
    return { d: this.d, locks: this.locks, doors: this.doors, stair: this.stair, owner: this.owner };
  }

  /** The outer wall. Odd rows stand half a hex over, so they are one hex shorter: the room is the same on both sides. */
  private frame() {
    const { w, h } = this.ask;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const end = y & 1 ? w - 2 : w - 1, c = this.d.cells[y][x];
      c.items = [];
      c.tile = x > end ? "void" : x === 0 || x === end || y === 0 || y === h - 1 ? "wall" : "floor";
      if (c.tile === "floor") this.owner[y * w + x] = 0;
    }
    this.halls = [{ x0: 1, y0: 1, x1: w - 2, y1: h - 2 }];
  }

  /** Up to two walls (or rivers) across the room, making two or three halls in a row. Says what each is to be barred by. */
  private split(n: number): { hall: number; line: Cell[]; door: Cell; river: boolean }[] {
    const { r } = this, L = this.ask.level, out: { hall: number; line: Cell[]; door: Cell; river: boolean }[] = [];
    for (let k = 0; k < Math.min(n, 2); k++) {
      const h = this.halls[k], w = h.x1 - h.x0 + 1, t = h.y1 - h.y0 + 1;
      // the first wall crosses the long way; the second runs across what lies beyond it
      const down = k === 0 ? w >= t * 0.95 : t < w;
      const len = down ? w : t, across = down ? t : w;
      const river = L >= 3 && !out.some((o) => o.river) && len >= 8 && across <= 12 && r.chance(L === 3 ? 0.6 : 0.3);
      const thick = river ? 2 : 1, near = k === 0 ? Math.max(4, Math.round(len * (0.52 + r.f() * 0.12))) : Math.round((len - thick) / 2);
      if (len - near - thick < 2 || near < 2 || across < 2) break;
      const flip = r.chance(0.5), line: Cell[] = [];
      const at = (i: number, j: number): Cell => { const q = flip ? len - 1 - i : i; return down ? { x: h.x0 + q, y: h.y0 + j } : { x: h.x0 + j, y: h.y0 + q }; };
      for (let j = 0; j < across; j++) for (let i = near; i < len; i++) {
        const c = at(i, j);
        if (this.hall(c) !== k) continue;
        if (i < near + thick) { line.push(c); this.owner[this.i(c)] = -1; } else this.owner[this.i(c)] = k + 1;
      }
      const box = (a: number, b: number): Chamber => { const p = at(a, 0), q = at(b, across - 1); return { x0: Math.min(p.x, q.x), y0: Math.min(p.y, q.y), x1: Math.max(p.x, q.x), y1: Math.max(p.y, q.y) }; };
      this.halls[k] = box(0, near - 1); this.halls[k + 1] = box(near + thick, len - 1);
      const good = line.filter((c) => D6.some((q) => this.hall(go(c, q)) === k) && (thick > 1 || D6.some((q) => this.hall(go(c, q)) === k + 1)));
      if (!good.length) break;
      // the doorway stands in the middle; when a second wall is still to come, a third of the way along, clear of it
      const mid = { x: (h.x0 + h.x1) / 2, y: (h.y0 + h.y1) / 2 }, to = k === 0 && n > 1 ? r.pick([0.22, 0.78]) : 0.5;
      const want = down ? h.y0 + (h.y1 - h.y0) * to : h.x0 + (h.x1 - h.x0) * to;
      const off = (c: Cell) => Math.abs((down ? c.y : c.x) - (to === 0.5 ? (down ? mid.y : mid.x) : want));
      const door = good.sort((a, b) => off(a) - off(b))[0];
      out.push({ hall: k, line, door, river });
    }
    // a second wall may have run into the first doorway: then the halls are out of order, and the first wall is enough
    if (out.length === 2 && !D6.some((q) => this.hall(go(out[0].door, q)) === 1)) {
      const b = out.pop()!;
      for (const c of b.line) this.owner[this.i(c)] = 1;
      for (const c of this.cellsOf(2)) this.owner[this.i(c)] = 1;
      this.halls = [this.halls[0], { x0: Math.min(this.halls[1].x0, this.halls[2].x0), y0: Math.min(this.halls[1].y0, this.halls[2].y0), x1: Math.max(this.halls[1].x1, this.halls[2].x1), y1: Math.max(this.halls[1].y1, this.halls[2].y1) }];
    }
    for (const o of out) {
      for (const c of o.line) {
        const cell = this.d.cells[c.y][c.x];
        if (o.river) { cell.items.push({ kind: "water", dir: 0 }); this.occ.add(this.i(c)); } else if (c !== o.door) cell.tile = "wall";
      }
      this.doors.push(o.door);
      if (!o.river) for (const q of D6) { const c = go(o.door, q); this.keep.add(this.i(c)); if (this.hall(c) >= 0) this.keep.add(this.i(go(c, q))); }
    }
    return out;
  }

  /** What bars one doorway, from what the floor knows. */
  private bar(b: { hall: number; door: Cell; river: boolean }): boolean {
    const { r } = this, L = this.ask.level;
    const lock: Lock = { from: b.hall, loose: [] };
    const need = (noun: string, color: Color, obj: string) => { lock.need = { noun, color, obj }; this.spoken.add(noun); };
    if (b.river) {
      this.carve("WATER IS DEVOURS");
      this.spoken.add("WATER");
      if (L >= 3 && r.chance(0.5)) need("WATER", "green", "DEVOURS"); else need("VYSE", "red", "FLOAT");
      this.locks.push(lock);
      return true;
    }
    const at = this.d.cells[b.door.y][b.door.x].items;
    const block = (color: Color, obj: string, kinds: string[]) => {
      const left = kinds.filter((k) => !this.spoken.has(k.toUpperCase()));
      if (!left.length) return false;
      const kind = r.pick(left);
      at.push({ kind, dir: kind !== "rock" && b.door.x > this.ask.w / 2 ? 3 : 0 });
      need(kind.toUpperCase(), color, obj);
      return true;
    };
    const stones = L === 0 ? ["rock"] : L < 6 ? ["rock", "statue"] : ["rock", "statue", "sleeper"];
    const ways: [number, () => boolean][] = [
      [L < 2 ? 3 : 1, () => block("red", "PUSH", stones)],
      [L >= 1 ? 2 : 0, () => this.weight(lock, b, at)],
      [L >= 2 ? (L === 2 ? 3 : 1) : 0, () => {
        if (this.spoken.has("DOOR")) return false;
        at.push({ kind: "door", dir: 0 }); this.carve("DOOR IS CLOSED"); need("DOOR", "green", "CLOSED"); return true;
      }],
      [L >= 2 ? 1 : 0, () => block("green", "STOP", stones)],
      [L >= 4 ? 1.5 : 0, () => block("blue", "WOOD", ["rock", "statue"])],
      [L >= 6 ? 1.5 : 0, () => block("yellow", "PUSH", stones)],
      [L >= 8 ? 3 : 0, () => { if (!block("white", "PUSH", ["statue"])) return false; this.carve("STATUE IS NOT PUSH"); return true; }],
    ];
    for (let k = 0; k < 6; k++) {
      let t = r.f() * ways.reduce((n, [q]) => n + q, 0);
      const way = ways.find(([q]) => (t -= q) < 0) ?? ways[0];
      if (way[1]()) { this.locks.push(lock); return true; }
    }
    return false;
  }

  /** A gate, its plate, and something to push onto the plate. */
  private weight(lock: Lock, b: { hall: number; door: Cell }, at: Piece[]): boolean {
    const { r } = this, L = this.ask.level;
    const kinds = ["rock", "scarab", ...(L >= 3 ? ["wood", "wood"] : [])].filter((k) => !this.spoken.has(k.toUpperCase()));
    if (!kinds.length) return false;
    const kind = r.pick(kinds), name = "AB"[this.locks.filter((l) => l.gate).length], hall = b.hall;
    for (const to of r.shuffle(this.cellsOf(hall)).slice(0, 60)) {
      if (!this.clear(to, hall)) continue;
      const lane = this.pull(to, hall, L >= 2 ? 2 : 1);
      if (!lane) continue;
      this.d.cells[to.y][to.x].items.push({ kind: "plate", dir: 0, word: name });
      this.keep.add(this.i(to));
      const p: Piece = { kind, dir: 0 };
      this.put(lane, p);
      lock.loose.push({ p, at: lane, to });
      if (kind !== "wood") this.carve(`${kind.toUpperCase()} IS PUSH`);
      this.spoken.add(kind.toUpperCase());
      at.push({ kind: "gate", dir: 0, word: name });
      lock.gate = name;
      return true;
    }
    return false;
  }

  /** Pull a piece away from where it belongs, along one or two straight lanes it can be pushed back down: where it starts. */
  private pull(to: Cell, hall: number, legs: number): Cell | null {
    const { r } = this;
    for (let t = 0; t < 14; t++) {
      let at = to, was = -1;
      const lane: Cell[] = [];
      for (let k = 0; k < legs; k++) {
        const p = r.pick(D6.filter((q) => q !== was && q !== back(was)));
        let n = 1 + r.n(3);
        while (n > 0 && ![...Array(n + 1).keys()].every((j) => this.free(go(at, back(p), j + 1), hall))) n--;
        if (!n) continue;
        for (let j = 1; j <= n + 1; j++) lane.push(go(at, back(p), j));
        at = go(at, back(p), n); was = p;
      }
      if (was < 0 || !this.clear(at, hall) || (at.x === to.x && at.y === to.y)) continue;
      for (const c of lane) this.keep.add(this.i(c));
      return at;
    }
    return null;
  }

  /** A crystal and its words, set out so that the sentence is said, and then some of it pulled out of place. */
  private device(lock: Lock): boolean {
    const { r } = this, L = this.ask.level, need = lock.need!, hall = lock.from;
    const cells = this.cellsOf(hall);
    for (let t = 0; t < 400; t++) {
      const c = r.pick(cells), dir = r.n(6);
      if (!this.clear(c, hall)) continue;
      const mine: Cell[] = [], beam: Cell[] = [], glass: { c: Cell; p: Piece }[] = [];
      const taken = (q: Cell) => [c, ...mine, ...beam].some((m) => m.x === q.x && m.y === q.y);
      const ray = (d: number, bend: boolean): Cell | null => {
        let q = c;
        const run = (n: number) => { for (let k = 0; k < n; k++) { q = go(q, d); if (!this.clear(q, hall) || taken(q)) return false; beam.push(q); } return true; };
        if (!run(r.n(3))) return null;
        if (bend) {
          q = go(q, d);
          if (!this.clear(q, hall) || taken(q)) return null;
          const o = (d + r.pick([1, 2, 4, 5])) % 6;
          glass.push({ c: q, p: { kind: "mirror", dir: (d + o) % 6 } }); mine.push(q);
          d = o;
          if (!run(r.n(3))) return null;
        }
        q = go(q, d);
        if (!this.clear(q, hall) || taken(q)) return null;
        mine.push(q);
        return q;
      };
      const bent = L >= 2 && r.chance(L === 2 ? 0.75 : 0.3) ? r.pick([1, 2]) : 0;
      const obj = ray(dir, bent === 1);
      const subj = obj && ray(back(dir), bent === 2);
      if (!obj || !subj) continue;
      // a crystal that waits for a lamp: asleep, or clear and in want of a colour
      let lamp: { c: Cell; p: Piece } | null = null;
      const crystal: Piece = { kind: "crystal", dir, color: need.color, socket: true };
      const tinted = need.color === "red" || need.color === "green" || need.color === "blue";
      if (L >= 4 && r.chance(L === 4 ? 0.85 : 0.45)) {
        const q = r.pick(D6.filter((k) => k !== dir && k !== back(dir))), n = 1 + r.n(4), at = go(c, q, n);
        const way = [...Array(n - 1).keys()].map((k) => go(c, q, k + 1));
        if (!this.clear(at, hall) || taken(at) || way.some((k) => !this.clear(k, hall) || mine.some((m) => m.x === k.x && m.y === k.y))) continue;
        const colour = L >= 5 && tinted;
        if (colour) crystal.color = "clear"; else crystal.asleep = true;
        lamp = { c: at, p: { kind: "torch", dir: back(q), color: colour ? need.color : "white", socket: true } };
        beam.push(...way); mine.push(at);
      }
      const save = { occ: new Set(this.occ), keep: new Set(this.keep) };
      for (const q of [c, ...mine]) this.occ.add(this.i(q));
      for (const q of beam) this.keep.add(this.i(q));
      const parts = [
        { c: obj, p: { kind: "tablet", dir: 0, word: need.obj, socket: true } as Piece },
        { c: subj, p: { kind: "tablet", dir: 0, word: need.noun, socket: true } as Piece },
        ...(lamp ? [lamp] : []),
      ];
      const order = lamp && r.chance(0.5) ? [parts[2], ...r.shuffle(parts.slice(0, 2))] : r.shuffle(parts.slice(0, 2));
      // (two loose tablets could fill a river two hexes wide: one, there)
      const river = need.noun === "WATER" || need.obj === "FLOAT";
      const loose = order.slice(0, !river && L >= 1 && this.plain === 0 && r.chance(0.35 + L * 0.03) ? 2 : 1);
      const out: Lock["loose"] = [];
      for (const q of loose) {
        const at = this.pull(q.c, hall, L >= 1 && r.chance(0.55) ? 2 : 1);
        if (!at) break;
        this.occ.add(this.i(at));
        q.p.socket = undefined;
        out.push({ p: q.p, at, to: q.c });
      }
      if (out.length < loose.length) { this.occ = save.occ; this.keep = save.keep; continue; }
      if (loose.some((q) => q.p.kind === "torch")) { this.carve("TORCH IS PUSH"); this.spoken.add("TORCH"); }
      for (const q of loose) { this.occ.delete(this.i(q.c)); this.keep.add(this.i(q.c)); }
      this.put(c, crystal);
      for (const g of glass) this.put(g.c, g.p);
      for (const q of parts) this.put(out.find((o) => o.p === q.p)?.at ?? q.c, q.p);
      lock.loose = out;
      return true;
    }
    return false;
  }

  // -------------------------------------------------------------- how it looks

  /** Each hall is dressed the same on both sides of its own middle. The hex opposite, and how a facing turns over. */
  private twin(c: Cell, hall: number): Cell | null {
    const b = this.halls[hall], tall = b.y1 - b.y0 > b.x1 - b.x0 && (b.y0 + b.y1) % 2 === 0;
    // (the outer wall takes one hex off the right of each odd row: a hall against it is centred by its even rows)
    const q = tall ? { x: c.x, y: b.y0 + b.y1 - c.y } : { x: b.x0 + b.x1 - c.x - (c.y & 1), y: c.y };
    return this.hall(q) === hall ? q : null;
  }
  private turned(d: number, hall: number) { const b = this.halls[hall]; return b.y1 - b.y0 > b.x1 - b.x0 && (b.y0 + b.y1) % 2 === 0 ? (6 - d) % 6 : (9 - d) % 6; }
  /** How far a hex is from its hall's middle line. */
  private offAxis(c: Cell, hall: number) { const t = this.twin(c, hall); return t ? hexDist(c.x, c.y, t.x, t.y) / 2 : 3; }

  /** The hexes of a hall in mirrored pairs (or alone, on the middle line). */
  private pairs(hall: number): Cell[][] {
    const out: Cell[][] = [];
    for (const c of this.cellsOf(hall)) {
      const t = this.twin(c, hall);
      if (!t) continue;
      if (this.i(t) === this.i(c)) out.push([c]); else if (this.i(c) < this.i(t)) out.push([c, t]);
    }
    return out;
  }
  /** Is what is left of the hall still in one piece, once these hexes are filled? */
  private whole(hall: number, fill: Cell[]): boolean {
    const shut = new Set(fill.map((c) => this.i(c)));
    const open = this.cellsOf(hall).filter((c) => !shut.has(this.i(c)) && !this.solid(c));
    if (!open.length) return false;
    const seen = new Set([this.i(open[0])]), todo = [open[0]];
    while (todo.length) { const c = todo.pop()!; for (const q of D6) { const n = go(c, q); if (this.hall(n) !== hall || shut.has(this.i(n)) || seen.has(this.i(n)) || this.solid(n)) continue; seen.add(this.i(n)); todo.push(n); } }
    return seen.size === open.length;
  }
  /** Does something stand here for good? */
  private solid(c: Cell) {
    const cell = this.d.cells[c.y][c.x];
    return cell.tile !== "floor" || cell.items.some((p) => p.socket || ["mirror", "statue", "rock", "brazier", "sleeper", "water", "torch"].includes(p.kind) && !this.locks.some((l) => l.loose.some((o) => o.p === p)));
  }
  private walls(c: Cell) { return D6.filter((q) => { const n = go(c, q); return !this.inside(n) || this.d.cells[n.y][n.x].tile !== "floor"; }).length; }

  /** Stone: cut corners, rows of pillars, or thick walls, until the floor is as open as was asked. */
  private stone() {
    const { r } = this;
    this.halls.forEach((b, hall) => {
      const all = this.cellsOf(hall), style = r.pick(["corners", "pillars", "thick"]), ox = r.n(2), oy = r.n(2);
      let open = all.length;
      const goal = all.length * (0.3 + 0.7 * this.ask.space);
      const rate = (o: Cell[]) => {
        const c = o[0], ex = Math.min(c.x - b.x0, b.x1 - c.x), ey = Math.min(c.y - b.y0, b.y1 - c.y);
        const pillar = ex > 0 && ey > 0 && (ex + ox) % 3 === 1 && (ey + oy) % 2 === 1 ? -6 : 0;
        return (style === "corners" ? ex + ey : style === "pillars" ? pillar + Math.min(ex, ey) : Math.min(ex, ey) * 2) + r.f() * 0.8;
      };
      const list = this.pairs(hall).map((o) => ({ o, q: rate(o) })).sort((a, z) => a.q - z.q);
      for (const { o } of list) {
        if (open - o.length < goal) break;
        if (!o.every((c) => this.clear(c, hall)) || !this.whole(hall, o)) continue;
        for (const c of o) { this.d.cells[c.y][c.x].tile = "wall"; this.owner[this.i(c)] = -1; open--; }
      }
    });
  }

  /** Things to look at, in pairs: by the doorways first, then the corners and the walls, then out on the floor. */
  private ornament() {
    const { r } = this, L = this.ask.level;
    const nouns = ["ROCK", "STAIR", ...(L >= 1 ? ["SCARAB", "STATUE", "DOOR"] : []), ...(L >= 3 ? ["WATER", "WOOD"] : []), ...(L >= 4 ? ["TORCH"] : []), ...(L >= 5 ? ["ICE"] : [])].filter((n) => !this.spoken.has(n));
    const quiet = (k: string) => !this.spoken.has(k.toUpperCase());
    const kinds: { make: () => Piece; tile?: "grille"; low?: boolean; most?: number }[] = [];
    if (quiet("rock")) kinds.push({ make: () => ({ kind: "rock", dir: 0 }) });
    if (nouns.length) { const word = r.pick(nouns); kinds.push({ make: () => ({ kind: "tablet", dir: 0, word, socket: true }), most: 2 }); }
    if (L >= 1) {
      if (quiet("statue")) kinds.push({ make: () => ({ kind: "statue", dir: 1 }) }, { make: () => ({ kind: "statue", dir: 1 }) });
      if (quiet("scarab")) kinds.push({ make: () => ({ kind: "scarab", dir: r.n(6) }), low: true });
      kinds.push({ make: () => ({ kind: "grille", dir: 0 }), tile: "grille" });
    }
    if (L >= 2) kinds.push({ make: () => ({ kind: "mirror", dir: r.pick([1, 5]) }), most: 2 });
    if (L >= 3) kinds.push({ make: () => ({ kind: "water", dir: 0 }) });
    if (L >= 4) kinds.push({ make: () => ({ kind: "brazier", dir: 0, burning: true }), most: 4 }, { make: () => ({ kind: "brazier", dir: 0 }) });
    if (L >= 5) kinds.push({ make: () => ({ kind: "crystal", dir: r.n(6), color: r.pick(["red", "green", "blue"]), socket: true, asleep: true }), most: 4 });
    if (L >= 6 && quiet("sleeper")) kinds.push({ make: () => ({ kind: "sleeper", dir: 1 }) });
    this.halls.forEach((_, hall) => {
      const list = this.pairs(hall).filter((o) => o.every((c) => this.clear(c, hall)));
      const room = list.reduce((n, o) => n + o.length, 0);
      let left = Math.round(room * 0.6 * this.ask.density);
      const theme = r.shuffle(kinds).slice(0, 2 + Math.round(this.ask.density * 2)), used = new Map<unknown, number>();
      const door = this.doors.filter((c) => D6.some((q) => this.hall(go(c, q)) === hall));
      const rate = (o: Cell[]) => Math.min(9, ...door.map((d) => Math.min(...o.map((c) => hexDist(c.x, c.y, d.x, d.y))))) * 0.5 - this.walls(o[0]) * 1.2 + r.f() * 1.5;
      for (const { o } of list.map((o) => ({ o, q: rate(o) })).sort((a, b) => a.q - b.q)) {
        if (left < o.length || !theme.length) { if (left <= 0) break; continue; }
        const pick = theme.filter((k) => (used.get(k) ?? 0) + o.length <= (k.most ?? 99));
        if (!pick.length) break;
        // (the first of the theme most often: a hall is mostly one thing)
        const k = r.chance(0.55) ? pick[0] : r.pick(pick);
        if (!k.low && !this.whole(hall, o)) continue;
        const p = k.make(), faces = ["statue", "scarab", "sleeper", "crystal"].includes(p.kind);
        o.forEach((c, j) => {
          if (k.tile) { this.d.cells[c.y][c.x].tile = k.tile; this.occ.add(this.i(c)); return; }
          this.put(c, { ...p, dir: j === 0 ? p.dir : p.kind === "mirror" ? (6 - p.dir) % 6 : faces ? this.turned(p.dir, hall) : 0 });
        });
        if (p.kind === "water") this.carve("WATER IS DEVOURS");
        used.set(k, (used.get(k) ?? 0) + o.length);
        left -= o.length;
      }
    });
  }
}

// ---------------------------------------------------------------- is there a way through?

/** Is the lock lifted, as things stand now? */
function lifted(s: State, l: Lock): boolean {
  if (l.gate) return s.ents.some((e) => e.kind === "gate" && e.word === l.gate && !e.closed);
  const n = l.need!;
  return s.sentences.some((m) => m.formed && m.color === n.color && m.subj.some((a) => a.noun === n.noun)
    && m.obj.some((b) => (TAKES_SIGN.has(n.color) ? b.sign : b.noun) === n.obj));
}

interface Found { moves: Input[] | null; states: number; capped: boolean }
/**
 * Look for a way through, best guesses first when `guess` is given (it finds a way quickly, not always the shortest),
 * turn by turn without it (the first way found is then a shortest one).
 */
function search(start: State, max: number, until: number, guess?: (s: State) => number): Found {
  interface Node { s: State | null; up: number; via: Input; g: number }
  const nodes: Node[] = [{ s: start, up: -1, via: "wait", g: 0 }], seen = new Set([stateKey(start)]);
  const rows: number[][] = [[0]];
  let at = 0;
  while (at < rows.length) {
    const row = rows[at];
    if (!row?.length) { at++; continue; }
    const id = row.pop()!, n = nodes[id];
    if (seen.size > max || (id % 64 === 0 && performance.now() > until)) return { moves: null, states: seen.size, capped: true };
    for (const input of INPUTS) {
      const s = clone(n.s!);
      step(s, input);
      if (s.won) {
        const moves: Input[] = [input];
        for (let k = id; k > 0; k = nodes[k].up) moves.push(nodes[k].via);
        return { moves: moves.reverse(), states: seen.size, capped: false };
      }
      const key = stateKey(s);
      if (seen.has(key)) continue;
      seen.add(key);
      if (!s.ents.some((e) => !e.dead && has(e, Q.I))) continue;   // nobody left to move
      const f = guess ? Math.max(0, Math.round((n.g + 1) * 0.4 + guess(s))) : n.g + 1;
      s.segs = []; s.sentences = [];
      nodes.push({ s, up: id, via: input, g: n.g + 1 });
      (rows[f] ??= []).push(nodes.length - 1);
      if (f < at) at = f;
    }
    n.s = null;
  }
  return { moves: null, states: seen.size, capped: false };
}

/** How far from done a room looks: the locks still down, their loose pieces' way home, and his own way. */
function guesser(p: Plan, start: State, dx: number, dy: number) {
  const { owner, d } = p;
  const pieces = p.locks.map((l) => l.loose.map((o) => ({ id: start.ents.find((e) => e.kind === o.p.kind && e.x === o.at.x - dx && e.y === o.at.y - dy)?.id, x: o.to.x - dx, y: o.to.y - dy })));
  const last = p.doors.length;
  return (s: State): number => {
    const me = s.ents.find((e) => e.kind === "vyse" && !e.dead);
    if (!me) return 400;
    let hall = owner[(me.y + dy) * d.w + me.x + dx];
    // in a doorway he counts as through it
    if (hall < 0) { const k = p.doors.findIndex((c) => hexDist(c.x, c.y, me.x + dx, me.y + dy) <= 1); hall = k < 0 ? 0 : k; }
    let h = (last - hall) * 14, near = 99;
    p.locks.forEach((l, k) => {
      const stair = l.need?.noun === "STAIR";
      if ((!stair && k < hall) || lifted(s, l)) return;
      h += 8;
      for (const q of pieces[k]) {
        const e = s.ents.find((o) => o.id === q.id);
        if (!e || e.dead) { h += 40; continue; }
        const n = hexDist(e.x, e.y, q.x, q.y);
        h += n * 4;
        if (n) near = Math.min(near, hexDist(me.x, me.y, e.x, e.y));
      }
    });
    const to = p.doors[hall] ?? p.stair;
    return h + (near < 99 ? near : hexDist(me.x + dx, me.y + dy, to.x, to.y));
  };
}

/** Make rooms until one can be finished and is not over in a moment; the best so far when time is up. */
export function populate(ask: PopulateAsk, say?: (tried: number, found: number) => void): Populated {
  // (a small room cannot hold much: ask less of it, and don't look as long)
  const area = (ask.w - 2) * (ask.h - 2), least = Math.min(8 + ask.level, 4 + area / 7);
  const r = dice(ask.seed), t0 = performance.now(), budget = (ask.budget ?? 12000) * Math.min(1, area / 40);
  let tried = 0, found = 0;
  let best = null as { d: Draft; moves: Input[]; shortest: boolean; score: number } | null;
  for (;;) {
    const spent: number = performance.now() - t0;
    if (best && spent > budget) break;
    // nothing yet: plainer and plainer rooms, down to a walk to the stair
    const plain: number = best ? 0 : Math.floor(spent / budget * 2 + tried / 400), late: boolean = !best && spent > budget;
    const thin = Math.max(0, 1 - Math.max(0, plain - 1) * 0.35);
    tried++;
    const plan = new Maker({ ...ask, density: ask.density * thin, space: 1 - (1 - ask.space) * thin }, r, plain).make();
    if (tried % 5 === 0) say?.(tried, found);
    if (!plan) continue;
    const def = toDef(plan.d);
    let s: State;
    try { s = buildState(def); } catch { continue; }
    // the room must stand as it was drawn: nothing said, burnt or drowned before he has moved
    if (s.won || s.ents.some((e) => e.dead) || plan.locks.some((l) => lifted(s, l))) continue;
    const o = trimMap(def.map), until = late ? Infinity : performance.now() + budget * 0.25;
    const quick = search(s, late ? 6000 : 1500, until);
    if (!quick.moves && !quick.capped) continue;
    const way = quick.moves ? quick : search(s, 6000, until, guesser(plan, s, o.dx, o.dy));
    if (!way.moves) continue;
    found++;
    // a way found by guessing may hide a shorter one round the puzzle: look for it, if there is time
    const full = quick.moves || late ? null : search(s, 15000, Math.min(t0 + budget * 1.3, performance.now() + 4000));
    const moves = full?.moves ?? way.moves, shortest = !!(quick.moves ?? full?.moves);
    // how many of its locks the way really lifts, and how often: a room whose locks can be walked round is a poor one
    const run = clone(s), used = new Set<Lock>();
    for (const m of moves) { step(run, m); for (const l of plan.locks) if (lifted(run, l)) used.add(l); }
    const score = used.size * 10 - (plan.locks.length - used.size) * 6 + Math.min(moves.length, least + 14) - (moves.length < least ? 12 : 0);
    if (!best || score > best.score) best = { d: plan.d, moves, shortest, score };
    say?.(tried, found);
    if (plan.locks.length && used.size === plan.locks.length && moves.length >= least) break;
  }
  return { draft: best.d, moves: best.moves, shortest: best.shortest, tried };
}

