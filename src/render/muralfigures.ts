// The large people and scenes of the map's walls that are drawn for one place each (mural.ts sets them there): every
// one in a pose of its own, on a body whose joints are given one by one.
import { TEAL, mixHex, rgba } from "./theme";
import { D, G, TAU, curLW, dot, fill, frame, glow, sm, spare, tube } from "./muralkit";
import { HEAD, Head, head } from "./muralpeople";

type P2 = [number, number];
/** A line of colour with the painter's line round it. */
function band(g: G, d: string, wid: number, col: string) {
  const c = g.c; c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = g.P.line; c.lineWidth = wid + curLW(g) * 2; c.stroke(D(d));
  c.strokeStyle = col; c.lineWidth = wid; c.stroke(D(d));
}
function thin(g: G, d: string, k = 1, col?: string) { const c = g.c; c.lineCap = "round"; c.strokeStyle = col ?? rgba(g.P.line, 0.7); c.lineWidth = curLW(g) * k; c.stroke(D(d)); }
function circ(g: G, x: number, y: number, r: number, col: string, k = 1) { const p = new Path2D(); p.arc(x, y, r, 0, TAU); fill(g, p, col, k); }
function within(g: G, d: string, f: () => void) { const c = g.c; c.save(); c.clip(D(d)); f(); c.restore(); c.strokeStyle = g.P.line; c.lineWidth = curLW(g); c.stroke(D(d)); }
function put(g: G, x: number, y: number, a: number, f: () => void, k = 1) { const c = g.c; c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); f(); c.restore(); }
const bar = (g: G, x: number, y: number, w: number, h: number, col: string) => { g.c.fillStyle = col; g.c.fillRect(x, y, w, h); };
function star(g: G, x: number, y: number, r: number, col: string, k = 0.6) { const p = new Path2D(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.4 : r, a = (i / 10) * TAU - Math.PI / 2; p.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } p.closePath(); fill(g, p, col, k); }
function lit(g: G, x: number, y: number, r: number, a = 1) { dot(g.c, x, y, r, mixHex(TEAL, "#ffffff", 0.35)); glow(g, x, y, r * 4, a); }
function shine(g: G, d: string, a: number) { if (!g.gl) return; const q = g.gl; q.setTransform(g.c.getTransform()); q.fillStyle = rgba(TEAL, a); q.fill(D(d)); }
function crystal(g: G, x: number, y: number, h: number, wd: number, a = 0) {
  put(g, x, y, a, () => { const p = `M${-wd / 2} 0L${-wd / 2} ${-h * 0.74}L${wd * 0.05} ${-h}L${wd / 2} ${-h * 0.7}L${wd / 2} 0Z`, b = mixHex(g.P.white, TEAL, 0.4); fill(g, p, b); g.c.fillStyle = mixHex(b, "#1c5a66", 0.45); g.c.fill(D(`M${wd * 0.05} ${-h * 0.66}L${wd / 2} ${-h * 0.7}L${wd / 2} 0L${wd * 0.05} 0Z`)); thin(g, `M${wd * 0.05} 0L${wd * 0.05} ${-h}M${-wd / 2} ${-h * 0.74}L${wd * 0.05} ${-h * 0.66}L${wd / 2} ${-h * 0.7}`, 0.8); shine(g, p, 0.35); });
}

/** A leg from the hip: the knee, the ankle, how the foot is turned (radians) and whether it is there at all. A leg may
 *  have one more joint than a man's. */
interface Leg { to: P2[]; foot?: number | null }
interface Fig {
  hip: P2; neck: P2;
  /** how the head is turned from upright, and its make */
  tilt?: number; head?: Head | "none"; female?: boolean; skin?: string; w?: number;
  front: Leg; back: Leg;
  /** elbow, then hand (or more joints) */
  armF?: P2[]; armB?: P2[];
  wear?: "kilt" | "long" | "sheath" | "none"; cloth?: string; trim?: string; collar?: boolean;
  /** drawn in the head's own frame, its origin at the top of the neck */
  hat?: () => void;
  /** what is held behind the body, over the legs, and before everything */
  behind?: () => void; mid?: () => void; before?: () => void;
  /** how wide the shoulders are shown: 1 square to us */
  sh?: number;
}
/** A person whose every joint is given, standing at (x, gy), `S` tall if they stood up, facing `dir`. */
function fig(g: G, x: number, gy: number, S: number, dir: number, o: Fig) {
  const w = o.w ?? g.w, P = g.P, long = sm(0.05, 0.6, w), eyes = w < 0.32 ? 1 : 1 + Math.round(sm(0.3, 1, w) * 3), blank = w > 0.88;
  const female = !!o.female, skin = o.skin ?? (female ? P.skinF : P.skin), th = 0.05 * (1 - 0.2 * long), ar = 0.042 * (1 - 0.3 * long), sh = o.sh ?? 1;
  frame(g, x, gy, S, dir, () => {
    const c = g.c, [hx, hy] = o.hip, [nx, ny] = o.neck, a = Math.atan2(nx - hx, hy - ny), L = Math.hypot(nx - hx, ny - hy), ca = Math.cos(a), sa = Math.sin(a);
    const on = (u: number, v: number): P2 => [nx + u * ca - v * sa, ny + u * sa + v * ca];
    const limb = (from: P2, to: P2[], wid: number) => {
      tube(g, [from, ...to], wid, skin); const [ex, ey] = to[to.length - 1]; dot(c, ex, ey, wid * 0.62, skin);
      if (w > 0.45) { for (let i = 0; i < to.length - 1; i++) dot(c, to[i][0], to[i][1], wid * 0.28, P.line); }
    };
    const leg = (l: Leg, off: number) => {
      const [ax, ay] = l.to[l.to.length - 1]; tube(g, [[hx + off, hy], ...l.to], th, skin);
      if (l.foot !== null) put(g, ax, ay, l.foot ?? 0, () => fill(g, "M-.03 .035L-.028 -.005L.02 -.007L.105 .031L.1 .035Z", skin, 0.8));
      if (w > 0.6) for (let i = 0; i < l.to.length - 1; i++) dot(c, l.to[i][0], l.to[i][1], th * 0.28, P.line);
    };
    if (o.armB) limb(on(-0.085 * sh, 0.025), o.armB, ar);
    o.behind?.();
    leg(o.back, -0.02); leg(o.front, 0.03);
    // what they wear below the waist, hung from the hips over the thighs
    const cloth = o.cloth ?? P.white, wear = o.wear ?? (female ? "sheath" : "kilt"), lerp = (p: P2, q: P2, t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    if (wear !== "none") {
      const pick = (l: Leg, off: number, out: number): P2 => { const k = l.to[0], e = l.to[l.to.length - 1], q = wear === "kilt" ? lerp([hx + off, hy], k, 0.78) : lerp(k, e, wear === "sheath" ? 0.92 : 0.62); return [q[0] + out, q[1]]; };
      const f = pick(o.front, 0.03, 0.05), b = pick(o.back, -0.02, -0.045), kf = o.front.to[0], kb = o.back.to[0], W = (u: number, v: number): P2 => [hx + u * ca - v * sa, hy + u * sa + v * ca];
      const [p0, p1] = [W(-0.075, -0.07), W(0.065, -0.07)], m = (p: P2) => `${p[0].toFixed(3)} ${p[1].toFixed(3)}`;
      const d = wear === "kilt" ? `M${m(p0)}L${m(p1)}L${m(f)}L${m(b)}Z` : `M${m(p0)}L${m(p1)}Q${m([kf[0] + 0.05, kf[1]])} ${m(f)}L${m(b)}Q${m([kb[0] - 0.05, kb[1]])} ${m(p0)}Z`;
      fill(g, d, cloth);
      within(g, d, () => { const n = wear === "kilt" ? 4 : 5; for (let i = 1; i < n; i++) { const t = i / n, q = lerp(p0, p1, t), r = lerp(b, f, t); thin(g, `M${m(q)}L${m(r)}`, 0.7, rgba(P.line, 0.35)); } if (wear === "kilt") { c.fillStyle = o.trim ?? mixHex(P.white, P.ochre, 0.4); const q = lerp(b, f, 0.68); c.fill(D(`M${m(lerp(p0, p1, 0.7))}L${m(p1)}L${m(f)}L${m(q)}Z`)); } });
      const s0 = W(-0.078, -0.085), s1 = W(0.068, -0.085); band(g, `M${m(s0)}L${m(s1)}`, 0.018, o.trim ?? P.red);
    }
    o.mid?.();
    // the torso, shoulders to us
    c.save(); c.translate(nx, ny); c.rotate(a);
    const q = 0.115 * sh;
    fill(g, `M${-q} 0L${q} 0L${q * 0.83} .05Q${q} .1 ${q * 0.61} .13L.045 ${(L - 0.07).toFixed(3)}L-.055 ${(L - 0.07).toFixed(3)}L${-q * 0.61} .12Z`, skin);
    // a gown covers a woman from the shoulders down
    if (female) fill(g, `M${-q * 0.86} .004L${q * 0.86} .004L${q * 0.82} .055Q${q * 1.08} .115 ${q * 0.66} .165L.05 ${(L - 0.06).toFixed(3)}L-.06 ${(L - 0.06).toFixed(3)}L${-q * 0.64} .12Z`, cloth, 0.9);
    if (w > 0.55) for (let i = 0; i < 4; i++) thin(g, `M-.055 ${0.07 + i * 0.035}Q0 ${0.088 + i * 0.035} .055 ${0.07 + i * 0.035}`, 0.8);
    if (o.collar !== false) for (const [r, col, wd] of [[0.105, P.blue, 0.03], [0.09, P.gold, 0.01], [0.072, P.red, 0.012]] as const) { c.strokeStyle = col; c.lineWidth = wd; c.lineCap = "butt"; c.stroke(D(`M${-r * sh} .008Q0 ${r} ${r * sh} .008`)); }
    c.restore();
    // neck and head
    const nl = 0.035 + 0.09 * long, tl = o.tilt ?? 0, tx = nx + Math.sin((a + tl) / 2) * nl, ty = ny - Math.cos((a + tl) / 2) * nl;
    band(g, `M${nx.toFixed(3)} ${(ny + 0.012).toFixed(3)}L${tx.toFixed(3)} ${ty.toFixed(3)}`, 0.05, skin);
    if (w > 0.5) for (let i = 1; i < 6; i++) { const t = i / 6; thin(g, `M${(nx + (tx - nx) * t - 0.022).toFixed(3)} ${(ny + (ty - ny) * t).toFixed(3)}l.044 0`, 0.7); }
    c.save(); c.translate(tx, ty); c.rotate(tl); c.scale(HEAD, HEAD); spare(g, 0.03, -0.07, 0.07); if (o.head !== "none") head(g, o.head ?? "wig", 0, skin, long, eyes, blank, female, w); o.hat?.(); c.restore();
    if (o.armF) limb(on(0.085 * sh, 0.025), o.armF, ar);
    o.before?.();
  });
}
type Scene = (g: G, x: number, gy: number, S: number, d: number) => void;

// ================================================================================================ floor 1
/** A date palm, its trunk in rings, the fruit hanging under the crown. */
export const palm: Scene = (g, x, gy, S, d) => frame(g, x, gy, S, d, () => {
  const P = g.P;
  fill(g, "M-.05 0Q-.03 -.4 .0 -.68L.045 -.68Q.03 -.4 .045 0Z", mixHex(P.ochre, P.black, 0.25)); for (let i = 0; i < 17; i++) thin(g, `M${-0.045 + i * 0.0028} ${-0.03 - i * 0.038}L${-0.0 + i * 0.001} ${-0.015 - i * 0.038}L${0.042 - i * 0.0004} ${-0.035 - i * 0.038}`, 1.1);
  for (const [a, L] of [[-3.35, 0.24], [-2.85, 0.27], [-2.4, 0.27], [-1.95, 0.25], [-1.5, 0.25], [-1.05, 0.26], [-0.6, 0.27], [-0.15, 0.27], [0.3, 0.22]]) put(g, 0.022, -0.7, a, () => { const s = a < -1.57 ? -1 : 1; fill(g, `M0 -.012Q${L * 0.5} ${-0.05} ${L} ${s * 0.05}Q${L * 0.5} ${0.015} 0 .012Z`, P.green, 0.8); for (let i = 1; i < 7; i++) thin(g, `M${(i / 7) * L} ${-0.01 + 0.03 * (i / 7) * (i / 7) * s}l.03 ${s * 0.035}`, 1, mixHex(P.green, P.black, 0.4)); });
  for (const s of [-1, 1]) { band(g, `M.022 -.68Q${0.022 + s * 0.06} -.68 ${0.022 + s * 0.07} -.62`, 0.01, P.ochre); for (const [u, v] of [[0, 0], [-0.02, 0.02], [0.02, 0.02], [-0.01, 0.045], [0.012, 0.045], [0, 0.07]]) dot(g.c, 0.022 + s * 0.07 + u, -0.61 + v, 0.014, u > 0 ? P.red : mixHex(P.red, P.black, 0.35)); }
  for (const [u, h] of [[-0.12, 0.09], [0.13, 0.12], [0.17, 0.07]]) band(g, `M${u} 0Q${u + 0.01} ${-h * 0.6} ${u + 0.03} ${-h}`, 0.008, P.green);
});
/** A brickmaker under his yoke, a sling of bricks at either end, looking round at the weight of it. */
export const yoke: Scene = (g, x, gy, S, d) => fig(g, x, gy, S * 0.97, d, {
  hip: [-0.02, -0.4], neck: [0.03, -0.69], tilt: 0.12, head: "bald", cloth: mixHex(g.P.white, g.P.ochre, 0.3), trim: g.P.red, collar: false,
  front: { to: [[0.1, -0.24], [0.06, -0.035]] }, back: { to: [[-0.06, -0.2], [-0.15, -0.045]], foot: 0.25 },
  armF: [[0.17, -0.6], [0.18, -0.745]], armB: [[-0.13, -0.6], [-0.13, -0.735]],
  before: () => {
    const P = g.P; band(g, "M-.24 -.7Q.02 -.77 .27 -.72", 0.026, P.ochre); dot(g.c, 0.18, -0.745, 0.026, P.skin); dot(g.c, -0.13, -0.738, 0.026, P.skin);
    for (const [u, y0] of [[-0.215, -0.7], [0.25, -0.72]]) { thin(g, `M${u} ${y0}L${u - 0.055} ${y0 + 0.3}M${u} ${y0}L${u + 0.055} ${y0 + 0.3}`, 1.5); for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) fill(g, `M${u - 0.055 + k * 0.056} ${y0 + 0.3 + r * 0.045}h.052v.04h-.052Z`, (r + k) % 2 ? mixHex(P.ochre, P.black, 0.3) : mixHex(P.ochre, P.red, 0.25), 0.8); fill(g, `M${u - 0.075} ${y0 + 0.435}h.15v.016h-.15Z`, P.ochre, 0.8); }
  },
});

