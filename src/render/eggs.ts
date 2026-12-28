// Small things for whoever lingers, drawn here and set off from src/ui/eggs.ts. None of them is ever a clue: in a room
// they are only ever VYSE himself and what comes out of his pockets, and the rest live on the title, in the viewer and
// in the notebook, where there is no puzzle. Nothing here touches the State, and nothing is drawn unless it is playing.
import { rgba, rng } from "./theme";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number) => { v = clamp(v); return v * v * (3 - 2 * v); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const canvas = (w: number, h: number): [HTMLCanvasElement, C] => { const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h)); return [cv, cv.getContext("2d")!]; };

// ------------------------------------------------------------------------------------------ the title: tonight's moon

/** Where the moon is in its month: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhase(d: Date): number {
  const days = (d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
  return ((days / 29.530588853) % 1 + 1) % 1;
}

/** The dark seas of the near side, each [x, y, r, how dark], north up, in moon radii. */
const SEAS: [number, number, number, number][] = [
  [-0.42, 0.2, 0.34, 0.8], [-0.3, 0.52, 0.27, 0.95], [0.2, 0.42, 0.21, 0.9], [0.4, 0.14, 0.23, 1], [0.62, 0.3, 0.12, 0.9],
  [0.68, -0.04, 0.17, 0.75], [0.4, -0.18, 0.12, 0.6], [-0.18, -0.2, 0.2, 0.7], [-0.5, -0.28, 0.15, 0.7], [-0.66, 0.02, 0.2, 0.65], [0.02, 0.82, 0.1, 0.5],
];
let moonCv: { key: string; cv: HTMLCanvasElement } | null = null;

/** The moon as it stands tonight, r across its half, its lit side turned by `tilt` (radians) toward the sun that has set. */
function moonDisc(r: number, phase: number, tilt: number): HTMLCanvasElement {
  const key = `${Math.round(r)}|${phase.toFixed(3)}|${tilt.toFixed(2)}`;
  if (moonCv?.key === key) return moonCv.cv;
  const R = Math.max(4, Math.round(r)), S = R * 2 + 4, [cv, g] = canvas(S, S), im = g.createImageData(S, S), th = phase * TAU, sx = Math.sin(th), sz = -Math.cos(th);
  const ca = Math.cos(tilt), sa = Math.sin(tilt);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const x = (px + 0.5 - S / 2) / R, y = (py + 0.5 - S / 2) / R, d = Math.hypot(x, y), i = (py * S + px) * 4;
    if (d > 1 + 1 / R) continue;
    const z = Math.sqrt(Math.max(0, 1 - d * d)), u = x * ca + y * sa, v = -(-x * sa + y * ca);   // turned so that +u faces the sun
    // which way is north on it: the lit side is east or west of north, never above it
    const e = phase < 0.5 ? u : -u;
    let sea = 0; for (const [a, b, q, k] of SEAS) sea = Math.max(sea, k * ease(1.25 - Math.hypot(e - a, v - b) / q));
    const fleck = Math.sin(e * 31 + v * 17) * Math.sin(v * 29 - e * 13) * 0.03;
    const day = ease((u * (phase < 0.5 ? sx : -sx) + z * sz) / 0.22 + 0.06), al = clamp((1 - d) * R + 0.5), tone = (0.97 - 0.26 * sea + fleck) * (0.86 + 0.14 * z);
    // the night side is the sky's own dark, with the Earth's light just on it
    im.data[i] = lerp(27 + 9 * (1 - sea), 255 * tone, day); im.data[i + 1] = lerp(30 + 10 * (1 - sea), 243 * tone, day); im.data[i + 2] = lerp(54 + 14 * (1 - sea), 216 * tone + 8 * sea, day);
    im.data[i + 3] = 255 * al * lerp(0.82, 1, day);
  }
  g.putImageData(im, 0, 0);
  moonCv = { key, cv }; return cv;
}

/** Tonight's moon over the title. Waxing, it follows the sun down and hangs left of the name; waning, it keeps to the
 *  right. The nearer to full, the higher and the farther from where the sun went down. */
