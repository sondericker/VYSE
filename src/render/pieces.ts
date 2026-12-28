// The pieces of the light grammar: VYSE himself, crystals, tablets, optics, lamps, and the ship's own things.
// House rules, shared with sprites.ts: one dark outline, light from the top left, a soft shadow at the foot.
// Most pieces are drawn in their own small space where a hex is 1 wide and (0, 0) is its centre.
import { Ent, has, isPush } from "../core/sim";
import { VX, VY, stepX, stepY } from "../core/hex";
import { Color, GLYPH, Kind, NOUN_KIND, Q, SIGNS, Sign, TAKES_SIGN, isSign } from "../core/words";
import { BEAM, BEAM_RGB, FONT_HIERO, rgba } from "./theme";
import { aid, colorMark } from "./colorAid";
import { C, Look, OUT, RGB, TAU, drawFlame, glint, glow, hash, outline, rr, shadow } from "./sprites";
import { aten } from "./deeper";
import { hatPose, pebble, pebbleAt, saucer, stool, teaTime, teacup, watchFace } from "./eggs";

/**
 * What the room being drawn tells its pieces: how far up the pyramid it is (0..1, as a tier's `alien`), and where
 * the hexes of the APEX lie, so that each knows its place in the flower. RoomView sets these every frame.
 */
export const art = { alien: 0, apex: new Set<string>() };
/** 0 below the Crystal Sanctum, rising to 1 there: how far a piece is made by the builders rather than the Egyptians. */
const made = () => ease(0.45, 0.6, art.alien);
/** The pieces go the way the walls go, by degrees. A crystal is cut and fitted in gold on the first floors; machined,
 *  with fine traces etched along it, by the Barque; the builders' own, held in their hull metal, from the Sleepers up.
 *  Bronze fittings (rings, clamps, frames, hoods) turn to hull metal with a seam of their light about the Sanctum. */
const cutK = () => ease(0.04, 0.16, art.alien), traceK = () => ease(0.3, 0.52, art.alien), hullK = () => ease(0.6, 0.85, art.alien), ringK = () => ease(0.4, 0.62, art.alien);
/** Bronze given way to the builders' metal, k of the way. */
const metal = (bronze: string, hull: string, k: number) => (k <= 0 ? bronze : k >= 1 ? hull : rgba(mix(parse(bronze), parse(hull), k), 1));
const SEAM: RGB = [80, 235, 220];

/** A pointy-topped hexagon of width w. */
export function hexPath(c: C, x: number, y: number, w: number) {
  const R = w / Math.sqrt(3);
  c.moveTo(x, y - R);
  c.lineTo(x + w / 2, y - R / 2); c.lineTo(x + w / 2, y + R / 2); c.lineTo(x, y + R);
  c.lineTo(x - w / 2, y + R / 2); c.lineTo(x - w / 2, y - R / 2); c.closePath();
}
const ang = (d: number) => (d * Math.PI) / 3;
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const parse = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const WHITE: RGB = [255, 255, 255];
/** Shapes are written as path data, in units of a hex, and kept. */
const PATHS = new Map<string, Path2D>();
const D = (d: string) => { let p = PATHS.get(d); if (!p) PATHS.set(d, (p = new Path2D(d))); return p; };
/** Draw in a hex's own space; s = -1 mirrors it. */
function unit(c: C, x: number, y: number, T: number, s: number, f: () => void) { c.save(); c.translate(x, y); c.scale(T * s, T); c.lineJoin = c.lineCap = "round"; f(); c.restore(); }
const line = (T: number) => Math.max(1.4 / T, 0.032);
const grad = (c: C, x0: number, y0: number, x1: number, y1: number, ...s: string[]) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((v, i) => g.addColorStop(i / (s.length - 1), v)); return g; };
function dot(c: C, x: number, y: number, r: number, f: string | CanvasGradient, ry = r, a = 0) { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, r, ry, a, 0, TAU); c.fill(); }
/** Outline, then fill: the outline lies half outside the shape. */
function shape(c: C, d: string | Path2D, f: string | CanvasGradient, lw: number, out: string = OUT) {
  const p = typeof d === "string" ? D(d) : d;
  c.strokeStyle = out; c.lineWidth = lw * 2; c.stroke(p); c.fillStyle = f; c.fill(p);
}
const HEX = (w: number) => { const R = +(w / Math.sqrt(3)).toFixed(4), h = w / 2, q = +(R / 2).toFixed(4); return `M0 ${-R}L${h} ${-q}V${q}L0 ${R}L${-h} ${q}V${-q}Z`; };
/** The tools above, for the pieces in sprites.ts. */
export const kit = { ang, clamp, ease, lerp, parse, mix, D, unit, line, grad, dot, shape, HEX };
/** A plinth: a low hexagonal block with a gold pointer let into it, for things that face one way. */
export function plinth(c: C, T: number, w: number, dir: number, tone: [string, string, string], point = "#f0c860") {
  const lw = line(T); c.save(); c.translate(0, 0.045); shape(c, HEX(w), tone[2], lw); c.restore();
  c.fillStyle = grad(c, -w / 2, -w / 2, w / 2, w / 2, tone[0], tone[1]); c.fill(D(HEX(w)));
  c.strokeStyle = "rgba(255,248,220,0.4)"; c.lineWidth = lw * 0.5; c.stroke(D(HEX(w * 0.95)));
  c.save(); c.rotate(ang(dir)); shape(c, `M${w * 0.62} 0L${w * 0.42} -0.09Q${w * 0.47} 0 ${w * 0.42} 0.09Z`, point, lw * 0.6); c.restore();
}

// ----------------------------------------------------------------------------------------- VYSE

const VYSE: Record<string, [RGB, RGB]> = Object.fromEntries(Object.entries({
  // awake, and when he is not I
  coat: ["#a8322d", "#66605c"], coatD: ["#5c1720", "#3d3937"], coatL: ["#d95b45", "#827b75"], skin: ["#f6cfa0", "#b9ada0"], skinD: ["#d99a6b", "#8f8579"],
  hat: ["#2b2430", "#3c3939"], hatL: ["#5b4f66", "#5a5656"], band: ["#d8a13c", "#79736a"], trou: ["#e6d6ab", "#948c7f"], hair: ["#9a5a2c", "#7a716a"], hairL: ["#cf8a4c", "#958b81"],
  scarf: ["#2f9c98", "#6a7270"], scarfD: ["#1c6166", "#4b5251"], shirt: ["#fff6e2", "#a59d92"], brass: ["#f7cf6b", "#8d857a"], boot: ["#3a241a", "#332f2d"],
}).map(([k, [a, b]]) => [k, [parse(a), parse(b)]]));
const enum Act { None, Look, Watch, Hat, Brow, Whisker, Glare, Shift, Peer, Torch, Shiver, Swat, Yawn, Sneeze, Doze, Pebble, Twirl, Rewatch, Tea }
const IDLE = [Act.Look, Act.Watch, Act.Look, Act.Hat, Act.Whisker, Act.Look, Act.Brow];
// ---- idle business chosen by Ambient (ambient.ts runIdle): the name it sends in Look.idle
const ACTS: Record<string, Act> = { look: Act.Look, watch: Act.Watch, hat: Act.Hat, brow: Act.Brow, whisker: Act.Whisker, shift: Act.Shift, peer: Act.Peer, torch: Act.Torch, shiver: Act.Shiver, swat: Act.Swat, yawn: Act.Yawn, sneeze: Act.Sneeze, doze: Act.Doze, pebble: Act.Pebble, twirl: Act.Twirl, rewatch: Act.Rewatch, tea: Act.Tea };
/** What he can still do with his back to us; anything else becomes a look round. */
const BACK_OK = new Set([Act.Look, Act.Hat, Act.Shift, Act.Torch, Act.Swat, Act.Shiver, Act.Doze, Act.Yawn]);

/** Colonel Howard Vyse, 1837: top hat, frock coat, side whiskers, a scarf that lags behind him, a torch. */
// the gaits: strut (most), prance, the high kick, a stiff march, a skip, a sneak, a torch flourish, a tip of the hat
const gaitOf = (r: number) => r < 0.08 ? "kick" : r < 0.18 ? "march" : r < 0.28 ? "skip" : r < 0.36 ? "sneak" : r < 0.44 ? "flourish" : r < 0.5 ? "tip" : r > 0.78 ? "prance" : "strut";
const GAITS = new Map<number, { at: string; roll: number; roll2: number; recent: string[] }>();
/** The roll for the step he is on: new each time the hex he is heading for changes, kept while he is on the way. */
function gaitFor(id: number, at: string) {
  let g = GAITS.get(id);
  if (!g) { g = { at, roll: 0.6, roll2: 0.9, recent: [] }; GAITS.set(id, g); return g; }
  if (g.at === at) return g;
  g.at = at;
  let r = Math.random();
  for (let k = 0; k < 8; k++) {
    const name = gaitOf(r), last = g.recent[g.recent.length - 1];
    if (name !== last && (name === "strut" || name === "prance" || !g.recent.includes(name))) break;
    r = Math.random();
  }
  g.roll = r; g.roll2 = Math.random();
  g.recent.push(gaitOf(r)); if (g.recent.length > 4) g.recent.shift();
  return g;
}