// ================================================================================================ floor 2
/** A place has come free in the procession: a lion sits in it, very composed, with the man who brought the bread in its
 *  mouth as far as the kilt, and his tray at its feet. */
export const lionLunch: Scene = (g, x, gy, S, d) => frame(g, x - d * S * 0.2, gy, S, d, () => {
  const P = g.P, c = g.c, fur = P.yellow, mane = mixHex(P.ochre, P.red, 0.35), dark = mixHex(mane, P.black, 0.3);
  band(g, "M-.2 -.05Q-.33 -.03 -.31 -.2Q-.29 -.3 -.34 -.36", 0.028, fur); fill(g, "M-.36 -.33Q-.4 -.42 -.34 -.46Q-.29 -.41 -.315 -.33Z", mane);
  fill(g, "M-.02 -.72Q-.16 -.55 -.2 -.36Q-.3 -.22 -.25 -.05Q-.24 0 -.17 0L.06 0Q.09 -.03 .03 -.045L-.02 -.05Q.02 -.14 .06 -.2L.08 -.045Q.07 0 .11 0L.24 0Q.26 -.035 .2 -.045L.17 -.05Q.2 -.25 .19 -.45L.18 -.65Z", fur);
  thin(g, "M-.02 -.05Q-.16 -.05 -.17 -.18Q-.15 -.3 -.03 -.28M.06 -.2Q.1 -.3 .08 -.4M.02 -.012l0 -.025M.045 -.012l0 -.025M.19 -.012l0 -.025M.215 -.012l0 -.025", 1.2);
  // the man: what there is of him to see
  tube(g, [[0.36, -0.6], [0.56, -0.66], [0.6, -0.43]], 0.05, P.skin); put(g, 0.6, -0.43, 0.25, () => fill(g, "M-.03 .035L-.028 -.005L.02 -.007L.105 .031L.1 .035Z", P.skin, 0.8)); band(g, "M.585 -.388L.695 -.362", 0.012, P.white);
  tube(g, [[0.36, -0.57], [0.52, -0.52], [0.46, -0.3]], 0.05, P.skin); put(g, 0.46, -0.3, 0.45, () => fill(g, "M-.03 .035L-.028 -.005L.02 -.007L.105 .031L.1 .035Z", P.skin, 0.8)); band(g, "M.435 -.262L.54 -.212", 0.012, P.white);
  fill(g, "M.3 -.65L.46 -.69L.45 -.5L.3 -.53Z", P.white); thin(g, "M.33 -.6L.455 -.62M.33 -.57L.452 -.56", 0.8);
  // the mane in locks, and the face: nothing has happened
  let m = ""; for (let i = 0; i <= 22; i++) { const a = (i / 22) * TAU, r = i % 2 ? 0.2 : 0.235; m += `${i ? "L" : "M"}${(0.08 + Math.cos(a) * r).toFixed(3)} ${(-0.7 + Math.sin(a) * r * 1.08).toFixed(3)}`; } fill(g, m + "Z", mane);
  for (let i = 0; i < 11; i++) { const a = 0.9 + (i / 10) * 4.5; thin(g, `M${(0.08 + Math.cos(a) * 0.13).toFixed(3)} ${(-0.7 + Math.sin(a) * 0.14).toFixed(3)}L${(0.08 + Math.cos(a) * 0.19).toFixed(3)} ${(-0.7 + Math.sin(a) * 0.205).toFixed(3)}`, 1.3, dark); }
  circ(g, 0.045, -0.85, 0.042, fur); circ(g, 0.045, -0.85, 0.02, dark, 0);
  fill(g, "M.03 -.76Q.08 -.85 .17 -.81L.31 -.755Q.36 -.745 .355 -.7L.34 -.655L.21 -.64Q.2 -.59 .24 -.545L.335 -.525Q.33 -.48 .27 -.475Q.13 -.47 .07 -.56Q.01 -.66 .03 -.76Z", fur);
  fill(g, "M.315 -.757Q.365 -.75 .357 -.71Q.33 -.71 .315 -.757Z", P.black, 0.5); thin(g, "M.34 -.655L.21 -.64Q.2 -.59 .24 -.545L.335 -.525", 1.4);
  band(g, "M.165 -.752Q.2 -.775 .235 -.745", 0.009, P.black); dot(c, 0.205, -0.744, 0.011, P.black); band(g, "M.165 -.748L.12 -.735", 0.007, P.black); for (const [u, v] of [[0.27, -0.69], [0.29, -0.675], [0.25, -0.675]]) dot(c, u, v, 0.006, P.black);
  // the tray, let go of
  put(g, 0.42, -0.035, 0.12, () => fill(g, "M-.1 0L.1 0L.08 .028L-.08 .028Z", P.ochre, 0.8)); for (const [u, v, a, col] of [[0.38, -0.05, 0.1, P.yellow], [0.57, -0.0, 0.0, P.ochre], [0.67, -0.0, 0.5, P.yellow]] as const) put(g, u, v, a, () => fill(g, "M-.042 0Q-.03 -.07 .0 -.07Q.03 -.07 .042 0Z", col, 0.8)); circ(g, 0.31, -0.022, 0.022, P.red, 0.8);
  spare(g, 0.26, -0.68, 0.22);
});
/** The lady of the house, in red with a gold vulture cap, leaning over her husband's shoulder from behind his chair. */
export const lady: Scene = (g, x, gy, S, d) => fig(g, x, gy, S * 0.97, d, {
  hip: [-0.09, -0.42], neck: [0.02, -0.68], tilt: 0.1, female: true, wear: "long", cloth: g.P.red, trim: g.P.gold,
  front: { to: [[0.0, -0.22], [0.03, -0.035]] }, back: { to: [[-0.1, -0.21], [-0.17, -0.04]], foot: 0.2 },
  armF: [[0.13, -0.58], [0.25, -0.63]], armB: [[-0.19, -0.6], [-0.13, -0.47]],
  hat: () => { const P = g.P; fill(g, "M-.075 .0Q-.1 -.1 -.04 -.15Q.02 -.175 .055 -.115L.07 -.1L.045 -.1Q.0 -.11 -.025 -.07L-.035 .0Z", P.gold); thin(g, "M-.07 -.02L-.035 -.03M-.075 -.05L-.03 -.06M-.065 -.09L-.02 -.085", 1.2); fill(g, "M-.035 -.15L-.05 -.21L.03 -.21L.015 -.155Z", P.blue, 0.8); },
});
/** The fan-bearer, turning on his heel to swing the long fan over his master. */
export const fanBearer: Scene = (g, x, gy, S, d) => fig(g, x, gy, S * 0.96, d, {
  hip: [-0.03, -0.42], neck: [-0.05, -0.71], tilt: -0.08, head: "bald", cloth: mixHex(g.P.white, g.P.yellow, 0.4), trim: g.P.blue, wear: "long",
  front: { to: [[0.05, -0.22], [0.1, -0.035]] }, back: { to: [[-0.05, -0.21], [-0.1, -0.035]] },
  armF: [[0.13, -0.62], [0.17, -0.71]], armB: [[-0.02, -0.52], [0.07, -0.47]],
  before: () => {
    const P = g.P; band(g, "M.03 -.33L.245 -.93", 0.018, P.ochre); dot(g.c, 0.17, -0.715, 0.027, P.skin); dot(g.c, 0.078, -0.465, 0.026, P.skin);
    put(g, 0.24, -0.915, 0.34, () => { for (let i = -3; i <= 3; i++) put(g, 0, 0, i * 0.33, () => { fill(g, "M-.012 -.02L-.026 -.12Q0 -.17 .026 -.12L.012 -.02Z", i % 2 ? P.blue : P.white, 0.8); thin(g, "M0 -.03L0 -.13", 0.8); }); fill(g, "M-.05 -.0Q0 -.055 .05 -.0L.02 .03L-.02 .03Z", P.gold); }, 0.72);
  },
});
/** A priest in a leopard's skin pours water over an altar from a tall ewer held high. */
export const libation: Scene = (g, x, gy, S, d) => {
  fig(g, x - d * S * 0.08, gy, S * 0.95, d, {
    hip: [-0.04, -0.42], neck: [-0.01, -0.71], tilt: 0.14, head: "bald", wear: "long",
    front: { to: [[0.04, -0.22], [0.05, -0.035]] }, back: { to: [[-0.05, -0.2], [-0.12, -0.035]] },
    armB: [[-0.02, -0.6], [0.11, -0.57]], armF: [[0.17, -0.72], [0.19, -0.855]],
    mid: () => { const P = g.P, p = "M-.12 -.66L.03 -.52L.05 -.3L-.0 -.26L-.03 -.32L-.12 -.24L-.14 -.3Q-.12 -.45 -.12 -.66Z"; fill(g, p, P.yellow); band(g, "M-.12 -.27Q-.19 -.2 -.15 -.1", 0.02, P.yellow); },
    before: () => {
      const P = g.P, p = "M-.1 -.7L-.02 -.71L.07 -.5L.03 -.47L-.09 -.52Z"; fill(g, p, P.yellow); within(g, p, () => { for (const [u, v] of [[-0.06, -0.67], [-0.02, -0.63], [-0.06, -0.58], [0.0, -0.56], [0.03, -0.51], [-0.03, -0.53]]) circ(g, u, v, 0.012, mixHex(P.red, P.black, 0.4), 0); });
      for (const [u, v] of [[-0.07, -0.44], [-0.02, -0.4], [-0.08, -0.35], [-0.01, -0.33], [-0.1, -0.29], [0.02, -0.45]]) circ(g, u, v, 0.012, mixHex(P.red, P.black, 0.4), 0);
      put(g, 0.2, -0.885, 0.95, () => { fill(g, "M-.03 -.1L.03 -.1L.035 -.03Q.05 .03 .02 .07L-.02 .07Q-.05 .03 -.035 -.03Z", P.gold); fill(g, "M.03 -.08Q.08 -.12 .07 -.16L.055 -.16Q.055 -.12 .03 -.105Z", P.gold, 0.8); });
      band(g, "M.33 -.885Q.35 -.8 .33 -.42", 0.014, P.blue); thin(g, "M.33 -.42L.29 -.38M.33 -.42L.37 -.38", 2.4, P.blue);
    },
  });
  frame(g, x + d * S * 0.225, gy, S * 0.95, d, () => { const P = g.P; fill(g, "M-.06 0L-.04 -.24L.04 -.24L.06 0Z", P.white); for (let i = 0; i < 3; i++) bar(g, -0.03 + i * 0.022, -0.21, 0.012, 0.18, [P.red, P.blue, P.green][i]); fill(g, "M-.09 -.24L.09 -.24L.09 -.28L-.09 -.28Z", P.white); fill(g, "M-.07 -.28Q-.06 -.35 -.01 -.35Q.03 -.35 .04 -.28Z", P.gold, 0.8); fill(g, "M.0 -.28Q.04 -.33 .08 -.28Z", P.green, 0.8); });
};

