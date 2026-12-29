// Every object is drawn with code: no image files, so the art stays crisp at any size.
// House rules: dark brown outline (OUT) of one weight, light from the top left, soft contact shadows.
import { Ent, has, isRooted } from "../core/sim";
import { Color, Q } from "../core/words";
import { apex, barque, crystal, eye, glassware, hexPath, kit, mirror, plinth as facing, setDrawer, sleeper, spark, stair, stoneBlock, tablet, torch, vyse, walker } from "./pieces";
import { FONT_MONO, rgba } from "./theme";
import { cat, cinder, croc, glassSlab, shaft } from "./deeper";
import { hexX, hexY } from "../core/hex";
import { leanAt, stillAbove } from "./air";
import { save } from "../save";

export type C = CanvasRenderingContext2D;
export type RGB = [number, number, number];
export const OUT = "#24170b";
export const TAU = Math.PI * 2;

/** The alpha every part of the sprite being drawn is multiplied by (Look.alpha). */
let GA = 1;
const alpha = (c: C, a: number) => { c.globalAlpha = GA * a; };
export const outline = (T: number) => Math.max(1.5, T * 0.035);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Deterministic 0..1 from a number: the same chips and speckles every frame. */
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mixRGB = (a: RGB, b: RGB, t: number) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;

/** Soft contact shadow under a standing thing: a wide faint pool and a tighter dark core. */
export function shadow(c: C, x: number, y: number, T: number, w = 0.28, a = 0.32) {
  if (w <= 0 || a <= 0) return;
  const cx = x + T * 0.015, cy = y + T * 0.36;
  c.fillStyle = `rgba(24,12,0,${a * 0.45})`;
  c.beginPath(); c.ellipse(cx, cy, T * w * 1.14, T * w * 0.42, 0, 0, TAU); c.fill();
  c.fillStyle = `rgba(24,12,0,${a * 0.7})`;
  c.beginPath(); c.ellipse(cx, cy, T * w * 0.84, T * w * 0.29, 0, 0, TAU); c.fill();
}

export function rr(c: C, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

/** Inner bevel of the shape `path` draws: light along its top-left edges, shade along the bottom-right. */
function bevel(c: C, path: () => void, d: number, light = "rgba(255,255,255,0.45)", dark = "rgba(40,20,0,0.3)") {
  c.save();
  path(); c.clip();
  c.lineWidth = d * 2; c.lineJoin = "round";
  c.translate(-d, -d); c.strokeStyle = dark; path(); c.stroke();
  c.translate(2 * d, 2 * d); c.strokeStyle = light; path(); c.stroke();
  c.restore();
}

/** A four-pointed sparkle. */
export function glint(c: C, x: number, y: number, r: number, a: number, col = "255,255,255") {
  if (a <= 0.02 || r <= 0.2) return;
  const k = r * 0.14;
  c.fillStyle = `rgba(${col},${a})`;
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x + k, y - k, x + r, y);
  c.quadraticCurveTo(x + k, y + k, x, y + r);
  c.quadraticCurveTo(x - k, y + k, x - r, y);
  c.quadraticCurveTo(x - k, y - k, x, y - r);
  c.fill();
  c.beginPath(); c.arc(x, y, r * 0.2, 0, TAU); c.fill();
}

/** Soft round glow, added to what is below it. */
export function glow(c: C, x: number, y: number, r: number, rgb: RGB, a: number) {
  if (a <= 0.01) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(rgb, a)); g.addColorStop(0.45, rgba(rgb, a * 0.4)); g.addColorStop(1, rgba(rgb, 0));
  const op = c.globalCompositeOperation;
  c.globalCompositeOperation = "lighter";
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.globalCompositeOperation = op;
}

export interface Look {
  t: number;        // seconds
  alpha: number;
  lit?: Color;      // tablet: the colour of the sentence reading it
  blank?: boolean;  // tablet: the VYSE cartouche before he has worked out his own name
  open?: number;    // door, stair: 0 shut .. 1 open
  through?: [Ent, Look];   // ice: what it stands on (a plate, a ring, a stair), seen through it
  moving?: number;  // 0..1 how far through a step, for the little hop
  held?: boolean;   // plate: something rests on it
  // Ambient.look() works all of these out; everything is optional
  still?: number;   // seconds since it last moved: VYSE's idle business starts after about two
  push?: number;    // 0..1 leaning into something that moves
  bump?: number;    // 1..0 after walking into something that doesn't
  land?: number;    // 1..0 after coming to rest: a little squash
  will?: number;    // 0..1 how much it is I (eased, so that waking and slumping can be seen)
  wake?: number;    // 1..0 after it became I: the spark
  gaze?: [number, number]; // unit vector towards what it is looking at
  glare?: number;   // 0..1 a bright beam in his eyes
  // VYSE's idle business, chosen by Ambient (ambient.ts, runIdle): what he is doing, how far into it, how long it lasts
  idle?: string;    // "" for nothing just now; when undefined, vyse() falls back to its own simple round
  idleU?: number;   // seconds into it
  idleLen?: number; // seconds it lasts
  peer?: number;    // -1 / 1: which way (on screen) the nearest crystal or tablet is, for "peer"
  formed?: number;  // crystal: 1..0 after its sentence formed
  speaks?: boolean; // crystal: its sentence is in force
  reads?: boolean;  // crystal: its point has found a word (undefined: not in a room, drawn whole)
  track?: boolean;  // mirror on a rail: the room has laid the rail on the floor, so it is drawn on its carriage alone
  near?: number;    // loose tablet, crystal, scarab, mirror or glass: 0..1, someone who could push it stands beside it
  spin?: number;    // how far it still has to turn, in its own notches: 30 degrees for a mirror, 60 for the rest
  shore?: number;   // water: a bit for each of the six ways that is not water
  icon?: boolean;   // a small picture on a tablet, not the thing itself
  // the deeper world (RoomView works these out)
  act?: string;     // a one-off just done: "pounce" (cat), "snap" (crocodile), "glaze" (sand to glass), "quench" / "relight" (coal)
  since?: number;   // seconds since that act
  pose?: "stalk" | "sit" | "torn" | "sleep"; // cat
  sun?: boolean;    // standing in daylight
  lamp?: boolean;   // sleeper: in lamp light or beside a glow, so it moves every turn
  cold?: boolean;   // sleeper: cold, or beside a cold thing, so it does not move at all
  caught?: RGB;     // ice, steam: the lamp light caught in it
  slide?: number;   // 0..1 while it slides across the ice
  croc?: boolean;   // water: a crocodile lies in this hex (so the pool's own watcher keeps away)
  dry?: boolean;    // crocodile: drawn out of the water (a picture, or in the hand)
}

/** How far the flames of the thing being drawn lean in the room's draught (air.ts), -1..1; drawEnt sets it. */
let flameLean = 0;
export function drawFlame(c: C, x: number, y: number, r: number, t: number, seed = 0) {
  const n = (f: number, o: number) => Math.sin(t * f + seed * 1.7 + o) * 0.6 + Math.sin(t * f * 1.73 + seed * 2.9 + o * 2) * 0.4;
  // the draught: the tongues bow toward the open stair and flatten a little, the tip more than the root
  const ln = flameLean ? flameLean * (c.getTransform().a < 0 ? -1 : 1) * (0.85 + 0.15 * n(2.3, 5)) : 0;
  // three tongues, one inside the other, each with its own mind
  for (const [k, col, a] of [[1, "#f2601c", 0.92], [0.74, "#ffa32e", 1], [0.45, "#ffe98f", 1]] as const) {
    const w = r * 0.72 * k, h = r * (2.15 + 0.35 * n(11, k)) * (0.35 + 0.65 * k) * (1 - 0.18 * Math.abs(ln)), sw = r * 0.34 * n(6, k * 2) * k + ln * r * 1.1 * (0.6 + 0.4 * k), b = y + r * 0.42;
    const g = c.globalAlpha; c.globalAlpha = g * a; c.fillStyle = col; c.beginPath(); c.moveTo(x, b);
    c.bezierCurveTo(x - w * 1.35, b, x - w * 1.25, b - h * 0.42, x - w * 0.35 + sw * 0.4, b - h * 0.62); c.quadraticCurveTo(x - w * 0.1 + sw * 0.6, b - h * 0.78, x + sw, b - h);
    c.quadraticCurveTo(x + w * 0.35 + sw * 0.6, b - h * 0.72, x + w * 0.55 + sw * 0.3, b - h * 0.56); c.bezierCurveTo(x + w * 1.3, b - h * 0.34, x + w * 1.3, b, x, b); c.fill(); c.globalAlpha = g;
  }
  // a spark that gets away
  const p = (t * 1.1 + seed * 0.37) % 1.6;
  if (p < 1) { c.fillStyle = `rgba(255,196,90,${1 - p})`; c.beginPath(); c.arc(x + r * 0.7 * Math.sin(p * 5 + seed) + ln * r * 2.2 * p, y - r * (1.4 + p * 2), r * 0.09, 0, TAU); c.fill(); }
}


// ---------------------------------------------------------------------------------------- ankh


// ---------------------------------------------------------------------------------------- rock
interface Chip { x: number; y: number; r: number; pts: number[]; tone: string }
interface RockShape { o: number[]; i: number[]; tone: string[]; lit: boolean[]; chips: Chip[]; crack: number[][]; top: [string, string] }
const ROCKS = new Map<number, RockShape>();
const ROCK_N = 9;
const ROCK_DARK: RGB = [92, 80, 66], ROCK_LIGHT: RGB = [205, 192, 170];

/** How a boulder has split: each a line from near its top down its front, sometimes with a branch. */
const ROCK_CRACKS = [
  [[0, 0, 0.06, 0.09, 0.035, 0.15, 0.1, 0.26], [0.06, 0.09, 0.13, 0.11]],
  [[0.02, 0.02, 0.0, 0.1, 0.05, 0.16, 0.03, 0.27]],
  [[-0.04, 0.01, 0.03, 0.06, 0.05, 0.14, 0.13, 0.19], [0.05, 0.14, 0.01, 0.21]],
  [[0.05, 0.05, 0.02, 0.12, 0.08, 0.18, 0.07, 0.25], [0.02, 0.12, -0.05, 0.14]],
  [[0, 0.03, 0.07, 0.07, 0.12, 0.15]],
];

/** One boulder. Every rock is the same stone, but its outline, build, crack and rubble are its own, and stay its own. */
function rockShape(id: number): RockShape {
  let s = ROCKS.get(id);
  if (s) return s;
  const o: number[] = [], inn: number[] = [], tone: string[] = [], lit: boolean[] = [];
  const v = (k: number) => hash(id * 17.31 + k * 5.77) - 0.5; // this rock's own leanings
  const px = -0.06 + 0.07 * v(1), py = -0.1 + 0.05 * v(2); // the top of the boulder, towards the light
  const wide = 1.05 + 0.1 * v(3), high = 0.88 + 0.12 * v(4), turn = 0.6 * v(5), shade = 0.1 * v(6);
  for (let k = 0; k < ROCK_N; k++) {
    const a = (k / ROCK_N) * TAU + turn + (hash(id * 7.3 + k) - 0.5) * 0.36;
    const r = 0.325 + 0.075 * hash(id * 13.7 + k * 3.1);
    const ux = Math.cos(a) * r * wide;
    const uy = Math.min(0.31, 0.03 + Math.sin(a) * r * high);
    o.push(ux, uy);
    const f = 0.4 + 0.16 * hash(id * 5.1 + k * 1.7);
    inn.push(px + (ux - px) * f, py + (uy - py) * f);
  }
  for (let k = 0; k < ROCK_N; k++) {
    const k2 = (k + 1) % ROCK_N;
    const mx = (o[k * 2] + o[k2 * 2]) / 2 - px, my = (o[k * 2 + 1] + o[k2 * 2 + 1]) / 2 - py;
    const len = Math.hypot(mx, my) || 1;
    const b = -(mx * 0.62 + my * 0.78) / len; // 1 = faces the light
    tone.push(mixRGB(ROCK_DARK, ROCK_LIGHT, clamp01(0.42 + shade + 0.5 * b + (hash(id + k * 9.7) - 0.5) * 0.12)));
    lit.push(b > 0.25);
  }
  // rubble at its foot: two to five chips, in one or two loose heaps, wherever this one happened to shed them
  const chips: Chip[] = [], many = 2 + Math.floor(hash(id * 11.9 + 3) * 4), heap = 0.1 + 0.8 * hash(id * 4.7 + 1);
  for (let k = 0; k < many; k++) {
    const u = k % 3 === 2 ? 1 - heap : heap;
    const a = (Math.max(-0.04, Math.min(1.04, u + (hash(id * 6.1 + k * 3.7) - 0.5) * 0.4))) * Math.PI;
    const r = 0.018 + 0.026 * hash(id * 8.3 + k * 2.9) ** 1.5, sides = 5 + Math.floor(hash(id + k * 6.3) * 2), pts: number[] = [];
    for (let j = 0; j < sides; j++) {
      const q = (j / sides) * TAU + hash(id * 2.7 + k) * 3, w = 0.85 + 0.4 * hash(id * 9.1 + k * 7.7 + j);
      pts.push(Math.cos(q) * r * w * 1.2, Math.sin(q) * r * w * 0.85);
    }
    const out = 0.375 + 0.045 * hash(id * 5.9 + k * 8.1);
    chips.push({ x: Math.cos(a) * out, y: 0.17 + Math.sin(a) * (out - 0.2), r, pts, tone: mixRGB([150, 137, 116], [186, 173, 150], hash(id * 3.7 + k)) });
  }
  chips.sort((m, n) => m.y - n.y);
  // its crack: one of a few ways to split, sometimes the other way round
  const flip = hash(id * 12.7) < 0.5 ? -1 : 1, size = 0.85 + 0.3 * hash(id * 2.9), x0 = flip * 0.01 + 0.1 * v(7), y0 = -0.07 + 0.05 * v(8);
  const crack = ROCK_CRACKS[Math.floor(hash(id * 14.3 + 2) * ROCK_CRACKS.length)].map((l) => l.map((n, k) => (k % 2 ? y0 + n * size : x0 + flip * n * size)));
  const top: [string, string] = [mixRGB([214, 203, 180], [236, 227, 208], 0.55 + 4 * shade), mixRGB([170, 157, 132], [192, 179, 154], 0.5 + 4 * shade)];
  s = { o, i: inn, tone, lit, chips, crack, top };
  ROCKS.set(id, s);
  return s;
}

