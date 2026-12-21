// The stone of the pyramid, and what it turns into.
// `alien` 0..1: dressed limestone with gold-filled carvings at the foot of the pyramid; then the
// carvings fill with a teal light; then blocks have fallen away from plates of dark metal; and at
// the top there is no stone left, only hull: plates, vents, lamps and lines of light.
// Everything is painted once into the room's still layer. Small things that move (a glint that
// crosses the carvings, lamps, pulses along a seam, sand running from a joint, a beetle on the
// wall) are remembered as features and drawn each frame by life().
import { Palette, rgba, rng } from "./theme";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export interface Feat {
  k: "inlay" | "led" | "vent" | "pulse" | "strip" | "readout" | "crack" | "sand";
  x: number; y: number;      // in tiles
  w: number; h: number;      // in tiles
  ph: number;                // 0..1, so that no two keep the same time
  g?: number;                // which sign
  pts?: number[];            // a line, in tiles: x0, y0, x1, y1, ...
  top?: boolean;             // on the top of a wall: kept inside the wall's own tiles
}

const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mixc = (a: string, b: string, t: number): RGB => { const A = hex(a), B = hex(b); return A.map((v, i) => Math.round(v + (B[i] - v) * t)) as RGB; };
const css = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

const GOLD = "#e9c468", TEAL = "#43e0cd";
const PLATE_HI = "#5a6b86", PLATE_LO = "#2c384b", PLATE_EDGE = "#0b0f17";
const DECK_HI = "#8493aa", DECK_LO = "#6a7890";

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

export class Stone {
  feats: Feat[] = [];
  private tops: [number, number][] = [];
  /** How much of the room is metal, how far the signs have turned, the light in the carvings. */
  readonly metal: number; readonly tech: number; readonly glow: RGB;
  private bug: { x: number; y: number; d: number; left: number; wait: number } = { x: 0, y: 0, d: 1, left: 0, wait: 6 };

  constructor(private pal: Palette, readonly alien: number, private seed: number) {
    this.metal = smooth(0.14, 0.82, alien);
    this.tech = smooth(0.2, 0.7, alien);
    this.glow = mixc(GOLD, TEAL, smooth(0.02, 0.16, alien));
  }

  private h(x: number, y: number, k = 0) {
    let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k + 1, 1274126177) ^ this.seed;
    n = Math.imul(n ^ (n >>> 13), 1103515245); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  private rnd(x: number, y: number, k = 0) { return rng(Math.floor(this.h(x, y, k) * 4294967295) || 1); }
  private pickSign(R: () => number) { return R() < this.tech ? 6 + Math.floor(R() * 4) : Math.floor(R() * 6); }

  // ------------------------------------------------------------ the floor