// ================================================================================================ floor 3
/** Horus in the double crown drives his spear down into the serpent. */
export const horusSpear: Scene = (g, x, gy, S, d) => {
  const P = g.P;
  frame(g, x, gy, S * 0.86, d, () => { band(g, "M.38 -.02Q.3 -.1 .24 -.03Q.16 .02 .1 -.04Q.02 -.09 -.04 -.03Q-.1 .0 -.16 -.03", 0.05, P.green); for (let i = 0; i < 7; i++) thin(g, `M${0.32 - i * 0.07} -.07l.012 .05`, 2, P.yellow); fill(g, "M.34 -.03Q.34 -.1 .42 -.09L.47 -.05L.42 -.03L.46 .0Q.38 .02 .34 -.03Z", P.green); dot(g.c, 0.4, -0.065, 0.01, P.red); });
  fig(g, x - d * S * 0.05, gy - S * 0.03, S * 0.82, d, {
    hip: [-0.07, -0.4], neck: [0.01, -0.67], tilt: 0.1, head: "none", cloth: P.gold, trim: P.blue,
    front: { to: [[0.13, -0.26], [0.12, -0.075]], foot: 0 }, back: { to: [[-0.14, -0.21], [-0.27, -0.03]], foot: 0.1 },
    armB: [[-0.18, -0.74], [-0.17, -0.89]], armF: [[0.13, -0.55], [0.19, -0.43]],
    behind: () => band(g, "M-.13 -.44Q-.24 -.36 -.2 -.12", 0.014, P.ochre),
    hat: () => {
      fill(g, "M-.075 .035Q-.1 -.03 -.075 -.09Q-.03 -.15 .035 -.13Q.075 -.115 .08 -.08L.105 -.05L.07 -.045L.05 -.02Q.03 .0 .035 .035Z", mixHex(P.blue, P.green, 0.35)); fill(g, "M.0 -.085Q.04 -.095 .068 -.06Q.045 -.02 .02 -.02Z", P.white, 0.5); fill(g, "M.078 -.082L.107 -.05L.072 -.046Z", P.yellow, 0.5); dot(g.c, 0.045, -0.08, 0.011, P.black); band(g, "M.04 -.065L.03 -.03", 0.01, P.black);
      fill(g, "M-.03 -.12Q-.055 -.24 -.02 -.29Q.02 -.24 .025 -.13Z", P.white); fill(g, "M-.065 -.1L-.075 -.22L-.045 -.215L-.03 -.135Q.03 -.16 .065 -.115L.06 -.095Q0 -.13 -.065 -.1Z", P.red); thin(g, "M-.03 -.14Q.03 -.19 .055 -.17", 2, P.gold);
    },
    before: () => { band(g, "M-.27 -1.02L.33 -.02", 0.016, P.ochre); fill(g, "M.3 -.09L.36 .04L.25 -.05Z", P.gold); dot(g.c, -0.17, -0.87, 0.028, P.skin); dot(g.c, 0.12, -0.38, 0.0, P.skin); for (const [u, v] of [[0.1, -0.405]]) dot(g.c, u, v, 0.027, P.skin); tube(g, [[0.13, -0.55], [0.1, -0.405]], 0.036, P.skin); },
  });
};
/** A tall lamp of bronze, a papyrus column with three wicks. */
export const lampstand: Scene = (g, x, gy, S, d) => frame(g, x, gy, S, d, () => {
  const P = g.P, br = mixHex(P.gold, P.red, 0.2);
  fill(g, "M-.1 0L.1 0L.05 -.05L-.05 -.05Z", br); fill(g, "M-.022 -.05L-.016 -.6L.016 -.6L.022 -.05Z", br); for (const y of [-0.12, -0.34, -0.56]) fill(g, `M-.035 ${y}h.07v-.022h-.07Z`, P.blue, 0.8);
  fill(g, "M-.02 -.6Q-.1 -.65 -.12 -.73L.12 -.73Q.1 -.65 .02 -.6Z", P.green); thin(g, "M-.01 -.61L-.06 -.72M0 -.61L0 -.72M.01 -.61L.06 -.72", 1); fill(g, "M-.16 -.73L.16 -.73Q.14 -.79 .0 -.79Q-.14 -.79 -.16 -.73Z", br);
  for (const [u, h] of [[-0.11, 0.09], [0, 0.13], [0.11, 0.09]]) { fill(g, `M${u - 0.028} -.78Q${u - 0.035} ${-0.8 - h * 0.4} ${u} ${-0.79 - h}Q${u + 0.035} ${-0.8 - h * 0.4} ${u + 0.028} -.78Z`, P.red, 0.8); fill(g, `M${u - 0.012} -.78Q${u - 0.014} ${-0.8 - h * 0.2} ${u} ${-0.79 - h * 0.55}Q${u + 0.014} ${-0.8 - h * 0.2} ${u + 0.012} -.78Z`, P.yellow, 0); }
});
/** A lady on a low stool paints her eye, and it is not her own face that looks back at her out of the bronze. */
export const kohl: Scene = (g, x, gy, S, d) => fig(g, x - d * S * 0.05, gy, S * 0.98, d, {
  hip: [-0.07, -0.25], neck: [-0.05, -0.55], tilt: 0.06, female: true, wear: "sheath",
  front: { to: [[0.13, -0.28], [0.11, -0.035]] }, back: { to: [[0.1, -0.27], [0.03, -0.035]] },
  armB: [[0.1, -0.44], [0.235, -0.52]], armF: [[0.15, -0.5], [0.085, -0.655]],
  behind: () => { const P = g.P; for (const u of [-0.15, 0.03]) fill(g, `M${u - 0.02} -.19L${u + 0.02} -.19L${u + 0.012} -.04L${u + 0.03} 0L${u - 0.03} 0Z`, P.ochre, 0.8); fill(g, "M-.19 -.22L.07 -.22L.07 -.185L-.19 -.185Z", P.ochre); fill(g, "M-.18 -.255L.06 -.255L.06 -.22L-.18 -.22Z", P.red, 0.8); },
  hat: () => { const P = g.P; fill(g, "M-.05 -.15Q-.045 -.2 .0 -.21Q.045 -.2 .045 -.145Z", mixHex(P.white, P.yellow, 0.3), 0.8); },
  before: () => {
    const P = g.P; band(g, "M.235 -.45L.235 -.56", 0.02, P.green); const m = "M.165 -.65A.07 .085 0 1 1 .305 -.65A.07 .085 0 1 1 .165 -.65Z"; fill(g, m, P.gold); fill(g, "M.185 -.59Q.175 -.65 .195 -.665L.19 -.72L.222 -.687L.248 -.687L.28 -.72L.275 -.665Q.295 -.65 .285 -.59Q.235 -.565 .185 -.59Z", P.black, 0.4); for (const u of [0.217, 0.253]) dot(g.c, u, -0.642, 0.0095, P.yellow); thin(g, "M.227 -.612L.235 -.606L.243 -.612M.2 -.6L.185 -.603M.27 -.6L.285 -.603", 1.2, P.gold); spare(g, 0.235, -0.65, 0.08); dot(g.c, 0.235, -0.52, 0.026, P.skinF);
    thin(g, "M.085 -.655L.07 -.7", 2.6, P.black);
    fill(g, "M.24 0L.38 0L.38 -.12L.24 -.12Z", P.white); bar(g, 0.255, -0.095, 0.11, 0.02, P.blue); bar(g, 0.255, -0.045, 0.11, 0.02, P.red); for (const [u, h, col] of [[0.265, 0.06, P.blue], [0.31, 0.08, P.white], [0.35, 0.05, P.green]] as const) fill(g, `M${u - 0.014} -.12Q${u - 0.022} ${-0.12 - h * 0.6} ${u - 0.007} ${-0.12 - h}L${u + 0.007} ${-0.12 - h}Q${u + 0.022} ${-0.12 - h * 0.6} ${u + 0.014} -.12Z`, col, 0.8);
  },
});
/** The second smith treads the bellows, a bag under each foot, hauling them up again by their cords. */
export const treadler: Scene = (g, x, gy, S, d) => fig(g, x, gy, S * 0.9, d, {
  hip: [-0.06, -0.46], neck: [0.06, -0.74], tilt: 0.2, head: "wig", cloth: mixHex(g.P.white, g.P.ochre, 0.4), trim: g.P.black, collar: false,
  front: { to: [[0.14, -0.38], [0.07, -0.2]] }, back: { to: [[-0.06, -0.26], [-0.12, -0.085]] },
  armF: [[0.2, -0.62], [0.16, -0.5]], armB: [[-0.08, -0.58], [-0.02, -0.46]],
  behind: () => { const P = g.P; fill(g, "M-.22 0Q-.26 -.05 -.15 -.055L-.03 -.05Q.03 -.03 .0 0Z", mixHex(P.red, P.black, 0.3)); fill(g, "M.0 0Q-.03 -.13 .06 -.165L.16 -.16Q.22 -.1 .2 0Z", mixHex(P.red, P.black, 0.3)); thin(g, "M.03 -.05L.18 -.05M.03 -.09L.18 -.09", 1); band(g, "M.2 -.02L.33 -.03", 0.016, P.ochre); thin(g, "M-.02 -.46L-.12 -.05M.16 -.5L.14 -.16", 2, P.ochre); },
});

