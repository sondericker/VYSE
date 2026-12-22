// The cast and the scenery of the opening, drawn as a shadow play: VYSE and the creatures of the desert
// in silhouette against a painted dusk, rim-lit by whatever light is nearest. Used by src/ui/intro.ts.
import { makeCanvas, type C } from "../ui/common";
import { drawFlame as tongue, glow } from "./sprites";
import { FONT_MONO, rng } from "./theme";

const TAU = Math.PI * 2;
export const INK = "#150b13";        // the shadow-play black: a little warm, a little violet
export const SCARF = "#b3262c";      // his one colour, as in the game

// ---------------------------------------------------------------- pre-rendered layers

const LAYERS = new Map<string, HTMLCanvasElement>();
/** A static picture of w x h stage units, painted once at the window's scale and kept. Draw it with stage units. */
export function layer(key: string, w: number, h: number, u: number, paint: (g: C) => void): HTMLCanvasElement {
  const k = `${key}@${u.toFixed(4)}`;
  let cv = LAYERS.get(k);
  if (!cv) {
    for (const old of LAYERS.keys()) if (old.startsWith(key + "@")) LAYERS.delete(old);
    const [cvs, g] = makeCanvas(w * u, h * u);
    g.scale(u, u);
    paint(g);
    LAYERS.set(k, cvs);
    cv = cvs;
  }
  return cv;
}

// ---------------------------------------------------------------- VYSE

export interface Hand { x: number; y: number }
export interface Pose {
  walk?: number;      // phase of the stride (radians); undefined = standing
  stride?: number;    // how far a foot reaches, fore and aft
  lift?: number;      // how high a foot comes up
  facing?: number;    // 1 east, -1 west
  lean?: number;      // radians about the hip, forward positive
  squash?: number;    // 1 normal, < 1 squashed, > 1 stretched
  crouch?: number;    // 0..1
  bob?: number;       // a hop, in his own units
  front?: Hand;       // hand targets, from the hip, in the torso's frame; or a natural swing
  back?: Hand;
  frontBend?: number; // which way the elbows go: -1 down and back, 1 up and out
  backBend?: number;
  torch?: boolean;    // a torch in the front hand
  torchBack?: boolean; // a torch in the back hand instead, held behind him
  torchAng?: number;  // its tilt, forward positive
  hat?: boolean;      // on his head (default true)
  hatTilt?: number;
  hatLift?: number;
  head?: number;      // radians: negative looks up
  eye?: number;       // 1 open, 0 squeezed shut, > 1 wide
  soot?: number;      // 0..1: whiskers blown out by the blast
  vx?: number;        // how fast he is going, for the coat tails and the scarf
  spread?: number;    // feet apart when standing
}
export interface Rim { dx: number; dy: number; color: string }
export interface Placed { flame: [number, number]; hat: [number, number]; head: [number, number]; mouth: [number, number] }

/** Where a two-part limb bends. dir 1: forward of the line from a to b (knees), -1: behind (elbows). */
function joint(ax: number, ay: number, bx: number, by: number, L: number, dir: number): [number, number] {
  const dx = bx - ax, dy = by - ay, D = Math.hypot(dx, dy) || 0.01, d = Math.min(D, 2 * L - 0.01);
  const h = Math.sqrt(Math.max(0, L * L - (d * d) / 4));
  return [ax + dx / 2 + dir * (dy / D) * h, ay + dy / 2 - dir * (dx / D) * h];
}

/** Distance covered for one radian of stride, so feet stay planted: use walk = distance / strideRate(...). */
export const strideRate = (stride: number, k: number) => (2 * stride * k) / Math.PI;

/**
 * Colonel Howard Vyse in silhouette: a portly man on thin legs, a stovepipe hat, mutton-chop whiskers and a
 * handlebar moustache, coat tails and a red scarf that trail a moment behind him. x, y are his feet;
 * at k = 1 he is about 100 units from boot to hat. If rim is given, a lit edge is drawn first, offset.
 */
