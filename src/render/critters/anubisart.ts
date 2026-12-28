// Anubis himself, for his very rare visits to the map (anubis.ts): drawn for that and nothing else. A head taller
// than Colonel Vyse, black with the blue of deep water along his edges, in his collar and his linen. In the map's
// units, his feet at (0, 0); he is a body on joints, so that he can stomp, stoop under a lintel and throw up his hands.
import { C, TAU, ease, lerp } from "./mapstage";

/** How he holds himself just now. */
export interface God {
  dir: number;        // the way his body faces, when it is turned to the side
  turn: number;       // 0 side on, 1 facing us
  ph: number; mv: number; // his stride (one turn: two steps), and how much he is walking
  face: number; look: number; // his head: 0 side on, 1 facing us; and which side it looks to (-1, 1)
  tilt: number; nod: number;
  up: number;         // both hands thrown up, 0..1
  hang: number;       // arms gone slack, shoulders down
  duck: number;       // stooping under a lintel
  ears: number;       // 0 up, 1 out sideways
  brow: number; jaw: number; blink: number;
  shake: number;      // how hard his hands shake
  // the tribute (only side on, toward whoever it is for): on one knee; bent low; a fist on his heart; both hands held
  // out, palms up, and then lifted over his bowed head; what lies on them; and, from the machine, a salute of light
  kneel: number; bow: number; heart: number; offer: number; lift: number; gift: number; salute: number;
  back: boolean;      // turned square, but away from us
  t: number;
}
export const god = (): God => ({ dir: 1, turn: 0, ph: 0, mv: 0, face: 0, look: 1, tilt: 0, nod: 0, up: 0, hang: 0, duck: 0, ears: 0, brow: 0, jaw: 0, blink: 0, shake: 0, kneel: 0, bow: 0, heart: 0, offer: 0, lift: 0, gift: 0, salute: 0, back: false, t: 0 });

const INK = "#07060b", SKIN = "#262536", DEEP = "#15141f", RIM = "#6f7fb8", GOLD = "#f0bf52", GOLDD = "#a8722a", LAPIS = "#2c58b0", TEAL = "#37a69a", RED = "#c04a34", LINEN = "#f3ead2", LINEND = "#c3b48f";
const D = (d: string) => new Path2D(d);
const TORSO = D("M-10.6 -50.6C-7 -53.4 7 -53.4 10.6 -50.6C12.6 -48.6 11 -44.6 9.2 -41.6C7.6 -38.6 6.6 -35 6.4 -31.6L-6.4 -31.6C-6.6 -35 -7.6 -38.6 -9.2 -41.6C-11 -44.6 -12.6 -48.6 -10.6 -50.6Z");
const COLLAR = D("M-8.8 -52.2C-6 -54.4 6 -54.4 8.8 -52.2C9.8 -47.4 5.8 -43.6 0 -43.4C-5.8 -43.6 -9.8 -47.4 -8.8 -52.2Z");
const CHEST = D("M0 -43C-.6 -40 -.6 -37 0 -33M-6.2 -41.6C-4 -39.4 -1.6 -39.6 0 -41M6.2 -41.6C4 -39.4 1.6 -39.6 0 -41M-2.6 -36.6H2.6");
const SPINE = D("M0 -44V-34M-6.4 -45C-5 -41 -3 -40 -1.6 -41M6.4 -45C5 -41 3 -40 1.6 -41");
const APRON = D("M-2.6 -31L2.6 -31L3.6 -15.6L0 -13.4L-3.6 -15.6Z");
// his head from the side: the long muzzle, the ears like two blades; and from in front
const HEAD = D("M-5.4 2.6C-6.6 -1.6 -5 -5.8 -1.4 -6.6C1.4 -7 3.6 -5.6 5 -3.6C8.4 -3.2 13 -1.9 14.6 -.5C15.4 .5 15 1.9 13.6 2.2C10 3 6.4 3.4 4 4.8C1.4 6.4 -4.4 6.4 -5.4 2.6Z");
const PLUME = D("M-.4 1.6C-3.6 -.8 -4 -6.6 -2.8 -11C-2 -14.4 .6 -17 3 -16.6C5.4 -16 5 -13 3.6 -12.4C4.6 -8 3.4 -1 -.4 1.6Z");
const EARA = D("M-4.6 -4.2C-6.6 -9.6 -6.4 -15.6 -4.4 -19.6C-1.8 -16.6 -.2 -11.6 -.4 -5.8Z"), EARB = D("M-1.2 -5.6C-1.6 -11 -.4 -16 2 -19C4 -15.4 4.4 -10 3 -5Z"), EARIN = D("M-.1 -6.4C-.4 -10.6 .6 -14.2 2 -16.6C3 -13.6 3 -9.6 2.1 -6Z");
const JAW = D("M3 3.6C6.6 3.4 10 3 12.8 2.4C12.4 3.8 10 4.8 7.4 5.4C5 6 3.4 5.6 3 3.6Z");
const FHEAD = D("M-6 -3.6C-5.4 -6.6 -2.6 -7.6 0 -7.6C2.6 -7.6 5.4 -6.6 6 -3.6C6.4 -.6 4.4 1.6 3.4 4C2.9 7 2.2 9.4 0 9.6C-2.2 9.4 -2.9 7 -3.4 4C-4.4 1.6 -6.4 -.6 -6 -3.6Z");
const FMUZ = D("M-2.3 .6C-1.4 -.6 1.4 -.6 2.3 .6C3 4 2.6 8.2 0 8.6C-2.6 8.2 -3 4 -2.3 .6Z"), FEAR = D("M-2.7 .6C-4.6 -5 -3.8 -11.6 -1.2 -15.4C1.8 -12 3 -5.4 2.4 .6Z"), FEARIN = D("M-1.5 0C-2.8 -4.6 -2.2 -9.6 -1 -12.4C.8 -9.4 1.6 -4.6 1.2 0Z");

