// The pictures over the doors of the map (mural.ts), and the one over each stair. Every door in the pyramid has its
// own, found nowhere else on the walls: a crest may share a creature with another, never a drawing. Each floor's suit
// its hall: the building of the place, the offering, bronze and mirrors, the river, the night sky, crystals, the
// sleepers, the engine, the stars.
//
// A crest is drawn in its own frame, one unit wide: x from -0.48 to 0.48, y from -0.28 to 0.27, facing +x (the map
// turns it to face the middle of the hall).
import { TEAL, mixHex, rgba } from "./theme";
import { D, G, TAU, beastEye, curLW, dot, fill, frame, glow, tube } from "./muralkit";
import { sign } from "./muralsigns";

export type Crest = (g: G, x: number, y: number, span: number, dir: number) => void;
type Draw = (g: G) => void;
const at = (f: Draw): Crest => (g, x, y, s, d) => frame(g, x, y, s, d, () => f(g));

// ------------------------------------------------------------------------------------------------ small tools
/** A line of colour with the painter's line round it. */
function band(g: G, d: string | Path2D, wid: number, col: string) {
  const c = g.c, p = typeof d === "string" ? D(d) : d;
  c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = g.P.line; c.lineWidth = wid + curLW(g) * 2; c.stroke(p);
  c.strokeStyle = col; c.lineWidth = wid; c.stroke(p);
}
/** A thin line of the brush. */
function thin(g: G, d: string | Path2D, k = 1, col?: string) {
  const c = g.c; c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = col ?? rgba(g.P.line, 0.75); c.lineWidth = curLW(g) * k; c.stroke(typeof d === "string" ? D(d) : d);
}
const ring = (x: number, y: number, r: number, r2 = r) => { const p = new Path2D(); p.ellipse(x, y, r, r2, 0, 0, TAU); return p; };
const circ = (g: G, x: number, y: number, r: number, col: string, k = 1) => fill(g, ring(x, y, r), col, k);
/** Paint inside a shape, then draw its outline again. */
function within(g: G, d: string | Path2D, f: () => void, k = 1) {
  const c = g.c, p = typeof d === "string" ? D(d) : d;
  c.save(); c.clip(p); f(); c.restore();
  if (k) { c.strokeStyle = g.P.line; c.lineWidth = curLW(g) * k; c.stroke(p); }
}
const bar = (g: G, x: number, y: number, w: number, h: number, col: string) => { g.c.fillStyle = col; g.c.fillRect(x, y, w, h); };
/** Both sides of the middle, the second mirrored. */
function both(g: G, f: (s: number) => void) { for (const s of [-1, 1]) { g.c.save(); g.c.scale(s, 1); f(s); g.c.restore(); } }
/** The same thing turned and moved. */
function put(g: G, x: number, y: number, a: number, f: () => void, k = 1) { g.c.save(); g.c.translate(x, y); g.c.rotate(a); g.c.scale(k, k); f(); g.c.restore(); }
/** A spark that is only there once the floor has begun to light up. */
function lit(g: G, x: number, y: number, r: number, a = 1) { dot(g.c, x, y, r, mixHex(TEAL, "#ffffff", 0.35)); glow(g, x, y, r * 4, a); }
/** The edge of a shape, lit. */
function edge(g: G, d: string | Path2D, a = 0.5, k = 1.5) {
  if (!g.gl || g.w < 0.3) return;
  const q = g.gl; q.setTransform(g.c.getTransform()); q.strokeStyle = rgba(TEAL, a); q.lineWidth = curLW(g) * k; q.lineJoin = "round"; q.stroke(typeof d === "string" ? D(d) : d);
}
/** A shape filled with light. */
function shine(g: G, d: string | Path2D, a = 0.6) {
  if (!g.gl) return;
  const q = g.gl; q.setTransform(g.c.getTransform()); q.fillStyle = rgba(TEAL, a); q.fill(typeof d === "string" ? D(d) : d);
}
function star(g: G, x: number, y: number, r: number, col: string, n = 5, k = 0) {
  const p = new Path2D(); for (let i = 0; i < n * 2; i++) { const q = i % 2 ? r * 0.4 : r, a = (i / (n * 2)) * TAU - Math.PI / 2; p.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } p.closePath();
  fill(g, p, col, k);
}
/** Separate feathers fanned from a point: from angle a0 to a1 (0 to the right, down is positive), roots at r0, tips
 *  at the lengths `r` gives, `wd` wide. */
function fan(g: G, x: number, y: number, a0: number, a1: number, n: number, r0: number, r: (t: number) => number, wd: number, cols: string[]) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0, L = r(t);
    put(g, x, y, a0 + (a1 - a0) * t, () => fill(g, new Path2D(`M${r0} ${-wd * 0.35}L${L - wd * 0.6} ${-wd * 0.5}Q${L + wd * 0.3} 0 ${L - wd * 0.6} ${wd * 0.5}L${r0} ${wd * 0.35}Z`), cols[i % cols.length], 0.7));
  }
}
/** A crystal: six sides, its point up, one face in shade; lit from inside once the floor is. */
function crystal(g: G, x: number, y: number, h: number, wd: number, a = 0, col?: string) {
  put(g, x, y, a, () => {
    const p = `M${-wd / 2} 0L${-wd / 2} ${-h * 0.72}L${wd * 0.05} ${-h}L${wd / 2} ${-h * 0.68}L${wd / 2} 0Z`, base = col ?? mixHex(g.P.white, TEAL, 0.35);
    fill(g, p, base);
    g.c.fillStyle = mixHex(base, "#1c5a66", 0.45); g.c.fill(D(`M${wd * 0.05} ${-h * 0.64}L${wd / 2} ${-h * 0.68}L${wd / 2} 0L${wd * 0.05} 0Z`));
    thin(g, `M${wd * 0.05} 0L${wd * 0.05} ${-h * 0.64}L${wd * 0.05} ${-h}M${-wd / 2} ${-h * 0.72}L${wd * 0.05} ${-h * 0.64}L${wd / 2} ${-h * 0.68}`, 0.7);
    shine(g, p, 0.3);
  });
}
/** Water, as it is written: zigzags. */
function ripple(g: G, x0: number, x1: number, y: number, col: string, wid = 0.014, st = 0.028, amp = 0.012) {
  let s = ""; for (let i = 0, x = x0; x <= x1 + 1e-6; x += st, i++) s += `${i ? "L" : "M"}${x.toFixed(3)} ${(y + (i % 2 ? -amp : amp)).toFixed(3)}`;
  const c = g.c; c.lineJoin = "miter"; c.lineCap = "butt"; c.strokeStyle = col; c.lineWidth = wid; c.stroke(D(s));
}

// ------------------------------------------------------------------------------------------------ wings that stayed
/** The winged sun over a door: only over the first of them all. */
const wingedSun: Draw = (g) => {
  const P = g.P;
  both(g, () => {
    for (let r = 2; r >= 0; r--) {
      const L = 0.48 - r * 0.09, y = -0.035 + r * 0.045;
      const p = `M.05 ${y}Q.25 ${y - 0.045} ${L} ${y - 0.05}L${L - 0.02} ${y + 0.02}Q.25 ${y + 0.02} .05 ${y + 0.05}Z`;
      fill(g, p, [P.blue, P.green, P.red][r], 0);
      within(g, p, () => { for (let i = 0; i < 14; i++) thin(g, `M${0.06 + i * 0.032} ${y - 0.08}L${0.075 + i * 0.034} ${y + 0.08}`, 0.6); });
    }
    band(g, "M.075 .08Q.13 .07 .105 .02Q.08 -.02 .12 -.05", 0.02, P.gold);
    dot(g.c, 0.125, -0.052, 0.014, P.gold);
  });
  circ(g, 0, -0.01, 0.085, P.red);
  circ(g, 0, -0.01, 0.06, mixHex(P.red, P.gold, 0.35), 0.5);
};

/** Nekhbet the vulture, wings spread and bowed, a ring of eternity in each foot. */
const vulture: Draw = (g) => {
  const P = g.P, c = g.c;
  both(g, () => {
    const p = "M.05 -.05Q.2 -.16 .36 -.1Q.47 -.04 .5 .13L.44 .12Q.3 .03 .05 .08Z";
    fill(g, p, P.blue, 0);
    within(g, p, () => {
      for (let i = 0; i < 14; i++) { const t = i / 13, xx = 0.07 + 0.43 * t; thin(g, `M${xx} -.25L${xx + 0.05 * t} .2`, 0.8); }
      c.strokeStyle = P.red; c.lineWidth = 0.03; c.stroke(D("M.05 0Q.3 -.08 .46 .06"));
      c.strokeStyle = P.green; c.lineWidth = 0.05; c.stroke(D("M.05 .06Q.3 0 .48 .13"));
    });
    band(g, ring(0.04, 0.24, 0.024), 0.008, P.gold); band(g, "M.014 .267L.066 .267", 0.008, P.gold);
  });
  fill(g, "M-.05 .06L-.07 .2L.07 .2L.05 .06Z", P.white);
  fill(g, ring(0, -0.02, 0.045, 0.085), P.white);
  fill(g, "M-.03 -.07Q-.05 -.16 .0 -.19Q.05 -.21 .08 -.17L.11 -.15L.1 -.12L.07 -.13Q.05 -.11 .04 -.07Z", mixHex(P.white, P.red, 0.2));
  fill(g, "M.08 -.17L.115 -.15L.105 -.115L.09 -.13Z", P.black, 0.4);
  beastEye(g, 0.045, -0.165, 0.6, false);
};

// ================================================================================================ FLOOR 1, the Causeway
const pyramids: Draw = (g) => {
  const P = g.P;
  circ(g, -0.2, -0.19, 0.065, P.red);
  for (const [x, y, w, col] of [[0.31, 0.02, 0.17, P.ochre], [-0.29, -0.0, 0.18, P.yellow], [0.03, -0.24, 0.3, P.gold]] as const) {
    const p = new Path2D(`M${x - w} .24L${x} ${y}L${x + w} .24Z`);
    fill(g, p, col, 0);
    within(g, p, () => {
      g.c.fillStyle = mixHex(col, P.line, 0.38); g.c.fill(new Path2D(`M${x} ${y}L${x + w * 0.3} .24L${x + w} .24Z`));
      for (let yy = y + 0.05; yy < 0.24; yy += 0.05) thin(g, `M${x - w} ${yy}L${x + w} ${yy}`, 0.7);
    });
  }
  bar(g, -0.48, 0.24, 0.96, 0.02, P.green);
};
const wepwawet: Draw = (g) => {
  // the jackal who opens the ways, on foot, on his standard, a cobra going before him
  const P = g.P;
  band(g, "M0 .2L0 .27", 0.02, P.ochre);
  fill(g, "M-.36 .14L.36 .14Q.42 .14 .42 .1Q.42 .2 .34 .2L-.36 .2Z", P.gold);
  for (let i = 0; i < 11; i++) bar(g, -0.33 + i * 0.06, 0.155, 0.03, 0.03, i % 2 ? P.red : P.blue);
  tube(g, [[-0.2, -0.06], [-0.27, 0.02], [-0.29, 0.12]], 0.024, P.black);
  for (const [a, b] of [[-0.16, -0.21], [-0.12, -0.08], [0.07, 0.03], [0.1, 0.15]]) tube(g, [[a, 0], [(a + b) / 2 - 0.012, 0.07], [b, 0.13], [b + 0.03, 0.13]], 0.022, P.black);
  fill(g, "M-.21 -.08Q-.12 -.12 .06 -.1L.12 -.16L.13 -.27L.165 -.19L.19 -.27L.205 -.18L.31 -.14L.31 -.115L.2 -.1L.15 0Q.1 .035 .02 .015Q-.1 0 -.18 .035Q-.23 0 -.21 -.08Z", P.black);
  thin(g, "M.1 -.14L.17 -.06", 2.4, P.red); dot(g.c, 0.195, -0.155, 0.009, P.gold);
  band(g, "M.33 .13Q.4 .12 .37 .06Q.33 .0 .37 -.04", 0.022, P.green);
  fill(g, "M.345 .05Q.33 -.01 .37 -.05Q.41 -.01 .395 .05Z", P.green, 0.8); dot(g.c, 0.385, -0.045, 0.014, P.green);
};
const apis: Draw = (g) => {
  // the bull who walks round the wall, the sun between his horns
  const P = g.P;
  const hide = P.black, leg = (a: number, b: number, col: string) => tube(g, [[a, 0.05], [(a + b) / 2 + 0.01, 0.15], [b, 0.245]], 0.034, col);
  leg(-0.2, -0.17, mixHex(hide, P.grey, 0.35)); leg(0.12, 0.08, mixHex(hide, P.grey, 0.35));
  band(g, "M-.27 -.06Q-.34 .04 -.31 .2", 0.014, hide); fill(g, "M-.325 .17L-.295 .17L-.29 .25L-.33 .25Z", hide, 0.6);
  const p = "M-.28 -.08Q-.1 -.12 .1 -.13Q.16 -.2 .22 -.2L.27 -.2Q.32 -.19 .38 -.1L.38 -.06Q.33 -.04 .28 -.06Q.24 .05 .16 .09Q0 .12 -.16 .08Q-.28 .08 -.28 -.08Z";
  fill(g, p, hide);
  within(g, p, () => { g.c.fillStyle = P.white; g.c.fill(D("M-.1 -.15Q.0 -.1 -.04 0Q-.12 .05 -.15 -.04ZM.02 .02Q.1 -.01 .12 .12L.0 .12Z")); g.c.fillStyle = P.red; g.c.fillRect(0.05, -0.2, 0.05, 0.16); g.c.fillStyle = P.gold; g.c.fillRect(0.1, -0.2, 0.012, 0.18); });
  leg(-0.22, -0.26, hide); leg(0.15, 0.2, hide);
  fill(g, "M.21 -.19L.15 -.18L.2 -.155Z", hide, 0.8);
  circ(g, 0.27, -0.245, 0.042, P.red);
  band(g, "M.24 -.2Q.18 -.25 .22 -.3M.28 -.2Q.36 -.24 .33 -.3", 0.016, P.white);
  beastEye(g, 0.29, -0.135, 0.8, false);
};
const tools: Draw = (g) => {
  // what built the place: the levelling frame with its plumb line, a mallet, a chisel, and the cubit rod under them
  const P = g.P;
  band(g, "M-.2 .14L0 -.23L.2 .14", 0.034, P.ochre); band(g, "M-.13 .03L.13 .03", 0.026, P.ochre);
  thin(g, "M0 -.2L0 .08", 1.4, P.white); fill(g, "M-.022 .08L.022 .08L0 .135Z", P.red);
  circ(g, 0, -0.235, 0.022, P.gold);
  put(g, -0.33, 0.02, -0.3, () => { fill(g, "M-.014 -.02L.014 -.02L.014 .15L-.014 .15Z", P.ochre); fill(g, "M-.05 -.18Q0 -.22 .05 -.18L.036 -.0L-.036 -.0Z", mixHex(P.ochre, P.red, 0.4)); thin(g, "M-.045 -.12L.045 -.12"); });
  put(g, 0.33, 0.0, 0.3, () => { fill(g, "M-.022 -.18L.022 -.18L.026 -.03L-.026 -.03Z", P.ochre); fill(g, "M-.016 -.03L.016 -.03L.034 .15L-.034 .15Z", mixHex(P.grey, P.green, 0.35)); });
  fill(g, "M-.44 .2L.44 .2L.44 .25L-.44 .25Z", P.white);
  for (let i = 0; i < 14; i++) if (i % 2) bar(g, -0.44 + i * 0.063, 0.2, 0.063, 0.05, [P.blue, P.red, P.green][i % 3]);
};
const hare: Draw = (g) => {
  // the desert hare, up on its forelegs, the flowers of the wadi round it
  const P = g.P, fur = mixHex(P.ochre, P.red, 0.25);
  for (const [x, h, col] of [[-0.4, 0.2, P.red], [-0.32, 0.3, P.blue], [0.34, 0.28, P.red], [0.42, 0.18, P.blue]] as const) {
    band(g, `M${x} .25Q${x + 0.02} ${0.25 - h * 0.6} ${x} ${0.25 - h}`, 0.01, P.green);
    fill(g, `M${x} .23Q${x + 0.05} .2 ${x + 0.06} .14Q${x + 0.01} .16 ${x} .23Z`, P.green, 0.6);
    fan(g, x, 0.25 - h, -2.5, -0.64, 5, 0.005, () => 0.05, 0.022, [col]);
  }
  fill(g, "M-.03 -.12Q-.1 -.24 -.07 -.29Q-.03 -.3 .02 -.13Z", mixHex(fur, P.black, 0.3)); 
  fill(g, "M.03 -.13Q.02 -.27 .06 -.3Q.1 -.28 .075 -.12Z", fur); thin(g, "M.055 -.16L.06 -.26", 2.2, P.red);
  tube(g, [[0.02, 0.06], [0.05, 0.16], [0.04, 0.24], [0.08, 0.24]], 0.024, mixHex(fur, P.black, 0.3));
  fill(g, "M-.22 .25Q-.27 .06 -.12 .0Q-.04 -.03 0 -.08Q0 -.15 .08 -.15Q.17 -.13 .19 -.07Q.17 -.03 .1 -.03Q.08 .08 .02 .13L-.02 .25Z", fur);
  fill(g, "M-.2 .25Q-.22 .1 -.1 .11Q0 .13 -.02 .21L.06 .22L.06 .25Z", fur); circ(g, -0.235, 0.18, 0.026, P.white);
  tube(g, [[0.05, 0.05], [0.09, 0.15], [0.08, 0.24], [0.125, 0.24]], 0.024, fur);
  beastEye(g, 0.1, -0.095, 0.9, false); thin(g, "M.15 -.06L.23 -.08M.15 -.055L.23 -.045", 0.6);
};
const ibex: Draw = (g) => {
  // an ibex up on its hind legs at a thorn tree
  const P = g.P, coat = mixHex(P.ochre, P.white, 0.3);
  band(g, "M.27 .25Q.24 .1 .29 -.02L.22 -.12M.29 -.02L.37 -.12M.285 .03L.4 -.03", 0.022, mixHex(P.ochre, P.black, 0.35));
  for (const [x, y, r] of [[0.19, -0.15, 0.09], [0.36, -0.16, 0.1], [0.42, -0.05, 0.06]]) { fill(g, ring(x, y, r, r * 0.55), P.green); for (let i = -2; i < 3; i++) dot(g.c, x + i * r * 0.35, y + (i % 2 ? 0.015 : -0.015), 0.008, P.yellow); }
  tube(g, [[-0.19, 0.03], [-0.27, 0.12], [-0.21, 0.24], [-0.18, 0.24]], 0.026, mixHex(coat, P.black, 0.25));
  tube(g, [[0.0, -0.1], [0.1, -0.09], [0.14, -0.02]], 0.022, mixHex(coat, P.black, 0.25));
  fill(g, "M-.24 .05Q-.26 -.02 -.16 -.05Q-.08 -.12 -.03 -.2L.04 -.18Q.06 -.08 -.02 -.02Q-.08 .06 -.16 .09Q-.23 .1 -.24 .05Z", coat);
  tube(g, [[-0.17, 0.05], [-0.21, 0.13], [-0.14, 0.24], [-0.1, 0.24]], 0.03, coat);
  tube(g, [[0.01, -0.12], [0.12, -0.14], [0.17, -0.09]], 0.024, coat);
  fill(g, "M-.24 .04L-.3 .0L-.25 .0Z", coat, 0.7);
  fill(g, "M-.04 -.18Q-.03 -.25 .03 -.26L.12 -.22L.115 -.195L.05 -.18L.035 -.15Z", coat);
  band(g, "M.02 -.255Q-.04 -.3 -.13 -.25Q-.2 -.2 -.19 -.11", 0.022, mixHex(P.ochre, P.black, 0.5));
  for (const [x, y] of [[-0.06, -0.285], [-0.12, -0.255], [-0.165, -0.21], [-0.19, -0.16]]) dot(g.c, x, y, 0.011, P.line);
  fill(g, "M.06 -.18L.05 -.12L.08 -.17Z", P.white, 0.6); beastEye(g, 0.05, -0.225, 0.7, false);
};
const donkey: Draw = (g) => {
  // a donkey under two panniers of grain, on the road in
  const P = g.P, coat = mixHex(P.grey, P.white, 0.25), far = mixHex(coat, P.black, 0.3);
  bar(g, -0.46, 0.245, 0.92, 0.014, P.ochre);
  for (const [a, b] of [[-0.15, -0.11], [0.13, 0.09]]) tube(g, [[a, 0.05], [a + 0.005, 0.15], [b, 0.24]], 0.026, far);
  band(g, "M-.23 -.04Q-.31 .02 -.3 .12", 0.014, coat); fill(g, "M-.315 .1L-.285 .1L-.29 .19L-.32 .18Z", P.black, 0.6);
  fill(g, "M-.24 -.03Q-.22 -.08 -.1 -.07L.12 -.07L.2 -.19Q.26 -.23 .3 -.2L.39 -.11Q.41 -.07 .36 -.07L.27 -.1L.22 .0Q.18 .07 .08 .07L-.12 .07Q-.24 .09 -.24 -.03Z", coat);
  for (const [a, b] of [[-0.19, -0.23], [0.16, 0.2]]) tube(g, [[a, 0.05], [a - 0.005, 0.15], [b, 0.24]], 0.028, coat);
  fill(g, "M.2 -.18L.13 -.29L.17 -.29L.235 -.21Z", far, 0.8); fill(g, "M.235 -.2L.21 -.31L.25 -.3L.275 -.21Z", coat, 0.8);
  thin(g, "M.19 -.17Q.13 -.12 .1 -.07", 3, P.black); beastEye(g, 0.3, -0.15, 0.8, false); dot(g.c, 0.375, -0.085, 0.007, P.black);
  fill(g, "M-.18 -.16Q-.04 -.22 .1 -.16L.13 -.06L.09 .05L-.16 .05L-.2 -.06Z", P.yellow);
  within(g, "M-.18 -.16Q-.04 -.22 .1 -.16L.13 -.06L.09 .05L-.16 .05L-.2 -.06Z", () => { for (let i = -6; i < 8; i++) thin(g, `M${i * 0.05} -.25L${i * 0.05 + 0.2} .1M${i * 0.05 + 0.15} -.25L${i * 0.05 - 0.05} .1`, 0.7, rgba(P.red, 0.8)); bar(g, -0.25, -0.085, 0.5, 0.03, P.red); });
};
const ostrich: Draw = (g) => {
  // an ostrich dancing to the risen sun, both wings up
  const P = g.P;
  circ(g, 0.33, -0.17, 0.075, P.red); for (let i = 0; i < 7; i++) { const a = 1.5 + i * 0.42; thin(g, `M${0.33 + Math.cos(a) * 0.09} ${-0.17 + Math.sin(a) * 0.09}L${0.33 + Math.cos(a) * 0.125} ${-0.17 + Math.sin(a) * 0.125}`, 1.6, P.red); }
  tube(g, [[-0.08, 0.06], [-0.02, 0.14], [-0.09, 0.24], [-0.04, 0.245]], 0.02, mixHex(P.red, P.white, 0.45));
  tube(g, [[-0.02, 0.06], [0.1, 0.09], [0.07, 0.2], [0.115, 0.205]], 0.02, mixHex(P.red, P.white, 0.45));
  fan(g, -0.17, 0.02, 2.5, 3.9, 5, 0.02, (t) => 0.15 - 0.03 * t, 0.045, [P.white]);
  fan(g, -0.03, -0.03, -2.5, -1.75, 6, 0.0, (t) => 0.23 - 0.04 * t, 0.045, [P.black, mixHex(P.black, P.grey, 0.4)]);
  fill(g, "M-.19 .0Q-.14 -.07 0 -.06Q.09 -.05 .08 .02Q.05 .1 -.06 .1Q-.17 .09 -.19 .0Z", P.black);
  fan(g, 0.0, -0.01, -2.1, -1.2, 5, 0.0, (t) => 0.17 + 0.03 * t, 0.045, [P.white, P.black]);
  band(g, "M.06 -.01Q.17 -.04 .13 -.14Q.1 -.2 .14 -.235", 0.02, mixHex(P.red, P.white, 0.45));
  fill(g, "M.12 -.25Q.15 -.275 .175 -.25L.225 -.235L.17 -.22Q.13 -.215 .12 -.25Z", mixHex(P.red, P.white, 0.45)); dot(g.c, 0.155, -0.245, 0.009, P.black);
};

