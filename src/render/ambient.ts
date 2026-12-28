// The world's little life: purely to look at. It never changes the State.
import { hexX, hexY, stepX, stepY } from "../core/hex";
import { Ent, Event, FLOOR, State, WALL, has, tileAt } from "../core/sim";
import { Q } from "../core/words";
import { save } from "../save";
import { CatPose, LizardPose, drawCat, drawCrumb, drawDragonfly, drawFish, drawGnat, drawLizard, drawMoth, drawMouse } from "./creatures";
import { isDevBuild } from "../devmode";
import { RoomLife } from "./critters/roomlife";
import type { Look } from "./sprites";
import { sign } from "./stone";
import { rng } from "./theme";

type C = CanvasRenderingContext2D;
/** Centre of hex (x, y): ox + (hexX(x, y) + 0.5) * T, oy + (hexY(y) + 0.577) * T. */
export interface Geo { T: number; ox: number; oy: number }

/** What a piece has been through lately, for its poses. */
interface Mood { moved: number; bump: number; push: number; will: number; woke: number; formed: number; speaks: boolean; dir: number; spin: number; glare: number }
type P = [number, number];
interface Grain { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; r: number; col: string }
interface Print { x: number; y: number; a: number; at: number; side: number; drag: boolean }
/** pose: what it is about while it is not running: "" nothing, "push" its push-up display, "lick" wiping an eye with its
 *  tongue, "bask" flat out in the warm, "freeze" stock still because he is close, "snap" the tongue out after a moth. */
interface Lizard { at: P; to: P; cell: P; next: P; a: number; wait: number; run: boolean; speed: number; pose: string; poseAt: number; poseLen: number; look: number; prey: Moth | null }
type MouseMode = "in" | "out" | "sniff" | "flee" | "groom" | "freeze" | "crumb" | "nibble";
interface Mouse { row: P[]; at: number; to: number; home: number; mode: MouseMode; wait: number; face: number; trip: number; calm: number }
/** fall: when the torch caught it (-1 if it has not); gy where it comes down; gone: away until then (eaten); rest: settled on a wall. */
interface Moth { x: number; y: number; vx: number; vy: number; ph: number; src: number; swap: number; sit: number; fall: number; gy: number; spin: number; gone: number; rest: P | null; restT: number }
interface Fish { p: P; a: number; cell: number; to: number; ph: number; size: number; rise: number; flee: number; fa: number }
/** The little flies that find a man who stands still. */
interface Gnat { x: number; y: number; vx: number; vy: number; ph: number; leave: boolean }
interface WallCat { x: number; y: number; s: number; fix: number; feintAt: number; yawnAt: number; nextYawn: number; slowAt: number; nextSlow: number; flickAt: number }
interface Glyph { x: number; y: number; at: number; k: number }
/** A crack in the roof over the room that lets water through, drop by drop, always onto the same spot (x, y), every
 *  per seconds or so. */
interface Leak { x: number; y: number; per: number; next: number }
/** A drop on its way down (it lands at at + FALL), and a wet mark where drops have been landing on dry stone. */
interface Drop { x: number; y: number; at: number }
interface Wet { x: number; y: number; w: number }
/** Off the top of the view: where flying things go when there is nothing left for them here, and come back from. */
const AWAY = -6;
const FALL = 0.34;

const TAU = Math.PI * 2, STEP = 0.1, DIRS = [0, 1, 2, 3, 4, 5], PRINT_LIFE = 11;
const fall = (now: number, at: number, len: number) => Math.max(0, 1 - Math.max(0, now - at) / len);
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const near = (a: number, b: number, k: number) => a + (b - a) * clamp(k);
/** Places are in units of T from the room's origin; this is a hex's centre. */
const mid = (x: number, y: number): P => [hexX(x, y) + 0.5, hexY(y) + 0.57735];
const gap = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const any = <A>(l: A[]) => l[Math.floor(Math.random() * l.length)];
/** 0 -> 1 -> 0 over len seconds from at; 0 outside. */
const hump = (now: number, at: number, len: number) => { const u = (now - at) / len; return u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI); };

export class Ambient {
  /** 0..1 while the pyramid settles, every minute or so: for a low sound, or the smallest shake of the view. */
  rumble = 0;
  private moods = new Map<number, Mood>();
  private water = new Set<number>();
  // the tenants
  private lizard: Lizard | null = null;
  private mouse: Mouse | null = null;
  private cat: WallCat | null = null;
  private fly: { p: P; to: P; wait: number; a: number; perch: boolean; landing: boolean; perchEnd: number; nextPerch: number; gone: number } | null = null;
  private crumb = -1;
  private gnats: Gnat[] = [];
  private gnatCool = 0; private gnatSince = -1;
  private sparks: { x: number; y: number; at: number }[] = [];
  private moths: Moth[] = [];
  /** Everything else that crawls: snakes, beetles, ants, scorpions, and higher up the ship's own small life. */
  private life: RoomLife;
  private fish: Fish[] = [];
  // dust, marks and rings
  private grains: Grain[] = [];
  private prints: Print[] = [];
  private rings: { x: number; y: number; at: number }[] = [];
  private glyphs: Glyph[] = [];
  // what they know of the room
  private walls: P[] = [];
  private pool: number[] = [];
  private lights: P[] = [];
  private full = new Set<number>();
  private him: P | null = null;
  /** His torch flame, while he is I. */
  private torch: P | null = null;
  private eats = false;
  /** Seconds he has stood without being asked anything: moves and key presses both start it again. */
  private idle = 0;
  private movedAt = -100;
  private now = 0;
  // ---- VYSE's idle business: what he is doing, when the next thing comes, and what he did last (never twice running)
  private act: { k: string; at: number; len: number; fired: boolean } | null = null;
  private nextAct = 5;
  private lastAct = "";
  private dozed = false; private sneezed = false;
  /** 1 hot near him, -1 cold, 0 neither. */
  private heat = 0;
  /** Which way the nearest crystal or tablet is, on screen: -1, 1, or 0 for none near. */
  private peer = 0;
  private forced = "";
  private devCalm = false;
  private singedAt = -100;
  private scare = -100;
  private quake = 40;
  private leaks: Leak[] = [];
  private drops: Drop[] = [];
  private wets: Wet[] = [];
  /** The room's width in hexes, for knowing when something has flown out of it. */
  private W = 10;

  constructor(s: State, readonly seed: number, readonly alien: number) {
    this.moodsOf(s, -100, 1); this.settle(s); this.life = new RoomLife(s, seed, alien, save.motes);
    // dev only, and only when asked for in the address (?amb): a handle for screenshots of the rarer moments
    if (isDevBuild() && typeof location !== "undefined" && new URLSearchParams(location.search).has("amb")) (window as unknown as { __amb: Ambient }).__amb = this;
  }

  // ------------------------------------------------------------ the poses of the pieces

  private moodsOf(s: State, now: number, ease: number) {
    this.water.clear();
    for (const e of s.ents) if (!e.dead && (e.kind === "water" || e.kind === "floe")) this.water.add(e.y * s.w + e.x);
    const live = new Set<number>(); for (const q of s.sentences) if (q.formed) live.add(q.src);
    for (const e of s.ents) {
      const I = has(e, Q.I);
      let m = this.moods.get(e.id);
      if (!m) this.moods.set(e.id, (m = { moved: now, bump: -100, push: -100, will: I ? 1 : 0, woke: -100, formed: -100, speaks: live.has(e.id), dir: e.dir, spin: 0, glare: 0 }));
      if (I && m.will < 0.15) m.woke = now;
      m.will += Math.sign((I ? 1 : 0) - m.will) * Math.min(Math.abs((I ? 1 : 0) - m.will), ease);
      if (live.has(e.id) && !m.speaks) m.formed = now;
      m.speaks = live.has(e.id);
      if (e.dir !== m.dir) { let d = (m.dir - e.dir + 6) % 6; if (d > 3) d -= 6; m.spin += d; m.dir = e.dir; }
      m.spin *= Math.max(0, 1 - ease * 2.2);
      if (e.kind === "vyse") {
        // a beam of plain or white light running at him makes him shade his eyes
        const lit = s.segs.some((g) => g.x === e.x && g.y === e.y && (g.half === "plain" || g.half === "fire" || g.color === "white"));
        m.glare += ((lit ? 1 : 0) - m.glare) * Math.min(1, ease * 0.8);
      }
    }
  }

