// The stone of the pyramid, and what it turns into, on a floor of hexagons.
// `alien` 0..1: dressed limestone with gold-filled carvings at the foot of the pyramid; then the
// carvings fill with a teal light; then blocks have fallen away from plates of dark metal; and at
// the top there is no stone left, only hull: plates, vents, lamps and lines of light.
// Everything still is painted once (paint()). Small things that move are remembered as features and
// drawn each frame by life(). Every hex is painted inside its own outline, so no two overlap.
//
// Coordinates: (px, py) is the top left of a hex's box, which is T wide and 1.1547 T tall.
// Features are kept in units of T from the room's origin, so the same ox, oy serve them all.
import { ROW, VX, VY, hexX, hexY, stepX, stepY } from "../core/hex";
import { GRILLE, LINTEL, VOID, WALL } from "../core/sim";
import { Palette, rgba, rng } from "./theme";
import { leanAt } from "./air";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const HALF = 0.57735;            // half the height of a hex, in T
/** How tall the lit face of a wall looks, in T. */
export const FACE = 0.32;

export interface Feat {
  k: "inlay" | "led" | "vent" | "pulse" | "strip" | "readout" | "crack" | "sand" | "lamp" | "figure" | "star" | "lid" | "linen" | "web" | "breath" | "ember" | "window" | "pod" | "bellows" | "gear";
  x: number; y: number;      // in T, from the room's origin
  w: number; h: number;      // in T
  ph: number;                // 0..1, so that no two keep the same time
  g?: number;                // which sign, figure or tint
  pts?: number[];            // a line, in T: x0, y0, x1, y1, ...
  top?: boolean;             // on the top of a wall
  side?: number;             // on a wall face: -1 the left-hand face, 1 the right-hand one
}
export type Tile = (x: number, y: number) => number;
/**
 * The gaps the floor shows, per room seed, as the small creatures need them (critters/roomlife.ts reads them; nothing
 * here depends on it): a crack's mouth, a cut across a slab, the seam round a panel set into a hull plate. Flat: x, y
 * (in T, from the room's origin, as the features are), and the direction of the joint there.
 */
export const GAPS = new Map<number, number[]>();

const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 1 at m, falling to 0 at m - w and m + w: something that belongs to one floor. */
const near = (v: number, m: number, w: number) => Math.max(0, 1 - Math.abs(v - m) / w);
type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mixc = (a: string, b: string, t: number): RGB => { const A = hex(a), B = hex(b); return A.map((v, i) => Math.round(v + (B[i] - v) * t)) as RGB; };
const hexc = (c: RGB) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
const css = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

const GOLD = "#e9c468", TEAL = "#43e0cd";
const PLATE_HI = "#5a6b86", PLATE_LO = "#2c384b", PLATE_EDGE = "#0b0f17";
const DECK_HI = "#8493aa", DECK_LO = "#6a7890";

/** The six corners of a hex of width w, from the top, clockwise. */
const corners = (cx: number, cy: number, w: number): [number, number][] => {
  const R = w * HALF, h = w / 2;
  return [[cx, cy - R], [cx + h, cy - R / 2], [cx + h, cy + R / 2], [cx, cy + R], [cx - h, cy + R / 2], [cx - h, cy - R / 2]];
};
const poly = (c: C, p: [number, number][], close = true) => { p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); };
const hexTo = (c: C, cx: number, cy: number, w: number) => poly(c, corners(cx, cy, w));
/** A bevel: the edges towards the light (left and up) and those away from it. */
function bevel(c: C, cx: number, cy: number, w: number, lw: number, light: string, dark: string) {
  const p = corners(cx, cy, w);
  c.lineWidth = lw; c.lineJoin = "round"; c.lineCap = "butt";
  c.strokeStyle = dark; c.beginPath(); poly(c, [p[1], p[2], p[3], p[4]], false); c.stroke();
  c.strokeStyle = light; c.beginPath(); poly(c, [p[4], p[5], p[0], p[1]], false); c.stroke();
}

/** The signs cut into the stone. 0..5 are the old ones; 6..9 are what they turn into. */
export function sign(c: C, k: number, x: number, y: number, u: number) {
  switch (k) {
    case 0: // the eye
      c.moveTo(x - u * 1.3, y); c.quadraticCurveTo(x, y - u * 1.0, x + u * 1.3, y); c.quadraticCurveTo(x, y + u * 0.8, x - u * 1.3, y);
      c.moveTo(x + u * 0.32, y); c.arc(x, y, u * 0.32, 0, TAU);
      c.moveTo(x - u * 0.2, y + u * 0.5); c.lineTo(x - u * 0.5, y + u * 1.2);
      break;
    case 1: // water
      for (let i = -1; i <= 1; i++) { c.moveTo(x - u * 1.3, y + i * u * 0.6); for (let j = 0; j < 4; j++) c.lineTo(x - u * 1.3 + (j + 1) * u * 0.65, y + i * u * 0.6 + (j % 2 ? u * 0.22 : -u * 0.22)); }
      break;
    case 2: // the sun
      c.moveTo(x + u, y); c.arc(x, y, u, 0, TAU); c.moveTo(x + u * 0.2, y); c.arc(x, y, u * 0.2, 0, TAU);
      break;
    case 3: // the pyramid
      c.moveTo(x - u * 1.1, y + u * 0.9); c.lineTo(x, y - u); c.lineTo(x + u * 1.1, y + u * 0.9); c.closePath();
      c.moveTo(x - u * 0.45, y + u * 0.1); c.lineTo(x + u * 0.45, y + u * 0.1);
      break;
    case 4: // the ankh
      c.moveTo(x, y - u * 0.25); c.ellipse(x, y - u * 0.7, u * 0.38, u * 0.5, 0, Math.PI / 2, Math.PI * 2.5);
      c.moveTo(x, y - u * 0.2); c.lineTo(x, y + u * 1.2); c.moveTo(x - u * 0.7, y + u * 0.1); c.lineTo(x + u * 0.7, y + u * 0.1);
      break;
    case 5: // the feather
      c.moveTo(x - u * 0.3, y + u * 1.1); c.quadraticCurveTo(x - u * 0.9, y - u * 0.6, x + u * 0.3, y - u * 1.1); c.quadraticCurveTo(x + u * 0.7, y, x - u * 0.3, y + u * 1.1);
      c.moveTo(x - u * 0.3, y + u * 1.1); c.lineTo(x + u * 0.2, y - u * 0.6);
      break;
    case 6: // a trace with two ends
      c.moveTo(x - u * 1.2, y - u * 0.7); c.lineTo(x - u * 0.2, y - u * 0.7); c.lineTo(x - u * 0.2, y + u * 0.6); c.lineTo(x + u * 1.1, y + u * 0.6);
      c.moveTo(x - u * 1.2 + u * 0.22, y - u * 0.7); c.arc(x - u * 1.2, y - u * 0.7, u * 0.22, 0, TAU);
      c.moveTo(x + u * 1.1 + u * 0.22, y + u * 0.6); c.arc(x + u * 1.1, y + u * 0.6, u * 0.22, 0, TAU);
      break;
    case 7: // a square in a square
      c.rect(x - u, y - u, u * 2, u * 2); c.rect(x - u * 0.4, y - u * 0.4, u * 0.8, u * 0.8);
      c.moveTo(x - u, y); c.lineTo(x - u * 0.4, y); c.moveTo(x + u * 0.4, y); c.lineTo(x + u, y);
      break;
    case 8: // a cell
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + TAU / 12; const m = i ? "lineTo" : "moveTo"; c[m](x + Math.cos(a) * u * 1.05, y + Math.sin(a) * u * 1.05); }
      c.closePath(); c.moveTo(x + u * 0.25, y); c.arc(x, y, u * 0.25, 0, TAU);
      break;
    default: // a count
      for (let i = 0; i < 3; i++) { c.moveTo(x - u * 1.0, y - u * 0.7 + i * u * 0.7); c.lineTo(x + u * (0.2 + (i % 2) * 0.7), y - u * 0.7 + i * u * 0.7); }
      c.moveTo(x + u * 1.2, y - u * 0.7); c.arc(x + u * 1.0, y - u * 0.7, u * 0.18, 0, TAU);
  }
}

/** A painted figure, u tall, its feet at (x, y). `act` 0..1 is a small movement; the sixth finger is easy to miss. */
function figure(c: C, k: number, x: number, y: number, u: number, act: number, now: number, six: boolean) {
  const skin = "#9c4a28", dark = "#2b1a10", white = "#f7ecd0", blue = "#1f6470", s = Math.sin(act * Math.PI);
  c.lineCap = c.lineJoin = "round";
  if (k < 5) {
    // a man or a woman in profile: walking, carrying, raising a hand
    const leg = 0.16 + 0.1 * Math.sin(act * TAU);
    c.strokeStyle = skin; c.lineWidth = u * 0.1; c.beginPath(); c.moveTo(x, y - u * 0.42); c.lineTo(x - u * leg, y); c.moveTo(x, y - u * 0.42); c.lineTo(x + u * leg, y); c.stroke();
    c.fillStyle = white; c.beginPath(); c.moveTo(x - u * 0.1, y - u * 0.5); c.lineTo(x + u * 0.1, y - u * 0.5); c.lineTo(x + u * 0.2, y - u * 0.24); c.lineTo(x - u * 0.14, y - u * 0.24); c.fill();
    c.fillStyle = skin; c.beginPath(); c.moveTo(x - u * 0.17, y - u * 0.76); c.lineTo(x + u * 0.17, y - u * 0.76); c.lineTo(x + u * 0.09, y - u * 0.48); c.lineTo(x - u * 0.09, y - u * 0.48); c.fill();
    c.beginPath(); c.arc(x + u * 0.02, y - u * 0.87, u * 0.09, 0, TAU); c.fill();
    c.fillStyle = dark; c.beginPath(); c.arc(x - u * 0.01, y - u * 0.9, u * 0.1, Math.PI * 0.75, Math.PI * 1.95); c.lineTo(x - u * 0.12, y - u * 0.74); c.fill();
    const hx = x + u * (0.3 + 0.04 * s), hy = y - u * (k === 1 ? 0.95 + 0.12 * s : 0.62 + 0.22 * s);
    c.strokeStyle = skin; c.lineWidth = u * 0.065;
    c.beginPath(); c.moveTo(x + u * 0.15, y - u * 0.73); c.lineTo(x + u * 0.26, y - u * 0.56); c.lineTo(hx, hy); c.moveTo(x - u * 0.15, y - u * 0.73); c.lineTo(x - u * 0.2, y - u * 0.45); c.stroke();
    if (six) { c.lineWidth = Math.max(0.5, u * 0.018); c.beginPath(); for (let i = 0; i < 6; i++) { const q = -2.2 + i * 0.42; c.moveTo(hx, hy); c.lineTo(hx + Math.cos(q) * u * 0.1, hy + Math.sin(q) * u * 0.1); } c.stroke(); }
    else if (k === 1) { c.fillStyle = "#e0b554"; c.beginPath(); c.arc(hx, hy - u * 0.12, u * 0.09, 0, TAU); c.fill(); }
    else if (k === 2) { c.strokeStyle = blue; c.lineWidth = u * 0.04; c.beginPath(); c.moveTo(hx, y); c.lineTo(hx, y - u * 1.02); c.stroke(); }
    else if (k === 3) { c.fillStyle = blue; c.beginPath(); c.ellipse(hx + u * 0.02, hy - u * 0.05, u * 0.08, u * 0.12, 0, 0, TAU); c.fill(); }
  } else if (k < 8) {
    // a reed boat, rocking
    c.save(); c.translate(x, y - u * 0.18); c.rotate(Math.sin(now * 0.8 + k) * 0.05);
    c.strokeStyle = "#8f7a2c"; c.lineWidth = u * 0.12; c.beginPath(); c.moveTo(-u * 0.5, -u * 0.22); c.quadraticCurveTo(0, u * 0.18, u * 0.5, -u * 0.24); c.stroke();
    c.fillStyle = white; c.beginPath(); c.moveTo(-u * 0.02, -u * 0.8); c.quadraticCurveTo(u * (0.36 + 0.06 * Math.sin(now * 1.1)), -u * 0.45, u * 0.02, -u * 0.12); c.fill();
    c.strokeStyle = dark; c.lineWidth = u * 0.04; c.beginPath(); c.moveTo(-u * 0.02, 0); c.lineTo(-u * 0.02, -u * 0.84); c.stroke(); c.restore();
  } else {
    // an ibis, which dips its bill
    const n = s * u * 0.3;
    c.strokeStyle = dark; c.lineWidth = u * 0.045; c.beginPath(); c.moveTo(x - u * 0.05, y - u * 0.4); c.lineTo(x - u * 0.05, y); c.moveTo(x + u * 0.05, y - u * 0.4); c.lineTo(x + u * 0.09, y); c.stroke();
    c.fillStyle = white; c.beginPath(); c.ellipse(x - u * 0.02, y - u * 0.52, u * 0.27, u * 0.15, -0.15, 0, TAU); c.fill();
    c.fillStyle = dark; c.beginPath(); c.ellipse(x - u * 0.24, y - u * 0.48, u * 0.1, u * 0.05, -0.3, 0, TAU); c.fill();
    c.strokeStyle = dark; c.lineWidth = u * 0.06; c.beginPath(); c.moveTo(x + u * 0.18, y - u * 0.58); c.quadraticCurveTo(x + u * 0.32, y - u * 0.74 + n * 0.5, x + u * 0.22, y - u * 0.9 + n); c.lineTo(x + u * 0.42, y - u * 0.76 + n); c.stroke();
  }
}

/** The bars of a grating, centred on (cx, cy). `hull`: ship's metal instead of bronze. */
export function grating(c: C, cx: number, cy: number, T: number, hull: boolean) { Stone.prototype.grille.call({ metal: hull ? 1 : 0 } as Stone, c, cx, cy, T); }

export class Stone {
  feats: Feat[] = [];
  /** Optional: which hexes are under water just now, so that nothing carved in the floor shines through it. */
  wet: ((x: number, y: number) => boolean) | null = null;
  private tops: [number, number][] = [];
  /** How much of the room is metal, how far the signs have turned, the light in the carvings. */
  readonly metal: number; readonly tech: number; readonly glow: RGB;
  /** 0..1: how old the metal looks (low down it is dull bronze, so that it is never taken for water), and how loud its light is. */
  private readonly bronze: number; private readonly loud: number;
  private bug: { x: number; y: number; d: number; left: number; wait: number; sx: number; ex: number } = { x: 0, y: 0, d: 1, left: 0, wait: 6, sx: 0, ex: 0 };
  /** 0..1 while the pyramid settles (the room's rumble): the machine's lights stutter with it. */
  jolt = 0;
  /** How much of its light a lamp of the machine has just now: steady at 1; it stutters while the pyramid shifts, and a
   *  few of them, once in a long while, catch and flicker and steady again of their own accord. */
  private power(f: Feat, now: number): number {
    const id = Math.floor(f.ph * 9973);
    if (this.jolt > 0.3) return this.h(Math.floor(now * 15), id, 41) > 0.42 ? 1 : 0.12;
    if (f.ph > 0.3) return 1;
    const P = 47 + f.ph * 160, u = (now + f.ph * 1000) % P;
    if (u > 0.9) return u < 1.6 ? 0.8 + 0.2 * ((u - 0.9) / 0.7) : 1;
    return u < 0.08 || (u > 0.18 && u < 0.24) || (u > 0.4 && u < 0.62) ? 0.1 : 0.9;
  }

