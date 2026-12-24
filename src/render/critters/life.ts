// How the small creatures behave: where they go, what frightens them, where they hide. A Colony is a
// handful of them living in some Habitat (a room, a hall of the map, the desert of the title); the Habitat
// answers their questions about the place. Purely to look at: nothing here touches the game's State.
import { ANT, agama, ants, centipede, cobra, cricket, fly, gecko, scarab, scorpion, spider, viper, viperTracks } from "./earth";
import { blinker, drone, eelpede, floater, hexlizard, larva, larvaTrail, nanite, skitter, triskel } from "./alien";
import { Bug, C, K, Kind, Layer, Pal, Spine, TAU, flickOf, pal } from "./kit";
import { acts, born, drawKin, kinMarks, own } from "./kin";
import { save } from "../../save";
import { Ecology } from "./ecology";

/** What the "No bugs" setting keeps out of sight: everything with six legs or more, or that crawls like it does. */
const BUGS = new Set<Kind>(["scarab", "ants", "centipede", "scorpion", "spider", "cricket", "fly", "skitter", "triskel", "eelpede", "larva", "blinker", "nanites",
  "mantis", "antlion", "solifuge", "millipede", "silverfish", "nutcrab", "prismite", "reeler"]);
const hidden = (k: Kind) => !!save.noBugs && BUGS.has(k);

export { Layer };
export type { Kind, Bug };

/** Where a creature can go. Coordinates are the scene's own world units; one unit is about a room's hex. */
export interface Habitat {
  /** Can a creature of this layer be here? `shy` ones also keep out of the light. */
  free(x: number, y: number, layer: Layer, shy: boolean): boolean;
  /** A free place within r of (x, y) (anywhere, if r is 0), into SPOT. */
  spot(layer: Layer, x: number, y: number, r: number, shy: boolean): boolean;
  /** The nearest crack to hide in, into SPOT; false if the place has none. */
  crack(layer: Layer, x: number, y: number): boolean;
  /** How far away the nearest fright is: him, or something that just moved. */
  danger(x: number, y: number): number;
  /** Where that fright is, into SPOT (for turning to face it, or away). */
  dangerAt(x: number, y: number): void;
  /** 0..1, how much light (a beam) falls here. */
  beam(x: number, y: number): number;
  /** A lit place to go, for the things that love light, into SPOT. */
  lit?(x: number, y: number): boolean;
  /** How far down a spider could let itself on a thread from (x, y): the y it would reach; NaN if it can't. */
  drop?(x: number, y: number): number;
  /** The last time the whole place shook: everyone startles. */
  quake: number;
}
export const SPOT = { x: 0, y: 0 };

interface Spec { layer: Layer; sz: number; spd: number; run: number; turn: number; scared: number; shy: boolean; stride: number; rest: [number, number]; roam: number; dash?: boolean }
const S: Record<Kind, Spec> = {
  cobra: { layer: Layer.Floor, sz: 0.92, spd: 0.13, run: 0.42, turn: 2.2, scared: 1.75, shy: true, stride: 0.34, rest: [2, 8], roam: 2.2 },
  viper: { layer: Layer.Floor, sz: 0.52, spd: 0.13, run: 0.3, turn: 1.4, scared: 0.6, shy: false, stride: 0.11, rest: [4, 12], roam: 1.8 },
  scarab: { layer: Layer.Floor, sz: 0.15, spd: 0.04, run: 0.04, turn: 1.4, scared: 0.9, shy: false, stride: 0.022, rest: [1, 4], roam: 1.1 },
  ants: { layer: Layer.Floor, sz: 0.055, spd: 0.09, run: 0.2, turn: 9, scared: 0.7, shy: false, stride: 0.03, rest: [1, 1], roam: 0 },
  centipede: { layer: Layer.Floor, sz: 0.38, spd: 0.16, run: 0.55, turn: 4, scared: 1.4, shy: true, stride: 0.06, rest: [0.6, 5], roam: 1.3 },
  scorpion: { layer: Layer.Floor, sz: 0.275, spd: 0.07, run: 0.3, turn: 3, scared: 1.2, shy: true, stride: 0.05, rest: [2, 7], roam: 1.0 },
  spider: { layer: Layer.Wall, sz: 0.175, spd: 0.16, run: 0.5, turn: 9, scared: 1.2, shy: true, stride: 0.035, rest: [0.3, 5], roam: 0.7, dash: true },
  cricket: { layer: Layer.Floor, sz: 0.175, spd: 0.5, run: 0.7, turn: 20, scared: 1.2, shy: false, stride: 0.05, rest: [2, 7], roam: 0.8 },
  agama: { layer: Layer.Floor, sz: 0.34, spd: 0.55, run: 0.9, turn: 12, scared: 1.6, shy: true, stride: 0.12, rest: [0.8, 5], roam: 1.2, dash: true },
  gecko: { layer: Layer.Wall, sz: 0.312, spd: 0.4, run: 0.75, turn: 10, scared: 1.3, shy: true, stride: 0.1, rest: [0.5, 7], roam: 0.8, dash: true },
  fly: { layer: Layer.Air, sz: 0.062, spd: 0.9, run: 1.4, turn: 14, scared: 0.9, shy: false, stride: 0.05, rest: [1, 5], roam: 1.5 },
  skitter: { layer: Layer.Floor, sz: 0.263, spd: 0.17, run: 0.5, turn: 5, scared: 0.95, shy: true, stride: 0.05, rest: [0.5, 4], roam: 1.2 },
  triskel: { layer: Layer.Floor, sz: 0.263, spd: 0.12, run: 0.4, turn: 99, scared: 1.1, shy: false, stride: 0.06, rest: [1, 5], roam: 1.2 },
  eelpede: { layer: Layer.Floor, sz: 0.85, spd: 0.15, run: 0.4, turn: 2.4, scared: 1.4, shy: true, stride: 0.3, rest: [1.5, 6], roam: 2 },
  hexlizard: { layer: Layer.Floor, sz: 0.34, spd: 0.5, run: 0.85, turn: 11, scared: 1.5, shy: true, stride: 0.12, rest: [0.8, 5], roam: 1.2, dash: true },
  larva: { layer: Layer.Floor, sz: 0.237, spd: 0.035, run: 0.035, turn: 1.5, scared: 0.7, shy: false, stride: 0.04, rest: [1, 4], roam: 1 },
  blinker: { layer: Layer.Floor, sz: 0.25, spd: 0.13, run: 0.4, turn: 7, scared: 1.1, shy: true, stride: 0.06, rest: [1, 5], roam: 1 },
  drone: { layer: Layer.Floor, sz: 0.25, spd: 0.13, run: 0.13, turn: 3.5, scared: 2.6, shy: false, stride: 0.05, rest: [1, 4], roam: 1.4 },
  nanites: { layer: Layer.Floor, sz: 0.045, spd: 0.16, run: 0.3, turn: 9, scared: 0.6, shy: false, stride: 0.03, rest: [1, 1], roam: 0 },
  floater: { layer: Layer.Air, sz: 0.2, spd: 0.08, run: 0.2, turn: 1, scared: 0.8, shy: false, stride: 1, rest: [1, 1], roam: 1.5 },
  // the newer kin (kin.ts has their ways and their drawings)
  mantis: { layer: Layer.Floor, sz: 0.3, spd: 0.05, run: 0.3, turn: 3, scared: 1.0, shy: false, stride: 0.06, rest: [3, 12], roam: 0.8 },
  antlion: { layer: Layer.Floor, sz: 0.27, spd: 0, run: 0, turn: 1, scared: 0.8, shy: false, stride: 1, rest: [1, 1], roam: 0 },
  solifuge: { layer: Layer.Floor, sz: 0.26, spd: 0.6, run: 1.0, turn: 14, scared: 1.3, shy: true, stride: 0.07, rest: [0.5, 6], roam: 1.6, dash: true },
  millipede: { layer: Layer.Floor, sz: 0.36, spd: 0.04, run: 0.04, turn: 2, scared: 0.9, shy: false, stride: 0.04, rest: [2, 6], roam: 1.0 },
  bat: { layer: Layer.Wall, sz: 0.2, spd: 0, run: 0, turn: 1, scared: 0.9, shy: false, stride: 1, rest: [1, 1], roam: 0 },
  toad: { layer: Layer.Floor, sz: 0.24, spd: 0, run: 0, turn: 10, scared: 0.85, shy: false, stride: 1, rest: [4, 14], roam: 0.9 },
  silverfish: { layer: Layer.Floor, sz: 0.13, spd: 0.35, run: 0.6, turn: 12, scared: 1.0, shy: false, stride: 0.04, rest: [0.3, 3], roam: 0.6, dash: true },
  nutcrab: { layer: Layer.Floor, sz: 0.21, spd: 0.06, run: 0.06, turn: 3, scared: 1.1, shy: false, stride: 0.04, rest: [2, 8], roam: 1.0 },
  prismite: { layer: Layer.Floor, sz: 0.15, spd: 0.08, run: 0.3, turn: 5, scared: 1.0, shy: false, stride: 0.04, rest: [3, 10], roam: 1.0 },
  reeler: { layer: Layer.Floor, sz: 0.17, spd: 0.12, run: 0.4, turn: 6, scared: 1.2, shy: false, stride: 0.05, rest: [1, 5], roam: 1.0 },
};
export const layerOf = (k: Kind) => S[k].layer;
export const EARTHLY: Kind[] = ["cobra", "viper", "scarab", "ants", "centipede", "scorpion", "spider", "cricket", "agama", "gecko", "fly", "mantis", "antlion", "solifuge", "millipede", "bat", "toad", "silverfish"];

