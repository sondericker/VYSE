// The painted walls of the halls on the map. At the bottom of the pyramid they are tomb paintings, done the way
// the painters of the Old and New Kingdoms did them: registers on ground lines, figures in profile with their
// shoulders turned to us, columns of signs between them, flat earth colours on plaster. Floor by floor the same
// painting goes wrong: skulls lengthen, arms take extra joints, eyes multiply, the bearers carry lit crystals,
// the boats grow ribs and fins and the columns of signs run off as circuit traces, until at the Apex the
// procession is of beings only nominally shaped like men, painted in the same flat way over teal-lit metal.
//
// Each hall's painting is drawn once into an offscreen canvas (with a second one for the parts that glow) and
// kept until the scale changes; the map only lays it on the wall and breathes the glow.
import { TEAL, mixHex, rgba, rng } from "./theme";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const sm = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** What the map knows about a hall, in map units (x from the middle of the hall, y down from the frieze). */
export interface HallPlan {
  n: number; alien: number; half: number;
  /** The doorways' centres, and whether each is the floor's trial (a bigger door with a star over it). */
  doors: number[]; exam: boolean[]; gap: number;
  /** Where the stair up leaves the floor (signed; 0 for none), and from that point outward the wall is hidden. */
  stair: number;
  wall: string; mortar: string;
  /** How much larger than the first doorways this floor's are (the map's DOOR, smaller where a floor is crowded). */
  door?: number;
  /** Half the width at the floor, where the walls lean out (the Apex): the ground, the frieze and the dado run that
   *  wide, and the figures keep to the ceiling's width. */
  wide?: number;
}
/** The painted height: from the frieze down to the floor (the map's hall height, less its lintel). */
export const MURAL_H = 121;

// ------------------------------------------------------------------------------------------------ the paint box
interface Paint {
  red: string; ochre: string; yellow: string; blue: string; green: string; black: string; white: string;
  skin: string; skinF: string; god: string; line: string; plaster: string; gold: string; grey: string;
}
function paints(w: number, wall: string): Paint {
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
interface G {
  c: C; gl: C | null; w: number; P: Paint; lw: number; R: () => number; u: number;
  /** where a big figure stands across both registers, and the ground line between them stops short of it */
  skip: [number, number][];
  /** faces the plaster must not have flaked off: [x, y, r] */
  keep?: number[][];
}

const PATHS = new Map<string, Path2D>();
const D = (d: string) => { let p = PATHS.get(d); if (!p) PATHS.set(d, (p = new Path2D(d))); return p; };
/** Fill a path in figure units with an outline of the painter's line. */
function fill(g: G, d: string | Path2D, col: string, k = 1) {
  const p = typeof d === "string" ? D(d) : d;
  g.c.fillStyle = col; g.c.fill(p);
  if (k) { g.c.strokeStyle = g.P.line; g.c.lineWidth = curLW(g) * k; g.c.stroke(p); }
}
let LWK = 1;  // line width in the current figure's units
const curLW = (g: G) => g.lw * LWK;
/** A limb: a thick stroke along points, outlined. */
function tube(g: G, pts: number[][], wid: number, col: string, cap: CanvasLineCap = "round") {
  const c = g.c;
  c.lineCap = cap; c.lineJoin = "round";
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = g.P.line; c.lineWidth = wid + curLW(g) * 2; c.stroke();
  c.strokeStyle = col; c.lineWidth = wid; c.stroke();
}
function dot(c: C, x: number, y: number, r: number, col: string) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
/** Draw in a figure's own frame: standing at (x, y), `s` tall, facing `dir`. Both layers follow. */
function frame(g: G, x: number, y: number, s: number, dir: number, f: () => void, tilt = 0) {
  const prev = LWK;
  g.c.save(); g.c.translate(x, y); g.c.scale(dir * s, s); if (tilt) g.c.rotate(tilt);
  if (g.gl) { g.gl.save(); g.gl.setTransform(g.c.getTransform()); }
  LWK = prev / s;
  f();
  LWK = prev;
  g.c.restore(); if (g.gl) g.gl.restore();
}
/** A soft teal light on the glow layer, in the current frame. */
function glow(g: G, x: number, y: number, r: number, a = 1, col = TEAL) {
  if (!g.gl) return;
  const q = g.gl; q.setTransform(g.c.getTransform());
  const gr = q.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(col, 0.9 * a)); gr.addColorStop(0.35, rgba(col, 0.35 * a)); gr.addColorStop(1, rgba(col, 0));
  q.fillStyle = gr; q.fillRect(x - r, y - r, r * 2, r * 2);
}

// ------------------------------------------------------------------------------------------------ people
type Legs = "walk" | "stand" | "seat" | "kneel" | "scribe";
type Arms = "down" | "offer" | "tray" | "haul" | "adore" | "mourn" | "staff" | "throw" | "write" | "row" | "lift" | "hold" | "lip";
type Head = "wig" | "jackal" | "ibis" | "falcon" | "ram" | "king" | "bald" | "feather" | "star" | "hathor";
type Item = "loaves" | "jar" | "duck" | "lotus" | "papyrus" | "crystal" | "ankh" | "staff" | "mirror" | "basket" | "brush" | "stick" | "box" | "orb" | "oar" | "rope" | "none" | "sceptre" | "palette" | "fan" | "sistrum" | "fish" | "censer" | "goose";
interface Who {
  legs?: Legs; arms?: Arms; head?: Head; female?: boolean; skin?: string; kilt?: string;
  /** what the front and the back hand hold */
  item?: Item; item2?: Item;
  /** strangeness, if not the floor's own */
  w?: number; seed?: number;
  /** height, when a boat sets it */
  s?: number;
}

/**
 * One painted person, about one unit tall (more when strange), facing +x. Shoulders seen from the front,
 * head and legs in profile, the eye drawn whole.
 */
function person(g: G, x: number, gy: number, S: number, dir: number, o: Who) {
  const w = clamp01(o.w ?? g.w), P = g.P, seed = o.seed ?? 0;
  const hs = hashN(seed);
  // how far each kind of wrongness has gone
  const long = sm(0.05, 0.6, w), joints = w < 0.3 ? 0 : 1 + Math.floor(sm(0.3, 0.9, w) * 1.4 + hs * 0.5);
  const eyes = w < 0.32 ? 1 : 1 + Math.round(sm(0.3, 1, w) * 3 + hs * 0.8), hock = w > 0.62, fourArms = w > 0.8;
  const blank = w > 0.88;   // no face at all: a tall almond of a head
  const legs = o.legs ?? "walk", arms = o.arms ?? "down", female = !!o.female;
  const skin = o.skin ?? (female ? P.skinF : P.skin);
  // the strange are taller than the register allows: they are painted smaller to fit it, as gods are not
  const tall = 1 + 0.45 * long + (blank ? 0.26 : 0);
  frame(g, x, gy, S / tall, dir, () => {
    const c = g.c;
    // squat, with big heads, so that faces and hands read on the map: the painters' canon, loosened
    const hipY = legs === "walk" || legs === "stand" ? -0.42 : legs === "scribe" ? -0.1 : -0.28;
    const T = 0.3 * (1 + 0.28 * long), waist = 0.05 * (1 - 0.45 * long);
    const sY = hipY - T, neck = 0.035 + 0.1 * long, nY = sY - neck;
    // shoulders, and where each hand goes
    const sB = [-0.085, sY + 0.025], sF = [0.085, sY + 0.025];
    const [hF, hB] = hands(arms, sY, hipY, legs);
    const limb = 0.042 * (1 - 0.3 * long);
    // ---- the far arm
    arm(g, sB, hB, limb, skin, joints, -1, w);
    if (fourArms) arm(g, [sB[0], sY + 0.13], [hB[0] + 0.06, hB[1] + 0.1], limb * 0.8, skin, 0, -1, 0);
    if (o.item2) item(g, o.item2, hB[0], hB[1], arms, false);
    // ---- legs
    legsOf(g, legs, hipY, skin, female, hock, o.kilt ?? P.white);
    // ---- the body
    if (legs !== "scribe" && !female) {
      // the kilt, its front panel stiff and starched
      const kb = legs === "walk" || legs === "stand" ? hipY + 0.2 : hipY + 0.06;
      const kc = o.kilt ?? (w > 0.6 ? [P.white, P.gold, P.white, P.red][Math.floor(hs * 4)] : P.white);
      if (legs === "seat" || legs === "kneel") fill(g, `M-.07 ${hipY - 0.06}L.06 ${hipY - 0.06}L.2 ${hipY - 0.03}L.2 ${hipY + 0.06}L-.08 ${hipY + 0.05}Z`, kc);
      else fill(g, `M-.072 ${hipY - 0.07}L.062 ${hipY - 0.07}L.15 ${kb}L-.1 ${kb - 0.01}Z`, kc);
      if (legs === "walk" || legs === "stand") fill(g, `M.02 ${hipY - 0.05}L.06 ${hipY - 0.05}L.15 ${kb}L.09 ${kb}Z`, o.kilt ? P.gold : mixHex(P.white, P.ochre, 0.3), 0.6);
      c.fillStyle = P.red; c.fillRect(-0.072, hipY - 0.085, 0.134, 0.022);
    }
    // the torso: shoulders square to us, a waist, the chest in profile
    const ts = `M-.115 ${sY}L.115 ${sY}L.095 ${sY + 0.05}Q.115 ${sY + 0.1} .07 ${sY + 0.13}L${waist} ${hipY - 0.06}L${-waist - 0.01} ${hipY - 0.06}L-.07 ${sY + 0.12}Z`;
    fill(g, ts, skin);
    if (female) {
      // a sheath dress on two straps, the body showing through
      fill(g, `M.1 ${sY + 0.1}Q.12 ${sY + 0.14} .07 ${sY + 0.17}L.03 ${sY + 0.13}Z`, skin, 0.6);
      const db = legs === "walk" || legs === "stand" ? -0.03 : hipY + 0.05;
      c.globalAlpha = 0.6;
      fill(g, `M-.075 ${sY + 0.11}L.085 ${sY + 0.13}Q.07 ${hipY} ${legs === "walk" || legs === "stand" ? ".09" : ".2"} ${db}L${legs === "walk" || legs === "stand" ? "-.07" : "-.08"} ${db}Q-.09 ${hipY} -.075 ${sY + 0.11}Z`, P.white, 0.8);
      c.globalAlpha = 1;
      c.strokeStyle = P.white; c.lineWidth = curLW(g) * 1.6; c.beginPath(); c.moveTo(-0.04, sY + 0.11); c.lineTo(-0.03, sY); c.moveTo(0.05, sY + 0.12); c.lineTo(0.06, sY); c.stroke();
    }
    if (legs === "scribe") fill(g, `M-.07 ${hipY - 0.04}L.07 ${hipY - 0.04}L.24 ${hipY + 0.05}L.24 ${hipY + 0.1}L-.12 ${hipY + 0.1}Z`, P.white);
    // too many ribs, high up
    if (w > 0.55) { c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g) * 0.8; c.beginPath(); for (let i = 0; i < 4; i++) { const yy = sY + 0.06 + i * 0.035; c.moveTo(-0.06, yy); c.quadraticCurveTo(0, yy + 0.018, 0.06, yy); } c.stroke(); }
    // the broad collar
    fill(g, `M-.11 ${sY + 0.004}Q0 ${sY + 0.1} .11 ${sY + 0.004}Q0 ${sY + 0.035} -.11 ${sY + 0.004}Z`, P.blue, 0.7);
    c.strokeStyle = P.green; c.lineWidth = curLW(g) * 1.1; c.beginPath(); c.moveTo(-0.1, sY + 0.012); c.quadraticCurveTo(0, sY + 0.075, 0.1, sY + 0.012); c.stroke();
    c.strokeStyle = P.red; c.beginPath(); c.moveTo(-0.105, sY + 0.008); c.quadraticCurveTo(0, sY + 0.09, 0.105, sY + 0.008); c.stroke();
    // ---- neck and head
    fill(g, `M-.025 ${sY + 0.01}L-.022 ${nY}L.035 ${nY}L.038 ${sY + 0.01}Z`, skin, 0.7);
    if (w > 0.5) { c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g) * 0.7; c.beginPath(); for (let yy = nY + 0.012; yy < sY; yy += 0.018) { c.moveTo(-0.02, yy); c.lineTo(0.035, yy); } c.stroke(); }
    c.save(); c.translate(0.005, nY); c.scale(HEAD, HEAD); c.translate(-0.005, -nY);
    head(g, o.head ?? "wig", nY, skin, long, eyes, blank, female, w);
    c.restore();
    // ---- the near arm, and what it holds
    arm(g, sF, hF, limb, skin, joints, 1, w);
    if (fourArms) arm(g, [sF[0] - 0.01, sY + 0.13], [Math.max(0.12, hF[0] - 0.04), Math.max(hF[1] + 0.14, sY + 0.24)], limb * 0.8, skin, 0, 1, 0);
    if (o.item) item(g, o.item, hF[0], hF[1], arms, true);
  });
}
/** How much bigger than the canon the heads (and what the hands hold) are painted. */
const HEAD = 1.55, HOLD = 1.35;
const hashN = (n: number) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };

function hands(a: Arms, sY: number, hipY: number, legs: Legs): [number[], number[]] {
  const low = legs === "walk" || legs === "stand" ? hipY + 0.02 : hipY - 0.02;
  switch (a) {
    case "offer": return [[0.27, sY + 0.06], [-0.06, low]];
    case "tray": return [[0.15, sY - 0.08], [-0.07, low]];
    case "haul": return [[0.29, sY + 0.11], [0.22, sY + 0.13]];
    case "adore": return [[0.22, sY - 0.11], [0.26, sY - 0.04]];
    case "mourn": return [[0.08, sY - 0.2], [-0.03, sY - 0.17]];
    case "staff": return [[0.2, sY + 0.1], [-0.07, low]];
    case "throw": return [[0.26, sY + 0.03], [-0.15, sY - 0.17]];
    case "write": return [[0.22, sY + 0.2], [0.12, sY + 0.22]];
    case "row": return [[0.25, sY + 0.14], [0.19, sY + 0.16]];
    case "lift": return [[0.08, sY - 0.17], [-0.02, sY - 0.17]];
    case "hold": return [[0.24, sY + 0.08], [0.2, sY + 0.12]];
    case "lip": return [[0.115, sY - 0.075], [0.25, sY + 0.13]];
    default: return [[0.09, low], [-0.07, low]];
  }
}

/** An arm from shoulder to hand; strange arms bend more than once. */
function arm(g: G, s: number[], h: number[], wid: number, skin: string, joints: number, side: number, w: number) {
  const pts: number[][] = [s];
  const n = 1 + joints, dx = h[0] - s[0], dy = h[1] - s[1], L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L;
  const amp = joints ? 0.028 : 0.025;
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    // a normal elbow bends down and back; extra joints zig-zag
    const sgn = joints ? (i % 2 ? 1 : -1) : 1;
    const bend = (py > 0 ? 1 : -1) * amp * sgn;
    pts.push([s[0] + dx * t + px * bend, s[1] + dy * t + py * bend]);
  }
  pts.push(h);
  tube(g, pts, wid, skin);
  if (joints) for (let i = 1; i <= n; i++) dot(g.c, pts[i][0], pts[i][1], wid * 0.3, g.P.line);
  // the hand; long fingers when strange
  dot(g.c, h[0], h[1], wid * 0.62, skin);
  if (w > 0.45 && side > 0) {
    g.c.strokeStyle = g.P.line; g.c.lineWidth = curLW(g) * 1.2; g.c.beginPath();
    const fl = 0.03 + 0.06 * w;
    for (const a of [-0.5, 0, 0.5]) { const ang = Math.atan2(dy, dx) + a; g.c.moveTo(h[0], h[1]); g.c.quadraticCurveTo(h[0] + Math.cos(ang) * fl * 0.6, h[1] + Math.sin(ang) * fl * 0.6 - 0.01 * side, h[0] + Math.cos(ang + 0.3) * fl, h[1] + Math.sin(ang + 0.3) * fl); }
    g.c.stroke();
  }
}

function legsOf(g: G, legs: Legs, hipY: number, skin: string, female: boolean, hock: boolean, kilt: string) {
  const c = g.c, P = g.P, t = 0.05;
  const foot = (ax: number, ay = 0) => fill(g, `M${ax - 0.03} ${ay}L${ax - 0.028} ${ay - 0.04}L${ax + 0.02} ${ay - 0.042}L${ax + 0.105} ${ay - 0.004}L${ax + 0.1} ${ay}Z`, skin, 0.8);
  if (legs === "walk" || legs === "stand") {
    const sp = female ? 0.5 : legs === "stand" ? 0.35 : 1;
    for (const [hx, ax] of [[-0.02, -0.11 * sp], [0.03, 0.12 * sp]]) {
      if (hock) {
        // the knee goes forward and the hock back: it stands on its toes
        tube(g, [[hx, hipY], [ax + 0.08, hipY * 0.52], [ax - 0.04, -0.16], [ax + 0.02, -0.02]], t * 0.8, skin);
        c.strokeStyle = P.line; c.lineWidth = curLW(g) * 1.4; c.beginPath();
        for (const k of [0, 0.05, 0.1]) { c.moveTo(ax + 0.02, -0.02); c.lineTo(ax + 0.06 + k, 0); }
        c.stroke();
      } else {
        tube(g, [[hx, hipY], [ax * 0.62 + hx * 0.3, hipY * 0.52], [ax, -0.035]], t, skin);
        foot(ax);
      }
    }
  } else if (legs === "seat") {
    for (const d of [0, 0.03]) { tube(g, [[0, hipY], [0.18 + d, hipY - 0.01], [0.16 + d, -0.035]], t, skin); foot(0.16 + d); }
  } else if (legs === "kneel") {
    tube(g, [[0, hipY], [0.16, -0.06], [-0.04, -0.035]], t * 1.1, skin);
    tube(g, [[0, hipY], [0.13, hipY + 0.03], [0.14, -0.04]], t, skin); foot(0.14);
  } else {
    // cross-legged on the ground: a fold of kilt over the knees
    fill(g, `M-.12 0Q-.13 ${hipY - 0.02} 0 ${hipY - 0.04}Q.22 ${hipY - 0.04} .25 -.02L.24 0Z`, kilt);
    fill(g, "M.12 0L.16 -.04L.26 -.035L.26 0Z", skin, 0.7);
  }
}

/** Heads. The human head is a wig, a face in profile and a frontal eye; strange ones grow long skulls and eyes. */
function head(g: G, kind: Head, nY: number, skin: string, long: number, eyes: number, blank: boolean, female: boolean, w: number) {
  const c = g.c, P = g.P;
  c.save(); c.translate(0.005, nY);
  const eye = (x: number, y: number, s = 1, lit = w > 0.45) => {
    fill(g, `M${x - 0.024 * s} ${y}Q${x} ${y - 0.017 * s} ${x + 0.022 * s} ${y + 0.001}Q${x} ${y + 0.012 * s} ${x - 0.024 * s} ${y}Z`, P.white, 0.6);
    dot(c, x + 0.002 * s, y - 0.001, 0.008 * s, lit ? mixHex(TEAL, "#ffffff", 0.2) : P.black);
    c.strokeStyle = P.black; c.lineWidth = curLW(g) * 1.1; c.beginPath(); c.moveTo(x - 0.024 * s, y); c.lineTo(x - 0.045 * s, y + 0.004 * s); c.stroke();
    if (lit) glow(g, x, y, 0.035 * s, 0.6 + 0.4 * w);
  };
  if (blank) {
    // a tall almond tipped back, still in a striped nemes, a line of eyes down its front
    const H = 0.28 + 0.06 * w;
    const p = `M-.03 .01Q-.09 ${-H * 0.5} -.04 ${-H}Q.02 ${-H * 1.05} .07 ${-H * 0.8}Q.1 ${-H * 0.45} .05 0Z`;
    fill(g, p, skin);
    c.save(); c.clip(D(p));
    c.strokeStyle = P.blue; c.lineWidth = 0.022; c.beginPath();
    for (let i = 0; i < 6; i++) { const yy = -H * 0.35 - i * 0.03; c.moveTo(-0.12, yy + 0.06); c.lineTo(0.03, yy); }
    c.stroke(); c.restore();
    fill(g, `M-.035 ${-H * 0.32}L-.08 .02L-.02 .02Z`, P.gold, 0.6);
    for (let i = 0; i < eyes + 1; i++) eye(0.05 - i * 0.008, -H * 0.72 + i * 0.045, 0.75, true);
    c.restore();
    return;
  }
  // the skull runs back and up, as Akhenaten's daughters' did, then further than that
  if (long > 0.02 && kind !== "jackal" && kind !== "ibis" && kind !== "falcon") {
    const L = 0.05 + 0.17 * long;
    c.save(); c.translate(-0.01, -0.1); c.rotate(0.75);
    // a king's long skull is his crown, painted blue and studded
    const crown = kind === "king";
    fill(g, new Path2D(`M0 .05Q${-L * 1.15} .07 ${-L * 1.2} 0Q${-L * 1.15} -.065 0 -.055Z`), crown ? P.blue : skin);
    if (crown) for (let i = 1; i < 5; i++) dot(c, -L * 0.24 * i, (i % 2 ? 0.02 : -0.02), 0.007, P.gold);
    c.restore();
  }
  if (kind === "jackal") {
    fill(g, "M-.08 .03L-.075 -.08L-.03 -.08L-.01 .03Z", P.blue, 0.6);
    fill(g, "M-.045 .012L.025 .0L.05 -.045L.15 -.052L.152 -.068L.06 -.095L.035 -.11L.045 -.2L.005 -.13L-.015 -.19L-.035 -.12Q-.07 -.07 -.045 .012Z", P.black, 0.6);
    dot(c, 0.04, -0.085, 0.009, P.gold);
    if (eyes > 1) for (let i = 1; i < eyes; i++) { dot(c, 0.02 - i * 0.016, -0.1 - i * 0.01, 0.008, mixHex(TEAL, "#fff", 0.2)); glow(g, 0.02 - i * 0.016, -0.1 - i * 0.01, 0.03, 0.8); }
  } else if (kind === "ibis") {
    fill(g, "M-.08 .03L-.075 -.08L-.02 -.08L-.0 .03Z", P.blue, 0.6);
    fill(g, "M-.03 .01Q-.06 -.08 -.01 -.11Q.04 -.12 .045 -.075Q.05 -.04 .02 .01Z", P.black, 0.6);
    c.strokeStyle = P.black; c.lineWidth = 0.022; c.lineCap = "round"; c.beginPath(); c.moveTo(0.035, -0.08); c.quadraticCurveTo(0.14, -0.07, 0.17, 0.02); c.stroke();
    dot(c, 0.012, -0.085, 0.008, P.white);
  } else if (kind === "falcon") {
    fill(g, "M-.08 .03L-.075 -.07L-.02 -.07L-.0 .03Z", P.blue, 0.6);
    fill(g, "M-.035 .01Q-.07 -.08 -.01 -.12Q.06 -.13 .07 -.08L.09 -.055L.06 -.05L.04 -.03Q.03 0 .02 .01Z", P.green, 0.6);
    fill(g, "M.0 -.085L.04 -.08L.03 -.04Z", P.white, 0.4); dot(c, 0.025, -0.085, 0.009, P.black);
    // the sun on his head, with its cobra
    fill(g, "M-.06 -.14A.075 .075 0 1 1 .06 -.14Z", P.red);
    fill(g, "M.055 -.15Q.08 -.2 .06 -.23Q.04 -.2 .045 -.15Z", P.gold, 0.5);
  } else {
    // a face, in profile
    fill(g, "M-.02 .012L.03 .012Q.056 .004 .056 -.02L.064 -.035L.058 -.043L.08 -.062L.061 -.085L.056 -.112Q.03 -.148 -.01 -.146Q-.066 -.14 -.07 -.08Q-.07 -.03 -.02 .012Z", skin);
    if (kind === "bald") { /* a priest's shaved head */ }
    else if (kind === "king" && long < 0.3) {
      // the blue war crown, with a cobra at the brow
      fill(g, "M.055 -.09L.06 -.13Q.05 -.2 -.03 -.22Q-.1 -.19 -.085 -.1L-.06 -.02L-.02 -.05L.0 -.09Z", P.blue, 0.7);
      c.fillStyle = P.gold; for (let i = 0; i < 5; i++) dot(c, -0.04 + i * 0.018, -0.17 + (i % 2) * 0.03, 0.006, P.gold);
      fill(g, "M.055 -.11Q.085 -.13 .07 -.15Q.055 -.13 .05 -.1Z", P.gold, 0.5);
    } else {
      // a wig; up the pyramid it shrinks to a cap on the long skull
      const cap = long > 0.3;
      if (kind === "king") {
        // the cobra still rears at the brow
        fill(g, "M.05 -.1Q.085 -.125 .07 -.15Q.05 -.13 .045 -.095Z", P.gold, 0.5);
      } else if (!cap) {
        fill(g, female || kind === "hathor" ? "M.05 -.128Q0 -.165 -.05 -.15Q-.095 -.12 -.09 -.06L-.085 .07L-.03 .07L-.008 -.03L.012 -.052L.022 -.1L.054 -.112Z"
          : "M.05 -.128Q0 -.165 -.05 -.15Q-.095 -.12 -.09 -.06L-.08 .03L-.02 .03L-.008 -.03L.012 -.052L.022 -.1L.054 -.112Z", P.black, 0.6);
        c.fillStyle = P.blue; c.fillRect(-0.06, -0.15, 0.1, 0.012);
      } else {
        // shaven, as the Amarna princesses were, with the side-lock of youth and a band at the brow
        c.strokeStyle = P.line; c.lineWidth = 0.034; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.035, -0.1); c.quadraticCurveTo(-0.085, -0.03, -0.05, 0.05); c.quadraticCurveTo(-0.03, 0.08, -0.06, 0.09); c.stroke();
        c.strokeStyle = P.black; c.lineWidth = 0.022; c.stroke();
        c.strokeStyle = P.gold; c.lineWidth = 0.014; c.beginPath(); c.moveTo(0.056, -0.112); c.quadraticCurveTo(0.0, -0.13, -0.05, -0.12); c.stroke();
      }
      if (kind === "feather" || kind === "star" || kind === "hathor") {
        const top = -0.15 - (cap ? 0.12 * long : 0);
        if (kind === "feather") { fill(g, `M-.02 ${top}Q-.05 ${top - 0.1} .0 ${top - 0.17}Q.03 ${top - 0.1} .0 ${top}Z`, P.white, 0.7); c.strokeStyle = P.blue; c.lineWidth = curLW(g); c.beginPath(); c.moveTo(-0.008, top); c.lineTo(0.0, top - 0.16); c.stroke(); }
        else if (kind === "star") { c.fillStyle = w > 0.3 ? mixHex(P.yellow, TEAL, w) : P.yellow; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.018 : 0.045, a = (i / 10) * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * r, top - 0.05 + Math.sin(a) * r); } c.closePath(); c.fill(); if (w > 0.3) glow(g, 0, top - 0.05, 0.08, w); }
        else { fill(g, `M-.07 ${top - 0.01}Q-.09 ${top - 0.1} -.02 ${top - 0.12}M.04 ${top - 0.01}Q.07 ${top - 0.1} .0 ${top - 0.12}`, "rgba(0,0,0,0)", 1.4); fill(g, `M-.035 ${top - 0.06}A.035 .035 0 1 1 .035 ${top - 0.06}A.035 .035 0 1 1 -.035 ${top - 0.06}Z`, P.red); }
      }
      if (kind === "ram") {
        c.strokeStyle = P.ochre; c.lineWidth = 0.026; c.lineCap = "round"; c.beginPath(); c.arc(-0.02, -0.09, 0.04, -2.6, 1.9); c.stroke();
        c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke();
      }
    }
    // eyes: the painted one, and more, climbing the long skull
    eye(0.034, -0.078, 1, w > 0.75);
    for (let i = 1; i < eyes; i++) {
      const t = i / Math.max(1, eyes - 1);
      const ex = 0.02 - t * (0.05 + 0.12 * long), ey = -0.12 - t * (0.05 + 0.13 * long);
      eye(ex, ey, 0.8, true);
    }
    // a mouth closes up, high on the pyramid
    if (w < 0.6) { c.strokeStyle = P.line; c.lineWidth = curLW(g) * 0.8; c.beginPath(); c.moveTo(0.06, -0.03); c.lineTo(0.045, -0.03); c.stroke(); }
    if (kind !== "king" && kind !== "bald" && !female && w < 0.2) {
      // the false beard of a man of rank
    }
  }
  c.restore();
}

