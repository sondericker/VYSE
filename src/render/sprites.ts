// Every object is drawn with code: no image files, so the art stays crisp at any size.
// House rules: dark brown outline (OUT) of one weight, light from the top left, soft contact shadows.
import { Ent, has } from "../core/sim";
import { P, wordColor } from "../core/words";
import { BEAM, BEAM_RGB, FONT_MONO, rgba } from "./theme";

type C = CanvasRenderingContext2D;
type RGB = [number, number, number];
const OUT = "#24170b";
const TAU = Math.PI * 2;

/** The alpha every part of the sprite being drawn is multiplied by (Look.alpha). */
let GA = 1;
const alpha = (c: C, a: number) => { c.globalAlpha = GA * a; };
const outline = (T: number) => Math.max(1.5, T * 0.035);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Deterministic 0..1 from a number: the same chips and speckles every frame. */
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mixRGB = (a: RGB, b: RGB, t: number) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;

/** Soft contact shadow under a standing thing: a wide faint pool and a tighter dark core. */
function shadow(c: C, x: number, y: number, T: number, w = 0.28, a = 0.32) {
  if (w <= 0 || a <= 0) return;
  const cx = x + T * 0.015, cy = y + T * 0.36;
  c.fillStyle = `rgba(24,12,0,${a * 0.45})`;
  c.beginPath(); c.ellipse(cx, cy, T * w * 1.14, T * w * 0.42, 0, 0, TAU); c.fill();
  c.fillStyle = `rgba(24,12,0,${a * 0.7})`;
  c.beginPath(); c.ellipse(cx, cy, T * w * 0.84, T * w * 0.29, 0, 0, TAU); c.fill();
}

