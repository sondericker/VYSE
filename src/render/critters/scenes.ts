// The small creatures outside the rooms: along the halls of the map (on the walls, and on the strip of floor
// at their foot), and on the sand of the title's desert. Each place is a Habitat of its own.
import { rng } from "../theme";
import { Colony, Habitat, Kind, Layer, SPOT, cast, layerOf } from "./life";
import { K } from "./kit";
import { Duel, Terms } from "./duel";

type C = CanvasRenderingContext2D;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

// ------------------------------------------------------------------ a hall of the map

/** The floor strip is seen at a slant: its depth is drawn this much shorter. */
const SLANT = 0.62;

/** How much of a stir Vyse has made on the map lately, 0..1 (maplife.ts): calm, they let him come close. */
export const MOOD = { alarm: 0 };

class Hall implements Habitat {
  quake = -100;
  col: Colony;
  last = -1;
  // the hall, in its own units (1 = S pixels), from its left end and its ceiling
  W = 10; H = 2.5; top = 0.7; doors: number[] = []; dw = 0.4; dh = 1.2; seeker = NaN;
  private R: () => number;
  readonly strip = true;
  get alarm() { return MOOD.alarm; }
  /** The part of the floor between the stairs that can be seen just now. */
  lo = 0; hi = 99;
  /** A place at the foot of the wall that is nobody's way in or out. */
  keep(x: number, _y: number) { return x > this.lo + 0.5 && x < this.hi - 0.5 && !this.inDoor(x, this.H, 0.3); }

  constructor(readonly n: number, readonly alien: number) {
    this.R = rng(9100 + n * 31);
    this.col = new Colony(Math.max(0, Math.min(1, (alien - 0.4) / 0.35)), this.R);
  }

  /** Born once the hall's size is known. More of them than in a room: the halls are long. */
  populate() {
    const R = this.R, kinds: Kind[] = cast(this.alien, 6, R, (k) => k !== "fly" && k !== "bat" && k !== "antlion");
    // the walls are theirs too: a gecko or a spider low down, something many-legged higher up
    kinds.push(this.alien < 0.6 ? "gecko" : "hexlizard", this.alien < 0.5 ? "spider" : "skitter");
    if (this.alien < 0.3) kinds.push("gecko");
    for (const k of kinds) {
      if (k === "ants" || k === "nanites") {
        const x0 = 0.5 + R() * (this.W - 4), x1 = x0 + 2 + R() * 2;
        this.col.road(k, x0, 0.06, x1, 0.3, (R() - 0.5) * 0.2, k === "ants" ? 12 : 9, -Math.PI / 2);
        continue;
      }
      // the walkers along the floor, the climbers on the wall (the lizards can do either)
      const layer = layerOf(k) === Layer.Air ? Layer.Wall : k === "cobra" || k === "viper" || k === "scarab" || k === "cricket" || k === "larva" || k === "drone" || k === "triskel" || k === "blinker" || k === "eelpede" || k === "scorpion" || FLOORED.has(k) ? Layer.Floor : Layer.Wall;
      if (!this.spot(layer, 0, 0, 0)) continue;
      this.col.add(k, SPOT.x, SPOT.y, this, R() < 0.85, layer);
    }
  }