export function drawVyse(c: C, x: number, y: number, k: number, p: Pose, now: number, rim?: Rim, ink = INK, scarf = SCARF): Placed {
  const f = p.facing ?? 1, cr = p.crouch ?? 0, sq = p.squash ?? 1;
  const walking = p.walk !== undefined, w = p.walk ?? 0, A = p.stride ?? 9, lift = p.lift ?? 5;
  const bob = (walking ? (Math.abs(Math.cos(w)) - 0.4) * 1.8 : 0) + (p.bob ?? 0);
  const hipY = -30 + cr * 11 - bob, lean = p.lean ?? 0, vx = p.vx ?? 0;
  const spread = p.spread ?? 3.2;
  const feet: [number, number][] = [0, 1].map((i) => {
    if (!walking) return [(i ? -1 : 1) * (spread + cr * 3), 0] as [number, number];
    const ph = w + i * Math.PI;
    return [Math.sin(ph) * A, -Math.max(0, Math.cos(ph)) * lift] as [number, number];
  });
  const base = c.getTransform();
  const out: Placed = { flame: [NaN, NaN], hat: [NaN, NaN], head: [NaN, NaN], mouth: [NaN, NaN] };
  const at = (px: number, py: number): [number, number] => {
    const d = c.getTransform().transformPoint(new DOMPoint(px, py));
    const s = base.inverse().transformPoint(d);
    return [s.x, s.y];
  };
  const blink = (now * 0.37 + x * 0.001) % 1 > 0.955;
  const eye = p.eye ?? 1;
  // the trailing things
  const tl = Math.max(-4, Math.min(7, vx * 0.035)) + Math.sin(now * 2.6) * 0.5 + (walking ? Math.sin(w * 2) * 1.2 : 0);
  const sw = Math.min(1, Math.abs(vx) / 140);

  const pass = (fill: string, scarfFill: string, detail: boolean) => {
    c.save();
    c.translate(x, y);
    c.scale((k * f) / Math.sqrt(sq), k * sq);
    c.fillStyle = fill; c.strokeStyle = fill; c.lineCap = "round"; c.lineJoin = "round";
    // legs, thin as a heron's, and pointed boots
    c.lineWidth = 4.3;
    for (const [fx, fy] of feet) {
      const [kx, ky] = joint(0.5, hipY, fx, fy - 1.6, 15.6, 1);
      c.beginPath(); c.moveTo(0.5, hipY); c.lineTo(kx, ky); c.lineTo(fx, fy - 1.6); c.stroke();
      c.beginPath(); c.moveTo(fx - 2.6, fy - 3.6); c.lineTo(fx + 1.8, fy - 3.6);
      c.quadraticCurveTo(fx + 7, fy - 2.6, fx + 7.2, fy); c.lineTo(fx - 3, fy); c.closePath(); c.fill();
    }
    // everything above the hip leans
    c.translate(0, hipY); c.rotate(lean);
    const SB: Hand = { x: -2.5, y: -27 }, SF: Hand = { x: 3, y: -27 };
    const swing = walking ? Math.sin(w) : 0;
    const fh: Hand = p.front ?? (p.torch ? { x: 13, y: -15 } : { x: SF.x + 2 - swing * 7, y: SF.y + 22 });
    const bh: Hand = p.back ?? { x: SB.x + 1 + swing * 7, y: SB.y + 22 };
    const arm = (s: Hand, h: Hand, bend: number) => {
      const [ex, ey] = joint(s.x, s.y, h.x, h.y, 12.4, bend);
      c.lineWidth = 3.6; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(ex, ey); c.lineTo(h.x, h.y); c.stroke();
      c.beginPath(); c.arc(h.x, h.y, 2.3, 0, TAU); c.fill();
    };
    // the scarf's tail, behind him: hanging when he stands, streaming when he goes
    {
      const ang = Math.PI / 2 + 0.35 + sw * 1.05 + (vx < 0 ? -0.6 : 0) * sw;
      const L = 16, pts: [number, number][] = [];
      for (let i = 0; i <= 8; i++) {
        const s = i / 8, wv = Math.sin(now * (6 + sw * 6) - s * 5) * s * (1.2 + sw * 2.4);
        const a = ang + s * 0.25 * (1 - sw);
        pts.push([-3.5 + Math.cos(a) * L * s - Math.sin(a) * wv, -30 + Math.sin(a) * L * s + Math.cos(a) * wv]);
      }
      c.fillStyle = scarfFill;
      c.beginPath();
      pts.forEach(([px, py], i) => { const wd = 1.8 - (i / 8) * 0.5; i ? c.lineTo(px, py - wd) : c.moveTo(px, py - wd); });
      const [lx, ly] = pts[8];
      c.lineTo(lx + 1, ly + 1.6); c.lineTo(lx - 0.6, ly + 0.6);
      for (let i = 8; i >= 0; i--) { const [px, py] = pts[i], wd = 1.8 - (i / 8) * 0.5; c.lineTo(px, py + wd); }
      c.closePath(); c.fill();
      c.fillStyle = fill;
    }
    const torchIn = (hd: Hand) => {
      const a = p.torchAng ?? 0.28, tx = hd.x + Math.sin(a) * 17, ty = hd.y - Math.cos(a) * 17;
      c.lineWidth = 2.6; c.beginPath(); c.moveTo(hd.x - Math.sin(a) * 3, hd.y + Math.cos(a) * 3); c.lineTo(tx, ty); c.stroke();
      c.lineWidth = 3.8; c.beginPath(); c.moveTo(tx - Math.sin(a) * 2.6, ty + Math.cos(a) * 2.6); c.lineTo(tx, ty); c.stroke();
      if (detail) out.flame = at(tx + Math.sin(a) * 1.5, ty - 1.5);
    };
    if (p.torchBack) torchIn(bh);
    arm(SB, bh, p.backBend ?? -1);
    // the frock coat: a good dinner's worth of waistcoat, and tails
    c.beginPath();
    c.moveTo(-5.5, -31);
    c.bezierCurveTo(-10, -26, -10.5, -12, -8.5, -1);
    c.quadraticCurveTo(-11 - tl * 0.5, 8, -13.5 - tl, 15.5 - Math.abs(tl) * 0.3);
    c.lineTo(-4.5 - tl * 0.5, 16 - Math.abs(tl) * 0.2);
    c.lineTo(-1, 3.5);
    c.lineTo(7, 3);
    c.bezierCurveTo(13.5, -3, 15, -14, 10.5, -23);
    c.quadraticCurveTo(7.5, -30, 2, -31.5);
    c.closePath(); c.fill();
    // the scarf about his neck
    c.fillStyle = scarfFill;
    c.beginPath(); c.ellipse(1.2, -31, 5.6, 2.5, -0.12, 0, TAU); c.fill();
    c.fillStyle = fill;
    // the head, which can look up after a hat
    c.save();
    c.translate(1.5, -32); c.rotate(p.head ?? 0); c.translate(1, -5.8);
    c.beginPath(); c.arc(0, 0, 6.4, 0, TAU); c.fill();
    // a nose with opinions
    c.beginPath(); c.moveTo(4.4, -3.2); c.quadraticCurveTo(10.8, -1.8, 8.6, 2); c.quadraticCurveTo(6.6, 3.3, 4.6, 2.2); c.closePath(); c.fill();
    // the handlebar moustache, its end waxed up into a curl
    c.beginPath(); c.moveTo(3.6, 2.2); c.quadraticCurveTo(8, 5.8, 11.6, 3.4); c.quadraticCurveTo(13.6, 1.8, 12.4, 0.2);
    c.quadraticCurveTo(12.9, 2.4, 10.7, 2.9); c.quadraticCurveTo(7.6, 3.5, 5.2, 1.6); c.closePath(); c.fill();
    // mutton chops, the pride of the regiment (and after the blast, rather less so)
    const so = p.soot ?? 0;
    c.beginPath(); c.moveTo(-1.5, -3.2);
    c.quadraticCurveTo(-5.8 - so * 3, 0.5, -5 - so * 3, 6 + so * 2);
    c.lineTo(-2.8, 4.6 - so); c.lineTo(-2.4 - so * 1.5, 9 + so * 3); c.lineTo(-0.2, 6); c.lineTo(1.6 + so, 9 + so * 2.5);
    c.quadraticCurveTo(3, 5.5, 3.6, 2.6); c.closePath(); c.fill();
    if (so > 0) { c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 5; i++) { const a = -0.6 + i * 0.5; c.moveTo(-4, -4); c.lineTo(-4 + Math.cos(a + Math.PI) * (4 + so * 3), -4 + Math.sin(a + Math.PI) * (3 + so * 3)); } c.stroke(); }
    if (detail) {
      out.head = at(0, 0); out.mouth = at(9, 4);
      // the eye: the one bright thing in a shadow
      if (eye > 0.05 && !blink) {
        c.fillStyle = "rgba(255,244,222,0.95)";
        c.beginPath(); c.ellipse(3.6, -1.9, 1.05 * Math.min(1.4, eye), 1.25 * Math.min(1.5, eye), 0, 0, TAU); c.fill();
        if (eye > 1.2) { c.fillStyle = fill; c.beginPath(); c.arc(4, -1.9, 0.45, 0, TAU); c.fill(); }
      } else if (eye <= 0.05 && eye >= 0) {
        c.strokeStyle = "rgba(255,236,210,0.8)"; c.lineWidth = 0.75;
        c.beginPath(); c.moveTo(2.4, -2.6); c.lineTo(4.2, -1.7); c.lineTo(2.6, -0.9); c.stroke();
      }
      c.fillStyle = fill; c.strokeStyle = fill;
    }
    // the hat
    c.translate(0.3, -5.6 - (p.hatLift ?? 0)); c.rotate(-0.1 + (p.hatTilt ?? 0));
    if (detail) out.hat = at(0, 0);
    if (p.hat !== false) hatShape(c);
    c.restore();
    // the front arm, and the torch in it
    const bend = p.frontBend ?? (p.torch && !p.front ? -1 : -1);
    arm(SF, fh, bend);
    if (p.torch) torchIn(fh);
    c.restore();
  };
  if (rim) { c.save(); c.translate(rim.dx, rim.dy); pass(rim.color, rim.color, false); c.restore(); }
  pass(ink, scarf, true);
  return out;
}