export function moonOver(c: C, w: number, h: number, u: number, a: number, date: Date) {
  const p = moonPhase(date), wax = p < 0.5, full = 1 - Math.abs(p - 0.5) * 2, wide = w > h * 1.15;
  const off = wide ? lerp(0.2, 0.37, full) : 0.37, x = w * (0.5 + (wax ? -off : off)), y = wide ? h * lerp(0.4, 0.2, full) : h * 0.215, r = u * 21;
  const cv = moonDisc(r, p, Math.atan2(h * 0.69 - y, w * 0.5 - x)), k = (1 - Math.cos(p * TAU)) / 2;
  c.save(); c.globalAlpha = a;
  const R = r * (4.2 + 2.2 * k), g = c.createRadialGradient(x, y, r * 0.7, x, y, R);
  g.addColorStop(0, `rgba(236,232,255,${0.05 + 0.24 * k})`); g.addColorStop(0.3, `rgba(200,208,255,${0.02 + 0.07 * k})`); g.addColorStop(1, "rgba(190,200,255,0)");
  c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2);
  c.drawImage(cv, x - cv.width / 2, y - cv.height / 2);
  c.restore();
  return wax;
}

// ---------------------------------------------------------------------------------------- the title: a new constellation

/** The stars of the top hat, in hat widths, and the order they join in: the brim's near tip, up and round the crown, the brim, the band. */
const HAT: [number, number, number][] = [[-0.27, 0.2, 1], [-0.25, 0.02, 0.6], [-0.335, -0.42, 1.25], [0.0, -0.47, 0.6], [0.325, -0.44, 1.1], [0.255, 0.0, 0.7], [0.285, 0.18, 1], [0.52, 0.115, 0.85], [0.01, 0.262, 0.75], [-0.52, 0.115, 1.05]];
const HAT_LINES: [number, number][] = [[9, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [6, 8], [8, 0], [1, 5]];
const HAT_HIT = HAT.map((_, i) => HAT_LINES.findIndex((l) => l.includes(i)));
export const HAT_LEN = 34;
/** `t` seconds in: the stars kindle, a hair of light finds its way from one to the next, and it all goes out again. */
export function hatStars(c: C, x: number, y: number, S: number, u: number, t: number, now: number) {
  if (t < 0 || t > HAT_LEN) return;
  const out = 1 - ease((t - HAT_LEN + 6) / 6);
  c.save(); c.translate(x, y); c.rotate(-0.2); c.lineCap = "round";
  HAT_LINES.forEach(([a, b], i) => {
    const k = ease((t - 4 - i * 1.25) / 1.5); if (k <= 0) return;
    const [ax, ay] = HAT[a], [bx, by] = HAT[b], l = Math.hypot(bx - ax, by - ay), g = (0.055 / l);   // it stops just short of each star
    const p = lerp(g, 1 - g, k);
    c.strokeStyle = `rgba(190,212,255,${0.52 * out * (0.88 + 0.12 * Math.sin(now * 0.9 + i))})`; c.lineWidth = Math.max(1, u * 0.9);
    c.beginPath(); c.moveTo(lerp(ax, bx, g) * S, lerp(ay, by, g) * S); c.lineTo(lerp(ax, bx, p) * S, lerp(ay, by, p) * S); c.stroke();
  });
  HAT.forEach(([sx, sy, m], i) => {
    // a star flares a little as the line reaches it
    const born = ease((t - i * 0.42) / 2.4), hit = Math.exp(-Math.pow((t - 4 - HAT_HIT[i] * 1.25) / 0.7, 2)), a = born * out * (0.78 + 0.22 * Math.sin(now * (1.3 + i * 0.31) + i * 2)), r = u * (1.25 * m + 0.35) * (1 + hit * 0.5), R = r * (6 + hit * 4);
    const g = c.createRadialGradient(sx * S, sy * S, 0, sx * S, sy * S, R); g.addColorStop(0, `rgba(226,236,255,${0.6 * a})`); g.addColorStop(0.3, `rgba(180,204,255,${0.13 * a})`); g.addColorStop(1, "rgba(170,196,255,0)");
    c.fillStyle = g; c.fillRect(sx * S - R, sy * S - R, R * 2, R * 2);
    c.fillStyle = `rgba(255,252,244,${a})`; c.beginPath(); c.arc(sx * S, sy * S, r, 0, TAU); c.fill();
  });
  c.restore();
}

// ------------------------------------------------------------------------------- the title: the four days of the sun

/** Within a day of an equinox or a solstice. */
export const sunDay = (d: Date) => { const m = d.getMonth(), k = d.getDate(); return (m === 2 && k >= 19 && k <= 21) || (m === 5 && k >= 20 && k <= 22) || (m === 8 && k >= 21 && k <= 23) || (m === 11 && k >= 20 && k <= 22); };
/** The last and the first day of the year. */
export const yearDay = (d: Date) => (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() === 1);
export const SUN_LEN = 170;
/** The sun going down exactly between the two far pyramids: a disc between two hills, which is how the Egyptians wrote
 *  "horizon". Drawn behind the land; `t` seconds since the title opened. */
export function sunBetween(c: C, x: number, y: number, r: number, t: number) {
  if (t > SUN_LEN) return;
  const k = t / SUN_LEN, sy = y - r * lerp(0.62, -1.15, k), a = ease(t / 1.5) * (1 - ease((k - 0.86) / 0.14));
  c.save(); c.globalAlpha = a;
  const R = r * 9, g = c.createRadialGradient(x, sy, r * 0.6, x, sy, R);
  g.addColorStop(0, "rgba(255,206,130,0.62)"); g.addColorStop(0.16, "rgba(255,160,90,0.3)"); g.addColorStop(0.5, "rgba(240,110,80,0.08)"); g.addColorStop(1, "rgba(240,110,80,0)");
  c.fillStyle = g; c.fillRect(x - R, sy - R, R * 2, R * 2);
  // near the ground the air flattens it, and lays a haze across its foot
  const d = c.createLinearGradient(0, sy - r, 0, sy + r); d.addColorStop(0, "#fff3c6"); d.addColorStop(0.45, "#ffd07a"); d.addColorStop(0.8, "#ff944e"); d.addColorStop(1, "#f0603e");
  c.fillStyle = d; c.beginPath(); c.ellipse(x, sy, r * 1.05, r * 0.95, 0, 0, TAU); c.fill();
  c.restore();
}
/** Its light along the sand, over the land. */
export function sunGlow(c: C, x: number, y: number, r: number, t: number) {
  const a = ease(t / 1.5) * (1 - ease((t / SUN_LEN - 0.5) / 0.4)); if (a <= 0) return;
  c.save(); c.globalCompositeOperation = "lighter"; c.translate(x, y + r * 0.25); c.scale(1, 0.13);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r * 6); g.addColorStop(0, `rgba(255,176,100,${0.42 * a})`); g.addColorStop(1, "rgba(255,140,90,0)");
  c.fillStyle = g; c.fillRect(-r * 6, -r * 6, r * 12, r * 12); c.restore();
}