function put(c: C, p: Path2D, f: string | CanvasGradient, w = 1.6) { c.lineJoin = "round"; c.lineWidth = w; c.strokeStyle = INK; c.stroke(p); c.fillStyle = f; c.fill(p); }
/** A limb of two bones, thick at the top: hip or shoulder, the joint, the end. */
function limb(c: C, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w0: number, w1: number, w2: number, f: string, rim: number) {
  for (let pass = 0; pass < 2; pass++) {
    const g = pass ? 0 : 1.6; c.fillStyle = pass ? f : INK; c.beginPath();
    for (let k = 0; k < 2; k++) { const ax = k ? x1 : x0, ay = k ? y1 : y0, bx = k ? x2 : x1, by = k ? y2 : y1, r0 = ((k ? w1 : w0) + g) / 2, r1 = ((k ? w2 : w1) + g) / 2, l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
      c.moveTo(ax + nx * r0, ay + ny * r0); c.lineTo(bx + nx * r1, by + ny * r1); c.lineTo(bx - nx * r1, by - ny * r1); c.lineTo(ax - nx * r0, ay - ny * r0); c.closePath(); }
    c.fill("nonzero"); c.beginPath(); c.arc(x0, y0, (w0 + g) / 2, 0, TAU); c.moveTo(x1 + (w1 + g) / 2, y1); c.arc(x1, y1, (w1 + g) / 2, 0, TAU); c.moveTo(x2 + (w2 + g) / 2, y2); c.arc(x2, y2, (w2 + g) / 2, 0, TAU); c.fill();
  }
  if (rim) { c.strokeStyle = RIM; c.lineWidth = 0.7; c.lineCap = "round"; c.beginPath(); c.moveTo(x0 + rim * w0 * 0.32, y0 + 1); c.lineTo(x1 + rim * w1 * 0.32, y1); c.lineTo(x2 + rim * w2 * 0.32, y2); c.stroke(); }
}
/** A band of gold round a limb at (x, y), across the way it runs (dx, dy). */
function band(c: C, x: number, y: number, dx: number, dy: number, w: number, h = 2) { const l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; c.lineCap = "butt"; for (const [k, f] of [[h + 1.2, INK], [h, GOLD]] as const) { c.strokeStyle = f; c.lineWidth = k; c.beginPath(); c.moveTo(x - nx * w * 0.56, y - ny * w * 0.56); c.lineTo(x + nx * w * 0.56, y + ny * w * 0.56); c.stroke(); } c.strokeStyle = LAPIS; c.lineWidth = h * 0.34; c.beginPath(); c.moveTo(x - nx * w * 0.5, y - ny * w * 0.5); c.lineTo(x + nx * w * 0.5, y + ny * w * 0.5); c.stroke(); }