  private inDoor(x: number, y: number, pad: number) {
    for (const d of this.doors) if (Math.abs(x - d) < this.dw + pad && y > this.H - this.dh - pad) return true;
    return false;
  }
  free(x: number, y: number, layer: Layer): boolean {
    if (layer === Layer.Floor) return x > 0.3 && x < this.W - 0.3 && y > 0.07 && y < 0.3;
    return x > 0.3 && x < this.W - 0.3 && y > this.top + 0.12 && y < this.H - 0.12 && !this.inDoor(x, y, 0.22);
  }
  spot(layer: Layer, x: number, y: number, r: number): boolean {
    const R = this.R;
    for (let k = 0; k < 20; k++) {
      const tx = r > 0 ? x + (R() - 0.5) * 2 * r : R() * this.W, ty = layer === Layer.Floor ? 0.09 + R() * 0.2 : r > 0 ? y + (R() - 0.5) * 2 * r * 0.7 : this.top + R() * (this.H - this.top);
      if (this.free(tx, ty, layer)) { SPOT.x = tx; SPOT.y = ty; return true; }
    }
    return false;
  }
  crack(layer: Layer, x: number, y: number): boolean {
    // floor things into the foot of the wall; wall things behind the frieze, or round a door-post
    // (the joint at the foot of the wall is entered upward, into the wall; behind the frieze, upward; round a door-post, into the doorway)
    if (layer === Layer.Floor) { SPOT.x = clamp(x + (this.R() - 0.5) * 0.6, 0.4, this.W - 0.4); SPOT.y = 0.05; SPOT.t = 0; SPOT.n = -Math.PI / 2; return true; }
    let best = 9;
    for (const d of this.doors) for (const s of [-1, 1]) { const px = d + s * (this.dw + 0.05), py = this.H - this.dh * 0.5, e = Math.hypot(px - x, py - y); if (e < best) { best = e; SPOT.x = px; SPOT.y = py; SPOT.t = Math.PI / 2; SPOT.n = s < 0 ? 0 : Math.PI; } }
    const up = Math.abs(y - this.top); if (up < best) { SPOT.x = x; SPOT.y = this.top + 0.02; SPOT.t = 0; SPOT.n = -Math.PI / 2; }
    return true;
  }
  danger(x: number, y: number): number {
    if (isNaN(this.seeker)) return 99;
    // he is a column, from the floor to the height of his hat; on the floor strip only his feet count
    const dy = y >= 0 && y < 0.5 && this.isFloor ? 0 : Math.max(0, this.H - 1.3 - y);
    return Math.hypot(x - this.seeker, dy);
  }
  private isFloor = false;
  dangerAt(x: number, y: number) { SPOT.x = this.seeker; SPOT.y = this.isFloor ? 0.2 : Math.max(this.H - 1.2, Math.min(this.H, y)); void x; }
  beam(): number { return 0; }
  drop(x: number, y: number): number { return this.inDoor(x, this.H, 0.1) ? NaN : this.H - 0.25; }

  update(now: number) {
    if (now - this.last > 70) this.col.eco.clearAway();
    const dt = this.last < 0 ? 0 : Math.min(0.1, now - this.last); this.last = now;
    if (dt <= 0) return;
    // two passes, so that the floor ones know they are on the floor
    const all = this.col.bugs, floor = all.filter((b) => b.layer === Layer.Floor), wall = all.filter((b) => b.layer !== Layer.Floor);
    const nf = floor.length, nw = wall.length;
    this.isFloor = true; this.col.bugs = floor; this.col.update(this, now, dt);
    this.isFloor = false; this.col.bugs = wall; this.col.update(this, now, dt);
    // any newcomers (a rival scarab, say) were born into one pass's list: keep them
    this.col.bugs = all; for (let i = nf; i < floor.length; i++) all.push(floor[i]); for (let i = nw; i < wall.length; i++) all.push(wall[i]);
  }
}

const HALLS = new Map<number, Hall>();

/**
 * The life of one hall of the map, drawn inside its clip: x0..x1 its ends, y0 its ceiling, frieze the foot of its
 * frieze, yF its floor; doors the x of each door; seeker his x, if he is in this hall.
 */
export function hallLife(c: C, n: number, alien: number, x0: number, x1: number, y0: number, frieze: number, yF: number, u: number, now: number, doors: number[], seeker: number, big = 1) {
  const S = u * 52 * big;
  let h = HALLS.get(n);
  const W = (x1 - x0) / S, H = (yF - y0) / S;
  if (!h || Math.abs(h.W - W) > 0.01 || Math.abs(h.H - H) > 0.01) {
    const old = h; h = new Hall(n, alien);
    h.W = W; h.H = H; h.top = (frieze - y0) / S + 0.1; h.doors = doors.map((d) => (d - x0) / S); h.dw = (u * 17) / S; h.dh = (u * 54) / S;
    if (old) { h.col = old.col; for (const b of h.col.bugs) { b.x = clamp(b.x, 0.3, W - 0.3); } } else h.populate();
    HALLS.set(n, h);
  }
  h.seeker = isNaN(seeker) ? NaN : (seeker - x0) / S;
  h.update(now);
  K.now = now; K.px = 1 / S;
  // the wall: seen face on, so the climbers are drawn as they are
  K.up = 1;
  c.save(); c.translate(x0, y0); c.scale(S, S); h.col.draw(c, Layer.Wall); c.restore();
  // the floor strip at the foot of the wall: seen at a slant
  K.up = 1 / SLANT;
  c.save(); c.translate(x0, yF); c.scale(S, S * SLANT); h.col.drawMarks(c); h.col.draw(c, Layer.Floor); c.restore();
  K.up = 1;
}

