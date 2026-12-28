// The players of the map's halls, drawn from the side (as he is): one unit is one of the map's, the feet at (0, 0),
// facing right. They stand among painted walls, so each has a dark line round it and a colour of its own; still small.
import { C, Pup, TAU, clamp, ease, lerp } from "./mapstage";

const OUT = "#140d0b", P2 = (d: string) => new Path2D(d);
/** A shape with its dark line behind it. */
function put(c: C, p: Path2D, f: string, w = 1.1) { c.lineWidth = w; c.strokeStyle = OUT; c.lineJoin = "round"; c.stroke(p); c.fillStyle = f; c.fill(p); }
function dot(c: C, x: number, y: number, r: number, f: string) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function oval(c: C, x: number, y: number, rx: number, ry: number, a: number, f: string) { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); }
/** The soft dark under a creature's feet. */
function under(c: C, p: Pup, r: number, x = 0) { const k = 1 / (1 + p.z * 0.08); c.fillStyle = `rgba(0,0,0,${(0.34 * k).toFixed(3)})`; c.beginPath(); c.ellipse(x, p.z + 0.3, r * (0.7 + 0.3 * k), 0.9, -p.rot, 0, TAU); c.fill(); }
/** Where a walking foot is: along (-1..1) and up (0..1), for a leg `off` of a stride behind. */
let FX = 0, FY = 0;
function foot(ph: number, off: number) { let u = (ph / TAU + off) % 1; if (u < 0) u += 1; if (u < 0.6) { FX = 1 - (2 * u) / 0.6; FY = 0; } else { const w = (u - 0.6) / 0.4; FX = -1 + 2 * w * w * (3 - 2 * w); FY = Math.sin(w * Math.PI); } }
const blinks = (p: Pup, every = 3.4) => { const q = (p.t + p.seed) % every; return q < 0.13 ? 1 : 0; };

// ------------------------------------------------------------------ the cat

/** rump x y r, chest x y r, head x y turn, fore feet x y x y, hind feet x y x y, tail (two bends and its tip), ears back, lids */
export const CAT = {
  stand: [-6.5, -8.6, 3.9, 6, -9, 3.7, 11.6, -14.4, 0, 6.8, 0, 5, 0, -7.4, 0, -5.4, 0, -13, -9, -15.5, -15, -13, -20.5, 0, 0.1],
  sit: [-3.6, -4.9, 4.9, 2.4, -10.6, 3.9, 5, -18.6, 0, 5.2, 0, 3.9, 0, 0.6, 0, -0.6, 0, -9.5, -0.6, -13.4, -0.4, -14, -4, 0, 0.1],
  wash: [-3.6, -4.9, 4.9, 2, -10.2, 4, 5.4, -15.6, 0.5, 11, -13.6, 3.9, 0, 0.6, 0, -0.6, 0, -9.5, -0.6, -13.4, -0.4, -14, -4, 0.2, 0.9],
  sleep: [-4, -4.4, 4.8, 3, -4.3, 4.4, 7, -3.9, 0.35, 6.4, -0.3, 5, -0.3, 1, -0.3, 0, -0.3, -8.6, -0.8, -5, 0.9, 5, 0.3, 0.1, 1],
  stalk: [-7, -6.6, 4, 5.6, -4.8, 3.5, 12, -7.2, 0.05, 8.6, 0, 6, 0, -8.4, 0, -5.6, 0, -13, -6, -17, -5, -20, -6.5, 0.1, 0],
  reach: [-6.5, -8.8, 3.9, 6, -7.4, 3.6, 12.4, -9.6, 0.35, 11.5, -1, 5, 0, -7.4, 0, -5.4, 0, -13, -10, -16, -15, -13, -19, 0.1, 0],
  leap: [-6, -11, 3.7, 6, -14.5, 3.5, 12, -18, -0.1, 11, -10, 9.5, -8.6, -10, -4, -8, -3.4, -12, -13, -18, -12, -23, -9, 0.5, 0],
  puff: [-5.6, -11, 4.4, 5, -10.4, 4, 9.8, -13.4, 0.2, 7, 0, 5.4, 0, -7, 0, -5, 0, -9, -18, -9, -24, -11, -29, 1, 0],
  stiff: [-6.5, -8.6, 3.8, 6, -8.8, 3.6, 11.6, -14, 0, 6.6, 0, 6.2, 0, -7, 0, -6.6, 0, -12, -9.5, -15, -13, -16.5, -17, 0, 0],
};
const EARS = P2("M-2.6 -2C-3.4 -5.4 -3 -7.6 -2.2 -8.6C-.8 -7.2 0 -5.6 .5 -3.4Z"), EARF = P2("M-.4 -2.8C-.2 -5.4 .6 -7.4 1.7 -8.2C2.5 -6.4 2.7 -4.6 2.2 -2.2Z");
const SKULL = P2("M-3.4 .2C-3.7 -2.4 -1.8 -3.9 .3 -3.8C2.2 -3.7 3.1 -2.6 3.7 -1.2C4.9 -.8 5.5 -.1 5.3 .8C5 1.9 3.4 2.4 1.8 2.6C-.8 3 -3.1 2.4 -3.4 .2Z");
export interface Coat { fur: string; dark: string; pale: string; mark?: string; wrap?: boolean }
export const TAWNY: Coat = { fur: "#c8965a", dark: "#8a5c30", pale: "#eed2a0", mark: "#6e4522" }, BLACK: Coat = { fur: "#2b2530", dark: "#17131b", pale: "#4a4152" }, LINEN: Coat = { fur: "#d9cfb2", dark: "#a89c7c", pale: "#efe8d2", wrap: true };
export const cat = (coat: Coat) => (c: C, p: Pup) => {
  const v = p.v!, m = p.mv, hd = v[7] + Math.sin(p.ph * 2) * 0.35 * m;
  under(c, p, 10);
  const swish = Math.sin(p.t * 1.7 + p.seed) * (1 - v[24] * 0.8) * 1.3;
  for (let pass = 0; pass < 2; pass++) {
    const g = pass ? 0 : 1.2, col = (f: string) => (pass ? f : OUT); c.lineCap = "round"; c.lineJoin = "round";
    // the legs on the far side, then the tail, the body, and the near legs
    const limb = (hx: number, hy: number, fx: number, fy: number, off: number, bend: number, f: string) => {
      foot(p.ph, off); const x = fx + FX * 3.6 * m, y = fy - FY * 2.4 * m, kx = (hx + x) / 2 + bend, ky = (hy + y) / 2;
      c.strokeStyle = col(f); c.lineWidth = 2.1 + g; c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo(kx, ky, x, y - 0.9); c.lineTo(x + 0.9, y - 0.8); c.stroke();
    };
    limb(v[3] + 0.4, v[4] + 1, v[11], v[12], 0.5, -0.4, coat.dark); limb(v[0] + 0.5, v[1] + 1, v[15], v[16], 0, 1.6, coat.dark);
    c.strokeStyle = col(coat.fur); c.lineWidth = 1.7 + g + v[23] * (v[20] < -20 ? 1.4 : 0); c.beginPath(); c.moveTo(v[0] - v[2] * 0.6, v[1] + 0.6); c.bezierCurveTo(v[17], v[18], v[19], v[20] , v[21] + swish, v[22]); c.stroke();
    if (pass && !coat.wrap) { c.strokeStyle = coat.dark; c.lineWidth = 1.7; c.beginPath(); const e = 0.8; c.moveTo(lerp(v[19], v[21] + swish, e), lerp(v[20], v[22], e)); c.lineTo(v[21] + swish, v[22]); c.stroke(); }
    c.fillStyle = col(coat.fur); c.beginPath(); c.arc(v[0], v[1], v[2] + g / 2, 0, TAU); c.arc(v[3], v[4], v[5] + g / 2, 0, TAU); c.fill();
    { const dx = v[3] - v[0], dy = v[4] - v[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l, r0 = v[2] + g / 2, r1 = v[5] + g / 2; c.beginPath(); c.moveTo(v[0] + nx * r0, v[1] + ny * r0); c.lineTo(v[3] + nx * r1, v[4] + ny * r1); c.lineTo(v[3] - nx * r1 * 0.85, v[4] - ny * r1 * 0.85); c.lineTo(v[0] - nx * r0 * 0.9, v[1] - ny * r0 * 0.9); c.fill(); }
    c.strokeStyle = col(coat.fur); c.lineWidth = 4 + g; c.beginPath(); c.moveTo(v[3] + 0.6, v[4] - 0.8); c.lineTo(v[6] - 0.8, hd + 0.8); c.stroke();
    limb(v[0] - 0.3, v[1] + 1, v[13], v[14], 0.5, 1.6, coat.fur); limb(v[3] + 0.6, v[4] + 1, v[9], v[10], 0, -0.4, coat.fur);
    if (pass) {
      const br = Math.sin(p.t * 1.6 + p.seed) * 0.15;
      if (coat.mark) { c.strokeStyle = coat.mark; c.lineWidth = 0.8; c.beginPath(); for (let i = 0; i < 5; i++) { const k = 0.05 + i * 0.22, x = lerp(v[0], v[3], k), y = lerp(v[1], v[4], k), r = lerp(v[2], v[5], k); c.moveTo(x - 0.5, y - r + 0.3); c.quadraticCurveTo(x + 0.8, y - r * 0.4, x, y + br); } c.stroke(); }
      else if (!coat.wrap) { c.strokeStyle = coat.pale; c.lineWidth = 0.7; c.globalAlpha = 0.8; c.beginPath(); c.moveTo(v[0] - 2, v[1] - v[2] + 0.8); c.quadraticCurveTo((v[0] + v[3]) / 2, (v[1] + v[4]) / 2 - 4.2, v[3] + 1, v[4] - v[5] + 0.8); c.stroke(); c.globalAlpha = 1; }
      else { c.strokeStyle = coat.dark; c.lineWidth = 0.6; c.beginPath(); for (let i = 0; i < 8; i++) { const k = -0.2 + i * 0.2, x = lerp(v[0], v[3], k), y = lerp(v[1], v[4], k), r = 3.6, s = i % 2 ? 1.6 : -1.2; c.moveTo(x - s, y - r); c.lineTo(x + s, y + r); } c.stroke(); }
      // the collar
      c.strokeStyle = coat.wrap ? "#5a8f9a" : "#e0b040"; c.lineWidth = 1.2; c.beginPath(); { const x = lerp(v[3], v[6], 0.62), y = lerp(v[4], hd, 0.62), dx = v[6] - v[3], dy = hd - v[4], l = Math.hypot(dx, dy) || 1; c.moveTo(x - (dy / l) * 2.1, y + (dx / l) * 2.1); c.lineTo(x + (dy / l) * 2.1, y - (dx / l) * 2.1); } c.stroke();
    }
  }
  // the head
  c.save(); c.translate(v[6], hd); c.rotate(v[8] + Math.sin(p.t * 0.9 + p.seed) * 0.03 + p.look * 0.3);
  const er = v[23], tw = (p.t + p.seed) % 4.3 < 0.16 ? 0.25 : 0;
  c.save(); c.translate(-1, -2.4); c.rotate(-er * 0.9 - tw - p.a * 0.4); c.translate(1, 2.4); put(c, EARS, coat.dark); c.restore();
  c.save(); c.translate(1, -2.4); c.rotate(-er * 1.1); c.translate(-1, 2.4); put(c, EARF, coat.fur); if (!coat.wrap) { c.strokeStyle = coat.pale; c.lineWidth = 0.5; c.beginPath(); c.moveTo(0.9, -3); c.lineTo(1.6, -6.6); c.stroke(); } c.restore();
  put(c, SKULL, coat.fur);
  if (coat.wrap) { c.strokeStyle = coat.dark; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-3.2, -0.6); c.lineTo(3, -2.8); c.moveTo(-3, 1); c.lineTo(4.6, 0.6); c.stroke(); }
  else oval(c, 3.5, 0.7, 1.7, 1.2, 0.1, coat.pale);
  dot(c, 5, 0, 0.5, "#2a1512");
  const lid = Math.max(v[24], blinks(p), p.blink), eye = coat.wrap ? "#8ffbe8" : "#cfe25a";
  if (lid > 0.7) { c.strokeStyle = OUT; c.lineWidth = 0.6; c.beginPath(); c.moveTo(0.6, -0.7); c.quadraticCurveTo(1.6, 0, 2.7, -0.7); c.stroke(); }
  else { oval(c, 1.7, -0.9, 1.35, 1.25 * (1 - lid * 0.5) * (1 + p.fear * 0.3), -0.1, coat.wrap ? "#123" : OUT); oval(c, 1.75, -0.9, 1, 0.95 * (1 - lid * 0.5) * (1 + p.fear * 0.3), -0.1, eye); oval(c, 1.95, -0.9, 0.3 + p.fear * 0.35, 0.8, 0, OUT); }
  c.strokeStyle = OUT; c.lineWidth = 0.45; c.beginPath(); c.moveTo(0.4, -0.8); c.lineTo(-1.4, -0.4); c.stroke();
  if (p.held) { const q = p.held; c.save(); c.translate(4.6, 1.7); c.rotate(q.rot); c.translate(5.2, 0); q.draw(c, q); c.restore(); }
  c.restore();
};

