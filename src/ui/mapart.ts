// The paintings in the wedges of wall the leaning halls open up (floors 7 and 8, and the Apex).
//
// Where a hall leans with the faces of the pyramid, its floor is wider than its ceiling, and the painted wall
// (src/render/mural.ts) keeps to the ceiling's width: a triangle of bare wall is left at each end, under the slope,
// and on floors 7 and 8 another above the stair that climbs in from the outer wall. Each gets its own painting,
// shaped to its wedge and found nowhere else on the map:
//   the Apex      left:  Nut, the sky, bent along the slope and swallowing the sun; a star chart under her arch
//                 right: the cockpit's raked window, a world's rim below, and the console under it
//   floor 8       left:  Heh kneels and holds up the river of the sky; the barque climbs it with the capstone aboard
//                 right: conduits climbing with the stair toward the Apex, through a manifold shaped as a djed
//   floor 7       left:  a winged goddess kneeling over the stair, her plaster cracked over machinery that breathes
//                 right: a ribbed airway down the slope, filling and emptying
//
// Coordinates: map units, x measured outward from the edge of the painted wall (the ceiling's half-width), so the
// left wedges are the right ones in a mirror; y down from the frieze, 0 to MURAL_H at the floor.

import { C, makeCanvas } from "./common";
import { MURAL_H } from "../render/mural";
import { mixHex, rgba, rng } from "../render/theme";

const MH = MURAL_H, TOP = 9.8, B1 = MH - 10, TAU = Math.PI * 2;
/** The hall's height from its ceiling to its floor, and the lintel above the frieze, in map units. */
const LINTEL = 27, SPAN = LINTEL + MH + 10;

type P2 = [number, number];

export interface WedgePlan {
  n: number; alien: number;
  /** half the hall's width at the ceiling, and at its floor */
  half: number; wide: number;
  /** where a stair that climbs in from the outer wall stands on the floor (signed), or 0 */
  stair: number;
  wall: string;
}

interface Paints {
  red: string; ochre: string; yellow: string; blue: string; green: string; black: string; white: string; skin: string;
  god: string; line: string; gold: string; grey: string; lapis: string; deep: string; hull: string; plaster: string; teal: string;
}
function paints(wall: string): Paints {
  const age = (h: string, k = 0.16) => mixHex(h, wall, k);
  return {
    red: age("#9c3040"), ochre: age("#c89a52"), yellow: age("#d8d08a"), blue: age("#1fb0a2"), green: age("#2f9a8c"),
    black: "#0a1418", white: age("#d4e2e0", 0.12), skin: age("#6fb8bc"), god: age("#2aa8a0"), line: "#0c2a2c",
    gold: age("#e2b24a"), grey: age("#8a9aa0"), lapis: age("#163654", 0.12), deep: "#050a12", hull: mixHex("#2a3442", wall, 0.4),
    plaster: mixHex("#b8c4c4", wall, 0.5), teal: "#3fd6c4",
  };
}

/** A wedge: its outline, and the slope as a frame of its own (a up the slope from the floor, d in from it). */
interface Geo {
  s: number; half: number; k: number; nn: number;
  xin: (m: number) => number; xout: (m: number) => number;
  poly: P2[];
  /** a point a along the slope (up from the groundline) and d in from it */
  P: (a: number, d: number) => P2;
  /** the length of the slope between the frieze and the groundline */
  len: number;
  /** the transform that makes (a, d) the drawing's axes */
  slope: (c: C) => void;
}
function geo(p: WedgePlan, s: number): Geo {
  const k = (p.wide - p.half) / SPAN, nn = Math.hypot(1, k);
  const xout = (m: number) => k * (LINTEL + m);
  const stair = p.stair !== 0 && Math.sign(p.stair) === s;
  const foot = Math.abs(p.stair);
  const xin = stair ? (m: number) => foot - (MH - m) - p.half : () => 0;
  const poly: P2[] = [[xin(TOP), TOP], [xout(TOP), TOP], [xout(B1), B1], [xin(B1), B1]];
  const bx = xout(B1), tx = -k / nn, ty = -1 / nn, nx = -1 / nn, ny = k / nn;
  return {
    s, half: p.half, k, nn, xin, xout, poly,
    P: (a, d) => [bx + tx * a + nx * d, B1 + ty * a + ny * d],
    len: (B1 - TOP) * nn,
    slope: (c) => { c.translate(bx, B1); c.transform(tx, ty, nx, ny, 0, 0); },
  };
}

interface G { c: C; gl: C; P: Paints; lw: number; R: () => number }
interface Piece {
  paint: (g: G, w: Geo) => void;
  live?: (c: C, w: Geo, now: number, P: Paints) => void;
}

// ------------------------------------------------------------------------------------------------ small tools
const path = (c: C, pts: P2[], close = true) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lp = (a: P2, b: P2, t: number): P2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
function star5(c: C, x: number, y: number, r: number, rot = 0) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath();
}
/** A limb or a body: a thick stroke along a path, outlined. */
function limb(g: G, pts: P2[], w: number, fill: string, curve = false) {
  const c = g.c;
  const run = () => {
    c.beginPath(); c.moveTo(...pts[0]);
    if (curve && pts.length === 3) c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    else for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]);
  };
  c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = g.P.line; c.lineWidth = w + g.lw * 2.2; run(); c.stroke();
  c.strokeStyle = fill; c.lineWidth = w; run(); c.stroke();
  c.lineCap = "butt";
}
function dot(c: C, x: number, y: number, r: number, col: string) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
/** A soft light on the glow layer. */
function halo(c: C, x: number, y: number, r: number, col: string, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
/** A jagged line between two points: the broken edge of the plaster. */
function jag(R: () => number, a: P2, b: P2, n: number, amp: number): P2[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, out: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, o = i === 0 || i === n ? 0 : (R() - 0.5) * 2 * amp; out.push([a[0] + dx * t + nx * o, a[1] + dy * t + ny * o]); }
  return out;
}
/** The alien head the gods wear up here: a long skull, light stripes across it, a lit slit of an eye. */
function head(g: G, x: number, y: number, len: number, rot: number, face: number) {
  const c = g.c, P = g.P, rx = len * 0.42;
  c.save(); c.translate(x, y); c.rotate(rot);
  // the skull runs up from the face (at 0,0) to its crown at (0, -len)
  const skull = () => { c.beginPath(); c.moveTo(-rx * 0.8, 0); c.quadraticCurveTo(-rx * 1.15, -len * 0.55, -rx * 0.35, -len); c.quadraticCurveTo(rx * 0.5, -len * 1.05, rx * 0.95, -len * 0.55); c.quadraticCurveTo(rx * 1.05, -len * 0.1, rx * 0.6, len * 0.08); c.quadraticCurveTo(0, len * 0.18, -rx * 0.8, 0); c.closePath(); };
  c.fillStyle = P.god; skull(); c.fill();
  c.save(); skull(); c.clip();
  c.fillStyle = rgba(P.white, 0.55); for (let i = 1; i < 6; i++) c.fillRect(-rx * 1.2, -len * (0.18 + i * 0.13), rx * 2.4, len * 0.035);
  // the back of the skull in shade
  c.fillStyle = rgba("#000000", 0.18); c.fillRect(face > 0 ? -rx * 1.2 : rx * 0.35, -len * 1.1, rx * 0.85, len * 1.3);
  c.restore();
  c.strokeStyle = P.line; c.lineWidth = g.lw; skull(); c.stroke();
  // the eye, lit from inside
  const ex = face * rx * 0.35, ey = -len * 0.16;
  c.fillStyle = P.black; c.beginPath(); c.ellipse(ex, ey, rx * 0.42, len * 0.035 + 0.25, 0, 0, TAU); c.fill();
  c.restore();
  const [gx, gy] = [x + Math.cos(rot) * ex - Math.sin(rot) * ey, y + Math.sin(rot) * ex + Math.cos(rot) * ey];
  dot(g.gl, gx, gy, 0.55, "#c8fff6"); halo(g.gl, gx, gy, len * 0.35, P.teal, 0.55);
}