type RGB = [number, number, number];
const COL: Record<Kind, [RGB, RGB, RGB, RGB, RGB]> = {
  //            body             dark            light            extra            glow
  cobra: [[132, 100, 58], [52, 34, 18], [214, 184, 124], [236, 210, 160], [255, 200, 120]],
  viper: [[196, 162, 110], [118, 82, 46], [236, 216, 172], [96, 68, 40], [255, 200, 120]],
  scarab: [[32, 30, 36], [16, 14, 18], [120, 156, 178], [60, 60, 70], [255, 200, 120]],
  ants: [[44, 24, 14], [30, 16, 10], [150, 90, 56], [0, 0, 0], [255, 200, 120]],
  centipede: [[156, 74, 32], [72, 30, 14], [226, 156, 86], [0, 0, 0], [255, 200, 120]],
  scorpion: [[206, 176, 104], [118, 88, 46], [236, 214, 160], [0, 0, 0], [110, 255, 220]],
  spider: [[74, 54, 36], [40, 28, 18], [200, 170, 120], [0, 0, 0], [255, 200, 120]],
  cricket: [[74, 50, 28], [46, 30, 16], [170, 130, 88], [0, 0, 0], [255, 200, 120]],
  agama: [[98, 82, 64], [58, 44, 32], [206, 186, 150], [0, 0, 0], [255, 200, 120]],
  gecko: [[214, 194, 160], [128, 98, 68], [236, 222, 200], [0, 0, 0], [255, 200, 120]],
  fly: [[34, 32, 36], [20, 20, 22], [90, 90, 96], [0, 0, 0], [255, 200, 120]],
  skitter: [[70, 44, 104], [34, 22, 50], [120, 230, 212], [0, 0, 0], [110, 255, 220]],
  triskel: [[196, 188, 172], [92, 82, 72], [244, 240, 226], [0, 0, 0], [255, 176, 86]],
  eelpede: [[176, 156, 206], [92, 72, 132], [206, 222, 255], [0, 0, 0], [160, 130, 255]],
  hexlizard: [[64, 114, 104], [30, 60, 56], [140, 220, 200], [92, 72, 140], [120, 255, 200]],
  larva: [[222, 230, 172], [84, 94, 44], [240, 250, 210], [0, 0, 0], [190, 255, 120]],
  blinker: [[184, 112, 172], [92, 52, 92], [244, 206, 240], [0, 0, 0], [120, 240, 255]],
  drone: [[178, 142, 72], [92, 72, 40], [232, 212, 152], [0, 0, 0], [110, 255, 230]],
  nanites: [[160, 255, 238], [60, 120, 110], [220, 255, 250], [0, 0, 0], [110, 255, 230]],
  floater: [[150, 190, 255], [60, 80, 120], [220, 236, 255], [0, 0, 0], [150, 190, 255]],
  mantis: [[170, 152, 98], [100, 86, 50], [214, 202, 152], [60, 40, 30], [255, 200, 120]],
  antlion: [[120, 92, 56], [70, 50, 28], [190, 160, 110], [0, 0, 0], [255, 200, 120]],
  solifuge: [[206, 172, 116], [138, 102, 58], [240, 220, 176], [0, 0, 0], [255, 200, 120]],
  millipede: [[58, 34, 22], [28, 16, 10], [176, 128, 92], [0, 0, 0], [255, 200, 120]],
  bat: [[86, 70, 60], [44, 34, 30], [140, 118, 102], [0, 0, 0], [255, 200, 120]],
  toad: [[124, 108, 70], [80, 66, 40], [186, 170, 124], [196, 156, 58], [255, 200, 120]],
  silverfish: [[170, 172, 176], [96, 100, 108], [232, 234, 238], [0, 0, 0], [255, 200, 120]],
  nutcrab: [[178, 98, 84], [96, 46, 40], [232, 164, 144], [0, 0, 0], [120, 240, 255]],
  prismite: [[150, 196, 210], [70, 104, 124], [228, 248, 255], [0, 0, 0], [200, 240, 255]],
  reeler: [[148, 140, 130], [70, 64, 60], [220, 214, 204], [0, 0, 0], [255, 190, 120]],
};