/** What a hand holds: (x, y) is the hand. */
function item(g: G, it: Item, x: number, y: number, a: Arms, front: boolean) {
  const c = g.c, P = g.P, w = g.w;
  c.save(); c.translate(x, y); c.scale(HOLD, HOLD);
  switch (it) {
    case "loaves": {
      // a tray held up, heaped: loaves, a haunch, a lettuce, a lotus over all
      fill(g, "M-.1 .0L.1 .0L.08 .018L-.08 .018Z", P.ochre, 0.7);
      fill(g, "M-.085 0Q-.08 -.06 -.04 -.06Q-.01 -.06 -.01 0Z", P.yellow, 0.7);
      fill(g, "M-.02 0Q0 -.09 .04 -.08Q.07 -.06 .085 0Z", P.red, 0.7);
      fill(g, "M-.05 -.05Q-.03 -.12 .0 -.13Q.03 -.1 .02 -.06Z", P.green, 0.7);
      fill(g, "M.03 -.08Q.03 -.14 .06 -.15Q.09 -.12 .07 -.08Z", P.blue, 0.6);
      break;
    }
    case "jar": fill(g, "M-.025 .0L.025 .0L.04 .04Q.045 .1 .0 .12Q-.045 .1 -.04 .04Z", P.red); c.fillStyle = P.white; c.fillRect(-0.028, -0.008, 0.056, 0.014); break;
    case "duck": fill(g, "M0 .0Q.03 .02 .04 .07Q.05 .13 .0 .14Q-.05 .12 -.04 .06Q-.035 .02 0 0Z", P.white); fill(g, "M.0 .14L.02 .19L.045 .18L.02 .13Z", P.green, 0.6); break;
    case "lotus": {
      c.strokeStyle = P.green; c.lineWidth = 0.012; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.03, -0.06, 0.02, -0.14); c.moveTo(0, 0); c.quadraticCurveTo(0.06, 0.03, 0.09, -0.06); c.stroke();
      fill(g, "M.0 -.14L-.025 -.2L.005 -.165L.02 -.21L.035 -.165L.065 -.2L.04 -.14Z", P.blue, 0.6);
      fill(g, "M.07 -.06L.075 -.1L.09 -.07L.11 -.1L.11 -.06Z", P.white, 0.5);
      break;
    }
    case "papyrus": c.strokeStyle = P.green; c.lineWidth = 0.014; c.beginPath(); for (const k of [-0.02, 0, 0.02]) { c.moveTo(0, 0.04); c.lineTo(k, -0.15); } c.stroke(); for (const k of [-0.02, 0, 0.02]) fill(g, `M${k} -.15L${k - 0.03} -.2L${k + 0.03} -.2Z`, P.green, 0.6); break;
    case "crystal": case "orb": {
      // a lit stone, carried as the old bearers carried bread
      const s = 0.85 + 0.4 * w;
      if (it === "crystal") {
        const p = `M0 ${-0.02 * s}L${0.035 * s} ${-0.06 * s}L${0.02 * s} ${-0.16 * s}L0 ${-0.19 * s}L${-0.02 * s} ${-0.16 * s}L${-0.035 * s} ${-0.06 * s}Z`;
        fill(g, "M-.06 .0L.06 .0L.05 .018L-.05 .018Z", P.ochre, 0.7);
        fill(g, p, mixHex(P.white, TEAL, 0.45));
        c.strokeStyle = rgba("#ffffff", 0.8); c.lineWidth = curLW(g); c.beginPath(); c.moveTo(-0.006 * s, -0.04 * s); c.lineTo(-0.008 * s, -0.16 * s); c.stroke();
        if (g.gl) { g.gl.setTransform(c.getTransform()); g.gl.fillStyle = rgba(TEAL, 0.9); g.gl.fill(D(p)); }
        glow(g, 0, -0.1 * s, 0.16 * s, 0.9);
      } else {
        fill(g, `M${-0.05 * s} -.05A${0.05 * s} ${0.05 * s} 0 1 1 ${0.05 * s} -.05A${0.05 * s} ${0.05 * s} 0 1 1 ${-0.05 * s} -.05Z`, mixHex(P.white, TEAL, 0.6));
        glow(g, 0, -0.05, 0.14 * s, 1);
      }
      break;
    }
    case "ankh": c.strokeStyle = P.line; c.lineWidth = 0.018; c.beginPath(); c.ellipse(0, -0.035, 0.016, 0.024, 0, 0, TAU); c.moveTo(-0.028, -0.008); c.lineTo(0.028, -0.008); c.moveTo(0, -0.012); c.lineTo(0, 0.06); c.stroke(); c.strokeStyle = P.gold; c.lineWidth = 0.01; c.stroke(); break;
    case "staff": case "sceptre": {
      c.strokeStyle = P.line; c.lineWidth = 0.022; c.beginPath(); c.moveTo(0, -0.3); c.lineTo(0, -y / HOLD); c.stroke();
      c.strokeStyle = it === "sceptre" ? P.gold : P.ochre; c.lineWidth = 0.012; c.stroke();
      if (it === "sceptre") fill(g, "M0 -.3L.04 -.33L.03 -.3Z", P.gold, 0.6);
      break;
    }
    case "mirror": c.strokeStyle = P.line; c.lineWidth = 0.014; c.beginPath(); c.moveTo(0, 0.02); c.lineTo(0, -0.06); c.stroke(); fill(g, "M-.05 -.1A.05 .06 0 1 1 .05 -.1A.05 .06 0 1 1 -.05 -.1Z", P.gold); c.fillStyle = rgba("#fff3c8", 0.6); c.beginPath(); c.ellipse(-0.012, -0.118, 0.016, 0.028, 0.3, 0, TAU); c.fill(); break;
    case "basket": fill(g, "M-.1 .0Q-.1 -.08 .0 -.08Q.1 -.08 .1 0Z", P.ochre); c.strokeStyle = P.red; c.lineWidth = curLW(g); c.beginPath(); c.moveTo(-0.09, -0.03); c.lineTo(0.09, -0.03); c.stroke(); break;
    case "box": fill(g, "M-.09 .0L.09 .0L.09 -.1L-.09 -.1Z", P.white); c.fillStyle = P.blue; c.fillRect(-0.09, -0.06, 0.18, 0.015); c.fillStyle = P.red; c.fillRect(-0.03, -0.1, 0.06, 0.1); break;
    case "brush": c.strokeStyle = P.black; c.lineWidth = 0.012; c.beginPath(); c.moveTo(0, 0); c.lineTo(0.06, 0.04); c.stroke(); break;
    case "palette": fill(g, "M-.06 -.01L.06 -.01L.06 .01L-.06 .01Z", P.white, 0.7); break;
    case "stick": c.strokeStyle = P.red; c.lineWidth = 0.02; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.03, -0.12, 0.1, -0.16); c.stroke(); break;
    case "fan": {
      c.strokeStyle = P.line; c.lineWidth = 0.02; c.beginPath(); c.moveTo(0, 0.06); c.lineTo(0, -0.26); c.stroke(); c.strokeStyle = P.ochre; c.lineWidth = 0.01; c.stroke();
      fill(g, "M-.1 -.26Q-.12 -.42 0 -.44Q.12 -.42 .1 -.26Q0 -.3 -.1 -.26Z", P.white, 0.8);
      c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g) * 0.7; c.beginPath(); for (let i = -2; i <= 2; i++) { c.moveTo(0, -0.27); c.lineTo(i * 0.04, -0.42 + Math.abs(i) * 0.02); } c.stroke();
      c.fillStyle = P.red; c.fillRect(-0.02, -0.29, 0.04, 0.03);
      break;
    }
    case "sistrum": {
      c.strokeStyle = P.gold; c.lineWidth = 0.02; c.beginPath(); c.moveTo(0, 0.04); c.lineTo(0, -0.06); c.stroke();
      fill(g, "M-.02 -.06L.02 -.06L.025 -.09L-.025 -.09Z", P.blue, 0.6);
      c.strokeStyle = P.line; c.lineWidth = 0.018; c.beginPath(); c.moveTo(-0.035, -0.09); c.quadraticCurveTo(-0.045, -0.2, 0, -0.21); c.quadraticCurveTo(0.045, -0.2, 0.035, -0.09); c.stroke();
      c.strokeStyle = P.gold; c.lineWidth = 0.009; c.stroke();
      c.strokeStyle = P.gold; c.lineWidth = 0.007; c.beginPath(); for (const yy of [-0.12, -0.15, -0.18]) { c.moveTo(-0.05, yy); c.lineTo(0.05, yy); } c.stroke();
      break;
    }
    case "fish": {
      c.strokeStyle = P.line; c.lineWidth = 0.008; c.beginPath(); c.moveTo(0, 0); c.lineTo(-0.02, 0.04); c.moveTo(0, 0); c.lineTo(0.02, 0.04); c.stroke();
      for (const fx of [-0.02, 0.02]) fill(g, `M${fx} .04Q${fx - 0.03} .1 ${fx} .17Q${fx + 0.03} .1 ${fx} .04ZM${fx} .17L${fx - 0.025} .21L${fx + 0.025} .21Z`, P.grey, 0.7);
      break;
    }
    case "censer": {
      c.strokeStyle = P.line; c.lineWidth = 0.022; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.04, 0.01); c.lineTo(0.2, -0.02); c.stroke(); c.strokeStyle = P.gold; c.lineWidth = 0.011; c.stroke();
      fill(g, "M.17 -.02Q.18 -.07 .22 -.07Q.26 -.07 .26 -.02Z", P.gold, 0.7);
      dot(c, 0.215, -0.075, 0.014, P.red);
      c.strokeStyle = rgba(P.grey, 0.8); c.lineWidth = 0.008; c.beginPath(); c.moveTo(0.215, -0.09); c.bezierCurveTo(0.19, -0.13, 0.25, -0.16, 0.22, -0.21); c.stroke();
      break;
    }
    case "goose": {
      c.strokeStyle = P.white; c.lineWidth = 0.022; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.02, 0.05, 0.0, 0.08); c.stroke();
      fill(g, "M-.05 .08Q-.06 .2 .0 .23Q.07 .2 .05 .08Q0 .06 -.05 .08Z", P.white, 0.8);
      fill(g, "M-.04 .12Q0 .18 .04 .12L.03 .17Q0 .2 -.03 .17Z", P.grey, 0.5);
      fill(g, "M-.006 .0L.006 .0L.004 -.03L-.004 -.03Z", P.ochre, 0.4);
      break;
    }
    case "oar": c.strokeStyle = P.ochre; c.lineWidth = 0.016; c.beginPath(); c.moveTo(0.05, -0.08); c.lineTo(-0.2, 0.32); c.stroke(); fill(g, "M-.2 .3L-.25 .42L-.18 .4L-.16 .3Z", P.ochre, 0.6); break;
    default: break;
  }
  c.restore();
}

// ------------------------------------------------------------------------------------------------ signs
/** Hieroglyphs: tall ones go two to a block, flat ones one over another, as the scribes grouped them. */
type Shape = "tall" | "flat" | "sq";
const SIGNS: [Shape, (c: C) => void][] = [
  ["tall", (c) => { c.beginPath(); c.moveTo(0, 0.5); c.quadraticCurveTo(-0.22, 0, 0.02, -0.5); c.quadraticCurveTo(0.2, 0, 0, 0.5); c.fill(); }],                    // reed
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.5, 0); for (let i = 0; i <= 8; i++) c.lineTo(-0.5 + i / 8, i % 2 ? -0.12 : 0.06); c.lineWidth = 0.12; c.stroke(); }], // water
  ["flat", (c) => { c.beginPath(); c.ellipse(0, 0, 0.42, 0.16, 0, 0, TAU); c.fill(); }],                                                                         // mouth
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.4, 0.15); c.quadraticCurveTo(0, -0.38, 0.4, 0.15); c.closePath(); c.fill(); }],                                  // bread
  ["sq", (c) => { c.beginPath(); c.moveTo(-0.32, 0.45); c.lineTo(-0.1, 0.1); c.quadraticCurveTo(-0.3, -0.1, -0.05, -0.38); c.quadraticCurveTo(0.12, -0.48, 0.2, -0.32); c.lineTo(0.36, -0.28); c.lineTo(0.18, -0.2); c.quadraticCurveTo(0.3, 0.15, 0.1, 0.25); c.lineTo(0.15, 0.45); c.closePath(); c.fill(); }], // bird
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.48, 0.12); c.quadraticCurveTo(-0.1, -0.06, 0.3, 0.06); c.lineTo(0.42, -0.08); c.lineTo(0.48, 0.12); c.closePath(); c.fill(); c.fillRect(0.28, -0.2, 0.05, 0.14); }], // viper
  ["tall", (c) => { c.beginPath(); c.moveTo(-0.15, 0.5); c.quadraticCurveTo(0.25, 0.3, -0.05, 0.05); c.quadraticCurveTo(-0.25, -0.2, 0.05, -0.45); c.lineTo(0.15, -0.38); c.quadraticCurveTo(-0.1, -0.2, 0.08, 0.05); c.quadraticCurveTo(0.35, 0.35, -0.05, 0.5); c.fill(); }], // cobra
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.45, 0.1); c.lineTo(0.3, 0.1); c.quadraticCurveTo(0.5, 0.05, 0.4, -0.08); c.lineTo(-0.45, -0.08); c.fill(); }],          // hand
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.38, -0.1); c.quadraticCurveTo(0, 0.4, 0.38, -0.1); c.closePath(); c.fill(); c.fillRect(0.3, -0.18, 0.12, 0.08); }],  // basket
  ["tall", (c) => { c.lineWidth = 0.13; c.beginPath(); c.ellipse(0, -0.28, 0.13, 0.18, 0, 0, TAU); c.moveTo(-0.25, -0.05); c.lineTo(0.25, -0.05); c.moveTo(0, -0.1); c.lineTo(0, 0.5); c.stroke(); }], // ankh
  ["tall", (c) => { c.fillRect(-0.09, -0.5, 0.18, 1); for (let i = 0; i < 4; i++) c.fillRect(-0.24, -0.45 + i * 0.1, 0.48, 0.06); }],                            // djed
  ["sq", (c) => { c.beginPath(); c.moveTo(-0.42, 0); c.quadraticCurveTo(0, -0.3, 0.42, 0); c.quadraticCurveTo(0, 0.2, -0.42, 0); c.fill(); c.fillRect(-0.05, 0.08, 0.07, 0.32); c.beginPath(); c.moveTo(0.08, 0.1); c.quadraticCurveTo(0.2, 0.42, 0.38, 0.3); c.lineWidth = 0.07; c.stroke(); }], // eye
  ["sq", (c) => { c.lineWidth = 0.1; c.beginPath(); c.arc(0, 0, 0.34, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, 0.08, 0, TAU); c.fill(); }],                  // sun
  ["sq", (c) => { c.beginPath(); c.arc(0.02, -0.33, 0.12, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-0.08, -0.2); c.lineTo(0.12, -0.2); c.lineTo(0.12, 0.15); c.lineTo(0.38, 0.2); c.lineTo(0.38, 0.45); c.lineTo(-0.22, 0.45); c.closePath(); c.fill(); }], // seated man
  ["tall", (c) => { c.fillRect(-0.12, -0.45, 0.24, 0.9); c.clearRect(-0.04, -0.3, 0.08, 0.6); }],                                                                // cloth
  ["flat", (c) => { c.lineWidth = 0.1; c.strokeRect(-0.38, -0.16, 0.76, 0.3); }],                                                                                 // house
  ["sq", (c) => { c.lineWidth = 0.1; c.beginPath(); c.moveTo(0, 0.45); c.lineTo(0, -0.1); c.bezierCurveTo(-0.4, -0.5, 0.4, -0.5, 0, -0.1); c.stroke(); }],       // rope
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.45, 0.12); c.lineTo(-0.3, -0.1); c.lineTo(0.2, -0.12); c.lineTo(0.3, -0.25); c.lineTo(0.45, -0.1); c.lineTo(0.35, 0.12); c.closePath(); c.fill(); }], // lion couchant
];
/** Signs of the builders: they read like the scribes' but they are nodes and traces. */
const ALIEN_SIGNS: [Shape, (c: C) => void][] = [
  ["sq", (c) => { c.lineWidth = 0.1; c.strokeRect(-0.25, -0.25, 0.5, 0.5); c.fillRect(-0.08, -0.08, 0.16, 0.16); c.beginPath(); c.moveTo(-0.25, 0); c.lineTo(-0.5, 0); c.moveTo(0.25, 0); c.lineTo(0.5, 0); c.stroke(); }],
  ["tall", (c) => { c.lineWidth = 0.1; c.beginPath(); c.moveTo(0, -0.5); c.lineTo(0, -0.1); c.lineTo(0.18, 0.08); c.lineTo(0.18, 0.5); c.stroke(); c.beginPath(); c.arc(0, -0.1, 0.1, 0, TAU); c.fill(); }],
  ["flat", (c) => { for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-0.3 + i * 0.3, 0, 0.1, 0, TAU); c.fill(); } c.lineWidth = 0.06; c.beginPath(); c.moveTo(-0.45, 0); c.lineTo(0.45, 0); c.stroke(); }],
  ["sq", (c) => { c.lineWidth = 0.09; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.lineTo(Math.cos(a) * 0.32, Math.sin(a) * 0.32); } c.closePath(); c.stroke(); c.beginPath(); c.arc(0, 0, 0.08, 0, TAU); c.fill(); }],
  ["tall", (c) => { c.lineWidth = 0.1; c.beginPath(); c.moveTo(-0.15, -0.5); c.lineTo(-0.15, 0.5); c.moveTo(0.15, -0.5); c.lineTo(0.15, -0.1); c.lineTo(-0.15, 0.15); c.stroke(); }],
  ["sq", (c) => { c.lineWidth = 0.09; c.beginPath(); c.ellipse(0, 0, 0.38, 0.16, 0, 0, TAU); c.stroke(); for (const k of [-0.18, 0, 0.18]) { c.beginPath(); c.arc(k, 0, 0.055, 0, TAU); c.fill(); } }],
];

/** One sign in a box `s` wide, centred at (x, y); `strange` 0..1 is the chance it is the builders' sign. */
function sign(g: G, x: number, y: number, s: number, k: number, col: string, alien: boolean) {
  const c = g.c, [, f] = alien ? ALIEN_SIGNS[k % ALIEN_SIGNS.length] : SIGNS[k % SIGNS.length];
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.strokeStyle = col; c.lineCap = "round"; c.lineJoin = "round"; f(c); c.restore();
  if (alien && g.gl) { g.gl.save(); g.gl.setTransform(g.c.getTransform()); g.gl.translate(x, y); g.gl.scale(s, s); g.gl.fillStyle = rgba(TEAL, 0.75); g.gl.strokeStyle = rgba(TEAL, 0.75); g.gl.lineCap = "round"; f(g.gl); g.gl.restore(); }
}

/** A column of text between ruled lines, from top to bottom, `wd` wide. Up the pyramid its rules become traces. */
function column(g: G, x: number, top: number, bot: number, wd: number, seed: number, cols?: string[]) {
  const c = g.c, P = g.P, R = rng(seed), w = g.w;
  const pal = cols ?? [P.blue, P.blue, P.green, P.red, P.black];
  const traced = sm(0.35, 0.8, w);
  // the ruled lines
  c.fillStyle = rgba(P.line, 0.75);
  c.fillRect(x - wd / 2, top, Math.max(0.35, g.lw * 0.9), bot - top); c.fillRect(x + wd / 2, top, Math.max(0.35, g.lw * 0.9), bot - top);
  if (traced > 0 && g.gl) {
    g.gl.fillStyle = rgba(TEAL, 0.25 + 0.5 * traced);
    g.gl.fillRect(x - wd / 2, top, Math.max(0.35, g.lw * 0.9), bot - top); g.gl.fillRect(x + wd / 2, top, Math.max(0.35, g.lw * 0.9), bot - top);
  }
  const q = wd * 0.82;
  let y = top + wd * 0.2;
  while (y + q * 0.5 < bot - wd * 0.15) {
    const alien = R() < sm(0.25, 1, w) * 0.85;
    const set = alien ? ALIEN_SIGNS : SIGNS;
    const k = (R() * set.length) | 0, shape = set[k][0], col = pal[(R() * pal.length) | 0];
    if (shape === "tall") {
      const k2 = (R() * set.length) | 0;
      sign(g, x - q * 0.22, y + q * 0.5, q * 0.85, k, col, alien);
      if (set[k2][0] === "tall") sign(g, x + q * 0.22, y + q * 0.5, q * 0.85, k2, pal[(R() * pal.length) | 0], alien);
      y += q * 1.05;
    } else if (shape === "flat") {
      sign(g, x, y + q * 0.25, q, k, col, alien);
      const k2 = (R() * set.length) | 0;
      if (set[k2][0] === "flat" && y + q * 0.9 < bot) { sign(g, x, y + q * 0.7, q, k2, pal[(R() * pal.length) | 0], alien); y += q * 1.0; }
      else y += q * 0.55;
    } else { sign(g, x, y + q * 0.48, q * 0.9, k, col, alien); y += q * 1.02; }
    // the rules give off a trace, now and then, that runs across the wall
    if (traced > 0.2 && R() < traced * 0.35 && g.gl) {
      const s = R() < 0.5 ? -1 : 1, len = wd * (1 + R() * 3 * traced);
      const x0 = x + (s * wd) / 2, yy = y - q * 0.3;
      for (const [q2, a, lw] of [[c, 0.8, 1.1], [g.gl, 0.9, 0.9]] as const) {
        q2.strokeStyle = q2 === c ? rgba(P.line, 0.7) : rgba(TEAL, a); q2.lineWidth = g.lw * lw;
        q2.beginPath(); q2.moveTo(x0, yy); q2.lineTo(x0 + s * len * 0.5, yy); q2.lineTo(x0 + s * len * 0.6, yy + wd * 0.4); q2.lineTo(x0 + s * len, yy + wd * 0.4); q2.stroke();
        q2.fillStyle = q2.strokeStyle; q2.beginPath(); q2.arc(x0 + s * len, yy + wd * 0.4, g.lw * 1.4, 0, TAU); q2.fill();
      }
    }
  }
}

/** A short caption of signs over a figure's head, written in a row. */
function caption(g: G, x0: number, x1: number, y: number, h: number, seed: number) {
  const R = rng(seed), P = g.P, n = Math.max(1, Math.floor((x1 - x0) / (h * 0.9)));
  for (let i = 0; i < n; i++) {
    const alien = R() < sm(0.25, 1, g.w) * 0.8, set = alien ? ALIEN_SIGNS : SIGNS;
    sign(g, x0 + (i + 0.5) * (x1 - x0) / n, y, h * 0.8, (R() * set.length) | 0, [P.blue, P.green, P.red][(R() * 3) | 0], alien);
  }
}

/** A cartouche: a king's name in a loop of rope. */
function cartouche(g: G, x: number, y0: number, y1: number, wd: number, seed: number) {
  const c = g.c, P = g.P;
  fill(g, new Path2D(`M${x - wd / 2} ${y0 + wd / 2}A${wd / 2} ${wd / 2} 0 0 1 ${x + wd / 2} ${y0 + wd / 2}L${x + wd / 2} ${y1 - wd / 2}A${wd / 2} ${wd / 2} 0 0 1 ${x - wd / 2} ${y1 - wd / 2}Z`), rgba(P.white, 0.55), 1.4);
  c.fillStyle = P.line; c.fillRect(x - wd * 0.55, y1 + g.lw, wd * 1.1, g.lw * 2.2);
  const R = rng(seed), n = Math.floor((y1 - y0 - wd * 0.3) / (wd * 0.72));
  for (let i = 0; i < n; i++) { const alien = R() < sm(0.25, 1, g.w) * 0.9; sign(g, x, y0 + wd * 0.5 + i * wd * 0.72, wd * 0.6, (R() * 18) | 0, [P.red, P.blue, P.black][i % 3], alien); }
}

// ------------------------------------------------------------------------------------------------ things in scenes
/** What is set out for the dead, in one of several ways (`v`): a stand heaped with loaves, meat, gourds and lotus; two
 *  tall jars on their stands, hung with lotus; a great bouquet in a vase; or a mat laid with bread, a calf's leg, figs
 *  and a trussed goose. Up the pyramid a lit stone sits among the rest. */
