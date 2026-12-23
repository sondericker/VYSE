// The world's little life: purely to look at. It never changes the State.
import { hexX, hexY, stepX, stepY } from "../core/hex";
import { Ent, Event, FLOOR, State, WALL, has, tileAt } from "../core/sim";
import { Q } from "../core/words";
import { save } from "../save";
import { drawCat, drawDragonfly, drawFish, drawLizard, drawMoth, drawMouse } from "./creatures";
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
interface Lizard { at: P; to: P; cell: P; next: P; a: number; wait: number; run: boolean }
interface Mouse { row: P[]; at: number; to: number; home: number; mode: "in" | "out" | "sniff" | "flee"; wait: number; face: number; trip: number }
interface Moth { x: number; y: number; vx: number; vy: number; ph: number; src: number; swap: number; sit: number }
interface Fish { p: P; a: number; cell: number; to: number; ph: number; size: number }
interface Glyph { x: number; y: number; at: number; k: number }

const TAU = Math.PI * 2, STEP = 0.1, DIRS = [0, 1, 2, 3, 4, 5], PRINT_LIFE = 11;
const fall = (now: number, at: number, len: number) => Math.max(0, 1 - Math.max(0, now - at) / len);
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const near = (a: number, b: number, k: number) => a + (b - a) * clamp(k);
/** Places are in units of T from the room's origin; this is a hex's centre. */
const mid = (x: number, y: number): P => [hexX(x, y) + 0.5, hexY(y) + 0.57735];
const gap = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const any = <A>(l: A[]) => l[Math.floor(Math.random() * l.length)];

export class Ambient {
  /** 0..1 while the pyramid settles, every minute or so: for a low sound, or the smallest shake of the view. */
  rumble = 0;
  private moods = new Map<number, Mood>();
  private water = new Set<number>();
  // the tenants
  private lizard: Lizard | null = null;
  private mouse: Mouse | null = null;
  private cat: { x: number; y: number; s: number } | null = null;
  private fly: { p: P; to: P; wait: number; a: number } | null = null;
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
  private eats = false;
  private idle = 0;
  private scare = -100;
  private quake = 40;
  private drip = 3;