  /** The poses of one piece just now. Merge it into the Look given to drawEnt; set t, alpha, lit, blank, open, moving and held yourself. */
  look(s: State, e: Ent, now: number): Partial<Look> {
    const m = this.moods.get(e.id); if (!m) return {};
    const since = now - m.moved, out: Partial<Look> = { still: since, will: m.will, bump: fall(now, m.bump, 0.42), wake: fall(now, m.woke, 0.7), land: since > 0.12 ? fall(now, m.moved + 0.12, 0.3) : 0 };
    out.push = Math.min(1, fall(now, m.push + 0.16, 0.3) * 1.6);
    if (e.kind === "vyse") {
      out.glare = m.glare;
      if (this.him && has(e, Q.I)) { const a = this.act; out.idle = a ? a.k : ""; out.idleU = a ? now - a.at : 0; out.idleLen = a ? a.len : 0; out.peer = this.peer; }
    }
    if (e.kind === "crystal" || e.kind === "eye") { out.speaks = m.speaks; out.formed = fall(now, m.formed, 0.8); }
    if (Math.abs(m.spin) > 0.003) out.spin = m.spin;
    if (e.kind === "statue" || e.kind === "rock" || e.kind === "wood" || e.kind === "ice") {
      const v = s.ents.find((o) => !o.dead && o.kind === "vyse" && o !== e);
      if (v) { const dx = hexX(v.x, v.y) - hexX(e.x, e.y), dy = hexY(v.y) - hexY(e.y), l = Math.hypot(dx, dy) || 1; out.gaze = [dx / l, dy / l]; }
    }
    if (e.kind === "water") { let b = 0; for (const d of DIRS) { const x = stepX(e.x, e.y, d), y = stepY(e.y, d); if (x < 0 || x >= s.w || !this.water.has(y * s.w + x)) b |= 1 << d; } out.shore = b; }
    return out;
  }

  // ------------------------------------------------------------ who lives here

  /** The same room always has the same tenants. */
  private settle(s: State) {
    const R = rng((this.seed ^ 0x5bd1e995) >>> 0 || 1), wall = (x: number, y: number) => tileAt(s, x, y) === WALL, taken = new Set(s.ents.map((e) => e.y * s.w + e.x));
    const pick = <A>(l: A[]) => l[Math.floor(R() * l.length)];
    this.quake = 25 + R() * 40; this.W = s.w;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (wall(x, y)) this.walls.push([x, y]);
    // the cat has always got there first: in one room in three, on a wall at the side, never under a painting
    const seats = this.walls.filter(([x, y]) => (y > 0 || x < s.w * 0.25 || x > s.w * 0.75) && y < s.h - 1 && x > 0 && x < s.w - 1 && [1, 2].some((d) => tileAt(s, stepX(x, y, d), stepY(y, d)) === FLOOR));
    if (seats.length && this.seed % 3 === 0 && !s.ents.some((e) => e.kind === "cat")) { const [x, y] = pick(seats), m = mid(x, y); this.cat = { x: m[0], y: m[1] - 0.05, s: m[0] > s.w / 2 ? -1 : 1, fix: 0, feintAt: -100, yawnAt: -100, nextYawn: 20 + R() * 40, slowAt: -100, nextSlow: 0, flickAt: -100 }; }
    if (this.walls.length) { const c = pick(this.walls); this.lizard = { at: mid(c[0], c[1]), to: mid(c[0], c[1]), cell: c, next: c, a: R() * 6, wait: 1 + R() * 4, run: false, speed: 2.3, pose: "", poseAt: -100, poseLen: 0, look: 0, prey: null }; }
    // the mouse needs a run of clear floor along the foot of a wall
    const runs: P[][] = [];
    for (let y = 1; y < s.h; y++) {
      let run: P[] = [];
      for (let x = 0; x <= s.w; x++) {
        if (tileAt(s, x, y) === FLOOR && !taken.has(y * s.w + x) && wall(stepX(x, y, 4), y - 1) && wall(stepX(x, y, 5), y - 1)) run.push([x, y]);
        else { if (run.length > 2) runs.push(run); run = []; }
      }
    }
    if (runs.length) { const row = pick(runs), h = R() < 0.5 ? 0 : row.length - 1; this.mouse = { row, at: h, to: h, home: h, mode: "in", wait: 4 + R() * 8, face: h ? -1 : 1, trip: 0, calm: 0 }; }
    for (let k = 0; k < 3; k++) this.moths.push({ x: s.w * R(), y: s.h * 0.8 * R(), vx: 0, vy: 0, ph: R() * 9, src: k, swap: 2 + R() * 8, sit: 0, fall: -1, gy: 0, spin: 0, gone: 0, rest: null, restT: 0 });
    this.notice(s);
    const n = this.pool.length < 5 ? 0 : Math.min(4, 1 + Math.floor(this.pool.length / 9));
    for (let k = 0; k < n; k++) { const c = pick(this.pool); this.fish.push({ p: this.of(s, c), a: R() * 6, cell: c, to: c, ph: R() * 9, size: 0.75 + R() * 0.5, rise: -100, flee: -100, fa: 0 }); }
    if (n && this.alien < 0.5) { const c = this.of(s, pick(this.pool)); this.fly = { p: c, to: c, wait: 2, a: 0, perch: false, landing: false, perchEnd: 0, nextPerch: 0, gone: 0 }; }
    // where there is standing water there is a wet roof: one leak, or two, each over its own spot, each with its own beat
    if (this.pool.length) for (let k = 0, m = R() < 0.4 ? 2 : 1; k < m; k++) { const c = this.of(s, pick(this.pool)); this.leaks.push({ x: c[0] + (R() - 0.5) * 0.4, y: c[1] + (R() - 0.5) * 0.3, per: 3 + R() * 5, next: 1 + R() * 4 }); }
  }
  private of(s: State, cell: number): P { return mid(cell % s.w, Math.floor(cell / s.w)); }

  /** What the small things need to know about the room just now. */
  private notice(s: State) {
    this.pool.length = this.lights.length = 0; this.eats = false; this.full.clear(); this.him = this.torch = null;
    for (const e of s.ents) {
      if (e.dead) continue;
      const m = mid(e.x, e.y);
      if (e.kind === "water") { this.pool.push(e.y * s.w + e.x); if (has(e, Q.DEVOURS) && !this.devCalm) this.eats = true; } else this.full.add(e.y * s.w + e.x);
      if (e.kind === "vyse" && has(e, Q.I)) { this.him = m; this.torch = [m[0] + (e.dir >= 2 && e.dir <= 4 ? -0.27 : 0.27), m[1] - 0.25]; this.lights.push(this.torch); }
      else if (has(e, Q.GLOW) || (e.kind === "brazier" && e.burning) || e.kind === "torch" || e.kind === "barque") this.lights.push([m[0], m[1] - 0.2]);
    }
    // what is round him: heat, cold, and something written to peer at
    this.heat = this.alien > 0.62 && this.alien < 0.78 ? -1 : this.alien > 0.8 && this.alien < 0.9 ? 1 : 0; this.peer = 0;
    const h = this.him; if (!h) return;
    let best = 2.3;
    for (const e of s.ents) {
      if (e.dead || e.kind === "vyse") continue;
      const m = mid(e.x, e.y), d = gap(m, h); if (d > 2.3 || d < 0.1) continue;
      if (has(e, Q.HOT) || (e.kind === "brazier" && e.burning) || e.kind === "coal" || e.kind === "steam") this.heat = 1;
      else if (has(e, Q.COLD) || e.kind === "ice" || e.kind === "floe") this.heat = this.heat > 0 ? this.heat : -1;
      if ((e.kind === "crystal" || e.kind === "tablet" || e.kind === "eye") && d < best) { best = d; this.peer = Math.abs(m[0] - h[0]) < 0.2 ? 1 : Math.sign(m[0] - h[0]); }
    }
  }

  // ------------------------------------------------------------ dust