// ------------------------------------------------------------------------------------------------ what all of them share
/** The wall before the paint: the same dimmed, aged ground the painted wall has, and the hull showing at its seams. */
function ground(g: G, w: Geo) {
  const c = g.c;
  path(c, w.poly); c.fillStyle = "rgba(8,13,19,0.2)"; c.fill();
  const ag = c.createLinearGradient(0, 0, 0, MH);
  ag.addColorStop(0, "rgba(30,18,8,0.05)"); ag.addColorStop(1, "rgba(14,10,8,0.26)");
  c.fillStyle = ag; c.fill();
  // mottling, so it is a wall and not a fill
  const R = rng(5100 + Math.round(w.half) + w.s * 7);
  let x0 = Infinity, x1 = -Infinity; for (const [x] of w.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  for (let i = 0; i < ((x1 - x0) * MH) / 260; i++) {
    c.fillStyle = R() < 0.5 ? "rgba(220,240,240,0.025)" : "rgba(0,0,0,0.05)";
    c.beginPath(); c.ellipse(x0 + R() * (x1 - x0), TOP + R() * (B1 - TOP), 2 + R() * 8, 1 + R() * 2.5, R() * 3, 0, TAU); c.fill();
  }
}
/** The border: fillets cut along the slope, and a rule down the inner side. */
function borders(g: G, w: Geo, thin = false) {
  const c = g.c, P = g.P;
  const along = (d: number, wd: number, col: string) => { c.strokeStyle = col; c.lineWidth = wd; c.beginPath(); c.moveTo(...w.P(-10, d)); c.lineTo(...w.P(w.len + 20, d)); c.stroke(); };
  if (thin) { along(0.8, 0.9, P.black); along(1.8, 0.5, P.gold); along(2.5, 0.4, P.black); }
  else { along(1, 1.2, P.black); along(2.2, 0.55, P.gold); along(3.4, 1.4, P.blue); along(4.6, 0.55, P.gold); along(5.3, 0.45, P.black); }
  // the inner side: up the stair's slope where the stair stands, else straight up against the painted wall
  c.strokeStyle = P.black; c.lineWidth = 0.9; c.beginPath();
  c.moveTo(w.xin(TOP - 2) + 0.45, TOP - 2); c.lineTo(w.xin(B1 + 2) + 0.45, B1 + 2); c.stroke();
  c.strokeStyle = rgba(P.gold, 0.7); c.lineWidth = 0.45; c.beginPath();
  c.moveTo(w.xin(TOP - 2) + 1.4, TOP - 2); c.lineTo(w.xin(B1 + 2) + 1.4, B1 + 2); c.stroke();
}

// ================================================================================================ THE APEX, left
// Nut, the sky: her back along the slope, hands on the ground at the foot of the wall, feet at its inner side, her
// body full of stars. The sun she swallowed in the evening goes through her and is born again at her feet. Under her
// arch the builders' chart: rings rising from the horizon, wanderers on them, Sah (Orion) and Sopdet (Sirius).
const NUT = {
  shoulder: [78, 60] as P2, hips: [28, 40] as P2,
  handA: [100, 109] as P2, handB: [108, 109] as P2, footA: [12, 109] as P2, footB: [5, 109] as P2,
  armA: [86, 85] as P2, armB: [93, 84] as P2, legA: [24, 72] as P2, legB: [18, 73] as P2,
  neck: [76, 64] as P2, face: [72, 67] as P2,
  ring: [54, B1] as P2,
};
const SAH: P2[] = [[37, 56], [52, 53.5], [42.5, 65], [46, 64], [49.5, 63], [39, 75], [54, 72]];
const nut: Piece = {
  paint(g, w) {
    const c = g.c, P = g.P, R = g.R;
    // ---- under her arch: the chart (the wanderers on its rings move: see live)
    const [rx, ry] = NUT.ring;
    c.save(); c.beginPath(); c.rect(-5, TOP, 160, B1 - TOP); c.clip();
    const sky = c.createRadialGradient(rx, ry, 4, rx, ry, 36);
    sky.addColorStop(0, rgba(P.lapis, 0.85)); sky.addColorStop(0.85, rgba(P.lapis, 0.55)); sky.addColorStop(1, rgba(P.lapis, 0));
    c.fillStyle = sky; c.beginPath(); c.arc(rx, ry, 36, Math.PI, TAU); c.fill();
    [9, 16, 23, 30].forEach((r, i) => {
      c.strokeStyle = rgba(i % 2 ? P.gold : P.white, 0.55); c.lineWidth = 0.45;
      c.setLineDash(i === 3 ? [1.6, 1.2] : []); c.beginPath(); c.arc(rx, ry, r, Math.PI, TAU); c.stroke();
      g.gl.strokeStyle = rgba(P.teal, 0.22); g.gl.lineWidth = 0.6; g.gl.beginPath(); g.gl.arc(rx, ry, r, Math.PI, TAU); g.gl.stroke();
    });
    c.setLineDash([]);
    // ticks round the outermost ring, longer every fourth
    c.strokeStyle = rgba(P.gold, 0.7); c.lineWidth = 0.35; c.beginPath();
    for (let i = 1; i < 36; i++) { const a = Math.PI + (i / 36) * Math.PI, l = i % 4 ? 1.4 : 3; c.moveTo(rx + Math.cos(a) * 30, ry + Math.sin(a) * 30); c.lineTo(rx + Math.cos(a) * (30 + l), ry + Math.sin(a) * (30 + l)); }
    c.stroke();
    // the horizon they rise from: a half disc of gold with the builders' eye in it
    c.fillStyle = P.gold; c.beginPath(); c.arc(rx, ry, 4.2, Math.PI, TAU); c.closePath(); c.fill();
    c.strokeStyle = P.line; c.lineWidth = g.lw; c.stroke();
    dot(c, rx, ry - 1.8, 1.1, P.black); dot(g.gl, rx, ry - 1.8, 0.6, "#bffff4"); halo(g.gl, rx, ry - 2, 7, P.teal, 0.4);
    c.restore();
    // Sah: a man of seven stars, drawn in lines of light
    c.strokeStyle = rgba(P.white, 0.35); c.lineWidth = 0.35; g.gl.strokeStyle = rgba(P.teal, 0.4); g.gl.lineWidth = 0.4;
    for (const q of [c, g.gl]) {
      q.beginPath();
      for (const [a, b] of [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [0, 1]]) { q.moveTo(...SAH[a]); q.lineTo(...SAH[b]); }
      q.stroke();
    }
    SAH.forEach(([x, y], i) => { c.fillStyle = P.white; star5(c, x, y, i >= 2 && i <= 4 ? 1.25 : 1, 0.2); c.fill(); halo(g.gl, x, y, 2.6, "#e6fffb", 0.45); });
    // a column of hour-stars down the inner side, each its own brightness
    c.strokeStyle = rgba(P.gold, 0.45); c.lineWidth = 0.35; c.setLineDash([0.9, 1.4]); c.beginPath(); c.moveTo(9, 16); c.lineTo(9, 66); c.stroke(); c.setLineDash([]);
    [[9, 18, 1.5], [10.5, 28, 1.1], [8, 38, 1.6], [10, 48, 1], [8.5, 57, 1.3], [9.5, 66, 1.1]].forEach(([x, y, r]) => {
      c.fillStyle = P.gold; star5(c, x, y, r, 0); c.fill(); c.strokeStyle = P.line; c.lineWidth = 0.25; c.stroke();
      halo(g.gl, x, y, r * 2.4, "#ffe9a8", 0.35);
    });

    // all round her, the sky she is, going on past her
    {
      const body: P2[] = [];
      const bez = (p0: P2, p1: P2, p2: P2) => { for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t; body.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]); } };
      bez(NUT.shoulder, NUT.armA, NUT.handA); bez(NUT.shoulder, NUT.armB, NUT.handB); bez(NUT.hips, NUT.legA, NUT.footA); bez(NUT.hips, NUT.legB, NUT.footB);
      bez(NUT.hips, lp(NUT.hips, NUT.shoulder, 0.5), NUT.shoulder);
      for (let i = 0; i < 70; i++) {
        const m = TOP + 3 + R() * (B1 - TOP - 6), x = R() * w.xout(m);
        const near = Math.min(...body.map(([bx, by]) => Math.hypot(bx - x, by - m)));
        if (near < 7.5 || x < 13 || Math.hypot(x - NUT.ring[0], m - NUT.ring[1]) < 35 || Math.hypot(x - 76, m - 72) < 10 || (x > 34 && x < 58 && m > 50 && m < 78)) continue;
        const r = 0.35 + R() * 0.6;
        c.fillStyle = R() < 0.4 ? P.gold : P.white; star5(c, x, m, r, R()); c.fill(); halo(g.gl, x, m, r * 2.4, "#e8fbff", 0.3);
      }
    }
    // ---- Nut herself: her body is the night sky, lapis full of stars, rimmed in gold
    const NB = mixHex(P.lapis, P.blue, 0.2), NF = mixHex(NB, "#000000", 0.3);
    const S = NUT.shoulder, H = NUT.hips;
    const sl = Math.hypot(S[0] - H[0], S[1] - H[1]), dx = (S[0] - H[0]) / sl, dy = (S[1] - H[1]) / sl;
    const back: P2 = [-dy, dx].map((v) => -v) as P2, belly: P2 = [-back[0], -back[1]];
    const sp = (t: number, o: number, nrmv: P2): P2 => [H[0] + (S[0] - H[0]) * t + nrmv[0] * o, H[1] + (S[1] - H[1]) * t + nrmv[1] * o];
    // the far limbs first, a shade darker
    limb(g, [S, NUT.armB, NUT.handB], 4, NF, true);
    limb(g, [H, NUT.legB, NUT.footB], 4.6, NF, true);
    limb(g, [H, NUT.legA, NUT.footA], 5.2, NB, true);
    limb(g, [S, NUT.armA, NUT.handA], 4.4, NB, true);
    // the body: her back along the slope, her breast toward the ground
    const torso = () => {
      c.beginPath(); c.moveTo(...sp(-0.06, 4.6, back)); c.quadraticCurveTo(...sp(0.5, 6, back), ...sp(1.05, 4.4, back));
      c.quadraticCurveTo(...sp(1.12, 1, belly), ...sp(1.0, 5.5, belly));
      c.quadraticCurveTo(...sp(0.86, 9.5, belly), ...sp(0.7, 7.4, belly));
      c.quadraticCurveTo(...sp(0.4, 4.2, belly), ...sp(0.04, 5.6, belly)); c.closePath();
    };
    c.fillStyle = NB; torso(); c.fill(); c.strokeStyle = P.line; c.lineWidth = g.lw * 1.3; c.stroke();
    c.strokeStyle = rgba(P.gold, 0.75); c.lineWidth = 0.4; c.beginPath(); c.moveTo(...sp(-0.04, 3.9, back)); c.quadraticCurveTo(...sp(0.5, 5.3, back), ...sp(1.02, 3.7, back)); c.stroke();
    g.gl.strokeStyle = rgba(P.teal, 0.4); g.gl.lineWidth = 0.6; g.gl.beginPath(); g.gl.moveTo(...sp(-0.06, 4.8, back)); g.gl.quadraticCurveTo(...sp(0.5, 6.2, back), ...sp(1.05, 4.6, back)); g.gl.stroke();
    // her girdle, its sash hanging toward the ground
    path(c, [sp(0.06, 4.9, back), sp(0.14, 5.4, back), sp(0.15, 4.8, belly), sp(0.07, 5.4, belly)]); c.fillStyle = P.gold; c.fill(); c.strokeStyle = P.line; c.lineWidth = g.lw * 0.7; c.stroke();
    const sash = sp(0.1, 5.4, belly);
    c.strokeStyle = P.red; c.lineWidth = 0.9; c.beginPath(); c.moveTo(...sash); c.quadraticCurveTo(sash[0] - 1, sash[1] + 4, sash[0] - 0.4, sash[1] + 8); c.stroke();
    // hands flat on the ground, feet on it, the blue of the gods
    for (const [x, y, d] of [[NUT.handA[0], NUT.handA[1], 1], [NUT.handB[0], NUT.handB[1], 1], [NUT.footA[0], NUT.footA[1], -1], [NUT.footB[0], NUT.footB[1], -1]]) {
      c.fillStyle = P.god; c.beginPath(); c.moveTo(x - 1.2 * d, y - 2.2); c.quadraticCurveTo(x + 4.6 * d, y - 0.6, x + 4.8 * d, y + 1.2); c.lineTo(x - 1.6 * d, y + 1.2); c.closePath(); c.fill();
      c.strokeStyle = P.line; c.lineWidth = g.lw * 0.8; c.stroke();
    }
    // the head hangs between her arms, crown to the ground, and looks along the floor toward her feet
    const hn = sp(1, 5.2, belly);
    limb(g, [sp(0.97, 2, belly), hn], 3, P.god);
    for (const [r, col] of [[6.2, P.gold], [5.1, P.red], [4.1, P.blue], [3.1, P.gold]] as const) {
      const an = Math.atan2(belly[1], belly[0]);
      c.strokeStyle = col; c.lineWidth = 0.95; c.beginPath(); c.arc(S[0] + belly[0] * 1.5, S[1] + belly[1] * 1.5, r, an - 1.25, an + 1.05); c.stroke();
    }
    head(g, hn[0], hn[1], 12.2, 2.98, 1);
    // stars all over her
    const stars: P2[] = [];
    const along = (a: P2, b: P2, mid: P2, n: number, off: number) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, u = 1 - t;
        stars.push([u * u * a[0] + 2 * u * t * mid[0] + t * t * b[0] + (i % 2 ? off : -off), u * u * a[1] + 2 * u * t * mid[1] + t * t * b[1]]);
      }
    };
    along(S, NUT.handA, NUT.armA, 7, 0.6); along(H, NUT.footA, NUT.legA, 9, 0.8);
    for (let i = 0; i < 11; i++) { const t = (i + 0.5) / 11; stars.push(sp(0.08 + t * 0.86, (i % 3) * 2.6 - 2.2, belly)); }
    for (const [x, y] of stars) { const r = 0.8 + R() * 0.5; c.fillStyle = P.gold; star5(c, x, y, r, R()); c.fill(); halo(g.gl, x, y, r * 2.2, "#ffe7a0", 0.32); }
    // her outline catches the light
    g.gl.strokeStyle = rgba(P.teal, 0.22); g.gl.lineWidth = 0.55; g.gl.beginPath(); g.gl.moveTo(...S); g.gl.quadraticCurveTo(...NUT.armA, ...NUT.handA); g.gl.moveTo(...H); g.gl.quadraticCurveTo(...NUT.legA, ...NUT.footA); g.gl.stroke();
    void w;
  },
  live(c, _w, now, P) {
    const [rx, ry] = NUT.ring;
    c.save(); c.globalCompositeOperation = "lighter";
    // the wanderers on the chart's rings: each rises, crosses, and sets in its own time
    [[9, 0.11, 0.2, 1.3, "#f6e3a0"], [16, -0.07, 2.4, 1.05, "#e8fbff"], [23, 0.045, 4.1, 1.6, "#ff9a7a"], [30, -0.03, 1.2, 1.1, "#9ffbf0"]].forEach(([r, v, p0, sz, col]) => {
      const a = (((p0 as number) + now * (v as number)) % TAU + TAU) % TAU;
      if (a < Math.PI + 0.05 || a > TAU - 0.05) return;
      const x = rx + Math.cos(a) * (r as number), y = ry + Math.sin(a) * (r as number);
      const fade = Math.min(1, Math.min(a - Math.PI, TAU - a) / 0.35);
      halo(c, x, y, (sz as number) * 3.4, col as string, 0.5 * fade); dot(c, x, y, sz as number, rgba(col as string, 0.95 * fade));
    });
    // Sopdet, the brightest of them, flaring now and then
    const tw = 0.6 + 0.4 * Math.pow(0.5 + 0.5 * Math.sin(now * 1.7), 3);
    halo(c, 29, 84, 6 * tw, "#dffcff", 0.55);
    c.strokeStyle = `rgba(230,255,252,${0.7 * tw})`; c.lineWidth = 0.35; c.beginPath(); c.moveTo(29 - 4 * tw, 84); c.lineTo(29 + 4 * tw, 84); c.moveTo(29, 84 - 4 * tw); c.lineTo(29, 84 + 4 * tw); c.stroke();
    dot(c, 29, 84, 0.9, "#ffffff");
    // the sun: swallowed at her mouth, through the body (seen dimly through it), born again at her feet
    const T = 18, p = (now % T) / T;
    const route: P2[] = [NUT.face, NUT.neck, NUT.shoulder, [61, 53], [44, 46], NUT.hips];
    if (p < 0.72) {
      const q = p / 0.72, seg = q * (route.length - 1), i = Math.min(route.length - 2, Math.floor(seg));
      const [x, y] = lp(route[i], route[i + 1], seg - i), a = 0.3 + 0.15 * Math.sin(now * 3);
      halo(c, x, y, 5, "#ffb35a", a); dot(c, x, y, 1.1, `rgba(255,214,140,${a})`);
    } else {
      const q = (p - 0.72) / 0.28, [x, y] = lp(NUT.hips, [20, 101], Math.min(1, q * 1.6));
      const a = Math.sin(Math.min(1, q * 1.15) * Math.PI) * 0.9;
      halo(c, x, y, 9 + q * 5, "#ffcf6e", a * 0.6); dot(c, x, y, 2.1, `rgba(255,230,160,${a})`);
      // its rays, once it is out
      if (q > 0.5) {
        c.strokeStyle = `rgba(255,214,130,${a * 0.6})`; c.lineWidth = 0.4; c.beginPath();
        for (let i = 0; i < 9; i++) { const ang = Math.PI * (1.05 + i * 0.11), r0 = 3, r1 = 3 + (q - 0.5) * 22; c.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); c.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1); }
        c.stroke();
      }
    }
    c.restore();
    void P;
  },
};

