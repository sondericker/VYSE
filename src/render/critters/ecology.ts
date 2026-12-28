// How the small creatures deal with each other. Every dealing follows a rule a watcher could work out, and the
// same meeting always goes the same kind of way:
//   - a hungry scorpion that comes to an ant road stops and picks ants off it; the road parts round it, and closes
//     again once it has had its fill and gone. A fed one walks across.
//   - ants part round anything standing on their road; a centipede that crosses it is mobbed, and runs (and keeps
//     clear of the place a while).
//   - anything dead near an ant road (a fly that has had its day, a cricket's legs) is fetched and carried home.
//   - a spider takes a fly that lands near it on its wall, or below it (it drops on its thread), or blunders into
//     it as it hangs; it wraps it and takes it home. A gecko takes flies on the wall-tops.
//   - an agama stalks a cricket only while the cricket sings (a singing cricket hears nothing, and stays put); a
//     silent cricket would hear it, so in the silences it freezes.
//   - crickets go quiet while something that eats them is in sight.
//   - everything small gives a snake a wide berth, but a viper under the sand can't be seen: what wanders over its
//     head is taken.
//   - a scarab with a ball draws a rival now and then; they wrestle, and the bigger keeps the ball, the smaller is
//     thrown on its back and goes.
//   - flies come down to dung and to the dead.
//   - on the ship: a drone runs down after a few minutes and stands dead; if there are nanites they take it apart,
//     carry it home, and build it again at their nest. Anything the drone's light falls on stands still till it
//     passes. The hexlizard stalks larvae, but never in the light, where they go to be safe. Skitters graze the
//     light a larva leaves behind. Everything keeps clear of the eelpede.
// Purely to look at: nothing here touches the game's State.
import type { Colony, Habitat } from "./life";
import { Act, Bug, C, K, Kind, Layer, Pal, TAU, frame, hair, shadow } from "./kit";
import { ANT, ant } from "./earth";
import { nanite } from "./alien";
import { GK, GS, RQ, nestClip, roadLen, roadPoint } from "./gap";
import { cobra } from "./earth";
import { mongoose } from "./mongoose";

/** Colony's own modes (life.ts, M). */
const REST = 0, WALK = 1, FLEE = 2, HIDDEN = 3, DANGLE = 4;

const enum Do { None = 0, Feed, Stalk, Lunge, Eat, Wrap, Drop, Strike, Down, Build, Come, Grapple, Flipped, Leave, Graze, Frozen, Snap, Chase }
/** What it holds in its mouth or claws, to draw. */
const enum Held { None = 0, Ant, Bundle, Legs }

interface St {
  do: Do; t: number; prey: Bug | null; n: number;
  /** sated until this age */
  full: number;
  /** a place it has learnt to fear, and until what age */
  fx: number; fy: number; fUntil: number;
  hush: number; held: Held; chew: number; cool: number; show: number;
  x: number; y: number; ax: number;
  sz0: number; battery: number;
  land: boolean; lure: number; life: number;
}
/** A dead thing on the floor: 0 a cricket's legs, 1 a fly. */
interface Morsel { x: number; y: number; a: number; kind: number; born: number; road: Bug | null; u: number; stage: number; t: number; sz: number;
  /** left too long: something under the floor takes it, in jerks, down the nearest gap (its mouth, the way in; pull 0 not yet) */
  gx: number; gy: number; ga: number; pull: number;
  /** something bigger, as it lies (duel.ts): kind 2 a mongoose, 3 a snake. Nobody can carry that; they only come and see */
  body?: Bug; }
/** An ant (or nanite) off its road on an errand: fetching, mobbing, taking a drone apart. */
interface Runner { road: Bug; k: number; x: number; y: number; a: number; ph: number; carry: number; job: number; t: number; m: Morsel | null; on: Bug | null; ox: number; oy: number; seg: number }
interface RoadSt { base: Float32Array; det: Float32Array; away: Uint8Array; back: Float32Array; dir: Float32Array }
interface Puff { x: number; y: number; vx: number; vy: number; t: number; max: number; r: number; col: string; glow: boolean }

const wrap = (a: number) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const lim = (v: number, m: number) => (v < -m ? -m : v > m ? m : v);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** How easily each kind takes fright at him when he is in a hurry (1: as most do). A mouse is gone; a beetle has work to do. */
const NERVE: Partial<Record<Kind, number>> = {
  cobra: 0.5, viper: 0.3, scarab: 0.15, ants: 0.5, centipede: 1.2, scorpion: 0.7, cricket: 1.4, agama: 1.5, gecko: 1.3, triskel: 0.8, eelpede: 0.6, hexlizard: 1.5, larva: 0.3, blinker: 1.1,
  drone: 0.1, nanites: 0.4, floater: 0.4, mantis: 0.5, antlion: 0.2, solifuge: 1.3, millipede: 0.2, bat: 0.8, toad: 0.6, silverfish: 1.7, nutcrab: 0.5, prismite: 0.8, reeler: 0.9,
};
/** By how much its flight distance is stretched just now: well short of 1 while he goes softly, past it when he does not. */
export const flight = (k: Kind, alarm?: number) => (alarm === undefined ? 1 : 0.45 + 1.55 * alarm * (NERVE[k] ?? 1));

/** Who each kind keeps clear of: (who, how much further than its own fright distance). */
const DREAD: Partial<Record<Kind, Kind[]>> = {
  cricket: ["cobra", "viper", "scorpion", "centipede", "agama", "solifuge", "mongoose"], silverfish: ["solifuge", "cobra", "viper", "mongoose"], solifuge: ["mongoose"], mantis: ["mongoose"],
  scarab: ["cobra", "viper", "mongoose"], centipede: ["cobra", "viper", "mongoose"], scorpion: ["cobra", "mongoose"], agama: ["cobra", "viper", "mongoose"], viper: ["mongoose"], toad: ["mongoose"],
  skitter: ["eelpede"], triskel: ["eelpede"], blinker: ["eelpede"], hexlizard: ["eelpede"], drone: ["eelpede"],
};
const BERTH: Partial<Record<Kind, number>> = { cobra: 0.45, eelpede: 0.4, viper: 0.2 };
/** What a buried viper takes. */
const VIPER_FOOD = new Set<Kind>(["cricket", "agama", "centipede", "skitter", "blinker", "silverfish", "solifuge", "toad"]);
/** What the drone's light stills. */
const STILLED = new Set<Kind>(["skitter", "triskel", "blinker", "larva", "hexlizard", "prismite", "reeler", "nutcrab"]);
/** How long before a creature that was eaten is replaced by another of its kind (seconds: least, and spread). */
const AGAIN: Partial<Record<Kind, [number, number]>> = { silverfish: [90, 90], toad: [180, 120], solifuge: [180, 120], fly: [35, 50], cricket: [70, 80], larva: [100, 100], agama: [140, 120], centipede: [140, 120], skitter: [120, 100], blinker: [120, 100] };

const RP = { x: 0, y: 0, tx: 1, ty: 0 };
/** Far off over the far wall, out of sight (in a room's units): where a fly goes when it leaves, and comes back from. */
const OFF = -6;
/** Where on a road (a quadratic from its nest hx,hy through bx,by to its find gx,gy) u is, and which way it runs (below 0: in the nest). */
function roadAt(r: Bug, u: number) { roadPoint(r, u); RP.x = RQ.x; RP.y = RQ.y; RP.tx = RQ.tx; RP.ty = RQ.ty; }
/** Ant k of a road is down in its nest just now, out of sight and out of reach. */
const inNest = (r: Bug, k: number) => r.trail![k * ANT] < 0;
/** How far into the nest, as a part of the road, an ant goes (life.ts NEST). */
const nestU = (r: Bug) => -0.08 / Math.max(0.3, roadLen(r));
const RN = { u: 0, d: 99, x: 0, y: 0 };
/** The nearest place on a road to (x, y). */
function roadNear(r: Bug, x: number, y: number) {
  let bu = 0, bd = 1e9;
  for (let i = 0; i <= 20; i++) { roadAt(r, i / 20); const d = (RP.x - x) ** 2 + (RP.y - y) ** 2; if (d < bd) { bd = d; bu = i / 20; } }
  for (let s = 0.025; s > 0.002; s *= 0.5) for (const u of [bu - s, bu + s]) { if (u < 0 || u > 1) continue; roadAt(r, u); const d = (RP.x - x) ** 2 + (RP.y - y) ** 2; if (d < bd) { bd = d; bu = u; } }
  roadAt(r, bu); RN.u = bu; RN.d = Math.sqrt(bd); RN.x = RP.x; RN.y = RP.y;
}
/** Where ant k of a road is drawn (as ants() in earth.ts places it, without its scatter). */
function antAt(r: Bug, k: number) {
  const T = r.trail!, o = k * ANT; roadAt(r, T[o]);
  const wob = r.kind === "nanites" ? T[o + 5] * r.sz * 1.2 : Math.sin(T[o + 3] * 0.35 + k) * r.sz * 0.3 + T[o + 5] * r.sz * 0.9;
  RP.x -= RP.ty * wob; RP.y += RP.tx * wob;
}

/** The habitat as one creature sees it: its frights include what it has learnt to fear and what would eat it. */
class View implements Habitat {
  h!: Habitat; b!: Bug; e!: Ecology;
  get quake() { return this.h.quake; }
  get alarm() { return this.h.alarm; }
  get moves() { return this.h.moves; }
  set quake(v: number) { this.h.quake = v; }
  free(x: number, y: number, layer: Layer, shy: boolean) { return this.h.free(x, y, layer, shy); }
  spot(layer: Layer, x: number, y: number, r: number, shy: boolean) { return this.h.spot(layer, x, y, r, shy); }
  crack(layer: Layer, x: number, y: number) { return this.h.crack(layer, x, y); }
  beam(x: number, y: number) { return this.h.beam(x, y); }
  lit(x: number, y: number) { return this.h.lit ? this.h.lit(x, y) : false; }
  drop(x: number, y: number) { return this.h.drop ? this.h.drop(x, y) : NaN; }
  danger(x: number, y: number) { const d = this.h.danger(x, y) / flight(this.b.kind, this.h.alarm); const t = this.e.threat(this.b, x, y); return t < d ? t : d; }
  dangerAt(x: number, y: number) {
    const d = this.h.danger(x, y) / flight(this.b.kind, this.h.alarm), t = this.e.threat(this.b, x, y);
    if (t < d) { SPOT_REF.x = TP.x; SPOT_REF.y = TP.y; } else this.h.dangerAt(x, y);
  }
}
const TP = { x: 0, y: 0 };
/** life.ts's SPOT, handed over at start (to keep the modules from importing each other at load). */
let SPOT_REF = { x: 0, y: 0 };

export class Ecology {
  private st = new Map<Bug, St>();
  private roads = new Map<Bug, RoadSt>();
  readonly gone = new Set<Bug>();
  private again: { b: Bug; at: number }[] = [];
  morsels: Morsel[] = [];
  private runners: Runner[] = [];
  private puffs: Puff[] = [];
  private view = new View();
  private last = -1;
  private antPal: Pal | null = null;
  private now = 0;