function offeringTable(g: G, x: number, gy: number, s: number, v = 0) {
  const P = g.P, c = g.c;
  const crystal = (cx: number, cy: number) => { if (g.w > 0.3) { fill(g, `M${cx - 0.03} ${cy}L${cx} ${cy - 0.07}L${cx + 0.03} ${cy}L${cx} ${cy + 0.04}Z`, mixHex(P.white, TEAL, 0.5), 0.6); glow(g, cx, cy - 0.01, 0.12, g.w); } };
  frame(g, x, gy, s, 1, () => {
    switch (((v % 4) + 4) % 4) {
      case 1: {
        for (const [jx, col] of [[-0.11, P.red], [0.11, P.white]] as const) {
          fill(g, `M${jx - 0.05} 0L${jx - 0.03} -.22L${jx + 0.03} -.22L${jx + 0.05} 0Z`, P.ochre, 0.8);
          fill(g, `M${jx - 0.07} -.22L${jx + 0.07} -.22L${jx + 0.06} -.25L${jx - 0.06} -.25Z`, P.ochre, 0.7);
          fill(g, `M${jx - 0.04} -.25Q${jx - 0.1} -.4 ${jx - 0.05} -.58L${jx - 0.03} -.62L${jx + 0.03} -.62L${jx + 0.05} -.58Q${jx + 0.1} -.4 ${jx + 0.04} -.25Z`, col);
          c.fillStyle = P.blue; c.fillRect(jx - 0.07, -0.5, 0.14, 0.02);
        }
        c.strokeStyle = P.green; c.lineWidth = 0.014; c.lineCap = "round"; c.beginPath();
        c.moveTo(-0.11, -0.62); c.quadraticCurveTo(-0.2, -0.5, -0.16, -0.36); c.moveTo(0.11, -0.62); c.quadraticCurveTo(0.21, -0.48, 0.17, -0.34);
        c.moveTo(-0.11, -0.62); c.quadraticCurveTo(0, -0.72, 0.11, -0.62); c.stroke();
        fill(g, "M-.16 -.36L-.19 -.31L-.16 -.33L-.15 -.29L-.13 -.33L-.11 -.31Z", P.blue, 0.5);
        fill(g, "M.17 -.34L.14 -.29L.17 -.31L.18 -.27L.2 -.31L.22 -.29Z", P.blue, 0.5);
        crystal(0, -0.7);
        break;
      }
      case 2: {
        fill(g, "M-.06 0L-.04 -.12L.04 -.12L.06 0Z", P.ochre, 0.8);
        fill(g, "M-.05 -.12Q-.09 -.22 -.04 -.3L.04 -.3Q.09 -.22 .05 -.12Z", P.blue);
        c.fillStyle = P.gold; c.fillRect(-0.05, -0.25, 0.1, 0.015);
        c.strokeStyle = P.green; c.lineWidth = 0.012; c.lineCap = "round"; c.beginPath();
        const heads: number[][] = [];
        for (let i = 0; i < 7; i++) { const a = -0.55 + i * 0.18, L = 0.45 + 0.12 * Math.cos(a * 2); const ex = Math.sin(a) * L * 0.55, ey = -0.3 - Math.cos(a) * L; c.moveTo(0, -0.3); c.quadraticCurveTo(ex * 0.3, -0.5, ex, ey); heads.push([ex, ey, i]); }
        c.stroke();
        for (const [ex, ey, i] of heads) {
          if (i % 2) fill(g, `M${ex} ${ey}L${ex - 0.045} ${ey - 0.07}Q${ex} ${ey - 0.09} ${ex + 0.045} ${ey - 0.07}Z`, P.green, 0.5);
          else fill(g, `M${ex} ${ey}L${ex - 0.035} ${ey - 0.06}L${ex - 0.01} ${ey - 0.035}L${ex} ${ey - 0.075}L${ex + 0.01} ${ey - 0.035}L${ex + 0.035} ${ey - 0.06}Z`, P.blue, 0.5);
        }
        fill(g, "M-.03 -.58Q0 -.66 .03 -.58Q0 -.55 -.03 -.58Z", P.white, 0.5);
        crystal(0, -0.85);
        break;
      }
      case 3: {
        fill(g, "M-.3 0L.3 0L.3 -.03L-.3 -.03Z", P.ochre, 0.7);
        c.strokeStyle = rgba(P.green, 0.9); c.lineWidth = curLW(g); c.beginPath(); for (let xx = -0.28; xx < 0.3; xx += 0.04) { c.moveTo(xx, -0.03); c.lineTo(xx + 0.015, 0); } c.stroke();
        // a calf's foreleg, bread, figs in a basket, a trussed goose on top
        fill(g, "M-.27 -.03L-.26 -.09Q-.2 -.2 -.12 -.18L-.1 -.13Q-.16 -.1 -.18 -.03Z", P.red, 0.7);
        fill(g, "M-.29 -.03L-.25 -.03L-.26 -.07L-.3 -.06Z", P.black, 0.4);
        for (let i = 0; i < 3; i++) { const bx = -0.06 + i * 0.07; fill(g, `M${bx - 0.03} -.03Q${bx} -.12 ${bx + 0.03} -.03Z`, i % 2 ? P.yellow : P.ochre, 0.6); }
        fill(g, "M.14 -.03L.28 -.03L.26 -.1L.16 -.1Z", P.ochre, 0.7);
        for (let i = 0; i < 5; i++) dot(c, 0.165 + i * 0.022, -0.115 - (i % 2) * 0.01, 0.014, i % 2 ? P.red : mixHex(P.red, P.black, 0.3));
        fill(g, "M-.12 -.14Q-.1 -.24 .02 -.22Q.12 -.2 .12 -.14Q.06 -.1 -.06 -.11Z", P.white, 0.8);
        tube(g, [[0.1, -0.18], [0.16, -0.25], [0.2, -0.24]], 0.018, P.white);
        c.strokeStyle = P.red; c.lineWidth = curLW(g) * 1.4; c.beginPath(); c.moveTo(-0.04, -0.22); c.lineTo(-0.03, -0.11); c.moveTo(0.04, -0.21); c.lineTo(0.05, -0.115); c.stroke();
        crystal(-0.2, -0.24);
        break;
      }
      default: {
        fill(g, "M-.03 0L-.02 -.3L.02 -.3L.03 0Z", P.ochre);
        fill(g, "M-.22 -.3L.22 -.3L.22 -.33L-.22 -.33Z", P.ochre);
        for (let i = 0; i < 7; i++) { const xx = -0.18 + i * 0.06; fill(g, `M${xx - 0.022} -.33Q${xx} -.52 ${xx + 0.022} -.33Z`, i % 2 ? P.yellow : P.ochre, 0.6); }
        // above: a haunch, gourds, a lettuce, a duck, lotus on top
        fill(g, "M-.2 -.55Q-.16 -.64 -.06 -.6Q-.04 -.54 -.12 -.52Z", P.red, 0.7);
        fill(g, "M-.02 -.54Q.0 -.64 .08 -.62Q.12 -.56 .06 -.53Z", P.green, 0.7);
        fill(g, "M.08 -.54Q.12 -.62 .2 -.58L.21 -.54Z", P.white, 0.7);
        fill(g, "M-.12 -.62Q-.1 -.72 -.04 -.73Q0 -.68 -.04 -.62Z", P.yellow, 0.7);
        fill(g, "M.02 -.64Q.06 -.74 .12 -.72Q.14 -.66 .1 -.63Z", P.red, 0.7);
        fill(g, "M-.06 -.75L-.04 -.82L-.02 -.76L.0 -.83L.02 -.75Z", P.blue, 0.6);
        if (g.w > 0.3) { fill(g, "M-.01 -.84L.02 -.9L.05 -.84L.02 -.8Z", mixHex(P.white, TEAL, 0.5), 0.6); glow(g, 0.02, -0.85, 0.12, g.w); }
      }
    }
  });
}
/** A chair with lion's legs, and the cushion. */
function throne(g: G, x: number, gy: number, s: number, dir: number) {
  const P = g.P;
  frame(g, x, gy, s, dir, () => {
    fill(g, "M-.13 -.3L.17 -.3L.17 -.27L-.13 -.27Z", P.ochre);
    fill(g, "M-.15 -.3L-.13 -.66L-.09 -.66L-.1 -.3Z", P.ochre);
    for (const lx of [-0.11, 0.13]) fill(g, `M${lx - 0.02} -.27L${lx + 0.02} -.27L${lx + 0.015} -.06L${lx + 0.05} 0L${lx - 0.02} 0Z`, P.ochre, 0.8);
    g.c.fillStyle = P.black; g.c.fillRect(-0.15, -0.32, 0.32, 0.02);
    g.c.fillStyle = P.white; g.c.fillRect(-0.12, -0.36, 0.26, 0.04);
  });
}
/** A boat. Papyrus at first; up the pyramid its hull lengthens, grows ribs and fins and a disc for a sail. */
function boat(g: G, x: number, gy: number, L: number, dir: number, crew: Who[], o: { sail?: boolean; cabin?: boolean; solar?: boolean; ship?: number } = {}) {
  const P = g.P, c = g.c, ship = o.ship ?? sm(0.5, 1, g.w);
  const H = L * 0.1;
  frame(g, x, gy, L, dir, () => {
    // the hull, its ends bound and raised; a ship's is sheer and keeled
    const up = 0.16 * (1 - ship * 0.6), hullCol = ship > 0.4 ? mixHex(P.ochre, P.grey, ship) : o.solar ? P.ochre : P.green;
    const hull = `M-.5 ${-up}Q-.44 ${-0.02} -.3 .0L.3 .0Q.44 -.02 .5 ${-up - 0.04 * ship}L.48 ${-up + 0.01}Q.4 -.045 .3 -.04L-.3 -.04Q-.42 -.045 -.48 ${-up + 0.01}Z`;
    if (ship > 0.3) {
      // a keel fin below, and two more aft
      fill(g, `M-.12 0L.12 0L.05 ${0.07 * ship}Z`, P.grey);
      fill(g, `M-.42 -.06L-.55 ${-0.02 - 0.08 * ship}L-.46 -.02Z`, P.grey);
    }
    fill(g, hull, hullCol);
    c.strokeStyle = P.line; c.lineWidth = curLW(g) * 0.8; c.beginPath();
    if (ship < 0.5) for (let i = -0.46; i <= 0.46; i += 0.035) { const yy = -0.02 - (Math.abs(i) > 0.3 ? (Math.abs(i) - 0.3) * up * 4 : 0); c.moveTo(i, yy - 0.02); c.lineTo(i, yy + 0.015); }
    else for (let i = -0.35; i <= 0.35; i += 0.07) { c.moveTo(i, -0.04); c.lineTo(i + 0.02, 0); }
    c.stroke();
    if (ship > 0.4 && g.gl) { g.gl.strokeStyle = rgba(TEAL, 0.8); g.gl.lineWidth = curLW(g) * 1.6; g.gl.beginPath(); g.gl.moveTo(-0.3, -0.02); g.gl.lineTo(0.3, -0.02); g.gl.stroke(); for (let i = -0.3; i <= 0.3; i += 0.15) glow(g, i, -0.02, 0.03, 0.8); }
    if (o.cabin) {
      fill(g, "M-.12 -.04L-.12 -.16L.1 -.16L.1 -.04Z", P.white);
      for (let i = -0.11; i < 0.1; i += 0.03) { c.fillStyle = [P.red, P.blue, P.green][Math.round(i * 100) % 3 < 0 ? 0 : Math.round(i * 100) % 3]; c.fillRect(i, -0.155, 0.015, 0.11); }
      fill(g, "M-.14 -.16L.12 -.16L.12 -.175L-.14 -.175Z", P.ochre, 0.6);
    }
    if (o.sail) {
      if (ship < 0.55) {
        tube(g, [[0.02, -0.04], [0.02, -0.4]], 0.012, P.ochre);
        fill(g, "M-.1 -.37L.14 -.37L.12 -.12L-.08 -.12Z", P.white);
        c.strokeStyle = P.ochre; c.lineWidth = 0.008; c.beginPath(); c.moveTo(-0.12, -0.37); c.lineTo(0.16, -0.37); c.moveTo(-0.1, -0.12); c.lineTo(0.14, -0.12); c.stroke();
      } else {
        // the sail is a disc now, edge-on to no wind
        tube(g, [[0.02, -0.04], [0.02, -0.18]], 0.014, P.grey);
        fill(g, "M-.12 -.3A.14 .14 0 1 1 .16 -.3A.14 .14 0 1 1 -.12 -.3Z", mixHex(P.white, P.grey, 0.4));
        c.strokeStyle = P.blue; c.lineWidth = 0.008; c.beginPath(); c.arc(0.02, -0.3, 0.1, 0, TAU); c.moveTo(0.06, -0.3); c.arc(0.02, -0.3, 0.04, 0, TAU); c.stroke();
        glow(g, 0.02, -0.3, 0.12, 0.7);
      }
    }
    if (o.solar) {
      // a sun in a shrine amidships
      fill(g, "M-.1 -.04L-.1 -.24L.08 -.24L.08 -.04Z", rgba(P.white, 0.4), 1);
      c.strokeStyle = P.line; c.lineWidth = curLW(g); c.strokeRect(-0.1, -0.24, 0.18, 0.2);
      fill(g, "M-.075 -.14A.065 .065 0 1 1 .055 -.14A.065 .065 0 1 1 -.075 -.14Z", P.red);
      if (g.w > 0.3) { c.strokeStyle = P.gold; c.lineWidth = curLW(g) * 0.9; c.beginPath(); c.arc(-0.01, -0.14, 0.045, 0, TAU); c.stroke(); }
    }
    // the steering oar at the stern
    tube(g, [[-0.4, -0.12], [-0.47, 0.06]], 0.01, P.ochre);
  });
  // the crew stand on the deck
  const n = crew.length, mid = o.cabin || o.solar;
  crew.forEach((who, i) => {
    let t = n === 1 ? 0.2 : -0.34 + (0.68 * i) / (n - 1);
    // keep clear of a cabin or shrine amidships
    if (mid) { const h = Math.ceil(n / 2); t = i < h ? -0.38 + (0.22 * i) / Math.max(1, h - 1) : 0.18 + (0.2 * (i - h)) / Math.max(1, n - h - 1); }
    person(g, x + dir * t * L, gy - L * 0.03, (who as Who & { s?: number }).s ?? L * 0.34, dir, who);
  });
  void H;
}
/** The river, as it is always painted: a blue band of zigzags. */
function water(g: G, x0: number, x1: number, y: number, h: number) {
  const c = g.c, P = g.P;
  c.fillStyle = P.blue; c.fillRect(x0, y, x1 - x0, h);
  c.strokeStyle = rgba(P.black, 0.8); c.lineWidth = g.lw; c.lineJoin = "miter"; c.beginPath();
  const rows = Math.max(1, Math.round(h / 2.4)), st = 1.6;
  for (let r = 0; r < rows; r++) { const yy = y + ((r + 0.5) * h) / rows; for (let x = x0, i = 0; x <= x1; x += st, i++) c[i ? "lineTo" : "moveTo"](x, yy + (i % 2 ? -0.5 : 0.5)); }
  c.stroke();
  if (g.w > 0.4 && g.gl) { g.gl.strokeStyle = rgba(TEAL, 0.5 * g.w); g.gl.lineWidth = g.lw; g.gl.beginPath(); g.gl.moveTo(x0, y + 0.4); g.gl.lineTo(x1, y + 0.4); g.gl.stroke(); }
}
/** A stand of papyrus, umbels nodding, with birds rising from it. */
function papyrus(g: G, x: number, gy: number, h: number, wd: number, seed: number, birds = 5) {
  const c = g.c, P = g.P, R = rng(seed), k = h / 16;
  const n = Math.round(wd / (1.6 * k));
  for (let i = 0; i < n; i++) {
    const xx = x - wd / 2 + (i + 0.5) * (wd / n), top = gy - h * (0.7 + R() * 0.3), lean = (R() - 0.5) * 2;
    c.strokeStyle = P.green; c.lineWidth = Math.max(0.4, g.lw * 1.1 * Math.sqrt(k)); c.beginPath(); c.moveTo(xx, gy); c.quadraticCurveTo(xx, top + h * 0.3, xx + lean * k, top); c.stroke();
    c.fillStyle = i % 3 ? P.green : mixHex(P.green, P.yellow, 0.3); c.strokeStyle = P.line; c.lineWidth = g.lw * 0.6;
    const ux = xx + lean * k;
    c.beginPath(); c.moveTo(ux, top); c.lineTo(ux - 1.6 * k, top - 2.4 * k); c.quadraticCurveTo(ux, top - 3.2 * k, ux + 1.6 * k, top - 2.4 * k); c.closePath(); c.fill(); c.stroke();
  }
  for (let i = 0; i < birds; i++) bird(g, x - wd * 0.45 + R() * wd * 0.9, gy - h * (0.75 + R() * 0.3), (2.2 + R()) * k, R() < 0.5 ? 1 : -1, R());
}
function bird(g: G, x: number, y: number, s: number, dir: number, k: number) {
  const P = g.P, c = g.c, w = g.w;
  frame(g, x, y, s, dir, () => {
    // a duck or a heron in flight, wings up; strange birds have a second pair
    fill(g, "M-.5 .1Q-.1 -.05 .3 .05L.5 -.05L.45 .12Q.1 .25 -.5 .1Z", k < 0.5 ? P.white : P.blue, 0.8);
    fill(g, "M-.1 .05L-.25 -.5L.1 .02Z", k < 0.5 ? P.blue : P.ochre, 0.8);
    if (w > 0.6) fill(g, "M.05 .08L.1 -.4L.22 .06Z", P.ochre, 0.8);
    dot(c, 0.42, 0.0, 0.04, w > 0.5 ? TEAL : P.black);
  });
}
/** A fish under the water line. */
function fish(g: G, x: number, y: number, s: number, dir: number) {
  frame(g, x, y, s, dir, () => {
    fill(g, "M-.5 0Q-.1 -.3 .4 0Q-.1 .3 -.5 0ZM-.5 0L-.7 -.2L-.7 .2Z", g.P.grey, 0.8);
    dot(g.c, 0.25, -0.04, 0.04, g.w > 0.5 ? TEAL : g.P.black);
  });
}
/** The winged sun over a door. Higher up its disc is an eye, and its feathers are vanes. */
function wingedSun(g: G, x: number, y: number, span: number) {
  const c = g.c, P = g.P, w = g.w;
  const h = span * 0.16;
  for (const s of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      const yy = y - h * 0.25 + r * h * 0.28, len = span / 2 * (1 - r * 0.12);
      c.fillStyle = [P.blue, P.green, P.red][r];
      c.beginPath(); c.moveTo(x + s * h * 0.4, yy);
      if (w < 0.6) c.quadraticCurveTo(x + s * len * 0.6, yy - h * (0.35 - r * 0.1), x + s * len, yy - h * 0.2 + r * h * 0.05);
      else c.lineTo(x + s * len, yy - h * 0.1);
      c.lineTo(x + s * len * 0.96, yy + h * 0.18); c.quadraticCurveTo(x + s * len * 0.6, yy + h * 0.06, x + s * h * 0.4, yy + h * 0.24); c.closePath(); c.fill();
      c.strokeStyle = P.line; c.lineWidth = g.lw * 0.7; c.stroke();
    }
    // the two cobras
    c.fillStyle = P.gold; c.beginPath(); c.ellipse(x + s * h * 0.62, y + h * 0.3, h * 0.12, h * 0.32, 0, 0, TAU); c.fill();
  }
  c.fillStyle = P.red; c.beginPath(); c.arc(x, y, h * 0.55, 0, TAU); c.fill(); c.strokeStyle = P.line; c.lineWidth = g.lw; c.stroke();
  if (w > 0.25) {
    // it looks back
    c.fillStyle = P.white; c.beginPath(); c.ellipse(x, y, h * 0.4, h * 0.2, 0, 0, TAU); c.fill();
    dot(c, x, y, h * 0.14, mixHex(TEAL, "#ffffff", 0.2)); glow(g, x, y, h * 0.9, 0.5 + 0.5 * w);
  }
}

// ------------------------------------------------------------------------------------------------ the wall
/** The cornice frieze: a row of tied reed bundles (kheker), in turn red, blue and green. */
function kheker(g: G, x0: number, x1: number, y: number, h: number) {
  const c = g.c, P = g.P, w = g.w, st = h * 0.62;
  c.fillStyle = P.white; c.fillRect(x0, y, x1 - x0, h);
  const cols = [P.red, P.blue, P.green];
  let i = 0;
  for (let x = x0 + ((((x0 % st) + st) % st) ? st - (((x0 % st) + st) % st) : 0); x < x1; x += st, i++) {
    const cx = x + st / 2, top = y + h * 0.06, col = cols[i % 3];
    c.fillStyle = col; c.strokeStyle = P.line; c.lineWidth = g.lw * 0.7;
    c.beginPath();
    if (w < 0.6) {
      // a bulb, a waist with its ties, and the splayed foot
      c.moveTo(cx - st * 0.3, y + h); c.lineTo(cx - st * 0.14, y + h * 0.62); c.quadraticCurveTo(cx - st * 0.42, y + h * 0.3, cx, top); c.quadraticCurveTo(cx + st * 0.42, y + h * 0.3, cx + st * 0.14, y + h * 0.62); c.lineTo(cx + st * 0.3, y + h); c.closePath();
    } else {
      // pylons now, each with a lit node in its head
      c.moveTo(cx - st * 0.3, y + h); c.lineTo(cx - st * 0.12, y + h * 0.3); c.lineTo(cx, top); c.lineTo(cx + st * 0.12, y + h * 0.3); c.lineTo(cx + st * 0.3, y + h); c.closePath();
    }
    c.fill(); c.stroke();
    c.fillStyle = P.white; c.fillRect(cx - st * 0.16, y + h * 0.55, st * 0.32, h * 0.07);
    c.beginPath(); c.arc(cx, y + h * 0.32, st * 0.08, 0, TAU); c.fill();
    if (w > 0.5 && g.gl) { g.gl.fillStyle = rgba(TEAL, 0.9); g.gl.beginPath(); g.gl.arc(cx, y + h * 0.32, st * 0.1, 0, TAU); g.gl.fill(); }
  }
  c.fillStyle = P.black; c.fillRect(x0, y + h - g.lw * 1.2, x1 - x0, g.lw * 1.2);
}
/** The block border: a run of coloured oblongs between black lines, under the frieze and along the dado. */
function blocks(g: G, x0: number, x1: number, y: number, h: number) {
  const c = g.c, P = g.P, st = h * 1.8, cols = [P.blue, P.white, P.red, P.white, P.green, P.white];
  c.fillStyle = P.black; c.fillRect(x0, y, x1 - x0, h);
  let i = 0;
  for (let x = x0 - (((x0 % st) + st) % st); x < x1; x += st, i++) { c.fillStyle = cols[((i % 6) + 6) % 6]; c.fillRect(x + h * 0.15, y + h * 0.18, st - h * 0.3, h * 0.64); }
}
/** A register's ground line. */
function groundLine(g: G, x0: number, x1: number, y: number) {
  const c = g.c, P = g.P;
  c.fillStyle = P.black; c.fillRect(x0, y, x1 - x0, g.lw * 1.4);
  c.fillStyle = P.blue; c.fillRect(x0, y + g.lw * 1.4, x1 - x0, 1.1);
  c.fillStyle = P.black; c.fillRect(x0, y + g.lw * 1.4 + 1.1, x1 - x0, g.lw);
}

// ------------------------------------------------------------------------------------------------ animals
// The painters' animals: Horus's falcon, Bastet's cat, Anubis's jackal, Thoth's ibis, the cobra of the crown, the
// lion. Each is drawn in its own frame, standing at (0, 0), one unit tall, facing +x. They go strange as the people
// do: more eyes, longer necks, a second pair of wings, and at the top no faces at all.

/** How many eyes a beast has at this strangeness. */
const nEyes = (w: number) => (w < 0.25 ? 1 : w < 0.45 ? 3 : w < 0.7 ? 4 : 6);
/** A painted eye in figure units, `s` its size; a lit one glows. */
function beastEye(g: G, x: number, y: number, s: number, lit: boolean) {
  fill(g, `M${x - 0.03 * s} ${y}Q${x} ${y - 0.024 * s} ${x + 0.028 * s} ${y + 0.002 * s}Q${x} ${y + 0.017 * s} ${x - 0.03 * s} ${y}Z`, lit ? mixHex(g.P.white, TEAL, 0.2) : g.P.white, 0.6);
  dot(g.c, x + 0.004 * s, y - 0.001 * s, 0.011 * s, lit ? mixHex(TEAL, "#ffffff", 0.25) : g.P.black);
  if (lit) glow(g, x, y, 0.05 * s, 0.8);
}
/** Eyes at the given places: the first the beast's own, the rest grown since. */
function eyesAt(g: G, at: number[][], n: number, s: number) {
  for (let i = 0; i < Math.min(n, at.length); i++) beastEye(g, at[i][0], at[i][1], i ? s * 0.85 : s, i > 0 || g.w > 0.45);
}
/** Paint with another strangeness for a moment (an animal can be stranger than the people around it). */
function strangeAs<T>(g: G, w: number | undefined, f: () => T): T {
  const prev = g.w; if (w !== undefined) g.w = w;
  try { return f(); } finally { g.w = prev; }
}
/** A perch: a block painted as a palace front, as Horus stands on the king's name. Moves the frame up onto it. */
function perchBox(g: G, top: number) {
  const c = g.c, P = g.P;
  fill(g, `M-.24 0L.24 0L.24 ${-top}L-.24 ${-top}Z`, P.white);
  for (let i = 0; i < 4; i++) { c.fillStyle = [P.red, P.blue, P.green, P.blue][i]; c.fillRect(-0.2 + i * 0.105, -top + 0.02, 0.07, top - 0.04); }
  c.strokeStyle = P.line; c.lineWidth = curLW(g); c.strokeRect(-0.24, -top, 0.48, top);
  c.translate(0, -top);
}

// ------------------------------------------------------------------------------------------------ Bastet's cats
// Every cat on these walls is one of Bastet's: black, long in the neck, its ears up, as still as its own statue, with
// a gold eye lined in kohl, gold in its ears and a broad collar of beads at its throat. No two sit alike, and no two
// wear the same jewels. Up the pyramid they keep the black and the gold and go wrong the way everything else does.
const catInk = (g: G) => mixHex(g.P.black, g.w > 0.45 ? "#162a30" : "#241e28", 0.4);
/** What keeps black from running into black: a charcoal line on the sandstone, a teal-grey one on the metal. */
const catRim = (g: G) => (g.w > 0.45 ? mixHex(catInk(g), TEAL, 0.3) : mixHex(g.P.black, "#948878", 0.36));
/** A black shape with its rim. */
function ink(g: G, d: string, k = 1) {
  const p = D(d), c = g.c;
  c.fillStyle = catInk(g); c.fill(p);
  c.strokeStyle = catRim(g); c.lineWidth = curLW(g) * 1.15 * k; c.lineJoin = "round"; c.stroke(p);
  if (g.gl && g.w > 0.45) { const q = g.gl; q.setTransform(c.getTransform()); q.strokeStyle = rgba(TEAL, 0.13); q.lineWidth = curLW(g) * 2.4; q.lineJoin = "round"; q.stroke(p); }
}
/** A black limb or tail with its rim. */
function itube(g: G, pts: number[][], wid: number) {
  const c = g.c, path = (q: C) => { q.beginPath(); pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); };
  c.lineCap = "round"; c.lineJoin = "round"; path(c);
  c.strokeStyle = catRim(g); c.lineWidth = wid + curLW(g) * 2.3; c.stroke();
  c.strokeStyle = catInk(g); c.lineWidth = wid; c.stroke();
}
/** A line drawn inside the black, to part a leg from a flank. */
function rimLine(g: G, d: string, k = 1) { const c = g.c; c.strokeStyle = catRim(g); c.lineWidth = curLW(g) * k; c.lineCap = "round"; c.stroke(D(d)); }
function goldLine(g: G, d: string, k = 1.2) { const c = g.c; c.strokeStyle = g.P.gold; c.lineWidth = curLW(g) * k; c.lineCap = "round"; c.lineJoin = "round"; c.stroke(D(d)); }
/** Gold and blue rings down a tail, as the second painter gave hers. */
function bandTail(g: G, pts: number[][], wid: number) {
  const c = g.c;
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineCap = "butt"; c.lineWidth = wid * 0.82;
  c.setLineDash([wid * 0.5, wid * 1.9]); c.lineDashOffset = -wid * 2.2; c.strokeStyle = g.P.gold; c.stroke();
  c.lineDashOffset = -wid * 3.4; c.strokeStyle = g.P.blue; c.stroke();
  c.setLineDash([]); c.lineDashOffset = 0;
}

/** The broad collars, each cat its own: bands from the throat out, which band carries triangles, a fringe of beads
 *  or not, and what hangs at the front. */
interface Collar { bands: (keyof Paint)[]; tri?: number; beads?: boolean; pend?: "scarab" | "disc" | "eye" }
const COLLARS: Collar[] = [
  { bands: ["gold", "red", "blue", "gold", "green"], tri: 4, beads: true },
  { bands: ["gold", "blue", "gold", "blue", "gold"], beads: true },
  { bands: ["blue", "gold", "red"], tri: 2, beads: true, pend: "scarab" },
  { bands: ["red", "gold"], pend: "disc" },
  { bands: ["gold", "green", "gold", "red"], tri: 3, pend: "eye" },
  { bands: ["blue", "red", "blue"], beads: true },
  { bands: ["gold", "red", "gold", "blue"], tri: 1, beads: true, pend: "disc" },
  { bands: ["green", "gold", "blue", "gold"], beads: true, pend: "scarab" },
  { bands: ["red", "blue", "gold"], beads: true },
  { bands: ["gold", "blue", "red", "gold", "blue"], tri: 2, pend: "eye" },
  { bands: ["green", "red", "gold"], tri: 2, beads: true },
  { bands: ["blue", "gold", "blue", "gold"], tri: 3, beads: true },
];
/** A wesekh: its top edge runs from the back of the neck A to the throat B, and it hangs `sag` deep at the middle. */
function wesekh(g: G, ax: number, ay: number, bx: number, by: number, sag: number, k: number) {
  const c = g.c, P = g.P, st = COLLARS[k % COLLARS.length], n = st.bands.length;
  const mx = (ax + bx) / 2, my = (ay + by) / 2, L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L;
  const C = (t: number) => [mx + nx * sag * 2 * t, my + ny * sag * 2 * t];
  const q = (t: number, s: number) => { const [cx, cy] = C(t), u = 1 - s; return [u * u * ax + 2 * u * s * cx + s * s * bx, u * u * ay + 2 * u * s * cy + s * s * by]; };
  const curve = (t: number) => { const [cx, cy] = C(t); c.quadraticCurveTo(cx, cy, bx, by); };
  const band = (t0: number, t1: number) => { const [cx, cy] = C(t0); c.beginPath(); c.moveTo(ax, ay); curve(t1); c.quadraticCurveTo(cx, cy, ax, ay); c.closePath(); };
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    band(t0, t1); c.fillStyle = P[st.bands[i]]; c.fill();
    if (st.tri === i) {
      const m = 8;
      for (let j = 0; j < m; j++) {
        const [p0x, p0y] = q(t1, (j + 0.12) / m), [p1x, p1y] = q(t1, (j + 0.88) / m), [ex, ey] = q(t0 + (t1 - t0) * 0.1, (j + 0.5) / m);
        c.fillStyle = j % 2 ? P.green : P.red; c.beginPath(); c.moveTo(p0x, p0y); c.lineTo(p1x, p1y); c.lineTo(ex, ey); c.closePath(); c.fill();
      }
    }
    if (i < n - 1) { c.strokeStyle = P.line; c.lineWidth = curLW(g) * 0.5; c.beginPath(); c.moveTo(ax, ay); curve(t1); c.stroke(); }
  }
  band(0, 1); c.strokeStyle = P.line; c.lineWidth = curLW(g) * 0.9; c.stroke();
  if (st.beads) {
    const m = 10, r = sag * 0.085;
    for (let j = 1; j < m; j++) { const [px, py] = q(1, j / m); dot(c, px + nx * r * 1.4, py + ny * r * 1.4, r, j % 2 ? P.gold : P.red); }
  }
  if (st.pend) {
    const [px, py] = q(1, 0.5), r = sag * 0.3, ox = px + nx * r * 1.2, oy = py + ny * r * 1.2;
    if (st.pend === "disc") { dot(c, ox, oy, r, P.gold); dot(c, ox, oy, r * 0.55, P.red); }
    else if (st.pend === "scarab") {
      dot(c, ox, oy, r * 1.05, P.gold);
      c.fillStyle = P.blue; c.beginPath(); c.ellipse(ox, oy + r * 0.1, r * 0.55, r * 0.75, 0, 0, TAU); c.fill();
      c.strokeStyle = P.line; c.lineWidth = curLW(g) * 0.5; c.beginPath(); c.moveTo(ox, oy - r * 0.5); c.lineTo(ox, oy + r * 0.8); c.stroke();
    } else {
      dot(c, ox, oy, r * 1.05, P.gold);
      c.fillStyle = P.white; c.beginPath(); c.ellipse(ox, oy, r * 0.7, r * 0.35, 0, 0, TAU); c.fill();
      dot(c, ox, oy, r * 0.25, P.black);
    }
  }
}

/** What a cat wears and how it holds its head. lid: 0 open, 1 half shut, 2 shut. */
interface Jewels { ear?: boolean; nose?: boolean; lid?: number }
const CAT_SKULL = "M-.03 .03Q-.07 -.05 -.03 -.12L-.02 -.31L.06 -.15Q.09 -.165 .12 -.155L.15 -.33L.19 -.135Q.23 -.11 .25 -.07L.29 -.038Q.302 -.012 .282 0Q.24 .02 .2 .03Q.1 .06 -.03 .03Z";
const CAT_EYE = "M.14 -.085Q.175 -.118 .212 -.09Q.18 -.062 .14 -.085Z";
/** A cat's head in profile, facing +x, its origin where the neck meets it (the jaw is on the origin's level). */
function bastetHead(g: G, j: Jewels) {
  const c = g.c, P = g.P, w = g.w, lid = j.lid ?? 0;
  if (w > 0.88) {
    // no face: a tall shell, its ears, a row of eyes down the front of it, and still the earring
    ink(g, "M-.035 -.08L-.08 -.42L.04 -.2Z"); ink(g, "M.09 -.26L.11 -.56L.18 -.27Z");
    ink(g, "M-.03 .03Q-.09 -.22 .06 -.34Q.2 -.42 .27 -.27Q.33 -.1 .27 .01Q.15 .06 -.03 .03Z");
    goldLine(g, "M.11 -.28L.125 -.48", 1.4);
    for (let i = 0; i < 5; i++) beastEye(g, 0.205 + i * 0.016 - (i > 2 ? (i - 2) * 0.02 : 0), -0.29 + i * 0.062, 1.05, lid < 2);
  } else {
    if (w > 0.5) { ink(g, "M-.06 -.08L-.17 -.42L.0 -.13Z"); ink(g, "M.03 -.14L.0 -.47L.1 -.15Z"); }
    ink(g, CAT_SKULL);
    // gold in the ears, ridged
    c.fillStyle = mixHex(P.gold, catInk(g), 0.45); c.fill(D("M-.012 -.135L-.016 -.265L.038 -.155Z"));
    c.fillStyle = P.gold; c.fill(D("M.136 -.158L.15 -.295L.177 -.146Z"));
    c.strokeStyle = catInk(g); c.lineWidth = curLW(g) * 0.7; c.stroke(D("M.148 -.165L.151 -.25M.161 -.158L.158 -.228"));
    // the eye: gold, a slit, lined in kohl to the cheek, with the falcon's tear under it
    if (lid < 2) {
      fill(g, CAT_EYE, P.gold, 0.7);
      c.fillStyle = P.black; c.beginPath(); c.ellipse(0.179, -0.088, 0.0075, 0.0145, 0, 0, TAU); c.fill();
      if (lid === 1) { c.fillStyle = catInk(g); c.fill(D("M.136 -.088Q.175 -.124 .216 -.091L.212 -.084Q.176 -.096 .14 -.08Z")); goldLine(g, "M.14 -.082Q.176 -.095 .212 -.085", 0.9); }
      if (w > 0.45) glow(g, 0.177, -0.087, 0.06, 0.5);
    } else goldLine(g, "M.14 -.085Q.176 -.07 .212 -.089", 1.5);
    goldLine(g, "M.14 -.084L.08 -.076Q.07 -.075 .068 -.068", 1.3);
    goldLine(g, "M.165 -.07Q.163 -.045 .152 -.028Q.146 -.014 .16 -.012", 1.2);
    goldLine(g, "M.13 -.11Q.17 -.135 .216 -.112", 1);
    // mouth and whiskers
    rimLine(g, "M.284 -.006Q.262 .004 .242 -.008", 0.9);
    c.strokeStyle = rgba(mixHex(P.white, catInk(g), 0.25), 0.55); c.lineWidth = curLW(g) * 0.6; c.stroke(D("M.255 -.03L.36 -.058M.255 -.024L.355 -.012M.25 -.018L.34 .02"));
    // eyes grown since
    const EX = [[0.1, -0.12], [0.235, -0.135], [0.06, -0.06], [0.16, -0.165], [0.03, -0.1]];
    for (let i = 1; i < nEyes(w); i++) {
      const [ex, ey] = EX[i - 1];
      if (lid < 2) beastEye(g, ex, ey, 0.85, true);
      else { goldLine(g, `M${ex - 0.024} ${ey}Q${ex} ${ey + 0.014} ${ex + 0.024} ${ey}`, 1.2); glow(g, ex, ey, 0.04, 0.4); }
    }
  }
  if (j.ear) {
    // a gold ring through the front ear, hanging out over the wall, a blue bead on it
    c.strokeStyle = P.gold; c.lineWidth = curLW(g) * 1.7; c.beginPath(); c.arc(0.188, -0.172, 0.022, -0.6, 3.6); c.stroke();
    dot(c, 0.206, -0.15, 0.011, P.blue);
  }
  if (j.nose) { c.strokeStyle = P.gold; c.lineWidth = curLW(g) * 1.6; c.beginPath(); c.arc(0.287, -0.002, 0.019, -0.9, 3.6); c.stroke(); }
}