// ================================================================================================ THE APEX, right
// The capstone is a cockpit, and here is its window: raked with the face of the pyramid, struts along the slope, and
// through it the night going by, and the rim of a world below. Under it the console, its scope sweeping.
const WIN = (w: Geo): P2[] => [[6, 17], [w.xout(17) - 10, 17], [w.xout(84) - 10, 84], [6, 84]];
const WORLD = { x: 10, y: 240, r: 175 };
const cockpit: Piece = {
  paint(g, w) {
    const c = g.c, P = g.P, R = g.R, win = WIN(w);
    // ---- the hull around the window: plates, rivets, the seams lit
    const wall = c.createLinearGradient(0, TOP, 0, B1);
    wall.addColorStop(0, mixHex(P.hull, "#000000", 0.25)); wall.addColorStop(1, mixHex(P.hull, "#000000", 0.45));
    path(c, w.poly); c.fillStyle = rgba(mixHex(P.hull, "#000000", 0.3), 0.85); c.fill();
    c.strokeStyle = "rgba(4,8,12,0.7)"; c.lineWidth = 0.5; c.beginPath();
    for (const y of [36, 62, 88]) { c.moveTo(0, y); c.lineTo(160, y); }
    for (let x = 18; x < 160; x += 22) { c.moveTo(x, TOP); c.lineTo(x, B1); }
    c.stroke();
    g.gl.strokeStyle = rgba(P.teal, 0.16); g.gl.lineWidth = 0.4; g.gl.beginPath(); for (const y of [36.6, 62.6]) { g.gl.moveTo(0, y); g.gl.lineTo(160, y); } g.gl.stroke();
    // the frame: a thick raked bezel
    const grow = (pts: P2[], d: number): P2[] => {
      // pushes the window's outline out by d (its edges are straight, so it is enough to move each edge out)
      const k = w.k, nn = w.nn;
      return [[pts[0][0] - d, pts[0][1] - d], [pts[1][0] + d * (nn - k), pts[1][1] - d], [pts[2][0] + d * (nn + k), pts[2][1] + d], [pts[3][0] - d, pts[3][1] + d]];
    };
    const f1 = grow(win, 4.2), f2 = grow(win, 1.2);
    const fg = c.createLinearGradient(0, 12, 40, 92); fg.addColorStop(0, "#7a8aa0"); fg.addColorStop(0.45, "#3d4a5c"); fg.addColorStop(1, "#1a222e");
    path(c, f1); c.fillStyle = fg; c.fill(); c.strokeStyle = P.black; c.lineWidth = 0.7; c.stroke();
    path(c, f2); c.fillStyle = "#121820"; c.fill();
    c.strokeStyle = rgba(P.gold, 0.55); c.lineWidth = 0.45; path(c, grow(win, 3.4)); c.stroke();
    // rivets round the bezel
    const fr = grow(win, 2.7);
    for (let e = 0; e < 4; e++) {
      const a = fr[e], b = fr[(e + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 6));
      for (let i = 0; i < n; i++) { const [x, y] = lp(a, b, (i + 0.5) / n); dot(c, x, y, 0.55, "#0a0e14"); dot(c, x - 0.15, y - 0.15, 0.25, "rgba(220,235,255,0.5)"); }
    }
    // ---- the glass: night, a haze of far stars, the world's rim
    c.save(); path(c, win); c.clip();
    const sky = c.createLinearGradient(0, 17, 30, 84); sky.addColorStop(0, "#02040a"); sky.addColorStop(0.6, "#040b16"); sky.addColorStop(1, "#08202a");
    c.fillStyle = sky; c.fillRect(0, 10, 160, 80);
    for (const [x, y, r, col] of [[70, 34, 26, "rgba(90,60,150,0.12)"], [40, 50, 20, "rgba(40,170,170,0.08)"], [96, 60, 18, "rgba(120,70,140,0.08)"]] as const) {
      const ng = c.createRadialGradient(x, y, 0, x, y, r); ng.addColorStop(0, col); ng.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = ng; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 70; i++) { const x = 6 + R() * 105, y = 17 + R() * 67; c.fillStyle = `rgba(220,240,255,${0.15 + R() * 0.45})`; c.fillRect(x, y, 0.35, 0.35); }
    // the world: dark, banded, its night side away from us
    const { x: wx, y: wy, r: wr } = WORLD;
    const pg = c.createRadialGradient(wx + 30, wy - wr + 10, 10, wx, wy, wr);
    pg.addColorStop(0, "#1a4f5c"); pg.addColorStop(0.06, "#0f3340"); pg.addColorStop(0.2, "#061822"); pg.addColorStop(1, "#02070c");
    c.fillStyle = pg; c.beginPath(); c.arc(wx, wy, wr, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.arc(wx, wy, wr, 0, TAU); c.clip();
    c.lineWidth = 0.6;
    for (let i = 1; i < 7; i++) { c.strokeStyle = `rgba(${i % 2 ? "120,200,200" : "0,0,0"},${i % 2 ? 0.07 : 0.2})`; c.beginPath(); c.arc(wx + 6, wy + 4, wr - i * 2.6, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    // a storm, and the lights of something on the night side
    c.fillStyle = "rgba(160,230,230,0.08)"; c.beginPath(); c.ellipse(52, 74, 5, 1.6, -0.25, 0, TAU); c.fill();
    for (const [x, y] of [[24, 77], [27, 79], [31, 78.5], [36, 81], [18, 80]]) { c.fillStyle = "rgba(255,190,110,0.7)"; c.fillRect(x, y, 0.4, 0.4); g.gl.fillStyle = "rgba(255,190,110,0.5)"; g.gl.fillRect(x - 0.2, y - 0.2, 0.8, 0.8); }
    c.restore();
    // the air along its rim
    c.strokeStyle = "rgba(120,240,230,0.75)"; c.lineWidth = 0.55; c.beginPath(); c.arc(wx, wy, wr, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    g.gl.save(); path(g.gl, win); g.gl.clip();
    g.gl.strokeStyle = "rgba(80,230,220,0.45)"; g.gl.lineWidth = 3.2; g.gl.beginPath(); g.gl.arc(wx, wy, wr + 1, Math.PI * 1.05, Math.PI * 1.95); g.gl.stroke();
    g.gl.strokeStyle = "rgba(80,230,220,0.18)"; g.gl.lineWidth = 8; g.gl.beginPath(); g.gl.arc(wx, wy, wr + 3, Math.PI * 1.05, Math.PI * 1.95); g.gl.stroke();
    g.gl.restore();
    c.restore();
    // ---- struts along the slope, and the glass's sheen
    c.save(); path(c, win); c.clip();
    for (const o of [32, 64]) {
      const a: P2 = [w.xout(10) - 10 - o, 10], b: P2 = [w.xout(90) - 10 - o, 90];
      c.strokeStyle = "#0c1118"; c.lineWidth = 3.4; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
      c.strokeStyle = "#4a5a6e"; c.lineWidth = 2.2; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
      c.strokeStyle = "rgba(220,235,255,0.35)"; c.lineWidth = 0.4; c.beginPath(); c.moveTo(a[0] - 0.7, a[1]); c.lineTo(b[0] - 0.7, b[1]); c.stroke();
    }
    c.fillStyle = "rgba(200,240,255,0.045)";
    for (const [x, wd] of [[30, 9], [44, 3], [78, 6]]) { c.beginPath(); c.moveTo(x, 17); c.lineTo(x + wd, 17); c.lineTo(x + wd - 30, 84); c.lineTo(x - 30, 84); c.closePath(); c.fill(); }
    c.restore();
    // ---- the console under the window
    const desk: P2[] = [[3, 89], [w.xout(89) - 7, 89], [w.xout(107) - 6, 107], [3, 107]];
    const dg = c.createLinearGradient(0, 89, 0, 107); dg.addColorStop(0, "#55657a"); dg.addColorStop(0.12, "#2a3442"); dg.addColorStop(1, "#10151d");
    path(c, desk); c.fillStyle = dg; c.fill(); c.strokeStyle = P.black; c.lineWidth = 0.6; c.stroke();
    c.fillStyle = rgba(P.gold, 0.7); c.fillRect(3, 89, w.xout(89) - 10, 0.5);
    c.fillStyle = "rgba(0,0,0,0.35)"; c.fillRect(3, 104.5, w.xout(105) - 9, 2.5);
    // its scope
    c.fillStyle = "#04080c"; c.beginPath(); c.arc(20, 97.5, 6, 0, TAU); c.fill(); c.strokeStyle = "#6b7b90"; c.lineWidth = 0.8; c.stroke();
    c.strokeStyle = rgba(P.teal, 0.35); c.lineWidth = 0.3; c.beginPath(); c.arc(20, 97.5, 4, 0, TAU); c.moveTo(22, 97.5); c.arc(20, 97.5, 2, 0, TAU); c.moveTo(14, 97.5); c.lineTo(26, 97.5); c.moveTo(20, 91.5); c.lineTo(20, 103.5); c.stroke();
    // rows of keys, some lit
    for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) {
      const x = 33 + i * 4.6 + r * 1.2, y = 93.5 + r * 4.4, lit = R() < 0.45;
      c.fillStyle = "#0b1016"; c.fillRect(x - 0.3, y - 0.3, 3.2, 2.2);
      c.fillStyle = lit ? "#7ff0e2" : "#24343c"; c.fillRect(x, y, 2.6, 1.6);
      if (lit) { g.gl.fillStyle = "rgba(90,240,225,0.55)"; g.gl.fillRect(x - 0.4, y - 0.4, 3.4, 2.4); }
    }
    // the slots of its gauges
    for (let i = 0; i < 4; i++) { c.fillStyle = "#05090d"; c.fillRect(76 + i * 4.2, 92.5, 2.4, 10); c.strokeStyle = "#4a5a6e"; c.lineWidth = 0.3; c.strokeRect(76 + i * 4.2, 92.5, 2.4, 10); }
    // a lit strip along the sill
    c.fillStyle = "#0b1218"; c.fillRect(6, 85.5, w.xout(86) - 16, 1.4);
    g.gl.fillStyle = rgba(P.teal, 0.5); g.gl.fillRect(8, 85.8, w.xout(86) - 20, 0.8);
    // a gold eye over the window's head, where the slope meets the ceiling
    const ex = 15, ey = 13.2;
    c.fillStyle = P.gold; c.beginPath(); c.moveTo(ex - 4.5, ey); c.quadraticCurveTo(ex, ey - 3, ex + 4.5, ey); c.quadraticCurveTo(ex, ey + 2.6, ex - 4.5, ey); c.fill();
    c.strokeStyle = P.line; c.lineWidth = 0.35; c.stroke(); dot(c, ex, ey, 1, P.black);
    dot(g.gl, ex, ey, 0.5, "#c8fff6"); halo(g.gl, ex, ey, 4.5, P.teal, 0.5);
  },
  live(c, w, now, P) {
    const win = WIN(w);
    c.save(); path(c, win); c.clip();
    c.globalCompositeOperation = "lighter";
    // the night going by: the near stars slide down past the glass as the ship climbs
    const R = rng(777);
    const { x: wx, y: wy, r: wr } = WORLD;
    for (let i = 0; i < 38; i++) {
      const x0 = R() * 120, y0 = R(), v = 0.6 + R() * 2.2, b = 0.3 + R() * 0.7, ph = R() * TAU;
      const y = 14 + (((y0 * 74 + now * v) % 74) + 74) % 74, x = x0 + (y - 14) * 0.18;
      if (Math.hypot(x - wx, y - wy) < wr + 0.5) continue;
      const a = b * (0.65 + 0.35 * Math.sin(now * 2 + ph));
      c.fillStyle = `rgba(225,245,255,${a})`; c.fillRect(x, y, 0.45 + v * 0.06, 0.45 + v * 0.22);
    }
    c.restore();
    c.save(); c.globalCompositeOperation = "lighter";
    // the scope's sweep, and what it finds
    const ang = now * 1.3, sx = 20, sy = 97.5;
    for (let i = 0; i < 6; i++) {
      const a = ang - i * 0.12; c.strokeStyle = `rgba(90,240,220,${0.6 * (1 - i / 6)})`; c.lineWidth = 0.4;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a) * 5.6, sy + Math.sin(a) * 5.6); c.stroke();
    }
    const blip = 2.2, bd = ((ang - blip) % TAU + TAU) % TAU;
    if (bd < 2.5) dot(c, sx + Math.cos(blip) * 3.4, sy + Math.sin(blip) * 3.4, 0.55, `rgba(255,200,120,${1 - bd / 2.5})`);
    // the gauges rise and fall
    for (let i = 0; i < 4; i++) {
      const h = 2 + 7 * (0.5 + 0.5 * Math.sin(now * (0.5 + i * 0.23) + i * 1.9));
      c.fillStyle = i === 2 ? "rgba(255,176,80,0.75)" : "rgba(80,230,215,0.7)"; c.fillRect(76.4 + i * 4.2, 102.2 - h, 1.6, h);
    }
    // one key that asks for attention
    const on = Math.sin(now * 3.1) > 0.2;
    if (on) { c.fillStyle = "rgba(255,170,70,0.9)"; c.fillRect(33 + 6 * 4.6 + 1.2, 97.9, 2.6, 1.6); halo(c, 33 + 6 * 4.6 + 2.5, 98.7, 4, "#ffae50", 0.5); }
    c.restore();
    void P;
  },
};

// ================================================================================================ FLOOR 8, left
// The river of the sky runs up the slope from the foot of the wall to the capstone, and the barque climbs it with the
// capstone aboard, a steersman at the oar. Heh, who is millions of years, kneels under the river and holds it up.
const RIV = { d0: 27, d1: 41 };
const BOAT = { a0: 46, a1: 116, keel: 27, deck: 22.5 };
const heh: Piece = {
  paint(g, w) {
    const c = g.c, P = g.P, R = g.R;
    // ---- the river, in the slope's own frame
    c.save(); w.slope(c);
    g.gl.save(); w.slope(g.gl);
    const L = w.len + 30;
    c.fillStyle = P.lapis; c.fillRect(-10, RIV.d0, L, RIV.d1 - RIV.d0);
    const rg = c.createLinearGradient(0, RIV.d0, 0, RIV.d1); rg.addColorStop(0, "rgba(255,255,255,0.06)"); rg.addColorStop(1, "rgba(0,0,0,0.25)");
    c.fillStyle = rg; c.fillRect(-10, RIV.d0, L, RIV.d1 - RIV.d0);
    // water as the painters wrote it: rows of zigzags
    [[30.6, P.blue], [34, P.green], [37.4, P.blue]].forEach(([d, col], i) => {
      c.strokeStyle = col as string; c.lineWidth = 0.6; c.beginPath();
      for (let a = -10 + i * 1.7, k = 0; a < L; a += 2.6, k++) { const y = (d as number) + (k % 2 ? 1.2 : -1.2); k ? c.lineTo(a, y) : c.moveTo(a, y); }
      c.stroke();
    });
    for (let i = 0; i < 40; i++) { const a = R() * L - 10, d = RIV.d0 + 1 + R() * (RIV.d1 - RIV.d0 - 2); dot(c, a, d, 0.3, "rgba(240,250,255,0.6)"); halo(g.gl, a, d, 1.3, "#dffcff", 0.35); }
    for (const [d, wd, col] of [[RIV.d0 - 0.4, 0.6, P.black], [RIV.d0 + 0.3, 0.5, P.gold], [RIV.d1 - 0.3, 0.5, P.gold], [RIV.d1 + 0.4, 0.6, P.black]] as const) {
      c.fillStyle = col; c.fillRect(-10, d - wd / 2, L, wd);
    }
    g.gl.fillStyle = rgba(P.teal, 0.25); g.gl.fillRect(-10, RIV.d0 + 0.8, L, 0.6); g.gl.fillRect(-10, RIV.d1 - 1.4, L, 0.6);
    // ---- the barque: "up" is toward the slope, -d
    const { a0, a1, keel, deck } = BOAT;
    const hull = () => {
      c.beginPath(); c.moveTo(a0, keel - 12);
      c.quadraticCurveTo(a0 + 4, keel + 0.3, a0 + 18, keel + 0.5); c.lineTo(a1 - 18, keel + 0.5);
      c.quadraticCurveTo(a1 - 4, keel + 0.3, a1, keel - 18);
      c.quadraticCurveTo(a1 - 7, deck + 0.2, a1 - 20, deck); c.lineTo(a0 + 18, deck);
      c.quadraticCurveTo(a0 + 7, deck, a0, keel - 12); c.closePath();
    };
    c.fillStyle = P.gold; hull(); c.fill();
    c.save(); hull(); c.clip();
    c.fillStyle = P.red; c.fillRect(a0, deck + 1.4, a1 - a0, 1.1);
    c.fillStyle = P.blue; c.fillRect(a0, deck + 2.9, a1 - a0, 0.9);
    c.fillStyle = "rgba(0,0,0,0.22)"; c.fillRect(a0, keel - 1.2, a1 - a0, 2);
    // the hull is plate, up here: seams across it
    c.strokeStyle = rgba(P.line, 0.5); c.lineWidth = 0.3; c.beginPath(); for (let a = a0 + 8; a < a1; a += 6) { c.moveTo(a, deck); c.lineTo(a, keel + 1); } c.stroke();
    c.restore();
    c.strokeStyle = P.line; c.lineWidth = g.lw; hull(); c.stroke();
    // the prow: a papyrus umbel, and a lamp hung from it
    const [px, py] = [a1, keel - 18];
    c.strokeStyle = P.green; c.lineWidth = 0.45; c.beginPath();
    for (let i = -3; i <= 3; i++) { const an = -Math.PI / 2 + 0.55 + i * 0.2; c.moveTo(px, py); c.lineTo(px + Math.cos(an) * 5, py + Math.sin(an) * 5); } c.stroke();
    c.fillStyle = P.green; c.beginPath(); c.arc(px, py, 5, -Math.PI / 2 + 0.55 - 0.65, -Math.PI / 2 + 0.55 + 0.65); c.lineTo(px, py); c.closePath(); c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1;
    c.strokeStyle = P.line; c.lineWidth = 0.35; c.beginPath(); c.moveTo(px - 1, py + 1); c.lineTo(px - 3.5, py + 6); c.stroke();
    // the stern: post, and the long steering oar
    c.strokeStyle = P.line; c.lineWidth = 1.4; c.lineCap = "round"; c.beginPath(); c.moveTo(a0 + 9, deck - 9); c.lineTo(a0 - 1, keel + 6); c.stroke();
    c.strokeStyle = P.ochre; c.lineWidth = 0.8; c.beginPath(); c.moveTo(a0 + 9, deck - 9); c.lineTo(a0 - 1, keel + 6); c.stroke();
    c.lineCap = "butt";
    c.fillStyle = P.ochre; c.beginPath(); c.ellipse(a0 - 0.5, keel + 6.5, 1.4, 3.4, -0.6, 0, TAU); c.fill(); c.strokeStyle = P.line; c.lineWidth = 0.35; c.stroke();
    c.fillStyle = P.line; c.fillRect(a0 + 10, deck - 8, 1, 8);
    // the shrine amidships, and under its canopy, the capstone
    const s0 = 72, s1 = 94, roof = deck - 12;
    c.fillStyle = P.line; c.fillRect(s0, roof, 1, deck - roof); c.fillRect(s1 - 1, roof, 1, deck - roof);
    c.fillStyle = P.gold; c.beginPath(); c.moveTo(s0 - 1.5, roof + 1); c.lineTo(s1 + 1.5, roof + 1); c.lineTo(s1 + 2.5, roof - 1.6); c.lineTo(s0 - 2.5, roof - 1.6); c.closePath(); c.fill();
    c.strokeStyle = P.line; c.lineWidth = 0.4; c.stroke();
    for (let i = 0; i < 6; i++) { c.fillStyle = [P.red, P.blue, P.green][i % 3]; c.fillRect(s0 + 0.5 + i * 3.6, roof - 1.2, 2.2, 1.4); }
    const cx = (s0 + s1) / 2, cy = roof + 2.2;
    const cg = c.createLinearGradient(s0 + 4, 0, s1 - 4, 0); cg.addColorStop(0, "#f6dd94"); cg.addColorStop(0.5, P.gold); cg.addColorStop(0.52, mixHex(P.gold, "#000000", 0.25)); cg.addColorStop(1, mixHex(P.gold, "#000000", 0.35));
    c.fillStyle = cg; c.beginPath(); c.moveTo(s0 + 3.5, deck); c.lineTo(cx, cy); c.lineTo(s1 - 3.5, deck); c.closePath(); c.fill();
    c.strokeStyle = P.line; c.lineWidth = 0.4; c.stroke();
    // its seam of light, as the capstone on the pyramid has
    c.strokeStyle = P.teal; c.lineWidth = 0.35; c.beginPath(); c.moveTo(cx, cy + 2); c.lineTo(cx, deck - 1.5); c.moveTo(cx - 3.2, deck - 1.5); c.lineTo(cx + 3.2, deck - 1.5); c.stroke();
    g.gl.strokeStyle = rgba(P.teal, 0.8); g.gl.lineWidth = 0.8; g.gl.beginPath(); g.gl.moveTo(cx, cy + 2); g.gl.lineTo(cx, deck - 1.5); g.gl.moveTo(cx - 3.2, deck - 1.5); g.gl.lineTo(cx + 3.2, deck - 1.5); g.gl.stroke();
    halo(g.gl, cx, cy + 4, 9, P.teal, 0.3);
    // the steersman, at the oar
    {
      const fx = a0 + 13;
      limb(g, [[fx, deck], [fx - 0.6, deck - 5.5]], 1.3, P.god); limb(g, [[fx + 1.6, deck], [fx + 1, deck - 5.5]], 1.3, P.god);
      c.fillStyle = P.white; c.beginPath(); c.moveTo(fx - 1.6, deck - 5); c.lineTo(fx + 2.8, deck - 5); c.lineTo(fx + 2.4, deck - 8.4); c.lineTo(fx - 1.2, deck - 8.4); c.closePath(); c.fill(); c.strokeStyle = P.line; c.lineWidth = 0.3; c.stroke();
      limb(g, [[fx + 0.6, deck - 8.4], [fx + 0.4, deck - 13]], 2.4, P.god);
      limb(g, [[fx + 0.4, deck - 12.5], [fx - 2.8, deck - 10.5], [a0 + 8, deck - 7.5]], 0.9, P.god);
      c.fillStyle = P.gold; c.fillRect(fx - 1, deck - 13.4, 2.8, 0.8);
      head(g, fx + 0.9, deck - 13.4, 6.2, -0.2, 1);
    }
    c.restore(); g.gl.restore();

    // ---- Heh, kneeling under the river, holding it up
    {
      const kx = 26;
      // the palm ribs he holds, notched for the years: one up the inner side, curling out under the river; one short
      const rib = (pts: P2[], notch: number) => {
        c.lineCap = "round";
        c.strokeStyle = P.line; c.lineWidth = 2.6; c.beginPath(); c.moveTo(...pts[0]); c.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); c.stroke();
        c.strokeStyle = P.green; c.lineWidth = 1.5; c.beginPath(); c.moveTo(...pts[0]); c.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); c.stroke();
        c.lineCap = "butt";
        c.strokeStyle = P.line; c.lineWidth = 0.35; c.beginPath();
        for (let i = 1; i < notch; i++) {
          const t = i / notch, u = 1 - t;
          const x = u * u * u * pts[0][0] + 3 * u * u * t * pts[1][0] + 3 * u * t * t * pts[2][0] + t * t * t * pts[3][0];
          const y = u * u * u * pts[0][1] + 3 * u * u * t * pts[1][1] + 3 * u * t * t * pts[2][1] + t * t * t * pts[3][1];
          c.moveTo(x - 1.1, y); c.lineTo(x + 0.2, y + 0.4);
        }
        c.stroke();
      };
      // where the river's underside runs, at a height m (map units across from the inner side)
      const under = (m: number) => w.xout(m) - RIV.d1 * w.nn - 1.5;
      rib([[8, 108], [7, 70], [6, 42], [under(32) + 0.5, 31]], 16);
      rib([[50, 108], [51, 96], [52, 90], [under(78) - 0.6, 78.5]], 7);
      // the shen ring and the tadpole at the foot of the long one
      c.strokeStyle = P.gold; c.lineWidth = 0.8; c.beginPath(); c.arc(8, 106.8, 2, 0, TAU); c.stroke();
      // legs folded under him, knees forward (outward)
      limb(g, [[kx - 7, 108.6], [kx + 13, 108.6]], 3.4, P.god);
      limb(g, [[kx - 3, 103], [kx + 13, 105.5]], 4.4, P.god);
      dot(c, kx - 8.6, 109.2, 1.4, P.god);
      // kilt, body, collar
      c.fillStyle = P.white; c.beginPath(); c.moveTo(kx - 6, 99); c.lineTo(kx + 4, 99.5); c.lineTo(kx + 12, 106.5); c.lineTo(kx - 6, 106); c.closePath(); c.fill();
      c.strokeStyle = P.line; c.lineWidth = g.lw * 0.8; c.stroke();
      c.strokeStyle = rgba(P.line, 0.35); c.lineWidth = 0.25; c.beginPath(); for (let i = 1; i < 5; i++) { c.moveTo(kx - 4 + i * 2.4, 99.8); c.lineTo(kx - 2 + i * 3.4, 106); } c.stroke();
      c.fillStyle = P.gold; c.fillRect(kx - 6, 98.6, 10.4, 1.2);
      // both arms up, a hand to each rib (drawn first: the body overlaps where they join)
      limb(g, [[kx - 5.2, 86.8], [kx - 11, 80.5], [9.4, 70.5]], 2, P.god);
      limb(g, [[kx + 4.6, 87], [kx + 13, 94], [50.6, 93]], 2, P.god);
      dot(c, 9.6, 70.4, 1.5, P.god); dot(c, 50.8, 92.8, 1.5, P.god);
      // the body, as the painters showed it: both shoulders broad to us, narrow at the waist
      c.fillStyle = P.god; c.beginPath(); c.moveTo(kx - 6.4, 86); c.quadraticCurveTo(kx - 0.5, 84.6, kx + 5.6, 86.2);
      c.lineTo(kx + 3, 93); c.quadraticCurveTo(kx + 2.4, 96.5, kx + 2.6, 99); c.lineTo(kx - 3.6, 99); c.quadraticCurveTo(kx - 3.4, 95, kx - 4.2, 92.5); c.closePath(); c.fill();
      c.strokeStyle = P.line; c.lineWidth = g.lw; c.stroke();
      c.strokeStyle = rgba(P.line, 0.4); c.lineWidth = 0.3; c.beginPath(); c.moveTo(kx - 0.6, 89); c.lineTo(kx - 0.4, 96); c.stroke();
      for (const [r, col] of [[5, P.gold], [4.1, P.red], [3.2, P.blue], [2.4, P.gold]] as const) { c.strokeStyle = col; c.lineWidth = 0.75; c.beginPath(); c.arc(kx - 0.4, 84.6, r, 0.25, Math.PI - 0.25); c.stroke(); }
      head(g, kx - 0.2, 83.6, 12, -0.22, 1);
    }
    // a few stars in the dark between
    for (const [x, y, r] of [[36, 62, 0.9], [22, 54, 0.7], [40, 74, 0.6], [17, 40, 0.75]]) { c.fillStyle = P.gold; star5(c, x, y, r, 0.3); c.fill(); halo(g.gl, x, y, r * 2.4, "#ffe7a0", 0.3); }
  },
  live(c, w, now, P) {
    c.save(); w.slope(c); c.globalCompositeOperation = "lighter";
    // the river runs uphill: glints carried up it toward the capstone
    const R = rng(4242), L = w.len + 20;
    for (let i = 0; i < 16; i++) {
      const v = 3 + R() * 5, d = RIV.d0 + 2 + R() * (RIV.d1 - RIV.d0 - 4), a = ((R() * L + now * v) % L) - 5;
      const f = Math.sin(Math.max(0, Math.min(1, a / L)) * Math.PI);
      halo(c, a, d, 2.2, "#bffcf4", 0.55 * f); c.fillStyle = `rgba(230,255,252,${0.8 * f})`; c.fillRect(a - 0.6, d - 0.2, 1.2, 0.4);
    }
    // the lamp at the prow
    const lx = BOAT.a1 - 3.6, ly = BOAT.keel - 12, b = 0.65 + 0.35 * Math.sin(now * 2.2);
    halo(c, lx, ly, 6, P.teal, 0.5 * b); dot(c, lx, ly, 0.9, `rgba(220,255,250,${0.6 + 0.4 * b})`);
    c.restore();
  },
};

