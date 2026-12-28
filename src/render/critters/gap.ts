// How a small creature gets into the floor and out of it again: never out of thin air. It finds a real gap (the
// joint between two slabs, the foot of a wall, a crack the stone already shows, the seam round a hull plate, the
// back edge of a wall-top), squeezes in head first with its legs scrabbling for purchase and its tail last, and
// comes out the same way round: feelers first, a long look, then the body pours out. A long body follows its own
// spine in, segment by segment. What is past the lip of the gap is simply not drawn (a clip), and what is going in
// is foreshortened toward the lip and shaded by it.
// Purely to look at: nothing here touches the game's State.
import { Bug, C, K, Kind, TAU } from "./kit";

/** Where it is with its gap: walking to it, going in, in, looking out, coming out, backing in again. */
export const enum GS { Toward = 0, In = 1, Hid = 2, Peek = 3, Out = 4, Back = 5 }
/** What kind of gap: a slot (a joint, a crack, a seam), under a thing lying flat (the silverfish's scrap), or off the edge of the place. */
export const enum GK { Slot = 0, Under = 1, Off = 2 }
/** Colony's mode for a creature in its gap's hands (life.ts M.Slip). */
export const SLIP = 5;

export interface Gap {
  kind: GK; st: GS;
  /** the mouth: a point on the joint, and the way in, across it */
  x: number; y: number; a: number;
  /** half the mouth's width (it is as wide as the body needs) */
  w: number;
  /** the heading while it is in the mouth (a shimmy goes on top of it) */
  h: number;
  /** time in this stage; the long look; how far out it comes to look; a look and back in without coming out */
  tm: number; wait: number; pk: number; only: boolean;
  /** grit thrown yet; how open the mouth looks (0..1); something stirring in there (seconds left); how close the fright was */
  puff: number; m: number; stir: number; near: number;
  /** a thing lying flat (Under): its middle, its turn, its size, how far its edge is from its middle */
  cx: number; cy: number; rot: number; sc: number; r: number;
}

// ------------------------------------------------------------------ bodies

/** How far each kind reaches ahead of its middle (feelers, a ball), and behind it (a tail), in body lengths. */
const FRONT: Partial<Record<Kind, number>> = {
  mongoose: 0.2, cobra: 0.1, viper: 0.12, eelpede: 0.12, millipede: 0.12, larva: 0.1, centipede: 0.22, cricket: 0.95, silverfish: 0.85, skitter: 0.65, scorpion: 0.7,
  spider: 0.6, agama: 0.5, gecko: 0.5, hexlizard: 0.5, toad: 0.42, mantis: 0.8, solifuge: 0.7, blinker: 0.55, triskel: 0.5, drone: 0.55, nutcrab: 0.5, prismite: 0.5, reeler: 0.55,
};
const BACK: Partial<Record<Kind, number>> = {
  mongoose: 0.84, cobra: 1.06, viper: 1.0, eelpede: 1.06, millipede: 1.06, centipede: 1.18, larva: 1.0, scorpion: 0.8, agama: 1.2, gecko: 1.15, hexlizard: 1.2, silverfish: 1.05,
  cricket: 0.72, mantis: 0.8, spider: 0.55, toad: 0.5, solifuge: 0.6, skitter: 0.6, blinker: 0.55, triskel: 0.5, drone: 0.6, scarab: 0.6,
};
/** Half the body's width at the lip, legs folded, in body lengths. */
const WIDE: Partial<Record<Kind, number>> = {
  mongoose: 0.09, cobra: 0.05, viper: 0.07, eelpede: 0.06, millipede: 0.06, centipede: 0.09, larva: 0.12, agama: 0.12, gecko: 0.12, hexlizard: 0.12, silverfish: 0.13,
  toad: 0.34, scarab: 0.3, mantis: 0.16, cricket: 0.2,
};
/** The long ones: they follow their spine in, and are not foreshortened (their length is their path). */
export const LONG = new Set<Kind>(["cobra", "viper", "eelpede", "millipede", "centipede", "larva", "mongoose"]);
/** The ones with a tail to flick as the last of them goes in. */
const TAILED = new Set<Kind>(["scorpion", "agama", "gecko", "hexlizard", "silverfish", "cricket"]);
/** The ones that feel their way out with feelers, or a tongue, and sometimes only that. */
export const FEELERS = new Set<Kind>(["centipede", "cricket", "silverfish", "skitter", "scorpion", "solifuge", "cobra", "viper", "eelpede", "blinker", "agama", "hexlizard", "mantis"]);