  floor(c: C, px: number, py: number, T: number, x: number, y: number) {
    const R = this.rnd(x, y, 3);
    const lw = Math.max(1, T * 0.018);
    if (this.h(x, y, 31) < this.metal * 1.12 - 0.04) { this.deck(c, px, py, T, x, y, R); return; }
    const { pal } = this;
    // a flagstone: its own tone, a worn edge that catches the light, a joint
    const tone = mixc(pal.floorA, pal.floorB, R());
    const warm = (R() - 0.5) * 14;
    c.fillStyle = css([tone[0] + warm, tone[1] + warm * 0.8, tone[2] + warm * 0.4] as RGB);
    c.fillRect(px, py, T + 0.5, T + 0.5);
    const g = c.createLinearGradient(px, py, px + T, py + T);
    g.addColorStop(0, "rgba(255,246,220,0.10)"); g.addColorStop(0.5, "rgba(255,246,220,0)"); g.addColorStop(1, "rgba(50,30,5,0.10)");
    c.fillStyle = g; c.fillRect(px, py, T, T);
    // grain
    for (let k = 0; k < 24; k++) {
      c.fillStyle = R() < 0.5 ? "rgba(255,255,255,0.055)" : "rgba(60,40,10,0.065)";
      c.beginPath(); c.arc(px + R() * T, py + R() * T, T * (0.008 + R() * 0.02), 0, TAU); c.fill();
    }
    // some stones are two slabs
    const split = R();
    if (split < 0.24) {
      const f = 0.36 + R() * 0.28, vert = R() < 0.5;
      c.strokeStyle = rgba(pal.floorEdge, 0.34); c.lineWidth = lw;
      c.beginPath();
      if (vert) { c.moveTo(px + T * f, py); c.lineTo(px + T * f, py + T); } else { c.moveTo(px, py + T * f); c.lineTo(px + T, py + T * f); }
      c.stroke();
      c.strokeStyle = "rgba(255,246,220,0.10)";
      c.beginPath();
      if (vert) { c.moveTo(px + T * f + lw, py); c.lineTo(px + T * f + lw, py + T); } else { c.moveTo(px, py + T * f + lw); c.lineTo(px + T, py + T * f + lw); }
      c.stroke();
    }
    // the worn edge and the joint
    c.fillStyle = "rgba(255,246,220,0.10)"; c.fillRect(px + lw, py + lw, T - lw * 2, lw); c.fillRect(px + lw, py + lw, lw, T - lw * 2);
    c.fillStyle = "rgba(50,30,5,0.13)"; c.fillRect(px + lw, py + T - lw * 2, T - lw * 2, lw); c.fillRect(px + T - lw * 2, py + lw, lw, T - lw * 2);
    c.strokeStyle = rgba(pal.floorEdge, 0.34); c.lineWidth = lw;
    c.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
    // a crack; where the ship is near, light comes up through it
    if (R() < 0.12 + this.metal * 0.25) {
      const pts: number[] = [];
      let cx = R(), cy = R() * 0.3;
      pts.push(cx, cy);
      for (let k = 0; k < 4; k++) { cx = Math.max(0.04, Math.min(0.96, cx + (R() - 0.5) * 0.34)); cy = Math.min(0.96, cy + 0.08 + R() * 0.18); pts.push(cx, cy); }
      c.strokeStyle = "rgba(60,40,15,0.22)"; c.lineWidth = Math.max(1, T * 0.013);
      c.beginPath(); for (let i = 0; i < pts.length; i += 2) c[i ? "lineTo" : "moveTo"](px + pts[i] * T, py + pts[i + 1] * T); c.stroke();
      if (this.alien > 0.04 && R() < 0.25 + this.metal) this.feats.push({ k: "crack", x, y, w: 1, h: 1, ph: R(), pts: pts.map((v, i) => v + (i % 2 ? y : x)) });
    }
    // a faint carving, filled with what gives the place its light
    if (split >= 0.24 && R() < 0.075) {
      const k = this.pickSign(R), u = T * 0.13;
      c.lineCap = "round"; c.lineJoin = "round";
      c.strokeStyle = "rgba(70,45,15,0.2)"; c.lineWidth = Math.max(1, T * 0.03);
      c.beginPath(); sign(c, k, px + T / 2, py + T / 2, u); c.stroke();
      c.strokeStyle = css(this.glow, 0.16); c.lineWidth = Math.max(1, T * 0.014);
      c.beginPath(); sign(c, k, px + T / 2, py + T / 2, u); c.stroke();
      c.lineCap = "butt";
      this.feats.push({ k: "inlay", x: x + 0.5, y: y + 0.5, w: 0.13, h: 0.5, ph: R(), g: k });
    }
    // grit swept into a corner
    if (R() < 0.3) {
      const gx = px + (R() < 0.5 ? 0.12 : 0.88) * T, gy = py + (R() < 0.5 ? 0.12 : 0.88) * T;
      for (let k = 0; k < 7; k++) {
        c.fillStyle = R() < 0.5 ? "rgba(90,66,30,0.22)" : "rgba(255,240,205,0.16)";
        c.beginPath(); c.arc(gx + (R() - 0.5) * T * 0.2, gy + (R() - 0.5) * T * 0.2, T * (0.006 + R() * 0.012), 0, TAU); c.fill();
      }
    }
  }