/** How a cat sits. */
interface CatO extends Jewels {
  w?: number; collar?: number; tail?: "feet" | "up"; bands?: boolean;
  /** one forepaw lifted to something before it */
  paw?: boolean;
  /** the head tipped up (negative) or down, and turned back over the shoulder */
  tilt?: number; back?: boolean;
}
const CAT_SIT = "M0 -.64Q-.05 -.5 -.12 -.42Q-.3 -.26 -.27 -.06Q-.26 0 -.2 0L.22 0Q.235 -.028 .19 -.036L.145 -.036Q.12 -.25 .11 -.4Q.115 -.52 .17 -.6L.13 -.665Z";
/** A cat sitting up as Bastet's statues sit: haunch, then chest and forelegs in one upright line, the neck long,
 *  the head high. Up the pyramid the neck draws out in gold rings, a second pair of ears comes, the eyes
 *  multiply, and at last the face goes. */
function bastet(g: G, x: number, gy: number, S: number, dir: number, o: CatO = {}) {
  strangeAs(g, o.w, () => {
    const c = g.c, P = g.P, w = g.w, neck = 0.36 * sm(0.45, 0.85, w);
    frame(g, x, gy, S / (1 + neck * 0.75), dir, () => {
      const up = o.tail === "up";
      if (up) {
        const t = [[-0.2, -0.07], [-0.34, -0.1], [-0.42, -0.24], [-0.39, -0.4], [-0.31, -0.47]];
        itube(g, t, 0.042); if (o.bands) bandTail(g, t, 0.042);
      }
      ink(g, CAT_SIT);
      rimLine(g, "M.035 -.015Q.03 -.25 -.16 -.34", 1);
      rimLine(g, "M.128 -.04L.105 -.36", 0.9);
      ink(g, "M-.06 0L-.05 -.032L.07 -.032L.09 0Z", 0.8);
      if (!up) {
        const t = [[-0.24, -0.03], [-0.05, -0.022], [0.13, -0.024], [0.215, -0.055], [0.2, -0.1]];
        itube(g, t, 0.04); if (o.bands) bandTail(g, t, 0.04);
      }
      if (o.paw) { itube(g, [[0.13, -0.43], [0.25, -0.5], [0.37, -0.6]], 0.05); itube(g, [[0.37, -0.6], [0.395, -0.63]], 0.062); }
      if (neck > 0.01) {
        ink(g, `M.0 -.6L.02 ${-0.66 - neck}L.14 ${-0.66 - neck}L.165 -.58Z`);
        let s = "";
        for (let yy = -0.67; yy > -0.64 - neck; yy -= 0.05) s += `M.012 ${yy.toFixed(3)}L${(0.15 - (yy + 0.6) * 0.1).toFixed(3)} ${yy.toFixed(3)}`;
        if (s) goldLine(g, s, 1.4);
      }
      wesekh(g, -0.008, -0.635, 0.168, -0.6, 0.13, o.collar ?? 0);
      c.save();
      if (o.back) { c.translate(0.13, -0.665 - neck); c.scale(-1, 1); } else c.translate(0.02, -0.665 - neck);
      if (o.tilt) c.rotate(o.tilt);
      bastetHead(g, o);
      c.restore();
    });
  });
}

/** A cat lying as the sphinx lies, forepaws out before it, head up: or, eyes half shut, not looking at you. */
function catSphinx(g: G, x: number, gy: number, S: number, dir: number, o: CatO = {}) {
  strangeAs(g, o.w, () => {
    const c = g.c;
    frame(g, x, gy, S, dir, () => {
      const t = [[-0.46, -0.05], [-0.6, -0.07], [-0.65, -0.17], [-0.59, -0.23]];
      itube(g, t, 0.04); if (o.bands) bandTail(g, t, 0.04);
      ink(g, "M-.47 0Q-.52 -.15 -.37 -.2Q-.2 -.24 .02 -.23Q.09 -.27 .11 -.43L.24 -.42Q.26 -.3 .24 -.16L.25 -.04L.5 -.036Q.53 -.02 .52 0Z");
      rimLine(g, "M-.08 -.015Q-.1 -.17 -.32 -.18", 1);
      if (o.paw) {
        // one forepaw lifted and held out, the other flat on the ground
        rimLine(g, "M.2 -.04L.44 -.036", 0.8);
        itube(g, [[0.2, -0.1], [0.33, -0.15], [0.45, -0.19]], 0.045); itube(g, [[0.45, -0.19], [0.475, -0.205]], 0.055);
      } else {
        itube(g, [[0.2, -0.065], [0.5, -0.06]], 0.045);
        rimLine(g, "M.2 -.04L.44 -.036", 0.8);
      }
      wesekh(g, 0.105, -0.44, 0.255, -0.4, 0.11, o.collar ?? 0);
      c.save(); c.translate(0.12, -0.44); if (o.tilt) c.rotate(o.tilt);
      bastetHead(g, o);
      c.restore();
    });
  });
}

/** A cat crouched over a fish it has been given, its head down to it, both paws on it. */
function catEat(g: G, x: number, gy: number, S: number, dir: number, o: CatO = {}) {
  strangeAs(g, o.w, () => {
    const c = g.c;
    frame(g, x, gy, S, dir, () => {
      fish(g, 0.46, -0.05, 0.15, -1);
      itube(g, [[-0.4, -0.03], [-0.52, -0.05], [-0.58, -0.12]], 0.04);
      ink(g, "M-.42 0Q-.48 -.22 -.25 -.29Q-.02 -.34 .14 -.27Q.24 -.2 .26 -.1L.3 -.03L.4 -.03L.41 0Z");
      rimLine(g, "M-.1 -.015Q-.12 -.2 -.3 -.24", 1);
      rimLine(g, "M.2 -.03L.36 -.03", 0.8);
      wesekh(g, 0.1, -0.3, 0.24, -0.2, 0.08, o.collar ?? 0);
      c.save(); c.translate(0.16, -0.21); c.rotate(0.45); c.scale(0.9, 0.9);
      bastetHead(g, o);
      c.restore();
    });
  });
}

/** A lady at home, kneeling, dangles a cord with a tassel on it, and her black cat, sitting up as straight as a
 *  statue, lifts one paw to it. Painted as calmly as any offering. */
function catString(g: G, x: number, gy: number, S: number, dir: number) {
  const c = g.c, P = g.P;
  person(g, x, gy, S, dir, { legs: "kneel", arms: "offer", item: "none", item2: "none", female: true, seed: 17 });
  const cx = x + dir * S * 0.6, Sc = S * 0.52;
  // the cord, from her fingers, swinging a little toward the paw, and its tassel
  const hx = x + dir * S * 0.28, hy = gy - S * 0.52, ex = cx - dir * Sc * 0.4, ey = gy - Sc * 0.66;
  bastet(g, cx, gy, Sc, -dir, { paw: true, tilt: 0.12, collar: 8, ear: true });
  c.strokeStyle = P.red; c.lineWidth = S * 0.008; c.lineCap = "round";
  c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo(hx + dir * S * 0.005, ey + S * 0.04, ex, ey); c.stroke();
  frame(g, ex, ey, S, dir, () => {
    fill(g, "M-.012 0L.012 0L.022 .05L-.022 .05Z", P.blue, 0.6);
    dot(c, 0, 0, 0.012, P.gold);
  });
}

/** A child, its head shaved but for the braided lock of youth and a finger at its lip, holds a reed out over a
 *  black cat lying as the sphinx lies; at the reed's end nods a tuft of papyrus, and the cat, grave as a temple
 *  cat, puts out one paw to it. */
function catChild(g: G, x: number, gy: number, S: number, dir: number) {
  const c = g.c, P = g.P;
  const Sc = S * 0.36, cx = x - dir * S * 0.13, Sk = S * 0.5, kx = x + dir * S * 0.21;
  // the plaster has kept both their faces
  (g.keep ??= []).push([cx + dir * Sc * 0.26, gy - Sc * 0.56, Sc * 0.24], [kx, gy - Sk * 0.86, Sk * 0.16]);
  catSphinx(g, cx, gy, Sc, dir, { paw: true, tilt: 0.2, collar: 11, ear: true, bands: true });
  person(g, kx, gy, Sk, -dir, { legs: "stand", arms: "lip", head: "bald", item: "none", item2: "none", kilt: P.white, seed: 31 });
  // the lock of youth: a braid from the side of the shaven head, down past the ear, curled at its end
  frame(g, kx, gy, Sk, -dir, () => {
    const nY = -0.755, H = 1.55, at = (hx: number, hy: number) => `${(0.005 + hx * H).toFixed(4)} ${(nY + hy * H).toFixed(4)}`;
    const lock = `M${at(-0.005, -0.075)}Q${at(-0.03, -0.03)} ${at(-0.03, 0.02)}Q${at(-0.03, 0.06)} ${at(0.0, 0.065)}Q${at(0.012, 0.055)} ${at(0.0, 0.045)}`;
    c.lineCap = "round"; c.strokeStyle = P.line; c.lineWidth = 0.034; c.stroke(D(lock));
    c.strokeStyle = P.black; c.lineWidth = 0.024; c.stroke(D(lock));
    c.strokeStyle = rgba(P.white, 0.4); c.lineWidth = curLW(g) * 0.7; c.setLineDash([0.01, 0.012]); c.stroke(D(lock)); c.setLineDash([]);
  });
  // the reed, from the child's low hand out over the cat, bowing a little, and the papyrus tuft at its end
  const hx = kx - dir * Sk * 0.25, hy = gy - Sk * 0.59, tx = cx + dir * Sc * 0.53, ty = gy - Sc * 0.25;
  c.strokeStyle = P.line; c.lineCap = "round"; c.lineWidth = S * 0.016;
  const reed = () => { c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo((hx + tx) / 2, (hy + ty) / 2 - S * 0.06, tx, ty); c.stroke(); };
  reed(); c.strokeStyle = mixHex(P.green, P.yellow, 0.35); c.lineWidth = S * 0.009; reed();
  // the tuft fans out along the way the reed points
  frame(g, tx, ty, S * 0.1, 1, () => {
    for (let i = -3; i <= 3; i++) { const q = i * 0.33; tube(g, [[0, 0], [Math.cos(q) * 0.42, Math.sin(q) * 0.42]], 0.055, P.green); }
    for (let i = -3; i <= 3; i++) { const q = i * 0.33; dot(c, Math.cos(q) * 0.45, Math.sin(q) * 0.45, 0.05, P.yellow); }
  }, Math.atan2(ty - ((hy + ty) / 2 - S * 0.06), tx - (hx + tx) / 2));
}

/** One of them would like to stroke a cat. The cat lies as the sphinx lies with its back to it, its chin up and its
 *  eyes half shut, and the long hand stops just short of its head. */
function catSnub(g: G, x: number, gy: number, S: number, dir: number) {
  person(g, x, gy, S, dir, { legs: "stand", arms: "down", seed: 88 });
  // one more arm, long and jointed twice, held out over the cat's head
  frame(g, x, gy, S, dir, () => {
    tube(g, [[0.05, -0.46], [0.17, -0.5], [0.3, -0.5], [0.4, -0.47]], 0.026, g.P.skin);
    for (const [fx, fy] of [[0.45, -0.43], [0.44, -0.42], [0.43, -0.41]]) tube(g, [[0.4, -0.47], [0.43, -0.465], [fx, fy]], 0.009, g.P.skin);
  });
  catSphinx(g, x + dir * S * 0.42, gy, S * 0.52, dir, { w: 0, lid: 1, tilt: -0.2, collar: 6, ear: true, nose: true, bands: true });
}

const WING = "M-.13 -.64Q.0 -.72 .11 -.62Q.1 -.42 -.24 -.1L-.29 -.12Q-.2 -.42 -.13 -.64Z";
/** A folded wing in the painters' bands: blue coverts with scales, a red line, long green flight feathers. */
function wingBands(g: G, p: string, top: number) {
  const c = g.c, P = g.P;
  fill(g, p, P.green, 0);
  c.save(); c.clip(D(p));
  c.strokeStyle = rgba(P.line, 0.8); c.lineWidth = curLW(g) * 0.8; c.beginPath();
  for (let k = 0; k < 9; k++) { const xx = -0.34 + k * 0.06; c.moveTo(xx + 0.16, top); c.lineTo(xx - 0.24, top + 0.56); }
  c.stroke();
  c.fillStyle = P.blue; c.fillRect(-1, -2, 2, top + 2);
  c.beginPath();
  for (let yy = top - 0.03; yy > -1.2; yy -= 0.04) for (let xx = -0.4; xx < 0.3; xx += 0.045) { c.moveTo(xx, yy); c.quadraticCurveTo(xx + 0.022, yy + 0.028, xx + 0.045, yy); }
  c.stroke();
  c.fillStyle = P.red; c.fillRect(-1, top, 2, 0.028);
  c.restore();
  c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke(D(p));
}

/** Horus as a falcon, perched, in the double crown when he is king. Up the pyramid: more eyes, then a second pair of
 *  wings raised behind the first, at last no face at all. */
function falcon(g: G, x: number, gy: number, S: number, dir: number, o: { crown?: boolean; perch?: boolean; w?: number } = {}) {
  strangeAs(g, o.w, () => {
    const w = g.w, P = g.P, c = g.c, blank = w > 0.85;
    const base = o.perch ? 0.13 : 0, tall = 1 + base + (o.crown ? 0.36 : 0) + (blank ? 0.12 : 0);
    frame(g, x, gy, S / tall, dir, () => {
      if (o.perch) { perchBox(g, base); if (g.gl) g.gl.setTransform(c.getTransform()); }
      if (w > 0.55) {
        // the second pair: raised behind, its feathers spread like fingers
        const p2 = "M-.04 -.62Q-.14 -.9 -.44 -1.02L-.41 -.95L-.47 -.9L-.4 -.86L-.45 -.8L-.36 -.77L-.38 -.7Q-.22 -.66 -.1 -.55Z";
        fill(g, p2, P.blue);
        c.save(); c.clip(D(p2)); c.strokeStyle = rgba(P.line, 0.8); c.lineWidth = curLW(g) * 0.8; c.beginPath();
        for (let k = 0; k < 7; k++) { c.moveTo(-0.07 - k * 0.012, -0.6); c.lineTo(-0.46 + k * 0.012, -1.0 + k * 0.05); }
        c.stroke(); c.fillStyle = P.red; c.beginPath(); c.moveTo(-0.04, -0.62); c.quadraticCurveTo(-0.14, -0.9, -0.44, -1.02); c.lineTo(-0.42, -0.98); c.quadraticCurveTo(-0.14, -0.86, -0.06, -0.6); c.fill();
        c.restore();
        if (g.gl) { g.gl.setTransform(c.getTransform()); g.gl.strokeStyle = rgba(TEAL, 0.7); g.gl.lineWidth = curLW(g) * 1.6; g.gl.stroke(D(p2)); }
      }
      fill(g, "M-.1 -.3L-.31 -.03L-.19 0L.0 -.26Z", P.blue);
      c.strokeStyle = rgba(P.line, 0.8); c.lineWidth = curLW(g) * 0.8; c.beginPath(); c.moveTo(-0.08, -0.27); c.lineTo(-0.27, -0.03); c.moveTo(-0.04, -0.26); c.lineTo(-0.22, -0.01); c.stroke();
      for (const lx of [0.0, 0.05]) tube(g, [[lx, -0.27], [lx + 0.01, -0.12], [lx + 0.02, -0.03]], 0.04, P.yellow);
      c.strokeStyle = P.black; c.lineWidth = curLW(g) * 1.8; c.beginPath(); for (const lx of [0.02, 0.07]) { c.moveTo(lx, -0.03); c.lineTo(lx + 0.06, 0); c.moveTo(lx, -0.03); c.lineTo(lx - 0.04, 0); } c.stroke();
      fill(g, "M-.14 -.3Q-.17 -.62 .02 -.76Q.14 -.8 .17 -.66Q.19 -.42 .07 -.24Q-.04 -.18 -.14 -.3Z", P.white);
      c.fillStyle = rgba(P.red, 0.8);
      for (const [a, b] of [[0.1, -0.55], [0.13, -0.47], [0.08, -0.4], [0.11, -0.33], [0.13, -0.61]]) { c.beginPath(); c.ellipse(a, b, 0.012, 0.02, 0, 0, TAU); c.fill(); }
      wingBands(g, WING, -0.5);
      if (blank) {
        fill(g, "M.0 -.72Q-.04 -.98 .1 -1.1Q.25 -1.15 .27 -.96Q.26 -.8 .15 -.73Z", mixHex(P.blue, P.black, 0.35));
        for (let i = 0; i < 6; i++) beastEye(g, 0.255 - i * 0.01, -1.02 + i * 0.05, 0.9, true);
      } else {
        fill(g, "M.0 -.72Q-.01 -.9 .09 -.95Q.19 -.97 .225 -.88L.265 -.83L.24 -.8L.215 -.835Q.2 -.78 .15 -.73Z", mixHex(P.blue, P.black, 0.35));
        fill(g, "M.09 -.83Q.16 -.82 .205 -.815Q.19 -.76 .14 -.735Q.1 -.75 .09 -.83Z", P.white, 0.5);
        fill(g, "M.215 -.87L.265 -.83L.24 -.8L.212 -.83Z", P.yellow, 0.6);
        tube(g, [[0.16, -0.855], [0.152, -0.8], [0.135, -0.765]], 0.022, P.black);
        eyesAt(g, [[0.165, -0.88], [0.115, -0.91], [0.07, -0.885], [0.13, -0.94], [0.075, -0.935], [0.035, -0.9]], nEyes(w), 1.35);
      }
      if (o.crown) {
        // the double crown: the white crown of the south inside the red of the north
        fill(g, "M-.01 -.92Q-.04 -1.2 .03 -1.3Q.09 -1.2 .07 -.94Z", P.white);
        fill(g, "M-.05 -.9L-.05 -1.12L.0 -1.12L.0 -.99Q.1 -1.0 .17 -.95L.17 -.9Z", P.red);
        tube(g, [[0.0, -1.0], [0.07, -1.07], [0.05, -1.12]], 0.012, P.gold);
      }
    });
  });
}

/** A falcon with its wings spread, holding the rings of eternity, as over the lintel of a shrine. (x, y) is its body. */
function falconSpread(g: G, x: number, y: number, span: number, dir: number) {
  const P = g.P, c = g.c, w = g.w, blank = w > 0.85;
  frame(g, x, y, span, dir, () => {
    const wing = (s: number, k: number, dy: number) => {
      const p = `M${s * 0.04} ${-0.06 + dy}Q${s * 0.22 * k} ${-0.2 * k + dy} ${s * 0.5 * k} ${-0.05 + dy}L${s * 0.5 * k} ${0.01 + dy}Q${s * 0.3 * k} ${0.0 + dy} ${s * 0.05} ${0.12 + dy}Z`;
      fill(g, p, P.green, 0);
      c.save(); c.clip(D(p));
      c.strokeStyle = rgba(P.line, 0.8); c.lineWidth = curLW(g) * 0.8; c.beginPath();
      for (let i = 0; i < 12; i++) { const xx = s * (0.06 + 0.44 * k * (i / 11)); c.moveTo(xx, -0.3 + dy); c.lineTo(xx + s * 0.03, 0.2 + dy); }
      c.stroke();
      c.fillStyle = P.blue; c.beginPath(); c.moveTo(s * 0.04, -0.06 + dy); c.quadraticCurveTo(s * 0.22 * k, -0.2 * k + dy, s * 0.5 * k, -0.05 + dy); c.lineTo(s * 0.5 * k, -0.02 + dy); c.quadraticCurveTo(s * 0.22 * k, -0.12 * k + dy, s * 0.04, 0.02 + dy); c.closePath(); c.fill();
      c.strokeStyle = P.red; c.lineWidth = 0.014; c.beginPath(); c.moveTo(s * 0.04, 0.025 + dy); c.quadraticCurveTo(s * 0.22 * k, -0.115 * k + dy, s * 0.5 * k, -0.015 + dy); c.stroke();
      c.restore(); c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke(D(p));
      if (w > 0.4 && g.gl) { g.gl.setTransform(c.getTransform()); g.gl.strokeStyle = rgba(TEAL, 0.5 * w); g.gl.lineWidth = curLW(g) * 1.4; g.gl.stroke(D(p)); }
    };
    if (w > 0.55) for (const s of [-1, 1]) wing(s, 0.8, 0.1);
    for (const s of [-1, 1]) wing(s, 1, 0);
    fill(g, "M-.045 .08L-.08 .23L.08 .23L.045 .08Z", P.green);
    c.strokeStyle = rgba(P.line, 0.8); c.lineWidth = curLW(g) * 0.7; c.beginPath(); for (const k of [-0.04, 0, 0.04]) { c.moveTo(k * 0.6, 0.09); c.lineTo(k * 1.4, 0.22); } c.stroke();
    fill(g, "M-.05 .02A.05 .095 0 1 1 .05 .02A.05 .095 0 1 1 -.05 .02Z", P.white);
    for (const s of [-1, 1]) {
      c.strokeStyle = P.line; c.lineWidth = 0.016; c.beginPath(); c.arc(s * 0.035, 0.155, 0.024, 0, TAU); c.moveTo(s * 0.035 - 0.026, 0.182); c.lineTo(s * 0.035 + 0.026, 0.182); c.stroke();
      c.strokeStyle = P.gold; c.lineWidth = 0.008; c.stroke();
    }
    const hc = mixHex(P.blue, P.black, 0.35);
    if (blank) {
      fill(g, "M-.03 -.05Q-.06 -.2 .03 -.25Q.12 -.26 .11 -.13Q.09 -.06 .035 -.05Z", hc);
      for (let i = 0; i < 4; i++) beastEye(g, 0.095 - i * 0.008, -0.2 + i * 0.035, 0.55, true);
    } else {
      fill(g, "M-.03 -.05Q-.045 -.15 .015 -.17Q.07 -.175 .085 -.125L.105 -.1L.085 -.085Q.06 -.065 .035 -.05Z", hc);
      fill(g, "M.083 -.128L.106 -.1L.088 -.085Z", P.yellow, 0.5);
      eyesAt(g, [[0.045, -0.125], [0.015, -0.145], [-0.005, -0.12], [0.03, -0.16]], nEyes(w), 0.75);
      tube(g, [[0.045, -0.115], [0.04, -0.085], [0.03, -0.07]], 0.012, P.black);
    }
  });
}

/** A beast lying on a shrine, forelegs out and head up, as Anubis guarded Tutankhamun's treasury; or a lion on a plinth. */
function recumbent(g: G, x: number, gy: number, S: number, dir: number, kind: "jackal" | "lion", o: { w?: number; shrine?: boolean } = {}) {
  strangeAs(g, o.w, () => {
    const w = g.w, P = g.P, c = g.c, base = o.shrine ? 0.3 : 0.05;
    const coat = kind === "jackal" ? (w > 0.45 ? mixHex(P.god, P.black, 0.45) : P.black) : mixHex(P.yellow, P.ochre, 0.45);
    frame(g, x, gy, S, dir, () => {
      if (o.shrine) {
        fill(g, "M-.48 0L.48 0L.46 -.24L-.46 -.24Z", P.black);
        fill(g, "M-.5 -.24L.5 -.24L.53 -.3L-.53 -.3Z", P.gold, 0.8);
        c.fillStyle = P.gold; c.fillRect(-0.46, -0.035, 0.92, 0.012); c.fillRect(-0.45, -0.215, 0.9, 0.012);
        // the shrine's side: the signs for stability and life, in turn
        for (let i = 0; i < 6; i++) sign(g, -0.36 + i * 0.144, -0.125, 0.13, i % 2 ? 10 : 9, P.gold, w > 0.5 && i % 2 === 1);
      } else {
        fill(g, "M-.52 0L.54 0L.54 -.05L-.52 -.05Z", P.white);
        c.fillStyle = P.red; c.fillRect(-0.52, -0.03, 1.06, 0.012);
      }
      c.translate(0, -base);
      if (kind === "jackal") tube(g, [[-0.44, -0.025], [-0.3, -0.015], [-0.1, -0.02]], 0.05, coat);
      else { tube(g, [[-0.42, -0.04], [-0.53, -0.12], [-0.48, -0.25], [-0.4, -0.24]], 0.03, coat); fill(g, "M-.42 -.27Q-.36 -.3 -.34 -.24Q-.38 -.21 -.42 -.22Z", mixHex(P.ochre, P.red, 0.4), 0.6); }
      fill(g, "M-.46 0Q-.5 -.15 -.38 -.2Q-.3 -.24 -.2 -.2L.12 -.19Q.2 -.21 .23 -.3L.25 -.42L.35 -.4Q.37 -.28 .33 -.18L.31 -.06L.5 -.05L.52 0Z", coat);
      c.strokeStyle = kind === "jackal" ? rgba(P.gold, 0.85) : P.line; c.lineWidth = curLW(g) * 1.2; c.beginPath();
      c.moveTo(-0.33, -0.04); c.quadraticCurveTo(-0.25, -0.17, -0.15, -0.03); c.moveTo(0.3, -0.06); c.lineTo(0.5, -0.055); c.stroke();
      if (w > 0.6) { tube(g, [[0.16, -0.12], [0.3, -0.13], [0.47, -0.12]], 0.035, coat); tube(g, [[-0.05, -0.08], [0.08, -0.06], [0.2, -0.02]], 0.035, coat); }
      if (kind === "lion") {
        fill(g, "M.18 -.17Q.13 -.42 .23 -.56Q.33 -.64 .42 -.56Q.5 -.48 .49 -.38L.46 -.3Q.42 -.2 .32 -.17Z", mixHex(P.ochre, P.red, 0.25));
        c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g) * 0.8; c.beginPath();
        for (let i = 0; i < 7; i++) { const a = -2.6 + i * 0.42; c.moveTo(0.33 + Math.cos(a) * 0.08, -0.4 + Math.sin(a) * 0.08); c.lineTo(0.33 + Math.cos(a) * 0.17, -0.4 + Math.sin(a) * 0.17); }
        c.stroke();
        fill(g, "M.3 -.5Q.4 -.55 .46 -.49L.515 -.43L.5 -.37Q.45 -.33 .38 -.35Q.31 -.4 .3 -.5Z", coat);
        fill(g, "M.29 -.53A.035 .035 0 1 1 .3 -.535Z", coat, 0.8);
        dot(c, 0.507, -0.425, 0.012, P.black);
        eyesAt(g, [[0.44, -0.465], [0.4, -0.5], [0.37, -0.47]], nEyes(w), 1.2);
      } else if (w > 0.45) {
        // the head drawn out into a long blind shell, a row of eyes down its front
        fill(g, "M.26 -.64L.2 -.86L.3 -.72Z", coat); fill(g, "M.31 -.76L.3 -.97L.37 -.8Z", coat);
        fill(g, "M.23 -.4Q.2 -.64 .3 -.84Q.39 -.95 .48 -.86Q.51 -.68 .36 -.39Z", coat);
        c.strokeStyle = rgba(P.gold, 0.8); c.lineWidth = curLW(g); c.beginPath(); c.moveTo(0.27, -0.45); c.quadraticCurveTo(0.26, -0.7, 0.36, -0.86); c.stroke();
        for (let i = 0; i < 6; i++) beastEye(g, 0.475 - i * 0.02, -0.82 + i * 0.07, 1.15, true);
      } else {
        fill(g, "M.23 -.4Q.21 -.5 .25 -.54L.24 -.7L.29 -.59L.32 -.59L.34 -.7L.355 -.56Q.39 -.54 .43 -.53L.51 -.51L.51 -.48L.43 -.46Q.37 -.43 .35 -.39Z", coat);
        c.strokeStyle = rgba(P.gold, 0.85); c.lineWidth = curLW(g) * 1.3; c.beginPath(); c.moveTo(0.255, -0.6); c.lineTo(0.25, -0.67); c.moveTo(0.33, -0.6); c.lineTo(0.335, -0.66); c.stroke();
        eyesAt(g, [[0.37, -0.515], [0.33, -0.545], [0.3, -0.515]], nEyes(w), 1.15);
      }
      if (kind === "jackal") { fill(g, "M.235 -.34L.345 -.34L.34 -.3L.232 -.3Z", P.gold, 0.6); tube(g, [[0.25, -0.31], [0.2, -0.24], [0.22, -0.16]], 0.022, P.red); }
    });
  });
}