const sandals: Draw = (g) => {
  // a pair of sandals with curled toes left on somebody's doorstep, and a gecko on the wall above waiting for the flies
  const P = g.P, reed = mixHex(P.gold, P.white, 0.3), hide = mixHex(P.green, P.yellow, 0.18);
  fill(g, "M-.4 .15L.4 .15L.4 .2L-.4 .2Z", P.white); fill(g, "M-.46 .2L.46 .2L.46 .26L-.46 .26Z", mixHex(P.ochre, P.white, 0.25));
  thin(g, "M-.14 .15L-.14 .2M.17 .15L.17 .2M-.3 .2L-.3 .26M.02 .2L.02 .26M.31 .2L.31 .26", 0.7);
  const shoe = (sole: string) => {
    fill(g, "M-.17 .0Q-.02 .025 .1 .0Q.19 -.02 .2 -.09Q.2 -.145 .155 -.14Q.125 -.13 .14 -.105Q.155 -.115 .165 -.095Q.165 -.055 .1 -.04Q-.02 -.02 -.17 -.035Q-.195 -.015 -.17 .0Z", sole);
    thin(g, "M-.16 -.018Q-.02 .003 .1 -.02Q.165 -.035 .182 -.085", 0.6);
    band(g, "M-.165 -.04Q-.185 -.09 -.14 -.098Q-.09 -.1 -.045 -.112", 0.022, P.red);
    band(g, "M-.085 -.035Q-.08 -.08 -.045 -.112Q.045 -.105 .095 -.048", 0.026, P.red);
    circ(g, -0.045, -0.112, 0.021, P.blue, 0.8);
  };
  put(g, -0.2, 0.147, 0, () => shoe(mixHex(reed, P.black, 0.14)), 1.02); put(g, 0.2, 0.147, 0, () => shoe(reed), 1.02);
  put(g, 0.03, -0.15, -0.3, () => {
    band(g, "M-.1 0Q-.2 .02 -.24 -.04Q-.26 -.1 -.21 -.11Q-.175 -.105 -.185 -.075", 0.024, hide);
    for (const s of [-1, 1]) {
      band(g, `M.075 ${s * 0.02}L.1 ${s * 0.07}L.15 ${s * 0.082}M-.07 ${s * 0.02}L-.1 ${s * 0.07}L-.055 ${s * 0.095}`, 0.016, hide);
      for (const [x, y] of [[0.155, 0.082], [-0.05, 0.098]]) for (const [a, b] of [[0.018, -0.012], [0.022, 0.006], [0.008, 0.02]]) dot(g.c, x + a, s * (y + b), 0.0085, hide);
    }
    fill(g, "M-.12 0Q-.1 -.036 -.02 -.042Q.06 -.045 .1 -.026Q.13 -.05 .17 -.042Q.215 -.025 .22 0Q.215 .025 .17 .042Q.13 .05 .1 .026Q.06 .045 -.02 .042Q-.1 .036 -.12 0Z", hide);
    for (let i = 0; i < 5; i++) dot(g.c, -0.075 + i * 0.036, i % 2 ? 0.013 : -0.013, 0.0085, P.yellow);
    for (const s of [-1, 1]) { circ(g, 0.165, s * 0.033, 0.014, P.white, 0.6); dot(g.c, 0.168, s * 0.034, 0.007, P.black); }
  });
};

// ================================================================================================ FLOOR 2, the Antechamber
const khepriHill: Draw = (g) => {
  // Khepri seen from the side, pushing the sun up a hill of sand backward, as the beetle does
  const P = g.P, shell = mixHex(P.blue, P.black, 0.4);
  fill(g, "M-.48 .26Q-.1 .24 .12 .08Q.24 .0 .32 .0Q.42 .02 .48 .12L.48 .26Z", P.yellow); for (let i = 0; i < 9; i++) dot(g.c, -0.2 + i * 0.075, 0.23 - (i % 3) * 0.03, 0.006, P.red);
  circ(g, 0.17, -0.12, 0.145, P.red); circ(g, 0.17, -0.12, 0.105, mixHex(P.red, P.gold, 0.4), 0.6);
  put(g, -0.12, 0.09, -0.62, () => {
    for (const [a, b, d] of [[-0.09, -0.15, 0.1], [0.0, -0.02, 0.11], [0.08, 0.12, 0.09]]) tube(g, [[a, 0.03], [(a + b) / 2 - 0.03, 0.07], [b, d]], 0.014, shell);
    tube(g, [[-0.05, -0.05], [0.03, -0.14], [0.14, -0.13]], 0.014, shell); tube(g, [[0.03, -0.05], [0.09, -0.08], [0.16, -0.05]], 0.014, shell);
    fill(g, "M-.16 .04Q-.18 -.09 -.02 -.1Q.09 -.1 .09 .04Z", shell); fill(g, "M.08 .04L.08 -.06Q.14 -.06 .15 .0L.15 .04Z", mixHex(shell, P.black, 0.3)); fill(g, "M.15 .035L.15 -.03L.2 -.02L.185 .01L.2 .035Z", shell, 0.8);
    thin(g, "M-.15 -.01Q-.05 -.04 .08 -.03M-.14 .015Q-.04 .0 .08 .005", 1, P.gold); dot(g.c, 0.135, -0.025, 0.008, P.gold);
  });
};
const greatEye: Draw = (g) => {
  // one great eye on the basket of all, the falcon's mark under it
  const P = g.P;
  fill(g, "M-.36 -.14Q-.1 -.28 .3 -.17L.4 -.13L.4 -.09Q.1 -.2 -.34 -.09Z", P.blue);
  fill(g, "M-.3 -.03Q-.08 -.17 .22 -.03Q-.02 .08 -.3 -.03Z", P.white); circ(g, -0.03, -0.045, 0.058, P.red); circ(g, -0.03, -0.045, 0.034, P.black, 0);
  band(g, "M.21 -.03L.42 -.03", 0.026, P.blue); band(g, "M-.06 .05Q-.06 .1 -.09 .17", 0.03, P.green); band(g, "M.06 .03Q.12 .15 .23 .14Q.31 .12 .28 .06Q.24 .03 .22 .07", 0.024, P.blue);
  fill(g, "M-.3 .19L.34 .19Q.24 .27 .02 .27Q-.2 .27 -.3 .19Z", P.gold); for (let i = 0; i < 9; i++) bar(g, -0.26 + i * 0.065, 0.19, 0.03, 0.022, i % 2 ? P.red : P.green);
};
const altar: Draw = (g) => {
  // the altar at the hour of offering: a loaf on its mat, two braziers with their smoke going up
  const P = g.P;
  fill(g, "M-.16 .25L-.13 .06L.13 .06L.16 .25Z", P.white); fill(g, "M-.2 .06L.2 .06L.2 .02L-.2 .02Z", P.white); for (let i = 0; i < 4; i++) bar(g, -0.11 + i * 0.062, 0.09, 0.034, 0.14, i % 2 ? P.red : P.blue);
  fill(g, "M-.09 .02Q-.08 -.13 0 -.14Q.08 -.13 .09 .02Z", P.gold); thin(g, "M-.05 -.04Q0 -.07 .05 -.04M-.06 .0Q0 -.03 .06 .0", 1, P.red);
  fill(g, "M-.13 -.14Q-.05 -.2 0 -.14Q.05 -.2 .13 -.14Q.05 -.1 0 -.14Q-.05 -.1 -.13 -.14Z", P.green);
  both(g, (s) => {
    fill(g, "M.29 .25L.31 .03L.35 .03L.37 .25Z", P.ochre); fill(g, "M.26 .03Q.33 .08 .4 .03L.39 -.01L.27 -.01Z", P.red); fill(g, "M.29 -.01Q.29 -.07 .325 -.1Q.33 -.05 .365 -.06Q.375 -.03 .365 -.01Z", P.yellow, 0.7);
    band(g, s < 0 ? "M.33 -.12Q.28 -.16 .33 -.2Q.38 -.24 .33 -.28" : "M.33 -.12Q.39 -.15 .34 -.2Q.29 -.23 .35 -.28", 0.012, P.grey);
  });
};
const lotusBloom: Draw = (g) => {
  // one great blue lotus open to the sun, a bud nodding to either side
  const P = g.P;
  band(g, "M0 .24L0 .02M0 .24Q-.22 .22 -.3 .02M0 .24Q.22 .22 .3 .02", 0.016, P.green);
  both(g, () => { put(g, 0.3, 0.03, 0.35, () => { fill(g, "M-.035 0Q-.055 -.08 0 -.17Q.055 -.08 .035 0Z", P.green); fill(g, "M-.014 -.01Q-.02 -.09 0 -.15Q.02 -.09 .014 -.01Z", P.blue, 0.5); }); fill(g, "M.03 .25Q.2 .2 .42 .24Q.25 .29 .03 .25Z", P.green); });
  fan(g, 0, 0.04, -2.75, -0.39, 9, 0.02, (t) => 0.24 + 0.05 * Math.sin(t * Math.PI), 0.07, [P.blue, mixHex(P.blue, P.white, 0.55)]);
  fan(g, 0, 0.04, -2.35, -0.79, 5, 0.02, () => 0.15, 0.06, [P.white]);
  fill(g, "M-.07 .04Q0 -.05 .07 .04Q0 .09 -.07 .04Z", P.gold);
};
const geese: Draw = (g) => {
  // a goose walking her three young down to the water
  const P = g.P;
  bar(g, -0.46, 0.24, 0.92, 0.014, P.green);
  for (const x of [-0.05, 0.05]) tube(g, [[x, 0.13], [x + 0.01, 0.235], [x + 0.05, 0.235]], 0.014, P.red);
  fill(g, "M-.22 -.02L-.13 -.0Q-.02 -.08 .1 -.04Q.17 -.0 .15 .07Q.1 .15 -.02 .15Q-.13 .13 -.22 -.02Z", P.white);
  fill(g, "M-.17 .0Q-.04 -.05 .07 .01Q.02 .11 -.1 .09Z", P.grey); thin(g, "M-.12 .03L.03 .05M-.1 .06L-.0 .08", 0.9);
  band(g, "M.12 .0Q.2 -.06 .17 -.16Q.16 -.2 .2 -.22", 0.034, P.white); fill(g, "M.17 -.235Q.2 -.27 .24 -.24L.31 -.215L.24 -.205Q.18 -.2 .17 -.235Z", P.black); fill(g, "M.24 -.24L.31 -.215L.24 -.207Z", P.red, 0.5); dot(g.c, 0.215, -0.235, 0.008, P.white);
  for (const [x, k, up] of [[-0.2, 1, 0], [-0.31, 0.9, 1], [-0.41, 0.8, 0]]) put(g, x, 0.236, 0, () => {
    tube(g, [[0, -0.03], [0.005, -0.004]], 0.008, P.red); fill(g, "M-.05 -.06Q0 -.09 .035 -.06Q.03 -.02 0 -.02Q-.04 -.02 -.05 -.06Z", P.yellow); circ(g, 0.045, up ? -0.105 : -0.09, 0.02, P.yellow, 0.8); fill(g, up ? "M.06 -.115L.085 -.115L.06 -.1Z" : "M.06 -.1L.085 -.085L.06 -.08Z", P.red, 0.4);
  }, k);
  for (const x of [0.32, 0.38, 0.43]) { band(g, `M${x} .24Q${x + 0.01} .1 ${x + (x - 0.38) * 0.4} .02`, 0.008, P.green); fill(g, new Path2D(`M${x + (x - 0.38) * 0.4} .03l-.03 -.05q.03 -.02 .06 0Z`), P.green, 0.6); }
};
const hathor: Draw = (g) => {
  // Hathor full face, her cow's ears, her hair curled at the ends, a little shrine on her head
  const P = g.P;
  both(g, () => { band(g, "M.1 -.12Q.22 -.13 .22 .02Q.22 .14 .16 .16", 0.075, P.black); thin(g, "M.2 -.05L.255 -.06M.2 .0L.26 .0M.2 .05L.255 .06M.19 .1L.24 .12", 1, P.blue); circ(g, 0.16, 0.17, 0.05, P.black); circ(g, 0.16, 0.17, 0.02, P.gold, 0.5); });
  fill(g, "M-.13 -.1Q0 -.16 .13 -.1Q.15 .04 .08 .13Q0 .19 -.08 .13Q-.15 .04 -.13 -.1Z", P.skinF);
  both(g, () => {
    fill(g, "M.13 -.05Q.22 -.09 .28 -.04Q.22 .01 .13 -.0Z", P.skinF); fill(g, "M.16 -.04Q.21 -.065 .25 -.04Q.21 -.01 .16 -.02Z", P.red, 0.4);
    fill(g, "M.022 -.01Q.06 -.045 .1 -.012Q.06 .015 .022 -.01Z", P.white, 0.8); dot(g.c, 0.06, -0.014, 0.013, P.black); thin(g, "M.1 -.012L.13 -.012M.02 -.05Q.06 -.075 .11 -.05", 1.8, P.black);
  });
  thin(g, "M-.012 .0L-.018 .05Q0 .065 .018 .05L.012 .0", 1); band(g, "M-.035 .095Q0 .11 .035 .095", 0.01, P.red);
  fill(g, "M-.15 -.14Q0 -.19 .15 -.14L.14 -.11Q0 -.155 -.14 -.11Z", P.gold);
  fill(g, "M-.09 -.16L-.08 -.25L.08 -.25L.09 -.16Q0 -.185 -.09 -.16Z", P.gold); fill(g, "M-.105 -.25L.105 -.25L.115 -.28L-.115 -.28Z", P.blue); fill(g, "M-.035 -.175L-.03 -.23L.03 -.23L.035 -.175Z", P.black, 0.6);
  fill(g, "M-.1 .2Q0 .26 .1 .2L.13 .24Q0 .31 -.13 .24Z", P.blue);
};
const wadjet: Draw = (g) => {
  // the green one: a cobra with wings, both held forward over a ring of eternity
  const P = g.P;
  band(g, "M-.42 .2Q-.34 .1 -.3 .18Q-.26 .26 -.2 .17Q-.15 .08 -.1 .17Q-.05 .25 .0 .16Q.03 .08 -.06 .0Q-.16 -.08 -.1 -.18", 0.034, P.green);
  fan(g, -0.08, 0.02, -0.75, -0.2, 7, 0.03, (t) => 0.5 - 0.06 * t, 0.055, [P.blue, P.green]);
  fan(g, -0.06, 0.06, 0.02, 0.5, 6, 0.03, (t) => 0.42 - 0.16 * t, 0.05, [P.green, P.red]);
  fan(g, -0.08, 0.02, -0.75, 0.45, 9, 0.02, () => 0.17, 0.04, [P.gold, P.blue]);
  fill(g, "M-.16 .03Q-.24 -.1 -.14 -.19Q-.04 -.16 -.06 -.06Q-.05 0 -.1 .05Z", P.green); for (let i = 0; i < 5; i++) thin(g, `M${-0.19 + i * 0.004} ${-0.12 + i * 0.03}L${-0.075} ${-0.11 + i * 0.03}`, 1.6, i % 2 ? P.red : P.gold);
  fill(g, "M-.16 -.18Q-.14 -.23 -.08 -.225L-.02 -.195Q-.06 -.165 -.13 -.165Z", P.green); dot(g.c, -0.085, -0.202, 0.009, P.black); circ(g, -0.12, -0.262, 0.035, P.red);
  band(g, ring(0.36, 0.17, 0.045), 0.014, P.gold); band(g, "M.3 .225L.42 .225", 0.014, P.gold);
};
const nameRing: Draw = (g) => {
  // the king's name, lying down in its rope under a sun with two feathers, a lotus bud hanging from each end of it. (Over the
  // door of a trial, which is taller than the rest: wide and low, and the buds come down beside the arch)
  const P = g.P;
  both(g, () => {
    band(g, "M.5 .12Q.62 .13 .605 .23", 0.018, P.green);
    fill(g, "M.605 .43Q.53 .36 .555 .25L.655 .25Q.68 .36 .605 .43Z", P.blue); fill(g, "M.605 .43Q.565 .34 .605 .25Q.645 .34 .605 .43Z", P.white, 0.7); fill(g, "M.545 .255Q.605 .2 .665 .255Q.605 .285 .545 .255Z", P.green, 0.8);
  });
  const p = "M-.42 -.09L.42 -.09Q.54 -.09 .54 .035Q.54 .16 .42 .16L-.42 .16Q-.54 .16 -.54 .035Q-.54 -.09 -.42 -.09Z";
  fill(g, p, P.white); g.c.lineWidth = 0.032; g.c.strokeStyle = P.gold; g.c.stroke(D(p)); thin(g, p, 0.9);
  fill(g, "M.555 -.1L.595 -.1L.595 .17L.555 .17Z", P.gold);
  ([[12, P.red], [0, P.blue], [9, P.black], [4, P.green], [17, P.blue]] as const).forEach(([k, col], i) => sign(g, -0.37 + i * 0.185, 0.035, 0.185, k, col, false));
  band(g, "M-.34 -.17Q-.2 -.09 -.06 -.115L.06 -.115Q.2 -.09 .34 -.17", 0.02, P.ochre);
  both(g, () => { fill(g, "M.05 -.12Q.035 -.22 .1 -.285Q.18 -.23 .13 -.12Z", P.white); thin(g, "M.09 -.12L.1 -.265M.095 -.2L.13 -.225M.092 -.16L.13 -.18", 0.8, P.blue); });
  circ(g, 0, -0.18, 0.056, P.red);
};

const boltedShrine: Draw = (g) => {
  // a shrine shut for the night: two leaves of cedar under a cornice, the bolt shot, the cord tied and sealed with clay
  const P = g.P, wood = mixHex(P.red, P.ochre, 0.42), cord = mixHex(P.ochre, P.white, 0.45);
  fill(g, "M-.3 -.2Q-.31 -.255 -.35 -.275L.35 -.275Q.31 -.255 .3 -.2Z", P.white); for (let i = 0; i < 11; i++) { g.c.fillStyle = [P.blue, P.red, P.green][i % 3]; g.c.fill(D(`M${-0.2625 + i * 0.05} -.205L${-0.278 + i * 0.053} -.265L${-0.252 + i * 0.053} -.265L${-0.2375 + i * 0.05} -.205Z`)); }
  fill(g, "M-.3 -.2L.3 -.2L.3 .23L-.3 .23Z", P.gold); fill(g, "M-.24 -.155L.24 -.155L.24 .23L-.24 .23Z", wood); thin(g, "M0 -.155L0 .23", 1.5);
  both(g, () => {
    fill(g, "M.035 -.13L.205 -.13L.205 .02L.035 .02Z", mixHex(wood, P.black, 0.3), 0.8); fill(g, "M.035 .125L.205 .125L.205 .21L.035 .21Z", mixHex(wood, P.black, 0.3), 0.8);
    sign(g, 0.12, -0.055, 0.13, 10, P.gold, false); for (const x of [0.065, 0.175]) bar(g, x - 0.008, -0.115, 0.016, 0.12, P.blue);
    for (let i = 0; i < 4; i++) bar(g, 0.055 + i * 0.038, 0.14, 0.018, 0.056, i % 2 ? P.green : P.gold);
  });
  for (const s of [-1, 1]) for (const y of [-0.125, 0.165]) fill(g, `M${s * 0.265} ${y}L${s * 0.215} ${y}L${s * 0.215} ${y + 0.03}L${s * 0.265} ${y + 0.03}Z`, P.yellow, 0.7);
  fill(g, "M-.21 .05L.19 .05L.215 .0725L.19 .095L-.21 .095Z", P.black); for (const x of [-0.165, 0.115]) fill(g, `M${x} .035L${x + 0.05} .035L${x + 0.05} .11L${x} .11Z`, P.gold);
  band(g, "M-.045 .035L-.045 .11M-.022 .035L-.022 .11M.022 .035L.022 .11M.045 .035L.045 .11", 0.012, cord); band(g, "M-.01 .1Q-.03 .15 -.055 .185M.01 .1Q.035 .14 .03 .19", 0.012, cord);
  circ(g, 0, 0.0725, 0.042, mixHex(P.ochre, P.black, 0.45)); circ(g, 0, 0.0725, 0.024, mixHex(P.ochre, P.black, 0.25), 0.6);
  fill(g, "M-.4 .23L.4 .23L.4 .262L-.4 .262Z", P.blue, 0.7);
};