function rr(c: C, x: number, y: number, w: number, h: number, r: number) {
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
function glint(c: C, x: number, y: number, r: number, a: number, col = "255,255,255") {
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
function glow(c: C, x: number, y: number, r: number, rgb: RGB, a: number) {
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
  active?: boolean; // glyph: a beam of its color passes through it
  open?: number;    // door: 0 shut .. 1 open
  moving?: number;  // 0..1 how far through a step, for the little hop
  held?: boolean;   // plate: something rests on it
}

export function drawFlame(c: C, x: number, y: number, r: number, t: number, seed = 0) {
  const f = 1 + 0.12 * Math.sin(t * 17 + seed) + 0.08 * Math.sin(t * 29.3 + seed * 2);
  const sway = Math.sin(t * 7 + seed) * r * 0.18;
  const g = c.createRadialGradient(x, y, 0, x, y - r * 0.3, r * 1.5 * f);
  g.addColorStop(0, "#fffbe0");
  g.addColorStop(0.35, "#ffd35a");
  g.addColorStop(0.75, "#ff8a2a");
  g.addColorStop(1, "rgba(255,90,20,0)");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - r * 0.62, y + r * 0.3);
  c.bezierCurveTo(x - r * 0.9, y - r * 0.5, x - r * 0.1 + sway, y - r * 1.0, x + sway, y - r * 1.9 * f);
  c.bezierCurveTo(x + r * 0.2 + sway, y - r * 1.0, x + r * 0.9, y - r * 0.5, x + r * 0.62, y + r * 0.3);
  c.quadraticCurveTo(x, y + r * 0.85, x - r * 0.62, y + r * 0.3);
  c.fill();
}

function seeker(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const you = has(e, P.YOU);
  const m = L.moving ?? 0;
  const hop = m ? Math.sin(m * Math.PI) * T * 0.09 : 0;
  const breathe = Math.sin(L.t * 2.2) * T * 0.008;
  shadow(c, x, y, T, 0.27 - (hop / T) * 0.6);
  // squash and stretch about the feet
  const st = m ? Math.sin(m * Math.PI * 2) * 0.07 : 0;
  c.save();
  c.translate(x, y + T * 0.36);
  c.scale(1 - st, 1 + st);
  c.translate(-x, -(y + T * 0.36));
  y -= hop;
  const side = e.dir === 2 ? -1 : 1;
  const back = e.dir === 3;
  const lw = Math.max(1.5, T * 0.035);
  c.lineJoin = "round"; c.lineCap = "round";
  // scarf tail, blown back
  const wave = Math.sin(L.t * 5 + e.id) * T * 0.02 + (m ? T * 0.05 : 0);
  c.strokeStyle = OUT; c.lineWidth = lw * 2.6;
  const tail = () => {
    c.beginPath();
    c.moveTo(x - side * T * 0.06, y - T * 0.13);
    c.quadraticCurveTo(x - side * T * 0.2, y - T * 0.12 + wave, x - side * T * 0.3, y - T * 0.04 + wave * 2);
  };
  tail(); c.stroke();
  c.strokeStyle = you ? "#c8452f" : "#77706a"; c.lineWidth = lw * 1.5; tail(); c.stroke();
  // torch
  const tx = x + side * T * 0.28, ty = y - T * 0.2;
  c.strokeStyle = OUT; c.lineWidth = lw * 2.4;
  c.beginPath(); c.moveTo(x + side * T * 0.17, y + T * 0.14); c.lineTo(tx, ty); c.stroke();
  c.strokeStyle = "#8a5a2b"; c.lineWidth = lw * 1.2; c.stroke();
  c.fillStyle = "#3a2a18"; c.beginPath(); c.arc(tx, ty, T * 0.035, 0, TAU); c.fill();
  // cloak
  const g = c.createLinearGradient(x - T * 0.25, 0, x + T * 0.25, 0);
  if (you) { g.addColorStop(0, "#ffdc7c"); g.addColorStop(0.55, "#f2b441"); g.addColorStop(1, "#c07c1e"); }
  else { g.addColorStop(0, "#b3a590"); g.addColorStop(1, "#7b6d5a"); }
  c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = lw;
  const sway = m ? Math.sin(m * Math.PI * 2) * T * 0.03 : 0;
  c.beginPath();
  c.moveTo(x, y - T * 0.17 - breathe);
  c.quadraticCurveTo(x + T * 0.11, y + T * 0.04, x + T * 0.26 + sway, y + T * 0.3);
  c.quadraticCurveTo(x, y + T * 0.41, x - T * 0.26 + sway, y + T * 0.3);
  c.quadraticCurveTo(x - T * 0.11, y + T * 0.04, x, y - T * 0.17 - breathe);
  c.fill(); c.stroke();
  // the hem: a band of darker cloth with three marks
  c.save(); c.clip();
  c.fillStyle = you ? "rgba(150,80,10,0.55)" : "rgba(60,50,40,0.5)";
  c.fillRect(x - T * 0.3, y + T * 0.24, T * 0.6, T * 0.2);
  c.fillStyle = you ? "rgba(255,240,190,0.7)" : "rgba(200,190,170,0.4)";
  for (let k = -1; k <= 1; k++) { c.beginPath(); c.arc(x + k * T * 0.1 + sway, y + T * 0.305, T * 0.014, 0, TAU); c.fill(); }
  c.restore();
  c.strokeStyle = rgba(OUT, 0.3); c.lineWidth = lw * 0.6;
  c.beginPath(); c.moveTo(x + side * T * 0.03, y - T * 0.02); c.quadraticCurveTo(x + side * T * 0.07, y + T * 0.13, x + side * T * 0.05, y + T * 0.24); c.stroke();
  // head
  const hy = y - T * 0.25 - breathe;
  c.strokeStyle = OUT; c.lineWidth = lw;
  c.fillStyle = you ? "#ffe6b0" : "#c9bda8";
  c.beginPath(); c.arc(x, hy, T * 0.12, 0, TAU); c.fill(); c.stroke();
  // headcloth
  c.fillStyle = you ? "#3b6fb5" : "#6d6a70";
  c.beginPath();
  if (back) c.arc(x, hy, T * 0.12, 0, TAU);
  else { c.arc(x, hy, T * 0.12, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(x, hy - T * 0.05, x - T * 0.12, hy - T * 0.008); }
  c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = you ? "#f0d48a" : "#9a958c"; c.lineWidth = lw * 0.7;
  c.beginPath(); c.arc(x, hy, T * 0.12, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
  // eyes: they look where it faces, and blink now and then
  if (!back) {
    const blink = (L.t * 0.37 + e.id * 0.13) % 1 > 0.965;
    const ex = e.dir === 1 ? 0 : side * T * 0.035;
    c.fillStyle = OUT;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(x + ex + s * T * 0.042, hy + T * 0.025, T * 0.016, blink || !you ? T * 0.004 : T * 0.022, 0, 0, TAU);
      c.fill();
    }
  }
  c.restore();
  // flame or smoke (not squashed)
  if (you) drawFlame(c, tx, ty - T * 0.05 - hop * 0.0, T * 0.085, L.t, e.id);
  else {
    c.strokeStyle = "rgba(190,190,200,0.35)"; c.lineWidth = lw * 0.8;
    for (let k = 0; k < 2; k++) {
      const ph = (L.t * 0.5 + k * 0.5) % 1;
      c.globalAlpha = L.alpha * (1 - ph) * 0.8;
      c.beginPath();
      c.arc(tx + Math.sin(ph * 6 + k) * T * 0.03, ty - T * 0.05 - ph * T * 0.25, T * 0.02 + ph * T * 0.03, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = L.alpha;
  }
  c.lineCap = "butt";
}

// ---------------------------------------------------------------------------------------- ankh
function ankhPath(c: C, x: number, y: number, T: number) {
  c.beginPath();
  // the loop (clockwise) and its eye (the other way round, so it stays a hole)
  c.moveTo(x, y - T * 0.015);
  c.bezierCurveTo(x - T * 0.05, y - T * 0.09, x - T * 0.13, y - T * 0.16, x - T * 0.13, y - T * 0.25);
  c.bezierCurveTo(x - T * 0.13, y - T * 0.335, x - T * 0.07, y - T * 0.38, x, y - T * 0.38);
  c.bezierCurveTo(x + T * 0.07, y - T * 0.38, x + T * 0.13, y - T * 0.335, x + T * 0.13, y - T * 0.25);
  c.bezierCurveTo(x + T * 0.13, y - T * 0.16, x + T * 0.05, y - T * 0.09, x, y - T * 0.015);
  c.closePath();
  c.moveTo(x, y - T * 0.115);
  c.bezierCurveTo(x + T * 0.025, y - T * 0.15, x + T * 0.065, y - T * 0.2, x + T * 0.065, y - T * 0.25);
  c.bezierCurveTo(x + T * 0.065, y - T * 0.295, x + T * 0.035, y - T * 0.32, x, y - T * 0.32);
  c.bezierCurveTo(x - T * 0.035, y - T * 0.32, x - T * 0.065, y - T * 0.295, x - T * 0.065, y - T * 0.25);
  c.bezierCurveTo(x - T * 0.065, y - T * 0.2, x - T * 0.025, y - T * 0.15, x, y - T * 0.115);
  c.closePath();
  // the arms, flared at their ends
  c.moveTo(x - T * 0.21, y - T * 0.055); c.lineTo(x - T * 0.02, y - T * 0.03); c.lineTo(x + T * 0.02, y - T * 0.03);
  c.lineTo(x + T * 0.21, y - T * 0.055); c.lineTo(x + T * 0.21, y + T * 0.065); c.lineTo(x + T * 0.02, y + T * 0.04);
  c.lineTo(x - T * 0.02, y + T * 0.04); c.lineTo(x - T * 0.21, y + T * 0.065);
  c.closePath();
  // the stem, flared at its foot
  c.moveTo(x - T * 0.032, y); c.lineTo(x + T * 0.032, y); c.lineTo(x + T * 0.058, y + T * 0.31); c.lineTo(x - T * 0.058, y + T * 0.31);
  c.closePath();
}

function ankh(c: C, e: Ent, x: number, y: number, T: number, L: Look, win: boolean) {
  const lw = outline(T);
  const bob = Math.sin(L.t * (win ? 1.6 : 1.1) + e.id * 1.7);
  const lift = T * (win ? 0.075 + 0.03 * bob : 0.035 + 0.012 * bob);
  const fy = y + T * 0.33; // the floor under it
  if (win) {
    // a pool of light on the floor, and slow rings going out from it
    c.save();
    c.translate(x, fy); c.scale(1, 0.4);
    glow(c, 0, 0, T * 0.46, [255, 214, 110], 0.42 + 0.1 * bob);
    c.globalCompositeOperation = "lighter";
    for (let k = 0; k < 2; k++) {
      const ph = (L.t * 0.33 + k * 0.5 + e.id * 0.21) % 1;
      c.strokeStyle = `rgba(255,226,140,${0.55 * Math.sin(ph * Math.PI) * (1 - ph * 0.5)})`;
      c.lineWidth = T * 0.022;
      c.beginPath(); c.arc(0, 0, T * (0.14 + 0.27 * ph), 0, TAU); c.stroke();
    }
    c.restore();
  }
  shadow(c, x, y, T, 0.19 - (lift / T) * 0.7, 0.34 - (lift / T) * 1.4);
  const cy = y - lift - T * 0.0;
  const path = () => ankhPath(c, x, cy, T);
  c.lineJoin = "round";
  c.strokeStyle = OUT; c.lineWidth = lw * 2; path(); c.stroke();
  const g = c.createLinearGradient(x - T * 0.16, cy - T * 0.36, x + T * 0.14, cy + T * 0.3);
  g.addColorStop(0, "#fff4bc"); g.addColorStop(0.3, "#f9d257"); g.addColorStop(0.65, "#e2a328"); g.addColorStop(1, "#a9660f");
  c.fillStyle = g; path(); c.fill();
  bevel(c, path, Math.max(0.8, T * 0.016), "rgba(255,252,225,0.85)", "rgba(110,55,0,0.5)");
  // engraved lines along the arms and the stem
  c.strokeStyle = "rgba(120,62,0,0.4)"; c.lineWidth = Math.max(0.75, T * 0.01); c.lineCap = "round";
  c.beginPath();
  c.moveTo(x - T * 0.17, cy + T * 0.005); c.lineTo(x - T * 0.07, cy + T * 0.005);
  c.moveTo(x + T * 0.07, cy + T * 0.005); c.lineTo(x + T * 0.17, cy + T * 0.005);
  c.moveTo(x, cy + T * 0.1); c.lineTo(x, cy + T * 0.26);
  c.stroke();
  // a turquoise stone where the arms cross
  const sg = c.createRadialGradient(x - T * 0.01, cy - T * 0.007, 0, x, cy + T * 0.005, T * 0.034);
  sg.addColorStop(0, "#b9fff2"); sg.addColorStop(0.5, "#35c9b6"); sg.addColorStop(1, "#0f6f6a");
  c.fillStyle = sg; c.strokeStyle = OUT; c.lineWidth = lw * 0.55;
  c.beginPath(); c.arc(x, cy + T * 0.005, T * 0.032, 0, TAU); c.fill(); c.stroke();
  // a slow band of light that crosses the gold
  const period = win ? 2.6 : 5.2;
  const sw = ((L.t + e.id * 0.9) % period) / (win ? 0.9 : 1.1);
  if (sw < 1) {
    c.save(); path(); c.clip();
    const u = -0.45 + sw * 0.9;
    const sgx = x + u * T, sgy = cy - T * 0.04 + u * T * 0.5;
    const sh = c.createLinearGradient(sgx - T * 0.09, sgy - T * 0.045, sgx + T * 0.09, sgy + T * 0.045);
    const a = (win ? 0.85 : 0.5) * Math.sin(sw * Math.PI);
    sh.addColorStop(0, "rgba(255,255,240,0)"); sh.addColorStop(0.5, `rgba(255,255,240,${a})`); sh.addColorStop(1, "rgba(255,255,240,0)");
    c.fillStyle = sh; c.fillRect(x - T * 0.3, cy - T * 0.45, T * 0.6, T * 0.85);
    c.restore();
  }
  // glints on the gold; when it is WIN also motes that drift up from the floor
  const tw = (ph: number) => Math.pow(Math.max(0, Math.sin(L.t * 1.9 + ph + e.id)), 8);
  glint(c, x - T * 0.085, cy - T * 0.33, T * 0.085, tw(0) * (win ? 1 : 0.7));
  if (win) {
    glint(c, x + T * 0.19, cy - T * 0.03, T * 0.07, tw(2.1));
    glint(c, x + T * 0.02, cy + T * 0.27, T * 0.06, tw(4.2));
    c.save(); c.globalCompositeOperation = "lighter";
    for (let k = 0; k < 4; k++) {
      const ph = (L.t * 0.3 + k * 0.25 + hash(e.id + k) * 0.3) % 1;
      const px = x + Math.sin(k * 2.4 + e.id + ph * 4) * T * 0.2;
      c.fillStyle = `rgba(255,224,130,${0.8 * Math.sin(ph * Math.PI)})`;
      c.beginPath(); c.arc(px, fy - ph * T * 0.6, T * (0.016 - 0.006 * ph), 0, TAU); c.fill();
    }
    c.restore();
  }
}

// ---------------------------------------------------------------------------------------- rock
interface RockShape { o: number[]; i: number[]; tone: string[]; lit: boolean[] }
const ROCKS = new Map<number, RockShape>();
const ROCK_N = 9;
const ROCK_DARK: RGB = [92, 80, 66], ROCK_LIGHT: RGB = [205, 192, 170];

function rockShape(id: number): RockShape {
  let s = ROCKS.get(id);
  if (s) return s;
  const o: number[] = [], inn: number[] = [], tone: string[] = [], lit: boolean[] = [];
  const px = -0.06, py = -0.1; // the top of the boulder, towards the light
  for (let k = 0; k < ROCK_N; k++) {
    const a = (k / ROCK_N) * TAU + (hash(id * 7.3 + k) - 0.5) * 0.32;
    const r = 0.335 + 0.06 * hash(id * 13.7 + k * 3.1);
    const ux = Math.cos(a) * r * 1.05;
    const uy = Math.min(0.31, 0.03 + Math.sin(a) * r * 0.88);
    o.push(ux, uy);
    const f = 0.4 + 0.16 * hash(id * 5.1 + k * 1.7);
    inn.push(px + (ux - px) * f, py + (uy - py) * f);
  }
  for (let k = 0; k < ROCK_N; k++) {
    const k2 = (k + 1) % ROCK_N;
    const mx = (o[k * 2] + o[k2 * 2]) / 2 - px, my = (o[k * 2 + 1] + o[k2 * 2 + 1]) / 2 - py;
    const len = Math.hypot(mx, my) || 1;
    const b = -(mx * 0.62 + my * 0.78) / len; // 1 = faces the light
    tone.push(mixRGB(ROCK_DARK, ROCK_LIGHT, clamp01(0.42 + 0.5 * b + (hash(id + k * 9.7) - 0.5) * 0.12)));
    lit.push(b > 0.25);
  }
  s = { o, i: inn, tone, lit };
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
  for (let k = 0; k < 3; k++) {
    const px = x + T * [-0.33, 0.34, 0.25][k] + (hash(e.id * 3 + k) - 0.5) * T * 0.05, py = y + T * (0.33 + 0.035 * hash(e.id + k * 5));
    const pr = T * (k === 2 ? 0.022 : 0.038);
    c.fillStyle = "#a99c86";
    c.beginPath(); c.ellipse(px, py, pr * 1.25, pr * 0.85, 0.3, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,250,235,0.5)";
    c.beginPath(); c.ellipse(px - pr * 0.3, py - pr * 0.25, pr * 0.5, pr * 0.3, 0.3, 0, TAU); c.fill();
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
  g.addColorStop(0, "#e2d8c2"); g.addColorStop(1, "#b5a88f");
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
  const cx0 = x + T * (0.02 + 0.06 * hash(e.id * 2.3)), cy0 = y - T * 0.07;
  c.strokeStyle = rgba(OUT, 0.5); c.lineWidth = Math.max(0.75, lw * 0.45);
  c.beginPath(); c.moveTo(cx0, cy0); c.lineTo(cx0 + T * 0.06, cy0 + T * 0.09); c.lineTo(cx0 + T * 0.035, cy0 + T * 0.15);
  c.lineTo(cx0 + T * 0.1, cy0 + T * 0.26);
  c.moveTo(cx0 + T * 0.06, cy0 + T * 0.09); c.lineTo(cx0 + T * 0.13, cy0 + T * 0.11);
  c.stroke();
  c.strokeStyle = "rgba(255,250,235,0.35)";
  c.beginPath(); c.moveTo(cx0 + T * 0.012, cy0 + T * 0.005); c.lineTo(cx0 + T * 0.072, cy0 + T * 0.095); c.stroke();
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
  const you = has(e, P.YOU);
  const m = L.moving ?? 0;
  const lw = outline(T);
  const rot = [Math.PI / 2, Math.PI, -Math.PI / 2, 0][e.dir];
  // it is seen from above, so its shadow lies just under it, a little down and right
  c.fillStyle = "rgba(24,12,0,0.2)";
  c.beginPath(); c.ellipse(x + T * 0.03, y + T * 0.05, T * 0.25, T * 0.24, 0, 0, TAU); c.fill();
  c.fillStyle = "rgba(24,12,0,0.2)";
  c.beginPath(); c.ellipse(x + T * 0.025, y + T * 0.04, T * 0.19, T * 0.19, 0, 0, TAU); c.fill();
  if (you) glow(c, x, y, T * 0.46, [90, 240, 215], 0.3 + 0.08 * Math.sin(L.t * 2.4));
  c.save();
  c.translate(x, y);
  c.rotate(rot + (m ? Math.sin(m * TAU * 2) * 0.07 : 0));
  // the light comes from the top left of the screen whichever way the beetle points
  const lx = -0.707 * Math.cos(rot) - 0.707 * Math.sin(rot), ly = 0.707 * Math.sin(rot) - 0.707 * Math.cos(rot);
  c.lineCap = "round"; c.lineJoin = "round";
  // six legs in two tripods; they scuttle when it walks and shift a little when it waits
  const ay = [-0.085, 0.01, 0.1], fx = [0.265, 0.3, 0.26], fy = [-0.2, 0.035, 0.25];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const grp = (k + (s > 0 ? 1 : 0)) % 2;
    const sw = m ? Math.sin(m * TAU * 2 + grp * Math.PI) * 0.06 : Math.sin(L.t * 1.3 + e.id + k * 2 + s) * 0.006;
    const ax = s * T * 0.1, ayy = T * ay[k];
    const tx = s * T * fx[k], ty = T * (fy[k] + sw);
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
  const live = has(e, P.LIVE), evil = has(e, P.EVIL), you = has(e, P.YOU);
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
  // the back of the throne
  c.fillStyle = "#6f5e45";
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
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * T * 0.036, y - T * 0.288, T * 0.022, T * 0.014, 0, 0, TAU); c.fill(); }
    c.fillStyle = `rgba(255,255,255,${0.75 * pulse})`;
    for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * T * 0.036, y - T * 0.288, T * 0.007, 0, TAU); c.fill(); }
    // the light of the eyes spills down the chest
    glow(c, x, y - T * 0.2, T * 0.26, eye, 0.16 * pulse);
  } else {
    c.strokeStyle = rgba(OUT, 0.8); c.lineWidth = Math.max(1, lw * 0.6);
    c.beginPath();
    for (const s of [-1, 1]) { c.moveTo(x + s * T * 0.018, y - T * 0.288); c.lineTo(x + s * T * 0.056, y - T * 0.288); }
    c.stroke();
  }
  // which way it faces: an arrow cut into the front of the plinth (its lower edge catches the light)
  const a = [0, Math.PI / 2, Math.PI, -Math.PI / 2][e.dir];
  const mark = (dy: number) => {
    c.save(); c.translate(x, y + T * 0.318 + dy); c.rotate(a);
    c.beginPath(); c.moveTo(T * 0.07, 0); c.lineTo(-T * 0.04, -T * 0.055); c.lineTo(-T * 0.015, 0); c.lineTo(-T * 0.04, T * 0.055); c.closePath(); c.fill();
    c.restore();
  };
  c.fillStyle = "rgba(255,248,220,0.55)"; mark(Math.max(0.8, T * 0.012));
  c.fillStyle = awake ? mixRGB([36, 23, 11], eye, 0.25) : "#2c1d0e"; mark(0);
}