  private grain(x: number, y: number, o: Partial<Grain>) { if (save.motes && this.grains.length < 160) this.grains.push({ x, y, vx: 0, vy: 0, g: 0, life: 0, max: 0.8, r: 0.012, col: "", ...o }); }
  /** Dust let go from overhead: it falls a little way, and is gone where it lands. */
  private trickle(x: number, y: number, n: number, drop: number) {
    const col = this.alien > 0.55 ? "rgba(150,176,196,.7)" : "rgba(232,206,152,.85)";
    for (let k = 0; k < n; k++) this.grain(x + (Math.random() - 0.5) * 0.12, y - drop, { g: 3.4, life: -k * 0.05 - Math.random() * 0.1, max: Math.sqrt((2 * drop) / 3.4), r: 0.007 + Math.random() * 0.012, col });
  }

  // ------------------------------------------------------------ time

  update(s: State, now: number, dt: number): void {
    dt = Math.min(STEP, dt); this.now = now; this.moodsOf(s, now, dt * 4); this.notice(s);
    this.idle = this.him ? this.idle + dt : 0;
    // now and then the whole weight above shifts a little
    this.quake -= dt;
    if (this.quake < 0) { this.quake = 55 + Math.random() * 60; this.rumble = 1; this.scare = now; this.life.quake = now; }
    if (this.rumble > 0) {
      if (Math.random() < dt * 14 && this.walls.length) { const [x, y] = any(this.walls), m = mid(x, y); this.trickle(m[0] + (Math.random() - 0.5) * 0.7, m[1] + 0.8, 5, 0.42); }
      this.rumble = Math.max(0, this.rumble - dt / 2.2);
    }
    for (const g of this.grains) { g.life += dt; if (g.life > 0) { g.vy += g.g * dt; g.x += g.vx * dt; g.y += g.vy * dt; } }
    if (this.grains.length) this.grains = this.grains.filter((g) => g.life < g.max);
    if (this.prints.length && now - this.prints[0].at > PRINT_LIFE) this.prints.shift();
    if (this.sparks.length && now - this.sparks[0].at > 0.5) this.sparks.shift();
    const alarm = now - this.scare < 0.5;
    this.runIdle(now); this.runGnats(now, dt);
    this.runLizard(s, now, dt, alarm); this.runMouse(s, now, dt, alarm); this.runCat(now, dt); this.runMoths(s, now, dt, alarm); this.runWater(s, now, dt);
    this.life.update(s, now, dt);
    // higher up, words lift off the walls
    if (this.alien > 0.3 && save.motes && this.walls.length && this.glyphs.length < 3 + this.alien * 5 && Math.random() < dt * (0.2 + this.alien * 0.8)) { const [x, y] = any(this.walls), m = mid(x, y); this.glyphs.push({ x: m[0] + Math.random() * 0.5 - 0.25, y: m[1], at: now, k: Math.floor(Math.random() * 10) }); }
    if (this.glyphs.length && now - this.glyphs[0].at > 5) this.glyphs.shift();
  }

  /** Any key or press: he drops whatever he was about at once, and the clock on his idling starts again. */
  poke(now: number): void { this.idle = 0; this.act = null; this.nextAct = 4 + Math.random() * 3; void now; }

  /** One of the rare things he does (src/ui/eggs.ts decides when, eggs.ts draws it): it takes the place of his idling. */
  play(k: string, len: number, now: number) { this.act = { k, at: now, len, fired: true }; }
  /** How many seconds into it he is, or -1 when he is not at it. */
  playing(k: string, now: number) { return this.act?.k === k ? now - this.act.at : -1; }

  private geo: Geo = { T: 1, ox: 0, oy: 0 };
  /** Dev only (?amb): where on the canvas one of them is, for a close screenshot. */
  devWhere(who: string): { x: number; y: number; T: number } | null {
    const { T, ox, oy } = this.geo, at = (p: P | null) => (p ? { x: ox + p[0] * T, y: oy + p[1] * T, T } : null);
    if (who === "hat") return at(this.him ? this.hatAt() : null);
    if (who === "vyse") return at(this.him ? [this.him[0], this.him[1] - 0.25] : null);
    if (who === "lizard") return at(this.lizard?.at ?? null);
    if (who === "mouse") return at(this.mouse ? this.mouseAt(this.mouse) : null);
    if (who === "cat") return at(this.cat ? [this.cat.x, this.cat.y] : null);
    if (who === "fish") return at(this.fish[0]?.p ?? null);
    if (who === "fly") return at(this.fly?.p ?? null);
    if (who === "moth") return at(this.moths[0] ? [this.moths[0].x, this.moths[0].y] : null);
    return null;
  }

  /** Dev only (?amb, from scratch scripts): start one idle act or tenant moment now. */
  devForce(what: string): void {
    const now = this.now, L = this.lizard, M = this.mouse, q = this.cat, f = this.fly;
    if (what === "prey" && L && this.moths[1]) { const m = this.moths[1]; m.rest = [L.at[0] + 0.45, L.at[1] + 0.05]; m.restT = 40; m.x = m.rest[0]; m.y = m.rest[1]; L.wait = 0; L.pose = ""; this.forced = "stay"; }
    if (what === "calm") { this.devCalm = true; return; }
    if (what === "stay") { this.forced = "stay"; return; }
    if (["shift", "look", "watch", "hat", "whisker", "peer", "torch", "brow", "shiver", "swat", "yawn", "sneeze", "doze"].includes(what)) { this.forced = what; this.act = null; this.nextAct = this.idle; return; }
    if (L && ["push", "lick", "bask", "freeze"].includes(what)) { L.run = false; L.pose = what; L.poseAt = now; L.poseLen = what === "bask" ? 12 : what === "push" ? 2.2 : what === "lick" ? 0.9 : 4; }
    if (M && ["groom", "nibble", "freeze", "sniff"].includes(what)) { M.mode = what as MouseMode; M.wait = 30; M.at = Math.min(M.row.length - 1, Math.max(0, M.home + (M.home ? -1.4 : 1.4))); if (what === "nibble") this.crumb = M.at; }
    if (what === "crumb" && M) { this.crumb = Math.min(M.row.length - 1, Math.max(0, M.home + (M.home ? -2 : 2))); M.mode = "out"; M.to = M.at; M.wait = 0; }
    if (q) { if (what === "yawn-cat") q.yawnAt = now; if (what === "slow") q.slowAt = now; if (what === "feint") { q.fix = 1; q.feintAt = now; } if (what === "flick") q.flickAt = now; }
    if (what === "perch" && f && this.him) { f.perch = true; f.landing = false; f.perchEnd = now + 600; f.p = this.hatAt(); }
    if (what === "rise" && this.fish.length && f) { const q = this.fish[0]; f.p = [q.p[0], q.p[1] - 0.2]; f.to = f.p; f.wait = 9; q.rise = now - 7.5; }
    if (what === "singe" && this.torch) { const m = this.moths[0]; m.gone = 0; m.rest = null; m.x = this.torch[0]; m.y = this.torch[1] - 0.05; this.singe(m, now); }
    if (what === "gnats" && this.him) { this.gnatCool = 0; for (let k = 0; k < 4; k++) this.gnats.push({ x: this.him[0] + Math.random() * 0.3, y: this.him[1] - 0.4, vx: 0, vy: 0, ph: Math.random() * 9, leave: false }); }
  }

  // ------------------------------------------------------------ VYSE, idling

