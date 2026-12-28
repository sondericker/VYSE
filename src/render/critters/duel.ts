// The mongoose and the cobra. Very seldom (see Seldom, below), in some quiet corner of a room or at the foot of a wall
// on the map, no bigger than the snakes and lizards that are always about, and with nothing to draw the eye to it.
// It is not an animation. Two animals each have a nerve, a wind and a temper, see where the other is and what it is
// doing, and choose what to do next: circle, feint, dart in, leap over, puff up, make as if to go; sway, bluff, strike,
// give ground, make a run for it. All that is settled beforehand is who will win (three times in four the mongoose):
// until a time that is nobody's business, what lands does not tell, whichever of them it favours; after it, it does.
//   - The mongoose wins: it drags the snake, longer than itself, to a gap in the stone, and gets it through by tugging.
//   - The cobra wins: it glides away. The mongoose lies where it lay down, and does what a dead mongoose does. The ants
//     may find it (ecology.ts, Morsel 2), a fly may settle; it stops nobody and nothing.
//   - Sometimes the snake breaks off and flees, and the mongoose sits, and washes a paw, and lets it: so many of his
//     moves, no more (it only counts them). Then it goes along the way the snake went, nose down, and finishes it there.
//   - If he comes hurrying by, both have somewhere else to be. If he goes softly, they have no time for him.
// Purely to look at: nothing here touches the game's State, and it keeps off every hex with anything on it, and out of
// the light. It needs only a Habitat, so it can be run by the hundred without a screen.
import type { Colony, Habitat } from "./life";
import { STAB } from "./earth";
import { GS, homeGap } from "./gap";
import { Bug, Layer, TAU } from "./kit";
import { JAW, jaws, layBack } from "./mongoose";
import { save } from "../../save";

const wrap = (a: number) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const lim = (v: number, m: number) => (v < -m ? -m : v > m ? m : v), clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const REST = 0, WALK = 1, FLEE = 2, HIDDEN = 3;
const F = Layer.Floor;

const enum Ph { In = 0, Duel, Chase, Grip, Flight, Wait, Track, Kill, Drag, Through, Fall, Off, Done }
/** What each is doing just now. The mongoose's, then the cobra's. */
const enum A { Stare = 0, Circle, Feint, Lunge, Leap, Back, Puff, Sham, Nip, Dodge, Pant, Tumble, Sway, Strike, Bluff, Tall, Shift, Recoil }
const LETTER = "scflLbpnNdPtSKBTGR";
/** One of the two: the animal, and what is going on in its head. */
interface Mind { b: Bug; act: A; t: number; n: number; dir: number; x: number; y: number; x0: number; y0: number; wind: number; nerve: number; temper: number; hit: boolean; next: A | -1 }
const mind = (b: Bug, R: () => number): Mind => ({ b, act: A.Stare, t: 0, n: 0, dir: R() < 0.5 ? 1 : -1, x: b.x, y: b.y, x0: b.x, y0: b.y, wind: 1, nerve: 0.6 + R() * 0.4, temper: R(), hit: false, next: -1 });

export interface Terms { wins?: "mongoose" | "cobra"; /** the cobra is given a start */ start?: boolean; /** somewhere about here */ x?: number; y?: number }
/** Is one going on anywhere? There is never more than one. */
export const DUEL: { on: Duel | null } = { on: null };
const clock = () => (typeof performance === "undefined" ? 0 : performance.now() / 1000);

/** Open floor, out of the light, in front of the gap in SPOT for as far as the length of a snake. */
function mouthClear(h: Habitat, x: number, y: number) { const g = SPOTS.s; let a = !isNaN(g.n) ? g.n : !isNaN(g.t) ? g.t + Math.PI / 2 : Math.atan2(g.y - y, g.x - x); if (isNaN(g.n) && Math.cos(a - Math.atan2(g.y - y, g.x - x)) < 0) a += Math.PI; for (const d of h.strip ? [0.1, 0.18] : [0.12, 0.3, 0.5, 0.7, 0.9, 1.05, 1.2]) if (!h.free(g.x - Math.cos(a) * d, g.y - Math.sin(a) * d, F, true)) return false; g.n = a; return true; }

/** At the foot of a wall that is seen from the side there is no room to come straight out: they go in and out along it. */
function slant(h: Habitat, x: number) { const g = SPOTS.s; if (h.strip) { g.n = g.x > x ? -0.27 : 0.27 - Math.PI; g.t = g.n + Math.PI / 2; } }

export class Duel {
  ph = Ph.In; t = 0; age = 0; done = false; readonly wins: "mongoose" | "cobra"; readonly start: boolean;
  /** For the simulations: what was done, in order; and how it ended. */
  log = ""; end = ""; tugs = 0; waited = 0;
  readonly c: Mind; readonly m: Mind;
  /** When it was last looked in on. */
  seen = clock();
  private last = -1; private owned = new Set<Bug>(); private leaving = new Set<Bug>(); private guest: boolean;
  /** When what lands begins to tell. */
  private ripe: number; private began = 0; private ax: number; private ay: number; private tries = 0; private spree = 0;
  private way: number[] = []; private at = 0; private moves0 = 0; private need = 0; private seam = { x: 0, y: 0, a: 0 }; private crowd = 0; private n = 0; private hold = 0; private fin = 0; private stuck = 0; private gaveStart = false; private pull = 0;
  private lie = { x: 0, y: 0 };

  private constructor(readonly col: Colony, private h: Habitat, cobra: Bug, guest: boolean, goose: Bug, x: number, y: number, terms: Terms) {
    const R = col.R; this.c = mind(cobra, R); this.m = mind(goose, R); this.guest = guest; this.ax = x; this.ay = y;
    this.wins = terms.wins ?? (R() < 0.75 ? "mongoose" : "cobra"); this.start = terms.start ?? R() < 0.35; this.ripe = 5 + R() * 11 * (0.5 + R() * 0.5);
  }