/** Thoth's ibis, on its standard; high up it grows a second neck. */
function ibis(g: G, x: number, gy: number, S: number, dir: number, o: { w?: number; perch?: boolean } = {}) {
  strangeAs(g, o.w, () => {
    const w = g.w, P = g.P, c = g.c, base = o.perch ? 0.13 : 0;
    frame(g, x, gy, S / (1 + base), dir, () => {
      if (o.perch) { perchBox(g, base); if (g.gl) g.gl.setTransform(c.getTransform()); }
      for (const [a, b] of [[-0.04, -0.02], [0.03, 0.08]]) { tube(g, [[a, -0.42], [a + 0.03, -0.2], [b, -0.02]], 0.025, P.black); c.strokeStyle = P.black; c.lineWidth = curLW(g) * 1.6; c.beginPath(); c.moveTo(b - 0.04, 0); c.lineTo(b + 0.07, 0); c.stroke(); }
      fill(g, "M-.3 -.44Q-.22 -.64 .02 -.64Q.15 -.62 .15 -.52Q.11 -.4 -.06 -.39Q-.2 -.39 -.3 -.44Z", P.white);
      fill(g, "M-.28 -.45L-.42 -.36L-.34 -.33L-.2 -.41Z", P.black);
      c.strokeStyle = rgba(P.line, 0.7); c.lineWidth = curLW(g); c.beginPath(); c.moveTo(-0.22, -0.5); c.quadraticCurveTo(-0.05, -0.56, 0.08, -0.52); c.stroke();
      const neck = (dx: number, dy: number) => {
        tube(g, [[0.1, -0.58], [0.17 + dx, -0.72 + dy], [0.12 + dx, -0.86 + dy], [0.16 + dx, -0.93 + dy]], 0.05, P.black);
        dot(c, 0.17 + dx, -0.93 + dy, 0.045, P.black);
        c.strokeStyle = P.black; c.lineWidth = 0.026; c.lineCap = "round"; c.beginPath(); c.moveTo(0.2 + dx, -0.93 + dy); c.quadraticCurveTo(0.32 + dx, -0.92 + dy, 0.36 + dx, -0.72 + dy); c.stroke();
        eyesAt(g, [[0.175 + dx, -0.94 + dy], [0.15 + dx, -0.96 + dy], [0.135 + dx, -0.93 + dy]], nEyes(w), 0.8);
      };
      if (w > 0.55) neck(-0.16, -0.06);
      neck(0, 0);
    });
  });
}

/** The cobra that rears on the king's brow, here on the ground, hood spread: banded in the painters' colours, or of
 *  crystal, lit inside. */
function cobra(g: G, x: number, gy: number, S: number, dir: number, o: { w?: number; crystal?: boolean } = {}) {
  strangeAs(g, o.w, () => {
    const w = g.w, P = g.P, c = g.c;
    const body = o.crystal ? mixHex(P.white, TEAL, 0.4) : P.green;
    frame(g, x, gy, S, dir, () => {
      tube(g, [[-0.4, -0.02], [-0.1, -0.03], [0.2, -0.04], [0.26, -0.1], [0.1, -0.14], [-0.15, -0.13], [-0.22, -0.07], [-0.05, -0.05]], 0.07, body);
      tube(g, [[0.04, -0.12], [0.15, -0.22], [0.14, -0.34], [0.07, -0.44]], 0.08, body);
      const hood = "M.0 -.4Q-.13 -.62 -.04 -.84Q.03 -.93 .12 -.86Q.2 -.62 .13 -.4Z";
      fill(g, hood, body);
      c.save(); c.clip(D(hood));
      if (o.crystal) {
        c.strokeStyle = rgba("#ffffff", 0.8); c.lineWidth = curLW(g) * 1.2; c.beginPath();
        c.moveTo(0.04, -0.4); c.lineTo(0.0, -0.62); c.lineTo(0.04, -0.86); c.moveTo(0.0, -0.62); c.lineTo(0.14, -0.6); c.moveTo(0.04, -0.4); c.lineTo(0.14, -0.6); c.lineTo(0.1, -0.84); c.stroke();
        if (g.gl) { g.gl.setTransform(c.getTransform()); g.gl.fillStyle = rgba(TEAL, 0.75); g.gl.fill(D(hood)); }
      } else {
        const cols = [P.blue, P.gold, P.red, P.gold];
        for (let i = 0; i < 10; i++) { c.fillStyle = cols[i % 4]; c.fillRect(-0.2, -0.86 + i * 0.048, 0.4, 0.048); }
        c.strokeStyle = rgba(P.line, 0.8); c.lineWidth = curLW(g) * 0.7; c.beginPath(); for (let i = 1; i < 10; i++) { c.moveTo(-0.2, -0.86 + i * 0.048); c.lineTo(0.2, -0.86 + i * 0.048); } c.stroke();
      }
      c.restore(); c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke(D(hood));
      fill(g, "M-.0 -.84Q.02 -.94 .1 -.95Q.18 -.94 .22 -.885Q.17 -.84 .05 -.83Z", body);
      eyesAt(g, [[0.15, -0.9], [0.105, -0.915], [0.06, -0.895], [0.12, -0.935]], o.crystal ? Math.max(3, nEyes(w)) : nEyes(w), 0.95);
      if (o.crystal) glow(g, 0.05, -0.62, 0.32, 0.8);
    });
  });
}


// ------------------------------------------------------------------------------------------------ more beasts
interface WalkO extends Jewels { w?: number; crouch?: number; knife?: boolean; leap?: boolean; collar?: number; bands?: boolean; tilt?: number }
/** A cat on all fours, in profile: stepping with its tail up, or crouched low and stalking, or flying at the birds in
 *  the thicket; or, as the cat of Ra at the persea tree, with a knife in one forepaw at the serpent's neck. Up the
 *  pyramid its neck draws out in gold rings. */
function catWalk(g: G, x: number, gy: number, S: number, dir: number, o: WalkO = {}) {
  strangeAs(g, o.w, () => {
    const w = g.w, P = g.P, c = g.c, k = o.crouch ?? 0, lp = !!o.leap;
    const neck = 0.32 * sm(0.45, 0.85, w);
    frame(g, x, gy, S, dir, () => {
      const hipY = -0.34 + 0.08 * k, shY = -0.36 + 0.15 * k;
      if (o.knife) {
        // the serpent, all coils, its head down under the knife
        const pts: number[][] = [];
        for (let i = 0; i <= 8; i++) pts.push([0.5 + i * 0.05, -0.05 - 0.035 * Math.sin(i * 1.4)]);
        tube(g, pts, 0.045, P.yellow);
        for (let i = 1; i < 8; i++) dot(c, pts[i][0], pts[i][1], 0.012, P.black);
        fill(g, "M.43 -.07Q.44 -.12 .5 -.11L.53 -.07Q.5 -.04 .45 -.045Z", P.yellow, 0.8);
        eyesAt(g, [[0.465, -0.09], [0.49, -0.1], [0.5, -0.08]], Math.min(3, nEyes(w)), 0.6);
      }
      // the tail: up and hooked when it steps, low and straight out when it stalks or leaps
      const tail = lp ? [[-0.3, hipY + 0.02], [-0.46, hipY + 0.06], [-0.62, hipY + 0.04], [-0.7, hipY - 0.02]]
        : k > 0.5 ? [[-0.3, hipY + 0.02], [-0.46, hipY + 0.05], [-0.6, hipY + 0.03]]
        : [[-0.3, hipY], [-0.4, hipY - 0.12], [-0.4, hipY - 0.3], [-0.33, hipY - 0.36]];
      itube(g, tail, 0.036); if (o.bands) bandTail(g, tail, 0.036);
      // far legs
      if (lp) { itube(g, [[-0.2, hipY + 0.06], [-0.36, hipY + 0.16], [-0.52, hipY + 0.24]], 0.04); itube(g, [[0.15, shY + 0.06], [0.3, shY - 0.04], [0.42, shY - 0.13]], 0.04); }
      else {
        itube(g, [[-0.2, hipY + 0.06], [-0.3 - 0.06 * k, hipY * 0.45], [-0.25 - 0.08 * k, -0.02]], 0.04);
        itube(g, [[0.15, shY + 0.08], [0.19 + 0.08 * k, shY * 0.5], [0.22 + 0.12 * k, -0.02]], 0.04);
      }
      // the body, long and low
      ink(g, `M-.32 ${hipY + 0.02}Q-.34 ${hipY - 0.1} -.18 ${hipY - 0.1}Q.0 ${shY - 0.07} .18 ${shY - 0.07}Q.27 ${shY - 0.04} .26 ${shY + 0.07}Q.2 ${shY + 0.14} .1 ${shY + 0.13}Q-.05 ${hipY + 0.12} -.2 ${hipY + 0.12}Q-.3 ${hipY + 0.1} -.32 ${hipY + 0.02}Z`);
      rimLine(g, `M-.1 ${hipY + 0.11}Q-.1 ${hipY - 0.04} -.25 ${hipY - 0.06}`, 1);
      // near legs
      if (lp) itube(g, [[-0.14, hipY + 0.06], [-0.3, hipY + 0.2], [-0.44, hipY + 0.3]], 0.045);
      else itube(g, [[-0.14, hipY + 0.06], [-0.22 - 0.06 * k, hipY * 0.42], [-0.16 - 0.08 * k, -0.02]], 0.045);
      if (o.knife) {
        itube(g, [[0.18, shY + 0.08], [0.27, shY + 0.07], [0.35, -0.3]], 0.045);
        tube(g, [[0.335, -0.33], [0.385, -0.27]], 0.03, P.gold);
        fill(g, "M.37 -.29L.395 -.26L.505 -.12L.49 -.115Z", mixHex(P.grey, "#ffffff", 0.3), 0.8);
      } else if (lp) itube(g, [[0.2, shY + 0.06], [0.36, shY + 0.02], [0.5, shY - 0.06]], 0.045);
      else itube(g, [[0.2, shY + 0.08], [0.24 + 0.1 * k, shY * 0.5], [0.28 + 0.15 * k, -0.02]], 0.045);
      // the neck and head
      const hx = 0.235 + neck * (k > 0.5 ? 0.9 : 0.35) + (lp ? 0.04 : 0), hy = shY + 0.03 - neck * (k > 0.5 ? 0.2 : 0.85) + (lp ? 0.04 : 0);
      if (neck > 0.01) {
        const mx = (0.17 + hx) / 2 + 0.02, my = (shY + hy) / 2 - 0.02;
        itube(g, [[0.17, shY + 0.02], [mx, my], [hx, hy + 0.02]], 0.1);
        let s = "";
        for (let t = 0.25; t < 0.95; t += 0.17) { const px = 0.17 + (hx - 0.17) * t, py = shY + (hy - shY) * t; s += `M${(px - 0.045).toFixed(3)} ${(py - 0.01).toFixed(3)}L${(px + 0.045).toFixed(3)} ${(py + 0.01).toFixed(3)}`; }
        goldLine(g, s, 1.4);
      }
      wesekh(g, hx - 0.075, hy + 0.0, hx + 0.06, hy + 0.06, 0.075, o.collar ?? 0);
      c.save(); c.translate(hx - 0.06, hy + 0.035); c.scale(0.72, 0.72); if (o.tilt) c.rotate(o.tilt);
      bastetHead(g, o);
      c.restore();
    });
  });
}

/** A cat asleep on a mat, a loaf with its tail round its front. Where the necks have grown long, its neck loops up and
 *  back so that it sleeps with its head laid on its own back, every eye shut. */
function catSleep(g: G, x: number, gy: number, S: number, dir: number, o: Jewels & { w?: number; collar?: number } = {}) {
  strangeAs(g, o.w, () => {
    const w = g.w, P = g.P, c = g.c, long = w > 0.45;
    frame(g, x, gy, S, dir, () => {
      fill(g, "M-.48 0L.5 0L.5 -.035L-.48 -.035Z", P.ochre, 0.7);
      c.strokeStyle = rgba(P.red, 0.8); c.lineWidth = curLW(g); c.beginPath(); for (let xx = -0.44; xx < 0.48; xx += 0.06) { c.moveTo(xx, -0.03); c.lineTo(xx + 0.02, -0.005); } c.stroke();
      c.translate(0, -0.035);
      ink(g, "M-.38 -.02Q-.43 -.27 -.12 -.31Q.16 -.33 .27 -.17L.3 -.02Z");
      rimLine(g, "M-.12 -.02Q-.15 -.2 -.32 -.21", 1);
      itube(g, [[-0.36, -0.05], [-0.2, -0.015], [0.1, -0.015], [0.33, -0.04]], 0.04);
      ink(g, "M.16 -.02L.38 -.02L.38 -.065L.2 -.075Z", 0.8);
      const j = { ...o, lid: 2 };
      if (long) {
        const loop = [[0.2, -0.24], [0.32, -0.42], [0.18, -0.56], [-0.02, -0.5], [-0.08, -0.36]];
        itube(g, loop, 0.085);
        wesekh(g, 0.14, -0.27, 0.3, -0.25, 0.07, o.collar ?? 0);
        goldLine(g, "M.28 -.36L.35 -.38M.29 -.47L.34 -.5M.22 -.53L.24 -.6M.12 -.52L.12 -.6M.02 -.47L-.01 -.55", 1.5);
        c.save(); c.translate(-0.03, -0.33); c.scale(-0.55, 0.55); c.rotate(0.35);
        bastetHead(g, j);
        c.restore();
      } else {
        wesekh(g, 0.12, -0.26, 0.27, -0.17, 0.07, o.collar ?? 0);
        c.save(); c.translate(0.16, -0.17); c.scale(0.58, 0.58); c.rotate(0.15);
        bastetHead(g, j);
        c.restore();
      }
    });
  });
}

/** A hound of the old kind, a tesem: long legs, ears up, its tail curled over its back, a collar. */
function hound(g: G, x: number, gy: number, S: number, dir: number) {
  const P = g.P, c = g.c, coat = mixHex(P.white, P.ochre, 0.35), far = mixHex(coat, P.black, 0.25);
  frame(g, x, gy, S, dir, () => {
    tube(g, [[-0.2, -0.42], [-0.23, -0.22], [-0.17, -0.03]], 0.035, far);
    tube(g, [[0.21, -0.4], [0.24, -0.2], [0.26, -0.03]], 0.035, far);
    tube(g, [[-0.29, -0.47], [-0.4, -0.58], [-0.36, -0.69], [-0.27, -0.64], [-0.3, -0.57]], 0.03, coat);
    fill(g, "M-.31 -.5Q-.1 -.56 .15 -.55Q.27 -.53 .27 -.42Q.25 -.33 .15 -.33Q.05 -.4 -.08 -.39Q-.24 -.38 -.31 -.43Z", coat);
    for (const [a, b] of [[-0.2, -0.48], [-0.05, -0.5], [0.08, -0.46], [-0.14, -0.43]]) dot(c, a, b, 0.024, mixHex(P.ochre, P.red, 0.3));
    tube(g, [[-0.25, -0.42], [-0.29, -0.22], [-0.24, -0.03]], 0.04, coat);
    tube(g, [[0.16, -0.4], [0.17, -0.2], [0.19, -0.03]], 0.04, coat);
    for (const ax of [-0.24, 0.19]) fill(g, `M${ax - 0.025} 0L${ax + 0.06} 0L${ax + 0.05} -.03L${ax - 0.02} -.035Z`, coat, 0.7);
    fill(g, "M.13 -.52L.2 -.73L.3 -.74L.27 -.47Z", coat);
    fill(g, "M.21 -.75Q.24 -.81 .32 -.8L.48 -.72L.48 -.69L.33 -.665Q.25 -.665 .21 -.71Z", coat);
    fill(g, "M.23 -.78L.225 -.92L.28 -.8Z", coat, 0.8); fill(g, "M.265 -.79L.285 -.92L.315 -.8Z", coat, 0.8);
    dot(c, 0.47, -0.705, 0.012, P.black);
    eyesAt(g, [[0.33, -0.745], [0.29, -0.77], [0.3, -0.72]], nEyes(g.w), 0.9);
    fill(g, "M.15 -.565L.24 -.62L.26 -.57L.18 -.52Z", P.red, 0.7);
    dot(c, 0.2, -0.53, 0.014, P.gold);
  });
}

/** A hippopotamus of blue faience, the marsh painted on its hide in black: lotus, buds and a butterfly. */
function hippo(g: G, x: number, gy: number, S: number, dir: number) {
  const P = g.P, c = g.c, hide = mixHex(mixHex(P.blue, P.green, 0.55), "#ffffff", 0.18);
  frame(g, x, gy, S, dir, () => {
    for (const lx of [-0.3, -0.18, 0.18, 0.3]) fill(g, `M${lx - 0.05} 0L${lx + 0.05} 0L${lx + 0.045} -.16L${lx - 0.045} -.16Z`, lx === -0.18 || lx === 0.3 ? mixHex(hide, P.black, 0.25) : hide);
    const body = "M-.44 -.14Q-.48 -.44 -.22 -.47Q.02 -.5 .18 -.43Q.27 -.5 .38 -.45Q.5 -.4 .5 -.27L.48 -.17Q.44 -.12 .37 -.15L.3 -.12Q.1 -.1 -.05 -.12L-.32 -.11Z";
    fill(g, body, hide);
    c.save(); c.clip(D(body));
    // the marsh on its hide
    c.strokeStyle = rgba(P.black, 0.85); c.lineWidth = curLW(g) * 1.2; c.lineCap = "round";
    for (const [a, b, s] of [[-0.3, -0.18, 1], [-0.08, -0.2, 1.2], [0.16, -0.2, 0.9]]) {
      c.beginPath(); c.moveTo(a, -0.1); c.quadraticCurveTo(a + 0.02, b + 0.06, a, b);
      c.moveTo(a, b); c.lineTo(a - 0.04 * s, b - 0.08 * s); c.moveTo(a, b); c.lineTo(a, b - 0.1 * s); c.moveTo(a, b); c.lineTo(a + 0.04 * s, b - 0.08 * s); c.stroke();
    }
    c.beginPath(); c.moveTo(-0.2, -0.38); c.quadraticCurveTo(-0.16, -0.44, -0.12, -0.38); c.quadraticCurveTo(-0.16, -0.32, -0.2, -0.38); c.moveTo(-0.16, -0.38); c.lineTo(-0.16, -0.3); c.stroke();
    c.beginPath(); c.moveTo(0.02, -0.4); c.lineTo(0.06, -0.36); c.lineTo(0.02, -0.32); c.moveTo(0.1, -0.4); c.lineTo(0.06, -0.36); c.lineTo(0.1, -0.32); c.stroke();
    c.restore();
    fill(g, "M.28 -.46L.29 -.52L.33 -.47Z", hide, 0.8);
    dot(c, 0.355, -0.45, 0.025, hide); dot(c, 0.36, -0.452, 0.01, P.black);
    c.strokeStyle = P.line; c.lineWidth = curLW(g); c.beginPath(); c.moveTo(0.42, -0.22); c.quadraticCurveTo(0.46, -0.2, 0.49, -0.23); c.stroke();
    dot(c, 0.47, -0.34, 0.008, P.black);
    if (g.w > 0.3) eyesAt(g, [[0.355, -0.452], [0.31, -0.44], [0.4, -0.43]], nEyes(g.w), 0.7);
  });
}

/** A baboon sitting up with its hands raised to the sun, as the baboons greet it at dawn. Up the pyramid its muzzle
 *  lengthens, its eyes multiply, and it raises four hands. */
function baboon(g: G, x: number, gy: number, S: number, dir: number, o: { w?: number; sun?: boolean } = {}) {
  strangeAs(g, o.w, () => {
    const w = g.w, P = g.P, c = g.c;
    const fur = mixHex(mixHex(P.grey, P.green, 0.4), P.black, 0.18), mane = mixHex(mixHex(P.grey, P.green, 0.3), P.white, 0.22), face = mixHex(P.red, P.white, 0.25);
    const long = sm(0.4, 0.9, w), four = w > 0.6;
    frame(g, x, gy, S, dir, () => {
      // the tail, the far arm(s), the haunch and the shin
      tube(g, [[-0.24, -0.06], [-0.36, -0.02], [-0.42, -0.1]], 0.035, fur);
      if (four) tube(g, [[-0.02, -0.5], [0.1, -0.56], [0.13, -0.72]], 0.042, mixHex(fur, P.black, 0.25));
      tube(g, [[0.0, -0.56], [0.13, -0.62], [0.16, -0.82]], 0.048, mixHex(fur, P.black, 0.25));
      fill(g, "M-.18 -.3Q-.22 -.5 -.12 -.62L.06 -.62Q.12 -.5 .1 -.3Z", fur);
      fill(g, "M-.27 0Q-.35 -.2 -.2 -.34L.02 -.31Q.16 -.29 .21 -.18L.2 -.08Q.1 -.05 .0 -.03L-.04 0Z", fur);
      tube(g, [[0.17, -0.2], [0.19, -0.1], [0.18, -0.03]], 0.06, fur);
      fill(g, "M.13 0L.28 0L.27 -.035L.14 -.04Z", fur, 0.7);
      // the cape of fur over the shoulders, in rows of locks
      const cape = "M-.25 -.36Q-.32 -.66 -.13 -.79Q.0 -.85 .1 -.77Q.15 -.68 .12 -.58Q.07 -.47 .02 -.44Q-.1 -.39 -.25 -.36Z";
      fill(g, cape, mane);
      c.save(); c.clip(D(cape)); c.strokeStyle = rgba(P.line, 0.55); c.lineWidth = curLW(g) * 0.9; c.beginPath();
      for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) { const xx = -0.27 + i * 0.07 + (r % 2) * 0.035, yy = -0.78 + r * 0.085; c.moveTo(xx, yy); c.quadraticCurveTo(xx + 0.035, yy + 0.06, xx + 0.07, yy); }
      c.stroke(); c.restore(); c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke(D(cape));
      // the dog's muzzle, longer up the pyramid
      const m = 0.27 + 0.14 * long;
      c.save(); c.translate(0.08, -0.73); c.scale(1.4, 1.4); c.translate(-0.08, 0.73);
      fill(g, "M.0 -.77Q.04 -.83 .12 -.8L.12 -.66Q.04 -.64 .0 -.7Z", mixHex(fur, P.black, 0.2), 0.7);
      fill(g, `M.03 -.74Q.05 -.81 .12 -.8L${m} -.725L${m} -.665Q.2 -.635 .12 -.645Q.05 -.665 .03 -.74Z`, face);
      c.strokeStyle = rgba(P.line, 0.7); c.lineWidth = curLW(g); c.beginPath(); c.moveTo(0.1, -0.775); c.lineTo(m - 0.04, -0.705); c.stroke();
      dot(c, m - 0.008, -0.705, 0.012, P.black);
      eyesAt(g, [[0.115, -0.755], [0.085, -0.78], [0.075, -0.735], [0.11, -0.8]], nEyes(w), 0.95);
      c.restore();
      // hands raised to the sun
      if (four) tube(g, [[0.02, -0.48], [0.17, -0.55], [0.22, -0.7]], 0.042, fur);
      tube(g, [[0.04, -0.55], [0.2, -0.62], [0.25, -0.83]], 0.05, fur);
      for (const [hx, hy] of [[0.25, -0.83], [0.16, -0.82]].concat(four ? [[0.22, -0.7], [0.13, -0.72]] : [])) fill(g, `M${hx - 0.022} ${hy + 0.01}L${hx - 0.018} ${hy - 0.06}L${hx + 0.026} ${hy - 0.055}L${hx + 0.022} ${hy + 0.01}Z`, fur, 0.6);
      if (o.sun) {
        fill(g, "M.28 -.98A.07 .07 0 1 1 .42 -.98A.07 .07 0 1 1 .28 -.98Z", P.red);
        fill(g, "M.31 -.91Q.35 -.87 .39 -.91L.37 -.89Q.35 -.86 .33 -.89Z", P.gold, 0.6);
        if (w > 0.3) { dot(c, 0.35, -0.98, 0.03, mixHex(TEAL, "#ffffff", 0.3)); glow(g, 0.35, -0.98, 0.12, w); }
      }
    });
  });
}

/** The ba, the part of a person that flies out of the tomb by day: a bird with a human head, on its stand. Up the
 *  pyramid the head it wears is one of theirs. */
function ba(g: G, x: number, gy: number, S: number, dir: number) {
  const P = g.P, c = g.c, w = g.w, base = 0.13;
  frame(g, x, gy, S / (1 + base), dir, () => {
    perchBox(g, base); if (g.gl) g.gl.setTransform(c.getTransform());
    for (const lx of [-0.02, 0.05]) { tube(g, [[lx, -0.3], [lx + 0.01, -0.02]], 0.02, P.yellow); fill(g, `M${lx - 0.04} 0L${lx + 0.07} 0L${lx + 0.05} -.02Z`, P.yellow, 0.6); }
    fill(g, "M-.36 -.14L-.22 -.3L-.12 -.26L-.28 -.1Z", P.blue);
    fill(g, "M-.24 -.3Q-.22 -.52 -.02 -.55Q.12 -.55 .13 -.45Q.12 -.32 .0 -.28L-.14 -.26Z", P.white);
    const wing = "M-.18 -.5Q-.02 -.56 .07 -.47Q.05 -.36 -.3 -.16L-.33 -.19Q-.26 -.38 -.18 -.5Z";
    fill(g, wing, P.green, 0);
    c.save(); c.clip(D(wing));
    c.fillStyle = P.blue; c.fillRect(-0.4, -0.6, 0.6, 0.12);
    c.fillStyle = P.red; c.fillRect(-0.4, -0.48, 0.6, 0.02);
    c.strokeStyle = rgba(P.line, 0.8); c.lineWidth = curLW(g) * 0.8; c.beginPath();
    for (let k = 0; k < 7; k++) { const xx = -0.3 + k * 0.06; c.moveTo(xx + 0.12, -0.46); c.lineTo(xx - 0.12, -0.12); }
    c.stroke(); c.restore();
    c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke(D(wing));
    const long = sm(0.05, 0.6, w), eyes = w < 0.32 ? 1 : 1 + Math.round(sm(0.3, 1, w) * 3), blank = w > 0.88;
    c.save(); c.translate(0.07, -0.52); c.scale(2.0, 2.0);
    head(g, "wig", 0, P.skin, long, eyes, blank, false, w);
    c.restore();
  });
}

/** One of them, kneeling, teaches a child of the old kind to count: the child holds up five fingers, it holds up seven,
 *  and the numbers over them run on past the thousands into signs nobody else uses. */
function counting(g: G, x: number, gy: number, S: number, dir: number) {
  const P = g.P, c = g.c, skin = "#a24a24";
  person(g, x, gy, S, dir, { legs: "kneel", arms: "adore", seed: 71 });
  const tall = 1.71, hx = x + dir * S * 0.22 / tall, hy = gy - S * 0.774 / tall;
  c.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + dir * (-0.6 + i * 0.2), L = S * (0.055 + 0.012 * (i % 3));
    const ex = hx + Math.cos(a) * L, ey = hy + Math.sin(a) * L;
    c.strokeStyle = P.line; c.lineWidth = S * 0.016; c.beginPath(); c.moveTo(hx, hy); c.lineTo(ex, ey); c.stroke();
    c.strokeStyle = P.skin; c.lineWidth = S * 0.009; c.stroke();
    dot(c, hx + Math.cos(a) * L * 0.55, hy + Math.sin(a) * L * 0.55, S * 0.005, P.line);
  }
  // the child, with the side-lock of youth
  const kx = x + dir * S * 0.44, KS = S * 0.5;
  person(g, kx, gy, KS, -dir, { legs: "stand", arms: "adore", head: "bald", skin, w: 0, kilt: P.white, seed: 72 });
  frame(g, kx, gy, KS, -dir, () => {
    const nY = -0.42 - 0.3 - 0.035;
    c.save(); c.translate(0.005, nY); c.scale(HEAD, HEAD);
    c.strokeStyle = "#1a120c"; c.lineWidth = 0.028; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.04, -0.11); c.quadraticCurveTo(-0.1, -0.04, -0.07, 0.05); c.quadraticCurveTo(-0.05, 0.08, -0.08, 0.09); c.stroke();
    c.restore();
    const fx = 0.22, fy = -0.72 - 0.11;
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (-0.5 + i * 0.25); c.strokeStyle = skin; c.lineWidth = 0.022; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + Math.cos(a) * 0.07, fy + Math.sin(a) * 0.07); c.stroke(); }
  });
  // the count, written over them: strokes, tens, hundreds, a thousand, a finger, a tadpole... and then theirs
  const y0 = gy - S * 0.8, step = S * 0.075;
  let px = x + dir * S * 0.15;
  const col = (k: number) => [P.blue, P.red, P.green][k % 3];
  const glyphs: ((cx: number, cy: number, s: number) => void)[] = [
    (cx, cy, s) => { c.fillStyle = col(0); for (let i = 0; i < 3; i++) c.fillRect(cx - s * 0.3 + i * s * 0.25, cy - s * 0.4, s * 0.1, s * 0.8); },
    (cx, cy, s) => { c.strokeStyle = col(1); c.lineWidth = s * 0.14; c.beginPath(); c.moveTo(cx - s * 0.3, cy + s * 0.4); c.lineTo(cx - s * 0.3, cy - s * 0.1); c.arc(cx, cy - s * 0.1, s * 0.3, Math.PI, 0); c.lineTo(cx + s * 0.3, cy + s * 0.4); c.stroke(); },
    (cx, cy, s) => { c.strokeStyle = col(2); c.lineWidth = s * 0.12; c.beginPath(); c.moveTo(cx, cy + s * 0.4); c.lineTo(cx, cy); c.arc(cx + s * 0.12, cy - s * 0.12, s * 0.18, Math.PI * 0.8, Math.PI * 2.6); c.stroke(); },
    (cx, cy, s) => { c.strokeStyle = col(0); c.lineWidth = s * 0.1; c.beginPath(); c.moveTo(cx, cy + s * 0.45); c.lineTo(cx, cy - s * 0.1); c.stroke(); fill(g, new Path2D(`M${cx} ${cy - s * 0.1}L${cx - s * 0.25} ${cy - s * 0.45}L${cx} ${cy - s * 0.3}L${cx + s * 0.25} ${cy - s * 0.45}Z`), col(1), 0.5); },
    (cx, cy, s) => { c.strokeStyle = col(1); c.lineWidth = s * 0.14; c.beginPath(); c.moveTo(cx - s * 0.05, cy + s * 0.45); c.lineTo(cx, cy - s * 0.3); c.quadraticCurveTo(cx + s * 0.1, cy - s * 0.45, cx + s * 0.2, cy - s * 0.3); c.stroke(); },
    (cx, cy, s) => { dot(c, cx, cy - s * 0.1, s * 0.2, col(2)); c.strokeStyle = col(2); c.lineWidth = s * 0.1; c.beginPath(); c.moveTo(cx, cy + s * 0.05); c.quadraticCurveTo(cx + s * 0.2, cy + s * 0.3, cx - s * 0.05, cy + s * 0.45); c.stroke(); },
  ];
  const n = glyphs.length + 3;
  for (let i = 0; i < n; i++) {
    const cy = y0 + (i % 2) * step * 0.2;
    if (i < glyphs.length) glyphs[i](px, cy, step * 0.9);
    else sign(g, px, cy, step * 0.9, (i * 3) % ALIEN_SIGNS.length, P.gold, true);
    px += dir * step;
  }
}

