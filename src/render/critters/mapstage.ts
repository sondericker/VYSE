// The stage for what goes on in the halls of the map (maplife.ts, mapdrama.ts, anubis.ts): the places of a hall,
// the players on it, and the small language their stories are written in. All in the map's own units, from the middle
// of the pyramid, with y = 0 the line of the floor and up negative; so nothing here knows the size of the window.
// Purely to look at: nothing here is a piece of a puzzle, can be clicked, or touches the save.
export type C = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const ease = (u: number) => { u = clamp(u); return u * u * (3 - 2 * u); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** A way out of sight: a doorway, a chink at the foot of the wall, the way outside. Its middle, and half its width. */
export interface Way { x: number; half: number; kind: "door" | "chink" | "out" }
export interface Door extends Way { h: number; lit: boolean; barred: boolean }
/** A flight between this floor and another: where it meets this floor, and where the other (dy from this floor). */
export interface Flight { x: number; far: number; dy: number; other: number }

/** One hall of the map, as the creatures know it. Worked out once by map.ts; the last few fields change as he plays. */
export interface Hall {
  n: number; alien: number;
  /** Half its width at the ceiling and at the floor; its ceiling and the foot of its frieze (negative). */
  half: number; wide: number; ceil: number; frieze: number;
  doors: Door[]; pillars: number[]; torches: number[]; torchY: number;
  /** The stretch of floor that is clear of both flights of stairs. */
  lo: number; hi: number;
  up: Flight | null; down: Flight | null;
  chinks: Way[];
  /** Is he on this floor; does its floor line show on the screen, and room over it for somebody tall; the part of it between the sides of the screen. */
  here: boolean; seen: boolean; clear: boolean; v0: number; v1: number;
  /** The floor's height in the pyramid. */
  y: number;
}
/** Every hall drawn so far, by its floor. */
export const HALLS: (Hall | undefined)[] = [];

/** Him: where he is in the pyramid, how fast he is going, and how long he has stood still. */
export const HIM = { x: 0, y: 0, v: 0, still: 0, dir: 1, alarm: 0 };
/**
 * How much of a stir he has made lately, 0..1. A door or two at a time, with a pause between, hardly counts; a long
 * run along the hall puts everything small on its toes; a few quiet seconds and it is forgotten.
 */
export function stir(dt: number) { HIM.alarm = clamp(HIM.alarm + (HIM.v * dt) / 330 - (HIM.still > 0.5 ? dt * 0.24 : 0)); }
export const himY = (h: Hall) => HIM.y - h.y;
/** How far he is from a place in a hall (he may be on a stair, or on another floor). */
export const himTo = (h: Hall, x: number, y = 0) => Math.hypot(HIM.x - x, (HIM.y - h.y - y) * 0.9);

/**
 * The small ones are small: no bigger than the snakes and lizards that were always here. Their stories are written at
 * a size that is easy to write in, and played this much smaller, in a hall that is as much larger to them.
 */
export const SMALL = 0.56;
const MINI: Hall[] = [];
/** Hall h as somebody small finds it. */
export function mini(h: Hall): Hall {
  if (MINI[h.n]) return MINI[h.n]; const q = 1 / SMALL, way = (w: Way): Way => ({ x: w.x * q, half: w.half * q, kind: w.kind }), fl = (f: Flight | null) => f && { x: f.x * q, far: f.far * q, dy: f.dy * q, other: f.other };
  return (MINI[h.n] = { n: h.n, alien: h.alien, half: h.half * q, wide: h.wide * q, ceil: h.ceil * q, frieze: h.frieze * q, torchY: h.torchY * q, lo: h.lo * q, hi: h.hi * q, y: h.y * q, up: fl(h.up), down: fl(h.down), pillars: h.pillars.map((x) => x * q), torches: h.torches.map((x) => x * q), chinks: h.chinks.map(way),
    doors: h.doors.map((d) => ({ ...way(d), h: d.h * q, get lit() { return d.lit; }, get barred() { return d.barred; } })), get here() { return h.here; }, get seen() { return h.seen; }, get clear() { return h.clear; }, get v0() { return h.v0 * q; }, get v1() { return h.v1 * q; } });
}
/** Whatever is done in here is done at their size: where he is, and the dust they raise. */
export function small<T>(f: () => T): T {
  const { x, y, v } = HIM, q = 1 / SMALL; HIM.x *= q; HIM.y *= q; HIM.v *= q; gk = SMALL; try { return f(); } finally { HIM.x = x; HIM.y = y; HIM.v = v; gk = 1; }
}
let gk = 1;

// ------------------------------------------------------------------ the players

/** Everything a player is just now. One shape for all; each drawing (mapcast.ts) uses the fields it needs. */
export class Pup {
  x = 0; y = 2; z = 0;            // z: off the ground
  dir = 1; rot = 0; ph = 0; mv = 0; // the way it faces, its lean, its stride, 0..1 how much it is walking
  size = 1; on = true; over = false; // over: drawn after the stairs
  a = 0; b = 0; d = 0; e = 0;     // the drawing's own
  look = 0; blink = 0; fear = 0; glow = 0; t = 0;
  held: Pup | null = null;
  /** How it goes when it is frightened: how fast, how long its stride and itself; a thing (moved only by others); on the wing. */
  run = 55; stride = 9; long = 13; thing = false; wing = false;
  /** Caught in the air: it comes down by itself, and straightens. */
  fall = false;
  /** Hidden beyond this upright line, on side cs: it has gone behind the stone there. */
  cx = NaN; cs = 1;
  v: Float32Array | null = null; to: ArrayLike<number> | null = null; rate = 9; // a body in poses: where it is, where it is going
  constructor(readonly draw: (c: C, p: Pup) => void, x = 0, readonly seed = Math.random() * 50) { this.x = x; }
  pose(p: ArrayLike<number>, rate = 9, now = false) { this.to = p; this.rate = rate; if (!this.v || now) this.v = Float32Array.from(p); return this; }
  step(dt: number) {
    this.t += dt;
    if (this.fall) { this.z = Math.max(0, this.z - 70 * dt); this.rot *= Math.max(0, 1 - 12 * dt); if (this.z <= 0 && Math.abs(this.rot) < 0.01) { this.rot = 0; this.fall = false; } }
    const v = this.v, to = this.to; if (!v || !to) return;
    const k = 1 - Math.exp(-this.rate * dt); for (let i = 0; i < v.length; i++) v[i] += (to[i] - v[i]) * k;
  }
}
export function show(c: C, p: Pup) {
  if (!p.on) return;
  c.save();
  if (!isNaN(p.cx)) { c.beginPath(); if (p.cs > 0) c.rect(p.cx - 400, -200, 400, 260); else c.rect(p.cx, -200, 400, 260); c.clip(); }
  c.translate(p.x, p.y - p.z); if (p.dir < 0) c.scale(-1, 1); if (p.rot) c.rotate(p.rot); if (p.size !== 1) c.scale(p.size, p.size);
  p.draw(c, p);
  c.restore();
}

// ------------------------------------------------------------------ the language of the stories

export type Act = Generator<void, void, void>;
/** A place where something is going on: a hall, its players, and the time of this frame. */
export class Stage {
  dt = 0; t = 0; now = 0;
  cast: Pup[] = [];
  /** Things on the wall or the floor behind everybody. */
  back: ((c: C) => void) | null = null;
  /** The middle of the stretch it plays on. */
  at = 0;
  /** Moves what is carried, or led, after the players have moved. */
  tick: (() => void) | null = null;
  /** Its parts by name, for whoever has to end it early. */
  as: Record<string, Pup> = {};
  /** He may come as near as he likes now. */
  bold = false;
  constructor(public h: Hall) {}
  add(draw: (c: C, p: Pup) => void, x = 0) { const p = new Pup(draw, x); this.cast.push(p); return p; }
  drop(...ps: Pup[]) { for (const p of ps) { p.on = false; const i = this.cast.indexOf(p); if (i >= 0) this.cast.splice(i, 1); } }

  *wait(s: number): Act { for (let t = 0; t < s; t += this.dt) yield; }
  /** f from 0 to 1 over s seconds. */
  *over(s: number, f: (k: number) => void): Act { for (let t = 0; t < s; t += this.dt) { f(t / s); yield; } f(1); }
  *until(f: () => boolean, most = 30): Act { for (let t = 0; t < most && !f(); t += this.dt) yield; }
  /** All of them at once, until the last is done. */
  *all(...acts: Act[]): Act { let left = acts; for (;;) { left = left.filter((a) => !a.next().done); if (!left.length) return; yield; } }
  /** On foot to x, at v units a second, a stride of `stride`; it gets going and slows down again. */
  *go(p: Pup, x: number, v: number, stride = 9, face = true): Act {
    const d0 = x - p.x, s = Math.sign(d0) || 1; if (face) p.dir = s;
    let at = Math.min(v, v * 0.25);
    while ((x - p.x) * s > 0.05) {
      const left = (x - p.x) * s; at = Math.min(v, at + v * 5 * this.dt, Math.max(v * 0.22, left * 5));
      const dx = Math.min(left, at * this.dt); p.x += dx * s; p.ph += (dx / stride) * TAU; p.mv += (clamp(at / (v * 0.6)) - p.mv) * Math.min(1, this.dt * 14); yield;
    }
    p.mv = 0;
  }
  /** On the wing to (x, y), at v, wavering by `wob`. */
  *fly(p: Pup, x: number, y: number, v: number, wob = 4): Act {
    let vx = 0, vy = 0; const s0 = p.seed;
    for (let t = 0; t < 12; t += this.dt) {
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d < 1.2) break; const sp = Math.min(v, d * 3 + 6), k = Math.min(1, this.dt * 5), w = Math.min(1, d / 12) * wob;
      vx += ((dx / d) * sp + Math.sin(t * 7 + s0) * w * 3 - vx) * k; vy += ((dy / d) * sp + Math.cos(t * 9.3 + s0 * 2) * w * 4 - vy) * k; p.x += vx * this.dt; p.y += vy * this.dt; if (Math.abs(dx) > 2) p.dir = Math.sign(dx); yield;
    }
  }
  /** A jump to x, h high, over sec seconds. */
  *hop(p: Pup, x: number, h: number, sec: number): Act { const x0 = p.x; p.fall = false; if (Math.abs(x - x0) > 0.5) p.dir = Math.sign(x - x0); yield* this.over(sec, (k) => { p.x = lerp(x0, x, k); p.z = 4 * h * k * (1 - k); }); p.z = 0; }
  /** Out of sight on the wing: into a doorway, and behind its side. */
  *flyOff(p: Pup, v: number, w = this.way(p.x, ["door"])): Act { const s = Math.sign(w.x - p.x) || 1; yield* this.fly(p, w.x - s * 6, -26, v, 3); p.cx = w.x + s * w.half; p.cs = s; p.dir = s; const x1 = p.cx + s * 12; while ((x1 - p.x) * s > 0) { p.x += s * v * this.dt; p.y += Math.sin(this.t * 9) * 6 * this.dt; yield; } this.drop(p); }
  /** Everyone for himself: each to the nearest way out. */
  *scatter(): Act { for (const p of this.cast) p.a = p.b = p.look = p.fear = p.blink = 0; yield* this.all(...this.cast.filter((p) => !p.thing).map((p) => p.wing ? this.flyOff(p, p.run) : this.leave(p, this.way(p.x), p.run, p.stride, p.long))); }
  /** Out of sight by a way: up to it, in, and behind its far side. */
  *leave(p: Pup, w: Way, v: number, stride = 9, long = 13, s = Math.sign(w.x - p.x) || 1): Act {
    // caught half way out of somewhere: back in there
    const back = !isNaN(p.cx) && Math.abs(p.x - p.cx) < long + 3; if (back) s = p.cs;
    const edge = back ? p.cx : w.x + s * w.half, y0 = p.y, from = w.x - s * Math.min(w.half * 0.5, 8);
    if (!back && (from - p.x) * s > 0) yield* this.go(p, from, v, stride);
    p.dir = s; p.cx = edge; p.cs = s;
    const x1 = edge + s * long, x0 = p.x;
    while ((x1 - p.x) * s > 0) { const dx = v * this.dt; p.x += dx * s; p.ph += (dx / stride) * TAU; p.mv = 1; p.y = lerp(y0, 0.2, clamp((p.x - x0) * s / 6)); yield; }
    this.drop(p);
  }
  /** Out from behind the side of a way that is farther from x, and on to x. */
  *enter(p: Pup, w: Way, x: number, v: number, stride = 9, long = 13): Act {
    const s = Math.sign(x - w.x) || 1, edge = w.x - s * w.half, y1 = p.y;
    p.x = edge - s * long; p.dir = s; p.cx = edge; p.cs = -s; p.y = 0.2;
    const x0 = edge + s * 2;
    while ((x0 - p.x) * s > 0) { const dx = v * this.dt; p.x += dx * s; p.ph += (dx / stride) * TAU; p.mv = 1; yield; }
    const x2 = p.x; const go = this.go(p, x, v, stride);
    for (;;) { if ((p.x - edge) * s > long) p.cx = NaN; p.y = lerp(0.2, y1, clamp(((p.x - x2) * s) / 8)); if (go.next().done) break; yield; }
    p.cx = NaN; p.y = y1;
  }
  /** The nearest way out from x of these kinds, not past him and not next to him. */
  way(x: number, kinds: Way["kind"][] = ["chink", "door"], s = 0): Way {
    const h = this.h, on = Math.abs(himY(h)) < 60;
    let best: Way = h.chinks[0] ?? h.doors[0], bd = 1e9;
    const see = (w: Way) => {
      if (!kinds.includes(w.kind) || w.x < h.lo - 40 || w.x > h.hi + 40) return;
      let d = Math.abs(w.x - x); if (s && Math.sign(w.x - x) !== s) d += 500; if (d < 10) d += 60;
      if (on) { if (Math.abs(HIM.x - w.x) < 40) d += 300; if ((HIM.x - x) * (HIM.x - w.x) < 0) d += 400; }
      if (d < bd) { bd = d; best = w; }
    };
    for (const w of h.chinks) see(w); for (const w of h.doors) see(w); if (h.n === 0) see(OUTSIDE(h));
    return best;
  }
}
let outside: Way | null = null;
/** The way in from the desert, on the lowest floor. */
export const OUTSIDE = (h: Hall): Way => (outside ??= { x: -h.half + 18, half: 18, kind: "out" });