function hatShape(c: C) {
  c.beginPath(); c.ellipse(0, 0, 11, 1.9, 0, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(-6.8, 0.5); c.lineTo(-7.7, -21); c.quadraticCurveTo(0, -23.4, 7.7, -21); c.lineTo(6.8, 0.5); c.closePath(); c.fill();
}

/** The top hat on its own, flying. (x, y) is the middle of the brim, k his scale. */
export function drawHat(c: C, x: number, y: number, k: number, rot: number, rim?: Rim, ink = INK) {
  for (const [col, dx, dy] of rim ? [[rim.color, rim.dx, rim.dy], [ink, 0, 0]] as const : [[ink, 0, 0]] as const) {
    c.save(); c.translate(x + dx, y + dy); c.scale(k, k); c.rotate(rot); c.fillStyle = col; hatShape(c); c.restore();
  }
}

/** A torch flame: the game's three tongues of fire, in a warm glow. */
export function torchFlame(c: C, x: number, y: number, r: number, now: number, glowK = 1, seed = 0) {
  if (isNaN(x)) return;
  const fl = 0.9 + 0.1 * Math.sin(now * 23 + seed) * Math.sin(now * 7.3 + 1);
  if (glowK > 0) {
    glow(c, x, y - r * 0.6, r * 9 * fl * glowK, [255, 170, 80], 0.32 * glowK);
    glow(c, x, y - r * 0.5, r * 3.2 * fl, [255, 220, 150], 0.45);
  }
  tongue(c, x, y, r, now, seed);
}

// ---------------------------------------------------------------- the keg

/** A powder keg lying on its side, rolling: seen end-on, a round lid that turns. */
export function kegRolling(c: C, x: number, y: number, k: number, roll: number, rim?: Rim, ink = INK) {
  const r = 10;
  for (const [col, dx, dy] of rim ? [[rim.color, rim.dx, rim.dy], [ink, 0, 0]] as const : [[ink, 0, 0]] as const) {
    c.save(); c.translate(x + dx, y - r * k + dy); c.scale(k, k); c.rotate(roll);
    c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    if (col === ink) {
      // the lid's planks and hoop, in a shade just off black, so you can see it turn
      c.strokeStyle = "rgba(255,200,160,0.14)"; c.lineWidth = 1;
      c.beginPath(); c.arc(0, 0, r - 2.2, 0, TAU); c.stroke();
      c.beginPath(); for (const q of [-3.6, 0, 3.6]) { c.moveTo(q, -Math.sqrt(64 - q * q)); c.lineTo(q, Math.sqrt(64 - q * q)); } c.stroke();
      c.fillStyle = "rgba(255,210,170,0.5)"; c.beginPath(); c.arc(0, -6, 1.1, 0, TAU); c.fill();
    }
    c.restore();
  }
}

/** The keg standing, seen side on and lit: staves, iron hoops, XXX, and a fuse coming out of the bung. */
export function kegStanding(c: C, x: number, y: number, k: number, now: number, o: { squash?: number; light?: number } = {}) {
  const sq = o.squash ?? 1, L = o.light ?? 1;
  c.save(); c.translate(x, y); c.scale(k / Math.sqrt(sq), k * sq);
  // contact shadow
  c.fillStyle = "rgba(10,4,8,0.45)"; c.beginPath(); c.ellipse(1, 0, 14, 2.6, 0, 0, TAU); c.fill();
  const body = new Path2D("M-9 -24Q-12.5 -12 -9 0L9 0Q12.5 -12 9 -24Z");
  const g = c.createLinearGradient(-11, 0, 11, 0);
  g.addColorStop(0, "#2a160c"); g.addColorStop(0.3, L > 0.5 ? "#a2683a" : "#5a3820"); g.addColorStop(0.55, "#6e4424"); g.addColorStop(1, "#1e0f08");
  c.fillStyle = g; c.fill(body);
  c.save(); c.clip(body);
  c.strokeStyle = "rgba(20,8,4,0.55)"; c.lineWidth = 0.6;
  c.beginPath(); for (const q of [-6, -2.4, 1.4, 5.2]) { c.moveTo(q * 0.92, -24); c.quadraticCurveTo(q * 1.28, -12, q * 0.92, 0); } c.stroke();
  // the hoops
  for (const hy of [-20.5, -15, -9, -3.5]) {
    c.fillStyle = "#1a1210"; c.fillRect(-13, hy - 1, 26, 2);
    c.fillStyle = "rgba(255,210,160,0.35)"; c.fillRect(-13, hy - 1, 26, 0.5);
  }
  c.restore();
  // XXX, painted on by somebody careful
  c.fillStyle = "rgba(240,226,196,0.85)"; c.font = `800 5.2px ${FONT_MONO}`; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText("XXX", 0.5, -12.2);
  // the lid and its bung
  c.fillStyle = "#3a2214"; c.beginPath(); c.ellipse(0, -24, 9, 1.6, 0, 0, TAU); c.fill();
  c.fillStyle = "#170c06"; c.fillRect(-1.2, -26.4, 2.4, 2.6);
  c.restore();
}

// ---------------------------------------------------------------- the desert's creatures

/** A camel lying down (couched), chewing. Facing s. Its head lifts to watch when watch > 0. */
export function camel(c: C, x: number, y: number, k: number, s: number, now: number, watch: number, rim?: Rim, ink = INK) {
  const chew = Math.max(0, Math.sin(now * 7.5)) * 1.1, flick = Math.max(0, Math.sin(now * 1.7) - 0.85) * 8;
  const neck = -0.15 * watch + Math.sin(now * 0.9) * 0.04;
  for (const [col, dx, dy] of rim ? [[rim.color, rim.dx, rim.dy], [ink, 0, 0]] as const : [[ink, 0, 0]] as const) {
    c.save(); c.translate(x + dx, y + dy); c.scale(k * s, k); c.fillStyle = col; c.strokeStyle = col; c.lineCap = "round"; c.lineJoin = "round";
    // body and hump
    c.beginPath(); c.moveTo(-30, 0);
    c.bezierCurveTo(-35, -10, -30, -22, -19, -25);
    c.bezierCurveTo(-11, -40, 4, -39, 9, -24);
    c.bezierCurveTo(15, -21, 22, -10, 21, 0); c.closePath(); c.fill();
    // folded knees
    c.beginPath(); c.ellipse(-20, -1.5, 6, 3, 0, 0, TAU); c.ellipse(14, -1.5, 6, 3, 0, 0, TAU); c.fill();
    // tail
    c.lineWidth = 1.8; c.beginPath(); c.moveTo(-31, -15); c.quadraticCurveTo(-35, -9, -33 - flick * 0.3, -4 + flick * 0.1); c.stroke();
    // the neck, out and up in its long S, and the head
    c.save(); c.translate(15, -17); c.rotate(neck);
    c.beginPath(); c.moveTo(4, 6); c.quadraticCurveTo(18, 4, 19, -16); c.lineTo(13, -19); c.quadraticCurveTo(12, -4, -5, -6); c.closePath(); c.fill();
    c.translate(16.5, -18); c.rotate(-neck * 0.5 + 0.1);
    c.beginPath(); c.moveTo(-4, -3); c.quadraticCurveTo(1, -7.5, 8, -5.5); c.lineTo(13.5, -3.2); c.quadraticCurveTo(15.8, -1, 13.5, 1.2);
    c.lineTo(10, 2 + chew); c.lineTo(5, 2.4 + chew * 0.6); c.quadraticCurveTo(0, 4, -3, 3); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-1.5, -4.5); c.lineTo(-3.5, -8.5 - flick * 0.15); c.lineTo(0.5, -5.5); c.fill();
    if (col === ink) { c.fillStyle = "rgba(255,230,200,0.6)"; c.beginPath(); c.arc(4.5, -3.2, 0.7, 0, TAU); c.fill(); }
    c.restore();
    c.restore();
  }
}