  constructor(private col: Colony, spot: { x: number; y: number }, private hidden: (k: Kind) => boolean) { SPOT_REF = spot; this.view.e = this; }

  private s(b: Bug): St {
    let s = this.st.get(b);
    if (!s) {
      const R = this.col.R;
      s = { do: Do.None, t: 0, prey: null, n: 0, full: 20 + R() * 40, fx: 0, fy: 0, fUntil: -1, hush: 0, held: Held.None, chew: 0, cool: 150 + R() * 200, show: 0, x: 0, y: 0, ax: 0, sz0: b.sz, battery: 140 + R() * 200, land: false, lure: 6 + R() * 10, life: 240 + R() * 420 };
      this.st.set(b, s);
    }
    return s;
  }
  /** Busy with something of ours (so not to be interrupted by idle acts). */
  busy(b: Bug) { const s = this.st.get(b); return !!s && s.do !== Do.None; }
  private seen(b: Bug) { return !this.gone.has(b) && !this.hidden(b.kind) && b.alpha > 0.5 && (!b.gap || b.gap.st === GS.Toward); }

  /** The habitat as b sees it. */
  see(h: Habitat, b: Bug): Habitat { this.view.h = h; this.view.b = b; return this.view; }

  /** How far the nearest thing b dreads is from (x, y), and where it is (TP). */
  threat(b: Bug, x: number, y: number): number {
    let best = 99;
    const s = this.st.get(b);
    if (s && s.fUntil > b.age) { best = Math.hypot(s.fx - x, s.fy - y); TP.x = s.fx; TP.y = s.fy; }
    const dread = DREAD[b.kind]; if (!dread) return best;
    for (const o of this.col.bugs) {
      if (o === b || !dread.includes(o.kind) || !this.seen(o)) continue;
      if (o.kind === "viper" && o.bury > 0.5) continue;           // under the sand: unseen
      const os = this.st.get(o); if (os && os.do === Do.Stalk && os.prey === b) continue; // creeping up: unnoticed
      let d = 99, px = o.x, py = o.y;
      if (o.spine) { for (let k = 0; k < o.spine.n; k += 5) { const sx = o.spine.px(k), sy = o.spine.py(k), e = Math.hypot(sx - x, sy - y); if (e < d) { d = e; px = sx; py = sy; } } }
      else d = Math.hypot(o.x - x, o.y - y);
      d -= BERTH[o.kind] ?? 0;
      if (d < best) { best = d; TP.x = px; TP.y = py; }
    }
    return best;
  }

  // ------------------------------------------------------------------ each creature, before it lives its own life

  /** True if what it does this frame is ours (and life.ts leaves it be). */
  pre(b: Bug, h: Habitat, now: number, dt: number): boolean {
    if (this.gone.has(b)) { b.v = 0; return true; }
    if (b.gap && b.gap.st !== GS.Toward) return false;   // in its gap: life.ts brings it out first
    const s = this.s(b), sp = this.col.spec(b.kind), d = h.danger(b.x, b.y) / flight(b.kind, h.alarm);
    s.cool -= dt; s.chew = Math.max(0, s.chew - dt);
    if (s.do !== Do.None) {
      // him close: drop it all and run (but a beetle on its back can't, and a dead drone doesn't care)
      if (d < sp.scared && s.do !== Do.Flipped && s.do !== Do.Down && s.do !== Do.Build && s.do !== Do.Leave) { this.end(b, s); if ((s.do as Do) === Do.None) return false; }
      if (s.do !== Do.Leave && s.do !== Do.Down && s.do !== Do.Build && s.do !== Do.Come) b.alpha = Math.min(1, b.alpha + dt * 3);
      return this.busyWith(b, s, h, now, dt);
    }
    if (b.mode === HIDDEN || b.mode === DANGLE || b.mode === FLEE || b.fear > 0.3 || b.alpha < 0.9 || this.hidden(b.kind)) return false;
    if (this.begin(b, s, h, dt, d)) { if ((s.do as Do) !== Do.Snap) { b.act = 0; b.actT = -2; } return true; }   // (any idle act of its own gives way)
    return false;
  }

  /** Whether something of ours starts for b now. */
  private begin(b: Bug, s: St, h: Habitat, dt: number, d: number): boolean {
    const R = this.col.R, hungry = b.age > s.full;
    switch (b.kind) {
      case "scorpion": {
        if (!hungry) break;
        for (const r of this.col.bugs) {
          if (r.kind !== "ants" || this.hidden("ants")) continue;
          roadNear(r, b.x, b.y);
          if (RN.d < b.sz * 0.75 + 0.1) { s.do = Do.Feed; s.t = 10 + R() * 8; s.n = 0; s.cool = 0.8; s.x = RN.x; s.y = RN.y; s.prey = r; b.v = 0; return true; }
          // at the end of a rest, a hungry one goes looking for the road, if there is one near
          if (b.mode === REST && b.wait < dt && RN.d < 2.6 && R() < 0.6) {
            const ox = b.x - RN.x, oy = b.y - RN.y, l = Math.hypot(ox, oy) || 1, tx = RN.x + (ox / l) * b.sz * 0.5, ty = RN.y + (oy / l) * b.sz * 0.5;
            if (h.free(tx, ty, Layer.Floor, false)) { b.gx = tx; b.gy = ty; b.mode = WALK; }
          }
        }
        break;
      }
      case "agama": case "hexlizard": {
        if (!hungry || b.mode !== REST) break;
        const want: Kind = b.kind === "agama" ? "cricket" : "larva";
        for (const q of this.col.bugs) {
          if (q.kind !== want || !this.seen(q) || q.mode === HIDDEN || q.z > 0) continue;
          if (want === "larva" && q.glow > 0.3) continue;
          const e = Math.hypot(q.x - b.x, q.y - b.y);
          if (e < 2.6 && e > 0.3) { s.do = Do.Stalk; s.prey = q; s.t = 50; return true; }
        }
        break;
      }
      case "gecko": case "spider": {
        if (!hungry || b.mode !== REST && b.mode !== WALK) break;
        for (const q of this.col.bugs) {
          if (q.kind !== "fly" || !this.seen(q) || q.z > 0.001) continue;
          const onTop = h.free(q.x, q.y, Layer.Wall, false), e = Math.hypot(q.x - b.x, q.y - b.y);
          if (onTop && b.layer === Layer.Wall && e < (b.kind === "gecko" ? 1.8 : 1.3) && e > 0.1 && this.clear(h, b.x, b.y, q.x, q.y, Layer.Wall)) { s.do = Do.Stalk; s.prey = q; s.t = 30; return true; }
          // a spider over the floor where a fly has come down: down on its thread
          if (b.kind === "spider" && !onTop && h.drop && Math.abs(q.x - b.x) < 0.3 && q.y - b.y > 0.3 && q.y - b.y < 1.2) {
            const fy = h.drop(b.x, b.y); if (isNaN(fy)) continue;
            s.do = Do.Drop; s.prey = q; s.x = q.x; s.y = q.y; b.bx = b.y; b.by = q.y - b.sz * 0.2; b.z = 0; b.vz = 1; b.mode = DANGLE; s.t = 0; return true;
          }
        }
        break;
      }
      case "toad": case "mantis": {
        // the toad's tongue, the mantis's arms: whatever comes in reach while it sits still
        if (!hungry || b.mode !== REST || b.act === Act.Threat) break;
        const reach = b.kind === "toad" ? 0.42 : 0.3;
        for (const q of this.col.bugs) {
          if (q.kind !== "fly" || !this.seen(q) || q.z > 0.001 || !h.free(q.x, q.y, Layer.Floor, false)) continue;
          const e = Math.hypot(q.x - b.x, q.y - b.y);
          if (e < reach) { this.snap(b, s, q, null, 0); return true; }
          if (b.kind === "mantis" && e < 1.1) { s.do = Do.Stalk; s.prey = q; s.t = 25; return true; }
        }
        if (b.kind === "toad") for (const r of this.col.bugs) {
          if (r.kind !== "ants" || this.hidden("ants")) continue; const rs = this.road(r);
          for (let k = 0; k < r.tn; k++) { if (rs.away[k] || inNest(r, k)) continue; antAt(r, k); if (Math.hypot(RP.x - b.x, RP.y - b.y) < reach * 0.9) { this.snap(b, s, r, null, k + 1); return true; } }
        }
        break;
      }
      case "solifuge": {
        if (!hungry || b.mode === FLEE) break;
        for (const q of this.col.bugs) {
          if (q.kind !== "silverfish" && q.kind !== "cricket" || !this.seen(q) || q.mode === HIDDEN) continue;
          if (Math.hypot(q.x - b.x, q.y - b.y) < 1.6) { s.do = Do.Chase; s.prey = q; s.t = 3.5; return true; }
        }
        break;
      }
      case "viper": {
        if (b.bury < 0.85 || !hungry || b.mode !== REST) break;
        // its head, at the front end of the body lying across its way
        const ax = b.a - 1.15, hx = b.x + Math.cos(ax) * b.sz * 0.4, hy = b.y + Math.sin(ax) * b.sz * 0.4;
        for (const q of this.col.bugs) {
          if (!VIPER_FOOD.has(q.kind) || !this.seen(q) || q.z > 0.02 || q.mode === HIDDEN) continue;
          if (Math.hypot(q.x - hx, q.y - hy) < 0.3 + q.sz * 0.3) { s.do = Do.Strike; s.prey = q; s.t = 0.16; s.x = hx; s.y = hy; b.bury = 0; this.spray(hx, hy, 9, "rgba(222,190,130,0.8)", 0.5); return true; }
        }
        break;
      }
      case "skitter": {
        if (b.mode !== REST || b.wait > dt || R() > 0.6) break;
        for (const q of this.col.bugs) {
          if (q.kind !== "larva" || !q.trail || !q.tn || this.hidden("larva")) continue;
          if (!this.seen(q) || Math.hypot(q.x - b.x, q.y - b.y) > 2.2) continue;
          s.do = Do.Graze; s.prey = q; s.t = 18 + R() * 16; return true;
        }
        break;
      }
      case "scarab": {
        if (s.cool < 0 && !isNaN(b.bx) && d > 2 && this.col.bugs.filter((o) => o.kind === "scarab" && !this.gone.has(o)).length === 1) this.rival(b, s, h);
        else if (s.cool < 0) s.cool = 30 + R() * 30;
        break;
      }
      case "drone": {
        s.battery -= dt;
        if (s.battery < 0) { s.do = Do.Down; s.t = 0; s.n = 0; s.sz0 = s.sz0 || b.sz; b.v = 0; return true; }
        break;
      }
    }
    return false;
  }