// ---------------------------------------------------------------------------------------- door
function door(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const o = clamp01(L.open ?? 0);
  const k = o * o * (3 - 2 * o);
  const lw = outline(T);
  const w = T * 0.4, h = T * 0.4;
  c.lineJoin = "round";
  // the doorway: dark behind shut leaves, only a worn sill once they have swung away
  c.fillStyle = `rgba(14,8,2,${0.5 - 0.38 * k})`;
  rr(c, x - T * 0.42, y - T * 0.42, T * 0.84, T * 0.84, T * 0.03); c.fill();
  if (k > 0.02) {
    alpha(c, k);
    c.strokeStyle = "rgba(255,236,190,0.35)"; c.lineWidth = Math.max(1, T * 0.014);
    c.beginPath(); c.moveTo(x - T * 0.33, y - T * 0.385); c.lineTo(x + T * 0.33, y - T * 0.385);
    c.moveTo(x - T * 0.33, y + T * 0.385); c.lineTo(x + T * 0.33, y + T * 0.385); c.stroke();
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
  // bronze posts, capped in gold
  for (const s of [-1, 1]) {
    const px = s < 0 ? x - T * 0.475 : x + T * 0.395;
    const pg = c.createLinearGradient(px, 0, px + T * 0.08, 0);
    pg.addColorStop(0, "#d9ae5a"); pg.addColorStop(0.4, "#a87a30"); pg.addColorStop(1, "#6a4a1c");
    c.fillStyle = pg; c.strokeStyle = OUT; c.lineWidth = lw;
    rr(c, px, y - T * 0.455, T * 0.08, T * 0.91, T * 0.02); c.fill(); c.stroke();
    c.fillStyle = "#f5d88a"; c.lineWidth = lw * 0.6;
    for (const cyy of [-0.455, 0.385]) { rr(c, px - T * 0.008, y + T * cyy, T * 0.096, T * 0.07, T * 0.015); c.fill(); c.stroke(); }
    c.strokeStyle = "rgba(255,245,210,0.5)"; c.lineWidth = Math.max(0.75, lw * 0.4);
    c.beginPath(); c.moveTo(px + T * 0.02, y - T * 0.37); c.lineTo(px + T * 0.02, y + T * 0.37); c.stroke();
  }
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

function lamp(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const hue = BEAM[e.color!];
  const rgb = BEAM_RGB[e.color!];
  const lw = Math.max(1.5, T * 0.035);
  // the alcove cut into the wall
  const al = c.createRadialGradient(x, y, T * 0.1, x, y, T * 0.48);
  al.addColorStop(0, "rgba(0,0,0,0.75)"); al.addColorStop(1, "rgba(0,0,0,0.25)");
  c.fillStyle = al;
  rr(c, x - T * 0.46, y - T * 0.46, T * 0.92, T * 0.92, T * 0.2); c.fill();
  // a bronze brazier seen from above: rim, bowl, coals
  const g = c.createRadialGradient(x - T * 0.08, y - T * 0.1, T * 0.05, x, y, T * 0.38);
  g.addColorStop(0, "#f0cf86"); g.addColorStop(0.6, "#a9813f"); g.addColorStop(1, "#5d431c");
  c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = lw;
  c.beginPath(); c.arc(x, y, T * 0.35, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = "#1c130a";
  c.beginPath(); c.arc(x, y, T * 0.25, 0, TAU); c.fill();
  c.strokeStyle = "rgba(255,235,180,0.35)"; c.lineWidth = lw * 0.7;
  c.beginPath(); c.arc(x, y, T * 0.31, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
  // rivets
  c.fillStyle = "#6b4d22";
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.39; c.beginPath(); c.arc(x + Math.cos(a) * T * 0.3, y + Math.sin(a) * T * 0.3, T * 0.018, 0, TAU); c.fill(); }
  // the fire, in the lamp's own color: three tongues that lean the way it faces
  const dx = [1, 0, -1, 0][e.dir], dy = [0, 1, 0, -1][e.dir];
  c.save();
  c.globalCompositeOperation = "lighter";
  for (let k = 0; k < 4; k++) {
    const ph = L.t * (5 + k * 1.7) + e.id * 3 + k * 2.1;
    const r = T * (0.2 - k * 0.035) * (1 + 0.12 * Math.sin(ph));
    const ox2 = dx * T * 0.03 * k + Math.sin(ph * 0.7) * T * 0.025, oy2 = dy * T * 0.03 * k + Math.cos(ph * 0.9) * T * 0.025;
    const f = c.createRadialGradient(x + ox2, y + oy2, 0, x + ox2, y + oy2, r);
    f.addColorStop(0, k >= 2 ? "rgba(255,255,255,0.95)" : rgba(rgb, 0.9));
    f.addColorStop(0.5, rgba(rgb, 0.55));
    f.addColorStop(1, rgba(rgb, 0));
    c.fillStyle = f;
    c.beginPath(); c.arc(x + ox2, y + oy2, r, 0, TAU); c.fill();
  }
  c.restore();
  // the spout the light leaves by
  c.save(); c.translate(x, y); c.rotate([0, Math.PI / 2, Math.PI, -Math.PI / 2][e.dir]);
  c.fillStyle = "#e9c97c"; c.strokeStyle = OUT; c.lineWidth = lw * 0.8;
  c.beginPath(); c.moveTo(T * 0.5, 0); c.lineTo(T * 0.33, -T * 0.11); c.lineTo(T * 0.33, T * 0.11); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = hue; c.beginPath(); c.arc(T * 0.39, 0, T * 0.03, 0, TAU); c.fill();
  c.restore();
}

// --------------------------------------------------------------------------------------- glyph
function glyph(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const col = wordColor(e.word!) ?? "red";
  const hue = BEAM[col], rgb = BEAM_RGB[col];
  const lw = outline(T);
  const s = T * 0.86, r = T * 0.075, b = T * 0.058;
  const x0 = x - s / 2, y0 = y - s / 2;
  const on = !!L.active;
  const pulse = 0.85 + 0.15 * Math.sin(L.t * 3.1 + e.id);
  // the tablet stands a little proud of the floor
  c.fillStyle = "rgba(24,12,0,0.16)"; rr(c, x0 + T * 0.01, y0 + T * 0.035, s + T * 0.03, s + T * 0.03, r * 1.3); c.fill();
  c.fillStyle = "rgba(24,12,0,0.3)"; rr(c, x0 + T * 0.012, y0 + T * 0.04, s, s, r); c.fill();
  if (on) glow(c, x, y, T * 0.78, rgb, 0.5 * pulse);
  // the enamel border in the color of its part of speech
  const slab = () => rr(c, x0, y0, s, s, r);
  c.lineJoin = "round";
  c.strokeStyle = OUT; c.lineWidth = lw * 2; slab(); c.stroke();
  c.fillStyle = hue; slab(); c.fill();
  bevel(c, slab, Math.max(0.8, T * 0.013), "rgba(255,255,255,0.55)", "rgba(0,0,0,0.3)");
  // the stone face
  const face = () => rr(c, x0 + b, y0 + b, s - b * 2, s - b * 2, r * 0.45);
  const g = c.createLinearGradient(x0, y0, x0 + s * 0.4, y0 + s);
  if (on) { g.addColorStop(0, mixRGB([122, 96, 62], rgb, 0.12)); g.addColorStop(1, mixRGB([66, 48, 28], rgb, 0.1)); }
  else { g.addColorStop(0, "#fbf2da"); g.addColorStop(1, "#e3d1a6"); }
  c.fillStyle = g; face(); c.fill();
  c.strokeStyle = rgba(OUT, 0.75); c.lineWidth = Math.max(1, lw * 0.55); c.stroke();
  bevel(c, face, Math.max(0.8, T * 0.012), on ? "rgba(255,240,200,0.18)" : "rgba(255,255,255,0.75)", on ? "rgba(0,0,0,0.3)" : "rgba(110,75,25,0.3)");
  // the grain of the stone, and a worn corner
  c.fillStyle = on ? "rgba(0,0,0,0.18)" : "rgba(120,85,35,0.2)";
  for (let k = 0; k < 7; k++) {
    const px = x + (hash(e.id * 2.7 + k * 5.3) - 0.5) * s * 0.7, py = y + (hash(e.id * 4.1 + k * 3.7) < 0.5 ? -1 : 1) * s * (0.2 + 0.14 * hash(e.id + k * 1.3));
    c.beginPath(); c.arc(px, py, T * (0.006 + 0.007 * hash(k * 2.2 + e.id)), 0, TAU); c.fill();
  }
  // the word is cut through the stone: dark inside, burning when a beam of its color passes
  c.textAlign = "center"; c.textBaseline = "middle";
  const word = e.word!;
  const px = fitWord(c, word, s - b * 2 - T * 0.045, T * 0.3);
  const ty = y + px * 0.06;
  if (on) {
    c.shadowColor = hue; c.shadowBlur = (px < 13 ? T * 0.09 : T * 0.2) * pulse; // small letters keep a tight halo so they stay crisp
    c.fillStyle = mixRGB(rgb, [255, 255, 255], 0.45);
    c.fillText(word, x, ty);
    c.shadowBlur = 0; c.shadowColor = "transparent";
    c.fillStyle = mixRGB(rgb, [255, 255, 255], 0.78 + 0.1 * pulse);
    c.fillText(word, x, ty);
  } else {
    const d = Math.max(0.5, px * 0.04);
    c.fillStyle = px < 13 ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.8)";
    c.fillText(word, x + d, ty + d); // the lit lower lip of the cut
    c.fillStyle = mixRGB([20, 12, 6], rgb, 0.5);
    c.fillText(word, x, ty);
  }
}

// -------------------------------------------------------------------------------------- mirror
function mirror(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const s = e.shape === "/" ? -1 : 1;
  const a = T * 0.33;
  const lw = outline(T);
  const ax = x - a, ay = y - a * s, bx = x + a, by = y + a * s;
  const line = (f = 1, ox = 0, oy = 0) => {
    c.beginPath(); c.moveTo(x - a * f + ox, y - a * s * f + oy); c.lineTo(x + a * f + ox, y + a * s * f + oy);
  };
  c.lineCap = "round";
  // shadow on the floor
  c.strokeStyle = "rgba(24,12,0,0.16)"; c.lineWidth = T * 0.24; line(1, T * 0.025, T * 0.06); c.stroke();
  c.strokeStyle = "rgba(24,12,0,0.26)"; c.lineWidth = T * 0.17; line(1, T * 0.025, T * 0.06); c.stroke();
  // bronze frame
  c.strokeStyle = OUT; c.lineWidth = T * 0.15 + lw; line(); c.stroke();
  const fg = c.createLinearGradient(x - T * 0.3, y - T * 0.3, x + T * 0.3, y + T * 0.3);
  fg.addColorStop(0, "#e2b565"); fg.addColorStop(0.5, "#b07f36"); fg.addColorStop(1, "#7a5420");
  c.strokeStyle = fg; c.lineWidth = T * 0.15 - lw; line(); c.stroke();
  // the polished face, with a band of light that travels along it
  c.lineCap = "butt";
  c.strokeStyle = rgba(OUT, 0.85); c.lineWidth = T * 0.082; line(0.84); c.stroke();
  const sh = ((L.t * 0.22 + e.id * 0.37) % 1) * 1.5 - 0.25;
  const g = c.createLinearGradient(ax, ay, bx, by);
  const st = (p: number, col: string) => { if (p > 0 && p < 1) g.addColorStop(p, col); };
  g.addColorStop(0, "#d9c58f");
  st(sh - 0.16, "#e8dcae"); st(sh - 0.03, "#fffdf2"); st(sh + 0.03, "#fffdf2"); st(sh + 0.16, "#e8dcae");
  g.addColorStop(1, "#b9a26a");
  c.strokeStyle = g; c.lineWidth = T * 0.052; line(0.82); c.stroke();
  // a cool reflection of the room along the upper edge of the face
  const nx = s > 0 ? 0.707 : -0.707, ny = -0.707;
  c.strokeStyle = "rgba(150,225,220,0.5)"; c.lineWidth = Math.max(0.75, T * 0.012);
  line(0.8, nx * T * 0.016, ny * T * 0.016); c.stroke();
  // light along the upper edge of the frame
  c.lineCap = "round";
  c.strokeStyle = "rgba(255,244,205,0.6)"; c.lineWidth = Math.max(0.75, lw * 0.45);
  line(0.86, nx * T * 0.052, ny * T * 0.052); c.stroke();
  // the pivots at each end
  for (const [px, py] of [[ax, ay], [bx, by]]) {
    const pg = c.createRadialGradient(px - T * 0.02, py - T * 0.025, 0, px, py, T * 0.08);
    pg.addColorStop(0, "#fff0bd"); pg.addColorStop(0.5, "#cf9c46"); pg.addColorStop(1, "#7a5420");
    c.fillStyle = pg; c.strokeStyle = OUT; c.lineWidth = lw;
    c.beginPath(); c.arc(px, py, T * 0.07, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = rgba(OUT, 0.75); c.beginPath(); c.arc(px, py, T * 0.02, 0, TAU); c.fill();
  }
  // a glint as the band passes the middle
  if (sh > 0.1 && sh < 0.9) {
    const gl = Math.pow(Math.sin(((sh - 0.1) / 0.8) * Math.PI), 3);
    glint(c, ax + (bx - ax) * sh, ay + (by - ay) * sh, T * 0.1 * gl, 0.9 * gl);
  }
  c.lineCap = "butt";
}

// --------------------------------------------------------------------------------------- glass
function glass(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const s = T * 0.86, r = T * 0.06, d = T * 0.075;
  const x0 = x - s / 2, y0 = y - s / 2, x1 = x + s / 2, y1 = y + s / 2;
  const lw = outline(T);
  c.lineJoin = "round";
  // a faint shadow: light goes through it
  c.fillStyle = "rgba(10,30,40,0.14)"; rr(c, x0 + T * 0.02, y0 + T * 0.045, s, s, r); c.fill();
  const body = () => rr(c, x0, y0, s, s, r);
  c.strokeStyle = rgba(OUT, 0.5); c.lineWidth = lw * 1.6; body(); c.stroke();
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "rgba(205,245,250,0.42)"); g.addColorStop(0.5, "rgba(150,215,230,0.22)"); g.addColorStop(1, "rgba(90,170,200,0.3)");
  c.fillStyle = g; body(); c.fill();
  c.save(); body(); c.clip();
  // the bevelled edge of the block: bright faces towards the light, darker ones away
  c.fillStyle = "rgba(255,255,255,0.3)";
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0); c.lineTo(x1 - d, y0 + d); c.lineTo(x0 + d, y0 + d); c.lineTo(x0 + d, y1 - d); c.lineTo(x0, y1); c.closePath(); c.fill();
  c.fillStyle = "rgba(20,80,110,0.2)";
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x0, y1); c.lineTo(x0 + d, y1 - d); c.lineTo(x1 - d, y1 - d); c.lineTo(x1 - d, y0 + d); c.lineTo(x1, y0); c.closePath(); c.fill();
  c.strokeStyle = "rgba(235,253,255,0.6)"; c.lineWidth = Math.max(0.75, lw * 0.45);
  c.beginPath();
  c.rect(x0 + d, y0 + d, s - d * 2, s - d * 2);
  c.moveTo(x0, y0); c.lineTo(x0 + d, y0 + d); c.moveTo(x1, y0); c.lineTo(x1 - d, y0 + d);
  c.moveTo(x0, y1); c.lineTo(x0 + d, y1 - d); c.moveTo(x1, y1); c.lineTo(x1 - d, y1 - d);
  c.stroke();
  // reflections that drift slowly across the face
  c.beginPath(); c.rect(x0 + d, y0 + d, s - d * 2, s - d * 2); c.clip();
  const dr = Math.sin(L.t * 0.45 + e.id * 1.3) * T * 0.06;
  c.lineCap = "round";
  c.strokeStyle = "rgba(255,255,255,0.5)"; c.lineWidth = T * 0.055;
  c.beginPath(); c.moveTo(x - T * 0.36 + dr, y + T * 0.06); c.lineTo(x + T * 0.06 + dr, y - T * 0.36); c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.3)"; c.lineWidth = T * 0.022;
  c.beginPath(); c.moveTo(x - T * 0.36 + dr, y + T * 0.2); c.lineTo(x + T * 0.2 + dr, y - T * 0.36); c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.16)"; c.lineWidth = T * 0.035;
  c.beginPath(); c.moveTo(x + T * 0.02 - dr, y + T * 0.36); c.lineTo(x + T * 0.36 - dr, y + T * 0.02); c.stroke();
  c.restore();
  c.lineCap = "butt";
  c.strokeStyle = "rgba(232,252,255,0.95)"; c.lineWidth = lw * 0.8; body(); c.stroke();
  // a spark on the corner nearest the light
  const tw = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(L.t * 1.3 + e.id * 1.9)), 6);
  glint(c, x0 + d * 0.9, y0 + d * 0.9, T * 0.085 * tw, 0.95 * tw);
}