  /** A little at a time: weight shifts and glances first; then the watch, the hat, the moustache, the torch held up; much
   *  later a yawn, a sneeze, and once, for someone who has been thinking a long time, he nods off on his feet. */
  private runIdle(now: number) {
    if (!this.him) { this.act = null; return; }
    const a = this.act;
    if (a) {
      const u = now - a.at;
      // the moment it happens, the world hears it
      if (!a.fired && ((a.k === "swat" && u > 0.25) || (a.k === "sneeze" && u > 1.02))) { a.fired = true; this.startle(now, a.k === "sneeze"); }
      if (u > a.len) { this.lastAct = a.k; this.act = null; const I = this.idle; this.nextAct = I + (this.forced ? 0.6 : I < 20 ? 6 + Math.random() * 4 : I < 60 ? 7 + Math.random() * 5 : 9 + Math.random() * 7); }
      return;
    }
    if (this.idle < this.nextAct) return;
    const I = this.idle, c: [string, number, number][] = [], add = (k: string, w: number, len: number) => { if (k !== this.lastAct) c.push([k, w, len]); };
    if (this.forced && this.forced !== "stay") { const L: Record<string, number> = { swat: 1.9, sneeze: 2.4, doze: 6.4, torch: 3.4, watch: 3.2, peer: 3.2 }; this.act = { k: this.forced, at: now, len: L[this.forced] ?? 3, fired: false }; return; }
    if (this.forced === "stay") return;
    add("shift", 3, 2.8); add("look", 2.5, 3.1);
    if (I > 12) { add("watch", 2, 3.2); add("hat", 1.6, 3.1); add("whisker", 1.3, 2.8); add("torch", 1.4, 3.4); if (this.peer) add("peer", 2.2, 3.2); }
    if (I > 8 && this.heat > 0) add("brow", 3, 3.1);
    if (I > 8 && this.heat < 0) add("shiver", 3, 2.8);
    if (I > 40) add("yawn", 1, 2.8);
    if (this.gnatSince >= 0 && now - this.gnatSince > 3) add("swat", 12, 1.9);
    if (I > 75 && !this.sneezed) add("sneeze", 1.5, 2.4);
    if (I > 110 && !this.dozed) add("doze", 3, 6.4);
    let r = Math.random() * c.reduce((t, x) => t + x[1], 0), pick = c[0];
    for (const x of c) { r -= x[1]; if (r <= 0) { pick = x; break; } }
    if (pick[0] === "sneeze") this.sneezed = true; if (pick[0] === "doze") this.dozed = true;
    this.act = { k: pick[0], at: now, len: pick[2], fired: false };
  }

  /** He flails at the flies, or sneezes: what is near him scatters, and the flies keep off a while. */
  private startle(now: number, loud: boolean) {
    const h = this.him; if (!h) return;
    for (const g of this.gnats) if (!g.leave) { const a = Math.random() * TAU; g.leave = true; g.vx = Math.cos(a) * 3.5; g.vy = Math.sin(a) * 2 - 1.5; }
    this.gnatCool = now + 25 + Math.random() * 25; this.gnatSince = -1;
    const m = this.moths[0]; if (m.sit > 0) { m.sit = 0; m.vy = -3; m.vx = (Math.random() - 0.5) * 4; }
    const f = this.fly; if (f && (f.perch || f.landing)) this.unperch(f, now);
    if (this.cat) this.cat.flickAt = now;
    (this.life as RoomLife & { startle?: (x: number, y: number, now: number) => void }).startle?.(h[0], h[1] - 0.1, now);
    if (loud) {
      // a sneeze is heard all round the room, and blows a little dust off his coat
      this.scare = now;
      for (let k = 0; k < 9; k++) this.grain(h[0] + 0.2 + Math.random() * 0.15, h[1] - 0.3 + Math.random() * 0.1, { vx: 0.6 + Math.random() * 0.8, vy: -0.3 + Math.random() * 0.6, g: 0.4, max: 0.9, r: 0.008 + Math.random() * 0.01, col: "rgba(236,222,190,.7)" });
    }
  }

  /** The flies come to him one by one once he has stood a while (only low down, where flies are), circle his head, and
   *  go when he swats at them or walks off. */
  private runGnats(now: number, dt: number) {
    const h = this.him, ok = !!h && this.alien < 0.45 && save.motes && !save.noBugs;
    const live = this.gnats.filter((g) => !g.leave).length, want = ok && now > this.gnatCool && this.idle > 14 ? Math.min(4, 1 + Math.floor((this.idle - 14) / 9)) : 0;
    if (h && live < want && Math.random() < dt * 0.4) { const a = Math.random() * TAU; this.gnats.push({ x: h[0] + Math.cos(a) * 2.6, y: h[1] - 0.6 + Math.sin(a) * 1.4, vx: 0, vy: 0, ph: Math.random() * 9, leave: false }); }
    let close = 0;
    for (const g of this.gnats) {
      if (g.leave || !h) { g.vx *= 1 - dt * 0.3; g.vy -= dt * 0.9; g.x += (g.vx + Math.sin(now * 9 + g.ph) * 0.4) * dt; g.y += g.vy * dt; continue; }
      const w = 2.6 + (g.ph % 1.3), tx = h[0] + Math.cos(now * w + g.ph) * 0.17 + Math.sin(now * 6.1 + g.ph) * 0.05, ty = h[1] - 0.38 + Math.sin(now * w * 1.37 + g.ph) * 0.1 + Math.cos(now * 8.3 + g.ph) * 0.03;
      g.vx += ((tx - g.x) * 9 - g.vx * 3.5 + (Math.random() - 0.5) * 6) * dt; g.vy += ((ty - g.y) * 9 - g.vy * 3.5 + (Math.random() - 0.5) * 6) * dt;
      g.x += g.vx * dt; g.y += g.vy * dt;
      if (Math.hypot(g.x - h[0], g.y - h[1] + 0.38) < 0.4) close++;
    }
    if (close >= 3) { if (this.gnatSince < 0) this.gnatSince = now; } else this.gnatSince = -1;
    // they go on flying till they are out of the room, rather than winking out where they are
    if (!h) for (const g of this.gnats) if (!g.leave) { g.leave = true; g.vx = (Math.random() - 0.5) * 3; g.vy = -1.2 - Math.random(); }
    if (this.gnats.length) this.gnats = this.gnats.filter((g) => !g.leave || (g.y > AWAY && g.x > -4 && g.x < this.W + 4));
  }

  // ------------------------------------------------------------ the tenants