/** How far through its step a foot is: along (-1..1) and lifted (0..1): up slowly, and down like a mallet. */
let FX = 0, FY = 0;
export function stomp(ph: number, off: number) { let u = (ph / TAU + off) % 1; if (u < 0) u += 1; if (u < 0.56) { FX = 1 - (2 * u) / 0.56; FY = 0; } else { const w = (u - 0.56) / 0.44; FX = -1 + 2 * ease(w * 1.12); FY = w < 0.7 ? ease(w / 0.7) : 1 - ((w - 0.7) / 0.3) ** 2; } return FY; }

/** The joint between two points for bones of these lengths; it falls to side b. */
export function joint(ax: number, ay: number, bx: number, by: number, l1: number, l2: number, b: number): [number, number] {
  const dx = bx - ax, dy = by - ay, d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.05) || 1, q = Math.hypot(dx, dy) || 1, a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * b; return [ax + (dx / q) * a - (dy / q) * h, ay + (dy / q) * a + (dx / q) * h];
}
/** Where his hands are in the tribute, from between his feet: out before him; then up, over his head. n: the near one is a little lower. */
export const offered = (g: God, n: number, hip: number): [number, number] => [g.dir * lerp(24.5, 31, g.lift) - g.dir * (n ? 2.6 : 0), hip + lerp(-6, -27.5, g.lift) + (n ? 1.6 : 0)];
/** A flat hand, palm to heaven, the fingers toward side s. */
function palm(c: C, x: number, y: number, s: number) {
  c.save(); c.translate(x, y); c.scale(s, 1); c.lineCap = "round"; for (const [w, f] of [[4.2, INK], [2.7, "#3b3a52"]] as const) { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.moveTo(-1.6, 0.2); c.quadraticCurveTo(2, 1.4, 5.6, -0.6); c.stroke(); c.lineWidth = w * 0.7; c.beginPath(); c.moveTo(-1, 0); c.lineTo(0.4, -2.4); c.stroke(); } c.strokeStyle = GOLD; c.lineWidth = 0.8; c.beginPath(); c.moveTo(5.8, -0.7); c.lineTo(6.6, -1.1); c.stroke(); c.restore();
}
/** What he has to give: the feather that hearts are weighed against. k: how much of it is there. */
function feather(c: C, x: number, y: number, k: number, t: number, s: number) {
  if (k < 0.01) return; c.save(); c.translate(x, y - 6 - ease(k) * 3 + Math.sin(t * 1.6) * 0.7); c.scale(s, 1); c.save(); c.globalCompositeOperation = "lighter"; const h = c.createRadialGradient(0, -5, 0, 0, -5, 17); h.addColorStop(0, `rgba(255,226,150,${(0.5 * k).toFixed(3)})`); h.addColorStop(1, "rgba(255,200,110,0)"); c.fillStyle = h; c.fillRect(-17, -22, 34, 34); c.restore();
  c.globalAlpha = ease(k); c.rotate(0.12 + Math.sin(t * 1.1) * 0.07); c.scale(lerp(0.5, 1, ease(k)), lerp(0.5, 1, ease(k))); put(c, PLUME, "#fbf6e6", 1.3); c.strokeStyle = LINEND; c.lineWidth = 0.55; c.beginPath(); for (let i = 0; i < 5; i++) { const q = -1 - i * 2.6; c.moveTo(0.2, q); c.lineTo(-2.6 + i * 0.16, q - 2); c.moveTo(0.2, q); c.lineTo(2.8 - i * 0.1, q - 2.2); } c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 0.9; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.3, 5); c.quadraticCurveTo(0.2, -5, 1.4, -14.6); c.stroke(); c.restore();
}