/** New Year in the excavators' camp: they have powder to spare. When each rocket goes up, from a seeded clock. */
export function rocketAt(now: number, born: number) {
  const SLOT = 19, n = Math.floor((now - born) / SLOT), R = rng(n * 7717 + 41); R(); R();
  if (n < 0) return null;
  return { n, e: now - born - n * SLOT - 5 - R() * 5, R };
}
export const ROCKET_UP = 1.7;
/** One rocket, `e` seconds after the match: up from (x, y), a breath, then a willow of gold. S is a camp unit. */
export function rocket(c: C, x: number, y: number, S: number, e: number, R: () => number) {
  if (e < 0 || e > ROCKET_UP + 4) return;
  const top = S * (108 + R() * 26), side = (R() - 0.35) * S * 18, seed = Math.floor(R() * 1e6), at = (q: number): [number, number] => [x + side * q * q + Math.sin(q * 21) * S * 0.35, y - top * (1 - (1 - q) * (1 - q))];
  c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
  const q = Math.min(1, e / ROCKET_UP), px = Math.max(1, S * 0.5);
  // the match at the foot of it, and the sparks it sheds on its way
  if (e < 0.7) { const f = (1 - e / 0.7), g = c.createRadialGradient(x, y, 0, x, y, S * 9); g.addColorStop(0, `rgba(255,214,150,${0.7 * f})`); g.addColorStop(1, "rgba(255,150,70,0)"); c.fillStyle = g; c.fillRect(x - S * 9, y - S * 9, S * 18, S * 18); }
  const T = rng(seed); T();
  for (let i = 0; i < 46; i++) {
    const b = (i / 46) * ROCKET_UP, life = 0.35 + T() * 0.5, k = (e - b) / life, ox = (T() - 0.5) * S * 1.6; if (k < 0 || k > 1) continue;
    const [tx, ty] = at(b / ROCKET_UP); c.fillStyle = `rgba(255,${190 - 70 * k | 0},${110 - 60 * k | 0},${0.75 * (1 - k)})`; c.fillRect(tx + ox * k, ty + k * S * 4, px, px);
  }
  if (e < ROCKET_UP) { const [hx, hy] = at(q); c.fillStyle = "rgba(255,240,205,0.95)"; c.beginPath(); c.arc(hx, hy, S * 0.55, 0, TAU); c.fill(); }
  else {
    const b = e - ROCKET_UP, [hx, hy] = at(1), fl = Math.max(0, 1 - b / 0.35);
    const gl = (1 - ease(b / 1.6)) * 0.3 + fl * 0.6; if (gl > 0.01) { const g = c.createRadialGradient(hx, hy, 0, hx, hy, S * 44); g.addColorStop(0, `rgba(255,226,170,${gl})`); g.addColorStop(0.3, `rgba(255,176,90,${gl * 0.25})`); g.addColorStop(1, "rgba(255,150,70,0)"); c.fillStyle = g; c.fillRect(hx - S * 44, hy - S * 44, S * 88, S * 88); }
    const pos = (vx: number, vy: number, s: number): [number, number] => { const d = (1 - Math.exp(-s * 2.1)) / 2.1; return [hx + vx * d, hy + vy * d + S * 6.5 * s * s * 0.5]; };
    for (let i = 0; i < 44; i++) {
      const an = (i / 44) * TAU + T() * 0.12, v = S * (30 + 34 * Math.sqrt(T())), life = 1.7 + T() * 1.7, k = b / life; T(); if (k > 1) continue;
      const vx = Math.cos(an) * v, vy = Math.sin(an) * v * 0.92, tw = k > 0.6 ? 0.45 + 0.55 * Math.sin(b * 31 + i * 2.3) : 1;
      // each arm is drawn as a tapering tail of where it has just been
      let [ax, ay] = pos(vx, vy, b);
      for (let j = 1; j <= 5; j++) { const [bx, by] = pos(vx, vy, Math.max(0, b - j * 0.075)), f = (1 - j / 6) * (1 - k) * tw; c.strokeStyle = `rgba(255,${lerp(224, 128, k) | 0},${lerp(158, 52, k) | 0},${0.85 * f})`; c.lineWidth = Math.max(0.8, S * 0.42 * (1 - j * 0.12)); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); ax = bx; ay = by; }
    }
  }
  c.restore();
}