/** A fish from the offering table, in the hand (0, 0) at its middle; p.a: how much of it is only bones now. */
export function fish(c: C, p: Pup) {
  const flop = Math.sin(p.t * 9) * p.d;
  c.save(); c.rotate(flop * 0.2);
  put(c, P2F, "#7fa8b0"); c.fillStyle = "#d8e6d8"; c.fill(FBEL); dot(c, 3.7, -0.5, 0.55, "#fff"); dot(c, 3.8, -0.5, 0.28, OUT);
  c.strokeStyle = "#4d747c"; c.lineWidth = 0.45; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(1.6 - i * 1.7, -1.4); c.quadraticCurveTo(0.9 - i * 1.7, 0, 1.6 - i * 1.7, 1.2); } c.stroke();
  c.restore();
}
const P2F = P2("M5.4 0C3.6 -2.4 -.4 -2.8 -3.4 -.5L-6.6 -2.4L-5.8 0L-6.6 2.2L-3.4 .5C-.4 2.6 3.6 2.2 5.4 0Z"), FBEL = P2("M5 .3C3 2 -.4 2.2 -3 .5C0 1 3 1 5 .3Z");

// ------------------------------------------------------------------ the mouse, and the jerboa

const EARM = P2("M-1.5 0A1.7 1.8 0 1 1 1.5 0Z");
/** p.a: sitting up, 0..1; p.b: paws raised; p.fear: rigid; p.e: a jerboa's long legs. */
export function mouse(c: C, p: Pup) {
  const u = ease(p.a), jer = p.e > 0, m = p.mv, fur = jer ? "#d6a868" : p.d ? "#c9c3b4" : "#a5907a", pale = jer ? "#f6e2b8" : "#e2d2bc", dk = jer ? "#8c6232" : "#6b5646";
  const bob = Math.abs(Math.sin(p.ph)) * 0.8 * m;
  under(c, p, 4.4);
  c.lineCap = "round";
  // the tail
  const tw = Math.sin(p.t * 2 + p.seed) * 1.1, tl = jer ? 9 : 7;
  c.beginPath(); c.moveTo(-3, -1.3); c.bezierCurveTo(-3 - tl * 0.4, -0.3, -3 - tl * 0.7, -1 - tw * 0.6 - p.z * 0.1, -3 - tl, -1.8 - tw - p.z * 0.3 - m * 1.5); c.strokeStyle = OUT; c.lineWidth = 1.5; c.stroke(); c.strokeStyle = jer ? dk : "#d59a8a"; c.lineWidth = 0.7; c.stroke();
  if (jer) dot(c, -3 - tl, -1.8 - tw - p.z * 0.3 - m * 1.5, 0.9, "#f4ead0");
  c.save(); c.translate(-1.6, -bob); c.rotate(-u * 0.95);
  // legs
  for (let i = 0; i < 4; i++) {
    const fore = i > 1; foot(p.ph, [0, 0.5, 0.35, 0.85][i]);
    if (fore && u > 0.3) continue;
    const hx = fore ? 3.6 : -0.4, x = hx + FX * 1.7 * m + (jer && !fore ? 0.8 : 0), y = 1.2 * 0 - FY * 1.1 * m;
    c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx, -1.6 - (jer ? 1 : 0)); if (jer && !fore) c.lineTo(hx - 1.6, -1.6); c.lineTo(x, y); c.lineTo(x + 0.8, y); c.stroke(); c.strokeStyle = i % 2 ? dk : "#e0b0a0"; c.lineWidth = 0.7; c.stroke();
  }
  put(c, MBODY, fur, 1.2); c.fillStyle = pale; c.fill(MBEL);
  // the head
  c.save(); c.translate(3.8, -2.9); c.rotate(u * 0.95 + p.look * 0.4 + Math.sin(p.t * 7) * 0.03);
  c.save(); c.translate(-0.9, -1.4); c.rotate(-0.5 - p.fear * 0.5); c.scale(1, jer ? 1.7 : 1); put(c, EARM, dk, 0.9); c.restore();
  put(c, MHEAD, fur, 1.1);
  c.save(); c.translate(0.1, -1.4); c.rotate(0.1 - p.fear * 0.6); c.scale(1.05, jer ? 1.8 : 1.05); put(c, EARM, fur, 0.9); oval(c, 0, -1.1, 0.8, 1, 0, "#dba896"); c.restore();
  dot(c, 1.5, -0.4, 0.55 + p.fear * 0.2, OUT); dot(c, 1.65, -0.6, 0.18, "#fff"); dot(c, 3.6 + Math.sin(p.t * 21) * 0.1, 0.4, 0.42, "#d07a70");
  c.strokeStyle = "rgba(240,230,210,.5)"; c.lineWidth = 0.25; c.beginPath(); const wh = Math.sin(p.t * 21) * 0.3; c.moveTo(2.9, 0.5); c.lineTo(4.6, 1.3 + wh); c.moveTo(2.9, 0.3); c.lineTo(4.9, 0.4 + wh); c.stroke();
  c.restore();
  if (u > 0.3) { // its hands: together at its chest, or spread wide
    const k = p.b; c.strokeStyle = OUT; c.lineWidth = 1.4; for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(2.4, -1.4 + i * 0.8); const ex = lerp(4.2, 3.6, k), ey = lerp(0.2 + i * 0.4, i ? 2.4 : -4.6, k); c.lineTo(ex, ey); c.stroke(); c.strokeStyle = "#e0b0a0"; c.lineWidth = 0.7; c.stroke(); c.strokeStyle = OUT; c.lineWidth = 1.4; }
  }
  if (p.held) { const q = p.held; c.save(); c.translate(6.6, -2.6); c.rotate(q.rot + u * 0.95); c.scale(q.size, q.size); q.draw(c, q); c.restore(); }
  c.restore();
}
const MBODY = P2("M-2.6 -.4C-3.4 -3 -1.4 -5 1 -4.8C3.2 -4.6 4.6 -3.4 4.8 -2C4.8 -.7 3.4 -.1 1 0C-.8 .1 -2.2 .2 -2.6 -.4Z"), MBEL = P2("M-1.6 -.2C0 -1.2 3 -1.4 4.5 -1.6C4.4 -.7 3.2 -.2 1 -.1C-.4 0 -1.2 .1 -1.6 -.2Z"), MHEAD = P2("M-1.6 .6C-1.9 -1 -.6 -1.9 .8 -1.6C2 -1.3 3 -.5 3.7 .2C3.8 .8 3 1.1 1.8 1.3C.3 1.6 -1.3 1.5 -1.6 .6Z");