  constructor(s: State, readonly seed: number, readonly alien: number) { this.moodsOf(s, -100, 1); this.settle(s); this.life = new RoomLife(s, seed, alien, save.motes); }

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
    if (e.kind === "vyse") out.glare = m.glare;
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
    this.quake = 25 + R() * 40;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (wall(x, y)) this.walls.push([x, y]);
    // the cat has always got there first: in one room in three, on a wall at the side, never under a painting
    const seats = this.walls.filter(([x, y]) => (y > 0 || x < s.w * 0.25 || x > s.w * 0.75) && y < s.h - 1 && x > 0 && x < s.w - 1 && [1, 2].some((d) => tileAt(s, stepX(x, y, d), stepY(y, d)) === FLOOR));
    if (seats.length && this.seed % 3 === 0) { const [x, y] = pick(seats), m = mid(x, y); this.cat = { x: m[0], y: m[1] - 0.05, s: m[0] > s.w / 2 ? -1 : 1 }; }
    if (this.walls.length) { const c = pick(this.walls); this.lizard = { at: mid(c[0], c[1]), to: mid(c[0], c[1]), cell: c, next: c, a: R() * 6, wait: 1 + R() * 4, run: false }; }
    // the mouse needs a run of clear floor along the foot of a wall
    const runs: P[][] = [];
    for (let y = 1; y < s.h; y++) {
      let run: P[] = [];
      for (let x = 0; x <= s.w; x++) {
        if (tileAt(s, x, y) === FLOOR && !taken.has(y * s.w + x) && wall(stepX(x, y, 4), y - 1) && wall(stepX(x, y, 5), y - 1)) run.push([x, y]);
        else { if (run.length > 2) runs.push(run); run = []; }
      }
    }
    if (runs.length) { const row = pick(runs), h = R() < 0.5 ? 0 : row.length - 1; this.mouse = { row, at: h, to: h, home: h, mode: "in", wait: 4 + R() * 8, face: h ? -1 : 1, trip: 0 }; }
    for (let k = 0; k < 3; k++) this.moths.push({ x: s.w * R(), y: s.h * 0.8 * R(), vx: 0, vy: 0, ph: R() * 9, src: k, swap: 0, sit: 0 });
    this.notice(s);
    const n = this.pool.length < 5 ? 0 : Math.min(4, 1 + Math.floor(this.pool.length / 9));
    for (let k = 0; k < n; k++) { const c = pick(this.pool); this.fish.push({ p: this.of(s, c), a: R() * 6, cell: c, to: c, ph: R() * 9, size: 0.75 + R() * 0.5 }); }
    if (n && this.alien < 0.5) { const c = this.of(s, pick(this.pool)); this.fly = { p: c, to: c, wait: 2, a: 0 }; }
  }
  private of(s: State, cell: number): P { return mid(cell % s.w, Math.floor(cell / s.w)); }

  /** What the small things need to know about the room just now. */
  private notice(s: State) {
    this.pool.length = this.lights.length = 0; this.eats = false; this.full.clear(); this.him = null;
    for (const e of s.ents) {
      if (e.dead) continue;
      const m = mid(e.x, e.y);
      if (e.kind === "water") { this.pool.push(e.y * s.w + e.x); if (has(e, Q.DEVOURS)) this.eats = true; } else this.full.add(e.y * s.w + e.x);
      if (e.kind === "vyse" && has(e, Q.I)) { this.him = m; this.lights.push([m[0] + (e.dir >= 2 && e.dir <= 4 ? -0.27 : 0.27), m[1] - 0.25]); }
      else if (has(e, Q.GLOW) || (e.kind === "brazier" && e.burning) || e.kind === "torch" || e.kind === "barque") this.lights.push([m[0], m[1] - 0.2]);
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
    dt = Math.min(STEP, dt); this.moodsOf(s, now, dt * 4); this.notice(s);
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
    const alarm = now - this.scare < 0.5;
    this.runLizard(s, dt, alarm); this.runMouse(s, dt, alarm); this.runMoths(now, dt, alarm); this.runWater(s, now, dt);
    this.life.update(s, now, dt);
    // higher up, words lift off the walls
    if (this.alien > 0.3 && save.motes && this.walls.length && this.glyphs.length < 3 + this.alien * 5 && Math.random() < dt * (0.2 + this.alien * 0.8)) { const [x, y] = any(this.walls), m = mid(x, y); this.glyphs.push({ x: m[0] + Math.random() * 0.5 - 0.25, y: m[1], at: now, k: Math.floor(Math.random() * 10) }); }
    if (this.glyphs.length && now - this.glyphs[0].at > 5) this.glyphs.shift();
  }

  private runLizard(s: State, dt: number, alarm: boolean) {
    const L = this.lizard; if (!L) return;
    L.wait -= dt * (alarm ? 12 : 1);
    if (L.run) {
      const d = gap(L.at, L.to), v = dt * 2.3;
      if (d < v) { L.at = L.to; L.run = false; L.cell = L.next; L.wait = Math.random() < 0.45 ? 0.2 : 2 + Math.random() * 7; } else L.at = [near(L.at[0], L.to[0], v / d), near(L.at[1], L.to[1], v / d)];
    } else if (L.wait < 0) {
      const cat = this.cat, o = DIRS.map((d): P => [stepX(L.cell[0], L.cell[1], d), stepY(L.cell[1], d)]).filter(([x, y]) => tileAt(s, x, y) === WALL && !(cat && gap(mid(x, y), [cat.x, cat.y]) < 0.8));
      if (!o.length) { L.wait = 9; return; }
      L.next = any(o); const m = mid(L.next[0], L.next[1]); L.to = [m[0] + (Math.random() - 0.5) * 0.4, m[1] - 0.12 + (Math.random() - 0.5) * 0.22]; L.a = Math.atan2(L.to[1] - L.at[1], L.to[0] - L.at[0]); L.run = true;
    }
  }

  private mouseAt(m: Mouse): P { const [x, y] = m.row[0], c = mid(x, y); return [c[0] + m.at, c[1] - 0.2]; }
  /** It keeps to the foot of its wall, stops to sniff, and goes home the moment he comes near. */
  private runMouse(s: State, dt: number, alarm: boolean) {
    const M = this.mouse; if (!M) return;
    const cell = (i: number) => { const q = M.row[Math.max(0, Math.min(M.row.length - 1, Math.round(i)))]; return this.full.has(q[1] * s.w + q[0]); }, stroll = () => Math.floor(Math.random() * M.row.length);
    const p = this.mouseAt(M), far = this.him ? gap(p, this.him) : 99;
    if ((M.mode === "out" || M.mode === "sniff") && (far < 2.4 || alarm || cell(M.at))) { M.mode = "flee"; M.to = M.home; }
    M.wait -= dt;
    if (M.mode === "in") { if (M.wait < 0) { if (far < 3.4) M.wait = 3; else { M.mode = "out"; M.trip = 2 + Math.floor(Math.random() * 3); M.to = stroll(); } } return; }
    if (M.mode === "sniff") { if (M.wait < 0) { M.mode = "out"; M.to = --M.trip <= 0 ? M.home : stroll(); } return; }
    const d = M.to - M.at, v = dt * (M.mode === "flee" ? 5.2 : 1.7);
    if (Math.abs(d) > 0.02) M.face = Math.sign(d);
    if (M.mode === "out" && Math.abs(d) > v && cell(M.at + Math.sign(d) * 0.6)) { M.to = M.at; }
    if (Math.abs(M.to - M.at) >= v) { M.at += Math.sign(d) * v; return; }
    M.at = M.to;
    if (M.at === M.home && (M.mode === "flee" || M.trip <= 0)) { M.wait = (M.mode === "flee" ? 12 : 7) + Math.random() * 12; M.mode = "in"; } else { M.mode = "sniff"; M.wait = 0.7 + Math.random() * 1.8; }
  }

  /** Moths go to the light; and if he stands still for long enough, one of them will find his hat. */
  private runMoths(now: number, dt: number, alarm: boolean) {
    if (!this.lights.length) return;
    this.moths.forEach((m, i) => {
      m.swap -= dt; if (m.swap < 0) { m.swap = 7 + Math.random() * 9; m.src = Math.floor(Math.random() * 99); }
      const l = this.lights[m.src % this.lights.length], hat = i === 0 && this.him && this.idle > 9 && this.idle < 70 ? this.him : null, w = 1.9 + i * 0.37, r = 0.26 + 0.14 * Math.sin(now * 0.9 + m.ph);
      const tx = hat ? hat[0] : l[0] + Math.cos(now * w + m.ph) * r + Math.sin(now * 7.3 + m.ph) * 0.05, ty = hat ? hat[1] - 0.56 : l[1] - 0.05 + Math.sin(now * w * 1.3 + m.ph) * r * 0.6 + Math.cos(now * 9.1 + m.ph) * 0.04;
      m.vx += ((tx - m.x) * 14 - m.vx * 5) * dt; m.vy += ((ty - m.y) * 14 - m.vy * 5) * dt;
      if (alarm) { m.vx += (Math.random() - 0.5) * dt * 60; m.vy -= Math.random() * dt * 30; }
      m.x += m.vx * dt; m.y += m.vy * dt; m.sit = hat && Math.hypot(tx - m.x, ty - m.y) < 0.03 ? Math.min(1, m.sit + dt * 2) : 0;
    });
  }

  private runWater(s: State, now: number, dt: number) {
    const wet = new Set(this.pool), him = this.him;
    for (const f of this.fish) {
      if (!wet.has(f.to)) { if (!wet.size) break; if (!wet.has(f.cell)) { f.cell = any(this.pool); f.p = this.of(s, f.cell); } f.to = f.cell; }
      const d = this.of(s, f.to), l = gap(f.p, d), v = dt * (him && gap(f.p, him) < 1.5 ? 1.5 : 0.34) * (0.75 + 0.35 * Math.sin(now * 0.8 + f.ph)), want = Math.atan2(d[1] - f.p[1], d[0] - f.p[0]);
      if (l < 0.14) { const x = f.to % s.w, y = Math.floor(f.to / s.w), o = DIRS.map((k) => stepY(y, k) * s.w + stepX(x, y, k)).filter((c) => wet.has(c) && c !== f.cell), back = f.cell; f.cell = f.to; f.to = o.length ? any(o) : back; }
      let da = ((want - f.a + Math.PI * 5) % TAU) - Math.PI; da = Math.max(-dt * 2.8, Math.min(dt * 2.8, da)); f.a += da;
      f.p = [f.p[0] + Math.cos(f.a) * v, f.p[1] + Math.sin(f.a) * v];
      if (l > 0.55) f.p = [near(f.p[0], d[0], dt * 0.6), near(f.p[1], d[1], dt * 0.6)];
    }
    if (!this.pool.length) return;
    const f = this.fly;
    if (f) {
      f.wait -= dt; f.p = [near(f.p[0], f.to[0], dt * 5), near(f.p[1], f.to[1], dt * 5)]; if (gap(f.p, f.to) > 0.1) f.a = Math.atan2(f.to[1] - f.p[1], f.to[0] - f.p[0]);
      if (f.wait < 0) { const c = this.of(s, any(this.pool)); f.to = [c[0] + Math.random() * 0.5 - 0.25, c[1] - 0.2]; f.wait = 0.8 + Math.random() * 4; }
    }
    // a drop falls from the roof into the pool
    this.drip -= dt; if (this.drip < 0) { this.drip = 2 + Math.random() * 6; const c = this.of(s, any(this.pool)); this.rings.push({ x: c[0] + Math.random() * 0.3 - 0.15, y: c[1] + Math.random() * 0.3 - 0.15, at: now }); }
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
      if (who.kind === "vyse") this.idle = 0;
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
    const { T, ox, oy } = g, X = (x: number) => ox + x * T, Y = (y: number) => oy + y * T, tech = clamp((this.alien - 0.4) / 0.35);
    c.save(); c.lineCap = c.lineJoin = "round";
    for (const p of this.prints) {
      const k = clamp(1 - (now - p.at) / PRINT_LIFE), f = k * k * (3 - 2 * k) * (1 - this.alien * 1.6); if (f <= 0) continue;
      const cx = Math.cos(p.a), cy = Math.sin(p.a);
      if (p.drag) { c.strokeStyle = `rgba(74,46,14,${0.15 * f})`; c.lineWidth = T * 0.03; c.beginPath(); for (const o of [-0.2, 0.2]) { c.moveTo(X(p.x - cy * o - cx * 0.45), Y(p.y + cx * o * 0.6 - cy * 0.45)); c.lineTo(X(p.x - cy * o + cx * 0.45), Y(p.y + cx * o * 0.6 + cy * 0.45)); } c.stroke(); }
      else { c.fillStyle = `rgba(74,46,14,${0.26 * f})`; c.beginPath(); c.ellipse(X(p.x - cy * 0.05 * p.side), Y(p.y + cx * 0.05 * p.side), T * 0.05, T * 0.024, p.a, 0, TAU); c.fill(); }
    }
    this.life.drawFloor(c, T, ox, oy, now);
    if (!this.eats && this.pool.length) for (const f of this.fish) drawFish(c, X(f.p[0]), Y(f.p[1]), T * f.size, f.a, now + f.ph, tech);
    for (const r of this.rings) { const u = (now - r.at) / 2; if (u < 0 || u > 1) continue; c.strokeStyle = `rgba(225,246,250,${0.45 * (1 - u)})`; c.lineWidth = Math.max(0.8, T * 0.012); for (const d of [0, 0.3]) if (u > d) { const q = (u - d) * 0.3 * T; c.beginPath(); c.ellipse(X(r.x), Y(r.y), q, q * 0.62, 0, 0, TAU); c.stroke(); } }
    const L = this.lizard; if (L) drawLizard(c, X(L.at[0]), Y(L.at[1]), T, L.a, now, L.run, tech);
    const M = this.mouse;
    if (M) {
      const h = mid(M.row[M.home][0], M.row[M.home][1]), s = M.home ? 1 : -1;
      c.save(); c.transform(1, s * 0.577, 0, 1, X(h[0] + 0.25 * s), Y(h[1] - 0.42));
      c.fillStyle = "#120b05"; c.beginPath(); c.moveTo(-T * 0.05, 0); c.lineTo(-T * 0.05, -T * 0.05); c.arc(0, -T * 0.05, T * 0.05, Math.PI, TAU); c.lineTo(T * 0.05, 0); c.fill(); c.strokeStyle = "rgba(255,232,190,0.28)"; c.lineWidth = Math.max(0.7, T * 0.01); c.stroke();
      // before it comes out, it looks out
      if (M.mode === "in" && M.wait < 2.4 && Math.sin(now * 2.6) > -0.85) for (const o of [-0.016, 0.016]) { c.fillStyle = tech > 0.5 ? "#7ff5e6" : "#ffe9b0"; c.beginPath(); c.arc(T * o, -T * 0.04, Math.max(0.7, T * 0.009), 0, TAU); c.fill(); }
      c.restore();
      if (M.mode !== "in") { const p = this.mouseAt(M); drawMouse(c, X(p[0]), Y(p[1]), T, M.face, now, M.mode === "sniff" ? 0 : M.mode === "flee" ? 2 : 1, tech); }
    }
    if (this.cat) {
      const q = this.cat, m = M && M.mode !== "in" ? this.mouseAt(M) : this.him, to: P = m ? [m[0] - q.x, m[1] - q.y] : [0, 1];
      drawCat(c, X(q.x), Y(q.y), T, q.s, to, now, this.seed % 97, clamp(1 - (now - this.scare) / 1.6), tech, !!this.him && gap([q.x, q.y], this.him) < 1.8);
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
    if (this.fly && !save.noBugs && !this.eats && this.pool.length) drawDragonfly(c, X(this.fly.p[0]), Y(this.fly.p[1]), T, this.fly.a, now, gap(this.fly.p, this.fly.to) > 0.1);
    if (save.motes && !save.noBugs && this.lights.length) this.moths.forEach((m, i) => { if (i <= this.lights.length) drawMoth(c, X(m.x), Y(m.y), T, now + m.ph, Math.atan2(m.vy, m.vx), m.sit, tech); });
    if (save.motes && this.glyphs.length) {
      c.globalCompositeOperation = "lighter"; c.lineWidth = Math.max(0.8, T * 0.013);
      for (const f of this.glyphs) { const u = (now - f.at) / 5; if (u < 0 || u > 1) continue; c.strokeStyle = `rgba(110,236,220,${0.34 * Math.sin(u * Math.PI) * clamp(this.alien * 1.4)})`; c.beginPath(); sign(c, f.k, X(f.x + Math.sin(u * 5 + f.k) * 0.05), Y(f.y - u * 0.5), T * 0.06); c.stroke(); }
    }
    c.restore();
  }
}