  constructor(private pal: Palette, readonly alien: number, private seed: number) {
    this.metal = smooth(0.14, 0.82, alien);
    this.tech = smooth(0.2, 0.7, alien);
    this.bronze = 1 - smooth(0.35, 0.68, alien); this.loud = 0.35 + 0.65 * smooth(0.3, 0.75, alien);
    this.glow = mixc(GOLD, TEAL, smooth(0.02, 0.16, alien));
    // the top four floors and the Apex each have their own stone; below them all of these are 0
    this.sanct = near(alien, 0.55, 0.1); this.sleep = near(alien, 0.7, 0.1); this.engine = near(alien, 0.85, 0.08);
    this.bridge = near(alien, 0.95, 0.06); this.ship = smooth(0.95, 1, alien);
    if (alien > 0.45) {
      // how much of each is hull: the Sanctum is still stone, quartz-shot; the Engine's stone is a veneer
      const at = (pts: [number, number][]) => { for (let i = 1; i < pts.length; i++) if (alien <= pts[i][0]) { const [a0, v0] = pts[i - 1], [a1, v1] = pts[i]; return v0 + ((v1 - v0) * (alien - a0)) / (a1 - a0); } return pts[pts.length - 1][1]; };
      this.metal = at([[0.45, 0.4], [0.55, 0.1], [0.7, 0.42], [0.85, 0.46], [0.95, 0.86], [1, 1]]);
      this.tech = at([[0.45, 0.6], [0.55, 0.45], [0.7, 0.65], [0.85, 0.9], [0.95, 1]]);
      this.glow = mixc("#c4f4e4", TEAL, Math.min(1, this.sleep + this.engine + this.bridge + this.ship));
    }
  }
  /** 0..1: how far this is each of the high floors. */
  readonly sanct: number; readonly sleep: number; readonly engine: number; readonly bridge: number; readonly ship: number;
  /** The breath of the machine under the Engine's veneer, shared by the whole room: 0..1. */
  static breath(now: number) { const u = (now * 0.19) % 1; return Math.pow(Math.sin(u * Math.PI), 2) * (u < 0.5 ? 1 : 0.85); }
  private room = { w: 0, h: 0, T: 0 };
  /** On the room's outer wall (the dead live in the walls, not in the pillars of the floor). */
  private rim(x: number, y: number) { const { w, h } = this.room; return x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1; }
  private at: Tile = () => VOID;
  /** The floor of the room, as one path, for what lies only on the floor. */
  private low = new Path2D();

  private h(x: number, y: number, k = 0) {
    let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k + 1, 1274126177) ^ this.seed;
    n = Math.imul(n ^ (n >>> 13), 1103515245); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  private rnd(x: number, y: number, k = 0) { return rng(Math.floor(this.h(x, y, k) * 4294967295) || 1); }
  private pickSign(R: () => number) { return R() < this.tech ? 6 + Math.floor(R() * 4) : Math.floor(R() * 6); }

  // ------------------------------------------------------------ the whole still layer