export function vyse(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const w = L.will ?? (has(e, Q.I) ? 1 : 0), t = L.t, m = L.moving ?? 0, push = ease(0, 1, L.push ?? 0), bump = Math.sin((L.bump ?? 0) * Math.PI), land = L.land ?? 0;
  const s = e.dir === 2 || e.dir === 3 || e.dir === 4 ? -1 : 1, prof = e.dir === 0 || e.dir === 3, lw = line(T), lx = -s;
  const col = (k: string, a = 1) => rgba(mix(VYSE[k][1], VYSE[k][0], w), a);
  let back = e.dir >= 4, turned = 1;
  // what he does when nobody asks anything of him
  let act = Act.None, k = 0, u = 0;
  const st = L.still ?? t + e.id * 1.7;
  let len = 3.1;
  if (L.idle !== undefined) {
    // ---- idle: Ambient picks what and when; a key press clears it at once, so he is never slow to answer
    if (L.idle && w > 0.9 && !m && !push && !bump) {
      act = ACTS[L.idle] ?? Act.None; u = L.idleU ?? 0; len = L.idleLen ?? 3.1;
      // the rare things (eggs.ts) are done facing us: with his back turned he swings round first, and back again after
      if (act >= Act.Pebble) { const q = Math.min(u, len - u) / 0.2; if (back && q < 1) turned = Math.max(0.08, Math.abs(Math.cos(q * Math.PI))); if (back && q > 0.5) back = false; }
      else if (back && !BACK_OK.has(act)) act = Act.Look;
      k = ease(0, act === Act.Swat || act === Act.Sneeze ? 0.15 : 0.35, u) * (1 - ease(len - 0.4, len, u));
    }
  } else if (w > 0.9 && !m && !push && !bump && st > 2.2) {
    const q = (st - 2.2) / 5.6, n = Math.floor(q); u = (q - n) * 5.6; act = IDLE[(n + e.id) % IDLE.length];
    if (back && act !== Act.Look && act !== Act.Hat) act = Act.Look;
    k = ease(0, 0.35, u) * (1 - ease(2.7, 3.1, u));
  }
  if ((L.glare ?? 0) > 0.05 && !push && !back) { act = Act.Glare; k = ease(0, 1, L.glare!); }
  const A = (a: Act) => (act === a ? k : 0);
  // ---- idle poses chosen by Ambient (see ACTS): each a curve over u, the seconds into it
  const pd = (L.peer ?? 0) * s; // + the crystal is ahead of him, - behind
  const dzDroop = act === Act.Doze ? ease(0.2, 2.4, u) * (1 - ease(len - 0.8, len - 0.65, u)) : 0;
  const dzNod = act === Act.Doze ? dzDroop * 0.2 + (u < len - 0.8 ? Math.max(0, Math.sin((u - 2.4) * 3.1)) * 0.06 * ease(2.4, 2.8, u) : 0) : 0;
  const dzJerk = act === Act.Doze ? Math.sin(clamp((u - (len - 0.8)) / 0.5) * Math.PI) : 0; // and he wakes with a start
  const snz = act === Act.Sneeze ? (u < 1 ? -0.16 * ease(0.1, 1, u) : lerp(-0.16, 0.22, ease(1, 1.07, u)) * (1 - ease(1.2, 2.1, u))) : 0;
  const snBurst = act === Act.Sneeze ? Math.sin(clamp((u - 1) / 0.45) * Math.PI) : 0;
  // ---- the rare ones: a pebble on his hat, the hat tossed, the watch that runs backwards, tea
  const rare = act >= Act.Pebble && !back, tea = rare && act === Act.Tea ? teaTime(u, len) : null, sit = tea ? tea.sit : 0;
  const span = (a0: number, a1: number, b0: number, b1: number) => ease(a0, a1, u) * (1 - ease(b0, b1, u));
  const upLook = !rare ? 0 : act === Act.Pebble ? span(0.75, 1.0, 1.6, 1.9) : act === Act.Twirl ? span(0.5, 0.7, 1.25, 1.35) : 0, bow = rare && act === Act.Twirl ? span(1.42, 1.62, 1.85, 2.08) : 0;
  const ear = rare && act === Act.Rewatch ? span(3.3, 3.6, 4.3, 4.6) : 0, wag = rare && act === Act.Rewatch ? span(2.7, 2.8, 3.15, 3.25) * Math.sin(u * 44) : 0;
  const knock = rare && act !== Act.Tea ? Math.sin(clamp((u - (act === Act.Pebble ? 0.55 : act === Act.Twirl ? 1.29 : 99)) / 0.22) * Math.PI) : 0;
  const swing = act === Act.Swat ? u * 15 : 0, yo = act === Act.Yawn ? Math.sin(clamp((u - 0.2) / (len - 0.6)) * Math.PI) : 0, shv = A(Act.Shiver);
  // his gait: every step is his own, drawn at random when he sets off for a new hex, and he tries not to repeat
  // himself: no gait twice running, and the rarer ones not again within a few steps. Mostly a jaunty strut, now and
  // then a high prance, once in a while a ministerial high kick
  const { roll, roll2 } = gaitFor(e.id, e.x + "," + e.y);
  const walking = m > 0 && !push ? 1 : 0;
  const g = walking ? gaitOf(roll) : "";
  const silly = g === "kick" ? 1 : 0, march = g === "march" ? 1 : 0, skip = g === "skip" ? 1 : 0, sneak = g === "sneak" ? 1 : 0;
  const flourish = g === "flourish" ? Math.sin(m * Math.PI) : 0, tip = g === "tip" ? Math.sin(m * Math.PI) : 0;
  const prance = walking && !silly ? (g === "prance" ? 1.6 : march ? 0.35 : sneak ? 1.3 : 1) : 0;
  const kick = silly * Math.pow(Math.max(0, Math.sin(m * TAU)), 0.7);
  // after a step he does not simply stop: his weight carries on and comes back, his coat swings and settles, and now
  // and then he finishes with something of his own (a bob of the torch, a tug at his coat, a little bounce on his heels)
  const after = !walking && !push && L.still !== undefined ? L.still - 0.12 : -1;
  const settle = after > 0 && after < 0.9 ? Math.sin(after * 15) * Math.exp(-after * 6) : 0;
  const flair = after > 0.08 && after < 0.95 && roll2 < 0.45 ? Math.sin(clamp((after - 0.08) / 0.8) * Math.PI) : 0;
  const bob2 = roll2 < 0.15 ? flair : 0, tug = roll2 >= 0.15 && roll2 < 0.3 ? flair : 0, heel = roll2 >= 0.3 && roll2 < 0.45 ? flair : 0;
  const hop = (skip ? Math.abs(Math.sin(m * TAU)) * 0.06 : Math.sin(m * Math.PI) * 0.055 * (sneak ? 0.35 : march ? 0.6 : 1))
    + walking * Math.abs(Math.sin(m * TAU)) * 0.018 * prance + kick * 0.03 + heel * Math.max(0, Math.sin(after * 22)) * 0.022;
  const stride = Math.sin(m * TAU), br = Math.sin(t * (w > 0.5 ? 2.1 : 0.9)) * 0.007, sink = (1 - w) * 0.05 + push * 0.03 + land * 0.05 + sneak * Math.sin(m * Math.PI) * 0.05 + sit * 0.075 + knock * 0.02;
  const sway = walking * (stride * 0.045 * prance - kick * 0.18);
  const lean = push * 0.2 + m * (1 - m) * 0.3 * (1 - silly) * (1 - march) * (1 + sneak) - bump * 0.24 - A(Act.Glare) * 0.08 + (1 - w) * 0.05 + sway - settle * 0.07
    + A(Act.Shift) * 0.05 * Math.sin(u * 2.3) + A(Act.Peer) * 0.08 * Math.sign(pd || 1) + shv * Math.sin(t * 52) * 0.012 + snBurst * 0.07 + A(Act.Swat) * Math.sin(swing * 0.7) * 0.035 + dzDroop * 0.035 + bow * 0.16 - sit * 0.03;
  const glance = act === Act.Look ? k * (u < 1.5 ? -1 : 0.6) : act === Act.Glare ? -0.4 * k : act === Act.Peer ? k * (pd >= 0 ? 0.9 : -1) : act === Act.Torch ? k * Math.sin(u * 1.9) * 0.9 : rare && act === Act.Pebble ? -0.9 * span(1.9, 2.3, 4.0, 4.4) : tea ? sit * (1 - tea.sip) * (1 - tea.look) * Math.sin(u * 0.75) * 0.7 : 0;
  shadow(c, x, y + T * 0.015, T, 0.27 - hop * 0.8, 0.36);
  if (w > 0.5) glow(c, x + s * T * 0.27, y - T * 0.2, T * 0.75, [255, 176, 82], 0.3 + 0.04 * Math.sin(t * 13) + 0.03 * Math.sin(t * 7.3));
  unit(c, x, y - hop * T, T, s * turned, () => {
    if (tea) stool(c, tea.fold, OUT, lw);
    const lag = -Math.sin(m * Math.PI) * 0.085 + bump * 0.06 + settle * 0.06, fl = Math.sin(t * 2.7) * 0.008 * w + (m ? Math.sin(t * 24) * 0.014 : 0);
    // legs and boots stay where they are planted; the rest leans over them
    const reach = 1 + walking * 0.4 * prance;
    const fA = -0.062 + stride * 0.075 * reach - push * 0.13 + kick * 0.32, fB = 0.062 - stride * 0.075 * reach + push * 0.03, hip = 0.17 + sink;
    for (const [hx, fx, lift, high] of [[-0.05, lerp(fA, 0.17, sit), Math.max(0, stride), kick], [0.05, lerp(fB, 0.105, sit), Math.max(0, -stride), 0]]) {
      // a strutting knee comes up and forward; the high kick goes up straight-legged, toe to the ceiling
      const knee = lift * walking * (1 - silly) * (1 - march) * 0.06 * prance;
      const seat = (0.02 - hx) * 0.4;   // sat down: his knees come forward, one a little before the other
      const fy = 0.335 - lift * (0.03 + walking * 0.06 * prance) * (1 - high) - high * 0.34, kx = lerp((hx + fx) / 2 + 0.018 + sink * 0.4 + knee * 1.6 - high * 0.01, 0.23 + seat, sit);
      const ky = lerp((hip + fy) / 2 - knee * 0.6, 0.17, sit);
      const leg = (wd: number, f: string) => { c.strokeStyle = f; c.lineWidth = wd; c.beginPath(); c.moveTo(hx, hip); c.quadraticCurveTo(kx, ky, fx, fy); c.stroke(); };
      leg(0.078 + lw * 2, OUT); leg(0.078, col("trou"));
      // the boot points its toe as it swings, and points it at the sky in a high kick
      const toe = walking ? -lift * 0.35 * (1 - silly) - high * 1.1 : 0;
      c.save(); c.translate(fx, fy); if (toe) c.rotate(toe); shape(c, "M-.04 -.05L.034 -.05L.036 -.012Q.085 -.008 .088 .03H-.042Z", col("boot"), lw * 0.9);
      c.fillStyle = col("hairL", 0.35); c.fillRect(-0.026, -0.044, 0.014, 0.05); c.restore();
    }
    c.translate(0, 0.33); c.rotate(lean); c.translate(0, -0.33 + sink);
    const H = { x: 0.012 + (prof ? 0.012 : 0) + A(Act.Watch) * 0.012 + (1 - w) * 0.02, y: -0.2 - br * 1.4 + A(Act.Watch) * 0.014 + (1 - w) * 0.035 + land * 0.02 + shv * 0.014 - yo * 0.01, r: A(Act.Watch) * 0.16 + (1 - w) * 0.3 + glance * -0.05 - bump * 0.12 - A(Act.Whisker) * 0.08 - walking * 0.06 - kick * 0.1
      - yo * 0.14 + dzNod - dzJerk * 0.1 + snz + A(Act.Swat) * Math.sin(u * 17) * 0.07 + shv * Math.sin(t * 61) * 0.025 - A(Act.Torch) * 0.05 + A(Act.Peer) * 0.05
      - upLook * 0.17 + A(Act.Rewatch) * 0.13 - ear * 0.3 + (tea ? tea.look * 0.12 - tea.sip * 0.1 : 0) + (rare && act === Act.Pebble ? -0.1 * span(1.9, 2.3, 4.0, 4.4) : 0) };
    // where the hands are: the torch hand in front, the free hand wherever it is wanted
    let th = { x: lerp(0.262, 0.275, push) + bump * 0.05 - flourish * 0.05, y: lerp(0.045, -0.1, push) + br - bump * 0.08 + (1 - w) * 0.13 + Math.abs(stride) * -0.012 - flourish * 0.13 - bob2 * 0.06 + march * stride * 0.02 };
    // idle: the torch held up high to see by; drooping as he dozes; bobbing as he flails; held in close when cold
    th = { x: lerp(th.x, 0.2, A(Act.Torch)), y: lerp(th.y, -0.24, A(Act.Torch)) + dzDroop * 0.07 + A(Act.Swat) * Math.sin(swing + 1) * 0.03 + shv * 0.02 };
    // the free arm swings with the strut and flicks its wrist at the top of the swing; a high kick flings it up and back
    let fh = { x: -0.19 - stride * 0.05 * (1 + walking * 0.8 * prance + march * 2.2) + lag * 0.3 + (1 - w) * 0.03 - kick * 0.06, y: 0.135 + br - Math.abs(stride) * 0.02 + (1 - w) * 0.05 - walking * Math.max(0, -stride) * 0.06 * prance - kick * 0.13 };
    const go = (gx: number, gy: number, g: number) => { fh = { x: lerp(fh.x, gx, g), y: lerp(fh.y, gy, g) }; };
    go(0.345, 0.0, push); go(-0.27, -0.12, bump); go(-0.1, 0.21, tug);
    go(0.045, 0.045, A(Act.Watch)); go(H.x - 0.14, H.y - 0.09 - 0.02 * Math.sin(clamp((u - 0.5) / 1.6) * TAU), Math.max(A(Act.Hat), tip));
    go(H.x - 0.03 + Math.sin(u * 5) * 0.05, H.y - 0.055, A(Act.Brow)); go(H.x + 0.085 + Math.sin(u * 9) * 0.008, H.y + 0.045, A(Act.Whisker)); go(H.x + 0.075, H.y - 0.065, A(Act.Glare));
    // idle: hugging himself; flailing round his head at the flies; a long stretch with the yawn; a knuckle under the nose
    go(0.05, 0.035, shv); go(H.x + Math.cos(swing) * 0.21, H.y - 0.13 + Math.sin(swing) * 0.15, A(Act.Swat)); go(H.x - 0.2, H.y - 0.17, yo * k); go(H.x + 0.075, H.y + 0.035, A(Act.Sneeze) * ease(1.25, 1.6, u));
    // the rare ones: his hand goes where the hat, the watch or the cup is
    const hat = rare ? hatPose(L.idle!, u, H) : null, cup = { x: 0.125, y: 0.125 }, dial = { x: lerp(0.045, H.x - 0.15, ear) + wag * 0.012, y: lerp(0.0, H.y + 0.05, ear) };
    if (rare) {
      if (act === Act.Twirl) go(H.x - 0.19, H.y - 0.13, span(0.05, 0.25, 1.3, 1.6));
      if (act === Act.Pebble) { go(H.x - 0.14, H.y - 0.07, span(1.35, 1.7, 4.8, 5.2)); if (hat) go(hat.x - 0.05 * Math.cos(hat.r), hat.y + 0.03 - 0.05 * Math.sin(hat.r), hat.off); }
      if (act === Act.Rewatch) go(dial.x - 0.05, dial.y + 0.07, A(Act.Rewatch));
      if (tea) { cup.x = lerp(lerp(cup.x, H.x + 0.022, tea.sip), 0.1, tea.look); cup.y = lerp(lerp(cup.y, H.y + 0.13, tea.sip), -0.02, tea.look); go(cup.x - 0.064, cup.y - 0.03, Math.max(tea.cup, span(0.95, 1.2, len - 1.6, len - 1.2))); }
    }
    const front = push > 0.3 || tip > 0.3 || (act !== Act.None && act !== Act.Look && act !== Act.Shift && act !== Act.Peer && act !== Act.Torch && act !== Act.Doze && k > 0.3), hatUp = dzJerk * 0.05 + snBurst * 0.06 + A(Act.Swat) * Math.abs(Math.sin(u * 17)) * 0.015 + bump * 0.12 + tip * 0.035 - knock * 0.018 + (act === Act.Hat ? k * 0.05 * Math.sin(clamp((u - 0.4) / 1.7) * Math.PI) : 0);
    const arm = (sx: number, sy: number, h: { x: number; y: number }, bend: number, f: string) => {
      const dx = h.x - sx, dy = h.y - sy, l = Math.hypot(dx, dy) || 1, b = bend * Math.max(0.02, 0.24 - l) * 1.2, ex = (sx + h.x) / 2 - (dy / l) * b, ey = (sy + h.y) / 2 + (dx / l) * b;
      const p = (wd: number, cl: string) => { c.strokeStyle = cl; c.lineWidth = wd; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(ex, ey, h.x, h.y); c.stroke(); };
      dot(c, h.x, h.y, 0.036 + lw, OUT); p(0.078 + lw * 2, OUT); p(0.078, f);
      // the cuff, then the hand
      const ux = h.x - ex, uy = h.y - ey, ul = Math.hypot(ux, uy) || 1; c.strokeStyle = col("brass"); c.lineWidth = 0.082; c.lineCap = "butt"; c.beginPath(); c.moveTo(h.x - (ux / ul) * 0.032, h.y - (uy / ul) * 0.032); c.lineTo(h.x - (ux / ul) * 0.014, h.y - (uy / ul) * 0.014); c.stroke(); c.lineCap = "round";
      dot(c, h.x + (ux / ul) * 0.014, h.y + (uy / ul) * 0.014, 0.036, col("skin"));
    };
    const torch = () => {
      const a = 0.1 + dzDroop * 0.9 - A(Act.Torch) * 0.1 + (1 - w) * 0.9 - push * 0.35 + bump * 0.4 - flourish * 0.9 - bob2 * 0.35;
      c.save(); c.translate(th.x, th.y); c.rotate(a); shape(c, "M-.017 .1L.017 .1L.024 -.11L-.024 -.11Z", "#8a5a2b", lw * 0.8); shape(c, "M-.03 -.1H.03L.036 -.16H-.036Z", w > 0.5 ? "#5a2f14" : "#2d2826", lw * 0.8); c.restore();
      const hx = th.x + Math.sin(a) * 0.17, hy = th.y - Math.cos(a) * 0.17;
      if (w > 0.5) { drawFlame(c, hx + lag * 0.3, hy, 0.078 * (0.7 + 0.3 * w), t, e.id); }
      else for (let i = 0; i < 3; i++) { const p = (t * 0.32 + i / 3) % 1; c.strokeStyle = `rgba(200,198,205,${0.45 * Math.sin(p * Math.PI)})`; c.lineWidth = 0.014 + p * 0.02; c.beginPath(); c.moveTo(hx + Math.sin(p * 5 + i) * 0.03, hy - p * 0.24); c.lineTo(hx + Math.sin(p * 5 + i + 0.7) * 0.035, hy - p * 0.24 - 0.04); c.stroke(); }
    };
    if (back) { torch(); arm(0.115, -0.045, th, 1, col("coatD")); if (front) arm(-0.115, -0.045, fh, -1, col("coat")); }
    if (!front) arm(-0.115, -0.045, fh, -1, s > 0 ? col("coat") : col("coatD"));
    // the coat: skirts that lag behind a step, a cut-away front over a pale waistcoat
    const hem = (px: number, q: number) => px + (lag + fl) * q;
    const coat = new Path2D(back
      ? `M-.105 -.1Q0 -.135 .105 -.1C.155 -.065 .125 .02 .12 .07L${hem(0.185, 0.8)} .255Q${hem(0.1, 1)} .285 ${hem(0.012, 1)} .27L0 .13L${hem(-0.012, 1.2)} .27Q${hem(-0.1, 1.2)} .29 ${hem(-0.19, 1.5)} .255L-.12 .07C-.125 .02 -.155 -.065 -.105 -.1Z`
      : `M-.105 -.1Q0 -.135 .105 -.1C.155 -.065 .125 .02 .12 .07L${hem(0.17, 0.8) - sit * 0.03} ${0.245 - sit * 0.1}Q${hem(0.12, 0.8)} ${0.272 - sit * 0.1} ${hem(0.075, 0.8)} ${0.25 - sit * 0.1}L.035 .1L-.02 .1L${hem(-0.06, 1.2)} ${0.26 - sit * 0.09}Q${hem(-0.12, 1.4)} ${0.29 - sit * 0.08} ${hem(-0.195, 1.6)} ${0.255 - sit * 0.05}L-.12 .07C-.125 .02 -.155 -.065 -.105 -.1Z`);
    if (!back) shape(c, "M-.06 -.1H.08L.075 .17Q.01 .2 -.055 .17Z", grad(c, 0, -0.1, 0, 0.19, col("shirt"), col("trou")), lw);
    shape(c, coat, grad(c, lx * 0.17, -0.08, -lx * 0.17, 0.1, col("coatL"), col("coat"), col("coatD")), lw);
    c.save(); c.clip(coat);
    c.strokeStyle = col("coatD", 0.7); c.lineWidth = lw * 0.7; c.beginPath();
    if (back) { c.moveTo(0, -0.1); c.lineTo(0, 0.13); c.moveTo(-0.11, 0.075); c.lineTo(0.11, 0.075); } else { c.moveTo(-0.12, 0.075); c.lineTo(-0.02, 0.085); c.moveTo(0.05, 0.085); c.lineTo(0.12, 0.075); c.moveTo(-0.1, 0.14); c.lineTo(hem(-0.13, 1.3), 0.26); }
    c.stroke(); c.restore();
    if (back) { for (const q of [-0.03, 0.03]) dot(c, q, 0.092, 0.011, col("brass")); }
    else {
      // lapels, buttons, watch chain
      c.fillStyle = col("coatL"); c.strokeStyle = OUT; c.lineWidth = lw * 0.6; for (const d of ["M.105 -.1L.035 .1L.02 .02L.05 -.02L.03 -.03L.055 -.11Z", "M-.085 -.105L-.02 .1L-.01 .02L-.045 -.02L-.022 -.03L-.04 -.11Z"]) { c.fill(D(d)); c.stroke(D(d)); }
      for (const q of [0.04, 0.085, 0.13]) dot(c, 0.012, q, 0.011, col("brass"));
      c.strokeStyle = col("brass"); c.lineWidth = lw * 0.5; c.beginPath(); c.moveTo(0.012, 0.085); c.quadraticCurveTo(lerp(-0.02, fh.x, A(Act.Watch)), lerp(0.13, fh.y + 0.03, A(Act.Watch)), lerp(-0.045, fh.x, A(Act.Watch)), lerp(0.105, fh.y, A(Act.Watch))); c.stroke();
    }
    // the scarf, whose tail is always a moment behind
    const ta = -0.12 + lag * 1.2, tw = Math.sin(t * 3.1) * 0.012 * w + fl;
    shape(c, new Path2D(`M-.04 -.115L-.085 -.09Q${ta - 0.02} ${-0.05 + tw} ${ta - 0.075} ${0.02 + tw * 2 - Math.abs(lag) * 0.6}L${ta - 0.03} ${0.05 + tw * 2 - Math.abs(lag) * 0.6}Q${ta + 0.04} 0 -.02 -.07Z`), grad(c, -0.05, -0.1, -0.18, 0.05, col("scarf"), col("scarfD")), lw * 0.8);
    shape(c, "M-.095 -.105Q0 -.055 .098 -.108Q.1 -.15 0 -.14Q-.1 -.15 -.095 -.105Z", col("scarf"), lw * 0.8);
    // the head
    c.save(); c.translate(H.x, H.y); c.rotate(H.r);
    const fx = (prof ? 0.036 : 0.012) + glance * (prof ? 0.05 : 0.035);
    if (back) {
      shape(c, "M-.1 -.02C-.11 -.12 .11 -.12 .1 -.02C.1 .05 .06 .095 0 .095C-.06 .095 -.1 .05 -.1 -.02Z", grad(c, lx * 0.1, 0, -lx * 0.1, 0, col("hairL"), col("hair")), lw);
      for (const q of [-1, 1]) shape(c, `M${q * 0.085} -.03Q${q * 0.14} .03 ${q * 0.1} .085Q${q * 0.07} .06 ${q * 0.07} .01Z`, col("hair"), lw * 0.7);
      c.strokeStyle = rgba(parse("#5c3216"), 0.4 * w + 0.1); c.lineWidth = lw * 0.5; c.beginPath(); for (const q of [-0.05, 0, 0.05]) { c.moveTo(q, -0.02); c.quadraticCurveTo(q * 1.2, 0.04, q * 0.8, 0.08); } c.stroke();
    } else {
      shape(c, "M-.1 -.03C-.1 -.12 .1 -.12 .1 -.03C.103 .055 .055 .1 .008 .1C-.05 .1 -.1 .055 -.1 -.03Z", grad(c, lx * 0.1, -0.06, -lx * 0.1, 0.06, col("skin"), col("skin"), col("skinD")), lw);
      // side whiskers, the pride of the regiment, running into the moustache
      const wh = grad(c, 0, -0.06, 0, 0.11, col("hair"), col("hairL"));
      const chop = (q: number, o: number) => { c.fillStyle = wh; c.strokeStyle = OUT; c.lineWidth = lw * 0.6; const p = new Path2D(`M${q * 0.098 + o} -.07Q${q * 0.155 + o} .02 ${q * 0.118 + o} .1Q${q * 0.06 + o} .115 ${q * 0.05 + o * 1.3} .062Q${q * 0.078 + o} .03 ${q * 0.066 + o} -.05Z`); c.fill(p); c.stroke(p); };
      chop(-1, fx * 0.5); chop(1, fx * 0.25);
      const blink = w < 0.5 || (t * 0.31 + e.id * 0.13) % 1 > 0.97 || bump > 0.5 || A(Act.Brow) > 0.6 || A(Act.Swat) > 0.5 || yo > 0.35 || knock > 0.4 || (tea && tea.sip > 0.7) || dzDroop > 0.3 || (act === Act.Sneeze && u > 0.6 && u < 1.4), gz = L.gaze ? L.gaze[0] * s : 0, gy = L.gaze ? L.gaze[1] : 0, look = glance * 0.012 + gz * 0.008;
      const down = (A(Act.Watch) + A(Act.Rewatch) * (1 - ear) + (tea ? tea.look : 0)) * 0.012 - upLook * 0.012, ey = -0.012 + down, EX = [fx - 0.036, fx + 0.038];
      dot(c, fx - 0.06, 0.03, 0.018, `rgba(226,96,70,${0.3 * w})`, 0.012); dot(c, fx + 0.066, 0.03, 0.016, `rgba(226,96,70,${0.3 * w})`, 0.012);
      for (const q of EX) {
        if (blink) { c.strokeStyle = OUT; c.lineWidth = lw * 0.55; c.beginPath(); c.arc(q, ey - 0.004, 0.014, 0.3, Math.PI - 0.3); c.stroke(); continue; }
        dot(c, q, ey, 0.02, "#fffdf4", 0.021); dot(c, q + look + 0.004, ey + 0.002 + down * 0.5 + gy * 0.006, 0.0125, "#23160c", 0.0155); dot(c, q + look, ey - 0.005, 0.004, "#fff");
      }
      // eyebrows say what he thinks of it
      const up = bump * 0.022 + A(Act.Look) * 0.008 + (L.wake ?? 0) * 0.016 + dzJerk * 0.03 + (act === Act.Sneeze && u < 1 ? 0.018 * k : 0) + A(Act.Peer) * 0.01 + upLook * 0.012 + (rare && act === Act.Rewatch ? 0.02 * span(0.5, 0.8, 2.6, 3) : 0) + (tea ? tea.look * 0.014 : 0), cross = push * 0.014 - up * 0.3; c.strokeStyle = col("hair"); c.lineWidth = lw * 0.75;
      c.beginPath(); c.moveTo(EX[0] - 0.02, ey - 0.034 - up); c.lineTo(EX[0] + 0.016, ey - 0.036 - up + cross); c.moveTo(EX[1] - 0.016, ey - 0.036 - up + cross); c.lineTo(EX[1] + 0.02, ey - 0.034 - up); c.stroke();
      const nx = fx + (prof ? 0.02 : 0.006) + glance * 0.01; dot(c, nx, 0.02, 0.0185, col("skinD"), 0.0165); dot(c, nx - 0.003 * s, 0.0155, 0.0145, col("skin"), 0.012);
      const cu = Math.sin(t * 2.1) * 0.003 + A(Act.Whisker) * 0.014 * (1 + Math.sin(u * 9)); // the ends curl when he twirls them
      const mu = new Path2D(`M${nx} .034Q${nx + 0.035} .026 ${nx + 0.06} .045Q${nx + 0.082} .05 ${nx + 0.088} ${0.03 - cu}Q${nx + 0.09} .078 ${nx + 0.045} .073Q${nx + 0.015} .07 ${nx} .056Q${nx - 0.015} .07 ${nx - 0.045} .073Q${nx - 0.09} .078 ${nx - 0.088} .03Q${nx - 0.082} .05 ${nx - 0.06} .045Q${nx - 0.035} .026 ${nx} .034Z`);
      if (yo > 0.05) { dot(c, nx, 0.088, 0.028 * yo + lw * 0.5, OUT, 0.034 * yo + lw * 0.5); dot(c, nx, 0.088, 0.028 * yo, "#5b1c14", 0.034 * yo); } // idle: the yawn, under the moustache
      c.strokeStyle = OUT; c.lineWidth = lw * 0.9; c.stroke(mu); c.fillStyle = col("hairL"); c.fill(mu);
      if (snBurst > 0.15) for (let i = 0; i < 5; i++) dot(c, nx + 0.06 + (u - 1) * 0.5 * (0.6 + i * 0.2), 0.05 + (i - 2) * 0.016 * (u - 0.9) * 3, 0.007, `rgba(235,240,250,${0.7 * snBurst})`);
      if (bump > 0.4) dot(c, nx, 0.086, 0.014, "#5b1c14");
    }
    // the hat
    const hatArt = () => {
      shape(c, "M-.098 0C-.092 -.08 -.1 -.17 -.118 -.212Q0 -.25 .118 -.212C.1 -.17 .092 -.08 .098 0Z", grad(c, lx * 0.12, 0, -lx * 0.12, 0, col("hat"), col("hatL"), col("hat"), col("hat")), lw);
      c.fillStyle = col("hatL"); c.beginPath(); c.ellipse(0, -0.213, 0.112, 0.019, 0, 0, TAU); c.fill();
      c.fillStyle = col("band"); c.fill(D("M-.097 -.01C-.096 -.03 -.095 -.045 -.095 -.06Q0 -.045 .095 -.06C.095 -.045 .096 -.03 .097 -.01Z"));
      c.strokeStyle = OUT; c.lineWidth = lw * 0.5; c.stroke(D("M-.095 -.06Q0 -.045 .095 -.06"));
      shape(c, "M-.175 -.018Q-.16 .03 0 .032Q.16 .03 .175 -.018Q.12 .004 0 .005Q-.12 .004 -.175 -.018Z", grad(c, lx * 0.17, 0, -lx * 0.17, 0, col("hatL"), col("hat")), lw * 0.9);
      // the pebble, while it lies on the crown of it
      if (rare && act === Act.Pebble) { const p = pebbleAt(u, H); if (p?.on) pebble(c, 0.012, -0.222 + p.y, 1, OUT, lw); }
    };
    if (!hat) { c.translate(-0.002, -0.066 - hatUp + (1 - w) * 0.03); c.rotate(-0.05 + bump * 0.25 - (act === Act.Hat ? k * 0.08 * Math.sin(u * 4) : 0) + (1 - w) * 0.05); hatArt(); }
    else {
      // bare-headed for once: his hair as a hat leaves it, flat, with one lock that never would lie down
      shape(c, "M-.1 -.022C-.116 -.13 .116 -.13 .1 -.022Q.088 -.066 .03 -.07Q-.04 -.06 -.075 -.062Q-.094 -.05 -.1 -.022Z", grad(c, -0.1, -0.1, 0.1, 0, col("hairL"), col("hair")), lw * 0.8);
      c.strokeStyle = OUT; c.lineWidth = 0.014 + lw; c.beginPath(); c.moveTo(-0.01, -0.095); c.quadraticCurveTo(0.0, -0.135, 0.032, -0.132); c.stroke(); c.strokeStyle = col("hairL"); c.lineWidth = 0.014; c.stroke();
    }
    c.restore();
    // idle: the swish of his hand round his head as he flails
    if (A(Act.Swat) > 0.3) { c.strokeStyle = `rgba(255,248,228,${0.55 * A(Act.Swat)})`; c.lineWidth = 0.012; c.beginPath(); c.ellipse(H.x, H.y - 0.13, 0.21, 0.15, 0, swing - 1.3, swing - 0.25); c.stroke(); }
    // idle: breath smoking in the cold; the drop he flicks off his brow
    if (!back && shv > 0.05) for (let i = 0; i < 2; i++) { const p = (t * 0.6 + i / 2) % 1; dot(c, H.x + 0.12 + p * 0.09, H.y + 0.06 - p * 0.06, 0.014 + p * 0.03, `rgba(232,242,255,${0.32 * (1 - p) * shv})`, 0.01 + p * 0.022); }
    if (act === Act.Brow && u > 1.6 && u < 2.5) { const p = u - 1.6; dot(c, fh.x - 0.03 - p * 0.05, fh.y + 0.02 + p * p * 0.5, 0.011, `rgba(170,225,245,${0.9 * (1 - p / 0.9)})`, 0.015); }
    if (rare) {
      if (hat) {
        // off his head, on its way to his hand or through the air
        const bx = H.x + Math.sin(H.r) * 0.066, by = H.y - Math.cos(H.r) * 0.066;
        c.save(); c.translate(lerp(bx, hat.x, hat.off), lerp(by, hat.y, hat.off)); c.rotate(lerp(H.r - 0.05, hat.r, hat.off));
        hatArt(); c.restore();
      }
      const p = act === Act.Pebble ? pebbleAt(u, { x: H.x, y: H.y - 0.285 }) : null;
      if (p && !p.on) { if (u < 3) pebble(c, p.x, p.y, p.a, OUT, lw); else { c.save(); c.translate(0, 0.33); c.rotate(-lean); c.translate(0, -0.33 - sink); pebble(c, p.x, p.y, p.a, OUT, lw); c.restore(); } }
      if (act === Act.Rewatch) {
        c.strokeStyle = col("brass"); c.lineWidth = lw * 0.6; c.beginPath(); c.moveTo(0.012, 0.085); c.quadraticCurveTo(lerp(0.0, dial.x, k) - 0.05, lerp(0.13, dial.y + 0.16, k), lerp(-0.045, dial.x, k), lerp(0.105, dial.y - 0.1 * k, k)); c.stroke();
      }
      if (tea) saucer(c, 0.135, 0.128, tea.cup, OUT, lw);
    }
    if (!back) { torch(); arm(0.115, -0.045, th, 1, s > 0 ? col("coatD") : col("coat")); if (front) arm(lerp(-0.105, 0.02, push), lerp(-0.045, -0.02, push), fh, 1, col("coat")); }
    if (rare && act === Act.Rewatch && k > 0.25) watchFace(c, dial.x, dial.y, 0.08 * ease(0.25, 0.9, k), u, OUT, lw, new Date());
    // his thumb over the rim of it
    if (rare && act === Act.Rewatch && k > 0.6) for (const [wd, cl] of [[0.034 + lw * 1.6, OUT], [0.034, col("skin")]] as const) { c.strokeStyle = cl; c.lineWidth = wd; c.lineCap = "round"; c.beginPath(); c.moveTo(dial.x - 0.076, dial.y + 0.074); c.lineTo(dial.x - 0.06, dial.y + 0.056); c.stroke(); }
    if (tea) teacup(c, cup.x, cup.y, -0.22 * tea.sip - tea.tip, tea.cup, tea.tea, t, OUT, lw);
    if (A(Act.Watch) > 0.4) { const qx = fh.x + 0.012, qy = fh.y + 0.03; dot(c, qx, qy, 0.036, OUT); dot(c, qx, qy, 0.028, "#f7cf6b"); dot(c, qx, qy, 0.02, "#fffbe8"); c.strokeStyle = OUT; c.lineWidth = lw * 0.35; c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + Math.sin(t * 2) * 0.014, qy - Math.cos(t * 2) * 0.014); c.stroke(); }
    // effort, and the bump that puts stars in his eyes
    if (push > 0.6) for (let i = 0; i < 2; i++) { const p = (t * 1.6 + i / 2) % 1; dot(c, H.x - 0.1 - p * 0.09, H.y - 0.06 - Math.sin(p * Math.PI) * 0.06, 0.011, `rgba(170,225,245,${1 - p})`, 0.016); }
    if (bump > 0.3) for (let i = 0; i < 3; i++) { const q = t * 7 + (i * TAU) / 3; glint(c, H.x + Math.cos(q) * 0.16, H.y - 0.1 + Math.sin(q) * 0.045, 0.036, bump, "255,226,120"); }
  });
  if ((L.wake ?? 0) > 0.02) spark(c, x, y - T * 0.1, T, L.wake!, e.id);
}