// ================================================================================================ floor 4
/** Out in the marsh in a skiff of reeds: he leans on the pole, she kneels in the bow and draws a lotus out of the water
 *  by its stem. */
export function skiff(g: G, x: number, gy: number, S: number, d: number, W: number) {
  const P = g.P, c = g.c, k = W / S;
  frame(g, x, gy, S, d, () => {
    const h = k / 2; bar(g, -h, -0.1, k, 0.1, P.blue);
    c.strokeStyle = rgba(P.black, 0.7); c.lineWidth = curLW(g) * 1.2; c.lineJoin = "miter"; for (const y of [-0.075, -0.045, -0.015]) { c.beginPath(); for (let i = 0, u = -h; u <= h; u += 0.022, i++) c[i ? "lineTo" : "moveTo"](u, y + (i % 2 ? -0.006 : 0.006)); c.stroke(); }
    for (const [u, y, a] of [[-0.55, -0.045, 0], [0.18, -0.03, 0.15]]) put(g, u, y, a, () => { fill(g, "M-.055 0Q0 -.035 .055 0Q0 .035 -.055 0ZM-.05 0L-.085 -.022L-.085 .022Z", P.white, 0.8); dot(c, 0.03, -0.005, 0.006, P.black); });
    // the boat, two bundles bound together, bow and stern turned up
    fill(g, "M-.66 -.24Q-.6 -.23 -.56 -.17Q-.5 -.13 -.38 -.13L.16 -.13Q.3 -.13 .36 -.2Q.4 -.27 .47 -.28Q.44 -.23 .42 -.18Q.34 -.07 .18 -.065L-.4 -.065Q-.56 -.07 -.6 -.17Q-.62 -.22 -.66 -.24Z", P.green);
    thin(g, "M-.58 -.16Q-.5 -.1 -.38 -.1L.16 -.1Q.32 -.1 .4 -.2", 1.2, P.yellow); for (let i = 0; i < 9; i++) thin(g, `M${-0.44 + i * 0.082} -.13L${-0.445 + i * 0.082} -.066`, 2.2, P.ochre);
    // lotus on the water
    for (const [u, s] of [[0.56, 1], [0.7, 0.8], [-0.7, 0.7]]) { fill(g, `M${u - 0.08 * s} -.1Q${u} -.13 ${u + 0.08 * s} -.1Z`, mixHex(P.green, P.black, 0.25), 0.7); if (u > 0) for (let i = -2; i < 3; i++) put(g, u, -0.11, i * 0.5, () => fill(g, "M-.012 0Q-.022 -.04 0 -.07Q.022 -.04 .012 0Z", i % 2 ? P.white : P.blue, 0.7), s); }
  });
  // she leans out over the bow
  fig(g, x + d * S * 0.14, gy - S * 0.115, S * 0.78, d, {
    hip: [-0.06, -0.15], neck: [0.12, -0.38], tilt: 0.5, female: true, wear: "long", cloth: mixHex(P.white, P.yellow, 0.15), sh: 0.85,
    front: { to: [[0.15, -0.09], [-0.03, -0.035]], foot: null }, back: { to: [[0.06, -0.05], [-0.16, -0.035]], foot: 1.2 },
    armB: [[0.23, -0.29], [0.33, -0.2]], armF: [[0.28, -0.35], [0.37, -0.29]],
    before: () => { band(g, "M.33 -.02Q.36 -.12 .345 -.2Q.34 -.26 .37 -.3Q.4 -.38 .43 -.42", 0.012, P.green); for (let i = -2; i < 3; i++) put(g, 0.43, -0.42, 0.35 + i * 0.42, () => fill(g, "M-.014 0Q-.028 -.06 0 -.1Q.028 -.06 .014 0Z", i % 2 ? P.white : P.blue, 0.8)); dot(c, 0.372, -0.292, 0.026, P.skinF); band(g, "M-.16 -.12Q-.22 -.2 -.3 -.2M-.14 -.13Q-.2 -.24 -.27 -.27", 0.01, P.green); for (const [u, v] of [[-0.31, -0.2], [-0.28, -0.275]]) fill(g, `M${u + 0.02} ${v - 0.015}Q${u - 0.05} ${v - 0.04} ${u - 0.08} ${v}Q${u - 0.05} ${v + 0.03} ${u + 0.02} ${v + 0.015}Z`, P.blue, 0.7); },
  });
  // he leans his whole weight on the pole
  fig(g, x - d * S * 0.4, gy - S * 0.115, S * 0.86, d, {
    hip: [-0.09, -0.42], neck: [0.08, -0.65], tilt: 0.24, head: "wig", trim: P.green, collar: false,
    front: { to: [[0.09, -0.25], [0.06, -0.035]] }, back: { to: [[-0.12, -0.21], [-0.2, -0.04]], foot: 0.15 },
    armB: [[-0.02, -0.76], [-0.06, -0.88]], armF: [[0.09, -0.5], [-0.045, -0.51]],
    behind: () => { band(g, "M-.032 -.99L-.13 .1", 0.018, P.ochre); },
    before: () => { dot(c, -0.042, -0.885, 0.026, P.skin); dot(c, -0.075, -0.512, 0.026, P.skin); },
  });
  frame(g, x, gy, S, d, () => {
    // the thicket behind the bow, with a nest in it and a heron going up
    const h = k / 2; for (let i = 0; i < 7; i++) { const u = h - 0.05 - i * 0.048, y = -0.62 - 0.17 * Math.abs(Math.sin(i * 2.1 + 0.5)); band(g, `M${u} -.1Q${u - 0.01} ${y * 0.6} ${u - 0.02} ${y}`, 0.01, P.green); for (let j = -2; j < 3; j++) put(g, u - 0.02, y, j * 0.38, () => fill(g, "M-.004 0L-.014 -.075L.014 -.075L.004 0Z", j % 2 ? P.green : mixHex(P.green, P.yellow, 0.45), 0.6)); }
    fill(g, `M${h - 0.26} -.42Q${h - 0.18} -.34 ${h - 0.1} -.42Z`, P.ochre); for (const u of [0.22, 0.18, 0.145]) fill(g, `M${h - u - 0.018} -.415Q${h - u} -.47 ${h - u + 0.018} -.415Z`, P.white, 0.7);
    put(g, h - 0.42, -0.83, -0.28, () => { fill(g, "M-.04 .0Q-.06 -.13 -.2 -.12Q-.16 -.01 -.06 .03Z", P.blue); fill(g, "M-.13 .03L-.03 -.02L.06 -.01Q.1 -.03 .08 -.055Q.09 -.08 .12 -.07L.2 -.06L.12 -.05Q.12 .02 .04 .03Q-.04 .05 -.13 .03Z", P.white); thin(g, "M-.1 .035L-.24 .075M-.09 .042L-.23 .095", 2, P.red); fill(g, "M.03 .0Q.05 -.12 -.04 -.17Q-.07 -.06 -.02 .01Z", mixHex(P.blue, P.white, 0.3)); dot(c, 0.115, -0.063, 0.005, P.black); });
  });
}
/** The catch split and hung to dry on a line between a post and the wall. */
export const dryingFish: Scene = (g, x, gy, S, d) => frame(g, x, gy, S, d, () => {
  const P = g.P;
  band(g, "M-.15 0L-.13 -.86M.17 0L.15 -.84", 0.022, P.ochre); band(g, "M-.17 -.8Q.0 -.75 .19 -.8", 0.01, mixHex(P.white, P.ochre, 0.4)); fill(g, "M-.16 -.86L-.1 -.86L-.13 -.93Z", P.red); fill(g, "M.12 -.84L.18 -.84L.15 -.91Z", P.red);
  for (const [u, L, col, t] of [[-0.085, 0.3, P.grey, 0.04], [0.01, 0.38, mixHex(P.red, P.white, 0.4), -0.03], [0.095, 0.25, P.grey, 0.03]] as const) put(g, u, -0.77, t, () => { thin(g, "M0 -.0L0 .03", 2); fill(g, `M-.035 .02L.035 .02L.008 .06Q.05 ${0.06 + L * 0.35} .03 ${0.05 + L * 0.7}L0 ${0.05 + L}L-.03 ${0.05 + L * 0.7}Q-.05 ${0.06 + L * 0.35} -.008 .06Z`, col); thin(g, `M0 .08L0 ${0.03 + L * 0.8}`, 1); for (let i = 1; i < 6; i++) thin(g, `M-.02 ${0.07 + (i / 6) * L * 0.7}L0 ${0.055 + (i / 6) * L * 0.7}L.02 ${0.07 + (i / 6) * L * 0.7}`, 0.9); dot(g.c, 0.01, 0.03 + L * 0.86, 0.006, P.black); });
  fill(g, "M-.1 0L-.08 -.13L.1 -.13L.12 0Z", P.ochre); thin(g, "M-.095 -.04L.115 -.04M-.09 -.085L.105 -.085", 1.6, P.red);
});
/** An angler on the bank, asleep to all but his line; what is on the end of it is also a cat's (mural.ts). */
export const angler: Scene = (g, x, gy, S, d) => fig(g, x - d * S * 0.1, gy, S * 0.98, d, {
  hip: [-0.06, -0.09], neck: [0.0, -0.37], tilt: 0.28, head: "wig", collar: false, cloth: P0(g),
  front: { to: [[0.13, -0.27], [0.17, -0.035]] }, back: { to: [[0.05, -0.24], [0.06, -0.035]] },
  armB: [[0.09, -0.29], [0.19, -0.31]], armF: [[0.13, -0.27], [0.22, -0.33]],
  before: () => {
    const P = g.P; band(g, "M.15 -.3Q.26 -.48 .36 -.76", 0.012, P.ochre); thin(g, "M.36 -.76Q.34 -.62 .307 -.535", 1.3, P.white); dot(g.c, 0.225, -0.335, 0.026, P.skin);
    fill(g, "M-.19 0L-.2 -.1L-.09 -.1L-.1 0Z", P.ochre); thin(g, "M-.195 -.05L-.095 -.05", 1.6, P.red); fill(g, "M-.17 -.1L-.16 -.17L-.14 -.14L-.12 -.18L-.115 -.1Z", P.grey, 0.7);
  },
});
const P0 = (g: G) => mixHex(g.P.white, g.P.grey, 0.25);