// ------------------------------------------------------------------ the scarab and what it rolls

const SHELL = P2("M-4.6 -1C-4.8 -4 -2.6 -5.6 .2 -5.5C2.2 -5.4 3.4 -4 3.7 -2.6L3.7 -1C1 -.2 -3 -.2 -4.6 -1Z"), SHEAD = P2("M3.4 -3.6C5 -3.7 6.2 -2.6 6.6 -1.4C5.4 -.8 4 -.8 3.4 -1Z"), WING = P2("M0 0C-3 -5 -9 -7 -12 -5C-10 -1.6 -5 .6 0 0Z");
/** p.a: its hind legs up on the ball behind it; p.b: wing-cases open, flying; p.fear: drawn in; p.d: antennae up, looking. */
export function scarab(c: C, p: Pup) {
  const m = p.mv, fly = p.b; if (fly < 0.5) under(c, p, 5.6);
  c.lineCap = "round";
  if (fly > 0.02) { const f = Math.sin(p.t * 70) * 0.5; c.save(); c.translate(0, -4.8); for (let i = 0; i < 2; i++) { c.save(); c.rotate(0.35 + f * (i ? 1 : -1) + i * 0.3); c.scale(fly * 1.1, fly); c.fillStyle = "rgba(226,214,180,.42)"; c.fill(WING); c.restore(); } c.restore(); }
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 3; i++) for (let n = 0; n < 2; n++) {
    foot(p.ph, i * 0.33 + n * 0.5); const hx = 2.4 - i * 2.6; let x = hx + [2.6, 0.2, -2.8][i] + FX * 1.3 * m, y = -FY * 1.2 * m;
    if (i === 2) { x = lerp(x, -7 + FX * 0.9 * m, p.a); y = lerp(y, -5.4 - n * 1.2 + FX * 0.9 * m, p.a); }
    if (fly > 0.4) { x = hx - 1.5 + n; y = -0.4 + Math.sin(p.t * 5 + i + n) * 0.4; }
    x = lerp(x, hx, p.fear * 0.5); c.strokeStyle = pass ? (n ? "#3a3444" : "#5b5268") : OUT; c.lineWidth = pass ? 0.7 : 1.5; c.beginPath(); c.moveTo(hx, -1.6); c.lineTo((hx + x) / 2 + (i === 0 ? 0.6 : -0.7), Math.min(-2.6, (y - 1.6) / 2 - 1.2)); c.lineTo(x, y); c.stroke();
  }
  c.save(); c.translate(3.3, -1.6); c.rotate(-p.look * 0.35 + p.fear * 0.3); c.translate(-3.3, 1.6);
  put(c, SHEAD, "#2f3e58", 1.1); dot(c, 4.5, -2.4, 0.55, "#e8d9a0"); dot(c, 4.6, -2.4, 0.28, OUT);
  c.strokeStyle = OUT; c.lineWidth = 0.7; c.beginPath(); const an = Math.sin(p.t * 6 + p.seed) * 0.5; c.moveTo(5.2, -3); c.quadraticCurveTo(6.4, -4.4 - p.d, 7.4, -4.4 - p.d * 1.6 + an); c.stroke(); dot(c, 7.5, -4.5 - p.d * 1.6 + an, 0.55, "#a8763a");
  c.restore();
  c.save(); if (fly) { c.translate(3, -4); c.rotate(fly * 0.5); c.translate(-3, 4); }
  put(c, SHELL, "#2b3a63", 1.2); c.strokeStyle = "#6f94c8"; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-3.4, -3.2); c.quadraticCurveTo(-1.6, -5, 0.8, -4.7); c.stroke();
  c.strokeStyle = "#141b33"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(1.8, -5.1); c.quadraticCurveTo(1.2, -2.6, 1.9, -0.8); c.moveTo(-4.4, -1.9); c.quadraticCurveTo(-1, -2.6, 1.6, -2.4); c.stroke(); oval(c, -0.6, -3.7, 1.1, 0.4, -0.2, "rgba(220,240,255,.5)");
  c.restore();
}
/** A ball of dung; p.ph is how far round it is. (0, 0) is where it touches the ground. */
export function ball(c: C, p: Pup) {
  under(c, p, 5); const R = 5;
  dot(c, 0, -R, R + 0.6, OUT); dot(c, 0, -R, R, "#6b4a28");
  c.save(); c.translate(0, -R); c.rotate(p.ph);
  c.fillStyle = "#4c3319"; for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, r = 1.4 + (i % 3) * 1.3; c.beginPath(); c.ellipse(Math.cos(a) * r, Math.sin(a) * r, 1.2, 0.6, a, 0, TAU); c.fill(); }
  c.strokeStyle = "#a98a52"; c.lineWidth = 0.5; c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.35, r = 3.2; c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a + 0.5) * (r + 0.9), Math.sin(a + 0.5) * (r + 0.6)); } c.stroke(); c.restore();
  c.strokeStyle = "rgba(255,226,170,.5)"; c.lineWidth = 0.7; c.beginPath(); c.arc(0, -R, R - 0.8, 3.6, 4.9); c.stroke();
}
const STAR = (() => { const s = new Path2D(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? 1.7 : 5; s.lineTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return s; })();
/** One of the ceiling's painted stars, come loose. (0, 0) is where it rests; p.glow its light. */
export function star(c: C, p: Pup) {
  const g = p.glow * (0.85 + 0.15 * Math.sin(p.t * 5)); c.save(); c.translate(0, -4.2);
  if (g > 0.01) { const h = c.createRadialGradient(0, 0, 2, 0, 0, 15); h.addColorStop(0, `rgba(255,220,140,${(0.5 * g).toFixed(3)})`); h.addColorStop(1, "rgba(255,190,90,0)"); c.globalCompositeOperation = "lighter"; c.fillStyle = h; c.fillRect(-15, -15, 30, 30); c.globalCompositeOperation = "source-over"; }
  c.rotate(p.ph); put(c, STAR, "#ffe7a0", 1); c.strokeStyle = "#c98f2e"; c.lineWidth = 0.4; c.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 5) * TAU; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 3.8, Math.sin(a) * 3.8); } c.stroke(); dot(c, 0, 0, 0.9, "#c0482e");
  c.restore();
}

// ------------------------------------------------------------------ ants and their crumb

/** p.a: holding up something over its head; p.b: legs splayed, squashed; p.e: on its back. */
export function ant(c: C, p: Pup) {
  const m = p.mv, a = p.a, sq = p.b; c.save(); if (p.e > 0.01) { c.translate(0, -1.4 * p.e); c.scale(1, 1 - 2 * p.e); }
  under(c, p, 2.6); const h = -1.7 * (1 - sq * 0.55) - Math.abs(Math.sin(p.ph)) * 0.15 * m;
  c.lineCap = "round"; c.strokeStyle = OUT; c.lineWidth = 0.55; c.beginPath();
  for (let i = 0; i < 3; i++) for (let n = 0; n < 2; n++) { foot(p.ph, i * 0.5 + n * 0.5); let x = (i - 1) * -1.7 + FX * 0.8 * m, y = -FY * 0.7 * m; if (p.e > 0.5) { x += Math.sin(p.t * 17 + i * 2 + n) * 0.7; y -= 0.3; } x *= 1 + sq * 0.7; c.moveTo(0.2 - i * 0.4, h); c.lineTo(x * 0.62, h - 0.7 + sq * 0.9); c.lineTo(x, y); }
  if (a > 0) for (let n = 0; n < 2; n++) { c.moveTo(1, h - 0.2); c.lineTo(1.7 + n * 0.5, h - 1.5 * a); }
  c.moveTo(2.3, h - 1); c.lineTo(3.2, h - 1.8 + Math.sin(p.t * 9 + p.seed) * 0.35); c.lineTo(4, h - 1.5 + Math.sin(p.t * 9 + p.seed) * 0.5); c.stroke();
  oval(c, -1.9, h - 0.2, 1.5, 1.05, -0.12, "#3a1d12"); oval(c, 0.1, h - 0.1, 0.9, 0.6, 0, "#5a2c18"); oval(c, 1.8, h - 0.4, 0.95, 0.8, 0.2, "#4a2415"); oval(c, -2.1, h - 0.65, 0.7, 0.3, -0.2, "rgba(255,210,160,.55)"); dot(c, 2.1, h - 0.6, 0.22, "#f4e2c0");
  c.restore();
}
const CRUMB = P2("M-9 -.6C-9.6 -3.6 -7.6 -6.6 -4.6 -7C-3 -9 1 -9 3 -7.4C6 -7.6 8.8 -5 9 -2.6C9.2 -.8 8 -.2 6 -.3L-7 0Z");
/** A corner of an offering loaf. */
export function crumb(c: C, _p: Pup) {
  put(c, CRUMB, "#cf9a4e", 1.2); c.fillStyle = "#f0d59a"; c.beginPath(); c.moveTo(-8.6, -0.7); c.quadraticCurveTo(-4, -4, 1, -2.8); c.quadraticCurveTo(6, -4.4, 8.6, -2); c.quadraticCurveTo(8.4, -0.6, 6, -0.6); c.lineTo(-7, -0.4); c.fill();
  c.fillStyle = "#a86f2c"; for (const [x, y] of [[-5, -5.4], [-1, -7], [3, -6], [6, -4.6], [-2, -5]]) { c.beginPath(); c.ellipse(x, y, 0.8, 0.35, 0.3, 0, TAU); c.fill(); } c.fillStyle = "#c79a55"; for (const [x, y] of [[-3, -1.8], [2, -1.6], [5.6, -1.7]]) { c.beginPath(); c.arc(x, y, 0.55, 0, TAU); c.fill(); }
}