function hand(c: C, x: number, y: number, a: number, open: number, s: number) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, 1); c.lineCap = "round";
  if (open < 0.4) { c.fillStyle = INK; c.beginPath(); c.arc(0, 1.6, 3.3, 0, TAU); c.fill(); c.fillStyle = SKIN; c.beginPath(); c.arc(0, 1.6, 2.5, 0, TAU); c.fill(); c.strokeStyle = DEEP; c.lineWidth = 0.6; c.beginPath(); for (let i = -1; i <= 1; i++) { c.moveTo(i * 1.2, 1.8); c.lineTo(i * 1.2, 3.8); } c.stroke(); c.restore(); return; }
  // the palm to heaven, the fingers wide
  for (let pass = 0; pass < 2; pass++) { const g = pass ? 0 : 1.5; c.strokeStyle = pass ? "#3b3a52" : INK; c.fillStyle = c.strokeStyle; for (let i = 0; i < 4; i++) { const q = lerp(-0.62, 0.62, i / 3) * open, l = 6.2 - Math.abs(i - 1.4) * 0.7; c.lineWidth = 1.7 + g; c.beginPath(); c.moveTo(Math.sin(q) * 2, -Math.cos(q) * 2); c.lineTo(Math.sin(q) * l, -Math.cos(q) * l); c.stroke(); } c.beginPath(); c.moveTo(-1.6, 0); c.lineTo(-4.6, -2.4); c.stroke(); c.beginPath(); c.ellipse(0, -0.4, 2.7 + g / 2, 2.9 + g / 2, 0, 0, TAU); c.fill(); }
  c.fillStyle = "#5d5a7c"; c.beginPath(); c.ellipse(0, -0.8, 1.6, 1.7, 0, 0, TAU); c.fill(); c.strokeStyle = GOLD; c.lineWidth = 0.7; for (let i = 0; i < 4; i++) { const q = lerp(-0.62, 0.62, i / 3) * open, l = 6.4 - Math.abs(i - 1.4) * 0.7; c.beginPath(); c.moveTo(Math.sin(q) * (l - 0.2), -Math.cos(q) * (l - 0.2)); c.lineTo(Math.sin(q) * (l + 0.5), -Math.cos(q) * (l + 0.5)); c.stroke(); }
  c.restore();
}

/** The cloth that hangs from his head behind the shoulders, striped blue and gold. */
function cloth(c: C, x0: number, x1: number, y0: number, y1: number, flare: number) {
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0); c.lineTo(x1 + flare, y1); c.quadraticCurveTo((x0 + x1) / 2, y1 + 1.4, x0 - flare, y1); c.closePath(); c.lineJoin = "round"; c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke(); c.fillStyle = LAPIS; c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 0.9; c.beginPath(); for (let i = 1; i < 6; i++) { const k = i / 6, y = lerp(y0, y1, k); c.moveTo(x0 - flare * k + 0.4, y); c.lineTo(x1 + flare * k - 0.4, y); } c.stroke();
}