  /** It runs along the wall-tops; between runs it does a push-up at whoever is about, wipes an eye with its tongue, or
   *  lies flat out to bask. It bolts when he walks close, goes stock still when he stops close, and will stalk a moth
   *  that settles near it. */
  private runLizard(s: State, now: number, dt: number, alarm: boolean) {
    const L = this.lizard; if (!L) return;
    const h = this.him, nd = h ? gap(L.at, [h[0], h[1] - 0.5]) / (0.62 + 0.85 * this.life.alarm) : 99, walking = now - this.movedAt < 0.7, cat = this.cat;
    const toward = (p: P) => { let d = Math.atan2(p[1] - L.at[1], p[0] - L.at[0]) - L.a; d = ((d + Math.PI * 5) % TAU) - Math.PI; return Math.max(-0.7, Math.min(0.7, d)); };
    const go = (cell: P, to: P, v: number) => { L.next = cell; L.to = to; L.a = Math.atan2(to[1] - L.at[1], to[0] - L.at[0]); L.run = true; L.speed = v; L.pose = ""; L.look = 0; };
    const walls = (c: P) => DIRS.map((d): P => [stepX(c[0], c[1], d), stepY(c[1], d)]).filter(([x, y]) => tileAt(s, x, y) === WALL && !(cat && gap(mid(x, y), [cat.x, cat.y]) < 0.8));
    if (L.run) {
      const d = gap(L.at, L.to), v = dt * L.speed;
      if (d < v) {
        L.at = L.to; L.run = false; L.cell = L.next; L.wait = Math.random() < 0.45 ? 0.2 : 2 + Math.random() * 7;
        // got there: if it was after a moth, the tongue goes out
        const m = L.prey; if (m && m.rest && gap(m.rest, L.at) < 0.3) { L.pose = "snap"; L.poseAt = now; L.poseLen = 0.4; L.a = Math.atan2(m.rest[1] - L.at[1], m.rest[0] - L.at[0]); }
        else L.prey = null;
      } else L.at = [near(L.at[0], L.to[0], v / d), near(L.at[1], L.to[1], v / d)];
      return;
    }
    // he walks close: it bolts, the way that takes it furthest from him
    if (h && nd < 1.5 && walking && L.pose !== "snap") {
      const o = walls(L.cell); if (o.length) { const c = o.reduce((b, q) => (gap(mid(q[0], q[1]), h) > gap(mid(b[0], b[1]), h) ? q : b)); const m = mid(c[0], c[1]); go(c, [m[0], m[1] - 0.12], 4.2); L.wait = 3; return; }
    }
    if (L.pose === "snap") { const m = L.prey; if (m && now - L.poseAt > 0.2 && m.rest) { m.rest = null; m.gone = now + 40 + Math.random() * 40; } if (now - L.poseAt > L.poseLen) { L.pose = ""; L.prey = null; L.wait = 2; } return; }
    // he has stopped close: it does not move a muscle, only turns its head to keep him in its eye
    if (h && nd < 2 && this.idle < 7 && L.pose !== "push") { if (L.pose !== "freeze") { L.pose = "freeze"; L.poseAt = now; L.poseLen = 99; } L.look = toward([h[0], h[1] - 0.5]); return; }
    if (L.pose === "freeze" && (!h || nd >= 2 || this.idle >= 7)) { L.pose = ""; L.wait = 1 + Math.random() * 2; L.look = 0; }
    if (L.pose && now - L.poseAt > L.poseLen) { L.pose = ""; L.wait = 1 + Math.random() * 4; }
    if (L.pose === "push" && h && nd < 3) L.look = toward([h[0], h[1] - 0.5]) * 0.6;
    if (L.pose === "bask" && alarm) L.pose = "";
    if (L.pose) return;
    L.look = Math.sin(now * 0.37 + this.seed) > 0.8 ? Math.sin(now * 0.5) * 0.4 : L.look * 0.95;
    L.wait -= dt * (alarm ? 12 : 1);
    if (L.wait > 0) return;
    // a moth sat on the wall near it: it creeps up, slowly
    const prey = this.moths.find((m) => m.rest && gap(m.rest, L.at) < 1.4 && m.gone < now);
    if (prey && prey.rest) { const r = prey.rest, d = gap(r, L.at) || 1, k = Math.max(0, d - 0.19) / d; L.prey = prey; go(L.cell, [L.at[0] + (r[0] - L.at[0]) * k, L.at[1] + (r[1] - L.at[1]) * k], 0.6); return; }
    const r = Math.random(), show = h && nd < 3.2 && this.idle > 6 ? 0.28 : 0.14;
    if (r < show) { L.pose = "push"; L.poseAt = now; L.poseLen = 1.6 + Math.random() * 0.8; return; }
    if (r < show + 0.16) { L.pose = "lick"; L.poseAt = now; L.poseLen = 0.9; return; }
    if (r < show + 0.3 && !alarm) { L.pose = "bask"; L.poseAt = now; L.poseLen = 7 + Math.random() * 9; return; }
    const o = walls(L.cell);
    if (!o.length) { L.wait = 9; return; }
    const c = any(o), m = mid(c[0], c[1]); go(c, [m[0] + (Math.random() - 0.5) * 0.4, m[1] - 0.12 + (Math.random() - 0.5) * 0.22], 2.3);
  }
  private lizardPose(now: number): LizardPose {
    const L = this.lizard!, u = clamp((now - L.poseAt) / (L.poseLen || 1));
    return {
      push: L.pose === "push" ? Math.abs(Math.sin(u * Math.PI * 3)) * Math.min(1, (1 - u) * 6) : 0,
      lick: L.pose === "lick" ? u : 0,
      bask: L.pose === "bask" ? Math.min(1, (now - L.poseAt) / 0.8, (L.poseLen - (now - L.poseAt)) / 0.8) : 0,
      snap: L.pose === "snap" ? u : 0,
      look: L.look,
    };
  }

  private mouseAt(m: Mouse): P { const [x, y] = m.row[0], c = mid(x, y); return [c[0] + m.at, c[1] - 0.2]; }
  /** It keeps to the foot of its wall: stops to sniff, sits up to wash, darts for a crumb and eats it in its hands. It
   *  runs home when he walks near and freezes flat when he stops near; and if he stands long enough it stops minding
   *  him and comes closer than it ever would. The cat on the wall, when it makes its move, sends it home in a flash. */
  private runMouse(s: State, now: number, dt: number, alarm: boolean) {
    const M = this.mouse; if (!M) return;
    const cell = (i: number) => { const q = M.row[Math.max(0, Math.min(M.row.length - 1, Math.round(i)))]; return this.full.has(q[1] * s.w + q[0]); }, stroll = () => Math.floor(Math.random() * M.row.length);
    const p = this.mouseAt(M), far = this.him ? gap(p, this.him) : 99, walking = now - this.movedAt < 0.6;
    // (it can tell from his step what sort of a hurry he is in)
    const fear = (2.4 - 1.3 * clamp((this.idle - 40) / 100)) * (0.62 + 0.95 * this.life.alarm), outside = M.mode !== "in" && M.mode !== "flee";
    if (outside && (alarm || cell(M.at) || (far < fear && walking) || far < fear * 0.5)) { M.mode = "flee"; M.to = M.home; }
    else if ((M.mode === "out" || M.mode === "sniff" || M.mode === "groom") && far < fear && now > M.calm) { M.mode = "freeze"; M.wait = 1.4 + Math.random() * 2.4; M.calm = now + 10; }
    M.wait -= dt;
    if (this.life.coax && M.mode === "in") M.wait = Math.min(M.wait, 0.5);
    // the cobra, if one lives here, has it in mind (hunt.ts)
    const Q = (this.life.mouse ??= { x: 0, y: 0, out: false, still: false, wary: false, held: false, bolt: () => { if (M.mode !== "in") { M.mode = "flee"; M.to = M.home; } }, taken: () => { M.mode = "in"; M.at = M.to = M.home; M.wait = 100 + Math.random() * 140; } });
    Q.x = p[0]; Q.y = p[1]; Q.out = outside; Q.still = M.mode !== "out" && M.mode !== "crumb"; Q.wary = M.mode === "freeze";
    if (this.crumb < 0 && M.mode === "in" && Math.random() < dt / 70) this.crumb = Math.max(0.5, Math.min(M.row.length - 1.5, Math.random() * (M.row.length - 1)));
    if (M.mode === "in") { if (M.wait < 0) { if (far < 3.4 - 1.6 * clamp((this.idle - 40) / 100)) M.wait = 3; else { M.mode = "out"; M.trip = 2 + Math.floor(Math.random() * 3); M.to = stroll(); } } return; }
    if (this.crumb >= 0 && (M.mode === "out" || M.mode === "sniff") && !cell(this.crumb)) { M.mode = "crumb"; M.to = this.crumb; }
    if (M.mode === "sniff" || M.mode === "groom" || M.mode === "freeze") { if (M.wait < 0) { if (M.mode === "sniff" && Math.random() < 0.3) { M.mode = "groom"; M.wait = 1.4 + Math.random() * 1.4; return; } M.mode = "out"; M.to = Q.held ? Math.max(0, Math.min(M.row.length - 1, M.at + (Math.random() - 0.5) * 0.7)) : --M.trip <= 0 ? M.home : stroll(); } return; }
    if (M.mode === "nibble") { if (M.wait < 0) { this.crumb = -1; M.mode = "out"; M.trip = 0; M.to = Q.held ? M.at : M.home; } return; }
    const d = M.to - M.at, v = dt * (M.mode === "flee" ? 5.2 : M.mode === "crumb" ? 3.6 : now < M.calm - 4 ? 0.8 : 1.7);
    if (Math.abs(d) > 0.02) M.face = Math.sign(d);
    if (M.mode === "out" && Math.abs(d) > v && cell(M.at + Math.sign(d) * 0.6)) { M.to = M.at; }
    if (Math.abs(M.to - M.at) >= v) { M.at += Math.sign(d) * v; return; }
    M.at = M.to;
    if (M.mode === "crumb") { M.mode = "nibble"; M.wait = 2.2 + Math.random() * 1.6; return; }
    if (M.at === M.home && (M.mode === "flee" || (M.trip <= 0 && !Q.held))) { M.wait = (M.mode === "flee" ? 12 : 7) + Math.random() * 12; M.mode = "in"; } else { M.mode = "sniff"; M.wait = 0.7 + Math.random() * 1.8; }
  }