// ---------------------------------------------------------------------------------------- star
function star(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = outline(T);
  const bob = Math.sin(L.t * 1.8 + e.id * 1.1);
  const pulse = 0.8 + 0.2 * Math.sin(L.t * 3.2 + e.id);
  shadow(c, x, y, T, 0.15 - bob * 0.012, 0.22);
  const cy = y - T * 0.06 - bob * T * 0.025;
  glow(c, x, cy, T * 0.5 * pulse, [255, 232, 140], 0.5);
  // the five-armed star of the tomb ceilings, cut like a gem
  const rot = -Math.PI / 2 + Math.sin(L.t * 0.8 + e.id) * 0.09;
  const R = T * 0.27, r = T * 0.105;
  const px = (i: number) => x + Math.cos(rot + (i / 10) * TAU) * (i % 2 ? r : R);
  const py = (i: number) => cy + Math.sin(rot + (i / 10) * TAU) * (i % 2 ? r : R);
  const path = () => { c.beginPath(); for (let i = 0; i < 10; i++) i ? c.lineTo(px(i), py(i)) : c.moveTo(px(i), py(i)); c.closePath(); };
  c.lineJoin = "round";
  c.strokeStyle = OUT; c.lineWidth = lw * 2; path(); c.stroke();
  c.fillStyle = "#f7cf58"; path(); c.fill();
  for (let i = 0; i < 10; i++) {
    const j = (i + 1) % 10;
    const ma = rot + ((i + 0.5) / 10) * TAU;
    const b = clamp01(0.5 - 0.5 * (Math.cos(ma) * 0.62 + Math.sin(ma) * 0.78) + (i % 2 ? 0.12 : -0.12));
    const col = mixRGB([214, 142, 30], [255, 250, 214], b);
    c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(x, cy); c.lineTo(px(i), py(i)); c.lineTo(px(j), py(j)); c.closePath(); c.fill(); c.stroke();
  }
  c.strokeStyle = "rgba(255,255,240,0.55)"; c.lineWidth = Math.max(0.75, lw * 0.4);
  c.beginPath(); for (let i = 0; i < 10; i += 2) { c.moveTo(x, cy); c.lineTo(px(i), py(i)); } c.stroke();
  c.fillStyle = "#fffbe6"; c.beginPath(); c.arc(x, cy, T * 0.035, 0, TAU); c.fill();
  // little sparks that circle it
  for (let k = 0; k < 3; k++) {
    const an = L.t * 0.7 + k * 2.1 + e.id;
    const tw = Math.pow(Math.max(0, Math.sin(L.t * 2.3 + k * 2.4 + e.id)), 3);
    glint(c, x + Math.cos(an) * T * 0.31, cy + Math.sin(an) * T * 0.2, T * 0.055 * tw, 0.9 * tw, "255,246,200");
  }
}