/** A lord and his lady at a game of senet: the board between them on its stand, the cones and reels set out. */
function senet(g: G, x: number, gy: number, S: number) {
  const P = g.P, c = g.c;
  for (const s of [-1, 1]) {
    const sx = x + s * S * 0.4;
    // a folding stool, its legs crossed, a cushion on it
    frame(g, sx, gy, S, -s, () => {
      c.strokeStyle = P.line; c.lineWidth = 0.045; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.12, -0.02); c.lineTo(0.1, -0.33); c.moveTo(0.1, -0.02); c.lineTo(-0.12, -0.33); c.stroke();
      c.strokeStyle = P.ochre; c.lineWidth = 0.025; c.stroke();
      fill(g, "M-.15 -.33L.13 -.33L.13 -.37L-.15 -.37Z", P.white, 0.8);
    });
    const long = sm(0.05, 0.6, g.w), tall = 1 + 0.45 * long + (g.w > 0.88 ? 0.26 : 0);
    person(g, sx, gy - S * 0.37 + S * 0.28 / tall, S, -s, s < 0
      ? { legs: "seat", arms: "offer", item: "none", item2: "none", head: "wig", seed: 501 }
      : { legs: "seat", arms: "offer", item: "none", item2: "lotus", female: true, seed: 502 });
  }
  // the stand and the board
  frame(g, x, gy, S, 1, () => {
    fill(g, "M-.05 0L-.03 -.4L.03 -.4L.05 0Z", P.ochre);
    fill(g, "M-.12 0L.12 0L.1 -.03L-.1 -.03Z", P.ochre, 0.7);
    fill(g, "M-.19 -.4L.19 -.4L.19 -.47L-.19 -.47Z", P.white);
    c.fillStyle = P.black; for (let i = 0; i < 10; i++) c.fillRect(-0.19 + i * 0.038, -0.47, 0.019, 0.07);
    c.fillStyle = P.red; c.fillRect(0.02, -0.44, 0.05, 0.025);
    for (let i = 0; i < 6; i++) {
      const px = -0.16 + i * 0.064;
      if (i % 2) fill(g, `M${px - 0.016} -.47L${px - 0.01} -.53L${px - 0.016} -.55L${px + 0.016} -.55L${px + 0.01} -.53L${px + 0.016} -.47Z`, P.gold, 0.6);
      else fill(g, `M${px - 0.018} -.47L${px} -.545L${px + 0.018} -.47Z`, P.blue, 0.6);
    }
    if (g.w > 0.3) { dot(c, 0.0, -0.52, 0.018, mixHex(TEAL, "#ffffff", 0.3)); glow(g, 0, -0.52, 0.08, g.w); }
  });
}

/** Sobek's crocodile on its shrine, the plumed disc on its head; up the pyramid the ridges along its back are lit. */
function croc(g: G, x: number, gy: number, S: number, dir: number) {
  const P = g.P, c = g.c, w = g.w, hide = mixHex(P.green, P.black, 0.25);
  frame(g, x, gy, S, dir, () => {
    fill(g, "M-.3 0L.52 0L.5 -.24L-.28 -.24Z", P.black);
    fill(g, "M-.32 -.24L.54 -.24L.57 -.3L-.35 -.3Z", P.gold, 0.8);
    c.fillStyle = P.gold; c.fillRect(-0.28, -0.035, 0.78, 0.012); c.fillRect(-0.27, -0.215, 0.76, 0.012);
    for (let i = 0; i < 5; i++) sign(g, -0.17 + i * 0.15, -0.125, 0.12, i % 2 ? 9 : 5, P.gold, w > 0.5 && i % 2 === 0);
    c.translate(0, -0.3);
    // the tail hangs down over the end of the shrine
    tube(g, [[-0.14, -0.05], [-0.33, -0.03], [-0.4, 0.06], [-0.38, 0.2], [-0.42, 0.26]], 0.05, hide);
    tube(g, [[-0.08, -0.04], [-0.15, -0.0]], 0.04, hide); tube(g, [[0.26, -0.04], [0.33, -0.0]], 0.04, hide);
    const body = "M-.2 -.02Q-.22 -.15 -.05 -.16L.32 -.16Q.38 -.21 .46 -.2L.68 -.16L.68 -.11L.46 -.09L.38 -.04Q.2 0 -.05 0Z";
    fill(g, body, hide);
    c.fillStyle = mixHex(hide, P.black, 0.35);
    const ridge = (q: C) => { for (let i = 0; i < 9; i++) { const xx = -0.14 + i * 0.05; q.beginPath(); q.moveTo(xx, -0.16); q.lineTo(xx + 0.02, -0.205); q.lineTo(xx + 0.04, -0.16); q.fill(); } };
    ridge(c);
    if (g.gl && w > 0.4) { g.gl.setTransform(c.getTransform()); g.gl.fillStyle = rgba(TEAL, 0.7); ridge(g.gl); }
    c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g); c.beginPath(); c.moveTo(0.46, -0.125); c.lineTo(0.66, -0.135); c.stroke();
    tube(g, [[0.16, -0.05], [0.22, -0.0]], 0.04, hide);
    eyesAt(g, [[0.45, -0.18], [0.52, -0.165], [0.58, -0.16], [0.39, -0.17], [0.63, -0.155], [0.35, -0.175]], nEyes(w), 0.9);
    // the crown: ram's horns, a disc, two tall plumes
    c.strokeStyle = P.ochre; c.lineWidth = 0.022; c.beginPath(); c.moveTo(0.3, -0.24); c.quadraticCurveTo(0.4, -0.21, 0.48, -0.25); c.stroke();
    fill(g, "M.33 -.29A.06 .06 0 1 1 .45 -.29A.06 .06 0 1 1 .33 -.29Z", P.red);
    fill(g, "M.34 -.34L.365 -.66L.39 -.34Z", P.white, 0.7); fill(g, "M.39 -.34L.415 -.66L.44 -.34Z", P.white, 0.7);
    fill(g, "M.44 -.26Q.47 -.31 .46 -.35Q.43 -.31 .435 -.26Z", P.gold, 0.5);
  });
}

// ------------------------------------------------------------------------------------------------ over the doors
/** Khepri, the scarab, rolling up the sun: wings spread, the disc held up in its forelegs, a shen ring below. Up the
 *  pyramid it has too many legs and the disc is an eye. */
function scarab(g: G, x: number, y: number, span: number, dir: number, wingK = 1) {
  const P = g.P, c = g.c, w = g.w;
  frame(g, x, y, span, dir, () => {
    for (const s of [-1, 1]) {
      const p = `M${s * 0.05} -.03Q${s * 0.25 * wingK} ${-0.14 * wingK} ${s * 0.47 * wingK} ${-0.09 * wingK}L${s * 0.46 * wingK} ${-0.04 * wingK}Q${s * 0.26 * wingK} -.02 ${s * 0.06} .06Z`;
      fill(g, p, P.green, 0);
      c.save(); c.clip(D(p));
      c.fillStyle = P.blue; c.fillRect(-0.6, -0.3, 1.2, 0.17 + 0.07 * (1 - wingK)); c.fillStyle = P.red; c.fillRect(-0.6, -0.13 + 0.07 * (1 - wingK), 1.2, 0.025);
      c.strokeStyle = rgba(P.line, 0.8); c.lineWidth = curLW(g) * 0.8; c.beginPath();
      for (let i = 0; i < 10; i++) { const xx = s * (0.08 + 0.4 * wingK * (i / 9)); c.moveTo(xx, -0.2); c.lineTo(xx + s * 0.02, 0.1); }
      c.stroke(); c.restore();
      c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke(D(p));
      if (w > 0.4 && g.gl) { g.gl.setTransform(c.getTransform()); g.gl.strokeStyle = rgba(TEAL, 0.5 * w); g.gl.lineWidth = curLW(g) * 1.4; g.gl.stroke(D(p)); }
    }
    // legs: six, or more
    const nl = w > 0.5 ? 5 : 3, shell = mixHex(P.blue, P.black, 0.45);
    for (const s of [-1, 1]) for (let i = 0; i < nl; i++) {
      const yy = -0.02 + i * (0.12 / nl);
      tube(g, [[s * 0.03, yy], [s * (0.09 + 0.01 * i), yy + 0.01 - (i === 0 ? 0.05 : 0)], [s * (0.07 + 0.015 * i), yy + (i === 0 ? -0.1 : 0.05)]], 0.012, shell);
    }
    fill(g, "M-.065 .02Q-.07 -.07 0 -.08Q.07 -.07 .065 .02Q.06 .12 0 .13Q-.06 .12 -.065 .02Z", shell);
    c.strokeStyle = rgba(P.gold, 0.8); c.lineWidth = curLW(g) * 0.9; c.beginPath(); c.moveTo(0, -0.02); c.lineTo(0, 0.12); c.moveTo(-0.06, -0.02); c.lineTo(0.06, -0.02); c.stroke();
    fill(g, "M-.04 -.075Q-.04 -.11 0 -.115Q.04 -.11 .04 -.075Z", shell, 0.7);
    fill(g, "M-.075 -.2A.075 .075 0 1 1 .075 -.2A.075 .075 0 1 1 -.075 -.2Z", P.red);
    if (w > 0.45) { fill(g, "M-.045 -.2Q0 -.235 .045 -.2Q0 -.17 -.045 -.2Z", P.white, 0.6); dot(c, 0, -0.2, 0.016, mixHex(TEAL, "#ffffff", 0.25)); glow(g, 0, -0.2, 0.1, w); }
    c.strokeStyle = P.line; c.lineWidth = 0.016; c.beginPath(); c.arc(0, 0.175, 0.03, 0, TAU); c.moveTo(-0.035, 0.208); c.lineTo(0.035, 0.208); c.stroke();
    c.strokeStyle = P.gold; c.lineWidth = 0.008; c.stroke();
  });
}

/** Nekhbet the vulture, wings spread and bowed, a shen ring in each foot; up the pyramid a second pair of wings. */
function vulture(g: G, x: number, y: number, span: number, dir: number) {
  const P = g.P, c = g.c, w = g.w;
  frame(g, x, y, span, dir, () => {
    const wing = (s: number, k: number, dy: number) => {
      const p = `M${s * 0.05} ${-0.05 + dy}Q${s * 0.2 * k} ${-0.16 * k + dy} ${s * 0.36 * k} ${-0.1 * k + dy}Q${s * 0.47 * k} ${-0.04 + dy} ${s * 0.5 * k} ${0.13 * k + dy}L${s * 0.44 * k} ${0.12 * k + dy}Q${s * 0.3 * k} ${0.03 + dy} ${s * 0.05} ${0.08 + dy}Z`;
      fill(g, p, P.blue, 0);
      c.save(); c.clip(D(p));
      c.strokeStyle = rgba(P.line, 0.75); c.lineWidth = curLW(g) * 0.8; c.beginPath();
      for (let i = 0; i < 14; i++) { const t = i / 13, xx = s * (0.07 + 0.43 * k * t); c.moveTo(xx, -0.25 + dy); c.lineTo(xx + s * 0.05 * t, 0.2 + dy); }
      c.stroke();
      c.strokeStyle = P.red; c.lineWidth = 0.03; c.beginPath(); c.moveTo(s * 0.05, 0.0 + dy); c.quadraticCurveTo(s * 0.3 * k, -0.08 * k + dy, s * 0.46 * k, 0.06 * k + dy); c.stroke();
      c.strokeStyle = P.green; c.lineWidth = 0.05; c.beginPath(); c.moveTo(s * 0.05, 0.06 + dy); c.quadraticCurveTo(s * 0.3 * k, 0.0 + dy, s * 0.48 * k, 0.13 * k + dy); c.stroke();
      c.restore(); c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke(D(p));
      if (w > 0.4 && g.gl) { g.gl.setTransform(c.getTransform()); g.gl.strokeStyle = rgba(TEAL, 0.5 * w); g.gl.lineWidth = curLW(g) * 1.4; g.gl.stroke(D(p)); }
    };
    if (w > 0.55) for (const s of [-1, 1]) wing(s, 0.78, 0.09);
    for (const s of [-1, 1]) wing(s, 1, 0);
    fill(g, "M-.05 .06L-.07 .2L.07 .2L.05 .06Z", P.white);
    fill(g, "M-.045 -.02A.045 .085 0 1 1 .045 -.02A.045 .085 0 1 1 -.045 -.02Z", P.white);
    for (const s of [-1, 1]) {
      c.strokeStyle = P.line; c.lineWidth = 0.016; c.beginPath(); c.arc(s * 0.04, 0.24, 0.024, 0, TAU); c.moveTo(s * 0.04 - 0.026, 0.267); c.lineTo(s * 0.04 + 0.026, 0.267); c.stroke();
      c.strokeStyle = P.gold; c.lineWidth = 0.008; c.stroke();
    }
    // the bare neck and the hooked beak, in profile; the white crown
    fill(g, "M-.03 -.07Q-.05 -.16 .0 -.19Q.05 -.21 .08 -.17L.11 -.15L.1 -.12L.07 -.13Q.05 -.11 .04 -.07Z", mixHex(P.white, P.red, 0.2));
    fill(g, "M.08 -.17L.115 -.15L.105 -.115L.09 -.13Z", P.black, 0.4);
    fill(g, "M-.02 -.2Q-.03 -.3 .0 -.33Q.04 -.3 .03 -.2Z", P.white, 0.8);
    eyesAt(g, [[0.045, -0.165], [0.02, -0.18], [0.03, -0.14], [0.0, -0.16]], nEyes(w), 0.6);
  });
}

/** Two cobras rearing to either side of an ankh on a basket, each with the sun on its head. */
function uraei(g: G, x: number, y: number, span: number) {
  const P = g.P, c = g.c, S = span * 0.4, gy = y + span * 0.24;
  for (const s of [-1, 1]) {
    cobra(g, x + s * span * 0.24, gy, S, -s);
    const dx = x + s * span * 0.24 - s * S * 0.1, dy = gy - S * 1.0, r = S * 0.065;
    fill(g, new Path2D(`M${dx - r} ${dy}A${r} ${r} 0 1 1 ${dx + r} ${dy}A${r} ${r} 0 1 1 ${dx - r} ${dy}Z`), P.red, 0.8);
  }
  frame(g, x, gy, S, 1, () => {
    fill(g, "M-.18 0Q-.18 -.12 0 -.12Q.18 -.12 .18 0Z", P.gold);
    c.strokeStyle = P.line; c.lineWidth = 0.05; c.lineCap = "round"; c.beginPath(); c.ellipse(0, -0.5, 0.07, 0.11, 0, 0, TAU); c.moveTo(-0.15, -0.36); c.lineTo(0.15, -0.36); c.moveTo(0, -0.38); c.lineTo(0, -0.13); c.stroke();
    c.strokeStyle = P.blue; c.lineWidth = 0.028; c.stroke();
    if (g.w > 0.4) glow(g, 0, -0.42, 0.25, g.w * 0.8);
  });
}

/** A pair of the eyes of Horus, the wedjat, looking at each other over a shen ring. */
function wedjats(g: G, x: number, y: number, span: number) {
  const P = g.P, c = g.c, w = g.w;
  for (const s of [-1, 1]) {
    frame(g, x + s * span * 0.24, y, span, -s, () => {
      fill(g, "M-.13 -.07Q-.06 -.12 .02 -.11Q.1 -.1 .15 -.075L.15 -.06Q.06 -.09 -.13 -.055Z", P.blue, 0.8);
      fill(g, "M-.12 0Q-.02 -.08 .1 -.01Q-.01 .04 -.12 0Z", P.white, 0.9);
      dot(c, -0.01, -0.012, 0.03, w > 0.45 ? mixHex(TEAL, "#ffffff", 0.25) : P.black);
      if (w > 0.45) glow(g, -0.01, -0.012, 0.08, w);
      c.strokeStyle = P.blue; c.lineWidth = 0.022; c.lineCap = "round"; c.beginPath();
      c.moveTo(0.1, -0.01); c.lineTo(0.17, -0.01);
      c.moveTo(-0.02, 0.025); c.lineTo(-0.03, 0.12);
      c.moveTo(0.04, 0.02); c.quadraticCurveTo(0.08, 0.12, 0.14, 0.1); c.quadraticCurveTo(0.17, 0.08, 0.15, 0.05);
      c.stroke();
      if (w > 0.5) for (const [a, b] of [[0.05, -0.15], [-0.07, -0.15]]) { dot(c, a, b, 0.015, mixHex(TEAL, "#ffffff", 0.3)); glow(g, a, b, 0.05, w); }
    });
  }
  c.strokeStyle = P.line; c.lineWidth = span * 0.022; c.beginPath(); c.arc(x, y + span * 0.03, span * 0.05, 0, TAU); c.moveTo(x - span * 0.06, y + span * 0.085); c.lineTo(x + span * 0.06, y + span * 0.085); c.stroke();
  c.strokeStyle = P.gold; c.lineWidth = span * 0.011; c.stroke();
}

/** Two beasts facing each other across a sign: jackals lying down, ibises, or baboons greeting the sun. */
function pairOf(g: G, x: number, y: number, span: number, kind: "jackal" | "ibis" | "baboon") {
  const P = g.P, c = g.c, gy = y + span * 0.25;
  for (const s of [-1, 1]) {
    const bx = x + s * span * (kind === "jackal" ? 0.28 : kind === "baboon" ? 0.24 : 0.2);
    if (kind === "jackal") recumbent(g, bx, gy, span * 0.4, -s, "jackal");
    else if (kind === "ibis") ibis(g, bx, gy, span * 0.36, -s);
    else baboon(g, bx, gy, span * 0.44, -s);
  }
  if (kind === "baboon") {
    fill(g, new Path2D(`M${x - span * 0.06} ${y - span * 0.05}A${span * 0.06} ${span * 0.06} 0 1 1 ${x + span * 0.06} ${y - span * 0.05}A${span * 0.06} ${span * 0.06} 0 1 1 ${x - span * 0.06} ${y - span * 0.05}Z`), P.red);
    if (g.w > 0.3) { dot(c, x, y - span * 0.05, span * 0.025, mixHex(TEAL, "#ffffff", 0.3)); glow(g, x, y - span * 0.05, span * 0.1, g.w); }
  } else if (kind === "ibis") {
    item(g, "papyrus", x, gy - span * 0.02, "down", true);
    frame(g, x, gy, span * 0.5, 1, () => { c.strokeStyle = P.green; c.lineWidth = 0.02; c.beginPath(); for (const k of [-0.05, 0, 0.05]) { c.moveTo(0, 0); c.lineTo(k * 2, -0.35); } c.stroke(); for (const k of [-0.05, 0, 0.05]) fill(g, `M${k * 2} -.35L${k * 2 - 0.05} -.43L${k * 2 + 0.05} -.43Z`, P.green, 0.6); });
  } else {
    frame(g, x, gy, span * 0.42, 1, () => {
      c.strokeStyle = P.line; c.lineWidth = 0.05; c.lineCap = "round"; c.beginPath(); c.ellipse(0, -0.55, 0.06, 0.09, 0, 0, TAU); c.moveTo(-0.12, -0.43); c.lineTo(0.12, -0.43); c.moveTo(0, -0.45); c.lineTo(0, -0.12); c.stroke();
      c.strokeStyle = P.gold; c.lineWidth = 0.026; c.stroke();
    });
  }
}

/** The union of the Two Lands: the windpipe-and-lungs sign, the lily of the south and the papyrus of the north tied
 *  round it. */
function semaTawy(g: G, x: number, y: number, span: number) {
  const P = g.P, c = g.c;
  frame(g, x, y, span, 1, () => {
    // the stems, tied round the windpipe and spread out each way
    for (const s of [-1, 1]) {
      c.strokeStyle = P.line; c.lineWidth = 0.024; c.lineCap = "round"; c.beginPath();
      for (const k of [0, 1, 2]) { c.moveTo(s * 0.01, 0.05); c.quadraticCurveTo(s * (0.12 + k * 0.06), 0.1 - k * 0.04, s * (0.2 + k * 0.08), -0.05 - k * 0.07); }
      c.stroke(); c.strokeStyle = P.green; c.lineWidth = 0.012; c.stroke();
      for (const k of [0, 1, 2]) {
        const fx = s * (0.2 + k * 0.08), fy = -0.05 - k * 0.07;
        if (s < 0) fill(g, `M${fx} ${fy}L${fx - 0.04} ${fy - 0.06}L${fx - 0.01} ${fy - 0.03}L${fx} ${fy - 0.08}L${fx + 0.01} ${fy - 0.03}L${fx + 0.04} ${fy - 0.06}Z`, P.blue, 0.5);
        else fill(g, `M${fx} ${fy}L${fx - 0.04} ${fy - 0.07}Q${fx} ${fy - 0.09} ${fx + 0.04} ${fy - 0.07}Z`, P.green, 0.5);
      }
    }
    fill(g, "M-.02 -.22L.02 -.22L.02 .06L-.02 .06Z", P.white);
    c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g); c.beginPath(); for (let yy = -0.2; yy < 0.05; yy += 0.03) { c.moveTo(-0.02, yy); c.lineTo(0.02, yy); } c.stroke();
    fill(g, "M0 .03Q-.1 .03 -.1 .13Q-.08 .22 0 .2Q.08 .22 .1 .13Q.1 .03 0 .03Z", P.red);
    fill(g, "M-.035 .05L.035 .05L.035 .09L-.035 .09Z", P.gold, 0.6);
    if (g.w > 0.4) { dot(c, 0, 0.13, 0.025, mixHex(TEAL, "#ffffff", 0.3)); glow(g, 0, 0.13, 0.1, g.w); }
  });
}

/** Two cartouches side by side, each crowned with the sun between two tall plumes. */
function cartouches(g: G, x: number, y: number, span: number, seed: number) {
  const P = g.P, wd = span * 0.13;
  for (const s of [-1, 1]) {
    const cx = x + s * span * 0.11;
    cartouche(g, cx, y - span * 0.12, y + span * 0.24, wd, seed + s);
    fill(g, new Path2D(`M${cx - wd * 0.35} ${y - span * 0.16}A${wd * 0.35} ${wd * 0.35} 0 1 1 ${cx + wd * 0.35} ${y - span * 0.16}Z`), P.red, 0.8);
    for (const k of [-1, 1]) fill(g, new Path2D(`M${cx + k * wd * 0.05} ${y - span * 0.17}L${cx + k * wd * 0.2} ${y - span * 0.28}L${cx + k * wd * 0.35} ${y - span * 0.17}Z`), P.white, 0.7);
  }
}

const LINTELS: ((g: G, x: number, y: number, span: number, dir: number, seed: number) => void)[] = [
  (g, x, y, s) => wingedSun(g, x, y, s),
  (g, x, y, s, d) => falconSpread(g, x, y + 2, s * 0.9, d),
  (g, x, y, s) => pairOf(g, x, y, s, "jackal"),
  (g, x, y, s, d) => scarab(g, x, y + 1, s * 0.92, d),
  (g, x, y, s) => wedjats(g, x, y, s),
  (g, x, y, s) => uraei(g, x, y, s),
  (g, x, y, s, d) => vulture(g, x, y, s * 0.92, d),
  (g, x, y, s) => pairOf(g, x, y, s, "ibis"),
  (g, x, y, s) => semaTawy(g, x, y, s),
  (g, x, y, s) => pairOf(g, x, y, s, "baboon"),
  (g, x, y, s, _d, seed) => cartouches(g, x, y, s, seed),
];

// ------------------------------------------------------------------------------------------------ the floors' scenes
// One tall register on each wall, under the frieze and over the dado: the figures are big enough to read on the map.
// The wall is cut into panels (each side of the row of doors, and past the stair where the wall shows again), and a
// floor's scenes are laid into them in order, the biggest panel first; bearers walk in to fill what is left.
const KH = 7.6, TOP = KH + 2.2, B1 = MURAL_H - 10, GY = B1, BIG = GY - TOP - 5;
/** The doors on the map are this much bigger than the 15 x 48 they are drawn at; and the hall's whole height. */
const DOOR_K = 1.3, HALL_H = MURAL_H + 27;

interface Panel { a: number; b: number; d: number; out: number; len: number }
/** A scene, `w` wide, drawn centred at x with its people facing `d` (in toward the doors) or away. */
interface Piece { w: number; draw: (g: G, x: number, d: number) => void }
const piece = (k: number, draw: Piece["draw"]): Piece => ({ w: k * BIG, draw });
const col = (seed: number) => piece(0.13, (g, x) => column(g, x, TOP + 2, GY - BIG * 0.52, BIG * 0.1, seed));
/** People walking in one after another, the leader innermost. */
const STEP = 0.56;
const walkers = (n: number, kinds: Who[], seed: number) => piece(STEP * n, (g, x, d) => {
  for (let i = 0; i < n; i++) person(g, x + d * ((n - 1) / 2 - i) * STEP * BIG, GY, BIG, d, { seed: seed + i * 7, ...kinds[i % kinds.length] });
});
/** Someone seated who receives them: facing out, a table of offerings before them; a wife behind; a cat under the chair. */
function seated(who: Who, o: { wife?: Who; cat?: "eat" | "back"; catW?: number; table?: number } = {}) {
  const s0 = o.wife ? -0.5 : -0.17, s1 = 0.6;
  return piece(s1 - s0, (g, x, d) => {
    const dir = -d, S = BIG * 0.98, cx = x - dir * ((s0 + s1) / 2) * BIG;
    if (o.wife) person(g, cx - dir * S * 0.34, GY, S * 0.97, dir, { legs: "stand", arms: "adore", female: true, seed: 21, ...o.wife });
    enthroned(g, cx, dir, who, S, o.cat, o.catW, o.table);
  });
}

function enthroned(g: G, x: number, dir: number, who: Who, S = BIG, cat?: "eat" | "back", catW?: number, table = 0) {
  throne(g, x, GY, S, dir);
  person(g, x, GY - S * 0.06, S * 1.02, dir, { legs: "seat", arms: "staff", item: "sceptre", item2: "ankh", head: "king", ...who });
  // under the chair, its cat: one bent over a fish, one sitting up and looking back at whoever comes
  if (cat === "eat") catEat(g, x - dir * S * 0.06, GY, S * 0.3, dir, { w: catW, collar: 5, nose: true });
  else if (cat === "back") bastet(g, x - dir * S * 0.02, GY, S * 0.245, dir, { w: catW, back: true, tail: "up", collar: 7, ear: true });
  offeringTable(g, x + dir * S * 0.46, GY, S * 0.6, table);
}

/** Over each door, its own device: the winged sun, a falcon or a vulture with wings spread, Khepri, the eyes of Horus,
 *  cobras, a pair of jackals or ibises or baboons, the Two Lands tied, a king's names; down each jamb, a column of
 *  signs. Each floor starts the round in a different place, so no door has the one above or below it. */
function doorRow(g: G, plan: HallPlan) {
  plan.doors.forEach((dx, j) => {
    const big = (plan.exam[j] ? 1.22 : 1) * (plan.door ?? DOOR_K), fw = 15 * big + 4.5, top = MURAL_H - 48 * big - 4.5;
    if (!plan.exam[j]) {
      const span = Math.min(plan.gap - 14, 76), y = (TOP + top) / 2 + 1;
      LINTELS[(plan.n * 3 + j) % LINTELS.length](g, dx, y, span, dx < 0 ? 1 : -1, 940 + plan.n * 17 + j);
    }
    for (const s of [-1, 1]) column(g, dx + s * (fw + 5), Math.max(top + 4, TOP + 3), B1, 7.5, 900 + plan.n * 97 + j * 13 + (s > 0 ? 5 : 0));
  });
}

/** The heart weighed: Anubis kneels at the scale, the heart in one pan and the feather of truth in the other; Ammit
 *  waits on her stand to eat it if it is heavy. */
function judgement(g: G, x: number, gy: number, S: number, dir: number) {
  const c = g.c, P = g.P;
  person(g, x - dir * S * 0.34, gy, S, dir, { legs: "kneel", arms: "hold", head: "jackal", kilt: P.white, seed: 5 });
  frame(g, x + dir * S * 0.06, gy, S, dir, () => {
    tube(g, [[0, 0], [0, -0.82]], 0.03, P.ochre);
    fill(g, "M-.05 0L.05 0L.03 -.05L-.03 -.05Z", P.ochre, 0.7);
    tube(g, [[-0.26, -0.77], [0.26, -0.77]], 0.022, P.ochre);
    dot(c, 0, -0.84, 0.035, P.gold);
    for (const s of [-1, 1]) {
      c.strokeStyle = P.line; c.lineWidth = curLW(g); c.beginPath(); c.moveTo(s * 0.26, -0.77); c.lineTo(s * 0.2, -0.5); c.moveTo(s * 0.26, -0.77); c.lineTo(s * 0.32, -0.5); c.stroke();
      fill(g, `M${s * 0.26 - 0.09} -.5Q${s * 0.26} -.43 ${s * 0.26 + 0.09} -.5Z`, P.gold, 0.8);
    }
    fill(g, "M-.3 -.5Q-.31 -.58 -.26 -.6Q-.21 -.58 -.22 -.5Z", P.red, 0.8);
    fill(g, "M.26 -.5Q.23 -.62 .27 -.74Q.3 -.62 .28 -.5Z", P.white, 0.8);
  });
  frame(g, x + dir * S * 0.44, gy, S, dir, () => {
    fill(g, "M-.1 0L.1 0L.1 -.2L-.1 -.2Z", P.white); c.fillStyle = P.red; c.fillRect(-0.1, -0.13, 0.2, 0.025);
    fill(g, "M-.12 -.2Q-.15 -.36 -.06 -.4L.0 -.47L.04 -.56L.17 -.55L.18 -.5L.07 -.49L.05 -.4L.08 -.2Z", P.ochre);
    fill(g, "M.04 -.56L.19 -.55L.19 -.51L.05 -.5Z", P.green, 0.6);
    c.fillStyle = P.black; c.fillRect(-0.13, -0.33, 0.12, 0.025);
    dot(c, 0.08, -0.53, 0.012, P.black);
  });
}