  /** The wall cat: it fixes on the mouse when the mouse is near, and now and then makes its move (the mouse is gone
   *  before it is half done); yawns when nothing is happening; gives him the slow blink when he has stood long enough. */
  private runCat(now: number, dt: number) {
    const q = this.cat; if (!q) return;
    const M = this.mouse, mp = M && M.mode !== "in" ? this.mouseAt(M) : null, md = mp ? gap(mp, [q.x, q.y]) : 99;
    q.fix += ((md < 3 ? 1 : 0) - q.fix) * Math.min(1, dt * 2);
    if (q.fix > 0.8 && md < 2.4 && now - q.feintAt > 16 && Math.random() < dt * 0.3) q.feintAt = now;
    if (M && now - q.feintAt > 0.9 && now - q.feintAt < 1.1 && M.mode !== "in" && M.mode !== "flee") { M.mode = "flee"; M.to = M.home; }
    if (now > q.nextYawn) { if (q.fix < 0.2 && now - this.scare > 3) q.yawnAt = now; q.nextYawn = now + 40 + Math.random() * 50; }
    if (!mp && this.him && this.idle > 30 && now > q.nextSlow) { q.slowAt = now; q.nextSlow = now + 20 + Math.random() * 25; }
  }
  private catPose(now: number): CatPose {
    const q = this.cat!, sl = now - q.slowAt;
    return { fix: q.fix, yawn: hump(now, q.yawnAt, 1.9), slow: sl > 0 && sl < 2.4 ? Math.min(1, Math.sin((sl / 2.4) * Math.PI) * 1.7) : 0, feint: hump(now, q.feintAt, 1.8), flick: now - q.flickAt < 0.6 ? (now - q.flickAt) / 0.6 : 0 };
  }

  private hatAt(): P { const h = this.him!; if (this.act?.k === "tea") { const u = this.now - this.act.at; return [h[0] + 0.01, h[1] - 0.5 + 0.075 * clamp((u - 0.3) / 0.65) * (1 - clamp((u - this.act.len + 1) / 0.6))]; } return [h[0] + 0.01, h[1] - 0.5]; }
  private unperch(f: NonNullable<Ambient["fly"]>, now: number) { f.perch = f.landing = false; f.wait = 0; f.nextPerch = now + 50 + Math.random() * 40; }
  /** Too near the flame: a flash, and it comes down spinning. */
  private singe(m: Moth, now: number) { this.singedAt = now; m.fall = now; m.gy = (this.him ? this.him[1] : m.y) + 0.15 + Math.random() * 0.3; m.vx = (Math.random() - 0.5) * 0.8; m.vy = -0.5; m.sit = 0; this.sparks.push({ x: m.x, y: m.y, at: now }); }

  /** Moths go to the light; one will find his hat if he stands long enough. Too near his flame, one gets singed and
   *  tumbles to the floor, and lies a while before it flies again (unless it came down in the water). Now and then one
   *  settles on a wall to rest, which is what the lizard has been waiting for. */
  private runMoths(s: State, now: number, dt: number, alarm: boolean) {
    const f = this.fly, hatTaken = !!f && (f.perch || f.landing);
    this.moths.forEach((m, i) => {
      if (m.gone > now) return;
      // a new one comes in from out of the dark above, not out of nowhere
      if (m.gone) { m.gone = 0; m.x = Math.random() * s.w; m.y = AWAY; m.vx = m.vy = 0; }
      // no light for it here (his torch out, the lamps dark, or too few lights for so many moths): it flutters off up
      // out of the room, and comes back when there is a light again
      if (!this.lights.length || i > this.lights.length) {
        m.rest = null; m.sit = 0; m.fall = -1;
        if (m.y <= AWAY) return;
        m.vx += ((Math.sin(now * 2.1 + m.ph) * 0.8) - m.vx * 2) * dt; m.vy += (-1.6 - m.vy * 1.5) * dt;
        m.x += (m.vx + Math.sin(now * 7.3 + m.ph) * 0.3) * dt; m.y += m.vy * dt;
        return;
      }
      if (m.fall >= 0) {
        if (m.y < m.gy) { m.vy += 2.4 * dt; m.vx *= 1 - dt; m.x += m.vx * dt; m.y = Math.min(m.gy, m.y + m.vy * dt); m.spin += dt * (9 + i * 3); if (m.y >= m.gy) { m.fall = now; const c = this.cellOf(s, m.x, m.y); if (c >= 0 && this.pool.includes(c) && !this.eats) { this.rings.push({ x: m.x, y: m.y, at: now }); const fish = this.fish.reduce<Fish | null>((b, q) => (!b || gap(q.p, [m.x, m.y]) < gap(b.p, [m.x, m.y]) ? q : b), null); if (fish && gap(fish.p, [m.x, m.y]) < 1.2) { fish.rise = now; fish.a = Math.atan2(m.y - fish.p[1], m.x - fish.p[0]); } m.fall = -1; m.gone = now + 50; } } }
        else if (now - m.fall > 3 + i) { m.fall = -1; m.vy = -1.2; }
        return;
      }
      if (m.rest) { m.x = m.rest[0]; m.y = m.rest[1]; m.restT -= dt; if (m.restT < 0 || alarm || (this.him && gap(m.rest, this.him) < 1 && now - this.movedAt < 0.6)) { m.rest = null; m.vy = -1; } return; }
      m.swap -= dt;
      if (m.swap < 0) {
        m.swap = 7 + Math.random() * 9; m.src = Math.floor(Math.random() * 99);
        if (i > 0 && this.walls.length && Math.random() < 0.12) { const L = this.lizard, c = L && Math.random() < 0.6 ? L.cell : any(this.walls), q = mid(c[0], c[1]); m.rest = [q[0] + (Math.random() - 0.5) * 0.5, q[1] - 0.15 + (Math.random() - 0.5) * 0.2]; m.restT = 8 + Math.random() * 8; m.x = m.rest[0]; m.y = m.rest[1]; return; }
      }
      const l = this.lights[m.src % this.lights.length], hat = i === 0 && this.him && !hatTaken && this.idle > 30 && this.idle < 100 ? this.him : null, w = 1.9 + i * 0.37, r = 0.26 + 0.14 * Math.sin(now * 0.9 + m.ph);
      const tx = hat ? hat[0] : l[0] + Math.cos(now * w + m.ph) * r + Math.sin(now * 7.3 + m.ph) * 0.05, ty = hat ? hat[1] - 0.56 : l[1] - 0.05 + Math.sin(now * w * 1.3 + m.ph) * r * 0.6 + Math.cos(now * 9.1 + m.ph) * 0.04;
      m.vx += ((tx - m.x) * 14 - m.vx * 5) * dt; m.vy += ((ty - m.y) * 14 - m.vy * 5) * dt;
      if (alarm) { m.vx += (Math.random() - 0.5) * dt * 60; m.vy -= Math.random() * dt * 30; }
      m.x += m.vx * dt; m.y += m.vy * dt; m.sit = hat && Math.hypot(tx - m.x, ty - m.y) < 0.03 ? Math.min(1, m.sit + dt * 2) : 0;
      // his own flame: a moth that dives too close is singed, once in a long while
      const t = this.torch; if (t && !hat && l === t && Math.hypot(m.x - t[0], m.y - t[1] + 0.05) < 0.1 && now - this.singedAt > 70 && Math.random() < dt * 0.02) this.singe(m, now);
    });
  }
  private cellOf(s: State, x: number, y: number): number { const r = Math.max(0, Math.min(s.h - 1, Math.round((y - 0.57735) / hexY(1)))), cx = Math.round(x - 0.5 - (hexX(0, r))); return cx < 0 || cx >= s.w ? -1 : r * s.w + cx; }