export function anubis(c: C, g: God) {
  const s = g.dir, tn = ease(g.turn), m = g.mv, side = 1 - tn;
  const la = stomp(g.ph, 0), lx = FX, lb = stomp(g.ph, 0.5), rx = FX;
  // his weight: down as a foot lands, up over the leg that stands; stooped under a lintel
  const dip = m * (1.7 * Math.pow(Math.abs(Math.cos(g.ph)), 3)) + g.duck * (5 + 6 * tn) + g.hang * 0.7 + g.kneel * 13.4 + g.bow * (1 - g.kneel) * 1.6, still = s * (g.duck * 0.42 + m * 0.06) * side, lean = still + s * side * g.bow * lerp(0.92, 0.62, g.kneel), br = Math.sin(g.t * 1.7) * 0.35, sway = Math.sin(g.ph) * m * 0.035;
  c.fillStyle = "rgba(0,0,0,.45)"; c.beginPath(); c.ellipse(0, 0.6, 15, 1.8, 0, 0, TAU); c.fill();
  const hipY = -30 + dip, wide = lerp(2.4, 4.6, tn), spread = lerp(1, 6.6, tn);
  // ---- the bull's tail that hangs behind him
  if (side > 0.3 && g.kneel < 0.5) { c.strokeStyle = INK; c.lineWidth = 2.8; c.lineCap = "round"; const w = Math.sin(g.ph * 2 - 0.6) * 1.8 * m; c.beginPath(); c.moveTo(-s * 5, hipY); c.quadraticCurveTo(-s * (9 + w), hipY + 8, -s * (8 + w * 1.5), hipY + 19); c.stroke(); c.strokeStyle = "#57536e"; c.lineWidth = 1.5; c.stroke(); c.fillStyle = INK; c.beginPath(); c.ellipse(-s * (8 + w * 1.5), hipY + 20.4, 1.6, 3, 0, 0, TAU); c.fill(); }
  // ---- legs (the far one first)
  const leg = (n: number) => {
    const off = n ? 1 : -1, fx = n ? lx : rx, fy = n ? la : lb, hx = off * wide * (tn > 0.5 ? 1 : s * 0.6); let x = lerp(s * (fx * 9.5 * m + off * 2.4), off * spread, tn), y = -fy * 9 * m - 2.4;
    // the knee: forward when he is side on
    const kx0 = (hx + x) / 2 + s * side * (2.4 + fy * 7 * m + g.duck * 3) + off * tn * (1 + g.duck * 3.4), ky0 = (hipY + y) / 2 - fy * 2.4 * m + 0.5;
    // on one knee: the far foot goes forward and stands; the near knee comes down, its foot behind it on the toes
    const kn = ease(g.kneel), kx = lerp(kx0, s * (n ? -1.6 : 12), kn), ky = lerp(ky0, n ? -3.4 : -16, kn); x = lerp(x, s * (n ? -14.6 : 12.6), kn); y = lerp(y, n ? -7.6 : -2.4, kn);
    limb(c, hx, hipY, kx, ky, x, y, 7.4, 5.4, 3.7, n ? SKIN : "#1c1b29", n ? s : 0);
    band(c, lerp(kx, x, 0.86), lerp(ky, y, 0.86), x - kx, y - ky, 4.6, 1.8);
    // the foot, in a gilded sandal; it comes down flat
    c.save(); c.translate(x, y + 2.2); const tw = lerp(s, off * 0.62, tn); c.scale(tw, 1); c.rotate(-fy * 0.3 * m * (fx < 0.4 ? -1.2 : 0.6) + (n ? ease(g.kneel) * 0.95 : 0));
    c.fillStyle = INK; c.beginPath(); c.roundRect(-3.7, -3.1, 11.6, 4.2, 1.7); c.fill(); c.fillStyle = n ? SKIN : "#1c1b29"; c.beginPath(); c.moveTo(-2.8, -0.4); c.lineTo(-2.6, -2.4); c.lineTo(1.4, -2.6); c.quadraticCurveTo(5, -2, 7, -0.7); c.lineTo(7, -0.4); c.closePath(); c.fill(); c.fillStyle = GOLD; c.fillRect(-3, -0.5, 10.2, 0.95); c.strokeStyle = GOLDD; c.lineWidth = 0.8; c.beginPath(); c.moveTo(2.4, -2.3); c.lineTo(4.4, -0.4); c.stroke(); c.restore();
  };
  leg(0); leg(1);
  c.save(); c.translate(0, hipY + 30); c.translate(0, -30); c.rotate(lean + sway); c.translate(0, 30);
  const sx = lerp(0.8, 1, tn), shY = -48.6 + br * 0.5 - g.up * 1.8 + g.hang * 1.6, sh = 10 * sx;
  // ---- the arms: swung as he stomps, or thrown up, elbows out, palms to heaven
  /** The same arms in the tribute: the hands go where he means them, whatever his back is doing. */
  const alms = (n: number, far: boolean, ex: number, ey: number, hx: number, hy: number) => {
    const off = n ? 1 : -1, o = ease(g.offer), near = !far, q = near ? ease(g.heart) * (1 - o) : 0, a = lean + sway, ca = Math.cos(a), sa = Math.sin(a), [wx, wy] = offered(g, near ? 1 : 0, hipY), dx = wx, dy = wy - hipY, px = dx * ca + dy * sa, py = -30 - dx * sa + dy * ca, x0 = lerp(off * (sh - 0.4), s * (near ? 3.4 : 2), o);
    const tx = lerp(lerp(hx, s * 0.6, q), px, o), ty = lerp(lerp(hy, -44.4, q), py, o), [jx, jy] = joint(x0, shY, tx, ty, 11.6, 11.6, o > 0 ? s : -s), w = Math.max(q, o), kx = lerp(ex, jx, w), ky = lerp(ey, jy, w), f = far ? "#1c1b29" : SKIN;
    limb(c, x0, shY, kx, ky, tx, ty, 5.8, 4.7, 3.5, f, far ? 0 : off); band(c, lerp(x0, kx, 0.55), lerp(shY, ky, 0.55), kx - x0, ky - shY, 5.6, 2.2); band(c, lerp(kx, tx, 0.82), lerp(ky, ty, 0.82), tx - kx, ty - ky, 4.6, 2.8);
    if (o > 0.4) { c.save(); c.translate(tx, ty); c.rotate(-a); palm(c, 0, 0, s); c.restore(); } else hand(c, tx, ty - 1.4 * w, 0, 0, off);
  };
  const arm = (n: number, far: boolean) => {
    const off = n ? 1 : -1, sw = Math.sin(g.ph + (n ? 0 : Math.PI)) * m * s, up = ease(g.up), jit = Math.sin(g.t * 26 + n * 2) * g.shake * 0.9;
    const ex0 = off * (sh + 1.6 + tn * 1.8) - sw * 5 * side + g.hang * off * -0.8, ey0 = -37.6 + Math.abs(sw) * 0.8 + g.hang, hx0 = ex0 + s * side * (3 + Math.max(0, -sw) * 5) + off * tn * 1.4, hy0 = -27.6 - Math.max(0, -sw) * 5 * side + g.hang * 1.6;
    const ex = lerp(ex0, off * (sh + 9), up), ey = lerp(ey0, -42.6 + jit * 0.3, up), hx = lerp(hx0, off * (sh + 15.6), up) + jit * 0.4, hy = lerp(hy0, -57.4, up) + jit;
    if (g.offer > 0.001 || g.heart > 0.001) { alms(n, far, ex, ey, hx, hy); return; }
    // on the way up they come through in front of him, not through his sides
    const arc = Math.sin(up * Math.PI) * 4; const f = far ? "#1c1b29" : SKIN;
    limb(c, off * (sh - 0.4), shY, ex + off * arc * 0.4, ey, hx + off * arc, hy, 5.8, 4.7, 3.5, f, far ? 0 : off);
    band(c, lerp(off * (sh - 0.4), ex, 0.55), lerp(shY, ey, 0.55), ex - off * sh, ey - shY, 5.6, 2.2); band(c, lerp(ex, hx + off * arc, 0.82), lerp(ey, hy, 0.82), hx + off * arc - ex, hy - ey, 4.6, 2.8);
    hand(c, hx + off * arc, hy - up * 2, up > 0.35 ? off * 0.62 : 0, up, off > 0 ? 1 : -1);
  };
  const farArm = tn > 0.5 ? -1 : s > 0 ? 0 : 1; if (farArm >= 0) arm(farArm, true);
  // ---- the linen kilt: it swings behind his stride
  // (it hangs from his belt, not from his back; and when he kneels it lies over his thighs, down to the floor)
  { const kw = lerp(6.6, 7.6, tn), fl = lerp(9.4, 11, tn), sg = Math.sin(g.ph * 2) * 0.8 * m, hem = -14.4 + g.duck, kn = ease(g.kneel) * side, k = new Path2D(), F = s * kn; c.save(); c.translate(0, -30); c.rotate(-(lean - still) * 0.86); c.translate(0, 30);
    // front and back edge: a = toward the side he faces when kn > 0
    const rx1 = fl + sg + side * m * 2, lx1 = -fl + sg - side * m * 2, fr = [14.6, -30.6, 14, -21.4], bk = [-8.6, -15.4], R = F > 0, hx1 = lerp(rx1, R ? fr[2] : -bk[0], kn), hy1 = lerp(hem, R ? fr[3] : bk[1], kn), hx0 = lerp(lx1, R ? bk[0] : -fr[2], kn), hy0 = lerp(hem, R ? bk[1] : fr[3], kn);
    k.moveTo(-kw + 0.4, -32.6); k.lineTo(kw - 0.4, -32.6); k.quadraticCurveTo(lerp(kw + 1.4, R ? fr[0] : 9.4, kn), lerp(-26, R ? fr[1] - 3 : -24, kn), hx1, hy1); k.quadraticCurveTo(lerp(0, s * 3, kn), lerp(hem + 2.4, -13.6, kn), hx0, hy0); k.quadraticCurveTo(lerp(-kw - 1.4, R ? -9.4 : -fr[0], kn), lerp(-26, R ? -24 : fr[1] - 3, kn), -kw + 0.4, -32.6);
    put(c, k, LINEN); c.save(); c.clip(k); c.strokeStyle = LINEND; c.lineWidth = 0.7; c.beginPath(); for (let i = -4; i <= 4; i++) { if (!i) continue; const u = (i + 4) / 8; c.moveTo(i * 1.4, -31.4); c.quadraticCurveTo(lerp(i * 1.9, lerp(hx0, hx1, u) * 0.7, kn), lerp(-24, -26, kn), lerp(i * 2.2 + sg, lerp(hx0, hx1, u), kn), lerp(hem + 0.6, lerp(hy0, hy1, u) + 2, kn)); } c.stroke(); c.restore();
    if (g.back && tn > 0.5) { c.lineCap = "round"; for (const [w, f] of [[2.8, INK], [1.5, "#57536e"]] as const) { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.moveTo(0, -31); c.quadraticCurveTo(Math.sin(g.ph) * 1.6 * m, -22, Math.sin(g.ph - 0.6) * 2.4 * m, -11); c.stroke(); } c.fillStyle = INK; c.beginPath(); c.ellipse(Math.sin(g.ph - 0.6) * 2.4 * m, -9.6, 1.6, 3, 0, 0, TAU); c.fill(); } else { c.save(); c.translate(s * side * (2.4 + kn * 1.2), 0); c.translate(0, -31); c.rotate(-s * kn * 0.42); c.scale(1, lerp(1, 0.86, kn)); c.translate(0, 31); put(c, APRON, GOLD, 1.3); c.fillStyle = LAPIS; for (let i = 0; i < 4; i++) c.fillRect(-2.2 - i * 0.2, -29 + i * 3.4, 4.4 + i * 0.4, 1.4); c.fillStyle = RED; for (let i = 0; i < 3; i++) c.fillRect(-2.3 - i * 0.2, -27.2 + i * 3.4, 4.6 + i * 0.4, 0.8); c.restore(); } c.restore(); }
  // ---- the chest
  c.save(); c.scale(sx, 1); c.translate(0, br * 0.4 + g.hang * 0.8);
  const gr = c.createLinearGradient(-11, 0, 11, 0); gr.addColorStop(0, s > 0 ? "#1b1a28" : "#3a3b58"); gr.addColorStop(0.5, SKIN); gr.addColorStop(1, s > 0 ? "#3a3b58" : "#1b1a28"); put(c, TORSO, gr);
  c.strokeStyle = "#454668"; c.lineWidth = 0.8; c.lineCap = "round"; c.stroke(g.back && tn > 0.5 ? SPINE : CHEST);
  put(c, COLLAR, GOLD, 1.4); c.save(); c.clip(COLLAR); for (const [r, w, f] of [[8.4, 1.8, LAPIS], [6, 1.5, RED], [3.8, 1.6, TEAL]] as const) { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.ellipse(0, -53, r * 1.02, r, 0, 0, Math.PI); c.stroke(); } c.restore();
  c.fillStyle = INK; c.fillRect(-6.9, -34, 13.8, 3.6); c.fillStyle = GOLD; c.fillRect(-6.2, -33.4, 12.4, 2.4); c.fillStyle = LAPIS; for (let i = -2; i <= 2; i++) c.fillRect(i * 2.4 - 0.6, -32.9, 1.2, 1.4);
  c.restore();
  // ---- the head
  c.save(); c.translate(s * side * 1.4, -56.6 + br * 0.4 + g.hang * 1.6 + g.nod * 1.4 + g.duck * (1.6 + 5 * tn)); c.rotate(g.tilt * 0.3 - lean * 0.4 + s * side * g.bow * 0.62);
  head: {
  const f = g.face, front = f > 0.5; c.save(); if (front) { cloth(c, -6.2, 6.2, -3, 9.6, 1.4); } else { c.scale(g.look, 1); cloth(c, -6.4, 0.6, -2, 9.8, 1); } c.restore();
  limb(c, 0, 4, 0, 1, 0, -1, 6, 6, 6, DEEP, 0);
  if (front) {
    c.save(); c.scale(lerp(0.6, 1, (f - 0.5) * 2), 1); c.translate(0, g.nod * 1.6);
    for (let e = -1; e <= 1; e += 2) { c.save(); c.scale(e, 1); c.translate(3.7, -5.6); c.rotate(0.12 + g.ears * 1.05 + Math.sin(g.t * 1.3 + e) * 0.02); put(c, FEAR, SKIN); c.fillStyle = "#54486a"; c.fill(FEARIN); c.strokeStyle = GOLD; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-2.7, -1.6); c.lineTo(2.4, -1.6); c.stroke(); c.restore(); }
    if (g.back) { c.restore(); cloth(c, -6, 6, -7.4, 10.4, 2); c.restore(); break head; }
    put(c, FHEAD, SKIN); c.fillStyle = "#33334c"; c.fill(FMUZ); c.strokeStyle = RIM; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-1.2, -5.6); c.quadraticCurveTo(-1.6, -1, -1.4, 3.6); c.stroke();
    if (g.jaw > 0.05) { c.fillStyle = "#7c2430"; c.beginPath(); c.ellipse(0, 8.7, 1.7, 0.5 + g.jaw * 1.9, 0, 0, TAU); c.fill(); c.fillStyle = LINEN; c.beginPath(); c.moveTo(-1.4, 8.2); c.lineTo(-0.7, 9.8); c.lineTo(-0.3, 8.2); c.moveTo(1.4, 8.2); c.lineTo(0.7, 9.8); c.lineTo(0.3, 8.2); c.fill(); }
    c.fillStyle = INK; c.beginPath(); c.moveTo(-1.8, 6); c.quadraticCurveTo(0, 5, 1.8, 6); c.quadraticCurveTo(1.2, 7.9, 0, 8); c.quadraticCurveTo(-1.2, 7.9, -1.8, 6); c.fill(); c.fillStyle = "rgba(190,200,255,.8)"; c.fillRect(-0.9, 6, 0.9, 0.5);
    for (let e = -1; e <= 1; e += 2) eye(c, e * 3.05, -2, e, g, true);
    c.restore();
  } else {
    c.save(); c.scale(g.look * lerp(1, 0.72, f * 2), 1); c.rotate(g.nod * 0.3);
    c.save(); c.translate(-3, -5); c.rotate(-g.ears * 0.8 - 0.06); c.translate(3, 5); put(c, EARA, DEEP); c.restore();
    c.save(); c.translate(0.6, -5); c.rotate(-g.ears * 0.6 + Math.sin(g.t * 1.3) * 0.02); c.translate(-0.6, 5); put(c, EARB, SKIN); c.fillStyle = "#54486a"; c.fill(EARIN); c.strokeStyle = GOLD; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-1.4, -7.4); c.lineTo(3.3, -7); c.stroke(); c.restore();
    if (g.jaw > 0.05) { c.save(); c.translate(3, 3.6); c.rotate(g.jaw * 0.3); c.translate(-3, -3.6); put(c, JAW, DEEP, 1.2); c.restore(); }
    put(c, HEAD, SKIN); c.strokeStyle = RIM; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, -5.6); c.quadraticCurveTo(3, -4.6, 4.6, -2.8); c.quadraticCurveTo(9, -2.2, 12.6, -1); c.stroke(); c.strokeStyle = DEEP; c.lineWidth = 0.7; c.beginPath(); c.moveTo(5, 2.4); c.quadraticCurveTo(9.4, 1.6, 13.6, 1.4); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.ellipse(14, -0.1, 1.3, 1.1, 0.4, 0, TAU); c.fill(); c.fillStyle = "rgba(190,200,255,.8)"; c.fillRect(13.5, -0.9, 0.8, 0.45);
    eye(c, 2, -1.8, 1, g, false);
    c.restore();
  }
  c.restore();
  }
  if (tn > 0.5) { arm(0, false); arm(1, false); } else arm(s > 0 ? 1 : 0, false);
  c.restore();
  if (g.gift > 0.01) { const [x, y] = offered(g, 0, hipY); feather(c, x + s * 1.6, y, g.gift, g.t, s); }
}
/** The eye of a god: amber, ringed with gold paint that runs back in a tail. */
function eye(c: C, x: number, y: number, s: number, g: God, small: boolean) {
  c.save(); c.translate(x, y); c.scale(s, 1); const k = small ? 0.86 : 1; c.scale(k, k);
  c.strokeStyle = GOLD; c.lineWidth = 0.75; c.lineCap = "round"; c.beginPath(); if (small) { c.moveTo(1.6, 0.3); c.lineTo(3.4, 1.4); } else { c.moveTo(-1.8, 0.2); c.lineTo(-5, 1.2); } c.moveTo(-2, -1.9 - g.brow * 1.5); c.quadraticCurveTo(0, -3 - g.brow * 1.9, 2.1, -1.7 - g.brow * 1.2); c.stroke();
  const o = g.blink > 0.5 ? 0.12 : 1 + g.brow * 0.3; c.fillStyle = GOLD; c.beginPath(); c.ellipse(0, 0, 2.3, 1.75 * o, 0, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.ellipse(0, 0, 1.85, 1.3 * o, 0, 0, TAU); c.fill(); c.fillStyle = "#ffb638"; c.beginPath(); c.ellipse(small ? 0 : 0.3, 0, 1.15, 1.15 * o, 0, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.ellipse(small ? 0 : 0.4, 0, 0.45, 0.8 * o, 0, 0, TAU); c.fill(); c.fillStyle = "#fff"; c.fillRect(small ? 0.2 : 0.7, -0.8 * o, 0.45, 0.45); c.restore();
}