// --------------------------------------------------------------------------- VYSE: what comes out of his pockets
// Drawn from pieces.ts, in his own space: a hex is 1 wide, (0, 0) its middle, his boots at about y = 0.35.

/** How long each piece of business lasts, in seconds. */
export const ACT_LEN: Record<string, number> = { pebble: 5.6, twirl: 2.1, rewatch: 5.2, tea: 19 };
/** What is heard, and when: [seconds in, the sound]. */
export const ACT_CUES: Record<string, [number, string][]> = {
  pebble: [[0.56, "felt"], [3.52, "pebble"], [3.72, "pebble"]],
  twirl: [[0.5, "whirl"], [1.32, "felt"]],
  rewatch: [[0.5, "ratchet"], [0.72, "ratchet"], [0.94, "ratchet"], [1.18, "ratchet"], [1.46, "ratchet"], [1.8, "ratchet"], [2.25, "ratchet"], [2.85, "clasp"], [4.75, "clasp"]],
  tea: [[0.35, "clasp"], [1.45, "china"], [5.3, "china"], [10.1, "china"], [16.9, "china"]],
};

/** His hat, off his head: where it is (its brim, in his space), how it is turned, how far round on its own upright it
 *  has been spun, and 0..1 how far from his head to there. */
export interface HatPose { x: number; y: number; r: number; off: number; hold: number }
export function hatPose(act: string, u: number, head: { x: number; y: number }): HatPose | null {
  if (act === "twirl") {
    const px = head.x - 0.19, py = head.y - 0.17, up = ease((u - 0.24) / 0.22), fly = clamp((u - 0.56) / 0.74);
    if (u < 0.24 || u > 1.3) return null;
    if (fly <= 0) return { x: px, y: py + 0.05 * Math.sin(clamp((u - 0.42) / 0.14) * Math.PI), r: -0.35 * up, off: up, hold: 1 };
    // up it goes, over twice, and down where it came from
    return { x: lerp(px, head.x - 0.002, fly), y: lerp(py, head.y - 0.066, fly) - 0.34 * 4 * fly * (1 - fly), r: lerp(-0.35, TAU * 2 - 0.05, fly * (1.12 - 0.12 * fly)), off: 1, hold: 1 - clamp(fly * 5) };
  }
  if (act === "pebble") {
    const off = ease((u - 1.75) / 0.5) * (1 - ease((u - 4.1) / 0.45)); if (off <= 0) return null;
    const tip = ease((u - 3.15) / 0.28) * (1 - ease((u - 3.85) / 0.3)), jig = Math.sin(clamp((u - 3.4) / 0.4) * Math.PI * 3) * 0.09 * tip;
    return { x: -0.205, y: 0.0 - tip * 0.03, r: -0.1 - tip * 1.95 + jig, off, hold: 1 };
  }
  return null;
}
/** The pebble: down out of the roof, on to the crown of his hat, and at last off it. In his space; null when it is on
 *  the hat (the hat draws it) or not there. */