/** A block on its sledge; a man on top claps the time, another pours water under the runners. */
function sledge(g: G, x: number, gy: number, S: number, dir: number, blockW: number) {
  const P = g.P, c = g.c, rh = S * 0.035, bh = S * 0.4;
  c.fillStyle = P.ochre; c.fillRect(x - blockW / 2, gy - rh, blockW, rh);
  c.strokeStyle = P.line; c.lineWidth = g.lw * 1.2; c.strokeRect(x - blockW / 2, gy - rh, blockW, rh);
  tube(g, [[x + dir * blockW / 2, gy - rh / 2], [x + dir * (blockW / 2 + S * 0.05), gy - rh * 1.4], [x + dir * (blockW / 2 + S * 0.07), gy - rh * 3.2]], rh * 0.7, P.ochre);
  fill(g, new Path2D(`M${x - blockW * 0.44} ${gy - rh}L${x + blockW * 0.44} ${gy - rh}L${x + blockW * 0.42} ${gy - rh - bh}L${x - blockW * 0.42} ${gy - rh - bh}Z`), mixHex(P.grey, P.white, 0.3), 1.3);
  c.strokeStyle = rgba(P.line, 0.45); c.lineWidth = g.lw; c.beginPath(); c.moveTo(x - blockW * 0.3, gy - rh - bh * 0.7); c.lineTo(x + blockW * 0.05, gy - rh - bh * 0.45); c.lineTo(x + blockW * 0.2, gy - rh - bh * 0.5); c.stroke();
  // the cords that bind it
  c.strokeStyle = P.ochre; c.lineWidth = S * 0.012; c.beginPath(); for (const k of [-0.25, 0.25]) { c.moveTo(x + blockW * k, gy - rh); c.lineTo(x + blockW * k, gy - rh - bh); } c.stroke();
  person(g, x - dir * blockW * 0.1, gy - rh - bh, S * 0.52, dir, { arms: "adore", legs: "stand", seed: 31 });
  const px = x + dir * (blockW / 2 + S * 0.16);
  person(g, px, gy, S * 0.66, -dir, { arms: "offer", item: "jar", seed: 33 });
  c.strokeStyle = rgba(P.blue, 0.9); c.lineWidth = S * 0.012; c.beginPath(); c.moveTo(px - dir * S * 0.2, gy - S * 0.42); c.quadraticCurveTo(px - dir * S * 0.24, gy - S * 0.2, px - dir * S * 0.22, gy); c.stroke();
}
function rope(g: G, pts: number[][]) {
  const c = g.c;
  c.lineCap = "round"; c.lineJoin = "round";
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = g.P.line; c.lineWidth = BIG * 0.02; c.stroke();
  c.strokeStyle = g.P.ochre; c.lineWidth = BIG * 0.012; c.stroke();
}
/** Haulers lean on a rope, dragging a block on its sledge in from behind them. */
function haul(g: G, x: number, gy: number, S: number, dir: number, W: number, o: { heads?: Head[]; load?: (bx: number, bw: number) => void; loadW?: number } = {}) {
  const bw = o.loadW ?? S * 0.74, bx = x - dir * (W / 2 - bw / 2 - S * 0.04), hx = (i: number) => x + dir * (W / 2 - S * 0.22 - i * S * 0.36);
  const n = o.load ? 2 : 3;
  if (o.load) o.load(bx, bw); else sledge(g, bx, gy, S, dir, bw);
  // no two of them alike: a wig, a shaved head, a headcloth; one kilt dyed
  const heads = o.heads ?? ["wig", "bald", "wig"], kilts = [undefined, undefined, mixHex(g.P.white, g.P.yellow, 0.45)];
  for (let i = 0; i < n; i++) person(g, hx(i), gy, S * (1 - 0.03 * (i % 2)), dir, { arms: "haul", head: heads[i % heads.length], kilt: o.heads ? undefined : kilts[i], seed: 40 + i * 3 });
  // the rope, from the sledge's nose up into their hands
  rope(g, [[bx + dir * (bw / 2 + S * 0.08), gy - S * 0.1], [hx(n - 1) + dir * S * 0.1, gy - S * 0.58], [hx(0) + dir * S * 0.3, gy - S * 0.62]]);
}

/** Fowling in the marshes: a man in a papyrus skiff with his throwing stick, his wife behind him, the birds going up
 *  from the thicket, and his cat already in it with a bird in its jaws. */
function fowling(g: G, x: number, gy: number, S: number, dir: number, W: number) {
  const wy = gy - S * 0.08, tx = x + dir * (W / 2 - S * 0.4), bx = x - dir * (W / 2 - S * 0.62);
  water(g, x - W / 2, x + W / 2, wy, S * 0.08);
  for (let i = 0; i < 4; i++) fish(g, x - W * 0.4 + i * W * 0.22, wy + S * 0.04, S * 0.05, i % 2 ? 1 : -1);
  papyrus(g, tx, wy, S * 0.98, S * 0.72, 77 + g.w * 100, 5);
  boat(g, bx, wy + S * 0.01, S * 1.15, dir, []);
  person(g, bx - dir * S * 0.3, wy - S * 0.03, S * 0.8, dir, { legs: "stand", arms: "offer", item: "lotus", female: true, seed: 61 });
  person(g, bx + dir * S * 0.12, wy - S * 0.03, S * 0.95, dir, { legs: "walk", arms: "throw", item: "duck", item2: "stick", seed: 62 });
  // the cat, in mid-leap up the stems
  g.c.save(); g.c.translate(tx - dir * S * 0.12, wy - S * 0.3); g.c.rotate(-dir * 0.55);
  catWalk(g, 0, 0, S * 0.42, dir, { leap: true, collar: 3, ear: true });
  g.c.restore();
  bird(g, tx - dir * S * 0.0, wy - S * 0.62, S * 0.06, dir, 0.2);
}

/** The sun's barque on its night journey, towed by jackal-headed haulers. */
function tow(g: G, x: number, gy: number, S: number, dir: number, W: number) {
  const P = g.P, L = Math.min(S * 1.5, W - S * 0.85);
  haul(g, x, gy, S, dir, W, {
    heads: ["jackal", "falcon"], loadW: L,
    load: (bx) => {
      g.c.fillStyle = rgba(P.blue, 0.5); g.c.fillRect(bx - L * 0.55, gy - S * 0.04, L * 1.1, S * 0.04);
      boat(g, bx, gy - S * 0.04, L, dir, [
        { head: "hathor", female: true, legs: "stand", arms: "adore", s: S * 0.56 },
        { head: "ram", legs: "stand", arms: "staff", item: "sceptre", s: S * 0.62 },
        { head: "falcon", legs: "stand", arms: "staff", item: "staff", s: S * 0.62 },
      ], { solar: true });
    },
  });
}

/** Metal-workers: a furnace, two men kneeling at it with their blowpipes. */
function smiths(g: G, x: number, gy: number, S: number) {
  const P = g.P, c = g.c;
  for (const s of [-1, 1]) person(g, x + s * S * 0.42, gy, S * (s < 0 ? 0.92 : 0.88), -s, { legs: "kneel", arms: "hold", head: s < 0 ? "bald" : "wig", kilt: s < 0 ? undefined : mixHex(g.P.white, g.P.ochre, 0.35), seed: 70 + s });
  fill(g, new Path2D(`M${x - S * 0.14} ${gy}L${x - S * 0.1} ${gy - S * 0.22}L${x + S * 0.1} ${gy - S * 0.22}L${x + S * 0.14} ${gy}Z`), P.grey);
  fill(g, new Path2D(`M${x - S * 0.08} ${gy - S * 0.22}Q${x} ${gy - S * 0.38} ${x + S * 0.08} ${gy - S * 0.22}Z`), P.red, 0.8);
  c.fillStyle = P.yellow; c.beginPath(); c.moveTo(x - S * 0.04, gy - S * 0.26); c.quadraticCurveTo(x, gy - S * 0.46, x + S * 0.03, gy - S * 0.27); c.fill();
  glow(g, x, gy - S * 0.3, S * 0.18, 0.5, "#ffb060");
  for (const s of [-1, 1]) tube(g, [[x + s * S * 0.3, gy - S * 0.62], [x + s * S * 0.05, gy - S * 0.28]], S * 0.012, P.ochre);
  // ingots stacked by the fire
  for (let i = 0; i < 3; i++) fill(g, new Path2D(`M${x - S * 0.07} ${gy - i * S * 0.03}L${x + S * 0.07} ${gy - i * S * 0.03}L${x + S * 0.05} ${gy - (i + 1) * S * 0.03}L${x - S * 0.05} ${gy - (i + 1) * S * 0.03}Z`), i % 2 ? P.gold : P.red, 0.7);
}

function harp(g: G, x: number, gy: number, S: number, dir: number) {
  const P = g.P, c = g.c;
  person(g, x, gy, S, dir, { legs: "kneel", arms: "hold", seed: 41, head: "bald" });
  frame(g, x + dir * S * 0.34, gy, S, dir, () => {
    fill(g, "M-.06 0Q-.18 -.4 -.04 -.82L.0 -.8Q-.1 -.4 .02 0Z", P.ochre);
    c.strokeStyle = P.line; c.lineWidth = curLW(g) * 0.7; c.beginPath();
    for (let i = 0; i < 7; i++) { const t = i / 7; c.moveTo(-0.12 + t * 0.08, -0.7 + t * 0.6); c.lineTo(0.06, -0.06); }
    c.stroke();
    if (g.gl) { g.gl.setTransform(c.getTransform()); g.gl.strokeStyle = rgba(TEAL, 0.6); g.gl.lineWidth = curLW(g) * 1.2; g.gl.beginPath(); for (let i = 0; i < 7; i++) { const t = i / 7; g.gl.moveTo(-0.12 + t * 0.08, -0.7 + t * 0.6); g.gl.lineTo(0.06, -0.06); } g.gl.stroke(); }
  });
}

function bier(g: G, x: number, gy: number, S: number, dir: number) {
  const P = g.P, c = g.c;
  frame(g, x, gy, S, dir, () => {
    fill(g, "M-.55 -.32L.55 -.32L.55 -.28L-.55 -.28Z", P.ochre);
    for (const lx of [-0.5, 0.48]) fill(g, `M${lx - 0.03} -.28L${lx + 0.03} -.28L${lx + 0.03} -.04L${lx + 0.08} 0L${lx - 0.03} 0Z`, P.ochre, 0.7);
    fill(g, "M.55 -.32L.58 -.5L.7 -.5L.72 -.44L.62 -.4L.6 -.32Z", P.ochre);
    dot(c, 0.65, -0.47, 0.012, P.black);
    // the body, bound in linen, longer than any man; its head too long as well
    fill(g, "M-.6 -.34Q-.62 -.44 -.5 -.45L.36 -.44Q.48 -.5 .58 -.47Q.6 -.4 .5 -.36L.3 -.34Z", P.white);
    c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g) * 0.7; c.beginPath(); for (let i = -0.55; i < 0.35; i += 0.06) { c.moveTo(i, -0.44); c.lineTo(i + 0.03, -0.34); } c.stroke();
    fill(g, "M.36 -.44Q.48 -.5 .58 -.47Q.6 -.4 .5 -.37Z", P.gold, 0.8);
    c.fillStyle = P.blue; for (let i = 0; i < 3; i++) c.fillRect(0.4 + i * 0.05, -0.475, 0.012, 0.09);
  });
}
/** Anubis tends the dead on the lion-bed; a woman kneels mourning at its foot. */
function embalming(g: G, x: number, gy: number, S: number, dir: number) {
  person(g, x + dir * S * 0.08, gy - S * 0.02, S * 0.98, -dir, { legs: "stand", arms: "offer", head: "jackal", kilt: g.P.white, item: "jar", seed: 51 });
  bier(g, x, gy, S, dir);
  person(g, x - dir * S * 0.66, gy, S * 0.8, dir, { legs: "kneel", arms: "mourn", female: true, seed: 53 });
}
/** The sleepers standing in their coffins, each its own: a gilded one, a black one banded in gold with a striped
 *  headcloth, and a small one for a cat, its ears up, wrapped in lozenges. Their eyes are open. */
function coffin(g: G, x: number, gy: number, S: number, k: number) {
  const P = g.P, c = g.c, w = g.w, kind = k % 3;
  const eyes = (pts: number[][]) => { pts.forEach(([ex, ey], i) => { dot(c, ex, ey, 0.016, mixHex(TEAL, "#fff", 0.3)); glow(g, ex, ey, 0.06, 0.4 + 0.5 * hashN(k + i)); }); };
  if (kind === 2) {
    frame(g, x, gy, S * 0.62, 1, () => {
      const p = new Path2D("M-.13 0L-.15 -.45Q-.17 -.62 -.11 -.69L-.13 -.86L-.04 -.74L.04 -.74L.13 -.86L.11 -.69Q.17 -.62 .15 -.45L.13 0Z");
      fill(g, p, mixHex(P.ochre, P.white, 0.3));
      c.save(); c.clip(p);
      c.strokeStyle = P.ochre; c.lineWidth = 0.03; c.beginPath();
      for (let i = -6; i < 6; i++) { c.moveTo(-0.2, -0.5 + i * 0.09); c.lineTo(0.2, -0.5 + i * 0.09 + 0.2); c.moveTo(0.2, -0.5 + i * 0.09); c.lineTo(-0.2, -0.5 + i * 0.09 + 0.2); }
      c.stroke();
      c.fillStyle = P.black; c.fillRect(-0.2, -0.9, 0.4, 0.27);
      c.restore();
      c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke(p);
      fill(g, "M-.02 -.66L.02 -.66L0 -.635Z", P.white, 0.4);
      eyes(w > 0.6 ? [[-0.05, -0.72], [0.05, -0.72], [0, -0.77]] : [[-0.05, -0.72], [0.05, -0.72]]);
    });
    return;
  }
  const black = kind === 1;
  frame(g, x, gy, S * (black ? 1.04 : 0.96), 1, () => {
    const p = new Path2D(black ? "M-.13 0L-.17 -.5Q-.21 -.8 -.15 -.88Q0 -1.04 .15 -.88Q.21 -.8 .17 -.5L.13 0Z" : "M-.12 0L-.15 -.5Q-.19 -.8 -.12 -.9Q0 -1.04 .12 -.9Q.19 -.8 .15 -.5L.12 0Z");
    fill(g, p, black ? P.black : P.gold);
    c.save(); c.clip(p);
    if (black) {
      // the striped headcloth, its lappets down over the chest
      for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? P.gold : P.blue; c.fillRect(-0.25, -1.0 + i * 0.035, 0.5, 0.035); }
      c.fillStyle = P.black; c.fillRect(-0.09, -0.95, 0.18, 0.4);
      fill(g, "M-.07 -.8Q0 -.95 .07 -.8Q.08 -.7 0 -.68Q-.08 -.7 -.07 -.8Z", P.gold, 0.6);
      c.fillStyle = P.gold; for (const yy of [-0.5, -0.34, -0.18]) c.fillRect(-0.25, yy, 0.5, 0.025);
      c.fillRect(-0.015, -0.6, 0.03, 0.58);
      // crossed arms, the crook and the flail
      tube(g, [[-0.12, -0.6], [0.04, -0.56], [0.08, -0.62]], 0.035, P.gold); tube(g, [[0.12, -0.6], [-0.04, -0.56], [-0.08, -0.62]], 0.035, P.gold);
    } else {
      c.fillStyle = P.black; c.fillRect(-0.2, -1, 0.4, 0.2);
      fill(g, "M-.07 -.78Q0 -.96 .07 -.78Q.08 -.68 0 -.66Q-.08 -.68 -.07 -.78Z", P.skin, 0.6);
      c.fillStyle = P.blue; for (let i = 0; i < 3; i++) c.fillRect(-0.2, -0.62 + i * 0.035, 0.4, 0.018);
      c.fillStyle = P.red; c.fillRect(-0.2, -0.48, 0.4, 0.05);
      c.fillStyle = P.white; c.fillRect(-0.015, -0.42, 0.03, 0.4);
      for (let i = 0; i < 3; i++) { c.fillStyle = [P.blue, P.green, P.red][i]; c.fillRect(-0.2, -0.3 + i * 0.1, 0.4, 0.02); }
      // a vulture's wings folded round the legs
      fill(g, "M-.15 -.44Q0 -.36 .15 -.44L.14 -.38Q0 -.3 -.14 -.38Z", P.blue, 0.5);
    }
    c.restore();
    c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke(p);
    const top = black ? -0.8 : -0.76, n = w > 0.6 ? 4 : 2;
    const pts: number[][] = []; for (let i = 0; i < n; i++) pts.push([(i % 2 ? 0.03 : -0.03), top - Math.floor(i / 2) * 0.05]);
    eyes(pts);
  });
}

function wheel(g: G, x: number, y: number, r: number) {
  const c = g.c, P = g.P;
  c.fillStyle = P.ochre; c.strokeStyle = P.line; c.lineWidth = g.lw;
  c.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, rr = i % 2 ? r : r * 0.86; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke();
  c.fillStyle = P.black; c.beginPath(); c.arc(x, y, r * 0.66, 0, TAU); c.fill();
  c.strokeStyle = P.blue; c.lineWidth = r * 0.06; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66); } c.stroke();
  fill(g, new Path2D(`M${x - r * 0.3} ${y}Q${x} ${y - r * 0.24} ${x + r * 0.3} ${y}Q${x} ${y + r * 0.2} ${x - r * 0.3} ${y}Z`), P.white, 0.8);
  dot(c, x, y, r * 0.1, mixHex(TEAL, "#fff", 0.2)); glow(g, x, y, r * 0.6, 0.9);
  if (g.gl) { g.gl.strokeStyle = rgba(TEAL, 0.5); g.gl.lineWidth = g.lw * 1.2; g.gl.beginPath(); g.gl.arc(x, y, r * 0.66, 0, TAU); g.gl.stroke(); }
}
/** Beings on their toes push round a great wheel with an eye at its hub. */
function wheelTurners(g: G, x: number, gy: number, S: number) {
  for (const s of [-1, 1]) person(g, x + s * S * 0.56, gy, S * (s < 0 ? 1 : 0.94), -s, { arms: "haul", head: s < 0 ? "wig" : "feather", kilt: s < 0 ? g.P.gold : g.P.red, seed: 80 + s });
  g.c.strokeStyle = g.P.ochre; g.c.lineWidth = S * 0.02; g.c.beginPath(); g.c.moveTo(x - S * 0.42, gy - S * 0.38); g.c.lineTo(x + S * 0.42, gy - S * 0.38); g.c.stroke();
  wheel(g, x, gy - S * 0.42, S * 0.4);
}
function engine(g: G, x: number, gy: number, S: number) {
  const c = g.c, P = g.P, hw = S * 0.18, iw = S * 0.12;
  // a shrine on the outside; ribs and pipes inside its door
  fill(g, new Path2D(`M${x - hw} ${gy}L${x - hw * 0.86} ${gy - S * 0.9}L${x + hw * 0.86} ${gy - S * 0.9}L${x + hw} ${gy}Z`), P.ochre);
  c.fillStyle = P.black; c.fillRect(x - iw, gy - S * 0.76, iw * 2, S * 0.76);
  for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? P.grey : mixHex(P.grey, P.black, 0.4); c.fillRect(x - iw * 0.9, gy - S * 0.72 + i * S * 0.12, iw * 1.8, S * 0.07); }
  c.strokeStyle = P.blue; c.lineWidth = S * 0.02; c.beginPath(); c.moveTo(x - iw * 0.45, gy - S * 0.76); c.lineTo(x - iw * 0.45, gy); c.moveTo(x + iw * 0.45, gy - S * 0.76); c.lineTo(x + iw * 0.45, gy); c.stroke();
  if (g.gl) { g.gl.fillStyle = rgba(TEAL, 0.55); g.gl.fillRect(x - iw, gy - S * 0.76, iw * 2, S * 0.76); for (let i = 0; i < 6; i++) g.gl.clearRect(x - iw * 0.9, gy - S * 0.72 + i * S * 0.12, iw * 1.8, S * 0.07); }
  c.fillStyle = P.blue; c.fillRect(x - hw * 1.05, gy - S * 0.96, hw * 2.1, S * 0.06);
  c.fillStyle = P.red; c.fillRect(x - hw * 1.05, gy - S * 0.9, hw * 2.1, S * 0.025);
}
function ship(g: G, x: number, gy: number, S: number, dir: number, L = S * 1.5) {
  g.c.fillStyle = rgba(g.P.blue, 0.5); g.c.fillRect(x - L * 0.55, gy - S * 0.05, L * 1.1, S * 0.05);
  boat(g, x, gy - S * 0.05, L, dir, [{ arms: "row", legs: "kneel", item: "oar", s: S * 0.52 }, { arms: "row", legs: "kneel", item: "oar", s: S * 0.52 }, { arms: "staff", legs: "stand", item: "staff", s: S * 0.58 }], { sail: true, cabin: true, ship: 1 });
}

function zodiac(g: G, x: number, y: number, r: number) {
  const c = g.c, P = g.P;
  fill(g, new Path2D(`M${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}Z`), P.blue, 1.2);
  c.strokeStyle = P.gold; c.lineWidth = g.lw * 1.4; c.beginPath(); c.arc(x, y, r * 0.92, 0, TAU); c.moveTo(x + r * 0.5, y); c.arc(x, y, r * 0.5, 0, TAU); c.stroke();
  // the figures of the sky go round the rim, all facing the same way round
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, px = x + Math.cos(a) * r * 0.71, py = y + Math.sin(a) * r * 0.71;
    g.c.save(); g.c.translate(px, py); g.c.rotate(a + Math.PI / 2); g.c.translate(-px, -py);
    person(g, px, py + r * 0.16, r * 0.36, 1, { arms: i % 3 ? "adore" : "tray", item: "orb", seed: 850 + i, female: i % 2 === 0 });
    g.c.restore();
  }
  // stars inside, joined as the builders join them
  const R = rng(88), st: number[][] = [];
  for (let i = 0; i < 8; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r * 0.42; st.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); }
  c.strokeStyle = P.gold; c.lineWidth = g.lw; c.beginPath(); st.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke();
  if (g.gl) { g.gl.setTransform(c.getTransform()); g.gl.strokeStyle = rgba(TEAL, 0.6); g.gl.lineWidth = g.lw * 1.4; g.gl.beginPath(); st.forEach(([a, b], i) => (i ? g.gl!.lineTo(a, b) : g.gl!.moveTo(a, b))); g.gl.stroke(); }
  for (const [a, b] of st) { dot(c, a, b, r * 0.035, P.yellow); glow(g, a, b, r * 0.12, 0.8, "#ffe7a8"); }
}
function benben(g: G, x: number, gy: number, S: number) {
  const c = g.c, P = g.P;
  // a pyramid on a pillar, its tip a lit stone; rays fall from it like the Aten's, each ending in a hand
  const top = gy - S * 0.8;
  fill(g, new Path2D(`M${x - S * 0.1} ${gy}L${x - S * 0.1} ${gy - S * 0.4}L${x + S * 0.1} ${gy - S * 0.4}L${x + S * 0.1} ${gy}Z`), P.white);
  fill(g, new Path2D(`M${x - S * 0.19} ${gy - S * 0.4}L${x} ${top}L${x + S * 0.19} ${gy - S * 0.4}Z`), P.gold);
  fill(g, new Path2D(`M${x - S * 0.05} ${top + S * 0.1}L${x} ${top}L${x + S * 0.05} ${top + S * 0.1}Z`), mixHex(P.white, TEAL, 0.5));
  glow(g, x, top + S * 0.05, S * 0.22, 1);
  c.strokeStyle = P.red; c.lineWidth = g.lw * 1.4;
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    const a = Math.PI / 2 + i * 0.3, ex = x + Math.cos(a) * S * 0.62, ey = top + Math.sin(a) * S * 0.62;
    c.beginPath(); c.moveTo(x + Math.cos(a) * S * 0.12, top + Math.sin(a) * S * 0.12); c.lineTo(ex, ey); c.stroke();
    dot(c, ex, ey, S * 0.022, P.skin);
    if (g.gl) { g.gl.setTransform(c.getTransform()); g.gl.strokeStyle = rgba(TEAL, 0.35); g.gl.lineWidth = g.lw * 1.4; g.gl.beginPath(); g.gl.moveTo(x, top); g.gl.lineTo(ex, ey); g.gl.stroke(); }
  }
}
/** Beings who adore the benben from either side. */
function benbenAdored(g: G, x: number, gy: number, S: number) {
  person(g, x - S * 0.44, gy, S, 1, { arms: "adore", legs: "stand", seed: 89 });
  person(g, x + S * 0.42, gy, S, -1, { arms: "offer", legs: "kneel", item: "crystal", item2: "none", seed: 91 });
  benben(g, x, gy, S * 0.92);
}

/** One of the things the builders love to do: a man of the old kind strapped face down on a lion-bed, looking round in
 *  alarm, while one of them comes at his backside with a long probe, its tip lit. On the Apex another waits its turn
 *  with a saw. Painted as flatly and as calmly as the offering bearers. `dir` is where the man's head is. */
function examination(g: G, x: number, gy: number, S: number, dir: number, o: { kneel?: boolean; saw?: boolean } = {}) {
  const P = g.P, c = g.c, skin = "#9c4a26", linen = "#efe7d2";
  // the probe's tip: at the back of the kilt, where it rides up highest
  const tx = x - dir * S * 0.215, ty = gy - S * 0.5;
  const ax = x - dir * S * (o.kneel ? 0.58 : 0.66);
  if (o.saw) {
    // the other one waits at the head of the bed, its saw held up, ready
    const sx = x + dir * S * 0.7;
    person(g, sx, gy, S, -dir, { legs: "stand", arms: "hold", seed: 97 });
    const hx = sx - dir * S * 0.17, hy = gy - S * 0.5, e = hx - dir * S * 0.075;
    fill(g, new Path2D(`M${hx} ${hy - S * 0.02}L${hx} ${hy - S * 0.36}L${e} ${hy - S * 0.33}L${e} ${hy - S * 0.02}Z`), mixHex(P.grey, "#ffffff", 0.25), 1.2);
    c.fillStyle = P.line; c.beginPath();
    for (let i = 0; i < 9; i++) { const a = hy - S * (0.04 + i * 0.033); c.moveTo(e, a); c.lineTo(e - dir * S * 0.02, a - S * 0.016); c.lineTo(e, a - S * 0.033); }
    c.fill();
    fill(g, new Path2D(`M${hx + dir * S * 0.015} ${hy - S * 0.03}L${e - dir * S * 0.0} ${hy - S * 0.03}L${e} ${hy + S * 0.06}L${hx + dir * S * 0.015} ${hy + S * 0.06}Z`), P.ochre);
  }
  frame(g, x, gy, S, dir, () => {
    // the bed, with a lion's legs and a lion's head
    fill(g, "M-.5 -.3L.52 -.3L.52 -.26L-.5 -.26Z", P.ochre);
    for (const lx of [-0.44, 0.45]) fill(g, `M${lx - 0.03} -.26L${lx + 0.03} -.26L${lx + 0.03} -.05L${lx + 0.08} 0L${lx - 0.03} 0Z`, P.ochre, 0.7);
    fill(g, "M.52 -.3L.55 -.46L.66 -.47L.69 -.41L.59 -.37L.58 -.3Z", P.ochre); dot(c, 0.62, -0.43, 0.012, P.black);
    // knees drawn up under him, shins flat along the bed, so that the seat of his kilt is the highest thing there
    tube(g, [[-0.1, -0.33], [-0.3, -0.325], [-0.36, -0.33]], 0.05, skin);
    fill(g, "M-.33 -.3L-.41 -.3L-.42 -.34L-.33 -.36Z", skin, 0.8);
    tube(g, [[-0.12, -0.47], [-0.08, -0.34]], 0.07, skin);
    // the back, sloping down to his shoulders on the bed
    fill(g, "M-.06 -.55Q.12 -.5 .28 -.39L.28 -.31L.02 -.4L-.06 -.44Z", skin);
    // the kilt, pleated, and the rump in it, round and high
    const kilt = "M-.06 -.4L-.06 -.56Q-.12 -.62 -.19 -.57Q-.24 -.52 -.2 -.43L-.14 -.38Z";
    fill(g, kilt, linen);
    c.save(); c.clip(D(kilt)); c.strokeStyle = rgba(P.line, 0.45); c.lineWidth = curLW(g) * 0.8; c.beginPath();
    for (let k = 0; k < 6; k++) { c.moveTo(-0.2 + k * 0.03, -0.62); c.lineTo(-0.17 + k * 0.03, -0.36); }
    c.stroke(); c.restore();
    c.fillStyle = P.red; c.fillRect(-0.075, -0.57, 0.022, 0.19);
    // his arms reach forward and hold on to the bed
    tube(g, [[0.25, -0.36], [0.36, -0.33], [0.47, -0.32]], 0.04, skin);
    dot(c, 0.48, -0.32, 0.028, skin);
    // a strap over his back
    c.fillStyle = P.black; c.fillRect(0.1, -0.5, 0.035, 0.2);
    // his head down on the bed, turned to look back at what is coming (on the Apex, at the saw)
    const back = !o.saw;
    c.save(); c.translate(0.33, -0.35); c.scale(back ? -1.3 : 1.3, 1.3);
    head(g, "wig", 0, skin, 0, 1, false, false, 0);
    // the punchline: the eye wide open, the brow up, the mouth an O
    fill(g, "M.016 -.078A.026 .024 0 1 1 .068 -.078A.026 .024 0 1 1 .016 -.078Z", "#fbf6e8", 0.8);
    dot(c, back ? 0.03 : 0.056, -0.078, 0.009, "#000000");
    c.strokeStyle = P.line; c.lineWidth = 0.01; c.lineCap = "round"; c.beginPath(); c.moveTo(0.012, -0.114); c.quadraticCurveTo(0.04, -0.135, 0.07, -0.114); c.stroke();
    c.beginPath(); c.arc(0.062, -0.03, 0.011, 0, TAU); c.stroke();
    c.restore();
  });
  // the one with the probe: on its toes, or kneeling to the work
  person(g, ax, gy, S, dir, { legs: o.kneel ? "kneel" : "stand", arms: "hold", seed: o.kneel ? 95 : 93 });
  const hx = ax + dir * S * 0.12, hy = gy - S * (o.kneel ? 0.35 : 0.42);
  c.lineCap = "round";
  c.strokeStyle = P.line; c.lineWidth = S * 0.026; c.beginPath(); c.moveTo(hx - dir * S * 0.06, hy + S * 0.01); c.lineTo(tx - dir * S * 0.012, ty); c.stroke();
  c.strokeStyle = mixHex(P.grey, "#ffffff", 0.45); c.lineWidth = S * 0.014; c.stroke();
  c.strokeStyle = P.gold; c.lineWidth = S * 0.032; c.beginPath(); c.moveTo(hx - dir * S * 0.06, hy + S * 0.01); c.lineTo(hx + dir * S * 0.05, hy - S * 0.002); c.stroke();
  dot(c, tx, ty, S * 0.018, mixHex(TEAL, "#ffffff", 0.4));
  glow(g, tx, ty, S * 0.09, 1);
  if (g.gl) { g.gl.setTransform(c.getTransform()); g.gl.strokeStyle = rgba(TEAL, 0.5); g.gl.lineWidth = S * 0.01; g.gl.lineCap = "round"; g.gl.beginPath(); g.gl.moveTo(hx, hy); g.gl.lineTo(tx, ty); g.gl.stroke(); }
}
/** The examination as a scene: `lo` and `hi` are how far it reaches behind and ahead of the bed's middle. */
const exam = (k: number, o: { kneel?: boolean; saw?: boolean }) => {
  const lo = o.kneel ? -0.72 : -0.82, hi = o.saw ? 0.84 : 0.7, S = BIG * 0.85;
  return piece(k, (g, x, d) => examination(g, x - d * ((lo + hi) / 2) * S, GY, S, d, o));
};