// ================================================================================================ FLOOR 3, the Hall of Bronze Mirrors
const handMirror: Draw = (g) => {
  // a bronze mirror standing on its papyrus handle between two sprigs, the light sliding over it
  const P = g.P;
  fill(g, "M-.022 .25L-.018 .07L.018 .07L.022 .25Z", P.green); fill(g, "M-.1 .02Q-.03 .06 -.02 .1L.02 .1Q.03 .06 .1 .02Q.0 .06 -.1 .02Z", P.green); circ(g, 0, 0.255, 0.026, P.blue);
  fill(g, ring(0, -0.12, 0.165, 0.148), P.gold); within(g, ring(0, -0.12, 0.165, 0.148), () => { g.c.fillStyle = mixHex(P.gold, "#ffffff", 0.5); g.c.fill(D("M-.14 -.02L.03 -.29L.08 -.29L-.09 .02ZM-.04 .02L.12 -.24L.14 -.22L-.01 .03Z")); });
  thin(g, ring(0, -0.12, 0.142, 0.126), 1, P.red);
  both(g, () => { band(g, "M.12 .24Q.32 .2 .36 -.12", 0.012, P.green); for (let i = 0; i < 6; i++) { const t = i / 5, x = 0.2 + 0.155 * Math.sin(t * 1.5), y = 0.2 - t * 0.28; put(g, x, y, -0.5 - t * 0.6, () => fill(g, "M0 0Q.05 -.035 .1 0Q.05 .025 0 0Z", P.green, 0.7)); put(g, x, y, -2.3 - t * 0.2, () => fill(g, "M0 0Q.04 -.03 .085 0Q.04 .02 0 0Z", mixHex(P.green, P.yellow, 0.3), 0.7)); } circ(g, 0.36, -0.15, 0.028, P.red); });
};
const aten: Draw = (g) => {
  // the disc at noon, every ray ending in a hand, some holding out life
  const P = g.P;
  for (let i = 0; i < 9; i++) {
    const a = 0.32 + (i / 8) * (Math.PI - 0.64), L = 0.36 + 0.03 * Math.sin(a), x = Math.cos(a) * L * 1.12, y = -0.2 + Math.sin(a) * L;
    thin(g, new Path2D(`M${Math.cos(a) * 0.12} ${-0.2 + Math.sin(a) * 0.12}L${x} ${y}`), 3.2, P.line); thin(g, new Path2D(`M${Math.cos(a) * 0.12} ${-0.2 + Math.sin(a) * 0.12}L${x} ${y}`), 2, P.gold);
    put(g, x, y, a, () => { fill(g, "M-.01 -.02L.045 -.024L.052 -.008L.055 .012L.0 .02Z", P.red, 0.8); if (i % 4 === 0) { band(g, "M.06 .0L.115 .0M.082 -.022L.082 .022", 0.009, P.blue); band(g, ring(0.132, 0, 0.018, 0.012), 0.008, P.blue); }; });
  }
  circ(g, 0, -0.17, 0.115, P.red); circ(g, 0, -0.17, 0.085, mixHex(P.red, P.gold, 0.5), 0.6);
  fill(g, "M-.02 -.05Q-.05 -.1 0 -.14Q.05 -.1 .02 -.05Z", P.gold); dot(g.c, 0, -0.12, 0.01, P.black);
};
const hoopoe: Draw = (g) => {
  // a hoopoe with its crest up on a branch of thorn
  const P = g.P, tan = mixHex(P.ochre, P.red, 0.3);
  band(g, "M-.46 .2Q-.1 .12 .1 .17Q.3 .2 .46 .08M-.22 .15L-.3 .02M.27 .17L.36 .26", 0.02, mixHex(P.ochre, P.black, 0.4));
  for (const [x, y, a] of [[-0.3, 0.02, -2.2], [-0.26, 0.08, -0.6], [-0.4, 0.18, -2.4], [0.4, 0.13, -0.9], [0.32, 0.2, 0.6], [-0.36, 0.19, 0.9]]) put(g, x, y, a, () => fill(g, "M0 0Q.05 -.04 .1 0Q.05 .03 0 0Z", P.green, 0.7));
  fill(g, "M-.1 .06L-.32 .1L-.31 .15L-.08 .12Z", P.black); bar(g, -0.24, 0.085, 0.03, 0.055, P.white);
  for (const x of [0, 0.05]) band(g, `M${x} .1L${x} .155`, 0.012, P.grey);
  fill(g, "M-.13 .12Q-.12 -.02 .03 -.08Q.13 -.09 .13 .0Q.1 .12 -.02 .13Z", tan);
  const wing = "M-.2 .12Q-.13 -.02 .0 -.04Q.07 .01 .03 .07Q-.06 .13 -.2 .12Z"; fill(g, wing, P.black); within(g, wing, () => { for (let i = 0; i < 5; i++) thin(g, `M${-0.19 + i * 0.05} .0L${-0.12 + i * 0.05} .16`, 3.4, P.white); });
  fan(g, 0.1, -0.12, -3.0, -1.25, 6, 0.03, (t) => 0.14 + 0.03 * Math.sin(t * 3), 0.034, [tan]);
  for (let i = 0; i < 6; i++) { const a = -3.0 + i * 0.35; dot(g.c, 0.1 + Math.cos(a) * 0.15, -0.12 + Math.sin(a) * 0.15, 0.012, P.black); }
  fill(g, "M.05 -.05Q.04 -.16 .12 -.16Q.17 -.15 .175 -.12L.36 -.07L.17 -.095Q.15 -.04 .13 -.02Z", tan); dot(g.c, 0.13, -0.12, 0.01, P.black);
};
const swords: Draw = (g) => {
  // two bronze sickle-swords crossed behind an ox-hide shield
  const P = g.P, bronze = mixHex(P.gold, P.red, 0.22);
  both(g, () => put(g, 0, 0.0, 0, () => { band(g, "M-.24 .22L-.06 .08", 0.026, P.black); band(g, "M-.27 .24L-.23 .21", 0.04, P.gold); band(g, "M-.06 .08L.12 -.05", 0.026, bronze); fill(g, "M.1 -.055Q.2 -.17 .33 -.13Q.42 -.09 .41 .03Q.36 -.06 .27 -.07Q.19 -.07 .14 -.02Z", bronze); thin(g, "M.16 -.07Q.24 -.13 .33 -.1", 1, mixHex(bronze, "#ffffff", 0.6)); }));
  const p = "M-.13 .24L-.13 -.12Q-.12 -.27 0 -.27Q.12 -.27 .13 -.12L.13 .24Z"; fill(g, p, P.white);
  within(g, p, () => { g.c.fillStyle = P.black; g.c.fill(D("M-.13 -.2Q-.03 -.18 -.05 -.08Q-.1 -.02 -.14 -.05ZM.02 .02Q.1 -.02 .14 .02L.14 .16Q.04 .18 .02 .02ZM-.12 .16Q-.06 .12 -.02 .2L-.04 .25L-.14 .25Z")); });
  g.c.lineWidth = 0.014; g.c.strokeStyle = P.red; g.c.stroke(D("M-.112 .222L-.112 -.12Q-.1 -.25 0 -.25Q.1 -.25 .112 -.12L.112 .222Z")); circ(g, 0, -0.06, 0.036, bronze);
};
const horizon: Draw = (g) => {
  // the two lions who are yesterday and tomorrow, back to back under the sun in its horizon
  const P = g.P, coat = mixHex(P.yellow, P.ochre, 0.5);
  fill(g, "M-.13 -.05Q-.09 -.17 -.05 -.1Q0 -.03 .05 -.1Q.09 -.17 .13 -.05L.13 .0L-.13 .0Z", P.red); circ(g, 0, -0.17, 0.085, P.gold);
  both(g, (s) => {
    fill(g, "M.02 .22L.02 .06Q.08 .0 .2 .03Q.24 .02 .27 -.02L.35 .0Q.36 .1 .33 .15L.46 .18Q.48 .2 .47 .22Z", coat);
    fill(g, "M.2 .1Q.16 -.02 .22 -.1Q.29 -.16 .35 -.11Q.36 .02 .3 .12Q.25 .15 .2 .1Z", s < 0 ? P.red : mixHex(P.ochre, P.red, 0.5)); thin(g, "M.22 -.06L.27 -.05M.205 -.0L.26 .0M.215 .06L.26 .05", 1);
    fill(g, "M.28 -.09Q.33 -.13 .38 -.1L.43 -.04L.42 .0Q.36 .025 .31 .0Q.27 -.03 .28 -.09Z", coat); dot(g.c, 0.36, -0.065, 0.01, P.black); fill(g, "M.405 -.045L.432 -.04L.42 -.02Z", P.black, 0); circ(g, 0.28, -0.1, 0.022, coat, 0.8);
    thin(g, "M.04 .2Q.06 .08 .15 .1Q.18 .15 .16 .21M.33 .16L.33 .2", 1);
  });
  fill(g, "M-.05 .0Q-.05 .1 -.0 .13Q.05 .1 .05 .0Z", coat, 0.8); bar(g, -0.48, 0.22, 0.96, 0.03, P.blue); bar(g, -0.48, 0.22, 0.96, 0.008, P.black);
};
const balance: Draw = (g) => {
  // the metal weighed out to the smiths: rings of gold against a bull's-head weight
  const P = g.P;
  fill(g, "M-.09 .25L-.02 .2L-.014 -.22L.014 -.22L.02 .2L.09 .25Z", P.ochre); put(g, 0, -0.2, 0.09, () => {
    band(g, "M-.36 0L.36 0", 0.018, P.ochre); both(g, () => fill(g, "M.35 .02L.38 .02L.41 -.035L.345 -.035Z", P.blue, 0.7));
  });
  fill(g, "M-.03 -.24Q0 -.3 .03 -.24L.015 -.2L-.015 -.2Z", P.gold); fill(g, "M.0 -.17L.02 -.02L-.02 -.02Z", P.red, 0.7);
  thin(g, "M-.35 -.23L-.44 .05M-.35 -.23L-.26 .05M.35 -.17L.44 .1M.35 -.17L.26 .1", 1.3);
  for (let i = 0; i < 4; i++) band(g, ring(-0.4 + i * 0.033, 0.03 - (i % 2) * 0.012, 0.025), 0.01, P.gold);
  fill(g, "M-.46 .05L-.24 .05Q-.26 .11 -.35 .11Q-.44 .11 -.46 .05Z", P.gold);
  fill(g, "M.3 .09Q.28 .02 .35 .01Q.42 .02 .4 .09Z", P.grey); band(g, "M.32 .02Q.27 .0 .285 -.045M.38 .02Q.43 .0 .415 -.045", 0.012, P.grey); dot(g.c, 0.33, 0.045, 0.006, P.black); dot(g.c, 0.37, 0.045, 0.006, P.black);
  fill(g, "M.24 .1L.46 .1Q.44 .16 .35 .16Q.26 .16 .24 .1Z", P.gold);
};
const kingfisherPool: Draw = (g) => {
  // a wading stilt and itself, foot to foot, in a pool as still as bronze
  const P = g.P;
  const bird = (body: string, wingc: string, leg: string, k: number) => {
    band(g, "M-.02 -.12L-.0 -.0M.03 -.12L.07 -.05L.05 -.0", 0.011, leg);
    fill(g, "M-.24 -.11L-.08 -.19Q.04 -.24 .12 -.18Q.1 -.1 -.02 -.105Z", body, k); fill(g, "M-.25 -.12L-.06 -.2Q.03 -.21 .05 -.17Q-.02 -.12 -.25 -.12Z", wingc, k);
    band(g, "M.1 -.18Q.13 -.22 .12 -.255", 0.028, body); circ(g, 0.13, -0.265, 0.026, body, k); thin(g, "M.155 -.265L.29 -.235", 2.2, P.black); dot(g.c, 0.138, -0.268, 0.006, P.red);
  };
  fill(g, "M-.46 .0L.46 .0Q.42 .27 0 .27Q-.42 .27 -.46 .0Z", mixHex(P.blue, P.gold, 0.12)); 
  bird(P.white, P.black, P.red, 1);
  g.c.save(); g.c.scale(1, -0.98); g.c.globalAlpha = 0.55; bird(mixHex(P.white, P.blue, 0.4), mixHex(P.black, P.blue, 0.4), mixHex(P.red, P.blue, 0.5), 0.5); g.c.restore();
  for (const [x, y, w] of [[-0.3, 0.06, 0.1], [0.24, 0.05, 0.14], [-0.12, 0.2, 0.08], [0.18, 0.16, 0.1], [-0.36, 0.14, 0.07]]) thin(g, `M${x} ${y}L${x + w} ${y}`, 1.6, mixHex(P.white, P.blue, 0.3));
  bar(g, -0.48, -0.006, 0.96, 0.012, P.line);
  for (const [x, h] of [[-0.42, 0.2], [-0.37, 0.27], [0.4, 0.17]]) { band(g, `M${x} 0L${x} ${-h + 0.04}`, 0.009, P.green); fill(g, ring(x, -h + 0.03, 0.013, 0.045), mixHex(P.red, P.black, 0.4), 0.7); }
};
const bee: Draw = (g) => {
  // the bee of the north, whose wax the bronze-caster burns away
  const P = g.P;
  put(g, -0.02, -0.06, -0.5, () => { fill(g, ring(-0.09, -0.12, 0.06, 0.14), mixHex(P.white, P.blue, 0.25)); }); put(g, 0.03, -0.06, -0.12, () => { fill(g, ring(-0.03, -0.13, 0.055, 0.14), mixHex(P.white, P.blue, 0.1)); thin(g, "M-.03 .0L-.03 -.24M-.03 -.06L-.07 -.17M-.03 -.06L.01 -.17", 0.8); });
  for (const [a, b] of [[-0.05, -0.12], [0.04, 0.0], [0.12, 0.13]]) tube(g, [[a, 0.05], [(a + b) / 2 + 0.03, 0.14], [b, 0.22]], 0.014, P.black);
  const ab = "M.03 -.03Q-.12 -.1 -.27 .02Q-.38 .12 -.42 .2Q-.24 .2 -.1 .12Q.0 .1 .04 .06Z"; fill(g, ab, P.gold); within(g, ab, () => { for (let i = 0; i < 6; i++) { const x = -0.05 - i * 0.065; thin(g, `M${x} ${-0.12 + i * 0.02}Q${x - 0.05} ${0.05 + i * 0.02} ${x + 0.01} .24`, 6, P.black); } });
  circ(g, 0.09, 0.01, 0.085, P.yellow); for (let i = 0; i < 5; i++) thin(g, `M${0.04 + i * 0.024} -.02L${0.035 + i * 0.026} .06`, 0.8);
  circ(g, 0.21, 0.01, 0.058, P.black); fill(g, ring(0.225, -0.005, 0.02, 0.028), P.red, 0.6); band(g, "M.23 -.04Q.26 -.12 .33 -.13M.2 -.05Q.21 -.14 .27 -.18", 0.01, P.black);
  for (let i = 0; i < 3; i++) { const x = 0.37 + (i % 2) * 0.045, y = 0.12 + i * 0.05; fill(g, new Path2D(`M${x - 0.03} ${y}L${x - 0.015} ${y - 0.026}L${x + 0.015} ${y - 0.026}L${x + 0.03} ${y}L${x + 0.015} ${y + 0.026}L${x - 0.015} ${y + 0.026}Z`), P.gold, 0.8); }
};
const collar: Draw = (g) => {
  // a broad collar laid out, falcons' heads at its ends
  const P = g.P, c = g.c;
  const cols = [P.gold, P.blue, P.red, P.gold, P.green];
  for (let i = 4; i >= 0; i--) { const r = 0.155 + i * 0.042; const p = new Path2D(); p.arc(0, -0.16, r + 0.042, 0.12, Math.PI - 0.12); p.arc(0, -0.16, r, Math.PI - 0.12, 0.12, true); p.closePath(); fill(g, p, cols[i], 0.7); within(g, p, () => { for (let k = 1; k < 30; k++) { const a = (k / 30) * Math.PI; thin(g, new Path2D(`M${Math.cos(a) * r} ${-0.16 + Math.sin(a) * r}L${Math.cos(a) * (r + 0.042)} ${-0.16 + Math.sin(a) * (r + 0.042)}`), 0.6); } }, 0.7); }
  for (let k = 1; k < 19; k++) { const a = 0.14 + (k / 19) * (Math.PI - 0.28); put(g, Math.cos(a) * 0.365, -0.16 + Math.sin(a) * 0.365, a, () => fill(g, "M0 -.012Q.06 -.02 .065 0Q.06 .02 0 .012Z", k % 2 ? P.blue : P.gold, 0.6)); }
  both(g, () => { fill(g, "M.14 -.12L.36 -.12Q.4 -.13 .4 -.17Q.38 -.26 .28 -.26Q.2 -.26 .18 -.22L.13 -.18L.16 -.165Q.14 -.15 .14 -.12Z", P.gold); fill(g, "M.18 -.22L.13 -.18L.165 -.17Z", P.black, 0.5); dot(c, 0.235, -0.205, 0.013, P.black); thin(g, "M.235 -.19Q.24 -.15 .27 -.14", 2, P.blue); band(g, "M.37 -.14Q.45 -.2 .42 -.28", 0.012, P.red); });
};
const sekhmet: Draw = (g) => {
  // the lioness on her shield, the sun and its cobra on her brow
  const P = g.P, coat = mixHex(P.yellow, P.ochre, 0.35);
  circ(g, -0.04, -0.2, 0.095, P.red); band(g, "M.05 -.12Q.1 -.14 .08 -.19Q.06 -.22 .09 -.24", 0.02, P.gold);
  fill(g, "M-.17 -.1Q-.24 .02 -.2 .16L-.06 .18L.0 .02Z", P.blue); within(g, "M-.17 -.1Q-.24 .02 -.2 .16L-.06 .18L.0 .02Z", () => { for (let i = 0; i < 8; i++) thin(g, `M-.26 ${-0.06 + i * 0.035}L.02 ${-0.04 + i * 0.035}`, 2, P.gold); });
  fill(g, "M-.12 -.12Q-.02 -.17 .07 -.12L.12 -.06L.21 -.02L.215 .03Q.19 .07 .12 .07L.05 .08Q.0 .15 -.06 .16Q-.14 .02 -.12 -.12Z", coat);
  fill(g, "M-.13 -.08A.045 .045 0 1 1 -.07 -.13Z", coat); circ(g, -0.105, -0.12, 0.018, P.red, 0.5);
  beastEye(g, 0.055, -0.055, 1.3, false); thin(g, "M.07 -.03L.09 .03M.12 .035L.2 .03", 1.4, P.black); fill(g, "M.18 -.025L.217 -.015L.2 .005Z", P.black, 0); for (const y of [0.0, 0.015]) dot(g.c, 0.15, y, 0.005, P.black);
  fill(g, "M-.32 .15Q0 .06 .32 .15Q.3 .27 0 .27Q-.3 .27 -.32 .15Z", P.gold); for (const [y, col] of [[0.155, P.blue], [0.19, P.red], [0.222, P.green]] as const) { g.c.strokeStyle = col; g.c.lineWidth = 0.02; g.c.lineCap = "butt"; g.c.stroke(new Path2D(`M${-0.29 + (y - 0.155) * 0.8} ${y + 0.005}Q0 ${y - 0.05} ${0.29 - (y - 0.155) * 0.8} ${y + 0.005}`)); }
};

// ================================================================================================ FLOOR 4, the Nile Galleries
const sailboat: Draw = (g) => {
  // a trader running upstream before the north wind
  const P = g.P;
  band(g, "M.02 .12L.02 -.27", 0.014, P.ochre); const p = "M-.19 -.24L.2 -.27Q.26 -.1 .22 .06L-.17 .04Q-.12 -.1 -.19 -.24Z"; fill(g, p, P.white);
  within(g, p, () => { for (let i = 0; i < 4; i++) bar(g, -0.3, -0.24 + i * 0.08, 0.7, 0.022, i % 2 ? P.red : P.blue); }); band(g, "M-.21 -.24L.22 -.275M-.19 .045L.24 .065", 0.012, P.ochre);
  thin(g, "M.02 -.27L-.4 .06M.02 -.27L.4 .05", 1);
  fill(g, "M-.44 .02Q-.38 .13 -.25 .13L.26 .13Q.38 .12 .45 -.03Q.42 .15 .26 .2L-.24 .2Q-.4 .18 -.44 .02Z", P.ochre); thin(g, "M-.36 .15L.36 .15", 2.4, P.red); band(g, "M-.33 .02L-.42 .23", 0.014, P.ochre);
  bar(g, -0.48, 0.2, 0.96, 0.07, P.blue); ripple(g, -0.48, 0.48, 0.22, P.white, 0.008); ripple(g, -0.47, 0.47, 0.25, P.black, 0.008);
};
const crocRiver: Draw = (g) => {
  // a crocodile low in the water, a plover walking on its back
  const P = g.P, hide = mixHex(P.green, P.black, 0.35);
  const p = "M-.47 .1Q-.3 .0 -.16 -.02Q.02 -.07 .16 -.02L.22 -.05L.26 -.02L.43 .02Q.47 .04 .46 .06L.27 .075L.2 .13L-.12 .14Q-.32 .12 -.47 .1Z"; fill(g, p, hide);
  for (let i = 0; i < 12; i++) { const x = -0.38 + i * 0.046, y = 0.045 - Math.sin(((i + 1) / 13) * 2.6) * 0.085; fill(g, new Path2D(`M${x} ${y + 0.012}l.018 -.04l.022 .034Z`), hide, 0.7); }
  thin(g, "M.26 .035L.44 .042", 1.2); for (let i = 0; i < 6; i++) fill(g, new Path2D(`M${0.285 + i * 0.027} .036l.008 .018l.008 -.018Z`), P.white, 0); circ(g, 0.22, -0.035, 0.02, P.gold, 0.8); dot(g.c, 0.223, -0.035, 0.008, P.black);
  band(g, "M.0 -.045L-.005 -.1M.03 -.045L.03 -.1", 0.008, P.red); fill(g, "M-.1 -.12L-.02 -.16Q.05 -.17 .06 -.12Q.03 -.09 -.02 -.095Z", P.white); fill(g, "M-.11 -.13L-.02 -.17L.02 -.13Z", P.black, 0.7); circ(g, 0.07, -0.165, 0.024, P.black, 0.7); fill(g, "M.09 -.17L.125 -.155L.09 -.155Z", P.ochre, 0.5);
  const w = "M-.48 .08Q-.4 .1 -.32 .08T-.16 .08T0 .08T.16 .08T.32 .08T.48 .08L.48 .26L-.48 .26Z"; g.c.globalAlpha = 0.82; fill(g, w, P.blue); g.c.globalAlpha = 1; ripple(g, -0.47, 0.47, 0.14, P.white, 0.008); ripple(g, -0.46, 0.46, 0.19, P.black, 0.008); ripple(g, -0.47, 0.47, 0.235, P.green, 0.008);
};
const herons: Draw = (g) => {
  // one heron strikes, the other swallows
  const P = g.P, grey = mixHex(P.blue, P.white, 0.45);
  bar(g, -0.46, 0.2, 0.92, 0.06, P.blue); ripple(g, -0.46, 0.46, 0.225, P.black, 0.008);
  band(g, "M-.24 .04L-.22 .22M-.17 .05L-.2 .13L-.17 .22", 0.012, P.black); fill(g, "M-.42 .04Q-.34 -.09 -.18 -.09Q-.1 -.07 -.13 .0Q-.2 .06 -.42 .04Z", grey); fill(g, "M-.44 .07Q-.38 -.04 -.22 -.05Q-.24 .03 -.44 .07Z", P.black, 0.8);
  band(g, "M-.14 -.05Q-.04 -.2 .0 -.08Q.02 .02 -.02 .08", 0.026, P.white); fill(g, "M-.04 .07Q-.02 .04 .005 .07L.01 .2L-.02 .11Z", P.ochre, 0.8); thin(g, "M-.02 .05Q-.08 .03 -.1 -.01", 2.2, P.black);
  band(g, "M.2 .06L.2 .22M.27 .05L.32 .11L.27 .22", 0.012, P.black); fill(g, "M.1 .1Q.12 -.06 .26 -.08Q.35 -.06 .31 .02Q.24 .09 .1 .1Z", grey); fill(g, "M.09 .14Q.1 .0 .22 -.03Q.22 .07 .09 .14Z", P.black, 0.8);
  band(g, "M.29 -.05Q.39 -.09 .33 -.15Q.29 -.19 .32 -.22", 0.028, P.white); fill(g, "M.3 -.23Q.31 -.25 .34 -.245L.4 -.29L.355 -.22Q.32 -.2 .3 -.23Z", P.white, 0.8); fill(g, "M.35 -.245L.42 -.3L.37 -.22Z", P.ochre, 0.7); thin(g, "M.31 -.24Q.24 -.26 .2 -.23", 2.2, P.black);
  put(g, 0.43, -0.25, -1.1, () => { fill(g, "M-.05 0Q0 -.035 .06 0Q0 .035 -.05 0ZM.055 0L.085 -.025L.085 .025Z", P.red, 0.7); });
};
const tilapia: Draw = (g) => {
  // the fish that carries its young in its mouth, a lotus stem either end
  const P = g.P, body = mixHex(P.green, P.white, 0.2);
  fill(g, "M-.2 -.02L-.37 -.13Q-.33 .0 -.37 .12Z", P.red); fan(g, 0.02, -0.02, -2.75, -0.8, 9, 0.1, (t) => 0.2 + 0.03 * Math.sin(t * 3), 0.04, [P.red]); fan(g, 0, 0.06, 0.9, 2.3, 5, 0.05, () => 0.13, 0.036, [P.red]);
  const p = "M-.24 .0Q-.1 -.16 .1 -.13Q.24 -.1 .3 .01Q.22 .12 .06 .14Q-.12 .13 -.24 .0Z"; fill(g, p, body);
  within(g, p, () => { for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) { const x = -0.22 + i * 0.045 + (r % 2) * 0.022, y = -0.12 + r * 0.045; thin(g, `M${x} ${y}Q${x - 0.035} ${y + 0.022} ${x} ${y + 0.045}`, 0.9); } g.c.fillStyle = mixHex(body, P.yellow, 0.4); g.c.fill(D("M.17 -.14Q.12 0 .17 .15L.35 .15L.35 -.15Z")); thin(g, "M.17 -.14Q.12 0 .17 .15", 1.4); });
  circ(g, 0.22, -0.025, 0.024, P.white); dot(g.c, 0.223, -0.025, 0.012, P.black); thin(g, "M.29 .02L.25 .035", 1.4);
  fill(g, "M.02 .02Q.1 .0 .12 .05Q.06 .08 .02 .02Z", P.red, 0.8);
  band(g, "M.3 .02Q.4 .04 .4 -.1M.3 .02Q.46 .12 .45 .02", 0.011, P.green); fan(g, 0.4, -0.1, -2.3, -0.84, 5, 0, () => 0.09, 0.034, [P.blue, P.white]); put(g, 0.45, 0.02, 0, () => fill(g, "M-.02 0Q-.03 -.05 0 -.09Q.03 -.05 .02 0Z", P.blue, 0.8));
  for (const [x, y] of [[-0.42, 0.2], [-0.2, 0.22], [0.1, 0.23], [0.34, 0.2]]) thin(g, `M${x} ${y}q.03 -.02 .06 0t.06 0t.06 0`, 1.6, P.blue);
};
const turtle: Draw = (g) => {
  // the river turtle from above, swimming, as nobody sees it but the sky
  const P = g.P, skin = mixHex(P.green, P.yellow, 0.25);
  for (const [r, a] of [[0.27, 0.9], [0.24, 1]] as const) { g.c.globalAlpha = a; thin(g, ring(0, 0, r * 1.6, r), 1.6, P.blue); } g.c.globalAlpha = 1;
  put(g, 0, 0, 0, () => {
    both(g, () => undefined);
    for (const s of [-1, 1]) { fill(g, `M.12 ${s * 0.1}Q.22 ${s * 0.26} .32 ${s * 0.2}Q.28 ${s * 0.1} .18 ${s * 0.05}Z`, skin); fill(g, `M-.14 ${s * 0.1}Q-.22 ${s * 0.2} -.3 ${s * 0.18}Q-.28 ${s * 0.08} -.18 ${s * 0.04}Z`, skin); thin(g, `M.29 ${s * 0.2}L.32 ${s * 0.2}M.27 ${s * 0.17}L.31 ${s * 0.17}`, 1.4); }
    fill(g, "M-.22 -.02L-.3 .0L-.22 .02Z", skin, 0.8); fill(g, "M.18 -.045Q.3 -.05 .34 -.02L.39 0L.34 .02Q.3 .05 .18 .045Z", skin); dot(g.c, 0.32, -0.025, 0.009, P.black); dot(g.c, 0.32, 0.025, 0.009, P.black);
    fill(g, ring(0, 0, 0.23, 0.165), mixHex(P.ochre, P.green, 0.3)); fill(g, ring(0, 0, 0.19, 0.13), P.ochre);
    within(g, ring(0, 0, 0.19, 0.13), () => { for (const x of [-0.13, 0, 0.13]) { fill(g, `M${x - 0.045} -.055L${x + 0.045} -.055L${x + 0.075} 0L${x + 0.045} .055L${x - 0.045} .055L${x - 0.075} 0Z`, P.gold); dot(g.c, x, 0, 0.018, P.red); } thin(g, "M-.065 -.055L-.065 -.14M.065 -.055L.065 -.14M-.065 .055L-.065 .14M.065 .055L.065 .14", 1); });
  });
};
const heqet: Draw = (g) => {
  // Heqet the frog, who comes with the flood, on her lily leaf
  const P = g.P, skin = P.green;
  fill(g, "M-.42 .2Q-.1 .13 .42 .19Q.3 .26 0 .26Q-.3 .26 -.42 .2Z", mixHex(P.green, P.black, 0.35)); thin(g, "M-.3 .2L.3 .2", 1, P.yellow);
  fill(g, "M-.24 .17Q-.27 .0 -.12 -.05L.07 -.18Q.11 -.24 .16 -.2Q.28 -.17 .3 -.1Q.27 -.04 .2 -.03Q.17 .09 .09 .17Z", skin);
  fill(g, "M.29 -.1Q.24 -.04 .19 -.035Q.17 .08 .1 .16L.02 .16Q.13 .05 .12 -.06Q.2 -.06 .29 -.1Z", P.yellow, 0.6);
  circ(g, 0.13, -0.19, 0.034, skin); circ(g, 0.135, -0.193, 0.02, P.gold, 0.7); dot(g.c, 0.138, -0.193, 0.01, P.black); thin(g, "M.29 -.1Q.22 -.085 .16 -.1", 1.4);
  fill(g, "M-.24 .17Q-.28 .02 -.13 .01Q.0 .03 -.02 .12L.08 .16L.07 .19L-.24 .19Z", mixHex(skin, P.black, 0.18)); tube(g, [[0.12, 0.02], [0.1, 0.1], [0.16, 0.17], [0.21, 0.18]], 0.026, skin);
  for (const [x, y, r] of [[-0.1, -0.02, 0.018], [-0.02, -0.07, 0.014], [0.04, -0.13, 0.012], [-0.16, 0.05, 0.014], [0.03, -0.02, 0.013]]) dot(g.c, x, y, r, P.blue);
  band(g, "M-.34 .2Q-.4 .05 -.34 -.06", 0.012, P.green); fan(g, -0.34, -0.06, -2.5, -0.64, 7, 0, (t) => 0.13 + 0.03 * Math.sin(t * 3.1), 0.045, [P.white, P.red]);
  thin(g, "M.34 .02L.4 -.02M.35 .06L.43 .06M.34 -.03L.37 -.09", 1.6, P.blue);
};
const duckRise: Draw = (g) => {
  // three pintails going up out of the thicket
  const P = g.P;
  for (let i = 0; i < 9; i++) { const x = -0.4 + i * 0.1, h = 0.13 + 0.07 * Math.sin(i * 2.3); band(g, `M${x} .26L${x + 0.01} ${(0.26 - h).toFixed(3)}`, 0.01, P.green); fan(g, x + 0.01, 0.26 - h, -2.4, -0.74, 5, 0, () => 0.055, 0.018, [P.green, mixHex(P.green, P.yellow, 0.4)]); }
  const duck = (wing: string, w2: string) => { fill(g, w2, mixHex(P.blue, P.black, 0.3), 0.8); fill(g, "M-.19 .035L-.05 -.02Q.05 -.04 .09 .0L.15 -.055Q.17 -.085 .2 -.07L.245 -.05L.195 -.04L.11 .035Q.02 .065 -.05 .04Z", P.white); fill(g, "M.14 -.05Q.17 -.09 .2 -.07L.195 -.04L.165 -.03Z", mixHex(P.red, P.black, 0.35), 0.6); fill(g, wing, P.blue, 0.9); dot(g.c, 0.185, -0.06, 0.005, P.white); };
  put(g, 0.2, -0.14, -0.35, () => duck("M.04 .0L-.02 -.16Q-.12 -.13 -.07 .0Z", "M.05 -.01L.1 -.15Q.0 -.13 -.01 -.01Z"));
  put(g, -0.16, -0.08, -0.6, () => duck("M.05 .01Q-.04 .14 -.13 .13Q-.12 .04 -.05 .0Z", "M.05 -.0L.04 -.15Q-.04 -.12 -.03 -.0Z"), 1.05);
  put(g, -0.36, -0.2, -0.15, () => duck("M.05 .0Q-.03 -.09 -.17 -.11Q-.13 .0 -.04 .01Z", "M.05 0L.09 -.1Q.02 -.09 .0 .0Z"), 0.72);
};
const netters: Draw = (g) => {
  // two men with the net between them, full
  const P = g.P;
  bar(g, -0.48, 0.09, 0.96, 0.17, P.blue); ripple(g, -0.48, 0.48, 0.115, P.white, 0.008);
  const net = "M-.25 .04Q-.22 .22 0 .23Q.22 .22 .25 .04Q.1 .12 0 .115Q-.1 .12 -.25 .04Z"; fill(g, net, mixHex(P.blue, P.black, 0.3));
  for (const [x, y, a] of [[-0.12, 0.13, 0.3], [0.0, 0.17, -0.2], [0.12, 0.14, 0.5], [-0.05, 0.2, 0], [0.07, 0.2, 0.2]]) put(g, x, y, a, () => fill(g, "M-.045 0Q0 -.03 .05 0Q0 .03 -.045 0ZM-.04 0L-.07 -.02L-.07 .02Z", mixHex(P.white, P.grey, 0.4), 0.7));
  within(g, net, () => { for (let i = -8; i < 9; i++) thin(g, `M${i * 0.04} .0L${i * 0.04 + 0.2} .26M${i * 0.04 + 0.2} .0L${i * 0.04} .26`, 0.7, P.yellow); });
  both(g, (s) => {
    const skin = P.skin; band(g, "M.38 .1L.42 .0L.37 -.05", 0.028, skin); band(g, s < 0 ? "M.33 .1L.31 .0L.36 -.05" : "M.35 .1L.33 .02L.37 -.05", 0.028, skin);
    fill(g, "M.33 -.06L.41 -.06L.42 .01L.32 .015Z", P.white, 0.8); fill(g, s < 0 ? "M.35 -.06L.4 -.06L.45 -.16L.37 -.18Z" : "M.34 -.06L.4 -.06L.4 -.17L.32 -.17Z", skin, 0.9);
    if (s < 0) { band(g, "M.4 -.16L.32 -.07L.25 .035", 0.018, skin); circ(g, 0.43, -0.21, 0.036, P.black); fill(g, "M.4 -.235L.39 -.2L.41 -.185L.43 -.2Z", skin, 0.6); }
    else { band(g, "M.35 -.15L.27 -.08L.25 .035", 0.018, skin); circ(g, 0.355, -0.215, 0.036, skin); fill(g, "M.325 -.23L.31 -.205L.33 -.2Z", skin, 0.6); dot(g.c, 0.335, -0.22, 0.005, P.black); }
  });
};
/** The union of the Two Lands: the windpipe-and-lungs sign, the lily of the south and the papyrus of the north tied
 *  round it. */