/** Something has just become I: a ring of small lights flung out of it. k runs 1 to 0. */
export function spark(c: C, x: number, y: number, T: number, k: number, seed: number) {
  const o = 1 - k, r = T * (0.2 + 0.42 * (1 - (1 - o) * (1 - o)));
  glow(c, x, y, T * 0.8, [255, 222, 130], 0.5 * k * k);
  for (let i = 0; i < 9; i++) { const q = (i / 9) * TAU + hash(seed + i) * 0.5, l = r * (0.8 + 0.4 * hash(seed * 3 + i)); glint(c, x + Math.cos(q) * l, y + Math.sin(q) * l * 0.85, T * 0.07 * k, k, "255,232,150"); }
}

// ---------------------------------------------------------------------------------------- stair

/** What closes a chained stair, in a hex 1 wide: a bronze chain hung across the steps with a round "closed" sign
 *  on it (`sign`: on a stair that is also STOP the raised hand hangs there instead). `open` 0 across the way .. 1 let go and fallen. */
function stairChain(c: C, open: number, T: number, t: number, sign: boolean) {
  const lw = line(T), k = ringK(), edge = k > 0.5 ? "#06080d" : OUT, n = 15, X = 0.385, sag = (u: number) => 0.075 - 0.13 * u * u, S = 0.3;
  c.save(); c.globalAlpha *= 1 - open; c.translate(0, open * 0.3);
  // links seen flat and edge on by turns, between two rings on the kerb
  for (const pass of [0, 1]) for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    c.save(); c.translate(u * X, sag(u)); c.rotate(Math.atan2(-0.26 * u, X));
    c.strokeStyle = pass ? metal("#f1cb78", "#c3d0e0", k) : edge; c.lineWidth = pass ? 0.023 : 0.052;
    c.beginPath(); if (i % 2) { c.moveTo(-0.026, 0); c.lineTo(0.026, 0); } else c.ellipse(0, 0, 0.031, 0.021, 0, 0, TAU); c.stroke(); c.restore();
  }
  for (const u of [-1, 1]) { dot(c, u * X, sag(1), 0.04, edge); dot(c, u * X, sag(1), 0.027, metal("#f1cb78", "#c3d0e0", k)); }
  if (!sign) { c.restore(); return; }
  // the sign hangs clear of the steps, over the plain side of the flight, and stirs a little: red, with the pale bar of a way that is closed
  c.translate(S * X, sag(S)); c.rotate(0.05 * Math.sin(t * 1.3)); c.translate(0, 0.14); c.scale(0.92, 0.92);
  dot(c, 0.014, 0.022, 0.158, "rgba(10,5,0,0.5)"); dot(c, 0, 0, 0.155 + lw * 0.2, edge);
  c.fillStyle = grad(c, 0, -0.14, 0, 0.14, "#d85a3c", "#ab3624", "#7a2416"); c.beginPath(); c.arc(0, 0, 0.138, 0, TAU); c.fill();
  c.strokeStyle = "rgba(246,226,186,0.85)"; c.lineWidth = 0.013; c.beginPath(); c.arc(0, 0, 0.119, 0, TAU); c.stroke();
  c.fillStyle = "#f6e8c8"; rr(c, -0.084, -0.027, 0.168, 0.054, 0.009); c.fill();
  c.restore();
}

/** A flight of steps in a shaft in the floor, climbing to the right: into light when it is open, closed by a chain when it is not. */
export function stair(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const up = has(e, Q.OPEN) || (L.open ?? 0) > 0.5, lw = line(T), pu = 0.5 + 0.5 * Math.sin(L.t * 1.7), n = 4;
  if (up) glow(c, x, y - T * 0.1, T * 0.85, [255, 216, 120], 0.34 + 0.08 * pu);
  unit(c, x, y, T, 1, () => {
    // a kerb of dressed stone, then the dark of the shaft
    const k = ringK();
    shape(c, HEX(0.93), up ? grad(c, -0.4, -0.5, 0.4, 0.5, metal("#fff0bd", "#e6f2fa", k * 0.8), metal("#d9a852", "#9fb0c8", k * 0.8), metal("#94682c", "#3a4558", k * 0.8)) : grad(c, -0.4, -0.5, 0.4, 0.5, metal("#cdb78c", "#8e9fb6", k), metal("#97835f", "#4b586e", k), metal("#66563c", "#1a212d", k)), lw * 0.8, k > 0.5 ? "#06080d" : OUT);
    if (k > 0) { c.strokeStyle = rgba(SEAM, k * (up ? 0.7 + 0.2 * pu : 0.45)); c.lineWidth = lw * 0.55; c.stroke(D(HEX(0.85))); }
    const well = D(HEX(0.76)); c.fillStyle = "#130b05"; c.fill(well);
    c.save(); c.clip(well);
    if (up) { const g = c.createRadialGradient(0.2, -0.36, 0.02, 0.2, -0.36, 0.75); g.addColorStop(0, "#fffbe6"); g.addColorStop(0.3, "#ffe49a"); g.addColorStop(0.62, "#b87526"); g.addColorStop(1, "#3a1e06"); c.fillStyle = g; c.fillRect(-0.5, -0.6, 1, 1.2); }
    // seen from the side and a little above: each step has its lit tread, its riser, and its end in the cut side of the flight
    const W = 0.165, H = 0.128, X0 = -0.27, Y0 = 0.31, bx = -0.1, by = -0.105, out = k > 0.5 ? "#06080d" : OUT;
    const tone = (v: number) => rgba((up ? [255, 214, 132] : k > 0.5 ? [150, 166, 190] : [206, 186, 148]).map((q) => Math.round(Math.min(255, q * v))) as RGB, 1);
    const face = (pts: number[], fill: string) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fillStyle = fill; c.fill(); c.stroke(); };
    c.strokeStyle = out; c.lineWidth = lw * 0.6; c.lineJoin = "round";
    for (let i = 0; i < n; i++) {
      const a = X0 + i * W, z = i === n - 1 ? 0.6 : a + W, y1 = Y0 - i * H, y0 = y1 - H, hi = i / (n - 1);
      face([a, y1, a, y0, a + bx, y0 + by, a + bx, y1 + by], tone(up ? 0.6 + 0.15 * hi : 0.6));
      face([a, y0, z, y0, z + bx, y0 + by, a + bx, y0 + by], tone(up ? 1.05 + 0.2 * hi : 1.14));
      // worn in the middle by a great many feet, none of them his
      c.fillStyle = "rgba(20,10,0,0.13)"; c.beginPath(); c.ellipse(a + W / 2 + bx / 2, y0 + by / 2, W * 0.36, 0.02, 0, 0, TAU); c.fill();
    }
    c.beginPath(); c.moveTo(X0, 0.7); for (let i = 0; i < n; i++) { c.lineTo(X0 + i * W, Y0 - i * H - H); c.lineTo(i === n - 1 ? 0.6 : X0 + i * W + W, Y0 - i * H - H); } c.lineTo(0.6, 0.7); c.closePath();
    c.fillStyle = grad(c, 0.2, -0.2, 0, 0.42, tone(up ? 0.46 : 0.36), tone(0.2)); c.fill(); c.lineWidth = lw * 0.8; c.stroke();
    // the edge of every tread catches the light
    c.strokeStyle = up ? "rgba(255,252,230,0.9)" : "rgba(255,246,220,0.5)"; c.lineWidth = Math.max(1 / T, 0.013);
    for (let i = 0; i < n; i++) { const a = X0 + i * W, q = Y0 - i * H - H + 0.008; c.beginPath(); c.moveTo(a + 0.012, q); c.lineTo(i === n - 1 ? 0.5 : a + W - 0.004, q); c.stroke(); }
    if (up) {
      // light comes down the steps in bars
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) { const a = 0.1 + 0.07 * Math.sin(L.t * (0.7 + i * 0.23) + i * 2), o = i * 0.14 + Math.sin(L.t * 0.3 + i) * 0.03; c.fillStyle = grad(c, 0.3, -0.42, -0.25, 0.3, `rgba(255,236,170,${a * 2})`, "rgba(255,220,130,0)"); c.beginPath(); c.moveTo(0.16 + o * 0.4, -0.5); c.lineTo(0.22 + o * 0.4, -0.5); c.lineTo(-0.28 + o * 1.7, 0.42); c.lineTo(-0.42 + o * 1.7, 0.42); c.fill(); }
      c.globalCompositeOperation = "source-over";
    }
    c.restore();
    // let into the floor for good: four clamps on its kerb, as a tablet that cannot be pushed has
    if (e.socket && !L.icon) for (const s of [-1, 1]) for (const q of [-1, 1]) {
      c.fillStyle = metal("#a9762f", "#55657c", k); c.strokeStyle = k > 0.5 ? "#06080d" : OUT; c.lineWidth = lw * 0.8; rr(c, s * 0.415 - 0.085, q * 0.235 - 0.075, 0.17, 0.15, 0.03); c.fill(); c.stroke();
      dot(c, s * 0.43, q * 0.235, 0.03, k > 0.5 ? rgba(SEAM, 0.9) : "#ffe3a0");
    }
    c.strokeStyle = OUT; c.lineWidth = lw * 0.8; c.stroke(well); c.strokeStyle = "rgba(255,250,226,0.6)"; c.lineWidth = lw * 0.5; c.stroke(D("M-.445 .23V-.256L0 -.514L.445 -.256"));
    const open = Math.max(0, Math.min(1, L.open ?? (up ? 1 : 0)));
    if (has(e, Q.STOP)) {
      // told to stop, the way is barred: the steps stay in plain sight, in shadow, behind a hexagonal plaque of red ochre
      // with a raised hand on it, the old sign for "go no further"; if the stair is open all the same, its light leaks round it
      // won on: the plaque shudders under the push, tips off its pegs and falls away
      const br = L.broke, q = br === undefined ? -1 : br - 0.18;
      c.save(); c.clip(well); c.fillStyle = `rgba(8,4,0,${0.2 * (br === undefined ? 1 : Math.max(0, 1 - br / 0.4))})`; c.fillRect(-0.5, -0.5, 1, 1);
      if (up) { c.globalCompositeOperation = "lighter"; c.fillStyle = `rgba(255,214,120,${0.1 + 0.06 * pu})`; c.fillRect(-0.5, -0.5, 1, 1); c.globalCompositeOperation = "source-over"; }
      c.restore();
      if (q <= 1.1) {
        c.save();
        // on a chained stair it hangs lower and a little smaller, so that the whole chain is seen above it
        c.translate(0.1 - 0.08 * (1 - open), 0.17 + 0.07 * (1 - open)); c.scale(0.86 + 0.14 * open, 0.86 + 0.14 * open);
        if (br !== undefined && q <= 0) c.translate(Math.sin(br * 90) * 0.012, 0);   // the push: it shudders on its pegs
        if (q > 0) { c.globalAlpha *= Math.max(0, 1 - Math.max(0, q - 0.5) / 0.6); c.translate(0.15 * q, -0.5 * q + 3 * q * q); c.rotate(2.2 * q); }
        const R = 0.21, hex = new Path2D();
        for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; hex[i ? "lineTo" : "moveTo"](Math.cos(a) * R, Math.sin(a) * R); }
        hex.closePath();
        c.fillStyle = "rgba(10,5,0,0.5)"; c.save(); c.translate(0.02, 0.035); c.fill(hex); c.restore();
        shape(c, hex, grad(c, 0, -R, 0, R, "#c4553a", "#9a3424", "#6a2014"), lw * 0.8);
        // a pale rim just inside the edge, as a painted border
        const rim = new Path2D();
        for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; rim[i ? "lineTo" : "moveTo"](Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84); }
        rim.closePath(); c.strokeStyle = "rgba(246,226,186,0.75)"; c.lineWidth = lw * 0.55; c.stroke(rim);
        // the hand, palm out, fingers up
        const k = R * 0.62, [hand, thumb] = stopHand(k);
        shape(c, thumb, "#f1e2c0", lw * 0.55); shape(c, hand, "#f1e2c0", lw * 0.55);
        // the creases of the palm
        c.strokeStyle = "rgba(120,60,30,0.45)"; c.lineWidth = lw * 0.4; c.beginPath(); c.moveTo(-0.3 * k, 0.2 * k); c.quadraticCurveTo(0, 0.1 * k, 0.3 * k, 0.16 * k); c.stroke();
        c.restore();
      }
    } else if (up) for (let i = 0; i < 6; i++) { const p = (L.t * (0.2 + 0.08 * hash(i)) + hash(i * 3.3)) % 1; dot(c, (hash(i * 7.1) - 0.5) * 0.5 + Math.sin(p * 6 + i) * 0.03, 0.3 - p * 0.75, 0.011, `rgba(255,240,180,${0.9 * Math.sin(p * Math.PI)})`); }
    // the chain lies over the hand's plaque, which hangs from it
    if (open < 0.99) stairChain(c, open, T, L.t, !has(e, Q.STOP));
  });
}

// -------------------------------------------------------------------------------------- crystal