/** Hall n as its creatures know it (for running them without a screen). */
export const hallOf = (n: number) => HALLS.get(n);
/** How many of hall n's creatures there are, and how many are on the move (for measuring). */
export function hallCount(n: number): [number, number] { const b = HALLS.get(n)?.col.bugs ?? []; return [b.length, b.filter((q) => q.v > 0.02 && q.alpha > 0.3).length]; }
/**
 * The mongoose and the cobra, at the foot of the wall of hall n, somewhere between lo and hi (from the middle of the
 * hall, in the map's units), near x. False if it will not do.
 */
export function hallDuel(n: number, terms: Terms, x: number, lo: number, hi: number): boolean {
  const h = HALLS.get(n); if (!h) return false; const q = (v: number) => h.W / 2 + v / 52; h.lo = q(lo); h.hi = q(hi); const D = Duel.begin(h.col, h, { ...terms, x: q(x), y: 0.18 }); if (D) h.col.duel = D; return !!D;
}
/** Where it is in hall n (from the middle, in the map's units), for looking at it. */
export function hallDuelAt(n: number): number { const h = HALLS.get(n), d = h?.col.duel; return h && d ? ((d.c.b.x + d.m.b.x) / 2 - h.W / 2) * 52 : NaN; }
/** Something heavy has come down on the floor of hall n: everyone in it startles. */
export function hallQuake(n: number, now: number) { const h = HALLS.get(n); if (h) h.quake = now; }

/** The newer kin that keep to the floor of a hall (a mantis or a toad has no business up the wall). */
const FLOORED = new Set<Kind>(["mantis", "toad", "millipede", "solifuge", "silverfish", "nutcrab", "prismite", "reeler"]);

// ------------------------------------------------------------------ the desert of the title

class Desert implements Habitat {
  quake = -100;
  col: Colony;
  last = -1;
  W = 10; D = 1;
  pointer = { x: NaN, y: NaN };
  private R = rng(4242);
  constructor() { this.col = new Colony(0, this.R, "#120c14"); }
  free(x: number, y: number): boolean { return x > -0.5 && x < this.W + 0.5 && y > 0.05 && y < this.D - 0.05 && !(x > this.W * 0.3 && x < this.W * 0.7 && y > this.D * 0.55); }
  spot(_l: Layer, x: number, y: number, r: number): boolean {
    for (let k = 0; k < 20; k++) {
      const tx = r > 0 ? x + (this.R() - 0.5) * 2 * r : this.R() * this.W, ty = r > 0 ? y + (this.R() - 0.5) * r : 0.1 + this.R() * (this.D - 0.2);
      if (this.free(tx, ty)) { SPOT.x = tx; SPOT.y = ty; return true; }
    }
    return false;
  }
  /** No cracks in sand: the way out of sight is off the end of the strip, into the dusk. */
  crack(_l: Layer, x: number, y: number): boolean { const left = x < this.W / 2; SPOT.x = left ? -0.9 : this.W + 0.9; SPOT.y = y; SPOT.t = Math.PI / 2; SPOT.n = left ? Math.PI : 0; SPOT.k = 2; return true; }
  danger(x: number, y: number): number { return isNaN(this.pointer.x) ? 99 : Math.hypot(x - this.pointer.x, (y - this.pointer.y) * 2); }
  dangerAt() { SPOT.x = this.pointer.x; SPOT.y = this.pointer.y; }
  beam(): number { return 0; }
}
let desert: Desert | null = null;

/** Where the pointer is, in canvas pixels; the desert's creatures keep away from it. */
const POINTER = { x: NaN, y: NaN, on: false };
function watchPointer() {
  if (POINTER.on || typeof window === "undefined") return; POINTER.on = true;
  window.addEventListener("pointermove", (e) => { const cv = e.target as HTMLCanvasElement; const k = cv && cv.clientWidth ? cv.width / cv.clientWidth : devicePixelRatio; POINTER.x = e.clientX * k; POINTER.y = e.clientY * k; });
  window.addEventListener("pointerleave", () => { POINTER.x = POINTER.y = NaN; });
}