// ================================================================================================ FLOOR 8, right
// Over the stair the plaster has been opened along its whole run, and in the cut three conduits climb with the steps
// toward the Apex, through a manifold made as a djed, the backbone of Osiris. Light runs up them.
const CONDUITS: [number, number][] = [[19.5, 2.6], [27.5, 2], [35.5, 3]];
const DJED = { a0: 76, a1: 104 };
const conduits: Piece = {
  paint(g, w) {
    const c = g.c, P = g.P, R = g.R;
    c.save(); w.slope(c); g.gl.save(); w.slope(g.gl);
    const L = w.len + 30;
    // the plaster that is left, with stars painted on it, on the side of the slope
    c.fillStyle = rgba(P.lapis, 0.9); c.fillRect(-10, 6, L, 9);
    for (let a = -6, i = 0; a < L; a += 5.2, i++) { c.fillStyle = P.gold; star5(c, a, i % 2 ? 9.2 : 11.8, 1.15, 0.15); c.fill(); }
    // the cut: dark, deep, ribbed
    const top = jag(R, [-10, 14], [L, 14], 40, 1.1), bot = jag(R, [L, 44], [-10, 44], 40, 1.2);
    const cut = () => path(c, [...top, ...bot]);
    const cg = c.createLinearGradient(0, 14, 0, 44); cg.addColorStop(0, "#03070b"); cg.addColorStop(0.5, "#0a141c"); cg.addColorStop(1, "#03070b");
    cut(); c.fillStyle = cg; c.fill();
    c.save(); cut(); c.clip();
    c.strokeStyle = "rgba(120,160,180,0.12)"; c.lineWidth = 0.6; c.beginPath(); for (let a = -8; a < L; a += 4.5) { c.moveTo(a, 13); c.lineTo(a, 46); } c.stroke();
    // the conduits
    for (const [d, r] of CONDUITS) {
      const tg = c.createLinearGradient(0, d - r, 0, d + r); tg.addColorStop(0, "#8b9bb0"); tg.addColorStop(0.35, "#4c5a6c"); tg.addColorStop(1, "#141a22");
      c.fillStyle = "#05080c"; c.fillRect(-10, d - r - 0.5, L, r * 2 + 1);
      c.fillStyle = tg; c.fillRect(-10, d - r, L, r * 2);
      c.fillStyle = "rgba(230,245,255,0.25)"; c.fillRect(-10, d - r * 0.6, L, 0.35);
      g.gl.fillStyle = rgba(P.teal, 0.18); g.gl.fillRect(-10, d - 0.3, L, 0.6);
    }
    // clamps across them, gold, bolted to the cut's sides
    for (let a = 6; a < L; a += 17) {
      if (a > DJED.a0 - 6 && a < DJED.a1 + 4) continue;
      c.fillStyle = "#05080c"; c.fillRect(a - 0.4, 15, 3, 28);
      c.fillStyle = P.gold; c.fillRect(a, 15, 2.2, 28);
      c.fillStyle = "rgba(255,240,200,0.35)"; c.fillRect(a, 15, 0.4, 28);
      dot(c, a + 1.1, 16.3, 0.45, P.line); dot(c, a + 1.1, 41.7, 0.45, P.line);
    }
    c.restore();
    // the broken edges of the plaster catch the light
    c.strokeStyle = rgba(P.white, 0.3); c.lineWidth = 0.4; path(c, top, false); c.stroke(); path(c, bot, false); c.stroke();
    c.strokeStyle = P.black; c.lineWidth = 0.5; c.beginPath(); top.forEach(([x, y], i) => (i ? c.lineTo(x, y + 0.5) : c.moveTo(x, y + 0.5))); c.stroke();
    // ---- the djed: a pillar along the slope, its four bars toward the Apex; the conduits pass through it
    const { a0, a1 } = DJED;
    const shaft = () => { c.beginPath(); c.moveTo(a0, 21); c.lineTo(a1 - 10, 22.5); c.lineTo(a1 - 10, 32.5); c.lineTo(a0, 34); c.closePath(); };
    const sg = c.createLinearGradient(0, 20, 0, 35); sg.addColorStop(0, P.gold); sg.addColorStop(1, mixHex(P.gold, "#000000", 0.4));
    c.fillStyle = sg; shaft(); c.fill(); c.strokeStyle = P.line; c.lineWidth = 0.5; c.stroke();
    c.fillStyle = P.blue; c.fillRect(a0 + 1.6, 23, 1.2, 9.2); c.fillStyle = P.red; c.fillRect(a0 + 4, 23, 0.8, 9.2);
    // the capital, flaring, and its four bars
    c.fillStyle = mixHex(P.gold, "#000000", 0.15); c.beginPath(); c.moveTo(a1 - 10, 22.5); c.lineTo(a1 - 7, 18); c.lineTo(a1 - 7, 37); c.lineTo(a1 - 10, 32.5); c.closePath(); c.fill(); c.stroke();
    for (let i = 0; i < 4; i++) {
      const a = a1 - 7 + i * 2.2;
      c.fillStyle = P.line; c.fillRect(a, 15.2, 1.8, 23.6);
      c.fillStyle = i % 2 ? P.green : P.blue; c.fillRect(a + 0.25, 15.6, 1.3, 22.8);
      g.gl.fillStyle = rgba(P.teal, 0.45); g.gl.fillRect(a + 0.5, 16, 0.6, 22);
    }
    c.fillStyle = P.gold; c.fillRect(a1 + 1.8, 17, 1.4, 20);
    c.restore(); g.gl.restore();
  },
  live(c, w, now, P) {
    c.save(); w.slope(c); c.globalCompositeOperation = "lighter";
    const L = w.len + 20;
    // light climbing the conduits, a beat apart; the djed's bars take it up as it passes through
    let flare = 0;
    CONDUITS.forEach(([d, r], j) => {
      for (let k = 0; k < 2; k++) {
        const a = ((now * (16 + j * 3) + j * 37 + k * L * 0.5) % (L + 20)) - 10;
        const g = c.createLinearGradient(a - 14, 0, a + 2, 0); g.addColorStop(0, "rgba(80,230,215,0)"); g.addColorStop(1, "rgba(150,255,240,0.55)");
        c.fillStyle = g; c.fillRect(a - 14, d - r * 0.7, 16, r * 1.4);
        halo(c, a + 1, d, r * 2.4, "#bffcf4", 0.45);
        flare = Math.max(flare, 1 - Math.abs(a - (DJED.a1 - 2)) / 10);
      }
    });
    if (flare > 0) {
      for (let i = 0; i < 4; i++) { c.fillStyle = rgba(P.teal, 0.35 * flare); c.fillRect(DJED.a1 - 7 + i * 2.2, 15.4, 1.8, 23.2); }
      halo(c, DJED.a1 - 3, 27, 16, P.teal, 0.25 * flare);
    }
    c.restore();
  },
};