type Pt = [number, number];
// the facets of a crystal lying on its side, point to the right: corners, and which way each looks
const FACETS: { p: Pt[]; n: [number, number]; up: number }[] = [
  { p: [[-0.35, -0.215], [0.07, -0.185], [0.035, -0.07], [-0.35, -0.085]], n: [0, -1], up: 0.1 },
  { p: [[-0.35, 0.085], [0.035, 0.07], [0.07, 0.185], [-0.35, 0.215]], n: [0, 1], up: 0.1 },
  { p: [[-0.35, -0.085], [0.035, -0.07], [0.035, 0.07], [-0.35, 0.085]], n: [0, 0], up: 0.28 },
  { p: [[0.07, -0.185], [0.46, 0], [0.035, -0.07]], n: [0.55, -0.85], up: 0.2 },
  { p: [[0.07, 0.185], [0.46, 0], [0.035, 0.07]], n: [0.55, 0.85], up: 0.2 },
  { p: [[0.035, -0.07], [0.46, 0], [0.035, 0.07]], n: [0.6, 0], up: 0.36 },
];
/** The cup at a crystal's flat end. */
const CUP = "M-.5 -.32Q-.392 -.17 -.392 0Q-.392 .17 -.5 .32L-.44 .345Q-.335 .31 -.335 .22V-.22Q-.335 -.31 -.44 -.345Z";
const BODY = "M-.35 -.215L.07 -.185L.46 0L.07 .185L-.35 .215Z";
/** The traces the builders etched in a crystal, and the pads at their ends: on its faces, never across its middle. */
const TRACE = "M-.31 -.16H-.17L-.12 -.12H.02M-.31 .16H-.17L-.12 .12H.02M-.24 -.16V-.198M-.24 .16V.198M-.06 -.12L-.025 -.09M-.06 .12L-.025 .09";
const PADS: Pt[] = [[0.02, -0.12], [0.02, 0.12], [-0.025, -0.09], [-0.025, 0.09]];

/** A verb's own texture, so that no one needs to tell red from green: drawn along the crystal's top. */
function verbMark(c: C, col: Color, t: number, lw: number) {
  c.lineWidth = lw; c.beginPath();
  const x0 = -0.27, x1 = 0.24;
  switch (col) {
    case "green": for (let i = 0; i < 6; i++) dot(c, x0 + 0.03 + i * 0.088, 0, lw * 0.85, c.strokeStyle as string); return;
    case "blue": for (let i = 0; i < 5; i++) { const q = x0 + 0.05 + i * 0.095; c.moveTo(q - 0.03, -0.045); c.lineTo(q + 0.02, 0); c.lineTo(q - 0.03, 0.045); } break;
    case "magenta": for (const s of [-1, 1]) { c.moveTo(x0, s * 0.032); c.lineTo(x1, s * 0.024); } break;
    case "yellow": for (let i = 0; i < 4; i++) { c.moveTo(x0 + i * 0.135, 0); c.lineTo(x0 + i * 0.135 + 0.07, 0); } break;
    case "cyan": for (let i = 0; i <= 24; i++) { const q = x0 + ((x1 - x0) * i) / 24; c[i ? "lineTo" : "moveTo"](q, Math.sin(i * 0.95 - t * 2) * 0.032); } break;
    case "white": for (let i = 0; i < 4; i++) glint(c, x0 + 0.05 + i * 0.13, 0, 0.055 * (0.6 + 0.4 * Math.sin(t * 3 + i * 2)), 0.9, "120,96,40"); return;
    case "night": for (let i = 0; i < 4; i++) glint(c, x0 + 0.05 + i * 0.13, (i % 2 ? 1 : -1) * 0.02, 0.04 * (0.6 + 0.4 * Math.sin(t * 2 + i * 2.4)), 0.95, "240,204,110"); return;
    case "clear": return;
    default: c.moveTo(x0, 0); c.lineTo(x1, 0);
  }
  c.stroke();
}

/** What holds a thing fast: a bronze ring let into the floor. The same under a crystal, a mirror or a glass. */
function seat(c: C, id: number, x: number, y: number, T: number, t: number) {
  const lw = line(T), sk = ringK();
  unit(c, x, y, T, 1, () => {
    // held: a bronze ring let into the floor; higher up, the builders' ring of hull metal with a seam of their light
    shape(c, HEX(0.94), grad(c, -0.4, -0.5, 0.4, 0.5, metal("#f1cb78", "#a9b8cc", sk), metal("#a9762f", "#55657c", sk), metal("#6b4719", "#232c3b", sk)), lw * 0.8, sk > 0.5 ? "#06080d" : OUT);
    c.fillStyle = metal("#3a2a18", "#0b1018", sk); c.fill(D(HEX(0.78))); c.strokeStyle = OUT; c.lineWidth = lw * 0.7; c.stroke(D(HEX(0.78))); c.strokeStyle = sk > 0.5 ? "rgba(214,232,246,0.5)" : "rgba(255,244,210,0.65)"; c.lineWidth = lw * 0.45; c.stroke(D("M-.44 .23V-.254L0 -.508L.44 -.254"));
    if (sk > 0) { c.strokeStyle = rgba(SEAM, sk * (0.5 + 0.2 * Math.sin(t * 1.4 + id))); c.lineWidth = lw * 0.5; c.stroke(D(HEX(0.86))); }
    for (let k = 0; k < 6; k++) { const q = ang(k) + Math.PI / 6, px = Math.cos(q) * 0.495, py = Math.sin(q) * 0.495; dot(c, px, py, 0.026, metal("#6b4719", "#0b0f17", sk)); dot(c, px - 0.004 * (1 - sk), py - 0.005 * (1 - sk), 0.018, sk > 0.5 ? rgba(SEAM, 0.55 + 0.35 * sk) : "#ffe3a0"); }
  });
}

/**
 * The verb crystal. The flat end is cut square, set in a wide gold mount and shines like a window; the other
 * end runs out to a long hot point. Light slides from the flat to the point: from the thing named, at the base, toward
 * the word, at the tip.
 */
export function crystal(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = line(T), asleep = !!e.asleep && !e.awake, own: Color = e.color ?? "red", col: Color = e.awake ?? own, dead = asleep || col === "clear", night = col === "night", t = L.t;
  const rgb: RGB = night ? [74, 56, 122] : col === "clear" ? [176, 206, 216] : BEAM_RGB[col] ?? [205, 235, 240], base = asleep ? mix(rgb, [128, 124, 122], 0.7) : rgb;
  // its point looks the way it is laid (e.dir), toward the word it reads, and its flat base toward the thing it names,
  // so a sentence reads along it like an arrow: ROCK ▷ PUSH. A night crystal only strikes, also along e.dir
  const a = ang(e.dir + (L.spin ?? 0)), ca = Math.cos(a), sa = Math.sin(a), lx = -0.55 * ca - 0.83 * sa, ly = 0.55 * sa - 0.83 * ca; // the light, as the crystal sees it
  const hum = L.speaks ? 1 : 0, flare = L.formed ?? 0, hx = hum ? Math.sin(t * 41 + e.id) * T * 0.003 : 0;
  const ck = cutK(), tk = traceK(), hk = hullK(), sk = ringK();
  if (e.socket) seat(c, e.id, x, y, T, t);
  // its colour lies on the floor about it, wide at the flat end and narrow at the point
  if (!dead) {
    const p = 0.26 + 0.05 * Math.sin(t * 1.9 + e.id) + 0.1 * hum + 0.4 * flare;
    if (night) dot(c, x, y, T * 0.5, "rgba(26,14,52,0.3)");
    else { glow(c, x - ca * T * 0.24, y - sa * T * 0.24, T * 0.52, rgb, p); glow(c, x + ca * T * 0.4, y + sa * T * 0.4, T * 0.3, rgb, p); }
  }
  c.save(); c.translate(x + T * 0.025 + hx, y + T * 0.07); c.rotate(a); c.scale(T, T); c.fillStyle = "rgba(24,12,0,0.2)"; c.lineJoin = "round"; c.strokeStyle = "rgba(24,12,0,0.16)"; c.lineWidth = 0.08; c.stroke(D(BODY)); c.fill(D(BODY)); c.restore();
  c.save(); c.translate(x + hx, y); c.rotate(a); c.scale(T, T); c.lineJoin = c.lineCap = "round";
  // the point's own socket, shaped as the stones it reads are: square for a sign, a small round cup for the crystals
  // that read a name there (BECOMES, GIVES, TAKES). The flat end's cup is round, as every name's stone is
  const says = col === "clear" ? own : col, gold = asleep ? metal("#8d8270", "#5a6270", hk) : grad(c, 0, -0.2, 0, 0.2, metal("#ffe292", "#b6c6dc", hk), metal("#c08a3a", "#56647a", hk));
  if (!night && says !== "clear") shape(c, TAKES_SIGN.has(says) ? "M.34 -.185H.5V-.12H.405V.12H.5V.185H.34Z" : "M.5 -.215Q.405 -.11 .405 0Q.405 .11 .5 .215L.44 .235Q.34 .13 .34 0Q.34 -.13 .44 -.235Z", gold, lw * 0.8, hk > 0.5 ? "#06080d" : OUT);
  shape(c, BODY, rgba(mix(base, [0, 0, 0], 0.5), 1), lw, night ? "#1b1030" : OUT);
  for (const f of FACETS) {
    const b = f.up + (f.n[0] * lx + f.n[1] * ly) * 0.62; // above 0 towards white, below 0 towards its own dark
    const k = col === "white" && !dead ? (b > 0 ? mix([240, 226, 186], WHITE, Math.min(1, b * 1.4)) : mix([240, 226, 186], [126, 104, 66], Math.min(1, -b * 1.3))) : b > 0 ? mix(base, WHITE, Math.min(0.7, b * 0.78)) : mix(base, mix(base, [12, 4, 26], 0.82), Math.min(1, -b * 1.35));
    c.fillStyle = c.strokeStyle = rgba(k, own === "clear" && col === "clear" ? 0.78 : 1); c.lineWidth = 0.004;
    c.beginPath(); f.p.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); c.stroke();
  }
  c.save(); c.clip(D(BODY));
  // depth: the body is clearer in the middle, and flaws hang in it
  c.fillStyle = grad(c, -0.35, 0, 0.46, 0, rgba(WHITE, dead ? 0.12 : 0.24), rgba(WHITE, 0), rgba(WHITE, 0), rgba(WHITE, dead ? 0.15 : 0.55)); c.fillRect(-0.4, -0.25, 0.9, 0.5);
  c.strokeStyle = "rgba(255,255,255,0.32)"; c.lineWidth = lw * 0.35; c.beginPath(); for (let i = 0; i < 3; i++) { const q = -0.26 + hash(e.id * 1.3 + i) * 0.34, r = (hash(e.id * 2.7 + i) - 0.5) * 0.24; c.moveTo(q, r); c.lineTo(q + 0.05, r + 0.05 * (i % 2 ? 1 : -1)); } c.stroke();
  if (tk > 0) {
    // machined: fine traces etched along its upper and lower faces, lit faintly in its own colour, clear of the
    // verb's mark down its middle; while it is awake a pulse runs along them from the flat end toward the point
    const tc: RGB = asleep ? [206, 204, 198] : night ? [240, 204, 110] : col === "clear" || col === "white" ? [150, 226, 236] : mix(rgb, WHITE, 0.6);
    c.lineWidth = lw * 0.6; c.strokeStyle = rgba(mix(base, [0, 0, 0], 0.6), 0.6 * tk); c.save(); c.translate(0.007, 0.009); c.stroke(D(TRACE)); c.restore();
    c.strokeStyle = rgba(tc, (asleep ? 0.32 : dead ? 0.5 : 0.62 + 0.18 * Math.sin(t * 1.7 + e.id)) * tk); c.stroke(D(TRACE));
    for (const [px, py] of PADS) dot(c, px, py, 0.017, rgba(tc, 0.85 * tk));
    if (!dead) {
      const f = (t * 0.42 + hash(e.id * 1.7)) % 1, px = lerp(-0.31, 0.02, f), py = px < -0.17 ? 0.16 : px < -0.12 ? 0.16 - (px + 0.17) * 0.8 : 0.12;
      for (const sg of [-1, 1]) dot(c, px, sg * py, 0.022, rgba(mix(tc, WHITE, 0.7), tk * Math.sin(f * Math.PI)));
    }
  }
  // light sliding along the facets, from the flat to the point
  const sp = hum ? 0.75 : 0.26, ph = (t * sp + hash(e.id) * 3) % (hum ? 1 : 1.7), sx = -0.45 + ph * 1.05, sA = dead ? (asleep ? 0.12 : 0.4) : 0.62;
  if (ph < 1) { c.fillStyle = grad(c, sx - 0.09, 0, sx + 0.09, 0, "rgba(255,255,255,0)", `rgba(255,255,255,${sA})`, "rgba(255,255,255,0)"); c.beginPath(); c.moveTo(sx - 0.05, -0.25); c.lineTo(sx + 0.05, -0.25); c.lineTo(sx + 0.1, 0); c.lineTo(sx + 0.05, 0.25); c.lineTo(sx - 0.05, 0.25); c.lineTo(sx, 0); c.fill(); }
  if (own === "clear") {
    // quartz: it has no colour of its own, only a fire of every colour caught in it, waiting for one light to choose
    // (painted over, not added: added on pale glass every colour burns out to white)
    const k = col === "clear" ? 1 : 0.35, FIRE = ["#ff3b30", "#ffb020", "#f2e23a", "#2fd46a", "#24c8f0", "#3a6cff", "#c04dff"];
    // a fire that always sits low in the stone near the point, and one band that sweeps the length of it
    FIRE.forEach((h, i) => { c.strokeStyle = rgba(parse(h), 0.5 * k); c.lineWidth = 0.02; c.beginPath(); c.moveTo(-0.1, 0.16 - i * 0.018); c.lineTo(0.38 - i * 0.035, 0.03 - i * 0.006); c.stroke(); });
    FIRE.forEach((h, i) => {
      const q = ((t * 0.13 + hash(e.id)) % 1) * 1.2 - 0.55 + i * 0.03, w = 0.6 + 0.4 * Math.sin(t * 0.7 + i + e.id);
      c.strokeStyle = rgba(parse(h), 0.5 * k * w); c.lineWidth = 0.032; c.beginPath(); c.moveTo(q - 0.12, -0.24); c.lineTo(q + 0.1, 0.24); c.stroke();
    });
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = `rgba(255,255,255,${0.5 * k})`; c.lineWidth = lw * 0.3; c.beginPath(); for (let i = 0; i < 4; i++) { const q = -0.28 + i * 0.16 + hash(e.id + i) * 0.05; c.moveTo(q, -0.15); c.lineTo(q + 0.06, -0.05); c.lineTo(q + 0.02, 0.1); } c.stroke();
    c.globalCompositeOperation = "source-over";
  }
  c.restore();
  // facet edges
  c.strokeStyle = night ? "rgba(236,200,110,0.85)" : `rgba(255,255,255,${dead ? 0.4 : 0.72})`; c.lineWidth = lw * 0.36;
  c.stroke(D("M-.35 -.085L.035 -.07L.46 0M-.35 .085L.035 .07L.46 0M.07 -.185L.035 -.07V.07L.07 .185"));
  c.strokeStyle = asleep ? rgba(mix(rgb, WHITE, 0.2), 0.35 + 0.3 * Math.sin(t * 1.1 + e.id) ** 2) : night ? "#f0cc6e" : col === "white" ? "rgba(120,96,40,0.9)" : rgba(mix(rgb, [20, 0, 20], 0.62), 0.85);
  verbMark(c, asleep ? own : col, t, lw * 0.95);
  if (night) { c.strokeStyle = "#e2b85c"; c.lineWidth = lw * 0.6; c.stroke(D(BODY)); }
  if (ck > 0) {
    // cut and fitted: a band at the shoulder, where the point begins, gold, and hull metal once the builders hold it
    const band = D("M.07 -.185L.035 -.07V.07L.07 .185");
    c.strokeStyle = OUT; c.lineWidth = lw * 2.2 * ck; c.stroke(band);
    c.strokeStyle = asleep ? "#8d8270" : metal("#efc66a", "#8e9fb6", hk); c.lineWidth = lw * 1.2 * ck; c.stroke(band);
    for (const sg of [-1, 1]) { dot(c, 0.07, sg * 0.185, 0.024 * ck, OUT); dot(c, 0.07, sg * 0.185, 0.016 * ck, hk > 0.5 && !asleep ? rgba(SEAM, 0.95) : "#ffe9b0"); }
  }
  if (hk > 0) {
    c.save(); c.globalAlpha *= Math.min(1, hk * 2.5);
    // the builders' cradle: a hull-metal rail along each side from the mount to the waist, a seam of their light in it
    for (const sg of [-1, 1]) {
      c.save(); c.scale(1, sg);
      shape(c, "M-.36 -.265L-.03 -.232L-.055 -.2L-.34 -.224Z", grad(c, 0, -0.27, 0, -0.2, "#b6c6dc", "#56647a", "#202836"), lw * 0.7, "#06080d");
      c.strokeStyle = rgba(SEAM, asleep ? 0.3 : 0.55 + 0.3 * Math.sin(t * 2 + e.id + sg)); c.lineWidth = lw * 0.5; c.stroke(D("M-.32 -.243L-.07 -.219"));
      c.restore();
    }
    // and, highest up, two loose facets that hang off its point, held there by nothing
    c.restore(); c.save(); c.globalAlpha *= ease(0.72, 0.88, art.alien);
    if (art.alien > 0.72) for (const sg of [-1, 1]) {
      const bob = Math.sin(t * 1.3 + e.id * 1.7 + sg) * 0.012;
      c.save(); c.scale(1, sg); c.translate(0, -bob);
      shape(c, "M.12 -.232L.29 -.15L.18 -.282Z", rgba(mix(base, WHITE, dead ? 0.12 : 0.3), 0.95), lw * 0.6, night ? "#1b1030" : OUT);
      c.strokeStyle = rgba(SEAM, asleep ? 0.25 : 0.6); c.lineWidth = lw * 0.4; c.stroke(D("M.14 -.236L.27 -.163"));
      c.restore();
    }
    c.restore();
  }
  // the flat end: a gold mount, wider than the stone, hollowed into a cup that a round name-stone would sit in, and the
  // window in it (the builders' is of hull metal). The window is bright only once the point has found its word
  const gm = (q: number) => { const u = clamp(0.5 + 0.5 * q * (ly > 0 ? 1 : -1)); return rgba(mix(mix([122, 78, 24], [255, 226, 146], u), mix([32, 40, 54], [182, 198, 220], u), hk), 1); };
  shape(c, !night ? CUP : "M-.445 -.235Q-.45 -.262 -.42 -.262H-.36Q-.335 -.262 -.335 -.235V.235Q-.335 .262 -.36 .262H-.42Q-.45 .262 -.445 .235Z", asleep ? metal("#7d705a", "#5a6270", hk) : grad(c, 0, -0.26, 0, 0.26, gm(-1), metal("#dca548", "#56647a", hk), gm(1)), lw * 0.9, hk > 0.5 ? "#06080d" : OUT);
  if (hk > 0) { c.strokeStyle = rgba(SEAM, hk * (asleep ? 0.3 : 0.75)); c.lineWidth = lw * 0.5; c.stroke(D("M-.35 -.245V.245")); }
  const lamp = !dead && L.reads !== false, pane = dead ? (asleep ? "#a9a294" : "#e9f6fa") : night ? "#2a1b4d" : lamp ? "#fffef6" : rgba(mix(base, [40, 20, 20], 0.55), 1);
  if (night) { c.fillStyle = pane; c.fillRect(-0.424, -0.205, 0.05, 0.41); }
  else { c.strokeStyle = pane; c.lineWidth = 0.042; c.stroke(D("M-.425 -.225Q-.366 -.12 -.366 0Q-.366 .12 -.425 .225")); }
  if (lamp && !night) glow(c, -0.42, 0, 0.2, mix(rgb, WHITE, 0.4), 0.5 + 0.4 * flare);
  if (night) glint(c, -0.4, Math.sin(t) * 0.1, 0.03, 0.8, "240,204,110");
  c.restore();
  if (e.socket) for (const q of [-1, 1]) { // two claws hold it by the waist
    c.save(); c.translate(x, y); c.rotate(a); c.scale(T, T * q); c.lineJoin = "round"; shape(c, "M-.17 .42L-.115 .16Q-.075 .115 -.035 .16L.02 .42Z", metal("#c8923f", "#6b7a92", sk), lw * 0.7, sk > 0.5 ? "#06080d" : OUT); c.strokeStyle = sk > 0.5 ? rgba(SEAM, 0.75) : "rgba(255,240,196,0.8)"; c.lineWidth = lw * 0.45; c.stroke(D("M-.12 .34L-.08 .17")); c.restore();
  }
  // the point is where the word leaves it
  const tx = x + ca * T * 0.45 + hx, ty = y + sa * T * 0.45;
  if (!dead) { const tw = 0.55 + 0.45 * Math.sin(t * 2.3 + e.id * 2); if (!night) glow(c, tx, ty, T * (0.13 + 0.03 * tw), mix(rgb, WHITE, 0.5), 0.85); glint(c, tx, ty, T * (0.075 + 0.04 * tw + 0.12 * flare), 0.95, night ? "240,204,110" : "255,255,255"); }
  else glint(c, x - T * 0.1, y - T * 0.12, T * 0.07, asleep ? 0 : 0.35 + 0.5 * Math.max(0, Math.sin(t * 1.3 + e.id)) ** 6);
  if (flare > 0.02 && !night) {
    // a sentence has formed: a ring runs out of it
    const o = 1 - flare; c.save(); c.globalCompositeOperation = "lighter"; c.strokeStyle = rgba(mix(rgb, WHITE, 0.4), flare * 0.9); c.lineWidth = T * 0.06 * flare; c.beginPath(); hexPath(c, x, y, T * (0.7 + o * 0.9)); c.stroke(); c.restore();
  }
  // the colour-blind aid: its colour's mark set in the body (a sleeping crystal shows its own, dimmed)
  if (aid()) colorMark(c, asleep ? own : col, x - ca * T * 0.04 + hx, y - sa * T * 0.04, T * 0.12, asleep ? 0.55 : 1);
}