function rock(c: C, e: Ent, x: number, y: number, T: number) {
  const lw = outline(T);
  const s = rockShape(e.id);
  const n = ROCK_N;
  shadow(c, x + T * 0.02, y, T, 0.37, 0.42);
  c.lineJoin = "round"; c.lineCap = "round";
  // a little rubble at its foot
  c.strokeStyle = OUT; c.lineWidth = lw * 0.55;
  for (const h of s.chips) {
    const hx = x + h.x * T, hy = y + h.y * T;
    c.fillStyle = "rgba(24,12,0,0.28)";
    c.beginPath(); c.ellipse(hx + T * 0.008, hy + h.r * T * 0.7, h.r * T * 1.4, h.r * T * 0.6, 0, 0, TAU); c.fill();
    c.fillStyle = h.tone;
    c.beginPath(); for (let j = 0; j < h.pts.length; j += 2) c.lineTo(hx + h.pts[j] * T, hy + h.pts[j + 1] * T);
    c.closePath(); c.stroke(); c.fill();
    c.fillStyle = "rgba(255,250,235,0.5)";
    c.beginPath(); c.ellipse(hx - h.r * T * 0.3, hy - h.r * T * 0.25, h.r * T * 0.5, h.r * T * 0.28, 0.3, 0, TAU); c.fill();
  }
  const sil = () => {
    c.beginPath();
    for (let k = 0; k < n; k++) { const px = x + s.o[k * 2] * T, py = y + s.o[k * 2 + 1] * T; k ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.closePath();
  };
  c.strokeStyle = OUT; c.lineWidth = lw * 2; sil(); c.stroke();
  c.fillStyle = "#857967"; sil(); c.fill();
  // side facets, each with its own tone
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n;
    c.fillStyle = s.tone[k]; c.strokeStyle = s.tone[k]; c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(x + s.o[k * 2] * T, y + s.o[k * 2 + 1] * T); c.lineTo(x + s.o[k2 * 2] * T, y + s.o[k2 * 2 + 1] * T);
    c.lineTo(x + s.i[k2 * 2] * T, y + s.i[k2 * 2 + 1] * T); c.lineTo(x + s.i[k * 2] * T, y + s.i[k * 2 + 1] * T);
    c.closePath(); c.fill(); c.stroke();
  }
  // the top face
  const top = () => {
    c.beginPath();
    for (let k = 0; k < n; k++) { const px = x + s.i[k * 2] * T, py = y + s.i[k * 2 + 1] * T; k ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.closePath();
  };
  const g = c.createLinearGradient(x - T * 0.25, y - T * 0.3, x + T * 0.15, y + T * 0.1);
  g.addColorStop(0, s.top[0]); g.addColorStop(1, s.top[1]);
  c.fillStyle = g; top(); c.fill();
  // facet edges: a dark line everywhere, a light one where the edge catches the light
  c.strokeStyle = rgba(OUT, 0.22); c.lineWidth = Math.max(0.75, lw * 0.4);
  c.beginPath();
  for (let k = 0; k < n; k++) { c.moveTo(x + s.i[k * 2] * T, y + s.i[k * 2 + 1] * T); c.lineTo(x + s.o[k * 2] * T, y + s.o[k * 2 + 1] * T); }
  c.stroke();
  top(); c.stroke();
  c.strokeStyle = "rgba(255,250,235,0.6)"; c.lineWidth = Math.max(0.75, lw * 0.45);
  c.beginPath();
  for (let k = 0; k < n; k++) if (s.lit[k]) {
    const k2 = (k + 1) % n;
    c.moveTo(x + s.i[k * 2] * T, y + s.i[k * 2 + 1] * T); c.lineTo(x + s.i[k2 * 2] * T, y + s.i[k2 * 2 + 1] * T);
  }
  c.stroke();
  // a crack, pits and pale flecks
  c.save(); sil(); c.clip();
  const split = (l: number[], d: number) => { for (let k = 0; k < l.length; k += 2) (k ? c.lineTo(x + (l[k] + d) * T, y + (l[k + 1] + d * 0.4) * T) : c.moveTo(x + (l[k] + d) * T, y + (l[k + 1] + d * 0.4) * T)); };
  c.strokeStyle = rgba(OUT, 0.5); c.lineWidth = Math.max(0.75, lw * 0.45);
  c.beginPath(); for (const l of s.crack) split(l, 0); c.stroke();
  c.strokeStyle = "rgba(255,250,235,0.35)";
  c.beginPath(); split(s.crack[0].slice(0, 4), 0.012); c.stroke();
  for (let k = 0; k < 9; k++) {
    const a = hash(e.id * 1.9 + k * 4.1) * TAU, r = Math.sqrt(hash(e.id * 3.3 + k * 2.3)) * T * 0.3;
    const px = x + Math.cos(a) * r, py = y + T * 0.02 + Math.sin(a) * r * 0.85;
    c.fillStyle = k % 3 ? "rgba(50,35,20,0.28)" : "rgba(255,250,235,0.45)";
    c.beginPath(); c.arc(px, py, T * (0.008 + 0.008 * hash(k + e.id)), 0, TAU); c.fill();
  }
  // weight: the foot of the stone is in its own shade
  const bg = c.createLinearGradient(0, y + T * 0.12, 0, y + T * 0.33);
  bg.addColorStop(0, "rgba(40,24,8,0)"); bg.addColorStop(1, "rgba(40,24,8,0.38)");
  c.fillStyle = bg; c.fillRect(x - T * 0.45, y + T * 0.12, T * 0.9, T * 0.25);
  c.restore();
}

// -------------------------------------------------------------------------------------- scarab
function scarab(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const you = has(e, Q.I);
  const m = L.moving ?? 0;
  const lw = outline(T);
  const rot = Math.PI / 2 + (e.dir * Math.PI) / 3;
  const tall = has(e, Q.TALL), up = tall ? T * (0.22 + 0.012 * Math.sin(L.t * 1.7 + e.id)) : 0;
  if (tall) {
    // made tall, it rears up on long legs: a long shadow falls away down and right, and the stilts reach the floor
    c.save(); c.translate(x + T * 0.12, y + T * 0.16); c.rotate(0.6);
    c.fillStyle = "rgba(24,12,0,0.16)"; c.beginPath(); c.ellipse(0, 0, T * 0.36, T * 0.2, 0, 0, TAU); c.fill();
    c.fillStyle = "rgba(24,12,0,0.22)"; c.beginPath(); c.ellipse(-T * 0.04, 0, T * 0.24, T * 0.13, 0, 0, TAU); c.fill();
    c.restore();
    c.strokeStyle = OUT; c.lineCap = "round";
    for (const [dx, dy] of [[-0.26, 0.06], [0.26, 0.06], [-0.2, 0.22], [0.2, 0.22]]) {
      const kx = x + dx * T * 0.85, ky = y - up * 0.55 + dy * T * 0.2;
      c.beginPath(); c.moveTo(x + dx * T * 0.35, y - up + dy * T * 0.3); c.lineTo(kx, ky); c.lineTo(x + dx * T, y + dy * T * 0.55);
      c.strokeStyle = OUT; c.lineWidth = outline(T) * 2.6; c.stroke(); c.strokeStyle = "#5fb3a6"; c.lineWidth = outline(T) * 1.1; c.stroke();
      c.fillStyle = "rgba(24,12,0,0.3)"; c.beginPath(); c.ellipse(x + dx * T, y + dy * T * 0.55 + T * 0.01, T * 0.03, T * 0.014, 0, 0, TAU); c.fill();
    }
    y -= up;
  } else {
    // it is seen from above, so its shadow lies just under it, a little down and right
    c.fillStyle = "rgba(24,12,0,0.2)";
    c.beginPath(); c.ellipse(x + T * 0.03, y + T * 0.05, T * 0.25, T * 0.24, 0, 0, TAU); c.fill();
    c.fillStyle = "rgba(24,12,0,0.2)";
    c.beginPath(); c.ellipse(x + T * 0.025, y + T * 0.04, T * 0.19, T * 0.19, 0, 0, TAU); c.fill();
  }
  // someone who could push it stands beside it: it braces, up off the floor on scrabbling legs, its shadow left below
  const near = L.icon || m ? 0 : L.near ?? 0;
  if (near > 0.01) y -= near * T * (0.05 + 0.012 * Math.sin(L.t * 5 + e.id));
  if (you) glow(c, x, y, T * 0.46, [90, 240, 215], 0.3 + 0.08 * Math.sin(L.t * 2.4));
  c.save();
  c.translate(x, y);
  if (tall) c.scale(1.18, 1.18);
  c.rotate(rot + (m ? Math.sin(m * TAU * 2) * 0.07 : near * 0.08 * Math.sin(L.t * 3.1 + e.id)));
  if (near > 0.01) c.scale(1 + 0.05 * near, 1 + 0.05 * near);
  // the light comes from the top left of the screen whichever way the beetle points
  const lx = -0.707 * Math.cos(rot) - 0.707 * Math.sin(rot), ly = 0.707 * Math.sin(rot) - 0.707 * Math.cos(rot);
  c.lineCap = "round"; c.lineJoin = "round";
  // six legs in two tripods; they scuttle when it walks and shift a little when it waits
  const clean = m || L.icon ? 0 : kit.ease(0.55, 0.75, Math.sin(L.t * 0.5 + e.id * 1.9));
  const ay = [-0.085, 0.01, 0.1], fx = [0.265, 0.3, 0.26], fy = [-0.2, 0.035, 0.25];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const grp = (k + (s > 0 ? 1 : 0)) % 2;
    const sw = m ? Math.sin(m * TAU * 2 + grp * Math.PI) * 0.06 : Math.sin(L.t * 1.3 + e.id + k * 2 + s) * 0.006 + near * Math.sin(L.t * 11 + grp * Math.PI) * 0.035;
    const ax = s * T * 0.1, ayy = T * ay[k];
    let tx = s * T * fx[k], ty = T * (fy[k] + sw);
    if (k === 0 && clean > 0) { const g = s * Math.sin(L.t * 13); tx += (s * T * (0.075 + 0.02 * g) - tx) * clean; ty += (-T * (0.285 + 0.025 * g) - ty) * clean; }
    const kx = (ax + tx) / 2 + s * T * 0.045, ky = (ayy + ty) / 2 - T * (k === 2 ? -0.02 : 0.03) + T * sw * 0.3;
    c.strokeStyle = OUT; c.lineWidth = lw * 1.5;
    c.beginPath(); c.moveTo(ax, ayy); c.lineTo(kx, ky); c.stroke();
    c.lineWidth = lw * 1.0;
    c.beginPath(); c.moveTo(kx, ky); c.lineTo(tx, ty); c.stroke();
    c.lineWidth = lw * 0.6;
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + s * T * 0.025, ty + T * (k === 0 ? -0.025 : 0.025)); c.stroke();
  }
  // antennae
  const twitch = Math.sin(L.t * 2.3 + e.id) * 0.012 + Math.pow(Math.max(0, Math.sin(L.t * 0.9 + e.id * 2)), 12) * Math.sin(L.t * 30) * 0.012;
  c.strokeStyle = OUT; c.lineWidth = lw * 0.7;
  for (const s of [-1, 1]) {
    const ex = s * T * (0.095 + twitch * s), ey = -T * (0.315 + twitch);
    c.beginPath(); c.moveTo(s * T * 0.035, -T * 0.235); c.quadraticCurveTo(s * T * 0.05, -T * 0.3, ex, ey); c.stroke();
    c.fillStyle = OUT; c.beginPath(); c.arc(ex, ey, T * 0.016, 0, TAU); c.fill();
  }
  // head, with the toothed front edge
  c.fillStyle = you ? "#1b6f68" : "#12514d"; c.strokeStyle = OUT; c.lineWidth = lw;
  c.beginPath();
  c.moveTo(-T * 0.085, -T * 0.17);
  c.lineTo(-T * 0.08, -T * 0.235); c.lineTo(-T * 0.05, -T * 0.225); c.lineTo(-T * 0.035, -T * 0.265); c.lineTo(-T * 0.012, -T * 0.24);
  c.lineTo(T * 0.012, -T * 0.24); c.lineTo(T * 0.035, -T * 0.265); c.lineTo(T * 0.05, -T * 0.225); c.lineTo(T * 0.08, -T * 0.235);
  c.lineTo(T * 0.085, -T * 0.17);
  c.closePath(); c.fill(); c.stroke();
  // wing cases
  const wings = () => {
    c.beginPath();
    c.moveTo(-T * 0.155, -T * 0.045);
    c.bezierCurveTo(-T * 0.2, T * 0.1, -T * 0.11, T * 0.265, 0, T * 0.27);
    c.bezierCurveTo(T * 0.11, T * 0.265, T * 0.2, T * 0.1, T * 0.155, -T * 0.045);
    c.quadraticCurveTo(0, -T * 0.09, -T * 0.155, -T * 0.045);
    c.closePath();
  };
  const shift = Math.sin(L.t * 0.7 + e.id) * 0.05;
  const cxw = 0, cyw = T * 0.1;
  const g = c.createLinearGradient(cxw + lx * T * 0.2, cyw + ly * T * 0.2, cxw - lx * T * 0.2, cyw - ly * T * 0.2);
  g.addColorStop(0, you ? "#d6fff4" : "#9cf2e0");
  g.addColorStop(0.22 + shift, you ? "#48e0c8" : "#2bbfaa");
  g.addColorStop(0.5 + shift, you ? "#1fa7a0" : "#168b86");
  g.addColorStop(0.74 + shift * 0.5, you ? "#2b78b0" : "#1c5f8c");
  g.addColorStop(0.9, you ? "#5a5ab8" : "#3d4590");
  g.addColorStop(1, "#1a2c55");
  c.strokeStyle = OUT; c.lineWidth = lw * 2; wings(); c.stroke();
  c.fillStyle = g; wings(); c.fill();
  c.save(); wings(); c.clip();
  // a green-gold sheen that wanders, ridges along each case, the seam between them
  const sx = -lx * T * (0.06 + 0.05 * Math.sin(L.t * 0.9 + e.id)), sy = cyw - ly * T * 0.05;
  const sg = c.createRadialGradient(sx, sy, 0, sx, sy, T * 0.15);
  sg.addColorStop(0, "rgba(210,255,140,0.42)"); sg.addColorStop(1, "rgba(210,255,140,0)");
  c.fillStyle = sg; c.fillRect(-T * 0.2, -T * 0.1, T * 0.4, T * 0.4);
  c.strokeStyle = "rgba(4,40,50,0.4)"; c.lineWidth = Math.max(0.75, lw * 0.45);
  c.beginPath();
  for (const s of [-1, 1]) for (const r of [0.055, 0.105]) {
    c.moveTo(s * T * r, -T * 0.05); c.quadraticCurveTo(s * T * (r + 0.035), T * 0.1, s * T * r * 0.55, T * 0.25);
  }
  c.stroke();
  // the rim towards the light
  c.strokeStyle = you ? "rgba(255,236,160,0.9)" : "rgba(220,255,245,0.55)"; c.lineWidth = lw * 1.1;
  c.translate(-lx * T * 0.012, -ly * T * 0.012);
  wings(); c.stroke();
  c.restore();
  c.strokeStyle = OUT; c.lineWidth = lw * 0.8;
  c.beginPath(); c.moveTo(0, -T * 0.06); c.lineTo(0, T * 0.265); c.stroke();
  // the shield behind the head
  const shield = () => { c.beginPath(); c.ellipse(0, -T * 0.105, T * 0.14, T * 0.082, 0, 0, TAU); };
  const pg = c.createLinearGradient(lx * T * 0.14, -T * 0.105 + ly * T * 0.09, -lx * T * 0.14, -T * 0.105 - ly * T * 0.09);
  pg.addColorStop(0, you ? "#a8fbe9" : "#6fdcca"); pg.addColorStop(0.45, you ? "#1f9f95" : "#157a74"); pg.addColorStop(1, "#0b3f47");
  c.fillStyle = pg; c.strokeStyle = OUT; c.lineWidth = lw; shield(); c.fill(); c.stroke();
  if (you) {
    // the sun it rolls, in gold
    c.fillStyle = "#ffd978"; c.strokeStyle = rgba(OUT, 0.7); c.lineWidth = lw * 0.5;
    c.beginPath(); c.arc(0, -T * 0.105, T * 0.035, 0, TAU); c.fill(); c.stroke();
  } else {
    c.strokeStyle = "rgba(4,40,50,0.4)"; c.lineWidth = Math.max(0.75, lw * 0.45);
    c.beginPath(); c.moveTo(0, -T * 0.17); c.lineTo(0, -T * 0.05); c.stroke();
  }
  // eyes
  c.fillStyle = "#061c1c";
  for (const s of [-1, 1]) { c.beginPath(); c.arc(s * T * 0.068, -T * 0.2, T * 0.015, 0, TAU); c.fill(); }
  if (you) openEyes(c, e, 0, -T * 0.2, T, L, 0.07);
  // wet highlights
  c.fillStyle = `rgba(255,255,255,${you ? 0.8 : 0.6})`;
  for (const s of [-1, 1]) {
    c.beginPath(); c.ellipse(s * T * 0.075 + lx * T * 0.035, T * 0.07 + ly * T * 0.07, T * 0.03, T * 0.014, Math.atan2(ly, lx) + Math.PI / 2, 0, TAU); c.fill();
  }
  c.beginPath(); c.ellipse(lx * T * 0.06, -T * 0.105 + ly * T * 0.035, T * 0.028, T * 0.012, Math.atan2(ly, lx) + Math.PI / 2, 0, TAU); c.fill();
  c.restore();
}