// ------------------------------------------------------------------ in the air: a moth, a fly

const MW = P2("M0 0C-1 -3.6 -5 -5.4 -6.4 -3.6C-6.8 -1.6 -3.6 .6 0 .6Z"), MH = P2("M0 0C-1.6 .4 -4.6 1.6 -4.4 3.4C-2.6 4.4 -.4 2.4 .3 .8Z");
/** p.a: folded; p.b: singed (dark at the edge of one wing). */
export function moth(c: C, p: Pup) {
  const f = p.a > 0.5 ? 0.62 : 0.25 + 0.75 * Math.abs(Math.sin(p.t * 19 + p.seed));
  for (let s = -1; s <= 1; s += 2) { c.save(); c.scale(s * (s > 0 ? f * 0.9 : f), 1); c.rotate(p.a * -0.9); put(c, MH, "#c9b288", 0.8); put(c, MW, "#e9d9b0", 0.8); c.strokeStyle = "#9a7a4a"; c.lineWidth = 0.4; c.beginPath(); c.moveTo(-1, -1.4); c.quadraticCurveTo(-4, -1.8, -5.6, -2.6); c.stroke(); dot(c, -3.6, -2.6, 0.75, "#7c4a2c"); if (p.b && s > 0) { c.fillStyle = "#2a1c14"; c.beginPath(); c.arc(-6, -3.6, 1.7, 0, TAU); c.fill(); } c.restore(); }
  oval(c, 0, 0.4, 0.95, 2.4, 0, "#8a6a42"); dot(c, 0, -2, 0.8, "#d9c190"); c.strokeStyle = "#5c4226"; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-0.3, -2.5); c.quadraticCurveTo(-1.2, -4, -2, -4.3); c.moveTo(0.3, -2.5); c.quadraticCurveTo(1.2, -4, 2, -4.3); c.stroke();
}
export function fly(c: C, p: Pup) {
  const f = p.a > 0.5 ? 0.3 : 0.7 + 0.5 * Math.sin(p.t * 90); c.fillStyle = "rgba(230,240,250,.65)"; c.beginPath(); c.ellipse(-0.9, -1.2, 1.7, 0.6 * f + 0.15, -0.5, 0, TAU); c.ellipse(0.4, -1.4, 1.7, 0.6 * f + 0.15, 0.7 - Math.PI, 0, TAU); c.fill();
  oval(c, 0, 0, 1.3, 0.9, 0, "#1a1820"); dot(c, 1.2, -0.1, 0.65, "#8c2c24");
}

// ------------------------------------------------------------------ the scorpion

/** p.a: tail raised; p.b: claws high and open; p.d: rubbing its claws together. */
export function scorpion(c: C, p: Pup) {
  const m = p.mv, a = p.a, b = p.b, t = p.t, body = "#d8b464", dk = "#94702e"; under(c, p, 7); c.lineCap = "round"; c.lineJoin = "round";
  const sway = Math.sin(t * 3 + p.seed) * 0.12 * a;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 4; i++) for (let n = 0; n < 2; n++) { foot(p.ph, i * 0.27 + n * 0.5); const hx = 2.4 - i * 1.7, x = hx + (1.6 - i) * 1.5 + FX * 1.2 * m, y = -FY * 1.1 * m; c.strokeStyle = pass ? (n ? dk : body) : OUT; c.lineWidth = pass ? 0.7 : 1.5; c.beginPath(); c.moveTo(hx, -2.2); c.lineTo((hx + x) / 2 + (1.6 - i) * 0.4, -4 + n * 0.5); c.lineTo(x, y); c.stroke(); }
    // the tail: five beads and the sting, curling up over its back
    let x = -4.6, y = -2.8, an = Math.PI + 0.25 + a * 0.35;
    for (let i = 0; i < 6; i++) { const l = 2.5 - i * 0.12; an += (0.3 + a * 0.22 + sway * 0.5); const nx = x + Math.cos(an) * l, ny = y + Math.sin(an) * l; if (i < 5) dot(c, nx, ny, (1.45 - i * 0.12) + (pass ? 0 : 0.6), pass ? (i % 2 ? dk : body) : OUT); else { c.strokeStyle = pass ? "#5c3414" : OUT; c.lineWidth = pass ? 1 : 2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(nx, ny, nx + Math.cos(an + 1) * 1.7, ny + Math.sin(an + 1) * 1.7); c.stroke(); } x = nx; y = ny; }
    c.fillStyle = pass ? body : OUT; c.beginPath(); c.ellipse(-0.6, -2.7, 4.6 + (pass ? 0 : 0.6), 1.7 + (pass ? 0 : 0.6), -0.05, 0, TAU); c.fill();
    if (pass) { c.strokeStyle = dk; c.lineWidth = 0.5; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(-3.4 + i * 1.5, -4); c.lineTo(-3.2 + i * 1.5, -1.5); } c.stroke(); dot(c, 3, -3.7, 0.4, OUT); dot(c, 3.1, -3.8, 0.14, "#fff"); }
    for (let n = 0; n < 2; n++) { // arms: elbow, then a claw of two fingers
      const wag = Math.sin(t * 4 + n * 2) * 0.5 * b + (p.d ? Math.sin(t * 13 + n * Math.PI) * 0.8 * p.d : 0), ex = 5.2 - n * 0.5, ey = -2.6 - b * 2.2 + n * 0.3, hx = 7.6 + b * 0.4 - n * 0.9, hy = -2.4 - b * 5 + wag + n;
      c.strokeStyle = pass ? (n ? body : dk) : OUT; c.lineWidth = pass ? 1 : 1.9; c.beginPath(); c.moveTo(3, -2.6); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke();
      const op = 0.25 + b * 0.35 * (0.6 + 0.4 * Math.sin(t * 6 + n)); c.fillStyle = pass ? (n ? body : dk) : OUT; const g = pass ? 0 : 0.5;
      c.beginPath(); c.ellipse(hx + 0.6, hy - 0.3, 1.5 + g, 1.1 + g, -0.5 * b, 0, TAU); c.fill(); c.lineWidth = pass ? 0.8 : 1.7; c.beginPath(); for (let s = -1; s <= 1; s += 2) { const q = -0.6 * b + s * op; c.moveTo(hx + 1.4, hy - 0.4); c.quadraticCurveTo(hx + 1.4 + Math.cos(q) * 1.6 , hy - 0.4 + Math.sin(q) * 1.9, hx + 1.4 + Math.cos(q - s * 0.2) * 2.8, hy - 0.4 + Math.sin(q - s * 0.2) * 2.6); } c.stroke();
    }
  }
}

// ------------------------------------------------------------------ the cobra, and the cricket that plays