// ================================================================================================ FLOOR 7, left
// Above the stair, a goddess kneels with her wings forward over it, the upper raised to the ceiling. The plaster has
// cracked across her wings, and through the crack the engine behind the wall can be seen breathing.
const CRACK: P2[] = [[10, 11], [5, 18], [-1, 22], [-7, 29], [-13, 33], [-19, 40], [-25, 45], [-31, 52], [-37, 56], [-44, 61], [-52, 66]];
const CRACK2: P2[] = [[-40, 96], [-33, 90], [-27, 87], [-22, 81], [-16, 77], [-11, 70]];
let CRACKS: P2[][] = [];
/** A wing, in the painters' way: one long leading edge, red with gold scales, a blue band of coverts, then the long
 *  flight feathers, swept toward the tip, each its own. S the shoulder, C1 the bend, T the tip. */
function wing(g: G, S: P2, C1: P2, T: P2, width: number, n: number) {
  const c = g.c, P = g.P;
  const at = (t: number): P2 => { const u = 1 - t; return [u * u * S[0] + 2 * u * t * C1[0] + t * t * T[0], u * u * S[1] + 2 * u * t * C1[1] + t * t * T[1]]; };
  const nrm = (t: number): P2 => { const u = 1 - t, dx = 2 * u * (C1[0] - S[0]) + 2 * t * (T[0] - C1[0]), dy = 2 * u * (C1[1] - S[1]) + 2 * t * (T[1] - C1[1]); const l = Math.hypot(dx, dy); return [-dy / l, dx / l]; };
  // the feathers hang toward the floor
  const side = nrm(0.5)[1] > 0 ? 1 : -1;
  const off = (t: number, d: number): P2 => { const p = at(t), q = nrm(t); return [p[0] + q[0] * d * side, p[1] + q[1] * d * side]; };
  const wd = (t: number) => width * (1 - t * 0.78);
  // the flight feathers: a fan of blades, each from the coverts out to a rounded tip swept toward the wing's tip
  const tip = (i: number): P2 => { const t = Math.min(1, (i + 0.9) / n); return off(t, wd(t) * 1.04); };
  const root = (i: number): P2 => { const t = Math.min(1, i / n); return off(t, wd(t) * 0.3); };
  const notch = (i: number): P2 => { const t = Math.min(1, i / n); return off(t, wd(t) * 0.84); };
  for (let i = n - 1; i >= 0; i--) {
    const r0 = root(i), r1 = root(i + 1), n0 = notch(i), n1 = notch(i + 1), tp = tip(i);
    c.beginPath(); c.moveTo(...r0); c.lineTo(...n0); c.quadraticCurveTo(tp[0], tp[1], n1[0], n1[1]); c.lineTo(...r1); c.closePath();
    c.fillStyle = i % 2 ? P.green : mixHex(P.green, P.blue, 0.4); c.fill();
    c.strokeStyle = P.line; c.lineWidth = 0.32; c.stroke();
    // its shaft
    c.strokeStyle = rgba(P.white, 0.25); c.lineWidth = 0.22; c.beginPath(); c.moveTo(...lp(r0, r1, 0.5)); c.lineTo(...lp(lp(n0, n1, 0.5), tp, 0.6)); c.stroke();
  }
  const band = (d0: number, d1: number, col: string) => {
    c.beginPath(); for (let i = 0; i <= 30; i++) { const t = i / 30; const p = off(t, wd(t) * d0); i ? c.lineTo(...p) : c.moveTo(...p); }
    for (let i = 30; i >= 0; i--) { const t = i / 30; c.lineTo(...off(t, wd(t) * d1)); }
    c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = P.line; c.lineWidth = 0.35; c.stroke();
  };
  // the coverts: a blue band, scalloped in rows
  band(0.12, 0.4, P.blue);
  c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = 0.25; c.beginPath();
  for (let row = 0; row < 2; row++) for (let i = 0; i < 30; i++) {
    const t0 = (i + row * 0.5) / 30, t1 = Math.min(1, t0 + 1 / 30), d = row ? 0.38 : 0.25;
    const a = off(t0, wd(t0) * d), b = off(t1, wd(t1) * d), m = off((t0 + t1) / 2, wd(t0) * (d + 0.08));
    c.moveTo(...a); c.quadraticCurveTo(m[0], m[1], b[0], b[1]);
  }
  c.stroke();
  // the leading edge, red, with a row of gold scales
  band(-0.03, 0.12, P.red);
  for (let i = 1; i < 26; i++) { const t = (i / 26) * 0.95, p = off(t, wd(t) * 0.045); dot(c, p[0], p[1], Math.max(0.28, wd(t) * 0.035), P.gold); }
  g.gl.strokeStyle = rgba(P.teal, 0.3); g.gl.lineWidth = 0.45; g.gl.beginPath(); g.gl.moveTo(...S); g.gl.quadraticCurveTo(C1[0], C1[1], T[0], T[1]); g.gl.stroke();
}
// The goddess stands at the foot of the slope facing in over the stair, her wings forward: the near one raised to the
// ceiling, the far one held out level over the steps. Her plaster has cracked across them and across her dress.
const goddess: Piece = {
  paint(g, w) {
    const c = g.c, P = g.P, R = g.R;
    const crack = (pts: P2[], wd: number) => {
      const up = pts.map(([x, y], i) => [x + wd * 0.45 + (R() - 0.5) * wd * 0.6, y - wd * 0.35 + (i % 2 ? 0.6 : -0.4)] as P2);
      const dn = pts.map(([x, y], i) => [x - wd * 0.45 + (R() - 0.5) * wd * 0.6, y + wd * 0.35 + (i % 2 ? -0.4 : 0.6)] as P2).reverse();
      return [...up, ...dn];
    };
    CRACKS = [crack(CRACK, 4.8), crack(CRACK2, 2.2)];
    // the far wing, level over the stair
    wing(g, [-3, 63], [-22, 60], [-47, 70.5], 13, 12);
    // ---- the goddess, facing in
    // feet
    for (const dx of [0, 2.2]) { c.fillStyle = P.god; c.beginPath(); c.moveTo(-9 + dx, 109.4); c.lineTo(1.5 + dx, 109.4); c.lineTo(1.5 + dx, 106.8); c.quadraticCurveTo(-5 + dx, 106.6, -9 + dx, 109.4); c.closePath(); c.fill(); c.strokeStyle = P.line; c.lineWidth = g.lw; c.stroke(); }
    // the sheath dress, red, a net of beads over it
    const dress = () => { c.beginPath(); c.moveTo(-5.5, 62); c.quadraticCurveTo(-7.5, 66, -6, 72); c.quadraticCurveTo(-4.6, 90, -7, 107.5); c.lineTo(4, 107.5); c.quadraticCurveTo(6.2, 88, 5.6, 76); c.quadraticCurveTo(5, 66, 3.8, 58); c.closePath(); };
    c.fillStyle = P.red; dress(); c.fill();
    c.save(); dress(); c.clip();
    c.strokeStyle = rgba(P.gold, 0.6); c.lineWidth = 0.3; c.beginPath();
    for (let k = -30; k < 30; k += 2.6) { c.moveTo(-10 + k, 70); c.lineTo(10 + k, 110); c.moveTo(10 + k, 70); c.lineTo(-10 + k, 110); }
    c.stroke();
    for (let y = 72; y < 107; y += 2.6) for (let x = -8; x < 8; x += 2.6) dot(c, x + ((y / 2.6) % 2 ? 1.3 : 0), y, 0.32, P.blue);
    c.fillStyle = rgba("#000000", 0.18); c.fillRect(1.5, 58, 6, 52);
    c.restore();
    c.strokeStyle = P.line; c.lineWidth = g.lw * 1.1; dress(); c.stroke();
    c.fillStyle = P.gold; c.fillRect(-6.4, 71, 12, 1.1);
    // her body above the dress, and a breast toward the stair
    c.fillStyle = P.god; c.beginPath(); c.moveTo(-5.5, 62); c.quadraticCurveTo(-8.6, 63.5, -6.5, 66.5); c.quadraticCurveTo(-6.4, 69, -6, 71); c.lineTo(5.6, 71); c.quadraticCurveTo(5, 62, 3.8, 57); c.lineTo(-3, 56.5); c.closePath(); c.fill();
    c.strokeStyle = P.line; c.lineWidth = g.lw; c.stroke();
    c.strokeStyle = P.gold; c.lineWidth = 0.5; c.beginPath(); c.moveTo(-3.5, 57.5); c.lineTo(-4.8, 71); c.moveTo(3, 57.5); c.lineTo(3.6, 71); c.stroke();
    // the near wing, raised to the ceiling
    wing(g, [-1, 58], [-28, 22], [-104, 15], 21, 20);
    // collar, neck, head, the throne she wears
    limb(g, [[0, 58], [0.4, 53]], 3.2, P.god);
    for (const [r, col] of [[5.2, P.gold], [4.2, P.blue], [3.2, P.red], [2.4, P.gold]] as const) { c.strokeStyle = col; c.lineWidth = 0.85; c.beginPath(); c.arc(0, 56.2, r, 0.15, Math.PI - 0.15); c.stroke(); }
    head(g, 0.2, 54, 15, 0.3, -1);
    {
      const tx = 4.4, ty = 41;
      c.fillStyle = P.gold; c.beginPath(); c.moveTo(tx - 3.2, ty); c.lineTo(tx - 3.2, ty - 5.6); c.lineTo(tx - 1, ty - 5.6); c.lineTo(tx - 1, ty - 2.4); c.lineTo(tx + 3.2, ty - 2.4); c.lineTo(tx + 3.2, ty); c.closePath(); c.fill();
      c.strokeStyle = P.line; c.lineWidth = 0.4; c.stroke();
      c.fillStyle = P.blue; c.fillRect(tx - 2.6, ty - 1.7, 5.2, 1);
    }
    // ---- the cracks: plaster gone, its broken edge light, the dark of the engine behind with its ribs
    for (const k of CRACKS) {
      path(c, k); c.fillStyle = "#020507"; c.fill();
      c.save(); path(c, k); c.clip();
      c.strokeStyle = "rgba(140,170,180,0.4)"; c.lineWidth = 0.7; c.beginPath(); for (let y = 0; y < 120; y += 2.2) { c.moveTo(-70, y); c.lineTo(20, y - 8); } c.stroke();
      c.restore();
      c.strokeStyle = rgba("#e8f4f0", 0.45); c.lineWidth = 0.4; path(c, k); c.stroke();
    }
    // flakes gone from around the long crack
    for (let i = 0; i < 22; i++) {
      const [x, y] = CRACK[1 + Math.floor(R() * (CRACK.length - 2))], ox = (R() - 0.5) * 10, oy = (R() - 0.5) * 7, r = 0.6 + R() * 1.4;
      c.fillStyle = "rgba(2,5,7,0.85)"; c.beginPath(); c.ellipse(x + ox, y + oy, r * 1.3, r * 0.8, R() * 3, 0, TAU); c.fill();
      c.strokeStyle = "rgba(232,244,240,0.28)"; c.lineWidth = 0.25; c.stroke();
    }
    void w;
  },
  live(c, _w, now) {
    // the engine behind the plaster breathes: its light swells in the cracks, slowly, and ebbs
    const b = 0.5 + 0.5 * Math.sin(now * 1.15), breath = b * b * (3 - 2 * b);
    c.save(); c.globalCompositeOperation = "lighter";
    for (const k of CRACKS) {
      c.save(); path(c, k); c.clip();
      const g = c.createLinearGradient(-50, 70, 10, 12); g.addColorStop(0, `rgba(60,210,200,${0.1 + 0.4 * breath})`); g.addColorStop(0.5, `rgba(110,250,235,${0.18 + 0.55 * breath})`); g.addColorStop(1, `rgba(60,210,200,${0.1 + 0.4 * breath})`);
      c.fillStyle = g; c.fillRect(-60, 0, 80, 120);
      c.restore();
    }
    for (let i = 2; i < CRACK.length - 1; i += 2) halo(c, CRACK[i][0], CRACK[i][1], 4 + 4 * breath, "#3fd6c4", 0.1 + 0.18 * breath);
    c.restore();
  },
};