/**
 * A jackal sitting up, facing s: tall ears, long snout, a tail curled about its feet.
 * tilt cocks its head (curious); ear 0..1 flattens its ears.
 */
export function jackal(c: C, x: number, y: number, k: number, s: number, now: number, tilt: number, ear: number, rim?: Rim, ink = INK) {
  const tw = Math.max(0, Math.sin(now * 2.3) - 0.9) * 4, wag = Math.sin(now * 1.4) * 1.2;
  for (const [col, dx, dy] of rim ? [[rim.color, rim.dx, rim.dy], [ink, 0, 0]] as const : [[ink, 0, 0]] as const) {
    c.save(); c.translate(x + dx, y + dy); c.scale(k * s, k); c.fillStyle = col; c.strokeStyle = col; c.lineCap = "round"; c.lineJoin = "round";
    // haunch, chest, forelegs
    c.beginPath(); c.ellipse(-5, -8, 9, 8, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-10, -12); c.quadraticCurveTo(-4, -26, 3, -27); c.lineTo(6, -18); c.quadraticCurveTo(6, -8, 4, -2); c.lineTo(-6, -2); c.closePath(); c.fill();
    c.lineWidth = 2.4; c.beginPath(); c.moveTo(3, -12); c.lineTo(4.5, -0.8); c.moveTo(0.5, -12); c.lineTo(1.5, -0.8); c.stroke();
    c.beginPath(); c.ellipse(5.4, -0.8, 2, 0.9, 0, 0, TAU); c.fill();
    // the tail, curled round in front
    c.lineWidth = 3.4; c.beginPath(); c.moveTo(-12, -3); c.quadraticCurveTo(-8, 1, 0, 0.2); c.quadraticCurveTo(6 + wag, -0.6, 8 + wag, -2.4); c.stroke();
    // head
    c.save(); c.translate(3, -27); c.rotate(tilt);
    c.beginPath(); c.arc(0, -1, 4.2, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(2, -3.6); c.lineTo(11, -0.4); c.lineTo(10.4, 1.2); c.lineTo(1.5, 2.8); c.closePath(); c.fill();
    const ea = ear * 1.1;
    for (const [ox, a0] of [[-2.6, -0.2 - tw * 0.05], [0, 0]] as const) {
      c.save(); c.translate(ox, -3.4); c.rotate(a0 - ea);
      c.beginPath(); c.moveTo(-1.8, 0); c.lineTo(0.2, -10); c.lineTo(2.4, 0.4); c.closePath(); c.fill(); c.restore();
    }
    if (col === ink) { c.fillStyle = "rgba(255,226,150,0.85)"; c.beginPath(); c.ellipse(3, -1.8, 0.9, 0.6, 0.3, 0, TAU); c.fill(); }
    c.restore();
    c.restore();
  }
}

/** A bird on the wing: flap is a phase. Size s, facing dir. */
export function bird(c: C, x: number, y: number, s: number, flap: number, dir: number, col = INK) {
  const a = Math.sin(flap);
  c.save(); c.translate(x, y); c.scale(s * dir, s); c.fillStyle = col;
  c.beginPath(); c.ellipse(0, 0, 3.2, 1.2, 0, 0, TAU); c.fill();
  c.beginPath(); c.arc(3.2, -0.5, 1.1, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(-3, 0); c.lineTo(-5.5, -1.2); c.lineTo(-5.2, 0.8); c.fill();
  c.beginPath(); c.moveTo(-1.2, -0.3); c.quadraticCurveTo(-3, -6 * a, -6.5, -7 * a - 1); c.quadraticCurveTo(-2, -2 * a, 1.4, -0.2); c.fill();
  c.beginPath(); c.moveTo(-0.6, -0.3); c.quadraticCurveTo(1, -6.5 * a, -2, -8.5 * a - 1); c.quadraticCurveTo(1.6, -2.5 * a, 2, -0.2); c.fill();
  c.restore();
}

/** A small bird perched; peck 0..1 puts its head down. */
export function perched(c: C, x: number, y: number, s: number, dir: number, peck: number, hop: number, col = INK) {
  c.save(); c.translate(x, y - hop * 3 * s); c.scale(s * dir, s); c.fillStyle = col; c.strokeStyle = col;
  c.beginPath(); c.ellipse(0, -3, 3.6, 2.4, -0.25, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(-3, -2.4); c.lineTo(-6.5, -0.6); c.lineTo(-6, -2.6); c.fill();
  const hx = 3 + peck * 1.2, hy = -5.2 + peck * 3.2;
  c.beginPath(); c.arc(hx, hy, 1.6, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(hx + 1.2, hy - 0.4); c.lineTo(hx + 3, hy + 0.2 + peck); c.lineTo(hx + 1.2, hy + 0.7); c.fill();
  c.lineWidth = 0.6; c.beginPath(); c.moveTo(-0.5, -1); c.lineTo(-0.5, 0); c.moveTo(1, -1); c.lineTo(1, 0); c.stroke();
  c.restore();
}

/** A date palm: a leaning trunk ringed with old frond stubs, and a crown of fronds that sway. */
export function palm(c: C, x: number, y: number, h: number, lean: number, now: number, seed: number, col = INK) {
  const R = rng(seed), sway = Math.sin(now * 1.1 + seed) * 0.04;
  const tx = x + lean * h + sway * h * 0.3, ty = y - h;
  c.fillStyle = col; c.strokeStyle = col; c.lineCap = "round";
  // trunk
  const mx = x + lean * h * 0.35, my = y - h * 0.5;
  c.beginPath(); c.moveTo(x - h * 0.035, y); c.quadraticCurveTo(mx - h * 0.025, my, tx - h * 0.018, ty);
  c.lineTo(tx + h * 0.018, ty); c.quadraticCurveTo(mx + h * 0.025, my, x + h * 0.035, y); c.closePath(); c.fill();
  c.lineWidth = h * 0.012;
  c.beginPath();
  for (let i = 1; i < 12; i++) {
    const s = i / 12, px = (1 - s) * (1 - s) * x + 2 * (1 - s) * s * mx + s * s * tx, py = (1 - s) * (1 - s) * y + 2 * (1 - s) * s * my + s * s * ty;
    const wd = h * (0.035 - s * 0.017) + h * 0.012;
    c.moveTo(px - wd, py + h * 0.01); c.lineTo(px + wd, py - h * 0.01);
  }
  c.stroke();
  // fronds
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 3.6 + (R() - 0.5) * 0.25 + sway * (1 + i * 0.1) + Math.sin(now * 1.9 + i) * 0.03;
    const L = h * (0.42 + R() * 0.16), droop = 0.9 + R() * 0.5;
    const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.6 + L * 0.35 * droop * Math.abs(Math.cos(a));
    const cx = tx + Math.cos(a) * L * 0.55, cy = ty + Math.sin(a) * L * 0.55 - L * 0.12;
    c.lineWidth = h * 0.014;
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(cx, cy, ex, ey); c.stroke();
    // leaflets hanging off the rib
    c.lineWidth = h * 0.008;
    c.beginPath();
    for (let j = 1; j < 10; j++) {
      const s = j / 10, px = (1 - s) * (1 - s) * tx + 2 * (1 - s) * s * cx + s * s * ex, py = (1 - s) * (1 - s) * ty + 2 * (1 - s) * s * cy + s * s * ey;
      const ll = L * 0.2 * Math.sin(s * Math.PI) + L * 0.04;
      c.moveTo(px, py); c.lineTo(px + Math.cos(a) * ll * 0.3 - ll * 0.25, py + ll);
      c.moveTo(px, py); c.lineTo(px + Math.cos(a) * ll * 0.3 + ll * 0.25, py + ll * 0.8);
    }
    c.stroke();
  }
}

/** A thin crescent moon with its halo, at (x, y), radius r. */
export function moon(g: C, x: number, y: number, r: number) {
  const halo = g.createRadialGradient(x, y, r * 0.8, x, y, r * 6);
  halo.addColorStop(0, "rgba(255,236,200,0.22)"); halo.addColorStop(0.35, "rgba(220,190,220,0.07)"); halo.addColorStop(1, "rgba(200,170,220,0)");
  g.fillStyle = halo; g.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
  const [cv, m] = makeCanvas(r * 2 + 8, r * 2 + 8);
  const o = r + 4;
  const fill = m.createLinearGradient(0, 0, r * 2, r * 2);
  fill.addColorStop(0, "#fff8e4"); fill.addColorStop(1, "#f1d6a6");
  m.fillStyle = fill; m.beginPath(); m.arc(o, o, r, 0, TAU); m.fill();
  m.globalCompositeOperation = "destination-out";
  m.beginPath(); m.arc(o + r * 0.42, o - r * 0.22, r * 0.9, 0, TAU); m.fill();
  // the dark of the moon, just there
  m.globalCompositeOperation = "destination-over";
  m.fillStyle = "rgba(60,50,90,0.35)"; m.beginPath(); m.arc(o, o, r, 0, TAU); m.fill();
  g.drawImage(cv, x - o, y - o);
}

/** Stars for a dusk sky, made once: x, y in stage units, brightness, twinkle speed and phase. */
export const DUSK_STARS = (() => {
  const R = rng(7331);
  return Array.from({ length: 90 }, () => ({ x: R() * 1400 - 60, y: 60 + Math.pow(R(), 1.6) * 420, a: 0.35 + R() * 0.65, r: 0.6 + Math.pow(R(), 3) * 1.6, s: 1 + R() * 3, p: R() * TAU }));
})();
export function stars(c: C, now: number, horizon: number, dim = 1, dx = 0) {
  for (const s of DUSK_STARS) {
    const fade = Math.max(0, Math.min(1, (horizon - 90 - s.y) / 200));
    const a = s.a * fade * dim * (0.55 + 0.45 * Math.sin(now * s.s + s.p));
    if (a < 0.03) continue;
    c.fillStyle = `rgba(255,246,226,${a})`;
    c.beginPath(); c.arc(s.x + dx, s.y, s.r, 0, TAU); c.fill();
    if (s.r > 1.6) {
      c.strokeStyle = `rgba(255,246,226,${a * 0.4})`; c.lineWidth = 0.7;
      const l = s.r * 4;
      c.beginPath(); c.moveTo(s.x + dx - l, s.y); c.lineTo(s.x + dx + l, s.y); c.moveTo(s.x + dx, s.y - l); c.lineTo(s.x + dx, s.y + l); c.stroke();
    }
  }
}