/** It comes out of a chink behind it, along the floor, and rises: p.a how far out along the floor, p.b how high, p.d its hood, p.look its sway; p.e: it strikes, out along the floor; p.fear: a mouse in it, 0..1 how far down. */
export function cobra(c: C, p: Pup) {
  if (p.a <= 0.01) return; const L = 15 * p.a, H = 23 * p.b, sw = p.look * 4 * p.b, n = 16, w = (u: number) => 1.7 * Math.min(1, 0.55 + u * 0.8);
  const at = (u: number): [number, number] => { const fl = 0.42; if (u < fl) return [-15 + (u / fl) * L, -1.5 + Math.sin(u * 14 + p.ph) * 0.35]; const k = (u - fl) / (1 - fl); return [-15 + L + Math.sin(k * 3) * 2.2 * p.b + sw * k * k + (1 - p.b) * k * 9 * p.a + k * 17 * p.e, -1.5 - H * Math.pow(k, 1.15) * (1 - 0.86 * p.e)]; };
  const lump = (u: number) => (p.fear > 0 ? 1 + 1.25 * Math.exp(-(((u - lerp(0.93, 0.42, p.fear)) / 0.075) ** 2)) : 1);
  c.lineCap = "round"; c.lineJoin = "round"; c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.ellipse(-15 + L * 0.6, 0.3, L * 0.6, 0.9, 0, 0, TAU); c.fill();
  const pts: [number, number][] = CPTS; for (let i = 0; i <= n; i++) { const q = at(i / n); pts[i][0] = q[0]; pts[i][1] = q[1]; }
  const [hx, hy] = pts[n], hood = p.d;
  for (let pass = 0; pass < 2; pass++) {
    const g = pass ? 0 : 1.1; c.strokeStyle = pass ? "#a07a3c" : OUT;
    for (let i = 1; i <= n; i++) { c.lineWidth = w(i / n) * lump(i / n) * 1.7 + g; c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.stroke(); }
    // the hood, spread each side of its neck
    c.save(); c.translate(hx, hy); c.save(); c.rotate(p.look * 0.25 + (1 - p.b * (1 - p.e)) * 1.5); c.fillStyle = pass ? "#8a6430" : OUT; c.beginPath(); c.ellipse(-0.6, 3.6, 1.7 + hood * 2.9 + g / 2, 4.6 + g / 2, 0, 0, TAU); c.fill();
    if (pass) { c.fillStyle = "#d9bb74"; c.beginPath(); c.ellipse(0.1, 3.9, 0.9 + hood * 1.3, 4, 0, 0, TAU); c.fill(); c.strokeStyle = "#5a3c1a"; c.lineWidth = 0.6; c.beginPath(); for (let i = 0; i < 4; i++) { const y = 1.6 + i * 1.5; c.moveTo(-0.8 - hood, y); c.lineTo(1 + hood, y); } c.stroke(); }
    c.restore(); c.fillStyle = pass ? "#a8823f" : OUT; c.beginPath(); c.ellipse(1, -0.9, 3 + g / 2, 1.8 + g / 2, -0.06, 0, TAU); c.fill();
    if (pass) { dot(c, 1.7, -1.5, 0.75, "#f2d24a"); oval(c, 1.8, -1.5, 0.22, 0.65, 0, OUT); c.strokeStyle = OUT; c.lineWidth = 0.4; c.beginPath(); c.moveTo(1.6, -0.1); c.lineTo(3.8, -0.4); c.stroke(); if (p.blink > 0.5) { c.strokeStyle = "#a8823f"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(1, -1.5); c.lineTo(2.4, -1.5); c.stroke(); }
      const fk = (p.t + p.seed) % 1.9; if (fk < 0.35 && p.b > 0.5) { c.strokeStyle = "#c8323a"; c.lineWidth = 0.4; const l = Math.sin((fk / 0.35) * Math.PI) * 3; c.beginPath(); c.moveTo(4, -0.6); c.lineTo(4 + l, -0.5); c.lineTo(4.7 + l, -1.1); c.moveTo(4 + l, -0.5); c.lineTo(4.7 + l, 0.1); c.stroke(); } }
    c.restore();
  }
}
const CPTS: [number, number][] = Array.from({ length: 17 }, () => [0, 0]);
/** p.a: playing (its wings raised and rubbing); p.b: a bow. */
export function cricket(c: C, p: Pup) {
  under(c, p, 4); c.save(); c.translate(-1.5, 0); c.rotate(p.b * 0.35); c.translate(1.5, 0); const t = p.t, pl = p.a, kick = Math.min(1, p.z / 3);
  c.lineCap = "round"; for (let pass = 0; pass < 2; pass++) { c.strokeStyle = pass ? "#6d8a34" : OUT; c.lineWidth = pass ? 0.9 : 1.8; c.beginPath(); c.moveTo(-1.4, -2.4); c.lineTo(-3.8, -5.8 + kick * 3.4); c.lineTo(-4.6 - kick * 3, 0 + kick * 0.6); c.stroke(); c.lineWidth = pass ? 0.6 : 1.3; c.beginPath(); c.moveTo(0.6, -2); c.lineTo(1.2, 0); c.moveTo(2, -2); c.lineTo(3.2, 0); c.stroke(); }
  c.fillStyle = OUT; c.beginPath(); c.ellipse(0, -2.8, 4, 2, -0.1, 0, TAU); c.fill(); oval(c, 0, -2.8, 3.5, 1.5, -0.1, "#8aa848"); oval(c, 3.2, -3.6, 1.7, 1.6, 0, OUT); oval(c, 3.2, -3.6, 1.25, 1.15, 0, "#9dbb56"); dot(c, 3.7, -3.9, 0.5, OUT); dot(c, 3.85, -4.05, 0.17, "#fff");
  const rub = pl * Math.sin(t * 46) * 0.16; for (let i = 0; i < 2; i++) { c.save(); c.translate(1.4, -4); c.rotate(pl * (0.75 + i * 0.12) + rub * (i ? 1 : -1)); c.fillStyle = OUT; c.beginPath(); c.ellipse(-2.7, 0, 3.4, 0.95, 0.06, 0, TAU); c.fill(); oval(c, -2.7, 0, 3, 0.6, 0.06, i ? "#c7b26a" : "#a48f4c"); c.restore(); }
  c.strokeStyle = OUT; c.lineWidth = 0.4; c.beginPath(); const w = Math.sin(t * 3 + p.seed) * 0.8 + pl * Math.sin(t * 8); c.moveTo(3.9, -4.6); c.quadraticCurveTo(6, -8, 9 + w * 0.4, -8.4 + w); c.moveTo(3.5, -4.7); c.quadraticCurveTo(4.6, -9, 7 + w * 0.5, -10 + w * 0.7); c.stroke();
  c.restore();
}

// ------------------------------------------------------------------ the frog