  private runWater(s: State, now: number, dt: number) {
    const wet = new Set(this.pool), him = this.him, fl = this.fly;
    for (const f of this.fish) {
      if (!wet.has(f.to)) { if (!wet.size) break; if (!wet.has(f.cell)) { f.cell = any(this.pool); f.p = this.of(s, f.cell); } f.to = f.cell; }
      const fleeing = now - f.flee < 1.2;
      const d = this.of(s, f.to), l = gap(f.p, d), v = dt * (fleeing ? 2.4 : him && gap(f.p, him) < 1.5 ? 1.5 : 0.34) * (0.75 + 0.35 * Math.sin(now * 0.8 + f.ph)), want = fleeing ? f.fa : Math.atan2(d[1] - f.p[1], d[0] - f.p[0]);
      if (l < 0.14) { const x = f.to % s.w, y = Math.floor(f.to / s.w), o = DIRS.map((k) => stepY(y, k) * s.w + stepX(x, y, k)).filter((c) => wet.has(c) && c !== f.cell), back = f.cell; f.cell = f.to; f.to = o.length ? any(o) : back; }
      let da = ((want - f.a + Math.PI * 5) % TAU) - Math.PI; da = Math.max(-dt * (fleeing ? 9 : 2.8), Math.min(dt * (fleeing ? 9 : 2.8), da)); f.a += da;
      f.p = [f.p[0] + Math.cos(f.a) * v, f.p[1] + Math.sin(f.a) * v];
      if (l > 0.55) f.p = [near(f.p[0], d[0], dt * 0.6), near(f.p[1], d[1], dt * 0.6)];
      // a fish comes up under the dragonfly when it skims low: mostly too late
      if (!this.eats && fl && !fl.perch && !fl.landing && fl.gone < now && now - f.rise > 7 && gap(f.p, [fl.p[0], fl.p[1] + 0.2]) < 0.3 && Math.random() < dt * 1.5) {
        f.rise = now; this.rings.push({ x: fl.p[0], y: fl.p[1] + 0.2, at: now });
        if (Math.random() < 0.15) fl.gone = now + 90; else { const c = this.of(s, any(this.pool)); fl.to = [c[0] + Math.random() * 0.5 - 0.25, c[1] - 0.2]; fl.wait = 1.5; }
      }
    }
    const f = this.fly;
    // no open water left (frozen, boiled away): nothing for it here, and it goes up and away out of the room
    if (!this.pool.length) {
      if (f && f.gone < now && f.p[1] > AWAY) { if (f.perch || f.landing) this.unperch(f, now); f.to = [f.p[0] + 1.5, AWAY - 1]; f.p = [near(f.p[0], f.to[0], dt * 0.8), f.p[1] - dt * 2.2]; f.a = Math.atan2(f.to[1] - f.p[1], f.to[0] - f.p[0]); }
      this.runLeaks(s, now, dt); return;
    }
    if (f && f.gone < now) {
      if (f.gone || f.p[1] <= AWAY) { f.gone = 0; const c = this.of(s, any(this.pool)); if (f.p[1] > AWAY) f.p = [c[0], AWAY]; f.to = [c[0], c[1] - 0.2]; f.wait = 1; }
      if (f.perch) { if (!him || now > f.perchEnd) this.unperch(f, now); else { f.p = this.hatAt(); f.a = -0.25; } }
      else {
        if (f.landing && him) f.to = this.hatAt();
        f.wait -= dt; f.p = [near(f.p[0], f.to[0], dt * (f.landing ? 3 : 5)), near(f.p[1], f.to[1], dt * (f.landing ? 3 : 5))]; if (gap(f.p, f.to) > 0.1) f.a = Math.atan2(f.to[1] - f.p[1], f.to[0] - f.p[0]);
        if (f.landing && gap(f.p, f.to) < 0.03) { f.landing = false; f.perch = true; f.perchEnd = now + 8 + Math.random() * 14; }
        else if (!f.landing && f.wait < 0) {
          // once he has stood a good while, it may take his hat for a reed
          if (him && this.idle > 20 && now > f.nextPerch && Math.random() < 0.3 && !this.gnats.some((g) => !g.leave)) { f.landing = true; f.to = this.hatAt(); }
          else { const c = this.of(s, any(this.pool)); f.to = [c[0] + Math.random() * 0.5 - 0.25, c[1] - 0.2]; f.wait = 0.8 + Math.random() * 4; }
        }
      }
    }
    this.runLeaks(s, now, dt);
  }

  /** The leaks keep their beat whatever the room does: where a drop lands on open water it rings and throws up a little
   *  crown; on ice or anything standing it just splashes; on dry stone it leaves a dark wet mark that slowly dries. */
  private runLeaks(s: State, now: number, dt: number) {
    for (const k of this.leaks) if (now > k.next) { k.next = now + k.per * (0.85 + Math.random() * 0.3); this.drops.push({ x: k.x, y: k.y, at: now }); }
    while (this.drops.length && now - this.drops[0].at > FALL) {
      const d = this.drops.shift()!, c = this.cellOf(s, d.x, d.y), open = c >= 0 && this.pool.includes(c), up = open ? 1.1 : 0.7;
      if (open) this.rings.push({ x: d.x, y: d.y, at: now });
      else if (c >= 0 && !this.full.has(c)) { const w = this.wets.find((q) => gap([q.x, q.y], [d.x, d.y]) < 0.1); if (w) w.w = Math.min(1, w.w + 0.35); else this.wets.push({ x: d.x, y: d.y, w: 0.45 }); }
      // the crown: two or three beads thrown up and falling back
      for (let j = 0; j < 3; j++) { const a = (j / 3) * TAU + Math.random(); this.grain(d.x + Math.cos(a) * 0.02, d.y, { vx: Math.cos(a) * 0.35, vy: -up - Math.random() * 0.3, g: 6, max: 0.3, r: 0.008, col: "rgba(225,246,255,.85)" }); }
    }
    for (const w of this.wets) w.w -= dt * 0.07;
    if (this.wets.length && this.wets[0].w <= 0) this.wets = this.wets.filter((w) => w.w > 0);
    if (this.rings.length && now - this.rings[0].at > 2) this.rings.shift();
  }

  onEvents(s: State, ev: Event[], now: number): void {
    this.life.onEvents(s, ev, now);
    const pushed = ev.some((e) => e.t === "move" && e.pushed);
    for (const e of ev) {
      if (e.t !== "move" && e.t !== "bump") continue;
      const m = this.moods.get(e.id), who = s.ents.find((o) => o.id === e.id);
      if (m) { if (e.t === "move") { m.moved = now; if (who?.word === "TURN") m.spin -= 1; else if (who?.word === "UNTURN") m.spin += 1; if (pushed && !e.pushed) m.push = now; } else m.bump = now; }
      if (!who) continue;
      if (who.kind === "vyse") {
        this.idle = 0; this.act = null; this.nextAct = 4 + Math.random() * 3;
        if (e.t === "move") {
          // he walks off: most of the flies give him up, the dragonfly leaves his hat, the cat's tail says what it thinks
          this.movedAt = now;
          for (const g of this.gnats) if (!g.leave && Math.random() < 0.6) { g.leave = true; g.vx = (Math.random() - 0.5) * 2; g.vy = -1; }
          const f = this.fly; if (f && (f.perch || f.landing)) this.unperch(f, now);
          const q = this.cat, b = mid(e.tx, e.ty); if (q && gap([q.x, q.y], b) < 2.4) q.flickAt = now;
        }
      }
      // something shoved into the water's edge, or across it: the fish nearby dart off
      if (e.t === "move" && e.pushed) { const b = mid(e.tx, e.ty); for (const f of this.fish) if (gap(f.p, b) < 2) { f.flee = now; f.fa = Math.atan2(f.p[1] - b[1], f.p[0] - b[0]); } }
      if (e.t === "bump") {
        // what he walks into lets go of a little dust
        if (who.kind === "vyse") { const c = mid(who.x, who.y), a = (e.dir * Math.PI) / 3; this.trickle(c[0] + Math.cos(a) * 0.45, c[1] + Math.sin(a) * 0.3 + 0.2, 7, 0.75); this.scare = now; }
        continue;
      }
      // sand keeps a footprint for a while, and the mark of whatever is dragged across it
      const heavy = who.kind === "rock" || who.kind === "wood" || who.kind === "ice" || who.kind === "tablet" || who.kind === "statue", a = mid(e.fx, e.fy), b = mid(e.tx, e.ty);
      if (e.warp || this.alien > 0.5 || (who.kind !== "vyse" && !heavy) || has(who, Q.FLOAT) || gap(a, b) > 1.1) continue;
      const dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
      (heavy ? [0.5] : [0.12, 0.45, 0.78]).forEach((k, i) => this.prints.push({ x: near(a[0], b[0], k), y: near(a[1], b[1], k) + (heavy ? 0.2 : 0.33), a: dir, at: now, side: i % 2 ? 1 : -1, drag: heavy }));
      if (this.prints.length > 90) this.prints.splice(0, this.prints.length - 90);
    }
  }