export const front = (b: Bug) => b.sz * (b.kind === "scarab" && !isNaN(b.bx) ? 1.5 : FRONT[b.kind] ?? 0.6);
export const back = (b: Bug) => b.sz * (BACK[b.kind] ?? 0.65);
export const wide = (b: Bug) => Math.max(0.022, b.sz * (WIDE[b.kind] ?? 0.26));
export const tailed = (k: Kind) => TAILED.has(k);

/** How far its middle is in past the lip (negative: still out on the floor). */
export const depth = (b: Bug, g: Gap) => (b.x - g.x) * Math.cos(g.a) + (b.y - g.y) * Math.sin(g.a);

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const wrap = (a: number) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

/**
 * A gap at its home: the creature's crack (hx, hy), the joint's direction ht (NaN if there is none to speak of), the
 * way in hn (NaN: whichever side it comes from), and hk (the kind of gap). Its way in is worked out from where it is.
 */
export function homeGap(b: Bug, st: GS): Gap {
  const k = b.hk as GK, dx = b.hx - b.x, dy = b.hy - b.y, far = Math.hypot(dx, dy) > 0.02, come = far ? Math.atan2(dy, dx) : b.a;
  let a: number;
  if (!isNaN(b.hn)) a = b.hn;
  else if (!isNaN(b.ht)) { a = b.ht + Math.PI / 2; if (Math.cos(a - come) < 0) a += Math.PI; }
  else a = come;
  return { kind: k, st, x: b.hx, y: b.hy, a, w: wide(b) * 1.35 + 0.006, h: b.a, tm: 0, wait: 0, pk: 0, only: false, puff: 0, m: 0, stir: 0, near: 99, cx: 0, cy: 0, rot: 0, sc: 1, r: 0 };
}

/** The silverfish's scrap of papyrus: a ragged leaf, in its own units (kin.ts draws it). */
export const SCRAP = [[-1, -0.62], [-0.38, -0.8], [0.12, -0.66], [0.55, -0.82], [1, -0.55], [0.86, -0.05], [1.04, 0.5], [0.4, 0.74], [-0.15, 0.6], [-0.62, 0.8], [-1.02, 0.42], [-0.86, -0.1]];
/** Under the scrap at its home, going in from where it is now (or out, toward `out`, when it is under). */
export function underGap(b: Bug, st: GS, out?: number): Gap {
  const sc = b.sz * 1.6 * b.by, r = sc * 0.62, dir = out ?? Math.atan2(b.y - b.hy, b.x - b.hx);
  const g = homeGap(b, st);
  g.kind = GK.Under; g.cx = b.hx; g.cy = b.hy; g.rot = b.bx; g.sc = sc; g.r = r;
  g.x = b.hx + Math.cos(dir) * r; g.y = b.hy + Math.sin(dir) * r; g.a = dir + Math.PI;
  return g;
}

/** How far in its middle must be to be all the way in (going in head first). */
export const deepIn = (b: Bug, g: Gap) => (g.kind === GK.Under ? g.r : g.kind === GK.Off ? 0.02 : back(b) + 0.015);
/** How far in its middle is when it is just out of sight, head toward the lip (coming out). */
export const deepOut = (b: Bug, g: Gap) => (g.kind === GK.Under ? g.r : g.kind === GK.Off ? 0 : front(b) + 0.015);