// ================================================================================================ floor 5
/** The sun's barque on its night journey: the god in his shrine with the serpent over him, a star-goddess at the bow,
 *  and two jackals of the west on the rope, one bent double, one looking back to see that it comes. */
export function sunTow(g: G, x: number, gy: number, S: number, d: number, W: number) {
  const P = g.P, k = W / S, L = k * 0.56, bx = -k / 2 + L / 2;
  frame(g, x, gy, S, d, () => {
    const c = g.c; bar(g, -k / 2, -0.07, L + 0.05, 0.07, mixHex(P.blue, P.black, 0.3)); for (let i = 0; i < 9; i++) star(g, -k / 2 + 0.07 + i * 0.125, -0.035, 0.022, P.yellow, 0);
    const e = L / 2; fill(g, `M${bx - e} -.36Q${bx - e + 0.05} -.38 ${bx - e + 0.07} -.3Q${bx - e + 0.09} -.17 ${bx - e + 0.2} -.17L${bx + e - 0.2} -.17Q${bx + e - 0.08} -.17 ${bx + e - 0.06} -.32Q${bx + e - 0.05} -.4 ${bx + e} -.41Q${bx + e - 0.02} -.36 ${bx + e - 0.01} -.3Q${bx + e - 0.03} -.06 ${bx + e - 0.2} -.055L${bx - e + 0.2} -.055Q${bx - e + 0.02} -.06 ${bx - e + 0.01} -.28Z`, P.ochre);
    thin(g, `M${bx - e + 0.05} -.26Q${bx - e + 0.07} -.12 ${bx - e + 0.2} -.12L${bx + e - 0.2} -.12Q${bx + e - 0.06} -.12 ${bx + e - 0.035} -.28`, 3, P.blue); for (let i = 0; i < 8; i++) thin(g, `M${bx - e + 0.24 + i * 0.075} -.1l0 .035`, 2.4, P.red);
    band(g, `M${bx - e + 0.17} -.42L${bx - e + 0.02} .0`, 0.014, P.ochre); bar(g, bx - e + 0.13, -0.36, 0.016, 0.19, P.line);
    // the shrine, its roof a cornice; the serpent Mehen arched over it
    band(g, `M${bx - 0.23} -.17Q${bx - 0.27} -.5 ${bx - 0.2} -.74Q${bx - 0.12} -.87 ${bx + 0.06} -.85Q${bx + 0.2} -.83 ${bx + 0.21} -.72`, 0.03, P.green); fill(g, `M${bx + 0.18} -.73Q${bx + 0.18} -.66 ${bx + 0.22} -.62Q${bx + 0.27} -.66 ${bx + 0.235} -.73Z`, P.green); dot(c, bx + 0.222, -0.66, 0.007, P.red);
    fill(g, `M${bx - 0.17} -.17L${bx - 0.17} -.72L${bx + 0.15} -.72L${bx + 0.15} -.17L${bx + 0.13} -.17L${bx + 0.13} -.68L${bx - 0.15} -.68L${bx - 0.15} -.17Z`, P.gold, 0.8); fill(g, `M${bx - 0.2} -.72L${bx + 0.18} -.72L${bx + 0.2} -.77Q${bx} -.8 ${bx - 0.22} -.77Z`, P.red); c.fillStyle = rgba(P.blue, 0.45); c.fillRect(bx - 0.15, -0.68, 0.28, 0.51);
  });
  const X = (u: number) => x + d * S * u;
  // the god of the night sun, ram-headed, wrapped, with his tall staff
  fig(g, X(bx - 0.03), gy - S * 0.17, S * 0.49, d, {
    hip: [0, -0.42], neck: [0, -0.7], tilt: 0, head: "none", w: 0, skin: P.god, wear: "long", cloth: P.red, trim: P.gold, front: { to: [[0.03, -0.22], [0.05, -0.035]] }, back: { to: [[-0.02, -0.22], [-0.03, -0.035]] }, armF: [[0.13, -0.57], [0.18, -0.58]], armB: [[-0.1, -0.56], [-0.05, -0.47]],
    hat: () => { fill(g, "M-.06 .04Q-.09 -.1 .0 -.13L.09 -.07Q.12 -.045 .11 -.02L.05 -.02Q.03 .0 .035 .04Z", P.god); band(g, "M-.06 -.12Q.0 -.15 .06 -.13T.16 -.16M-.06 -.12Q-.1 -.15 -.14 -.13", 0.016, P.ochre); dot(g.c, 0.03, -0.085, 0.01, P.white); circ(g, 0.0, -0.2, 0.05, P.red); }, before: () => { band(g, "M.18 0L.18 -.92", 0.018, P.gold); dot(g.c, 0.18, -0.58, 0.03, P.god); },
  });
  // she stands in the bow and holds the star up before them
  fig(g, X(bx + L / 2 - 0.2), gy - S * 0.165, S * 0.5, d, {
    hip: [-0.02, -0.42], neck: [-0.04, -0.71], tilt: -0.22, w: 0, female: true, wear: "sheath", front: { to: [[0.02, -0.22], [0.04, -0.035]] }, back: { to: [[-0.03, -0.22], [-0.06, -0.035]] }, armF: [[0.09, -0.82], [0.17, -0.93]], armB: [[-0.02, -0.6], [0.1, -0.56]],
    before: () => { star(g, 0.2, -1.03, 0.1, P.yellow, 1); if (g.gl) glow(g, 0.2, -1.03, 0.2, 0.7, "#ffe7a8"); },
  });
  // the haulers
  const jackal = () => { fill(g, "M-.05 .03Q-.09 -.05 -.04 -.11L-.05 -.23L.0 -.14L.02 -.14L.035 -.23L.055 -.11L.16 -.06L.16 -.035L.07 -.03Q.03 -.0 .035 .03Z", P.black); dot(g.c, 0.05, -0.085, 0.009, P.gold); thin(g, "M-.035 -.14L-.04 -.2M.028 -.15L.034 -.2", 1.6, P.gold); };
  fig(g, X(k / 2 - 0.7), gy, S * 0.84, d, { hip: [-0.08, -0.4], neck: [0.13, -0.6], tilt: 0.1, head: "none", w: 0, cloth: P.blue, trim: P.gold, front: { to: [[0.09, -0.27], [0.02, -0.035]] }, back: { to: [[-0.18, -0.24], [-0.32, -0.05]], foot: 0.3 }, armB: [[0.1, -0.47], [0.21, -0.46]], armF: [[0.24, -0.5], [0.2, -0.6]], hat: jackal });
  fig(g, X(k / 2 - 0.25), gy, S * 0.88, d, { hip: [0.02, -0.41], neck: [0.05, -0.69], tilt: -0.02, head: "none", w: 0, cloth: P.gold, trim: P.red, front: { to: [[0.12, -0.24], [0.16, -0.035]] }, back: { to: [[-0.02, -0.2], [-0.12, -0.04]], foot: 0.15 }, armB: [[-0.1, -0.62], [-0.1, -0.5]], armF: [[0.14, -0.57], [0.03, -0.52]], hat: () => { g.c.save(); g.c.scale(-1, 1); jackal(); g.c.restore(); } });
  frame(g, x, gy, S, d, () => { band(g, `M${bx + L / 2 - 0.03} -.3Q${k / 2 - 0.8} -.42 ${k / 2 - 0.53} -.5L${k / 2 - 0.33} -.45L${k / 2 - 0.22} -.46Q${k / 2 - 0.14} -.47 ${k / 2 - 0.12} -.3L${k / 2 - 0.1} -.12`, 0.013, P.ochre); for (const [u, v] of [[k / 2 - 0.53, -0.5], [k / 2 - 0.335, -0.44], [k / 2 - 0.22, -0.458]]) dot(g.c, u, v, 0.024, P.skin); });
}
/** Two ladies of the court, kissing under the evening stars: one with her hand to the other's cheek, the other with hers
 *  on a shoulder. */