export function pebbleAt(u: number, crown: { x: number; y: number }): { x: number; y: number; a: number; on: boolean } | null {
  if (u < 0.24) return null;
  if (u < 0.56) { const k = (u - 0.24) / 0.32; return { x: crown.x, y: lerp(crown.y - 0.9, crown.y, k * k), a: Math.min(1, k * 5), on: false }; }
  if (u < 3.42) { const k = (u - 0.56) / 0.3; return { x: 0, y: k < 1 ? -0.07 * Math.sin(k * Math.PI) : 0, a: 1, on: true }; }
  // tipped out: it drops by his boot, hops, and rolls to a stop
  const k = u - 3.42, gy = 0.345, x0 = -0.36, y0 = 0.0, f = 0.17;
  const y = k < f ? lerp(y0, gy, (k / f) ** 2) : gy - 0.06 * Math.abs(Math.sin(Math.min(2, (k - f) / 0.17) * Math.PI)) * Math.exp(-(k - f) * 5);
  return { x: x0 - 0.06 * (1 - Math.exp(-k * 4)), y, a: 1 - ease((u - 5) / 0.5), on: false };
}
export function pebble(c: C, x: number, y: number, a: number, out: string, lw: number) {
  c.save(); c.globalAlpha *= a; c.translate(x, y - 0.018);
  c.beginPath(); c.moveTo(-0.03, 0.006); c.quadraticCurveTo(-0.026, -0.022, 0.002, -0.022); c.quadraticCurveTo(0.03, -0.018, 0.03, 0.006); c.quadraticCurveTo(0.018, 0.021, -0.006, 0.02); c.quadraticCurveTo(-0.026, 0.019, -0.03, 0.006); c.closePath();
  c.strokeStyle = out; c.lineWidth = lw * 1.5; c.stroke(); c.fillStyle = "#cdb282"; c.fill();
  c.fillStyle = "rgba(255,246,214,0.75)"; c.beginPath(); c.ellipse(-0.008, -0.01, 0.011, 0.006, -0.3, 0, TAU); c.fill();
  c.restore();
}