/** Which creatures live at a height: the desert's own give way to the ship's as `alien` goes 0..1. */
export function weights(alien: number): [Kind, number][] {
  const c = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const earth = c(1 - alien / 0.55), late = c(1 - alien / 0.8), ship = c((alien - 0.15) / 0.45), made = c((alien - 0.62) / 0.3);
  return [
    ["cobra", 0.8 * earth], ["viper", 1 * c(1 - alien / 0.3)], ["scarab", 1.1 * earth], ["ants", 1 * earth], ["centipede", 0.8 * late], ["scorpion", 1 * late],
    ["spider", 0.9 * late], ["cricket", 0.8 * earth], ["agama", 0.9 * earth], ["gecko", 0.9 * late],
    ["skitter", 1 * ship], ["triskel", 0.9 * ship * (1 - made * 0.5)], ["eelpede", 0.8 * ship], ["hexlizard", 0.9 * ship], ["larva", 1 * ship * (1 - made * 0.6)],
    ["blinker", 1 * ship], ["drone", 1.3 * made], ["nanites", 1 * made],
    // the newer kin, sharing the same few places in a room with the rest
    ["mantis", 0.7 * earth], ["antlion", 0.6 * earth], ["toad", 0.6 * c(1 - alien / 0.35)], ["solifuge", 0.7 * late], ["millipede", 0.7 * late],
    ["bat", 0.6 * late], ["silverfish", 0.7 * late],
    ["nutcrab", 0.9 * ship], ["prismite", 0.8 * ship], ["reeler", 0.9 * c((alien - 0.4) / 0.4)],
  ];
}
/** Who tends to live alongside whom (one eats the other, or keeps it company). */
const PARTNERS: Partial<Record<Kind, Kind[]>> = {
  scorpion: ["ants"], centipede: ["ants"], ants: ["scorpion", "centipede", "antlion", "toad"], antlion: ["ants"], toad: ["ants"],
  solifuge: ["silverfish", "cricket"], silverfish: ["solifuge"], agama: ["cricket"], cricket: ["agama", "viper"], viper: ["cricket", "agama"],
  hexlizard: ["larva"], larva: ["hexlizard", "skitter"], skitter: ["larva"], drone: ["nanites", "triskel", "skitter"], nanites: ["drone"],
};
/** Pick n creatures for a place, without repeats, by their weights at this height; at most one long one (a snake). */
export function cast(alien: number, n: number, R: () => number, allow?: (k: Kind) => boolean): Kind[] {
  const pool = weights(alien).filter(([k, w]) => w > 0.02 && (!allow || allow(k)));
  const out: Kind[] = [];
  const long = (k: Kind) => k === "cobra" || k === "viper" || k === "eelpede";
  while (out.length < n && pool.length) {
    const tot = pool.reduce((s, [, w]) => s + w, 0); let r = R() * tot, i = 0;
    for (; i < pool.length - 1; i++) { r -= pool[i][1]; if (r <= 0) break; }
    const k = pool[i][0]; out.push(k); pool.splice(i, 1);
    // what eats what tends to be found where it lives: a room with a scorpion more often has ants in it
    const kin = PARTNERS[k]; if (kin) for (const p of pool) if (kin.includes(p[0])) p[1] *= 2.5;
    if (long(k)) for (let j = pool.length - 1; j >= 0; j--) if (long(pool[j][0])) pool.splice(j, 1);
  }
  return out;
}

const byY = (p: Bug, q: Bug) => p.y - q.y;
const enum M { Rest = 0, Walk = 1, Flee = 2, Hidden = 3, Dangle = 4 }
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const wrap = (a: number) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

export class Colony {
  bugs: Bug[] = [];
  /** Cracks some of them hide in: drawn as small dark slits, only where somebody lives. */
  cracks: { x: number; y: number; layer: Layer }[] = [];
  /** How they deal with each other (ecology.ts). */
  readonly eco: Ecology;
  constructor(readonly tech: number, readonly R: () => number, readonly ink?: string) { this.eco = new Ecology(this, SPOT, hidden); }
  /** A kind's ways (for ecology.ts). */
  spec(k: Kind) { return S[k]; }

  palette(kind: Kind): Pal {
    const k = COL[kind], earthly = EARTHLY.includes(kind);
    return pal(k[0], k[1], k[2], k[3], k[3], k[4], earthly ? this.tech : 0, this.ink);
  }