const twoLands: Draw = (g) => {
  const P = g.P;
  both(g, (s) => {
    band(g, "M.01 .1Q.14 .14 .2 -.02M.01 .1Q.2 .1 .29 -.09M.01 .1Q.26 .04 .39 -.15", 0.013, P.green);
    for (const [x, y] of [[0.2, -0.02], [0.29, -0.09], [0.39, -0.15]]) if (s < 0) { fill(g, `M${x} ${y}Q${x - 0.05} ${y - 0.03} ${x - 0.055} ${y - 0.075}Q${x - 0.02} ${y - 0.06} ${x} ${y - 0.09}Q${x + 0.02} ${y - 0.06} ${x + 0.055} ${y - 0.075}Q${x + 0.05} ${y - 0.03} ${x} ${y}Z`, P.blue, 0.8); } else fill(g, `M${x} ${y}L${x - 0.05} ${y - 0.07}Q${x} ${y - 0.1} ${x + 0.05} ${y - 0.07}Z`, P.green, 0.8);
  });
  fill(g, "M-.022 -.24L.022 -.24L.022 .08L-.022 .08Z", P.white); for (let y = -0.21; y < 0.06; y += 0.035) thin(g, `M-.022 ${y}L.022 ${y}`, 1);
  fill(g, "M0 .05Q-.13 .03 -.13 .16Q-.1 .27 0 .24Q.1 .27 .13 .16Q.13 .03 0 .05Z", P.red); fill(g, "M-.045 .07L.045 .07L.045 .12L-.045 .12Z", P.gold);
};

// ================================================================================================ FLOOR 5, the Barque of Ra
const sunBark: Draw = (g) => {
  // the sun's own boat, the disc riding in it alone
  const P = g.P;
  for (const [x, y] of [[-0.3, -0.2], [0.3, -0.22], [-0.17, -0.25], [0.18, -0.26], [0.4, -0.08], [-0.42, -0.1]]) star(g, x, y, 0.022, P.yellow);
  circ(g, 0, -0.07, 0.13, P.red); circ(g, 0, -0.07, 0.095, mixHex(P.red, P.gold, 0.4), 0.6);
  fill(g, "M-.45 -.1Q-.4 -.12 -.37 -.08Q-.35 .08 -.2 .09L.2 .09Q.35 .08 .36 -.12Q.4 -.17 .46 -.12Q.4 -.1 .41 -.04Q.38 .17 .22 .17L-.22 .17Q-.38 .16 -.42 -.03Q-.42 -.08 -.45 -.1Z", P.gold);
  thin(g, "M-.36 .06Q-.3 .13 -.2 .13L.2 .13Q.32 .13 .37 .02", 2.4, P.blue); fill(g, "M-.26 .09L-.26 -.02L-.2 -.02L-.2 .09Z", P.blue, 0.8); band(g, "M-.24 .0L-.36 .24", 0.014, P.ochre); fill(g, "M.23 .09L.24 .0L.29 -.02L.28 .09Z", P.green, 0.8);
  bar(g, -0.48, 0.2, 0.96, 0.06, P.blue); for (let i = 0; i < 9; i++) star(g, -0.42 + i * 0.105, 0.23, 0.02, P.yellow);
};
const moonStand: Draw = (g) => {
  // the moon, old in the arms of the new, on its own stand, a baboon's prayer of stars round it
  const P = g.P;
  const cres = "M-.2 -.13Q-.2 .11 0 .11Q.2 .11 .2 -.13Q.13 .03 0 .03Q-.13 .03 -.2 -.13Z"; circ(g, 0, -0.09, 0.115, mixHex(P.grey, P.blue, 0.35)); fill(g, cres, P.white); glow(g, 0, 0, 0.25, 0.4, "#fff4cf");
  thin(g, "M-.05 -.14Q-.02 -.17 .02 -.14M.03 -.08Q.06 -.1 .08 -.07", 1.2);
  fill(g, "M-.02 .11L.02 .11L.03 .22L-.03 .22Z", P.gold); fill(g, "M-.13 .22L.13 .22L.16 .26L-.16 .26Z", P.gold);
  both(g, () => { fill(g, "M.03 .2Q.14 .2 .19 .13Q.21 .19 .14 .22Z", P.blue, 0.8); for (const [x, y, r] of [[0.32, -0.2, 0.05], [0.4, -0.05, 0.034], [0.3, 0.06, 0.04], [0.41, 0.17, 0.028]]) star(g, x, y, r, P.yellow, 5, 0.6); });
};
const taweret: Draw = (g) => {
  // the hippopotamus of the northern sky, on end, leaning on her mooring post: a figure made of stars
  const P = g.P, hide = mixHex(P.blue, P.black, 0.25);
  band(g, "M.24 .25L.24 -.05", 0.026, P.red); fill(g, "M.24 -.13L.29 -.05L.19 -.05Z", P.gold);
  fill(g, "M-.16 -.1Q-.28 .02 -.22 .2L-.28 .25L-.15 .22Q-.1 .12 -.1 .0Z", P.green); thin(g, "M-.21 -.02L-.12 .02M-.24 .06L-.12 .07M-.24 .13L-.13 .13", 1.4);
  fill(g, "M-.05 .25L-.09 .12Q-.16 -.02 -.08 -.13Q-.09 -.2 -.03 -.22L.0 -.265L.02 -.225Q.1 -.24 .17 -.18L.19 -.12Q.16 -.09 .08 -.1Q.14 .0 .13 .1L.08 .18L.1 .25Z", hide);
  fill(g, "M.04 .0Q.13 .04 .08 .1Q.03 .06 .04 .0Z", mixHex(hide, P.white, 0.3), 0.7); band(g, "M.01 -.07L.12 -.02L.23 -.03", 0.034, hide); dot(g.c, 0.17, -0.15, 0.006, P.white); beastEye(g, 0.06, -0.18, 0.7, false); thin(g, "M.18 -.125L.1 -.13", 1, P.white);
  const st = [[-0.02, -0.19], [0.14, -0.14], [-0.06, -0.06], [0.22, -0.03], [-0.07, 0.07], [0.08, 0.13], [0.03, 0.22]]; g.c.lineWidth = curLW(g); g.c.strokeStyle = rgba(P.yellow, 0.7); g.c.stroke(new Path2D(`M${st[0]}L${st[1]}L${st[2]}L${st[3]}M${st[2]}L${st[4]}L${st[5]}L${st[6]}`)); st.forEach(([x, y]) => star(g, x, y, 0.028, P.yellow));
  for (const [x, y, r] of [[-0.38, -0.16, 0.034], [-0.42, 0.05, 0.024], [0.38, -0.2, 0.03], [0.41, 0.08, 0.034]]) star(g, x, y, r, P.yellow, 5, 0.5);
};
const skySign: Draw = (g) => {
  // the sky as the scribes wrote it, a vault on two horns, its stars let down on cords
  const P = g.P;
  const p = "M-.46 -.18L-.42 -.24L.42 -.24L.46 -.18L.46 -.06L.39 -.14L-.39 -.14L-.46 -.06Z"; fill(g, p, P.blue); within(g, p, () => { for (let i = 0; i < 10; i++) star(g, -0.37 + i * 0.082, -0.19, 0.024, P.yellow); });
  [0.14, 0.27, 0.18, 0.33, 0.21, 0.29, 0.12].forEach((L, i) => { const x = -0.315 + i * 0.105, y = -0.14 + L; thin(g, `M${x} -.14L${x} ${y}`, 1.6, P.ochre); star(g, x, y + 0.03, i % 2 ? 0.052 : 0.04, i % 2 ? P.gold : P.white, 5, 0.8); if (i % 2) circ(g, x, y + 0.03, 0.012, P.red, 0.5); });
  fill(g, "M-.07 .26Q0 .19 .07 .26Z", P.green);
};
const falconArch: Draw = (g) => {
  // Horus of the horizon, his wings bent down round the evening sun like the two sides of a shrine
  const P = g.P, dark = mixHex(P.blue, P.black, 0.35);
  both(g, () => {
    for (let i = 0; i < 9; i++) { const t = i / 8, x = 0.15 + 0.27 * t, y = -0.13 + 0.1 * t * t; put(g, x, y, 1.48 - 0.5 * t, () => fill(g, `M0 -.024L${0.36 - 0.1 * t} -.026Q${0.41 - 0.1 * t} 0 ${0.36 - 0.1 * t} .024L0 .022Z`, i % 2 ? P.green : P.blue, 0.8)); }
    fill(g, "M.03 -.16Q.2 -.27 .36 -.17Q.45 -.1 .46 .0Q.4 -.06 .33 -.07Q.2 -.1 .04 -.05Z", P.red); thin(g, "M.06 -.13Q.2 -.21 .34 -.13Q.4 -.1 .43 -.04", 2.6, P.gold);
  });
  circ(g, 0, 0.13, 0.105, P.red); circ(g, 0, 0.13, 0.075, mixHex(P.red, P.gold, 0.45), 0.6);
  both(g, () => band(g, "M.03 -.02L.055 .03M.055 .03L.085 .04M.055 .03L.05 .055", 0.012, P.yellow));
  fill(g, "M-.055 -.13Q0 -.17 .055 -.13Q.07 -.03 0 .02Q-.07 -.03 -.055 -.13Z", P.white); for (const [x, y] of [[0, -0.09], [-0.025, -0.06], [0.025, -0.06], [0, -0.03]]) dot(g.c, x, y, 0.008, P.red);
  fill(g, "M-.04 -.13Q-.06 -.23 .01 -.25Q.07 -.25 .08 -.2L.105 -.17L.08 -.155Q.06 -.13 .03 -.125Z", dark); fill(g, "M.078 -.2L.108 -.168L.085 -.155Z", P.yellow, 0.5); beastEye(g, 0.04, -0.2, 0.8, false);
};
const khepriBoat: Draw = (g) => {
  // the beetle seen from above, at the hour before dawn, in a boat of reeds lifted out of the water by two arms
  const P = g.P, shell = mixHex(P.blue, P.black, 0.4);
  fill(g, "M-.4 -.06Q-.34 .03 -.2 .04L.2 .04Q.34 .03 .4 -.06Q.38 .1 .2 .11L-.2 .11Q-.38 .1 -.4 -.06Z", P.green); for (let i = 0; i < 9; i++) thin(g, `M${-0.28 + i * 0.07} .04L${-0.28 + i * 0.07} .11`, 1.8, P.yellow);
  for (const s of [-1, 1]) { band(g, `M${s * 0.05} -.08Q${s * 0.12} -.12 ${s * 0.09} -.2M${s * 0.06} -.04L${s * 0.14} -.03M${s * 0.05} .0Q${s * 0.12} .02 ${s * 0.14} .05`, 0.012, shell); }
  fill(g, "M-.07 .03Q-.09 -.08 0 -.09Q.09 -.08 .07 .03Q0 .07 -.07 .03Z", shell); thin(g, "M0 -.07L0 .045M-.07 -.05Q0 -.03 .07 -.05", 1.2, P.gold); circ(g, 0, -0.105, 0.03, shell);
  circ(g, 0, -0.205, 0.065, P.red);
  both(g, () => { band(g, "M.03 .26Q.23 .26 .25 .12", 0.028, P.skin); fill(g, "M.235 .13L.22 .09L.27 .085L.265 .13Z", P.skin, 0.8); }); bar(g, -0.2, 0.235, 0.4, 0.03, P.blue); ripple(g, -0.44, -0.27, 0.22, P.blue, 0.014); ripple(g, 0.28, 0.44, 0.22, P.blue, 0.014);
};
const apep: Draw = (g) => {
  // the serpent of the dark, struck through at the seventh hour
  const P = g.P;
  band(g, "M-.44 .16Q-.36 -.0 -.26 .1Q-.16 .22 -.08 .06Q.0 -.1 .1 .06Q.18 .2 .28 .08Q.34 -.02 .28 -.1", 0.06, mixHex(P.green, P.black, 0.3));
  g.c.lineCap = "butt"; g.c.setLineDash([0.022, 0.034]); g.c.lineWidth = 0.05; g.c.strokeStyle = P.yellow; g.c.stroke(D("M-.44 .16Q-.36 -.0 -.26 .1Q-.16 .22 -.08 .06Q.0 -.1 .1 .06Q.18 .2 .28 .08Q.34 -.02 .28 -.1")); g.c.setLineDash([]);
  fill(g, "M.24 -.1Q.24 -.19 .32 -.18L.43 -.15L.33 -.125L.42 -.09Q.32 -.05 .24 -.1Z", mixHex(P.green, P.black, 0.3)); circ(g, 0.305, -0.145, 0.014, P.red, 0.6); thin(g, "M.36 -.12L.46 -.12L.48 -.14M.46 -.12L.48 -.1", 1.4, P.red);
  band(g, "M-.24 -.28L.04 .24", 0.014, P.ochre); fill(g, "M.035 .27L-.01 .17L.05 .15Z", P.gold); for (const [x, y] of [[-0.02, 0.1], [0.05, 0.02], [-0.07, 0.02]]) circ(g, x, y, 0.012, P.red, 0);
  for (const [x, y] of [[-0.38, -0.12], [-0.06, -0.2], [0.12, -0.22], [0.1, -0.1]]) star(g, x, y, 0.024, P.yellow);
};
const hours: Draw = (g) => {
  // the twelve hours of the night in their ring, and the hour that it is
  const P = g.P;
  circ(g, 0, -0.01, 0.25, mixHex(P.blue, P.black, 0.45)); thin(g, ring(0, -0.01, 0.235), 1.6, P.gold); thin(g, ring(0, -0.01, 0.13), 1.4, P.gold);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU - Math.PI / 2, x = Math.cos(a) * 0.183, y = -0.01 + Math.sin(a) * 0.183; if (i === 7) { circ(g, x, y, 0.036, P.red, 0.7); } star(g, x, y, i === 7 ? 0.034 : 0.026, i === 7 ? P.white : P.yellow); const b = a + TAU / 24; thin(g, new Path2D(`M${Math.cos(b) * 0.13} ${-0.01 + Math.sin(b) * 0.13}L${Math.cos(b) * 0.235} ${-0.01 + Math.sin(b) * 0.235}`), 1, P.gold); }
  fill(g, "M-.05 .07Q-.07 -.03 -.03 -.06Q-.04 -.09 0 -.1Q.04 -.09 .03 -.06Q.07 -.03 .05 .07Z", P.gold, 0.8); dot(g.c, 0, -0.075, 0.012, P.black);
  both(g, () => { band(g, "M.3 .25Q.42 .0 .3 -.24", 0.014, P.green); for (let i = 0; i < 6; i++) band(g, `M${0.335 + 0.02 * Math.sin((i / 5) * 3.1)} ${0.17 - i * 0.07}l.03 -.015`, 0.01, P.green); });
};
const ramDisc: Draw = (g) => {
  // the sun by night has a ram's head: it looks out of its disc, the flat horns run out to either side
  const P = g.P, coat = mixHex(P.ochre, P.white, 0.4);
  circ(g, 0, 0.0, 0.235, P.gold); circ(g, 0, 0, 0.2, P.red, 0.8);
  fill(g, "M-.12 .19L-.13 -.02Q-.1 -.14 .02 -.13L.13 -.05Q.2 .0 .19 .05Q.15 .09 .09 .065L.03 .06Q.04 .13 .06 .185Q-.03 .215 -.12 .19Z", coat);
  band(g, "M-.02 -.12Q.08 -.2 .2 -.16Q.3 -.12 .44 -.18M-.05 -.12Q-.16 -.2 -.26 -.16Q-.34 -.12 -.46 -.18", 0.03, mixHex(P.ochre, P.black, 0.35)); thin(g, "M.1 -.18L.1 -.15M.18 -.175L.18 -.145M.26 -.155L.27 -.13M-.13 -.18L-.13 -.15M-.22 -.175L-.21 -.145", 1.2);
  fill(g, "M-.09 -.07Q-.2 -.07 -.22 -.01Q-.14 .02 -.07 -.03Z", coat, 0.8); beastEye(g, 0.035, -0.055, 1.2, false); thin(g, "M.18 .055L.12 .045", 1.4); dot(g.c, 0.165, 0.015, 0.007, P.black); fill(g, "M.03 .07L.045 .16L.075 .07Z", P.blue, 0.7);
  thin(g, "M-.12 .13L.045 .13M-.12 .16L.05 .16", 2, P.blue);
};
const nightGate: Draw = (g) => {
  // a gate of the night, its two leaves of flame, the snake that keeps it standing on its tail
  const P = g.P;
  fill(g, "M-.3 .26L-.27 -.2L.27 -.2L.3 .26L.2 .26L.18 -.1L-.18 -.1L-.2 .26Z", P.white); fill(g, "M-.33 -.2L.33 -.2L.35 -.27Q0 -.25 -.35 -.27Z", P.blue); for (let i = 0; i < 7; i++) fill(g, new Path2D(`M${-0.27 + i * 0.09 - 0.022} -.2L${-0.27 + i * 0.09} -.25L${-0.27 + i * 0.09 + 0.022} -.2Z`), P.red, 0.4);
  bar(g, -0.183, -0.1, 0.366, 0.36, mixHex(P.blue, P.black, 0.6));
  both(g, () => { fill(g, "M.18 .26L.18 -.06Q.12 -.0 .15 .06Q.07 .08 .12 .15Q.05 .18 .08 .26Z", P.red, 0.8); fill(g, "M.18 .26L.18 .06Q.15 .1 .16 .14Q.11 .17 .13 .26Z", P.yellow, 0.4); for (let i = 0; i < 5; i++) bar(g, 0.215 + (i % 2) * 0.004, -0.06 + i * 0.062, 0.05, 0.03, [P.red, P.blue, P.green][i % 3]); });
  band(g, "M-.05 .24Q.05 .22 .02 .16Q-.05 .1 .0 .04Q.03 .0 .0 -.03", 0.024, P.green); fill(g, "M-.02 -.03Q-.02 -.075 .03 -.07L.06 -.045L.02 -.02Z", P.green, 0.8); dot(g.c, 0.02, -0.05, 0.006, P.white);
};