const FBODY = P2("M-5.4 -.8C-6 -3.4 -3.6 -5.6 -.6 -6.6C2 -7.6 5 -7.4 5.6 -5.2C6 -3.4 4.6 -1.2 2 -.6C-1 0 -4.8 .2 -5.4 -.8Z");
/** p.a: its tongue out to (p.d, p.e) from its mouth, 0..1; p.b: its mouth open; p.look: eyes crossed, looking at its nose; p.fear: its throat full. */
export function frog(c: C, p: Pup) {
  under(c, p, 6.4); const t = p.t, air = clamp(p.z / 4), th = 0.4 + 0.6 * Math.max(0, Math.sin(t * 5 + p.seed)) + p.fear; c.lineCap = "round"; c.lineJoin = "round";
  c.save(); c.rotate(-air * 0.3);
  for (let pass = 0; pass < 2; pass++) { c.strokeStyle = pass ? "#3f7d46" : OUT; c.lineWidth = pass ? 1.7 : 2.8; c.beginPath(); c.moveTo(-2.6, -2.4); c.lineTo(lerp(-0.4, -5, air), lerp(-3.6, -1.6, air)); c.lineTo(lerp(-4.6, -9, air), lerp(-0.6, 1.4, air)); c.lineTo(lerp(-1, -11.4, air), lerp(-0.2, 2.6, air)); c.stroke(); c.lineWidth = pass ? 1.1 : 2.1; c.beginPath(); c.moveTo(3, -2.6); c.lineTo(3.8 + air, -1 + air); c.lineTo(4.8 + air, -0.1 + air); c.stroke(); }
  oval(c, 3.6, -2.7, 2.2 + th * 0.5, 1.5 + th * 0.8, 0.3, OUT); put(c, FBODY, "#5fa556", 1.2); oval(c, 3.5, -2.6, 1.9 + th * 0.5, 1.2 + th * 0.8, 0.3, "#dfe6a4");
  c.fillStyle = "#3f7d46"; for (const [x, y, r] of [[-3.4, -3.2, 0.9], [-1, -5, 0.8], [-1.4, -2.8, 0.7], [1, -5.6, 0.6]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  // the mouth, and what comes out of it
  const mo = p.b; if (mo > 0.03) { c.fillStyle = "#6e1f2a"; c.beginPath(); c.moveTo(1.8, -4.2); c.quadraticCurveTo(4.6, -5.4 - mo, 6.4, -5 - mo * 2.2); c.quadraticCurveTo(6, -2.6 + mo, 1.8, -4.2); c.fill(); } else { c.strokeStyle = "#1f3f24"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(1.6, -3.9); c.quadraticCurveTo(4, -3.6, 5.6, -4.6); c.stroke(); }
  if (p.a > 0.01) { const tx = 5.4 + (p.d - 5.4) * p.a, ty = -4.6 + (p.e + 4.6) * p.a; c.strokeStyle = OUT; c.lineWidth = 1.7; c.beginPath(); c.moveTo(4.6, -4.5); c.quadraticCurveTo((5 + tx) / 2, Math.min(-4.6, ty) - 1 + Math.sin(t * 30) * (1 - p.a) * 2, tx, ty); c.stroke(); c.strokeStyle = "#e87a86"; c.lineWidth = 1; c.stroke(); dot(c, tx, ty, 1, "#f09aa4"); }
  // the eye, up on its head
  const lid = blinks(p, 2.9) || p.blink; dot(c, 2.6, -7.4, 2.2, OUT); dot(c, 2.6, -7.4, 1.7, "#5fa556"); if (lid > 0.6) { c.strokeStyle = OUT; c.lineWidth = 0.5; c.beginPath(); c.moveTo(1.4, -7.3); c.lineTo(4, -7.3); c.stroke(); } else { dot(c, 2.9, -7.5, 1.25, "#f3d458"); oval(c, 3 + p.look * 0.7, -7.5 + p.look * 0.5, 0.75, 0.42, 0, OUT); }
  c.restore();
}

// ------------------------------------------------------------------ the baboon, and its mirror

/** seat x y, chest x y, head x y turn, near hand, far hand, near foot, far foot, tail */
export const APE = {
  walk: [-8, -10, 4, -13, 12, -17, 0.1, 6, 0, 8, 0, -8, 0, -6, 0, -18, -12],
  sit: [-3, -5.5, 1, -14, 4.2, -22, 0, 7, -5, 5.5, -4, 6, 0, 4.5, 0, -12, -1],
  gaze: [-3, -5.5, 0.6, -14, 4, -22, 0.05, 11.5, -17, 6, -5, 6, 0, 4.5, 0, -12, -1],
  start: [-4, -7, -1.6, -15, 0, -23.4, -0.25, 11, -13, 4, -21, 6, 0, 3, 0, -13, -8],
  behind: [-3, -5.5, 1.6, -13.6, 6.4, -20.6, 0.2, 13, -11, 11, -8, 6, 0, 4.5, 0, -12, -1],
  preen: [-3, -5.5, 0.6, -14, 4, -22, -0.12, 11.5, -16, 5, -26, 6, 0, 4.5, 0, -12, -1],
};
/** p.b: its teeth bared; p.held: the mirror, in its near hand. */
export function baboon(c: C, p: Pup) {
  const v = p.v!, m = p.mv, fur = "#8f8a72", dk = "#5e5a48", mane = "#b9b49a", face = "#b5614e"; under(c, p, 9); c.lineCap = "round"; c.lineJoin = "round";
  const bob = Math.sin(p.ph * 2) * 0.5 * m;
  for (let pass = 0; pass < 2; pass++) {
    const g = pass ? 0 : 1.3, col = (f: string) => (pass ? f : OUT);
    const limb = (hx: number, hy: number, fx: number, fy: number, off: number, bx: number, w: number, f: string) => { foot(p.ph, off); const x = fx + FX * 4.6 * m, y = fy - FY * 2.6 * m; c.strokeStyle = col(f); c.lineWidth = w + g; c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo((hx + x) / 2 + bx, (hy + y) / 2, x, y - 0.8); c.stroke(); };
    c.strokeStyle = col(dk); c.lineWidth = 1.4 + g; c.beginPath(); c.moveTo(v[0] - 2, v[1] - 1); c.quadraticCurveTo(v[15], v[16] - 5, v[15] - 1, v[16] + 2); c.stroke();
    limb(v[2] + 1, v[3], v[9], v[10], 0.5, -1, 2.4, dk); limb(v[0], v[1] + 1, v[13], v[14], 0, 4, 2.8, dk);
    c.fillStyle = col(fur); c.beginPath(); c.ellipse(v[0], v[1], 5 + g / 2, 4.6 + g / 2, 0, 0, TAU); c.fill(); c.strokeStyle = col(fur); c.lineWidth = 8.4 + g; c.beginPath(); c.moveTo(v[0], v[1] - 0.6); c.lineTo(v[2], v[3] + 1 + bob); c.stroke();
    limb(v[0], v[1] + 1, v[11], v[12], 0.5, 4, 3, fur);
    // the mane: a great cape of hair over shoulders and head
    c.fillStyle = col(mane); c.beginPath(); c.ellipse(lerp(v[2], v[4], 0.3) - 1, lerp(v[3], v[5], 0.35) + bob, 6 + g / 2, 6.6 + g / 2, -0.3, 0, TAU); c.fill();
    if (pass) { c.strokeStyle = "#8c8770"; c.lineWidth = 0.6; c.beginPath(); for (let i = 0; i < 5; i++) { const x = v[2] - 4 + i * 1.9, y = lerp(v[3], v[5], 0.2) + bob; c.moveTo(x, y - 2); c.lineTo(x - 0.8, y + 4.4); } c.stroke(); }
  }
  c.save(); c.translate(v[4], v[5] + bob); c.rotate(v[6] + p.look * 0.3);
  oval(c, -1, -0.4, 5.3, 5.1, 0, OUT); oval(c, -1, -0.4, 4.7, 4.5, 0, mane);
  put(c, MUZZ, face, 1.1); oval(c, 1.6, -1.5, 1.7, 1.3, 0.2, "#8a4436"); dot(c, 2.1, -1.5, 0.75, "#f0c050"); dot(c, 2.35, -1.5, 0.4, OUT); if (blinks(p) || p.blink > 0.5) { c.strokeStyle = "#8a4436"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(1.2, -1.5); c.lineTo(3, -1.5); c.stroke(); }
  c.strokeStyle = "#d8d2b8"; c.lineWidth = 0.9; c.beginPath(); c.moveTo(0.6, -3); c.lineTo(3.4, -2.6); c.stroke(); dot(c, 7, 0.2, 0.5, OUT);
  if (p.b > 0.1) { c.fillStyle = "#4a1418"; c.beginPath(); c.moveTo(2.6, 2); c.lineTo(7, 1.4); c.lineTo(6.2, 2.4 + p.b * 1.8); c.lineTo(3, 3); c.fill(); c.fillStyle = "#fff6e0"; c.fillRect(5.6, 1.5, 0.7, 1.4 * p.b); c.fillRect(4, 1.7, 1.2, 0.6 * p.b); } else { c.strokeStyle = OUT; c.lineWidth = 0.5; c.beginPath(); c.moveTo(3, 2.2); c.quadraticCurveTo(5, 2.4, 7, 1.5); c.stroke(); }
  c.restore();
  // the near arm last, with what is in its hand
  if (p.held) { const q = p.held; c.save(); c.translate(v[7], v[8]); c.rotate(q.rot); q.draw(c, q); c.restore(); }
  foot(p.ph, 0); const hx = v[7] + FX * 4.6 * m, hy = v[8] - FY * 2.6 * m; for (let pass = 0; pass < 2; pass++) { c.strokeStyle = pass ? fur : OUT; c.lineWidth = pass ? 2.5 : 3.8; c.beginPath(); c.moveTo(v[2] + 1, v[3] + bob); c.quadraticCurveTo((v[2] + hx) / 2 - 1, (v[3] + hy) / 2 + 2.4, hx, hy - 0.6); c.stroke(); } dot(c, hx, hy - 0.7, 1.3, "#6a4a3e");
}
const MUZZ = P2("M-.4 -3.4C2 -4 3.6 -3 4.4 -1.4C6.4 -1.2 7.8 -.4 7.7 .9C7.4 2.4 5 2.8 3 2.9C.6 3 -.8 1.6 -.9 -.4C-1 -1.8 -1 -3 -.4 -3.4Z");
/** A hand-mirror of polished bronze; the hand holds it at (0, 0). p.glow: the light it catches. */
export function mirror(c: C, p: Pup) {
  c.strokeStyle = OUT; c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 1.6); c.lineTo(0, -3.4); c.stroke(); c.strokeStyle = "#3f8a7c"; c.lineWidth = 1; c.stroke();
  oval(c, 0, -7, 3.1, 4.3, 0, OUT); oval(c, 0, -7, 2.5, 3.7, 0, "#d99a3c"); oval(c, 0, -7, 1.9, 3, 0, "#f4cf7a"); c.strokeStyle = `rgba(255,255,240,${(0.35 + 0.6 * p.glow).toFixed(2)})`; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-1, -5.4); c.lineTo(0.8, -8.8); c.stroke();
}

// ------------------------------------------------------------------ the hedgehog

const HOG = P2("M-6 -.6C-6.8 -5.4 -3 -8.2 .6 -7.8C3.6 -7.4 5 -5 5.2 -3L4.4 -.6C1 0 -4 .2 -6 -.6Z");
/** p.a: rolled up. */
export function hedgehog(c: C, p: Pup) {
  const a = ease(p.a), m = p.mv * (1 - a); under(c, p, 6.2); c.lineCap = "round";
  if (a < 0.8) { for (let i = 0; i < 4; i++) { foot(p.ph, i * 0.25); const x = [-3.4, -2, 2.4, 3.6][i] + FX * 1.1 * m; c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x * 0.9, -1.4); c.lineTo(x, -FY * m); c.stroke(); }
    c.save(); c.translate(4.2, -3 + Math.sin(p.ph) * 0.2 * m); c.scale(1 - a, 1 - a * 0.5); c.rotate(p.look * 0.3); put(c, HFACE, "#e6cfa0", 1.1); dot(c, 1, -1, 0.55, OUT); dot(c, 1.2, -1.2, 0.17, "#fff"); dot(c, 4.4 + Math.sin(p.t * 17) * 0.12, 0, 0.75, OUT); c.save(); c.translate(-0.8, -1.8); c.scale(0.8, 0.9); put(c, EARM, "#c9a878", 0.9); c.restore(); c.restore(); }
  c.save(); c.translate(0, -4 * a); c.rotate(p.ph * 0 + a * 0.4); c.translate(0, 4 * a - a * 0.2);
  for (let pass = 0; pass < 2; pass++) { c.strokeStyle = pass ? "#e9d6a8" : OUT; c.lineWidth = pass ? 0.5 : 1.3; c.beginPath(); for (let i = 0; i < 15; i++) { const an = lerp(-3.05, -0.5, i / 14) * (1 + a * 0.35) + a * 0.5, r0 = 4, r = 6.4 + (i % 2) * 0.8 + p.fear; c.moveTo(-0.4 + Math.cos(an) * r0 * 1.1, -2.6 - a + Math.sin(an) * r0); c.lineTo(-0.4 + Math.cos(an - 0.12) * r * 1.02, -2.6 - a + Math.sin(an - 0.12) * r); } c.stroke(); }
  if (a < 0.98) { c.globalAlpha = 1 - a; put(c, HOG, "#6d4f33", 0.6); c.globalAlpha = 1; } if (a > 0.02) { c.globalAlpha = a; dot(c, -0.2, -4.4, 4.9, OUT); dot(c, -0.2, -4.4, 4.5, "#6d4f33"); c.globalAlpha = 1; }
  c.strokeStyle = "#cdb487"; c.lineWidth = 0.45; c.beginPath(); for (let i = 0; i < 16; i++) { const x = -4.4 + (i % 6) * 1.6 + (i > 5 ? 0.8 : 0), y = -6.4 + Math.floor(i / 6) * 1.9 + Math.abs(x) * 0.12; c.moveTo(x, y); c.lineTo(x - 1.1, y - 1); } c.stroke();
  c.restore();
}
const HFACE = P2("M-1.6 1.6C-2 -1.4 -.4 -2.6 1 -2.2C2.6 -1.6 3.6 -.8 4.6 -.3C4.8 .4 4 .8 3 1.2C1.4 2 -.8 2.4 -1.6 1.6Z");

// ------------------------------------------------------------------ the crystal floor: a crab that lives in a gem