/**
 * The near sand of the title at dusk: sidewinders, a dung beetle with its ball, a scorpion, a cricket; dark against
 * the sand, caught along their backs by the last of the light. (gx, gy) the top-left of the strip of sand, gw its
 * width, gh its depth on screen. They keep away from the pointer.
 */
export function desertLife(c: C, gx: number, gy: number, gw: number, gh: number, u: number, now: number) {
  watchPointer();
  const S = u * 64, slant = Math.min(1, gh / S);
  if (!desert || Math.abs(desert.W - gw / S) > 0.01) {
    desert = new Desert(); desert.W = gw / S; desert.D = 1;
    const R = rng(77);
    const put = (k: Kind, x: number, y: number) => { const b = desert!.col.add(k, x * desert!.W, y, null); b.a = R() * 6.28; return b; };
    put("viper", 0.12, 0.45); put("scarab", 0.84, 0.3); put("scorpion", 0.22, 0.75); put("viper", 0.92, 0.72).bury = 1; put("cricket", 0.7, 0.85); put("scarab", 0.06, 0.2);
  }
  const d = desert, dt = d.last < 0 ? 0 : Math.min(0.1, now - d.last); d.last = now;
  d.pointer.x = isNaN(POINTER.x) ? NaN : (POINTER.x - gx) / S; d.pointer.y = isNaN(POINTER.y) ? NaN : (POINTER.y - gy) / (S * slant);
  if (dt > 0) d.col.update(d, now, dt);
  K.now = now; K.px = 1 / S; K.up = 1 / slant;
  c.save(); c.translate(gx, gy); c.scale(S, S * slant);
  d.col.drawMarks(c);
  // dusk: they are dark shapes, with the sky's last light along their backs
  d.col.draw(c, Layer.Floor, { color: "rgba(255,168,140,0.42)", dx: -0.012, dy: -0.014 / slant });
  c.restore();
  K.up = 1;
}

// ------------------------------------------------------------------ the films: creatures moved by a script

interface Actor { col: Colony; b: ReturnType<Colony["add"]>; last: number }
const ACTORS = new Map<string, Actor>();
export interface Cue {
  /** A dark ink for a shadow play, and the light along its edge. */
  ink?: string; rim?: { color: string; dx: number; dy: number };
  /** Which way it faces (else the way it is going); where its eyes turn; how frightened; how far buried (vipers). */
  face?: number; look?: number; fear?: number; bury?: number; rear?: number; dance?: number;
  /** How far up the ship it lives, for its colours. */
  tech?: number;
}

/**
 * One creature in a film, at (x, y) in the film's own units, moved there by the film. `key` keeps it the same
 * creature from frame to frame; S is the film's units to a world unit; slant squashes the ground it walks on.
 */
export function actor(c: C, key: string, kind: Kind, x: number, y: number, S: number, slant: number, now: number, cue: Cue = {}) {
  let a = ACTORS.get(key);
  const wx = x / S, wy = y / (S * slant);
  if (!a || now < a.last - 0.5) {
    const col = new Colony(cue.tech ?? 0, rng(key.length * 977 + 13), cue.ink);
    a = { col, b: col.add(kind, wx, wy, null), last: now };
    ACTORS.set(key, a);
  }
  const dt = Math.max(0, Math.min(0.1, now - a.last)); a.last = now; K.now = now;
  const b = a.b;
  a.col.drive(b, wx, wy, dt, cue.face);
  if (cue.look !== undefined) b.look = cue.look;
  if (cue.fear !== undefined) b.fear = cue.fear;
  if (cue.bury !== undefined) b.bury = cue.bury;
  if (cue.rear !== undefined) b.rear = cue.rear;
  if (cue.dance !== undefined) b.dance = cue.dance;
  K.px = 1 / S; K.up = 1 / slant;
  c.save(); c.scale(S, S * slant);
  a.col.drawMarks(c); a.col.draw(c, b.layer, cue.rim ? { color: cue.rim.color, dx: cue.rim.dx / S, dy: cue.rim.dy / (S * slant) } : undefined);
  c.restore();
  K.up = 1;
}