// ================================================================================================ FLOOR 6, the Crystal Sanctum
const cluster: Draw = (g) => {
  // a nest of crystals set in a basket, as if it were fruit
  const P = g.P;
  crystal(g, -0.13, 0.12, 0.2, 0.06, -0.75); crystal(g, 0.14, 0.12, 0.22, 0.06, 0.7); crystal(g, -0.08, 0.12, 0.3, 0.075, -0.35, mixHex(P.white, "#b48ad8", 0.4)); crystal(g, 0.09, 0.12, 0.27, 0.07, 0.33); crystal(g, 0, 0.13, 0.4, 0.09, 0);
  fill(g, "M-.27 .1L.27 .1Q.24 .25 .1 .26L-.1 .26Q-.24 .25 -.27 .1Z", P.ochre); within(g, "M-.27 .1L.27 .1Q.24 .25 .1 .26L-.1 .26Q-.24 .25 -.27 .1Z", () => { for (let i = 0; i < 4; i++) for (let k = 0; k < 14; k++) bar(g, -0.28 + k * 0.042 + (i % 2) * 0.021, 0.115 + i * 0.038, 0.021, 0.024, i % 2 ? P.red : P.yellow); });
  glow(g, 0, -0.05, 0.3, 0.5);
  for (const [x, y, r] of [[-0.36, -0.12, 0.035], [0.34, -0.18, 0.045], [0.4, 0.04, 0.026]]) { star(g, x, y, r, P.white, 4); glow(g, x, y, r * 2, 0.6); }
};
const prism: Draw = (g) => {
  // a stone hung in the roof's one beam: it lets the light down in three colours, each on its own stone
  const P = g.P, cols = [["#d2402e", -0.29], ["#4cae50", 0], ["#3a76c8", 0.29]] as const;
  fill(g, "M-.035 -.28L.035 -.28L.06 -.14L-.06 -.14Z", rgba("#fff6da", 0.75), 0);
  for (const [col, x] of cols) { fill(g, `M${x * 0.12 - 0.03} -.02L${x * 0.12 + 0.03} -.02L${x + 0.08} .2L${x - 0.08} .2Z`, rgba(col, 0.6), 0); fill(g, `M${x - 0.1} .2L${x + 0.1} .2L${x + 0.085} .26L${x - 0.085} .26Z`, mixHex(P.white, col, 0.25), 0.9); fill(g, ring(x, 0.2, 0.08, 0.014), col, 0.6); }
  both(g, () => band(g, "M.09 -.1Q.24 -.12 .26 -.27", 0.012, P.gold));
  const p = "M-.1 -.14L.1 -.14L.14 -.07L.05 .03L-.05 .03L-.14 -.07Z"; fill(g, p, mixHex(P.white, TEAL, 0.3)); fill(g, "M.1 -.14L.14 -.07L.05 .03L.04 -.07ZM-.05 .03L-.04 -.07L.04 -.07L.05 .03Z", rgba("#2c6e7c", 0.35), 0.8); thin(g, "M-.1 -.14L-.04 -.07L-.14 -.07", 1); shine(g, p, 0.4); glow(g, 0, -0.06, 0.2, 0.6);
};
const crystalKa: Draw = (g) => {
  // the two arms of the ka hold up a stone instead of a soul
  const P = g.P;
  const p = "M-.27 .24L-.27 .16L-.2 .16L-.21 -.04L-.27 -.12L-.27 -.17L-.235 -.14L-.23 -.2L-.205 -.145L-.18 -.2L-.17 -.14L-.13 -.16L-.145 -.05L-.13 .12Q0 .15 .13 .12L.145 -.05L.13 -.16L.17 -.14L.18 -.2L.205 -.145L.23 -.2L.235 -.14L.27 -.17L.27 -.12L.21 -.04L.2 .16L.27 .16L.27 .24Z"; fill(g, p, P.skin); fill(g, "M-.3 .16L.3 .16L.3 .25L-.3 .25Z", P.gold);
  for (let i = 0; i < 7; i++) bar(g, -0.27 + i * 0.08, 0.18, 0.055, 0.05, i % 2 ? P.blue : P.red); both(g, () => { bar(g, 0.133, 0.0, 0.075, 0.03, P.gold); bar(g, 0.133, 0.035, 0.075, 0.012, P.blue); });
  put(g, 0, -0.03, 0, () => { fill(g, "M0 -.22L.075 -.1L.06 .04L0 .11L-.06 .04L-.075 -.1Z", mixHex(P.white, TEAL, 0.4)); fill(g, "M0 -.22L.075 -.1L.02 -.08ZM.02 -.08L.06 .04L0 .11Z", mixHex(P.white, "#1c6a76", 0.5), 0.7); thin(g, "M-.075 -.1L.02 -.08L.075 -.1M.02 -.08L0 .11", 0.9); shine(g, "M0 -.22L.075 -.1L.06 .04L0 .11L-.06 .04L-.075 -.1Z", 0.4); glow(g, 0, -0.05, 0.24, 0.8); });
};
const scorpion: Draw = (g) => {
  // Serqet's scorpion, the sting of it a splinter of light
  const P = g.P, sh = mixHex(P.red, P.black, 0.45);
  for (let i = 0; i < 4; i++) { const x = -0.06 + i * 0.055; band(g, `M${x} .1L${x - 0.05 + i * 0.012} .16L${x - 0.08 + i * 0.03} .25`, 0.014, sh); }
  band(g, "M.13 .07Q.2 .0 .26 .03L.34 .04M.12 .1Q.2 .16 .28 .13L.33 .14", 0.02, sh); fill(g, "M.31 .02Q.36 -.04 .45 -.02L.38 .03L.46 .05Q.38 .1 .32 .06Z", sh); fill(g, "M.31 .12Q.35 .08 .43 .12L.36 .145L.42 .18Q.34 .2 .31 .16Z", sh);
  const seg = [[-0.14, 0.08, 0.055], [-0.225, 0.05, 0.05], [-0.29, -0.01, 0.045], [-0.32, -0.085, 0.041], [-0.295, -0.16, 0.037], [-0.225, -0.21, 0.034]]; for (const [x, y, r] of seg) circ(g, x, y, r, sh);
  for (const [x, y] of seg) dot(g.c, x, y, 0.012, P.gold);
  fill(g, "M-.13 .02Q.0 -.02 .12 .02Q.17 .06 .15 .1Q.05 .16 -.13 .14Z", sh); for (let i = 0; i < 4; i++) thin(g, `M${-0.08 + i * 0.05} .01Q${-0.06 + i * 0.05} .08 ${-0.08 + i * 0.05} .145`, 1.4, P.gold); dot(g.c, 0.12, 0.05, 0.01, P.white);
  crystal(g, -0.19, -0.215, 0.14, 0.045, 1.95); glow(g, -0.08, -0.17, 0.1, 1);
};
const obelisks: Draw = (g) => {
  // three needles of quartz, a thread of light run from point to point
  const P = g.P;
  for (const [x, h, w] of [[-0.29, 0.3, 0.085], [0.29, 0.34, 0.09], [0, 0.46, 0.11]]) { const p = `M${x - w / 2} .2L${x - w * 0.34} ${0.2 - h + w}L${x} ${0.2 - h}L${x + w * 0.34} ${0.2 - h + w}L${x + w / 2} .2Z`; fill(g, p, mixHex(P.white, "#a894cc", 0.35)); g.c.fillStyle = rgba("#4a3f74", 0.4); g.c.fill(D(`M${x + w * 0.08} .2L${x + w * 0.04} ${0.2 - h + w}L${x} ${0.2 - h}L${x + w * 0.34} ${0.2 - h + w}L${x + w / 2} .2Z`)); thin(g, `M${x - w * 0.34} ${0.2 - h + w}L${x + w * 0.34} ${0.2 - h + w}`, 1); for (let i = 0; i < 4; i++) sign(g, x - w * 0.12, 0.2 - h + w + 0.04 + i * 0.052, 0.045, (i * 5 + Math.round(h * 100)) % 18, P.blue, false); fill(g, `M${x - w * 0.8} .2L${x + w * 0.8} .2L${x + w * 0.8} .25L${x - w * 0.8} .25Z`, P.gold); }
  thin(g, "M-.29 -.1Q-.16 -.1 0 -.26Q.16 -.12 .29 -.14", 3, P.line); thin(g, "M-.29 -.1Q-.16 -.1 0 -.26Q.16 -.12 .29 -.14", 1.6, TEAL); for (const [x, y] of [[-0.29, -0.1], [0, -0.26], [0.29, -0.14]]) lit(g, x, y, 0.018, 0.9);
};
const oryx: Draw = (g) => {
  // an oryx's mask, full face; its horns have turned to glass
  const P = g.P;
  both(g, () => { const p = "M.03 -.08L.075 -.09L.2 -.29Z"; fill(g, p, mixHex(P.white, TEAL, 0.45)); for (let i = 0; i < 5; i++) thin(g, `M${0.05 + i * 0.02} ${-0.1 - i * 0.03}L${0.09 + i * 0.02} ${-0.115 - i * 0.03}`, 0.9); shine(g, p, 0.4); glow(g, 0.19, -0.27, 0.06, 0.8); fill(g, "M.09 -.06Q.2 -.12 .27 -.05Q.2 -.0 .1 -.02Z", mixHex(P.ochre, P.white, 0.4)); fill(g, "M.13 -.05Q.19 -.075 .23 -.05Q.19 -.025 .13 -.035Z", P.black, 0.4); });
  const p = "M-.1 -.07Q0 -.13 .1 -.07Q.12 .02 .075 .1L.06 .2Q0 .27 -.06 .2L-.075 .1Q-.12 .02 -.1 -.07Z"; fill(g, p, P.white); within(g, p, () => { g.c.fillStyle = P.black; g.c.fill(D("M-.045 -.12L.045 -.12L.02 -.02L-.02 -.02ZM-.03 .05L.03 .05L.045 .17L-.045 .17ZM.055 -.04L.1 .02L.085 .14L.06 .06ZM-.055 -.04L-.1 .02L-.085 .14L-.06 .06Z")); });
  both(g, () => { beastEye(g, 0.068, -0.02, 0.9, false); dot(g.c, 0.022, 0.205, 0.009, P.black); });
  both(g, (s) => { band(g, "M.1 .24Q.3 .22 .37 .04", 0.012, P.gold); for (let i = 0; i < 4; i++) crystal(g, 0.2 + i * 0.053, 0.215 - i * i * 0.017, 0.07, 0.026, 0.4 + 0.2 * i + 0 * s); });
};
const glassLotus: Draw = (g) => {
  // a papyrus head cut from stone, every facet a different blue, water-lines breaking to right angles under it
  const P = g.P, tones = [P.blue, mixHex(P.blue, "#ffffff", 0.45), mixHex(P.green, "#ffffff", 0.25), mixHex(P.blue, P.black, 0.3)];
  fill(g, "M-.02 .14L-.03 -.02L.03 -.02L.02 .14Z", P.green);
  const tips = [[-0.34, -0.16], [-0.24, -0.235], [-0.09, -0.27], [0.09, -0.27], [0.24, -0.235], [0.34, -0.16]];
  for (let i = 0; i < 5; i++) { const [a, b] = tips[i], [c2, d] = tips[i + 1], mx = (a + c2) / 2 * 0.45, my = (b + d) / 2 * 0.45 - 0.0; fill(g, `M0 .02L${a} ${b}L${mx} ${my}Z`, tones[i % 4], 0.8); fill(g, `M0 .02L${mx} ${my}L${c2} ${d}Z`, tones[(i + 1) % 4], 0.8); fill(g, `M${a} ${b}L${mx} ${my}L${c2} ${d}Z`, tones[(i + 2) % 4], 0.8); }
  for (const [x, y] of tips) lit(g, x, y, 0.011, 0.7);
  thin(g, "M-.02 .1L-.16 .1L-.2 .14L-.4 .14M-.02 .13L-.12 .13L-.16 .17L-.3 .17L-.34 .21L-.46 .21M.02 .1L.16 .1L.2 .14L.4 .14M.02 .13L.12 .13L.16 .17L.3 .17L.34 .21L.46 .21M0 .14L0 .25", 2.2, P.blue); for (const [x, y] of [[-0.4, 0.14], [-0.46, 0.21], [0.4, 0.14], [0.46, 0.21], [0, 0.25]]) circ(g, x, y, 0.016, P.gold, 0.8);
};
const ouroboros: Draw = (g) => {
  // a serpent of glass beads with its tail in its mouth, and in the ring a stone that is also an eye
  const P = g.P;
  for (let i = 0; i < 26; i++) { const a = -0.6 + (i / 26) * (TAU - 0.35), r = 0.205, k = 0.022 + 0.014 * (i / 26); circ(g, Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.02, k, i % 3 ? mixHex(P.green, "#ffffff", 0.2) : P.gold, 0.8); }
  put(g, 0.2, -0.165, 0.75, () => { fill(g, "M-.07 -.035Q-.02 -.07 .05 -.03L.085 .0L.05 .03Q-.02 .07 -.07 .03Z", P.green); dot(g.c, 0.015, -0.025, 0.009, P.red); dot(g.c, 0.015, 0.025, 0.009, P.red); });
  const p = "M-.14 .0L-.05 -.1L.05 -.1L.14 .0L.05 .1L-.05 .1Z"; fill(g, p, mixHex(P.white, TEAL, 0.4)); thin(g, "M-.05 -.1L-.03 -.03L.03 -.03L.05 -.1M-.05 .1L-.03 .03L.03 .03L.05 .1M-.14 0L-.03 -.03L-.03 .03ZM.14 0L.03 -.03L.03 .03Z", 0.9); circ(g, 0, 0, 0.026, P.black, 0); shine(g, p, 0.4); glow(g, 0, 0, 0.2, 0.7);
};
const geode: Draw = (g) => {
  // a stone broken open: rough outside, a night of points within
  const P = g.P, half = "M-.02 -.21Q-.2 -.25 -.3 -.12Q-.38 .03 -.29 .14Q-.18 .24 -.02 .2Z";
  both(g, (s) => { put(g, 0.03 * (s < 0 ? -1 : -1), 0.0, s < 0 ? 0.12 : 0.05, () => {
    fill(g, half, mixHex(P.ochre, P.grey, 0.6)); for (const [x, y] of [[-0.3, 0.0], [-0.27, -0.09], [-0.25, 0.13], [-0.14, -0.19]]) thin(g, `M${x} ${y}l.02 .015`, 1.2);
    fill(g, "M-.03 -.17Q-.17 -.2 -.23 -.09Q-.29 .02 -.22 .1Q-.14 .19 -.03 .16Z", P.white); fill(g, "M-.035 -.145Q-.15 -.17 -.2 -.08Q-.25 .02 -.19 .085Q-.12 .16 -.035 .135Z", "#6a4a9c", 0.7);
    for (let i = 0; i < 9; i++) { const a = 1.75 + i * 0.36, x = -0.05 + Math.cos(a) * 0.135, y = Math.sin(a) * 0.125; put(g, x, y, a - Math.PI / 2 + 0.0, () => fill(g, "M-.02 .0L0 -.06L.02 0Z", i % 2 ? "#b79ae0" : mixHex(TEAL, "#ffffff", 0.4), 0.5)); }
    glow(g, -0.08, 0, 0.13, 0.55, i2(s)); }); });
  bar(g, -0.4, 0.235, 0.8, 0.02, P.gold);
};
const i2 = (s: number) => (s < 0 ? TEAL : "#b79ae0");
const chime: Draw = (g) => {
  // a rack of ringing stones and the mallet that wakes them
  const P = g.P;
  band(g, "M-.38 .25L-.33 -.2M.38 .25L.33 -.2", 0.022, P.ochre); band(g, "M-.43 -.2L.43 -.2", 0.03, P.red); both(g, () => { fill(g, "M.42 -.24Q.5 -.2 .42 -.16Z", P.gold); fill(g, "M.32 .24L.44 .24L.45 .265L.31 .265Z", P.gold); });
  [0.3, 0.25, 0.33, 0.2, 0.27, 0.16].forEach((h, i) => { const x = -0.255 + i * 0.1; thin(g, `M${x} -.185L${x} -.14`, 1.4); const p = `M${x - 0.03} -.14L${x + 0.03} -.14L${x + 0.034} ${-0.14 + h * 0.8}L${x} ${-0.14 + h}L${x - 0.034} ${-0.14 + h * 0.8}Z`; fill(g, p, [mixHex(P.white, TEAL, 0.5), mixHex(P.white, "#a07ad0", 0.45)][i % 2]); thin(g, `M${x - 0.008} -.13L${x - 0.008} ${-0.16 + h * 0.8}`, 1.4, "#ffffff"); shine(g, p, i === 2 ? 0.8 : 0.22); if (i === 2) glow(g, x, 0.02, 0.17, 0.8); });
  put(g, 0.16, 0.17, -0.5, () => { band(g, "M-.12 0L.12 0", 0.012, P.ochre); fill(g, "M-.16 -.035L-.1 -.035L-.1 .035L-.16 .035Z", P.black); });
};
const quartzLamp: Draw = (g) => {
  // a lamp on a column of quartz: the flame is a stone, and three moths have come to it
  const P = g.P;
  fill(g, "M-.05 .25L-.035 .04L.035 .04L.05 .25Z", mixHex(P.white, "#a894cc", 0.35)); thin(g, "M.0 .25L.0 .04", 1); fill(g, "M-.1 .25L.1 .25L.1 .27L-.1 .27Z", P.gold);
  fill(g, "M-.17 -.04Q-.12 .06 0 .06Q.12 .06 .17 -.04Z", P.blue); bar(g, -0.17, -0.05, 0.34, 0.02, P.gold); fill(g, "M0 -.27L.055 -.15L.035 -.05L-.035 -.05L-.055 -.15Z", mixHex(P.white, "#ffce6a", 0.35)); thin(g, "M0 -.27L.012 -.14L0 -.05M-.055 -.15L.012 -.14L.055 -.15", 0.9); glow(g, 0, -0.14, 0.26, 0.9, "#ffd98a");
  for (const [x, y, a, k] of [[-0.29, -0.15, 0.6, 1], [0.27, -0.2, -0.7, 0.8], [0.34, 0.06, -1.2, 1.1]]) put(g, x, y, a, () => { both(g, () => { fill(g, "M.0 -.02Q.05 -.09 .1 -.07Q.1 -.01 .0 .01Z", mixHex(P.white, "#a07ad0", 0.4), 0.8); fill(g, "M.0 .0Q.07 .01 .06 .06Q.02 .07 .0 .02Z", mixHex(P.white, TEAL, 0.4), 0.8); dot(g.c, 0.065, -0.05, 0.01, P.blue); thin(g, "M.004 -.03L.03 -.07", 0.8); }); fill(g, ring(0, 0, 0.01, 0.035), P.black, 0.6); }, k);
};