  /** Paint every hex of a room: frame, floors, walls, their faces, and the shade the walls throw. */
  paint(c: C, T: number, w: number, h: number, tile: Tile) {
    this.feats = []; this.tops = []; this.gaps = [];
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? VOID : tile(x, y));
    this.at = at; this.room = { w, h, T };
    const each = (f: (x: number, y: number, t: number, px: number, py: number) => void) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = at(x, y); if (t !== VOID) f(x, y, t, hexX(x, y) * T, hexY(y) * T); }
    };
    const low = (t: number) => t !== WALL && t !== VOID;
    this.low = new Path2D();
    each((_x, _y, t, px, py) => { if (low(t)) hexTo(this.low as any, px + T / 2, py + T * HALF, T + 1); });
    c.save();
    c.fillStyle = this.pal.frame; c.shadowColor = "rgba(0,0,0,0.6)"; c.shadowBlur = T * 0.35; c.shadowOffsetY = T * 0.08;
    c.beginPath(); each((_x, _y, _t, px, py) => hexTo(c, px + T / 2, py + T * HALF, T * 1.2)); c.fill();
    c.restore();
    each((x, y, t, px, py) => { if (low(t)) this.floor(c, px, py, T, x, y); });
    each((x, y, t, px, py) => { if (low(t)) this.shade(c, px, py, T, (d) => at(stepX(x, y, d), stepY(y, d)) === WALL); });
    each((x, y, t, px, py) => {
      if (t !== WALL) return;
      const n = [0, 1, 2, 3, 4, 5].map((d) => low(at(stepX(x, y, d), stepY(y, d))));
      this.wallTop(c, px, py, T, x, y, n[1] || n[2], n);
      if (n[1] || n[2]) this.face(c, px, py, T, x, y, (n[2] ? 1 : 0) | (n[1] ? 2 : 0));
    });
    each((_x, _y, t, px, py) => {
      if (t !== GRILLE) return;
      c.fillStyle = "rgba(20,10,0,0.34)"; c.beginPath(); hexTo(c, px + T / 2, py + T * HALF, T * 0.98); c.fill();
    });
    GAPS.delete(this.seed); GAPS.set(this.seed, this.gaps); if (GAPS.size > 8) GAPS.delete(GAPS.keys().next().value!);
  }
  /** The gaps this floor shows (see GAPS). */
  private gaps: number[] = [];

  /** The shade that walls throw on a floor hex. `wall(d)`: is there a wall that way? Light comes from the top left. */
  shade(c: C, px: number, py: number, T: number, wall: (d: number) => boolean) {
    const cx = px + T / 2, cy = py + T * HALF;
    c.save(); c.beginPath(); hexTo(c, cx, cy, T + 0.6); c.clip();
    const A = [0.14, 0.12, 0.16, 0.34, 0.5, 0.36], L = [0.16, 0.14, 0.2, 0.34, 0.46, 0.4];
    for (let d = 0; d < 6; d++) {
      if (!wall(d)) continue;
      const vx = Math.cos((d * Math.PI) / 3), vy = Math.sin((d * Math.PI) / 3);
      const x0 = cx + vx * T * 0.5, y0 = cy + vy * T * 0.5, g = c.createLinearGradient(x0, y0, x0 - vx * T * L[d], y0 - vy * T * L[d]);
      g.addColorStop(0, `rgba(20,10,0,${A[d]})`); g.addColorStop(0.35, `rgba(20,10,0,${A[d] * 0.5})`); g.addColorStop(1, "rgba(20,10,0,0)");
      c.fillStyle = g; c.fillRect(px - 1, py - 1, T + 2, T * 1.16 + 2);
    }
    c.restore();
  }

  // ------------------------------------------------------------ the floor

  floor(c: C, px: number, py: number, T: number, x: number, y: number) {
    const R = this.rnd(x, y, 3), cx = px + T / 2, cy = py + T * HALF;
    c.save(); c.beginPath(); hexTo(c, cx, cy, T + 0.9); c.clip();
    if (this.h(x, y, 31) < this.metal * 1.12 - 0.04) {
      this.deck(c, cx, cy, T, R);
      if (this.bridge + this.ship > 0) this.chart(c, cx, cy, T, x, y);
    } else {
      const open = this.engine > 0 && this.h(x, y, 61) < 0.17 * this.engine;
      if (open) this.veneer(c, cx, cy, T, x, y, R);
      else this.flag(c, cx, cy, T, R);
      if (this.sanct > 0) this.traces(c, cx, cy, T, x, y);
      if (this.sleep > 0) this.rime(c, cx, cy, T, x, y);
    }
    // the dark floors are lifted, every tone by the same measure, so that they stand clear of the tops of their walls
    const lift = Math.round(255 * (0.1 * this.sleep + 0.26 * this.engine + (this.h(x, y, 31) < this.metal * 1.12 - 0.04 ? 0.26 : 0.5) * Math.max(this.bridge, this.ship)));
    if (lift > 0) { c.globalCompositeOperation = "color-dodge"; c.fillStyle = `rgb(${lift},${lift},${lift})`; c.fillRect(px - 1, py - 1, T + 2, T * 1.16 + 2); }
    c.restore();
  }

  /** A flagstone: its own tone, blotched and pitted, with a chamfer that catches the light and a deep joint. */
  private flag(c: C, cx: number, cy: number, T: number, R: () => number) {
    const { pal } = this, x0 = cx - T / 2, y0 = cy - T * HALF, H = T * HALF * 2;
    const tone = mixc(pal.floorA, pal.floorB, R()), warm = (R() - 0.5) * 16, v = (R() - 0.5) * 10;
    c.fillStyle = css([tone[0] + warm + v, tone[1] + warm * 0.75 + v, tone[2] + warm * 0.3 + v].map(Math.round) as RGB);
    c.fillRect(x0 - 1, y0 - 1, T + 2, H + 2);
    // blotches, soft and large, so that no slab is flat
    for (let k = 0; k < 4; k++) {
      const bx = x0 + R() * T, by = y0 + R() * H, r = T * (0.18 + R() * 0.3), g = c.createRadialGradient(bx, by, 0, bx, by, r), lit = R() < 0.5;
      g.addColorStop(0, lit ? "rgba(255,244,214,0.13)" : "rgba(84,54,18,0.11)"); g.addColorStop(1, lit ? "rgba(255,244,214,0)" : "rgba(84,54,18,0)");
      c.fillStyle = g; c.fillRect(x0, y0, T, H);
    }
    for (let k = 0; k < 34; k++) {
      c.fillStyle = R() < 0.45 ? "rgba(255,250,232,0.10)" : "rgba(70,44,12,0.11)";
      c.beginPath(); c.arc(x0 + R() * T, y0 + R() * H, T * (0.004 + R() * R() * 0.018), 0, TAU); c.fill();
    }
    const lw = Math.max(1, T * 0.018), kind = R();
    c.lineCap = "round"; c.lineJoin = "round";
    if (kind < 0.16) {
      // two slabs where there should be one: cut corner to corner
      const p = corners(cx, cy, T), k = Math.floor(R() * 3), a = p[k], b = p[k + 3];
      const cut = (o: number, s: string, w: number) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(a[0] + o, a[1] + o); c.lineTo(b[0] + o, b[1] + o); c.stroke(); };
      cut(lw, "rgba(255,246,220,0.22)", lw); cut(0, rgba(pal.floorEdge, 0.55), lw);
      const f = 0.3 + this.h(cx | 0, cy | 0, 91) * 0.4; this.gaps.push((a[0] + (b[0] - a[0]) * f) / T, (a[1] + (b[1] - a[1]) * f) / T, Math.atan2(b[1] - a[1], b[0] - a[0]));
    } else if (kind < 0.27) {
      // a sunk border, worn away in places
      c.setLineDash([T * (0.3 + R() * 0.3), T * 0.05, T * 0.1, T * (0.04 + R() * 0.1)]); c.lineDashOffset = R() * T;
      c.strokeStyle = "rgba(255,246,220,0.22)"; c.lineWidth = lw; c.beginPath(); hexTo(c, cx + lw, cy + lw, T * 0.72); c.stroke();
      c.strokeStyle = rgba(pal.floorEdge, 0.42); c.beginPath(); hexTo(c, cx, cy, T * 0.72); c.stroke();
      c.setLineDash([]);
    } else if (kind < 0.27 + near(this.alien, 0.15, 0.06) * 0.22) {
      // the Hall of Mirrors: a line of bronze let into the slab
      const g = c.createLinearGradient(x0, y0, x0 + T, y0 + H);
      g.addColorStop(0, "rgba(250,214,130,0.85)"); g.addColorStop(0.5, "rgba(160,108,44,0.75)"); g.addColorStop(1, "rgba(226,176,92,0.8)");
      c.strokeStyle = "rgba(50,28,6,0.4)"; c.lineWidth = lw * 2; c.beginPath(); hexTo(c, cx + lw * 0.4, cy + lw * 0.4, T * 0.76); c.stroke();
      c.strokeStyle = g; c.lineWidth = lw * 1.1; c.beginPath(); hexTo(c, cx, cy, T * 0.76); c.stroke();
    } else if (kind > 0.93) {
      // a faint carving, filled with what gives the place its light
      const k = this.pickSign(R), u = T * 0.14;
      c.strokeStyle = "rgba(255,246,220,0.25)"; c.lineWidth = Math.max(1, T * 0.03); c.beginPath(); sign(c, k, cx + lw * 0.8, cy + lw * 0.8, u); c.stroke();
      c.strokeStyle = "rgba(70,45,15,0.32)"; c.beginPath(); sign(c, k, cx, cy, u); c.stroke();
      c.strokeStyle = css(this.glow, 0.22); c.lineWidth = Math.max(1, T * 0.014); c.beginPath(); sign(c, k, cx, cy, u); c.stroke();
      this.feats.push({ k: "inlay", x: cx / T, y: cy / T, w: 0.14, h: 0.5, ph: R(), g: k });
    }
    // a crack; where the ship is near, light comes up through it
    if (R() < 0.13 + this.metal * 0.25) {
      const pts: number[] = [], a = R() * TAU, bend = (R() - 0.5) * 0.9;
      let qx = 0.5 + Math.cos(a) * 0.5, qy = HALF + Math.sin(a) * 0.5, dir = a + Math.PI;
      pts.push(qx, qy);
      for (let k = 0; k < 5; k++) { dir += bend * 0.3 + (R() - 0.5) * 0.9; const l = 0.08 + R() * 0.09; qx += Math.cos(dir) * l; qy += Math.sin(dir) * l; pts.push(qx, qy); }
      const line = (o: number) => {
        c.beginPath(); for (let i = 0; i < pts.length; i += 2) c[i ? "lineTo" : "moveTo"](x0 + pts[i] * T + o, y0 + pts[i + 1] * T + o);
        c.moveTo(x0 + pts[4] * T + o, y0 + pts[5] * T + o); c.lineTo(x0 + (pts[4] + Math.cos(dir + 1.1) * 0.12) * T + o, y0 + (pts[5] + Math.sin(dir + 1.1) * 0.12) * T + o); c.stroke();
      };
      c.strokeStyle = "rgba(255,246,220,0.25)"; c.lineWidth = Math.max(0.8, T * 0.012); line(T * 0.012);
      c.strokeStyle = "rgba(56,34,10,0.5)"; line(0);
      this.gaps.push(x0 / T + (pts[2] + pts[4]) / 2, y0 / T + (pts[3] + pts[5]) / 2, Math.atan2(pts[5] - pts[3], pts[4] - pts[2]));
      if (this.alien > 0.04 && R() < 0.25 + this.metal) this.feats.push({ k: "crack", x: cx / T, y: cy / T, w: 1, h: 1, ph: R(), pts: pts.map((q, i) => q + (i % 2 ? y0 / T : x0 / T)) });
    }
    // the chamfer and the joint; a corner is chipped here and there
    bevel(c, cx, cy, T * 0.955, Math.max(1, T * 0.022), "rgba(255,248,224,0.32)", "rgba(66,40,8,0.24)");
    if (R() < 0.35) {
      const p = corners(cx, cy, T)[Math.floor(R() * 6)], s = T * (0.05 + R() * 0.05);
      c.fillStyle = rgba(pal.floorEdge, 0.6); c.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.lineTo(p[0] + Math.cos(a) * s * (0.7 + R() * 0.6), p[1] + Math.sin(a) * s * (0.7 + R() * 0.6)); }
      c.fill();
    }
    c.strokeStyle = rgba(pal.floorEdge, 0.62); c.lineWidth = Math.max(1, T * 0.026); c.beginPath(); hexTo(c, cx, cy, T); c.stroke();
    // sand swept into a corner
    if (this.alien < 0.5 && R() < 0.3) {
      const p = corners(cx, cy, T * 0.86)[Math.floor(R() * 6)];
      for (let k = 0; k < 14; k++) { c.fillStyle = R() < 0.5 ? "rgba(90,62,24,0.32)" : "rgba(255,240,200,0.4)"; const q = R() * R() * T * 0.16, a = R() * TAU; c.beginPath(); c.arc(p[0] + Math.cos(a) * q * 1.4, p[1] + Math.sin(a) * q, T * (0.005 + R() * 0.008), 0, TAU); c.fill(); }
    }
  }

  /** A deck plate: brushed metal with a pattern of small cells, a bright chamfer and bolts. */
  private deck(c: C, cx: number, cy: number, T: number, R: () => number) {
    const x0 = cx - T / 2, y0 = cy - T * HALF, H = T * HALF * 2, v = R() * 0.55, a = this.alien;
    const B = this.bronze, hi = mixc(hexc(mixc(DECK_HI, "#52667e", a * 0.6)), "#9c8a70", B), lo = mixc(hexc(mixc(DECK_LO, "#3a4c62", a * 0.6)), "#75664f", B), m = (t: number) => css(hi.map((q, i) => Math.round(q + (lo[i] - q) * t)) as RGB);
    const g = c.createLinearGradient(x0, y0, x0 + T * 0.7, y0 + H); g.addColorStop(0, m(v)); g.addColorStop(0.45, m(0.4 + v * 0.5)); g.addColorStop(1, m(0.7 + v * 0.8));
    c.fillStyle = g; c.fillRect(x0 - 1, y0 - 1, T + 2, H + 2);
    c.strokeStyle = "rgba(205,228,255,0.075)"; c.lineWidth = Math.max(0.75, T * 0.008);
    c.beginPath(); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) hexTo(c, cx + (i + (j & 1 ? 0.5 : 0)) * T * 0.15, cy + j * T * 0.13, T * 0.11); c.stroke();
    for (let k = 0; k < 6; k++) {
      c.strokeStyle = `rgba(214,234,255,${0.04 + R() * 0.06})`; c.lineWidth = Math.max(0.75, T * 0.007);
      const sx = x0 + R() * T, sy = y0 + R() * H, b = R() * TAU, l = T * (0.08 + R() * 0.22);
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(b) * l, sy + Math.sin(b) * l); c.stroke();
    }
    const pick = R(), d = Math.floor(R() * 3) * (Math.PI / 3), tealA = (0.35 + 0.25 * a) * this.loud;
    if (pick < 0.11) {
      // a line of light let into the plate
      const vx = Math.cos(d), vy = Math.sin(d), ox = -vy * T * 0.3, oy = vx * T * 0.3, l = T * 0.2;
      const pts = [cx + ox - vx * l, cy + oy - vy * l, cx + ox + vx * l, cy + oy + vy * l];
      c.lineCap = "round"; c.strokeStyle = PLATE_EDGE; c.lineWidth = T * 0.05; c.beginPath(); c.moveTo(pts[0], pts[1]); c.lineTo(pts[2], pts[3]); c.stroke();
      c.strokeStyle = css(hex(TEAL), tealA); c.lineWidth = T * 0.02; c.stroke();
      this.feats.push({ k: "pulse", x: cx / T, y: cy / T, w: 0, h: 0, ph: R(), pts: pts.map((p) => p / T) });
    } else if (pick < 0.2) {
      const k = 6 + Math.floor(R() * 4);
      c.lineCap = "round"; c.strokeStyle = "rgba(8,12,20,0.4)"; c.lineWidth = Math.max(1, T * 0.035); c.beginPath(); sign(c, k, cx, cy, T * 0.13); c.stroke();
      c.strokeStyle = css(hex(TEAL), 0.3 * this.loud); c.lineWidth = Math.max(1, T * 0.016); c.beginPath(); sign(c, k, cx, cy, T * 0.13); c.stroke();
      this.feats.push({ k: "inlay", x: cx / T, y: cy / T, w: 0.13, h: 0.5, ph: R(), g: k });
    } else if (pick < 0.5) {
      c.strokeStyle = "rgba(8,12,20,0.5)"; c.lineWidth = Math.max(1, T * 0.02); c.beginPath(); hexTo(c, cx, cy, T * 0.6); c.stroke();
      c.strokeStyle = "rgba(205,228,255,0.16)"; c.lineWidth = Math.max(0.75, T * 0.01); c.beginPath(); hexTo(c, cx + T * 0.012, cy + T * 0.014, T * 0.6); c.stroke();
      // (the seam round the inset panel is a way in, for what lives under the deck)
      const q = corners(cx, cy, T * 0.6), k = Math.floor(this.h(cx | 0, cy | 0, 92) * 6), e0 = q[k], e1 = q[(k + 1) % 6];
      this.gaps.push((e0[0] + e1[0]) / 2 / T, (e0[1] + e1[1]) / 2 / T, Math.atan2(e1[1] - e0[1], e1[0] - e0[0]));
    }
    bevel(c, cx, cy, T * 0.95, Math.max(1, T * 0.024), "rgba(206,230,255,0.34)", "rgba(0,4,12,0.34)");
    if (R() < 0.7) for (const [bx, by] of corners(cx, cy, T * 0.8)) this.bolt(c, bx, by, T * 0.02);
    c.strokeStyle = rgba(PLATE_EDGE, 0.85); c.lineWidth = Math.max(1, T * 0.03); c.beginPath(); hexTo(c, cx, cy, T); c.stroke();
    c.strokeStyle = css(hex(TEAL), 0.05 + 0.16 * smooth(0.6, 1, a)); c.lineWidth = Math.max(0.75, T * 0.01); c.stroke();
  }

  // ------------------------------------------------------------ the high floors

  /** Where a circuit trace crosses the edge of hex (x, y) toward d, along that edge in T; null if none. Both hexes find the same point. */
  private edgeTrace(x: number, y: number, d: number, p: number): number | null {
    const nx = stepX(x, y, d), ny = stepY(y, d);
    if (this.at(nx, ny) === VOID) return null;
    const own = y < ny || (y === ny && x < nx), kx = own ? x : nx, ky = own ? y : ny, kd = own ? d : (d + 3) % 6;
    if (this.h(kx * 6 + kd, ky, 77) >= p) return null;
    const o = (this.h(kx * 6 + kd, ky, 78) - 0.5) * 0.34;
    return own ? o : -o;
  }

  /**
   * The Crystal Sanctum: the old signs are cut in the floor as they always were, but lines run out of them
   * now, from slab to slab, the way a circuit runs. Each line crosses a joint where the next slab picks it up.
   */
  private traces(c: C, cx: number, cy: number, T: number, x: number, y: number) {
    const k = this.sanct, ends: { px: number; py: number; bx: number; by: number }[] = [];
    for (let d = 0; d < 6; d++) {
      const o = this.edgeTrace(x, y, d, 0.27 * k); if (o === null) continue;
      const px = cx + VX[d] * T * 0.5 - VY[d] * o * T, py = cy + VY[d] * T * 0.5 + VX[d] * o * T, l = 0.1 + this.h(x * 6 + d, y, 79) * 0.12;
      ends.push({ px, py, bx: px - VX[d] * T * l, by: py - VY[d] * T * l });
    }
    if (!ends.length) return;
    const R = this.rnd(x, y, 81), nx = cx + (R() - 0.5) * T * 0.16, ny = cy + (R() - 0.5) * T * 0.16, glyph = ends.length > 1 && R() < 0.45, g = Math.floor(R() * 6);
    const path = (e: (typeof ends)[0], o: number) => { c.moveTo(e.px + o, e.py + o); c.lineTo(e.bx + o, e.by + o); c.lineTo(nx + o, ny + o); };
    const lw = Math.max(1, T * 0.02);
    c.lineCap = "round"; c.lineJoin = "round";
    // cut into the stone: the light side of the groove, the groove, then what fills it
    c.strokeStyle = "rgba(255,252,240,0.4)"; c.lineWidth = lw * 2.2; c.beginPath(); for (const e of ends) path(e, lw * 0.7); c.stroke();
    c.strokeStyle = "rgba(34,28,44,0.55)"; c.lineWidth = lw * 2.2; c.beginPath(); for (const e of ends) path(e, 0); c.stroke();
    c.strokeStyle = "rgba(222,178,86,0.9)"; c.lineWidth = lw * 1.2; c.beginPath(); for (const e of ends) path(e, 0); c.stroke();
    c.strokeStyle = css(this.glow, 0.7); c.lineWidth = lw * 0.5; c.beginPath(); for (const e of ends) path(e, 0); c.stroke();
    for (const e of ends) {
      // a pad where the line meets the joint
      c.fillStyle = "rgba(34,28,44,0.6)"; c.beginPath(); c.arc(e.px, e.py, lw * 1.6, 0, TAU); c.fill();
      c.fillStyle = "#e9c468"; c.beginPath(); c.arc(e.px, e.py, lw * 0.9, 0, TAU); c.fill();
      if (R() < 0.45) this.feats.push({ k: "pulse", x: cx / T, y: cy / T, w: 0, h: 0, ph: R(), pts: [nx, ny, e.bx, e.by, e.px, e.py].map((q) => q / T) });
    }
    if (glyph) {
      // one of the old signs, and the lines run out of it
      const u = T * 0.11;
      c.fillStyle = "rgba(210,204,196,0.95)"; c.beginPath(); c.arc(nx, ny, u * 1.5, 0, TAU); c.fill();
      c.strokeStyle = "rgba(255,252,240,0.5)"; c.lineWidth = Math.max(1, T * 0.028); c.beginPath(); sign(c, g, nx + lw * 0.6, ny + lw * 0.6, u); c.stroke();
      c.strokeStyle = "rgba(40,30,50,0.6)"; c.beginPath(); sign(c, g, nx, ny, u); c.stroke();
      c.strokeStyle = "rgba(226,182,88,0.95)"; c.lineWidth = Math.max(1, T * 0.016); c.beginPath(); sign(c, g, nx, ny, u); c.stroke();
      this.feats.push({ k: "inlay", x: nx / T, y: ny / T, w: u / T, h: 1, ph: R(), g });
    } else {
      c.fillStyle = "rgba(34,28,44,0.65)"; c.beginPath(); c.arc(nx, ny, lw * (ends.length > 1 ? 2.2 : 2.6), 0, TAU); c.fill();
      c.strokeStyle = "#e9c468"; c.lineWidth = lw * 0.9; c.beginPath(); c.arc(nx, ny, lw * (ends.length > 1 ? 1.2 : 1.6), 0, TAU); c.stroke();
    }
  }

  /** The Hall of the Sleepers: frost in the joints, and a breath of rime across the slab. */
  private rime(c: C, cx: number, cy: number, T: number, x: number, y: number) {
    const R = this.rnd(x, y, 83), k = this.sleep, p = corners(cx, cy, T * 0.97);
    for (let i = 0; i < 6; i++) {
      if (R() > 0.55) continue;
      const a = p[i], b = p[(i + 1) % 6];
      for (let j = 0; j < 26; j++) {
        const t = R(), q = R() * R() * T * 0.07, nx = (cx - (a[0] + b[0]) / 2) / (T * 0.5), ny = (cy - (a[1] + b[1]) / 2) / (T * 0.5);
        c.fillStyle = `rgba(236,246,255,${(0.25 + R() * 0.4) * k})`; c.beginPath(); c.arc(a[0] + (b[0] - a[0]) * t + nx * q, a[1] + (b[1] - a[1]) * t + ny * q, Math.max(0.5, T * (0.003 + R() * 0.006)), 0, TAU); c.fill();
      }
    }
    // a fern of frost from one corner
    if (R() < 0.4) {
      const s = p[Math.floor(R() * 6)], dir = Math.atan2(cy - s[1], cx - s[0]) + (R() - 0.5) * 0.6;
      c.strokeStyle = `rgba(232,244,255,${0.42 * k})`; c.lineWidth = Math.max(0.6, T * 0.007); c.lineCap = "round"; c.beginPath();
      const fern = (x0: number, y0: number, a: number, l: number, n: number) => {
        let qx = x0, qy = y0;
        for (let i = 0; i < n; i++) {
          const nx = qx + Math.cos(a) * l, ny = qy + Math.sin(a) * l; c.moveTo(qx, qy); c.lineTo(nx, ny);
          for (const sd of [-1, 1]) { c.moveTo(nx, ny); c.lineTo(nx + Math.cos(a + sd * 0.9) * l * 0.6, ny + Math.sin(a + sd * 0.9) * l * 0.6); }
          qx = nx; qy = ny; a += (R() - 0.5) * 0.4; l *= 0.85;
        }
      };
      fern(s[0], s[1], dir, T * 0.06, 5); c.stroke();
    }
  }

  /**
   * The Shadow Engine: the floor is a veneer of stone over something that breathes. A piece of the slab has
   * fallen through, and in the hole a wheel turns slowly in a light that comes and goes; cracks run out from it.
   */
  private veneer(c: C, cx: number, cy: number, T: number, x: number, y: number, R: () => number) {
    this.flag(c, cx, cy, T, R);
    const M = this.rnd(x, y, 85), a = M() * TAU, d = T * (0.08 + M() * 0.12), hx = cx + Math.cos(a) * d, hy = cy + Math.sin(a) * d, r = T * (0.36 + M() * 0.05);
    const hole: [number, number][] = [];
    for (let i = 0; i < 11; i++) { const b = (i / 11) * TAU, q = r * (0.72 + M() * 0.42); hole.push([hx + Math.cos(b) * q, hy + Math.sin(b) * q * 0.9]); }
    // cracks first, running out from the hole across the slab
    const cracks: number[][] = [];
    for (let k = 0; k < 3; k++) {
      const s = hole[Math.floor(M() * hole.length)], pts = [s[0], s[1]]; let dir = Math.atan2(s[1] - hy, s[0] - hx), qx = s[0], qy = s[1];
      for (let j = 0; j < 4; j++) { dir += (M() - 0.5) * 0.9; const l = T * (0.06 + M() * 0.07); qx += Math.cos(dir) * l; qy += Math.sin(dir) * l; pts.push(qx, qy); }
      c.lineCap = c.lineJoin = "round"; c.strokeStyle = "rgba(255,244,226,0.25)"; c.lineWidth = Math.max(1, T * 0.016); c.beginPath(); for (let i = 0; i < pts.length; i += 2) c[i ? "lineTo" : "moveTo"](pts[i] + T * 0.008, pts[i + 1] + T * 0.008); c.stroke();
      c.strokeStyle = "rgba(20,12,6,0.7)"; c.lineWidth = Math.max(1, T * 0.014); c.beginPath(); for (let i = 0; i < pts.length; i += 2) c[i ? "lineTo" : "moveTo"](pts[i], pts[i + 1]); c.stroke();
      cracks.push(pts.map((v) => v / T));
    }
    // the hole: dark and deep, the broken edge of the slab catching the light on its far side
    // the hole: you see down past the slab's broken edge (its thickness, on the far side) to what is under it
    const dz = T * 0.09, under = hole.map(([u, v]) => [u, v + dz] as [number, number]);
    c.save(); c.beginPath(); poly(c, hole); c.clip();
    const wall = c.createLinearGradient(0, hy - r, 0, hy + r); wall.addColorStop(0, css(mixc(this.pal.floorB, "#000000", 0.25))); wall.addColorStop(1, css(mixc(this.pal.floorB, "#000000", 0.55)));
    c.fillStyle = wall; c.fillRect(hx - r * 2, hy - r * 2, r * 4, r * 4);
    c.fillStyle = "#0c2a2e"; c.beginPath(); poly(c, under); c.fill();
    c.restore();
    c.strokeStyle = "rgba(255,246,228,0.5)"; c.lineWidth = Math.max(1, T * 0.012); c.beginPath(); poly(c, hole.slice(4, 11), false); c.stroke();
    c.strokeStyle = "rgba(20,12,6,0.85)"; c.lineWidth = Math.max(1, T * 0.014); c.beginPath(); poly(c, hole); c.stroke();
    const clip = hole.map(([u, v]) => [u, Math.max(v, v + dz * 0)] as [number, number]);
    this.feats.push({ k: "gear", x: hx / T, y: (hy + dz * 0.8) / T, w: (r * 0.62) / T, h: dz / T, ph: R(), g: M() < 0.5 ? 1 : -1, pts: clip.flatMap(([u, v]) => [u / T, v / T]) });
    for (const pts of cracks) this.feats.push({ k: "ember", x: cx / T, y: cy / T, w: 0, h: 1, ph: R(), pts });
  }

  /** The bridge and the ship: a star chart let into a deck plate, or a window in the floor onto the stars. */
  private chart(c: C, cx: number, cy: number, T: number, x: number, y: number) {
    const R = this.rnd(x, y, 87), pick = R();
    if (pick < 0.07 * this.ship) {
      // a window: under the deck there is only night
      const g = c.createRadialGradient(cx - T * 0.1, cy - T * 0.12, 0, cx, cy, T * 0.6); g.addColorStop(0, "#14203a"); g.addColorStop(1, "#03050c");
      c.fillStyle = g; c.beginPath(); hexTo(c, cx, cy, T * 0.78); c.fill();
      c.save(); c.beginPath(); hexTo(c, cx, cy, T * 0.78); c.clip();
      c.fillStyle = "rgba(210,235,255,0.07)"; c.beginPath(); c.moveTo(cx - T * 0.4, cy - T * 0.4); c.lineTo(cx - T * 0.05, cy - T * 0.4); c.lineTo(cx - T * 0.45, cy + T * 0.2); c.fill();
      c.restore();
      // a heavy frame, bolted: glass, not a hole
      c.strokeStyle = "#0b0f17"; c.lineWidth = T * 0.09; c.beginPath(); hexTo(c, cx, cy, T * 0.84); c.stroke();
      c.strokeStyle = "#5d6c84"; c.lineWidth = T * 0.05; c.stroke(); bevel(c, cx, cy, T * 0.84, Math.max(1, T * 0.014), "rgba(220,236,255,0.55)", "rgba(0,0,0,0.5)");
      for (const [bx, by] of corners(cx, cy, T * 0.84)) this.bolt(c, bx, by, T * 0.018);
      c.strokeStyle = css(hex(TEAL), 0.55); c.lineWidth = Math.max(1, T * 0.012); c.beginPath(); hexTo(c, cx, cy, T * 0.76); c.stroke();
      this.feats.push({ k: "window", x: cx / T, y: cy / T, w: 0.37, h: 0, ph: R() });
    } else if (pick < 0.07 * this.ship + 0.24 * (this.bridge + this.ship * 0.4)) {
      // a chart: rings and a few stars joined, the way the builders drew them
      const gold = "rgba(242,214,140,", r = T * 0.3;
      c.strokeStyle = gold + "0.32)"; c.lineWidth = Math.max(0.75, T * 0.008); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.moveTo(cx + r * 0.62, cy); c.arc(cx, cy, r * 0.62, 0, TAU); c.stroke();
      c.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.lineTo(cx + Math.cos(a) * r * 1.08, cy + Math.sin(a) * r * 1.08); } c.stroke();
      const n = 3 + Math.floor(R() * 3), st: [number, number][] = [];
      for (let i = 0; i < n; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r * 0.9; st.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d]); }
      c.strokeStyle = gold + "0.5)"; c.lineWidth = Math.max(0.75, T * 0.009); c.beginPath(); st.forEach(([a, b], i) => c[i ? "lineTo" : "moveTo"](a, b)); c.stroke();
      for (const [a, b] of st) { c.fillStyle = gold + "0.9)"; c.beginPath(); c.arc(a, b, Math.max(1, T * 0.012), 0, TAU); c.fill(); this.feats.push({ k: "star", x: a / T, y: b / T, w: 0.02 + R() * 0.015, h: 0.8, ph: R(), g: 0 }); }
      // the hand of the chart
      const a = R() * TAU; c.strokeStyle = css(hex(TEAL), 0.5); c.lineWidth = Math.max(1, T * 0.012); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05); c.stroke();
    }
  }

  /** A cluster of quartz grown out of the top of a wall: the Sanctum's pillars. */
  private quartz(c: C, cx: number, cy: number, T: number, R: () => number) {
    const n = 3 + Math.floor(R() * 3), bx = cx + (R() - 0.5) * T * 0.15, by = cy + T * 0.2;
    const ps = Array.from({ length: n }, (_, i) => ({ a: -Math.PI / 2 + (i - (n - 1) / 2) * 0.42 + (R() - 0.5) * 0.25, l: T * (i === Math.floor(n / 2) ? 0.5 : 0.24 + R() * 0.16), w: T * (0.06 + R() * 0.04), o: (i - (n - 1) / 2) * T * 0.07 }));
    ps.sort((p, q) => q.l - p.l);
    // a shadow on the stone, long, to the lower right
    c.fillStyle = "rgba(10,6,16,0.35)"; c.beginPath(); c.ellipse(bx + T * 0.1, by + T * 0.04, T * 0.26, T * 0.07, 0.2, 0, TAU); c.fill();
    for (const p of ps) {
      const ux = Math.cos(p.a), uy = Math.sin(p.a), vx = -uy, vy = ux, x0 = bx + p.o, y0 = by, sh = p.l * 0.78;
      const A: [number, number] = [x0 - vx * p.w, y0 - vy * p.w], B: [number, number] = [x0 + vx * p.w, y0 + vy * p.w];
      const C2: [number, number] = [B[0] + ux * sh, B[1] + uy * sh], D2: [number, number] = [A[0] + ux * sh, A[1] + uy * sh], tip: [number, number] = [x0 + ux * p.l, y0 + uy * p.l], mid: [number, number] = [x0 + ux * sh, y0 + uy * sh];
      c.lineJoin = "round"; c.strokeStyle = "rgba(20,14,30,0.8)"; c.lineWidth = Math.max(1, T * 0.014);
      c.fillStyle = "rgba(240,236,252,0.93)"; c.beginPath(); poly(c, [A, [x0, y0], mid, tip, D2]); c.fill();
      c.fillStyle = "rgba(160,150,190,0.92)"; c.beginPath(); poly(c, [[x0, y0], B, C2, tip, mid]); c.fill();
      c.beginPath(); poly(c, [A, B, C2, tip, D2]); c.stroke();
      c.strokeStyle = "rgba(255,255,255,0.75)"; c.lineWidth = Math.max(0.75, T * 0.008); c.beginPath(); c.moveTo(x0, y0); c.lineTo(mid[0], mid[1]); c.lineTo(tip[0], tip[1]); c.stroke();
      // light caught inside it
      const g = c.createLinearGradient(x0, y0, tip[0], tip[1]); g.addColorStop(0, css(this.glow, 0.45)); g.addColorStop(1, css(this.glow, 0));
      c.fillStyle = g; c.beginPath(); poly(c, [A, B, C2, tip, D2]); c.fill();
    }
    const top = ps[0], tx = bx + top.o + Math.cos(top.a) * top.l, ty = by + Math.sin(top.a) * top.l;
    this.feats.push({ k: "star", x: tx / T, y: ty / T, w: 0.05, h: 1, ph: R(), g: 2 });
  }

  /** The Engine: a block split open along a seam, and the warm light of the machine in it. */
  private seam(c: C, cx: number, cy: number, T: number, R: () => number) {
    const a = R() * TAU, pts: number[] = [];
    let qx = cx + Math.cos(a) * T * 0.42, qy = cy + Math.sin(a) * T * 0.42, d = a + Math.PI;
    for (let k = 0; k < 6; k++) { pts.push(qx, qy); d += (R() - 0.5) * 1.1; const l = T * (0.1 + R() * 0.08); qx += Math.cos(d) * l; qy += Math.sin(d) * l; }
    const line = () => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c[i ? "lineTo" : "moveTo"](pts[i], pts[i + 1]); };
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = "rgba(255,240,220,0.2)"; c.lineWidth = T * 0.05; c.save(); c.translate(-T * 0.012, -T * 0.012); line(); c.stroke(); c.restore();
    c.strokeStyle = "#0a0604"; c.lineWidth = T * 0.045; line(); c.stroke();
    this.feats.push({ k: "ember", x: cx / T, y: cy / T, w: 0.35, h: 1, ph: R(), pts: pts.map((q) => q / T) });
  }

  /** The Hall of the Sleepers: a coffin let into the top of the wall, its lid painted as the old painters did, cold now. */
  private coffin(c: C, cx: number, cy: number, T: number, R: () => number) {
    const s = R() < 0.5 ? 1 : -1, w = T * 0.36, h = T * 0.13, y = cy - T * 0.14, x = cx;
    const body = (k: number) => {
      c.beginPath(); c.moveTo(x - s * w, y);
      c.bezierCurveTo(x - s * w, y - h * 1.15 * k, x - s * w * 0.55, y - h * 1.2 * k, x - s * w * 0.4, y - h * 0.8 * k);
      c.quadraticCurveTo(x + s * w * 0.3, y - h * 0.95 * k, x + s * w, y - h * 0.5 * k); c.lineTo(x + s * w, y + h * 0.5 * k);
      c.quadraticCurveTo(x + s * w * 0.3, y + h * 0.95 * k, x - s * w * 0.4, y + h * 0.8 * k);
      c.bezierCurveTo(x - s * w * 0.55, y + h * 1.2 * k, x - s * w, y + h * 1.15 * k, x - s * w, y); c.closePath();
    };
    // the niche it lies in, then the lid
    c.save(); c.translate(x, y); c.scale(1.07, 1.18); c.translate(-x, -y); body(1); c.fillStyle = "#0a0f16"; c.fill(); c.restore();
    body(1); const g = c.createLinearGradient(x, y - h, x, y + h); g.addColorStop(0, "#c9c3a8"); g.addColorStop(0.5, "#9a9a8c"); g.addColorStop(1, "#5d6466"); c.fillStyle = g; c.fill();
    c.save(); body(1); c.clip();
    // the headcloth in blue and gold, the collar, the bands down the legs
    c.fillStyle = "rgba(42,79,130,0.85)"; for (let i = 0; i < 6; i++) c.fillRect(Math.min(x - s * w, x - s * w * 0.3), y - h * 1.2 + i * h * 0.45, w * 0.7, h * 0.2);
    c.fillStyle = "rgba(214,176,92,0.9)"; c.beginPath(); c.ellipse(x - s * w * 0.62, y, h * 0.55, h * 0.7, 0, 0, TAU); c.fill();
    c.fillStyle = "#b9a684"; c.beginPath(); c.ellipse(x - s * w * 0.62, y, h * 0.4, h * 0.52, 0, 0, TAU); c.fill();
    c.strokeStyle = "rgba(214,176,92,0.8)"; c.lineWidth = Math.max(1, T * 0.012); c.beginPath(); c.arc(x - s * w * 0.62, y, h * 0.95, -Math.PI / 2, Math.PI / 2, s < 0); c.stroke();
    c.strokeStyle = "rgba(42,79,130,0.7)"; c.beginPath(); for (let i = 0; i < 4; i++) { const q = x + s * w * (0.05 + i * 0.22); c.moveTo(q, y - h); c.lineTo(q, y + h); } c.stroke();
    // frost on it
    for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(236,246,255,${0.2 + R() * 0.35})`; c.beginPath(); c.arc(x + (R() - 0.5) * w * 2, y + (R() - 0.5) * h * 2, Math.max(0.5, T * 0.005), 0, TAU); c.fill(); }
    c.restore();
    c.strokeStyle = "rgba(20,28,36,0.9)"; c.lineWidth = Math.max(1, T * 0.012); body(1); c.stroke();
    c.strokeStyle = "rgba(240,248,255,0.4)"; c.lineWidth = Math.max(0.75, T * 0.008); c.beginPath(); c.moveTo(x - s * w * 0.4, y - h * 0.8); c.quadraticCurveTo(x + s * w * 0.3, y - h * 0.95, x + s * w, y - h * 0.5); c.stroke();
    // the fibre in the wrappings carries a light, and the face is not quite asleep
    this.feats.push({ k: "pod", x: (x - w) / T, y: (y - h) / T, w: (2 * w) / T, h: (2 * h) / T, ph: R(), g: s < 0 ? 2 : 0 });
  }

  /** A pod set into a wall face, with one of the crew in it; one is empty, and the wrong shape. */
  private pod(c: C, W: number, H: number, T: number, R: () => number, empty: boolean) {
    const pw = W * 0.86, ph = H * 0.52, px = (W - pw) / 2, py = H * 0.22;
    c.fillStyle = "#04070c"; c.beginPath(); c.roundRect(px - T * 0.012, py - T * 0.012, pw + T * 0.024, ph + T * 0.024, ph / 2); c.fill();
    const g = c.createLinearGradient(0, py, 0, py + ph); g.addColorStop(0, "#1d3644"); g.addColorStop(1, "#0a141c");
    c.fillStyle = g; c.beginPath(); c.roundRect(px, py, pw, ph, ph / 2); c.fill();
    c.save(); c.beginPath(); c.roundRect(px, py, pw, ph, ph / 2); c.clip();
    const my = py + ph / 2;
    if (!empty) {
      // lying down, head to the left, wrapped in something that is not linen
      c.fillStyle = "rgba(170,196,204,0.75)"; c.beginPath(); c.ellipse(px + pw * 0.16, my, ph * 0.26, ph * 0.3, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(px + pw * 0.24, my - ph * 0.3); c.quadraticCurveTo(px + pw * 0.55, my - ph * 0.38, px + pw * 0.9, my - ph * 0.12); c.lineTo(px + pw * 0.9, my + ph * 0.12); c.quadraticCurveTo(px + pw * 0.55, my + ph * 0.38, px + pw * 0.24, my + ph * 0.3); c.fill();
      c.strokeStyle = "rgba(40,70,86,0.6)"; c.lineWidth = Math.max(0.6, T * 0.006); c.beginPath(); for (let i = 0; i < 6; i++) { const q = px + pw * (0.3 + i * 0.1); c.moveTo(q, my - ph * 0.3); c.lineTo(q + pw * 0.05, my + ph * 0.3); } c.stroke();
    } else {
      // the shape it held: too long, and in three parts
      c.strokeStyle = "rgba(120,230,220,0.45)"; c.lineWidth = Math.max(0.75, T * 0.008); c.beginPath();
      for (const [q, r] of [[0.16, 0.3], [0.42, 0.24], [0.7, 0.3]] as const) c.ellipse(px + pw * q, my, pw * 0.12, ph * r, 0, 0, TAU);
      c.stroke();
    }
    c.fillStyle = "rgba(255,255,255,0.12)"; c.fillRect(px, py + ph * 0.1, pw, ph * 0.12);
    c.restore();
    c.strokeStyle = "rgba(160,200,230,0.4)"; c.lineWidth = Math.max(1, T * 0.01); c.beginPath(); c.roundRect(px, py, pw, ph, ph / 2); c.stroke();
    this.feats.push({ k: "pod", x: px / T, y: py / T, w: pw / T, h: ph / T, ph: R(), g: empty ? 1 : 0 });
  }

  private bolt(c: C, x: number, y: number, r: number) {
    c.fillStyle = "rgba(0,0,0,0.45)"; c.beginPath(); c.arc(x + r * 0.25, y + r * 0.3, r * 1.15, 0, TAU); c.fill();
    c.fillStyle = "#56647a"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = "rgba(220,235,255,0.55)"; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.35, r * 0.4, 0, TAU); c.fill();
  }

  // ------------------------------------------------------------ the top of a wall

  /** `lip`: there is floor below it. `open`: which of the six ways lead to floor (a wall with none is deep in the mass, and darker). */
  wallTop(c: C, px: number, py: number, T: number, x: number, y: number, lip: boolean, open?: boolean[]) {
    const { pal } = this, cx = px + T / 2, cy = py + T * HALF, R = this.rnd(x, y, 11);
    const deep = open ? !open.some(Boolean) : false, n0 = this.feats.length;
    this.tops.push([cx / T, cy / T]);
    c.save(); c.beginPath(); hexTo(c, cx, cy, T + 0.9); c.clip();
    const m = R();
    c.fillStyle = m < this.metal ? PLATE_EDGE : pal.mortar; c.fillRect(px - 1, py - 1, T + 2, T * 1.16 + 2);
    if (m < this.metal) this.plate(c, cx, cy, T, R, deep);
    else {
      const broken = this.metal > 0.02 && m < this.metal + 0.16;
      if (broken) {
        this.plate(c, cx, cy, T, this.rnd(x, y, 12), true);
        // the stone that is left on the metal, with a side gone
        const d = Math.floor(R() * 6) * (Math.PI / 3) + 0.3, vx = Math.cos(d), vy = Math.sin(d), q = 0.02 + R() * 0.2, far = T * 1.2;
        const e = (t: number, o: number): [number, number] => [cx + vx * (q + o) * T - vy * t * T, cy + vy * (q + o) * T + vx * t * T];
        const edge = [e(-0.7, 0), e(-0.35, 0.07), e(-0.12, -0.04), e(0.12, 0.05), e(0.34, -0.03), e(0.7, 0.04)];
        c.beginPath(); poly(c, [...edge, [edge[5][0] - vx * far, edge[5][1] - vy * far], [edge[0][0] - vx * far, edge[0][1] - vy * far]]);
        c.save(); c.shadowColor = "rgba(0,0,0,0.7)"; c.shadowBlur = T * 0.08; c.shadowOffsetX = c.shadowOffsetY = T * 0.02; c.fillStyle = pal.mortar; c.fill(); c.restore();
        c.clip();
      }
      this.block(c, cx, cy, T, R, broken || deep);
      if (!broken && this.sanct > 0) { const Q = this.rnd(x, y, 13); if (Q() < 0.3 * this.sanct) this.quartz(c, cx, cy, T, Q); }
      if (!broken && this.engine > 0) { const Q = this.rnd(x, y, 14); if (Q() < 0.45 * this.engine) this.seam(c, cx, cy, T, Q); }
    }
    if (this.sleep > 0 && !deep) { const Q = this.rnd(x, y, 15); if (Q() < (this.rim(x, y) ? 0.3 : 0.08) * this.sleep) this.coffin(c, cx, cy, T, Q); }
    // the tops are kept a good step darker than any floor, so that a wall is never taken for somewhere to walk
    c.fillStyle = m < this.metal ? `rgba(2,5,12,${deep ? 0.56 : 0.46})` : `rgba(14,8,2,${deep ? 0.48 : 0.34})`; c.fillRect(px - 1, py - 1, T + 2, T * 1.16 + 2);
    if (open) this.lips(c, cx, cy, T, open);
    c.restore();
    for (const f of this.feats.splice(n0)) { f.top = true; if (!lip || f.y < cy / T + 0.02) this.feats.push(f); }
  }

  /** One stone of the room's outer wall centred on (cx, cy), as the rim's own are painted, with nothing on it that
   *  moves: for the rows of carved stones under the room, so that they are the same wall. */
  rimStone(c: C, cx: number, cy: number, T: number, x: number, y: number) {
    const n0 = this.feats.length, t0 = this.tops.length;
    this.wallTop(c, cx - T / 2, cy - T * HALF, T, x, y, false, [false, false, false, false, false, false]);
    this.feats.length = n0; this.tops.length = t0;
  }

  /** A light rim where the top of a wall ends above a floor. */
  private lips(c: C, cx: number, cy: number, T: number, open: boolean[]) {
    const p = corners(cx, cy, T * 0.985), metal = this.metal > 0.5;
    c.lineCap = "butt"; c.lineWidth = Math.max(2, T * 0.06);
    for (const d of [0, 3, 4, 5]) if (open[d]) {
      const a = p[(d + 1) % 6], b = p[(d + 2) % 6];
      c.strokeStyle = metal ? `rgba(170,205,250,${d === 0 ? 0.45 : 0.75})` : `rgba(255,228,170,${d === 0 ? 0.45 : 0.75})`;
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
    }
  }

  /** One dressed block of the wall, seen from above. */
  private block(c: C, cx: number, cy: number, T: number, R: () => number, plain: boolean) {
    const { pal } = this, v = R(), tone = mixc(pal.wall, pal.wallLight, v < 0.22 ? 0.95 : v * 0.6), night = near(this.alien, 0.4, 0.1);
    const x0 = cx - T / 2, y0 = cy - T * HALF, H = T * HALF * 2;
    c.fillStyle = css(tone); c.beginPath(); hexTo(c, cx, cy, T * 0.965); c.fill();
    c.save(); c.beginPath(); hexTo(c, cx, cy, T * 0.965); c.clip();
    const g = c.createLinearGradient(x0, y0, x0 + T * 0.6, y0 + H); g.addColorStop(0, "rgba(255,232,184,0.17)"); g.addColorStop(0.5, "rgba(255,232,184,0)"); g.addColorStop(1, "rgba(0,0,0,0.24)");
    c.fillStyle = g; c.fillRect(x0, y0, T, H);
    for (let k = 0; k < 3; k++) {
      const bx = x0 + R() * T, by = y0 + R() * H, r = T * (0.15 + R() * 0.25), q = c.createRadialGradient(bx, by, 0, bx, by, r), lit = R() < 0.5;
      q.addColorStop(0, lit ? "rgba(255,232,184,0.09)" : "rgba(0,0,0,0.13)"); q.addColorStop(1, lit ? "rgba(255,232,184,0)" : "rgba(0,0,0,0)"); c.fillStyle = q; c.fillRect(x0, y0, T, H);
    }
    // chisel marks, all struck from one side
    c.lineCap = "round"; const ca = 0.5 + R() * 0.5;
    for (let k = 0; k < 16; k++) {
      const qx = x0 + R() * T, qy = y0 + R() * H, l = T * (0.02 + R() * 0.045); c.strokeStyle = R() < 0.45 ? "rgba(255,232,184,0.12)" : "rgba(0,0,0,0.2)"; c.lineWidth = Math.max(0.75, T * 0.01);
      c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + Math.cos(ca) * l, qy + Math.sin(ca) * l); c.stroke();
    }
    const joint = !plain && R() < 0.24, e = Math.max(1, T * 0.022);
    if (joint) {
      const p = corners(cx, cy, T), k = Math.floor(R() * 3), a = p[k], b = p[k + 3];
      for (const [o, s, w] of [[e * 0.9, "rgba(255,232,184,0.22)", e * 0.8], [0, pal.mortar, e * 1.4]] as const) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(a[0] + o, a[1] + o); c.lineTo(b[0] + o, b[1] + o); c.stroke(); }
    }
    c.restore();
    bevel(c, cx, cy, T * 0.94, T * 0.03, "rgba(255,234,190,0.27)", "rgba(0,0,0,0.36)");
    if (plain) return;
    if (night > 0.2 && !joint && R() < 0.75) {
      // the Barque of Ra: the stones are a night sky, blue paint and gold stars
      c.fillStyle = `rgba(24,42,84,${0.62 * night})`; c.beginPath(); hexTo(c, cx, cy, T * 0.8); c.fill();
      c.strokeStyle = `rgba(233,196,104,${0.45 * night})`; c.lineWidth = Math.max(1, T * 0.012); c.stroke();
      for (let k = 0; k < 4; k++) { const a = R() * TAU, r = Math.sqrt(R()) * T * 0.3; this.feats.push({ k: "star", x: (cx + Math.cos(a) * r) / T, y: (cy + Math.sin(a) * r) / T, w: 0.018 + R() * 0.022, h: night, ph: R(), g: 0 }); }
      return;
    }
    if (!joint && R() < 0.12) {
      // a cartouche, filled with light
      const cw = T * 0.6, ch = T * 0.23, qx = cx - cw / 2, qy = cy - ch / 2 - T * 0.1;
      c.fillStyle = "rgba(0,0,0,0.36)"; c.beginPath(); c.roundRect(qx, qy, cw, ch, ch / 2); c.fill();
      c.strokeStyle = "rgba(255,235,190,0.2)"; c.lineWidth = Math.max(1, T * 0.012); c.beginPath(); c.roundRect(qx + e * 0.5, qy + e * 0.7, cw, ch, ch / 2); c.stroke();
      c.strokeStyle = css(this.glow, 0.2 * (1 + this.loud)); c.lineWidth = Math.max(1, T * 0.016); c.beginPath(); c.roundRect(qx, qy, cw, ch, ch / 2); c.stroke();
      c.lineCap = c.lineJoin = "round";
      for (let i = 0; i < 3; i++) {
        const k = this.pickSign(R), gx = qx + cw * (0.2 + i * 0.3), gy = qy + ch / 2, u = ch * 0.26;
        c.strokeStyle = css(this.glow, 0.27 * (1 + this.loud)); c.lineWidth = Math.max(1, T * 0.014); c.beginPath(); sign(c, k, gx, gy, u); c.stroke();
        this.feats.push({ k: "inlay", x: gx / T, y: gy / T, w: u / T, h: 1, ph: R(), g: k });
      }
    } else if (R() < 0.18) {
      const p = corners(cx, cy, T * 0.96)[Math.floor(R() * 6)], s = T * (0.06 + R() * 0.07);
      c.fillStyle = pal.mortar; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, r = s * (0.6 + R() * 0.6); c.lineTo(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r); } c.fill();
    }
  }

  /** A plate of the hull. */
  private plate(c: C, cx: number, cy: number, T: number, R: () => number, plain: boolean) {
    const v = R() * 0.5, x0 = cx - T / 2, y0 = cy - T * HALF, a = this.alien, teal = hex(TEAL), w = T * 0.965, B = this.bronze, q = this.loud, HI = hexc(mixc(PLATE_HI, "#6d5a3f", B)), LO = hexc(mixc(PLATE_LO, "#41341f", B));
    const g = c.createLinearGradient(x0, y0, x0 + T * 0.5, y0 + T * 1.15);
    g.addColorStop(0, css(mixc(HI, LO, v))); g.addColorStop(0.5, css(mixc(HI, LO, 0.55 + v * 0.5))); g.addColorStop(1, css(mixc(LO, PLATE_EDGE, 0.2 + v * 0.3)));
    c.fillStyle = g; c.beginPath(); hexTo(c, cx, cy, w); c.fill();
    c.save(); c.beginPath(); hexTo(c, cx, cy, w); c.clip();
    for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(200,225,255,${0.02 + R() * 0.04})`; c.fillRect(x0 + R() * T * 0.4, y0 + R() * T * 1.15, T * (0.3 + R() * 0.5), Math.max(1, T * 0.007)); }
    c.restore();
    // the seam around it leaks a little light
    c.strokeStyle = css(teal, (0.1 + a * 0.2) * q); c.lineWidth = Math.max(1, T * 0.014); c.beginPath(); hexTo(c, cx, cy, T * 0.985); c.stroke();
    bevel(c, cx, cy, T * 0.93, T * 0.026, "rgba(214,216,225,0.3)", "rgba(0,0,0,0.45)");
    if (plain) return;
    const uy = cy - T * 0.09;           // the middle of what is seen above a face
    const pick = R();
    if (pick < 0.13) {
      // a vent: something is breathing behind it
      const vw = T * 0.4, vh = T * 0.24, vx = cx - vw / 2, vy = uy - vh / 2;
      c.fillStyle = "#0a0e15"; c.beginPath(); c.roundRect(vx, vy, vw, vh, T * 0.03); c.fill();
      c.fillStyle = "rgba(140,170,210,0.35)"; for (let i = 1; i < 5; i++) c.fillRect(vx + T * 0.012, vy + (vh * i) / 5 - T * 0.008, vw - T * 0.024, Math.max(1, T * 0.016));
      this.feats.push({ k: "vent", x: vx / T, y: vy / T, w: vw / T, h: vh / T, ph: R() });
    } else if (pick < 0.27) {
      const n = 1 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) {
        const lx = cx + (i - (n - 1) / 2) * T * 0.13; c.fillStyle = "#0a0e15"; c.beginPath(); c.arc(lx, uy, T * 0.032, 0, TAU); c.fill();
        this.feats.push({ k: "led", x: lx / T, y: uy / T, w: 0.022, h: 0, ph: R(), g: R() < 0.2 ? 1 : 0 });
      }
      c.fillStyle = "rgba(200,225,255,0.18)"; for (let i = 0; i < 3; i++) c.fillRect(cx - T * 0.14, uy + T * (0.09 + i * 0.045), T * (0.1 + R() * 0.18), Math.max(1, T * 0.012));
    } else if (pick < 0.5) {
      // a conduit from side to side, and something travelling along it
      const d0 = Math.floor(R() * 6), d1 = (d0 + 2 + Math.floor(R() * 3)) % 6, at = (d: number) => [cx + Math.cos((d * Math.PI) / 3) * T * 0.5, cy + Math.sin((d * Math.PI) / 3) * T * 0.5];
      const pts = [...at(d0), cx, uy, ...at(d1)];
      const line = () => { c.beginPath(); for (let i = 0; i < 6; i += 2) c[i ? "lineTo" : "moveTo"](pts[i], pts[i + 1]); c.stroke(); };
      c.lineJoin = "round"; c.strokeStyle = "#0a0e15"; c.lineWidth = Math.max(2, T * 0.07); line();
      c.strokeStyle = css(mixc("#3a475c", "#6b5638", B)); c.lineWidth = T * 0.045; line(); c.strokeStyle = css(teal, 0.4 * q); c.lineWidth = Math.max(1, T * 0.014); line();
      c.fillStyle = css(mixc("#1a2230", "#2c2214", B)); c.beginPath(); hexTo(c, cx, uy, T * 0.15); c.fill(); c.strokeStyle = css(teal, 0.5 * q); c.lineWidth = Math.max(1, T * 0.012); c.stroke();
      this.feats.push({ k: "pulse", x: cx / T, y: uy / T, w: 0, h: 0, ph: R(), pts: pts.map((p) => p / T) });
    } else if (pick < 0.62) {
      const k = 6 + Math.floor(R() * 4);
      c.lineCap = "round"; c.strokeStyle = css(teal, 0.45 * q); c.lineWidth = Math.max(1, T * 0.014); c.beginPath(); sign(c, k, cx, uy, T * 0.1); c.stroke();
      this.feats.push({ k: "inlay", x: cx / T, y: uy / T, w: 0.1, h: 1, ph: R(), g: k });
    } else if (pick < 0.62 + 0.26 * smooth(0.5, 0.85, a)) {
      // a seam that opens like an eye, now and then
      c.strokeStyle = "#070a10"; c.lineWidth = T * 0.03; c.lineCap = "round"; c.beginPath(); c.moveTo(cx - T * 0.27, uy); c.quadraticCurveTo(cx, uy + T * 0.04, cx + T * 0.27, uy); c.stroke();
      this.feats.push({ k: "lid", x: cx / T, y: uy / T, w: 0.27, h: 0, ph: R() });
    } else if (pick < 0.62 + 0.38 * smooth(0.65, 0.95, a)) {
      // a skin over something that breathes
      this.feats.push({ k: "breath", x: cx / T, y: uy / T, w: 0.3, h: 0, ph: R() });
    } else if (a > 0.9 && R() < 0.5) for (let k = 0; k < 5; k++) { const b = R() * TAU, r = Math.sqrt(R()) * T * 0.3; this.feats.push({ k: "star", x: (cx + Math.cos(b) * r) / T, y: (uy + Math.sin(b) * r * 0.8) / T, w: 0.014 + R() * 0.014, h: 1, ph: R(), g: 1 }); }
    if (R() < 0.6) for (const [bx, by] of corners(cx, cy, T * 0.78)) this.bolt(c, bx, by, T * 0.018);
  }

  // ------------------------------------------------------------ the faces of a wall, seen from the room

  /** The two lower faces of a wall. `sides`: 1 the left-hand one (floor to the south-west), 2 the right-hand one, 3 both. */
  face(c: C, px: number, py: number, T: number, x: number, y: number, sides = 3) {
    const cx = px + T / 2, cy = py + T * HALF, hf = T * FACE, q = T * HALF / 2;
    c.save(); c.beginPath(); hexTo(c, cx, cy, T + 0.9); c.clip();
    for (const s of [-1, 1]) {
      if (!(sides & (s < 0 ? 1 : 2))) continue;
      const n0 = this.feats.length, fx = s < 0 ? cx - T / 2 : cx, fy = s < 0 ? cy + q - hf : cy + q * 2 - hf;
      c.save(); c.transform(1, s < 0 ? 0.57735 : -0.57735, 0, 1, fx, fy);
      this.panel(c, T, hf, x, y, s);
      c.restore();
      // what was put on the face in its own flat measure goes to its place in the room
      for (const f of this.feats.slice(n0)) {
        f.side = s; f.y = fy / T + f.y - s * f.x * 0.57735; f.x += fx / T;
        if (f.pts) f.pts = f.pts.map((q, i) => (i % 2 ? fy / T + q - s * f.pts![i - 1] * 0.57735 : q + fx / T));
      }
    }
    // the edge of the roof over each face, the corner between them, the dark foot
    const p = (dx: number, dy: number): [number, number] => [cx + dx * T, cy + dy];
    const top = this.metal > 0.5 ? "rgba(190,216,255,0.6)" : "rgba(255,232,180,0.62)";
    c.lineCap = "round"; c.lineJoin = "round";
    for (const s of [-1, 1]) if (sides & (s < 0 ? 1 : 2)) {
      c.strokeStyle = "rgba(0,0,0,0.5)"; c.lineWidth = T * 0.05; c.beginPath(); poly(c, [p(s * 0.5, q), p(0, q * 2)], false); c.stroke();
      c.strokeStyle = top; c.lineWidth = Math.max(1.2, T * 0.032); c.beginPath(); poly(c, [p(s * 0.5, q - hf), p(0, q * 2 - hf)], false); c.stroke();
    }
    c.strokeStyle = sides === 3 ? "rgba(255,232,180,0.22)" : "rgba(0,0,0,0.4)"; c.lineWidth = Math.max(1, T * 0.02); c.beginPath(); poly(c, [p(0, q * 2 - hf), p(0, q * 2)], false); c.stroke();
    c.restore();
  }

  /** One face, drawn flat: (0,0) to (T/2, H). */
  private panel(c: C, T: number, H: number, x: number, y: number, s: number) {
    const { pal } = this, W = T / 2, R = this.rnd(x * 2 + (s > 0 ? 1 : 0), y, 21), a = this.alien;
    c.beginPath(); c.rect(-1, -1, W + 2, H + 2); c.clip();
    if (this.h(x, y, 23) < this.metal) {
      const g = c.createLinearGradient(0, 0, 0, H); const B = this.bronze; g.addColorStop(0, css(mixc("#55667f", "#7a6546", B))); g.addColorStop(0.2, css(mixc("#37445a", "#4f4029", B))); g.addColorStop(1, css(mixc("#151b26", "#20180d", B)));
      c.fillStyle = g; c.fillRect(-1, -1, W + 2, H + 2);
      if (this.sleep > 0 && this.h(x, y * 2 + (s > 0 ? 1 : 0), 25) < (this.rim(x, y) ? 0.5 : 0.12) * this.sleep) this.pod(c, W, H, T, R, this.h(x, y, 26) < 0.08);
      else if (this.engine > 0 && this.h(x, y * 2 + (s > 0 ? 1 : 0), 24) < 0.6 * this.engine) {
        // a bellows behind a torn skin of plaster: the Engine's lungs
        c.fillStyle = "#07080b"; c.fillRect(W * 0.08, H * 0.12, W * 0.84, H * 0.76);
        this.feats.push({ k: "bellows", x: W * 0.08 / T, y: H * 0.12 / T, w: W * 0.84 / T, h: H * 0.76 / T, ph: R() });
        c.fillStyle = css(mixc(this.pal.wallLight, "#8a7a68", 0.4)); c.beginPath(); c.moveTo(-1, -1); c.lineTo(W + 1, -1); c.lineTo(W + 1, H * 0.16); for (let i = 8; i >= 0; i--) c.lineTo((W * i) / 8, H * (0.1 + 0.1 * R())); c.fill();
        c.beginPath(); c.moveTo(-1, H + 1); c.lineTo(W + 1, H + 1); c.lineTo(W + 1, H * 0.86); for (let i = 8; i >= 0; i--) c.lineTo((W * i) / 8, H * (0.82 + 0.1 * R())); c.fill();
      }
      else if (R() < 0.2) {
        c.fillStyle = "#070a10"; c.beginPath(); c.roundRect(W * 0.12, H * 0.22, W * 0.76, H * 0.46, T * 0.015); c.fill(); c.strokeStyle = "rgba(160,190,230,0.3)"; c.lineWidth = Math.max(1, T * 0.012); c.stroke();
        this.feats.push({ k: "readout", x: 0.06, y: FACE * 0.22, w: 0.38, h: FACE * 0.46, ph: R() });
      } else {
        const sy = H * 0.34, sh = Math.max(1.5, T * 0.035);
        c.fillStyle = PLATE_EDGE; c.fillRect(-1, sy - sh * 0.5, W + 2, sh * 2); c.fillStyle = css(hex(TEAL), 0.62 * this.loud); c.fillRect(-1, sy, W + 2, sh);
        const gl = c.createLinearGradient(0, sy + sh, 0, H); gl.addColorStop(0, css(hex(TEAL), 0.2 * this.loud)); gl.addColorStop(1, css(hex(TEAL), 0)); c.fillStyle = gl; c.fillRect(-1, sy + sh, W + 2, H);
        this.feats.push({ k: "strip", x: 0, y: (sy + sh / 2) / T, w: 0.5, h: sh / T, ph: (x * 0.11 + y * 0.07) % 1 });
        this.bolt(c, W * 0.2, H * 0.72, T * 0.018); this.bolt(c, W * 0.8, H * 0.72, T * 0.018);
      }
      // linen hangs from the walls where the sleepers lie
      if (near(a, 0.7, 0.14) > 0 && R() < 0.4) this.feats.push({ k: "linen", x: 0.08 + R() * 0.2, y: 0.01, w: 0.1 + R() * 0.07, h: 0.2 + R() * 0.1, ph: R() });
    } else {
      c.fillStyle = css(mixc(pal.wallLight, "#c79f63", 0.24 * (1 - smooth(0.05, 0.5, a)))); c.fillRect(-1, -1, W + 2, H + 2);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(255,225,170,0.32)"); g.addColorStop(0.45, "rgba(255,225,170,0.08)"); g.addColorStop(1, "rgba(0,0,0,0.42)");
      c.fillStyle = g; c.fillRect(-1, -1, W + 2, H + 2);
      const lw = Math.max(1, T * 0.016), keep = 1 - smooth(0.3, 0.75, a), pick = R(), rough = R() < (a < 0.03 ? 0.45 : 0.12);
      if (!rough && keep > 0.05) {
        // the painted band: a ground colour that changes from floor to floor, a gold line, a frieze
        const tint = a < 0.05 ? "#a8492c" : a < 0.12 ? "#1f5f5b" : a < 0.2 ? "#7b4a1c" : a < 0.32 ? "#23698a" : "#1d2f63";
        const by = H * 0.14, bh = H * 0.56;
        c.globalAlpha = 0.9 * keep; c.fillStyle = "#e2cb95"; c.fillRect(-1, by, W + 2, bh);
        c.fillStyle = tint; c.fillRect(-1, by + bh * 0.8, W + 2, bh * 0.2); c.fillRect(-1, by, W + 2, bh * 0.12);
        c.fillStyle = "#e0b554"; c.fillRect(-1, by - lw * 0.7, W + 2, lw); c.fillRect(-1, by + bh * 0.76, W + 2, lw * 0.8);
        for (let i = 0; i < 4; i++) { c.fillStyle = "#f2e2b4"; c.beginPath(); c.arc(W * (i + 0.5) / 4, by + bh * 0.9, Math.max(0.7, T * 0.01), 0, TAU); c.fill(); }
        c.globalAlpha = 1;
        if (pick < 0.62) this.feats.push({ k: "figure", x: 0.25, y: (by + bh * 0.76) / T, w: bh * 0.6 / T, h: keep, ph: R(), g: Math.floor(R() * 5) + (a >= 0.2 && a < 0.32 ? 4 : 0) });
        // paint lost to time
        for (let k = 0; k < 4; k++) if (R() < 0.45 + a) { c.fillStyle = css(mixc(pal.wallLight, pal.wall, 0.2), 0.9); c.beginPath(); c.ellipse(R() * W, by + R() * bh, T * (0.015 + R() * 0.05), T * (0.01 + R() * 0.03), R() * 3, 0, TAU); c.fill(); }
      } else {
        c.strokeStyle = rgba(pal.mortar, 0.65); c.lineWidth = lw; const j = W * (0.3 + R() * 0.4);
        c.beginPath(); c.moveTo(0, H * 0.5); c.lineTo(W, H * 0.5); c.moveTo(j, 0); c.lineTo(j, H * 0.5); c.moveTo(W - j * 0.6, H * 0.5); c.lineTo(W - j * 0.6, H); c.stroke();
        c.strokeStyle = "rgba(255,235,190,0.2)"; c.lineWidth = lw * 0.7; c.beginPath(); c.moveTo(0, H * 0.5 + lw); c.lineTo(W, H * 0.5 + lw); c.stroke();
        if (R() < 0.35 && pick < 0.62) {
          const k = this.pickSign(R), gx = W * 0.5, gy = H * 0.45, u = H * 0.17; c.lineCap = c.lineJoin = "round";
          c.strokeStyle = "rgba(40,24,8,0.6)"; c.lineWidth = Math.max(1, T * 0.03); c.beginPath(); sign(c, k, gx, gy, u); c.stroke();
          c.strokeStyle = css(this.glow, 0.65); c.lineWidth = Math.max(1, T * 0.014); c.beginPath(); sign(c, k, gx, gy, u); c.stroke();
          this.feats.push({ k: "inlay", x: gx / T, y: gy / T, w: u / T, h: 1, ph: R(), g: k });
        }
      }
      if (this.sanct > 0 && this.h(x * 2 + (s > 0 ? 1 : 0), y, 27) < 0.7 * this.sanct) {
        // the frieze runs on as a line of light, from a sign to the edge of the stone
        const ty = H * (0.62 + this.h(x, y, 28) * 0.18), jx = W * (0.25 + this.h(x, y, 29) * 0.5), lw = Math.max(1, T * 0.012);
        const run = () => { c.beginPath(); c.moveTo(-1, ty); c.lineTo(jx, ty); c.lineTo(jx + H * 0.12, ty - H * 0.2); c.lineTo(W + 1, ty - H * 0.2); };
        c.lineCap = c.lineJoin = "round"; c.strokeStyle = "rgba(20,14,26,0.6)"; c.lineWidth = lw * 2.4; run(); c.stroke();
        c.strokeStyle = css(this.glow, 0.8); c.lineWidth = lw; run(); c.stroke();
        c.fillStyle = css(this.glow, 0.9); c.beginPath(); c.arc(jx, ty, lw * 1.4, 0, TAU); c.fill();
        this.feats.push({ k: "pulse", x: 0, y: 0, w: 0, h: 0, ph: this.h(x, y, 30), pts: [-0.01, ty / T, jx / T, ty / T, (jx + H * 0.12) / T, (ty - H * 0.2) / T, W / T, (ty - H * 0.2) / T] });
      }
      // sand finds its way out of a joint; a clay lamp burns on a ledge; a spider has been busy
      if (a < 0.45 && R() < 0.09) this.feats.push({ k: "sand", x: 0.08 + R() * 0.34, y: FACE * 0.5, w: 0, h: FACE * 0.5, ph: R() });
      else if (a < 0.34 && pick >= 0.62 && pick < 0.8) this.feats.push({ k: "lamp", x: 0.25, y: FACE * 0.5, w: 0.05, h: 0, ph: R() });
      else if (a < 0.5 && R() < 0.16) this.feats.push({ k: "web", x: s < 0 ? 0.01 : 0.49, y: 0.015, w: 0.13 + R() * 0.07, h: 0, ph: R() });
    }
    if (s > 0) { c.fillStyle = "rgba(0,0,0,0.17)"; c.fillRect(-1, -1, W + 2, H + 2); }
  }

  // ------------------------------------------------------------ grilles and lintels

  /** Bars and slabs that stand over low things and over the light. Call it after those, before the tall pieces. */
  over(c: C, ox: number, oy: number, T: number, tile: Tile, w: number, h: number) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = tile(x, y); if (t !== GRILLE && t !== LINTEL) continue;
      const cx = ox + (hexX(x, y) + 0.5) * T, cy = oy + (hexY(y) + HALF) * T;
      if (t === GRILLE) this.grille(c, cx, cy, T); else this.lintel(c, cx, cy, T, x, y);
    }
  }

  /** A grating set in the way: light and low things pass between its bars. */
  grille(c: C, cx: number, cy: number, T: number) {
    const lw = Math.max(1.5, T * 0.035), hull = this.metal > 0.5, n = 5;
    c.save(); c.lineJoin = "round"; c.lineCap = "butt";
    const g = c.createLinearGradient(cx - T / 2, 0, cx + T / 2, 0);
    for (let i = 0; i <= 2; i++) g.addColorStop(i / 2, hull ? ["#9fb4d2", "#6f83a3", "#46546c"][i] : ["#b58a4a", "#8a6433", "#5b3f1d"][i]);
    const bars = () => {
      c.beginPath();
      for (let i = 0; i < n; i++) { const bx = cx + ((i - 2) * T) / 5.6, e = T * (0.5 - (Math.abs(bx - cx) / T) * 0.57735) + T * 0.03; c.moveTo(bx, cy - e); c.lineTo(bx, cy + e); }
    };
    c.strokeStyle = "#1b1208"; c.lineWidth = T * 0.06 + lw * 1.2; bars(); c.stroke();
    c.strokeStyle = g; c.lineWidth = T * 0.06; bars(); c.stroke();
    c.strokeStyle = "rgba(255,240,205,0.45)"; c.lineWidth = Math.max(0.8, T * 0.013); c.save(); c.translate(-T * 0.016, 0); bars(); c.stroke(); c.restore();
    for (const [w2, s] of [[T * 0.07 + lw * 1.4, "#1b1208"], [T * 0.07, g]] as const) { c.strokeStyle = s; c.lineWidth = w2; c.beginPath(); hexTo(c, cx, cy, T * 0.91); c.stroke(); }
    bevel(c, cx, cy, T * 0.925, Math.max(0.8, T * 0.014), "rgba(255,240,205,0.6)", "rgba(20,10,0,0.3)");
    for (const [bx, by] of corners(cx, cy, T * 0.91)) { c.fillStyle = "#1b1208"; c.beginPath(); c.arc(bx, by, T * 0.05, 0, TAU); c.fill(); c.fillStyle = hull ? "#a9bddb" : "#d9ae5e"; c.beginPath(); c.arc(bx - T * 0.004, by - T * 0.005, T * 0.032, 0, TAU); c.fill(); }
    c.restore();
  }

  /** A fallen slab on two stones: only low things and light go under it. */
  lintel(c: C, cx: number, cy: number, T: number, x: number, y: number) {
    const R = this.rnd(x, y, 41), { pal } = this, lw = Math.max(1.5, T * 0.035), stone = (t: number) => css(mixc(hexc(mixc(pal.floorB, "#8fa3b8", smooth(0.5, 0.9, this.alien))), pal.wall, t));
    c.save(); c.lineJoin = "round"; c.strokeStyle = "#1b1208"; c.lineWidth = lw;
    // the dark under it
    const g = c.createLinearGradient(0, cy - T * 0.2, 0, cy + T * 0.42); g.addColorStop(0, "rgba(16,8,0,0.75)"); g.addColorStop(1, "rgba(16,8,0,0)");
    c.fillStyle = g; c.fillRect(cx - T * 0.32, cy - T * 0.2, T * 0.64, T * 0.6);
    for (const s of [-1, 1]) {
      // the stones it rests on
      c.fillStyle = stone(s < 0 ? 0.35 : 0.6); c.beginPath(); poly(c, [[cx + s * T * 0.49, cy - T * 0.12], [cx + s * T * 0.3, cy - T * 0.1], [cx + s * T * (0.24 + R() * 0.04), cy + T * 0.1], [cx + s * T * 0.31, cy + T * 0.29], [cx + s * T * 0.49, cy + T * 0.27]]); c.fill(); c.stroke();
      c.fillStyle = "rgba(255,240,205,0.25)"; c.beginPath(); poly(c, [[cx + s * T * 0.44, cy - T * 0.06], [cx + s * T * 0.32, cy - T * 0.05], [cx + s * T * 0.3, cy + T * 0.04], [cx + s * T * 0.42, cy + T * 0.05]]); c.fill();
      c.fillStyle = stone(0.3); const r = T * (0.045 + R() * 0.03); c.beginPath(); c.ellipse(cx + s * T * 0.22, cy + T * 0.31, r * 1.3, r, 0, 0, TAU); c.fill(); c.lineWidth = lw * 0.7; c.stroke(); c.lineWidth = lw;
    }
    const top: [number, number][] = [[cx - T * 0.5, cy - T * 0.3], [cx - T * 0.1, cy - T * 0.4], [cx + T * 0.46, cy - T * 0.36], [cx + T * 0.52, cy - T * 0.2], [cx + T * 0.1, cy - T * 0.17], [cx - T * 0.46, cy - T * 0.13]];
    const d = T * 0.13;
    c.fillStyle = stone(0.75); c.beginPath(); poly(c, [top[0], top[1], top[2], top[3], [top[3][0], top[3][1] + d], [top[4][0], top[4][1] + d], [top[5][0], top[5][1] + d], [top[0][0], top[0][1] + d * 0.8]]); c.fill(); c.stroke();
    c.fillStyle = stone(0.12); c.beginPath(); poly(c, top); c.fill(); c.lineWidth = lw * 0.6; c.stroke();
    c.strokeStyle = "rgba(40,22,4,0.6)"; c.beginPath(); c.moveTo(cx + T * 0.08, cy - T * 0.38); c.lineTo(cx + T * 0.03, cy - T * 0.3); c.lineTo(cx + T * 0.1, cy - T * 0.24); c.lineTo(cx + T * 0.06, cy - T * 0.17); c.lineTo(cx + T * 0.08, cy - T * 0.05); c.stroke();
    c.strokeStyle = "rgba(255,245,215,0.6)"; c.beginPath(); poly(c, [top[5], top[0], top[1], top[2]], false); c.stroke();
    c.restore();
  }

  // ------------------------------------------------------------ what moves

  /** The Sleepers' cold: a blue haze that lies low and drifts. */
  private haze(c: C, ox: number, oy: number, T: number, now: number, dim: number) {
    const { w, h } = this.room, W = (w + 0.5) * T, H = h * ROW * T, k = this.sleep;
    if (T !== this.room.T) return;
    c.save(); c.translate(ox, oy); c.clip(this.low); c.translate(-ox, -oy);
    for (let i = 0; i < 7; i++) {
      const sp = 0.012 + 0.01 * this.h(i, 1, 95), u = (this.h(i, 2, 95) + now * sp) % 1, v = this.h(i, 3, 95), r = T * (1.6 + 1.4 * this.h(i, 4, 95));
      const x = ox - r + u * (W + r * 2), y = oy + v * H + Math.sin(now * 0.2 + i) * T * 0.3, b = 0.6 + 0.4 * Math.sin(now * 0.3 + i * 2);
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(186,220,245,${0.22 * k * b * dim})`); g.addColorStop(0.6, `rgba(160,204,236,${0.1 * k * b * dim})`); g.addColorStop(1, "rgba(140,190,230,0)");
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 0.55, 0, 0, TAU); c.fill();
    }
    c.restore();
  }

  /** Drawn over the lit stone every frame: nothing here is large, and nothing draws the eye for long. */
  life(c: C, ox: number, oy: number, T: number, now: number, dt: number, dim: number, him?: [number, number]) {
    const a = this.alien, glow = this.glow, teal = hex(TEAL), wet = this.wet;
    const feats = wet ? this.feats.filter((f) => { if (f.side || f.top) return true; const y = Math.round((f.y - HALF) / ROW); return !wet(Math.round(f.x - 0.5 - (y & 1 ? 0.5 : 0)), y); }) : this.feats;
    c.save(); c.lineCap = "round"; c.lineJoin = "round";
    for (const f of feats) {
      const X = ox + f.x * T, Y = oy + f.y * T, slope = (f.side ?? 0) * -0.57735;
      if (f.k === "figure") {
        // painted people, who are not always where you left them
        const beat = now * 0.21 + f.ph * 9, n = Math.floor(beat), u = beat - n, id = Math.floor(f.ph * 999), moves = this.h(n, id, 5) < 0.4;
        const act = moves && u > 0.35 && u < 0.75 ? (u - 0.35) / 0.4 : 0, place = (k: number) => (this.h(k, id, 6) - 0.5) * 0.09;
        const p = u < 0.35 ? 0 : u > 0.75 ? 1 : (u - 0.35) / 0.4, px = moves ? place(n) + (place(n + 1) - place(n)) * p : place(n + 1) * 0 + place(n);
        c.save(); c.transform(1, slope, 0, 1, X, Y); c.globalAlpha = 0.85 * f.h * dim;
        figure(c, f.g ?? 0, moves ? px * T : 0, 0, f.w * T, act, now, a < 0.03 && f.ph < 0.12); c.restore();
      } else if (f.k === "linen") {
        const n = 6, w = f.w * T, h = f.h * T, sw = (i: number) => Math.sin(now * 1.1 + f.ph * 20 - i * 0.6) * w * 0.05 * i;
        c.save(); c.transform(1, slope, 0, 1, X, Y);
        const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, `rgba(206,220,222,${0.7 * dim})`); g.addColorStop(0.5, `rgba(150,172,180,${0.7 * dim})`); g.addColorStop(1, `rgba(190,206,210,${0.7 * dim})`); c.fillStyle = g;
        c.beginPath(); c.moveTo(0, 0); for (let i = 1; i <= n; i++) c.lineTo(sw(i), (h * i) / n); c.lineTo(w * 0.5 + sw(n), h * 0.9); for (let i = n; i >= 0; i--) c.lineTo(w + sw(i), ((h * i) / n) * 0.94); c.fill();
        c.strokeStyle = `rgba(60,84,96,${0.4 * dim})`; c.lineWidth = Math.max(0.75, T * 0.008); c.beginPath(); for (const q of [0.35, 0.7]) { c.moveTo(w * q, 0); c.quadraticCurveTo(w * q + sw(2), h * 0.5, w * q + sw(n), h * 0.85); } c.stroke(); c.restore();
      } else if (f.k === "web") {
        // a cobweb that stirs in a draught
        c.save(); c.transform(1, slope, 0, 1, X, Y); const s = (f.side ?? -1) < 0 ? 1 : -1, w = f.w * T, dr = 1 + 2.2 * Math.abs(leanAt(f.x, f.y, now)), st = (Math.sin(now * 0.9 + f.ph * 30) * w * 0.05 + Math.sin(now * 2.3 + f.ph * 9) * w * 0.02) * dr;
        c.strokeStyle = `rgba(235,232,220,${0.42 * dim})`; c.lineWidth = Math.max(0.6, T * 0.006); c.beginPath();
        const P = (i: number, r: number) => { const q = ((i / 3) * Math.PI) / 2; return [s * Math.cos(q) * w * r + (i === 1 || i === 2 ? st * r * s : 0), Math.sin(q) * w * r * 0.95 + (i ? st * r * 0.5 : 0)]; };
        for (let i = 0; i < 4; i++) { const p = P(i, 1); c.moveTo(0, 0); c.lineTo(p[0], p[1]); }
        for (const r of [0.4, 0.7, 0.95]) for (let i = 0; i < 3; i++) { const p = P(i, r), q = P(i + 1, r), m = P(i + 0.5, r * 0.84); c.moveTo(p[0], p[1]); c.quadraticCurveTo(m[0], m[1], q[0], q[1]); }
        c.stroke(); c.restore();
      } else if (f.k === "lamp") {
        const fl = 1 + 0.12 * Math.sin(now * 13 + f.ph * 40) + 0.08 * Math.sin(now * 23.7 + f.ph * 9), r = T * 0.03;
        c.fillStyle = "#1b1208"; c.beginPath(); c.ellipse(X, Y + T * 0.03, T * 0.062, T * 0.034, 0, 0, TAU); c.fill();
        c.fillStyle = "#a8623a"; c.beginPath(); c.ellipse(X - T * 0.004, Y + T * 0.024, T * 0.05, T * 0.024, 0, 0, TAU); c.fill();
        const R2 = T * 0.42 * (0.92 + 0.08 * fl), g = c.createRadialGradient(X, Y - r, 0, X, Y - r, R2);
        g.addColorStop(0, `rgba(255,170,70,${0.42 * dim})`); g.addColorStop(0.4, `rgba(255,140,50,${0.13 * dim})`); g.addColorStop(1, "rgba(255,120,40,0)");
        c.globalCompositeOperation = "lighter"; c.fillStyle = g; c.fillRect(X - R2, Y - R2, R2 * 2, R2 * 2); c.globalCompositeOperation = "source-over";
        // the flame bows the way the draught goes, toward an open stair
        const ln = leanAt(f.x, f.y, now), sw = Math.sin(now * 5 + f.ph * 8) * r * 0.25 + ln * r * 1.3, sh = 1 - 0.2 * Math.abs(ln);
        for (const [k, col] of [[1, "#ff9a2e"], [0.6, "#ffe79a"]] as const) { c.fillStyle = col; c.beginPath(); c.moveTo(X - r * 0.6 * k, Y + r * 0.3); c.quadraticCurveTo(X - r * 0.8 * k + sw * 0.3, Y - r * 0.6, X + sw, Y - r * 2.3 * k * fl * sh); c.quadraticCurveTo(X + r * 0.8 * k + sw * 0.3, Y - r * 0.6, X + r * 0.6 * k, Y + r * 0.3); c.fill(); }
      } else if (f.k === "sand") {
        // a thread of sand from a joint, on and off, and the small heap it has made
        const on = Math.sin(now * 0.31 + f.ph * 40) > -0.1;
        c.fillStyle = `rgba(222,192,132,${0.85 * dim})`; c.beginPath(); c.ellipse(X, Y + f.h * T + T * 0.012, T * 0.055, T * 0.018, 0, Math.PI, TAU); c.fill();
        if (on) for (let k = 0; k < 7; k++) { const u = (now * 1.7 + k / 7 + f.ph) % 1; c.fillStyle = `rgba(240,214,158,${0.8 * dim})`; c.fillRect(X + Math.sin(k * 9.1) * T * 0.008, Y + u * u * f.h * T, Math.max(1, T * 0.01), Math.max(1.5, T * 0.022)); }
      }
    }
    c.globalCompositeOperation = "lighter";
    // a glint that crosses the room corner to corner, waking each carving as it passes
    const span = 30, sweep = (now * 1.7) % span;
    for (const f of feats) {
      const X = ox + f.x * T, Y = oy + f.y * T, slope = (f.side ?? 0) * -0.57735;
      switch (f.k) {
        case "inlay": {
          const d = Math.abs(f.x + f.y * 0.6 - sweep), sw = Math.max(0, 1 - d / 1.6), breath = 0.5 + 0.5 * Math.sin(now * (0.5 + f.ph * 0.5) + f.ph * 40);
          const al = (0.03 + 0.28 * a * this.loud) * breath * f.h + (0.2 + 0.25 * this.loud) * sw * sw; if (al < 0.02) break;
          c.strokeStyle = css(glow, Math.min(1, al) * dim); c.lineWidth = Math.max(1, T * (0.016 + 0.012 * sw));
          c.save(); c.transform(1, slope, 0, 1, X, Y); c.beginPath(); sign(c, f.g ?? 0, 0, 0, f.w * T); c.stroke(); c.restore();
          if (sw > 0.25) { const r = f.w * T * 3.2, g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, css(glow, 0.16 * this.loud * sw * dim)); g.addColorStop(1, css(glow, 0)); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); }
          break;
        }
        case "crack": {
          const al = (0.1 + 0.22 * (0.5 + 0.5 * Math.sin(now * 0.8 + f.ph * 30))) * Math.min(1, 0.4 + a * 1.5) * dim, p = f.pts!;
          c.strokeStyle = css(teal, al); c.lineWidth = Math.max(1, T * 0.014); c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? "lineTo" : "moveTo"](ox + p[i] * T, oy + p[i + 1] * T); c.stroke();
          break;
        }
        case "led": {
          // most are steady and breathe; a few are amber and blink
          const on = this.power(f, now) * this.loud * (f.g ? ((now * 0.9 + f.ph * 7) % 2.4 < 0.25 ? 1 : 0.06) : 0.45 + 0.4 * Math.sin(now * (1.2 + f.ph) + f.ph * 50)), col: RGB = f.g ? [255, 176, 70] : teal, r = f.w * T;
          c.fillStyle = css(col, 0.2 * on * dim); c.beginPath(); c.arc(X, Y, r * 3, 0, TAU); c.fill(); c.fillStyle = css(col, 0.9 * on * dim); c.beginPath(); c.arc(X, Y, r, 0, TAU); c.fill();
          break;
        }
        case "vent": c.fillStyle = css(teal, (0.05 + 0.2 * (0.5 + 0.5 * Math.sin(now * 0.75 + f.ph * 3))) * dim * this.power(f, now)); c.fillRect(X, Y, f.w * T, f.h * T); break;
        case "pulse": {
          const p = f.pts!, lens: number[] = []; let total = 0;
          for (let i = 0; i + 3 < p.length; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); lens.push(l); total += l; }
          const cyc = (now * 0.3 + f.ph) % 1.9; if (cyc > 1) break;
          for (let tail = 0; tail < 5; tail++) {
            let d = Math.max(0, cyc - tail * 0.045) * total, i = 0; while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
            const u = lens[i] ? d / lens[i] : 0; c.fillStyle = css(teal, (0.9 - tail * 0.17) * dim * (0.3 + 0.7 * this.loud) * (this.jolt > 0.3 ? this.power(f, now) : 1)); c.beginPath(); c.arc(ox + (p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * u) * T, oy + (p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * u) * T, T * (0.024 - tail * 0.003), 0, TAU); c.fill();
          }
          break;
        }
        case "strip": {
          const run = (((now * 0.55 + f.ph * 9 - f.x * 0.35) % 5) + 5) % 5 - 0.5, s0 = Math.max(0, run - 0.3), s1 = Math.min(f.w, run + 0.3), pw = this.power(f, now);
          c.save(); c.transform(1, slope, 0, 1, X, Y); c.fillStyle = css(teal, (0.08 + 0.06 * Math.sin(now * 1.3 + f.ph * 20)) * dim * pw); c.fillRect(0, (-f.h * T) / 2, f.w * T, f.h * T);
          if (s1 > s0) { c.fillStyle = css([200, 255, 245], 0.55 * dim * pw); c.fillRect(s0 * T, (-f.h * T) / 2, (s1 - s0) * T, f.h * T); } c.restore();
          break;
        }
        case "readout": {
          const n = 6, bw = (f.w * T) / (n * 1.5 + 0.5), tick = Math.floor(now * 2.2 + f.ph * 10);
          c.save(); c.transform(1, slope, 0, 1, X, Y);
          for (let i = 0; i < n; i++) { const hgt = (0.2 + 0.75 * this.h(tick + i * 7, i, 97)) * f.h * T * 0.76; c.fillStyle = css(i === tick % n ? [255, 176, 70] : teal, 0.7 * dim * this.loud * this.power(f, now)); c.fillRect(bw * (0.5 + i * 1.5), f.h * T * 0.88 - hgt, bw, hgt); }
          c.restore(); break;
        }
        case "star": {
          // gold stars that twinkle; on the bridge, teal ones that turn
          if (f.g === 2) {
            // the glint at the point of a quartz: now and then, sharp
            const p = Math.pow(Math.max(0, Math.sin(now * 0.7 + f.ph * 40)), 12), r = f.w * T * (0.4 + p);
            c.strokeStyle = `rgba(255,252,255,${(0.25 + 0.75 * p) * dim})`; c.lineWidth = Math.max(1, T * 0.008); c.beginPath(); c.moveTo(X - r, Y); c.lineTo(X + r, Y); c.moveTo(X, Y - r); c.lineTo(X, Y + r); c.stroke();
            break;
          }
          const tw = 0.45 + 0.4 * Math.sin(now * (0.8 + f.ph) + f.ph * 60), r = f.w * T * (0.8 + 0.4 * tw), col: RGB = f.g ? [140, 250, 235] : [250, 214, 130];
          c.strokeStyle = css(col, tw * f.h * dim); c.lineWidth = Math.max(1, r * 0.35); c.beginPath(); for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU - Math.PI / 2 + (f.g ? now * 0.2 : 0); c.moveTo(X, Y); c.lineTo(X + Math.cos(q) * r, Y + Math.sin(q) * r); } c.stroke();
          break;
        }
        case "ember": {
          // the machine breathes, and the whole room with it
          const b = Stone.breath(now - f.x * 0.06), p = f.pts!, al = (0.25 + 0.75 * b) * dim;
          c.strokeStyle = `rgba(${Math.round(60 + 80 * b)},${Math.round(200 + 50 * b)},${Math.round(200 + 40 * b)},${0.45 * al})`; c.lineWidth = T * (f.h ? 0.03 : 0.05);
          c.beginPath(); for (let i = 0; i < p.length; i += 2) { const mv = !f.h && i % 4 === 0; c[i === 0 || mv ? "moveTo" : "lineTo"](ox + p[i] * T, oy + p[i + 1] * T); } c.stroke();
          c.strokeStyle = `rgba(225,255,250,${0.7 * al})`; c.lineWidth = Math.max(1, T * 0.01); c.stroke();
          if (!f.h) { const r = T * f.w * (0.8 + 0.3 * b), g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(80,230,215,${0.28 * al})`); g.addColorStop(1, "rgba(40,180,180,0)"); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); }
          break;
        }
        case "window": {
          // stars go by under the floor, slowly: the ship is already moving
          const r = f.w * T; c.save(); c.beginPath(); hexTo(c, X, Y, r * 2.04); c.clip();
          for (let i = 0; i < 14; i++) {
            const u = (this.h(i, Math.floor(f.ph * 999), 91) + now * (0.02 + 0.03 * this.h(i, 3, 92))) % 1, v = this.h(i, 7, 93), b = this.h(i, 9, 94);
            c.fillStyle = `rgba(${200 + 55 * b},${220 + 35 * b},255,${(0.35 + 0.6 * b) * dim})`; c.beginPath(); c.arc(X - r + u * r * 2, Y - r + v * r * 2, Math.max(0.6, T * (0.004 + 0.008 * b)), 0, TAU); c.fill();
          }
          // the glass over them
          c.fillStyle = `rgba(200,230,255,${0.1 * dim})`; c.beginPath(); c.moveTo(X - r, Y - r * 0.9); c.lineTo(X - r * 0.35, Y - r * 0.9); c.lineTo(X - r * 1.05, Y + r * 0.4); c.closePath(); c.fill();
          c.restore(); break;
        }
        case "pod": {
          const b = 0.5 + 0.5 * Math.sin(now * 0.6 + f.ph * 20);
          c.save(); c.transform(1, slope, 0, 1, X, Y);
          if (f.g === 1) { c.strokeStyle = `rgba(120,240,230,${(0.08 + 0.2 * b) * dim})`; c.lineWidth = Math.max(1, T * 0.01); c.beginPath(); c.roundRect(0, 0, f.w * T, f.h * T, (f.h * T) / 2); c.stroke(); c.restore(); break; }
          // the wrappings are fibre: light runs along them
          const u = (now * 0.35 + f.ph * 7) % 1.6, ly = f.h * T * 0.5;
          if (u < 1) { const lx = f.w * T * (0.25 + 0.65 * u), g = c.createRadialGradient(lx, ly, 0, lx, ly, f.h * T * 0.5); g.addColorStop(0, `rgba(140,255,240,${0.55 * dim})`); g.addColorStop(1, "rgba(80,220,220,0)"); c.fillStyle = g; c.fillRect(lx - f.h * T * 0.5, 0, f.h * T, f.h * T); }
          // and the face, which has not opened its eyes for a long time
          c.fillStyle = `rgba(150,255,240,${(0.15 + 0.35 * b * b) * dim})`; for (const o of [-0.06, 0.06]) { c.beginPath(); c.ellipse(f.w * T * (f.g === 2 ? 0.81 : 0.19), ly + f.h * T * o, T * 0.008, T * 0.004, 0, 0, TAU); c.fill(); }
          c.restore();
          break;
        }
      }
    }
    c.globalCompositeOperation = "source-over";
    for (const f of feats) {
      const X = ox + f.x * T, Y = oy + f.y * T;
      if (f.k === "lid") {
        // the seam opens, something watches VYSE go by, and it is a seam again. Come too near and it shuts
        const u = (now * 0.05 + f.ph) % 1, far = him ? Math.hypot(him[0] - f.x, him[1] - f.y) : 9;
        const awake = u < 0.55 ? smooth(0, 0.03, u) * (1 - smooth(0.51, 0.55, u)) : 0, bl = (now * 0.31 + f.ph * 7) % 1 < 0.035 ? 0.08 : 1;
        const o = awake * bl * smooth(0.95, 1.5, far); if (o < 0.02) continue;
        const w = f.w * T, h = T * 0.12 * o, slow = Math.sin(now * 0.7 + f.ph * 30) * 0.12;
        const gx = him ? ((him[0] - f.x) / Math.max(1.2, far)) * 0.42 : slow * 3, gy = him ? ((him[1] - f.y) / Math.max(1.2, far)) * 0.04 * T * o : 0;
        const amber = f.ph > 0.8, iris = amber ? ["#fff3c8", "#f0a63c", "rgba(120,60,10,0)"] : ["#d8fff8", "#43e0cd", "rgba(20,90,90,0)"];
        const eye = () => { c.beginPath(); c.moveTo(X - w, Y); c.quadraticCurveTo(X, Y - h * 1.7, X + w, Y); c.quadraticCurveTo(X, Y + h * 1.7, X - w, Y); };
        c.save(); eye(); c.fillStyle = "#04161a"; c.fill(); c.clip();
        const ix = X + (gx + slow * 0.3) * w, iy = Y + gy, r = T * 0.125, g = c.createRadialGradient(ix, iy, 0, ix, iy, r); g.addColorStop(0, iris[0]); g.addColorStop(0.38, iris[1]); g.addColorStop(1, iris[2]);
        c.fillStyle = g; c.beginPath(); c.arc(ix, iy, r, 0, TAU); c.fill();
        // the slit widens as he comes closer
        c.fillStyle = "#04161a"; c.beginPath(); c.ellipse(ix, iy, T * (0.012 + 0.022 * (1 - smooth(1.5, 5, far))), T * 0.07, 0, 0, TAU); c.fill();
        c.fillStyle = "rgba(255,255,255,0.8)"; c.beginPath(); c.arc(ix - T * 0.03, iy - T * 0.035, T * 0.011, 0, TAU); c.fill(); c.restore();
        c.strokeStyle = amber ? `rgba(255,196,110,${0.75 * o})` : `rgba(120,245,228,${0.75 * o})`; c.lineWidth = Math.max(1, T * 0.014); eye(); c.stroke();
      } else if (f.k === "gear") {
        // under the floor: a wheel that turns, slowly, in the breath of the machine
        const b = Stone.breath(now - f.x * 0.06), p = f.pts!, r = f.w * T, n = 10, rot = now * 0.25 * (f.g ?? 1) + f.ph * TAU;
        c.save(); for (const dz of [0, f.h]) { c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? "lineTo" : "moveTo"](ox + p[i] * T, oy + (p[i + 1] + dz) * T); c.closePath(); c.clip(); }
        const g = c.createRadialGradient(X, Y, 0, X, Y, r * 1.6); g.addColorStop(0, `rgba(150,255,240,${(0.45 + 0.5 * b) * dim})`); g.addColorStop(0.5, `rgba(60,210,200,${(0.3 + 0.4 * b) * dim})`); g.addColorStop(1, `rgba(20,90,100,${0.3 * dim})`); c.fillStyle = g; c.fillRect(X - r * 2, Y - r * 2, r * 4, r * 4);
        // pipes running under the floor, across the hole
        for (const o of [-0.55, 0.6]) { c.strokeStyle = "#0a0c10"; c.lineWidth = r * 0.34; c.beginPath(); c.moveTo(X - r * 2, Y + o * r); c.lineTo(X + r * 2, Y + o * r - r * 0.2); c.stroke(); c.strokeStyle = "#5f6876"; c.lineWidth = r * 0.24; c.stroke(); c.strokeStyle = "rgba(230,250,255,0.5)"; c.lineWidth = r * 0.05; c.beginPath(); c.moveTo(X - r * 2, Y + o * r - r * 0.07); c.lineTo(X + r * 2, Y + o * r - r * 0.27); c.stroke(); }
        const gg = c.createLinearGradient(X - r, Y - r, X + r, Y + r); gg.addColorStop(0, "#9aa4b4"); gg.addColorStop(0.5, "#5a6372"); gg.addColorStop(1, "#262b34");
        c.fillStyle = gg; c.strokeStyle = "#050506"; c.lineWidth = Math.max(1, T * 0.01); c.beginPath();
        for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * TAU, q = i % 2 ? r * 0.84 : r; c.lineTo(X + Math.cos(a - 0.08) * q, Y + Math.sin(a - 0.08) * q); c.lineTo(X + Math.cos(a + 0.08) * q, Y + Math.sin(a + 0.08) * q); }
        c.closePath(); c.fill(); c.stroke();
        c.fillStyle = "#1a1d23"; c.beginPath(); c.arc(X, Y, r * 0.5, 0, TAU); c.fill(); c.fillStyle = "#7d8696"; c.beginPath(); c.arc(X, Y, r * 0.16, 0, TAU); c.fill();
        c.strokeStyle = `rgba(160,255,240,${(0.25 + 0.5 * b) * dim})`; c.lineWidth = Math.max(1, T * 0.01); c.beginPath(); for (let i = 0; i < 3; i++) { const a = rot * 1.5 + (i / 3) * TAU; c.moveTo(X, Y); c.lineTo(X + Math.cos(a) * r * 0.5, Y + Math.sin(a) * r * 0.5); } c.stroke();
        // the shade the slab throws into the hole
        c.strokeStyle = "rgba(0,0,0,0.55)"; c.lineWidth = T * 0.06; c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? "lineTo" : "moveTo"](ox + p[i] * T, oy + (p[i + 1] + f.h) * T); c.closePath(); c.stroke();
        c.restore();
        // the light of the machine spills up out of the hole and across the slab around it, breathing
        c.save(); c.globalCompositeOperation = "lighter"; const R2 = r * 2.6, HY = Y - f.h * T, hg = c.createRadialGradient(X, HY, r * 0.8, X, HY, R2);
        hg.addColorStop(0, `rgba(70,230,210,${(0.1 + 0.22 * b) * dim})`); hg.addColorStop(0.45, `rgba(40,170,170,${(0.06 + 0.12 * b) * dim})`); hg.addColorStop(1, "rgba(20,120,130,0)");
        c.fillStyle = hg; c.fillRect(X - R2, HY - R2, R2 * 2, R2 * 2);
        c.strokeStyle = `rgba(150,255,240,${(0.25 + 0.45 * b) * dim})`; c.lineWidth = Math.max(1, T * 0.012); c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? "lineTo" : "moveTo"](ox + p[i] * T, oy + p[i + 1] * T); c.closePath(); c.stroke();
        c.restore();
      } else if (f.k === "bellows") {
        const slope = (f.side ?? 0) * -0.57735;
          // folds that open and close with the breath of the machine, and the light between them
          const b = Stone.breath(now - f.x * 0.06), w = f.w * T, h = f.h * T, n = 4, gap = 0.25 + 0.6 * b;
          c.save(); c.transform(1, slope, 0, 1, X, Y); c.beginPath(); c.rect(0, 0, w, h); c.clip();
          c.fillStyle = `rgba(70,220,205,${(0.12 + 0.4 * b) * dim})`; c.fillRect(0, 0, w, h);
          for (let i = 0; i < n; i++) {
            const y0 = ((i + 0.5) / n) * h, fh = (h / n) * (1 - gap * 0.55);
            const g = c.createLinearGradient(0, y0 - fh / 2, 0, y0 + fh / 2); g.addColorStop(0, "#6d6862"); g.addColorStop(0.45, "#3a3632"); g.addColorStop(1, "#151311");
            c.fillStyle = g; c.fillRect(0, y0 - fh / 2, w, fh);
          }
          c.restore();
      } else if (f.k === "breath") {
        const b = 0.5 + 0.5 * Math.sin(now * 0.8 + f.x * 0.5 + f.y * 0.3), w = f.w * T * 2 * (0.9 + 0.12 * b), g = c.createRadialGradient(X - w * 0.12, Y - w * 0.14, w * 0.04, X, Y, w * 0.56);
        g.addColorStop(0, `rgba(126,150,176,${0.5 + 0.25 * b})`); g.addColorStop(0.7, "rgba(46,62,84,0.8)"); g.addColorStop(1, "rgba(12,18,28,0.9)"); c.fillStyle = g; c.beginPath(); hexTo(c, X, Y, w); c.fill();
        c.strokeStyle = css(teal, 0.15 + 0.35 * b); c.lineWidth = Math.max(1, T * 0.01); c.beginPath(); for (let i = 0; i < 3; i++) { const q = i * 2.1 + f.ph * 6; c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(q + 0.5) * w * 0.25, Y + Math.sin(q + 0.5) * w * 0.25, X + Math.cos(q) * w * 0.44, Y + Math.sin(q) * w * 0.44); } c.stroke();
      }
    }
    c.restore();
    if (this.sleep > 0.05) this.haze(c, ox, oy, T, now, dim);

    // a beetle that lives in the wall: it walks a course of stone now and then (not where the stone is gone)
    if (a < 0.5 && this.tops.length) {
      const b = this.bug;
      if (b.left <= 0) {
        b.wait -= dt;
        if (b.wait <= 0) {
          const [tx, ty] = this.tops[Math.floor(Math.random() * this.tops.length)];
          const has = (xx: number) => this.tops.some(([qx, qy]) => Math.abs(qx - xx) < 0.01 && Math.abs(qy - ty) < 0.01);
          b.d = Math.random() < 0.5 ? 1 : -1;
          let run = 0; while (run < 6 && has(tx + b.d * (run + 1))) run++;
          // it comes out of the joint at one end of its course and goes into the joint at the other
          if (run >= 1) { b.sx = tx; b.ex = tx + b.d * run; b.x = tx - b.d * 0.07; b.y = ty - 0.1; b.left = run + 0.14; }
          b.wait = 9 + Math.random() * 16;
        }
      } else {
        // it stops to think
        const go = Math.sin(now * 1.3) > -0.55 ? 1 : 0;
        const v = 0.42 * go * dt;
        b.x += b.d * v; b.left -= v;
        const X = ox + b.x * T, Y = oy + b.y * T, r = T * 0.032;
        // the joints it lives in: a dark slit, seen while it is squeezing through
        const near = Math.min(Math.abs(b.x - b.sx), Math.abs(b.x - b.ex)), x0 = ox + Math.min(b.sx, b.ex) * T, x1 = ox + Math.max(b.sx, b.ex) * T;
        c.save();
        if (near < 0.2) { c.strokeStyle = `rgba(10,6,2,${0.7 * (1 - near / 0.2)})`; c.lineWidth = Math.max(1, T * 0.012); c.beginPath(); for (const jx of [x0, x1]) { c.moveTo(jx, Y - r * 1.4); c.lineTo(jx, Y + r * 1.4); } c.stroke(); }
        c.beginPath(); c.rect(x0, Y - r * 3, x1 - x0, r * 6); c.clip();
        c.globalAlpha = 0.85;
        c.translate(X, Y); c.scale(b.d, 1);
        c.strokeStyle = "#120c06"; c.lineWidth = Math.max(1, T * 0.008);
        const wig = Math.sin(now * 30) * 0.5 * go;
        c.beginPath();
        for (let i = -1; i <= 1; i++) for (const sdy of [-1, 1]) { c.moveTo(i * r * 0.7, 0); c.lineTo(i * r * 0.9 + wig * r * (i % 2 ? 1 : -1), sdy * r * 1.3); }
        c.stroke();
        c.fillStyle = "#17100a"; c.beginPath(); c.ellipse(0, 0, r * 1.25, r * 0.85, 0, 0, TAU); c.fill();
        c.fillStyle = "#1d5a55"; c.beginPath(); c.ellipse(-r * 0.15, 0, r * 0.85, r * 0.62, 0, 0, TAU); c.fill();
        c.fillStyle = "rgba(160,255,235,0.5)"; c.beginPath(); c.ellipse(-r * 0.3, -r * 0.22, r * 0.3, r * 0.14, 0, 0, TAU); c.fill();
        c.restore();
      }
    }
  }
}