  /** A creature of this kind, born at (x, y). It may start in its crack. */
  add(kind: Kind, x: number, y: number, h: Habitat | null, out = true, layer?: Layer): Bug {
    const sp = { ...S[kind], layer: layer ?? S[kind].layer }, R = this.R, a = R() * TAU;
    const b: Bug = {
      kind, layer: sp.layer, x, y, a, base: a, v: 0, sz: sp.sz * (0.85 + R() * 0.3), ph: R() * TAU, seed: R() * 50, mode: M.Rest, wait: 0.5 + R() * 3, age: 0,
      gx: x, gy: y, hx: x, hy: y, alpha: 1, z: sp.layer === Layer.Air ? 0.4 : 0, vz: 0,
      rear: 0, bury: kind === "viper" && R() < 0.5 ? 1 : 0, fear: 0, glow: 0, flick: 0, look: 0, blink: 1, dance: 0, pump: 0,
      ball: 0, bx: x, by: y, spine: null, trail: null, tn: 0, pal: this.palette(kind), legs: 0, eyes: 0, act: 0, actT: 0, actL: 1,
    };
    if (kind === "cobra") b.spine = new Spine(40, b.sz / 27, x, y, a);
    if (kind === "centipede") b.spine = new Spine(24, b.sz / 15, x, y, a);
    if (kind === "eelpede") b.spine = new Spine(44, b.sz / 33, x, y, a);
    if (kind === "larva") { b.spine = new Spine(14, b.sz / 12, x, y, a); b.trail = new Float32Array(48 * 3); }
    if (kind === "viper") b.trail = new Float32Array(14 * 4);
    if (kind === "triskel") b.legs = R() < 0.6 ? 3 : 5;
    if (kind === "blinker") { b.legs = R() < 0.7 ? 3 : 5; b.eyes = R() < 0.5 ? 3 : R() < 0.6 ? 5 : 1; }
    born(b, R);
    if (h && sp.shy && h.crack(sp.layer, x, y)) {
      b.hx = SPOT.x; b.hy = SPOT.y;
      this.cracks.push({ x: b.hx, y: b.hy, layer: sp.layer });
      if (!out) { b.mode = M.Hidden; b.alpha = 0; b.x = b.hx; b.y = b.hy; b.wait = 2 + R() * 8; }
    }
    if (kind === "scarab") { b.bx = x + Math.cos(a) * b.sz; b.by = y + Math.sin(a) * b.sz; }
    if (b.spine) {
      // laid out behind the head in easy curves, as it was lying when we came in
      const sp2 = b.spine, wl = 0.25 + R() * 0.2, amp = sp2.seg * (kind === "larva" ? 0 : 0.9);
      let px = b.x, py = b.y, ang = a + Math.PI;
      const pts: number[] = [];
      for (let i = 0; i < sp2.cap; i++) { pts.push(px, py); ang += Math.sin(i * wl) * amp * 6; px += Math.cos(ang) * sp2.seg; py += Math.sin(ang) * sp2.seg; }
      for (let i = sp2.cap - 1; i >= 0; i--) sp2.push(pts[i * 2], pts[i * 2 + 1]);
    }
    this.bugs.push(b);
    return b;
  }

  /** An ant road (or a road of the ship's little machines) from a crack to something worth carrying home. */
  road(kind: "ants" | "nanites", nx: number, ny: number, fx: number, fy: number, bend: number, n: number): Bug {
    const b = this.add(kind, nx, ny, null);
    b.hx = nx; b.hy = ny; b.gx = fx; b.gy = fy;
    const mx = (nx + fx) / 2, my = (ny + fy) / 2, dx = fx - nx, dy = fy - ny;
    b.bx = mx - dy * bend; b.by = my + dx * bend;
    b.trail = new Float32Array(n * ANT); b.tn = n;
    for (let k = 0; k < n; k++) { const o = k * ANT; b.trail[o] = (k + this.R() * 0.5) / n; b.trail[o + 1] = this.R() < 0.5 ? 1 : -1; b.trail[o + 2] = b.trail[o + 1] < 0 ? (this.R() < 0.7 ? 1 : 0) : 0; b.trail[o + 3] = this.R() * 9; b.trail[o + 5] = b.trail[o + 1] * 0.5 + (this.R() - 0.5) * 0.4; b.trail[o + 6] = -this.R() * 3; }
    this.cracks.push({ x: nx, y: ny, layer: Layer.Floor });
    return b;
  }

  // ------------------------------------------------------------------ time

  update(h: Habitat, now: number, dt: number) {
    dt = Math.min(dt, 0.1); K.now = now;
    const quake = now - h.quake < 0.6;
    for (const b of this.bugs) {
      b.age += dt;
      if (b.layer === Layer.Air) continue;
      if (b.kind === "ants" || b.kind === "nanites") { this.roadTime(b, h, dt, quake); continue; }
      // their dealings with each other come first; then their own lives, in the world as each one sees it
      if (!this.eco.pre(b, h, now, dt)) this.live(b, this.eco.see(h, b), now, dt, quake);
      this.eco.after(b, h, dt);
    }
    this.eco.post(h, now, dt);
  }

  /** A fly's turn (the room calls this for each of them): its dealings, then its flight. */
  air(b: Bug, h: Habitat, dt: number, x0: number, y0: number, x1: number, y1: number) {
    if (b.kind === "fly" && this.eco.flyPre(b, h, dt)) return;
    airTime(b, h, dt, x0, y0, x1, y1, this.R);
  }