// ================================================================================================ FLOOR 7, the Hall of the Sleepers
const canopics: Draw = (g) => {
  // the four jars, and the four who keep them
  const P = g.P;
  bar(g, -0.46, 0.24, 0.92, 0.024, P.gold);
  for (let i = 0; i < 4; i++) { put(g, -0.33 + i * 0.22, 0.24, 0, () => {
    const p = "M-.055 0Q-.1 -.13 -.075 -.23L.075 -.23Q.1 -.13 .055 0Z"; fill(g, p, mixHex(P.white, P.ochre, 0.15 + 0.1 * (i % 2))); bar(g, -0.03, -0.18, 0.06, 0.13, rgba(P.gold, 0.5)); for (let k = 0; k < 2; k++) sign(g, 0, -0.15 + k * 0.06, 0.05, i * 3 + k * 4 + 1, P.blue, false); fill(g, "M-.08 -.23L.08 -.23L.075 -.25L-.075 -.25Z", P.blue, 0.8);
    if (i === 0) { fill(g, "M-.07 -.25Q-.09 -.4 0 -.42Q.07 -.41 .065 -.35L.075 -.32L.06 -.3L.04 -.25Z", P.black); fill(g, "M.0 -.25L.0 -.38Q.06 -.4 .065 -.35L.078 -.32L.06 -.3L.045 -.25Z", P.skin, 0.8); dot(g.c, 0.045, -0.345, 0.008, P.white); }
    if (i === 1) { fill(g, "M-.06 -.25Q-.08 -.4 0 -.41L.05 -.38L.11 -.33L.105 -.305L.05 -.3L.04 -.25Z", mixHex(P.grey, P.green, 0.3)); fill(g, "M.03 -.36L.11 -.33L.105 -.305L.04 -.31Z", mixHex(P.red, P.white, 0.3), 0.6); dot(g.c, 0.035, -0.36, 0.008, P.black); }
    if (i === 2) { fill(g, "M-.055 -.25L-.06 -.38L-.03 -.48L-.005 -.4L.03 -.375L.12 -.34L.12 -.32L.04 -.31L.03 -.25Z", P.black); dot(g.c, 0.02, -0.355, 0.008, P.gold); }
    if (i === 3) { fill(g, "M-.055 -.25Q-.08 -.4 0 -.41Q.055 -.41 .065 -.36L.09 -.325L.06 -.315L.04 -.29L.035 -.25Z", mixHex(P.blue, P.black, 0.3)); fill(g, "M.06 -.365L.092 -.325L.065 -.32Z", P.yellow, 0.5); dot(g.c, 0.035, -0.36, 0.009, P.white); }
  }); }
  lit(g, -0.285, -0.105, 0.007, 0.7); lit(g, 0.13, -0.115, 0.007, 0.7);
};
const lastFerry: Draw = (g) => {
  // the last crossing: the sleeper under a canopy, nobody at the oar
  const P = g.P;
  band(g, "M-.16 .08L-.16 -.12M.16 .08L.16 -.12M0 .08L0 -.12", 0.014, P.ochre); fill(g, "M-.23 -.11Q-.22 -.2 .0 -.21Q.22 -.2 .23 -.11Z", P.blue); for (let i = 0; i < 9; i++) star(g, -0.17 + i * 0.043, -0.15 - 0.012 * Math.sin(i * 0.39), 0.014, P.yellow); for (let i = 0; i < 11; i++) fill(g, new Path2D(`M${-0.21 + i * 0.042 - 0.015} -.11L${-0.21 + i * 0.042} -.075L${-0.21 + i * 0.042 + 0.015} -.11Z`), i % 2 ? P.red : P.white, 0.5);
  fill(g, "M-.14 .03L-.15 .06L.14 .06L.14 .03Z", P.gold); fill(g, "M-.13 .03Q-.13 -.02 -.06 -.02L.07 -.015Q.12 -.05 .15 -.02Q.15 .02 .12 .03Z", P.white); for (let i = 0; i < 6; i++) thin(g, `M${-0.1 + i * 0.03} -.02L${-0.085 + i * 0.03} .03`, 0.8); fill(g, "M.08 -.015Q.12 -.05 .15 -.02Q.15 .02 .12 .03L.09 .02Z", P.gold, 0.7); lit(g, 0.125, -0.012, 0.007);
  fill(g, "M-.46 -.17Q-.38 -.19 -.37 -.1Q-.36 .06 -.22 .08L.22 .08Q.36 .06 .37 -.1Q.38 -.19 .46 -.17Q.41 -.14 .42 -.05Q.4 .16 .22 .17L-.22 .17Q-.4 .16 -.42 -.05Q-.41 -.14 -.46 -.17Z", P.green); thin(g, "M-.4 -.05L-.36 -.06M-.39 -.01L-.35 -.03M.4 -.05L.36 -.06M.39 -.01L.35 -.03", 2, P.yellow);
  ripple(g, -0.48, 0.48, 0.21, P.blue, 0.016); ripple(g, -0.44, 0.44, 0.25, rgba(P.blue, 0.7), 0.012);
};
const mandrake: Draw = (g) => {
  // what makes them sleep: the mandrake, its fruit, its root that has grown arms and legs
  const P = g.P, root = mixHex(P.ochre, P.white, 0.25);
  fill(g, "M-.05 -.02Q-.09 .06 -.05 .1Q-.1 .16 -.14 .26L-.09 .25Q-.05 .18 .0 .16Q.05 .19 .06 .26L.11 .25Q.09 .15 .05 .1Q.09 .05 .05 -.02Z", root); band(g, "M-.06 .05Q-.13 .05 -.17 .1M.06 .05Q.14 .02 .19 .06", 0.016, root); thin(g, "M-.03 .02L-.02 .05M.02 .04L.035 .08M-.06 .17L-.09 .22M.05 .18L.07 .22", 1.2, mixHex(root, P.black, 0.4));
  for (const [a, L] of [[-2.95, 0.3], [-2.5, 0.27], [-0.64, 0.27], [-0.19, 0.3], [-2.0, 0.2], [-1.14, 0.2]]) put(g, 0, -0.02, a, () => { fill(g, `M0 -.02Q${L * 0.5} -.075 ${L} 0Q${L * 0.5} .055 0 .02Z`, P.green); thin(g, `M.02 0L${L * 0.85} 0`, 1); });
  for (const [x, y] of [[-0.13, -0.2], [0.0, -0.25], [0.13, -0.2]]) { band(g, `M0 -.03Q${x * 0.6} -.1 ${x} ${y + 0.04}`, 0.01, P.green); circ(g, x, y, 0.042, P.yellow); fill(g, `M${x - 0.03} ${y + 0.032}L${x} ${y - 0.0}L${x + 0.03} ${y + 0.032}Z`, P.green, 0.7); }
  bar(g, -0.45, 0.005, 0.32, 0.012, P.line); bar(g, 0.15, 0.005, 0.3, 0.012, P.line);
};
const mask: Draw = (g) => {
  // the face made to be known by when the other is gone; somebody is looking out of it
  const P = g.P;
  const nem = "M-.1 -.2Q0 -.28 .1 -.2Q.2 -.12 .24 .1L.13 .13L.12 .26L.05 .26L.06 .1L-.06 .1L-.05 .26L-.12 .26L-.13 .13L-.24 .1Q-.2 -.12 -.1 -.2Z"; fill(g, nem, P.gold);
  within(g, nem, () => both(g, () => { for (let i = 0; i < 9; i++) thin(g, `M.08 ${-0.17 + i * 0.045}L.27 ${-0.13 + i * 0.055}`, 3.4, P.blue); for (let i = 0; i < 5; i++) bar(g, 0.04, 0.12 + i * 0.03, 0.1, 0.014, P.blue); }));
  fill(g, "M-.095 -.13Q0 -.18 .095 -.13Q.11 .0 .055 .08Q0 .12 -.055 .08Q-.11 .0 -.095 -.13Z", mixHex(P.gold, "#ffffff", 0.25)); fill(g, "M-.022 .1L.022 .1L.028 .2L.0 .225L-.028 .2Z", P.blue);
  both(g, () => { fill(g, "M.015 -.045Q.045 -.075 .085 -.045Q.045 -.02 .015 -.045Z", P.black, 0.8); lit(g, 0.048, -0.046, 0.011, 0.9); thin(g, "M.012 -.085Q.05 -.105 .09 -.08M.085 -.045L.105 -.04", 2, P.blue); }); thin(g, "M-.01 -.02L-.014 .02L.014 .02L.01 -.02M-.03 .055Q0 .068 .03 .055", 1.3);
  band(g, "M-.022 -.16Q-.03 -.21 -.01 -.25", 0.018, P.green); fill(g, "M.005 -.16L.02 -.24L.05 -.25L.035 -.2Z", P.white, 0.7);
};
const owl: Draw = (g) => {
  // the owl, which is a letter, and is awake
  const P = g.P, br = mixHex(P.ochre, P.black, 0.25);
  fill(g, "M-.2 .06L-.34 .22L-.24 .24L-.1 .15Z", mixHex(br, P.black, 0.3));
  const p = "M-.02 -.13Q-.18 -.04 -.2 .1Q-.16 .22 .0 .22Q.12 .2 .13 .05Q.14 -.06 .1 -.13Z"; fill(g, p, mixHex(P.white, br, 0.35)); within(g, p, () => { for (let r = 0; r < 6; r++) for (let i = 0; i < 7; i++) thin(g, `M${-0.14 + i * 0.045 + (r % 2) * 0.02} ${-0.06 + r * 0.045}l0 .022`, 2, br); });
  fill(g, "M-.06 -.09Q-.2 .0 -.26 .19Q-.12 .17 -.04 .06Q.0 -.02 -.06 -.09Z", br); thin(g, "M-.1 .0Q-.14 .08 -.2 .15M-.06 .02Q-.1 .09 -.15 .14", 1.4, P.yellow);
  fill(g, "M-.14 -.13Q-.15 -.25 -.08 -.26Q.02 -.29 .12 -.26Q.19 -.25 .18 -.13Q.14 -.03 .02 -.03Q-.1 -.03 -.14 -.13Z", br); both(g, () => undefined);
  for (const x of [-0.05, 0.09]) { circ(g, x, -0.145, 0.068, mixHex(P.white, br, 0.15)); for (let i = 0; i < 10; i++) { const a = i * 0.628; thin(g, `M${x + Math.cos(a) * 0.045} ${-0.145 + Math.sin(a) * 0.045}L${x + Math.cos(a) * 0.063} ${-0.145 + Math.sin(a) * 0.063}`, 0.7); } circ(g, x, -0.145, 0.033, P.gold); circ(g, x, -0.145, 0.018, P.black, 0); lit(g, x + 0.005, -0.15, 0.008, 1); }
  fill(g, "M.005 -.13L.035 -.13L.02 -.075Z", P.yellow); for (const x of [0.0, 0.07]) band(g, `M${x} .21L${x} .25M${x - 0.02} .255L${x + 0.05} .255`, 0.013, P.yellow);
};
const batHang: Draw = (g) => {
  // a fruit bat asleep from the ceiling, wrapped in its own linen; its neighbour is not asleep
  const P = g.P, fur = mixHex(P.red, P.black, 0.45), skin = mixHex(P.black, P.blue, 0.25);
  bar(g, -0.46, -0.285, 0.92, 0.03, P.gold); for (let i = 0; i < 16; i++) bar(g, -0.45 + i * 0.058, -0.28, 0.03, 0.02, i % 2 ? P.blue : P.red);
  thin(g, "M-.27 -.26L-.27 -.21M-.23 -.26L-.23 -.21", 3, skin); fill(g, "M-.33 -.2Q-.25 -.24 -.17 -.2Q-.12 -.03 -.25 .13Q-.38 -.03 -.33 -.2Z", skin); thin(g, "M-.3 -.2Q-.31 -.04 -.25 .11M-.2 -.2Q-.17 -.04 -.25 .11M-.25 -.21L-.25 .1", 1.2, mixHex(skin, P.white, 0.35)); fill(g, "M-.3 .1Q-.25 .05 -.2 .1L-.215 .17Q-.25 .22 -.285 .17Z", fur); fill(g, "M-.3 .1L-.33 .06L-.285 .08ZM-.2 .1L-.17 .06L-.215 .08Z", fur, 0.7); thin(g, "M-.275 .14L-.26 .145M-.24 .145L-.225 .14", 1.6, P.white);
  thin(g, "M.1 -.26L.1 -.19M.15 -.26L.15 -.19", 3, skin);
  for (const s of [-1, 1]) put(g, 0.125, 0, 0, () => { g.c.scale(s, 1); const w = "M.02 -.15Q.14 -.17 .33 -.24Q.34 -.1 .31 .05Q.26 -.02 .22 .02Q.17 -.03 .12 .03Q.08 -.0 .03 .04Z"; if (s > 0 || true) { fill(g, w, skin); thin(g, "M.02 -.13L.33 -.24M.05 -.13Q.24 -.15 .31 .05M.05 -.12Q.17 -.12 .22 .02M.04 -.1Q.1 -.08 .12 .03", 1.4, mixHex(skin, P.white, 0.35)); } });
  fill(g, "M.09 -.2Q.125 -.22 .16 -.2Q.18 -.06 .15 .04L.1 .04Q.07 -.06 .09 -.2Z", fur); fill(g, "M.08 .03Q.125 -.0 .17 .03L.155 .11Q.125 .16 .095 .11Z", fur); fill(g, "M.085 .035L.045 -.0L.1 .015ZM.165 .035L.205 -.0L.15 .015Z", fur, 0.7); lit(g, 0.108, 0.07, 0.009, 0.8); lit(g, 0.142, 0.07, 0.009, 0.8);
  thin(g, "M-.25 .24Q.0 .2 .3 .25", 1.2, rgba(P.blue, 0.6));
};
const jackalCurl: Draw = (g) => {
  // the guardian himself has gone to sleep, nose under his tail, on a coffer with its bolts drawn
  const P = g.P;
  fill(g, "M-.36 .11L.36 .11L.33 .26L-.33 .26Z", P.white); fill(g, "M-.39 .11L.39 .11L.41 .07L-.41 .07Z", P.gold); for (let i = 0; i < 6; i++) sign(g, -0.26 + i * 0.104, 0.185, 0.085, i % 2 ? 10 : 6, i % 2 ? P.red : P.blue, false);
  const p = "M-.27 .07Q-.33 -.1 -.12 -.15Q.1 -.2 .24 -.08Q.32 .01 .26 .07Z"; fill(g, p, P.black); thin(g, "M-.1 .06Q-.13 -.06 -.24 -.06M.05 -.1Q.0 -.05 .02 .0", 1.5, P.gold);
  fill(g, "M.24 -.04Q.33 .02 .27 .075L-.02 .075Q-.06 .055 -.02 .035L.16 .03Q.22 .0 .24 -.04Z", P.black); 
  fill(g, "M.03 .05Q-.01 -.0 .05 -.05L.06 -.17L.11 -.075L.13 -.07L.18 -.17L.18 -.05Q.2 -.01 .15 .02L.0 .055Q-.02 .06 -.02 .04Z", mixHex(P.black, P.grey, 0.12)); thin(g, "M.095 -.015Q.115 .0 .14 -.02", 1.8, P.gold); fill(g, "M.17 .01L.2 -.05L.24 -.03L.2 .04Z", P.red, 0.6);
  for (const [x, y] of [[-0.3, -0.18], [-0.14, -0.23], [0.02, -0.24]]) star(g, x, y, 0.024, P.yellow);
};
const headrest: Draw = (g) => {
  // a sleeper's head on its rest, face to the ceiling, the moon coming up behind it: a longer head than there should be
  const P = g.P, skin = P.skin;
  circ(g, -0.14, -0.09, 0.15, mixHex(P.white, P.yellow, 0.3)); glow(g, -0.14, -0.09, 0.24, 0.3, "#fff4cf");
  fill(g, "M-.2 .26L.12 .26L.1 .22L-.0 .2L-.0 .1Q.07 .09 .11 .04L.08 .015Q-.03 .08 -.16 .015L-.19 .04Q-.14 .09 -.08 .1L-.08 .2L-.18 .22Z", P.ochre);
  fill(g, "M.17 .06Q.2 -.04 .28 -.06L.48 -.07L.48 .06Z", P.white); for (let i = 0; i < 6; i++) thin(g, `M${0.24 + i * 0.045} -.06L${0.225 + i * 0.05} .06`, 1, P.ochre);
  fill(g, "M.24 .05Q.04 .08 -.14 .05Q-.36 .04 -.42 -.03Q-.44 -.1 -.32 -.11Q-.16 -.12 -.03 -.115L.01 -.12L.055 -.185L.075 -.18L.08 -.125L.1 -.14L.115 -.125L.125 -.135L.14 -.12L.175 -.13Q.2 -.1 .2 -.06L.26 -.04Z", skin);
  thin(g, "M-.0 -.075Q.025 -.055 .05 -.08", 2.2, P.black); thin(g, "M-.03 -.09L-.02 -.1", 2, P.black); fill(g, "M-.04 -.02Q-.01 -.05 .02 -.02Q.0 .01 -.03 .005Z", skin, 1); fill(g, "M.175 .055L.21 -.06L.245 -.05L.225 .055Z", P.gold, 0.8);
  thin(g, "M-.38 -.05Q-.24 -.02 -.1 -.045M-.35 -.01Q-.22 .015 -.08 -.005", 1.2, mixHex(skin, P.black, 0.4)); for (let i = 0; i < 4; i++) lit(g, -0.33 + i * 0.07, -0.085, 0.009, 0.8);
};
const crocMummy: Draw = (g) => {
  // a crocodile in its wrappings, patterned like a basket, and the two small ones laid on it
  const P = g.P;
  const p = "M-.47 .1Q-.3 .0 -.05 -.02Q.1 -.05 .18 -.02L.3 .02L.45 .06Q.48 .09 .45 .12L.2 .16Q-.1 .18 -.47 .1Z"; fill(g, p, mixHex(P.white, P.ochre, 0.3));
  within(g, p, () => { for (let i = 0; i < 16; i++) { const x = -0.46 + i * 0.045; thin(g, `M${x} -.06L${x + 0.09} .2M${x + 0.09} -.06L${x} .2`, 2.2, i % 2 ? mixHex(P.ochre, P.black, 0.35) : P.ochre); } g.c.fillStyle = P.white; g.c.fill(D("M.17 -.1L.5 -.0L.5 .2L.17 .2Z")); for (let i = 0; i < 8; i++) thin(g, `M${0.19 + i * 0.035} -.05L${0.2 + i * 0.035} .2`, 1); });
  circ(g, 0.225, 0.035, 0.028, P.gold); lit(g, 0.225, 0.035, 0.011, 1); thin(g, "M.28 .085L.46 .09", 1.6); for (let i = 0; i < 6; i++) thin(g, `M${0.3 + i * 0.027} .076l0 .02`, 1.2);
  for (const [x, y, a] of [[-0.12, -0.075, -0.05], [0.06, -0.1, 0.06]]) put(g, x, y, a, () => { fill(g, "M-.13 .02Q-.05 -.03 .05 -.02L.13 .01Q.1 .035 .03 .035Q-.06 .04 -.13 .02Z", P.white); for (let i = 0; i < 6; i++) thin(g, `M${-0.08 + i * 0.03} -.02L${-0.07 + i * 0.03} .04`, 1.4, P.red); dot(g.c, 0.075, 0.002, 0.008, P.black); });
  fill(g, "M-.36 .19L.36 .19L.4 .25L-.4 .25Z", P.gold); for (let i = 0; i < 9; i++) bar(g, -0.33 + i * 0.075, 0.205, 0.045, 0.028, [P.blue, P.red, P.green][i % 3]); band(g, "M-.3 -.16Q-.2 -.22 -.1 -.16T.1 -.16T.3 -.16", 0.01, P.blue); circ(g, -0.34, -0.15, 0.024, P.red);
};
const falseDoor: Draw = (g) => {
  // the door only the dead can use; it stands a little open
  const P = g.P;
  fill(g, "M-.23 .26L-.21 -.2L.21 -.2L.23 .26Z", mixHex(P.red, P.ochre, 0.4)); fill(g, "M-.26 -.2L.26 -.2Q.3 -.27 .25 -.28L-.25 -.28Q-.3 -.27 -.26 -.2Z", P.gold); for (let i = 0; i < 12; i++) thin(g, `M${-0.22 + i * 0.04} -.2L${-0.22 + i * 0.04} -.27`, 2.4, i % 2 ? P.blue : P.red);
  fill(g, "M-.16 .26L-.155 -.15L.155 -.15L.16 .26Z", P.white); both(g, () => { for (let i = 0; i < 5; i++) sign(g, 0.125, -0.1 + i * 0.075, 0.05, i * 7 + 3, P.blue, i % 2 === 1); });
  fill(g, "M-.09 .26L-.09 -.06L.09 -.06L.09 .26Z", P.black); const lg = "M.03 .26L.03 -.05L.075 -.05L.085 .26Z"; fill(g, lg, mixHex(TEAL, "#ffffff", 0.4), 0.5); shine(g, lg, 0.8); glow(g, 0.05, 0.1, 0.22, 0.6); fill(g, "M-.09 .26L-.09 -.06L.03 -.05L.03 .255Z", P.ochre, 0.8); band(g, "M-.085 -.08L.085 -.08", 0.03, P.green);
  both(g, () => { fill(g, "M.02 -.115Q.05 -.14 .085 -.115Q.05 -.095 .02 -.115Z", P.white, 0.7); dot(g.c, 0.052, -0.116, 0.009, P.black); });
  for (const s of [-1, 1]) { fill(g, `M${s * 0.33} .26L${s * 0.32} .1L${s * 0.38} .1L${s * 0.37} .26Z`, P.ochre, 0.8); fill(g, `M${s * 0.35} .1Q${s * 0.31} .03 ${s * 0.35} -.03Q${s * 0.39} .03 ${s * 0.35} .1Z`, P.yellow, 0.7); }
};

// ================================================================================================ FLOOR 8, the Shadow Engine
/** A cog: teeth, a rim, and a hole. */
function cog(g: G, x: number, y: number, r: number, n: number, col: string, a = 0) {
  const p = new Path2D(); for (let i = 0; i < n; i++) for (const [k, q] of [[-0.3, 0.84], [-0.2, 1], [0.2, 1], [0.3, 0.84]]) { const t = a + ((i + k) / n) * TAU; p.lineTo(x + Math.cos(t) * r * q, y + Math.sin(t) * r * q); } p.closePath(); fill(g, p, col); thin(g, ring(x, y, r * 0.66), 1);
}
const cogs: Draw = (g) => {
  // three wheels in mesh, a lotus, a star and an eye at their hubs
  const P = g.P;
  cog(g, -0.26, 0.04, 0.17, 12, P.ochre, 0.1); cog(g, 0.06, -0.08, 0.19, 14, P.gold, 0.05); cog(g, 0.33, 0.09, 0.14, 10, mixHex(P.grey, P.blue, 0.3), 0.2);
  circ(g, -0.26, 0.04, 0.08, P.black); fan(g, -0.26, 0.085, -2.5, -0.64, 5, 0, () => 0.09, 0.03, [P.blue, P.white]); circ(g, 0.06, -0.08, 0.1, P.black); fill(g, "M-.03 -.08Q.06 -.16 .15 -.08Q.06 -.0 -.03 -.08Z", P.white, 0.8); lit(g, 0.06, -0.08, 0.026, 0.9); circ(g, 0.33, 0.09, 0.066, P.black); star(g, 0.33, 0.09, 0.05, P.yellow);
  bar(g, -0.46, 0.24, 0.92, 0.018, P.red);
};
const shadowHand: Draw = (g) => {
  // a lamp, a hand held before it, and on the wall what the hand is not
  const P = g.P;
  fill(g, "M-.16 -.26L.46 -.28L.46 .26L-.16 .26Z", rgba(mixHex(P.white, P.yellow, 0.4), 0.42), 0); thin(g, "M-.4 -.02L.46 -.28M-.4 .02L.46 .26", 1, rgba(P.yellow, 0.7));
  fill(g, "M.08 .26Q.06 .08 .12 -.0L.11 -.2L.17 -.09L.22 -.22L.25 -.06L.43 .0L.43 .035L.3 .05L.34 .085Q.28 .1 .27 .14L.32 .26Z", rgba(P.black, 0.94), 0); lit(g, 0.235, -0.02, 0.012, 1);
  band(g, "M-.12 .27L-.13 .1", 0.06, P.skin); fill(g, "M-.17 .1L-.175 .0L-.155 -.09L-.138 -.0L-.125 -.1L-.105 -.0L-.03 .02L-.025 .04L-.075 .05L-.055 .07L-.09 .1Z", P.skin); bar(g, -0.155, 0.17, 0.065, 0.03, P.gold);
  fill(g, "M-.46 .26L-.43 .06L-.37 .06L-.34 .26Z", P.ochre); fill(g, "M-.47 .06Q-.4 .1 -.33 .06L-.34 .03L-.46 .03Z", P.blue); fill(g, "M-.43 .03Q-.44 -.05 -.4 -.11Q-.36 -.05 -.37 .03Z", mixHex(P.yellow, "#ffffff", 0.3)); glow(g, -0.4, -0.03, 0.2, 0.9);
};
const rotor: Draw = (g) => {
  // feathers do for blades: five wings let into one hub, going round
  const P = g.P;
  g.c.globalAlpha = 0.5; thin(g, ring(0, -0.01, 0.255), 1.6, P.grey); g.c.globalAlpha = 1;
  for (let i = 0; i < 5; i++) put(g, 0, -0.01, (i / 5) * TAU - 0.4, () => { const p = "M.03 -.03Q.12 -.11 .24 -.085L.225 -.05L.215 -.02L.2 .01L.17 .03L.03 .03Z"; fill(g, p, P.green); within(g, p, () => { g.c.fillStyle = P.blue; g.c.fill(D("M.03 -.03Q.12 -.11 .24 -.085L.23 -.06Q.12 -.07 .03 .0Z")); thin(g, "M.07 .0L.17 .03M.09 -.02L.2 .01M.11 -.04L.215 -.02M.14 -.055L.225 -.05", 1.1); }); edge(g, p, 0.35); });
  circ(g, 0, -0.01, 0.058, P.gold); circ(g, 0, -0.01, 0.034, P.black); lit(g, 0, -0.01, 0.016, 1);
  both(g, (s) => { fill(g, "M.32 .26L.34 -.14L.4 -.14L.43 .26Z", mixHex(P.grey, P.black, 0.35)); for (let i = 0; i < 6; i++) bar(g, 0.345, -0.1 + i * 0.055, 0.055, 0.028, (i + (s < 0 ? 0 : 1)) % 3 ? P.ochre : P.red); thin(g, "M.34 -.01L.27 -.01", 3, P.grey); });
};
const heartEngine: Draw = (g) => {
  // the heart did not go back into the body: it was given pipes, and beats
  const P = g.P;
  band(g, "M-.06 -.12Q-.08 -.24 -.24 -.23L-.44 -.23M.06 -.12Q.08 -.2 .2 -.2L.3 -.2L.3 -.08L.45 -.08M-.12 .08L-.26 .08L-.26 .2L-.45 .2M.12 .08Q.24 .1 .24 .24L.44 .24", 0.034, mixHex(P.grey, P.blue, 0.3)); for (const [x, y] of [[-0.3, -0.23], [0.3, -0.14], [-0.26, 0.14], [0.34, 0.24]]) circ(g, x, y, 0.03, P.gold);
  const p = "M-.09 -.15L.09 -.15L.085 -.1Q.17 -.06 .15 .06Q.1 .2 0 .25Q-.1 .2 -.15 .06Q-.17 -.06 -.085 -.1Z"; fill(g, p, P.red); fill(g, "M-.11 -.19L.11 -.19L.1 -.14L-.1 -.14Z", P.gold); both(g, () => fill(g, "M.13 -.04Q.21 -.05 .2 .02Q.17 .05 .14 .03Z", P.red));
  fill(g, "M-.07 -.05L.07 -.05L.06 .12L0 .17L-.06 .12Z", P.black); for (let i = 0; i < 4; i++) fill(g, `M${-0.055 + i * 0.003} ${-0.035 + i * 0.045}L${0.055 - i * 0.003} ${-0.035 + i * 0.045}L${0.05 - i * 0.004} ${-0.012 + i * 0.045}L${-0.05 + i * 0.004} ${-0.012 + i * 0.045}Z`, mixHex(TEAL, P.black, 0.2 + i * 0.15), 0.4); glow(g, 0, 0.03, 0.16, 0.9);
};
const iris: Draw = (g) => {
  // a door that closes like a pupil: seven leaves, not quite shut
  const P = g.P;
  fill(g, "M-.44 .0Q-.22 -.29 0 -.29Q.22 -.29 .44 .0Q.22 .28 0 .28Q-.22 .28 -.44 .0Z", P.white); circ(g, 0, 0, 0.235, mixHex(P.grey, P.black, 0.3)); circ(g, 0, 0, 0.2, P.black);
  for (let i = 0; i < 7; i++) put(g, 0, 0, (i / 7) * TAU, () => fill(g, "M.05 -.02Q.12 -.13 .195 -.045Q.2 .06 .15 .13Q.12 .03 .05 -.02Z", i % 2 ? P.blue : mixHex(P.blue, P.green, 0.6), 0.9)); lit(g, 0, 0, 0.036, 1.2); glow(g, 0, 0, 0.26, 0.6);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; dot(g.c, Math.cos(a) * 0.218, Math.sin(a) * 0.218, 0.008, P.gold); } thin(g, "M-.41 .0L-.27 .0M.27 .0L.41 .0M-.37 -.06L-.28 -.04M.37 -.06L.28 -.04M-.37 .06L-.28 .04M.37 .06L.28 .04", 1.4, P.red);
};
const blackSun: Draw = (g) => {
  // the sun put out: a black disc, and what comes off it moves like weed in a river
  const P = g.P;
  for (let i = 0; i < 14; i++) put(g, 0, 0, (i / 14) * TAU + 0.1, () => { const L = i % 2 ? 0.265 : 0.21; g.c.scale(1.25, 1); band(g, `M.13 0Q${L * 0.7} ${i % 3 ? -0.045 : 0.045} ${L * 0.85} 0T${L} .01`, i % 2 ? 0.022 : 0.016, i % 2 ? P.black : P.red); });
  circ(g, 0, 0, 0.155, P.black); thin(g, ring(0, 0, 0.158), 3, mixHex(P.gold, TEAL, 0.3)); edge(g, ring(0, 0, 0.158), 0.7, 3); glow(g, 0, 0, 0.32, 0.45); thin(g, "M-.06 -.03Q-.02 -.06 .03 -.03M-.03 .04Q.02 .02 .07 .05", 1.4, mixHex(P.black, P.grey, 0.5));
};
const setBeast: Draw = (g) => {
  // the animal nobody has a name for, plated, its square ears up, its tail a forked tool
  const P = g.P, hide = mixHex(P.red, P.black, 0.35), far = mixHex(hide, P.black, 0.35);
  const leg = (x: number, d: number, col: string) => { band(g, `M${x} .03L${x + 0.035} .11L${x - 0.012 + d} .17L${x + d} .25L${x + 0.03 + d} .25`, 0.022, col); circ(g, x + 0.035, 0.11, 0.013, P.gold, 0.7); };
  leg(-0.15, 0.03, far); leg(0.12, -0.03, far); band(g, "M-.23 -.05Q-.33 -.08 -.35 -.2", 0.018, hide); band(g, "M-.35 -.2L-.39 -.28M-.35 -.2L-.31 -.28", 0.016, P.gold);
  fill(g, "M-.25 -.04Q-.22 -.12 -.08 -.09L.1 -.1L.17 -.17L.24 -.11L.19 .0Q.12 .07 .0 .03Q-.12 .01 -.18 .07Q-.27 .04 -.25 -.04Z", hide); for (let i = 0; i < 6; i++) thin(g, `M${-0.16 + i * 0.055} -.09Q${-0.13 + i * 0.055} -.03 ${-0.16 + i * 0.055} .03`, 1.6, P.gold);
  leg(-0.21, -0.02, hide); leg(0.15, 0.03, hide); fill(g, "M.14 -.17L.12 -.29L.17 -.29L.19 -.19Z", far); fill(g, "M.18 -.18L.18 -.3L.235 -.29L.23 -.17Z", hide);
  fill(g, "M.14 -.14Q.17 -.2 .25 -.18Q.35 -.15 .4 -.05Q.42 -.0 .37 .0Q.33 -.05 .24 -.08Q.17 -.07 .14 -.14Z", hide); lit(g, 0.245, -0.14, 0.012, 1); thin(g, "M.33 -.05L.385 -.035", 1.2, P.gold);
};
const bellows: Draw = (g) => {
  // a pair of lungs in a shrine's frame, and the reed they breathe through
  const P = g.P;
  band(g, "M0 -.28L0 -.13M0 -.13Q-.07 -.11 -.1 -.04M0 -.13Q.07 -.11 .1 -.04", 0.03, P.white); for (let i = 0; i < 5; i++) thin(g, `M-.018 ${-0.265 + i * 0.028}L.018 ${-0.265 + i * 0.028}`, 1.2);
  both(g, (s) => { const p = "M.04 -.06Q.09 -.19 .19 -.15Q.3 -.06 .29 .12Q.27 .2 .16 .16Q.06 .13 .05 .06Z"; fill(g, p, mixHex(P.red, P.white, 0.2)); within(g, p, () => { for (let i = 0; i < 7; i++) thin(g, `M.02 ${-0.13 + i * 0.045}Q.18 ${-0.17 + i * 0.045} .32 ${-0.09 + i * 0.045}`, 3, mixHex(P.black, P.red, 0.3)); }); edge(g, p, s < 0 ? 0.25 : 0.55); glow(g, 0.17, 0.0, 0.16, s < 0 ? 0.35 : 0.7); });
  band(g, "M-.36 .25L-.36 -.12L-.3 -.2M.36 .25L.36 -.12L.3 -.2", 0.022, P.ochre); fill(g, "M-.41 .22L.41 .22L.43 .26L-.43 .26Z", P.gold); both(g, () => { thin(g, "M.29 .08L.36 .08M.28 -.0L.36 -.0", 2.4, P.ochre); circ(g, 0.36, -0.12, 0.022, P.gold); });
};
const ankhPiston: Draw = (g) => {
  // life, used as a crank: the loop goes round on its pin, the stem goes up and down
  const P = g.P;
  fill(g, "M-.42 .02L-.16 .02L-.16 .26L-.42 .26Z", mixHex(P.grey, P.black, 0.3)); for (let i = 0; i < 4; i++) bar(g, -0.4, 0.05 + i * 0.05, 0.22, 0.02, P.black); band(g, "M-.29 .02L-.29 -.17", 0.03, P.white); fill(g, "M-.35 -.0L-.23 -.0L-.23 .04L-.35 .04Z", P.gold); circ(g, -0.29, -0.18, 0.034, P.gold);
  put(g, 0.17, -0.02, 0.62, () => { band(g, ring(0, -0.1, 0.075, 0.105), 0.036, P.gold); band(g, "M-.13 .03L.13 .03M0 .03L0 .22", 0.038, P.gold); }); band(g, "M-.29 -.18L.225 -.1", 0.02, P.blue); circ(g, 0.225, -0.1, 0.022, P.white); 
  circ(g, 0.17, 0.0, 0.032, P.red); lit(g, 0.17, 0.0, 0.012, 1); const a = "M.02 -.2Q.2 -.33 .37 -.17M.37 -.17L.3 -.18M.37 -.17L.375 -.24"; thin(g, a, 2.4, P.blue); edge(g, a, 0.6, 2); bar(g, -0.46, 0.25, 0.92, 0.02, P.ochre);
};
const pipeCobra: Draw = (g) => {
  // somebody has bent the pipework into a cobra; the gauge in its hood reads high
  const P = g.P, pipe = mixHex(P.grey, P.white, 0.2);
  band(g, "M-.46 .22L-.2 .22L-.2 .12L.16 .12L.16 .22L.44 .22M-.12 .12L-.12 .02L.02 .02L.02 -.05", 0.042, pipe); for (const [x, y] of [[-0.33, 0.22], [-0.02, 0.12], [0.31, 0.22]]) fill(g, `M${x - 0.02} ${y - 0.034}L${x + 0.02} ${y - 0.034}L${x + 0.02} ${y + 0.034}L${x - 0.02} ${y + 0.034}Z`, P.gold, 0.8);
  const h = "M-.03 -.02Q-.14 -.1 -.08 -.22Q.02 -.3 .12 -.22Q.18 -.1 .07 -.02Z"; fill(g, h, P.green); thin(g, "M-.04 -.03L.08 -.03", 3, P.gold); circ(g, 0.02, -0.13, 0.062, P.white); for (let i = 0; i < 7; i++) { const a = 2.5 + i * 0.62; thin(g, `M${0.02 + Math.cos(a) * 0.045} ${-0.13 + Math.sin(a) * 0.045}L${0.02 + Math.cos(a) * 0.057} ${-0.13 + Math.sin(a) * 0.057}`, 1); } thin(g, "M.02 -.13L.055 -.16", 2.4, P.red); edge(g, h, 0.5);
  band(g, "M.05 -.25L.17 -.25L.17 -.2", 0.036, pipe); lit(g, 0.13, -0.255, 0.012, 1); thin(g, "M.17 -.175Q.2 -.14 .17 -.11Q.14 -.07 .18 -.04M.2 -.17Q.24 -.13 .21 -.09", 1.6, P.white);
  for (const [x, c2] of [[-0.42, P.red], [0.4, P.blue]] as const) { thin(g, `M${x} .2L${x} .12`, 3, P.ochre); circ(g, x, 0.1, 0.045, c2); circ(g, x, 0.1, 0.014, P.gold, 0.6); }
};