// ---------------------------------------------------------------------------------------- rats
function oneRat(c: C, T: number, t: number, id: number, m: number, dark: boolean) {
  const lw = outline(T);
  const hop = m ? -Math.abs(Math.sin(m * TAU)) * T * 0.035 : 0;
  const breathe = Math.sin(t * 5 + id) * T * 0.004;
  c.lineCap = "round"; c.lineJoin = "round";
  c.fillStyle = "rgba(24,12,0,0.28)";
  c.beginPath(); c.ellipse(T * 0.01, T * 0.215, T * 0.24, T * 0.055, 0, 0, TAU); c.fill();
  c.translate(0, hop);
  // tail: a slow curl that flicks
  const wag = Math.sin(t * 3.1 + id) * T * 0.035 + (m ? Math.sin(m * TAU * 2) * T * 0.03 : 0);
  const tail = () => {
    c.beginPath(); c.moveTo(-T * 0.17, T * 0.13);
    c.bezierCurveTo(-T * 0.3, T * 0.2, -T * 0.42, T * 0.1 + wag, -T * 0.33, -T * 0.02 + wag * 0.5);
  };
  c.strokeStyle = OUT; c.lineWidth = lw * 1.9; tail(); c.stroke();
  c.strokeStyle = dark ? "#b08a80" : "#e0aea2"; c.lineWidth = lw * 0.8; tail(); c.stroke();
  // feet
  c.fillStyle = dark ? "#b08a80" : "#e0aea2"; c.strokeStyle = OUT; c.lineWidth = lw * 0.6;
  const step = m ? Math.sin(m * TAU * 2) * T * 0.035 : 0;
  for (const [fx, sg] of [[-0.1, 1], [0.11, -1]]) {
    c.beginPath(); c.ellipse(T * fx + step * sg, T * 0.2, T * 0.045, T * 0.022, 0, 0, TAU); c.fill(); c.stroke();
  }
  // the far ear
  c.fillStyle = dark ? "#6a6058" : "#8a7f74"; c.lineWidth = lw * 0.8;
  c.beginPath(); c.arc(T * 0.075, -T * 0.07, T * 0.05, 0, TAU); c.fill(); c.stroke();
  // body and head in one soft shape
  const body = () => {
    c.beginPath();
    c.moveTo(-T * 0.2, T * 0.1);
    c.bezierCurveTo(-T * 0.22, -T * 0.06 - breathe, -T * 0.02, -T * 0.11 - breathe, T * 0.1, -T * 0.05);
    c.bezierCurveTo(T * 0.19, -T * 0.035, T * 0.27, T * 0.03, T * 0.325, T * 0.1);
    c.bezierCurveTo(T * 0.3, T * 0.15, T * 0.2, T * 0.17, T * 0.12, T * 0.185);
    c.bezierCurveTo(T * 0.0, T * 0.215, -T * 0.17, T * 0.22, -T * 0.2, T * 0.1);
    c.closePath();
  };
  const g = c.createLinearGradient(0, -T * 0.1, 0, T * 0.2);
  if (dark) { g.addColorStop(0, "#857a70"); g.addColorStop(1, "#554c45"); }
  else { g.addColorStop(0, "#b3a79a"); g.addColorStop(0.55, "#8d8176"); g.addColorStop(1, "#675d54"); }
  c.strokeStyle = OUT; c.lineWidth = lw * 2; body(); c.stroke();
  c.fillStyle = g; body(); c.fill();
  c.save(); body(); c.clip();
  c.fillStyle = "rgba(240,225,210,0.3)"; c.beginPath(); c.ellipse(T * 0.03, T * 0.2, T * 0.2, T * 0.045, 0, 0, TAU); c.fill(); // pale belly
  c.strokeStyle = "rgba(255,250,240,0.35)"; c.lineWidth = lw * 0.6;
  c.beginPath(); c.moveTo(-T * 0.15, -T * 0.01); c.quadraticCurveTo(-T * 0.06, -T * 0.085, T * 0.04, -T * 0.055); c.stroke();
  c.restore();
  // the haunch
  c.strokeStyle = rgba(OUT, 0.4); c.lineWidth = lw * 0.6;
  c.beginPath(); c.arc(-T * 0.08, T * 0.1, T * 0.085, Math.PI * 1.15, Math.PI * 1.95); c.stroke();
  // the near ear
  c.fillStyle = dark ? "#857a70" : "#a89c90"; c.strokeStyle = OUT; c.lineWidth = lw * 0.8;
  c.beginPath(); c.arc(T * 0.125, -T * 0.055, T * 0.058, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = dark ? "#b08a80" : "#e3b3a8";
  c.beginPath(); c.arc(T * 0.128, -T * 0.052, T * 0.032, 0, TAU); c.fill();
  // eye, nose and whiskers; the nose never stops working
  const blink = (t * 0.31 + id * 0.17) % 1 > 0.96;
  c.fillStyle = OUT;
  c.beginPath(); c.ellipse(T * 0.215, T * 0.04, T * 0.02, blink ? T * 0.004 : T * 0.022, 0, 0, TAU); c.fill();
  if (!blink) { c.fillStyle = "rgba(255,255,255,0.9)"; c.beginPath(); c.arc(T * 0.209, T * 0.033, T * 0.007, 0, TAU); c.fill(); }
  const sniff = Math.sin(t * 11 + id) * T * 0.005;
  c.fillStyle = "#e08f88"; c.strokeStyle = OUT; c.lineWidth = lw * 0.5;
  c.beginPath(); c.arc(T * 0.322, T * 0.1 + sniff, T * 0.02, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = rgba(OUT, 0.5); c.lineWidth = Math.max(0.6, lw * 0.3);
  c.beginPath();
  c.moveTo(T * 0.28, T * 0.105); c.lineTo(T * 0.37, T * 0.16 + sniff * 2);
  c.moveTo(T * 0.28, T * 0.1); c.lineTo(T * 0.385, T * 0.115 + sniff * 2);
  c.moveTo(T * 0.275, T * 0.095); c.lineTo(T * 0.36, T * 0.05 + sniff * 2);
  c.stroke();
}

function rats(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const flip = e.dir === 2 || e.dir === 3 ? -1 : 1;
  const m = L.moving ?? 0;
  // RATS are a pack: a smaller one keeps close behind the first
  c.save();
  c.translate(x - flip * T * 0.13, y - T * 0.17); c.scale(flip * 0.62, 0.62);
  oneRat(c, T, L.t + 0.4, e.id + 3, m ? (m + 0.35) % 1 : 0, true);
  c.restore();
  c.save();
  c.translate(x + flip * T * 0.02, y + T * 0.09); c.scale(flip * 0.92, 0.92);
  oneRat(c, T, L.t, e.id, m, false);
  c.restore();
}

// ---------------------------------------------------------------------------------------- sand
function sand(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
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
export function drawWater(c: C, x: number, y: number, T: number, t: number, seed: number) {
  const ga = c.globalAlpha;
  const x0 = x - T / 2, y0 = y - T / 2;
  c.save();
  c.beginPath(); c.rect(x0, y0, T + 0.5, T + 0.5); c.clip();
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
  // glints of light on the surface: each tile has two that fade in, fade out and move on
  for (let k = 0; k < 2; k++) {
    const cyc = t * 0.33 + hash(seed * 3.1 + k * 7.7);
    const idx = Math.floor(cyc), ph = cyc - idx;
    const gx = x0 + T * (0.18 + 0.64 * hash(seed + idx * 17.3 + k * 5.1)), gy = y0 + T * (0.18 + 0.64 * hash(seed * 1.7 + idx * 9.1 + k * 3.3));
    const a = Math.pow(Math.sin(ph * Math.PI), 4);
    c.globalAlpha = ga * a;
    glint(c, gx, gy, T * 0.07 * (0.5 + 0.5 * a), 0.95);
  }
  c.restore();
}

// -------------------------------------------------------------------------------------- crystal
/** A quartz point seen from above: six facets round a bright table. Light goes through and out of both sides. */
function crystal(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = outline(T);
  const R = T * 0.36, r = T * 0.17;
  const rot = Math.PI / 6;
  const pt = (i: number, rad: number): [number, number] => [x + Math.cos(rot + (i / 6) * TAU) * rad, y + Math.sin(rot + (i / 6) * TAU) * rad * 0.94];
  shadow(c, x, y + T * 0.06, T, 0.3, 0.26);
  glow(c, x, y, T * 0.62, [150, 235, 255], 0.16 + 0.06 * Math.sin(L.t * 1.7 + e.id));
  c.lineJoin = "round";
  // the body
  c.beginPath(); for (let i = 0; i < 6; i++) { const [px, py] = pt(i, R); if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath();
  c.strokeStyle = OUT; c.lineWidth = lw * 2; c.stroke();
  c.fillStyle = "#7fd6ee"; c.fill();
  // facets, each with its own tone; one of them flashes as a slow light goes round
  const turn = (L.t * 0.35 + e.id * 0.61) % 6;
  const tones = ["#c9f6ff", "#9be6f7", "#58bfe0", "#3a9fca", "#4fb4d8", "#a6ecfb"];
  for (let i = 0; i < 6; i++) {
    const [ax, ay] = pt(i, R), [bx, by] = pt(i + 1, R), [cx2, cy2] = pt(i + 1, r), [dx, dy] = pt(i, r);
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(cx2, cy2); c.lineTo(dx, dy); c.closePath();
    c.fillStyle = tones[(i + 4) % 6]; c.fill();
    const d = Math.min(Math.abs(turn - i), 6 - Math.abs(turn - i));
    if (d < 1) { c.fillStyle = `rgba(255,255,255,${0.55 * (1 - d)})`; c.fill(); }
    c.strokeStyle = "rgba(235,253,255,0.55)"; c.lineWidth = Math.max(0.75, lw * 0.4); c.stroke();
  }
  // the table
  c.beginPath(); for (let i = 0; i < 6; i++) { const [px, py] = pt(i, r); if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath();
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, "#ffffff"); g.addColorStop(0.6, "#bff2ff"); g.addColorStop(1, "#7fd6ee");
  c.fillStyle = g; c.fill();
  c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = Math.max(0.75, lw * 0.5); c.stroke();
  const tw = 0.4 + 0.6 * Math.pow(Math.max(0, Math.sin(L.t * 1.1 + e.id * 2.3)), 5);
  glint(c, x - r * 0.5, y - r * 0.55, T * 0.1 * tw, 0.95 * tw);
}

// ---------------------------------------------------------------------------------------- plate
/** A bronze plate let into the floor, with the sun cut in it. It sinks and the sun lights when something rests on it. */
function plate(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const s = T * 0.7, lw = outline(T);
  const held = !!L.held;
  const x0 = x - s / 2, y0 = y - s / 2;
  // the socket in the stone
  c.fillStyle = "rgba(20,10,0,0.55)"; rr(c, x0 - T * 0.035, y0 - T * 0.035, s + T * 0.07, s + T * 0.07, T * 0.07); c.fill();
  const off = held ? T * 0.022 : 0;
  const g = c.createLinearGradient(x0, y0, x0 + s, y0 + s);
  if (held) { g.addColorStop(0, "#8f6a2c"); g.addColorStop(1, "#5e431a"); } else { g.addColorStop(0, "#d9ab5a"); g.addColorStop(0.5, "#b98738"); g.addColorStop(1, "#84591f"); }
  c.fillStyle = g; rr(c, x0 + off, y0 + off, s - off, s - off, T * 0.05); c.fill();
  c.strokeStyle = rgba(OUT, 0.8); c.lineWidth = lw * 0.8; c.stroke();
  if (!held) {
    c.strokeStyle = "rgba(255,240,200,0.5)"; c.lineWidth = Math.max(0.75, lw * 0.5);
    c.beginPath(); c.moveTo(x0 + T * 0.05, y0 + s - T * 0.06); c.lineTo(x0 + T * 0.05, y0 + T * 0.05); c.lineTo(x0 + s - T * 0.06, y0 + T * 0.05); c.stroke();
  }
  // the sun and its rays
  const cx = x + off / 2, cy = y + off / 2;
  const col = held ? `rgba(120,255,235,${0.75 + 0.2 * Math.sin(L.t * 3)})` : "rgba(70,42,10,0.75)";
  if (held) glow(c, cx, cy, T * 0.42, [70, 230, 210], 0.3);
  c.strokeStyle = col; c.lineWidth = Math.max(1, T * 0.028); c.lineCap = "round";
  c.beginPath(); c.arc(cx, cy, T * 0.09, 0, TAU);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; c.moveTo(cx + Math.cos(a) * T * 0.14, cy + Math.sin(a) * T * 0.14); c.lineTo(cx + Math.cos(a) * T * 0.21, cy + Math.sin(a) * T * 0.21); }
  c.stroke();
  for (const [px, py] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) {
    c.fillStyle = held ? "#5e431a" : "#f2d08a"; c.beginPath(); c.arc(x0 + s * px + off / 2, y0 + s * py + off / 2, T * 0.02, 0, TAU); c.fill();
  }
}

// ----------------------------------------------------------------------------------------- gate
/** A bronze grille between two stone posts. Open, its bars have gone down into the sill. */
function gate(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const open = Math.max(0, Math.min(1, L.open ?? 0));
  const lw = outline(T);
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
      g.addColorStop(0, "#f0cd7c"); g.addColorStop(0.45, "#c0903c"); g.addColorStop(1, "#6f4c1c");
      c.fillStyle = g; c.beginPath(); c.moveTo(bx - bw, y1); c.lineTo(bx - bw, top + T * 0.055); c.lineTo(bx, top - T * 0.035); c.lineTo(bx + bw, top + T * 0.055); c.lineTo(bx + bw, y1); c.closePath(); c.fill();
    }
    for (const f of [0.3, 0.68]) {
      const by = top + (y1 - top) * f;
      if (by > y1 - T * 0.08) continue;
      c.fillStyle = OUT; c.fillRect(x0 + post * 0.8, by - T * 0.035 - lw * 0.5, w - post * 1.6, T * 0.07 + lw);
      const g = c.createLinearGradient(0, by - T * 0.035, 0, by + T * 0.035);
      g.addColorStop(0, "#e8c070"); g.addColorStop(1, "#8a6126");
      c.fillStyle = g; c.fillRect(x0 + post * 0.8, by - T * 0.035, w - post * 1.6, T * 0.07);
    }
    c.restore();
  }
  // the posts
  for (const px of [x0, x0 + w - post]) {
    const g = c.createLinearGradient(px, 0, px + post, 0);
    g.addColorStop(0, "#c9ad7c"); g.addColorStop(1, "#7d6642");
    c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = lw;
    rr(c, px, y0, post, h, T * 0.025); c.fill(); c.stroke();
    c.fillStyle = "#e9c468"; c.fillRect(px + lw * 0.5, y0 + T * 0.04, post - lw, T * 0.045);
    // a small lamp on each post: teal when the way is open
    const lit = open > 0.5;
    c.fillStyle = lit ? "#7dfbe6" : "#6b2a1c"; c.beginPath(); c.arc(px + post / 2, y0 + h * 0.3, T * 0.028, 0, TAU); c.fill();
    if (lit) glow(c, px + post / 2, y0 + h * 0.3, T * 0.16, [70, 230, 210], 0.5 + 0.15 * Math.sin(L.t * 4));
  }
}


// ------------------------------------------------------------------------------------ materials
/** A block of ice: pale, cloudy, with a frosted rim and a crack. It stands tall and stops light. */
function ice(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const s = T * 0.84, r = T * 0.1, d = T * 0.08;
  const x0 = x - s / 2, y0 = y - s / 2 - T * 0.03, x1 = x0 + s, y1 = y0 + s;
  const lw = outline(T);
  shadow(c, x, y, T, 0.34, 0.24);
  const body = () => rr(c, x0, y0, s, s, r);
  c.lineJoin = "round";
  c.strokeStyle = rgba(OUT, 0.7); c.lineWidth = lw * 1.8; body(); c.stroke();
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#f4fdff"); g.addColorStop(0.45, "#bfe6f2"); g.addColorStop(1, "#7fb9d4");
  c.fillStyle = g; body(); c.fill();
  c.save(); body(); c.clip();
  // the cloudy heart of the block
  const h = c.createRadialGradient(x + T * 0.06, y + T * 0.05, T * 0.02, x, y, T * 0.4);
  h.addColorStop(0, "rgba(255,255,255,0.55)"); h.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = h; c.fillRect(x0, y0, s, s);
  // frosted top face and a shaded lower face
  c.fillStyle = "rgba(255,255,255,0.5)"; c.fillRect(x0, y0, s, d);
  c.fillStyle = "rgba(40,100,140,0.22)"; c.fillRect(x0, y1 - d, s, d);
  // a crack, different on every block
  c.strokeStyle = "rgba(255,255,255,0.85)"; c.lineWidth = Math.max(0.75, lw * 0.5); c.lineCap = "round";
  const a = hash(e.id) * 0.8 - 0.4;
  c.beginPath();
  c.moveTo(x0 + s * (0.2 + 0.2 * hash(e.id + 1)), y0 + d);
  c.lineTo(x + Math.cos(a) * T * 0.05, y - T * 0.02);
  c.lineTo(x + T * 0.1, y + T * 0.18 + a * T * 0.1);
  c.moveTo(x + Math.cos(a) * T * 0.05, y - T * 0.02); c.lineTo(x1 - d, y - T * 0.08);
  c.stroke();
  c.restore();
  c.strokeStyle = "rgba(240,252,255,0.95)"; c.lineWidth = lw * 0.7; body(); c.stroke();
  const tw = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(L.t * 1.1 + e.id * 2.7)), 6);
  glint(c, x0 + d * 1.2, y0 + d * 1.3, T * 0.09 * tw, 0.95 * tw);
}