// --------------------------------------------------------------------------- signs and cartouches

/** Where a glyph's ink lies at 100 px, measured once: how to centre it, and how far to scale it to fit. */
const INK = new Map<string, { k: number; dx: number; dy: number }>();
function ink(c: C, g: string) {
  let m = INK.get(g); if (m) return m;
  c.font = `100px ${FONT_HIERO}`; c.textAlign = "center"; c.textBaseline = "alphabetic";
  const b = c.measureText(g), w = b.actualBoundingBoxLeft + b.actualBoundingBoxRight, h = b.actualBoundingBoxAscent + b.actualBoundingBoxDescent;
  // a long flat sign may fill the width, but a small one is not blown up out of all proportion
  m = { k: Math.min(1.7, 92 / (w || 1), 92 / (h || 1)), dx: (b.actualBoundingBoxLeft - b.actualBoundingBoxRight) / 200, dy: (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 200 };
  if (document.fonts.check(`20px ${FONT_HIERO.split(",")[0]}`, g)) INK.set(g, m);
  return m;
}
/** A sign, as a hieroglyph (or, for the ship's own words, a drawn mark), inked with a full brush and fitted inside a square of `size`. */
/** The raised hand of the stop sign, palm out, fingers up, centred on (0, 0) at scale k: the palm and fingers, then the thumb. */
function stopHand(k: number): [Path2D, Path2D] {
  const hand = new Path2D();
  const fing = (x: number, top: number, wd: number) => hand.roundRect((x - wd / 2) * k, top * k, wd * k, (0.15 - top) * k, (wd / 2) * k);
  fing(-0.33, -0.62, 0.2); fing(-0.11, -0.78, 0.2); fing(0.11, -0.74, 0.2); fing(0.32, -0.55, 0.19);
  hand.roundRect(-0.44 * k, -0.08 * k, 0.86 * k, 0.78 * k, 0.24 * k);
  // the thumb, out to the side: drawn turned, about the base of the palm
  const thumb = new Path2D(), a = -0.7, cx = -0.42 * k, cy = 0.28 * k, ca = Math.cos(a), sa = Math.sin(a);
  const m = new DOMMatrix([ca, sa, -sa, ca, cx, cy]), t0 = new Path2D(); t0.roundRect(-0.09 * k, -0.42 * k, 0.19 * k, 0.5 * k, 0.095 * k);
  thumb.addPath(t0, m);
  return [hand, thumb];
}
/** A flat hexagon of radius r about (x, y), a corner at the top. */
function hexAt(x: number, y: number, r: number): Path2D {
  const h = new Path2D();
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; h[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r); }
  h.closePath(); return h;
}

export function drawSign(c: C, s: Sign, x: number, y: number, size: number, fill: string) {
  c.save(); c.fillStyle = c.strokeStyle = fill; c.lineCap = c.lineJoin = "round";
  if (s === "STOP") {
    // go no further: a raised hand in a hexagon, the same sign that bars a stair
    c.lineWidth = Math.max(1.2, size * 0.075); c.stroke(hexAt(x, y, size * 0.44));
    const [hand, thumb] = stopHand(size * 0.36);
    c.translate(x + size * 0.01, y - size * 0.02); c.fill(hand); c.fill(thumb);
    c.restore(); return;
  }
  if (s === "OPEN") {
    // the chain that hangs across a closed stair, parted in the middle: each half has swung down to its own side, link
    // through link, and the way between them is clear, but for the crack of its parting
    c.translate(x, y); c.scale(size * 0.98, size * 0.98);
    for (const q of [-1, 1]) {
      c.save(); c.scale(q, 1); c.lineWidth = 0.08;
      for (const [px, py, a, side] of [[-0.38, -0.27, 1.2, 0], [-0.325, -0.09, 1.3, 1], [-0.28, 0.11, 1.4, 0], [-0.255, 0.3, 1.5, 1]]) {
        c.save(); c.translate(px, py); c.rotate(a); c.beginPath();
        if (side) { c.moveTo(-0.075, 0); c.lineTo(0.075, 0); } else c.roundRect(-0.135, -0.085, 0.27, 0.17, 0.085);
        c.stroke(); c.restore();
      }
      c.restore();
    }
    c.lineWidth = 0.06; c.beginPath();
    for (const a of [-0.55, 0, 0.55]) { c.moveTo(Math.sin(a) * 0.17, 0.1 - Math.cos(a) * 0.17); c.lineTo(Math.sin(a) * 0.34, 0.1 - Math.cos(a) * 0.34); }
    c.stroke();
    c.restore(); return;
  }
  const g = GLYPH[s];
  if (g) {
    const m = ink(c, g), px = size * m.k; c.font = `${px}px ${FONT_HIERO}`; c.textAlign = "center"; c.textBaseline = "alphabetic";
    const gx = x + m.dx * 2 * px * 0.5, gy = y + m.dy * 2 * px * 0.5;
    c.lineWidth = Math.max(0.9, size * 0.05); c.strokeText(g, gx, gy); c.fillText(g, gx, gy);
    c.restore(); return;
  }
  if (s === "TURN" || s === "UNTURN") { coil(c, x, y, size, s === "TURN" ? 1 : -1); c.restore(); return; }
  if (s === "CLEAR") {
    // an empty window: a frame with a lintel and a sill, nothing inside, and light going through it untouched
    const u = size, w = u * 0.26, h = u * 0.34;
    c.lineWidth = Math.max(1.2, u * 0.085); c.beginPath(); c.rect(x - w, y - h, w * 2, h * 2); c.stroke();
    c.fillRect(x - w * 1.45, y - h - u * 0.1, w * 2.9, u * 0.075); c.fillRect(x - w * 1.3, y + h + u * 0.03, w * 2.6, u * 0.06);
    c.lineWidth = Math.max(1, u * 0.045); c.setLineDash([u * 0.07, u * 0.05]); c.beginPath(); c.moveTo(x - u * 0.47, y + u * 0.02); c.lineTo(x + u * 0.47, y + u * 0.02); c.stroke(); c.setLineDash([]);
    c.restore(); return;
  }
  c.lineWidth = Math.max(1.2, size * 0.1); c.beginPath();
  if (s === "COLD") {
    for (let k = 0; k < 6; k++) { const a = ang(k) + Math.PI / 6, u = Math.cos(a), v = Math.sin(a); c.moveTo(x, y); c.lineTo(x + u * size * 0.42, y + v * size * 0.42); for (const q of [-1, 1]) { c.moveTo(x + u * size * 0.25, y + v * size * 0.25); c.lineTo(x + Math.cos(a + q * 0.5) * size * 0.39, y + Math.sin(a + q * 0.5) * size * 0.39); } }
  } else {
    for (const r of [0.2, 0.42]) { c.moveTo(x + Math.cos(-0.8) * size * r, y + Math.sin(-0.8) * size * r); c.arc(x, y, size * r, -0.8, 0.8); c.moveTo(x - Math.cos(0.8) * size * r, y + Math.sin(0.8) * size * r); c.arc(x, y, size * r, Math.PI - 0.8, Math.PI + 0.8); }
    c.moveTo(x + size * 0.05, y); c.arc(x, y, size * 0.05, 0, TAU);
  }
  c.stroke(); c.restore();
}

/** A coil of rope, wound the way it turns things: out from the middle, once and a half about, to a barbed end. */
function coil(c: C, x: number, y: number, size: number, s: number) {
  c.translate(x - s * size * 0.055, y + size * 0.03); c.scale(size * s * 0.96, size * 0.96);
  const at = (u: number): Pt => { const a = -Math.PI * 0.92 + u * Math.PI * 2.95, q = 0.06 + 0.31 * Math.pow(u, 0.8); return [Math.cos(a) * q, Math.sin(a) * q]; };
  c.lineWidth = 0.108; c.beginPath(); for (let i = 0; i <= 44; i++) { const [px, py] = at(i / 44); c[i ? "lineTo" : "moveTo"](px, py); } c.stroke();
  const [hx, hy] = at(1), [gx, gy] = at(0.97), a = Math.atan2(hy - gy, hx - gx) + 0.12;
  c.save(); c.translate(hx, hy); c.rotate(a); c.lineWidth = 0.05; c.beginPath(); c.moveTo(0.18, 0); c.lineTo(-0.03, -0.15); c.lineTo(-0.03, 0.15); c.closePath(); c.fill(); c.stroke(); c.restore();
}

type EntDrawer = (c: C, e: Ent, x: number, y: number, T: number, L: Look) => void;
var drawer: EntDrawer | undefined; // var, and a hoisted function: the two files import each other
/** sprites.ts hands over its drawEnt, so that a noun can be a small picture of the thing itself. */
export function setDrawer(f: EntDrawer) { drawer = f; }

/** The picture of a noun. A blank VYSE is a man worn away to almost nothing. */
export function drawNoun(c: C, noun: string, x: number, y: number, size: number, t = 0, blank = false) {
  if (noun === "VYSE" && blank) {
    // still plainly him (top hat, frock coat, the stance), but cut shallow, chipped and cracked: a name not yet read
    unit(c, x, y, size, 1, () => {
      const p = D("M-.1 -.5H.1V-.37H.17V-.33H-.17V-.37H-.1Z" + // the hat
        "M-.075 -.26A.075 .075 0 1 1 .075 -.26A.075 .075 0 1 1 -.075 -.26Z" + // the head
        "M-.06 -.18H.06L.16 -.13L.2 .2L.1 .2L.09 .44H.02L0 .22L-.02 .44H-.09L-.1 .2L-.2 .2L-.16 -.13Z"); // coat and legs
      c.fillStyle = "rgba(255,248,226,0.55)"; c.translate(0.02, 0.022); c.fill(p); c.translate(-0.02, -0.022);
      c.fillStyle = "rgba(48,30,10,0.95)"; c.fill(p);
      // wear: a few flakes knocked out of the cut, and a crack across it
      c.fillStyle = "rgba(214,188,136,0.9)";
      for (const [fx, fy, r] of [[-0.12, 0.05, 0.035], [0.09, -0.08, 0.028], [0.05, 0.3, 0.025], [-0.04, -0.44, 0.022]]) { c.beginPath(); c.ellipse(fx, fy, r, r * 0.7, fx * 9, 0, TAU); c.fill(); }
      c.strokeStyle = "rgba(214,188,136,0.9)"; c.lineWidth = 0.02; c.lineCap = "round";
      c.beginPath(); c.moveTo(-0.22, -0.02); c.lineTo(-0.06, 0.04); c.lineTo(0.02, -0.01); c.lineTo(0.2, 0.08); c.stroke();
    });
    return;
  }
  if (noun === "LIGHT") { aten(c, x, y, size, t); return; }
  if (noun === "WATER") {
    // a pool, and across it the old sign for water: three rippling lines (N35), which stir a little
    unit(c, x, y, size, 1, () => {
      c.fillStyle = grad(c, 0, -0.3, 0, 0.36, "#5fb4ec", "#2a72b8", "#163f74");
      c.beginPath(); c.ellipse(0, 0.03, 0.38, 0.31, 0, 0, TAU); c.fill();
      c.strokeStyle = "rgba(10,30,60,0.75)"; c.lineWidth = 0.035; c.stroke();
      dot(c, -0.16, -0.15, 0.09, "rgba(220,244,255,0.22)", 0.04, -0.4);   // the sky in it
      c.strokeStyle = "#e6f7ff"; c.lineWidth = 0.045;
      for (const [k, yy] of [[0, -0.1], [1, 0.04], [2, 0.18]] as [number, number][]) {
        const w = 0.27 - Math.abs(k - 1) * 0.05, ph = Math.sin(t * 1.6 + k * 1.9) * 0.012;
        c.beginPath();
        for (let i = 0; i <= 8; i++) { const px = -w + (2 * w * i) / 8, py = yy + ph + (i % 2 ? -0.035 : 0.035); if (i) c.lineTo(px, py); else c.moveTo(px, py); }
        c.stroke();
      }
    });
    return;
  }
  if (noun === "SHADOW") {
    // a man's shadow, not quite a man's
    unit(c, x, y, size, 1, () => { dot(c, 0.02, 0.34, 0.3, "rgba(24,16,44,0.35)", 0.08); c.fillStyle = grad(c, 0, -0.45, 0, 0.4, "rgba(44,28,84,0.95)", "rgba(16,9,30,0.96)"); c.fill(D("M-.08 .36L-.12 .02Q-.3 .1 -.33 .26L-.35 .1Q-.28 -.1 -.1 -.14Q-.13 -.24 -.12 -.44Q0 -.52 .12 -.44Q.13 -.24 .1 -.14Q.28 -.1 .35 .1L.33 .26Q.3 .1 .12 .02L.08 .36L.02 .1Z")); for (const s of [-1, 1]) dot(c, s * 0.05, -0.3, 0.02, "#e9ddff", 0.013, s * 0.3); });
    return;
  }
  // things with no cartouche of their own (a jackal, a gate) are drawn as themselves
  const kind = NOUN_KIND[noun] ?? (noun.toLowerCase() as Kind);
  const e: Ent = { id: 7, kind, x: 0, y: 0, dir: kind === "mirror" ? 1 : 0, color: kind === "crystal" ? "red" : kind === "torch" ? "white" : undefined, word: undefined, props: kind === "vyse" ? Q.I : kind === "stair" ? Q.OPEN : kind === "coal" ? Q.HOT : 0, neg: 0, given: 0, closed: kind === "door", burning: kind === "brazier" };
  if (kind === "tablet") { face(c, "I", x, y, size * 1.05, t, { flat: true }); return; }
  c.save(); drawer?.(c, e, x, y, size, { t, alpha: c.globalAlpha, open: kind === "stair" ? 1 : 0, still: 0, icon: true }); c.restore();
}

/**
 * Cut a drawing into stone: what is dark in it is cut deep, what is pale is cut shallow, and the cut is lit
 * from the top left, so its upper edge falls in shadow and its lower lip catches the light. `paint` leaves a
 * trace of old colour in the bottom of the cut.
 */
export function engrave(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, paint?: number[], lines = false): HTMLCanvasElement {
  const src = document.createElement("canvas"); src.width = w; src.height = h;
  const sg = src.getContext("2d", { willReadFrequently: true })!; sg.save(); draw(sg); sg.restore();
  const px = sg.getImageData(0, 0, w, h).data, n = w * h;
  let D = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = px[i * 4 + 3] / 255; if (!a) continue;
    const lum = (0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]) / 255;
    D[i] = a * (0.28 + 0.72 * (1 - lum));
  }
  // a picture is cut as line work: its outline and the edges inside it, with the faintest hollow between
  if (lines) {
    const L = new Float32Array(n);
    const lum = (i: number) => (0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]) / 255;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, a = (j: number) => px[j * 4 + 3] / 255;
      const ea = Math.abs(a(i + 1) - a(i - 1)) + Math.abs(a(i + w) - a(i - w));
      const el = a(i) * (Math.abs(lum(i + 1) - lum(i - 1)) + Math.abs(lum(i + w) - lum(i - w)));
      L[i] = Math.min(1, ea * 1.1 + el * 1.6) * 0.95 + a(i) * 0.1;
    }
    D = L;
  }
  // soften the cut a little, as a chisel would
  const B = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let t = 0, k = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) { t += D[yy * w + xx]; k++; } }
    B[y * w + x] = t / k;
  }
  D = B;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : D[y * w + x]);
  const out = document.createElement("canvas"); out.width = w; out.height = h;
  const og = out.getContext("2d")!, im = og.createImageData(w, h), o = im.data, k = Math.max(1, Math.round(Math.min(w, h) / 60));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, d = D[i], b = (at(x - k, y - k) - at(x + k, y + k)) * 1.6;
    // the floor of the cut: darker stone, with old paint if there was any
    let r = 128 - 40 * d, gg = 98 - 34 * d, bb = 64 - 24 * d, a = Math.min(1, d * 1.4) * 0.78;
    if (paint) { const m = Math.min(1, d * 1.2) * 0.32; r += (paint[0] - r) * m; gg += (paint[1] - gg) * m; bb += (paint[2] - bb) * m; }
    // its walls: shadow under the upper edge, light along the lower lip
    if (b > 0) { const e = Math.min(1, b); r += (255 - r) * e * 0.8; gg += (240 - gg) * e * 0.8; bb += (205 - bb) * e * 0.8; a = Math.max(a, e * 0.7); }
    else if (b < 0) { const e = Math.min(1, -b); r *= 1 - 0.7 * e; gg *= 1 - 0.7 * e; bb *= 1 - 0.7 * e; a = Math.max(a, e * 0.85); }
    o[i * 4] = r; o[i * 4 + 1] = gg; o[i * 4 + 2] = bb; o[i * 4 + 3] = a * 255;
  }
  og.putImageData(im, 0, 0);
  return out;
}

const CUT = new Map<string, HTMLCanvasElement>();
/** A thing's picture cut into a tablet, kept once made. `paint` is the colour of the light that reads it. */
export function cutPicture(noun: string, S: number, blank: boolean, paint?: number[]): HTMLCanvasElement {
  const key = noun + "|" + S + "|" + blank + "|" + (paint ?? "");
  let cv = CUT.get(key);
  if (!cv) { cv = relief(S, (h) => drawNoun(h, noun, S / 2, S / 2, S, 0, blank), 0.38, paint); if (CUT.size > 200) CUT.clear(); CUT.set(key, cv); }
  return cv;
}

/**
 * A picture worked into the stone in low relief: its shapes kept, its colours gone over to the stone's
 * browns (`keep` of the old colour left), and a pale lip along its lower right where the cut catches the light.
 */