  // ------------------------------------------------------------ drawing

  /** On the floor and the walls, under everything the player can use. */
  drawFloor(c: C, g: Geo, now: number): void {
    this.geo = g;
    const { T, ox, oy } = g, X = (x: number) => ox + x * T, Y = (y: number) => oy + y * T, tech = clamp((this.alien - 0.4) / 0.35);
    c.save(); c.lineCap = c.lineJoin = "round";
    for (const p of this.prints) {
      const k = clamp(1 - (now - p.at) / PRINT_LIFE), f = k * k * (3 - 2 * k) * (1 - this.alien * 1.6); if (f <= 0) continue;
      const cx = Math.cos(p.a), cy = Math.sin(p.a);
      if (p.drag) { c.strokeStyle = `rgba(74,46,14,${0.15 * f})`; c.lineWidth = T * 0.03; c.beginPath(); for (const o of [-0.2, 0.2]) { c.moveTo(X(p.x - cy * o - cx * 0.45), Y(p.y + cx * o * 0.6 - cy * 0.45)); c.lineTo(X(p.x - cy * o + cx * 0.45), Y(p.y + cx * o * 0.6 + cy * 0.45)); } c.stroke(); }
      else { c.fillStyle = `rgba(74,46,14,${0.26 * f})`; c.beginPath(); c.ellipse(X(p.x - cy * 0.05 * p.side), Y(p.y + cx * 0.05 * p.side), T * 0.05, T * 0.024, p.a, 0, TAU); c.fill(); }
    }
    for (const w of this.wets) { c.fillStyle = `rgba(20,12,6,${0.3 * Math.min(1, w.w)})`; c.beginPath(); c.ellipse(X(w.x), Y(w.y), T * (0.05 + 0.04 * w.w), T * (0.03 + 0.022 * w.w), 0, 0, TAU); c.fill(); }
    this.life.drawFloor(c, T, ox, oy, now);
    if (!this.eats && this.pool.length) for (const f of this.fish) drawFish(c, X(f.p[0]), Y(f.p[1]), T * f.size, f.a, now + f.ph, tech, hump(now, f.rise, 0.7));
    for (const r of this.rings) { const u = (now - r.at) / 2; if (u < 0 || u > 1) continue; c.strokeStyle = `rgba(225,246,250,${0.45 * (1 - u)})`; c.lineWidth = Math.max(0.8, T * 0.012); for (const d of [0, 0.3]) if (u > d) { const q = (u - d) * 0.3 * T; c.beginPath(); c.ellipse(X(r.x), Y(r.y), q, q * 0.62, 0, 0, TAU); c.stroke(); } }
    const L = this.lizard; if (L) drawLizard(c, X(L.at[0]), Y(L.at[1]), T, L.a, now, L.run, tech, this.lizardPose(now));
    const M = this.mouse;
    if (M) {
      const h = mid(M.row[M.home][0], M.row[M.home][1]), s = M.home ? 1 : -1;
      c.save(); c.transform(1, s * 0.577, 0, 1, X(h[0] + 0.25 * s), Y(h[1] - 0.42));
      c.fillStyle = "#120b05"; c.beginPath(); c.moveTo(-T * 0.05, 0); c.lineTo(-T * 0.05, -T * 0.05); c.arc(0, -T * 0.05, T * 0.05, Math.PI, TAU); c.lineTo(T * 0.05, 0); c.fill(); c.strokeStyle = "rgba(255,232,190,0.28)"; c.lineWidth = Math.max(0.7, T * 0.01); c.stroke();
      // before it comes out, it looks out
      if (M.mode === "in" && M.wait < 2.4 && Math.sin(now * 2.6) > -0.85) for (const o of [-0.016, 0.016]) { c.fillStyle = tech > 0.5 ? "#7ff5e6" : "#ffe9b0"; c.beginPath(); c.arc(T * o, -T * 0.04, Math.max(0.7, T * 0.009), 0, TAU); c.fill(); }
      c.restore();
      if (this.crumb >= 0 && M.mode !== "nibble") { const [x, y] = M.row[0], q = mid(x, y); drawCrumb(c, X(q[0] + this.crumb), Y(q[1] - 0.2), T); }
      if (M.mode !== "in") { const p = this.mouseAt(M), g = { sniff: 0, out: 1, crumb: 2, flee: 2, groom: 3, freeze: 4, nibble: 5, in: 0 }[M.mode]; drawMouse(c, X(p[0]), Y(p[1]), T, M.face, now, g, tech); }
    }
    if (this.cat) {
      const q = this.cat, m = M && M.mode !== "in" ? this.mouseAt(M) : this.him, to: P = m ? [m[0] - q.x, m[1] - q.y] : [0, 1];
      drawCat(c, X(q.x), Y(q.y), T, q.s, to, now, this.seed % 97, clamp(1 - (now - this.scare) / 1.6), tech, !!this.him && gap([q.x, q.y], this.him) < 1.8, this.catPose(now));
    }
    c.restore();
  }

  /** In the air, over everything: only very small things. */
  drawAir(c: C, g: Geo, now: number): void {
    const { T, ox, oy } = g, X = (x: number) => ox + x * T, Y = (y: number) => oy + y * T, tech = clamp((this.alien - 0.4) / 0.35);
    c.save(); c.lineCap = "round";
    for (const p of this.grains) { if (p.life < 0) continue; c.globalAlpha = 1 - Math.pow(p.life / p.max, 4); c.fillStyle = p.col; c.beginPath(); c.arc(X(p.x), Y(p.y), Math.max(0.7, p.r * T), 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    if (save.motes) this.life.drawAir(c, T, ox, oy, now);
    const fl = this.fly;
    // a drop from the roof, catching the light as it falls
    for (const d of this.drops) { const u = (now - d.at) / FALL; if (u < 0 || u > 1) continue; const y = d.y - 1.15 * (1 - u * u); c.strokeStyle = `rgba(225,246,255,${0.75 * Math.min(1, u * 3)})`; c.lineWidth = Math.max(0.8, T * 0.012); c.beginPath(); c.moveTo(X(d.x), Y(y - 0.03 - u * 0.05)); c.lineTo(X(d.x), Y(y)); c.stroke(); }
    if (fl && fl.gone < now && !save.noBugs && fl.p[1] > AWAY) drawDragonfly(c, X(fl.p[0]), Y(fl.p[1]), T, fl.a, now, !fl.perch && gap(fl.p, fl.to) > 0.1, fl.perch);
    if (save.motes && !save.noBugs) this.moths.forEach((m, i) => { if (m.gone < now && m.y > AWAY) drawMoth(c, X(m.x), Y(m.y), T, now + m.ph, m.fall >= 0 ? m.spin : m.rest ? -1.2 + i : Math.atan2(m.vy, m.vx), m.rest ? 1 : m.sit, tech, m.fall < 0 ? 0 : m.y < m.gy ? 1 : 2); });
    if (save.motes && !save.noBugs) for (const g of this.gnats) drawGnat(c, X(g.x), Y(g.y), T, now + g.ph);
    // the flash where the flame caught a moth
    for (const p of this.sparks) { const u = (now - p.at) / 0.5; if (u < 0 || u > 1) continue; c.fillStyle = `rgba(255,214,120,${0.9 * (1 - u)})`; c.beginPath(); c.arc(X(p.x), Y(p.y), T * (0.012 + u * 0.03), 0, TAU); c.fill(); }
    if (save.motes && this.glyphs.length) {
      c.globalCompositeOperation = "lighter"; c.lineWidth = Math.max(0.8, T * 0.013);
      for (const f of this.glyphs) { const u = (now - f.at) / 5; if (u < 0 || u > 1) continue; c.strokeStyle = `rgba(110,236,220,${0.34 * Math.sin(u * Math.PI) * clamp(this.alien * 1.4)})`; c.beginPath(); sign(c, f.k, X(f.x + Math.sin(u * 5 + f.k) * 0.05), Y(f.y - u * 0.5), T * 0.06); c.stroke(); }
    }
    c.restore();
  }
}