// ================================================================================================ FLOOR 9, the Benben Stair
const bennu: Draw = (g) => {
  // the heron who was there first, on the first stone out of the water
  const P = g.P, grey = mixHex(P.blue, P.white, 0.35);
  fill(g, "M-.2 .26L-.06 .08L.06 .08L.2 .26Z", P.gold); thin(g, "M-.16 .21L.16 .21M-.12 .16L.12 .16M-.08 .11L.08 .11", 1.1); lit(g, 0, 0.185, 0.013, 1); ripple(g, -0.46, -0.2, 0.235, P.blue, 0.012); ripple(g, 0.2, 0.46, 0.235, P.blue, 0.012);
  band(g, "M-.02 -.0L-.015 .08M.025 -.0L.03 .08", 0.011, P.red); fan(g, -0.06, -0.06, 1.9, 3.3, 7, 0.02, (t) => 0.26 - 0.07 * t, 0.04, [grey, P.blue]); fan(g, 0.04, -0.09, -0.75, 0.55, 6, 0.02, (t) => 0.32 - 0.14 * t, 0.04, [grey, P.green]);
  fill(g, "M-.1 .0Q-.09 -.13 .02 -.14Q.09 -.12 .07 -.03Q.02 .05 -.1 .0Z", grey); band(g, "M.03 -.12Q.09 -.18 .02 -.22Q-.0 -.25 .03 -.265", 0.024, P.white); fill(g, "M.02 -.29Q.05 -.29 .06 -.27L.15 -.245L.05 -.25Q.02 -.26 .02 -.29Z", P.white, 0.8); thin(g, "M.02 -.28Q-.06 -.31 -.12 -.27M.02 -.27Q-.05 -.27 -.09 -.235", 2.2, P.red); lit(g, 0.045, -0.272, 0.007, 0.8);
};
const capWing: Draw = (g) => {
  // the capstone going up by itself, what it is made of let out like wings
  const P = g.P;
  both(g, () => { for (let i = 0; i < 4; i++) { const p = `M${0.1 + i * 0.03} ${-0.09 + i * 0.062}L${0.44 - i * 0.05} ${-0.2 + i * 0.09}L${0.47 - i * 0.05} ${-0.16 + i * 0.09}L${0.115 + i * 0.03} ${-0.055 + i * 0.062}Z`; fill(g, p, [P.grey, P.blue, P.grey, P.green][i]); edge(g, p, 0.5); } });
  fill(g, "M0 -.27L.17 .1L-.17 .1Z", P.gold); fill(g, "M0 -.27L.17 .1L.04 .1Z", mixHex(P.gold, P.black, 0.35), 0.8); const seam = "M.0 -.2L.02 .04M-.1 .04L.02 .04L.12 .04M-.04 .04L-.05 .1"; thin(g, seam, 2, TEAL); edge(g, seam, 0.9, 2.2); lit(g, 0, -0.265, 0.014, 1.2);
  for (const [x, L] of [[-0.12, 0.1], [-0.06, 0.15], [0, 0.17], [0.06, 0.15], [0.12, 0.1]]) { const p = `M${x - 0.014} .115L${x + 0.014} .115L${x} ${0.115 + L}Z`; fill(g, p, mixHex(P.white, TEAL, 0.5), 0.5); shine(g, p, 0.8); } glow(g, 0, 0.17, 0.22, 0.7);
};
const foreleg: Draw = (g) => {
  // the Bull's Foreleg, which never sets, pegged to a post so that it cannot get away
  const P = g.P, st = [[-0.36, -0.14], [-0.22, -0.2], [-0.07, -0.16], [0.05, -0.07], [0.02, 0.07], [0.2, 0.12], [0.25, -0.02]] as const;
  const p = "M-.42 -.19Q-.3 -.29 -.14 -.25Q.05 -.22 .13 -.1L.3 -.08L.31 .02Q.3 .14 .2 .2Q.05 .16 -.03 .1Q-.06 -.05 -.2 -.12L-.38 -.09Z"; g.c.globalAlpha = 0.5; fill(g, p, mixHex(P.blue, P.black, 0.3)); g.c.globalAlpha = 1;
  const ln = new Path2D(`M${st.map((q) => q.join(" ")).join("L")}L${st[3].join(" ")}`); thin(g, ln, 1.8, P.gold); edge(g, ln, 0.6, 1.6); st.forEach(([x, y], i) => { star(g, x, y, i === 3 ? 0.05 : 0.036, P.yellow, 5, 0.5); glow(g, x, y, 0.07, 0.6); });
  band(g, "M.25 .0Q.36 .06 .4 .1", 0.012, P.red); band(g, "M.4 .26L.4 -.04", 0.024, P.ochre); fill(g, "M.36 -.04L.44 -.04L.4 -.12Z", P.red); for (const [x, y] of [[-0.4, 0.12], [-0.24, 0.18], [-0.16, 0.05], [0.3, -0.22]]) star(g, x, y, 0.018, P.white, 4);
};
const orrery: Draw = (g) => {
  // a ringed world and its moons, each on a wire, on a stand with a lion's foot
  const P = g.P;
  band(g, "M0 .1L0 .22M-.08 .26Q-.06 .2 0 .2Q.06 .2 .08 .26", 0.022, P.gold);
  put(g, 0, -0.06, -0.3, () => { const back = new Path2D(); back.ellipse(0, 0, 0.27, 0.07, 0, Math.PI, TAU); thin(g, back, 5.5, P.line); thin(g, back, 3.6, P.gold); circ(g, 0, 0, 0.13, mixHex(P.red, P.gold, 0.3)); within(g, ring(0, 0, 0.13), () => { for (const [y, h, col] of [[-0.08, 0.025, P.white], [-0.03, 0.035, P.red], [0.03, 0.02, P.white], [0.07, 0.03, mixHex(P.red, P.black, 0.4)]] as const) bar(g, -0.2, y, 0.4, h, col); g.c.fillStyle = "rgba(0,0,0,0.3)"; g.c.fill(ring(0.06, 0.03, 0.15)); g.c.fillStyle = "rgba(255,255,255,0.08)"; g.c.fill(ring(-0.05, -0.05, 0.07)); }); const fr = new Path2D(); fr.ellipse(0, 0, 0.27, 0.07, 0, 0, Math.PI); thin(g, fr, 5.5, P.line); thin(g, fr, 3.6, P.gold); edge(g, fr, 0.5, 2); });
  thin(g, "M0 .16Q-.3 .16 -.4 -.02M0 .16Q.24 .18 .36 .02M0 .18Q.36 .24 .43 .12", 1.8, P.gold); circ(g, -0.4, -0.04, 0.034, P.blue); circ(g, 0.36, 0.0, 0.026, P.white); circ(g, 0.43, 0.1, 0.018, P.red); lit(g, -0.41, -0.05, 0.01, 0.9);
};
const comet: Draw = (g) => {
  // the star that came down on the plateau, the night there was only sand
  const P = g.P;
  for (const [x1, y1, w, col] of [[-0.44, -0.27, 0.06, P.blue], [-0.4, -0.18, 0.045, P.white], [-0.36, -0.28, 0.03, P.gold]] as const) { const p = `M.17 -.0L${x1} ${y1 - w / 2}L${x1 + 0.06} ${y1 + w * 0.1}L${x1 - 0.01} ${y1 + w / 2}L.16 .05Z`; fill(g, p, col, 0.8); edge(g, p, 0.3); }
  star(g, 0.19, 0.04, 0.12, mixHex(P.white, TEAL, 0.2), 8, 1); lit(g, 0.19, 0.04, 0.034, 1.4); glow(g, 0.19, 0.04, 0.24, 0.8);
  fill(g, "M-.48 .26L-.48 .2Q-.2 .15 .02 .19L.1 .155L.16 .195L.24 .19L.3 .15L.36 .19Q.42 .18 .48 .2L.48 .26Z", P.ochre); thin(g, "M-.4 .22Q-.2 .185 .0 .215M.28 .22L.44 .225", 1.2); for (const [x, y] of [[0.05, 0.11], [0.1, 0.07], [0.31, 0.1], [0.36, 0.13], [0.33, 0.04]]) dot(g.c, x, y, 0.01, P.gold);
  put(g, -0.26, 0.17, 0, () => { fill(g, "M-.02 0L-.024 -.08L.024 -.08L.02 0Z", P.skin, 0.7); circ(g, 0, -0.105, 0.022, P.skin, 0.7); band(g, "M.02 -.07L.06 -.1", 0.01, P.skin); });
};
const serpopards: Draw = (g) => {
  // two leopards, their necks wound round each other, a star held where the necks part
  const P = g.P, coat = mixHex(P.yellow, P.ochre, 0.4);
  const neck = "M.17 .03Q.1 -.06 .0 -.05Q-.12 -.04 -.1 .04Q-.07 .1 .02 .06Q.12 .0 .08 -.1Q.05 -.17 .13 -.2";
  both(g, (s) => {
    const cc = s < 0 ? coat : mixHex(coat, P.white, 0.35);
    band(g, "M.36 .03Q.46 .0 .44 -.12Q.42 -.18 .46 -.22", 0.016, cc); band(g, "M.23 .1L.21 .17L.22 .25L.18 .25M.37 .08L.4 .16L.37 .25L.33 .25", 0.026, cc);
    fill(g, "M.14 .06Q.16 -.02 .26 .0Q.4 -.02 .4 .07Q.36 .14 .26 .11Q.17 .13 .14 .06Z", cc); for (const [x, y] of [[0.22, 0.04], [0.28, 0.07], [0.33, 0.03], [0.36, 0.08], [0.27, 0.025]]) dot(g.c, x, y, 0.009, mixHex(P.red, P.black, 0.4));
  });
  g.c.save(); g.c.scale(-1, 1); band(g, neck, 0.036, coat); g.c.restore(); band(g, neck, 0.036, mixHex(coat, P.white, 0.35)); g.c.save(); g.c.beginPath(); g.c.rect(-0.06, -0.08, 0.12, 0.06); g.c.clip(); g.c.scale(-1, 1); band(g, neck, 0.036, coat); g.c.restore();
  both(g, (s) => { fill(g, "M.11 -.22Q.13 -.26 .19 -.245L.26 -.21L.25 -.19L.17 -.175Q.12 -.18 .11 -.22Z", s < 0 ? coat : mixHex(coat, P.white, 0.35)); fill(g, "M.12 -.235L.11 -.275L.155 -.25Z", coat, 0.7); lit(g, 0.185, -0.22, 0.009, 1); });
  star(g, 0, -0.2, 0.055, mixHex(P.white, TEAL, 0.4), 6, 0.8); glow(g, 0, -0.2, 0.14, 1); bar(g, -0.44, 0.255, 0.88, 0.014, P.gold);
};
const skyStair: Draw = (g) => {
  // a flight of steps let down out of the sky, one of the old kind on it already, and a door at the top made of light
  const P = g.P;
  let s = "M-.44 .26"; for (let i = 0; i < 9; i++) s += `L${(-0.44 + i * 0.07).toFixed(3)} ${(0.225 - i * 0.042).toFixed(3)}L${(-0.37 + i * 0.07).toFixed(3)} ${(0.225 - i * 0.042).toFixed(3)}`; s += "L.42 -.111L.42 -.05L.19 -.05L-.3 .26Z";
  fill(g, s, P.white); within(g, s, () => { for (let i = 0; i < 12; i++) bar(g, -0.44 + i * 0.07, -0.2, 0.012, 0.5, P.ochre); }); edge(g, "M-.3 .26L.19 -.05L.42 -.05", 0.7, 2);
  fill(g, "M.23 -.111L.245 -.285L.4 -.285L.415 -.111Z", P.gold); const d = "M.275 -.111L.283 -.25L.362 -.25L.37 -.111Z"; fill(g, d, mixHex(TEAL, "#ffffff", 0.55), 0.6); shine(g, d, 0.9); glow(g, 0.32, -0.18, 0.24, 1);
  band(g, "M-.1 .095L-.09 .02L-.07 -.02M-.03 .055L-.02 .02L-.07 -.02", 0.02, P.skin); fill(g, "M-.1 -.02L-.04 -.02L-.01 .03L-.1 .04Z", P.white, 0.7); fill(g, "M-.1 -.02L-.045 -.02L-.03 -.1L-.095 -.1Z", P.skin, 0.8); band(g, "M-.04 -.09L.03 -.09L.075 -.125", 0.015, P.skin); circ(g, -0.055, -0.135, 0.03, P.skin, 0.8); fill(g, "M-.09 -.11Q-.1 -.17 -.05 -.168L-.03 -.155L-.055 -.14L-.065 -.105Z", P.black, 0.5);
  for (const [x, y, r] of [[-0.36, -0.12, 0.034], [-0.2, -0.24, 0.024], [0.06, -0.26, 0.028], [0.33, 0.12, 0.034], [0.14, 0.2, 0.022]]) star(g, x, y, r, P.yellow, 4);
};

// ================================================================================================ over the stairs
const maat: Draw = (g) => {
  // Maat on her knees, both wings before her, the feather between them
  const P = g.P;
  fan(g, -0.1, -0.05, -0.62, -0.12, 7, 0.06, (t) => 0.54 - 0.05 * t, 0.055, [P.blue, P.green]); fan(g, -0.1, 0.02, 0.0, 0.5, 6, 0.06, (t) => 0.5 - 0.14 * t, 0.052, [P.green, P.red]); fan(g, -0.1, -0.02, -0.6, 0.45, 9, 0.04, () => 0.2, 0.045, [P.gold, P.white]);
  fill(g, "M-.22 .25Q-.26 .16 -.2 .11L-.08 .1L.08 .19Q.1 .23 .08 .25Z", P.red); thin(g, "M-.2 .21L.05 .22M-.2 .16L-.02 .17", 1.2, P.gold); fill(g, "M-.19 .12L-.17 -.06L-.04 -.06L-.08 .11Z", P.red); band(g, "M-.05 -.045L.06 -.02L.16 -.06", 0.024, P.skinF); band(g, "M-.16 -.045L-.1 .05L.06 .09", 0.024, P.skinF);
  fill(g, "M-.19 -.05Q-.23 -.12 -.18 -.18Q-.1 -.21 -.07 -.17L-.06 -.13L-.045 -.115L-.065 -.105L-.075 -.075L-.1 -.07L-.1 -.04Z", P.skinF); fill(g, "M-.2 -.02Q-.25 -.13 -.18 -.18Q-.1 -.215 -.075 -.175L-.11 -.155L-.13 -.1L-.14 -.03Z", P.black); dot(g.c, -0.09, -0.135, 0.008, P.black);
  fill(g, "M-.16 -.19Q-.2 -.26 -.14 -.3Q-.1 -.25 -.13 -.19Z", P.white, 0.8);
};
const divingFalcon: Draw = (g) => {
  // a falcon stooping, its wings shut to two blades, the whole of it one arrow
  const P = g.P, dark = mixHex(P.blue, P.black, 0.35);
  put(g, 0.02, 0.02, 0.62, () => {
    fan(g, -0.16, 0.0, 2.95, 3.34, 4, 0.02, () => 0.2, 0.04, [P.green, P.blue]); const w1 = "M.12 -.05Q.0 -.16 -.2 -.19L-.4 -.2Q-.26 -.08 -.06 -.0Z", w2 = "M.1 .05Q-.04 .14 -.2 .15L-.36 .13Q-.24 .04 -.08 .0Z";
    for (const [p, a, b] of [[w1, P.green, -1], [w2, P.blue, 1]] as const) { fill(g, p, a); within(g, p, () => { for (let i = 0; i < 8; i++) thin(g, `M${0.06 - i * 0.05} ${b * 0.02}L${-0.08 - i * 0.055} ${b * 0.22}`, 1); g.c.strokeStyle = P.red; g.c.lineWidth = 0.018; g.c.stroke(D(b < 0 ? "M.12 -.05Q.0 -.13 -.4 -.17" : "M.1 .05Q-.04 .11 -.36 .11")); }); }
    fill(g, "M-.18 -.02Q-.05 -.075 .14 -.055Q.25 -.05 .27 .0Q.24 .055 .12 .055Q-.06 .06 -.18 .02Z", P.white); for (const [x, y] of [[0.0, 0.0], [0.05, -0.02], [0.06, 0.02], [-0.06, 0.0], [0.11, 0.0]]) dot(g.c, x, y, 0.008, P.red);
    fill(g, "M.16 -.055Q.27 -.06 .29 -.01L.335 .03L.28 .035Q.24 .06 .16 .055Q.2 .0 .16 -.055Z", dark); fill(g, "M.29 -.008L.338 .032L.285 .03Z", P.yellow, 0.5); beastEye(g, 0.245, -0.01, 0.7, false); band(g, "M.06 .055L.13 .085L.17 .075", 0.012, P.yellow);
  });
};
const kingfisher: Draw = (g) => {
  // a pied kingfisher standing on the air over the water, looking straight down
  const P = g.P;
  fill(g, "M-.03 -.1Q-.12 -.25 -.32 -.29Q-.3 -.18 -.21 -.1L-.06 -.02Z", P.white); within(g, "M-.03 -.1Q-.12 -.25 -.32 -.29Q-.3 -.18 -.21 -.1L-.06 -.02Z", () => { for (let i = 0; i < 6; i++) thin(g, `M${-0.3 + i * 0.05} -.3L${-0.26 + i * 0.05} -.02`, 4, P.black); });
  fill(g, "M.05 -.1Q.12 -.25 .3 -.3Q.31 -.18 .22 -.09L.07 -.02Z", P.white); within(g, "M.05 -.1Q.12 -.25 .3 -.3Q.31 -.18 .22 -.09L.07 -.02Z", () => { for (let i = 0; i < 6; i++) thin(g, `M${0.1 + i * 0.045} -.3L${0.07 + i * 0.045} -.0`, 4, P.black); });
  fan(g, -0.02, -0.11, -1.75, -1.2, 4, 0, () => 0.13, 0.032, [P.black, P.white]); fill(g, "M-.06 -.12Q.01 -.16 .07 -.11Q.1 -.0 .05 .06L-.03 .06Q-.09 -.02 -.06 -.12Z", P.white); bar(g, -0.06, -0.02, 0.135, 0.018, P.black);
  fill(g, "M-.05 .04Q-.07 .0 -.13 -.0L-.06 .07Q-.04 .11 .01 .12L.035 .22L.045 .12Q.08 .08 .06 .03Q.0 .0 -.05 .04Z", P.black); fill(g, "M.012 .12L.036 .225L.044 .12Z", P.black, 0.6); dot(g.c, 0.038, 0.075, 0.01, P.red);
  thin(g, "M-.14 .25Q.03 .2 .2 .25M-.06 .265Q.03 .24 .12 .265", 2, P.blue);
};
const nightSwallows: Draw = (g) => {
  // the stars that do not tire are swallows: three of them turning round the pole
  const P = g.P;
  const sw = "M.13 .0Q.1 -.03 .04 -.025Q-.02 -.12 -.15 -.16Q-.09 -.08 -.06 -.02L-.12 -.012L-.24 -.05L-.15 .0L-.24 .05L-.12 .012L-.05 .02Q-.03 .08 -.06 .15Q.05 .09 .05 .025Q.1 .03 .13 .0Z";
  const c = g.c; thin(g, ring(0, -0.02, 0.2, 0.16), 1.2, P.gold);
  for (const [x, y, a, k] of [[-0.24, 0.05, -1.25, 0.95], [0.02, -0.17, 0.25, 1.05], [0.22, 0.08, 2.2, 0.85]]) put(g, x, y, a, () => { fill(g, sw, P.blue); fill(g, "M.12 .0Q.07 .025 -.04 .015L-.04 .0Z", P.white, 0.5); dot(c, 0.09, -0.004, 0.009, P.red); star(g, -0.0, -0.03, 0.022, P.yellow); }, k);
  star(g, 0, -0.01, 0.05, P.yellow, 8, 0.8); glow(g, 0, -0.01, 0.12, 0.6, "#ffe7a8");
};
const dragonfly: Draw = (g) => {
  // a dragonfly of quartz, the veins in its wings laid out by somebody with a ruler
  const P = g.P;
  put(g, 0, 0, -0.12, () => { both(g, () => { for (const [p, v] of [["M.02 -.06Q.2 -.2 .44 -.19Q.47 -.14 .4 -.1Q.2 -.04 .02 -.03Z", "M.02 -.045L.44 -.16M.12 -.1L.16 -.05M.2 -.145L.25 -.07M.3 -.175L.34 -.09"], ["M.02 -.01Q.2 .0 .37 .1Q.38 .15 .3 .15Q.14 .1 .02 .02Z", "M.02 .0L.35 .12M.12 .02L.12 .07M.2 .04L.2 .11M.28 .07L.27 .14"]]) { fill(g, p, rgba(mixHex(P.white, TEAL, 0.4), 0.8)); thin(g, v, 1, P.blue); shine(g, p, 0.25); edge(g, p, 0.4); } dot(g.c, 0.41, -0.165, 0.014, P.red); });
    for (let i = 0; i < 7; i++) fill(g, ring(0, 0.045 + i * 0.033, 0.017 - i * 0.0012, 0.02), i % 2 ? P.gold : P.green, 0.8); fill(g, ring(0, -0.03, 0.034, 0.06), P.green); both(g, () => { circ(g, 0.026, -0.105, 0.027, P.red); lit(g, 0.03, -0.11, 0.007, 0.8); }); });
};
const deathMoth: Draw = (g) => {
  // a moth with a sleeper's face on its back
  const P = g.P;
  both(g, () => { const a = "M.03 -.08Q.16 -.27 .47 -.24Q.44 -.08 .27 .02Q.12 .05 .03 .02Z", b = "M.03 .02Q.2 .03 .29 .1Q.27 .21 .15 .22Q.05 .16 .03 .06Z"; fill(g, b, P.ochre); thin(g, "M.05 .06Q.17 .09 .25 .14", 3, P.black); fill(g, a, mixHex(P.blue, P.black, 0.45)); within(g, a, () => { thin(g, "M.1 -.17Q.24 -.08 .32 -.01M.22 -.23Q.33 -.14 .4 -.06", 3, P.ochre); thin(g, "M.03 -.05L.47 -.23M.03 -.03L.4 -.07", 1, P.grey); }); circ(g, 0.24, -0.12, 0.034, P.gold); circ(g, 0.24, -0.12, 0.018, P.black, 0); edge(g, a, 0.35); band(g, "M.015 -.15Q.05 -.2 .1 -.22", 0.009, P.ochre); });
  fill(g, "M-.045 -.12Q0 -.17 .045 -.12Q.055 -.02 .04 .06Q.02 .2 0 .23Q-.02 .2 -.04 .06Q-.055 -.02 -.045 -.12Z", P.black); for (let i = 0; i < 4; i++) thin(g, `M-.032 ${0.07 + i * 0.03}L.032 ${0.07 + i * 0.03}`, 2.4, P.ochre);
  fill(g, "M-.03 -.09Q0 -.12 .03 -.09Q.034 -.03 .0 .01Q-.034 -.03 -.03 -.09Z", P.white, 0.7); both(g, () => lit(g, 0.012, -0.065, 0.007, 0.8)); thin(g, "M-.008 -.015L.008 -.015", 1.2);
};

