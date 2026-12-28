// The painter's tools for the walls of the map (mural.ts and the files of its art): the paint box, the painter's line,
// limbs, frames, the glow layer, and the eyes.
import { TEAL, mixHex, rgba } from "./theme";

export type C = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const sm = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hashN = (n: number) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------------------------------------ the paint box
export interface Paint {
  red: string; ochre: string; yellow: string; blue: string; green: string; black: string; white: string;
  skin: string; skinF: string; god: string; line: string; plaster: string; gold: string; grey: string;
}
export function paints(w: number, wall: string): Paint {
  const s = sm(0.2, 0.95, w), b = sm(0.3, 1, w);
  const age = (h: string, k = 0.16) => mixHex(h, wall, k);
  return {
    red: age(mixHex("#ad3a20", "#9c3040", s * 0.6)),
    ochre: age(mixHex("#d69a38", "#c89a52", s * 0.5)),
    yellow: age(mixHex("#e6c25a", "#d8d08a", s * 0.5)),
    blue: age(mixHex("#2a6aa6", "#1fb0a2", s)),
    green: age(mixHex("#3a8c60", "#2f9a8c", s * 0.8)),
    black: mixHex("#1a120c", "#0a1418", s),
    white: age(mixHex("#f0e4c6", "#d4e2e0", s), 0.12),
    // the painters' men are red-brown and their women yellow; up the pyramid everyone turns the blue of the gods
    skin: age(mixHex("#a24a24", "#6fb8bc", b)),
    skinF: age(mixHex("#dcaa58", "#b4dcd2", b)),
    god: age(mixHex("#2f5fa8", "#2aa8a0", s)),
    line: mixHex("#3c1a0a", "#0c2a2c", s),
    plaster: mixHex(mixHex("#dcc69a", "#b8c4c4", s), wall, 0.5),
    gold: age("#e2b24a"),
    grey: age(mixHex("#9a8c76", "#8a9aa0", s)),
  };
}

/** The painter's tools: the canvas, its glow layer, how strange the floor is, and the line width (map units). */
export interface G {
  c: C; gl: C | null; w: number; P: Paint; lw: number; R: () => number; u: number;
  /** where a big figure stands across both registers, and the ground line between them stops short of it */
  skip: [number, number][];
  /** faces the plaster must not have flaked off: [x, y, r] */
  keep?: number[][];
  /** where the hall's middle is on the canvas, in units: set where faces are to be kept from the damage */
  mid?: number;
}

export const PATHS = new Map<string, Path2D>();
export const D = (d: string) => { let p = PATHS.get(d); if (!p) PATHS.set(d, (p = new Path2D(d))); return p; };
/** Fill a path in figure units with an outline of the painter's line. */
export function fill(g: G, d: string | Path2D, col: string, k = 1) {
  const p = typeof d === "string" ? D(d) : d;
  g.c.fillStyle = col; g.c.fill(p);
  if (k) { g.c.strokeStyle = g.P.line; g.c.lineWidth = curLW(g) * k; g.c.stroke(p); }
}
let LWK = 1;  // line width in the current figure's units
export const curLW = (g: G) => g.lw * LWK;
/** A limb: a thick stroke along points, outlined. */
export function tube(g: G, pts: number[][], wid: number, col: string, cap: CanvasLineCap = "round") {
  const c = g.c;
  c.lineCap = cap; c.lineJoin = "round";
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = g.P.line; c.lineWidth = wid + curLW(g) * 2; c.stroke();
  c.strokeStyle = col; c.lineWidth = wid; c.stroke();
}
export function dot(c: C, x: number, y: number, r: number, col: string) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
/** Draw in a figure's own frame: standing at (x, y), `s` tall, facing `dir`. Both layers follow. */
export function frame(g: G, x: number, y: number, s: number, dir: number, f: () => void, tilt = 0) {
  const prev = LWK;
  g.c.save(); g.c.translate(x, y); g.c.scale(dir * s, s); if (tilt) g.c.rotate(tilt);
  if (g.gl) { g.gl.save(); g.gl.setTransform(g.c.getTransform()); }
  LWK = prev / s;
  f();
  LWK = prev;
  g.c.restore(); if (g.gl) g.gl.restore();
}
/** No flake falls on this (in the current frame): a face. */
export function spare(g: G, x: number, y: number, r: number) {
  if (g.mid === undefined) return;
  const m = g.c.getTransform(), k = Math.hypot(m.a, m.b) / g.u;
  (g.keep ??= []).push([(m.a * x + m.c * y + m.e) / g.u - g.mid, (m.b * x + m.d * y + m.f) / g.u, r * k]);
}
/** A soft teal light on the glow layer, in the current frame. */
export function glow(g: G, x: number, y: number, r: number, a = 1, col = TEAL) {
  if (!g.gl) return;
  const q = g.gl; q.setTransform(g.c.getTransform());
  const gr = q.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(col, 0.9 * a)); gr.addColorStop(0.35, rgba(col, 0.35 * a)); gr.addColorStop(1, rgba(col, 0));
  q.fillStyle = gr; q.fillRect(x - r, y - r, r * 2, r * 2);
}

/** How many eyes a beast has at this strangeness. */
export const nEyes = (w: number) => (w < 0.25 ? 1 : w < 0.45 ? 3 : w < 0.7 ? 4 : 6);
/** A painted eye in figure units, `s` its size; a lit one glows. */
export function beastEye(g: G, x: number, y: number, s: number, lit: boolean) {
  fill(g, `M${x - 0.03 * s} ${y}Q${x} ${y - 0.024 * s} ${x + 0.028 * s} ${y + 0.002 * s}Q${x} ${y + 0.017 * s} ${x - 0.03 * s} ${y}Z`, lit ? mixHex(g.P.white, TEAL, 0.2) : g.P.white, 0.6);
  dot(g.c, x + 0.004 * s, y - 0.001 * s, 0.011 * s, lit ? mixHex(TEAL, "#ffffff", 0.25) : g.P.black);
  if (lit) glow(g, x, y, 0.05 * s, 0.8);
}
/** Eyes at the given places: the first the beast's own, the rest grown since. */
export function eyesAt(g: G, at: number[][], n: number, s: number) {
  for (let i = 0; i < Math.min(n, at.length); i++) beastEye(g, at[i][0], at[i][1], i ? s * 0.85 : s, i > 0 || g.w > 0.45);
}
/** Paint with another strangeness for a moment (an animal can be stranger than the people around it). */
export function strangeAs<T>(g: G, w: number | undefined, f: () => T): T {
  const prev = g.w; if (w !== undefined) g.w = w;
  try { return f(); } finally { g.w = prev; }
}