/** A floe: water frozen flat. Drawn over the water, a sheet of white with scored lines; slippery. */
function floe(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const s = T * 0.96, x0 = x - s / 2, y0 = y - s / 2;
  const g = c.createLinearGradient(x0, y0, x0 + s, y0 + s);
  g.addColorStop(0, "rgba(246,253,255,0.95)"); g.addColorStop(1, "rgba(178,222,238,0.92)");
  c.fillStyle = g; rr(c, x0, y0, s, s, T * 0.12); c.fill();
  c.strokeStyle = "rgba(90,150,180,0.55)"; c.lineWidth = Math.max(1, T * 0.02); c.stroke();
  // skate marks: they show which way things go across it
  c.save(); rr(c, x0, y0, s, s, T * 0.12); c.clip();
  c.strokeStyle = "rgba(120,175,200,0.45)"; c.lineCap = "round"; c.lineWidth = Math.max(0.75, T * 0.014);
  c.beginPath();
  for (let k = 0; k < 3; k++) {
    const oy = (hash(e.id * 1.3 + k) - 0.5) * T * 0.6;
    c.moveTo(x0 + T * 0.1, y + oy); c.quadraticCurveTo(x, y + oy - T * 0.06, x0 + s - T * 0.1, y + oy + T * 0.04);
  }
  c.stroke();
  c.restore();
  const ph = (L.t * 0.4 + hash(e.id)) % 1;
  glint(c, x0 + s * (0.2 + 0.6 * ph), y0 + s * 0.3, T * 0.07 * Math.sin(ph * Math.PI), 0.9);
}