// -------------------------------------------------------------------------------------- statue
function statue(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = outline(T);
  const live = has(e, Q.WALK), evil = has(e, Q.HOT | Q.DEADLY | Q.DEVOURS), you = has(e, Q.I);
  const awake = live || evil || you;
  const eye: RGB = evil ? [255, 62, 48] : you ? [255, 214, 100] : [100, 245, 225];
  const pulse = evil ? 0.72 + 0.2 * Math.sin(L.t * 7) + 0.08 * Math.sin(L.t * 23 + e.id) : 0.8 + 0.2 * Math.sin(L.t * 2.2 + e.id);
  shadow(c, x + T * 0.02, y + T * 0.025, T, 0.34, 0.46);
  c.lineJoin = "round"; c.lineCap = "round";
  c.strokeStyle = OUT; c.lineWidth = lw;
  const stone = (x0: number, x1: number) => {
    const g = c.createLinearGradient(x + T * x0, 0, x + T * x1, 0);
    g.addColorStop(0, "#d3c3a0"); g.addColorStop(0.45, "#ab9871"); g.addColorStop(1, "#77654a");
    return g;
  };
  kit.unit(c, x, y + T * 0.1, T, 1, () => facing(c, T, 0.82, e.dir + (L.spin ?? 0), ["#e6d6b0", "#ab976e", "#6a583c"], awake ? rgba(eye, 1) : "#e0ae4c"));
  // the back of the throne
  c.lineWidth = lw; c.strokeStyle = OUT; c.fillStyle = "#6f5e45";
  rr(c, x - T * 0.215, y - T * 0.13, T * 0.43, T * 0.36, T * 0.03); c.fill(); c.stroke();
  // plinth: a lit top face, a front with the facing mark cut into it
  const plinth = () => rr(c, x - T * 0.29, y + T * 0.205, T * 0.58, T * 0.195, T * 0.02);
  const pg = c.createLinearGradient(0, y + T * 0.2, 0, y + T * 0.4);
  pg.addColorStop(0, "#e0d2b0"); pg.addColorStop(0.2, "#dccdaa"); pg.addColorStop(0.24, "#a8946c"); pg.addColorStop(1, "#7d6a4b");
  c.fillStyle = pg; plinth(); c.fill();
  bevel(c, plinth, Math.max(0.8, T * 0.012), "rgba(255,250,230,0.5)", "rgba(40,20,0,0.35)");
  plinth(); c.stroke();
  // torso
  const torso = () => {
    c.beginPath();
    c.moveTo(x - T * 0.15, y - T * 0.17); c.lineTo(x + T * 0.15, y - T * 0.17);
    c.lineTo(x + T * 0.12, y + T * 0.03); c.lineTo(x - T * 0.12, y + T * 0.03); c.closePath();
  };
  c.fillStyle = stone(-0.17, 0.17); torso(); c.fill(); c.stroke();
  // the broad collar, its paint faded
  c.save(); torso(); c.clip();
  c.fillStyle = "#c7a352"; c.beginPath(); c.ellipse(x, y - T * 0.2, T * 0.135, T * 0.115, 0, 0, TAU); c.fill();
  c.fillStyle = "#3e8d88"; c.beginPath(); c.ellipse(x, y - T * 0.2, T * 0.11, T * 0.09, 0, 0, TAU); c.fill();
  c.fillStyle = "#c7a352"; c.beginPath(); c.ellipse(x, y - T * 0.2, T * 0.085, T * 0.065, 0, 0, TAU); c.fill();
  c.strokeStyle = rgba(OUT, 0.45); c.lineWidth = lw * 0.5;
  c.beginPath(); c.ellipse(x, y - T * 0.2, T * 0.135, T * 0.115, 0, 0, TAU); c.stroke();
  c.restore();
  // lap and shins
  const legs = () => rr(c, x - T * 0.175, y - T * 0.005, T * 0.35, T * 0.215, T * 0.04);
  const lg = c.createLinearGradient(0, y - T * 0.01, 0, y + T * 0.21);
  lg.addColorStop(0, "#decfae"); lg.addColorStop(0.24, "#d2c19c"); lg.addColorStop(0.3, "#b09c75"); lg.addColorStop(1, "#8c7955");
  c.strokeStyle = OUT; c.lineWidth = lw;
  c.fillStyle = lg; legs(); c.fill();
  c.save(); legs(); c.clip();
  c.fillStyle = "rgba(60,35,10,0.22)"; c.fillRect(x + T * 0.06, y - T * 0.02, T * 0.13, T * 0.25); // the side away from the light
  c.fillStyle = "rgba(255,250,230,0.25)"; c.fillRect(x - T * 0.18, y + T * 0.165, T * 0.36, T * 0.05); // the feet
  c.restore();
  legs(); c.stroke();
  c.strokeStyle = rgba(OUT, 0.6); c.lineWidth = lw * 0.6;
  c.beginPath(); c.moveTo(x, y + T * 0.05); c.lineTo(x, y + T * 0.2);
  c.moveTo(x - T * 0.16, y + T * 0.165); c.lineTo(x + T * 0.16, y + T * 0.165); c.stroke();
  // arms: down from the shoulders, hands flat on the knees
  for (const s of [-1, 1]) {
    const arm = () => {
      c.beginPath(); c.moveTo(x + s * T * 0.165, y - T * 0.125); c.lineTo(x + s * T * 0.175, y - T * 0.03); c.lineTo(x + s * T * 0.115, y + T * 0.025);
    };
    c.strokeStyle = OUT; c.lineWidth = T * 0.078 + lw; arm(); c.stroke();
    c.strokeStyle = s < 0 ? "#d0bf9a" : "#917e5c"; c.lineWidth = T * 0.078 - lw; arm(); c.stroke();
  }
  // nemes headdress: gold cloth with blue-green stripes
  const nemes = () => {
    c.beginPath();
    c.moveTo(x - T * 0.085, y - T * 0.405);
    c.quadraticCurveTo(x, y - T * 0.485, x + T * 0.085, y - T * 0.405);
    c.lineTo(x + T * 0.205, y - T * 0.215);
    c.lineTo(x + T * 0.185, y - T * 0.055); c.lineTo(x + T * 0.09, y - T * 0.055);
    c.lineTo(x + T * 0.07, y - T * 0.2); c.lineTo(x - T * 0.07, y - T * 0.2);
    c.lineTo(x - T * 0.09, y - T * 0.055); c.lineTo(x - T * 0.185, y - T * 0.055);
    c.lineTo(x - T * 0.205, y - T * 0.215);
    c.closePath();
  };
  const ng = c.createLinearGradient(x - T * 0.2, 0, x + T * 0.2, 0);
  ng.addColorStop(0, "#ecd088"); ng.addColorStop(0.5, "#cba553"); ng.addColorStop(1, "#96732f");
  c.strokeStyle = OUT; c.lineWidth = lw * 2; nemes(); c.stroke();
  c.fillStyle = ng; nemes(); c.fill();
  c.save(); nemes(); c.clip();
  c.strokeStyle = "#2f7d80"; c.lineWidth = T * 0.024; c.lineCap = "butt";
  c.beginPath();
  for (let k = 0; k < 8; k++) {
    const yy = y - T * (0.075 + k * 0.052);
    // the stripes sag a little towards the shoulders
    c.moveTo(x - T * 0.23, yy + T * 0.03); c.quadraticCurveTo(x, yy - T * 0.035, x + T * 0.23, yy + T * 0.03);
  }
  c.stroke();
  c.fillStyle = "rgba(60,35,10,0.25)"; c.fillRect(x + T * 0.09, y - T * 0.5, T * 0.15, T * 0.5);
  c.restore();
  bevel(c, nemes, Math.max(0.8, T * 0.012), "rgba(255,248,215,0.55)", "rgba(40,20,0,0.3)");
  // face
  const face = () => {
    c.beginPath();
    c.moveTo(x - T * 0.08, y - T * 0.34);
    c.lineTo(x + T * 0.08, y - T * 0.34);
    c.bezierCurveTo(x + T * 0.085, y - T * 0.24, x + T * 0.05, y - T * 0.175, x, y - T * 0.17);
    c.bezierCurveTo(x - T * 0.05, y - T * 0.175, x - T * 0.085, y - T * 0.24, x - T * 0.08, y - T * 0.34);
    c.closePath();
  };
  c.strokeStyle = OUT; c.lineWidth = lw; c.lineCap = "round";
  c.fillStyle = stone(-0.09, 0.1); face(); c.fill(); c.stroke();
  // the false beard, and the band of the headdress across the brow with its cobra
  c.fillStyle = "#b8944a"; c.lineWidth = lw * 0.7;
  c.beginPath(); c.moveTo(x - T * 0.022, y - T * 0.178); c.lineTo(x + T * 0.022, y - T * 0.178); c.lineTo(x + T * 0.016, y - T * 0.105); c.lineTo(x - T * 0.016, y - T * 0.105); c.closePath();
  c.fill(); c.stroke();
  c.fillStyle = "#e6c877"; c.lineWidth = lw * 0.7;
  c.beginPath(); c.rect(x - T * 0.088, y - T * 0.365, T * 0.176, T * 0.034); c.fill(); c.stroke();
  c.fillStyle = "#f3d98c";
  c.beginPath(); c.ellipse(x, y - T * 0.385, T * 0.022, T * 0.032, 0, 0, TAU); c.fill(); c.stroke();
  // brow, nose and mouth; the face is in its own shade under the cloth
  c.strokeStyle = rgba(OUT, 0.55); c.lineWidth = Math.max(0.75, lw * 0.5);
  c.beginPath();
  c.moveTo(x, y - T * 0.275); c.lineTo(x, y - T * 0.235);
  c.moveTo(x - T * 0.022, y - T * 0.208); c.lineTo(x + T * 0.022, y - T * 0.208);
  c.stroke();
  // eyes: carved slits when it is only stone, burning when a law wakes it
  if (awake) {
    for (const s of [-1, 1]) glow(c, x + s * T * 0.036, y - T * 0.288, T * 0.11, eye, 0.7 * pulse);
    c.fillStyle = OUT;
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * T * 0.036, y - T * 0.288, T * 0.03, T * 0.02, 0, 0, TAU); c.fill(); }
    c.fillStyle = rgba(eye, 1);
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * T * 0.036 + (L.gaze ? L.gaze[0] * T * 0.007 : 0), y - T * 0.288, T * 0.017, T * 0.014, 0, 0, TAU); c.fill(); }
    c.fillStyle = `rgba(255,255,255,${0.75 * pulse})`;
    for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * T * 0.036, y - T * 0.288, T * 0.007, 0, TAU); c.fill(); }
    // the light of the eyes spills down the chest
    glow(c, x, y - T * 0.2, T * 0.26, eye, 0.16 * pulse);
  } else {
    c.strokeStyle = rgba(OUT, 0.8); c.lineWidth = Math.max(1, lw * 0.6);
    c.beginPath();
    for (const s of [-1, 1]) { c.moveTo(x + s * T * 0.018, y - T * 0.288); c.lineTo(x + s * T * 0.056, y - T * 0.288); }
    c.stroke();
    if (L.gaze) { c.fillStyle = "#efe2c0"; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * T * 0.037 + L.gaze[0] * T * 0.013, y - T * 0.288 + L.gaze[1] * T * 0.003, T * 0.0085, 0, TAU); c.fill(); } }
  }
}