// ================================================================================================ FLOOR 7, right
// Down the slope, where the plaster has split along it, an airway of the engine: ribbed, filling and emptying, its
// light coming up between the rings at every breath.
const airway: Piece = {
  paint(g, w) {
    const c = g.c, P = g.P, R = g.R;
    // the split in the plaster: from a crack at the top it widens toward the floor
    const inner = jag(R, [w.xout(TOP) - 7, TOP - 1], [w.xout(B1) - 23, B1 + 1], 22, 0.9);
    const outer: P2[] = [[w.xout(B1) + 2, B1 + 1], [w.xout(TOP) + 2, TOP - 1]];
    path(c, [...inner, ...outer]); c.fillStyle = "#04080b"; c.fill();
    c.strokeStyle = rgba(P.white, 0.35); c.lineWidth = 0.4; path(c, inner, false); c.stroke();
    // brackets bolting it to the wall
    for (const m of [40, 78]) {
      const x = w.xout(m) - 4;
      c.fillStyle = "#05080c"; c.fillRect(x - 9.5, m - 1.6, 12, 3.2);
      c.fillStyle = P.gold; c.fillRect(x - 9, m - 1.2, 11, 2.4);
      dot(c, x - 7.5, m, 0.5, P.line);
    }
    // a lamp-eye where the airway goes into the floor
    void P;
  },
  live(c, w, now, P) {
    // the airway itself, drawn as it moves: a dark duct, and ribs round it swelling in a wave that runs down it
    const n = 30;
    {
      const pts: P2[] = [], R2: number[] = [];
      for (let i = 0; i <= 12; i++) { const m = TOP - 1 + (i / 12) * (B1 - TOP + 2); pts.push([w.xout(m) - 3.4 - (m / MH) * 5.5, m]); R2.push((1.6 + (m / MH) * 3.6) * 0.8); }
      c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x - R2[i], y) : c.moveTo(x - R2[i], y)));
      for (let i = pts.length - 1; i >= 0; i--) c.lineTo(pts[i][0] + R2[i], pts[i][1]);
      c.closePath();
      const tg = c.createLinearGradient(pts[6][0] - 4, 0, pts[6][0] + 4, 0); tg.addColorStop(0, "#0a0f15"); tg.addColorStop(0.4, "#26303c"); tg.addColorStop(1, "#06090d");
      c.fillStyle = tg; c.fill();
    }
    for (let i = n; i >= 0; i--) {
      const m = TOP + 1 + (i / n) * (B1 - TOP - 1);
      const cx = w.xout(m) - 3.4 - (m / MH) * 5.5;
      const r0 = 1.6 + (m / MH) * 3.6, ph = now * 1.5 - m * 0.075, s = 0.5 + 0.5 * Math.sin(ph);
      const r = r0 * (0.9 + 0.22 * s);
      // the light between the rings, stronger as it fills
      c.save(); c.globalCompositeOperation = "lighter";
      c.fillStyle = `rgba(70,220,205,${0.1 + 0.35 * s})`; c.fillRect(cx - r * 0.8, m - 1.2, r * 1.6, 2.4);
      c.restore();
      const g = c.createLinearGradient(cx - r, 0, cx + r, 0); g.addColorStop(0, "#151c25"); g.addColorStop(0.35, "#56657a"); g.addColorStop(0.6, "#2e3846"); g.addColorStop(1, "#0b1016");
      c.fillStyle = g; c.beginPath(); c.ellipse(cx, m, r, 0.85, -0.12, 0, TAU); c.fill();
      c.strokeStyle = "rgba(4,8,12,0.8)"; c.lineWidth = 0.3; c.stroke();
    }
    c.save(); c.globalCompositeOperation = "lighter";
    // where it enters the floor, a seam that brightens at every breath
    const s = 0.5 + 0.5 * Math.sin(now * 1.5 - B1 * 0.075);
    halo(c, w.xout(B1) - 9, B1, 7, P.teal, 0.15 + 0.3 * s);
    c.restore();
  },
};