/** Coal: a heap of black lumps with fire in the cracks. Hot: it glows and breathes. */
function coal(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = outline(T);
  const hot = has(e, P.HOT);
  const breath = 0.7 + 0.3 * Math.sin(L.t * 2.3 + e.id);
  shadow(c, x, y, T, 0.33, 0.3);
  if (hot) glow(c, x, y + T * 0.05, T * 0.6, [255, 120, 40], 0.35 * breath);
  const lumps: [number, number, number][] = [[-0.17, 0.1, 0.17], [0.16, 0.12, 0.16], [0, -0.04, 0.19], [-0.06, 0.2, 0.13], [0.1, -0.12, 0.11]];
  for (const [dx, dy, r] of lumps) {
    const lx = x + dx * T, ly = y + dy * T, R = r * T;
    c.fillStyle = OUT; c.beginPath(); c.arc(lx, ly, R + lw, 0, TAU); c.fill();
  }
  for (const [dx, dy, r] of lumps) {
    const lx = x + dx * T, ly = y + dy * T, R = r * T;
    const g = c.createRadialGradient(lx - R * 0.4, ly - R * 0.4, R * 0.1, lx, ly, R);
    g.addColorStop(0, "#5a524c"); g.addColorStop(1, "#141011");
    c.fillStyle = g; c.beginPath(); c.arc(lx, ly, R, 0, TAU); c.fill();
  }
  if (hot) {
    // fire in the cracks between the lumps
    c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
    c.strokeStyle = `rgba(255,${Math.round(120 + 80 * breath)},40,${0.75 * breath})`; c.lineWidth = Math.max(1, T * 0.03);
    c.beginPath();
    c.moveTo(x - T * 0.2, y + T * 0.02); c.lineTo(x - T * 0.02, y + T * 0.08); c.lineTo(x + T * 0.18, y);
    c.moveTo(x - T * 0.02, y + T * 0.08); c.lineTo(x + T * 0.02, y + T * 0.25);
    c.moveTo(x + T * 0.04, y - T * 0.2); c.lineTo(x + T * 0.02, y - T * 0.05);
    c.stroke();
    c.restore();
    drawFlame(c, x + Math.sin(e.id) * T * 0.04, y - T * 0.08, T * 0.11, L.t, e.id);
  } else {
    c.fillStyle = "rgba(200,200,200,0.35)";
    c.beginPath(); c.arc(x - T * 0.05, y - T * 0.09, T * 0.05, 0, TAU); c.fill();
  }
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
  c.save();
  for (let k = 0; k < 6; k++) {
    const ph = (L.t * 0.18 + k / 6 + hash(e.id + k)) % 1;
    const px = x + (hash(e.id * 2 + k) - 0.5) * T * 0.6 + Math.sin(L.t * 0.7 + k) * T * 0.04;
    const py = y + T * 0.3 - ph * T * 0.6;
    const r = T * (0.2 + 0.12 * ph);
    const a = 0.55 * Math.sin(ph * Math.PI);
    const g = c.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(250,250,255,${a})`); g.addColorStop(0.6, `rgba(225,232,240,${a * 0.6})`); g.addColorStop(1, "rgba(220,230,240,0)");
    alpha(c, 1);
    c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill();
  }
  // a steady core, so the cloud always reads as something in the way of the light
  const g = c.createRadialGradient(x, y, 0, x, y, T * 0.42);
  g.addColorStop(0, "rgba(245,248,255,0.6)"); g.addColorStop(1, "rgba(230,236,245,0)");
  c.fillStyle = g; c.beginPath(); c.arc(x, y, T * 0.42, 0, TAU); c.fill();
  c.restore();
}

/** A brazier: a bronze bowl on three feet, cold until heat reaches it; then a lamp. */
function brazier(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  if (e.burning) { lamp(c, e, x, y, T, L); return; }
  const lw = outline(T);
  shadow(c, x, y, T, 0.32, 0.3);
  const g = c.createRadialGradient(x - T * 0.08, y - T * 0.1, T * 0.05, x, y, T * 0.36);
  g.addColorStop(0, "#c9ab70"); g.addColorStop(0.6, "#8a6a34"); g.addColorStop(1, "#4d3818");
  c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = lw;
  c.beginPath(); c.arc(x, y, T * 0.34, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = "#17110b"; c.beginPath(); c.arc(x, y, T * 0.24, 0, TAU); c.fill();
  // cold ash and black lumps in the bowl
  for (let k = 0; k < 5; k++) {
    const a = hash(e.id + k) * TAU, r = T * 0.12 * hash(e.id * 3 + k);
    c.fillStyle = k % 2 ? "#3a3532" : "#5c5650";
    c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, T * 0.05, 0, TAU); c.fill();
  }
  // the spout the light will leave by, its jewel dark
  c.save(); c.translate(x, y); c.rotate([0, Math.PI / 2, Math.PI, -Math.PI / 2][e.dir]);
  c.fillStyle = "#b8975a"; c.strokeStyle = OUT; c.lineWidth = lw * 0.8;
  c.beginPath(); c.moveTo(T * 0.48, 0); c.lineTo(T * 0.32, -T * 0.1); c.lineTo(T * 0.32, T * 0.1); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = rgba(BEAM_RGB[e.color!] ?? [255, 255, 255], 0.45); c.beginPath(); c.arc(T * 0.38, 0, T * 0.028, 0, TAU); c.fill();
  c.restore();
}

/**
 * A portal: a ring of something that is not bronze, set flush in the floor, its middle a turning dark
 * that is the same place as its twin. Its name is cut small on the rim so twins can be matched.
 */
function portal(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = outline(T);
  const R = T * 0.4;
  glow(c, x, y, T * 0.65, [70, 230, 210], 0.22 + 0.08 * Math.sin(L.t * 2 + e.id));
  c.fillStyle = OUT; c.beginPath(); c.arc(x, y, R + lw, 0, TAU); c.fill();
  const g = c.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, "#020608"); g.addColorStop(0.7, "#0b2a30"); g.addColorStop(1, "#1d5d62");
  c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
  // the dark turns
  c.save(); c.beginPath(); c.arc(x, y, R * 0.92, 0, TAU); c.clip();
  c.lineCap = "round";
  for (let k = 0; k < 3; k++) {
    const a0 = L.t * (1.2 + k * 0.3) + k * 2.1 + e.id;
    c.strokeStyle = `rgba(110,250,230,${0.5 - k * 0.12})`; c.lineWidth = Math.max(1, T * (0.03 - k * 0.006));
    c.beginPath(); c.arc(x, y, R * (0.3 + k * 0.2), a0, a0 + 2.2); c.stroke();
  }
  c.restore();
  // the rim, with its name
  c.strokeStyle = "#8ff3e4"; c.lineWidth = Math.max(1, T * 0.04);
  c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.3;
    c.fillStyle = "#d6fff8"; c.beginPath(); c.arc(x + Math.cos(a) * R, y + Math.sin(a) * R, T * 0.018, 0, TAU); c.fill();
  }
  if (e.word) {
    c.font = `800 ${Math.round(T * 0.18)}px ${FONT_MONO}`; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = "rgba(200,255,245,0.85)"; c.fillText(e.word, x, y + R * 0.02);
  }
}

/** Draw one object centred on (x, y) in a tile of size T. Water is drawn with the floor. */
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

export function drawEnt(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  c.save();
  GA = L.alpha;
  c.globalAlpha = L.alpha;
  switch (e.kind) {
    case "seeker": seeker(c, e, x, y, T, L); break;
    case "ankh": ankh(c, e, x, y, T, L, has(e, P.WIN)); break;
    case "rock": rock(c, e, x, y, T); break;
    case "scarab": scarab(c, e, x, y, T, L); break;
    case "statue": statue(c, e, x, y, T, L); break;
    case "door": door(c, e, x, y, T, L); break;
    case "glyph": glyph(c, e, x, y, T, L); break;
    case "lamp": lamp(c, e, x, y, T, L); break;
    case "mirror": mirror(c, e, x, y, T, L); break;
    case "glass": glass(c, e, x, y, T, L); break;
    case "star": star(c, e, x, y, T, L); break;
    case "rats": rats(c, e, x, y, T, L); break;
    case "sand": sand(c, e, x, y, T, L); break;
    case "crystal": crystal(c, e, x, y, T, L); break;
    case "plate": plate(c, e, x, y, T, L); break;
    case "gate": gate(c, e, x, y, T, L); break;
    case "ice": ice(c, e, x, y, T, L); break;
    case "floe": floe(c, e, x, y, T, L); break;
    case "coal": coal(c, e, x, y, T, L); break;
    case "wood": wood(c, e, x, y, T, L); break;
    case "steam": steam(c, e, x, y, T, L); break;
    case "brazier": brazier(c, e, x, y, T, L); break;
    case "portal": portal(c, e, x, y, T, L); break;
    case "well": well(c, e, x, y, T, L); break;
  }
  c.restore(); // line caps, joins, shadows, clips and composite mode all go back
  c.globalAlpha = 1;
}