  private live(b: Bug, h: Habitat, now: number, dt: number, quake: boolean) {
    const sp = S[b.kind], R = this.R, d = h.danger(b.x, b.y), near = d < sp.scared || quake;
    const shy = sp.shy && b.kind !== "drone";
    // what it feels: fear rises fast and fades slow
    b.fear += ((near ? 1 : 0) - b.fear) * Math.min(1, dt * (near ? 6 : 0.8));
    b.glow += (h.beam(b.x, b.y) - b.glow) * Math.min(1, dt * 3);
    if (d < 6) { h.dangerAt(b.x, b.y); const want = wrap(Math.atan2(SPOT.y - b.y, SPOT.x - b.x) - b.a); b.look += (Math.max(-1, Math.min(1, want)) - b.look) * Math.min(1, dt * 4); }
    else b.look += (Math.sin(now * 0.4 + b.seed) * 0.4 - b.look) * Math.min(1, dt * 2);
    b.flick = b.kind === "cobra" || b.kind === "viper" || b.kind === "agama" ? flickOf(now, b.seed, b.mode === M.Walk ? 1.4 : 3.1) : 0;
    b.wait -= dt;

    // in its crack: out again when all is quiet
    if (b.mode === M.Hidden) {
      b.alpha = Math.max(0, b.alpha - dt * 4); b.v = 0;
      if (b.wait < 0 && !near && d > sp.scared * 1.6) { b.mode = M.Rest; b.wait = 0.6 + R() * 1.5; b.a = R() * TAU; }
      return;
    }
    b.alpha = Math.min(1, b.alpha + dt * 3);
    // the newer kin's own ways; and everybody's little doings while they wait (kin.ts)
    if (own(b, h, dt, R, near, quake)) return;
    acts(b, h, dt, R, b.mode === M.Rest && !near);

    // ---- special ways of being afraid
    if (b.kind === "cobra" && b.mode !== M.Flee) {
      // it rears and spreads its hood at him; if he stays, after a while it has had enough and goes
      const rearUp = d < sp.scared && d > 0.55 && b.dance < 5;
      b.dance = rearUp ? b.dance + dt : Math.max(0, b.dance - dt * 0.5);
      b.rear += ((rearUp ? 1 : 0) - b.rear) * Math.min(1, dt * (rearUp ? 2.5 : 1.2));
      if (rearUp) { b.v = 0; b.mode = M.Rest; b.wait = 1.5 + R() * 2; return; }
      if (d <= 0.55 || quake || (near && b.dance >= 5)) { b.dance = 0; this.flee(b, h); }
    } else if (b.kind === "cobra") b.rear = Math.max(0, b.rear - dt * 3);
    if (b.kind === "scorpion" && near && b.mode !== M.Flee) {
      // claws up and tail raised, facing it, backing off a little; and then away
      h.dangerAt(b.x, b.y); const face = Math.atan2(SPOT.y - b.y, SPOT.x - b.x); b.a += wrap(face - b.a) * Math.min(1, dt * 6);
      if (d < 0.6 || b.fear > 0.97 && R() < dt * 0.6) this.flee(b, h); else { b.v = -0.03; this.move(b, h, dt, -1); return; }
    }
    if (b.kind === "drone") {
      // it doesn't run: it stops and looks
      if (near) { h.dangerAt(b.x, b.y); const face = Math.atan2(SPOT.y - b.y, SPOT.x - b.x); b.a += wrap(face - b.a) * Math.min(1, dt * 1.5); b.look = 0; b.v = 0; return; }
    }
    if (b.kind === "larva") { if (b.mode === M.Walk && Math.sin(b.ph * 1.3) < 0.05) b.ph += dt * 2.4; b.v = sp.spd * Math.max(0, Math.sin(b.ph * 1.3)) * (1 - b.fear * 0.8) * 1.8; }
    if (b.kind === "scarab" && near) { b.v = 0; b.dance = Math.max(0, b.dance - dt * 2); return; }

    // ---- frightened: away, or into its crack
    if (near && b.mode !== M.Flee && b.kind !== "larva" && b.kind !== "viper") this.flee(b, h);
    if (b.kind === "viper" && d < 0.45 && b.mode !== M.Flee) { b.bury = Math.min(b.bury, 0.5); this.flee(b, h); }

    if (b.mode === M.Dangle) { this.dangle(b, h, dt); return; }
    if (b.mode === M.Rest) {
      b.v = Math.max(0, b.v - dt * 3);
      // what it does while it waits
      if (b.kind === "viper") b.bury = Math.min(1, b.bury + dt * (b.age > 3 ? 0.35 : 0));
      if (b.kind === "agama") b.pump = Math.sin(now * 0.5 + b.seed) > 0.4 ? 1 : 0;
      if (b.kind === "cricket") { b.pump = Math.sin(now * 0.37 + b.seed) > 0 ? 1 : 0; if (b.z > 0) { b.z = Math.max(0, b.z - dt * 0.4); b.vz = 0; } } // (down, if a jump ended in the air)
      if (b.kind === "scarab" && b.dance > 0) b.dance = b.wait > 0.4 ? 1 : 0;
      if (b.wait < 0) this.wander(b, h);
      return;
    }
    b.pump = 0;
    if (b.kind === "viper" && b.bury > 0.02) { b.bury = Math.max(0, b.bury - dt * 1.6); if (b.bury > 0.15) return; }
    this.move(b, h, dt, 1);
  }

  /** Off to a new place, near where it is. Now and then something particular instead. */
  private wander(b: Bug, h: Habitat) {
    const sp = S[b.kind], R = this.R;
    if (b.kind === "spider" && h.drop && R() < 0.2) { const fy = h.drop(b.x, b.y); if (!isNaN(fy) && fy - b.y > 0.3) { b.mode = M.Dangle; b.bx = b.y; b.by = b.y + (fy - b.y) * (0.35 + R() * 0.4); b.z = 0; b.wait = 3 + R() * 6; b.vz = 1; return; } }
    if (b.kind === "scarab" && R() < 0.3) { b.dance = 1; b.wait = 1.6 + R() * 1.4; return; }
    // the curious ones come and look at him, if he is still
    if ((b.kind === "skitter" || b.kind === "blinker") && R() < 0.5 && h.danger(b.x, b.y) < 4) {
      h.dangerAt(b.x, b.y); const dx = b.x - SPOT.x, dy = b.y - SPOT.y, l = Math.hypot(dx, dy) || 1, r = sp.scared * 1.25;
      const tx = SPOT.x + (dx / l) * r, ty = SPOT.y + (dy / l) * r;
      if (h.free(tx, ty, sp.layer, false)) { b.gx = tx; b.gy = ty; b.mode = M.Walk; return; }
    }
    if ((b.kind === "larva" || b.kind === "triskel") && h.lit && R() < 0.6 && h.lit(b.x, b.y)) { b.gx = SPOT.x; b.gy = SPOT.y; b.mode = M.Walk; return; }
    const shy = sp.shy && b.layer === Layer.Floor && EARTHLY.includes(b.kind);
    if (h.spot(b.layer, b.x, b.y, sp.dash ? sp.roam * (0.3 + R() * 0.7) : sp.roam, shy)) { b.gx = SPOT.x; b.gy = SPOT.y; b.mode = M.Walk; }
    else b.wait = 1 + R() * 2;
    // and the shy go home now and then, whether frightened or not
    if (sp.shy && b.hx !== b.x && R() < 0.12) { b.gx = b.hx; b.gy = b.hy; b.mode = M.Flee; b.wait = 0; }
  }

  flee(b: Bug, h: Habitat) {
    const sp = S[b.kind];
    if (sp.shy && h.crack(b.layer, b.x, b.y) && Math.hypot(SPOT.x - b.x, SPOT.y - b.y) < 3.5) {
      // into the nearest crack, which is its home now
      b.hx = b.gx = SPOT.x; b.hy = b.gy = SPOT.y;
      if (b.layer === Layer.Floor && !this.cracks.some((k) => Math.abs(k.x - b.hx) < 0.05 && Math.abs(k.y - b.hy) < 0.05) && this.cracks.length < 14) this.cracks.push({ x: b.hx, y: b.hy, layer: b.layer });
    } else {
      h.dangerAt(b.x, b.y); const dx = b.x - SPOT.x, dy = b.y - SPOT.y, l = Math.hypot(dx, dy) || 1;
      let ok = false;
      for (let k = 0; k < 6 && !ok; k++) { const a = Math.atan2(dy, dx) + (k - 2.5) * 0.5, r = 0.6 + this.R() * 0.8; const tx = b.x + Math.cos(a) * r, ty = b.y + Math.sin(a) * r; if (h.free(tx, ty, b.layer, false)) { b.gx = tx; b.gy = ty; ok = true; } }
      if (!ok) { b.gx = b.x + (dx / l) * 0.3; b.gy = b.y + (dy / l) * 0.3; }
    }
    b.mode = M.Flee; b.dance = 0;
    if (b.kind === "cricket") b.wait = 0;
  }