/** Which painting fills which wedge. */
function pieceFor(n: number, s: number): Piece | null {
  if (n === 9) return s < 0 ? nut : cockpit;
  if (n === 8) return s < 0 ? heh : conduits;
  if (n === 7) return s < 0 ? goddess : airway;
  return null;
}

interface Pic { base: HTMLCanvasElement; glow: HTMLCanvasElement; xa: number }
const PICS = new Map<string, Pic>();

function build(p: WedgePlan, w: Geo, piece: Piece, pu: number): Pic {
  // the wedge's extent across the wall, in map units from the middle of the hall
  let x0 = Infinity, x1 = -Infinity;
  for (const [x] of w.poly) { const ax = w.s * (w.half + x); x0 = Math.min(x0, ax); x1 = Math.max(x1, ax); }
  x0 -= 3; x1 += 3;
  const [bv, bc] = makeCanvas((x1 - x0) * pu, MH * pu), [gv, gc] = makeCanvas((x1 - x0) * pu, MH * pu);
  for (const q of [bc, gc]) { q.scale(pu, pu); q.translate(-x0, 0); q.translate(w.s * w.half, 0); q.scale(w.s, 1); path(q, w.poly); q.clip(); }
  const g: G = { c: bc, gl: gc, P: paints(p.wall), lw: Math.max(0.45 / pu, 0.32), R: rng(p.n * 131 + (w.s > 0 ? 7 : 3)) };
  ground(g, w);
  piece.paint(g, w);
  borders(g, w, p.n === 7 && !(p.stair && Math.sign(p.stair) === w.s));
  return { base: bv, glow: gv, xa: x0 };
}