export const GEMS = [
  { c: ["#cfe6f2", "#8fb4cc", "#5d7f9c"], d: P2("M-5 0L-5.6 -4L-2.6 -8.6L1 -9.6L4 -6L4.6 0Z"), f: P2("M-2.6 -8.6L-1.4 -3.4L-5 0L-5.6 -4Z"), g: P2("M1 -9.6L-1.4 -3.4L4.6 0L4 -6Z") },
  { c: ["#f0c8ea", "#c088c4", "#7c4f92"], d: P2("M-6.6 0L-7.6 -5L-4 -12L0 -15.6L4.6 -10L5.6 -4L5 0Z"), f: P2("M-4 -12L-2 -5L-6.6 0L-7.6 -5Z"), g: P2("M0 -15.6L-2 -5L5 0L5.6 -4L4.6 -10Z") },
  { c: ["#ffe6a6", "#e0ac4c", "#94642a"], d: P2("M-3.4 0L-3.8 -3L-1.4 -5.8L1.6 -5.6L3.2 -2.6L3 0Z"), f: P2("M-1.4 -5.8L-.6 -2L-3.4 0L-3.8 -3Z"), g: P2("M1.6 -5.6L-.6 -2L3 0L3.2 -2.6Z") },
  { c: ["#a8f4e2", "#4fbfae", "#1f7a74"], d: P2("M-7 0L-8 -6L-4.6 -9L-3 -16L.6 -11L3.4 -14.6L6.4 -7L6 0Z"), f: P2("M-4.6 -9L-2 -4L-7 0L-8 -6Z"), g: P2("M.6 -11L-2 -4L6 0L6.4 -7L3.4 -14.6Z") },
];
export function gem(c: C, k: number, tw: number) {
  const q = GEMS[k]; put(c, q.d, q.c[1], 1.2); c.fillStyle = q.c[0]; c.fill(q.f); c.fillStyle = q.c[2]; c.globalAlpha = 0.75; c.fill(q.g); c.globalAlpha = 1; c.strokeStyle = `rgba(255,255,255,${(0.35 + 0.6 * tw).toFixed(2)})`; c.lineWidth = 0.5; c.stroke(q.f);
}
/** An empty gem on the floor; p.a which one; p.b (0..1) it has eyes of its own after all. */
export function shell(c: C, p: Pup) {
  under(c, p, 6); const tw = Math.pow(Math.max(0, Math.sin(p.t * 1.3 + p.seed)), 12);
  if (p.b > 0.02) { c.strokeStyle = OUT; c.lineWidth = 1.5; c.lineCap = "round"; c.beginPath(); for (let i = 0; i < 4; i++) { foot(p.ph, i * 0.25); const x = -5 + i * 3.3; c.moveTo(x * 0.8, -1 - p.b * 2); c.lineTo(x * 1.15 + FX * 1.3 * p.mv, -FY * p.mv); } c.stroke(); }
  c.save(); c.translate(0, -p.b * 2.6); gem(c, p.a, tw);
  if (p.b > 0.02) for (const x of [-1.2, 1.8]) { oval(c, x, -5, 1.2, 1.3 * p.b, 0, OUT); oval(c, x, -5, 0.85, 0.95 * p.b, 0, "#fffbe0"); dot(c, x + 0.3, -5, 0.4 * p.b, OUT); } c.restore();
}
/** p.a: the gem on its back (-1 none); p.b: drawn in under it; p.d: claws up; p.e: its colour. */
export function crab(c: C, p: Pup) {
  const b = ease(p.b), m = p.mv, col = p.e ? "#d98a5c" : "#c9586a", dk = p.e ? "#8a4f30" : "#7c2f44"; under(c, p, 6); c.lineCap = "round"; c.lineJoin = "round"; const up = (1 - b) * 2;
  if (b < 0.95) {
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 3; i++) for (let n = 0; n < 2; n++) { foot(p.ph, i * 0.33 + n * 0.5); const hx = 2.6 - i * 1.6, x = hx + 2.6 - i * 1.3 + FX * 1.3 * m, y = -FY * 1.2 * m; c.strokeStyle = pass ? (n ? dk : col) : OUT; c.lineWidth = pass ? 0.9 : 1.8; c.beginPath(); c.moveTo(hx, -2 - up * 0.4); c.lineTo((hx + x) / 2 + 0.6, -3.6 - up * 0.3); c.lineTo(lerp(x, hx, b), y); c.stroke(); }
    oval(c, 2.4 - b * 2, -3 - up * 0.3, 3.6, 2.4, 0, OUT); oval(c, 2.4 - b * 2, -3 - up * 0.3, 3.1, 1.9, 0, col); if (p.a < 0) { oval(c, -2, -2.6, 3.4, 2, 0.15, OUT); oval(c, -2, -2.6, 2.9, 1.5, 0.15, "#f2b8a8"); c.strokeStyle = "#c98474"; c.lineWidth = 0.4; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(-3.6 + i * 1.3, -3.8); c.lineTo(-3.4 + i * 1.3, -1.4); } c.stroke(); }
    const ex = 4.6 - b * 4; for (let n = 0; n < 2; n++) { c.strokeStyle = OUT; c.lineWidth = 1.2; c.beginPath(); c.moveTo(ex - n, -4); c.lineTo(ex + 0.5 - n * 1.3, -7 + b * 2 + n * 0.3); c.stroke(); dot(c, ex + 0.5 - n * 1.3, -7.2 + b * 2 + n * 0.3, 1, OUT); dot(c, ex + 0.6 - n * 1.3, -7.2 + b * 2 + n * 0.3, 0.6, "#fff"); dot(c, ex + 0.75 - n * 1.3 + p.look * 0.15, -7.2 + b * 2 + n * 0.3, 0.33, OUT); }
    for (let n = 0; n < 2; n++) { const hx = 7 - b * 5 - n, hy = -2 - p.d * 5.4 - n * 0.6 + Math.sin(p.t * 5 + n * 2) * 0.4; c.strokeStyle = OUT; c.lineWidth = 2.2; c.beginPath(); c.moveTo(4 - b * 3, -2.8); c.lineTo(6.6 - b * 5 - n * 0.4, -1.4 - p.d * 2); c.lineTo(hx, hy); c.stroke(); c.strokeStyle = n ? col : dk; c.lineWidth = 1.2; c.stroke(); oval(c, hx + 0.8, hy - 0.5, 2.1, 1.5, -0.5 - p.d * 0.6, OUT); oval(c, hx + 0.8, hy - 0.5, 1.6, 1, -0.5 - p.d * 0.6, n ? col : dk); }
  }
  if (p.a >= 0) { c.save(); c.translate(-2.4 * (1 - b), -up); c.rotate(-0.12 * (1 - b) + Math.sin(p.ph) * 0.05 * m); gem(c, p.a, Math.pow(Math.max(0, Math.sin(p.t * 1.1 + p.seed)), 12)); c.restore(); }
}

// ------------------------------------------------------------------ the sleepers' floor: a hand, and what it has lost

/** A bandaged arm from behind the side of a door; (0, 0) is its elbow's end, out of sight. p.a: how far it reaches; p.b: its fingers spread; p.rot is its slope; p.d: fingers walking or patting. */
export function hand(c: C, p: Pup) {
  const L = p.a, t = p.t; if (L < 0.5) return; c.lineCap = "round"; c.lineJoin = "round"; const tap = p.d;
  for (let pass = 0; pass < 2; pass++) {
    const g = pass ? 0 : 1.3; c.strokeStyle = pass ? "#d3c8a6" : OUT; c.lineWidth = 3.6 + g; c.beginPath(); c.moveTo(-14, -4.6); c.quadraticCurveTo(L * 0.4, -6.6, L - 3, -3.2); c.stroke();
    c.fillStyle = pass ? "#d3c8a6" : OUT; c.beginPath(); c.ellipse(L - 1.4, -2.6, 2.7 + g / 2, 2 + g / 2, 0.25, 0, TAU); c.fill();
    for (let i = 0; i < 4; i++) { const k = i / 3, lift = Math.max(0, Math.sin(t * 9 - i * 0.9)) * tap * 1.6, sp = p.b; c.strokeStyle = pass ? (i % 2 ? "#c0b48f" : "#d9cfb0") : OUT; c.lineWidth = 1.15 + g; c.beginPath(); c.moveTo(L - 0.6, -3.4 + k * 1.5); c.lineTo(L + 1.6 + sp * 0.6, -4 + k * 2 - lift - sp * (1 - k) * 1.6); c.lineTo(L + 3.4 + sp * 1.2 - k * 0.5, -1.8 + k * 1.4 - lift - sp * (1 - k) * 2.4); c.stroke(); }
    c.strokeStyle = pass ? "#c0b48f" : OUT; c.lineWidth = 1.2 + g; c.beginPath(); c.moveTo(L - 2.2, -1.8); c.lineTo(L - 0.4, -0.3); c.stroke();
  }
  c.strokeStyle = "#94896a"; c.lineWidth = 0.55; c.beginPath(); for (let x = L - 4; x > -14; x -= 2.5) { const y = -4.6 - Math.sin(clamp((x + 14) / (L + 14)) * Math.PI) * 0.9; c.moveTo(x - 0.8, y - 1.6); c.lineTo(x + 0.6, y + 2); } c.stroke();
  // one end of the linen has worked loose
  c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); const s = Math.sin(t * 2) * 0.7; c.moveTo(L - 5, -3); c.quadraticCurveTo(L - 6 + s, -1, L - 5.4 + s, 0.4); c.stroke(); c.strokeStyle = "#e6ddc2"; c.lineWidth = 0.8; c.stroke();
}
const USH = P2("M-1.8 0L-2 -5C-2.6 -6.4 -2.5 -8.6 -1.6 -9.6C-.6 -10.6 .6 -10.6 1.6 -9.6C2.5 -8.6 2.6 -6.4 2 -5L1.8 0Z");
/** A little blue servant of glazed clay. Stands at (0, 0); p.rot lays it down. */
export function ushabti(c: C, _p: Pup) { put(c, USH, "#3f9ec0", 1.1); oval(c, 0, -8, 1.2, 1.3, 0, "#7fd0e2"); c.fillStyle = "#173c58"; c.fillRect(-0.8, -8.4, 0.5, 0.5); c.fillRect(0.3, -8.4, 0.5, 0.5); c.strokeStyle = "#173c58"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(-1.8, -5.4); c.lineTo(1.4, -4.2); c.moveTo(1.8, -5.4); c.lineTo(-1.4, -4.2); c.moveTo(-1.4, -2.6); c.lineTo(1.4, -2.6); c.moveTo(-1.3, -1.4); c.lineTo(1.3, -1.4); c.stroke(); }