/** How much of it is past the lip, 0..1 (by its heading: head first going in, head first coming out). */
export function inside(b: Bug, g: Gap): number {
  const d = depth(b, g), fe = front(b), be = back(b), L = fe + be;
  const goingIn = Math.cos(wrap(b.a - g.a)) > 0;
  return clamp01(goingIn ? (d + fe) / L : (d + be) / L);
}

// ------------------------------------------------------------------ drawing

/** Before it is drawn: everything past the lip is cut away, and what is near the lip is drawn shorter. */
export function clipGap(c: C, b: Bug, g: Gap) {
  if (g.kind === GK.Off) return;
  const ux = Math.cos(g.a), uy = Math.sin(g.a), vx = -uy, vy = ux;
  c.beginPath(); c.rect(g.x - 80, g.y - 80, 160, 160);
  if (g.kind === GK.Slot) {
    const W = front(b) + back(b) + 0.2, D = W * 1.6, x = g.x + ux * 0.003, y = g.y + uy * 0.003;
    c.moveTo(x + vx * W, y + vy * W); c.lineTo(x - vx * W, y - vy * W); c.lineTo(x - vx * W + ux * D, y - vy * W + uy * D); c.lineTo(x + vx * W + ux * D, y + vy * W + uy * D); c.closePath();
  } else {
    const ca = Math.cos(g.rot) * g.sc, sa = Math.sin(g.rot) * g.sc;
    for (let i = 0; i < SCRAP.length; i++) { const [px, py] = SCRAP[i], X = g.cx + px * ca - py * sa, Y = g.cy + px * sa + py * ca; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }
    c.closePath();
  }
  c.clip("evenodd");
  // foreshortened: tipped down into the slot, what is left of it looks shorter
  if (g.kind === GK.Slot && !LONG.has(b.kind)) {
    const f = inside(b, g), goingIn = Math.cos(wrap(b.a - g.a)) > 0, k = 1 - 0.3 * clamp01(goingIn ? f * 4 : f * 3.2);
    if (k < 0.999) { const e = k - 1; c.translate(g.x, g.y); c.transform(1 + e * ux * ux, e * ux * uy, e * ux * uy, 1 + e * uy * uy, 0, 0); c.translate(-g.x, -g.y); }
  }
}

/**
 * Over it: the mouth of the gap while it is in use, the dark of the slot and the shade its lip throws on what is going
 * in, a hair of light on the far lip; on the ship's floors a little of the machine's light comes up out of it. And,
 * while something in there stirs: on the ship, two eyes in the dark.
 */