/**
 * The paintings in a leaning hall's wedges, drawn with the painted wall: (ox, oy) is the middle of the hall at the
 * frieze, u the scale now, pu the scale paintings are made at, alpha the painted wall's.
 */
export function wedgeArt(c: C, p: WedgePlan, ox: number, oy: number, u: number, pu: number, now: number, alpha: number) {
  if (p.wide <= p.half + 1) return;
  for (const s of [-1, 1]) {
    const piece = pieceFor(p.n, s);
    if (!piece) continue;
    const w = geo(p, s);
    const key = `${p.n}|${s}|${pu.toFixed(4)}|${p.half}|${p.wide}|${p.stair}`;
    let pic = PICS.get(key);
    if (!pic) { if (PICS.size > 24) PICS.clear(); pic = build(p, w, piece, pu); PICS.set(key, pic); }
    const k = u / pu, x = ox + pic.xa * u;
    c.globalAlpha = alpha; c.drawImage(pic.base, x, oy, pic.base.width * k, pic.base.height * k);
    // what shows through the paint breathes with the painted wall's light
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.5 + 0.18 * Math.sin(now * 0.9 + p.n);
    c.drawImage(pic.glow, x, oy, pic.glow.width * k, pic.glow.height * k);
    c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
    if (piece.live) {
      c.save(); c.translate(ox, oy); c.scale(u, u); c.translate(s * p.half, 0); c.scale(s, 1);
      path(c, w.poly); c.clip();
      c.globalAlpha = alpha;
      piece.live(c, w, now, paints(p.wall));
      c.restore();
    }
  }
}