// ---------------------------------------------------------------------------------------- door
function door(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const o = clamp01(L.open ?? 0);
  const k = o * o * (3 - 2 * o);
  const lw = outline(T);
  const w = T * 0.4, h = T * 0.53;
  c.lineJoin = "round";
  if (k > 0.55 && k < 0.98) x += Math.sin(L.t * 70 + e.id) * T * 0.008; // it shudders before it goes
  // the doorway: dark behind shut leaves, only a worn sill once they have swung away
  if (k < 0.5) shadow(c, x, y + T * 0.08, T, 0.42 * (1 - k), 0.3);
  c.fillStyle = `rgba(14,8,2,${0.55 - 0.4 * k})`;
  c.beginPath(); hexPath(c, x, y, T * 0.86); c.fill();
  c.save(); c.beginPath(); hexPath(c, x, y, T * 0.86); c.clip();
  if (k > 0.02) {
    alpha(c, k);
    c.strokeStyle = "rgba(255,236,190,0.35)"; c.lineWidth = Math.max(1, T * 0.014);
    c.beginPath(); c.moveTo(x, y - T * 0.42); c.lineTo(x, y + T * 0.42); c.stroke();
    alpha(c, 1);
  }
  const kk = 1 - k * 0.87; // how wide each leaf looks: it turns on its post until it is edge on
  for (const s of [-1, 1]) {
    const hx = x + s * T * 0.4; // the hinge
    // the shade each leaf throws on the sill
    if (k > 0.02 && k < 0.98) {
      const ex = hx - s * w * kk;
      const sg = c.createLinearGradient(ex, 0, ex - s * T * 0.1, 0);
      sg.addColorStop(0, `rgba(0,0,0,${0.3 * Math.sin(k * Math.PI)})`); sg.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = sg; c.fillRect(Math.min(ex, ex - s * T * 0.1), y - h, T * 0.1, h * 2);
    }
    c.save();
    c.translate(hx, y); c.scale(-s * kk, 1); // from here x runs 0 (hinge) .. w (meeting edge)
    const g = c.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, "#b9824a"); g.addColorStop(0.5, "#a06a36"); g.addColorStop(1, "#7f5027");
    c.fillStyle = g; c.fillRect(0, -h, w, h * 2);
    // planks and grain
    c.strokeStyle = rgba(OUT, 0.42); c.lineWidth = Math.max(1, lw * 0.5);
    c.beginPath();
    for (const f of [1 / 3, 2 / 3]) { c.moveTo(w * f, -h); c.lineTo(w * f, h); }
    c.stroke();
    c.strokeStyle = "rgba(255,225,170,0.22)";
    c.beginPath();
    for (const f of [1 / 3, 2 / 3]) { c.moveTo(w * f + lw * 0.6, -h); c.lineTo(w * f + lw * 0.6, h); }
    c.stroke();
    c.strokeStyle = "rgba(60,30,8,0.28)"; c.lineWidth = Math.max(0.75, lw * 0.35);
    c.beginPath();
    for (let q = 0; q < 7; q++) {
      const gx = w * (0.08 + 0.84 * hash(e.id * 3.1 + q * 7.7 + s)), gy = h * (hash(e.id + q * 3.3 + s * 2) * 1.6 - 0.8);
      c.moveTo(gx, gy - h * 0.09); c.lineTo(gx, gy + h * 0.09);
    }
    c.stroke();
    // bronze bands with rivets
    for (const by of [-0.265, 0.265]) {
      const bg = c.createLinearGradient(0, T * by - T * 0.04, 0, T * by + T * 0.04);
      bg.addColorStop(0, "#f6dc92"); bg.addColorStop(0.35, "#d9a94a"); bg.addColorStop(1, "#8a6222");
      c.fillStyle = bg; c.fillRect(0, T * by - T * 0.04, w, T * 0.08);
      c.strokeStyle = OUT; c.lineWidth = lw * 0.7;
      c.beginPath(); c.moveTo(0, T * by - T * 0.04); c.lineTo(w, T * by - T * 0.04); c.moveTo(0, T * by + T * 0.04); c.lineTo(w, T * by + T * 0.04); c.stroke();
      for (const f of [0.17, 0.5, 0.83]) {
        c.fillStyle = "#6b4a18"; c.beginPath(); c.arc(w * f, T * by + T * 0.004, T * 0.017, 0, TAU); c.fill();
        c.fillStyle = "#fff0b8"; c.beginPath(); c.arc(w * f - T * 0.004, T * by - T * 0.004, T * 0.009, 0, TAU); c.fill();
      }
    }
    // half of the sun disc that seals the door
    c.fillStyle = "#e9b94e"; c.beginPath(); c.arc(w, 0, T * 0.105, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fill();
    c.strokeStyle = OUT; c.lineWidth = lw * 0.8; c.beginPath(); c.arc(w, 0, T * 0.105, Math.PI / 2, Math.PI * 1.5); c.stroke();
    c.fillStyle = "#fbe39a"; c.beginPath(); c.arc(w, 0, T * 0.07, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fill();
    c.fillStyle = "#2f9c94"; c.beginPath(); c.arc(w, 0, T * 0.038, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fill();
    c.strokeStyle = rgba(OUT, 0.7); c.lineWidth = lw * 0.5; c.beginPath(); c.arc(w, 0, T * 0.038, Math.PI / 2, Math.PI * 1.5); c.stroke();
    // the leaf turns out of the light as it opens; the left one is the brighter of the two
    c.fillStyle = `rgba(20,10,0,${0.5 * k + (s > 0 ? 0.1 : 0)})`; c.fillRect(0, -h, w, h * 2);
    const hg = c.createLinearGradient(0, -h, 0, -h + T * 0.12);
    hg.addColorStop(0, "rgba(255,240,200,0.28)"); hg.addColorStop(1, "rgba(255,240,200,0)");
    c.fillStyle = hg; c.fillRect(0, -h, w, T * 0.12);
    c.restore();
    c.strokeStyle = OUT; c.lineWidth = lw;
    c.beginPath(); c.rect(Math.min(hx, hx - s * w * kk), y - h, w * kk, h * 2); c.stroke();
  }
  // the seam where the leaves meet
  if (k < 0.03) { c.strokeStyle = OUT; c.lineWidth = lw * 0.8; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x, y + h); c.stroke(); }
  c.restore();
  // the ring it is hung in: heavy while it is shut, only a line in the floor when it is not
  const rw = T * (0.034 + 0.05 * (1 - k)), rg = c.createLinearGradient(x - T * 0.4, y - T * 0.5, x + T * 0.4, y + T * 0.5);
  rg.addColorStop(0, "#ffdf96"); rg.addColorStop(0.5, "#b8822f"); rg.addColorStop(1, "#6b4719");
  c.strokeStyle = rgba(OUT, 1 - 0.45 * k); c.lineWidth = rw + lw * 1.7; c.beginPath(); hexPath(c, x, y, T * 0.88); c.stroke();
  c.strokeStyle = rg; c.lineWidth = rw; c.stroke();
  // hinges of a seamless metal nobody has a name for
  for (const s of [-1, 1]) for (const q of [-1, 1]) { const hx = x + s * T * 0.44, hy = y + q * T * 0.13; c.fillStyle = OUT; rr(c, hx - T * 0.05, hy - T * 0.055, T * 0.1, T * 0.11, T * 0.03); c.fill(); c.fillStyle = "#bfe3e6"; rr(c, hx - T * 0.028, hy - T * 0.034, T * 0.056, T * 0.068, T * 0.018); c.fill(); }
  // shut: now and then the seal catches the light
  if (k < 0.1) {
    const tw = Math.pow(Math.max(0, Math.sin(L.t * 1.1 + e.id * 2.3)), 14);
    glint(c, x - T * 0.06, y - T * 0.065, T * 0.075, tw * (1 - k * 10), "255,252,225");
  }
}

export function fitWord(c: C, word: string, maxW: number, maxPx: number, weight = 800) {
  let px = maxPx;
  c.font = `${weight} ${px}px ${FONT_MONO}`;
  const w = c.measureText(word).width;
  if (w > maxW) { px = Math.max(5, (px * maxW) / w); c.font = `${weight} ${px}px ${FONT_MONO}`; }
  return px;
}


// --------------------------------------------------------------------------------------- glyph

// -------------------------------------------------------------------------------------- mirror

// --------------------------------------------------------------------------------------- glass

// ---------------------------------------------------------------------------------------- star

// ---------------------------------------------------------------------------------------- rats


// ---------------------------------------------------------------------------------------- sand
export function sand(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = outline(T);
  c.lineJoin = "round"; c.lineCap = "round";
  // spilled grains around the heap
  c.fillStyle = "rgba(24,12,0,0.2)";
  c.beginPath(); c.ellipse(x + T * 0.02, y + T * 0.27, T * 0.4, T * 0.075, 0, 0, TAU); c.fill();
  for (let k = 0; k < 12; k++) {
    const a = hash(e.id * 3.7 + k * 1.9) * TAU, r = 0.32 + 0.12 * hash(e.id + k * 4.3);
    c.fillStyle = k % 2 ? "#f1dc9c" : "#b08f4c";
    c.beginPath(); c.arc(x + Math.cos(a) * T * r, y + T * 0.25 + Math.sin(a) * T * r * 0.22, T * 0.011, 0, TAU); c.fill();
  }
  const heap = () => {
    c.beginPath();
    c.moveTo(x - T * 0.37, y + T * 0.27);
    c.bezierCurveTo(x - T * 0.26, y + T * 0.2, x - T * 0.16, y - T * 0.13, x - T * 0.04, y - T * 0.17);
    c.bezierCurveTo(x + T * 0.07, y - T * 0.18, x + T * 0.2, y + T * 0.13, x + T * 0.38, y + T * 0.27);
    c.quadraticCurveTo(x, y + T * 0.33, x - T * 0.37, y + T * 0.27);
    c.closePath();
  };
  c.strokeStyle = OUT; c.lineWidth = lw * 2; heap(); c.stroke();
  const g = c.createLinearGradient(x - T * 0.3, y - T * 0.15, x + T * 0.3, y + T * 0.3);
  g.addColorStop(0, "#fbeab4"); g.addColorStop(0.5, "#ecd086"); g.addColorStop(1, "#c9a55c");
  c.fillStyle = g; heap(); c.fill();
  c.save(); heap(); c.clip();
  // the side away from the light, past a wandering ridge
  c.fillStyle = "rgba(150,100,35,0.32)";
  c.beginPath();
  c.moveTo(x - T * 0.04, y - T * 0.19);
  c.bezierCurveTo(x + T * 0.03, y - T * 0.02, x - T * 0.03, y + T * 0.1, x + T * 0.08, y + T * 0.32);
  c.lineTo(x + T * 0.45, y + T * 0.32); c.lineTo(x + T * 0.3, y - T * 0.2);
  c.closePath(); c.fill();
  // wind ripples
  c.strokeStyle = "rgba(255,250,225,0.55)"; c.lineWidth = Math.max(0.75, lw * 0.5);
  c.beginPath();
  c.moveTo(x - T * 0.27, y + T * 0.2); c.quadraticCurveTo(x - T * 0.17, y + T * 0.08, x - T * 0.06, y + T * 0.15);
  c.moveTo(x - T * 0.19, y + T * 0.07); c.quadraticCurveTo(x - T * 0.12, y - T * 0.03, x - T * 0.045, y + T * 0.02);
  c.stroke();
  c.strokeStyle = "rgba(120,80,25,0.35)";
  c.beginPath();
  c.moveTo(x + T * 0.1, y + T * 0.1); c.quadraticCurveTo(x + T * 0.17, y + T * 0.13, x + T * 0.22, y + T * 0.22);
  c.moveTo(x - T * 0.28, y + T * 0.245); c.quadraticCurveTo(x - T * 0.15, y + T * 0.15, x - T * 0.03, y + T * 0.23);
  c.stroke();
  // grains
  for (let k = 0; k < 10; k++) {
    const px = x + (hash(e.id * 2.1 + k * 3.3) - 0.5) * T * 0.52, py = y + T * (0.02 + 0.24 * hash(e.id * 5.9 + k * 2.7));
    c.fillStyle = k % 3 ? "rgba(120,80,25,0.5)" : "rgba(255,252,235,0.8)";
    c.beginPath(); c.arc(px, py, T * 0.009, 0, TAU); c.fill();
  }
  c.restore();
  // a few grains slip down the lee side now and then, and one catches the light
  for (let k = 0; k < 2; k++) {
    const ph = (L.t * 0.28 + k * 0.5 + hash(e.id) * 0.7) % 1;
    if (ph < 0.55) {
      const f = ph / 0.55, q = f * f;
      alpha(c, Math.sin(f * Math.PI));
      c.fillStyle = "#fff3c8";
      c.beginPath(); c.arc(x + T * (0.03 + 0.22 * q + k * 0.03), y + T * (-0.12 + 0.34 * q), T * 0.012, 0, TAU); c.fill();
    }
  }
  alpha(c, 1);
  const tw = Math.pow(Math.max(0, Math.sin(L.t * 1.4 + e.id * 3.1)), 10);
  glint(c, x - T * 0.12, y + T * 0.02, T * 0.06 * tw, 0.9 * tw);
}

// --------------------------------------------------------------------------------------- water
const WATER_DEEP: RGB = [36, 108, 150], WATER_LIGHT: RGB = [66, 160, 188];

/**
 * One tile of a pool. Everything is a function of the position on the canvas, not of the tile,
 * so neighbouring tiles join without a seam. Uses the globalAlpha it is called with.
 */
export function drawWater(c: C, x: number, y: number, W: number, t: number, seed: number, shallow = 0) {
  const T = W * 1.16;
  const ga = c.globalAlpha;
  const x0 = x - T / 2, y0 = y - T / 2;
  c.save();
  c.beginPath(); hexPath(c, x, y, W + 0.8); c.clip();
  // slow bands of lighter water that drift across the pool
  const du = T * 1.5; // the range of u = x + y / 2 inside one tile
  const u0 = x0 + y0 * 0.5;
  const g = c.createLinearGradient(x0, y0, x0 + du * 0.8, y0 + du * 0.4);
  for (let i = 0; i <= 6; i++) {
    const u = (u0 + (i / 6) * du) / T;
    const b = 0.5 + 0.32 * Math.sin(u * 2.6 - t * 0.45) + 0.18 * Math.sin(u * 5.9 + t * 0.3);
    g.addColorStop(i / 6, mixRGB(WATER_DEEP, WATER_LIGHT, clamp01(b)));
  }
  c.fillStyle = g; c.fillRect(x0, y0, T + 0.5, T + 0.5);
  // shallow water (nothing in it eats): the sandy bed shows through, ribbed by the current, with a few stones on it
  if (shallow > 0) {
    c.globalAlpha = ga * shallow;
    c.fillStyle = "rgba(206,184,128,0.34)"; c.fillRect(x0, y0, T + 0.5, T + 0.5);
    c.strokeStyle = "rgba(150,128,82,0.22)"; c.lineWidth = Math.max(1, T * 0.02); c.beginPath();
    for (let n = Math.floor(y0 / (T / 5)) - 1; n <= Math.floor(y0 / (T / 5)) + 7; n++) {
      for (let px = x0 - T * 0.1; px <= x0 + T * 1.1; px += T / 12) {
        const py = n * (T / 5) + (px - x0) * 0.18 + T * 0.025 * Math.sin(px / T * 9 + n * 1.7);
        px <= x0 - T * 0.05 ? c.moveTo(px, py) : c.lineTo(px, py);
      }
    }
    c.stroke();
    for (let k = 0; k < 3; k++) {
      const px = x + W * (hash(seed * 2.3 + k * 5.7) - 0.5) * 0.9, py = y + W * (hash(seed * 4.1 + k * 3.3) - 0.5) * 0.7, r = W * (0.035 + 0.03 * hash(seed + k * 9.1));
      c.fillStyle = "rgba(112,98,72,0.45)"; c.beginPath(); c.ellipse(px, py, r * 1.3, r, 0, 0, TAU); c.fill();
      c.fillStyle = "rgba(240,230,200,0.25)"; c.beginPath(); c.ellipse(px - r * 0.3, py - r * 0.35, r * 0.5, r * 0.3, 0, 0, TAU); c.fill();
    }
    c.globalAlpha = ga;
  }
  // ripples: wavy lines in rows across the whole pool, broken where the water is still.
  // Three layers: the shade under each crest, the crest, and a fainter set between the rows.
  const rowH = T / 3, step = T / 16;
  const n0 = Math.floor(y0 / rowH) - 1;
  c.lineCap = "round"; c.lineJoin = "round";
  for (let pass = 0; pass < 3; pass++) {
    c.strokeStyle = pass === 0 ? "rgba(8,48,84,0.22)" : pass === 1 ? "rgba(220,246,252,0.55)" : "rgba(200,240,250,0.22)";
    c.lineWidth = Math.max(pass === 2 ? 0.75 : 1, T * (pass === 0 ? 0.026 : pass === 1 ? 0.018 : 0.012));
    const oy = pass === 0 ? T * 0.024 : pass === 2 ? rowH * 0.5 : 0;
    const k = pass === 2 ? 1.7 : 1, thr = pass === 2 ? 0.2 : 0.4;
    c.beginPath();
    for (let n = n0; n <= n0 + 5; n++) {
      const stagger = (((n % 2) + 2) % 2) * 0.5 + (pass === 2 ? 0.37 : 0);
      let pen = false;
      for (let px = x0 - step * 2; px <= x0 + T + step * 2.01; px += step) {
        const u = px / T;
        const vis = Math.sin((u + stagger) * 3.7 * k + n * 2.4 + t * 0.4) + 0.5 * Math.sin(u * 7.1 * k - n * 1.3 - t * 0.25);
        if (vis < thr) { pen = false; continue; }
        // the line dips at its ends, so each ripple is a shallow arc
        const py = (n + 0.5) * rowH + oy + T * (0.022 * Math.sin(u * 8.3 * k + n * 1.9 + t * 1.4) + 0.014 * Math.sin(u * 3.9 - t * 0.8 + n) - 0.03 * Math.min(1, (vis - thr) * 1.5));
        pen ? c.lineTo(px, py) : c.moveTo(px, py);
        pen = true;
      }
    }
    c.stroke();
  }
  // glints of light on the surface: one now and then, that fades in, fades out and moves on
  for (let k = 0; k < 1; k++) {
    const cyc = t * 0.3 + hash(seed * 3.1 + k * 7.7);
    const idx = Math.floor(cyc), ph = cyc - idx;
    const gx = x0 + T * (0.18 + 0.64 * hash(seed + idx * 17.3 + k * 5.1)), gy = y0 + T * (0.18 + 0.64 * hash(seed * 1.7 + idx * 9.1 + k * 3.3));
    if (hash(seed * 5.3 + idx * 3.7) > 0.4) continue;
    const a = Math.pow(Math.sin(ph * Math.PI), 4);
    c.globalAlpha = ga * a;
    glint(c, gx, gy, T * 0.07 * (0.5 + 0.5 * a), 0.95);
  }
  c.globalAlpha = ga * 0.32; c.strokeStyle = "#0c3f5c"; c.lineWidth = Math.max(1, T * 0.016); c.beginPath(); hexPath(c, x, y, W); c.stroke();
  c.restore();
}

/** Where a pool meets its bank: wet dark stone, and a line of foam that laps in and out. */
function shore(c: C, x: number, y: number, T: number, L: Look) {
  const R = T * 0.57735; c.save(); c.beginPath(); hexPath(c, x, y, T); c.clip(); c.lineCap = "butt"; c.lineJoin = "round";
  for (const pass of [0, 1, 2]) for (let d = 0; d < 6; d++) {
    if (!((L.shore ?? 0) & (1 << d))) continue;
    const m = (d * Math.PI) / 3, a0 = m - Math.PI / 6, a1 = m + Math.PI / 6, x0 = x + Math.cos(a0) * R, y0 = y + Math.sin(a0) * R, x1 = x + Math.cos(a1) * R, y1 = y + Math.sin(a1) * R, nx = -Math.cos(m), ny = -Math.sin(m), w = T * 0.2;
    if (pass === 0) { const g = c.createLinearGradient(x0, y0, x0 + nx * w, y0 + ny * w); g.addColorStop(0, `rgba(4,24,40,${d >= 3 ? 0.62 : 0.3})`); g.addColorStop(1, "rgba(4,24,40,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x1 + nx * w, y1 + ny * w); c.lineTo(x0 + nx * w, y0 + ny * w); c.fill(); continue; }
    c.strokeStyle = pass === 1 ? "rgba(238,252,255,0.75)" : "rgba(200,236,246,0.35)"; c.lineWidth = Math.max(1, T * (pass === 1 ? 0.024 : 0.014)); c.beginPath();
    for (let i = 0; i <= 8; i++) { const u = i / 8, px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u, o = T * ((pass === 1 ? 0.045 : 0.1) + 0.018 * Math.sin(L.t * 1.3 + ((px + py) / T) * 2.2) + 0.01 * Math.sin(((px - py) / T) * 9 + L.t * 0.7)); c[i ? "lineTo" : "moveTo"](px + nx * o, py + ny * o); }
    c.stroke();
  }
  c.restore();
}
/** Water that has learned to eat: the pool goes dark, and something in it watches. */
function maw(c: C, x: number, y: number, T: number, L: Look, seed: number) {
  const q = (L.t * 0.07 + hash(seed * 1.9) * 4) % 1, up = kit.ease(0.1, 0.16, q) * (1 - kit.ease(0.3, 0.38, q)), dx = Math.sin(L.t * 0.23 + seed * 1.7) * 0.13, dy = Math.sin(L.t * 0.19 + seed * 2.9) * 0.09, ga = c.globalAlpha;
  c.save(); c.beginPath(); hexPath(c, x, y, T); c.clip(); c.fillStyle = "rgba(3,14,34,0.5)"; c.fillRect(x - T, y - T, T * 2, T * 2);
  c.strokeStyle = "rgba(160,220,225,0.22)"; c.lineWidth = Math.max(1, T * 0.016); for (let k = 0; k < 2; k++) { const p = (L.t * 0.35 + k / 2) % 1; c.globalAlpha = ga * (1 - p); c.beginPath(); c.ellipse(x + dx * T, y + (dy + 0.03) * T, T * (0.12 + p * 0.36), T * (0.06 + p * 0.2), 0, 0, TAU); c.stroke(); }
  const body = up > 0.02;
  kit.unit(c, x + dx * T, y + (dy + (1 - up) * 0.05) * T, T, 1, () => {
    if (body) { c.globalAlpha = ga * up;
    c.fillStyle = "#3c6238"; c.beginPath(); c.ellipse(-0.02, 0.02, 0.32, 0.085, 0, 0, TAU); c.fill(); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(0.05 + i * 0.045, -0.045 + i * 0.008, 0.026, 0, TAU); c.fill(); } kit.dot(c, -0.28, -0.01, 0.034, "#1a2e20"); }
    c.globalAlpha = ga * Math.max(up, 0.08 + 0.5 * kit.ease(-0.3, 0.6, Math.sin(L.t * 0.31 + seed * 4.1))) * (Math.sin(L.t * 0.7 + hash(seed * 3.3) * 40) > 0.985 ? 0.1 : 1);
    for (const s of [-0.1, 0.0]) { kit.dot(c, s, -0.07, 0.052, "#3c6238"); kit.dot(c, s, -0.073, 0.036, "#ffd84a"); kit.dot(c, s - 0.004, -0.073, 0.01, "#1a0d04", 0.032); }
  });
  c.restore();
}
/** A hex of water as it is just now: the pool, its banks (Look.shore), and the crocodile in it when it DEVOURS. */
export function water(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  drawWater(c, x, y, T, L.t, e.id, has(e, Q.DEVOURS) ? 0 : 1); if (has(e, Q.DEVOURS) && !L.croc) maw(c, x, y, T, L, e.id); if (L.shore) shore(c, x, y, T, L);
}

// -------------------------------------------------------------------------------------- crystal
/** A quartz point seen from above: six facets round a bright table. Light goes through and out of both sides. */

// ---------------------------------------------------------------------------------------- plate
/** The second pair of plate and gate in a room ("plate two", "gate two") is silver, so that it shows which gate a plate works. */
const silver = (e: Ent) => e.word?.toLowerCase() === "two";
/** A bronze plate let into the floor, with the sun cut in it. It sinks and the sun lights when something rests on it. */
function plate(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = kit.line(T), held = !!L.held, ag = silver(e), { grad, HEX, D, dot } = kit;
  if (held) glow(c, x, y, T * 0.62, [70, 230, 210], 0.34);
  kit.unit(c, x, y, T, 1, () => {
    // the well it sinks into, then the plate, proud of the floor or pressed flush
    c.fillStyle = "#1d1206"; c.fill(D(HEX(0.86))); c.strokeStyle = "rgba(255,244,210,0.35)"; c.lineWidth = lw * 0.5; c.stroke(D("M.43 -.248V.248L0 .497L-.43 .248"));
    if (!held) { c.save(); c.translate(0, 0.012); c.fillStyle = ag ? "#3d4654" : "#6b4719"; c.fill(D(HEX(0.77))); c.restore(); }
    c.translate(0, held ? 0.02 : -0.028); const p = D(HEX(0.76));
    c.fillStyle = ag ? (held ? grad(c, -0.3, -0.4, 0.3, 0.4, "#5f6b7c", "#434d5c") : grad(c, -0.3, -0.4, 0.3, 0.4, "#ffffff", "#c3cedd", "#7b899c")) : held ? grad(c, -0.3, -0.4, 0.3, 0.4, "#7c5a26", "#5e431a") : grad(c, -0.3, -0.4, 0.3, 0.4, "#ffdf96", "#cf9a42", "#936525"); c.fill(p); c.strokeStyle = OUT; c.lineWidth = lw * 0.8; c.stroke(p);
    c.strokeStyle = held ? "rgba(120,255,235,0.35)" : "rgba(255,250,220,0.75)"; c.lineWidth = lw * 0.5; c.stroke(D(held ? HEX(0.66) : "M-.345 .19V-.2L0 -.4L.345 -.2")); if (!held) { c.strokeStyle = "rgba(90,54,12,0.45)"; c.stroke(D(HEX(0.62))); }
    const col = held ? `rgba(130,255,238,${0.85 + 0.15 * Math.sin(L.t * 3)})` : ag ? "rgba(30,38,52,0.85)" : "rgba(74,42,8,0.85)";
    c.strokeStyle = col; c.lineWidth = Math.max(lw * 0.85, 0.028); c.beginPath(); c.arc(0, 0, 0.1, 0, TAU); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.moveTo(Math.cos(a) * 0.155, Math.sin(a) * 0.155); c.lineTo(Math.cos(a) * 0.235, Math.sin(a) * 0.235); } c.stroke(); dot(c, 0, 0, 0.034, col);
  });
}

// ----------------------------------------------------------------------------------------- gate
/** A bronze grille between two stone posts. Open, its bars have gone down into the sill. */
function gate(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const open = Math.max(0, Math.min(1, L.open ?? 0));
  const lw = outline(T), ag = silver(e);
  const w = T * 0.92, h = T * 0.86, x0 = x - w / 2, y0 = y - h / 2 - T * 0.02, y1 = y0 + h;
  const post = T * 0.13;
  // the sill, with the slots the bars drop into
  c.fillStyle = "rgba(20,10,0,0.5)"; rr(c, x0 + post * 0.6, y1 - T * 0.1, w - post * 1.2, T * 0.1, T * 0.03); c.fill();
  // the bars: they sink as the gate opens
  const top = y0 + T * 0.1 + (h - T * 0.16) * open;
  if (open < 0.98) {
    c.save();
    c.beginPath(); c.rect(x0, y0, w, h - T * 0.03); c.clip();
    const n = 5;
    for (let i = 0; i < n; i++) {
      const bx = x0 + post + ((w - post * 2) * (i + 0.5)) / n, bw = T * 0.055;
      c.fillStyle = OUT; c.beginPath(); c.moveTo(bx - bw - lw * 0.5, y1); c.lineTo(bx - bw - lw * 0.5, top + T * 0.05); c.lineTo(bx, top - T * 0.05 - lw * 0.5); c.lineTo(bx + bw + lw * 0.5, top + T * 0.05); c.lineTo(bx + bw + lw * 0.5, y1); c.closePath(); c.fill();
      const g = c.createLinearGradient(bx - bw, 0, bx + bw, 0);
      g.addColorStop(0, ag ? "#ffffff" : "#f0cd7c"); g.addColorStop(0.45, ag ? "#b4c0d0" : "#c0903c"); g.addColorStop(1, ag ? "#5f6b7d" : "#6f4c1c");
      c.fillStyle = g; c.beginPath(); c.moveTo(bx - bw, y1); c.lineTo(bx - bw, top + T * 0.055); c.lineTo(bx, top - T * 0.035); c.lineTo(bx + bw, top + T * 0.055); c.lineTo(bx + bw, y1); c.closePath(); c.fill();
    }
    for (const f of [0.3, 0.68]) {
      const by = top + (y1 - top) * f;
      if (by > y1 - T * 0.08) continue;
      c.fillStyle = OUT; c.fillRect(x0 + post * 0.8, by - T * 0.035 - lw * 0.5, w - post * 1.6, T * 0.07 + lw);
      const g = c.createLinearGradient(0, by - T * 0.035, 0, by + T * 0.035);
      g.addColorStop(0, ag ? "#eef3fa" : "#e8c070"); g.addColorStop(1, ag ? "#78869a" : "#8a6126");
      c.fillStyle = g; c.fillRect(x0 + post * 0.8, by - T * 0.035, w - post * 1.6, T * 0.07);
    }
    c.restore();
  }
  // the posts
  for (const px of [x0, x0 + w - post]) {
    const g = c.createLinearGradient(px, 0, px + post, 0);
    g.addColorStop(0, ag ? "#c6cfdb" : "#c9ad7c"); g.addColorStop(1, ag ? "#69768a" : "#7d6642");
    c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = lw;
    rr(c, px, y0, post, h, T * 0.025); c.fill(); c.stroke();
    c.fillStyle = ag ? "#dbe4ef" : "#e9c468"; c.fillRect(px + lw * 0.5, y0 + T * 0.04, post - lw, T * 0.045);
    // a small lamp on each post: teal when the way is open
    const lit = open > 0.5;
    c.fillStyle = lit ? "#7dfbe6" : "#6b2a1c"; c.beginPath(); c.arc(px + post / 2, y0 + h * 0.3, T * 0.028, 0, TAU); c.fill();
    if (lit) glow(c, px + post / 2, y0 + h * 0.3, T * 0.16, [70, 230, 210], 0.5 + 0.15 * Math.sin(L.t * 4));
  }
}


// ------------------------------------------------------------------------------------ materials
/** A closed outline through these points with its corners rounded off, as an SVG path. */
const rounded = (pts: [number, number][], r: number) => pts.map(([x, y], i) => {
  const at = ([px, py]: [number, number]) => { const l = Math.hypot(px - x, py - y), k = Math.min(0.5, r / l); return `${(x + (px - x) * k).toFixed(4)} ${(y + (py - y) * k).toFixed(4)}`; };
  return `${i ? "L" : "M"}${at(pts[(i + pts.length - 1) % pts.length])}Q${x} ${y} ${at(pts[(i + 1) % pts.length])}`;
}).join("") + "Z";
/** A block of ice: one great cube with its corners melted round, set cornerwise, so it is like no floor or wall, which are
 *  six-sided. A solid pale top, a clear blue face to the light and a deep one from it, no taller than a wall. It stops light. */
const ICE_OUT = rounded([[0, -0.5], [0.45, -0.265], [0.45, 0.215], [0, 0.465], [-0.45, 0.215], [-0.45, -0.265]], 0.075);
function ice(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = kit.line(T), { D, grad } = kit, cg = L.caught, pul = 0.85 + 0.15 * Math.sin(L.t * 2.3 + e.id); shadow(c, x, y + T * 0.06, T, 0.46, 0.45);
  if (cg) glow(c, x, y, T * 0.95, cg, 0.3 * pul);
  kit.unit(c, x, y, T, 1, () => {
    const out = D(ICE_OUT), top = D("M0 -.52L.47 -.265L0 -.02L-.47 -.265Z"), left = D("M-.47 -.265L0 -.02V.5L-.47 .24Z"), right = D("M.47 -.265L0 -.02V.5L.47 .24Z"), q = hash(e.id) * 0.06;
    kit.shape(c, ICE_OUT, "#7cc0de", lw * 1.3, "#0f2538");
    c.save(); c.clip(out);
    c.fillStyle = grad(c, -0.3, -0.45, 0.2, -0.05, "#ffffff", "#e6f6fc", "#c3e6f3"); c.fill(top);
    c.fillStyle = grad(c, -0.3, -0.2, -0.05, 0.45, "#a4dcf0", "#5fb0d6", "#3f8fbe"); c.fill(left);
    c.fillStyle = grad(c, 0.1, -0.1, 0.3, 0.4, "#4f9fcb", "#2b6f9e", "#1d5580"); c.fill(right);
    // the far edges of the cube, seen faintly through it, and the cloud every block has at its heart
    c.strokeStyle = "rgba(255,255,255,0.22)"; c.lineWidth = lw * 0.5; c.stroke(D("M-.43 .2L0 -.03M.43 .2L0 -.03"));
    c.fillStyle = "rgba(255,255,255,0.16)"; c.fill(D("M-.2 .16Q-.16 .04 -.04 .08Q.06 0 .14 .1Q.24 .14 .16 .22Q.08 .3 -.02 .26Q-.16 .3 -.2 .16Z"));
    // gloss: slant bars on the bright face, one on the dark, and a sheen across the top
    c.fillStyle = "rgba(255,255,255,0.62)"; c.fill(D("M-.39 -.16L-.31 -.118V.12L-.39 .078Z")); c.fillStyle = "rgba(255,255,255,0.4)"; c.fill(D("M-.27 -.097L-.235 -.079V.09L-.27 .072Z"));
    c.fillStyle = "rgba(255,255,255,0.2)"; c.fill(D("M.3 -.12L.38 -.162L.2 .345L.1 .4Z"));
    c.fillStyle = "rgba(120,190,218,0.28)"; c.fill(D("M.02 -.07L.36 -.25L.41 -.222L.04 -.02Z")); c.fillStyle = "rgba(150,208,230,0.35)"; c.fill(D("M-.22 -.3L.02 -.425L.07 -.4L-.17 -.275ZM-.1 -.24L.02 -.302L.045 -.29L-.075 -.227Z"));
    // a crack running down from the corner, and bubbles caught as it froze
    c.strokeStyle = "rgba(12,58,92,0.5)"; c.lineWidth = lw * 0.45; c.lineJoin = c.lineCap = "round"; c.beginPath(); c.moveTo(0.22, -0.13); c.lineTo(0.17 + q, 0); c.lineTo(0.25, 0.08 + q); c.lineTo(0.21, 0.18); c.moveTo(0.17 + q, 0); c.lineTo(0.1, 0.05); c.stroke();
    for (const [bx, by, r] of [[-0.14, 0.29, 0.018], [-0.08, 0.21, 0.012], [-0.19, 0.2, 0.01], [0.3, 0.2, 0.013]]) { c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = lw * 0.3; c.beginPath(); c.arc(bx + q * 0.5, by, r, 0, TAU); c.stroke(); }
    if (cg) {
      // lamp light caught in it: the faces take the lamp's colour, brightest at the heart, and its edges stay as they were
      c.save(); c.globalCompositeOperation = "lighter";
      const g = c.createRadialGradient(0, 0.12, 0, 0, 0.12, 0.5); g.addColorStop(0, rgba(cg, 0.45 * pul)); g.addColorStop(0.55, rgba(cg, 0.2 * pul)); g.addColorStop(1, rgba(cg, 0.04)); c.fillStyle = g; c.fill(left); c.fill(right);
      for (let k = 0; k < 4; k++) { const p = (L.t * 0.3 + k / 4 + hash(e.id * 3 + k)) % 1; kit.dot(c, (hash(e.id + k * 7) - 0.5) * 0.6, 0.35 - p * 0.4, 0.012, rgba([255, 255, 255], 0.8 * Math.sin(p * Math.PI))); }
      c.restore();
    }
    // the three near edges, worn round: broad and bright, meeting at the near corner
    c.strokeStyle = "rgba(255,255,255,0.95)"; c.lineWidth = lw * 1.1; c.stroke(D("M-.43 -.245Q-.02 -.032 0 -.02Q.02 -.032 .43 -.245M0 -.02V.43"));
    c.restore();
    c.strokeStyle = "#0f2538"; c.lineJoin = "round"; c.lineWidth = lw * 0.8; c.stroke(out);
    // cold falls off it
    for (let k = 0; k < 3; k++) { const p = (L.t * 0.22 + k / 3 + hash(e.id + k)) % 1; kit.dot(c, -0.3 + k * 0.3 + 0.04 * Math.sin(p * 5 + k), 0.36 + p * 0.12, 0.05 + p * 0.06, `rgba(235,250,255,${0.25 * Math.sin(p * Math.PI)})`, 0.025); }
  });
  if (L.through && !L.icon) {
    // ice hides nothing: what it stands on shows in it, a little small and pale
    const was = GA;
    c.save(); c.beginPath(); for (const [px, py] of [[0, -0.46], [0.42, -0.25], [0.42, 0.2], [0, 0.44], [-0.42, 0.2], [-0.42, -0.25]]) c.lineTo(x + px * T, y + py * T); c.closePath(); c.clip();
    drawEnt(c, L.through[0], x, y + T * 0.04, T * 0.62, { ...L.through[1], alpha: L.alpha * 0.6, through: undefined });
    c.restore(); GA = was; c.globalAlpha = GA;
  }
  const tw = Math.pow(Math.max(0, Math.sin(L.t * 1.1 + e.id * 2.7)), 6); glint(c, x - T * 0.26, y - T * 0.36, T * 0.12 * tw, 0.95 * tw);
  // its breath: cold air is heavy, so it spills off the block and creeps out over the floor at its foot, thinning as
  // it goes (never further than its own hex)
  if (!L.icon && !L.slide) for (let k = 0; k < 3; k++) {
    const p = (L.t * 0.11 + k / 3 + hash(e.id * 5 + k)) % 1, sd = k === 1 ? 0.15 : k ? 1 : -1, rx = T * (0.16 + 0.26 * p), a = 0.2 * Math.sin(p * Math.PI) * (1 - p * 0.4);
    const mx = x + sd * T * 0.14 * p + Math.sin(L.t * 0.7 + k * 2) * T * 0.02, my = y + T * (0.36 + 0.06 * p);
    c.save(); c.translate(mx, my); c.scale(1, 0.32);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(236,250,255,${a})`); g.addColorStop(0.6, `rgba(214,240,252,${a * 0.5})`); g.addColorStop(1, "rgba(214,240,252,0)");
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore();
  }
}

/** A floe: water frozen flat. Drawn over the water, a sheet of white with scored lines; slippery. */
function floe(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = kit.line(T), { D, HEX, grad } = kit, b = Math.sin(L.t * 0.9 + e.id) * 0.006;
  kit.unit(c, x, y + b * T, T, 1, () => {
    c.save(); c.translate(0, 0.035); c.fillStyle = "rgba(24,84,120,0.75)"; c.fill(D(HEX(0.95))); c.restore();
    const p = D(HEX(0.93)); c.fillStyle = grad(c, -0.35, -0.45, 0.35, 0.45, "#ffffff", "#e6f7fc", "#b3dcec"); c.fill(p); c.strokeStyle = "rgba(76,146,180,0.7)"; c.lineWidth = lw * 0.6; c.stroke(p); c.strokeStyle = "rgba(255,255,255,0.95)"; c.lineWidth = lw * 0.6; c.stroke(D("M-.43 .24V-.25L0 -.5L.43 -.25"));
    // scored by whatever has slid over it
    c.save(); c.clip(p); c.strokeStyle = "rgba(96,164,196,0.5)"; c.lineWidth = lw * 0.45; c.beginPath(); for (let k = 0; k < 4; k++) { const a = Math.floor(hash(e.id * 1.3 + k) * 3) * (Math.PI / 3), o = (hash(e.id * 2.9 + k) - 0.5) * 0.6, u = Math.cos(a), v = Math.sin(a); c.moveTo(-v * o - u * 0.4, u * o - v * 0.4); c.quadraticCurveTo(-v * o * 1.2, u * o * 1.2, -v * o + u * 0.4, u * o + v * 0.4); } c.stroke(); c.restore();
  });
  const ph = (L.t * 0.3 + hash(e.id)) % 1; glint(c, x + T * (0.6 * ph - 0.3), y - T * 0.2, T * 0.09 * Math.sin(ph * Math.PI), 0.95);
}

/** Coal: a heap of black lumps with fire in the cracks. Hot: it glows and breathes. */
function coal(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  if (e.out) {
    // put out by water: a cinder; just now, the red dies out of it under the steam
    const q = L.act === "quench" && !L.icon ? clamp01(1 - (L.since ?? 9) / 1.3) : 0, ga = c.globalAlpha;
    if (q > 0.01) { c.globalAlpha = ga * q; coal(c, { ...e, out: undefined, props: e.props | Q.HOT }, x, y, T, { ...L, act: undefined }); c.globalAlpha = ga; }
    c.globalAlpha = ga * (1 - q * 0.85); cinder(c, e, x, y, T, L); c.globalAlpha = ga;
    return;
  }
  // lit again: the warmth takes, and the heap flares before it settles to its glow
  const fl = L.act === "relight" && !L.icon ? clamp01(1 - (L.since ?? 9) / 1.1) : 0;
  if (fl > 0.01) {
    glow(c, x, y + T * 0.02, T * (0.5 + 0.7 * (1 - fl)), [255, 190, 90], 0.9 * fl);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + e.id, r = T * (0.18 + 0.45 * (1 - fl)); kit.dot(c, x + Math.cos(a) * r, y + T * 0.05 + Math.sin(a) * r * 0.5 - T * 0.25 * (1 - fl), T * 0.016 * fl + 0.5, `rgba(255,${180 + 60 * fl},90,${fl})`); }
  }
  const lw = kit.line(T), hot = has(e, Q.HOT), br = 0.5 + 0.5 * Math.sin(L.t * 1.7 + e.id); shadow(c, x, y - T * 0.02, T, 0.4, 0.38);
  if (hot) glow(c, x, y + T * 0.06, T * (0.66 + 0.06 * br), [255, 110, 36], 0.42 + 0.2 * br);
  kit.unit(c, x, y, T, 1, () => {
    // angular lumps, heaped, with the fire between and under them
    const lump = ["M-.36 .06L-.27 -.1L-.08 -.09L-.02 .08L-.1 .27L-.29 .26Z", "M.02 .07L.12 -.1L.29 -.07L.37 .1L.28 .27L.08 .26Z", "M-.19 -.08L-.12 -.26L.06 -.31L.19 -.19L.16 -.02L-.02 .06Z", "M-.13 .16L.0 .06L.14 .13L.16 .29L.02 .35L-.12 .3Z"];
    c.strokeStyle = OUT; c.lineWidth = lw * 2; for (const d of lump) c.stroke(kit.D(d));
    if (hot) { const g = c.globalAlpha; c.globalAlpha = g * (0.55 + 0.45 * br); c.strokeStyle = kit.grad(c, 0, -0.3, 0, 0.35, "#ffb040", "#ff5a1c"); c.lineWidth = lw * 1.4; for (const d of lump) c.stroke(kit.D(d)); c.globalAlpha = g; }
    lump.forEach((d, k) => {
      const p = kit.D(d), cx = [-0.2, 0.2, 0, 0.02][k], cy = [0.02, 0.03, -0.17, 0.18][k]; c.fillStyle = kit.grad(c, -0.25, -0.3, 0.3, 0.35, "#6b6068", "#332c33", "#15100f"); c.fill(p); c.save(); c.clip(p);
      c.fillStyle = "rgba(205,200,220,0.28)"; c.beginPath(); c.moveTo(cx - 0.17, cy - 0.02); c.lineTo(cx - 0.05, cy - 0.16); c.lineTo(cx + 0.06, cy - 0.12); c.lineTo(cx - 0.03, cy - 0.02); c.fill();
      if (hot) {
        const g = c.createRadialGradient(cx + 0.02, cy + 0.17, 0, cx + 0.02, cy + 0.17, 0.2); g.addColorStop(0, `rgba(255,150,40,${0.65 + 0.35 * Math.sin(L.t * 2.1 + k * 2 + e.id)})`); g.addColorStop(1, "rgba(255,70,10,0)"); c.fillStyle = g; c.fillRect(-0.5, -0.5, 1, 1);
        c.strokeStyle = `rgba(255,206,96,${0.4 + 0.5 * Math.max(0, Math.sin(L.t * 2.6 + k * 2.4 + e.id))})`; c.lineWidth = lw * 0.6; c.beginPath(); c.moveTo(cx - 0.09, cy + 0.04); c.lineTo(cx, cy); c.lineTo(cx + 0.03, cy + 0.08); c.lineTo(cx + 0.11, cy + 0.04); c.stroke();
      }
      c.restore();
    });
    if (hot) { drawFlame(c, -0.17, -0.12, 0.06, L.t, e.id + 2); drawFlame(c, 0.21, -0.1, 0.07, L.t * 1.1, e.id + 5); drawFlame(c, 0.03, -0.31, 0.085, L.t * 0.9, e.id); }
  });
  // the heap's heat: the air over it wavers, and a faint smoke climbs off it
  if (hot && !L.icon) { if (stillAbove(e.x, e.y)) shimmer(c, x, y + T * 0.25, T, L.t, e.id, 0.45); smoke(c, x + T * 0.03, y - T * 0.42, T, L.t, e.id, 0.55); }
}

/** A wooden crate: planks, a cross brace and nails. Tall; it burns. */
function wood(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const s = T * 0.8, x0 = x - s / 2, y0 = y - s / 2 - T * 0.04;
  const lw = outline(T);
  shadow(c, x, y, T, 0.34, 0.32);
  const body = () => rr(c, x0, y0, s, s, T * 0.04);
  c.strokeStyle = OUT; c.lineWidth = lw * 2; body(); c.stroke();
  const g = c.createLinearGradient(x0, y0, x0 + s, y0 + s);
  g.addColorStop(0, "#c98f4f"); g.addColorStop(1, "#7a4c22");
  c.fillStyle = g; body(); c.fill();
  c.save(); body(); c.clip();
  // planks
  c.strokeStyle = "rgba(60,30,10,0.55)"; c.lineWidth = Math.max(1, lw * 0.6);
  c.beginPath();
  for (let k = 1; k < 4; k++) { const py = y0 + (s * k) / 4; c.moveTo(x0, py); c.lineTo(x0 + s, py); }
  c.stroke();
  // grain
  c.strokeStyle = "rgba(255,220,170,0.18)";
  c.beginPath();
  for (let k = 0; k < 4; k++) { const py = y0 + (s * (k + 0.5)) / 4 + (hash(e.id + k) - 0.5) * T * 0.04; c.moveTo(x0 + T * 0.05, py); c.quadraticCurveTo(x, py - T * 0.03, x0 + s - T * 0.05, py + T * 0.01); }
  c.stroke();
  c.restore();
  // the frame and brace
  const f = T * 0.09;
  c.fillStyle = "#a56a33"; c.strokeStyle = OUT; c.lineWidth = lw * 0.8;
  for (const [fx, fy, fw, fh] of [[x0, y0, s, f], [x0, y0 + s - f, s, f], [x0, y0, f, s], [x0 + s - f, y0, f, s]] as const) { c.fillRect(fx, fy, fw, fh); c.strokeRect(fx, fy, fw, fh); }
  c.lineWidth = f * 0.9; c.strokeStyle = "#8a5526"; c.lineCap = "butt";
  c.beginPath(); c.moveTo(x0 + f, y0 + s - f); c.lineTo(x0 + s - f, y0 + f); c.stroke();
  c.fillStyle = "#3b2a1a";
  for (const [nx, ny] of [[x0 + f / 2, y0 + f / 2], [x0 + s - f / 2, y0 + f / 2], [x0 + f / 2, y0 + s - f / 2], [x0 + s - f / 2, y0 + s - f / 2]]) { c.beginPath(); c.arc(nx, ny, T * 0.016, 0, TAU); c.fill(); }
  c.fillStyle = "rgba(255,235,200,0.35)"; c.fillRect(x0 + lw, y0 + lw, s - lw * 2, Math.max(1, lw * 0.6));
}

/** Steam: a slow white cloud where water boiled. You walk through it; light does not. */
function steam(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  // a bank of cloud with its own weight: shaded underneath, bright where the light finds it, never still
  c.fillStyle = "rgba(24,14,8,0.26)"; c.beginPath(); c.ellipse(x + T * 0.02, y + T * 0.36, T * 0.4, T * 0.13, 0, 0, TAU); c.fill();
  const puff = (k: number, dx: number, dy: number, r: number) => {
    const a = L.t * (0.35 + 0.1 * hash(k)) + k * 2.1 + e.id, px = x + T * (dx + 0.035 * Math.sin(a)), py = y + T * (dy + 0.03 * Math.cos(a * 0.8)), R = T * r * (1 + 0.06 * Math.sin(a * 1.3));
    const g = c.createRadialGradient(px - R * 0.35, py - R * 0.4, R * 0.1, px, py, R); g.addColorStop(0, "rgba(255,255,255,0.97)"); g.addColorStop(0.5, "rgba(228,234,240,0.9)"); g.addColorStop(0.82, "rgba(168,182,198,0.62)"); g.addColorStop(1, "rgba(150,166,186,0)"); c.fillStyle = g; c.beginPath(); c.arc(px, py, R, 0, TAU); c.fill();
  };
  puff(0, -0.2, 0.18, 0.24); puff(1, 0.21, 0.17, 0.25); puff(2, 0, -0.2, 0.26); puff(3, -0.22, -0.05, 0.23); puff(4, 0.22, -0.07, 0.23); puff(5, 0, 0.12, 0.29);
  if (L.caught) {
    // lamp light caught in the cloud: it glows through in the lamp's colour, brighter where the cloud is thick
    const cg = L.caught, p = 0.85 + 0.15 * Math.sin(L.t * 1.7 + e.id);
    glow(c, x, y, T * 0.85, cg, 0.4 * p);
    for (const [k, dx, dy, r] of [[0, -0.2, 0.18, 0.24], [1, 0.21, 0.17, 0.25], [2, 0, -0.2, 0.26], [3, -0.22, -0.05, 0.23], [4, 0.22, -0.07, 0.23], [5, 0, 0.12, 0.29]]) {
      const a = L.t * (0.35 + 0.1 * hash(k)) + k * 2.1 + e.id; glow(c, x + T * (dx + 0.035 * Math.sin(a)), y + T * (dy + 0.03 * Math.cos(a * 0.8)), T * r * 1.05, cg, 0.42 * p * (0.7 + 0.3 * Math.sin(L.t * 1.3 + k)));
    }
  }
  for (let k = 0; k < 3; k++) { const p = (L.t * 0.2 + k / 3 + hash(e.id + k)) % 1; c.fillStyle = `rgba(244,247,250,${0.5 * Math.sin(p * Math.PI)})`; c.beginPath(); c.arc(x + T * ((hash(e.id * 2 + k) - 0.5) * 0.5 + 0.05 * Math.sin(p * 5)), y - T * (0.24 + p * 0.3), T * (0.09 - p * 0.04), 0, TAU); c.fill(); }
}

/** A brazier: a bronze bowl on three feet, cold until heat reaches it; then a lamp. */
function brazier(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = kit.line(T), { grad, shape, dot } = kit; shadow(c, x, y, T, 0.34, 0.36); if (e.burning) glow(c, x, y - T * 0.16, T * 0.95, [255, 166, 66], 0.6 + 0.05 * Math.sin(L.t * 12));
  kit.unit(c, x, y, T, 1, () => {
    // three lion's feet, a deep bowl with a band of lotus, the coals, the fire
    for (const d of ["M-.24 .1Q-.3 .26 -.27 .36H-.17Q-.2 .26 -.14 .13Z", "M.24 .1Q.3 .26 .27 .36H.17Q.2 .26 .14 .13Z", "M-.045 .16L-.055 .41H.055L.045 .16Z"]) shape(c, d, grad(c, -0.25, 0, 0.25, 0, "#d9a652", "#8f642a", "#573a16"), lw * 0.85);
    shape(c, "M-.36 -.1Q-.35 .22 0 .235Q.35 .22 .36 -.1Z", grad(c, -0.36, -0.1, 0.36, 0.15, "#ffdf96", "#c08a3a", "#6b4719"), lw);
    c.strokeStyle = "rgba(78,46,10,0.6)"; c.lineWidth = lw * 0.6; c.beginPath(); for (let i = -3; i <= 3; i++) { const q = i * 0.085, d = Math.abs(i) * 0.012; c.moveTo(q - 0.03, 0.09 - d); c.quadraticCurveTo(q, 0.2 - d, q + 0.03, 0.09 - d); } c.stroke(); c.strokeStyle = "#2f9c98"; c.lineWidth = 0.03; c.stroke(kit.D("M-.33 .0Q0 .075 .33 .0"));
    shape(c, "M.375 -.11A.375 .105 0 1 1 -.375 -.11A.375 .105 0 1 1 .375 -.11Z", grad(c, -0.37, 0, 0.37, 0, "#ffeab0", "#d19c48", "#8a5f26"), lw); dot(c, 0, -0.105, 0.31, "#150d07", 0.075);
    for (let k = 0; k < 7; k++) { const a = hash(e.id + k) * TAU, r = 0.24 * Math.sqrt(hash(e.id * 3 + k)); dot(c, Math.cos(a) * r, -0.105 + Math.sin(a) * r * 0.24, 0.05, e.burning ? (k % 2 ? "#ff7a1e" : "#7a2208") : k % 2 ? "#4a4440" : "#77706a", 0.028); }
    if (e.burning) { drawFlame(c, -0.13, -0.17, 0.11, L.t, e.id + 3); drawFlame(c, 0.14, -0.17, 0.12, L.t * 1.13, e.id + 7); drawFlame(c, 0, -0.18, 0.19, L.t * 0.92, e.id); }
    else for (let i = 0; i < 2; i++) { const p = (L.t * 0.16 + i / 2) % 1; c.strokeStyle = `rgba(210,205,200,${0.25 * Math.sin(p * Math.PI)})`; c.lineWidth = 0.02 + p * 0.03; c.beginPath(); c.moveTo(0.04 + Math.sin(p * 6 + i) * 0.03, -0.14 - p * 0.3); c.lineTo(0.04 + Math.sin(p * 6 + i + 0.8) * 0.035, -0.19 - p * 0.3); c.stroke(); }
  });
  // lit, the air over the bowl wavers in its heat, and a thread of smoke goes up and leans with the draught
  if (e.burning && !L.icon) { if (stillAbove(e.x, e.y)) shimmer(c, x, y + T * 0.1, T, L.t, e.id, 0.5); smoke(c, x, y - T * 0.5, T, L.t, e.id, 1); }
}

/** A thread of smoke from a fire at (x, y): it rises, thickens and thins away, and bows the way the room's air goes.
 *  k: how much fire is under it. */
function smoke(c: C, x: number, y: number, T: number, t: number, id: number, k: number) {
  if (!save.motes) return;
  const H = T * (0.7 + 0.25 * k), ln = flameLean, N = 12;
  c.save(); c.lineCap = "round";
  for (let s = 0; s < 2; s++) {
    const ph = id * 1.7 + s * 2.4, at = (u: number) => [x + ln * H * 0.85 * Math.pow(u, 1.5) + Math.sin(u * 6.5 - t * (1.3 + s * 0.4) + ph) * T * 0.045 * u * (1 + s * 0.6) + (s - 0.5) * T * 0.03 * u, y - u * H * (1 - 0.25 * Math.abs(ln) * u)];
    // the smoke comes in puffs: a slow beat runs up the thread
    for (let i = 0; i < N; i++) {
      const u0 = i / N, u1 = (i + 1) / N, beat = 0.6 + 0.4 * Math.sin(u0 * 9 - t * 2.1 + ph), a = 0.42 * k * Math.min(1, u0 * 5) * Math.pow(1 - u0, 1.3) * beat * (s ? 0.6 : 1);
      if (a < 0.01) continue;
      const [ax, ay] = at(u0), [bx, by] = at(u1);
      // a soft dark body that shows on lit stone, and a pale core that shows on dark stone
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by);
      c.strokeStyle = `rgba(52,44,40,${a * 0.45})`; c.lineWidth = T * (0.03 + 0.09 * u0); c.stroke();
      c.strokeStyle = `rgba(214,206,198,${a})`; c.lineWidth = T * (0.012 + 0.045 * u0); c.stroke();
    }
  }
  c.restore();
}

/**
 * A portal: a ring of the builders' metal set flush in the floor, its middle a turning dark that is the same place
 * as its twin. Twins are known by their light: each pair burns its own colour, and nothing is written on them.
 */
function portal(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = outline(T), R = T * 0.4, t = L.t, w = e.word ?? "A", hue = (175 + [...w].reduce((h, ch) => h * 7 + ch.charCodeAt(0) - 65, 0) * 137.5) % 360, col = (l: number, a: number) => `hsla(${hue},85%,${l}%,${a})`;
  c.save(); c.globalCompositeOperation = "lighter";
  const g0 = c.createRadialGradient(x, y, R * 0.6, x, y, T * 0.7); g0.addColorStop(0, col(60, 0.3 + 0.08 * Math.sin(t * 2 + e.id))); g0.addColorStop(1, col(50, 0)); c.fillStyle = g0; c.fillRect(x - T * 0.7, y - T * 0.7, T * 1.4, T * 1.4);
  c.restore();
  // the collar: eight plates of dark metal, a gap between each where its light shows
  c.fillStyle = "#05070b"; c.beginPath(); c.arc(x, y, R + lw * 1.4, 0, TAU); c.fill();
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * TAU + 0.06, a1 = ((k + 1) / 8) * TAU - 0.06, g = c.createLinearGradient(x - R, y - R, x + R, y + R); g.addColorStop(0, "#8d9db5"); g.addColorStop(0.5, "#4a576c"); g.addColorStop(1, "#1d2430");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, R + lw * 0.9, a0, a1); c.arc(x, y, R * 0.8, a1, a0, true); c.closePath(); c.fill();
  }
  c.strokeStyle = col(70, 0.9); c.lineWidth = Math.max(1, T * 0.012); c.beginPath(); c.arc(x, y, R * 0.79, 0, TAU); c.stroke();
  // the dark, which turns, and the far side showing faintly through it
  const g = c.createRadialGradient(x, y, 0, x, y, R * 0.78); g.addColorStop(0, "#000002"); g.addColorStop(0.6, "#050a12"); g.addColorStop(1, col(30, 1));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, R * 0.78, 0, TAU); c.fill();
  c.save(); c.beginPath(); c.arc(x, y, R * 0.76, 0, TAU); c.clip(); c.lineCap = "round"; c.globalCompositeOperation = "lighter";
  for (let k = 0; k < 4; k++) {
    const a0 = -t * (0.9 + k * 0.25) + k * 1.7 + e.id, r = R * (0.2 + k * 0.15);
    c.strokeStyle = col(65 + k * 5, 0.55 - k * 0.1); c.lineWidth = Math.max(1, T * (0.03 - k * 0.005)); c.beginPath(); c.arc(x, y, r, a0, a0 + 1.6 + k * 0.3); c.stroke();
  }
  for (let k = 0; k < 6; k++) { const u = (t * 0.25 + k / 6 + hash(e.id + k)) % 1, a = k * 2.4 - t * 0.6, r = R * 0.75 * (1 - u); c.fillStyle = `rgba(235,250,255,${0.7 * Math.sin(u * Math.PI)})`; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, Math.max(0.7, T * 0.01), 0, TAU); c.fill(); }
  c.restore();
  // its lamps
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, on = 0.5 + 0.5 * Math.sin(t * 3 - k * 0.8); c.fillStyle = col(75, 0.4 + 0.6 * on); c.beginPath(); c.arc(x + Math.cos(a) * (R + lw * 0.25), y + Math.sin(a) * (R + lw * 0.25), Math.max(1, T * 0.014), 0, TAU); c.fill(); }
}

/** A star-well (tier 4): a round shaft rimmed with gold stars; twins share the colour of their iris. */
function well(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = Math.max(1.2, T * 0.03);
  const R = T * 0.4;
  // the shaft
  const g = c.createRadialGradient(x, y, T * 0.02, x, y, R);
  g.addColorStop(0, "#02030a"); g.addColorStop(0.7, "#0b1020"); g.addColorStop(1, "#2a2236");
  c.fillStyle = g; c.strokeStyle = "#1a1208"; c.lineWidth = lw;
  c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); c.stroke();
  // the rim of gold stars
  c.fillStyle = "#f0d48a";
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU, sx = x + Math.cos(a) * R * 0.86, sy = y + Math.sin(a) * R * 0.86;
    c.beginPath();
    for (let i = 0; i < 5; i++) {
      const b = a + (i / 5) * TAU, rr2 = T * 0.028;
      c.lineTo(sx + Math.cos(b) * rr2, sy + Math.sin(b) * rr2);
      c.lineTo(sx + Math.cos(b + TAU / 10) * rr2 * 0.45, sy + Math.sin(b + TAU / 10) * rr2 * 0.45);
    }
    c.closePath(); c.fill();
  }
  // the iris: six blades of teal light turning in the dark
  const hue = hashPair(e.word ?? "h");
  c.save();
  c.globalCompositeOperation = "lighter";
  c.strokeStyle = `hsla(${hue},90%,65%,0.75)`; c.lineWidth = Math.max(1, T * 0.03); c.lineCap = "round";
  const turn = L.t * 0.8;
  for (let k = 0; k < 6; k++) {
    const a = turn + (k / 6) * TAU;
    c.beginPath(); c.arc(x, y, R * 0.45, a, a + 0.7); c.stroke();
  }
  glow(c, x, y, R * 0.5, [80, 230, 220], 0.25 + 0.1 * Math.sin(L.t * 2.3 + e.id));
  c.restore();
}
const hashPair = (p: string) => { let h = 0; for (const ch of p) h = (h * 31 + ch.charCodeAt(0)) % 360; return (170 + h) % 360; };

const FLAT = new Set(["water", "stair", "floe", "plate", "gate", "door", "well", "portal", "apex", "sand", "glass", "croc"]);
/**
 * Where the eyes open in a thing that has none of its own, once it is I (in hexes from its middle). Everything that can
 * be I is here but those with a face already (VYSE, statue, sleeper, cat, crocodile, walker, Eye) and the scarab, whose
 * eyes turn with its head (scarab(), above).
 */
const EYES: Partial<Record<string, [number, number]>> = {
  rock: [-0.03, -0.04], wood: [0, -0.06], ice: [0, 0.16], coal: [0, 0.06], brazier: [0, 0.07], sand: [0, 0.1], stone: [0, 0.26],
  stair: [0.12, 0.0], mirror: [0, 0], crystal: [0, 0], tablet: [0, -0.33], water: [0, 0.02], floe: [0, 0],
  steam: [0, 0], torch: [0, 0.12], barque: [0, 0.2], glass: [0, 0], plate: [0, 0], portal: [0, 0], well: [0, 0], shaft: [0, 0.1],
  prism: [0, 0.05], combiner: [0, 0.05], splitter: [0, 0.05], filter: [0, 0.05],
};
/** Glass that someone beside it could push: one on a rail runs to and fro a little along it, one on a pivot swings, a loose one lifts and rocks. */
function stirred(c: C, e: Ent, x: number, y: number, T: number, L: Look, draw: (c: C, e: Ent, x: number, y: number, T: number, L: Look) => void) {
  const n = L.icon ? 0 : L.near ?? 0; if (n < 0.01) { draw(c, e, x, y, T, L); return; }
  c.save();
  if (e.rail !== undefined) { const q = (e.rail * Math.PI) / 3, d = n * T * 0.035 * Math.sin(L.t * 6 + e.id); c.translate(Math.cos(q) * d, Math.sin(q) * d); }
  else {
    const up = e.pivot ? 0 : n * T * (0.05 + 0.012 * Math.sin(L.t * 5 + e.id));
    if (up) shadow(c, x, y + T * 0.1, T, 0.34, 0.26 * n);
    c.translate(x, y - up); c.rotate(n * (e.pivot ? 0.09 : 0.045) * Math.sin(L.t * 3.1 + e.id)); c.translate(-x, -y);
  }
  draw(c, e, x, y, T, L); c.restore();
}
/** The eyes of a thing that is I and has none of its own. */
export function ownEyes(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const at = EYES[e.kind]; if (at) openEyes(c, e, x + T * at[0], y + T * at[1], T, L);
}
/** Two eyes open at (x, y), as far as the thing has a will of its own, and look about. */
function openEyes(c: C, e: Ent, x: number, y: number, T: number, L: Look, apart = 0.085) {
  if (isRooted(e)) return;   // what can never walk has no eyes to look where it is going
  const w = L.will ?? (has(e, Q.I) ? 1 : 0); if (w <= 0.05) return;
  const bl = (L.t * 0.29 + e.id * 0.31) % 1 > 0.96 ? 0.12 : 1, gx = L.gaze ? L.gaze[0] * 0.018 : Math.sin(L.t * 0.8 + e.id) * 0.016, gy = L.gaze ? L.gaze[1] * 0.014 : 0;
  for (const s of [-1, 1]) {
    const ex = x + T * s * apart, h = 0.056 * w * bl;
    kit.dot(c, ex, y, T * 0.066, OUT, T * (h + 0.014)); kit.dot(c, ex, y, T * 0.05, "#fff0bc", T * h);
    if (bl === 1 && w > 0.4) { kit.dot(c, ex + T * gx, y + T * gy, T * 0.026, "#2a1505"); kit.dot(c, ex + T * gx - T * 0.009, y + T * gy - T * 0.011, T * 0.009, "#fff"); }
  }
}

/** Draw one object centred on (x, y); T is the width of a hex. */
export function drawEnt(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  c.save();
  const flat = FLAT.has(e.kind), I = has(e, Q.I), given = (q: number) => (e.given & q) !== 0 && has(e, q);
  GA = L.alpha * (has(e, Q.CLEAR) && !flat ? 0.55 : 1);
  c.globalAlpha = GA;
  if (e.kind === "water") { water(c, e, x, y, T, L); ownEyes(c, e, x, y, T, L); c.restore(); c.globalAlpha = 1; return; }
  flameLean = L.icon ? 0 : leanAt(hexX(e.x, e.y) + 0.5, hexY(e.y) + 0.577, L.t);
  const S = T * 0.96, x0 = x, y0 = y;
  // under it: heat, its own light, the gold of being I
  const hot = has(e, Q.HOT) && !SELF_HOT.has(e.kind);
  if (hot) heatBase(c, x, y, T, L.t, e.id);
  const lamp = given(Q.GLOW) && !flat && !L.icon;
  if (given(Q.GLOW)) { glow(c, x, y, T * 1.05, [255, 206, 96], 0.8 + 0.1 * Math.sin(L.t * 2.2)); glow(c, x, y, T * 0.62, [255, 244, 200], 0.6); }
  if (I && e.kind !== "vyse") glow(c, x, y + T * 0.1, T * 0.6, [255, 214, 110], 0.26 + 0.06 * Math.sin(L.t * 2.4));
  if (!flat && !L.icon) {
    if (given(Q.FLOAT)) { shadow(c, x, y + T * 0.03, T, 0.26, 0.22); y -= T * (0.045 + 0.022 * Math.sin(L.t * 1.9 + e.id)); }
    // it settles when it stops; it breathes when it is I; a dragged thing judders
    const l = L.land ?? 0, q = l * Math.cos((1 - l) * 9) * 0.08 + (I && e.kind !== "scarab" ? 0.014 * Math.sin(L.t * 3 + e.id) : 0), m = L.moving ?? 0;
    if (e.kind !== "vyse") {
      const r = m > 0 && e.kind !== "walker" && e.kind !== "scarab" && e.kind !== "crystal" ? Math.sin(m * Math.PI) * 0.035 * Math.sin(L.t * 50) : 0;
      if (r || Math.abs(q) > 0.002) { c.translate(x, y + T * 0.36); c.rotate(r); c.scale(1 + q, 1 - q); c.translate(-x, -y - T * 0.36); }
    }
  }
  const body = (c: C) => { switch (e.kind) {
    case "vyse": vyse(c, e, x, y - T * 0.02, T, L); break;
    case "stair": stair(c, e, x, y, T, L); break;
    case "crystal": crystal(c, e, x, y, T, L); break;
    case "tablet": tablet(c, e, x, y, T, L); break;
    case "mirror": stirred(c, e, x, y, T, L, mirror); break;
    case "prism": case "combiner": case "splitter": case "filter": stirred(c, e, x, y, T, L, glassware); break;
    case "torch": torch(c, e, x, y, T, L); break;
    case "barque": barque(c, e, x, y, T, L); break;
    case "sleeper": sleeper(c, e, x, y, T, L); break;
    case "stone": stoneBlock(c, e, x, y, T, L); break;
    case "apex": apex(c, e, x, y, T, L); break;
    case "eye": eye(c, e, x, y, T, L); break;
    case "walker": walker(c, e, x, y, T, L); break;
    case "rock": rock(c, e, x, y, T * 1.04); break;
    case "scarab": scarab(c, e, x, y, T, L); break;
    case "statue": statue(c, e, x, y, T, L); break;
    case "door": door(c, e, x, y, T, L); break;
    case "sand": sand(c, e, x, y, S, L); break;
    case "plate": plate(c, e, x, y, T, L); break;
    case "gate": gate(c, e, x, y, S, L); break;
    case "ice": ice(c, e, x, y, T, L); break;
    case "floe": floe(c, e, x, y, T, L); break;
    case "coal": coal(c, e, x, y, T, L); break;
    case "wood": wood(c, e, x, y, S, L); break;
    case "steam": steam(c, e, x, y, T, L); break;
    case "brazier": brazier(c, e, x, y, T, L); break;
    case "portal": portal(c, e, x, y, S, L); break;
    case "well": well(c, e, x, y, S, L); break;
    case "shaft": shaft(c, e, x, y, T, L); break;
    case "cat": cat(c, e, x, y, T, L); break;
    case "croc": croc(c, e, x, y, T, L); break;
    case "glass": glassSlab(c, e, x, y, T, L); break;
  } };
  if (hot && !L.icon) heated(c, x, y, T, L.t, e.id, body); else if (lamp) glowing(c, x, y, T, L.t, e.id, body); else body(c);
  if (hot && !L.icon) { heatBase(c, x0, y0, T, L.t, e.id, true); shimmer(c, x0, y0, T, L.t, e.id); }
  if (!e.sealed) ownEyes(c, e, x, y, T, L);
  if (!L.icon) for (let i = 0; i < 4; i++) {
    const p = (L.t * 0.45 + i / 4 + hash(e.id + i)) % 1;
    if (I && e.kind !== "vyse") kit.dot(c, x0 + Math.cos(i * 1.9 + L.t * 0.5) * T * 0.34, y0 + T * (0.25 - p * 0.6), T * 0.013, `rgba(255,228,140,${0.85 * Math.sin(p * Math.PI)})`);
    if (given(Q.COLD)) glint(c, x0 + T * (hash(e.id + i * 3) - 0.5) * 0.7, y0 - T * 0.2 + p * T * 0.5, T * 0.045, Math.sin(p * Math.PI), "210,242,255");
  }
  if ((L.wake ?? 0) > 0.02 && e.kind !== "vyse") spark(c, x0, y0, T, L.wake!, e.id);
  c.restore(); // line caps, joins, shadows, clips and composite mode all go back
  flameLean = 0;
  c.globalAlpha = 1;
}
setDrawer(drawEnt);

// ------------------------------------------------------------ heat
// A HOT thing says so itself: the floor under it scorched and glowing like a bed of embers, its body red from the
// foot up, and the air over it wavering. No flame and no rising sparks: that is fire's look (torch, brazier, coal).

/** Things whose own art is already fire. */
const SELF_HOT = new Set(["coal", "brazier", "torch", "steam", "water"]);
let heatCv: HTMLCanvasElement | null = null;

/** Where (x, y) lands on the device, and how many device pixels one unit is. */
function device(c: C, x: number, y: number) {
  const M = c.getTransform();
  return { M, s: Math.hypot(M.a, M.b) || 1, dx: M.a * x + M.c * y + M.e, dy: M.b * x + M.d * y + M.f };
}

/** The scorch and the embers on the floor around the foot of it. */
function heatBase(c: C, x: number, y: number, T: number, t: number, id: number, front = false) {
  const p = 0.78 + 0.22 * Math.sin(t * 2.1 + id) * Math.sin(t * 0.77 + id * 2);
  c.save(); c.translate(x, y + T * 0.24); c.scale(1, 0.52);
  let g = c.createRadialGradient(0, 0, 0, 0, 0, T * 0.52);
  g.addColorStop(0, "rgba(58,8,0,0.5)"); g.addColorStop(0.7, "rgba(70,12,0,0.25)"); g.addColorStop(1, "rgba(60,8,0,0)");
  // the scorch goes under the thing; the glow and the embers over its foot, so a plinth cannot hide them
  if (!front) { c.fillStyle = g; c.beginPath(); c.arc(0, 0, T * 0.52, 0, TAU); c.fill(); c.restore(); return; }
  c.globalCompositeOperation = "lighter";
  g = c.createRadialGradient(0, 0, T * 0.12, 0, 0, T * 0.66);
  g.addColorStop(0, `rgba(255,72,12,${0.6 * p})`); g.addColorStop(0.5, `rgba(214,40,0,${0.32 * p})`); g.addColorStop(1, "rgba(150,20,0,0)");
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, T * 0.66, 0, TAU); c.fill();
  // embers in the floor: they brighten and dull where they lie; they do not rise
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + hash(id + i) * 0.7, r = T * (0.3 + 0.14 * hash(id * 3 + i)), b = 0.5 + 0.5 * Math.sin(t * (1.6 + hash(i + id * 7) * 1.8) + i * 2.3);
    c.fillStyle = `rgba(255,${Math.round(120 + 110 * b)},${Math.round(40 + 60 * b)},${0.3 + 0.6 * b})`;
    c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, T * (0.014 + 0.01 * b), 0, TAU); c.fill();
  }
  c.restore();
}

/** Draws the thing through a scratch canvas, then reddens it from the foot up, inside its own outline. */
function heated(c: C, x: number, y: number, T: number, t: number, id: number, draw: (c: C) => void) {
  tinted(c, x, y, T, draw, (o, n, _cx, cy, s) => {
    const p = 0.82 + 0.18 * Math.sin(t * 2.1 + id), g = o.createLinearGradient(0, cy + T * 0.46 * s, 0, cy - T * 0.62 * s);
    g.addColorStop(0, `rgba(255,84,20,${0.78 * p})`); g.addColorStop(0.3, `rgba(214,40,8,${0.42 * p})`); g.addColorStop(0.65, `rgba(170,40,20,${0.12 * p})`); g.addColorStop(1, "rgba(170,40,20,0)");
    o.fillStyle = g; o.fillRect(0, 0, n, n);
  });
}

/** A thing that has been told to GLOW is lit from within, like a lamp of alabaster: pale at the heart, gold to its edge. */
function glowing(c: C, x: number, y: number, T: number, t: number, id: number, draw: (c: C) => void) {
  tinted(c, x, y, T, draw, (o, n, cx, cy, s) => {
    const p = 0.92 + 0.08 * Math.sin(t * 2.2 + id), g = o.createRadialGradient(cx, cy, 0, cx, cy, T * 0.5 * s);
    g.addColorStop(0, `rgba(255,252,226,${0.86 * p})`); g.addColorStop(0.4, `rgba(255,226,130,${0.72 * p})`); g.addColorStop(1, `rgba(255,176,48,${0.5 * p})`);
    o.fillStyle = g; o.fillRect(0, 0, n, n);
  });
}

/** Draws the thing through a scratch canvas and paints over it inside its own outline: (cx, cy) is its middle there, s pixels a unit. */
function tinted(c: C, x: number, y: number, T: number, draw: (c: C) => void, paint: (o: CanvasRenderingContext2D, n: number, cx: number, cy: number, s: number) => void) {
  const { M, s, dx, dy } = device(c, x, y), half = T * 1.5 * s;
  const ox = Math.floor(dx - half), oy = Math.floor(dy - half), n = Math.ceil(half * 2) + 2;
  if (!heatCv) heatCv = document.createElement("canvas");
  if (heatCv.width < n || heatCv.height < n) heatCv.width = heatCv.height = Math.max(n, heatCv.width);
  const o = heatCv.getContext("2d");
  if (!o) { draw(c); return; }
  o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = "source-over"; o.globalAlpha = 1; o.clearRect(0, 0, n, n);
  o.setTransform(new DOMMatrix([1, 0, 0, 1, -ox, -oy]).multiply(M)); o.globalAlpha = c.globalAlpha;
  draw(o);
  o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = "source-atop";
  paint(o, n, dx - ox, dy - oy, s);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.drawImage(heatCv, 0, 0, n, n, ox, oy, n, n); c.restore();
}

/** The air over it wavers: the rows of what is already drawn there slide a little, side to side. */
function shimmer(c: C, x: number, y: number, T: number, t: number, id: number, k = 1) {
  const { s, dx, dy } = device(c, x, y), w = Math.round(T * (0.4 + 0.38 * k) * s), x0 = Math.round(dx - w / 2);
  const top = Math.round(dy - T * 1.4 * s), bot = Math.round(dy - T * 0.4 * s), step = Math.max(2, Math.round(T * s * 0.028));
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  for (let v = top; v < bot; v += step) {
    const u = (v - top) / (bot - top), amp = T * s * 0.03 * k * Math.sin(u * Math.PI) * (0.6 + 0.4 * u);
    const off = Math.sin(((v - top) / (T * s)) * 14 - t * 7 + id) * amp;
    c.drawImage(c.canvas, x0, v, w, step, x0 + off, v, w, step);
  }
  // and is faintly lit by it
  c.globalCompositeOperation = "lighter";
  const R0 = (bot - top) / 2, g = c.createRadialGradient(0, R0 * 0.5, 0, 0, R0 * 0.5, R0 * 1.1); g.addColorStop(0, "rgba(255,110,40,0.13)"); g.addColorStop(0.6, "rgba(255,110,40,0.05)"); g.addColorStop(1, "rgba(255,110,40,0)");
  c.translate(dx, (top + bot) / 2); c.scale(w * 0.5 / R0, 1); c.fillStyle = g; c.beginPath(); c.arc(0, R0 * 0.5, R0 * 1.1, 0, TAU); c.fill();
  c.restore();
}