  /** After life.ts has had its turn with it: songs, displays, what it holds. */
  after(b: Bug, h: Habitat, dt: number) {
    const s = this.st.get(b); if (!s) return;
    if (b.kind === "cricket") {
      // quiet while something that eats crickets is in sight (or him close); a singing one stays where it is
      const t = this.threat(b, b.x, b.y);
      if (t < 1.7 || h.danger(b.x, b.y) < 1.9) s.hush = 4 + this.col.R() * 4;
      s.hush -= dt;
      if (s.hush > 0) b.pump = 0;
      else if (b.pump > 0 && b.mode === REST && b.wait < 0.4) b.wait = 0.4;
    }
    if (b.kind === "agama" && s.show > 0 && b.mode === REST) { s.show -= dt; b.pump = 1; }
    // a spider that can't get home with its catch eats it where it is
    if (b.kind === "spider" && s.held === Held.Bundle && s.n === 2 && s.do === Do.None) { s.show -= dt; if (s.show < 0) { s.held = Held.None; s.n = 0; } }
    if (b.mode === HIDDEN && s.held) { s.held = Held.None; s.n = 0; }   // taken home and eaten
    // a spider back on its wall with something in its arms wraps it first
    if (b.kind === "spider" && s.held === Held.Bundle && b.mode === REST && s.do === Do.None && s.n === 0) { s.do = Do.Wrap; s.t = 2.6; s.n = 1; }
  }

  private busyWith(b: Bug, s: St, h: Habitat, now: number, dt: number): boolean {
    const R = this.col.R;
    s.t -= dt;
    switch (s.do) {
      case Do.Feed: {
        // at the road's edge, facing it, claws up; ants that come in reach are taken
        const r = s.prey!; b.v = 0; b.fear = Math.max(b.fear * 0.9, 0.28);
        b.a += lim(wrap(Math.atan2(s.y - b.y, s.x - b.x) - b.a), dt * 3);
        const cx = b.x + Math.cos(b.a) * b.sz * 0.6, cy = b.y + Math.sin(b.a) * b.sz * 0.6, rs = this.road(r);
        if (s.cool < 0 && s.chew <= 0) for (let k = 0; k < r.tn; k++) {
          if (rs.away[k] || inNest(r, k)) continue; antAt(r, k);
          if (Math.hypot(RP.x - cx, RP.y - cy) < 0.09) { this.awayAnt(r, k, 9 + R() * 8); s.held = Held.Ant; s.chew = 2.4; s.cool = 2 + R() * 2.5; s.n++; s.ax = RP.x; break; }
        }
        if (s.chew <= 0 && s.held === Held.Ant) s.held = Held.None;
        if ((s.t < 0 || s.n >= 3) && s.chew <= 0) { this.end(b, s); s.full = b.age + 60 + R() * 70; b.wait = 0.3; }
        return true;
      }
      case Do.Stalk: return this.stalk(b, s, h, dt);
      case Do.Lunge: {
        const q = s.prey!; this.walk(b, h, q.x, q.y, 1.3, dt, 30);
        if (s.t < 0) {
          if (Math.hypot(q.x - b.x, q.y - b.y) < b.sz * 0.7 + 0.06 && !this.gone.has(q)) {
            this.kill(q);
            if (b.kind === "agama") { s.held = Held.Legs; this.morsel(q.x, q.y, 0, q.a, q.sz); }
            if (b.kind === "spider") { s.held = Held.Bundle; s.do = Do.Wrap; s.t = 2.6; s.n = 1; return true; }
            s.do = Do.Eat; s.t = 2.2;
          } else this.end(b, s);
        }
        return true;
      }
      case Do.Eat: {
        b.v = 0; b.look = Math.sin(now * 13) * 0.25;
        if (s.t < 1.2 && s.held === Held.Legs) s.held = Held.None;
        if (s.t < 0) { this.end(b, s); s.full = b.age + 140 + R() * 120; if (b.kind === "agama") s.show = 5; b.mode = REST; b.wait = 3 + R() * 3; }
        return true;
      }
      case Do.Wrap: {
        // round and round it, paying out silk; then home with it
        b.v = 0; b.a += dt * 4.5; b.ph += dt * 14;
        if (s.t < 0) { s.do = Do.None; s.n = 2; s.show = 25; s.full = b.age + 120 + R() * 120; if (b.hx !== b.x || b.hy !== b.y) this.col.aimHome(b, FLEE); else { b.mode = REST; b.wait = 6; s.held = Held.None; } }
        return true;
      }
      case Do.Drop: {
        // down fast on its thread; it takes the fly if the fly is still there; up again slowly
        const q = s.prey!;
        if (h.danger(b.x, b.y) < 1.2) b.vz = 0;
        if (b.vz > 0) {
          b.z = Math.min(1, b.z + dt * 2.6);
          if (b.z >= 1) { b.vz = 0; if (!this.gone.has(q) && q.z < 0.01 && Math.hypot(q.x - b.x, q.y - b.by) < 0.25) { this.kill(q); s.held = Held.Bundle; } }
        } else {
          b.z = Math.max(0, b.z - dt * (s.held ? 0.32 : 0.5));
          if (b.z <= 0) { b.mode = REST; b.y = b.bx; b.wait = 0.5; s.do = Do.None; s.n = 0; if (!s.held) s.full = b.age + 15; return true; }
        }
        const e = b.z * b.z * (3 - 2 * b.z); b.y = b.bx + (b.by - b.bx) * e; b.a = Math.PI / 2 + Math.sin(now * 0.8 + b.seed) * 0.3; b.v = 0;
        return true;
      }
      case Do.Strike: {
        // out of the sand at it, quick as a blink
        const q = s.prey!; b.bury = 0; const dx = q.x - s.x, dy = q.y - s.y, l = Math.hypot(dx, dy) || 1;
        this.col.stepTo(b, b.x + (dx / l) * dt * 0.9, b.y + (dy / l) * dt * 0.9, dt * 0.9); b.v = 0.05;
        if (s.t < 0) { if (!this.gone.has(q)) this.kill(q); s.do = Do.Eat; s.t = 6; s.held = Held.None; }
        return true;
      }
      case Do.Down: return this.down(b, s, h, now, dt);
      case Do.Build: {
        // put together again at the nest: it grows as they bring it, and stirs
        b.alpha = 1; b.v = 0;
        b.sz = s.sz0 * (0.25 + 0.75 * clamp01(1 - s.t / 14));
        if (R() < dt * 4) this.spray(b.x + (R() - 0.5) * b.sz, b.y + (R() - 0.5) * b.sz * 0.5, 1, "rgba(160,255,238,0.9)", 0.15, true);
        if (s.t < 0) { b.sz = s.sz0; b.off = Math.max(0, (b.off ?? 0) - dt * 0.8); if (!b.off) { s.do = Do.None; s.battery = 160 + R() * 200; b.mode = REST; b.wait = 1; } }
        return true;
      }
      case Do.Come: {
        const o = s.prey!; b.alpha = Math.min(1, b.alpha + dt * 1.5);
        if (this.gone.has(o) || isNaN(o.bx)) { s.do = Do.Leave; s.t = 14; return true; }
        // round to the far side of the ball from its owner
        const dx = o.bx - o.x, dy = o.by - o.y, l = Math.hypot(dx, dy) || 1, tx = o.bx + (dx / l) * o.sz * 0.75, ty = o.by + (dy / l) * o.sz * 0.75;
        const left = this.walk(b, h, tx, ty, 0.07, dt, 5);
        if (left < 0 || s.t < 0) { s.do = Do.Leave; s.t = 14; return true; }
        if (left < 0.03) { s.do = Do.Grapple; s.t = 3.5 + R() * 2.5; const os = this.s(o); os.do = Do.Grapple; os.t = s.t; os.prey = b; b.v = 0; o.v = 0; o.dance = 0; }
        return true;
      }
      case Do.Grapple: {
        // head to head across the ball, shoving
        const o = s.prey!; if (!o || this.gone.has(o)) { this.end(b, s); return true; }
        const a = Math.atan2(o.y - b.y, o.x - b.x), mine = !isNaN(b.bx);
        b.a = mine ? a + Math.PI : a; b.v = 0; b.ph += dt * 30;
        const push = Math.sin(now * 8 + (mine ? 0 : Math.PI)) * 0.006;
        b.x += Math.cos(a) * push; b.y += Math.sin(a) * push;
        if (R() < dt * 3) this.spray((b.x + o.x) / 2, (b.y + o.y) / 2, 2, "rgba(214,182,124,0.7)", 0.25);
        if (s.t < 0 && mine) {
          // the bigger keeps the ball
          const loser = o.sz > b.sz ? b : o, winner = loser === b ? o : b;
          if (loser === b) {
            // the rival takes it, and stands behind it as its owner did
            winner.bx = b.bx; winner.by = b.by; winner.ball = b.ball; const wa = Math.atan2(winner.by - winner.y, winner.bx - winner.x), off = winner.sz * 1.04;
            winner.a = winner.base = wa; winner.x = winner.bx - Math.cos(wa) * off; winner.y = winner.by - Math.sin(wa) * off; b.bx = NaN;
          }
          const ws = this.s(winner), ls = this.s(loser);
          ws.do = Do.None; ws.cool = 160 + R() * 220; winner.mode = REST; winner.wait = 1.5; winner.dance = 1;
          ls.do = Do.Flipped; ls.t = 2.2 + R() * 1.6; ls.prey = null;
          this.spray(loser.x, loser.y, 6, "rgba(214,182,124,0.75)", 0.4);
        }
        return true;
      }
      case Do.Flipped: { b.v = 0; if (s.t < 0) { s.do = Do.Leave; s.t = 16; s.n = 0; } return true; }
      case Do.Leave: {
        // off, out of the room's life: into the nearest gap in the floor (and, if there is none near, off somewhere else to look for one)
        if (!s.n) {
          s.n = 1; b.gap = null;
          if (this.col.crackAt(h, b.layer, b.x, b.y) && Math.hypot(SPOT_REF.x - b.x, SPOT_REF.y - b.y) > 0.25) { this.col.setHome(b); this.col.aimHome(b, WALK); s.n = 2; }
          else if (h.spot(b.layer, b.x, b.y, 2.5, false)) { b.gx = SPOT_REF.x; b.gy = SPOT_REF.y; }
          else { b.gx = b.x; b.gy = b.y; }
          s.x = b.gx; s.y = b.gy;
        }
        const left = this.walk(b, h, s.x, s.y, 0.06, dt, 5);
        if (left < 0.04 || left < 0) { if (s.n === 2 && b.gap && b.gap.st === GS.Toward) this.col.slipIn(b); else s.n = 0; }
        return true;
      }
      case Do.Graze: {
        // behind the larva, eating the light it leaves, the oldest first; it never touches the larva itself
        const q = s.prey!, T = q.trail!;
        if (this.gone.has(q) || !this.seen(q) || s.t < 0) { this.end(b, s); return true; }
        let k = -1;
        for (let i = 0; i < q.tn; i++) { const age = K.now - T[i * 3 + 2]; if (age > 0.3 && age < 8.5 && Math.hypot(T[i * 3] - q.x, T[i * 3 + 1] - q.y) > q.sz * 0.8) { k = i; break; } }
        let tx: number, ty: number;
        if (k >= 0) { tx = T[k * 3]; ty = T[k * 3 + 1]; } else { const a = Math.atan2(b.y - q.y, b.x - q.x); tx = q.x + Math.cos(a) * q.sz * 1.4; ty = q.y + Math.sin(a) * q.sz * 1.4; }
        const left = this.walk(b, h, tx, ty, 0.08, dt, 6);
        if (left < 0) { this.end(b, s); return true; }
        if (left < 0.04) {
          b.v = 0; b.look = Math.sin(now * 9) * 0.3;
          if (k >= 0) for (let i = 0; i < q.tn; i++) if (Math.hypot(T[i * 3] - b.x, T[i * 3 + 1] - b.y) < 0.1) T[i * 3 + 2] -= dt * 3;
        }
        return true;
      }
      case Do.Snap: {
        // out and back, quick as a blink: the tongue, or the arms; what it reaches is gone
        b.v = 0; b.actT -= dt;
        const q = s.prey!;
        if (s.n === 0 && q.kind !== "ants") b.a += lim(wrap(Math.atan2(q.y - b.y, q.x - b.x) - b.a), dt * 20);
        if (s.t < s.ax && !s.chew) {
          s.chew = 1;
          if (s.n > 0) { const rs = this.road(q); if (!rs.away[s.n - 1]) this.awayAnt(q, s.n - 1, 10 + this.col.R() * 8); }
          else if (!this.gone.has(q) && (q.z < 0.01 || q.kind !== "fly") && Math.hypot(q.x - b.x, q.y - b.y) < 0.6) this.kill(q);
        }
        if (s.t < 0) { b.act = 0; b.actT = -2; const ant = s.n > 0; this.end(b, s); s.full = b.age + (ant ? 12 + R() * 14 : 25 + R() * 30); s.chew = 0; }
        return true;
      }
      case Do.Chase: {
        // flat out after it; it runs, or jumps, and it is caught or it isn't
        const q = s.prey!;
        if (this.gone.has(q) || q.mode === HIDDEN || s.t < 0) { this.end(b, s); s.full = b.age + 20 + R() * 20; return true; }
        const left = this.walk(b, h, q.x, q.y, 0.85, dt, 14);
        if (left < 0) { this.end(b, s); s.full = b.age + 20; return true; }
        if (left < b.sz * 0.5 + 0.03 && q.z < 0.03) { this.kill(q); s.do = Do.Eat; s.t = 3; }
        return true;
      }
      case Do.Frozen: { b.v = 0; if (s.prey) b.look = lim(wrap(Math.atan2(s.prey.y - b.y, s.prey.x - b.x) - b.a), 1); if (s.t < 0) this.end(b, s); return true; }
    }
    return false;
  }