// ================================================================================================ over the trials
// (The door of a trial is taller. On floors 1 to 6 there is less wall over it, so these are wide and low, and may reach
// down beside the arch: x to 0.64 and, past x 0.45, y to 0.45. Higher up they are cut like the others.)
const sphinx: Draw = (g) => {
  // the one who lies across the way in, very patient, one paw a little further out than it was
  const P = g.P, coat = mixHex(P.yellow, P.ochre, 0.45), far = mixHex(coat, P.black, 0.22);
  fill(g, "M-.62 .185L.62 .185L.62 .25L-.62 .25Z", P.white); for (let i = 0; i < 17; i++) bar(g, -0.6 + i * 0.0715, 0.2, 0.05, 0.034, [P.red, P.blue, P.green][i % 3]);
  band(g, "M-.5 .15Q-.62 .12 -.59 .0Q-.57 -.07 -.51 -.045", 0.022, coat); fill(g, "M-.53 -.075Q-.47 -.09 -.455 -.045Q-.48 -.015 -.52 -.025Z", mixHex(P.red, P.black, 0.3), 0.8);
  fill(g, "M.1 .12L.47 .115Q.53 .12 .53 .155L.52 .175L.1 .175Z", far);
  fill(g, "M-.52 .185Q-.56 .02 -.42 -.03Q-.2 -.07 .02 -.045L.16 -.1L.3 -.07Q.33 .04 .27 .185Z", coat);
  fill(g, "M-.5 .185Q-.52 .05 -.4 .025Q-.27 .03 -.26 .13L-.13 .14Q-.09 .145 -.09 .185Z", mixHex(coat, P.white, 0.18)); thin(g, "M-.13 .15L-.13 .18M-.16 .15L-.16 .18");
  fill(g, "M.1 .185Q.1 .1 .2 .11L.55 .125Q.61 .13 .61 .17L.6 .185Z", mixHex(coat, P.white, 0.18)); thin(g, "M.57 .14L.57 .18M.535 .138L.535 .18");
  for (let i = 0; i < 4; i++) thin(g, `M${-0.17 + i * 0.055} .0L${-0.185 + i * 0.055} .06`, 1.1, rgba(mixHex(P.red, P.black, 0.3), 0.6));
  const n = "M.13 -.12Q.12 -.285 .27 -.285Q.36 -.285 .365 -.22L.33 -.2L.29 -.1L.33 .02L.24 .03L.05 -.0Q.1 -.06 .13 -.12Z";
  fill(g, n, P.gold); within(g, n, () => { for (let i = 0; i < 9; i++) thin(g, `M.0 ${-0.2 + i * 0.034}Q.16 ${-0.29 + i * 0.034} .36 ${-0.24 + i * 0.034}`, 4.5, P.blue); });
  fill(g, "M.265 -.225L.375 -.225L.382 -.175L.412 -.135L.39 -.122L.392 -.095L.375 -.062Q.34 -.045 .3 -.07L.272 -.1Z", P.skin); fill(g, "M.262 -.24L.378 -.24L.38 -.212L.262 -.212Z", P.gold, 0.8);
  band(g, "M.375 -.25Q.42 -.26 .4 -.295", 0.014, P.green); band(g, "M.352 -.05L.372 .02", 0.022, P.black); fill(g, "M.305 -.165Q.335 -.185 .37 -.165Q.335 -.145 .305 -.165Z", P.white, 0.7); dot(g.c, 0.342, -0.166, 0.0095, P.black); thin(g, "M.3 -.187Q.335 -.205 .372 -.188M.305 -.165L.282 -.158M.375 -.1L.35 -.102", 1.5);
};
const twoSprings: Draw = (g) => {
  // the river comes out of two jars: it runs along the lintel, and down both sides of the door, with fish in it
  const P = g.P;
  both(g, (s) => {
    const w = "M.18 .02Q.09 .02 .07 .12L.0 .14L.0 .235L.1 .235Q.33 .25 .42 .33Q.49 .39 .5 .47L.66 .47Q.67 .27 .5 .185Q.36 .12 .24 .13Q.215 .1 .24 .04Z";
    fill(g, w, P.blue); within(g, w, () => { for (let i = 0; i < 3; i++) thin(g, `M.12 ${0.0 + i * 0.03}M.0 ${0.165 + i * 0.027}Q.05 ${0.15 + i * 0.027} .1 ${0.165 + i * 0.027}T.2 ${0.165 + i * 0.027}Q.38 ${0.17 + i * 0.03} ${0.61 - i * 0.045} .47`, 1.6, P.white); thin(g, "M.15 .05Q.12 .09 .115 .14M.19 .04Q.165 .09 .165 .14", 1.6, P.white); });
    put(g, 0.385, -0.085, -0.5, () => {
      const j = "M-.2 -.045L-.14 -.04Q-.09 -.125 .03 -.12Q.17 -.09 .2 .0Q.17 .09 .03 .12Q-.09 .125 -.14 .04L-.2 .045Z";
      fill(g, j, s < 0 ? P.red : P.ochre); within(g, j, () => { bar(g, -0.08, -0.2, 0.026, 0.4, P.white); bar(g, 0.08, -0.2, 0.026, 0.4, P.white); for (let i = 0; i < 6; i++) fill(g, `M-.045 ${-0.13 + i * 0.045}L.07 ${-0.108 + i * 0.045}L-.045 ${-0.086 + i * 0.045}Z`, s < 0 ? P.gold : P.blue, 0.5); });
      fill(g, "M-.225 -.06L-.19 -.06L-.19 .06L-.225 .06Z", P.gold);
    });
    band(g, "M.6 .2Q.63 .1 .59 .02", 0.014, P.green); fan(g, 0.59, 0.03, -2.3, -0.8, 5, 0, () => 0.085, 0.03, [P.blue, P.white]);
  });
  bar(g, -0.012, 0.146, 0.024, 0.083, P.blue); for (let i = 0; i < 3; i++) thin(g, `M-.03 ${0.158 + i * 0.027}Q0 ${0.168 + i * 0.027} .03 ${0.158 + i * 0.027}`, 1.6, P.white);   // (one river: no seam)
  const fish = (x: number, y: number, a: number, col: string) => put(g, x, y, a, () => { fill(g, "M.05 .0Q.02 -.032 -.02 -.01L-.05 -.026L-.05 .026L-.02 .01Q.02 .032 .05 .0Z", col, 0.8); dot(g.c, 0.026, -0.005, 0.005, P.black); });
  fish(0.29, 0.185, 0.25, P.gold); fish(-0.16, 0.19, 3.1, P.red); fish(-0.56, 0.33, 1.9, P.gold);
  star(g, 0, -0.15, 0.085, P.yellow, 5, 0.8); circ(g, 0, -0.15, 0.024, P.red, 0.7);
};
const nut: Draw = (g) => {
  // Nut, who is the sky: feet on one side of the door and hands on the other. She has the red sun at her lips; it will
  // be twelve hours, and there it is on the far side already
  const P = g.P, blue = mixHex(P.blue, P.black, 0.25);
  const body = "M-.6 .47L-.6 .36Q-.61 .2 -.57 .06Q-.53 -.16 -.36 -.2Q-.1 -.235 .2 -.215Q.36 -.21 .4 -.12L.4 -.03L.33 -.05Q.29 -.09 .2 -.095Q-.1 -.1 -.3 -.07Q-.43 -.03 -.46 .1Q-.5 .24 -.51 .36L-.51 .42L-.43 .455L-.43 .47Z";
  band(g, "M.31 -.14Q.47 -.12 .53 .1L.575 .4L.62 .44", 0.044, P.skinF);
  fill(g, body, blue); within(g, body, () => { for (let i = 0; i < 17; i++) { const t = i / 16, x = t < 0.35 ? -0.555 + 0.02 * (i % 2) + t * 0.12 : -0.52 + (t - 0.3) * 1.25, y = t < 0.35 ? 0.4 - t * 1.25 : -0.15 + 0.045 * (i % 2 ? 1 : -1); star(g, x, y, 0.024, P.yellow, 5); } });
  thin(g, "M-.49 -.11Q-.44 -.03 -.4 -.03M-.45 -.14Q-.4 -.06 -.36 -.055", 1.4, P.gold);
  band(g, "M.36 -.13Q.55 -.07 .58 .1L.625 .38L.655 .42", 0.044, P.skinF); for (const [x, y] of [[0.592, 0.19], [0.604, 0.26]]) put(g, x, y, 0.17, () => bar(g, -0.026, -0.01, 0.052, 0.02, P.gold));
  fill(g, "M.3 -.09L.4 -.1L.43 .02Q.42 .075 .37 .08L.34 .06L.315 .065L.3 .03L.275 .005L.3 -.02Z", P.skinF); fill(g, "M.29 -.12Q.4 -.2 .46 -.09Q.5 .02 .47 .15L.4 .15Q.42 .06 .385 .0L.375 -.055L.3 -.06Z", P.black);
  fill(g, "M.315 .0Q.335 .025 .365 .02Q.35 -.012 .315 .0Z", P.white, 0.6); dot(g.c, 0.337, 0.007, 0.007, P.black);
  circ(g, 0.2, 0.05, 0.062, P.red); glow(g, 0.2, 0.05, 0.13, 0.6, "#ffb060"); circ(g, -0.36, 0.05, 0.05, mixHex(P.red, P.yellow, 0.5));
  for (const [x, y] of [[-0.22, 0.02], [-0.1, 0.1], [0.02, 0.0]]) star(g, x, y, 0.035, P.yellow, 5, 0.6);
};
const crystalHeart: Draw = (g) => {
  // the heart that was asked for, cut from one stone, and the stone still growing out of it on both sides
  const P = g.P, ice = mixHex(P.white, TEAL, 0.4), deep = mixHex(TEAL, "#1c4a66", 0.5), rose = "#c06a9a";
  both(g, () => { crystal(g, 0.2, 0.12, 0.34, 0.09, 1.35, mixHex(P.white, "#8a6ad0", 0.4)); crystal(g, 0.18, 0.05, 0.4, 0.1, 1.08); crystal(g, 0.16, -0.02, 0.27, 0.075, 0.8, mixHex(P.white, "#8a6ad0", 0.25)); crystal(g, 0.42, 0.24, 0.17, 0.06, 1.75, ice); });
  const o = "M0 -.17L.07 -.265L.17 -.265L.235 -.17L.215 -.03L.1 .13L0 .235L-.1 .13L-.215 -.03L-.235 -.17L-.17 -.265L-.07 -.265Z";
  fill(g, o, rose); within(g, o, () => {
    const c = g.c, f = (d: string, col: string) => { c.fillStyle = col; c.fill(D(d)); };
    f("M0 -.17L-.07 -.265L-.17 -.265L-.235 -.17L-.11 -.12Z", mixHex(rose, "#ffffff", 0.55)); f("M-.235 -.17L-.11 -.12L-.085 .0L-.215 -.03Z", mixHex(rose, "#ffffff", 0.3)); f("M-.215 -.03L-.085 .0L0 .235Z", rose);
    f("M0 -.17L.07 -.265L.17 -.265L.235 -.17L.11 -.12Z", mixHex(rose, "#ffffff", 0.25)); f("M.235 -.17L.11 -.12L.085 .0L.215 -.03Z", mixHex(rose, deep, 0.45)); f("M.215 -.03L.085 .0L0 .235Z", mixHex(rose, deep, 0.75));
    f("M0 -.17L.11 -.12L.085 .0L0 .06L-.085 .0L-.11 -.12Z", mixHex(rose, "#ffffff", 0.72)); f("M-.085 .0L0 .06L.085 .0L0 .235Z", mixHex(rose, deep, 0.3));
  });
  thin(g, "M0 -.17L.11 -.12L.085 .0L0 .06L-.085 .0L-.11 -.12ZM-.235 -.17L-.11 -.12M.235 -.17L.11 -.12M-.215 -.03L-.085 .0M.215 -.03L.085 .0M0 .06L0 .235", 0.9);
  edge(g, o, 0.6, 2); lit(g, 0, -0.06, 0.02, 1); glow(g, 0, -0.05, 0.3, 0.6, "#ff9ad0"); both(g, () => thin(g, "M.27 -.21L.33 -.25M.29 -.13L.35 -.14M.2 -.285L.215 -.3", 1.8, P.white));
};
const waterClock: Draw = (g) => {
  // the clock that goes by dripping, half run out, between two eyes that are shut
  const P = g.P, stone = mixHex(P.white, P.grey, 0.35);
  put(g, 0, 0.01, 0, () => {
  both(g, () => {
    fill(g, "M.24 -.06Q.35 -.15 .49 -.05Q.36 .05 .24 -.06Z", mixHex(P.skinF, P.blue, 0.25)); band(g, "M.23 -.06Q.36 .05 .5 -.05", 0.016, P.black); thin(g, "M.24 -.13Q.36 -.215 .49 -.12", 4.5, P.black);
    for (const [x, y, a] of [[0.29, -0.012, 2.0], [0.335, 0.005, 1.75], [0.385, 0.006, 1.45], [0.435, -0.01, 1.15]]) thin(g, `M${x} ${y}l${Math.cos(a) * 0.05} ${Math.sin(a) * 0.05}`, 2.2, P.black);
    thin(g, "M.46 .02Q.45 .13 .38 .14Q.34 .13 .355 .1", 3, P.blue); star(g, 0.36, 0.235, 0.034, P.yellow, 5, 0.6); star(g, 0.23, 0.1, 0.02, P.yellow, 5); star(g, 0.47, 0.2, 0.02, P.yellow, 5);
  });
  const b = "M-.19 -.2L.19 -.2L.115 .06L-.115 .06Z"; fill(g, b, stone);
  within(g, b, () => { const q = mixHex(P.blue, TEAL, 0.3); g.c.fillStyle = q; g.c.fillRect(-0.2, -0.07, 0.4, 0.14); thin(g, "M-.2 -.07Q-.15 -.085 -.1 -.07T0 -.07T.1 -.07T.2 -.07", 2, P.white); for (let i = 0; i < 6; i++) for (const x of [-0.07, 0, 0.07]) dot(g.c, x, -0.165 + i * 0.039, 0.007, i > 2 ? P.white : P.black); });
  fill(g, "M-.21 -.235L.21 -.235L.2 -.195L-.2 -.195Z", P.gold); fill(g, "M-.13 .06L.13 .06L.15 .09L-.15 .09Z", P.gold); band(g, "M-.12 .09L-.14 .28M.12 .09L.14 .28", 0.022, P.ochre); thin(g, "M-.13 .19L-.075 .19M.13 .19L.075 .19", 3, P.ochre);
  fill(g, "M0 .105Q.022 .14 0 .155Q-.022 .14 0 .105Z", mixHex(P.blue, "#ffffff", 0.35), 0.7); glow(g, 0, 0.135, 0.08, 1);
  fill(g, "M-.085 .2L.085 .2Q.08 .285 .0 .285Q-.08 .285 -.085 .2Z", P.red); fill(g, ring(0, 0.2, 0.085, 0.018), mixHex(P.blue, TEAL, 0.3), 0.8); edge(g, b, 0.4);
  }, 0.84);
};
const brassWind: Draw = (g) => {
  // a face of brass let into the wall. It breathes in for as long as you care to wait, and then it breathes out
  const P = g.P, brass = P.gold, dark = mixHex(P.gold, P.black, 0.45), steam = mixHex(P.white, TEAL, 0.25);
  both(g, (s) => {
    const p = s < 0 ? "M.06 .13Q.2 .2 .28 .13Q.36 .04 .43 .1Q.48 .17 .42 .2Q.36 .21 .37 .16" : "M.06 .13Q.17 .21 .27 .17Q.4 .1 .45 .16Q.48 .23 .41 .24Q.37 .23 .39 .195";
    band(g, p, 0.034, steam); edge(g, p, 0.6, 3); const q = "M.05 .17Q.14 .26 .27 .25Q.33 .24 .32 .21"; band(g, q, 0.022, steam); edge(g, q, 0.4, 2);
    band(g, "M.17 -.13L.3 -.13L.3 -.02L.47 -.02", 0.03, mixHex(P.grey, P.blue, 0.3)); fill(g, "M.28 -.165L.32 -.165L.32 -.095L.28 -.095Z", P.red, 0.8); circ(g, 0.43, -0.02, 0.028, P.gold); thin(g, "M.43 -.045L.43 .005M.405 -.02L.455 -.02", 1.6);
  });
  const f = "M-.13 -.24Q0 -.3 .13 -.24Q.2 -.14 .19 -.03Q.21 .08 .12 .16Q.0 .22 -.12 .16Q-.21 .08 -.19 -.03Q-.2 -.14 -.13 -.24Z";
  fill(g, f, brass); within(g, f, () => { g.c.fillStyle = rgba(P.black, 0.16); g.c.fillRect(0.0, -0.3, 0.3, 0.6); for (let i = 0; i < 5; i++) bar(g, -0.2, -0.275 + i * 0.017, 0.4, 0.008, dark); }, 1);
  both(g, (s) => { circ(g, 0.125, 0.055, 0.056, mixHex(brass, P.red, 0.4), 0.8); thin(g, `M.09 .055a.035 .035 0 1 1 .02 .03`, 1.4, dark); fill(g, "M.035 -.095Q.085 -.145 .145 -.1Q.09 -.05 .035 -.095Z", P.black, 0.9); lit(g, 0.09 + 0.012 * s, -0.098, 0.014, 1); thin(g, "M.03 -.145Q.09 -.185 .155 -.14", 3.4, dark); for (const y of [-0.2, 0.12]) dot(g.c, 0.14 - (y > 0 ? 0.03 : 0.02), y, 0.009, dark); });
  fill(g, "M-.022 -.1L.022 -.1L.036 .02Q0 .045 -.036 .02Z", mixHex(brass, P.white, 0.25)); circ(g, 0, 0.115, 0.05, P.black); for (let i = 0; i < 4; i++) thin(g, `M-.045 ${0.09 + i * 0.017}L.045 ${0.09 + i * 0.017}`, 1.5, brass); glow(g, 0, 0.115, 0.14, 0.8);
};
const dryBarque: Draw = (g) => {
  // the god goes to the river in his boat, as every year, on four men's shoulders, the river not having come to him
  const P = g.P;
  fill(g, "M-.48 .245L.48 .245L.48 .3L-.48 .3Z", P.ochre); thin(g, "M-.4 .245L-.37 .27L-.39 .3M-.37 .27L-.28 .275L-.25 .245M-.28 .275L-.26 .3M-.1 .245L-.08 .28L-.12 .3M-.08 .28L.04 .27L.06 .3M.04 .27L.07 .245M.2 .245L.23 .275L.2 .3M.23 .275L.34 .27L.36 .245M.34 .27L.37 .3", 1.3);
  const man = (x: number, k: number) => { band(g, `M${x} .13L${x + 0.03 * k} .19L${x + 0.035 * k} .24L${x + 0.035 * k + 0.02} .24M${x} .13L${x - 0.03 * k} .19L${x - 0.045 * k} .24L${x - 0.045 * k + 0.02} .24`, 0.017, P.skin); fill(g, `M${x - 0.03} .15L${x + 0.03} .15L${x + 0.022} .08L${x - 0.022} .08Z`, P.white, 0.8); fill(g, `M${x - 0.026} .09L${x + 0.026} .09L${x + 0.03} .035L${x - 0.03} .035Z`, P.skin, 0.8); };
  for (const [x, k] of [[-0.32, 1], [-0.16, -1], [0.14, 1], [0.3, -1]]) man(x, k);
  band(g, "M-.42 .045L.42 .045", 0.02, P.red); for (const [x, k] of [[-0.32, 1], [-0.16, 1], [0.14, 1], [0.3, 1]]) thin(g, `M${x + 0.025 * k} .07L${x + 0.05 * k} .035`, 4, P.skin);
  g.c.save(); g.c.translate(0, -0.025); g.gl?.save();
  const h = "M-.45 -.17Q-.41 -.06 -.28 -.05L.28 -.05Q.41 -.06 .45 -.17Q.42 .03 .24 .03L-.24 .03Q-.42 .03 -.45 -.17Z"; fill(g, h, P.gold); thin(g, "M-.37 -.03Q0 .0 .37 -.03", 2.4, P.blue); edge(g, h, 0.4);
  both(g, () => { fill(g, "M.45 -.16Q.4 -.2 .43 -.25Q.49 -.24 .475 -.17Z", P.blue); dot(g.c, 0.445, -0.21, 0.01, P.white); });
  fill(g, "M-.15 -.05L-.14 -.25L.14 -.25L.15 -.05Z", P.white); fill(g, "M-.18 -.25Q0 -.34 .18 -.25L.16 -.225L-.16 -.225Z", P.red); within(g, "M-.15 -.05L-.14 -.225L.04 -.225Q.07 -.13 .03 -.05Z", () => { bar(g, -0.2, -0.3, 0.4, 0.3, P.blue); for (let i = 0; i < 5; i++) thin(g, `M${-0.12 + i * 0.035} -.23Q${-0.1 + i * 0.035} -.13 ${-0.13 + i * 0.035} -.04`, 1.4, P.white); });
  const l = "M.05 -.05Q.085 -.13 .06 -.225L.13 -.225L.138 -.05Z"; fill(g, l, P.black, 0.6); lit(g, 0.1, -0.15, 0.013, 1.2);
  g.gl?.restore(); g.c.restore();
  for (const x of [-0.32, -0.16, 0.14, 0.3]) { fill(g, `M${x - 0.03} .035Q${x - 0.06} -.0 ${x - 0.045} -.03Q${x - 0.01} -.045 ${x + 0.025} -.02L${x + 0.04} .005L${x + 0.022} .018L${x + 0.012} .04Z`, P.skin, 0.8); lit(g, x + 0.012, -0.004, 0.0075, 0.7); }
};
const twinPyramids: Draw = (g) => {
  // a pyramid, and the one it was built to answer, which stands on nothing; the two of them touch at a single place
  const P = g.P, night = mixHex(P.blue, P.black, 0.4);
  thin(g, ring(0, 0, 0.44, 0.13), 1.6, P.gold); for (const [x, y, r] of [[-0.36, -0.19, 0.03], [0.36, -0.21, 0.036], [-0.42, 0.18, 0.024], [0.4, 0.17, 0.026], [0.28, -0.11, 0.018], [-0.27, -0.1, 0.018]]) star(g, x, y, r, P.yellow, 4);
  fill(g, "M0 .0L.25 .29L-.25 .29Z", P.gold); fill(g, "M0 .0L.25 .29L.07 .29Z", mixHex(P.ochre, P.black, 0.35)); for (let i = 1; i < 6; i++) thin(g, `M${-0.043 * i} ${0.05 * i}L${0.012 * i} ${0.05 * i}L${0.043 * i} ${0.05 * i}`, 0.9);
  const u = "M0 .0L.25 -.29L-.25 -.29Z"; fill(g, u, night); within(g, u, () => { for (const [x, y] of [[-0.12, -0.23], [-0.03, -0.17], [0.04, -0.25], [0.1, -0.2], [0.0, -0.1], [-0.07, -0.26], [0.16, -0.26]]) star(g, x, y, 0.014, P.white, 4); thin(g, "M-.12 -.23L-.03 -.17L.04 -.25L.1 -.2M-.03 -.17L.0 -.1", 0.9, rgba(TEAL, 0.9)); }); edge(g, u, 0.9, 2.5); shine(g, u, 0.12);
  circ(g, -0.43, 0.025, 0.026, P.red); circ(g, 0.35, 0.082, 0.02, P.white); star(g, 0, 0, 0.075, mixHex(P.white, TEAL, 0.3), 8, 0.9); lit(g, 0, 0, 0.022, 1.6); glow(g, 0, 0, 0.22, 0.9);
};

/** Over the doors, floor by floor, in the order of the doors. */
export const CRESTS: Crest[][] = [
  [at(wingedSun), at(pyramids), at(wepwawet), at(apis), at(tools), at(hare), at(ibex), at(donkey), at(ostrich), at(sandals)],
  [at(khepriHill), at(greatEye), at(altar), at(lotusBloom), at(geese), at(hathor), at(wadjet), at(boltedShrine)],
  [at(handMirror), at(hoopoe), at(swords), at(aten), at(kingfisherPool), at(horizon), at(bee), at(collar), at(balance), at(sekhmet)],
  [at(sailboat), at(herons), at(tilapia), at(crocRiver), at(twoLands), at(heqet), at(duckRise), at(turtle), at(netters)],
  [at(sunBark), at(skySign), at(taweret), at(apep), at(moonStand), at(falconArch), at(hours), at(khepriBoat), at(nightGate), at(ramDisc)],
  [at(cluster), at(scorpion), at(prism), at(obelisks), at(oryx), at(chime), at(ouroboros), at(crystalKa), at(quartzLamp), at(geode), at(glassLotus)],
  [at(canopics), at(owl), at(lastFerry), at(mandrake), at(mask), at(batHang), at(jackalCurl), at(falseDoor), at(headrest), at(crocMummy)],
  [at(cogs), at(shadowHand), at(heartEngine), at(rotor), at(setBeast), at(iris), at(ankhPiston), at(bellows), at(pipeCobra), at(blackSun)],
  [at(bennu), at(orrery), at(foreleg), at(capWing), at(serpopards), at(comet), at(skyStair)],
  [],
];
/** Over the door of each floor's trial (floor 3 has none). */
export const EXAM_CRESTS: Record<number, Crest> = { 0: at(sphinx), 1: at(nameRing), 3: at(twoSprings), 4: at(nut), 5: at(crystalHeart), 6: at(waterClock), 7: at(brassWind), 8: at(dryBarque), 9: at(twinPyramids) };
/** Over each stair, where the wall shows above its steps: something in the air. */
export const OVER_STAIR: Crest[] = [at(vulture), at(maat), at(divingFalcon), at(kingfisher), at(nightSwallows), at(dragonfly), at(deathMoth)];