// ------------------------------------------------------------------------------------------------ the floors
/** What each floor's walls show, in order of importance, and who walks in to fill the rest. */
interface Program { pieces: () => Piece[]; walk: Who[] }
const PROGRAMS: Program[] = [
  // 0, the Causeway: the building of the place. The overseer and his hound watch a block come in on its sledge; a
  // scribe tallies it; and at home, a lady plays with her cat.
  { pieces: () => [
    piece(0.5, (g, x, d) => person(g, x, GY, BIG, -d, { legs: "stand", arms: "staff", item: "staff", seed: 2 })),
    piece(0.4, (g, x, d) => hound(g, x - d * BIG * 0.02, GY, BIG * 0.44, -d)),
    piece(2.02, (g, x, d) => haul(g, x, GY, BIG, d, 2.02 * BIG)),
    piece(0.74, (g, x, d) => catString(g, x - d * BIG * 0.21, GY, BIG * 0.96, d)),
    piece(0.62, (g, x, d) => person(g, x, GY, BIG, -d, { legs: "scribe", arms: "write", item: "brush", item2: "palette", seed: 6 })),
    col(12),
  ], walk: [{ arms: "lift", item: "basket" }, { arms: "tray", item: "jar", item2: "jar" }, { arms: "lift", item: "box", female: true }] },
  // 1, the Antechamber: the offering. The owner of the tomb at his table, his wife behind him and his cat under his
  // chair; a fan-bearer; bearers; the weighing of the heart.
  { pieces: () => [
    seated({ head: "wig", arms: "offer", item: "lotus", item2: "none" }, { wife: { female: true, arms: "adore" }, cat: "eat" }),
    walkers(2, [{ arms: "tray", item: "loaves", item2: "duck" }, { arms: "offer", item: "lotus", item2: "jar", female: true }], 300),
    piece(0.5, (g, x, d) => person(g, x, GY, BIG, -d, { legs: "stand", arms: "staff", item: "fan", item2: "none", head: "bald", kilt: mixHex(g.P.white, g.P.yellow, 0.35), seed: 23 })),
    col(21),
    piece(1.15, (g, x, d) => judgement(g, x, GY, BIG, d)),
  ], walk: [{ arms: "tray", item: "box", item2: "papyrus" }, { arms: "offer", item: "goose", item2: "fish" }, { arms: "tray", item: "jar", item2: "lotus", female: true }] },
  // 2, the Hall of Bronze Mirrors: Horus, falcon-headed; the smiths at their furnace; a child at play with a black cat; Thoth.
  { pieces: () => [
    piece(0.55, (g, x, d) => person(g, x, GY, BIG * 0.92, -d, { legs: "stand", arms: "staff", item: "sceptre", item2: "ankh", head: "falcon", kilt: g.P.gold, seed: 8 })),
    piece(1.3, (g, x) => smiths(g, x, GY, BIG)),
    piece(0.62, (g, x, d) => catChild(g, x, GY, BIG, -d)),
    piece(0.6, (g, x, d) => person(g, x, GY, BIG, -d, { legs: "stand", arms: "write", head: "ibis", item: "brush", item2: "palette", seed: 9 })),
    col(22),
  ], walk: [{ arms: "offer", item: "mirror", item2: "mirror", female: true }, { arms: "tray", item: "box", item2: "jar" }] },
  // 3, the Nile Galleries: fowling in the marshes, with the cat; a blue hippopotamus with the marsh painted on it.
  { pieces: () => [
    piece(2.3, (g, x, d) => fowling(g, x, GY, BIG, -d, 2.3 * BIG)),
    col(31),
    piece(0.52, (g, x, d) => hippo(g, x, GY, BIG * 0.54, -d)),
  ], walk: [{ arms: "tray", item: "duck", item2: "papyrus" }, { arms: "offer", item: "lotus", item2: "fish", female: true }, { arms: "lift", item: "basket" }] },
  // 4, the Barque of Ra: the sun's boat on its night journey, towed by jackal- and falcon-headed haulers; a baboon
  // greets the sun; a woman shakes a sistrum. Barely wrong.
  { pieces: () => [
    piece(2.15, (g, x, d) => tow(g, x, GY, BIG, d, 2.15 * BIG)),
    piece(0.47, (g, x, d) => baboon(g, x - d * BIG * 0.02, GY, BIG * 0.56, -d, { sun: true })),
    piece(0.46, (g, x, d) => person(g, x, GY, BIG * 0.95, -d, { legs: "kneel", arms: "offer", item: "sistrum", item2: "none", head: "hathor", female: true, seed: 44 })),
  ], walk: [{ female: true, head: "star", arms: "adore" }, { head: "jackal", arms: "adore" }, { head: "ram", arms: "staff", item: "sceptre" }] },
  // 5, the Crystal Sanctum: a long-skulled lord and his lady at senet; a harpist; bearers of lit crystals; the cat of
  // Ra cutting the serpent's throat; a scribe whose signs begin to run.
  { pieces: () => [
    piece(1.1, (g, x) => senet(g, x, GY, BIG * 0.98)),
    piece(0.62, (g, x, d) => harp(g, x - d * BIG * 0.16, GY, BIG, d)),
    walkers(2, [{ arms: "tray", item: "crystal", item2: "ankh" }, { arms: "offer", item: "orb", item2: "lotus", female: true }], 500),
    col(51),
    piece(0.8, (g, x, d) => catWalk(g, x - d * BIG * 0.17, GY, BIG * 0.6, -d, { knife: true, collar: 2, ear: true })),
    piece(0.62, (g, x, d) => { person(g, x - d * BIG * 0.1, GY, BIG, d, { legs: "scribe", arms: "write", item: "brush", item2: "palette", seed: 55 }); column(g, x + d * BIG * 0.22, TOP + 2, GY - BIG * 0.12, BIG * 0.1, 56); }),
  ], walk: [{ arms: "staff", item: "fan", item2: "none", head: "feather" }, { arms: "tray", item: "box", item2: "sistrum", female: true }] },
  // 6, the Hall of the Sleepers: Anubis over a body too long for its bier; a mourner and a priest; a ba with one of
  // their heads; the sleepers standing in their coffins; a cat asleep with its long neck looped over its back.
  { pieces: () => [
    piece(1.62, (g, x, d) => embalming(g, x, GY, BIG, -d)),
    walkers(2, [{ arms: "mourn", female: true, legs: "stand" }, { arms: "offer", item: "censer", item2: "papyrus", head: "bald" }], 600),
    piece(0.52, (g, x, d) => ba(g, x, GY, BIG * 0.82, -d)),
    piece(1.0, (g, x) => { for (let i = 0; i < 3; i++) coffin(g, x + (i - 1) * BIG * 0.32, GY, BIG * 0.95, i); }),
    piece(0.56, (g, x, d) => catSleep(g, x, GY, BIG * 0.6, -d, { collar: 4, ear: true })),
  ], walk: [{ arms: "tray", item: "crystal", item2: "jar", female: true }, { arms: "lift", item: "box", head: "jackal" }, { arms: "adore", head: "feather" }] },
  // 7, the Shadow Engine: beings on their toes turn a wheel; a long-necked cat stalks a bird; bearers feed a shrine
  // that is a machine; a ship.
  { pieces: () => [
    piece(1.62, (g, x) => wheelTurners(g, x, GY, BIG)),
    piece(0.72, (g, x, d) => { catWalk(g, x + d * BIG * 0.08, GY, BIG * 0.55, -d, { crouch: 1, collar: 9, nose: true, tilt: 0.12 }); bird(g, x - d * BIG * 0.3, GY - BIG * 0.05, BIG * 0.06, d, 0.3); }),
    piece(0.95, (g, x, d) => { engine(g, x - d * BIG * 0.16, GY, BIG); person(g, x + d * BIG * 0.24, GY, BIG, -d, { arms: "tray", item: "crystal", seed: 77 }); }),
    piece(1.5, (g, x, d) => ship(g, x, GY, BIG, -d, BIG * 1.36)),
  ], walk: [{ arms: "lift", item: "box" }, { arms: "offer", item: "orb", item2: "none", female: true }] },
  // 8, the Benben Stair: beings adore the benben; one of them would like to stroke a cat, which will not have it;
  // the star chart; one of them teaches a child to count.
  { pieces: () => [
    piece(1.2, (g, x) => benbenAdored(g, x, GY, BIG * 0.94)),
    piece(0.58, (g, x, d) => catSnub(g, x - d * BIG * 0.17, GY, BIG * 0.92, d)),
    piece(0.66, (g, x) => zodiac(g, x, TOP + (GY - TOP) * 0.5, BIG * 0.31)),
    piece(0.7, (g, x, d) => counting(g, x - d * BIG * 0.2, GY, BIG, d)),
  ], walk: [{ arms: "adore" }, { arms: "tray", item: "crystal", item2: "ankh" }] },
  // 9, the Apex: the offering again, as on the first painted floor, but every one of them is a builder, the cat too;
  // and across the door, the examination, with a saw waiting; a cat with no face walks by.
  { pieces: () => [
    seated({ head: "king", item: "orb", item2: "ankh" }, { cat: "back", catW: 0.62, table: 2 }),
    piece(0.56, (g, x, d) => falcon(g, x, GY, BIG * 0.86, -d, { perch: true })),
    walkers(1, [{ arms: "tray", item: "crystal", item2: "orb" }], 900),
    col(91),
    exam(1.36, { kneel: true, saw: true }),
    piece(0.6, (g, x, d) => catWalk(g, x + d * BIG * 0.04, GY, BIG * 0.6, -d, { collar: 10, bands: true, ear: true })),
  ], walk: [{ arms: "adore" }, { arms: "offer", item: "orb", item2: "none", female: true }] },
];

/** Lay a floor's scenes into its panels: the biggest panel takes what fits of the list, in order, then the next; the
 *  bearers fill each panel's far end; an offering table or a column takes up a last small gap. */
function layout(g: G, plan: HallPlan, panels: Panel[], clipTo: (a: number, b: number, f: () => void) => void) {
  const prog = PROGRAMS[plan.n] ?? PROGRAMS[0], left = prog.pieces();
  let k = 0, tv = 0;
  for (const p of [...panels].sort((a, b) => b.len - a.len)) {
    const took: Piece[] = [];
    let used = 0;
    for (let i = 0; i < left.length;) { if (used + left[i].w <= p.len - 3) { used += left[i].w; took.push(...left.splice(i, 1)); } else i++; }
    const step = STEP * BIG, nf = Math.max(0, Math.floor((p.len - 3 - used) / step));
    let rest = p.len - used - nf * step;
    const extra: Piece[] = [];
    if (rest > BIG * 0.34) { const v = plan.n + 1 + tv++; extra.push(piece(0.3, (g2, x) => offeringTable(g2, x, GY, BIG * 0.6, v))); rest -= BIG * 0.3; }
    else if (rest > BIG * 0.17) { extra.push(col(700 + plan.n * 7 + k)); rest -= BIG * 0.13; }
    const n = took.length + nf + extra.length, gap = Math.min(BIG * 0.1, rest / (n + 1));
    clipTo(Math.min(p.a, p.b), Math.max(p.a, p.b), () => {
      let d = gap;
      for (const pc of took) { pc.draw(g, p.a + p.out * (d + pc.w / 2), p.d); d += pc.w + gap; }
      for (let i = 0; i < nf; i++, k++) {
        person(g, p.a + p.out * (d + step / 2), GY, BIG, p.d, { seed: 4000 + plan.n * 31 + k * 7, ...prog.walk[k % prog.walk.length] });
        d += step + gap;
      }
      for (const pc of extra) { pc.draw(g, p.a + p.out * (d + pc.w / 2), p.d); d += pc.w + gap; }
    });
  }
}

// ------------------------------------------------------------------------------------------------ the whole wall
/** The ground the paint is on: plaster on the stone; up the pyramid less plaster, then bare metal. */
function ground(g: G, plan: HallPlan, x0: number, x1: number, y0 = 0, y1 = MURAL_H) {
  const c = g.c, P = g.P, w = g.w, R = rng(1700 + plan.n * 7);
  const metal = sm(0.5, 0.92, w);
  if (metal > 0) {
    // the hull shows: panels with seams, and teal light in the seams
    c.fillStyle = rgba(mixHex("#2a3442", plan.wall, 0.4), metal * 0.8); c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.strokeStyle = rgba("#0a0e14", 0.6 * metal); c.lineWidth = g.lw;
    const pw = 26;
    c.beginPath();
    for (let x = x0 - (((x0 % pw) + pw) % pw); x < x1; x += pw) { c.moveTo(x, y0); c.lineTo(x, y1); }
    for (let y = y0 + 38; y < y1; y += 38) { c.moveTo(x0, y); c.lineTo(x1, y); }
    c.stroke();
    if (g.gl) {
      g.gl.strokeStyle = rgba(TEAL, 0.12 * metal); g.gl.lineWidth = g.lw * 0.8; g.gl.beginPath();
      for (let x = x0 - (((x0 % pw) + pw) % pw); x < x1; x += pw) { g.gl.moveTo(x + g.lw, y0); g.gl.lineTo(x + g.lw, y1); }
      g.gl.stroke();
    }
  }
  // the plaster: mottled, over most of it at the bottom, in islands at the top
  const pa = 1 - 0.75 * metal;
  c.fillStyle = rgba(P.plaster, 0.8 * pa); c.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let i = 0; i < ((x1 - x0) * (y1 - y0)) / 300; i++) {
    c.fillStyle = R() < 0.5 ? rgba("#fff4d8", 0.05 * pa) : rgba("#2a1a0a", 0.06 * pa);
    c.beginPath(); c.ellipse(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), 2 + R() * 9, 1 + R() * 3, R() * 3, 0, TAU); c.fill();
  }
}

/** Damage: flakes where the plaster has gone (and up the pyramid, the light that shows through), a crack or two. */
function damage(g: G, plan: HallPlan, x0: number, x1: number, y0 = KH + 2, y1 = MURAL_H - 2) {
  const c = g.c, R = rng(2900 + plan.n * 13), w = g.w;
  const n = Math.round(((x1 - x0) * (y1 - y0) / 2400) * (1 + 1.2 * w - 0.8 * sm(0.85, 1, w)));
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), r = 1 + R() * (2.5 + 2 * w);
    const p = new Path2D(); for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU, q = r * (0.55 + R() * 0.7); k ? p.lineTo(x + Math.cos(a) * q * 1.4, y + Math.sin(a) * q) : p.moveTo(x + Math.cos(a) * q * 1.4, y + Math.sin(a) * q); } p.closePath();
    if (g.keep?.some(([kx, ky, kr]) => Math.hypot(x - kx, y - ky) < kr + r * 1.6)) continue;
    c.save(); c.globalCompositeOperation = "destination-out"; c.globalAlpha = 0.85; c.fill(p); c.restore();
    c.strokeStyle = rgba("#fff0cc", 0.18); c.lineWidth = g.lw * 0.6; c.stroke(p);
    // what is under the paint, up there
    if (w > 0.12 && g.gl && (w > 0.3 || R() < 0.35)) {
      const q = g.gl; q.save(); q.clip(p); q.strokeStyle = rgba(TEAL, w > 0.3 ? 0.7 : 0.5); q.lineWidth = g.lw; q.beginPath();
      for (let k = 0; k < 3; k++) { const yy = y - r + R() * r * 2; q.moveTo(x - r * 2, yy); q.lineTo(x + (R() - 0.5) * r, yy); q.lineTo(x + (R() - 0.5) * r + r, yy + r * 0.5); q.lineTo(x + r * 2, yy + r * 0.5); }
      q.stroke(); q.restore();
    }
  }
  c.strokeStyle = rgba("#1a0e06", 0.45); c.lineWidth = g.lw * 0.8;
  for (let i = 0; i < Math.max(1, Math.round((x1 - x0) / 300)); i++) {
    let x = x0 + R() * (x1 - x0), y = y0; c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 9; k++) { x += (R() - 0.5) * 8; y += (y1 - y0) / 9; c.lineTo(x, y); }
    c.stroke();
  }
}

/** How strange the paint is at a floor's `alien`: barely, for a long way, then quickly. */
const strangeness = (alien: number) => (alien < 0.35 ? alien * 0.12 : alien < 0.45 ? 0.14 : 0.14 + ((alien - 0.45) / 0.55) * 0.86);

export interface Mural { base: HTMLCanvasElement; glow: HTMLCanvasElement | null; ox: number }
const MURALS = new Map<string, Mural>();
function canvasPair(W: number, H: number, lit: boolean, place: (q: C) => void) {
  const make = () => { const v = document.createElement("canvas"); v.width = Math.max(1, Math.ceil(W)); v.height = Math.max(1, Math.ceil(H)); const q = v.getContext("2d")!; place(q); q.lineJoin = "round"; q.lineCap = "round"; return [v, q] as const; };
  const [bv, bc] = make();
  const [gv, gc] = lit ? make() : [null, null];
  return { bv, bc, gv, gc };
}

/** The painted wall of a hall, at this scale: from cache, or painted now. `ox` is the hall's left edge in units. */
export function hallMural(plan: HallPlan, u: number): Mural {
  plan = { ...plan, gap: Math.abs(plan.gap) };
  const W = Math.max(plan.half, plan.wide ?? 0);
  const key = `${plan.n}|${u.toFixed(4)}|${plan.half}|${W}|${plan.door ?? DOOR_K}|${plan.doors.join(",")}`;
  let m = MURALS.get(key);
  if (m) return m;
  const w = strangeness(plan.alien);
  const { bv, bc, gv, gc } = canvasPair(W * 2 * u, MURAL_H * u, w > 0.08, (q) => { q.scale(u, u); q.translate(W, 0); });
  const g: G = { c: bc, gl: gc, w, P: paints(w, plan.wall), lw: Math.max(0.55 / u, 0.32), R: rng(plan.n * 977 + 1), u, skip: [] };
  const x0 = -plan.half, x1 = plan.half;
  ground(g, plan, -W, W);
  // frieze and borders
  kheker(g, -W, W, 0, KH);
  blocks(g, -W, W, KH, 2.2);
  const rowL = Math.min(...plan.doors) - plan.gap / 2, rowR = Math.max(...plan.doors) + plan.gap / 2;
  // (on the lowest floor the way in from outside takes the end of the wall; on the others a torch hangs at the far end
  // of the wall the stair does not climb, and the paint stops short of it)
  // (the map hangs that torch only where the wall is long enough to need it)
  const odd = plan.n % 2 === 1, tl = !odd && plan.n > 0 && rowL - x0 - 20 > 230 ? 32 : 0, tr = odd && x1 - 20 - rowR > 230 ? 32 : 0;
  const L: [number, number] = [x0 + 3 + (plan.n === 0 ? 46 : tl), rowL - 12], Rr: [number, number] = [rowR + 12, x1 - 3 - tr];
  groundLine(g, -W, W, B1);
  blocks(g, -W, W, B1 + 2.6, 1.8);
  // the dado: a black band and a red one, as low on a tomb wall as the paint goes
  bc.fillStyle = g.P.black; bc.fillRect(-W, B1 + 4.6, W * 2, MURAL_H - B1 - 4.6);
  bc.fillStyle = g.P.red; bc.fillRect(-W, B1 + 5.4, W * 2, 1.1);
  bc.fillStyle = g.P.gold; bc.fillRect(-W, B1 + 7, W * 2, 0.5);
  doorRow(g, plan);
  // the panels: each side of the doors, cut where the stair hides the wall, and again past it
  const panels: Panel[] = [];
  const add = (a: number, b: number, out: number) => { const len = (b - a) * out; if (len > 22) panels.push({ a, b, d: -out, out, len }); };
  for (const [inner, outer, out] of [[L[1], L[0], -1], [Rr[0], Rr[1], 1]] as const) {
    if ((outer - inner) * out < 22) continue;
    if (plan.stair === 0 || Math.sign(plan.stair) !== out) { add(inner, outer, out); continue; }
    add(inner, plan.stair + out * 16, out);
    add(plan.stair + out * (HALL_H + 12), outer, out);
  }
  const clipTo = (a: number, b: number, f: () => void) => {
    bc.save(); bc.beginPath(); bc.rect(a, TOP, b - a, GY - TOP + 1); bc.clip();
    if (gc) { gc.save(); gc.beginPath(); gc.rect(a, TOP, b - a, GY - TOP + 1); gc.clip(); }
    f();
    bc.restore(); if (gc) gc.restore();
  };
  layout(g, plan, panels, clipTo);
  if (plan.stair !== 0) {
    // over the stair, where the wall still shows above its steps: something with its wings spread, a different one on
    // each floor
    const out = Math.sign(plan.stair), sx = plan.stair, t = MURAL_H - TOP - 10;
    bc.save(); bc.beginPath(); bc.moveTo(sx + out * 2, TOP); bc.lineTo(sx + out * t, TOP); bc.lineTo(sx + out * 2, TOP + t); bc.closePath(); bc.clip();
    if (gc) { gc.save(); gc.beginPath(); gc.moveTo(sx + out * 2, TOP); gc.lineTo(sx + out * t, TOP); gc.lineTo(sx + out * 2, TOP + t); gc.closePath(); gc.clip(); }
    [(d: number) => vulture(g, sx + out * 40, TOP + 18, 58, d), (d: number) => falconSpread(g, sx + out * 40, TOP + 18, 62, d),
      (d: number) => scarab(g, sx + out * 40, TOP + 20, 58, d), () => wingedSun(g, sx + out * 40, TOP + 16, 64),
      (d: number) => falconSpread(g, sx + out * 40, TOP + 18, 62, d), () => wedjats(g, sx + out * 40, TOP + 16, 58),
      (d: number) => vulture(g, sx + out * 40, TOP + 18, 58, d), (d: number) => scarab(g, sx + out * 40, TOP + 20, 58, d),
      () => wingedSun(g, sx + out * 40, TOP + 16, 64)][plan.n % 9](out);
    bc.restore(); if (gc) gc.restore();
  }
  // the frame lines down each side's inner end
  bc.fillStyle = g.P.black;
  for (const x of [L[1] + 1, Rr[0] - 1]) bc.fillRect(x - 0.5, TOP, 1, B1 - TOP);
  damage(g, plan, x0, x1);
  // an aged tone over all of it, darker toward the floor
  const ag = bc.createLinearGradient(0, 0, 0, MURAL_H);
  ag.addColorStop(0, "rgba(30,18,8,0.05)"); ag.addColorStop(1, "rgba(20,12,6,0.22)");
  bc.fillStyle = ag; bc.fillRect(x0, 0, x1 - x0, MURAL_H);
  m = { base: bv, glow: gv, ox: x0 };
  if (MURALS.size > 40) MURALS.clear();
  MURALS.set(key, m);
  return m;
}

// ------------------------------------------------------------------------------------------------ the stair guardians
/** Who guards each stair, carved and painted on its side under the steps, facing up it: a lion at the door of the
 *  pyramid, then Anubis, Thoth's ibis, Bastet's cat, Horus, the cobra (of crystal now); and higher, where the builders
 *  painted: a four-handed baboon, Sobek's crocodile with its ridges lit, and Khepri with too many legs. */
const GUARD: ((g: G, H: number) => void)[] = [
  // each stands with its face against the tall end of the panel, sized so its head clears the steps
  (g, H) => recumbent(g, -8 - H * 0.6 * 0.53, 0, H * 0.6, 1, "lion"),
  (g, H) => recumbent(g, -8 - H * 0.56 * 0.51, 0, H * 0.56, 1, "jackal", { shrine: true }),
  (g, H) => ibis(g, -8 - H * 0.66 * 0.32, 0, H * 0.66, 1, { perch: true }),
  (g, H) => bastet(g, -8 - H * 0.66 * 0.27, 0, H * 0.66, 1, { tail: "up", bands: true, collar: 1, ear: true, tilt: -0.12 }),
  (g, H) => falcon(g, -8 - H * 0.68 * 0.18, 0, H * 0.68, 1, { perch: true, crown: true }),
  (g, H) => cobra(g, -8 - H * 0.68 * 0.26, 0, H * 0.68, 1, { crystal: true }),
  (g, H) => baboon(g, -8 - H * 0.58 * 0.44, 0, H * 0.58, 1),
  (g, H) => croc(g, -8 - H * 0.56 * 0.68, 0, H * 0.56, 1),
  (g, H) => scarab(g, -8 - H * 0.8 * 0.3, -H * 0.8 * 0.24, H * 0.8, 1, 0.6),
];
export interface Guardian { base: HTMLCanvasElement; glow: HTMLCanvasElement | null; size: number }
const GUARDS = new Map<string, Guardian>();
/** The side of the stair up from floor n, under its steps: a panel, `H` (the hall's height) square in map units, its
 *  origin at the bottom right where the stair meets the ceiling over the floor; the steps run up its diagonal. */
export function stairGuardian(n: number, alien: number, wall: string, H: number, u: number): Guardian {
  const key = `${n}|${u.toFixed(4)}|${H}`;
  let gd = GUARDS.get(key);
  if (gd) return gd;
  const w = strangeness(alien);
  const { bv, bc, gv, gc } = canvasPair(H * u, H * u, w > 0.08, (q) => { q.scale(u, u); q.translate(H, H); });
  const g: G = { c: bc, gl: gc, w, P: paints(w, wall), lw: Math.max(0.55 / u, 0.32), R: rng(n * 131 + 5), u, skip: [] };
  // the panel, set in from the steps and the floor, with a painted border
  const m = 13, tri = new Path2D(`M${-H + m + 4} -3L-5 -3L-5 ${-H + m + 6}Z`);
  bc.save(); bc.clip(tri); if (gc) { gc.save(); gc.clip(tri); }
  ground(g, { n, alien, half: H, doors: [0], exam: [false], gap: 1, stair: 0, wall, mortar: wall }, -H, 0, -H, 0);
  // a lamp's light on the panel from the foot of the stair
  const lg = bc.createRadialGradient(-H * 0.7, -H * 0.15, 0, -H * 0.7, -H * 0.15, H * 0.8);
  lg.addColorStop(0, rgba(w > 0.5 ? TEAL : "#ffc070", 0.16)); lg.addColorStop(1, rgba("#000000", 0));
  bc.fillStyle = lg; bc.fillRect(-H, -H, H, H);
  GUARD[n]?.(g, H);
  damage(g, { n: n + 40, alien, half: H, doors: [0], exam: [false], gap: 1, stair: 0, wall, mortar: wall }, -H, 0, -H, 0);
  bc.restore(); if (gc) gc.restore();
  // the border: black, a band of coloured blocks, black
  bc.lineJoin = "miter";
  bc.strokeStyle = g.P.black; bc.lineWidth = 3.2; bc.stroke(tri);
  bc.strokeStyle = g.P.red; bc.lineWidth = 1.2; bc.stroke(tri);
  bc.setLineDash([3.2, 2.2]); bc.strokeStyle = g.P.blue; bc.lineWidth = 1.2; bc.stroke(tri); bc.setLineDash([]);
  if (gc && w > 0.4) { gc.lineJoin = "miter"; gc.strokeStyle = rgba(TEAL, 0.5 * w); gc.lineWidth = 1; gc.stroke(tri); }
  gd = { base: bv, glow: gv, size: H };
  if (GUARDS.size > 40) GUARDS.clear();
  GUARDS.set(key, gd);
  return gd;
}

// ------------------------------------------------------------------------------------------------ lent out
// The same painters, lent to the order-of-things murals at the back of the notebook (src/render/journal.ts), so its
// people, beasts and borders are the halls' own. There they paint in book units on the notebook's plaster.
export type MuralG = G;
export type MuralWho = Who;
/** A painter's kit on canvas `c`: `w` how strange (0, the bottom of the pyramid), `lw` the line in the canvas's units. */
export function muralTools(c: C, o: { w?: number; lw?: number; seed?: number; wall?: string } = {}): G {
  const w = o.w ?? 0;
  return { c, gl: null, w, P: paints(w, o.wall ?? "#e4d1a6"), lw: o.lw ?? 0.7, R: rng(o.seed ?? 1), u: 1, skip: [] };
}
export const MURAL = {
  person, boat, water, papyrus, bird, fish, wingedSun, kheker, blocks, groundLine, offeringTable, throne,
  falcon, falconSpread, bastet, catSphinx, catWalk, catSleep, ibis, cobra, croc, scarab, vulture, baboon, hippo, recumbent,
  ba, uraei, wedjats, fill, tube, frame, paints, column, sign,
};