  private stalk(b: Bug, s: St, h: Habitat, dt: number): boolean {
    const q = s.prey!, e = Math.hypot(q.x - b.x, q.y - b.y);
    if (this.gone.has(q) || !this.seen(q) || q.mode === HIDDEN || e > 3.2 || s.t < 0) { this.end(b, s); s.full = b.age + 8; return true; }
    let go = true;
    if (q.kind === "cricket") go = q.pump > 0 && q.mode === REST && q.z <= 0;   // only under cover of its song
    else if (q.kind === "larva") go = q.glow < 0.3;                             // never into the light
    else if (q.kind === "fly") { if (q.z > 0.001) { this.end(b, s); s.full = b.age + 4; return true; } }
    const want = Math.atan2(q.y - b.y, q.x - b.x);
    b.a += lim(wrap(want - b.a), dt * 4); b.look *= 0.9;
    const reach = b.kind === "mantis" ? 0.28 : b.sz * 0.55 + 0.05;
    if (e < reach && go) { if (b.kind === "mantis") this.snap(b, s, q, null, 0); else { s.do = Do.Lunge; s.t = 0.14; if (b.kind === "agama") { b.act = Act.Snap; b.actL = b.actT = 0.5; } } return true; }
    if (!go) { b.v = 0; return true; }
    // a slow creep, low; the spider in short dashes
    const v = b.kind === "spider" ? (Math.sin(K.now * 3 + b.seed) > 0.3 ? 0.18 : 0) : b.kind === "gecko" ? 0.06 : b.kind === "mantis" ? 0.03 : 0.07;
    const left = this.walk(b, h, q.x - Math.cos(want) * reach * 0.8, q.y - Math.sin(want) * reach * 0.8, v, dt, 4);
    if (left < 0) { this.end(b, s); s.full = b.age + 10; }
    return true;
  }

  /** A drone run down: it stands dead. Nanites, if there are any, take it apart and carry it home, and build it again. */
  private down(b: Bug, s: St, h: Habitat, now: number, dt: number): boolean {
    const R = this.col.R; b.v = 0; b.off = Math.min(1, (b.off ?? 0) + dt * 0.7);
    const road = this.col.bugs.find((r) => r.kind === "nanites" && !this.hidden("nanites"));
    if (!road) {
      // no one to take it apart: it lies there a while, then starts up again by itself
      if (s.t < -18 - (b.seed % 10)) { b.off = Math.max(0, b.off - dt * 1.5); if (b.off <= 0.01) { b.off = 0; this.end(b, s); s.battery = 160 + R() * 200; } else s.t += dt; }
      return true;
    }
    if (s.t > -3) return true;
    if (s.n === 0) { s.n = 1; s.sz0 = b.sz; }
    if (s.n === 1) {
      // a few of them at a time come to it, cut a piece away, and carry it home
      const working = this.runners.filter((u) => u.on === b).length;
      if (working < 3 && R() < dt * 1.2) this.sendRunner(road, b.x, b.y, 2, b, null);
      // (the last of it goes when the last of them carries it off: see runnersTime)
      return true;
    }
    if (s.n === 2) {
      b.alpha = 0;
      if (s.t < -16 && !this.runners.some((u) => u.on === b)) {
        // and at the nest it is put together again
        b.x = road.hx + 0.12; b.y = road.hy + 0.1; b.sz = s.sz0 * 0.25; b.off = 1; b.alpha = 0;
        if (b.spine) b.spine.follow(b.x, b.y);
        s.do = Do.Build; s.t = 14;
      }
    }
    return true;
  }

  private end(b: Bug, s: St) {
    if (s.do === Do.Drop) return;             // it has to climb back up first (see busyWith)
    if (s.do === Do.Flipped || s.do === Do.Leave || s.do === Do.Down || s.do === Do.Build) return;
    if (s.do === Do.Grapple && s.prey) { const os = this.s(s.prey); if (os.do === Do.Grapple) { os.do = isNaN(s.prey.bx) ? Do.Leave : Do.None; os.t = 14; os.n = 0; } if (isNaN(b.bx)) { s.do = Do.Leave; s.t = 14; s.n = 0; return; } }
    if (s.do === Do.Come) { s.do = Do.Leave; s.t = 14; s.n = 0; return; }
    if (s.held !== Held.Bundle) s.held = Held.None;
    s.do = Do.None; s.prey = null; s.n = 0; b.mode = REST; b.wait = Math.max(b.wait, 0.4);
    if (b.kind === "scorpion") b.fear = 0;
  }

  /** Starts a snap at q (or, with k > 0, at ant k-1 of road q): the toad's tongue, the mantis's strike. */
  private snap(b: Bug, s: St, q: Bug, _x: null, k: number) {
    const L = b.kind === "toad" ? 0.35 : 0.55;
    s.do = Do.Snap; s.prey = q; s.n = k; s.t = L; s.ax = L * 0.5; s.chew = 0;
    b.act = b.kind === "toad" || b.kind === "agama" ? Act.Snap : Act.Strike; b.actL = b.actT = L; b.v = 0;
    if (k > 0) { antAt(q, k - 1); b.a = Math.atan2(RP.y - b.y, RP.x - b.x); }
  }

  /** Walks b toward (x, y) at v: the distance still to go, or -1 if the way is blocked. */
  private walk(b: Bug, h: Habitat, x: number, y: number, v: number, dt: number, turn: number): number {
    const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
    if (d < 0.005 || v <= 0) { b.v = 0; return d; }
    b.a += lim(wrap(Math.atan2(dy, dx) - b.a), turn * dt); b.base = b.a;
    const st = Math.min(d, v * dt), nx = b.x + Math.cos(b.a) * st, ny = b.y + Math.sin(b.a) * st;
    const off = b.gap && b.gap.st === GS.Toward && (b.gap.kind === GK.Off || Math.hypot(b.gx - nx, b.gy - ny) < 0.2);   // (on its way off the edge, or in front of its gap)
    if (b.layer !== Layer.Air && !off && !h.free(nx, ny, b.layer, false) && h.free(b.x, b.y, b.layer, false)) { b.v = 0; return -1; }
    b.v = v; this.col.stepTo(b, nx, ny, st);
    return d - st;
  }