/** His pocket watch, face to us, r across its half: the hands run backwards, slow, and stop at the right time. */
export function watchFace(c: C, x: number, y: number, r: number, u: number, out: string, lw: number, clock: Date) {
  const run = clamp((2.6 - u) / 2.3), back = Math.pow(run, 2.2) * 30, m = (clock.getMinutes() + clock.getSeconds() / 60) / 60 + back, h = ((clock.getHours() % 12) / 12) + m / 12;
  c.save(); c.translate(x, y);
  // the bow and the crown it hangs by
  c.strokeStyle = out; c.lineWidth = lw * 1.9; c.beginPath(); c.arc(0, -r * 1.38, r * 0.26, 0, TAU); c.stroke(); c.strokeStyle = "#f7cf6b"; c.lineWidth = lw * 0.8; c.stroke();
  const g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, "#fff0b4"); g.addColorStop(0.5, "#e9b84e"); g.addColorStop(1, "#8d5f1e");
  c.fillStyle = out; c.beginPath(); c.arc(0, 0, r * 1.12 + lw, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 1.12, 0, TAU); c.fill();
  c.fillStyle = "#fffbec"; c.beginPath(); c.arc(0, 0, r * 0.88, 0, TAU); c.fill();
  c.strokeStyle = "#4a3722"; c.lineCap = "butt";
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, k = i % 3 ? 0.75 : 0.66; c.lineWidth = r * (i % 3 ? 0.05 : 0.1); c.beginPath(); c.moveTo(Math.sin(a) * r * k, -Math.cos(a) * r * k); c.lineTo(Math.sin(a) * r * 0.83, -Math.cos(a) * r * 0.83); c.stroke(); }
  // while they fly, each hand is a fan of itself
  const v = run > 0 ? 2.2 * Math.pow(run, 1.2) * 30 / 2.3 * 0.018 : 0;
  c.lineCap = "round"; c.strokeStyle = "#1d130c";
  for (let j = 3; j >= 0; j--) { const a = (m + v * j) * TAU; c.globalAlpha = j ? 0.16 * clamp(v * 9) : 1; c.lineWidth = r * 0.11; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(a) * r * 0.7, -Math.cos(a) * r * 0.7); c.stroke(); }
  c.globalAlpha = 1; c.lineWidth = r * 0.16; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(h * TAU) * r * 0.44, -Math.cos(h * TAU) * r * 0.44); c.stroke();
  c.fillStyle = "#c0392b"; c.beginPath(); c.arc(0, 0, r * 0.1, 0, TAU); c.fill();
  c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = r * 0.09; c.beginPath(); c.arc(0, 0, r * 0.72, Math.PI * 1.12, Math.PI * 1.4); c.stroke();
  c.restore();
}

/** The folding stool, k 0 folded .. 1 set down: crossed sticks and a canvas seat. */
export function stool(c: C, k: number, out: string, lw: number) {
  if (k <= 0) return;
  const w = 0.045 + 0.085 * k, y = 0.345 - 0.115 * k, x = -0.055;
  c.save(); c.globalAlpha *= clamp(k * 4); c.lineCap = "round";
  for (const [wd, f] of [[0.022 + lw * 1.8, out], [0.022, "#a9713a"]] as const) { c.strokeStyle = f; c.lineWidth = wd; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w, 0.345); c.moveTo(x + w, y); c.lineTo(x - w, 0.345); c.stroke(); }
  c.fillStyle = "#f7cf6b"; c.beginPath(); c.arc(x, (y + 0.345) / 2, 0.01, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(x - w - 0.015, y - 0.012); c.quadraticCurveTo(x, y + 0.03, x + w + 0.015, y - 0.012); c.lineTo(x + w + 0.015, y + 0.012); c.quadraticCurveTo(x, y + 0.055, x - w - 0.015, y + 0.012); c.closePath();
  c.strokeStyle = out; c.lineWidth = lw * 1.6; c.stroke(); c.fillStyle = "#d9c9a0"; c.fill();
  c.restore();
}
export function saucer(c: C, x: number, y: number, a: number, out: string, lw: number) {
  if (a <= 0) return;
  c.save(); c.globalAlpha *= a; c.beginPath(); c.ellipse(x, y, 0.068, 0.02, 0, 0, TAU); c.strokeStyle = out; c.lineWidth = lw * 1.4; c.stroke(); c.fillStyle = "#f4f1e6"; c.fill();
  c.strokeStyle = "#3f73a8"; c.lineWidth = 0.007; c.beginPath(); c.ellipse(x, y - 0.001, 0.054, 0.013, 0, 0, TAU); c.stroke(); c.restore();
}
/** The cup, its foot at (x, y), tipped by r, blue on white; `tea` 1..0 how much is in it (it steams while there is some). */
export function teacup(c: C, x: number, y: number, r: number, a: number, tea: number, t: number, out: string, lw: number) {
  if (a <= 0) return;
  c.save(); c.globalAlpha *= a; c.translate(x, y);
  if (tea > 0.05) for (let i = 0; i < 3; i++) {
    const p = (t * 0.42 + i / 3) % 1, px = (i - 1) * 0.018 + Math.sin(p * 6 + i * 2) * 0.016; c.strokeStyle = `rgba(255,252,240,${0.6 * Math.sin(p * Math.PI) * tea})`; c.lineWidth = 0.01 + p * 0.014; c.lineCap = "round";
    c.beginPath(); c.moveTo(px, -0.085 - p * 0.14); c.quadraticCurveTo(px + 0.018 * Math.sin(p * 5 + i), -0.105 - p * 0.14, px + 0.004, -0.128 - p * 0.14); c.stroke();
  }
  c.rotate(r);
  // the handle, then the bowl with its blue band
  c.beginPath(); c.arc(-0.05, -0.042, 0.019, 0, TAU); c.strokeStyle = out; c.lineWidth = 0.011 + lw * 1.5; c.stroke(); c.strokeStyle = "#f4f1e6"; c.lineWidth = 0.011; c.stroke();
  const bowl = new Path2D("M-.054 -.075L.054 -.075Q.05 -.012 .022 0L-.022 0Q-.05 -.012 -.054 -.075Z");
  c.strokeStyle = out; c.lineWidth = lw * 1.6; c.stroke(bowl); c.fillStyle = "#fbf9f0"; c.fill(bowl);
  c.save(); c.clip(bowl); c.fillStyle = "rgba(120,130,160,0.3)"; c.fillRect(0.018, -0.08, 0.05, 0.09); c.strokeStyle = "#3f73a8"; c.lineWidth = 0.011; c.beginPath(); c.moveTo(-0.06, -0.05); c.lineTo(0.06, -0.05); c.stroke(); c.restore();
  c.fillStyle = "#8a4a1c"; c.beginPath(); c.ellipse(0, -0.075, 0.05, 0.011, 0, 0, TAU); if (tea > 0.05) c.fill(); else { c.fillStyle = "#d9d6c8"; c.fill(); }
  c.restore();
}
/** The tea, second by second: how far he is sat down, whether the cup is out, and how near it is to his lips. */
export function teaTime(u: number, len: number) {
  const sit = ease((u - 0.3) / 0.65) * (1 - ease((u - len + 1.0) / 0.6)), cup = ease((u - 1.25) / 0.3) * (1 - ease((u - len + 1.7) / 0.3));
  const sip = Math.max(...[3.4, 8.1, 12.8].map((a) => ease((u - a) / 0.55) * (1 - ease((u - a - 1.25) / 0.6))));
  const look = ease((u - 15) / 0.4) * (1 - ease((u - 16.5) / 0.4));   // one more look, in case: no, that was the last of it
  return { sit, cup, sip, look, tea: u < 13.6 ? 1 : 0, tip: look * 2.2, fold: ease(u / 0.45) * (1 - ease((u - len + 0.5) / 0.4)) };
}