// ------------------------------------------------------------------ grains: sparks, dust, drops, smoke

/** What a grain is. */
export const enum G { Spark = 0, Dust, Sand, Smoke, Drop, Glint, Steam, Puff }
const N = 220, GX = new Float32Array(N), GY = new Float32Array(N), GU = new Float32Array(N), GV = new Float32Array(N), GT = new Float32Array(N), GL = new Float32Array(N), GS = new Float32Array(N), GK = new Uint8Array(N), GN = new Int8Array(N).fill(-1);
let next = 0;
/** One grain in hall n (they are reused, the oldest first: there are never more than so many). */
export function grain(n: number, k: G, x: number, y: number, vx: number, vy: number, life: number, size = 1) {
  const i = next; next = (next + 1) % N; GN[i] = n; GK[i] = k; GX[i] = x * gk; GY[i] = y * gk; GU[i] = vx * gk; GV[i] = vy * gk; GT[i] = 0; GL[i] = life; GS[i] = size * (gk < 1 ? 0.7 : 1);
}
/** A handful of dust kicked up at a foot. */
export function dust(n: number, x: number, y: number, many: number, wide = 1) { for (let i = 0; i < many; i++) { const s = Math.random() * 2 - 1; grain(n, G.Puff, x + s * 3 * wide, y, s * 14 * wide, -3 - Math.random() * 7, 0.5 + Math.random() * 0.6, 1.2 + Math.random() * 1.8 * wide); } }
const GRAV = [60, 5, 170, -9, 260, 0, -7, 6], DRAG = [0.6, 1.5, 0.2, 0.8, 0, 1.5, 1.2, 3];
export function stepGrains(dt: number) {
  for (let i = 0; i < N; i++) {
    if (GN[i] < 0) continue;
    if ((GT[i] += dt) > GL[i]) { GN[i] = -1; continue; }
    const k = GK[i], d = Math.max(0, 1 - DRAG[k] * dt); GU[i] *= d; GV[i] = GV[i] * d + GRAV[k] * dt; GX[i] += GU[i] * dt; GY[i] += GV[i] * dt;
    if (GY[i] > 3 && GV[i] > 0) {
      if (k === G.Drop) { const n = GN[i], x = GX[i]; GN[i] = -1; if (GS[i] > 0.8) for (let s = -1; s <= 1; s += 2) grain(n, G.Drop, x, 2.4, s * (8 + Math.random() * 8), -26, 0.24, 0.5); continue; }
      GY[i] = 3; GV[i] = 0; GU[i] *= 0.4;
    }
  }
}
export function drawGrains(c: C, h: Hall) {
  const cold = h.alien >= 0.65; let any = false;
  for (let i = 0; i < N; i++) {
    if (GN[i] !== h.n) continue; any = true;
    const u = GT[i] / GL[i], s = GS[i], x = GX[i], y = GY[i];
    switch (GK[i]) {
      case G.Spark: c.globalAlpha = 1 - u * u; c.fillStyle = cold ? "#c8fff4" : u < 0.4 ? "#ffe9a8" : "#ff9a3c"; c.fillRect(x, y, s * 0.8, s * 0.8); break;
      case G.Dust: c.globalAlpha = 0.6 * Math.sin(Math.PI * Math.sqrt(u)); c.fillStyle = cold ? "#a9c4cc" : "#e8cf9c"; c.fillRect(x, y, s * 0.7, s * 0.7); break;
      case G.Sand: c.globalAlpha = 0.85 * (1 - u * u * u); c.fillStyle = "#e6c98c"; c.fillRect(x, y, s * 0.6, s * (0.7 + Math.min(1.6, Math.abs(GV[i]) * 0.02))); break;
      case G.Drop: c.globalAlpha = 0.9; c.fillStyle = h.n === 7 ? "#3a2f22" : "#bfeaf2"; c.beginPath(); c.ellipse(x, y, s * 0.55, s * (0.7 + Math.min(1.3, Math.abs(GV[i]) * 0.012)), 0, 0, TAU); c.fill(); break;
      case G.Glint: { const f = Math.sin(Math.PI * u); c.globalAlpha = f; c.fillStyle = "#eafffb"; c.fillRect(x - s * f, y - 0.2, s * 2 * f, 0.4); c.fillRect(x - 0.2, y - s * f, 0.4, s * 2 * f); break; }
      default: { // smoke, steam, puffs of dust: soft rounds that swell and thin
        const k = GK[i]; c.globalAlpha = (k === G.Puff ? 0.34 : 0.2) * (1 - u) * Math.min(1, u * 8); c.fillStyle = k === G.Puff ? (cold ? "#9fb4bc" : "#d9c096") : k === G.Steam ? "#d8f2f0" : "#b9afa6";
        c.beginPath(); c.arc(x, y, s * (0.7 + u * 1.9), 0, TAU); c.fill();
      }
    }
  }
  if (any) c.globalAlpha = 1;
}