  /** Open floor all the way from one point to the other (for ants leaving their road). */
  private clear(h: Habitat, x0: number, y0: number, x1: number, y1: number, layer = Layer.Floor) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.12);
    for (let k = 1; k < n; k++) if (!h.free(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, layer, false)) return false;
    return true;
  }
  /** A rival scarab comes for the ball. */
  private rival(o: Bug, s: St, h: Habitat) {
    const R = this.col.R; s.cool = 160 + R() * 220;
    // it comes up out of a gap in the floor, not too near and not too far
    let ok = false;
    for (let k = 0; k < 6 && !ok; k++) { const a = R() * TAU, r = 1 + R() * 2; ok = this.col.crackAt(h, Layer.Floor, o.x + Math.cos(a) * r, o.y + Math.sin(a) * r) && Math.hypot(SPOT_REF.x - o.x, SPOT_REF.y - o.y) > 0.9 && Math.hypot(SPOT_REF.x - o.x, SPOT_REF.y - o.y) < 3.5; }
    if (!ok) return;
    const b = this.col.add("scarab", SPOT_REF.x, SPOT_REF.y, null);
    this.col.setHome(b);
    b.bx = NaN; b.by = NaN; b.alpha = 0; b.sz = o.sz * (0.78 + R() * 0.45); b.mode = HIDDEN;
    if (!this.col.peek(b, h)) { this.col.bugs.splice(this.col.bugs.indexOf(b), 1); return; }
    const rs = this.s(b); rs.do = Do.Come; rs.prey = o; rs.t = 40; rs.cool = 9999;
  }

  /** Something eaten: gone, and in a while another of its kind about the place. */
  private kill(q: Bug) {
    this.gone.add(q); q.alpha = 0; q.v = 0; q.gap = null;
    const s = this.st.get(q); if (s) { s.do = Do.None; s.prey = null; s.held = Held.None; }
    const g = AGAIN[q.kind] ?? [120, 100];
    this.again.push({ b: q, at: this.now + g[0] + this.col.R() * g[1] });
  }
  private revive(b: Bug, h: Habitat) {
    const R = this.col.R, sp = this.col.spec(b.kind);
    let ok = false;
    // the walkers come back up out of a gap in the floor, somewhere quiet; a fly comes in over the far wall
    const air = b.layer === Layer.Air;
    for (let k = 0; k < 6 && !ok; k++) {
      ok = h.spot(air ? Layer.Floor : b.layer, 0, 0, 0, false) && h.danger(SPOT_REF.x, SPOT_REF.y) > 2.5;
      if (ok && !air) { const sx = SPOT_REF.x, sy = SPOT_REF.y; ok = this.col.crackAt(h, b.layer, sx, sy) && h.danger(SPOT_REF.x, SPOT_REF.y) > 2.2; }
    }
    if (!ok) return false;
    this.gone.delete(b);
    b.x = SPOT_REF.x; b.y = SPOT_REF.y; b.fear = 0; b.v = 0; b.age = 0; b.alpha = 0.01; b.gap = null;
    const s = this.st.get(b); if (s) { s.do = Do.None; s.full = 20; s.hush = 0; s.life = 240 + R() * 420; }
    if (b.spine) for (let k = 0; k < b.spine.cap; k++) b.spine.push(b.x - Math.cos(b.a) * b.spine.seg * (b.spine.cap - k), b.y - Math.sin(b.a) * b.spine.seg * (b.spine.cap - k));
    if (b.trail && b.kind === "larva") b.tn = 0;
    if (b.kind === "fly") { b.gx = b.x; b.gy = b.y; b.y = OFF + 0.5; b.x += (R() - 0.5) * 3; b.z = 0.45; b.vz = 0; b.wait = 9; b.alpha = 1; return true; }
    void sp;
    this.col.setHome(b); b.x = b.hx; b.y = b.hy;
    if (b.kind === "reeler") { b.bx = b.hx; b.by = b.hy; }   // (its line made fast in its gap)
    b.mode = HIDDEN; b.alpha = 0; b.wait = 1 + R() * 3; b.z = 0;
    return true;
  }

  private morsel(x: number, y: number, kind: number, a: number, sz: number) {
    if (this.morsels.length > 5) { const i = this.morsels.findIndex((m) => !m.body); if (i >= 0) this.morsels.splice(i, 1); }
    this.morsels.push({ x, y, a, kind, born: this.now, road: null, u: 0, stage: 0, t: 0, sz, gx: 0, gy: 0, ga: 0, pull: 0 });
  }
  /** Something that has died and is too big for anybody: it lies there, as it lay down. */
  lay(b: Bug, kind: number) { this.morsels.push({ x: b.x, y: b.y, a: b.a, kind, born: this.now, road: null, u: 0, stage: 0, t: 14 + this.col.R() * 20, sz: 0.26, gx: 0, gy: 0, ga: 0, pull: 0, body: { ...b, alpha: 1, gap: null, trail: b.trail && b.trail.slice() } }); }
  /** And taken away again (the place has been out of sight a good while). */
  clearAway() { this.morsels = this.morsels.filter((m) => !m.body); }
  /** One that lived here, and no longer does; there will be another, in time. */
  lost(b: Bug) { this.kill(b); b.limp = 0; b.lump = 0; b.aim = undefined; }
  /** The ants find it, and send a few to look into it; there is nothing to be done with a thing that size; they go home and say so. */
  private wake(m: Morsel, h: Habitat, dt: number) {
    m.t -= dt; if (m.t > 0) return; const crew = this.runners.filter((u) => u.m === m);
    if (crew.length) { for (const u of crew) { u.job = 9; u.m = null; } m.stage = 0; m.t = 40 + this.col.R() * 70; return; }
    m.t = 12; if (!this.hidden("ants")) for (const r of this.col.bugs) { if (r.kind !== "ants") continue; roadNear(r, m.x, m.y); if (RN.d < 2.4 && this.clear(h, RN.x, RN.y, m.x, m.y)) { let n = 0; for (let j = 0; j < 4; j++) if (this.sendRunner(r, m.x, m.y, 0, null, m)) n++; if (n) { m.stage = 1; m.t = 16 + this.col.R() * 9; } break; } }
  }
  /** Once everyone is in: an antlion digs its pit beside the ant road, if there is one and the sand allows. */
  settle(h: Habitat) {
    const R = this.col.R, road = this.col.bugs.find((r) => r.kind === "ants");
    for (const b of this.col.bugs) {
      // (and a toad, as often as not, sits by it to eat)
      if (b.kind !== "antlion" && b.kind !== "toad" || !road || R() < (b.kind === "toad" ? 0.5 : 0.25)) continue;
      for (let k = 0; k < 12; k++) {
        roadAt(road, 0.3 + R() * 0.5); const side = R() < 0.5 ? -1 : 1, off = b.kind === "toad" ? 0.24 + R() * 0.08 : 0.04 + R() * 0.06, x = RP.x - RP.ty * off * side, y = RP.y + RP.tx * off * side;
        if (h.free(x, y, Layer.Floor, false)) { b.x = b.bx = x; b.y = b.by = y; if (b.kind === "toad") { b.hx = x; b.hy = y; b.a = Math.atan2(RP.y - y, RP.x - x); } break; }
      }
    }
  }

  /** A fly struck down (by him, say) where it was: a dead fly, there for the ants. */
  fallen(x: number, y: number) {
    for (const b of this.col.bugs) if (b.kind === "fly" && !this.gone.has(b) && Math.hypot(b.x - x, b.y - y) < 0.35) { this.kill(b); this.morsel(b.x, b.y, 1, b.a, b.sz); return; }
    this.morsel(x, y, 1, this.col.R() * TAU, 0.062);
  }

  // ------------------------------------------------------------------ roads

  private road(r: Bug): RoadSt {
    let s = this.roads.get(r);
    if (!s) {
      const n = r.tn, T = r.trail!;
      s = { base: new Float32Array(n), det: new Float32Array(n), away: new Uint8Array(n), back: new Float32Array(n), dir: new Float32Array(n) };
      for (let k = 0; k < n; k++) { s.base[k] = T[k * ANT + 5]; s.dir[k] = T[k * ANT + 1]; }
      this.roads.set(r, s);
    }
    return s;
  }
  /** Takes ant k off its road: eaten (for `back` seconds, then a new one comes out of the nest), or on an errand (back = 0). */
  private awayAnt(r: Bug, k: number, back: number) {
    const rs = this.road(r); rs.away[k] = 1; rs.back[k] = back; r.trail![k * ANT + 6] = 1000;
  }
  private homeAnt(r: Bug, k: number, u: number, dir: number, carry: number) {
    const rs = this.road(r), T = r.trail!, o = k * ANT; rs.away[k] = 0; rs.back[k] = 0;
    T[o] = u; T[o + 1] = dir; T[o + 2] = carry; T[o + 6] = -1.5; T[o + 4] = 0; rs.dir[k] = dir; rs.base[k] = T[o + 5] = dir * 0.5; rs.det[k] = 0;
  }

  /** The roads after their ants have moved: they part round what stands on them; the ones away stay away. */
  private roadsTime(dt: number) {
    for (const r of this.col.bugs) {
      if (r.kind !== "ants" && r.kind !== "nanites" || !r.trail) continue;
      const rs = this.road(r), T = r.trail, w = r.sz * (r.kind === "nanites" ? 1.2 : 0.9);
      for (let k = 0; k < r.tn; k++) {
        const o = k * ANT;
        if (rs.away[k]) {
          T[o + 6] = 1000;
          if (rs.back[k] > 0) { rs.back[k] -= dt; if (rs.back[k] <= 0) this.homeAnt(r, k, nestU(r), 1, 0); }
          continue;
        }
        if (T[o + 1] !== rs.dir[k]) { rs.dir[k] = T[o + 1]; rs.base[k] = T[o + 5]; }
        roadAt(r, T[o]);
        const nx = -RP.ty, ny = RP.tx, px = RP.x, py = RP.y;
        let want = 0;
        for (const b of this.col.bugs) {
          if (b === r || b.layer !== Layer.Floor || b.kind === "ants" || b.kind === "nanites" || b.kind === "antlion" || !this.seen(b) || b.mode === HIDDEN) continue;
          const rad = b.sz * 0.55 + 0.04, ox = b.x - px, oy = b.y - py; if (Math.abs(ox) > rad + 0.2 || Math.abs(oy) > rad + 0.2) continue;
          const along = ox * RP.tx + oy * RP.ty; if (Math.abs(along) > rad) continue;
          const off = ox * nx + oy * ny, half = Math.sqrt(rad * rad - along * along), mine = rs.base[k] * w;
          // go round on whichever side it is not
          if (Math.abs(mine - off) < half) { const t = off > 0 ? off - half : off + half; if (Math.abs(t) > Math.abs(want)) want = t - mine; }
          // and a little alarm close to something that eats ants
          if (b.kind === "scorpion" && Math.hypot(ox, oy) < rad + 0.12) T[o + 4] = Math.max(T[o + 4], 0.22);
        }
        rs.det[k] += (want - rs.det[k]) * Math.min(1, dt * 5);
        T[o + 5] = rs.base[k] + rs.det[k] / w;
      }
    }
  }

  /** One off its road on an errand: job 0 fetch a morsel, 1 mob a centipede, 2 take a piece of a drone. */
  private sendRunner(r: Bug, x: number, y: number, job: number, on: Bug | null, m: Morsel | null): boolean {
    const rs = this.road(r), T = r.trail!; let best = -1, bd = 9;
    for (let k = 0; k < r.tn; k++) { if (rs.away[k] || T[k * ANT + 2] || inNest(r, k)) continue; antAt(r, k); const d = Math.hypot(RP.x - x, RP.y - y); if (d < bd) { bd = d; best = k; } }
    if (best < 0) return false;
    antAt(r, best);
    const R = this.col.R, a = R() * TAU;
    this.runners.push({ road: r, k: best, x: RP.x, y: RP.y, a: Math.atan2(y - RP.y, x - RP.x), ph: T[best * ANT + 3], carry: 0, job, t: 0, m, on, ox: Math.cos(a), oy: Math.sin(a), seg: 0 });
    this.awayAnt(r, best, 0);
    return true;
  }

  private runnersTime(h: Habitat, dt: number) {
    const R = this.col.R;
    for (let i = this.runners.length - 1; i >= 0; i--) {
      const u = this.runners[i], r = u.road, step = (tx: number, ty: number, v: number) => {
        const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy); if (d < 1e-4) return 0;
        u.a += lim(wrap(Math.atan2(dy, dx) - u.a), dt * 9); const s = Math.min(d, v * dt); u.x += Math.cos(u.a) * s; u.y += Math.sin(u.a) * s; u.ph += (s * TAU) / 0.03; return d - s;
      };
      const scared = h.danger(u.x, u.y) < 0.6;
      u.t += dt;
      if (u.job === 0) {
        const m = u.m!;
        if (!this.morsels.includes(m)) { u.job = 9; continue; }
        if (m.stage === 0 || m.stage === 1) {
          // to it, then round it, feeling it over
          const tx = m.x + u.ox * m.sz * 0.45, ty = m.y + u.oy * m.sz * 0.3;
          if (step(tx, ty, scared ? 0.3 : 0.12) < 0.01) { u.a += lim(wrap(Math.atan2(m.y - u.y, m.x - u.x) - u.a), dt * 6); }
        } else {
          // and home with it, each at its own place round it
          const tx = m.x + u.ox * m.sz * 0.45, ty = m.y + u.oy * m.sz * 0.3; u.x += (tx - u.x) * Math.min(1, dt * 8); u.y += (ty - u.y) * Math.min(1, dt * 8);
          u.a += lim(wrap(m.a + Math.PI - u.a), dt * 4); u.ph += dt * 40 * (scared ? 0 : 1);
        }
      } else if (u.job === 1) {
        // on to the centipede, and hanging on to it a while
        const b = u.on!;
        if (b.spine && u.t < 4 && b.alpha > 0.6) {
          const k = Math.min(b.spine.n - 1, u.seg), sx = b.spine.px(k), sy = b.spine.py(k);
          if (u.carry) { u.x = sx + u.ox * b.sz * 0.06; u.y = sy + u.oy * b.sz * 0.06; u.a += Math.sin(u.t * 30) * 0.2; u.ph += dt * 50; }
          else if (step(sx, sy, 0.35) < 0.03) u.carry = 1;
          if (u.carry && u.t > 1.5 + (u.k % 3) * 0.6) { u.carry = 0; u.job = 9; }
        } else u.job = 9;
      } else if (u.job === 2) {
        // to the drone, cut, and off home with the piece
        const b = u.on!, tx = b.x + u.ox * b.sz * 0.35, ty = b.y + u.oy * b.sz * 0.25;
        if (!u.carry) {
          if (step(tx, ty, 0.2) < 0.01) { u.a += Math.sin(u.t * 40) * 0.1; if (R() < dt * 6) this.spray(u.x, u.y, 1, "rgba(200,255,245,0.9)", 0.12, true); if (u.seg === 0) u.seg = u.t; if (u.t - u.seg > 1.1) { u.carry = 1; const s = this.s(b); b.sz = Math.max(s.sz0 * 0.2, b.sz - s.sz0 * 0.09); if (b.sz <= s.sz0 * 0.201 && s.n === 1) { s.n = 2; s.t = -3; b.alpha = 0; this.spray(b.x, b.y, 5, "rgba(160,255,238,0.9)", 0.2, true); } } }
        } else u.job = 9;
      }
      if (u.job === 3) {
        // down the side of the pit, scrabbling, into the jaws
        const b = u.on!, f = Math.min(1, u.t / 1.1);
        u.x = u.ox + (b.x - u.ox) * f * f; u.y = u.oy + (b.y - u.oy) * f * f; u.ph += dt * 60; u.a += Math.sin(u.t * 25) * 0.15;
        if (u.t > 1.1) { this.runners.splice(i, 1); b.act = Act.Jaws; b.actL = b.actT = 1.6; }
        continue;
      }
      if (u.job === 9) {
        // back to the road, and on along it (carrying home, if it has something)
        roadNear(r, u.x, u.y);
        if (step(RN.x, RN.y, 0.18) < 0.02) { this.homeAnt(r, u.k, RN.u, u.carry ? -1 : (R() < 0.5 ? 1 : -1), u.carry); this.runners.splice(i, 1); }
      }
    }
  }

  private morselsTime(h: Habitat, dt: number) {
    for (let i = this.morsels.length - 1; i >= 0; i--) {
      const m = this.morsels[i], age = this.now - m.born;
      if (m.body) { this.wake(m, h, dt); continue; }
      if (!m.road) {
        // the ants find it, if their road passes near
        if (age > 4 + (m.sz * 97 % 4)) for (const r of this.col.bugs) {
          if (r.kind !== "ants" || this.hidden("ants")) continue; roadNear(r, m.x, m.y);
          if (RN.d < 2.2 && this.clear(h, RN.x, RN.y, m.x, m.y)) { m.road = r; m.stage = 0; m.t = 0; let n = 0; for (let j = 0; j < 4; j++) if (this.sendRunner(r, m.x, m.y, 0, null, m)) n++; if (!n) m.road = null; break; }
        }
        // left long enough, it is taken from below: dragged in little jerks to the nearest gap, and down it
        if (!m.pull && age > 110 && h.danger(m.x, m.y) > 1.2) {
          if (this.col.crackAt(h, Layer.Floor, m.x, m.y) && Math.hypot(SPOT_REF.x - m.x, SPOT_REF.y - m.y) < 2.2) {
            const p = SPOT_REF as { x: number; y: number; t?: number; n?: number }, come = Math.atan2(p.y - m.y, p.x - m.x);
            let a = p.n !== undefined && !isNaN(p.n) ? p.n : p.t !== undefined && !isNaN(p.t) ? p.t + Math.PI / 2 : come;
            if (Math.cos(a - come) < 0 && (p.n === undefined || isNaN(p.n))) a += Math.PI;
            m.pull = 1; m.gx = p.x; m.gy = p.y; m.ga = a; m.t = 0;
          } else if (age > 150) m.born = this.now - 100;   // (nowhere to take it: it waits)
        }
        if (m.pull) {
          m.t += dt;
          const tug = (m.t % 1.1) < 0.12 ? 1 : 0, ux = Math.cos(m.ga), uy = Math.sin(m.ga), d = (m.x - m.gx) * ux + (m.y - m.gy) * uy;
          if (tug) {
            // toward the mouth, then in through it
            const tx = d < -m.sz * 0.4 ? m.gx - ux * m.sz * 0.3 : m.gx + ux * m.sz * 2, ty = d < -m.sz * 0.4 ? m.gy - uy * m.sz * 0.3 : m.gy + uy * m.sz * 2;
            const dx = tx - m.x, dy = ty - m.y, l = Math.hypot(dx, dy) || 1, st = Math.min(l, dt * 0.35);
            m.x += (dx / l) * st; m.y += (dy / l) * st; m.a += Math.sin(m.t * 40) * 0.05;
            if (m.pull === 1 && d > -m.sz * 0.4) { m.pull = 2; this.grit(m.gx, m.gy, 2, this.col.tech, m.ga + Math.PI); }
          }
          if (d > m.sz * 0.7) this.morsels.splice(i, 1);
        }
        continue;
      }
      m.t += dt;
      const crew = this.runners.filter((u) => u.m === m);
      if (!crew.length) { m.road = null; continue; }
      if (m.stage === 0 && crew.every((u) => Math.hypot(u.x - m.x, u.y - m.y) < m.sz * 0.6 + 0.02)) { m.stage = 1; m.t = 0; }
      if (m.stage === 1 && m.t > 1.6) { m.stage = 2; m.t = 0; roadNear(m.road, m.x, m.y); m.u = RN.u; }
      if (m.stage === 2 || m.stage === 3) {
        if (h.danger(m.x, m.y) < 0.6) continue;
        const r = m.road;
        // to the road, then along it to the nest, slowly: it is heavy
        let tx: number, ty: number;
        if (m.stage === 2) { roadAt(r, m.u); tx = RP.x; ty = RP.y; if (Math.hypot(tx - m.x, ty - m.y) < 0.03) m.stage = 3; }
        else { m.u = Math.max(-(m.sz * 1.2 + 0.08) / Math.max(0.3, roadLen(r)), m.u - (0.035 * dt) / Math.max(0.5, Math.hypot(r.gx - r.hx, r.gy - r.hy))); roadAt(r, m.u); tx = RP.x; ty = RP.y; }
        const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
        if (d > 1e-4) { const s = Math.min(d, 0.04 * dt); m.x += (dx / d) * s; m.y += (dy / d) * s; m.a += lim(wrap(Math.atan2(dy, dx) - m.a), dt * 0.8); }
        // down into the nest with it, all of them, and out again empty
        if (m.stage === 3 && m.u <= -(m.sz * 1.2 + 0.08) / Math.max(0.3, roadLen(r)) + 1e-4 && d < 0.02) {
          for (const u of crew) { this.homeAnt(u.road, u.k, nestU(u.road), 1, 0); this.runners.splice(this.runners.indexOf(u), 1); }
          this.morsels.splice(i, 1);
        }
      }
    }
  }

  // ------------------------------------------------------------------ the whole place, after everyone has moved

  post(h: Habitat, now: number, dt: number) {
    this.now = now;
    const first = now !== this.last; this.last = now;
    this.roadsTime(dt);
    if (!first) return;
    const R = this.col.R;
    for (let i = this.again.length - 1; i >= 0; i--) if (now > this.again[i].at) { if (this.revive(this.again[i].b, h)) this.again.splice(i, 1); else this.again[i].at = now + 5; }
    this.runnersTime(h, dt);
    this.morselsTime(h, dt);
    for (const p of this.puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 3; p.vy *= 1 - dt * 3; }
    if (this.puffs.length && this.puffs[0].t > this.puffs[0].max) this.puffs = this.puffs.filter((p) => p.t < p.max);
    for (const b of this.col.bugs) {
      if (!this.seen(b)) continue;
      const s = this.st.get(b);
      // a centipede that walks on to an ant road is set upon
      if (b.kind === "centipede" && s && s.do === Do.None && b.mode !== FLEE && s.fUntil < b.age && !this.hidden("ants")) {
        for (const r of this.col.bugs) {
          if (r.kind !== "ants") continue; roadNear(r, b.x, b.y);
          if (RN.d < 0.1) {
            let n = 0; for (let j = 0; j < 4; j++) if (this.sendRunner(r, b.x, b.y, 1, b, null)) { const u = this.runners[this.runners.length - 1]; u.seg = 2 + j * 3; n++; }
            if (n) { s.fx = RN.x; s.fy = RN.y; s.fUntil = b.age + 45; this.col.flee(b, this.see(h, b)); }
            break;
          }
        }
      }
      // a fly that blunders into a hanging spider is taken
      if (b.kind === "spider" && b.mode === DANGLE && b.z > 0.6 && s && s.held === Held.None && !this.hidden("fly")) {
        for (const f of this.col.bugs) if (f.kind === "fly" && this.seen(f) && f.z > 0.05 && Math.hypot(f.x - b.x, f.y - f.z - b.y) < 0.09) { this.kill(f); s.held = Held.Bundle; b.wait = -1; s.n = 0; break; }
      }
      // an ant that strays over the lip of an antlion's pit slides in, and is taken
      if (b.kind === "antlion" && !this.hidden("ants")) {
        const as = this.s(b);
        if (as.lure < 0) for (const r of this.col.bugs) {
          if (r.kind !== "ants") continue; const rs = this.road(r);
          for (let k = 0; k < r.tn; k++) {
            if (rs.away[k] || inNest(r, k)) continue; antAt(r, k);
            if (Math.hypot(RP.x - b.x, RP.y - b.y) < b.sz * 0.8) {
              this.runners.push({ road: r, k, x: RP.x, y: RP.y, a: Math.atan2(b.y - RP.y, b.x - RP.x), ph: 0, carry: 0, job: 3, t: 0, m: null, on: b, ox: RP.x, oy: RP.y, seg: 0 });
              this.awayAnt(r, k, 11 + R() * 8); as.lure = 35 + R() * 50; this.spray(RP.x, RP.y, 3, "rgba(214,182,124,0.7)", 0.12);
              break;
            }
          }
          break;
        }
        as.lure -= dt;
      }
      // a bat on the wing takes the flies it passes
      if (b.kind === "bat" && b.mode === WALK && b.z > 0.12) {
        for (const f of this.col.bugs) if (f.kind === "fly" && this.seen(f) && f.z > 0.05 && Math.hypot(f.x - b.x, f.y - f.z - (b.y - b.z)) < 0.16) { this.kill(f); break; }
      }
      // what the drone's light falls on stands still until it passes
      if (b.kind === "drone" && (b.off ?? 0) < 0.3 && b.fear < 0.5) {
        const t = now + b.seed, look = b.a + b.look, sweep = look + Math.sin(t * 1.7) * 0.5 * (1 - b.fear), L = b.sz * 1.5;
        for (const q of this.col.bugs) {
          if (!STILLED.has(q.kind) || !this.seen(q) || q.mode === HIDDEN) continue;
          const dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy); if (d > L + q.sz * 0.3 || d < 0.05) continue;
          if (Math.abs(wrap(Math.atan2(dy, dx) - sweep)) < 0.2) { const qs = this.s(q); if (qs.do === Do.None || qs.do === Do.Frozen) { qs.do = Do.Frozen; qs.t = 1.6; qs.prey = b; q.v = 0; } }
        }
      }
    }
    void R;
  }

  /** A fly's own little life, before the flight model has its turn: lured to dung and the dead, shooed off, dying. */
  flyPre(b: Bug, h: Habitat & { shoo?(x: number, y: number): number }, dt: number): boolean {
    if (this.gone.has(b)) return true;
    const s = this.s(b), R = this.col.R; b.alpha = Math.min(1, b.alpha + dt);
    s.lure -= dt; s.life -= dt;
    const air = b.z > 0.001;
    if (s.n === 1) {
      // settling on it: it slows, drops, and stays a while
      b.v *= 0.85; b.gx = s.x; b.gy = s.y; b.wait = s.cool;
      if (!air) s.n = 0;
    }
    if (s.land && air) {
      // on its way down to something: it keeps to it, and settles on it
      b.gx = s.x; b.gy = s.y; b.wait = Math.max(b.wait, 1);
      if (Math.hypot(s.x - b.x, s.y - b.y) < 0.1) { b.vz = -0.6; s.land = false; s.n = 1; s.cool = 5 + R() * 10; }
      else if (s.lure < 8) s.land = false;   // lost it
    }
    // leaving: off over the far wall, out of the room; it comes back in a while, the same way
    if (s.n === 7) { b.gy = OFF - 1; b.wait = 9; if (b.y < OFF) { s.n = 0; this.kill(b); return true; } return false; }
    // shooed: away, and it keeps away a good while (and one shooed hard enough, when he swats, leaves the room)
    const sd = h.shoo ? h.shoo(b.x, b.y) : 99;
    if (sd < 0.9 && air && R() < dt * 1.5) { s.n = 7; s.land = false; b.gx = b.x + (R() - 0.5) * 1.5; b.gy = OFF - 1; b.vz = 0; return false; }
    if (sd < 2.4) {
      const ax = b.x - SPOT_REF.x, ay = b.y - SPOT_REF.y, l = Math.hypot(ax, ay) || 1;
      if (!air) { b.vz = 0.9; b.z = 0.002; }
      if (b.wait < 0.2 || s.land) { b.gx = b.x + (ax / l) * 1.4 + (R() - 0.5) * 0.6; b.gy = b.y + (ay / l) * 1.0 + (R() - 0.5) * 0.4; b.wait = 0.8; s.land = false; }
      return false;
    }
    // its day done, down on its back where it sat
    if (s.life < 0 && !air && h.danger(b.x, b.y) > 1.5 && h.free(b.x, b.y, Layer.Floor, false)) { this.kill(b); this.morsel(b.x, b.y, 1, b.a, b.sz); return true; }
    if (air && s.lure < 0) {
      s.lure = 14 + R() * 20;
      let best = 3.5, tx = 0, ty = 0;
      for (const m of this.morsels) { const d = Math.hypot(m.x - b.x, m.y - b.y); if (d < best) { best = d; tx = m.x; ty = m.y; } }
      for (const o of this.col.bugs) if (o.kind === "scarab" && !isNaN(o.bx) && this.seen(o)) { const d = Math.hypot(o.bx - b.x, o.by - b.y); if (d < best) { best = d; tx = o.bx; ty = o.by - o.sz * 0.4; } }
      if (best < 3.5 && R() < 0.75) { s.x = b.gx = tx + (R() - 0.5) * 0.06; s.y = b.gy = ty + (R() - 0.5) * 0.04; b.wait = 5; s.land = true; }
    }
    return false;
  }

  /** All the way into its gap: if it was leaving the room's life, it has gone. */
  inGap(b: Bug) { this.col.duel?.inGap(b); const s = this.st.get(b); if (s && s.do === Do.Leave) { this.gone.add(b); s.n = 0; } }
  /**
   * A little grit at the mouth of a gap as something forces its way in or out: sand and stone dust on the old floors,
   * dull flakes on the ship's; thrown out along `a` (into the gap, it falls in).
   */
  grit(x: number, y: number, n: number, tech: number, a: number) {
    const R = this.col.R, col = tech > 0.5 ? "rgba(150,176,196,0.75)" : "rgba(214,184,128,0.8)";
    for (let k = 0; k < n; k++) { const q = a + (R() - 0.5) * 1.6, v = 0.05 + R() * 0.08; this.puffs.push({ x: x + (R() - 0.5) * 0.02, y: y + (R() - 0.5) * 0.02, vx: Math.cos(q) * v, vy: Math.sin(q) * v * 0.6, t: 0, max: 0.35 + R() * 0.45, r: 0.004 + R() * 0.005, col, glow: false }); }
    if (this.puffs.length > 60) this.puffs.splice(0, this.puffs.length - 60);
  }

  private spray(x: number, y: number, n: number, col: string, sp: number, glow = false) {
    const R = this.col.R;
    for (let k = 0; k < n; k++) { const a = R() * TAU, v = sp * (0.3 + R() * 0.7); this.puffs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, t: 0, max: 0.4 + R() * 0.5, r: 0.008 + R() * 0.008, col, glow }); }
    if (this.puffs.length > 60) this.puffs.splice(0, this.puffs.length - 60);
  }

  // ------------------------------------------------------------------ drawing

  /** The dead on the floor, and the ants and machines away from their roads: under the creatures. */
  drawFloor(c: C, ink: boolean) {
    // (what is carried down into a nest goes out of sight past the lip of its crack)
    let nests = 0;
    for (const r of this.col.bugs) if (r.kind === "ants" || r.kind === "nanites") { if (!nests) { c.save(); c.beginPath(); c.rect(r.hx - 80, r.hy - 80, 160, 160); } nestClip(c, r, true); nests++; }
    if (nests) c.clip("evenodd");
    if (!this.hidden("fly")) for (const m of this.morsels) {
      if (m.kind === 0 && this.hidden("cricket")) continue;
      if (m.body) { c.save(); K.ga = c.globalAlpha; c.lineCap = c.lineJoin = "round"; if (m.kind === 2) mongoose(c, m.body); else cobra(c, m.body); c.restore(); continue; }
      c.save();
      if (m.pull) { const ux = Math.cos(m.ga), uy = Math.sin(m.ga), vx = -uy * 0.3, vy = ux * 0.3, x = m.gx + ux * 0.003, y = m.gy + uy * 0.003; c.beginPath(); c.rect(m.x - 9, m.y - 9, 18, 18); c.moveTo(x + vx, y + vy); c.lineTo(x - vx, y - vy); c.lineTo(x - vx + ux * 0.5, y - vy + uy * 0.5); c.lineTo(x + vx + ux * 0.5, y + vy + uy * 0.5); c.closePath(); c.clip("evenodd"); }
      frame(c, m.x, m.y, m.a, m.sz);
      if (m.kind === 0) {
        // a cricket's two big hind legs, all that was left
        c.strokeStyle = ink ? "#120c14" : "rgba(84,58,32,0.95)"; c.lineCap = "round"; c.lineWidth = hair(0.06); c.beginPath();
        c.moveTo(-0.05, 0.04); c.lineTo(-0.4, 0.16); c.lineTo(-0.14, 0.24); c.moveTo(0.05, -0.06); c.lineTo(-0.3, -0.22); c.lineTo(0.02, -0.3); c.stroke();
        c.lineWidth = hair(0.025); c.beginPath(); c.moveTo(-0.14, 0.24); c.lineTo(0.08, 0.28); c.moveTo(0.02, -0.3); c.lineTo(0.22, -0.28); c.stroke();
      } else {
        // a dead fly on its back, legs drawn in, wings splayed
        c.fillStyle = ink ? "#120c14" : "rgba(220,230,240,0.35)"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(-0.15, s * 0.22, 0.26, 0.1, s * 0.9, 0, TAU); c.fill(); }
        c.fillStyle = ink ? "#120c14" : "#2a282c"; c.beginPath(); c.ellipse(-0.05, 0, 0.2, 0.13, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(0.17, 0, 0.09, 0, TAU); c.fill();
        c.strokeStyle = ink ? "#120c14" : "#2a282c"; c.lineWidth = hair(0.04, 0.5); c.beginPath();
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = 0.05 - k * 0.08; c.moveTo(x, s * 0.04); c.lineTo(x + 0.06, s * 0.14); c.lineTo(x + 0.1, s * 0.08); }
        c.stroke();
      }
      c.restore(); c.restore();   // (frame's, and ours)
    }
    for (const u of this.runners) {
      const P = this.palOf(u.road);
      if (u.road.kind === "ants") { if (!this.hidden("ants")) ant(c, u.x, u.y, u.a, u.road.sz, u.ph, 1, u.carry && u.job !== 1 ? 1 : 0, P, u.job === 0 && u.m?.stage === 1 ? 1 : 0); }
      else if (!this.hidden("nanites")) nanite(c, u.x, u.y, u.a, u.road.sz, u.ph, P, u.carry);
    }
    if (nests) c.restore();
  }
  private palOf(r: Bug): Pal { return r.kind === "ants" ? (this.antPal ??= r.pal) : r.pal; }

  /** Little puffs of sand and sparks: over the floor's creatures. */
  drawPuffs(c: C) {
    for (const p of this.puffs) {
      const f = 1 - p.t / p.max; if (f <= 0) continue;
      c.save(); if (p.glow) c.globalCompositeOperation = "lighter"; c.globalAlpha *= f; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y - p.t * 0.05, p.r * (1 + p.t), 0, TAU); c.fill(); c.restore();
    }
  }

  /** Instead of its usual drawing (a beetle on its back): true if drawn. */
  drawInstead(c: C, b: Bug): boolean {
    const s = this.st.get(b); if (!s || s.do !== Do.Flipped || b.kind !== "scarab") return false;
    const P = b.pal, sz = b.sz, t = K.now + b.seed, rock = Math.sin(t * 7) * 0.25;
    shadow(c, b.x + sz * 0.04, b.y + sz * 0.1, sz * 0.38, sz * 0.16, 0.2);
    frame(c, b.x, b.y - sz * 0.05, b.a + rock, sz);
    // legs up, clawing at the air
    c.strokeStyle = P.b; c.lineWidth = hair(0.05); c.lineCap = "round"; c.beginPath();
    for (let i = 0; i < 3; i++) for (let s2 = -1; s2 <= 1; s2 += 2) {
      const w = Math.sin(t * 22 + i * 1.7 + s2) * 0.12, hx = 0.15 - i * 0.15;
      c.moveTo(hx, s2 * 0.12); c.lineTo(hx + 0.08 + w, s2 * (0.32 + w)); c.lineTo(hx + 0.14 - w, s2 * (0.44 - w * 0.5));
    }
    c.stroke();
    c.fillStyle = P.a; c.beginPath(); c.ellipse(-0.08, 0, 0.36, 0.26, 0, 0, TAU); c.fill();
    if (!P.ink) { c.fillStyle = P.b; c.beginPath(); c.ellipse(0, 0, 0.22, 0.13, 0, 0, TAU); c.fill(); c.strokeStyle = P.d; c.lineWidth = hair(0.02); c.beginPath(); for (let k = 0; k < 4; k++) { c.moveTo(-0.2 + k * 0.08, -0.1); c.lineTo(-0.2 + k * 0.08, 0.1); } c.stroke(); }
    c.restore();
    return true;
  }

  /** What it holds, over it: a kicking ant in a scorpion's claws, a silk bundle, a cricket's legs from a lizard's mouth. */
  drawOver(c: C, b: Bug) {
    const s = this.st.get(b); if (!s || !s.held) return;
    const ca = Math.cos(b.a), sa = Math.sin(b.a);
    if (s.held === Held.Ant && s.chew > 0) {
      const r = this.col.bugs.find((o) => o.kind === "ants"); if (!r) return;
      const k = s.chew / 2.4, x = b.x + ca * b.sz * (0.42 + 0.1 * k), y = b.y + sa * b.sz * (0.42 + 0.1 * k);
      ant(c, x, y, b.a + Math.PI / 2 + Math.sin(K.now * 9) * 0.4, r.sz * (0.5 + 0.5 * k), K.now * 40, k, 0, this.palOf(r), 1);
    } else if (s.held === Held.Bundle) {
      const x = b.x + ca * b.sz * 0.35, y = b.y + sa * b.sz * 0.35, wrapT = s.do === Do.Wrap ? clamp01(1 - s.t / 2.6) : 1;
      c.fillStyle = b.pal.ink ? b.pal.a : `rgba(${Math.round(60 + 170 * wrapT)},${Math.round(56 + 172 * wrapT)},${Math.round(60 + 176 * wrapT)},0.9)`;
      c.beginPath(); c.ellipse(x, y, b.sz * 0.2, b.sz * 0.13, b.a, 0, TAU); c.fill();
      if (!b.pal.ink) { c.strokeStyle = "rgba(240,240,248,0.5)"; c.lineWidth = hair(b.sz * 0.012, 0.5); c.beginPath(); for (let k = -1; k <= 1; k++) { c.moveTo(x + sa * b.sz * 0.13 + ca * k * b.sz * 0.07, y - ca * b.sz * 0.13 + sa * k * b.sz * 0.07); c.lineTo(x - sa * b.sz * 0.13 + ca * (k + 0.5) * b.sz * 0.07, y + ca * b.sz * 0.13 + sa * (k + 0.5) * b.sz * 0.07); } c.stroke(); }
    } else if (s.held === Held.Legs) {
      const x = b.x + ca * b.sz * 0.42, y = b.y + sa * b.sz * 0.42;
      c.strokeStyle = b.pal.ink ? b.pal.a : "rgba(84,58,32,0.95)"; c.lineWidth = hair(b.sz * 0.02); c.lineCap = "round"; c.beginPath();
      for (const k of [-1, 1]) { const a = b.a + k * 0.7 + Math.sin(K.now * 20 + k) * 0.15; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * b.sz * 0.15, y + Math.sin(a) * b.sz * 0.15); }
      c.stroke();
    }
  }

  // ------------------------------------------------------------------ for looking at it while working on it

  /** What each of them is about (dev builds: for looking at it while working on it). */
  dump(): string {
    const f = (v: number) => Math.round(v * 100) / 100;
    return JSON.stringify(this.col.bugs.map((b) => { const s = this.st.get(b); if (b.trail && (b.kind === "ants" || b.kind === "nanites")) return [b.kind, f(b.hx), f(b.hy), f(b.gx), f(b.gy)];
      return [b.kind, f(b.x), f(b.y), b.mode, f(b.wait), s?.do ?? -1, s ? Math.round(b.age - s.full) : 0, f(b.fear), this.gone.has(b) ? "GONE" : f(b.alpha), s?.held ?? 0, f(b.pump), f(s?.hush ?? 0)]; }))
      + " morsels " + this.morsels.length + " runners " + this.runners.length;
  }

  /** Makes something happen now (dev builds only): "squabble", "rundown", "dead" (a dead fly by the ants), "hungry", "fly" (a fly down by a spider or gecko). */
  force(what: string, h: Habitat) {
    const all = this.col.bugs;
    if (what === "hungry") for (const b of all) this.s(b).full = 0;
    if (what === "squabble") { const o = all.find((b) => b.kind === "scarab" && !isNaN(b.bx) && !this.gone.has(b)); if (o) this.rival(o, this.s(o), h); }
    if (what === "road") {
      // the first walker that eats from or crosses roads, set down beside the middle of the road
      const r = all.find((b) => b.kind === "ants" || b.kind === "nanites"), w = all.find((b) => b.kind === "scorpion" || b.kind === "centipede");
      if (r && w) { roadAt(r, 0.5); w.x = RP.x - RP.ty * 0.25; w.y = RP.y + RP.tx * 0.25; w.mode = WALK; w.gx = RP.x + RP.ty * 0.3; w.gy = RP.y - RP.tx * 0.3; w.alpha = 1; w.fear = 0; if (w.spine) for (let k = 0; k < w.spine.cap; k++) w.spine.push(w.x, w.y); this.s(w).full = 0; }
    }
    if (what === "stalk") {
      // the prey set down a little way off from whatever eats it
      for (const [pk, qk] of [["agama", "cricket"], ["hexlizard", "larva"], ["viper", "cricket"], ["skitter", "larva"]] as [Kind, Kind][]) {
        const p = all.find((b) => b.kind === pk), q = all.find((b) => b.kind === qk);
        if (!p || !q) continue;
        if (pk === "viper") { const ax = p.a - 1.15; q.x = p.x + Math.cos(ax) * p.sz * 0.4 + 0.2; q.y = p.y + Math.sin(ax) * p.sz * 0.4; q.mode = REST; q.wait = 3; p.bury = 1; p.mode = REST; p.wait = 20; this.s(p).full = 0; break; }
        const r = 1.3;
        if (h.spot(Layer.Floor, p.x, p.y, r, false)) { q.x = SPOT_REF.x; q.y = SPOT_REF.y; q.mode = REST; q.wait = 3; q.alpha = 1; if (q.spine) for (let k = 0; k < q.spine.cap; k++) q.spine.push(q.x, q.y); this.s(p).full = 0; p.mode = REST; p.wait = 0; }
        break;
      }
    }
    if (what === "graze") {
      const p = all.find((b) => b.kind === "skitter"), q = all.find((b) => b.kind === "larva");
      if (p && q && h.spot(Layer.Floor, q.x, q.y, 0.9, false)) { p.x = SPOT_REF.x; p.y = SPOT_REF.y; p.mode = REST; p.wait = 0; p.alpha = 1; }
    }
    if (what === "rundown") for (const b of all) if (b.kind === "drone") this.s(b).battery = 0;
    // the gaps (gap.ts): everyone home into the nearest gap now; everyone in a gap out as soon as it is quiet;
    // the dead left long enough to be taken; the first walker off out of the room's life; the eaten back now
    if (what.startsWith("hide")) for (const b of all) {
      if (what.length > 5 && b.kind !== what.slice(5)) continue;   // ("hide:cobra": just those)
      if (b.layer === Layer.Air || b.kind === "ants" || b.kind === "nanites" || b.kind === "antlion" || b.kind === "bat" || b.gap && b.gap.st !== GS.Toward || this.gone.has(b)) continue;
      if (b.kind === "silverfish") { b.gx = b.hx; b.gy = b.hy; b.mode = FLEE; b.rear = 1; continue; }
      if (this.col.crackAt(this.see(h, b), b.layer, b.x, b.y)) { this.col.setHome(b); this.col.aimHome(b, FLEE); this.s(b).do = Do.None; }
    }
    if (what === "out") for (const b of all) if (b.mode === HIDDEN) { b.wait = 0; if (b.gap) b.gap.near = 0; }
    if (what === "old") for (const m of this.morsels) { m.born = this.now - 115; m.road = null; }
    if (what === "leave") { const b = all.find((o) => o.layer === Layer.Floor && !this.gone.has(o) && !o.gap && o.kind !== "ants" && o.kind !== "nanites" && o.kind !== "antlion"); if (b) { const s = this.s(b); s.do = Do.Leave; s.n = 0; s.t = 30; } }
    if (what === "revive") for (const g of this.again) g.at = 0;
    if (what === "dead") { const r = all.find((b) => b.kind === "ants"); if (r) { roadAt(r, 0.6); if (h.spot(Layer.Floor, RP.x, RP.y, 0.8, false)) this.morsel(SPOT_REF.x, SPOT_REF.y, 1, 0, 0.062); } }
    if (what === "fly" || what === "flybelow") {
      const p = all.find((b) => b.kind === "spider" || b.kind === "gecko"), f = all.find((b) => b.kind === "fly" && !this.gone.has(b));
      if (p && f) { const below = what === "flybelow"; if (below) {
          // a spider somewhere on a wall-top with open floor below it
          for (let k = 0; k < 200; k++) { if (!h.spot(Layer.Wall, 0, 0, 0, false)) continue; const fy = h.drop!(SPOT_REF.x, SPOT_REF.y); if (!isNaN(fy) && h.danger(SPOT_REF.x, fy) > 2.5) { p.x = SPOT_REF.x; p.y = SPOT_REF.y; p.mode = REST; p.alpha = 1; f.x = p.x + 0.05; f.y = fy; break; } }
        } else if (h.spot(Layer.Wall, p.x, p.y, 0.35, false)) { f.x = SPOT_REF.x; f.y = SPOT_REF.y; } f.z = 0; f.vz = 0; f.wait = 20; this.s(p).full = 0; }
    }
  }
}