  /** Steps toward its goal: turns as fast as its kind turns, speeds up and slows down, and stops at what it can't cross. */
  private move(b: Bug, h: Habitat, dt: number, dir: number) {
    const sp = S[b.kind], R = this.R, flee = b.mode === M.Flee;
    const dx = b.gx - b.x, dy = b.gy - b.y, dist = Math.hypot(dx, dy);
    if (dir > 0 && dist < Math.max(0.03, b.sz * 0.2)) {
      if (flee && Math.hypot(b.hx - b.x, b.hy - b.y) < Math.max(0.03, b.sz * 0.2) + 0.02 && S[b.kind].shy) { b.mode = M.Hidden; b.wait = 5 + R() * 12; b.v = 0; return; }
      b.mode = M.Rest; b.wait = sp.rest[0] + R() * (sp.rest[1] - sp.rest[0]) * (flee ? 0.5 : 1); b.v = 0;
      if (b.kind === "scarab" && R() < 0.4) { b.dance = 1; b.wait = 2 + R(); }
      return;
    }
    let want = Math.atan2(dy, dx);
    if (b.kind === "skitter") want += Math.sin(b.ph * 0.37) * 0.35;
    // the long ones go in waves about the way they mean to go: the track the head makes is the shape of the body
    const wave = b.kind === "cobra" ? 1.05 : b.kind === "eelpede" ? 0.8 : b.kind === "centipede" ? 0.3 : 0;
    if (wave && dir > 0) { b.base += Math.max(-sp.turn * dt, Math.min(sp.turn * dt, wrap(want - b.base))); b.a = b.base + Math.sin(b.kind === "centipede" ? b.ph * 0.22 : b.ph) * wave; }
    else if (dir > 0) { b.a += Math.max(-sp.turn * dt, Math.min(sp.turn * dt, wrap(want - b.a))); b.base = b.a; }
    // the dashers go flat out and stop dead; the rest ease
    const top = (flee ? sp.run : sp.spd) * (b.kind === "larva" ? 0 : 1), slow = Math.min(1, dist / (b.sz * 1.5 + 0.05));
    if (b.kind !== "larva" && dir > 0) b.v += ((sp.dash ? top : top * (0.35 + 0.65 * slow)) - b.v) * Math.min(1, dt * (sp.dash ? 14 : 4));
    // the drone moves like a machine: go, stop, go
    if (b.kind === "drone") b.v *= Math.sin(b.age * 2.2 + b.seed) > -0.3 ? 1 : 0;
    // the cricket jumps instead of walking
    if (b.kind === "cricket") {
      if (b.z <= 0 && b.vz <= 0) { if (b.wait < 0 || flee) { b.vz = 1.1 + R() * 0.4; b.z = 0.0001; b.wait = 0.2 + R() * (flee ? 0.1 : 1.5); } else { b.v = 0; return; } }
      b.vz -= dt * 6; b.z += b.vz * dt * 0.25; if (b.z <= 0) { b.z = 0; b.vz = 0; b.v = 0; } else b.v = flee ? 1.0 : 0.7;
    }
    const facing = b.kind === "triskel" ? want : b.a, nx = b.x + Math.cos(facing) * b.v * dt * dir, ny = b.y + Math.sin(facing) * b.v * dt * dir;
    if (b.kind === "triskel") b.a = want;
    const shy = sp.shy && EARTHLY.includes(b.kind) && !flee;
    if (b.layer === Layer.Air || h.free(nx, ny, b.layer, shy) || (flee && Math.hypot(b.hx - nx, b.hy - ny) < 0.25)) this.stepTo(b, nx, ny, Math.abs(b.v) * dt);
    else { b.v = 0; b.mode = M.Rest; b.wait = 0.2 + R() * 0.8; }
  }

  /** Puts it at (x, y), having come `dist` to get there: its feet, its ball, its body and its tracks all follow. */
  stepTo(b: Bug, x: number, y: number, dist: number) {
    b.x = x; b.y = y;
    if (b.kind === "scarab" && !isNaN(b.bx)) { const br = b.sz * 0.42, ba = b.a; b.bx = b.x + Math.cos(ba) * (b.sz * 0.62 + br); b.by = b.y + Math.sin(ba) * (b.sz * 0.62 + br); b.ball += dist / br; }
    const before = b.ph;
    b.ph += (dist * TAU) / S[b.kind].stride;
    b.spine?.follow(b.x, b.y);
    // the viper leaves its tracks a stride apart; the larva its light
    if (b.kind === "viper" && Math.floor(before / TAU) !== Math.floor(b.ph / TAU) && b.trail) {
      const T = b.trail, cap = T.length / 4, k = b.tn < cap ? b.tn++ : (b.trail.copyWithin(0, 4), cap - 1);
      T[k * 4] = b.x; T[k * 4 + 1] = b.y; T[k * 4 + 2] = b.a - 1.15; T[k * 4 + 3] = K.now;
    }
    if (b.kind === "larva" && b.trail) {
      const T = b.trail, cap = T.length / 3, last = b.tn ? b.tn - 1 : -1;
      if (last < 0 || Math.hypot(T[last * 3] - b.x, T[last * 3 + 1] - b.y) > b.sz * 0.25) { const k = b.tn < cap ? b.tn++ : (T.copyWithin(0, 3), cap - 1); T[k * 3] = b.x; T[k * 3 + 1] = b.y; T[k * 3 + 2] = K.now; }
    }
  }

  /** For the films: moved by a script, not by its own wishes. It faces the way it goes unless told `face`. */
  drive(b: Bug, x: number, y: number, dt: number, face?: number) {
    const d = Math.hypot(x - b.x, y - b.y);
    if (face !== undefined) b.a = face; else if (d > 1e-4) b.a = Math.atan2(y - b.y, x - b.x);
    b.v = dt > 0 ? d / dt : 0; b.age += dt;
    this.stepTo(b, x, y, d);
  }

