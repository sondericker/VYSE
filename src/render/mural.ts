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
import { C, D, G, Paint, TAU, beastEye, curLW, dot, eyesAt, fill, frame, glow, nEyes, paints, sm, spare, strangeAs, tube } from "./muralkit";
import { Who, head, person } from "./muralpeople";
import { ALIEN_SIGNS, SIGNS, sign } from "./muralsigns";
import { CRESTS, EXAM_CRESTS, OVER_STAIR } from "./muralcrests";
import * as F from "./muralfigures";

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

// ------------------------------------------------------------------------------------------------ signs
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

// ------------------------------------------------------------------------------------------------ things in scenes
/** A little table of offerings: loaves, and over them the haunch, gourds and lotus heaped as the painters heap them. */
function offeringTable(g: G, x: number, gy: number, s: number) {
  const P = g.P;
  frame(g, x, gy, s, 1, () => {
    fill(g, "M-.03 0L-.02 -.3L.02 -.3L.03 0Z", P.ochre);
    fill(g, "M-.22 -.3L.22 -.3L.22 -.33L-.22 -.33Z", P.ochre);
    for (let i = 0; i < 7; i++) { const xx = -0.18 + i * 0.06; fill(g, `M${xx - 0.022} -.33Q${xx} -.52 ${xx + 0.022} -.33Z`, i % 2 ? P.yellow : P.ochre, 0.6); }
    // above: a haunch, gourds, a lettuce, a duck, lotus on top
    fill(g, "M-.21 -.43Q-.17 -.54 -.06 -.5Q-.02 -.43 -.1 -.4Z", P.red, 0.7);
    fill(g, "M.06 -.42Q.1 -.51 .19 -.48Q.23 -.44 .2 -.41Z", P.white, 0.7);
    fill(g, "M-.08 -.42Q-.04 -.55 .06 -.52Q.13 -.46 .08 -.4Z", P.green, 0.7);
    fill(g, "M-.13 -.49Q-.12 -.61 -.05 -.62Q.0 -.57 -.02 -.5Z", P.yellow, 0.7);
    fill(g, "M-.01 -.51Q.02 -.61 .09 -.6Q.12 -.54 .09 -.48Z", P.red, 0.7);
    fill(g, "M-.035 -.59L-.055 -.67L-.02 -.63L.0 -.7L.02 -.63L.055 -.67L.035 -.58Z", P.blue, 0.6);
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
  spare(g, 0.12, -0.08, 0.16);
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
  /** the head tipped up (negative) or down */
  tilt?: number;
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
      if (neck > 0.01) {
        ink(g, `M.0 -.6L.02 ${-0.66 - neck}L.14 ${-0.66 - neck}L.165 -.58Z`);
        let s = "";
        for (let yy = -0.67; yy > -0.64 - neck; yy -= 0.05) s += `M.012 ${yy.toFixed(3)}L${(0.15 - (yy + 0.6) * 0.1).toFixed(3)} ${yy.toFixed(3)}`;
        if (s) goldLine(g, s, 1.4);
      }
      wesekh(g, -0.008, -0.635, 0.168, -0.6, 0.13, o.collar ?? 0);
      c.save();
      c.translate(0.02, -0.665 - neck);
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

/** A cat's long neck, where the necks have grown: rings of gold up it. */
function ringNeck(g: G, a: number[], b: number[], wid: number) {
  itube(g, [a, b], wid); let r = ""; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, n = Math.floor(L / 0.055), px = (-dy / L) * wid * 0.5, py = (dx / L) * wid * 0.5;
  for (let i = 1; i < n; i++) { const u = a[0] + (dx * i) / n, v = a[1] + (dy * i) / n; r += `M${(u - px).toFixed(3)} ${(v - py).toFixed(3)}L${(u + px).toFixed(3)} ${(v + py).toFixed(3)}`; }
  if (r) goldLine(g, r, 1.4);
}
/** A cat on its back on the floor with everything in the air, both forepaws at what hangs over it. */
function catRoll(g: G, x: number, gy: number, S: number, dir: number, o: CatO = {}) {
  frame(g, x, gy, S, dir, () => {
    itube(g, [[-0.42, -0.07], [-0.58, -0.035], [-0.72, -0.05], [-0.78, -0.14]], 0.045);
    itube(g, [[-0.34, -0.16], [-0.42, -0.33], [-0.3, -0.42]], 0.055); itube(g, [[0.04, -0.2], [0.0, -0.37], [0.1, -0.47]], 0.048);
    ink(g, "M-.42 -.0Q-.54 -.08 -.46 -.19Q-.38 -.27 -.22 -.25Q-.02 -.25 .12 -.27Q.27 -.25 .3 -.12Q.3 0 .16 0Z");
    rimLine(g, "M-.2 -.03Q-.2 -.18 -.36 -.21M-.06 -.235Q.02 -.2 .1 -.24", 0.9);
    itube(g, [[-0.26, -0.2], [-0.24, -0.37], [-0.12, -0.43]], 0.06); itube(g, [[0.12, -0.22], [0.13, -0.4], [0.23, -0.5]], 0.052);
    g.c.save(); g.c.translate(0.2, -0.13); g.c.rotate(-0.75); bastetHead(g, o); wesekh(g, -0.035, -0.105, -0.02, 0.035, 0.06, o.collar ?? 0); g.c.restore();
  });
}
/** A cat up on its hind legs at full stretch, both forepaws round something hung out of its reach. */
function catReach(g: G, x: number, gy: number, S: number, dir: number, o: CatO = {}) {
  frame(g, x, gy, S, dir, () => {
    itube(g, [[-0.12, -0.2], [-0.22, -0.12], [-0.2, -0.03], [-0.07, -0.028]], 0.042);
    itube(g, [[-0.04, -0.24], [0.09, -0.15], [0.0, -0.025], [0.09, -0.02]], 0.052); itube(g, [[0.07, -0.62], [0.19, -0.72], [0.31, -0.9]], 0.045);
    ink(g, "M-.16 -.15Q-.21 -.3 -.12 -.42Q-.05 -.54 -.04 -.68L.12 -.72Q.17 -.58 .12 -.44Q.1 -.28 .04 -.16Q-.06 -.08 -.16 -.15Z");
    itube(g, [[-0.08, -0.2], [0.04, -0.13], [-0.1, -0.025], [0.0, -0.02]], 0.06); rimLine(g, "M-.02 -.12Q.06 -.24 -.04 -.33", 0.9);
    wesekh(g, -0.045, -0.7, 0.13, -0.7, 0.09, o.collar ?? 0);
    g.c.save(); g.c.translate(-0.02, -0.72); g.c.rotate(-0.42); g.c.scale(0.92, 0.92); bastetHead(g, o); g.c.restore();
    itube(g, [[0.1, -0.58], [0.25, -0.64], [0.36, -0.82]], 0.05);
  });
}
/** A cat hunched up small with a paw over its eyes. */
function catHide(g: G, x: number, gy: number, S: number, dir: number, o: CatO = {}) {
  frame(g, x, gy, S, dir, () => {
    itube(g, [[-0.28, -0.04], [-0.42, -0.03], [-0.47, -0.12], [-0.4, -0.18]], 0.05);
    ink(g, "M-.24 0Q-.4 -.03 -.37 -.24Q-.32 -.5 -.08 -.56Q.08 -.58 .15 -.48Q.2 -.36 .13 -.22L.15 -.04L.24 -.03Q.26 0 .22 0Z");
    rimLine(g, "M.0 -.015Q.02 -.2 -.18 -.27M.12 -.05L.07 -.24", 1);
    wesekh(g, -0.0, -0.52, 0.17, -0.42, 0.08, o.collar ?? 0);
    g.c.save(); g.c.translate(0.03, -0.48); g.c.rotate(0.5); bastetHead(g, { ...o, lid: 2 }); g.c.restore();
    itube(g, [[0.12, -0.26], [0.34, -0.26], [0.37, -0.42], [0.22, -0.52]], 0.075); rimLine(g, "M.2 -.535L.245 -.51M.195 -.515L.235 -.49", 0.9);
  });
}
/** A cat having a stretch: its rump and tail up, its chin and forepaws down, its neck as long as they have got. */
function catStretch(g: G, x: number, gy: number, S: number, dir: number, o: CatO = {}) {
  strangeAs(g, o.w, () => frame(g, x, gy, S, dir, () => {
    itube(g, [[-0.32, -0.42], [-0.44, -0.52], [-0.45, -0.68], [-0.34, -0.76], [-0.28, -0.7]], 0.045);
    itube(g, [[-0.24, -0.34], [-0.33, -0.18], [-0.25, -0.025], [-0.18, -0.02]], 0.055); itube(g, [[0.06, -0.14], [0.2, -0.05], [0.42, -0.025]], 0.05);
    ink(g, "M-.38 -.34Q-.38 -.5 -.23 -.5Q-.08 -.46 .06 -.27Q.17 -.2 .15 -.1Q.06 -.05 -.04 -.15Q-.12 -.23 -.2 -.22Q-.34 -.2 -.38 -.34Z");
    itube(g, [[-0.27, -0.32], [-0.29, -0.16], [-0.34, -0.025], [-0.26, -0.02]], 0.06); rimLine(g, "M-.18 -.23Q-.18 -.38 -.3 -.43", 1); itube(g, [[0.1, -0.12], [0.24, -0.03], [0.5, -0.025]], 0.05);
    const k = sm(0.45, 0.85, g.w); ringNeck(g, [0.08, -0.19], [0.14 + 0.2 * k, -0.24 - 0.08 * k], 0.1);
    wesekh(g, 0.05 + 0.2 * k, -0.31 - 0.08 * k, 0.2 + 0.2 * k, -0.2 - 0.08 * k, 0.07, o.collar ?? 0);
    g.c.save(); g.c.translate(0.1 + 0.22 * k, -0.22 - 0.08 * k); g.c.scale(0.8, 0.8); g.c.rotate(-0.1); bastetHead(g, { ...o, lid: 2 }); g.c.restore();
  }));
}

/** A lady at home, kneeling, dangles a cord with a tassel on it, and her black cat lies on its back
 *  under it, all paws in the air, and has quite forgotten it is a god. Painted as calmly as any offering. */
function catString(g: G, x: number, gy: number, S: number, dir: number) {
  const c = g.c, P = g.P;
  person(g, x, gy, S, dir, { legs: "kneel", arms: "offer", item: "none", item2: "none", female: true, seed: 17 });
  const cx = x + dir * S * 0.56, Sc = S * 0.56;
  // the cord, from her fingers, swinging a little toward the paw, and its tassel
  const hx = x + dir * S * 0.28, hy = gy - S * 0.52, ex = cx - dir * Sc * 0.2, ey = gy - Sc * 0.62;
  catRoll(g, cx, gy, Sc, -dir, { collar: 8, ear: true });
  c.strokeStyle = P.red; c.lineWidth = S * 0.008; c.lineCap = "round";
  c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo(hx + dir * S * 0.005, ey + S * 0.04, ex, ey); c.stroke();
  frame(g, ex, ey, S, dir, () => {
    fill(g, "M-.012 0L.012 0L.022 .05L-.022 .05Z", P.blue, 0.6);
    dot(c, 0, 0, 0.012, P.gold);
  });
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

/** The lion at the way in, on the move: striding up to the steps with its head high and a great combed mane to its
 *  chest, one forepaw set on a fallen brick of somebody's. */
function lionStride(g: G, x: number, gy: number, S: number, dir: number) {
  const P = g.P, c = g.c, coat = mixHex(P.yellow, P.ochre, 0.35), mane = mixHex(P.ochre, P.red, 0.5), far = mixHex(coat, P.black, 0.22);
  frame(g, x, gy, S, dir, () => {
    fill(g, "M.3 0L.47 0L.47 -.085L.3 -.085Z", mixHex(P.red, P.ochre, 0.4)); 
    tube(g, [[-0.42, -0.4], [-0.52, -0.34], [-0.53, -0.18], [-0.6, -0.12]], 0.028, coat); fill(g, "M-.585 -.15Q-.66 -.15 -.7 -.07Q-.62 -.04 -.57 -.1Z", mane, 0.8);
    // far legs
    tube(g, [[-0.3, -0.3], [-0.24, -0.17], [-0.29, -0.04]], 0.075, far); fill(g, "M-.33 0L-.33 -.045L-.25 -.05Q-.2 -.03 -.2 0Z", far);
    tube(g, [[0.14, -0.3], [0.13, -0.15], [0.1, -0.04]], 0.07, far); fill(g, "M.06 0L.065 -.045L.14 -.05Q.19 -.03 .19 0Z", far);
    // the body: deep in the chest, narrow in the loins
    fill(g, "M-.44 -.36Q-.45 -.5 -.3 -.5Q-.1 -.45 .08 -.5L.3 -.52L.28 -.26Q.16 -.18 .02 -.25Q-.14 -.31 -.24 -.24Q-.4 -.2 -.44 -.36Z", coat);
    thin2(g, "M-.24 -.24Q-.2 -.38 -.32 -.44M.0 -.27l.02 -.09M.05 -.255l.02 -.1");
    tube(g, [[-0.36, -0.3], [-0.37, -0.17], [-0.45, -0.05]], 0.085, coat); fill(g, "M-.49 0L-.49 -.05L-.4 -.055Q-.35 -.03 -.35 0Z", coat);
    tube(g, [[0.23, -0.3], [0.33, -0.23], [0.36, -0.12]], 0.078, coat); fill(g, "M.32 -.085L.325 -.13L.4 -.135Q.46 -.115 .46 -.085Z", coat); thin2(g, "M.39 -.087l0 -.022M.42 -.087l0 -.022M-.42 -.002l0 -.022M-.39 -.002l0 -.022");
    // the mane, combed down in rows of locks from the crown to the chest
    fill(g, "M.34 -.8Q.27 -.88 .18 -.81Q.08 -.72 .06 -.55Q.05 -.4 .12 -.31Q.18 -.25 .26 -.24Q.36 -.27 .38 -.4L.42 -.56Z", mane);
    c.save(); c.clip(D("M.34 -.8Q.27 -.88 .18 -.81Q.08 -.72 .06 -.55Q.05 -.4 .12 -.31Q.18 -.25 .26 -.24Q.36 -.27 .38 -.4L.42 -.56Z"));
    for (let r = 0; r < 7; r++) { let p = ""; for (let i = 0; i < 9; i++) p += `M${(0.02 + i * 0.05 + (r % 2) * 0.025).toFixed(3)} ${(-0.76 + r * 0.075).toFixed(3)}q.025 .05 .05 0`; thin2(g, p); }
    c.restore();
    // the face
    fill(g, "M.24 -.77Q.31 -.85 .39 -.79L.5 -.73Q.53 -.7 .515 -.665L.47 -.645L.5 -.62Q.49 -.58 .43 -.575Q.32 -.56 .27 -.63Q.23 -.7 .24 -.77Z", coat);
    fill(g, "M.2 -.8Q.18 -.88 .24 -.89Q.29 -.87 .28 -.81Z", coat); fill(g, "M.48 -.745Q.535 -.72 .52 -.685Q.49 -.69 .48 -.745Z", P.black, 0.5);
    thin2(g, "M.515 -.665L.47 -.645L.4 -.65M.47 -.645L.495 -.62"); for (const [u, v] of [[0.42, -0.68], [0.44, -0.67], [0.445, -0.69]]) dot(c, u, v, 0.006, P.line);
    fill(g, "M.34 -.735Q.37 -.765 .405 -.735Q.37 -.715 .34 -.735Z", P.white, 0.7); dot(c, 0.377, -0.738, 0.011, P.black); c.strokeStyle = P.black; c.lineWidth = curLW(g) * 1.8; c.stroke(D("M.33 -.75Q.37 -.785 .415 -.75M.34 -.735L.3 -.725"));
  });
}
const thin2 = (g: G, d: string) => { g.c.strokeStyle = rgba(g.P.line, 0.65); g.c.lineWidth = curLW(g); g.c.stroke(D(d)); };

/** Anubis, the jackal, lying on his shrine with his head up. */
function jackalShrine(g: G, x: number, gy: number, S: number, dir: number) {
  strangeAs(g, undefined, () => {
    const w = g.w, P = g.P, c = g.c, base = 0.3;
    const coat = w > 0.45 ? mixHex(P.god, P.black, 0.45) : P.black;
    frame(g, x, gy, S, dir, () => {
      fill(g, "M-.48 0L.48 0L.46 -.24L-.46 -.24Z", P.black);
      fill(g, "M-.5 -.24L.5 -.24L.53 -.3L-.53 -.3Z", P.gold, 0.8);
      c.fillStyle = P.gold; c.fillRect(-0.46, -0.035, 0.92, 0.012); c.fillRect(-0.45, -0.215, 0.9, 0.012);
      // the shrine's side: the signs for stability and life, in turn
      for (let i = 0; i < 6; i++) sign(g, -0.36 + i * 0.144, -0.125, 0.13, i % 2 ? 10 : 9, P.gold, w > 0.5 && i % 2 === 1);
      c.translate(0, -base);
      tube(g, [[-0.44, -0.025], [-0.3, -0.015], [-0.1, -0.02]], 0.05, coat);
      fill(g, "M-.46 0Q-.5 -.15 -.38 -.2Q-.3 -.24 -.2 -.2L.12 -.19Q.2 -.21 .23 -.3L.25 -.42L.35 -.4Q.37 -.28 .33 -.18L.31 -.06L.5 -.05L.52 0Z", coat);
      c.strokeStyle = rgba(P.gold, 0.85); c.lineWidth = curLW(g) * 1.2; c.beginPath();
      c.moveTo(-0.33, -0.04); c.quadraticCurveTo(-0.25, -0.17, -0.15, -0.03); c.moveTo(0.3, -0.06); c.lineTo(0.5, -0.055); c.stroke();
      if (w > 0.6) { tube(g, [[0.16, -0.12], [0.3, -0.13], [0.47, -0.12]], 0.035, coat); tube(g, [[-0.05, -0.08], [0.08, -0.06], [0.2, -0.02]], 0.035, coat); }
      if (w > 0.45) {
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
      fill(g, "M.235 -.34L.345 -.34L.34 -.3L.232 -.3Z", P.gold, 0.6); tube(g, [[0.25, -0.31], [0.2, -0.24], [0.22, -0.16]], 0.022, P.red);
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

/** Sobek's crocodile on its shrine, the plumed disc on its head; up the pyramid the ridges along its back are lit. */
function croc(g: G, x: number, gy: number, S: number, dir: number) {
  const P = g.P, c = g.c, w = g.w, hide = mixHex(P.green, P.black, 0.25);
  frame(g, x, gy, S, dir, () => {
    // a river bank cut in steps of grey stone, the water running along the foot of it and reeds at the end
    const st = mixHex(P.grey, P.black, 0.3);
    fill(g, "M-.4 0L.68 0L.68 -.1L-.4 -.1Z", mixHex(P.blue, P.black, 0.35)); fill(g, "M-.34 -.1L.62 -.1L.62 -.2L-.34 -.2Z", st); fill(g, "M-.28 -.2L.56 -.2L.56 -.3L-.28 -.3Z", mixHex(st, P.white, 0.15));
    c.strokeStyle = TEAL; c.lineWidth = curLW(g) * 1.3; for (const y of [-0.07, -0.03]) { c.beginPath(); for (let i = 0; i <= 26; i++) c[i ? "lineTo" : "moveTo"](-0.38 + i * 0.04, y + (i % 2 ? -0.012 : 0.012)); c.stroke(); }
    c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g); c.stroke(D("M-.12 -.1l0 -.1M.14 -.1l0 -.1M.4 -.1l0 -.1M-.02 -.2l0 -.1M.28 -.2l0 -.1"));
    c.translate(0, -0.3);
    // the tail hangs down over the end of the shrine
    tube(g, [[-0.14, -0.05], [-0.33, -0.03], [-0.4, 0.06], [-0.38, 0.2], [-0.42, 0.26]], 0.05, hide);
    tube(g, [[-0.08, -0.04], [-0.15, -0.0]], 0.04, hide); tube(g, [[0.26, -0.04], [0.33, -0.0]], 0.04, hide);
    const body = "M-.2 -.02Q-.22 -.15 -.05 -.16L.32 -.16Q.38 -.21 .46 -.2L.68 -.16L.68 -.11L.46 -.09L.38 -.04Q.2 0 -.05 0Z";
    // the crown, set down on its head: ram's horns, a disc, two tall plumes
    c.save(); c.translate(0.05, 0.062);
    c.strokeStyle = P.ochre; c.lineWidth = 0.022; c.beginPath(); c.moveTo(0.3, -0.24); c.quadraticCurveTo(0.4, -0.21, 0.48, -0.25); c.stroke();
    fill(g, "M.33 -.29A.06 .06 0 1 1 .45 -.29A.06 .06 0 1 1 .33 -.29Z", P.red);
    fill(g, "M.34 -.34L.365 -.66L.39 -.34Z", P.white, 0.7); fill(g, "M.39 -.34L.415 -.66L.44 -.34Z", P.white, 0.7);
    fill(g, "M.44 -.26Q.47 -.31 .46 -.35Q.43 -.31 .435 -.26Z", P.gold, 0.5);
    c.restore();
    fill(g, body, hide);
    c.fillStyle = mixHex(hide, P.black, 0.35);
    const ridge = (q: C) => { for (let i = 0; i < 9; i++) { const xx = -0.14 + i * 0.05; q.beginPath(); q.moveTo(xx, -0.16); q.lineTo(xx + 0.02, -0.205); q.lineTo(xx + 0.04, -0.16); q.fill(); } };
    ridge(c);
    if (g.gl && w > 0.4) { g.gl.setTransform(c.getTransform()); g.gl.fillStyle = rgba(TEAL, 0.7); ridge(g.gl); }
    c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g); c.beginPath(); c.moveTo(0.46, -0.125); c.lineTo(0.66, -0.135); c.stroke();
    tube(g, [[0.16, -0.05], [0.22, -0.0]], 0.04, hide);
    eyesAt(g, [[0.45, -0.18], [0.52, -0.165], [0.58, -0.16], [0.39, -0.17], [0.63, -0.155], [0.35, -0.175]], nEyes(w), 0.9);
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
/** Someone seated who receives them: facing out, a table of offerings before them; a wife behind; a cat under the chair. */
function seated(who: Who, o: { wife?: boolean; cat?: "eat" | "back"; catW?: number } = {}) {
  const s0 = o.wife ? -0.5 : -0.17, s1 = 0.6;
  return piece(s1 - s0, (g, x, d) => {
    const dir = -d, S = BIG * 0.98, cx = x - dir * ((s0 + s1) / 2) * BIG;
    if (o.wife) F.lady(g, cx - dir * S * 0.34, GY, S, dir);
    enthroned(g, cx, dir, who, S, o.cat, o.catW);
  });
}

function enthroned(g: G, x: number, dir: number, who: Who, S = BIG, cat?: "eat" | "back", catW?: number) {
  if (cat === "back") F.blockSeat(g, x, GY, S, dir); else throne(g, x, GY, S, dir);
  person(g, x, GY - S * 0.06, S * 1.02, dir, { legs: "seat", arms: "staff", item: "sceptre", item2: "ankh", head: "king", ...who });
  // his cat: one bent over a fish under the chair, one at its feet having a stretch
  if (cat === "eat") catEat(g, x - dir * S * 0.06, GY, S * 0.3, dir, { w: catW, collar: 5, nose: true });
  else if (cat === "back") catStretch(g, x + dir * S * 0.27, GY, S * 0.33, dir, { w: catW, collar: 7, ear: true });
  if (cat === "back") F.worlds(g, x + dir * S * 0.5, GY, S, dir); else offeringTable(g, x + dir * S * 0.46, GY, S * 0.6);
}

/** Over each door, a picture of its own (muralcrests.ts): no door in the pyramid has another's. Down each jamb, a column
 *  of signs. (A door added to a floor gets more signs until a picture is painted for it, never somebody else's.) */
function doorRow(g: G, plan: HallPlan) {
  let k = 0;
  plan.doors.forEach((dx, j) => {
    const big = (plan.exam[j] ? 1.22 : 1) * (plan.door ?? DOOR_K), fw = 15 * big + 4.5, top = MURAL_H - 48 * big - 4.5;
    if (!plan.exam[j]) {
      const crest = CRESTS[plan.n]?.[k++];
      if (crest) crest(g, dx, (TOP + top) / 2 + 1, Math.min(plan.gap - 14, 76), dx < 0 ? 1 : -1);
      else for (let i = -2; i <= 2; i++) column(g, dx + i * 9, TOP + 3, top - 3, 7.5, 700 + plan.n * 61 + j * 11 + i);
    }
    else EXAM_CRESTS[plan.n]?.(g, dx, (TOP + top) / 2 + 1, Math.min(plan.gap - 14, 76, (top - TOP) * 1.7), 1);
    for (const s of [-1, 1]) column(g, dx + s * (fw + 5), Math.max(top + (plan.exam[j] && EXAM_CRESTS[plan.n] ? 11 : 4), TOP + 3), B1, 7.5, 900 + plan.n * 97 + j * 13 + (s > 0 ? 5 : 0));
  });
}


/** Metal-workers: a furnace, two men kneeling at it with their blowpipes. */
function smiths(g: G, x: number, gy: number, S: number) {
  const P = g.P, c = g.c;
  person(g, x - S * 0.42, gy, S * 0.92, 1, { legs: "kneel", arms: "hold", head: "bald", seed: 69 });
  F.treadler(g, x + S * 0.42, gy, S, -1);
  fill(g, new Path2D(`M${x - S * 0.14} ${gy}L${x - S * 0.1} ${gy - S * 0.22}L${x + S * 0.1} ${gy - S * 0.22}L${x + S * 0.14} ${gy}Z`), P.grey);
  fill(g, new Path2D(`M${x - S * 0.08} ${gy - S * 0.22}Q${x} ${gy - S * 0.38} ${x + S * 0.08} ${gy - S * 0.22}Z`), P.red, 0.8);
  c.fillStyle = P.yellow; c.beginPath(); c.moveTo(x - S * 0.04, gy - S * 0.26); c.quadraticCurveTo(x, gy - S * 0.46, x + S * 0.03, gy - S * 0.27); c.fill();
  glow(g, x, gy - S * 0.3, S * 0.18, 0.5, "#ffb060");
  tube(g, [[x - S * 0.3, gy - S * 0.62], [x - S * 0.05, gy - S * 0.28]], S * 0.012, P.ochre);
  // ingots stacked by the fire
  for (let i = 0; i < 3; i++) fill(g, new Path2D(`M${x - S * 0.07} ${gy - i * S * 0.03}L${x + S * 0.07} ${gy - i * S * 0.03}L${x + S * 0.05} ${gy - (i + 1) * S * 0.03}L${x - S * 0.05} ${gy - (i + 1) * S * 0.03}Z`), i % 2 ? P.gold : P.red, 0.7);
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
  person(g, x - S * 0.56, gy, S, 1, { arms: "haul", head: "wig", kilt: g.P.gold, seed: 79 });
  F.heaver(g, x + S * 0.6, gy, S, -1);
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
  F.riser(g, x - S * 0.42, gy, S, 1);
  F.prostrate(g, x + S * 0.52, gy, S, -1);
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
    const sx = x + dir * S * 0.93;
    person(g, sx, gy, S, -dir, { legs: "stand", arms: "hold", seed: 97 });
    const hx = sx - dir * S * 0.115, hy = gy - S * 0.45, e = hx - dir * S * 0.075;
    fill(g, new Path2D(`M${hx} ${hy - S * 0.02}L${hx} ${hy - S * 0.36}L${e} ${hy - S * 0.33}L${e} ${hy - S * 0.02}Z`), mixHex(P.grey, "#ffffff", 0.25), 1.2);
    c.fillStyle = P.line; c.beginPath();
    for (let i = 0; i < 9; i++) { const a = hy - S * (0.04 + i * 0.033); c.moveTo(e, a); c.lineTo(e - dir * S * 0.02, a - S * 0.016); c.lineTo(e, a - S * 0.033); }
    c.fill();
    fill(g, new Path2D(`M${hx + dir * S * 0.015} ${hy - S * 0.03}L${e - dir * S * 0.0} ${hy - S * 0.03}L${e} ${hy + S * 0.06}L${hx + dir * S * 0.015} ${hy + S * 0.06}Z`), P.ochre);
    // its fingers round the handle
    for (let i = 0; i < 3; i++) tube(g, [[hx + dir * S * 0.02, gy - S * (0.445 - i * 0.02)], [hx - dir * S * 0.05, gy - S * (0.44 - i * 0.02)]], S * 0.011, P.skin);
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
  const lo = o.kneel ? -0.72 : -0.82, hi = o.saw ? 1.06 : 0.7, S = BIG * 0.85;
  return piece(k, (g, x, d) => examination(g, x - d * ((lo + hi) / 2) * S, GY, S, d, o));
};

// ------------------------------------------------------------------------------------------------ the floors
/** What each floor's walls show: for each stretch of wall, the longest first, what stands on it from the doors outward.
 *  Nobody here is painted twice in the pyramid, on any floor, and nothing is filled in with stock figures: a new
 *  stretch of wall wants a new painting. */
const one = (k: number, f: (g: G, x: number, gy: number, S: number, d: number) => void, s = 1) => piece(k, (g, x, d) => f(g, x, GY, BIG * s, d));
const PROGRAMS: (() => Piece[][])[] = [
  // 0, the Causeway: the building of the place. The overseer and his hound; at home a lady plays with her cat; a palm; a
  // man carries bricks.
  () => [[
    piece(0.5, (g, x, d) => person(g, x, GY, BIG, -d, { legs: "stand", arms: "staff", item: "staff", seed: 2 })),
    piece(0.4, (g, x, d) => hound(g, x - d * BIG * 0.02, GY, BIG * 0.44, -d)),
    piece(1.1, (g, x, d) => catString(g, x - d * BIG * 0.42, GY, BIG * 0.96, d)),
  ], [one(0.5, F.yoke, 0.86)], [one(0.42, F.palm, 0.9)]],
  // 1, the Antechamber: the offering. The owner of the tomb at his table, his wife behind him and his cat under his chair;
  // a lion with the man who had the bread, and behind
  // it a woman with a lotus, who keeps her place; his fan-bearer; a priest who pours the water.
  () => [[
    seated({ head: "wig", arms: "offer", item: "none", item2: "none" }, { wife: true, cat: "eat" }),
    one(0.86, F.lionLunch, 0.9),
    piece(0.56, (g, x, d) => person(g, x, GY, BIG, d, { seed: 307, arms: "offer", item: "lotus", item2: "jar", female: true })),
  ], [one(0.5, F.fanBearer)], [one(0.5, F.libation, 0.88)]],
  // 2, the Hall of Bronze Mirrors: Horus spears the serpent; the smiths at their furnace; a lamp; a lady at her mirror.
  () => [[one(0.66, F.horusSpear), piece(1.3, (g, x) => smiths(g, x, GY, BIG)), col(22)], [one(0.5, F.kohl, 0.86)], [one(0.36, F.lampstand)]],
  // 3, the Nile Galleries: in the marsh in a skiff of reeds; a blue hippopotamus; an angler and the cat that has his fish; the catch hung to dry.
  () => [[piece(1.58, (g, x, d) => F.skiff(g, x, GY, BIG, -d, 1.55 * BIG)), piece(0.52, (g, x, d) => hippo(g, x, GY, BIG * 0.54, -d))], [piece(0.5, (g, x, d) => {
    F.angler(g, x - d * BIG * 0.084, GY, BIG * 0.86, d);
    // the fish hangs from the line, and the cat from the fish
    g.c.save(); g.c.translate(x + d * BIG * 0.08, GY - BIG * 0.4); g.c.rotate(Math.PI / 2); fish(g, 0, 0, BIG * 0.13, -1); g.c.restore();
    catReach(g, x + d * BIG * 0.205, GY, BIG * 0.42, -d, { collar: 3, ear: true });
  })], [one(0.42, F.dryingFish)]],
  // 4, the Barque of Ra: the sun's boat on its night journey, towed by jackals; two ladies kiss under the
  // stars, and a cat has a paw over its eyes.
  () => [[piece(1.9, (g, x, d) => F.sunTow(g, x, GY, BIG, d, 1.86 * BIG))], [piece(0.52, (g, x, d) => {
    F.kiss(g, x + d * BIG * 0.055, GY, BIG * 0.84, d);
    catHide(g, x - d * BIG * 0.19, GY, BIG * 0.27, -d, { collar: 6, ear: true });
  })]],
  // 5, the Crystal Sanctum: the harper and the lady who has to listen; a porter under a crystal as long as he is.
  () => [[one(1.0, F.harper)], [one(0.6, F.porter, 0.84)]],
  // 6, the Hall of the Sleepers: Anubis over a body too long for its bier; a cat asleep on the body, its
  // long neck looped over its back, so that he cannot get on; a ba with one of their heads; a mummy stood up before its tomb.
  () => [[
    piece(1.62, (g, x, d) => { embalming(g, x, GY, BIG, -d); catSleep(g, x + d * BIG * 0.3, GY - BIG * 0.43, BIG * 0.5, -d, { collar: 4, ear: true }); }),
    col(61),
  ], [piece(0.5, (g, x, d) => ba(g, x, GY, BIG * 0.82, -d))], [one(0.5, F.upright, 0.88)]],
  // 7, the Shadow Engine: beings turn a wheel, one with its hands, one with its back; a long-necked cat stalks a bird; a
  // stoker feeds a shrine that is a machine.
  () => [[
    piece(1.62, (g, x) => wheelTurners(g, x, GY, BIG)),
    piece(0.72, (g, x, d) => { catWalk(g, x + d * BIG * 0.08, GY, BIG * 0.55, -d, { crouch: 1, collar: 9, nose: true, tilt: 0.12 }); bird(g, x - d * BIG * 0.3, GY - BIG * 0.05, BIG * 0.06, d, 0.3); }),
  ], [piece(0.92, (g, x, d) => { engine(g, x + d * BIG * 0.27, GY, BIG * 0.95); F.stoker(g, x - d * BIG * 0.16, GY, BIG * 0.88, d); })]],
  // 8, the Benben Stair: beings adore the benben; one of them would like to stroke a cat, which will not have it; the
  // tube they look home through.
  () => [[piece(1.44, (g, x) => benbenAdored(g, x - BIG * 0.03, GY, BIG * 0.94))],
    [piece(0.92, (g, x, d) => { catSnub(g, x - d * BIG * 0.06, GY, BIG * 0.74, d); F.sightTube(g, x - d * BIG * 0.31, GY, BIG * 0.7, d); })]],
  // 9, the Apex: the builders themselves: one enthroned, with its cat; one with the plan of the place; one setting the
  // last stone; and across the door, the examination, with a saw waiting, and a cat with no face walking by.
  () => [[
    seated({ head: "king", item: "orb", item2: "ankh" }, { cat: "back", catW: 0.62 }),
    one(0.66, F.planReader),
    one(0.6, F.capstoneSetter),
  ], [
    exam(1.52, { kneel: true, saw: true }),
    piece(0.6, (g, x, d) => catWalk(g, x + d * BIG * 0.04, GY, BIG * 0.6, -d, { collar: 10, bands: true, ear: true })),
  ]],
];

/** Lay a floor's scenes into its stretches of wall, evenly spaced; what has no room is left out. */
function layout(g: G, plan: HallPlan, panels: Panel[], clipTo: (a: number, b: number, f: () => void) => void) {
  const walls = PROGRAMS[plan.n]?.() ?? [];
  [...panels].sort((a, b) => b.len - a.len).forEach((p, i) => {
    let used = 0;
    const took = (walls[i] ?? [col(700 + i), col(710 + i)]).filter((q) => used + q.w <= p.len && ((used += q.w), true));
    const gap = (p.len - used) / (took.length + 1);
    clipTo(Math.min(p.a, p.b), Math.max(p.a, p.b), () => { let d = gap; for (const q of took) { q.draw(g, p.a + p.out * (d + q.w / 2), p.d); d += q.w + gap; } });
  });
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
  const g: G = { c: bc, gl: gc, w, P: paints(w, plan.wall), lw: Math.max(0.55 / u, 0.32), R: rng(plan.n * 977 + 1), u, skip: [], mid: W };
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
  const panels: Panel[] = [], inward = Math.abs(plan.stair) + HALL_H > plan.half;
  const add = (a: number, b: number, out: number) => { const len = (b - a) * out; if (len > 22) panels.push({ a, b, d: -out, out, len }); };
  for (const [inner, outer, out] of [[L[1], L[0], -1], [Rr[0], Rr[1], 1]] as const) {
    if ((outer - inner) * out < 22) continue;
    if (plan.stair === 0 || Math.sign(plan.stair) !== out) { add(inner, outer, out); continue; }
    // (a stair that climbs inward hides the wall from its foot on, and a sloped end picture has the rest)
    if (inward) { add(inner, plan.stair + out * 2, out); continue; }
    add(inner, plan.stair + out * 16, out);
    add(plan.stair + out * (HALL_H + 3), outer, out);
  }
  const clipTo = (a: number, b: number, f: () => void) => {
    bc.save(); bc.beginPath(); bc.rect(a, TOP, b - a, GY - TOP + 1); bc.clip();
    if (gc) { gc.save(); gc.beginPath(); gc.rect(a, TOP, b - a, GY - TOP + 1); gc.clip(); }
    f();
    bc.restore(); if (gc) gc.restore();
  };
  layout(g, plan, panels, clipTo);
  if (plan.stair !== 0 && !inward) {
    // over the stair, where the wall still shows above its steps: something with its wings spread, a different one on
    // each floor and none of them over a door
    const out = Math.sign(plan.stair), sx = plan.stair, t = MURAL_H - TOP - 10;
    bc.save(); bc.beginPath(); bc.moveTo(sx + out * 2, TOP); bc.lineTo(sx + out * t, TOP); bc.lineTo(sx + out * 2, TOP + t); bc.closePath(); bc.clip();
    if (gc) { gc.save(); gc.beginPath(); gc.moveTo(sx + out * 2, TOP); gc.lineTo(sx + out * t, TOP); gc.lineTo(sx + out * 2, TOP + t); gc.closePath(); gc.clip(); }
    OVER_STAIR[plan.n]?.(g, sx + out * 38, TOP + 20, 58, out);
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
  (g, H) => lionStride(g, -8 - H * 0.55 * 0.53, 0, H * 0.55, 1),
  (g, H) => jackalShrine(g, -8 - H * 0.56 * 0.51, 0, H * 0.56, 1),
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
