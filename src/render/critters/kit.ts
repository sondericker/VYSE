// What every small creature is made of: its state, its colours, and the pieces of drawing they share
// (jointed legs with a proper gait, a spine that follows the path the head took, a soft shadow).
// Nothing here is a piece of the puzzle: no outline, small, and it never touches the State.
import type { Gap } from "./gap";
export type C = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

export type Kind =
  // the desert's own
  | "cobra" | "viper" | "scarab" | "ants" | "centipede" | "scorpion" | "spider" | "cricket" | "agama" | "gecko" | "fly"
  // the ship's
  | "skitter" | "triskel" | "eelpede" | "hexlizard" | "larva" | "blinker" | "drone" | "nanites" | "floater"
  // the newer kin (see kin.ts): the desert's, then the ship's
  | "mantis" | "antlion" | "solifuge" | "millipede" | "bat" | "toad" | "silverfish"
  | "nutcrab" | "prismite" | "reeler"
  // a caller, very seldom (duel.ts)
  | "mongoose";

/** Where a creature lives: on the floor, on top of (or up the face of) a wall, or in the air. */
export const enum Layer { Floor = 0, Wall = 1, Air = 2 }

/** Colours worked out once, when a creature is born: a body, its darks, its lights, its eyes, and a glow. */
export interface Pal { a: string; b: string; c: string; d: string; e: string; g: string; ink: boolean; /** its glow, solid and as two halos */ g1: string; h1: string; h2: string }

/** A path the head has taken, kept as points `seg` apart: a snake's body, a centipede's segments. */
export class Spine {
  readonly p: Float32Array; n = 0; head = 0;
  constructor(readonly cap: number, readonly seg: number, x: number, y: number, a: number) {
    this.p = new Float32Array(cap * 2);
    for (let i = 0; i < cap; i++) this.push(x - Math.cos(a) * seg * (cap - i), y - Math.sin(a) * seg * (cap - i));
  }
  push(x: number, y: number) { this.head = (this.head + 1) % this.cap; this.p[this.head * 2] = x; this.p[this.head * 2 + 1] = y; if (this.n < this.cap) this.n++; }
  /** k-th recorded point back from the newest (0 = newest). */
  px(k: number) { return this.p[((this.head - k + this.cap * 4) % this.cap) * 2]; }
  py(k: number) { return this.p[((this.head - k + this.cap * 4) % this.cap) * 2 + 1]; }
  /** Called as the head moves: lays a new point once the head is a whole segment on. */
  follow(x: number, y: number) { const dx = x - this.px(0), dy = y - this.py(0), d = Math.hypot(dx, dy); if (d >= this.seg) { const k = this.seg / d; this.push(this.px(0) + dx * k, this.py(0) + dy * k); } }
  /** Called as the head backs up the way it came (into its gap, tail first): takes back the points it has backed past. */
  unfollow(x: number, y: number) { while (this.n > 2 && Math.hypot(x - this.px(1), y - this.py(1)) < this.seg) { this.head = (this.head - 1 + this.cap) % this.cap; this.n--; } }
  /** Pulled along by the head, at (x, y), and doing nothing about it: every part follows the one before, at its own length. */
  rope(x: number, y: number) { let ax = x, ay = y; for (let k = 0; k < this.n; k++) { const j = ((this.head - k + this.cap * 4) % this.cap) * 2, dx = this.p[j] - ax, dy = this.p[j + 1] - ay, l = Math.hypot(dx, dy) || 1, d = k ? this.seg : 0; ax = this.p[j] = ax + (dx / l) * d; ay = this.p[j + 1] = ay + (dy / l) * d; } }
  /** Fills SX/SY with `count` points along the body, head first, spaced `seg` apart, sliding smoothly. */
  sample(x: number, y: number, count: number) {
    const f = Math.min(1, Math.hypot(x - this.px(0), y - this.py(0)) / this.seg);
    SX[0] = x; SY[0] = y;
    for (let i = 1; i < count; i++) { const ax = this.px(i - 1), ay = this.py(i - 1), bx = this.px(i), by = this.py(i); SX[i] = ax + (bx - ax) * (1 - f); SY[i] = ay + (by - ay) * (1 - f); }
  }
}
/** Scratch for bodies: a spine's points, and the two edges of a tapered body. No allocation per frame. */
export const SX = new Float32Array(96), SY = new Float32Array(96), EX = new Float32Array(192), EY = new Float32Array(192);