  /** A spider lets itself down on its thread, hangs turning, and climbs back. Its anchor is in bx, the bottom of its drop in by. */
  private dangle(b: Bug, h: Habitat, dt: number) {
    const scared = h.danger(b.x, b.y) < 1.2;
    if (b.vz > 0 && !scared) { b.z = Math.min(1, b.z + dt * 0.45); if (b.z >= 1) b.vz = 0; }
    else if (b.wait < 0 || scared) { b.vz = 0; b.z = Math.max(0, b.z - dt * (scared ? 2.2 : 0.35)); if (b.z <= 0) { b.mode = M.Rest; b.wait = 1; b.y = b.bx; b.a = -Math.PI / 2; return; } }
    const e = b.z * b.z * (3 - 2 * b.z);
    b.y = b.bx + (b.by - b.bx) * e;
    b.a = Math.PI / 2 + Math.sin(K.now * 0.8 + b.seed) * 0.5; b.v = 0;
  }

  /** The column goes on to and fro; ants meeting touch feelers; when something comes close they scatter. */
  private roadTime(b: Bug, h: Habitat, dt: number, quake: boolean) {
    const T = b.trail!, n = b.tn, len = Math.hypot(b.gx - b.hx, b.gy - b.hy) + Math.hypot(b.bx - (b.hx + b.gx) / 2, b.by - (b.hy + b.gy) / 2), sp = S[b.kind];
    for (let k = 0; k < n; k++) {
      const o = k * ANT, u = T[o], q = 1 - u;
      const px = q * q * b.hx + 2 * q * u * b.bx + u * u * b.gx, py = q * q * b.hy + 2 * q * u * b.by + u * u * b.gy;
      const fright = quake || h.danger(px, py) < sp.scared;
      T[o + 4] += ((fright ? 1 : 0) - T[o + 4]) * Math.min(1, dt * (fright ? 5 : 0.7));
      if (T[o + 6] > 0) { T[o + 6] -= dt; if (T[o + 6] <= 0) T[o + 6] = -2 - this.R() * 3; continue; }
      T[o + 6] = Math.min(0, T[o + 6] + dt);
      const v = sp.spd * (1 + T[o + 4] * 1.5) * (0.8 + 0.4 * Math.sin(k * 7.1));
      T[o] += (T[o + 1] * v * dt) / Math.max(0.3, len); T[o + 3] += (v * dt * TAU) / sp.stride;
      if (T[o] > 1) { T[o] = 1; T[o + 1] = -1; T[o + 2] = this.R() < 0.8 ? 1 : 0; T[o + 5] = -0.5 + (this.R() - 0.5) * 0.4; }
      if (T[o] < 0) { T[o] = 0; T[o + 1] = 1; T[o + 2] = 0; T[o + 5] = 0.5 + (this.R() - 0.5) * 0.4; }
      // two meeting head-on stop to touch feelers, now and then
      if (T[o + 6] === 0 && T[o + 4] < 0.1) for (let j = 0; j < n; j++) {
        const p = j * ANT; if (j === k || T[p + 1] === T[o + 1] || T[p + 6] !== 0) continue;
        if (Math.abs(T[p] - T[o]) * len < b.sz * 0.9 && this.R() < 0.5) { T[o + 6] = 0.35 + this.R() * 0.3; T[p + 6] = T[o + 6]; break; }
      }
    }
  }

  // ------------------------------------------------------------------ drawing

  /** Tracks in the sand and trails of light: under everything. */
  drawMarks(c: C) {
    for (const b of this.bugs) { if (b.kind === "viper") viperTracks(c, b); else if (b.kind === "larva" && !hidden("larva")) larvaTrail(c, b); else kinMarks(c, b); }
    this.eco.drawFloor(c, !!this.ink);
  }
  /** The cracks people live in. */
  drawCracks(c: C, layer: Layer) {
    if (this.ink) return;
    c.fillStyle = "rgba(14,8,4,0.75)"; c.strokeStyle = "rgba(255,232,190,0.14)"; c.lineWidth = K.px * 0.8; // a hair: this is drawn in tile units, where 0.6 would be most of a hex
    for (const k of this.cracks) {
      if (k.layer !== layer) continue;
      c.beginPath(); c.moveTo(k.x - 0.045, k.y + 0.004); c.quadraticCurveTo(k.x - 0.01, k.y - 0.03, k.x + 0.006, k.y - 0.012); c.quadraticCurveTo(k.x + 0.03, k.y - 0.022, k.x + 0.05, k.y + 0.002); c.quadraticCurveTo(k.x, k.y + 0.012, k.x - 0.045, k.y + 0.004); c.fill(); c.stroke();
    }
  }

  /** The creatures of one layer, the far ones first. */
  private order: Bug[] = [];
  private rimPal: Pal | null = null;
  draw(c: C, layer: Layer, rim?: { color: string; dx: number; dy: number }) {
    const list = this.order; list.length = 0;
    for (const b of this.bugs) if (b.layer === layer && !hidden(b.kind) && !this.eco.gone.has(b) && (b.alpha > 0.02 || b.kind === "ants" || b.kind === "nanites")) list.push(b);
    list.sort(byY);
    if (rim) {
      // the light along their edges: the same shapes in the light's colour, a little off, under them
      if (!this.rimPal || this.rimPal.a !== rim.color) { const R = this.palette("fly"); R.a = R.b = R.c = R.d = R.e = rim.color; R.ink = true; this.rimPal = R; }
      c.save(); c.translate(rim.dx, rim.dy);
      for (const b of list) { const keep = b.pal; b.pal = this.rimPal; this.one(c, b); b.pal = keep; }
      c.restore();
    }
    for (const b of list) this.one(c, b);
    if (layer === Layer.Floor) this.eco.drawPuffs(c);
  }