  private deck(c: C, px: number, py: number, T: number, x: number, y: number, R: () => number) {
    const lw = Math.max(1, T * 0.018);
    const g = c.createLinearGradient(px, py, px + T * 0.6, py + T);
    const v = R() * 0.5;
    g.addColorStop(0, css(mixc(DECK_HI, DECK_LO, v))); g.addColorStop(1, css(mixc(DECK_HI, DECK_LO, 0.6 + v * 0.8)));
    c.fillStyle = g; c.fillRect(px, py, T + 0.5, T + 0.5);
    // tread: a field of small raised lozenges
    c.fillStyle = "rgba(200,225,255,0.045)";
    const n = 6, st = T / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const cx = px + (i + 0.5) * st, cy = py + (j + 0.5) * st, r = st * 0.2;
      c.beginPath();
      if ((i + j) % 2) { c.moveTo(cx - r * 1.6, cy); c.lineTo(cx, cy - r * 0.6); c.lineTo(cx + r * 1.6, cy); c.lineTo(cx, cy + r * 0.6); }
      else { c.moveTo(cx, cy - r * 1.6); c.lineTo(cx + r * 0.6, cy); c.lineTo(cx, cy + r * 1.6); c.lineTo(cx - r * 0.6, cy); }
      c.fill();
    }
    // wear
    for (let k = 0; k < 5; k++) {
      c.strokeStyle = `rgba(210,230,255,${0.03 + R() * 0.04})`; c.lineWidth = Math.max(1, T * 0.008);
      const sx = px + R() * T, sy = py + R() * T, a = R() * TAU, l = T * (0.08 + R() * 0.2);
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(Math.max(px, Math.min(px + T, sx + Math.cos(a) * l)), Math.max(py, Math.min(py + T, sy + Math.sin(a) * l))); c.stroke();
    }
    // the plate's edge and its bolts
    c.fillStyle = "rgba(190,215,255,0.13)"; c.fillRect(px + lw, py + lw, T - lw * 2, lw); c.fillRect(px + lw, py + lw, lw, T - lw * 2);
    c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(px + lw, py + T - lw * 2, T - lw * 2, lw); c.fillRect(px + T - lw * 2, py + lw, lw, T - lw * 2);
    c.strokeStyle = rgba(PLATE_EDGE, 0.75); c.lineWidth = lw;
    c.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
    for (const [bx, by] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) this.bolt(c, px + bx * T, py + by * T, T * 0.028);
    // a line of light let into some plates
    const pick = R();
    if (pick < 0.2) {
      const vert = R() < 0.5, at = R() < 0.5 ? 0.2 : 0.8;
      const sx = vert ? at - 0.014 : 0.24, sy = vert ? 0.24 : at - 0.014, sw = vert ? 0.028 : 0.52, sh = vert ? 0.52 : 0.028;
      c.fillStyle = PLATE_EDGE; c.fillRect(px + (sx - 0.012) * T, py + (sy - 0.012) * T, (sw + 0.024) * T, (sh + 0.024) * T);
      c.fillStyle = css(hex(TEAL), 0.5); c.fillRect(px + sx * T, py + sy * T, sw * T, sh * T);
      this.feats.push({ k: "strip", x: x + sx, y: y + sy, w: sw, h: sh, ph: R() });
    } else if (pick < 0.3) {
      const k = 6 + Math.floor(R() * 4);
      c.lineCap = "round"; c.strokeStyle = css(hex(TEAL), 0.22); c.lineWidth = Math.max(1, T * 0.016);
      c.beginPath(); sign(c, k, px + T / 2, py + T / 2, T * 0.12); c.stroke(); c.lineCap = "butt";
      this.feats.push({ k: "inlay", x: x + 0.5, y: y + 0.5, w: 0.12, h: 0.5, ph: R(), g: k });
    }
  }

  private bolt(c: C, x: number, y: number, r: number) {
    c.fillStyle = "rgba(0,0,0,0.45)"; c.beginPath(); c.arc(x + r * 0.25, y + r * 0.3, r * 1.15, 0, TAU); c.fill();
    c.fillStyle = "#56647a"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = "rgba(220,235,255,0.55)"; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.35, r * 0.4, 0, TAU); c.fill();
  }

  // ------------------------------------------------------------ the top of a wall

  wallTop(c: C, px: number, py: number, T: number, x: number, y: number, lip: boolean) {
    const { pal } = this;
    this.tops.push([x, y]);
    const n0 = this.feats.length;
    c.save();
    c.beginPath(); c.rect(px, py, T + 0.5, T + 0.5); c.clip();
    c.fillStyle = this.metal > 0.5 ? PLATE_EDGE : pal.mortar;
    c.fillRect(px, py, T + 0.5, T + 0.5);
    for (let r = 0; r < 2; r++) {
      const row = y * 2 + r;
      const off = row % 2 ? 0.5 : 0;
      for (let k = off ? -1 : 0; k < 1; k++) this.block(c, px + (k + off) * T, py + (r * T) / 2, T, T / 2, x + k, row, T);
    }
    // a lit lip where the wall meets the floor below it
    if (lip) { c.fillStyle = "rgba(255,230,180,0.10)"; c.fillRect(px, py + T - Math.max(2, T * 0.05), T, Math.max(2, T * 0.05)); }
    c.restore();
    // a block lies in two tiles and is painted from both: each thing on it belongs to the tile its middle is in
    const mine = this.feats.splice(n0).filter((f) => {
      const p = f.pts;
      const mx = p ? (p[0] + p[p.length - 2]) / 2 : f.k === "vent" ? f.x + f.w / 2 : f.x;
      const my = p ? (p[1] + p[p.length - 1]) / 2 : f.k === "vent" ? f.y + f.h / 2 : f.y;
      return mx >= x && mx < x + 1 && my >= y && my < y + 1;
    });
    for (const f of mine) f.top = true;
    this.feats.push(...mine);
  }

  /** One block of the wall, seen from above. The same block is drawn from both tiles it lies in, and must come out the same. */
  private block(c: C, bx: number, by: number, w: number, h: number, ix: number, iy: number, T: number) {
    const R = this.rnd(ix, iy, 11);
    const m = R();
    const gap = Math.max(1, T * 0.03);
    const x0 = bx + gap / 2, y0 = by + gap / 2, bw = w - gap, bh = h - gap;
    const tx = (v: number) => (v - bx) / T + ix + (iy % 2 ? 0.5 : 0), ty = (v: number) => (v - by) / T + iy / 2;
    if (m < this.metal) { this.plate(c, x0, y0, bw, bh, T, R, tx, ty); return; }
    const broken = m < this.metal + 0.16 && this.metal > 0.02;
    if (broken) this.plate(c, x0, y0, bw, bh, T, this.rnd(ix, iy, 12), tx, ty, true);
    const { pal } = this;
    c.save();
    if (broken) {
      // the stone that is left, with a corner gone
      const cut = 0.25 + R() * 0.3, right = R() < 0.5;
      c.beginPath();
      if (right) { c.moveTo(x0, y0); c.lineTo(x0 + bw * (1 - cut), y0); c.lineTo(x0 + bw * (1 - cut * 0.6), y0 + bh * 0.45); c.lineTo(x0 + bw * (1 - cut * 1.1), y0 + bh); c.lineTo(x0, y0 + bh); }
      else { c.moveTo(x0 + bw, y0); c.lineTo(x0 + bw * cut, y0); c.lineTo(x0 + bw * cut * 0.6, y0 + bh * 0.5); c.lineTo(x0 + bw * cut * 1.15, y0 + bh); c.lineTo(x0 + bw, y0 + bh); }
      c.closePath(); c.clip();
    }
    const v = R();
    const tone = mixc(pal.wall, pal.wallLight, v < 0.2 ? 0.95 : v * 0.55);
    c.fillStyle = css(tone); c.fillRect(x0, y0, bw, bh);
    const g = c.createLinearGradient(0, y0, 0, y0 + bh);
    g.addColorStop(0, "rgba(255,235,190,0.10)"); g.addColorStop(1, "rgba(0,0,0,0.14)");
    c.fillStyle = g; c.fillRect(x0, y0, bw, bh);
    // tool marks and pits
    for (let k = 0; k < 9; k++) {
      c.fillStyle = R() < 0.45 ? "rgba(255,235,190,0.07)" : "rgba(0,0,0,0.13)";
      c.beginPath(); c.arc(x0 + R() * bw, y0 + R() * bh, T * (0.006 + R() * 0.016), 0, TAU); c.fill();
    }
    const e = Math.max(1, T * 0.022);
    // a second joint: two short stones in place of one long one
    const two = R() < 0.3;
    if (two) {
      const f = 0.38 + R() * 0.24;
      c.fillStyle = pal.mortar; c.fillRect(x0 + bw * f - gap / 2, y0, gap, bh);
      c.fillStyle = "rgba(255,235,190,0.14)"; c.fillRect(x0 + bw * f + gap / 2, y0, e, bh);
      c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(x0 + bw * f - gap / 2 - e, y0, e, bh);
    }
    // the dressed edge: light from the top left
    c.fillStyle = "rgba(255,235,190,0.17)"; c.fillRect(x0, y0, bw, e); c.fillRect(x0, y0, e, bh);
    c.fillStyle = "rgba(0,0,0,0.3)"; c.fillRect(x0, y0 + bh - e, bw, e); c.fillRect(x0 + bw - e, y0, e, bh);
    // a chipped corner
    if (R() < 0.3) {
      const cr = R() < 0.5, cb = R() < 0.5, s = T * (0.05 + R() * 0.07);
      const cx = cr ? x0 + bw : x0, cy = cb ? y0 + bh : y0;
      c.fillStyle = pal.mortar;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + (cr ? -s : s), cy); c.lineTo(cx, cy + (cb ? -s * 0.8 : s * 0.8)); c.closePath(); c.fill();
    }
    // a stain run down from the joint above
    if (R() < 0.2) {
      const sx = x0 + R() * bw * 0.8, sw = T * (0.04 + R() * 0.08);
      const sg = c.createLinearGradient(0, y0, 0, y0 + bh);
      sg.addColorStop(0, "rgba(20,12,4,0.22)"); sg.addColorStop(1, "rgba(20,12,4,0)");
      c.fillStyle = sg; c.fillRect(sx, y0, sw, bh);
    }
    // one stone in a few carries a cartouche, and the cartouche is filled with light
    if (!two && !broken && R() < 0.1 + this.alien * 0.1) {
      const cw = bw * 0.62, ch = bh * 0.56, cx = x0 + (bw - cw) / 2, cy = y0 + (bh - ch) / 2;
      c.fillStyle = "rgba(0,0,0,0.32)"; c.beginPath(); c.roundRect(cx, cy, cw, ch, ch / 2); c.fill();
      c.strokeStyle = "rgba(255,235,190,0.16)"; c.lineWidth = Math.max(1, T * 0.012);
      c.beginPath(); c.roundRect(cx + e * 0.5, cy + e * 0.7, cw, ch, ch / 2); c.stroke();
      c.strokeStyle = css(this.glow, 0.55); c.lineWidth = Math.max(1, T * 0.016);
      c.beginPath(); c.roundRect(cx, cy, cw, ch, ch / 2); c.stroke();
      c.lineCap = "round"; c.lineJoin = "round";
      const u = ch * 0.26, n = 3;
      for (let i = 0; i < n; i++) {
        const k = this.pickSign(R), gx = cx + cw * (0.2 + i * 0.3), gy = cy + ch / 2;
        c.strokeStyle = css(this.glow, 0.75); c.lineWidth = Math.max(1, T * 0.014);
        c.beginPath(); sign(c, k, gx, gy, u); c.stroke();
        this.feats.push({ k: "inlay", x: tx(gx), y: ty(gy), w: u / T, h: 1, ph: R(), g: k });
      }
      c.lineCap = "butt";
    }
    c.restore();
  }

  /** A plate of the hull. */
  private plate(c: C, x0: number, y0: number, bw: number, bh: number, T: number, R: () => number, tx: (v: number) => number, ty: (v: number) => number, plain = false) {
    const v = R() * 0.5;
    const g = c.createLinearGradient(0, y0, 0, y0 + bh);
    g.addColorStop(0, css(mixc(PLATE_HI, PLATE_LO, v))); g.addColorStop(1, css(mixc(PLATE_HI, PLATE_LO, 0.75 + v * 0.5)));
    c.fillStyle = g; c.fillRect(x0, y0, bw, bh);
    // brushed
    for (let k = 0; k < 7; k++) {
      c.fillStyle = `rgba(200,225,255,${0.02 + R() * 0.035})`;
      c.fillRect(x0 + R() * bw * 0.3, y0 + R() * bh, bw * (0.3 + R() * 0.6), Math.max(1, T * 0.007));
    }
    const e = Math.max(1, T * 0.02);
    c.fillStyle = "rgba(180,210,255,0.22)"; c.fillRect(x0, y0, bw, e); c.fillRect(x0, y0, e, bh);
    c.fillStyle = "rgba(0,0,0,0.4)"; c.fillRect(x0, y0 + bh - e, bw, e); c.fillRect(x0 + bw - e, y0, e, bh);
    const r = T * 0.022;
    for (const [fx, fy] of [[0.06, 0.2], [0.94, 0.2], [0.06, 0.8], [0.94, 0.8]]) this.bolt(c, x0 + bw * fx, y0 + bh * fy, r);
    // the seam around it leaks a little light
    c.strokeStyle = css(hex(TEAL), 0.1 + this.alien * 0.14); c.lineWidth = Math.max(1, T * 0.012);
    c.strokeRect(x0 - e * 0.4, y0 - e * 0.4, bw + e * 0.8, bh + e * 0.8);
    if (plain) return;
    const pick = R();
    if (pick < 0.17) {
      // a vent: something is breathing behind it
      const vw = bw * 0.44, vh = bh * 0.5, vx = x0 + (bw - vw) / 2, vy = y0 + (bh - vh) / 2;
      c.fillStyle = "#0a0e15"; c.beginPath(); c.roundRect(vx, vy, vw, vh, T * 0.02); c.fill();
      c.fillStyle = "rgba(140,170,210,0.35)";
      for (let i = 1; i < 5; i++) c.fillRect(vx + T * 0.012, vy + (vh * i) / 5 - T * 0.008, vw - T * 0.024, Math.max(1, T * 0.016));
      this.feats.push({ k: "vent", x: tx(vx), y: ty(vy), w: vw / T, h: vh / T, ph: R() });
    } else if (pick < 0.36) {
      // lamps
      const n = 1 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) {
        const lx = x0 + bw * (0.3 + i * 0.13), ly = y0 + bh * 0.5;
        c.fillStyle = "#0a0e15"; c.beginPath(); c.arc(lx, ly, T * 0.03, 0, TAU); c.fill();
        this.feats.push({ k: "led", x: tx(lx), y: ty(ly), w: 0.022, h: 0, ph: R(), g: R() < 0.2 ? 1 : 0 });
      }
      c.fillStyle = "rgba(200,225,255,0.16)";
      for (let i = 0; i < 3; i++) c.fillRect(x0 + bw * 0.68, y0 + bh * (0.34 + i * 0.14), bw * (0.1 + R() * 0.1), Math.max(1, T * 0.012));
    } else if (pick < 0.56) {
      // a conduit, and something travelling along it
      const ya = y0 + bh * (0.3 + R() * 0.15), yb = y0 + bh * (0.6 + R() * 0.12), xm = x0 + bw * (0.35 + R() * 0.3);
      const pts = [x0 + bw * 0.14, ya, xm, ya, xm, yb, x0 + bw * 0.86, yb];
      c.strokeStyle = "#0a0e15"; c.lineWidth = Math.max(2, T * 0.035); c.lineJoin = "round";
      c.beginPath(); for (let i = 0; i < 8; i += 2) c[i ? "lineTo" : "moveTo"](pts[i], pts[i + 1]); c.stroke();
      c.strokeStyle = css(hex(TEAL), 0.32); c.lineWidth = Math.max(1, T * 0.012);
      c.beginPath(); for (let i = 0; i < 8; i += 2) c[i ? "lineTo" : "moveTo"](pts[i], pts[i + 1]); c.stroke();
      for (const i of [0, 6]) { c.fillStyle = css(hex(TEAL), 0.5); c.beginPath(); c.arc(pts[i], pts[i + 1], T * 0.018, 0, TAU); c.fill(); }
      this.feats.push({ k: "pulse", x: 0, y: 0, w: 0, h: 0, ph: R(), pts: pts.map((p, i) => (i % 2 ? ty(p) : tx(p))) });
    } else if (pick < 0.7) {
      const k = 6 + Math.floor(R() * 4), gx = x0 + bw / 2, gy = y0 + bh / 2, u = bh * 0.2;
      c.lineCap = "round"; c.strokeStyle = css(hex(TEAL), 0.45); c.lineWidth = Math.max(1, T * 0.014);
      c.beginPath(); sign(c, k, gx, gy, u); c.stroke(); c.lineCap = "butt";
      this.feats.push({ k: "inlay", x: tx(gx), y: ty(gy), w: u / T, h: 1, ph: R(), g: k });
    }
  }

  // ------------------------------------------------------------ the face of a wall, seen from the room

  face(c: C, px: number, py: number, T: number, x: number, y: number) {
    const { pal } = this;
    const R = this.rnd(x, y, 21);
    const fy = py + T * 0.42, fh = T * 0.58;
    const lw = Math.max(1, T * 0.02);
    c.fillStyle = "rgba(0,0,0,0.22)"; c.fillRect(px, py, T + 0.5, T * 0.42);
    if (this.h(x, y, 23) < this.metal) {
      // hull: a dark panel with a line of light let into it
      const g = c.createLinearGradient(0, fy, 0, fy + fh);
      g.addColorStop(0, "#4b5a72"); g.addColorStop(0.18, "#333f52"); g.addColorStop(1, "#171d28");
      c.fillStyle = g; c.fillRect(px, fy, T + 0.5, fh + 0.5);
      c.fillStyle = PLATE_EDGE; c.fillRect(px + (x % 2 ? T * 0.5 : 0), fy, lw, fh);
      c.fillStyle = "rgba(180,210,255,0.1)"; c.fillRect(px + (x % 2 ? T * 0.5 : 0) + lw, fy, lw * 0.6, fh);
      const pick = R();
      if (pick < 0.22) {
        // a small window of figures
        const wx = px + T * 0.2, wy = fy + fh * 0.2, ww = T * 0.6, wh = fh * 0.42;
        c.fillStyle = "#070a10"; c.beginPath(); c.roundRect(wx, wy, ww, wh, T * 0.02); c.fill();
        c.strokeStyle = "rgba(160,190,230,0.25)"; c.lineWidth = Math.max(1, T * 0.012); c.stroke();
        this.feats.push({ k: "readout", x: x + 0.2, y: y + 0.42 + 0.58 * 0.2, w: 0.6, h: 0.58 * 0.42, ph: R() });
      } else {
        const sy = fy + fh * 0.3, sh = Math.max(2, T * 0.05);
        c.fillStyle = PLATE_EDGE; c.fillRect(px, sy - lw, T + 0.5, sh + lw * 2);
        c.fillStyle = css(hex(TEAL), 0.55); c.fillRect(px, sy, T + 0.5, sh);
        const gl = c.createLinearGradient(0, sy + sh, 0, sy + sh + fh * 0.4);
        gl.addColorStop(0, css(hex(TEAL), 0.16)); gl.addColorStop(1, css(hex(TEAL), 0));
        c.fillStyle = gl; c.fillRect(px, sy + sh, T + 0.5, fh * 0.4);
        this.feats.push({ k: "strip", x, y: y + 0.42 + 0.58 * 0.3, w: 1, h: sh / T, ph: (x * 0.11) % 1 });
        this.bolt(c, px + T * 0.25, fy + fh * 0.72, T * 0.024); this.bolt(c, px + T * 0.75, fy + fh * 0.72, T * 0.024);
      }
    } else {
      c.fillStyle = pal.wallLight; c.fillRect(px, fy, T + 0.5, fh + 0.5);
      const g = c.createLinearGradient(0, fy, 0, fy + fh);
      g.addColorStop(0, "rgba(255,225,170,0.26)"); g.addColorStop(0.5, "rgba(255,225,170,0.08)"); g.addColorStop(1, "rgba(0,0,0,0.3)");
      c.fillStyle = g; c.fillRect(px, fy, T + 0.5, fh + 0.5);
      // block joints
      c.strokeStyle = rgba(pal.mortar, 0.55); c.lineWidth = lw;
      const jx = px + (x % 2 ? T * 0.5 : 0) + 0.5;
      c.beginPath(); c.moveTo(jx, fy + fh * 0.5); c.lineTo(jx, fy + fh);
      c.moveTo(px, fy + fh * 0.5); c.lineTo(px + T, fy + fh * 0.5); c.stroke();
      c.strokeStyle = "rgba(255,235,190,0.12)";
      c.beginPath(); c.moveTo(px, fy + fh * 0.5 + lw); c.lineTo(px + T, fy + fh * 0.5 + lw); c.stroke();
      // the painted band; the paint thins as the stone gives way
      const keep = 1 - smooth(0.25, 0.75, this.alien);
      const by = fy + fh * 0.1, bh = fh * 0.3;
      if (keep > 0.05) {
        c.globalAlpha = 0.88 * keep;
        c.fillStyle = "#1e5b57"; c.fillRect(px, by, T + 0.5, bh);
        const n = 4, tw = T / n;
        for (let i = 0; i < n; i++) {
          c.fillStyle = (i + x * n) % 2 ? "#b8552f" : "#e6d2a0";
          c.beginPath(); c.moveTo(px + i * tw, by + bh); c.lineTo(px + (i + 0.5) * tw, by + bh * 0.12); c.lineTo(px + (i + 1) * tw, by + bh); c.closePath(); c.fill();
          c.fillStyle = "#e9c468";
          c.beginPath(); c.arc(px + (i + 1) * tw, by + bh * 0.34, Math.max(0.8, T * 0.014), 0, TAU); c.fill();
        }
        c.fillStyle = "#d8b25c";
        c.fillRect(px, by - Math.max(1, T * 0.02), T + 0.5, Math.max(1, T * 0.025));
        c.fillRect(px, by + bh, T + 0.5, Math.max(1, T * 0.025));
        c.globalAlpha = 1;
        // paint lost to time
        for (let k = 0; k < 5; k++) {
          if (R() < 0.6 - this.alien) continue;
          c.fillStyle = rgba(pal.wallLight, 0.9);
          c.beginPath(); c.ellipse(px + R() * T, by + R() * bh, T * (0.03 + R() * 0.07), T * (0.02 + R() * 0.04), R() * 3, 0, TAU); c.fill();
        }
      }
      // a sign under the band on some stones
      if (R() < 0.16 + this.alien * 0.5) {
        const k = this.pickSign(R), gx = px + T * (x % 2 ? 0.25 : 0.5), gy = fy + fh * 0.75, u = fh * 0.13;
        c.lineCap = "round"; c.lineJoin = "round";
        c.strokeStyle = "rgba(40,24,8,0.4)"; c.lineWidth = Math.max(1, T * 0.03);
        c.beginPath(); sign(c, k, gx, gy, u); c.stroke();
        c.strokeStyle = css(this.glow, 0.6); c.lineWidth = Math.max(1, T * 0.014);
        c.beginPath(); sign(c, k, gx, gy, u); c.stroke(); c.lineCap = "butt";
        this.feats.push({ k: "inlay", x: (gx - px) / T + x, y: (gy - py) / T + y, w: u / T, h: 1, ph: R(), g: k });
      }
      // sand finds its way out of a joint
      if (this.alien < 0.45 && R() < 0.07) this.feats.push({ k: "sand", x: x + 0.15 + R() * 0.7, y: y + 0.42 + 0.58 * 0.5, w: 0, h: 0.58 * 0.5, ph: R() });
    }
    // the roof edge above, and the foot where it meets the floor
    c.fillStyle = "rgba(255,235,190,0.2)"; c.fillRect(px, fy, T + 0.5, Math.max(1, T * 0.03));
    c.fillStyle = "rgba(0,0,0,0.35)"; c.fillRect(px, fy + fh - Math.max(1, T * 0.04), T + 0.5, Math.max(1, T * 0.04));
  }

  // ------------------------------------------------------------ what moves

  /** Drawn over the lit stone every frame: nothing here is large, and nothing draws the eye for long. */
  life(c: C, ox: number, oy: number, T: number, now: number, dt: number, dim: number) {
    const a = this.alien;
    const glow = this.glow;
    const teal = hex(TEAL);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round"; c.lineJoin = "round";
    // a glint that crosses the room corner to corner, waking each carving as it passes
    const span = 30, sweep = (now * 1.7) % span;
    const wall = new Path2D();
    for (const [tx, ty] of this.tops) wall.rect(ox + tx * T, oy + ty * T, T, T);
    for (const top of [false, true]) {
    if (top) c.clip(wall);
    for (const f of this.feats) {
      if (!!f.top !== top) continue;
      const X = ox + f.x * T, Y = oy + f.y * T;
      switch (f.k) {
        case "inlay": {
          const d = Math.abs(f.x + f.y * 0.6 - sweep);
          const sw = Math.max(0, 1 - d / 1.6);
          const breath = 0.5 + 0.5 * Math.sin(now * (0.5 + f.ph * 0.5) + f.ph * 40);
          const al = (0.05 + 0.3 * a) * breath * f.h + 0.55 * sw * sw;
          if (al < 0.02) break;
          c.strokeStyle = css(glow, Math.min(1, al) * dim); c.lineWidth = Math.max(1, T * (0.016 + 0.012 * sw));
          c.beginPath(); sign(c, f.g ?? 0, X, Y, f.w * T); c.stroke();
          if (sw > 0.25) {
            const r = f.w * T * 3.2;
            const g = c.createRadialGradient(X, Y, 0, X, Y, r);
            g.addColorStop(0, css(glow, 0.2 * sw * dim)); g.addColorStop(1, css(glow, 0));
            c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2);
          }
          break;
        }
        case "crack": {
          const al = (0.1 + 0.22 * (0.5 + 0.5 * Math.sin(now * 0.8 + f.ph * 30))) * Math.min(1, 0.4 + a * 1.5) * dim;
          c.strokeStyle = css(teal, al); c.lineWidth = Math.max(1, T * 0.014);
          c.beginPath();
          const p = f.pts!;
          for (let i = 0; i < p.length; i += 2) c[i ? "lineTo" : "moveTo"](ox + p[i] * T, oy + p[i + 1] * T);
          c.stroke();
          break;
        }
        case "led": {
          // most are steady and breathe; a few are amber and blink
          const on = f.g ? ((now * 0.9 + f.ph * 7) % 2.4 < 0.25 ? 1 : 0.06) : 0.45 + 0.4 * Math.sin(now * (1.2 + f.ph) + f.ph * 50);
          const col: RGB = f.g ? [255, 176, 70] : teal;
          const r = f.w * T;
          c.fillStyle = css(col, 0.9 * on * dim); c.beginPath(); c.arc(X, Y, r, 0, TAU); c.fill();
          const g = c.createRadialGradient(X, Y, 0, X, Y, r * 5);
          g.addColorStop(0, css(col, 0.3 * on * dim)); g.addColorStop(1, css(col, 0));
          c.fillStyle = g; c.fillRect(X - r * 5, Y - r * 5, r * 10, r * 10);
          break;
        }
        case "vent": {
          const br = 0.5 + 0.5 * Math.sin(now * 0.75 + f.ph * 3);
          c.fillStyle = css(teal, (0.05 + 0.2 * br) * dim);
          c.fillRect(X, Y, f.w * T, f.h * T);
          break;
        }
        case "pulse": {
          const p = f.pts!;
          const lens: number[] = []; let total = 0;
          for (let i = 0; i + 3 < p.length; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); lens.push(l); total += l; }
          const cyc = (now * 0.22 + f.ph) % 1.8;
          if (cyc > 1) break;
          for (let tail = 0; tail < 4; tail++) {
            let d = Math.max(0, cyc - tail * 0.045) * total, i = 0;
            while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
            const u = lens[i] ? d / lens[i] : 0;
            const qx = ox + (p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * u) * T, qy = oy + (p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * u) * T;
            c.fillStyle = css(teal, (0.85 - tail * 0.2) * dim);
            c.beginPath(); c.arc(qx, qy, T * (0.02 - tail * 0.003), 0, TAU); c.fill();
          }
          break;
        }
        case "strip": {
          // a brighter stretch runs along the line
          const horiz = f.w >= f.h;
          const len = horiz ? f.w : f.h;
          const run = ((now * 0.55 + f.ph * 9 + (horiz ? f.x : f.y) * 0.35) % 5) - 0.5;
          c.fillStyle = css(teal, (0.06 + 0.06 * Math.sin(now * 1.3 + f.ph * 20)) * dim);
          c.fillRect(X, Y, f.w * T, f.h * T);
          const s0 = Math.max(0, run - 0.35), s1 = Math.min(len, run + 0.35);
          if (s1 > s0) {
            c.fillStyle = css([200, 255, 245], 0.5 * dim);
            if (horiz) c.fillRect(X + s0 * T, Y, (s1 - s0) * T, f.h * T); else c.fillRect(X, Y + s0 * T, f.w * T, (s1 - s0) * T);
          }
          break;
        }
        case "readout": {
          const n = 7, bw = (f.w * T) / (n * 1.5 + 0.5), tick = Math.floor(now * 2.2 + f.ph * 10);
          for (let i = 0; i < n; i++) {
            const hgt = (0.2 + 0.75 * this.h(tick + i * 7, i, 97)) * f.h * T * 0.76;
            c.fillStyle = css(i === tick % n ? [255, 176, 70] : teal, 0.7 * dim);
            c.fillRect(X + bw * (0.5 + i * 1.5), Y + f.h * T * 0.88 - hgt, bw, hgt);
          }
          break;
        }
      }
    }
    }
    c.restore();

    // a beetle that lives in the wall: it walks a course of stone now and then (not where the stone is gone)
    if (a < 0.5 && this.tops.length) {
      const b = this.bug;
      if (b.left <= 0) {
        b.wait -= dt;
        if (b.wait <= 0) {
          const [tx, ty] = this.tops[Math.floor(Math.random() * this.tops.length)];
          const has = (xx: number) => this.tops.some(([qx, qy]) => qx === xx && qy === ty);
          b.d = Math.random() < 0.5 ? 1 : -1;
          let run = 0; while (run < 6 && has(tx + b.d * (run + 1))) run++;
          if (run >= 1) { b.x = tx + 0.5; b.y = ty + (Math.random() < 0.5 ? 0.25 : 0.75); b.left = run; }
          b.wait = 9 + Math.random() * 16;
        }
      } else {
        // it stops to think
        const go = Math.sin(now * 1.3) > -0.55 ? 1 : 0;
        const v = 0.42 * go * dt;
        b.x += b.d * v; b.left -= v;
        const X = ox + b.x * T, Y = oy + b.y * T, r = T * 0.032;
        const fade = Math.min(1, b.left * 4);
        c.save();
        c.globalAlpha = 0.85 * fade;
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