export function relief(S: number, draw: (g: CanvasRenderingContext2D) => void, keep: number, paint?: number[]): HTMLCanvasElement {
  const src = document.createElement("canvas"); src.width = src.height = S;
  const sg = src.getContext("2d", { willReadFrequently: true })!; sg.save(); draw(sg); sg.restore();
  const im = sg.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const L = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
    let r = 78 + (236 - 78) * L, g = 50 + (216 - 50) * L, b = 24 + (176 - 24) * L;
    r += (d[i] - r) * keep; g += (d[i + 1] - g) * keep; b += (d[i + 2] - b) * keep;
    if (paint) { r += (paint[0] - r) * 0.22; g += (paint[1] - g) * 0.22; b += (paint[2] - b) * 0.22; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  sg.putImageData(im, 0, 0);
  const out = document.createElement("canvas"); out.width = out.height = S;
  const og = out.getContext("2d")!, k = Math.max(1, S / 36);
  // the lip: the shape again, pale, a little down and right, under the picture
  og.drawImage(src, k, k); og.globalCompositeOperation = "source-in"; og.fillStyle = "rgba(255,246,222,0.75)"; og.fillRect(0, 0, S, S);
  og.globalCompositeOperation = "source-over"; og.drawImage(src, 0, 0);
  return out;
}

/** A tablet: nouns are pictures in a cartouche ring, signs are hieroglyphs cut in the stone. `lit` is the colour that reads it. */
export function tablet(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  // a turning sign is a cog: the slab rocks as it is rolled along, and the coil goes round with it
  const way = e.word === "TURN" ? 1 : e.word === "UNTURN" ? -1 : 0, rolls = way !== 0 && !L.icon;
  // a loose word stirs when someone who could push it stands beside it: it tips up off the floor and rocks, its shadow left below
  const n0 = L.icon || e.socket ? 0 : L.near ?? 0, up = n0 * T * (0.05 + 0.012 * Math.sin(L.t * 5 + e.id));
  if (n0 > 0.01) { shadow(c, x, y + T * 0.12, T, 0.42, 0.3 * n0); c.save(); c.translate(x, y - up); c.rotate(n0 * 0.035 * Math.sin(L.t * 3.1 + e.id)); c.translate(-x, -y); }
  if (rolls) { const k = L.moving ?? 0; c.save(); c.translate(x, y); c.rotate(way * Math.sin(k * Math.PI) * 0.17); c.translate(-x, -y - Math.sin(k * Math.PI) * T * 0.035); }
  face(c, e.word ?? "?", x, y - T * 0.03, T, L.t, { lit: L.lit, socket: e.socket, blank: L.blank, id: e.id, roll: rolls ? (L.spin ?? 0) * (Math.PI / 3) + (L.lit ? way * Math.sin(L.t * 1.6) * 0.1 : 0) : 0 });
  if (rolls) c.restore();
  if (n0 > 0.01) c.restore();
  // grit it sheds, now and then
  const q = L.t * 0.13 + hash(e.id) * 5, n = Math.floor(q), u = (q - n) * 7.7;
  if (u < 0.9 && !L.icon) for (let i = 0; i < 4; i++) { const gx = x + (hash(n + e.id * 2.3) - 0.5) * T * 0.5 + (hash(i + n) - 0.5) * T * 0.08; c.fillStyle = `rgba(222,196,142,${0.9 * (1 - u)})`; c.beginPath(); c.arc(gx, y + T * (0.36 + 0.13 * u * u * (0.6 + 0.4 * hash(i * 3))), T * 0.011, 0, TAU); c.fill(); }
}
export function face(c: C, word: string, x: number, y: number, T: number, t: number, o: { lit?: Color; socket?: boolean; blank?: boolean; id?: number; flat?: boolean; roll?: number } = {}) {
  const k = ringK(), lw = outline(T), sign = isSign(word), w = T * 0.74, h = T * 0.8, r = sign ? T * 0.085 : T * 0.31, x0 = x - w / 2, y0 = y - h / 2, rgb = o.lit ? BEAM_RGB[o.lit] ?? WHITE : WHITE, th = T * 0.07;
  if (!o.flat) shadow(c, x, y + T * 0.1, T, 0.39, 0.36);
  if (o.lit) glow(c, x, y, T * 0.72, rgb, 0.5 + 0.08 * Math.sin(t * 3));
  c.lineJoin = c.lineCap = "round";
  if (o.socket) for (const s of [-1, 1]) for (const q of [-1, 1]) { // bronze clamps at its corners pin it to the floor
    c.fillStyle = metal("#a9762f", "#55657c", k); c.strokeStyle = k > 0.5 ? "#06080d" : OUT; c.lineWidth = lw * 0.8; rr(c, x + s * w * 0.5 - T * 0.085, y + q * h * 0.32 - T * 0.07, T * 0.17, T * 0.15, T * 0.03); c.fill(); c.stroke();
    c.fillStyle = k > 0.5 ? rgba(SEAM, 0.9) : "#ffe3a0"; c.beginPath(); c.arc(x + s * (w * 0.5 + T * 0.04), y + q * h * 0.32, T * 0.028, 0, TAU); c.fill();
  }
  if (!o.flat) { // the thickness of the slab
    c.fillStyle = "rgba(40,24,10,0.6)"; rr(c, x0 - lw * 0.45, y0 - lw * 0.45, w + lw * 0.9, h + th + lw * 0.9, r + lw * 0.45); c.fill();
    const s = c.createLinearGradient(x0, 0, x0 + w, 0); s.addColorStop(0, metal("#a88a5e", "#7d8ca4", k)); s.addColorStop(0.5, metal("#8c6f48", "#4b586e", k)); s.addColorStop(1, metal("#6a5034", "#232c3b", k)); c.fillStyle = s; rr(c, x0, y0 + th, w, h, r); c.fill();
    if (k > 0) { c.strokeStyle = rgba(SEAM, 0.55 * k); c.lineWidth = Math.max(0.8, T * 0.012); c.beginPath(); c.moveTo(x0 + r * 0.6, y0 + h + th * 0.55); c.lineTo(x0 + w - r * 0.6, y0 + h + th * 0.55); c.stroke(); }
  }
  const g = c.createLinearGradient(x0, y0, x0 + w * 0.6, y0 + h);
  g.addColorStop(0, "#eedfba"); g.addColorStop(0.5, "#d9c294"); g.addColorStop(1, "#b99a6b");
  c.fillStyle = g; rr(c, x0, y0, w, h, r); c.fill();
  c.strokeStyle = rgba(parse("#6b4d26"), o.flat ? 0.7 : 0.4); c.lineWidth = lw * 0.45; c.stroke();
  // sandstone: grain and pits
  { const id0 = o.id ?? word.length * 5; c.save(); rr(c, x0, y0, w, h, r); c.clip(); c.lineWidth = Math.max(0.6, T * 0.006);
    for (let i = 0; i < 3; i++) { const yy = y0 + h * hash(id0 * 1.3 + i * 4.1); c.strokeStyle = "rgba(120,86,46,0.14)"; c.beginPath(); c.moveTo(x0, yy); c.quadraticCurveTo(x, yy + (hash(i + id0) - 0.5) * T * 0.12, x0 + w, yy + (hash(i * 7 + id0) - 0.5) * T * 0.06); c.stroke(); }
    if (k > 0) {
      // up here the stone was cut by the builders: their traces run in from its edges, faint, and stop well short of the words
      c.strokeStyle = rgba(SEAM, 0.4 * k); c.fillStyle = rgba(SEAM, 0.6 * k); c.lineWidth = Math.max(0.7, T * 0.008); c.beginPath();
      for (const sx of [-1, 1]) { const ex = x + sx * (w / 2 - T * 0.025); c.moveTo(ex, y - h * 0.28); c.lineTo(ex, y - h * 0.08); c.lineTo(ex - sx * T * 0.02, y - h * 0.04); c.moveTo(ex, y + h * 0.3); c.lineTo(ex, y + h * 0.12); }
      c.stroke();
      for (const sx of [-1, 1]) { const ex = x + sx * (w / 2 - T * 0.025); for (const py of [-h * 0.28, h * 0.3]) { c.beginPath(); c.arc(ex, y + py, T * 0.012, 0, TAU); c.fill(); } }
    }
    c.restore(); }
  // speckle, the same on every visit, and the lit edge
  const id = o.id ?? word.length * 3; c.fillStyle = "rgba(120,84,34,0.22)"; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(x + (hash(id * 3.7 + i) - 0.5) * w * 0.84, y + (hash(id * 1.9 + i * 2.1) - 0.5) * h * 0.84, T * (0.005 + 0.008 * hash(i + id)), 0, TAU); c.fill(); }
  c.save(); rr(c, x0, y0, w, h, r); c.clip(); c.strokeStyle = "rgba(255,255,244,0.9)"; c.lineWidth = T * 0.035; rr(c, x0 + T * 0.004, y0 + T * 0.004, w + T * 0.1, h + T * 0.1, r); c.stroke(); c.restore();
  if (sign) {
    c.strokeStyle = "rgba(120,80,25,0.42)"; c.lineWidth = Math.max(0.8, lw * 0.5); rr(c, x0 + T * 0.055, y0 + T * 0.055, w - T * 0.11, h - T * 0.11, r * 0.5); c.stroke();
    c.save(); const z = T * 0.54; if (o.roll) { c.translate(x, y); c.rotate(o.roll); c.translate(-x, -y); }
    if (o.lit) { c.shadowColor = BEAM[o.lit] ?? "#fff"; c.shadowBlur = T * 0.12; }
    drawSign(c, word, x + T * 0.014, y + T * 0.017, z, "rgba(255,255,246,0.95)"); c.shadowBlur = 0;
    drawSign(c, word, x, y, z, o.lit ? rgba(mix(rgb, [50, 10, 0], 0.62), 1) : "#3a230c"); c.restore();
  } else {
    // the ring about a name and the bar it is tied to, cut as a groove: shadow under its upper edge, light on its lip
    const i = T * 0.06, cut = (dx: number, dy: number, col: string, lwid: number) => {
      c.strokeStyle = col; c.lineWidth = lwid; rr(c, x0 + i + dx, y0 + i + dy, w - i * 2, h - i * 2 - T * 0.03, r * 0.84); c.stroke();
      c.beginPath(); c.moveTo(x0 + w * 0.24 + dx, y0 + h - T * 0.05 + dy); c.lineTo(x0 + w * 0.76 + dx, y0 + h - T * 0.05 + dy); c.stroke(); };
    cut(T * 0.014, T * 0.014, "rgba(255,246,222,0.9)", T * 0.034);
    cut(0, 0, o.lit ? rgba(mix(rgb, [60, 30, 10], 0.45), 0.95) : "rgba(84,54,24,0.95)", T * 0.034);
    const S = Math.max(8, Math.round(T * (word === "VYSE" ? 0.6 : 0.52)));
    c.drawImage(cutPicture(word, S, !!o.blank, o.lit ? rgb : undefined), x - S / 2, y - T * 0.02 - S / 2);
  }
  if (o.lit) { c.strokeStyle = BEAM[o.lit] ?? "#fff"; c.lineWidth = lw * 1.5; rr(c, x0 - lw * 0.2, y0 - lw * 0.2, w + lw * 0.4, h + lw * 0.4, r); c.stroke(); c.strokeStyle = "rgba(255,255,255,0.75)"; c.lineWidth = lw * 0.45; c.stroke(); }
}

// --------------------------------------------------------------------------------------- optics

/** One hex of rail along the x axis, in a hex 1 wide: two bronze rails on their sleepers. */
function railBed(c: C, k: number) {
  c.lineCap = "butt";
  c.fillStyle = "rgba(20,12,4,0.55)"; c.fillRect(-0.55, -0.085, 1.1, 0.17); for (let i = -3; i <= 3; i++) { c.fillStyle = metal("#5a3c1a", "#1a212d", k); c.fillRect(i * 0.17 - 0.03, -0.085, 0.05, 0.17); }
  for (const s of [-1, 1]) { c.fillStyle = metal("#4a3010", "#0b0f17", k); c.fillRect(-0.55, s * 0.062 - 0.024, 1.1, 0.048); c.fillStyle = metal("#e0b562", "#7d8da4", k); c.fillRect(-0.55, s * 0.062 - 0.018, 1.1, 0.022); if (k > 0) { c.fillStyle = rgba(SEAM, 0.6 * k); c.fillRect(-0.55, s * 0.062 - 0.004, 1.1, 0.008); } }
}
/** The rail a mirror slides on, laid on the floor of one hex; `ends` stops it short with a buffer on that side (-1, 1). */
export function railHex(c: C, x: number, y: number, T: number, dir: number, ends: number[]) {
  unit(c, x, y, T, 1, () => {
    const k = ringK(); c.beginPath(); hexPath(c, 0, 0, 1.01); c.clip(); c.rotate(ang(dir));
    c.save(); c.beginPath(); c.rect(ends.includes(-1) ? -0.36 : -0.6, -0.3, (ends.includes(-1) ? 0.36 : 0.6) + (ends.includes(1) ? 0.36 : 0.6), 0.6); c.clip(); railBed(c, k); c.restore();
    for (const s of ends) { c.fillStyle = metal("#c08a3a", "#56647a", k); c.strokeStyle = k > 0.5 ? "#06080d" : OUT; c.lineWidth = line(T) * 0.8; rr(c, s * 0.36 - 0.035, -0.12, 0.07, 0.24, 0.02); c.fill(); c.stroke(); }
  });
}

/** A two-sided bronze mirror, standing on edge. dir is its line, in steps of 30 degrees. In its glass there are stars that aren't in the room. */
export function mirror(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = line(T), a = ((e.dir + (L.spin ?? 0)) * Math.PI) / 6, ca = Math.cos(a), sa = Math.sin(a), len = 0.4, up = 0.15, k = ringK();
  // one that cannot be pushed is held as a socketed crystal is: in a bronze ring let into the floor, its foot in two claws
  const held = !L.icon && !isPush(e);
  if (held) seat(c, e.id, x, y, T, L.t);
  unit(c, x, y, T, 1, () => {
    if (e.rail !== undefined && L.track) {
      // its carriage: a bronze bed on four wheels, run along the rail the room has laid
      c.save(); c.rotate(ang(e.rail));
      c.fillStyle = "rgba(24,12,0,0.3)"; rr(c, -0.29, -0.12, 0.6, 0.3, 0.05); c.fill();
      for (const u of [-0.19, 0.19]) for (const v of [-0.135, 0.135]) { dot(c, u, v, 0.07 + lw * 0.5, k > 0.5 ? "#06080d" : OUT); dot(c, u, v, 0.062, metal("#c08a3a", "#56647a", k)); dot(c, u, v, 0.022, metal("#4a3010", "#0b0f17", k)); }
      c.fillStyle = grad(c, 0, -0.13, 0, 0.13, metal("#f1cb78", "#a9b8cc", k), metal("#a9762f", "#55657c", k), metal("#6b4719", "#232c3b", k)); c.strokeStyle = k > 0.5 ? "#06080d" : OUT; c.lineWidth = lw * 0.9; rr(c, -0.29, -0.115, 0.58, 0.23, 0.05); c.fill(); c.stroke();
      c.restore();
    } else if (e.rail !== undefined) {
      c.save(); c.beginPath(); hexPath(c, 0, 0, 1); c.clip(); c.rotate(ang(e.rail)); railBed(c, k); c.restore();
    }
    if (e.pivot) {
      shape(c, "M.3 0A.3 .3 0 1 1 -.3 0A.3 .3 0 1 1 .3 0Z", grad(c, -0.25, -0.25, 0.25, 0.25, metal("#f1cb78", "#a9b8cc", k), metal("#a9762f", "#55657c", k), metal("#6b4719", "#232c3b", k)), lw * 0.9, k > 0.5 ? "#06080d" : OUT); dot(c, 0, 0, 0.225, metal("#5b3d18", "#0b1018", k));
      c.strokeStyle = k > 0.5 ? rgba(SEAM, 0.5 + 0.4 * k) : "#ffe3a0"; c.lineWidth = lw * 0.6; c.beginPath(); for (let k = 0; k < 12; k++) { const q = (k * Math.PI) / 6, r = k % 2 ? 0.255 : 0.245; c.moveTo(Math.cos(q) * r, Math.sin(q) * r); c.lineTo(Math.cos(q) * 0.285, Math.sin(q) * 0.285); } c.stroke();
    }
    // its shadow, its lifted face, its top edge
    const P = (k: number, h: number): Pt => [ca * len * k, sa * len * k - h];
    c.strokeStyle = "rgba(24,12,0,0.3)"; c.lineWidth = 0.13; c.beginPath(); c.moveTo(P(-1, 0)[0] + 0.03, P(-1, 0)[1] + 0.07); c.lineTo(P(1, 0)[0] + 0.03, P(1, 0)[1] + 0.07); c.stroke();
    const [ax, ay] = P(-1, -0.03), [bx, by] = P(1, -0.03), pane = new Path2D(`M${ax} ${ay}L${bx} ${by}L${bx} ${by - up}L${ax} ${ay - up}Z`);
    c.strokeStyle = OUT; c.lineWidth = 0.085 + lw * 2; c.stroke(pane); c.strokeStyle = grad(c, ax, ay - up, bx, by, metal("#ffe09a", "#b6c6dc", k), metal("#c78f3e", "#56647a", k), metal("#7c5320", "#202836", k)); c.lineWidth = 0.085; c.stroke(pane);
    c.fillStyle = grad(c, ax, ay - up, bx, by, "#16264a", "#3d6d8f", "#cdeef2", "#2f5b80", "#0f1c3a"); c.fill(pane); c.strokeStyle = "rgba(20,12,4,0.8)"; c.lineWidth = lw * 0.5; c.stroke(pane);
    c.save(); c.clip(pane);
    for (let i = 0; i < 7; i++) { const u = (hash(i * 2.7 + e.id) + L.t * 0.02) % 1, q = P(u * 2 - 1, 0.1 * hash(i * 5.1) - 0.01); dot(c, q[0], q[1], 0.007 + 0.006 * hash(i), `rgba(255,255,255,${0.5 + 0.5 * Math.sin(L.t * 2 + i * 2)})`); }
    if (k > 0) {
      // the builders' glass: a fine grid in it, and a line of their light that scans across now and then
      c.strokeStyle = rgba(SEAM, 0.22 * k); c.lineWidth = lw * 0.35; c.beginPath(); for (let i = 1; i < 6; i++) { const q0 = P(i / 3 - 1, -0.03), q1 = P(i / 3 - 1, up - 0.03); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); } c.stroke();
      const sc = (L.t * 0.3 + hash(e.id * 2.1)) % 1.6; if (sc < 1) { const q0 = P(sc * 2 - 1, -0.03), q1 = P(sc * 2 - 1, up - 0.03); c.strokeStyle = rgba(SEAM, 0.6 * k * Math.sin(sc * Math.PI)); c.lineWidth = lw * 0.7; c.beginPath(); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); c.stroke(); }
    }
    const sh = ((L.t * 0.16 + hash(e.id)) % 1) * 3 - 1.5, g0 = P(sh, 0.06); c.fillStyle = "rgba(255,255,255,0.55)"; c.beginPath(); c.moveTo(g0[0] - 0.03, g0[1] + 0.2); c.lineTo(g0[0] + 0.02, g0[1] + 0.2); c.lineTo(g0[0] + 0.07, g0[1] - 0.2); c.lineTo(g0[0] + 0.02, g0[1] - 0.2); c.fill(); c.restore();
    if (held) for (const u of [-0.5, 0.5]) {
      const [px, py] = P(u, -0.03);
      c.fillStyle = metal("#d9a24a", "#7d8da4", k); c.strokeStyle = k > 0.5 ? "#06080d" : OUT; c.lineWidth = lw * 0.8; rr(c, px - 0.05, py - 0.075, 0.1, 0.13, 0.025); c.fill(); c.stroke();
      dot(c, px, py + 0.012, 0.02, k > 0.5 ? rgba(SEAM, 0.9) : "#ffe9b0");
    }
    // the line itself: what the light turns on, plain at any size
    c.strokeStyle = OUT; c.lineWidth = 0.075 + lw; c.beginPath(); c.moveTo(ax, ay - up); c.lineTo(bx, by - up); c.stroke(); c.strokeStyle = grad(c, ax, ay - up, bx, by - up, metal("#ffe9ae", "#d4e2f2", k), metal("#e0ae55", "#8e9fb6", k), metal("#a8742c", "#3a4558", k)); c.lineWidth = 0.068; c.stroke(); c.strokeStyle = rgba(mix([255, 252, 232], [170, 255, 246], k), 0.9); c.lineWidth = lw * 0.5; c.beginPath(); c.moveTo(ax, ay - up - 0.014); c.lineTo(bx, by - up - 0.014); c.stroke();
    for (const [qx, qy] of [[ax, ay - up], [bx, by - up]]) { dot(c, qx, qy, 0.056 + lw * 0.6, OUT); dot(c, qx, qy, 0.05, metal("#cf9640", "#3a4558", k)); dot(c, qx - 0.013 * (1 - k), qy - 0.015 * (1 - k), 0.021, k > 0.5 ? rgba(SEAM, 0.9) : "#fff0c0"); }
  });
}