export const kiss: Scene = (g, x, gy, S, d) => {
  const P = g.P, q = 0.097, fair = mixHex(P.skinF, P.white, 0.22);
  // the eyes closed
  const shut = (skin: string, more: () => void) => () => { g.c.fillStyle = skin; g.c.fill(D("M-.008 -.085Q.03 -.11 .058 -.086L.053 -.058Q.02 -.05 -.008 -.07Z")); thin(g, "M.012 -.078Q.03 -.062 .052 -.076M.012 -.078L-.004 -.074", 1.7, P.black); more(); };
  const near = (o: Fig): Fig => ({ ...o, w: 0, female: true, wear: "long", sh: 0.8 });
  fig(g, x - d * S * q, gy, S * 0.985, d, near({
    hip: [-0.06, -0.42], neck: [0, -0.7], cloth: P.blue, trim: P.gold,
    front: { to: [[-0.03, -0.22], [-0.01, -0.035]] }, back: { to: [[-0.09, -0.21], [-0.13, -0.035]] }, armB: [[-0.14, -0.56], [-0.13, -0.43]],
    hat: shut(P.skinF, () => { band(g, "M-.085 -.095Q-.02 -.125 .05 -.118", 0.011, P.gold); }),
  }));
  fig(g, x + d * S * q, gy, S, -d, near({
    hip: [-0.06, -0.42], neck: [0, -0.7], cloth: P.white, trim: P.red, skin: fair,
    front: { to: [[-0.03, -0.22], [-0.01, -0.035]] }, back: { to: [[-0.1, -0.21], [-0.16, -0.04]], foot: 0.2 }, armB: [[-0.13, -0.55], [-0.11, -0.42]],
    armF: [[0.09, -0.55], [0.2, -0.49]],
    hat: shut(fair, () => { band(g, "M-.085 -.095Q-.02 -.125 .05 -.118", 0.011, P.red); circ(g, 0.05, -0.124, 0.013, P.gold, 0.6); }),
  }));
  // her hand on the other's shoulder, over everything
  frame(g, x - d * S * q, gy, S * 0.985, d, () => { tube(g, [[0.068, -0.675], [0.1, -0.565], [0.175, -0.665]], 0.038, P.skinF); dot(g.c, 0.178, -0.668, 0.025, P.skinF); });
  frame(g, x, gy, S, d, () => { for (const [u, v, r] of [[0.0, -1.08, 0.04], [-0.2, -1.06, 0.022], [0.17, -1.09, 0.026]]) star(g, u, v, r, P.yellow, 0.8); if (g.gl) glow(g, 0, -1.08, 0.12, 0.6, "#ffe7a8"); });
};

// ================================================================================================ floor 6
/** The blind harper, sitting on the ground with the great harp on his shoulder, playing his best; and the lady he plays
 *  for, who is too well brought up to leave, with a finger in each ear. */