  /** Finds them a corner, if this place has one: near a gap at the foot of a wall, open floor, nobody near. */
  static begin(col: Colony, h: Habitat, terms: Terms = {}): Duel | null {
    if (DUEL.on) { if (clock() - DUEL.on.seen < 3) return null; DUEL.on.done = true; DUEL.on = null; }   // (its place has been left: it is over)
    const R = col.R; let bs = -1, bx = 0, by = 0, sx = 0, sy = 0, st = 0, sn = 0;
    const own = col.bugs.find((b) => b.kind === "cobra" && !col.eco.gone.has(b)), ownOut = own && own.mode !== HIDDEN && !own.gap ? own : null;
    if (own && !ownOut && own.mode !== HIDDEN) return null;   // (half in, half out of a gap: another time)
    if (ownOut && (!h.free(ownOut.x, ownOut.y, F, true) || ownOut.fear > 0.3)) return null;
    for (let k = 0; k < 40; k++) {
      if (terms.x !== undefined && k < 30 ? !h.spot(F, terms.x, terms.y!, 1.2, true) : !h.spot(F, 0, 0, 0, true)) continue; const { x, y } = SPOTS.s; if (h.keep && !h.keep(x, y)) continue;
      const d = h.danger(x, y); if (d < 2.1) continue; if (!col.crackAt(h, F, x, y)) continue; slant(h, x); const g = SPOTS.s, wall = !isNaN(g.n), e = Math.hypot(g.x - x, g.y - y); if (e > 1.1 || e < 0.2 || (h.keep && !h.keep(g.x, g.y)) || h.danger(g.x, g.y) < 1.9 || !mouthClear(h, x, y)) continue;
      let open = 0; if (h.strip) open = 9; else for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r = i % 2 ? 0.75 : 0.45; if (h.free(x + Math.cos(a) * r, y + Math.sin(a) * r, F, true)) open++; } if (open < 7) continue;
      const s = open * 0.1 + (wall ? 0.7 : 0) + Math.min(d, 4) * 0.12 + R() * 0.5 - (ownOut ? Math.hypot(ownOut.x - x, ownOut.y - y) * 0.5 : 0); if (s > bs) { bs = s; bx = x; by = y; sx = g.x; sy = g.y; st = g.t; sn = g.n; }
    }
    if (bs < 0) return null; let c = own, guest = false;
    if (!c) { c = col.add("cobra", sx, sy, null); guest = true; c.sz = Math.min(c.sz, 0.86); }
    if (c !== ownOut) { const g = SPOTS.s; g.x = sx; g.y = sy; g.t = st; g.n = sn; g.k = 0; col.setHome(c); c.x = sx; c.y = sy; c.mode = HIDDEN; c.alpha = 0; c.gap = homeGap(c, GS.Hid); c.wait = 0.2 + R(); }
    const m = col.add("mongoose", sx, sy, null); m.mode = HIDDEN; m.alpha = 0; m.sz = c.sz * (0.7 + R() * 0.06); layBack(m);
    const D = new Duel(col, h, c, guest, m, bx, by, terms); DUEL.on = D;
    m.wait = 99; D.hold = 0.2 + R(); D.pull = 0.4 + R() * 1.5;
    // the mongoose has its own way in, some way along from the snake's
    let ok = false; for (let k = 0; k < 24 && !ok; k++) { const r = 0.6 + R() * 1.6, a = R() * TAU, x = bx + Math.cos(a) * r, y = h.strip ? 0.2 : by + Math.sin(a) * r; if (!h.free(x, y, F, true) || !D.clear(bx, by, x, y) || !col.crackAt(h, F, x, y)) continue; slant(h, bx); const g = SPOTS.s, e = Math.hypot(g.x - (ownOut ? bx : sx), g.y - (ownOut ? by : sy)); if (e < 0.55 || e > 2.6 || (h.keep && !h.keep(g.x, g.y)) || h.danger(g.x, g.y) < 1.9 || !mouthClear(h, x, y)) continue; col.setHome(m); m.x = m.hx; m.y = m.hy; m.gap = homeGap(m, GS.Hid); ok = true; }
    if (!ok) { D.drop(m); if (guest) D.drop(c); D.done = true; DUEL.on = null; return null; }
    if (c === ownOut) { D.owned.add(c); c.mode = REST; c.gap = null; }
    // the rest of the small ones know what this is, and are not here
    for (const b of col.bugs) if (b !== c && b !== m && b.layer === F && b.kind !== "ants" && b.kind !== "nanites" && b.kind !== "antlion" && b.mode !== HIDDEN && !b.gap && Math.hypot(b.x - bx, b.y - by) < 2.4) col.flee(b, col.eco.see(h, b));
    return D;
  }
  private drop(b: Bug) { this.col.eco.gone.add(b); b.alpha = 0; b.gap = null; b.mode = HIDDEN; b.v = 0; this.owned.delete(b); this.leaving.delete(b); }
  /** Is this one ours just now (and nobody else's to move)? */
  owns(b: Bug) { return this.owned.has(b); }
  /** All the way into its gap: a guest has gone; the snake that lives here is at home. */
  inGap(b: Bug) { if (!this.leaving.delete(b)) return; if (b === this.m.b || this.guest) this.drop(b); else { this.plain(b); b.wait = 60 + this.col.R() * 60; } }
  private plain(b: Bug) { b.aim = undefined; b.stab = 0; b.limp = 0; }
  /** Called off at once, with nothing left behind (the setting is changed; the place is left). */
  stop() { if (this.done) return; const { b } = this.c; this.drop(this.m.b); if (this.guest) this.drop(b); else { this.owned.delete(b); this.leaving.delete(b); this.plain(b); if (b.limp || this.ph >= Ph.Drag && this.wins === "mongoose") this.col.eco.lost(b); else if (!b.gap && b.mode !== HIDDEN) { b.mode = REST; b.wait = 1; } } this.finish("stopped"); }
  private finish(how: string) { this.end ||= how; this.done = true; this.ph = Ph.Done; if (DUEL.on === this) DUEL.on = null; }

  // ------------------------------------------------------------------ getting about

  private free(x: number, y: number) { return this.h.free(x, y, F, true); }
  private clear(x0: number, y0: number, x1: number, y1: number) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.1); for (let k = 1; k < n; k++) if (!this.h.free(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, F, true)) return false; return true; }
  private clearUp(x0: number, y0: number, x1: number, y1: number) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.1); for (let k = 1; k < n - 1; k++) if (!this.h.free(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, F, false)) return false; return true; }
  /** The mongoose on foot toward (x, y): how far is left; -1 if there is no way on. */
  private run(x: number, y: number, v: number, dt: number, turn = 13): number {
    const b = this.m.b, d = Math.hypot(x - b.x, y - b.y); if (d < 0.02) { b.v = 0; return d; } const want = Math.atan2(y - b.y, x - b.x); b.a += lim(wrap(want - b.a), turn * dt); b.base = b.a;
    const st = Math.min(d, v * dt); for (const o of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const a = b.a + o, nx = b.x + Math.cos(a) * st, ny = b.y + Math.sin(a) * st; if (this.free(nx, ny) || (!this.free(b.x, b.y) && o === 0)) { if (o) b.a += lim(o, turn * dt); b.v += (v - b.v) * Math.min(1, dt * 12); this.col.stepTo(b, nx, ny, st); return d - st; } }
    b.v = 0; return -1;
  }
  /** The mongoose sideways or backward, still facing what it was facing. */
  private slide(dx: number, dy: number, dt: number) { const b = this.m.b, nx = b.x + dx, ny = b.y + dy; if (!this.free(nx, ny)) return false; const l = Math.hypot(dx, dy); b.v = l / dt; this.col.stepTo(b, nx, ny, l); return true; }
  /** The snake, gliding toward (x, y) in its own waves. */
  private glide(x: number, y: number, v: number, dt: number): number {
    const b = this.c.b, d = Math.hypot(x - b.x, y - b.y); if (d < 0.05) { b.v = 0; return 0; } b.base += lim(wrap(Math.atan2(y - b.y, x - b.x) - b.base), (2.6 + v * 5) * dt); const wave = Math.min(1, d / 0.3), st = Math.min(d, v * dt); b.v = v;
    for (const o of [Math.sin(b.ph) * 0.95 * wave, 0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) { const a = b.base + o, nx = b.x + Math.cos(a) * st, ny = b.y + Math.sin(a) * st; if (this.free(nx, ny) || !this.free(b.x, b.y)) { b.a = a; if (Math.abs(o) > 0.99) b.base += lim(o, 4 * dt); this.col.stepTo(b, nx, ny, st); return d - st; } }
    b.v = 0; return -1;
  }
  /** Where the risen part of the snake stands. */
  private post() { const b = this.c.b, s = b.spine!, k = Math.min(s.n - 1, Math.round(10 * b.rear)); return [s.px(k), s.py(k)]; }
  /** A gap to go to from (x, y), its front clear all the way, away from (ax, ay): into `seam`. */
  private find(x: number, y: number, ax = NaN, ay = NaN, far = 2.4, near = 0): boolean {
    const R = this.col.R, h = this.h; let best = 1e9;
    for (let k = 0; k < 26; k++) {
      const a = R() * TAU, r = k < 2 ? 0 : R() * far * (k > 18 ? 1.5 : 1), px = x + Math.cos(a) * r, py = h.strip ? 0.12 + R() * 0.12 : y + Math.sin(a) * r; if (r && !h.free(px, py, F, false)) continue; if (!this.col.crackAt(h, F, px, py)) continue; slant(h, x);
      const g = SPOTS.s, gx = g.x, gy = g.y; if (h.keep && !h.keep(gx, gy) && k < 20) continue; let w = !isNaN(g.n) ? g.n : !isNaN(g.t) ? g.t + Math.PI / 2 : Math.atan2(gy - y, gx - x); if (isNaN(g.n) && Math.cos(w - Math.atan2(gy - y, gx - x)) < 0) w += Math.PI;
      const fx = gx - Math.cos(w) * 0.2, fy = gy - Math.sin(w) * 0.2; if (!h.free(fx, fy, F, false) || !this.clearUp(x, y, fx, fy)) continue; const d = Math.hypot(gx - x, gy - y); if (d < near) continue; const away = isNaN(ax) ? 0 : Math.hypot(gx - ax, gy - ay); if (!isNaN(ax) && away < 0.45) continue;
      const s = d * 0.6 + R() * 1.6 - (h.danger(gx, gy) < 1.2 ? -3 : 0) - (isNaN(g.n) ? 0 : 0.7); if (s < best) { best = s; this.seam.x = gx; this.seam.y = gy; this.seam.a = w; }
    }
    return best < 1e9;
  }

  // ------------------------------------------------------------------ once a frame

  tick(h: Habitat, now: number, dt: number) {
    if (this.done || now === this.last) return; this.last = now; this.seen = clock(); this.h = h; this.age += dt; this.t += dt; const { c, m } = this, cb = c.b, mb = m.b;
    for (const b of [...this.leaving]) if (b.mode === HIDDEN) this.inGap(b); else if (!b.gap && b.mode !== HIDDEN && (b.mode === REST || b.mode === WALK)) { this.col.flee(b, h); if (this.age > 90) this.drop(b); }
    if (this.owned.has(cb)) cb.alpha = Math.min(1, cb.alpha + dt * 3); if (this.owned.has(mb)) mb.alpha = 1;
    // him: hurrying anywhere near, or so close that there is no room for all three
    if (this.ph < Ph.Drag && this.ph !== Ph.Kill && this.age > 0.3) { const d = Math.min(this.away(cb), this.away(mb)); this.crowd = d < 0.55 ? this.crowd + dt : Math.max(0, this.crowd - dt); if (((h.alarm ?? 0) > 0.5 && d < (h.strip ? 3.6 : 1.6 + 3.2 * h.alarm!)) || this.crowd > 2.5 || (this.h.strip && this.quaked(now))) { this.scatter(); return; } }
    switch (this.ph) {
      case Ph.In: this.arrive(dt); break;
      case Ph.Duel: this.fight(dt); break;
      case Ph.Chase: this.chase(dt); break;
      case Ph.Grip: this.grip(dt); break;
      case Ph.Flight: this.flight(dt); break;
      case Ph.Wait: this.wait(dt); break;
      case Ph.Track: this.track(dt); break;
      case Ph.Kill: this.after(dt); break;
      case Ph.Drag: this.drag(dt); break;
      case Ph.Through: this.through(dt); break;
      case Ph.Fall: this.fall(dt); break;
      case Ph.Off: if (!this.leaving.size) this.finish("off"); else if (this.age > 150) this.finish("lost"); break;
    }
  }
  private quaked(now: number) { return now - this.h.quake < 0.3; }
  private away(b: Bug) { return b.mode === HIDDEN ? 99 : this.h.danger(b.x, b.y); }
  private to(ph: Ph) { this.ph = ph; this.t = 0; }
  /** Both for the cracks, and not the same one. */
  private scatter() { this.end = "scared"; this.log += "!"; const { c, m } = this; this.leave(c.b, FLEE); this.leave(m.b, FLEE, c.b.hx, c.b.hy); this.to(Ph.Off); }
  /** Off by itself, out of this and into a gap (life.ts takes it there). */
  private leave(b: Bug, mode: number, ax = NaN, ay = NaN) {
    b.stab = 0; b.aim = undefined; b.z = 0; b.dance = 0; b.bury = 0; b.flick = 0; b.look = 0; if (b.kind === "mongoose") b.rear = 0; this.owned.delete(b);
    if (b.mode === HIDDEN || (b.gap && b.gap.st !== GS.Toward)) { if (b.mode === HIDDEN) { if (b === this.m.b || this.guest) this.drop(b); } else this.leaving.add(b); return; }
    this.leaving.add(b); b.fear = mode === FLEE ? 1 : 0; if (this.find(b.x, b.y, ax, ay, 1.6)) { const g = SPOTS.s, q = this.seam; g.x = q.x; g.y = q.y; g.t = q.a + Math.PI / 2; g.n = q.a; g.k = 0; this.col.setHome(b); this.col.aimHome(b, mode); } else this.col.flee(b, this.h);
  }

  // ------------------------------------------------------------------ the two of them arrive

  private arrive(dt: number) {
    const { c, m, h } = this, cb = c.b, mb = m.b, out = (b: Bug) => b.mode !== HIDDEN && !b.gap;
    if (this.t > 40) { this.scatter(); return; }
    if (!this.owned.has(cb)) { if (out(cb)) { this.owned.add(cb); cb.base = cb.a; } else if (cb.mode === HIDDEN) { cb.wait = 99; if ((this.hold -= dt) < 0) { if (this.tries++ > 6) { this.scatter(); return; } this.col.peek(cb, h); this.hold = 2; } } mb.wait = 99; }
    else {
      // a little way out, and it stops, and tastes the air: there is something
      cb.flick = Math.max(0, Math.sin(this.age * 7)) * (Math.sin(this.age * 1.7) > 0 ? 1 : 0); const near = mb.mode !== HIDDEN; if ((!near || !this.free(cb.x, cb.y)) && this.glide(this.ax, this.ay, 0.2, dt) > 0.05) { cb.rear = Math.max(0, cb.rear - dt); } else { cb.v = 0; cb.aim = Math.atan2(mb.y - cb.y, mb.x - cb.x); if (near) cb.rear += (0.75 - cb.rear) * Math.min(1, dt * 1.6); }
      if (mb.mode === HIDDEN) { mb.wait = 99; this.pull -= dt; if (this.pull < 0) { if (this.tries++ > 12) { this.scatter(); return; } this.col.peek(mb, h); this.pull = 1.5; if (mb.gap) mb.gap.wait = Math.min(mb.gap.wait, 1.6); } }
      else if (out(mb)) { this.owned.add(mb); mb.mode = REST; m.act = A.Stare; m.t = 0; m.n = 0.7 + this.col.R(); c.act = A.Sway; c.t = 0; c.n = 1 + this.col.R(); this.began = this.age; this.to(Ph.Duel); }
    }
  }

  // ------------------------------------------------------------------ the fight

  private do(q: Mind, a: A, n: number) { q.act = a; q.t = 0; q.n = n; q.hit = false; q.x0 = q.b.x; q.y0 = q.b.y; this.log += LETTER[a]; }
  /** One of these, by its weight. */
  private pick(l: [A, number][]) { let r = this.col.R() * l.reduce((s, q) => s + Math.max(0, q[1]), 0); for (const [a, w] of l) { if (w <= 0) continue; r -= w; if (r <= 0) return a; } return l[0][0]; }

  private fight(dt: number) {
    const { c, m } = this, cb = c.b, mb = m.b, R = this.col.R, [px, py] = this.post(), dx = mb.x - px, dy = mb.y - py, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), told = this.age - this.began > this.ripe, late = this.age - this.began - this.ripe;
    c.t += dt; m.t += dt; m.wind = clamp(m.wind + (m.act === A.Stare || m.act === A.Pant || m.act === A.Puff ? 0.12 : -0.035) * dt); c.wind = clamp(c.wind + (c.act === A.Sway ? 0.08 : -0.03) * dt); m.nerve = clamp(m.nerve + dt * 0.03); c.nerve = clamp(c.nerve + dt * 0.03);
    // it turns to keep it before it; quick, but not as quick as that
    const turn = wrap(ang - (cb.aim ?? ang)), behind = Math.abs(turn) > 1.1, open = behind || c.act === A.Recoil || (c.act === A.Strike && c.t > 0.3); if (c.act !== A.Strike || c.t < 0.12) cb.aim = (cb.aim ?? ang) + lim(turn, (c.act === A.Recoil ? 1.2 : 3.4) * dt);
    this.snake(dt, d, px, py, ang, told); if (this.ph !== Ph.Duel) return;
    this.goose(dt, d, px, py, ang, open, behind, told, late);
   
  }

  /** What the cobra does, and what it does next. */
  private snake(dt: number, d: number, px: number, py: number, ang: number, told: boolean) {
    const { c, m } = this, b = c.b, mb = m.b, R = this.col.R, reach = STAB * b.sz + 0.05; let up = 0.95; b.flick = 0;
    switch (c.act) {
      case A.Sway: b.stab = Math.max(0, (b.stab ?? 0) - dt * 4); break;
      case A.Tall: up = 1.12; b.stab = 0; break;
      case A.Bluff: b.stab = 0.38 * Math.sin(clamp(c.t / c.n) * Math.PI); if (!c.hit && c.t > c.n * 0.3) { c.hit = true; if (d < reach + 0.2) this.alarmed(0.5 + 0.3 * (1 - m.nerve)); } break;
      case A.Recoil: up = 0.7; b.stab = Math.max(0, (b.stab ?? 0) - dt * 3); break;
      case A.Shift: { up = 0.28; b.stab = 0; const left = this.glide(c.x, c.y, 0.34 + 0.1 * c.temper, dt); if (left < 0.06) c.t = c.n; break; }
      case A.Strike: {
        // drawn back; out, too quick to follow; and slowly up again
        const w = 0.16; b.stab = c.t < w ? -0.18 * Math.sin((c.t / w) * Math.PI * 0.5) : c.t < w + 0.09 ? (c.t - w) / 0.09 : clamp(1 - (c.t - w - 0.2) / 0.4);
        if (!c.hit && c.t > w + 0.07) {
          c.hit = true; const at = Math.abs(wrap(ang - b.aim!)), dodged = m.act === A.Dodge || m.act === A.Leap || mb.z > 0.05;
          if (d < reach + 0.03 && at < 0.5 && !dodged) {
            if (this.wins === "cobra" && told) { this.bitten("struck" + LETTER[m.act]); return; }
            // it goes over and over; whether that was fur or flesh nobody could say
            m.nerve = Math.max(0.1, m.nerve - 0.3); m.x = Math.cos(ang); m.y = Math.sin(ang); this.do(m, A.Tumble, 0.45);
          } else c.wind = Math.max(0, c.wind - 0.12);
        }
        break;
      }
    }
    b.rear += (up - b.rear) * Math.min(1, dt * (c.act === A.Shift ? 6 : 5)); if (c.act !== A.Shift) b.v = 0;
    if (c.t < c.n) return;
    // and next?
    const bad = 1 - c.nerve, close = d < reach + 0.12, a = Math.abs(wrap(ang - b.aim!)) < 0.6;
    if (this.spree < 2 && R() < (c.nerve < 0.5 ? 0.4 : c.wind < 0.35 ? 0.15 : 0.02)) { this.breaks(false); return; }
    if (this.start && !this.gaveStart && this.age - this.began > Math.min(this.ripe * 0.6, 6) && R() < 0.5) { this.breaks(true); return; }
    const next = this.pick([[A.Sway, 1.2 + (c.wind < 0.3 ? 2 : 0)], [A.Strike, close && a ? 1.8 + c.temper * 1.6 + (told && this.wins === "cobra" ? 2.5 : 0) : 0.05], [A.Bluff, d < 0.8 && a ? 0.9 : 0.1], [A.Tall, d < 1 ? 0.4 : 0.15], [A.Shift, 0.35 + bad * 1.1 + (this.edge(px, py) ? 0.4 : 0)]]);
    if (next === A.Shift && !this.aside(px, py, ang)) { this.do(c, A.Sway, 0.6 + R()); return; }
    this.do(c, next, next === A.Sway ? 0.4 + R() * 1.5 : next === A.Strike ? 0.8 : next === A.Bluff ? 0.28 + R() * 0.25 : next === A.Tall ? 0.7 + R() * 0.8 : 2.4);
    if (next === A.Strike) this.alarmed(this.wins === "cobra" && told ? 0.3 : 0.9 - 0.2 * (1 - m.wind));
  }
  private edge(x: number, y: number) { return Math.hypot(x - this.ax, y - this.ay) > 1; }
  /** Somewhere a little further off for the snake to make its stand: with its back to something, if it can. */
  private aside(px: number, py: number, ang: number) {
    const R = this.col.R, c = this.c; for (let k = 0; k < 14; k++) { const a = this.edge(px, py) ? Math.atan2(this.ay - py, this.ax - px) + (R() - 0.5) * 2 : ang + Math.PI + (R() - 0.5) * 2.8, r = 0.35 + R() * 0.5, x = px + Math.cos(a) * r, y = this.h.strip ? 0.1 + R() * 0.18 : py + Math.sin(a) * r; if (this.free(x, y) && this.clear(c.b.x, c.b.y, x, y)) { c.x = x; c.y = y; return true; } } return false;
  }
  /** Something came at the mongoose: it is out of the way (mostly). */
  private alarmed(p: number) { const m = this.m, R = this.col.R; if (m.act === A.Tumble || m.act === A.Leap || m.act === A.Dodge || (m.act === A.Lunge && m.hit)) return; if (R() > p) return; m.next = -1; const [px, py] = this.post(), out = Math.atan2(m.b.y - py, m.b.x - px) + (R() < 0.5 ? 1 : -1) * R() * 1.3; m.x = Math.cos(out); m.y = Math.sin(out); this.do(m, A.Dodge, 0.24 + R() * 0.16); }

  /** What the mongoose does, and what it does next. */
  private goose(dt: number, d: number, px: number, py: number, ang: number, open: boolean, behind: boolean, told: boolean, late: number) {
    const { c, m, h } = this, b = m.b, cb = c.b, R = this.col.R, face = Math.atan2(py - b.y, px - b.x), look = () => { b.look += (lim(wrap(face - b.a), 1.35) - b.look) * Math.min(1, dt * 12); }, turnTo = (k = 9) => { b.a += lim(wrap(face - b.a), k * dt); }; let low = 0.35, puff = 0.25; b.flick = 0;
    const ky = h.strip ? 0.16 : 1, reach = STAB * cb.sz + 0.05;
    switch (m.act) {
      case A.Stare: turnTo(); look(); b.v = 0; low = 0.7; break;
      case A.Pant: turnTo(3); look(); b.v = 0; low = 0.1; puff = 0; break;
      case A.Puff: { turnTo(); look(); puff = 1; low = -0.1; b.z = Math.abs(Math.sin(m.t * 8)) * 0.035; b.v = 0; if (m.t > m.n - 0.05) b.z = 0; break; }
      case A.Circle: {
        // round it, side on, never quite near enough
        const r = m.x, w = (0.55 + 0.35 * m.wind) * m.dir; let a = ang + ((w * 0.45) / Math.max(0.3, d)); if (h.strip && Math.abs(Math.sin(a)) > 0.6) { m.dir = -m.dir; a = ang; }
        const tx = px + Math.cos(a) * r, ty = h.strip ? 0.185 + Math.sin(a) * r * ky : py + Math.sin(a) * r; if (this.run(tx, ty, Math.abs(w), dt) < 0) { if (m.hit) m.t = m.n; m.hit = true; m.dir = -m.dir; } look(); break; }
      case A.Back: { turnTo(); look(); const v = 0.75 * dt; if (!this.slide(Math.cos(ang) * v, Math.sin(ang) * v * (h.strip ? 0.3 : 1), dt) || d > 1.05) m.t = m.n; low = 0.5; puff = 0.5; break; }
      case A.Dodge: case A.Tumble: { const k = m.t / m.n, v = (m.act === A.Dodge ? 1.5 : 1.1) * (1 - k * 0.6) * dt; if (!this.slide(m.x * v, m.y * v * (h.strip ? 0.25 : 1), dt)) this.slide(-m.y * v, m.x * v * (h.strip ? 0.25 : 1), dt); b.z = Math.sin(clamp(k) * Math.PI) * (m.act === A.Dodge ? 0.1 : 0.07); if (m.act === A.Tumble) { b.a += dt * 11 * m.dir; puff = 1; } else { turnTo(14); look(); puff = 0.7; } if (m.t >= m.n) b.z = 0; break; }
      case A.Feint: { // in, and out again
        const k = m.t / m.n; low = 0.6; look(); if (k < 0.5) { if (d > reach * 0.72) this.run(px, py, 1.5, dt); } else { if (!m.hit) { m.hit = true; if (c.act === A.Sway || c.act === A.Tall) { if (R() < 0.35 + 0.4 * c.temper) { this.do(c, A.Strike, 0.8); this.alarmed(this.wins === "cobra" && told ? 0.45 : 0.95); if (m.act !== A.Feint) break; } else if (R() < 0.4) this.do(c, A.Bluff, 0.3); } } this.slide(Math.cos(ang) * 1.3 * dt, Math.sin(ang) * 1.3 * dt * (h.strip ? 0.25 : 1), dt); } break; }
      case A.Nip: { // for its tail, while its other end is looking
        const s = cb.spine!, x = s.px(24), y = s.py(24); low = 0.6; look(); if (this.run(x, y, 1.1, dt) < 0.17) { c.nerve -= 0.12; this.do(c, A.Recoil, 0.35 + R() * 0.3); const o = Math.atan2(b.y - y, b.x - x); m.x = Math.cos(o); m.y = Math.sin(o); this.do(m, A.Dodge, 0.3); } break; }
      case A.Sham: { // as if it had had enough; and then it has not
        const k = m.t / m.n; puff = 0; low = 0; if (k < 0.7) { b.look *= 0.9; if (this.run(b.x + Math.cos(ang) * 0.5, h.strip ? 0.185 : b.y + Math.sin(ang) * 0.5, 0.5, dt) < 0) m.t = m.n * 0.7; } else { if (!m.hit) { m.hit = true; if (c.act === A.Sway && R() < 0.6) { c.x = cb.x + Math.cos(ang) * 0.3; c.y = h.strip ? 0.18 : cb.y + Math.sin(ang) * 0.3; if (this.free(c.x, c.y)) this.do(c, A.Shift, 1.2); } } turnTo(16); look(); b.v = 0; low = 0.8; } break; }
      case A.Leap: { // clean over it
        const k = clamp(m.t / m.n), nx = m.x0 + (m.x - m.x0) * k, ny = m.y0 + (m.y - m.y0) * k; b.z = Math.sin(k * Math.PI) * 0.26; b.v = 1.4; b.a += lim(wrap(Math.atan2(m.y - m.y0, m.x - m.x0) - b.a), 16 * dt); b.look *= 0.8; this.col.stepTo(b, nx, ny, 0.001); puff = 0.4; if (k >= 1) { b.z = 0; if (this.wins === "cobra" && told && R() < 0.5) { this.bitten("met it coming down"); return; } } break; }
      case A.Lunge: { // for the neck
        low = 0.7; look(); const hx = px + Math.cos(cb.aim ?? 0) * 0.05, hy = py + Math.sin(cb.aim ?? 0) * 0.05, left = this.run(hx, hy, 2.1, dt, 24);
        if (left < 0.17) {
          const r = R(); m.hit = true; if (told && this.wins === "mongoose" && r < (open ? 0.9 : 0.5) + Math.max(0, late) * 0.06) { this.seize(true, behind ? "from behind" : c.act === A.Recoil || c.act === A.Strike ? "as it drew back" : "from the front"); return; }
          if (told && this.wins === "cobra" && r < 0.5 + late * 0.06) { cb.stab = 0.9; this.bitten("it came too close"); return; }
          if (r < 0.45) { this.seize(false, ""); return; }
          if (r < 0.75) { c.nerve -= 0.1; this.do(c, A.Recoil, 0.3 + R() * 0.4); } else { this.do(c, A.Strike, 0.8); c.t = 0.1; }
          m.x = Math.cos(ang); m.y = Math.sin(ang); this.do(m, A.Dodge, 0.3 + R() * 0.15);
        } else if (left < 0 || m.t > 0.9) m.t = m.n; break; }
    }
    b.bury += (low - b.bury) * Math.min(1, dt * 7); b.dance += (puff - b.dance) * Math.min(1, dt * 6); b.rear += (0 - b.rear) * Math.min(1, dt * 8); if (b.v > 0) b.v *= m.act === A.Circle || m.act === A.Sham ? 1 : 0.98;
    if (!this.free(b.x, b.y) && b.z < 0.01) { if (this.h.spot(F, b.x, b.y, 0.8, true)) { const s = SPOTS.s; this.run(s.x, s.y, 1.2, dt); } }
    if (m.t < m.n) return; b.z = 0;
    if (m.next >= 0) { const a = m.next as A; m.next = -1; this.choose(a, d, px, py, ang); return; }
    const tired = 1 - m.wind, shy = 1 - m.nerve, press = told ? 1 + Math.max(0, late) * 0.5 : 1, near = d < 0.85;
    let a = this.pick([[A.Circle, 2.2], [A.Stare, 0.5 + tired], [A.Feint, near ? 1.5 : 0.3], [A.Lunge, (near ? (open ? 2.2 : 0.55) : 0.1) * press * (0.6 + m.temper * 0.8)], [A.Leap, near && this.spree < 9 ? 0.45 * (0.4 + m.wind) * press : 0], [A.Back, d < 0.5 ? 1 + shy : 0.1], [A.Puff, 0.35 + shy * 1.4], [A.Sham, 0.28 * (1.4 - m.temper)], [A.Nip, h.strip ? 0.15 : near ? 0.5 : 0.1], [A.Pant, tired > 0.45 ? 1.2 : 0.05]]);
    if (late > 9) a = A.Lunge; this.choose(a, d, px, py, ang);
  }
  private choose(a: A, d: number, px: number, py: number, ang: number) {
    const { m, h } = this, R = this.col.R; if (a === A.Circle) { if (R() < 0.35) m.dir = -m.dir; this.do(m, a, 0.5 + R() * 1.5); m.x = 0.44 + R() * 0.22; return; }
    if (a === A.Leap) { // to the far side, if there is a far side
      const r = 0.42 + R() * 0.15, q = ang + Math.PI + (R() - 0.5) * 0.9, x = px + Math.cos(q) * r, y = h.strip ? 0.12 + R() * 0.14 : py + Math.sin(q) * r; if (d > 0.75 || !this.free(x, y) || !this.clear(m.b.x, m.b.y, x, y)) { this.do(m, A.Feint, 0.5); return; } this.do(m, a, 0.42 + R() * 0.1); m.x = x; m.y = y; m.next = R() < 0.55 ? A.Lunge : -1; this.log += ""; return; }
    this.do(m, a, a === A.Stare ? 0.35 + R() * 1.1 : a === A.Feint ? 0.36 + R() * 0.25 : a === A.Lunge ? 1 : a === A.Back ? 0.35 + R() * 0.5 : a === A.Puff ? 0.6 + R() * 0.7 : a === A.Sham ? 1.1 + R() * 0.8 : a === A.Nip ? 1.1 : 0.9 + R() * 0.8);
    if (a === A.Sham && R() < 0.6) m.next = A.Lunge;
  }

  // ------------------------------------------------------------------ the chase

  /** The snake has had enough of this, for now: a dash along the wall; or (`start`) right away from here. */
  private breaks(start: boolean) {
    const { c } = this, b = c.b, R = this.col.R, h = this.h, r = start ? 2.6 : 1.5; let bs = -1e9, ok = false; const away = Math.atan2(b.y - this.m.b.y, b.x - this.m.b.x);
    for (let k = 0; k < 30; k++) { if (!h.spot(F, b.x, b.y, r, true)) continue; const { x, y } = SPOTS.s, d = Math.hypot(x - b.x, y - b.y); if (d < (start ? 0.9 : 0.6) || h.danger(x, y) < 1.6 || (h.keep && !h.keep(x, y)) || !this.clear(b.x, b.y, x, y)) continue; const s = Math.cos(Math.atan2(y - b.y, x - b.x) - away) * 1.5 + R() * 2.5; if (s > bs) { bs = s; c.x = x; c.y = y; ok = true; } }
    if (start) this.gaveStart = true; if (!ok) { this.do(c, A.Sway, 0.6); return; } this.spree++; this.log += start ? ">" : "~"; b.stab = 0; this.way = [b.x, b.y]; this.to(start ? Ph.Flight : Ph.Chase); this.hold = 0.1 + R() * 0.35; this.m.b.z = 0;
  }
  private crawl(dt: number, v: number) { const b = this.c.b; b.rear = Math.max(0, b.rear - dt * 3); b.stab = 0; b.aim = undefined; const left = this.glide(this.c.x, this.c.y, v, dt), W = this.way, n = W.length; if (Math.hypot(b.x - W[n - 2], b.y - W[n - 1]) > 0.09) W.push(b.x, b.y); return left; }
  private easeUp(dt: number, low = 0.3) { const b = this.m.b; b.bury += (low - b.bury) * Math.min(1, dt * 7); b.dance += (0.15 - b.dance) * Math.min(1, dt * 5); }
  private chase(dt: number) {
    const { c, m } = this, b = m.b, cb = c.b, R = this.col.R, left = this.crawl(dt, 0.5 + 0.1 * c.temper); this.easeUp(dt); b.rear = 0; b.look *= 0.85; const s = cb.spine!, told = this.age - this.began > this.ripe; c.nerve = clamp(c.nerve + dt * 0.25);
    if (this.t > this.hold) { const k = this.t > 1.2 ? 4 : 14; if (this.run(s.px(k), s.py(k), 0.95, dt) < 0.15) { if (told && this.wins === "mongoose") { this.seize(true, "running"); return; } this.log += "'"; if (R() < 0.45) { this.seize(false, ""); return; } this.bay(); return; } } else b.v = 0;
    if (left < 0.06 || this.t > 5) this.bay();
  }
  /** It turns and stands. */
  private bay() { const { c, m } = this, R = this.col.R, b = c.b; this.ax += (b.x - this.ax) * 0.9; this.ay += (b.y - this.ay) * 0.9; b.aim = Math.atan2(m.b.y - b.y, m.b.x - b.x); c.nerve = Math.max(c.nerve, 0.55); this.do(c, A.Tall, 0.5 + R() * 0.6); const o = Math.atan2(m.b.y - b.y, m.b.x - b.x); m.x = Math.cos(o); m.y = Math.sin(o); this.do(m, A.Dodge, 0.3); this.to(Ph.Duel); }

  /** The start it was given. */
  private flight(dt: number) {
    const b = this.m.b, left = this.crawl(dt, 0.46); this.easeUp(dt, 0); b.v = 0; b.z = 0; const cb = this.c.b; b.a += lim(wrap(Math.atan2(cb.y - b.y, cb.x - b.x) - b.a), 5 * dt); if (this.t > 0.5) b.rear += (1 - b.rear) * Math.min(1, dt * 4);
    if (left < 0.06 || this.t > 9) { cb.v = 0; this.moves0 = this.h.moves ?? 0; this.need = this.h.moves === undefined ? 3 + this.col.R() * 5 : 2 + Math.floor(this.col.R() * 5); this.n = 0; this.to(Ph.Wait); }
  }
  /** It sits up, and looks about it, and sees to a paw. There is no hurry. */
  private wait(dt: number) {
    const { c, m, h } = this, b = m.b, cb = c.b, R = this.col.R; b.v = 0; b.rear += (1 - b.rear) * Math.min(1, dt * 4); b.dance *= 0.95; b.bury = 0; b.look = Math.sin(this.age * 0.9) * 0.8 * (1 - b.flick); this.hold -= dt; if (this.hold < 0) { this.pull = R() < 0.55 ? 1 : 0; this.hold = 1 + R() * 2.2; } b.flick += (this.pull - b.flick) * Math.min(1, dt * 6);
    // the snake lies low; or, where that will be the wrong thing for somebody to walk up to, it is up, and ready
    cb.v = 0; const up = this.wins === "cobra" ? clamp((this.t - 0.8) / 1.2) * 0.95 : 0; cb.aim = Math.atan2(b.y - cb.y, b.x - cb.x); cb.rear += (up - cb.rear) * Math.min(1, dt * 3); cb.flick = up ? 0 : Math.max(0, Math.sin(this.age * 5)) * (Math.sin(this.age) > 0.3 ? 1 : 0);
    // (his moves are counted, and that is all; standing still long enough does as well)
    this.n += dt; const gone = h.moves === undefined ? this.n : h.moves - this.moves0 + this.n / 3.5; if (gone >= this.need) { this.waited = this.n; b.flick = 0; this.at = 0; this.log += "w" + Math.round(this.need); this.pull = 0; this.hold = 0; this.to(Ph.Track); }
  }
  /** Along the way it went, nose down. */
  private track(dt: number) {
    const { c, m } = this, b = m.b, cb = c.b, W = this.way, R = this.col.R; b.rear += (0 - b.rear) * Math.min(1, dt * 6); b.bury += (0.45 - b.bury) * Math.min(1, dt * 5); const d = Math.hypot(cb.x - b.x, cb.y - b.y), done = this.at >= W.length;
    this.hold -= dt; if (this.hold > 0) { b.v = 0; b.look = Math.sin(this.age * 9) * 0.35; } else if (d > 0.5 && !done) { b.look = Math.sin(this.age * 7) * 0.2; const left = this.run(W[this.at], W[this.at + 1], 0.42 + 0.15 * m.temper, dt, 9); if (left < 0.08 || left < 0) { this.at += 2; if (R() < 0.12) this.hold = 0.3 + R() * 0.7; } }
    else {
      // there. Another round of it; or none
      this.began = Math.min(this.began, this.age - this.ripe - 1); if (this.pull === 0) this.pull = R() < 0.4 ? 2 : 1;
      if (this.pull === 2 || this.wins === "cobra") { cb.aim = Math.atan2(b.y - cb.y, b.x - cb.x); this.ax = cb.x; this.ay = cb.y; this.do(c, A.Sway, 0.8 + R()); this.do(m, A.Stare, 0.4 + R() * 0.8); this.to(Ph.Duel); return; }
      cb.rear += (0.4 - cb.rear) * Math.min(1, dt * 3); const s = cb.spine!; b.look *= 0.8; b.bury = 0.8; const left = this.run(s.px(5), s.py(5), 1.7, dt, 22); if (left < 0.16 || left < 0 && d < 0.4) this.seize(true, "where it lay"); else if (left < 0) this.at = W.length;
    }
    if (this.t > 16) { cb.aim = undefined; this.do(c, A.Sway, 1); this.do(m, A.Stare, 0.5); this.to(Ph.Duel); }
  }

  // ------------------------------------------------------------------ hold of it

  private seize(last: boolean, how: string) { const R = this.col.R; this.log += last ? "X" : "x"; this.fin = last ? 1 : 0; if (last) this.end = "mongoose: " + how; this.hold = last ? 0.7 + R() * 1.9 : 0.3 + R() * 0.9; this.n = R() * 9; this.pull = R() < 0.5 ? 1 : -1; this.to(Ph.Grip); this.m.b.z = 0; }
  /** The snake's head to the mongoose's mouth, all its length after it. */
  private lead(dt: number, v = 3) { const b = this.c.b; jaws(this.m.b); if (this.ph < Ph.Through && !(this.ph === Ph.Drag && Math.hypot(this.seam.x - JAW.x, this.seam.y - JAW.y) < 0.4) && !this.free(JAW.x, JAW.y)) { JAW.x = (JAW.x + this.m.b.x) / 2; JAW.y = (JAW.y + this.m.b.y) / 2; if (!this.free(JAW.x, JAW.y)) { JAW.x = this.m.b.x; JAW.y = this.m.b.y; } } const dx = JAW.x - b.x, dy = JAW.y - b.y, l = Math.hypot(dx, dy), st = Math.min(l, v * dt); if (st < 1e-6) return; const X = b.x + (dx / l) * st, Y = b.y + (dy / l) * st; if (this.ph < Ph.Drag && !this.free(X, Y) && this.free(b.x, b.y)) return; b.a = b.base = Math.atan2(dy, dx); b.x = X; b.y = Y; b.spine!.rope(X, Y); }
  private grip(dt: number) {
    const { c, m } = this, b = m.b, cb = c.b, R = this.col.R, k = this.t; b.v = 0; b.rear *= 0.85; b.bury += (0.6 - b.bury) * Math.min(1, dt * 8); b.dance += (0.6 - b.dance) * Math.min(1, dt * 8);
    cb.rear += (0 - cb.rear) * Math.min(1, dt * 12); cb.stab = 0; cb.aim = undefined;
    // braced and hauling back, its head going from side to side; and now and then it is the snake that does the hauling
    const roll = Math.sin(k * 3.1 + this.n) > 0.55 && !(this.fin && k > this.hold * 0.7), fight = this.fin ? 1 - clamp((k - this.hold) / 0.5) : 1; b.look = Math.sin(k * 17 + this.n) * 0.75 * fight; b.a += Math.sin(k * 5 + this.n) * 1.6 * dt * fight + (roll ? this.pull * 5 * dt : 0); const v = 0.13 * dt * fight * (roll ? -0.4 : 1); this.slide(-Math.cos(b.a) * v, -Math.sin(b.a) * v * (this.h.strip ? 0.3 : 1), dt || 0.01); b.v = 0; b.ph += dt * 7 * fight; b.z = roll ? 0.03 : 0;
    this.lead(dt, k < 0.12 ? 3 : 1.6);
    // its length whips about, while it has any whip in it
    const s = cb.spine!; if (fight > 0.05) for (let i = 8; i < s.n; i++) { const j = ((s.head - i + s.cap * 4) % s.cap) * 2, u = (i - 8) / s.n, w = Math.cos(k * 11 + i * 0.35 + this.n) * dt * 0.55 * u * fight, nx = s.py(i - 1) - s.py(i), ny = s.px(i) - s.px(i - 1), l = Math.hypot(nx, ny) || 1, X = s.p[j] + (nx / l) * w, Y = s.p[j + 1] + (ny / l) * w * (this.h.strip ? 0.3 : 1); if (this.free(X, Y)) { s.p[j] = X; s.p[j + 1] = Y; } }
    if (!this.fin) { if (k > this.hold) { // and lost it
        m.nerve = clamp(m.nerve - 0.08); c.nerve = clamp(c.nerve - 0.22); const o = b.a + Math.PI; m.x = Math.cos(o); m.y = Math.sin(o); this.do(m, R() < 0.5 ? A.Tumble : A.Dodge, 0.38); this.to(Ph.Duel); cb.base = Math.atan2(cb.y - b.y, cb.x - b.x); cb.aim = Math.atan2(b.y - cb.y, b.x - cb.x); if (this.spree < 2 && R() < 0.35) { this.breaks(false); return; } if (this.aside(cb.x, cb.y, cb.aim)) this.do(c, A.Shift, 0.9); else this.do(c, A.Recoil, 0.4); } return; }
    cb.limp = clamp((k - this.hold) / 0.6); if (k > this.hold + 0.9) { this.hold = 0.6 + R() * 1.8; this.pull = R() < 0.4 ? 1 : R() < 0.5 ? 2 : 0; this.n = 0; this.stuck = 0; b.z = 0; this.to(Ph.Kill); }
  }
  /** It lets go, and looks at it, and round about; or sits up and sees to a paw first. */
  private after(dt: number) {
    const { m } = this, b = m.b, k = clamp(this.t / 0.3); b.v = 0; b.dance *= 0.94; b.bury *= 0.9; if (this.pull === 1) { b.rear += ((this.t < this.hold - 0.2 ? 1 : 0) - b.rear) * Math.min(1, dt * 6); b.look = Math.sin(this.age * 1.6) * 0.8; b.flick = this.t > 0.5 && this.t < this.hold - 0.3 ? clamp(b.flick + dt * 5) : 0; } else if (this.pull === 2) { b.look = Math.sin(this.t * 6) * 0.3 * k; b.bury = 0.5 * k; } else b.look = Math.sin(this.t * 2.4) * 1.1;
    if (this.t > this.hold) { b.flick = 0; if (!this.find(b.x, b.y, NaN, NaN, 2, 0.25) && ++this.stuck < 40) return; if (this.stuck >= 40) { this.carryOff(); return; } this.stuck = 0; this.tugs = 0; this.to(Ph.Drag); }
  }
  /** No gap it can get to with that (somebody has been moving the furniture): it leaves the snake, and goes; so does the snake, in time. */
  private carryOff() { const b = this.c.b; this.end += ", left it"; this.owned.delete(b); this.col.eco.lay(b, 3); if (this.guest) this.drop(b); else this.col.eco.lost(b); this.plain(b); this.leave(this.m.b, WALK); this.to(Ph.Off); }

  // ------------------------------------------------------------------ away with it

  private get haste() { const a = this.h.alarm ?? 0; return a > 0.45 && this.h.danger(this.m.b.x, this.m.b.y) < 3.5 ? 1.9 : 1; }
  private drag(dt: number) {
    const { m } = this, b = m.b, g = this.seam, R = this.col.R; b.rear *= 0.9; b.dance *= 0.95; b.bury += (0.25 - b.bury) * Math.min(1, dt * 4); b.look += (0.25 * this.sideOf - b.look) * Math.min(1, dt * 4);
    // a few steps, and a rest, and a better hold
    this.hold -= dt; if (this.hold < 0) { this.pull = this.pull > 0 ? 0 : 1; this.hold = this.pull ? 0.5 + R() * 1.5 : 0.12 + R() * 0.45; if (!this.pull) this.tugs++; }
    const fx = g.x - Math.cos(g.a) * 0.19, fy = g.y - Math.sin(g.a) * 0.19, d = Math.hypot(fx - b.x, fy - b.y); if (this.pull || this.haste > 1) { const left = this.run(fx, fy, (0.2 + 0.07 * Math.sin(this.age * 9)) * this.haste, dt, 5); this.stuck = left < 0 ? this.stuck + dt : Math.max(0, this.stuck - dt); } else b.v = 0; this.lead(dt, 0.6);
    if (d < 0.05) { this.enterGap(b); this.stuck = 0; this.hold = 0; this.pull = 0; this.to(Ph.Through); return; }
    if (this.stuck > 1.2 || this.t > 22) { this.stuck = 0; if (++this.n > 4 || !this.find(b.x, b.y, NaN, NaN, 2, 0.2)) { this.carryOff(); return; } this.t = 0; }
  }
  private get sideOf() { return this.c.b.seed % 2 < 1 ? 1 : -1; }
  private enterGap(b: Bug) { const g = SPOTS.s, q = this.seam; g.x = q.x; g.y = q.y; g.t = q.a + Math.PI / 2; g.n = q.a; g.k = 0; this.col.setHome(b); this.col.aimHome(b, FLEE); if (b.gap) { b.gap.st = GS.In; b.gap.m = 0; b.gap.h = b.a; } }
  /** It goes in easily. What it has with it does not. */
  private through(dt: number) {
    const { c, m } = this, b = m.b, cb = c.b, q = this.seam, R = this.col.R, ux = Math.cos(q.a), uy = Math.sin(q.a), dep = (x: Bug) => (x.x - q.x) * ux + (x.y - q.y) * uy, deepM = b.sz * 0.86, deepC = cb.sz * 1.08;
    for (const x of [b, cb]) if (x.gap) { x.gap.m = Math.min(1, x.gap.m + dt * 4); x.gap.tm += dt; }
    const dm = dep(b), dc = dep(cb); if (!cb.gap && dc > -0.05) { this.enterGap(cb); this.col.eco.grit(q.x, q.y, 3, this.col.tech, q.a + Math.PI); }
    // a pull, and it comes so far; a rest; now and then it slips back a little
    this.hold -= dt; if (this.hold < 0) { this.pull = this.pull === 1 ? (R() < 0.18 && dc > 0.1 ? -1 : 0) : 1; this.hold = this.pull === 1 ? 0.14 + R() * 0.3 : this.pull ? 0.12 : 0.15 + R() * 0.65; if (this.pull === 1) { this.tugs++; if (R() < 0.5) this.col.eco.grit(q.x, q.y, 1, this.col.tech, q.a + Math.PI); } }
    const v = (this.pull === 1 ? 0.62 : this.pull ? -0.16 : 0) * this.haste, st = v * dt, lat = (x: Bug) => -(x.x - q.x) * uy + (x.y - q.y) * ux, ease = Math.min(1, dt * 6);
    if (dm < deepM) { b.a += lim(wrap(q.a - b.a), 6 * dt); b.look *= 0.9; const e = lat(b) * ease, s = Math.max(0, st) * (dc > -0.02 ? 1 : 0.8); b.ph += dt * (this.pull === 1 ? 16 : 0); this.col.stepTo(b, b.x + ux * s + uy * e, b.y + uy * s - ux * e, s); b.v = this.pull === 1 ? 0.2 : 0; b.alpha = 1; } else if (b.alpha) { b.alpha = 0; if (b.gap) b.gap.st = GS.Hid; }
    if (dm > deepM - 0.02 || dc < dm + 0.09) { const e = lat(cb) * ease, a = q.a + Math.sin(this.age * 13) * 0.06; if (st) { cb.a = cb.base = a; cb.x += ux * st + uy * e; cb.y += uy * st - ux * e; cb.spine!.rope(cb.x, cb.y); } }
    if (dc > deepC || this.t > 25) { this.col.eco.grit(q.x + ux * 0.006, q.y + uy * 0.006, 2, this.col.tech, q.a); this.drop(b); this.plain(cb); if (this.guest) this.drop(cb); else { this.owned.delete(cb); this.col.eco.lost(cb); } this.finish("dragged"); }
  }

  // ------------------------------------------------------------------ the other way

  /** That one went home. */
  private bitten(how: string) {
    const { m, h } = this, b = m.b, R = this.col.R; this.log += "Z"; this.end = "cobra: " + how; b.z = 0; this.pull = R() < 0.5 ? 1 : -1; this.hold = 0.5 + R() * 1.8; this.lie = { x: b.x, y: b.y }; this.to(Ph.Fall); this.fin = 0; this.n = 0;
    // it gets as far as somewhere out of the way: by the wall, where nothing is and nobody goes
    let bs = -1e9; for (let k = 0; k < 40; k++) { if (!h.spot(F, b.x, b.y, 0.9, true)) continue; const { x, y } = SPOTS.s; if ((h.keep && !h.keep(x, y)) || !this.clear(b.x, b.y, x, y)) continue; const w = this.col.crackAt(h, F, x, y) && !isNaN(SPOTS.s.n) ? Math.hypot(SPOTS.s.x - x, SPOTS.s.y - y) : 1.4, s = -Math.abs(w - 0.42) * 1.6 - Math.hypot(x - b.x, y - b.y) * 0.5 + R() * 0.3; if (s > bs) { bs = s; this.lie.x = x; this.lie.y = y; } }
  }
  private fall(dt: number) {
    const { c, m } = this, b = m.b, cb = c.b, R = this.col.R, t = this.t; b.dance *= 0.96; b.rear += (0 - b.rear) * Math.min(1, dt * 5); b.flick = 0;
    // the snake looks at it, a while; comes down; and has things to do
    if (this.owned.has(cb)) { cb.stab = Math.max(0, (cb.stab ?? 0) - dt * 2.5); cb.v = 0; if (t < 1.4 + this.hold) { cb.aim = Math.atan2(b.y - cb.y, b.x - cb.x); cb.rear += (0.9 - cb.rear) * Math.min(1, dt * 4); } else { cb.rear = Math.max(0, cb.rear - dt * 1.1); cb.flick = Math.max(0, Math.sin(this.age * 8)); if (cb.rear < 0.05) this.leave(cb, WALK); } }
    if (this.fin === 0) {
      // it hops back, as if it were nothing. A few steps, not very straight
      const d = Math.hypot(this.lie.x - b.x, this.lie.y - b.y); if (t < 0.3) { b.look *= 0.8; this.slide(Math.cos(b.a) * -0.7 * dt, Math.sin(b.a) * -0.7 * dt * (this.h.strip ? 0.3 : 1), dt); } else if (t < 0.3 + this.hold * 0.4) { b.v = 0; b.look = Math.sin(t * 3) * 0.3; }
      else { const go = Math.sin(t * 4) > -0.5 ? 0.17 : 0.03; this.n += dt; b.bury += (0.8 - b.bury) * Math.min(1, dt); b.look = Math.sin(t * 5) * 0.4; if (d < 0.07 || this.n > 6 || this.run(this.lie.x + Math.sin(t * 5) * 0.05, this.lie.y, go, dt, 3) < 0) { this.fin = 1; this.t = Math.max(t, 1.5); this.n = 0; b.v = 0; } }
      return;
    }
    if (this.fin === 1) { this.n += dt; b.v = 0; b.look *= 0.95; b.bury = Math.min(1.2, b.bury + dt); b.off = clamp((this.n - 0.5) / 0.35) ** 2; if (this.n > 1) { b.off = 1; this.fin = 2; this.owned.delete(b); this.col.eco.lay(b, 2); this.drop(b); if (!this.owned.has(cb)) this.to(Ph.Off); } return; }
    if (!this.owned.has(cb)) this.to(Ph.Off); void R;
  }
}
/** life.ts's SPOT, handed over at start. */
export const SPOTS: { s: { x: number; y: number; t: number; n: number; k: number } } = { s: { x: 0, y: 0, t: NaN, n: NaN, k: 0 } };