  private one(c: C, b: Bug) {
    c.save();
    // into its crack: it shrinks into the dark
    if (b.alpha < 1) { c.globalAlpha *= b.alpha; }
    K.ga = c.globalAlpha;
    c.lineCap = "round"; c.lineJoin = "round";
    if (this.eco.drawInstead(c, b)) { c.restore(); return; }
    switch (b.kind) {
      case "cobra": cobra(c, b); break;
      case "viper": viper(c, b); break;
      case "scarab": scarab(c, b); break;
      case "ants": ants(c, b, b.hx, b.hy, b.gx, b.gy, b.bx, b.by); break;
      case "nanites": this.nanites(c, b); break;
      case "centipede": centipede(c, b); break;
      case "scorpion": scorpion(c, b); break;
      case "spider":
        if (b.mode === M.Dangle) {
          // the thread, a hair wide whatever the scale, and the little web it hangs from
          const ink = b.pal.ink ? b.pal.a : "rgba(232,232,240,0.5)", ax = b.x, ay = b.bx - 0.05, r = b.sz * 0.9;
          c.strokeStyle = ink; c.lineWidth = K.px * 0.8; c.beginPath(); c.moveTo(ax, ay); c.lineTo(b.x, b.y); c.stroke();
          if (!b.pal.ink) c.strokeStyle = "rgba(232,232,240,0.28)";
          c.beginPath();
          for (let k = 0; k < 5; k++) { const a = Math.PI * (0.1 + 0.2 * k); c.moveTo(ax, ay); c.lineTo(ax + Math.cos(a) * r, ay + Math.sin(a) * r * 0.7); }
          for (const f of [0.45, 0.8]) for (let k = 0; k < 4; k++) { const a0 = Math.PI * (0.1 + 0.2 * k), a1 = a0 + Math.PI * 0.2; c.moveTo(ax + Math.cos(a0) * r * f, ay + Math.sin(a0) * r * f * 0.7); c.quadraticCurveTo(ax + Math.cos((a0 + a1) / 2) * r * f * 0.82, ay + Math.sin((a0 + a1) / 2) * r * f * 0.57, ax + Math.cos(a1) * r * f, ay + Math.sin(a1) * r * f * 0.7); }
          c.stroke();
        }
        spider(c, b); break;
      case "cricket": cricket(c, b); break;
      case "agama": agama(c, b); break;
      case "gecko": gecko(c, b); break;
      case "fly": fly(c, b); break;
      case "skitter": skitter(c, b); break;
      case "triskel": triskel(c, b); break;
      case "eelpede": eelpede(c, b); break;
      case "hexlizard": hexlizard(c, b); break;
      case "larva": larva(c, b); break;
      case "blinker": blinker(c, b); break;
      case "drone": drone(c, b); break;
      case "floater": floater(c, b); break;
      default: drawKin(c, b);
    }
    this.eco.drawOver(c, b);
    c.restore();
  }

  private nanites(c: C, b: Bug) {
    const T = b.trail!, n = b.tn;
    for (let k = 0; k < n; k++) {
      const o = k * ANT, u = T[o], q = 1 - u, dir = T[o + 1], scat = T[o + 4];
      if (T[o + 6] > 99) continue; // away from the road (ecology.ts)
      const px = q * q * b.hx + 2 * q * u * b.bx + u * u * b.gx, py = q * q * b.hy + 2 * q * u * b.by + u * u * b.gy;
      let tx = 2 * q * (b.bx - b.hx) + 2 * u * (b.gx - b.bx), ty = 2 * q * (b.by - b.hy) + 2 * u * (b.gy - b.by); const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const side = T[o + 5] * b.sz * 1.2, a = Math.atan2(ty * dir, tx * dir) + scat * Math.sin(k * 3.7) * 2;
      nanite(c, px - ty * side + Math.cos(k * 2.3) * scat * b.sz * 5, py + tx * side + Math.sin(k * 1.9) * scat * b.sz * 5, a, b.sz, T[o + 3], b.pal, T[o + 2]);
    }
  }
}

/** Air creatures (flies, lamp-jellies) drift by themselves: a little flight model, kept apart from the walkers. */
export function airTime(b: Bug, h: Habitat, dt: number, x0: number, y0: number, x1: number, y1: number, R: () => number) {
  const sp = S[b.kind], d = h.danger(b.x, b.y), t = K.now + b.seed;
  b.wait -= dt;
  if (b.kind === "fly") {
    const landed = b.z <= 0.001;
    if (landed) {
      b.v = 0;
      if (d < sp.scared || b.wait < 0) { b.vz = 0.9; b.z = 0.002; b.wait = 2 + R() * 4; b.gx = x0 + R() * (x1 - x0); b.gy = y0 + R() * (y1 - y0); }
      return;
    }
    // a fly's flight: sudden straight darts and tight little loops
    if (b.wait < 0 || Math.hypot(b.gx - b.x, b.gy - b.y) < 0.05) {
      if (R() < 0.3 && (h.free(b.x, b.y, Layer.Floor, false) || h.free(b.x, b.y, Layer.Wall, false))) { b.vz = -0.6; b.wait = 2 + R() * 5; }
      else { b.gx = Math.max(x0, Math.min(x1, b.x + (R() - 0.5) * 1.4)); b.gy = Math.max(y0, Math.min(y1, b.y + (R() - 0.5) * 1)); b.wait = 0.4 + R() * 1.2; }
    }
    const want = Math.atan2(b.gy - b.y, b.gx - b.x) + Math.sin(t * 9) * 0.9;
    b.a += wrap(want - b.a) * Math.min(1, dt * sp.turn);
    b.v += ((d < sp.scared ? sp.run : sp.spd) - b.v) * Math.min(1, dt * 6);
    b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * dt;
    b.z = Math.max(0, Math.min(0.5, b.z + (b.vz !== 0 ? b.vz * dt : (0.3 + Math.sin(t * 3) * 0.08 - b.z) * dt * 3)));
    if (b.vz > 0 && b.z > 0.25) b.vz = 0;
    if (b.vz < 0 && b.z <= 0) { b.z = 0; b.vz = 0; }
    return;
  }
  // the lamp-jelly: slow pulses of travel, drifting about the room's upper air
  if (b.wait < 0 || Math.hypot(b.gx - b.x, b.gy - b.y) < 0.1) { b.gx = x0 + R() * (x1 - x0); b.gy = y0 + R() * (y1 - y0); b.wait = 6 + R() * 8; }
  const pulse = Math.max(0, Math.sin(t * 2.2)), dx = b.gx - b.x, dy = b.gy - b.y, l = Math.hypot(dx, dy) || 1, flee = d < sp.scared ? 2.5 : 1;
  b.x += (dx / l) * sp.spd * pulse * flee * dt; b.y += (dy / l) * sp.spd * pulse * flee * dt; b.z = 0.35 + Math.sin(t * 0.6) * 0.08;
}