/** Loose glass: the prism forks a beam, the combiner joins, the splitter fans white into its colours, the filter keeps some of them. */
export function glassware(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = line(T), t = L.t;
  if (e.socket && !L.icon) seat(c, e.id, x, y, T, t);
  if (e.kind === "filter") {
    // a coloured lens in a bronze ring: the same from every side, as it is to the light
    const rgb = BEAM_RGB[e.color ?? "white"]; shadow(c, x, y - T * 0.02, T, 0.33, 0.34); glow(c, x + T * 0.1, y + T * 0.2, T * 0.42, rgb, 0.4);
    unit(c, x, y, T, 1, () => {
      const m = made();
      if (m > 0.5) {
        // the builders' ring: dark hull metal, a seam of their light, three clamps
        c.save(); c.translate(0, 0.05); shape(c, HEX(0.7), "#151b26", lw, "#06080d"); c.restore(); c.fillStyle = grad(c, -0.3, -0.35, 0.3, 0.35, "#a9b8cc", "#55657c", "#232c3b"); c.fill(D(HEX(0.7)));
        c.strokeStyle = rgba([80, 235, 220], 0.55 + 0.25 * Math.sin(t * 1.4 + e.id)); c.lineWidth = lw * 0.5; c.stroke(D(HEX(0.62)));
        for (let k = 0; k < 3; k++) { const q = ang(k * 2) + Math.PI / 6; dot(c, Math.cos(q) * 0.31, Math.sin(q) * 0.31, 0.035, "#0b0f17"); dot(c, Math.cos(q) * 0.31, Math.sin(q) * 0.31, 0.017, "#8ff3e4"); }
      } else { c.save(); c.translate(0, 0.05); shape(c, HEX(0.7), "#6b4719", lw); c.restore(); c.fillStyle = grad(c, -0.3, -0.35, 0.3, 0.35, "#ffe09a", "#c08a3a", "#7c5320"); c.fill(D(HEX(0.7))); }
      const p = D(HEX(0.52)); c.fillStyle = grad(c, -0.2, -0.3, 0.2, 0.3, rgba(mix(rgb, WHITE, 0.7), 1), rgba(rgb, 1), rgba(mix(rgb, [0, 0, 30], 0.4), 1)); c.fill(p); c.strokeStyle = OUT; c.lineWidth = lw * 0.7; c.stroke(p);
      c.strokeStyle = "rgba(255,255,255,0.45)"; c.lineWidth = lw * 0.4; c.beginPath(); for (let k = 0; k < 6; k++) { const q = ang(k) + Math.PI / 6; c.moveTo(Math.cos(q) * 0.3, Math.sin(q) * 0.3); c.lineTo(Math.cos(q) * 0.13, Math.sin(q) * 0.13); } hexPath(c, 0, 0, 0.225); c.stroke();
      c.fillStyle = "rgba(255,255,255,0.7)"; c.fill(D("M-.2 -.1L-.03 -.21L.03 -.18L-.17 -.05Z"));
    });
    glint(c, x - T * 0.14, y - T * 0.16, T * 0.08, 0.3 + 0.6 * Math.max(0, Math.sin(t + e.id)) ** 6);
    if (aid() && e.color && e.color !== "white") colorMark(c, e.color, x, y + T * 0.02, T * 0.12);
    return;
  }
  const d = e.kind === "combiner" ? "M-.36 -.33L.4 0L-.36 .33L-.17 0Z" : e.kind === "splitter" ? "M.36 -.33L-.4 0L.36 .33L.17 0Z" : "M-.27 -.36L.4 0L-.27 .36Z", a = ang(e.dir + (L.spin ?? 0)), ca = Math.cos(a), sa = Math.sin(a), lx = -0.55 * ca - 0.83 * sa, ly = 0.55 * sa - 0.83 * ca;
  c.save(); c.translate(x + T * 0.03, y + T * 0.075); c.rotate(a); c.scale(T, T); c.fillStyle = "rgba(24,12,0,0.26)"; c.fill(D(d)); c.restore();
  c.save(); c.translate(x, y); c.rotate(a); c.scale(T, T); c.lineJoin = c.lineCap = "round";
  // the glass throws a little spectrum on the floor beyond it
  c.globalCompositeOperation = "lighter"; ["#ff4a3d", "#ffd23f", "#4ee03e", "#3f86ff"].forEach((h, i) => { c.strokeStyle = rgba(parse(h), 0.3); c.lineWidth = 0.05; const q = (i - 1.5) * 0.055; c.beginPath(); c.moveTo(0.36, q); c.lineTo(0.5, q * 1.7); c.stroke(); }); c.globalCompositeOperation = "source-over";
  shape(c, d, grad(c, lx * 0.35, ly * 0.35, -lx * 0.35, -ly * 0.35, "#f4ffff", "#a7dbe6", "#4f8fae"), lw);
  c.save(); c.clip(D(d)); c.strokeStyle = "rgba(255,255,255,0.75)"; c.lineWidth = 0.075; c.translate(-lx * 0.02, -ly * 0.02); c.stroke(D(d)); c.translate(lx * 0.04, ly * 0.04); c.strokeStyle = "rgba(24,70,104,0.35)"; c.stroke(D(d)); c.restore();
  // drawn in the glass: what goes in and what comes out (in the safe palette when the colour-blind aid asks for it)
  const sc = (h: string, k: Color) => (aid() >= 2 ? BEAM[k] : h);
  const flow = (pts: Pt[], col: string, o: number) => { c.strokeStyle = col; c.lineWidth = lw * 1.05; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); const f = (t * 0.5 + o) % 1; dot(c, lerp(pts[0][0], pts[1][0], f), lerp(pts[0][1], pts[1][1], f), lw * 1.1, "#fff"); };
  if (e.kind === "combiner") { flow([[-0.22, -0.2], [0.02, 0]], sc("#ff4a3d", "red"), 0); flow([[-0.22, 0.2], [0.02, 0]], sc("#3f86ff", "blue"), 0); flow([[0.02, 0], [0.24, 0]], sc("#d13fc0", "magenta"), 0.5); }
  else if (e.kind === "splitter") { flow([[-0.24, 0], [-0.04, 0]], "#ffffff", 0); flow([[-0.02, -0.02], [0.24, -0.19]], sc("#ff4a3d", "red"), 0.5); flow([[-0.02, 0], [0.12, 0]], sc("#1fae58", "green"), 0.5); flow([[-0.02, 0.02], [0.24, 0.19]], sc("#3f86ff", "blue"), 0.5); }
  else { flow([[-0.2, 0], [-0.02, 0]], "#23586f", 0); flow([[-0.02, 0], [0.08, -0.12]], "#23586f", 0.5); flow([[-0.02, 0], [0.08, 0.12]], "#23586f", 0.5); }
  if (made() > 0.5) {
    // held in the builders' clamps, which glow where the glass touches them
    const pts: Pt[] = e.kind === "combiner" ? [[-0.36, -0.33], [-0.36, 0.33], [0.4, 0]] : e.kind === "splitter" ? [[0.36, -0.33], [0.36, 0.33], [-0.4, 0]] : [[-0.27, -0.36], [-0.27, 0.36], [0.4, 0]];
    for (const [px, py] of pts) { const k = Math.hypot(px, py), ux = px / k, uy = py / k; c.strokeStyle = "#0b0f17"; c.lineWidth = 0.07; c.beginPath(); c.moveTo(px - ux * 0.06, py - uy * 0.06); c.lineTo(px + ux * 0.03, py + uy * 0.03); c.stroke(); c.strokeStyle = "#7d8da4"; c.lineWidth = 0.04; c.stroke(); dot(c, px - ux * 0.02, py - uy * 0.02, 0.014, rgba([110, 245, 230], 0.6 + 0.4 * Math.sin(t * 2 + px * 9))); }
  }
  c.restore();
  glint(c, x - T * 0.1, y - T * 0.12, T * 0.09, 0.3 + 0.65 * Math.max(0, Math.sin(t * 1.1 + e.id)) ** 6);
}

// ------------------------------------------------------------------------- lamps, sleepers, ship

/** A lamp on a stand: a flame in a gold hood, open on the side its light goes. */
export function torch(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = line(T), rgb = BEAM_RGB[e.color ?? "white"], a = ang(e.dir + (L.spin ?? 0)), ux = Math.cos(a), uy = Math.sin(a), fl = 0.9 + 0.1 * Math.sin(L.t * 14 + e.id), away = uy < -0.1; shadow(c, x, y, T, 0.34, 0.36);
  const k = ringK();
  unit(c, x, y, T, 1, () => {
    c.save(); c.translate(0, 0.13); c.scale(1, 0.86); plinth(c, T, 0.66, e.dir + (L.spin ?? 0), [metal("#e2c48a", "#9fb0c8", k), metal("#a88652", "#4b586e", k), metal("#6a4f2a", "#1a212d", k)], "#ffd977");
    if (k > 0) { c.strokeStyle = rgba(SEAM, 0.5 * k); c.lineWidth = lw * 0.5; c.stroke(D(HEX(0.56))); }
    c.restore();
    shape(c, "M-.06 .16L-.035 -.05H.035L.06 .16Z", grad(c, -0.06, 0, 0.06, 0, metal("#f1cb78", "#a9b8cc", k), metal("#a9762f", "#55657c", k), metal("#6b4719", "#232c3b", k)), lw * 0.8);
    c.translate(0, -0.12);
    c.save(); c.rotate(a); shape(c, "M.2 -.225Q-.02 -.26 -.18 -.13Q-.24 0 -.18 .13Q-.02 .26 .2 .225Q.13 0 .2 -.225Z", grad(c, ux * -0.1 - 0.12, -0.2, 0.12, 0.2, metal("#ffe09a", "#b6c6dc", k), metal("#c78f3e", "#56647a", k), metal("#7c5320", "#202836", k)), lw, k > 0.5 ? "#06080d" : OUT); c.strokeStyle = k > 0.5 ? rgba(SEAM, 0.75) : "rgba(255,248,214,0.8)"; c.lineWidth = lw * 0.55; c.stroke(D("M.16 -.2Q-.02 -.225 -.15 -.115")); dot(c, 0.17, 0, 0.055, rgba(mix(rgb, [40, 20, 0], 0.45), 1), 0.2); c.restore();
    glow(c, ux * 0.18, uy * 0.18, 0.46 * fl, rgb, 0.75); dot(c, ux * 0.19, uy * 0.19, 0.075, rgba(mix(rgb, WHITE, 0.75), 1)); if (!away) drawFlame(c, ux * 0.14, uy * 0.14 + 0.03, 0.085, L.t, e.id);
  });
  glint(c, x + ux * T * 0.2, y - T * 0.12 + uy * T * 0.2, T * 0.14 * fl, 0.75, rgb.join(","));
  // the colour-blind aid: a coloured lamp's mark on the foot of its stand (plain white light needs none)
  if (aid() && e.color && e.color !== "white") colorMark(c, e.color, x, y + T * 0.22, T * 0.11);
}

/** The sun's boat, on its rail: papyrus prow and stern, and the sun itself amidships. */
export function barque(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = line(T), t = L.t, s = e.back ? -1 : 1, b = Math.sin(t * 1.6) * 0.014, ro = Math.sin(t * 1.1) * 0.03; shadow(c, x, y, T, 0.4, 0.34); glow(c, x, y - T * 0.12, T * 0.95, [255, 200, 86], 0.5 + 0.05 * Math.sin(t * 2.4));
  unit(c, x, y + b * T, T, s, () => {
    c.rotate(ro);
    // rays that turn slowly
    c.save(); c.translate(0, -0.13); c.rotate(t * 0.22); c.globalCompositeOperation = "lighter"; c.fillStyle = "rgba(255,206,90,0.32)"; for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); const l = 0.33 + 0.05 * Math.sin(t * 2 + i * 1.7); c.beginPath(); c.moveTo(0.2, -0.03); c.lineTo(l, 0); c.lineTo(0.2, 0.03); c.fill(); } c.restore();
    const sun = c.createRadialGradient(-0.06 * s, -0.2, 0, 0, -0.13, 0.21); sun.addColorStop(0, "#fffef0"); sun.addColorStop(0.5, "#ffdc62"); sun.addColorStop(1, "#f0851e"); shape(c, "M.19 -.13A.19 .19 0 1 1 -.19 -.13A.19 .19 0 1 1 .19 -.13Z", sun, lw * 0.9);
    // the steering oar, the hull, its bands
    c.strokeStyle = OUT; c.lineWidth = 0.03 + lw * 1.4; c.beginPath(); c.moveTo(-0.24, -0.06); c.lineTo(-0.36, 0.3); c.stroke(); c.strokeStyle = "#a9762f"; c.lineWidth = 0.03; c.stroke();
    shape(c, "M-.43 -.3Q-.36 -.3 -.37 -.2Q-.36 .06 -.18 .08H.18Q.36 .06 .37 -.2Q.36 -.3 .43 -.3Q.49 -.2 .45 -.04Q.38 .27 .14 .28H-.14Q-.38 .27 -.45 -.04Q-.49 -.2 -.43 -.3Z", grad(c, 0, -0.3, 0, 0.29, "#ffe08a", "#dca13c", "#8a5719"), lw);
    c.strokeStyle = "#1f7f86"; c.lineWidth = 0.034; c.stroke(D("M-.4 .05Q-.32 .165 -.14 .17H.14Q.32 .165 .4 .05")); c.strokeStyle = "rgba(255,250,220,0.85)"; c.lineWidth = lw * 0.5; c.stroke(D("M-.35 0Q-.3 .1 -.17 .108H.17Q.3 .1 .35 0"));
    c.strokeStyle = "rgba(90,50,8,0.55)"; c.lineWidth = lw * 0.6; c.stroke(D("M-.44 -.14L-.37 -.13M-.45 -.06L-.365 -.06M.44 -.14L.37 -.13M.45 -.06L.365 -.06")); for (const q of [-1, 1]) dot(c, q * 0.425, -0.3, 0.036, "#2f9c98");
    // the eye painted on the bow
    dot(c, 0.27, 0.13, 0.036, "#fff8e0", 0.024); dot(c, 0.275, 0.13, 0.015, "#1a1208");
  });
}

/** One of the crew, wrapped in linen that is not linen. It breathes once in a long while; as I, it opens its eyes. */
export function sleeper(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  // in lamp light it stirs (its eyes stand open, the light runs quick in its wrappings); cold, it is rimed with frost and still
  const cold = !!L.cold && !L.icon, lamp = !!L.lamp && !cold && !L.icon;
  const lw = line(T), t = L.t, w = L.will ?? (has(e, Q.I) ? 1 : 0), br = cold ? 0.3 : 0.5 + 0.5 * Math.sin(t * (0.7 + w + (lamp ? 1.1 : 0)) + e.id), sway = Math.sin((L.moving ?? 0) * TAU) * 0.07; shadow(c, x, y, T, 0.29, 0.36); glow(c, x, y, T * 0.65, cold ? [170, 220, 255] : [80, 220, 230], cold ? 0.18 : 0.1 + 0.1 * br + 0.16 * w + (lamp ? 0.12 : 0));
  unit(c, x, y, T, 1, () => {
    c.translate(0, 0.38); c.rotate(sway); c.scale(1 + br * 0.012, 1 - br * 0.008); c.translate(0, -0.38);
    const p = D("M0 -.54C.14 -.54 .17 -.42 .13 -.31C.11 -.25 .12 -.22 .2 -.17C.27 -.1 .25 .08 .19 .2L.13 .38Q0 .43 -.13 .38L-.19 .2C-.25 .08 -.27 -.1 -.2 -.17C-.12 -.22 -.11 -.25 -.13 -.31C-.17 -.42 -.14 -.54 0 -.54Z");
    shape(c, p, grad(c, -0.2, -0.4, 0.22, 0.3, "#f2f8f4", "#b6cdd0", "#64838f"), lw);
    c.save(); c.clip(p);
    c.strokeStyle = "rgba(48,78,92,0.5)"; c.lineWidth = lw * 0.55; c.beginPath(); for (let k = 0; k < 11; k++) { const q = -0.5 + k * 0.085, o = k % 2 ? 0.05 : -0.04; c.moveTo(-0.3, q + o); c.quadraticCurveTo(0, q + 0.05, 0.3, q - o); } c.stroke();
    // light runs in the wrappings
    c.globalCompositeOperation = "lighter"; for (let k = 0; k < 3; k++) { const i = 2 + k * 3, q = -0.5 + i * 0.085, o = i % 2 ? 0.05 : -0.04, u = ((t * (cold ? 0.04 : 0.25 + 0.2 * w + (lamp ? 0.45 : 0)) + k * 0.37 + hash(e.id)) % 1) * 1.4 - 0.2, px = -0.3 + 0.6 * u, g = c.createRadialGradient(px, q + 0.02 + o * (1 - 2 * u) * 0.5, 0, px, q + 0.02, 0.1); g.addColorStop(0, "rgba(90,250,235,0.85)"); g.addColorStop(1, "rgba(60,200,220,0)"); c.fillStyle = g; c.fillRect(px - 0.1, q - 0.03, 0.2, 0.1); }
    c.globalCompositeOperation = "source-over"; c.fillStyle = "rgba(14,30,48,0.28)"; c.fillRect(0.09, -0.6, 0.3, 1.1);
    if (cold) {
      // rime: white over the shoulders and the head, feathers of frost on the linen
      c.fillStyle = grad(c, 0, -0.55, 0, 0.3, "rgba(240,250,255,0.75)", "rgba(220,240,255,0.25)", "rgba(220,240,255,0)"); c.fillRect(-0.3, -0.6, 0.6, 0.9);
      c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = lw * 0.45; c.beginPath();
      for (let k = 0; k < 7; k++) { const fx = (hash(e.id + k * 3) - 0.5) * 0.34, fy = -0.45 + hash(e.id * 2 + k) * 0.7, r = 0.025 + 0.02 * hash(k); for (let j = 0; j < 3; j++) { const a = (j * Math.PI) / 3; c.moveTo(fx - Math.cos(a) * r, fy - Math.sin(a) * r); c.lineTo(fx + Math.cos(a) * r, fy + Math.sin(a) * r); } }
      c.stroke();
    }
    c.restore();
    if (cold) { c.fillStyle = "rgba(225,245,255,0.85)"; c.strokeStyle = "rgba(120,180,215,0.7)"; c.lineWidth = lw * 0.4; for (const ix of [-0.11, -0.03, 0.06, 0.12]) { const l = 0.05 + 0.04 * hash(e.id + ix * 10); c.beginPath(); c.moveTo(ix - 0.018, 0.36); c.lineTo(ix, 0.36 + l); c.lineTo(ix + 0.018, 0.36); c.fill(); c.stroke(); } }
    // folded arms, too long
    c.strokeStyle = OUT; c.lineWidth = lw * 0.8; c.stroke(D("M-.2 -.1Q-.12 .1 .08 .06M.2 -.1Q.12 .12 -.08 .1"));
    // the band across the face, and what looks out of it
    c.fillStyle = "#1c3440"; c.fill(D("M-.115 -.41Q0 -.35 .115 -.41L.108 -.34Q0 -.28 -.108 -.34Z")); const o = cold ? 0.05 : Math.max(w, lamp ? 0.85 + 0.15 * br : 0.16 + 0.12 * br); for (const s of [-1, 1]) { glow(c, s * 0.05, -0.362, 0.09, [90, 250, 230], 0.8 * o); dot(c, s * 0.05, -0.362, 0.03, `rgba(170,255,244,${0.3 + 0.7 * o})`, 0.004 + 0.016 * o, s * 0.3); }
  });
}

/**
 * Casing stone: a dressed block of sandstone, the last of the pyramid's skin. Where its corner has broken off,
 * the hull shows under it; when it is peeled (as it fades out), it splits into sheets that slide away from the hull.
 */