/** Everything a creature is just now. One shape for all kinds; each uses the fields it needs. */
export interface Bug {
  kind: Kind; layer: Layer;
  x: number; y: number; a: number; v: number;   // where, which way, how fast (world units a second)
  base: number;                                  // the way a snake means to go, under the waves of its body
  sz: number;                                    // body length in world units
  ph: number;                                    // gait phase, advanced by distance walked
  seed: number;                                  // its own offset in time
  mode: number; wait: number; age: number;
  gx: number; gy: number;                        // where it is going
  hx: number; hy: number;                        // its crack, to hide in
  ht: number; hn: number; hk: number;            // the crack's joint (its direction, NaN if none), the way in (NaN: either side), its kind (gap.ts GK)
  gap: Gap | null;                               // going in, in, or coming out of a gap (gap.ts); null out on the floor
  alpha: number;                                 // 0 when it is in its crack
  z: number; vz: number;                         // off the ground: a hop, a flight
  rear: number; bury: number; fear: number; glow: number; flick: number; look: number; blink: number; dance: number; pump: number;
  ball: number; bx: number; by: number;          // the dung ball, and how far it has rolled
  spine: Spine | null;
  trail: Float32Array | null; tn: number;        // marks left behind: x, y, time
  pal: Pal;
  legs: number;                                  // for the odd ones: how many legs, how many eyes
  eyes: number;
  /** a machine run down, 0..1 (ecology.ts: a drone standing dead) */
  off?: number;
  /** a snake's own: the way it faces while it is up, how far it has struck that way (0..1); what it has swallowed (how big, and how far down); gone limp */
  aim?: number; stab?: number; lump?: number; lumpAt?: number; limp?: number;
  act: number; actT: number; actL: number;       // what it is doing while it rests (an Act), the time left of it (below 0: until the next), and how long it lasts
}

/** The little things a creature does while it waits: each kind has its own few (see kin.ts, ACTS). 0 is nothing. */
export const enum Act {
  None = 0, Lift, Taste, Yawn, Lure, Settle, Lost, Groom, Feel, Ripple, Tail, Dig, Sway, Drum, Crouch, Clean, Kick, Turn,
  Lash, Flatten, Snap, Stalk, Chirp, Shed, Lamps, Spin, Squat, Rise, Rear, Pulse, Frill, Eyes, Dim, Wink, Stretch, Squash,
  Scan, Calib, Strike, Threat, Peer, Jaws, Flick, Palps, Shiver, Flit, Throat, Blink, Peek, Tap, Polish, Ring, Fold, Reel, Anchor,
}
/** How far through its act it is, 0..1 (0 if it is doing nothing). */
export const actP = (b: Bug) => (b.act ? Math.max(0, Math.min(1, 1 - b.actT / b.actL)) : 0);
/** An act's strength: 1 through the middle of it, easing in and out over the first and last `e` of it. */
export const actE = (b: Bug, which: number, e = 0.15) => { if (b.act !== which) return 0; const p = actP(b); return Math.min(1, p / e, (1 - p) / e); };

/** How the world is drawn just now: world units per pixel (for hairlines), how far "up" goes on screen. */
export const K = { px: 0.01, up: 1, now: 0, /** the alpha a creature is drawn at (less as it slips into its crack) */ ga: 1 };
/** A hairline in world units, never thinner than `pix` pixels. */
export const hair = (w: number, pix = 0.75) => Math.max(w, K.px * pix);