// ------------------------------------------------------------------ how seldom

/** Hours played between one and the next: anything from the first to the second; and never in the first minutes of a run. */
export const BETWEEN: [number, number] = [1.1, 2.7], SETTLED = 10 * 60;
const KEY = "vyse.duel";
export interface Clock { get(): string | null; set(v: string): void; run(): number; play(): number; slot(): number; R?(): number }
/** Once in a run at most, and that seldom. What is left of the wait is kept in localStorage, under a key of its own. */
export class Seldom {
  private left = NaN; private p0 = NaN; private s0 = -1; private kept = 0; spent = false;
  constructor(readonly w: Clock) {}
  private again() { return (BETWEEN[0] + (this.w.R ?? Math.random)() * (BETWEEN[1] - BETWEEN[0])) * 3600; }
  private write() { this.kept = 0; try { this.w.set(JSON.stringify({ at: Date.now(), left: Math.round(this.left) })); } catch { /* not kept: this run remembers */ } }
  /** Counts the play since last asked. */
  count() {
    if (isNaN(this.left)) { try { const r = JSON.parse(this.w.get() ?? "null"); if (r && isFinite(r.left)) this.left = Math.min(Math.max(0, +r.left), BETWEEN[1] * 3600); } catch { /* as if never */ } if (isNaN(this.left)) { this.left = this.again(); this.write(); } }
    const p = this.w.play(), s = this.w.slot(), d = p - this.p0; if (s === this.s0 && d > 0) { this.left = Math.max(0, this.left - d); if ((this.kept += d) > 20) this.write(); } this.p0 = p; this.s0 = s;
  }
  due() { return !this.spent && this.left <= 0 && this.w.run() >= SETTLED; }
  came() { this.spent = true; this.left = this.again(); this.write(); }
}
export const seldom = new Seldom({ get: () => localStorage.getItem(KEY), set: (v) => localStorage.setItem(KEY, v), run: clock, play: () => save.time ?? 0, slot: () => save.slot ?? 0 });
/** As high as they live: above this the place is no longer one for anybody's desert. */
export const HEIGHT = 0.8;
/** What ?drama= asks for, if it is this (dev builds): mongoose, mongoose-loses, mongoose-start, mongoose-start-loses. */
export function asked(what: string | null): Terms | null { return what?.startsWith("mongoose") ? { wins: what.endsWith("-loses") ? "cobra" : "mongoose", start: what.includes("-start") } : null; }