export function stoneBlock(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = line(T), m = made(), peel = m > 0 ? clamp(1 - L.alpha) : 0; shadow(c, x, y + T * 0.05, T, 0.42, 0.3 * (1 - peel));
  unit(c, x, y, T, 1, () => {
    if (m > 0) {
      // the hull it was laid over: dark plate and a seam of light, seen where the stone is not
      c.fillStyle = "#1a2230"; c.fill(D(HEX(0.92))); c.strokeStyle = rgba([80, 235, 220], 0.4 + 0.5 * peel); c.lineWidth = lw * 0.6; c.stroke(D(HEX(0.8)));
      c.strokeStyle = rgba([80, 235, 220], 0.25 + 0.4 * peel); c.beginPath(); c.moveTo(-0.3, 0); c.lineTo(0.3, 0); c.moveTo(0, -0.3); c.lineTo(0, 0.3); c.stroke();
    }
    const block = () => {
      c.translate(0, 0.02); shape(c, HEX(0.94), grad(c, -0.45, 0, 0.45, 0, "#c79f63", "#a07c48", "#6d5130"), lw); c.strokeStyle = "rgba(40,22,4,0.5)"; c.lineWidth = lw * 0.6; c.stroke(D("M0 .37V.54")); c.translate(0, -0.15);
      c.fillStyle = grad(c, -0.4, -0.4, 0.4, 0.4, "#fbe9bf", "#e4c88e", "#c8a566"); c.fill(D(HEX(0.92))); c.strokeStyle = "rgba(255,252,232,0.9)"; c.lineWidth = lw * 0.7; c.stroke(D(HEX(0.88))); c.strokeStyle = "rgba(120,80,30,0.45)"; c.lineWidth = lw * 0.55; c.stroke(D(HEX(0.72)));
      for (let i = 0; i < 9; i++) dot(c, (hash(e.id * 2.1 + i) - 0.5) * 0.6, (hash(e.id * 3.7 + i) - 0.5) * 0.6, 0.008 + 0.01 * hash(i), "rgba(120,80,30,0.3)");
    };
    if (!m) { block(); return; }
    // three sheets, split along lines that run out from one point; held together until the light says otherwise
    const k = Math.floor(hash(e.id) * 6), q = [0.04 * (hash(e.id + 1) - 0.5), -0.1 + 0.04 * (hash(e.id + 2) - 0.5)];
    for (let j = 0; j < 3; j++) {
      const a0 = ang(k + j * 2) - Math.PI / 2 + Math.PI / 6, a1 = a0 + (TAU / 3), mid = (a0 + a1) / 2, go = peel * peel * 0.5;
      c.save(); c.translate(Math.cos(mid) * go, Math.sin(mid) * go + peel * 0.25); c.rotate((j - 1) * peel * 0.4);
      c.beginPath(); c.moveTo(q[0], q[1]); c.arc(q[0], q[1], 1, a0, a1); c.closePath(); c.clip();
      block(); c.restore();
    }
    // the lines it will break along, and a chip off one corner where the metal already shows
    if (peel < 0.5) {
      c.translate(0, -0.13); c.strokeStyle = "rgba(60,36,12,0.55)"; c.lineWidth = lw * 0.5; c.beginPath();
      for (let j = 0; j < 3; j++) { const a = ang(k + j * 2) - Math.PI / 2 + Math.PI / 6; c.moveTo(q[0], q[1] + 0.13); c.lineTo(q[0] + Math.cos(a) * 0.12, q[1] + 0.13 + Math.sin(a) * 0.12); c.lineTo(q[0] + Math.cos(a + 0.2) * 0.3, q[1] + 0.13 + Math.sin(a + 0.2) * 0.3); }
      c.stroke();
      const cx = Math.cos(ang(k) + Math.PI / 6) * 0.34, cy = Math.sin(ang(k) + Math.PI / 6) * 0.34;
      shape(c, `M${cx - 0.07} ${cy - 0.02}L${cx + 0.02} ${cy - 0.08}L${cx + 0.08} ${cy + 0.03}L${cx - 0.01} ${cy + 0.08}Z`, "#1d2636", lw * 0.6, "#5a3d1c");
      c.strokeStyle = rgba([80, 235, 220], 0.75); c.lineWidth = lw * 0.5; c.beginPath(); c.moveTo(cx - 0.04, cy); c.lineTo(cx + 0.05, cy + 0.01); c.stroke();
    }
  });
}

/**
 * The APEX: a flower of seven golden hexes inlaid in the floor, low, to be stood on. Each hex knows where it lies:
 * the heart (the cockpit) has the flower all round it; each petal is cut with a petal pointing away from the heart.
 * Seams run from hex to hex, so the seven read as one thing. Its seams glow faintly; when it is OPEN, it blazes.
 */
export function apex(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const up = has(e, Q.OPEN), t = L.t, lw = line(T), key = (a: number, b: number) => a + "," + b;
  const ns = [0, 1, 2, 3, 4, 5].filter((d) => art.apex.has(key(stepX(e.x, e.y, d), stepY(e.y, d))));
  const count = (ax: number, ay: number) => [0, 1, 2, 3, 4, 5].filter((d) => art.apex.has(key(stepX(ax, ay, d), stepY(ay, d)))).length;
  const heart = ns.length === 6, toHeart = ns.find((d) => count(stepX(e.x, e.y, d), stepY(e.y, d)) === 6);
  const hum = 0.5 + 0.5 * Math.sin(t * 1.6 - (heart ? 0 : 1.2)), seam = up ? 1 : 0.3 + 0.25 * hum, teal: RGB = [80, 240, 220], sun: RGB = [255, 222, 140];
  if (up) glow(c, x, y, T * 0.9, sun, 0.35 + 0.15 * hum);
  unit(c, x, y, T, 1, () => {
    // the inlay: a sunk bed, and the gold laid into it
    c.fillStyle = "#06090f"; c.fill(D(HEX(1.0)));
    c.fillStyle = grad(c, -0.4, -0.45, 0.4, 0.45, "#fff0b8", "#e6bb58", "#b07a28", "#7a4f18"); c.fill(D(HEX(0.9)));
    c.strokeStyle = "rgba(255,250,220,0.85)"; c.lineWidth = lw * 0.6; c.stroke(D("M-.39 .225V-.225L0 -.45L.39 -.225"));
    c.strokeStyle = "rgba(90,52,8,0.7)"; c.stroke(D("M.39 -.225V.225L0 .45L-.39 .225"));
    // the seams: from the middle out to every neighbour that is part of the flower, so they run on across the joints
    const glowLine = (d: string) => { c.strokeStyle = "rgba(40,22,4,0.75)"; c.lineWidth = lw * 1.5; c.stroke(D(d)); c.strokeStyle = rgba(mix(teal, WHITE, up ? 0.5 : 0), seam); c.lineWidth = lw * 0.7; c.stroke(D(d)); };
    const rays = ns.map((d) => `M0 0L${(VX[d] * 0.5).toFixed(3)} ${(VY[d] * 0.5).toFixed(3)}`).join("");
    if (heart) {
      // the cockpit: rings within rings, and in the middle a place for one person to stand
      glowLine(rays); for (const r of [0.66, 0.42]) glowLine(HEX(r));
      c.fillStyle = grad(c, -0.12, -0.12, 0.12, 0.12, "#fffbe6", "#e2b552", "#8a5a1a"); c.beginPath(); c.arc(0, 0, 0.12, 0, TAU); c.fill(); c.strokeStyle = "rgba(60,34,6,0.8)"; c.lineWidth = lw * 0.6; c.stroke();
      dot(c, 0, 0, 0.05, rgba(mix(teal, WHITE, 0.5), 0.5 + 0.5 * seam));
    } else {
      if (rays) glowLine(rays);
      // a petal, pointing away from the heart
      const d = toHeart !== undefined ? (toHeart + 3) % 6 : -1, a = d >= 0 ? ang(d) : -Math.PI / 2;
      c.save(); c.rotate(a);
      glowLine("M-.3 0Q-.05 -.19 .34 0Q-.05 .19 -.3 0Z"); glowLine("M-.18 0H.2");
      c.restore();
    }
    // the light that runs round it now and then
    const run = (t * 0.25 + (heart ? 0 : 0.15 * ns.length)) % 1;
    if (seam > 0.3) { c.save(); c.clip(D(HEX(0.9))); c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(-0.6 + run * 1.6, -0.5, -0.4 + run * 1.6, 0.5); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, `rgba(255,250,220,${0.35 * seam})`); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(-0.5, -0.6, 1, 1.2); c.restore(); }
  });
}

/**
 * Something that walks here on its own, and is not a statue (the Shadow Engine and above): one of the builders'
 * machines, tall and thin on three legs, one lens for a face. Below the Engine, the walker is still the jackal.
 */
function automaton(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = line(T), s = e.dir === 2 || e.dir === 3 || e.dir === 4 ? -1 : 1, t = L.t, m = L.moving ?? 0, st = (L.slide ?? 0) > 0 ? 0.5 : Math.sin(m * TAU), bob = Math.abs(Math.sin(m * Math.PI)) * 0.03, look = Math.sin(t * 0.6 + e.id) * 0.04;
  shadow(c, x, y, T, 0.3, 0.4); glow(c, x + VX[e.dir] * T * 0.2, y - T * 0.34, T * 0.45, [80, 240, 220], 0.25 + 0.08 * Math.sin(t * 2.2));
  unit(c, x, y - bob * T, T, s, () => {
    const leg = (hx: number, kx: number, fx: number, back: boolean) => {
      c.strokeStyle = "#05070b"; c.lineWidth = 0.05 + lw; c.beginPath(); c.moveTo(hx, -0.12); c.lineTo(kx, 0.06); c.lineTo(fx, 0.36); c.stroke();
      c.strokeStyle = back ? "#3a4558" : "#7d8ca4"; c.lineWidth = 0.05; c.stroke(); dot(c, kx, 0.06, 0.032, "#0b0f17"); dot(c, kx, 0.06, 0.016, rgba([110, 245, 230], 0.9));
      dot(c, fx, 0.36, 0.04, "#0b0f17", 0.018);
    };
    leg(0.02, -0.2 + st * 0.06, -0.12 - st * 0.12, true);
    // the body: a narrow hull, ribbed, with a lit spine
    shape(c, "M-.17 -.18Q-.2 -.3 -.08 -.36H.1Q.2 -.3 .17 -.18L.1 -.06H-.1Z", grad(c, -0.2, -0.36, 0.2, -0.06, "#9fb0c8", "#4b586e", "#1a212d"), lw, "#05070b");
    c.strokeStyle = rgba([110, 245, 230], 0.7); c.lineWidth = lw * 0.6; c.beginPath(); c.moveTo(-0.05, -0.33); c.lineTo(-0.05, -0.09); c.stroke();
    c.strokeStyle = "rgba(0,0,0,0.45)"; c.lineWidth = lw * 0.5; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(0.0, -0.3 + i * 0.07); c.lineTo(0.14, -0.29 + i * 0.07); } c.stroke();
    // the neck and the head: a long lens that looks about, then along its way
    c.strokeStyle = "#05070b"; c.lineWidth = 0.035 + lw; c.beginPath(); c.moveTo(0.06, -0.34); c.lineTo(0.12, -0.46); c.stroke(); c.strokeStyle = "#6b7a92"; c.lineWidth = 0.035; c.stroke();
    c.save(); c.translate(0.13, -0.5); c.rotate(look);
    shape(c, "M-.1 -.05Q-.1 -.09 -.05 -.09H.12Q.17 -.06 .17 0Q.17 .06 .12 .08H-.05Q-.1 .08 -.1 .04Z", grad(c, 0, -0.09, 0, 0.08, "#b6c6dc", "#56647a", "#202836"), lw, "#05070b");
    glow(c, 0.13, 0, 0.13, [80, 240, 220], 0.8); dot(c, 0.13, 0, 0.04, "#d8fff8"); dot(c, 0.135, 0, 0.018, "#0a3a3a");
    c.restore();
    leg(-0.04, 0.16 - st * 0.06, 0.2 + st * 0.12, false); leg(-0.1, -0.02, -0.02 + st * 0.04, false);
  });
}

/** The Eye: a lens that kills. It looks along its beam, and it blinks. */
export function eye(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = line(T), on = has(e, Q.I) || has(e, Q.DEADLY) || !!L.speaks, t = L.t, q = (t * 0.17 + hash(e.id)) % 1, bl = q > 0.97 ? Math.sin(((q - 0.97) / 0.03) * Math.PI) : 0, op = 1 - 0.92 * bl; shadow(c, x, y, T, 0.38, 0.38); if (on) glow(c, x + VX[e.dir] * T * 0.12, y + VY[e.dir] * T * 0.12, T * 0.72, [255, 96, 30], 0.5 + 0.12 * Math.sin(t * 9));
  const k = ringK();
  unit(c, x, y, T, 1, () => {
    plinth(c, T, 0.8, e.dir + (L.spin ?? 0), [metal("#5b4a44", "#4b586e", k), metal("#362a28", "#232c3b", k), metal("#1a1210", "#0b0f17", k)], on ? "#ff8a3a" : "#c9973a"); c.strokeStyle = metal("#d9a94a", "#5fe0d2", k); c.lineWidth = lw * 0.6; c.stroke(D(HEX(0.68)));
    // the eye as the old painters drew it, whichever way it looks
    // a watching Eye is drawn with a pupil, and the pupil looks the way it faces, sliding round as it turns
    const wa = ang(e.dir + (L.spin ?? 0)), w = !!e.watch;
    const s = (w ? Math.cos(wa) : VX[e.dir]) < 0 ? -1 : 1, gx = w ? 0.02 + Math.abs(Math.cos(wa)) * 0.085 : 0.075, gy = w ? Math.sin(wa) * 0.075 : VY[e.dir] * 0.05; c.scale(s, 1); c.strokeStyle = metal("#e9bd5c", "#6fe8d8", k * 0.85); c.lineWidth = 0.034; c.stroke(D("M-.24 -.155Q0 -.27 .27 -.13M-.02 .13Q-.02 .24 -.12 .26Q-.2 .26 -.18 .19M.06 .13L.07 .26"));
    const lid = new Path2D(`M-.29 0Q0 ${-0.27 * op} .3 0Q0 ${0.25 * op} -.29 0Z`); shape(c, lid, "#fff3d2", lw * 0.9); c.save(); c.clip(lid);
    const g = c.createRadialGradient(gx, gy, 0, gx, gy, 0.13); g.addColorStop(0, on ? "#fff2b0" : "#9a7a52"); g.addColorStop(0.5, on ? "#ff7a22" : "#6a4d30"); g.addColorStop(1, on ? "#b81f0c" : "#352417"); dot(c, gx, gy, 0.125, g); c.strokeStyle = OUT; c.lineWidth = lw * 0.6; c.beginPath(); c.arc(gx, gy, 0.125, 0, TAU); c.stroke(); if (w) {
      // a round black pupil in a ring of lapis: it narrows while the Eye is turning
      const sp = Math.min(1, Math.abs(L.spin ?? 0) * 2), pr = (on ? 0.05 : 0.058) * (1 - 0.35 * sp);
      c.strokeStyle = "#1d4f9a"; c.lineWidth = 0.022; c.beginPath(); c.arc(gx, gy, 0.103, 0, TAU); c.stroke();
      dot(c, gx, gy, pr, "#080404"); dot(c, gx + 0.03, gy - 0.035, 0.022, "rgba(255,255,255,0.95)"); dot(c, gx - 0.035, gy + 0.03, 0.01, "rgba(255,255,255,0.6)");
    } else { dot(c, gx, gy, on ? 0.022 : 0.045, "#120806", on ? 0.09 : 0.045); dot(c, gx - 0.045 * s, gy - 0.05, 0.02, "rgba(255,255,255,0.9)"); }
    c.restore();
    // its lids are drawn heavier, watchful
    if (w) { c.strokeStyle = OUT; c.lineWidth = lw * 1.3; c.beginPath(); c.moveTo(-0.29, 0); c.quadraticCurveTo(0, -0.27 * op, 0.3, 0); c.stroke(); }
  });
}

/** The jackal of the corridor: long, black, edged with gold, and it does not hurry. */
export function walker(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  if (art.alien >= 0.78) { automaton(c, e, x, y, T, L); return; }
  const sl = L.slide ?? 0, lw = line(T), s = e.dir === 2 || e.dir === 3 || e.dir === 4 ? -1 : 1, t = L.t, m = L.moving ?? 0, st = sl > 0 ? 0.55 : Math.sin(m * TAU), up = VY[e.dir] * 0.03, ear = sl > 0 ? 0.25 : Math.max(0, Math.sin(t * 0.9 + e.id)) ** 14 * 0.25; shadow(c, x, y, T, 0.38, 0.4); glow(c, x + VX[e.dir] * T * 0.3, y - T * 0.16 + VY[e.dir] * T * 0.12, T * 0.4, [255, 70, 50], 0.22 + 0.06 * Math.sin(t * 3));
  unit(c, x, y, T, s, () => {
    if (sl > 0) { c.translate(0, 0.36); c.rotate(-0.1 * sl); c.translate(0, -0.36); }
    const gold = "#edc264", leg = (hx: number, fx: number, dk: boolean) => { c.strokeStyle = gold; c.lineWidth = 0.062 + lw * 0.7; c.beginPath(); c.moveTo(hx, 0.05); c.quadraticCurveTo(hx + (hx < 0 ? -0.045 : 0.015), 0.17, fx, 0.36); c.stroke(); c.strokeStyle = dk ? "#0c0911" : "#1b1626"; c.lineWidth = 0.062; c.stroke(); dot(c, fx + 0.018, 0.362, 0.038, "#1b1626", 0.022); };
    leg(-0.2, -0.17 - st * 0.09, true); leg(0.15, 0.18 + st * 0.09, true);
    c.strokeStyle = gold; c.lineWidth = 0.055 + lw * 0.7; const tl = Math.sin(t * 1.3 + e.id) * 0.03, tail = new Path2D(`M-.25 0Q-.4 ${0.02 + tl} -.4 ${0.24 + tl}`); c.stroke(tail); c.strokeStyle = "#151020"; c.lineWidth = 0.055; c.stroke(tail);
    const body = D("M-.29 -.04C-.24 -.11 -.06 -.09 .06 -.12C.1 -.17 .12 -.24 .15 -.3L.24 -.29C.28 -.2 .27 -.06 .22 .06C.16 .13 .05 .09 -.08 .09C-.18 .1 -.27 .12 -.3 .06Z"); shape(c, body, grad(c, -s * 0.2, -0.2, s * 0.2, 0.12, "#3b3350", "#1b1626", "#0c0911"), lw * 0.6, gold);
    leg(-0.24, -0.25 + st * 0.09, false); leg(0.2, 0.2 - st * 0.09, false);
    c.save(); c.translate(0.19, -0.29 + up); c.rotate(up * 3 + Math.sin(t * 0.7) * 0.03);
    shape(c, new Path2D(`M-.07 -.02L${-0.075 - ear * 0.1} -.23L.005 -.09L${0.05 + ear * 0.12} -.22L.075 -.06L.23 .012Q.24 .045 .2 .055L.07 .075Q-.05 .08 -.07 -.02Z`), grad(c, -0.05, -0.15, 0.1, 0.08, "#3b3350", "#151020"), lw * 0.6, gold); dot(c, 0.07, -0.012, 0.02, "#ff5a3a", 0.013); glow(c, 0.07, -0.012, 0.07, [255, 80, 50], 0.8); c.restore();
    c.strokeStyle = "#2f9c98"; c.lineWidth = 0.032; c.stroke(D("M.105 -.17Q.19 -.13 .27 -.175")); c.strokeStyle = gold; c.lineWidth = lw * 0.5; c.stroke(D("M.1 -.145Q.19 -.105 .272 -.15"));
  });
}

/** Which small marks to hang on a thing for the qualities a sentence has given it. */
export const givenSigns = (e: Ent): Sign[] => SIGNS.filter((s) => e.given & Q[s] && e.props & Q[s]);