type RGB = readonly [number, number, number];
export const rgb = (c: RGB, al = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${al})`;
export const mixRGB = (a: RGB, b: RGB, t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const BLUE: RGB = [86, 104, 128];
/** A palette, its earthly colours drawn toward the ship's blue-grey by `tech`; or all one ink, for the shadow plays. */
export function pal(a: RGB, b: RGB, c: RGB, d: RGB, e: RGB, g: RGB, tech: number, ink?: string): Pal {
  const gs = `${g[0]},${g[1]},${g[2]}`, glow = { g: gs, g1: `rgb(${gs})`, h1: `rgba(${gs},0.16)`, h2: `rgba(${gs},0.35)` };
  if (ink) return { a: ink, b: ink, c: ink, d: ink, e: "rgba(255,226,170,0.75)", ink: true, ...glow };
  const t = Math.min(0.55, tech * 0.6), f = (x: RGB) => rgb(mixRGB(x, BLUE, t));
  return { a: f(a), b: f(b), c: f(c), d: f(d), e: rgb(e), ink: false, ...glow };
}

/** Gait: where a foot is along its stride (+1 forward, -1 back), and LIFT, how high it is (0 on the ground). */
export let LIFT = 0;
export function step(ph: number, duty = 0.62): number {
  let u = (ph / TAU) % 1; if (u < 0) u += 1;
  if (u < duty) { LIFT = 0; return 1 - (2 * u) / duty; }
  const w = (u - duty) / (1 - duty); LIFT = Math.sin(w * Math.PI); return -1 + 2 * w * w * (3 - 2 * w);
}

/** One jointed leg, hip to foot, the knee pushed out to the side `s` by `bend` and along the body by `kx`. Adds to the current path. */
export function leg(c: C, hx: number, hy: number, fx: number, fy: number, bend: number, s: number, kx = 0) {
  const mx = (hx + fx) / 2 + kx, my = (hy + fy) / 2 + s * bend;
  c.moveTo(hx, hy); c.lineTo(mx, my); c.lineTo(fx, fy);
}

/**
 * Pairs of legs for an insect, a spider, a scorpion: hips along the body at HIPX, feet resting at FOOTX/REACH,
 * moving in a tripod (or, with `wave`, a ripple from back to front). Drawn into the current path, in the body's frame.
 */
export function legPairs(c: C, n: number, hipX: ArrayLike<number>, hipY: number, footX: ArrayLike<number>, reach: ArrayLike<number>, stride: number, ph: number, moving: number, bend: number, wave = 0, lift = 0.05) {
  for (let i = 0; i < n; i++) for (let s = -1; s <= 1; s += 2) {
    const off = wave ? -i * wave + (s > 0 ? Math.PI : 0) : ((i + (s > 0 ? 1 : 0)) % 2) * Math.PI;
    const k = step(ph + off) * stride * moving, up = LIFT * moving;
    const fx = footX[i] + k, fy = s * (reach[i] + up * lift);
    leg(c, hipX[i], s * hipY, fx, fy, bend * (1 + up * 0.4), s, (footX[i] - hipX[i]) * 0.18);
  }
}

/** A soft shadow on the ground. */
export function shadow(c: C, x: number, y: number, rx: number, ry: number, al = 0.22) {
  c.fillStyle = `rgba(0,0,0,${al})`; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
}

/**
 * A tapered body along SX/SY (count points, head first): width at point i is w(i/(count-1)) * W.
 * Fills the path; the edges are left in EX/EY for markings.
 */
export function tube(c: C, count: number, W: number, w: (u: number) => number) {
  for (let i = 0; i < count; i++) {
    const i0 = Math.max(0, i - 1), i1 = Math.min(count - 1, i + 1);
    let nx = -(SY[i1] - SY[i0]), ny = SX[i1] - SX[i0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const r = W * w(i / (count - 1)) * 0.5;
    EX[i] = SX[i] + nx * r; EY[i] = SY[i] + ny * r; EX[count * 2 - 1 - i] = SX[i] - nx * r; EY[count * 2 - 1 - i] = SY[i] - ny * r;
  }
  c.beginPath(); c.moveTo(EX[0], EY[0]);
  for (let i = 1; i < count * 2; i++) { const j = i - 1; if (i < count * 2 - 1) c.quadraticCurveTo(EX[j + 1], EY[j + 1], (EX[j + 1] + EX[j + 2]) / 2, (EY[j + 1] + EY[j + 2]) / 2); else c.lineTo(EX[i], EY[i]); }
  c.closePath(); c.fill();
}

/** A unit normal at spine point i (pointing to the body's right, when the head leads). */
export function normal(i: number, count: number): number {
  const i0 = Math.max(0, i - 1), i1 = Math.min(count - 1, i + 1); NX = -(SY[i0] - SY[i1]); NY = SX[i0] - SX[i1]; const l = Math.hypot(NX, NY) || 1; NX /= l; NY /= l; return Math.atan2(SY[i0] - SY[i1], SX[i0] - SX[i1]);
}
export let NX = 0, NY = 0;

/** Into a creature's own frame: at (x, y), turned to `a`, one unit = `s` world units. */
export function frame(c: C, x: number, y: number, a: number, s: number) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); }

/** A blink: 1 open, 0 shut, for a moment every few seconds. */
export const blinkOf = (t: number, seed: number, every = 3.7) => { const q = (t + seed * 1.37) % every; return q < 0.14 ? Math.abs(q - 0.07) / 0.07 : 1; };
/** A tongue flick: 0..1, out and in, twice, every so often. */
export const flickOf = (t: number, seed: number, every = 2.6) => { const q = (t + seed) % every; return q < 0.5 ? Math.max(0, Math.sin((q / 0.5) * Math.PI * 2)) : 0; };