export const harper: Scene = (g, x, gy, S, d) => {
  const P = g.P, c = g.c;
  fig(g, x - d * S * 0.2, gy, S * 0.92, d, {
    hip: [-0.08, -0.09], neck: [-0.05, -0.38], tilt: -0.16, head: "bald", wear: "long", trim: P.gold,
    front: { to: [[0.13, -0.09], [-0.02, -0.03]], foot: null }, back: { to: [[0.08, -0.04], [0.22, -0.035]] },
    armB: [[0.08, -0.33], [0.16, -0.42]],
    before: () => {
      const bow = "M-.04 -.02Q.16 .02 .24 -.12Q.34 -.4 .1 -.86L.07 -.86Q.24 -.44 .16 -.2Q.1 -.1 -.06 -.09Z"; for (let i = 0; i < 9; i++) thin(g, `M${0.0 + i * 0.022} -.09L${(0.105 + 0.1 * Math.sin((i / 9) * 2)).toFixed(3)} ${(-0.82 + i * 0.062).toFixed(3)}`, 1, i % 3 ? P.white : P.red);
      if (g.gl) { g.gl.setTransform(c.getTransform()); g.gl.strokeStyle = rgba(TEAL, 0.5); g.gl.lineWidth = curLW(g); g.gl.beginPath(); for (let i = 0; i < 9; i++) { g.gl.moveTo(i * 0.022, -0.09); g.gl.lineTo(0.105 + 0.1 * Math.sin((i / 9) * 2), -0.82 + i * 0.062); } g.gl.stroke(); }
      fill(g, bow, P.ochre); within(g, bow, () => { for (let i = 0; i < 9; i++) thin(g, `M${-0.02 + i * 0.035} -.1L${0.0 + i * 0.035} .02`, 2, i % 2 ? P.blue : P.red); }); fill(g, "M.05 -.84Q.03 -.93 .09 -.94Q.14 -.93 .12 -.85Z", P.gold); lit(g, 0.09, -0.9, 0.01, 0.8);
      tube(g, [[0.035, -0.35], [0.06, -0.24], [0.13, -0.33]], 0.034, P.skin); dot(c, 0.13, -0.33, 0.024, P.skin); dot(c, 0.16, -0.43, 0.022, P.skin);
    },
  });
  fig(g, x + d * S * 0.3, gy, S * 0.86, -d, {
    hip: [-0.03, -0.42], neck: [-0.06, -0.71], tilt: -0.1, female: true, wear: "sheath", cloth: P.red, trim: P.gold,
    front: { to: [[0.01, -0.22], [0.03, -0.035]] }, back: { to: [[-0.04, -0.22], [-0.05, -0.035]] },
    armB: [[-0.27, -0.72], [-0.13, -0.8]], armF: [[0.17, -0.7], [-0.02, -0.795]],
  });
};
/** A bearer bent double under a crystal as long as himself. */
export const porter: Scene = (g, x, gy, S, d) => fig(g, x + d * S * 0.07, gy, S * 0.94, d, {
  hip: [-0.11, -0.4], neck: [0.09, -0.57], tilt: 0.42, head: "wig", collar: false, trim: g.P.gold,
  front: { to: [[0.07, -0.27], [0.03, -0.035]] }, back: { to: [[-0.12, -0.2], [-0.21, -0.04]], foot: 0.15 },
  armB: [[-0.04, -0.62], [-0.08, -0.72]], armF: [[0.2, -0.4], [0.27, -0.27]],
  behind: () => { crystal(g, -0.33, -0.42, 0.62, 0.17, 0.66); glow(g, -0.14, -0.68, 0.26, 0.35); },
  before: () => { band(g, "M-.2 -.42Q-.22 -.62 -.12 -.7", 0.013, g.P.ochre); dot(g.c, -0.08, -0.72, 0.024, g.P.skin); },
});

// ================================================================================================ floor 7
/** The mummy is stood up before its tomb, and a priest in the mask of Anubis holds it from behind so that it does not
 *  fall, or does not walk, and looks round to see who has come in. */
export const upright: Scene = (g, x, gy, S, d) => {
  const P = g.P, linen = mixHex(P.white, P.ochre, 0.12);
  fig(g, x - d * S * 0.1, gy, S * 0.9, d, {
    hip: [-0.05, -0.42], neck: [-0.02, -0.71], tilt: 0.05, head: "none", w: 0.1, skin: P.skin, trim: P.blue,
    front: { to: [[0.04, -0.22], [0.0, -0.035]] }, back: { to: [[-0.1, -0.22], [-0.17, -0.04]], foot: 0.1 }, armB: [[0.05, -0.6], [0.2, -0.62]],
    hat: () => { g.c.scale(-1, 1); fill(g, "M-.075 .06Q-.1 -.06 -.045 -.12L-.06 -.25L-.005 -.15L.02 -.15L.04 -.25L.055 -.12L.15 -.065L.15 -.04L.065 -.035Q.03 -.0 .04 .06Z", P.black); for (let i = 0; i < 3; i++) thin(g, `M-.07 ${0.045 - i * 0.022}L.03 ${0.045 - i * 0.022}`, 2, P.gold); dot(g.c, 0.045, -0.09, 0.009, P.gold); },
  });
  frame(g, x + d * S * 0.18, gy, S * 0.98, d, () => {
    const p = "M-.05 0L-.07 -.1Q-.12 -.35 -.1 -.52Q-.09 -.62 -.05 -.64L-.045 -.68Q-.15 -.76 -.18 -.93Q-.12 -1.0 -.0 -.92Q.07 -.86 .065 -.76L.075 -.73L.055 -.68L.045 -.64Q.1 -.61 .1 -.5Q.09 -.3 .07 -.1L.11 -.02L.11 0Z"; fill(g, p, linen);
    within(g, p, () => { for (let i = 0; i < 17; i++) thin(g, `M-.2 ${-0.04 - i * 0.06}L.16 ${-0.085 - i * 0.06 + (i % 2) * 0.03}`, 1, rgba(P.line, 0.5)); for (const y of [-0.5, -0.36, -0.22]) bar(g, -0.2, y, 0.4, 0.028, P.red); bar(g, -0.012 + 0.0, -0.6, 0.03, 0.55, P.gold); });
    fill(g, "M-.02 -.87Q.05 -.86 .062 -.76L.075 -.73L.055 -.69Q.01 -.67 -.02 -.7Z", P.gold); spare(g, 0.02, -0.79, 0.09); lit(g, 0.032, -0.785, 0.009, 1); lit(g, 0.01, -0.835, 0.007, 0.8); lit(g, -0.05, -0.87, 0.007, 0.7);
    tube(g, [[-0.22, -0.62], [-0.04, -0.57], [0.09, -0.58]], 0.036, P.skin); dot(g.c, 0.09, -0.58, 0.024, P.skin);
    fill(g, "M.1 0L.19 0L.18 -.09Q.14 -.14 .11 -.09Z", P.red, 0.8); band(g, "M.145 -.11Q.13 -.2 .15 -.3", 0.007, P.green); fill(g, "M.15 -.3Q.11 -.36 .15 -.4Q.19 -.36 .15 -.3Z", P.blue, 0.8);
  });
};

// ================================================================================================ floor 8
/** The one behind the wheel does not push it: it has turned round and heaves with its back. */
export const heaver: Scene = (g, x, gy, S, d) => fig(g, x, gy, S * 0.72, -d, {
  hip: [0.0, -0.5], neck: [-0.13, -0.74], tilt: 0.38, cloth: g.P.red, trim: g.P.gold, head: "bald",
  front: { to: [[0.19, -0.42], [0.13, -0.2], [0.22, -0.03]] }, back: { to: [[0.13, -0.36], [0.03, -0.17], [0.1, -0.03]] },
  armF: [[-0.02, -0.6], [-0.1, -0.5], [-0.2, -0.47]], armB: [[-0.27, -0.66], [-0.25, -0.55], [-0.31, -0.5]],
});
/** The stoker on one knee, a scoop of lit stones going in at the engine's door. */
export const stoker: Scene = (g, x, gy, S, d) => fig(g, x, gy, S * 0.82, d, {
  hip: [-0.14, -0.27], neck: [0.0, -0.53], tilt: 0.2, cloth: g.P.white, trim: g.P.red, head: "wig",
  front: { to: [[0.08, -0.3], [0.06, -0.035]] }, back: { to: [[-0.05, -0.06], [-0.27, -0.035]], foot: 1.1 },
  armB: [[-0.04, -0.4], [-0.02, -0.31], [0.05, -0.26]], armF: [[0.14, -0.47], [0.14, -0.38], [0.21, -0.36]],
  before: () => { const P = g.P; band(g, "M-.2 -.16L.36 -.46", 0.016, P.ochre); fill(g, "M.31 -.42L.36 -.5L.5 -.56L.52 -.5L.4 -.42Z", P.grey); for (const [u, v, s] of [[0.4, -0.5, 0.08], [0.45, -0.53, 0.1], [0.48, -0.53, 0.06]]) crystal(g, u, v, s, s * 0.45, 0.2); glow(g, 0.45, -0.55, 0.17, 1); dot(g.c, 0.05, -0.29, 0.024, P.skin); dot(g.c, 0.215, -0.38, 0.024, P.skin); for (const [u, v] of [[-0.3, 0.0], [-0.36, 0.0], [-0.33, 0.0]]) crystal(g, u, v, 0.1 + (u + 0.37) * 0.6, 0.045, (u + 0.33) * 5); },
});