export function drawMouth(c: C, x: number, y: number, a: number, w: number, m: number, tech: number, stir = 0, seed = 0) {
  if (m < 0.02 && stir <= 0) return;
  c.save(); c.translate(x, y); c.rotate(a);
  // (in its own frame now: +x is into the gap, y along the joint)
  const sh = Math.max(0.03, w * 0.9);
  const g = c.createLinearGradient(-sh, 0, 0.002, 0);
  g.addColorStop(0, "rgba(8,5,2,0)"); g.addColorStop(1, `rgba(8,5,2,${0.5 * m})`);
  c.fillStyle = g; c.beginPath(); c.ellipse(0.002, 0, sh, w * 1.08, 0, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fill();
  const th = Math.max(K.px * 1.3, w * 0.12);
  c.fillStyle = tech > 0.5 ? `rgba(2,6,10,${0.85 * m})` : `rgba(10,6,2,${0.82 * m})`;
  c.beginPath(); c.ellipse(th * 0.6, 0, th, w, 0, 0, TAU); c.fill();
  if (tech > 0.5) {
    const o = c.globalCompositeOperation; c.globalCompositeOperation = "lighter";
    // the machine's light, down in the seam, and a breath of it spilling over the lip
    c.fillStyle = `rgba(67,224,205,${0.12 * m * tech})`; c.beginPath(); c.ellipse(th * 0.6, 0, th * 2.6, w * 1.15, 0, 0, TAU); c.fill();
    c.fillStyle = `rgba(67,224,205,${0.5 * m * tech})`; c.beginPath(); c.ellipse(th * 0.9, 0, th * 0.55, w * 0.85, 0, 0, TAU); c.fill();
    c.globalCompositeOperation = o;
  }
  c.strokeStyle = tech > 0.5 ? `rgba(190,240,255,${0.4 * m})` : `rgba(255,238,204,${0.24 * m})`; c.lineWidth = Math.max(K.px * 0.7, th * 0.35);
  c.beginPath(); c.ellipse(th * 0.6, 0, th, w, 0, -Math.PI / 2, Math.PI / 2); c.stroke();
  if (stir > 0 && tech > 0.5) {
    // two pin-points of light, looking out, and gone
    const t = K.now * 1 + seed, on = Math.min(1, stir / 0.3, (1.3 - stir) / 0.2) * (Math.sin(t * 7) > -0.7 ? 1 : 0), dx = Math.sin(t * 1.3) * w * 0.25;
    if (on > 0) {
      const o = c.globalCompositeOperation; c.globalCompositeOperation = "lighter";
      for (const s of [-1, 1]) {
        c.fillStyle = `rgba(110,255,230,${0.3 * on})`; c.beginPath(); c.arc(th * 0.7, dx + s * w * 0.22, Math.max(K.px * 2.2, w * 0.14), 0, TAU); c.fill();
        c.fillStyle = `rgba(230,255,250,${0.9 * on})`; c.beginPath(); c.arc(th * 0.7, dx + s * w * 0.22, Math.max(K.px * 0.9, w * 0.05), 0, TAU); c.fill();
      }
      c.globalCompositeOperation = o;
    }
  }
  c.restore();
}

// ------------------------------------------------------------------ ant roads: their nests are gaps too

/** Where u is along a road (from its nest hx,hy through bx,by to its find gx,gy), and which way it runs, into RQ; below 0, inside the nest. */
export const RQ = { x: 0, y: 0, tx: 1, ty: 0 };
export const roadLen = (r: Bug) => Math.hypot(r.gx - r.hx, r.gy - r.hy) + Math.hypot(r.bx - (r.hx + r.gx) / 2, r.by - (r.hy + r.gy) / 2);
export function roadPoint(r: Bug, u: number) {
  if (u < 0) { const L = Math.max(0.3, roadLen(r)), ca = Math.cos(r.hn), sa = Math.sin(r.hn); RQ.x = r.hx - ca * u * L; RQ.y = r.hy - sa * u * L; RQ.tx = -ca; RQ.ty = -sa; return; }
  const q = 1 - u;
  RQ.x = q * q * r.hx + 2 * q * u * r.bx + u * u * r.gx; RQ.y = q * q * r.hy + 2 * q * u * r.by + u * u * r.gy;
  let tx = 2 * q * (r.bx - r.hx) + 2 * u * (r.gx - r.bx), ty = 2 * q * (r.by - r.hy) + 2 * u * (r.gy - r.by); const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
  RQ.tx = tx; RQ.ty = ty;
}
/** Cuts away what is inside a road's nest (past the lip of the crack it lives in). Adds to the clip; for more than one road, call for each. */
export function nestClip(c: C, r: Bug, more = false) {
  const ux = Math.cos(r.hn), uy = Math.sin(r.hn), vx = -uy, vy = ux, W = 0.4, D = 0.6, x = r.hx + ux * 0.004, y = r.hy + uy * 0.004;
  if (!more) { c.beginPath(); c.rect(r.hx - 80, r.hy - 80, 160, 160); }
  c.moveTo(x + vx * W, y + vy * W); c.lineTo(x - vx * W, y - vy * W); c.lineTo(x - vx * W + ux * D, y - vy * W + uy * D); c.lineTo(x + vx * W + ux * D, y + vy * W + uy * D); c.closePath();
  if (!more) c.clip("evenodd");
}