// ------------------------------------------------------------------ the ship's own: a mender, a bolt, an eye that floats

const HULL = P2("M-5.4 -2.6C-5.4 -6.6 -3 -8.4 0 -8.4C3 -8.4 5.4 -6.6 5.4 -2.6Z");
/** p.a: its arm, down (0) to up (1); p.b: a brush on the arm, sweeping; p.d: sagging; p.held: in its grip; p.glow: its lamp. */
export function mender(c: C, p: Pup) {
  const m = p.mv, t = p.t, sag = p.d; under(c, p, 6); c.lineCap = "round"; c.lineJoin = "round"; const y = Math.sin(p.ph * 2) * 0.3 * m + sag * 1.6;
  c.fillStyle = OUT; c.fillRect(-5.6, -2.9 + y * 0.4, 11.2, 1.8); for (let i = 0; i < 3; i++) { const x = -3.8 + i * 3.8; dot(c, x, -1.3, 1.6, OUT); dot(c, x, -1.3, 1, "#8a949e"); c.strokeStyle = OUT; c.lineWidth = 0.4; c.beginPath(); c.moveTo(x, -1.3); c.lineTo(x + Math.cos(p.ph * 1.6 + i) * 1, -1.3 + Math.sin(p.ph * 1.6 + i) * 1); c.stroke(); }
  c.save(); c.translate(0, y); put(c, HULL, "#b8853e", 1.2); c.strokeStyle = "#f2cd84"; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-3.9, -5); c.quadraticCurveTo(-3, -7.4, -0.4, -7.6); c.stroke(); c.strokeStyle = "#6a4416"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-5.2, -4); c.lineTo(5.2, -4); c.stroke(); for (let i = 0; i < 4; i++) dot(c, -3.9 + i * 2.6, -3.3, 0.35, "#6a4416");
  // its one eye on a stalk, and the lamp behind
  const ex = 2.4 + p.look, ey = -11.6 + sag * 2.4; c.strokeStyle = OUT; c.lineWidth = 1.7; c.beginPath(); c.moveTo(1, -8); c.lineTo(ex, ey); c.stroke(); c.strokeStyle = "#8a949e"; c.lineWidth = 0.8; c.stroke(); dot(c, ex, ey, 2.4, OUT); dot(c, ex, ey, 1.9, "#d9e2e6"); const lid = blinks(p, 4.1) || p.blink; dot(c, ex + 0.5 + p.look * 0.3, ey + 0.1 + sag * 0.5, 1, lid ? "#d9e2e6" : "#15303a"); if (!lid) dot(c, ex + 0.8 + p.look * 0.3, ey - 0.2 + sag * 0.5, 0.35, "#8ffbe8"); else { c.strokeStyle = OUT; c.lineWidth = 0.5; c.beginPath(); c.moveTo(ex - 1.2, ey); c.lineTo(ex + 1.8, ey); c.stroke(); }
  dot(c, -3, -8.6, 1.1, OUT); dot(c, -3, -8.6, 0.7, p.glow > 0.4 ? "#ffb050" : "#2f8f84");
  const a = lerp(0.52, -1.05, p.a) + (p.b ? Math.sin(t * 8) * 0.22 : 0), sx = 4, sy = -5, gx = sx + Math.cos(a) * 6.4, gy = sy + Math.sin(a) * 6.4, bx = (sx + gx) / 2 + 1.5 * Math.sin(a), by = (sy + gy) / 2 - 1.8;
  c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy); c.lineTo(bx, by); c.lineTo(gx, gy); c.stroke(); c.strokeStyle = "#8a949e"; c.lineWidth = 1; c.stroke(); dot(c, bx, by, 0.8, "#c9d2d8");
  if (p.b) { c.save(); c.translate(gx, gy); c.fillStyle = OUT; c.fillRect(-2, -0.7, 4, 1.4); c.strokeStyle = "#d9b56a"; c.lineWidth = 0.6; c.beginPath(); for (let i = -2; i <= 2; i++) { c.moveTo(i * 0.8, 0.5); c.lineTo(i * 1.1 - Math.cos(t * 8) * 0.8, 2.6); } c.stroke(); c.restore(); }
  else { c.strokeStyle = OUT; c.lineWidth = 1.2; c.beginPath(); for (let s = -1; s <= 1; s += 2) { c.moveTo(gx, gy); c.lineTo(gx + Math.cos(a + s * 0.6) * 1.8, gy + Math.sin(a + s * 0.6) * 1.8); } c.stroke(); }
  if (p.held) { const q = p.held; c.save(); c.translate(gx + Math.cos(a) * 1.8, gy + Math.sin(a) * 1.8 + 1.5); c.rotate(q.rot); q.draw(c, q); c.restore(); }
  c.restore();
}
/** A bolt, lying at (0, 0). */
export function bolt(c: C, p: Pup) { c.save(); c.translate(0, -1.6); c.rotate(p.ph); c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos((i / 6) * TAU) * 2, Math.sin((i / 6) * TAU) * 2); c.closePath(); c.strokeStyle = OUT; c.lineWidth = 1.1; c.stroke(); c.fillStyle = "#c6ccd0"; c.fill(); dot(c, 0, 0, 0.8, "#3a444c"); c.strokeStyle = "#fff"; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-1.2, -1); c.lineTo(0, -1.6); c.stroke(); c.restore(); }
/** An eye that floats, its middle at (0, 0) lifted by z. p.a: how wide it opens; p.b: a fan of light down over what it reads, p.d its slope; p.look; p.fear: its fins flat. */
export function orb(c: C, p: Pup) {
  const t = p.t, y = Math.sin(t * 2.1 + p.seed) * 0.8; c.fillStyle = "rgba(0,0,0,.22)"; c.beginPath(); c.ellipse(0, p.z + 0.4, 4.4, 0.8, 0, 0, TAU); c.fill(); c.save(); c.translate(0, y);
  if (p.b > 0.01) { const q = p.d + Math.sin(t * 5) * 0.16; c.globalAlpha = 0.3 * p.b; c.fillStyle = "#8ffbe8"; c.beginPath(); c.moveTo(3, 0.6); c.lineTo(3 + Math.cos(q - 0.2) * 24, Math.sin(q - 0.2) * 24); c.lineTo(3 + Math.cos(q + 0.2) * 24, Math.sin(q + 0.2) * 24); c.fill(); c.globalAlpha = 0.75 * p.b; c.fillRect(3, 0.4, 0, 0); c.strokeStyle = "#d8fff8"; c.lineWidth = 0.4; c.beginPath(); c.moveTo(3, 0.6); c.lineTo(3 + Math.cos(q) * 23, Math.sin(q) * 23); c.stroke(); c.globalAlpha = 1; }
  for (let i = 0; i < 3; i++) { const a = 2.3 + i * 0.85 + Math.sin(t * 3 + i) * 0.12, k = 1 - p.fear * 0.5; c.save(); c.rotate(a); put(c, FIN, "#7b8aa8", 0.9); c.restore(); void k; }
  dot(c, 0, 0, 5, OUT); dot(c, 0, 0, 4.4, "#4b5878"); c.strokeStyle = "#a9badc"; c.lineWidth = 0.7; c.beginPath(); c.arc(0, 0, 3.6, 3.5, 4.8); c.stroke();
  const lid = blinks(p, 3.7) || p.blink, op = lid ? 0.12 : clamp(0.7 + p.a * 0.3); oval(c, 1.2, 0.2, 3, 3 * op, 0, OUT); oval(c, 1.2, 0.2, 2.5, 2.5 * op, 0, "#eafdf8"); if (!lid) { const ix = 1.8 + p.look * 0.8, iy = 0.3 + p.d * 0.8 * p.b; dot(c, ix, iy, 1.5, "#28b8a8"); dot(c, ix, iy, 0.7 + p.fear * 0.5, OUT); dot(c, ix + 0.4, iy - 0.5, 0.35, "#fff"); }
  c.restore();
}
const FIN = P2("M4 -1.4L8 0L4 1.4Z");
/** A pair of eyes in the dark of a chink; p.look where they turn (-1..1), p.blink, p.a how open. */
export function eyes(c: C, p: Pup, cold: boolean) {
  const o = p.a * (blinks(p, 2.7) || p.blink ? 0.12 : 1); if (o < 0.03) return;
  for (const x of [-1.2, 1.2]) { oval(c, x, -2.8, 0.95, 0.95 * o, 0, cold ? "#9ffcec" : "#ffd77a"); oval(c, x + p.look * 0.4, -2.8, 0.35, 0.8 * o, 0, "#120a06"); }
}