// ================================================================================================ floor 9
/** Two at the first stone: one on its knees with four arms lifted, one with its long head on the ground. */
export const riser: Scene = (g, x, gy, S, d) => fig(g, x, gy, S * 0.8, d, {
  hip: [-0.06, -0.3], neck: [-0.08, -0.62], tilt: -0.3, trim: g.P.gold, cloth: g.P.red, front: { to: [[0.08, -0.05], [-0.14, -0.035]], foot: 1.2 }, back: { to: [[0.02, -0.045], [-0.22, -0.035]], foot: 1.2 },
  armB: [[-0.02, -0.75], [0.1, -0.82], [0.1, -1.0]], armF: [[0.13, -0.68], [0.2, -0.78], [0.25, -0.92]],
  mid: () => { const c = g.P.skin; tube(g, [[-0.05, -0.5], [0.08, -0.52], [0.13, -0.42], [0.25, -0.46]], 0.026, c); tube(g, [[-0.05, -0.47], [0.05, -0.42], [0.12, -0.34], [0.23, -0.35]], 0.026, c); for (const [u, v] of [[0.25, -0.46], [0.23, -0.35]]) thin(g, `M${u} ${v}l.045 -.035M${u} ${v}l.055 -.008M${u} ${v}l.045 .02`, 1.6); },
  before: () => { for (const [u, v] of [[0.25, -0.92], [0.1, -1.0]]) thin(g, `M${u} ${v}l-.025 -.055M${u} ${v}l.012 -.065M${u} ${v}l.045 -.045`, 1.8); },
});
export const prostrate: Scene = (g, x, gy, S, d) => fig(g, x, gy, S * 0.68, d, {
  hip: [-0.22, -0.26], neck: [0.04, -0.16], tilt: 1.75, trim: g.P.gold, front: { to: [[-0.06, -0.06], [-0.32, -0.035]], foot: 1.3 }, back: { to: [[-0.12, -0.05], [-0.38, -0.035]], foot: 1.3 }, sh: 0.8,
  armB: [[0.2, -0.13], [0.34, -0.03]], armF: [[0.16, -0.05], [0.4, -0.025]],
  before: () => { thin(g, "M.4 -.025l.06 -.02M.4 -.025l.065 .005M.4 -.025l.05 .02", 1.8); },
});
/** The sighting tube on its three legs, still pointed at where they came from. */
export const sightTube: Scene = (g, x, gy, S, d) => frame(g, x, gy, S, d, () => {
  const P = g.P; band(g, "M0 -.4L-.15 0M0 -.4L.15 0M0 -.4L.02 0", 0.018, P.ochre); band(g, "M-.09 -.16L.09 -.16", 0.01, P.gold); circ(g, 0, -0.42, 0.045, P.gold);
  put(g, 0, -0.46, -0.72, () => { fill(g, "M-.2 -.025L.02 -.03L.02 -.042L.26 -.055L.26 .055L.02 .042L.02 .03L-.2 .025Z", P.grey); for (const u of [-0.17, -0.02, 0.04, 0.23]) fill(g, `M${u} -.05h.025v.1h-.025Z`, P.gold, 0.7); fill(g, "M.26 -.055Q.29 0 .26 .055Z", mixHex(TEAL, "#ffffff", 0.4), 0.8); glow(g, 0.28, 0, 0.12, 1); });
  fill(g, "M-.05 -.21h.1v-.05h-.1Z", P.black, 0.8); lit(g, -0.02, -0.235, 0.008); lit(g, 0.015, -0.235, 0.008);
});

// ================================================================================================ floor 10
/** One of the builders with the plan of the place unrolled between its hands: a hill of stone with a ship in
 *  it, the wrong way up. It has its head on one side. */
export const planReader: Scene = (g, x, gy, S, d) => fig(g, x - d * S * 0.15, gy, S * 0.68, d, {
  hip: [-0.05, -0.5], neck: [-0.02, -0.82], tilt: 0.55, wear: "long", cloth: g.P.white, trim: g.P.gold,
  front: { to: [[0.1, -0.3], [-0.0, -0.15], [0.06, -0.03]] }, back: { to: [[0.01, -0.28], [-0.12, -0.14], [-0.06, -0.03]] },
  armB: [[0.05, -0.92], [0.18, -0.84], [0.19, -0.95]], armF: [[0.13, -0.68], [0.12, -0.52], [0.21, -0.44]],
  behind: () => {
    const P = g.P, p = "M.2 -.95L.52 -.95Q.5 -.7 .54 -.45L.2 -.45Q.22 -.7 .2 -.95Z"; fill(g, p, mixHex(P.white, P.yellow, 0.35)); within(g, p, () => { for (let i = 0; i < 7; i++) thin(g, `M.18 ${-0.9 + i * 0.07}L.56 ${-0.9 + i * 0.07}`, 0.6, rgba(P.blue, 0.4)); });
    put(g, 0.37, -0.7, Math.PI, () => put(g, -0.37, 0.7, 0, () => { fill(g, "M.37 -.88L.5 -.54L.24 -.54Z", rgba(P.ochre, 0.8)); for (let i = 1; i < 6; i++) thin(g, `M${0.37 - i * 0.021} ${-0.88 + i * 0.056}L${0.37 + i * 0.021} ${-0.88 + i * 0.056}`, 1.2); const s = "M.37 -.84L.395 -.66L.44 -.58L.3 -.58L.345 -.66Z"; fill(g, s, mixHex(TEAL, "#ffffff", 0.2), 0.7); shine(g, s, 0.7);  })); glow(g, 0.37, -0.72, 0.16, 0.7); band(g, "M.17 -.96L.55 -.96M.17 -.44L.57 -.44", 0.022, P.gold);
  },
});
/** And one that sets the last stone, holding it up over its head on the ends of its fingers. */
export const capstoneSetter: Scene = (g, x, gy, S, d) => fig(g, x - d * S * 0.04, gy, S * 0.74, d, {
  hip: [-0.08, -0.48], neck: [-0.13, -0.78], tilt: -0.42, trim: g.P.red, cloth: g.P.gold,
  front: { to: [[0.1, -0.36], [0.02, -0.17], [0.12, -0.03]] }, back: { to: [[-0.06, -0.27], [-0.22, -0.16], [-0.18, -0.03]] },
  armB: [[-0.02, -0.92], [0.06, -0.86], [0.08, -1.0]], armF: [[0.06, -0.74], [0.18, -0.82], [0.24, -0.98]],
  before: () => {
    const P = g.P, p = "M.16 -1.27L.33 -1.03L-.01 -1.03Z"; fill(g, p, P.gold); fill(g, "M.16 -1.27L.33 -1.03L.19 -1.03Z", mixHex(P.gold, P.black, 0.35), 0.8); thin(g, "M.16 -1.24L.15 -1.06M.08 -1.06L.24 -1.06", 2, TEAL); glow(g, 0.15, -1.12, 0.28, 0.9);
    for (const [u, v] of [[0.08, -1.0], [0.24, -0.98]]) thin(g, `M${u} ${v}l-.03 -.03M${u} ${v}l0 -.045M${u} ${v}l.03 -.035`, 2, P.skin);
    for (let i = 0; i < 4; i++) { const wd = 0.2 - i * 0.035, y = -i * 0.075; for (let j = 0; j < 4 - i; j++) fill(g, `M${0.33 - wd + (j * wd * 2) / (4 - i)} ${y}h${(wd * 2) / (4 - i) - 0.006}v-.07h${-((wd * 2) / (4 - i) - 0.006)}Z`, (i + j) % 2 ? P.white : mixHex(P.white, P.grey, 0.5), 0.8); } lit(g, 0.33, -0.31, 0.012);
  },
});
/** What stands before the builder's seat instead of bread: three small worlds on a stand, going round. */
export const worlds: Scene = (g, x, gy, S, d) => frame(g, x, gy, S, d, () => {
  const P = g.P; fill(g, "M-.1 0L.1 0L.03 -.05L.018 -.42L-.018 -.42L-.03 -.05Z", P.grey); fill(g, "M-.17 -.42L.17 -.42L.13 -.46L-.13 -.46Z", P.gold); const e = new Path2D(); e.ellipse(0, -0.6, 0.17, 0.045, -0.2, 0, TAU); g.c.strokeStyle = P.gold; g.c.lineWidth = curLW(g) * 1.8; g.c.stroke(e);
  circ(g, 0, -0.6, 0.06, mixHex(P.white, TEAL, 0.5)); glow(g, 0, -0.6, 0.22, 0.9); circ(g, 0.155, -0.64, 0.032, P.red); circ(g, -0.15, -0.56, 0.024, P.blue); circ(g, 0.05, -0.72, 0.014, P.yellow, 0.7);
});
/** The builder's seat: no chair, but a block of dark stone with light in its joints. */
export const blockSeat: Scene = (g, x, gy, S, d) => frame(g, x, gy, S, d, () => {
  const P = g.P, st = mixHex(P.grey, P.black, 0.45), p = "M-.24 0L-.24 -.74Q-.24 -.8 -.18 -.8L-.12 -.8L-.12 -.36L.16 -.36L.19 0Z"; fill(g, p, st); const s = "M-.24 -.18L-.02 -.18L.03 -.12L.18 -.12M-.24 -.5L-.18 -.5L-.18 -.3L.0 -.3L.0 -.36M-.12 -.6L-.2 -.68"; thin(g, s, 1.6, TEAL); if (g.gl) { g.gl.setTransform(g.c.getTransform()); g.gl.strokeStyle = rgba(TEAL, 0.8); g.gl.lineWidth = curLW(g) * 1.8; g.gl.stroke(D("M-.24 -.18L-.02 -.18M-.24 -.5L-.18 -.5L-.18 -.3M-.12 -.6L-.2 -.68")); } bar(g, -0.24, -0.05, 0.42, 0.018, P.gold);
});