// ----------------------------------------------------------------------------------------- the viewer: the gang's marks

let marksCv: HTMLCanvasElement | null = null;
/** Red ochre, put on with a chewed reed by men with no idea of visitors: a levelling line and its mark, a tally of
 *  cubits, a thumb, and their own likeness, hauling, with the foreman up on the block. Upside down, as most were. */
export function gangMarks(): HTMLCanvasElement {
  if (marksCv) return marksCv;
  const S = 512, [cv, g] = canvas(S, S), R = rng(1837); R();
  g.translate(S / 2, S / 2); g.rotate(Math.PI + 0.035); g.translate(-S / 2, -S / 2);
  g.lineCap = "round"; g.lineJoin = "round";
  // a dry brush: every stroke is laid in hairs, some of which run out before the end
  const brush = (pts: [number, number][], w: number, a = 0.8) => {
    for (let h = 0; h < 11; h++) {
      const o = ((h / 10) - 0.5) * w, end = 0.72 + R() * 0.4, n = pts.length * 8; g.strokeStyle = `rgba(${148 + R() * 24 | 0},${44 + R() * 16 | 0},${24 + R() * 12 | 0},${a * (0.45 + R() * 0.55)})`; g.lineWidth = (w / 11) * (1 + R() * 0.9); g.beginPath();
      for (let i = 0; i <= n * Math.min(1, end); i++) { const q = (i / n) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(q)), f = q - k, x = lerp(pts[k][0], pts[k + 1][0], f), y = lerp(pts[k][1], pts[k + 1][1], f), dx = pts[k + 1][0] - pts[k][0], dy = pts[k + 1][1] - pts[k][1], l = Math.hypot(dx, dy) || 1; const X = x - (dy / l) * o + Math.sin(i * 0.7 + h) * 0.7, Y = y + (dx / l) * o; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
      g.stroke();
    }
  };
  brush([[24, 196], [180, 190], [340, 196], [492, 189]], 9);
  brush([[318, 142], [392, 143]], 8); brush([[392, 143], [356, 190]], 8); brush([[356, 190], [318, 142]], 8);
  for (let i = 0; i < 6; i++) brush([[62 + i * 24 + R() * 5, 116 + R() * 8], [58 + i * 24 + R() * 6, 170 + R() * 6]], 8);
  brush([[52, 156], [196, 128]], 6, 0.6);
  // the haulers, all leaning the one way, the rope over their shoulders; the block on its sledge; and him on top
  const man = (x: number, y: number, k: number) => { brush([[x, y - 58], [x + 20 * k, y - 26], [x - 2, y]], 7); brush([[x + 20 * k, y - 26], [x + 26 * k, y + 1]], 6); brush([[x + 1, y - 52], [x - 22, y - 40]], 5); g.fillStyle = "rgba(154,48,28,0.8)"; g.beginPath(); g.ellipse(x - 6, y - 70, 9, 10, 0, 0, TAU); g.fill(); };
  for (const x of [70, 128, 186]) man(x + R() * 6, 372 + R() * 4, 1);
  brush([[40, 332], [150, 334], [306, 356]], 4, 0.7);
  brush([[300, 372], [474, 372]], 9); brush([[300, 372], [286, 356]], 7);
  brush([[322, 362], [322, 284], [456, 282], [458, 362], [322, 363]], 7);
  brush([[396, 236], [412, 278]], 9); brush([[412, 276], [372, 272], [366, 296]], 6); brush([[398, 246], [364, 226]], 5); g.beginPath(); g.ellipse(392, 222, 10, 11, 0, 0, TAU); g.fill();
  // where the pot was heavy, it ran; and somebody's thumb
  brush([[392, 146], [393, 172], [392, 186]], 3, 0.5);
  for (let r = 3; r < 21; r += 3.4) { g.strokeStyle = `rgba(154,50,28,${0.55 - r * 0.012})`; g.lineWidth = 1.9; g.beginPath(); g.ellipse(462, 118, r * 0.72, r, 0.3, 0.3 + R() * 0.4, TAU - R() * 0.6); g.stroke(); }
  // forty-three centuries: it has flaked
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 2300; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + R() * 0.6})`; g.beginPath(); g.ellipse(R() * S, R() * S, 0.6 + R() * R() * 5, 0.5 + R() * R() * 2.6, R() * 3, 0, TAU); g.fill(); }
  return (marksCv = cv);
}

// -------------------------------------------------------------------------------------------- the notebook: a tea ring

/** Where a cup has stood on the paper, r across its half. */
export function teaRing(c: C, x: number, y: number, r: number) {
  const R = rng(1610); R();
  c.save(); c.translate(x, y); c.rotate(0.5);
  c.fillStyle = "rgba(140,88,32,0.045)"; c.beginPath(); c.ellipse(0, 0, r, r * 0.985, 0, 0, TAU); c.fill();
  // thick where the tea pooled, thin and broken where the cup was dry
  const N = 90; c.lineCap = "round";
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, wet = 0.5 + 0.5 * Math.cos(a - 0.9), w = r * (0.02 + 0.075 * wet * (0.8 + 0.3 * Math.sin(a * 7))), al = (0.05 + 0.23 * wet) * (wet < 0.08 ? 0.3 : 1);
    c.strokeStyle = `rgba(128,76,24,${al})`; c.lineWidth = w; c.beginPath(); c.ellipse(0, 0, r, r * 0.985, 0, a, a + TAU / N * 1.02); c.stroke();
    c.strokeStyle = `rgba(96,52,14,${al * 0.8})`; c.lineWidth = r * 0.014; c.beginPath(); c.ellipse(0, 0, r + w * 0.5, r * 0.985 + w * 0.5, 0, a, a + TAU / N * 1.02); c.stroke();
  }
  for (const [dx, dy, q] of [[1.24, 0.5, 0.06], [1.38, 0.34, 0.03], [-0.3, 1.25, 0.035]]) { c.fillStyle = "rgba(128,76,24,0.17)"; c.beginPath(); c.arc(dx * r, dy * r, q * r, 0, TAU); c.fill(); c.strokeStyle = rgba("#603410", 0.22); c.lineWidth = r * 0.01; c.stroke(); }
  c.restore();
}
