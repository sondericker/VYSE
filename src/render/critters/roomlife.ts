// The small life of one room: which creatures live in it (by the floor's height), and the room as they see it:
// floor they can cross, wall-tops they can run along, the beams, and him; and the real gaps they live in: the
// joints at the feet of the walls, some of the joints between slabs, and the cracks the stone itself shows.
import { ROW, VX, VY, hexX, hexY, stepX, stepY } from "../../core/hex";
import { Event, FLOOR, State, WALL, tileAt } from "../../core/sim";
import { rng } from "../theme";
import { Colony, Habitat, Kind, Layer, SPOT, cast, layerOf } from "./life";
import { K } from "./kit";
import { isDevBuild } from "../../devmode";
import { GAPS } from "../stone";
import { DUEL, Duel, HEIGHT, asked, seldom } from "./duel";
import type { Quarry } from "./hunt";
import { save } from "../../save";

type C = CanvasRenderingContext2D;
const mid = (x: number, y: number): [number, number] => [hexX(x, y) + 0.5, hexY(y) + 0.57735];
/** ?drama= in a room (dev builds), once: mongoose and its kin (duel.ts), or hunt: the cobra and the mouse. */
let ASK = typeof location !== "undefined" && isDevBuild() ? new URLSearchParams(location.search).get("drama") : null;
/** The same, from the Developer menu: it begins in the next room that is opened. */
export function askDrama(what: string): void { ASK = what; }
const enum G { None = 0, Free = 1, Full = 2, Wall = 3, WallFull = 4 }

export class RoomLife implements Habitat {
  quake = -100;
  /**
   * How much of a stir he has made lately, 0..1. A step, and a look round, and another step is next to nothing; three
   * or four one on top of another put the whole room on its toes; a few seconds of quiet and it is forgotten.
   */
  alarm = 0; moves = 0; private stepAt = -100; private age = 0; private look = 3;
  /** The mouse at the foot of its wall (ambient.ts keeps it): what the cobra is after. `coax`: it is wanted out here now (dev). */
  mouse: Quarry | null = null; coax = false;
  private col: Colony;
  private grid: Uint8Array;
  private beams: Uint8Array;
  private w: number; private h: number;
  /** The joints at the feet of the walls behind: x, y, and the way in (into the wall). */
  private floorCracks: [number, number, number][] = [];
  /** Every gap a floor creature can go into: x, y, the joint's direction, the way in (NaN: either side). */
  private gaps: number[] = [];
  private seed: number;
  private stoneGaps = false;
  private him: [number, number] | null = null;
  private noise: { x: number; y: number; at: number }[] = [];
  private now = 0;
  private R: () => number;

  constructor(s: State, seed: number, readonly alien: number, motes: boolean) {
    this.w = s.w; this.h = s.h; this.grid = new Uint8Array(s.w * s.h); this.beams = new Uint8Array(s.w * s.h);
    this.R = rng((seed ^ 0x2c1b3c6d) >>> 0 || 7); this.seed = seed;
    const tech = Math.max(0, Math.min(1, (alien - 0.4) / 0.35));
    this.col = new Colony(tech, this.R);
    this.notice(s);
    this.settle(s, motes);
  }

  // ------------------------------------------------------------------ the room as they know it

  private notice(s: State) {
    const g = this.grid, w = s.w; g.fill(0); this.beams.fill(0); this.him = null;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < w; x++) { const t = tileAt(s, x, y); g[y * w + x] = t === FLOOR ? G.Free : t === WALL ? G.Wall : G.None; }
    for (const e of s.ents) {
      if (e.dead || e.x < 0 || e.y < 0 || e.x >= w || e.y >= s.h) continue;
      const i = e.y * w + e.x; g[i] = g[i] === G.Wall ? G.WallFull : G.Full;
      if (e.kind === "vyse") this.him = mid(e.x, e.y);
    }
    for (const q of s.segs) if (q.x >= 0 && q.y >= 0 && q.x < w && q.y < s.h) this.beams[q.y * w + q.x] = 1;
  }

  /** The hex a point is in, or -1. */
  private cell(px: number, py: number): number {
    const r0 = Math.round((py - 0.57735) / ROW); let best = -1, bd = 9;
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      if (r < 0 || r >= this.h) continue;
      const c0 = Math.round(px - 0.5 - (r & 1 ? 0.5 : 0));
      for (let x = c0 - 1; x <= c0 + 1; x++) { if (x < 0 || x >= this.w) continue; const cx = x + (r & 1 ? 0.5 : 0) + 0.5, cy = r * ROW + 0.57735, d = (cx - px) ** 2 + (cy - py) ** 2; if (d < bd) { bd = d; best = r * this.w + x; } }
    }
    return bd < 0.36 ? best : -1;
  }

  free(x: number, y: number, layer: Layer, shy: boolean): boolean {
    if (layer === Layer.Air) return true;
    if (layer === Layer.Floor) {
      const i = this.cell(x, y); if (i < 0 || this.grid[i] !== G.Free) return false;
      // the raised top of a wall in front hides the back of a floor hex
      const j = this.cell(x, y + 0.34); if (j >= 0 && (this.grid[j] === G.Wall || this.grid[j] === G.WallFull)) return false;
      return !(shy && this.beams[i]);
    }
    // on the tops of the walls: not on the far wall under its paintings, and well in from the edge
    const i = this.cell(x, y + 0.12); if (i < 0 || this.grid[i] !== G.Wall) return false;
    const cx = i % this.w, cy = Math.floor(i / this.w); if (cy === 0 && cx > this.w * 0.25 && cx < this.w * 0.75) return false;
    const m = mid(cx, cy); return Math.hypot(m[0] - x, m[1] - 0.12 - y) < 0.36;
  }

  spot(layer: Layer, x: number, y: number, r: number, shy: boolean): boolean {
    const R = this.R;
    for (let k = 0; k < 24; k++) {
      let tx: number, ty: number;
      if (r > 0) { const a = R() * Math.PI * 2, d = r * (0.3 + 0.7 * Math.sqrt(R())); tx = x + Math.cos(a) * d; ty = y + Math.sin(a) * d; }
      else { const cx = Math.floor(R() * this.w), cy = Math.floor(R() * this.h), m = mid(cx, cy); tx = m[0] + (R() - 0.5) * 0.7; ty = m[1] + (R() - 0.5) * 0.6 - (layer === Layer.Wall ? 0.12 : 0); }
      if (this.free(tx, ty, layer, shy) && this.clearTo(x, y, tx, ty, layer, r > 0)) { SPOT.x = tx; SPOT.y = ty; return true; }
    }
    return false;
  }
  /** Nothing in the way on a straight line between two points. */
  private clearTo(x0: number, y0: number, x1: number, y1: number, layer: Layer, check: boolean) {
    if (!check) return true;
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.15);
    for (let k = 1; k < n; k++) { const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n; if (Math.hypot(x - x0, y - y0) > 0.45 && !this.free(x, y, layer, false)) return false; }
    return true;
  }

  crack(layer: Layer, x: number, y: number): boolean {
    if (layer === Layer.Wall) {
      // over the far edge of the wall-top, and down the back
      const i = this.cell(x, y + 0.12); if (i < 0) return false; const m = mid(i % this.w, Math.floor(i / this.w));
      SPOT.x = m[0] + (x > m[0] ? 0.12 : -0.12); SPOT.y = m[1] - 0.44; SPOT.t = 0; SPOT.n = -Math.PI / 2; return true;
    }
    // the cracks the stone shows, once it has been painted
    if (!this.stoneGaps) { const g = GAPS.get(this.seed); if (g) { this.stoneGaps = true; for (let i = 0; i < g.length; i += 3) if (this.cell(g[i], g[i + 1]) >= 0) this.gaps.push(g[i], g[i + 1], g[i + 2], NaN); } }
    const G = this.gaps; let best = 9, bi = -1;
    for (let i = 0; i < G.length; i += 4) {
      const cx = G[i], cy = G[i + 1], d = Math.hypot(cx - x, cy - y); if (d >= best || d > 3.5) continue;
      // there must be open floor on both sides of a joint between slabs (nothing standing over it to hide it), and in
      // front of the foot of a wall
      const n = G[i + 3], t = G[i + 2], nx = -Math.sin(t) * 0.12, ny = Math.cos(t) * 0.12;
      if (isNaN(n) ? !this.free(cx + nx, cy + ny, Layer.Floor, false) || !this.free(cx - nx, cy - ny, Layer.Floor, false) : !this.free(cx - Math.cos(n) * 0.14, cy - Math.sin(n) * 0.14, Layer.Floor, false)) continue;
      if (!this.clearTo(x, y, cx, cy, Layer.Floor, d > 0.3)) continue;
      best = d; bi = i;
    }
    if (bi < 0) return false;
    SPOT.x = G[bi]; SPOT.y = G[bi + 1]; SPOT.t = G[bi + 2]; SPOT.n = G[bi + 3];
    return true;
  }

  danger(x: number, y: number): number {
    let d = this.him ? Math.hypot(this.him[0] - x, this.him[1] + 0.15 - y) : 99;
    for (const n of this.noise) if (this.now - n.at < 0.8) d = Math.min(d, Math.hypot(n.x - x, n.y - y));
    return d;
  }
  dangerAt(x: number, y: number) {
    let d = 99;
    if (this.him) { d = Math.hypot(this.him[0] - x, this.him[1] + 0.15 - y); SPOT.x = this.him[0]; SPOT.y = this.him[1] + 0.15; }
    for (const n of this.noise) if (this.now - n.at < 0.8) { const e = Math.hypot(n.x - x, n.y - y); if (e < d) { d = e; SPOT.x = n.x; SPOT.y = n.y; } }
    if (d === 99) { SPOT.x = x + 9; SPOT.y = y; }
  }
  /** A place to lie, or to come and go: bare floor with nothing on it or right beside it, and no light on it. */
  keep(x: number, y: number): boolean {
    const i = this.cell(x, y + 0.04); if (i < 0 || this.grid[i] !== G.Free || this.beams[i]) return false;
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, j = this.cell(x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3); if (j >= 0 && (this.grid[j] === G.Full || this.beams[j])) return false; }
    return true;
  }
  beam(x: number, y: number): number { const i = this.cell(x, y); return i >= 0 ? this.beams[i] : 0; }
  /** From the top of a wall, down its face on a thread to the floor in front of it: the y it reaches, or NaN. */
  drop(x: number, y: number): number {
    const i = this.cell(x, y + 0.12); if (i < 0 || this.grid[i] !== G.Wall) return NaN;
    for (const dy of [0.62, 0.8]) if (this.free(x, y + dy, Layer.Floor, false)) return y + dy;
    return NaN;
  }
  /** How far (x, y) is from where he last waved them off, while that still counts (the place into SPOT); 99 if nowhere. */
  shoo(x: number, y: number): number {
    let d = 99;
    for (const s of this.shoos) if (this.now - s.at < 25) { const e = Math.hypot(s.x - x, s.y - y); if (e < d) { d = e; SPOT.x = s.x; SPOT.y = s.y; } }
    return d;
  }
  private shoos: { x: number; y: number; at: number }[] = [];
  /**
   * A sudden fright at (x, y), in room units (as mid() gives them): him swatting, or flinging his arms about. The
   * crawlers near it scatter as from anything that moves; the flies go, and keep away from the place a good while.
   */
  startle(x: number, y: number, now: number) {
    this.noise.push({ x, y, at: now }); if (this.noise.length > 12) this.noise.shift();
    this.shoos.push({ x, y, at: now }); if (this.shoos.length > 4) this.shoos.shift();
  }
  /** A fly struck down at (x, y): it falls dead there (the one nearest, if one is near), and the ants may come for it. */
  fallen(x: number, y: number) { this.col.eco.fallen(x, y); }
  /** For looking at them while working on them (dev builds, with ?critters=): makes something happen now. See Ecology.force. */
  force(what: string) { this.col.eco.force(what, this); }
  dump() { return this.col.eco.dump(); }
  get colony() { return this.col; }
  lit(x: number, y: number): boolean {
    let best = 9;
    for (let i = 0; i < this.beams.length; i++) {
      if (!this.beams[i] || this.grid[i] !== G.Free) continue;
      const m = mid(i % this.w, Math.floor(i / this.w)), d = Math.hypot(m[0] - x, m[1] - y) + this.R() * 0.8;
      if (d < best && d > 0.2) { best = d; SPOT.x = m[0] + (this.R() - 0.5) * 0.4; SPOT.y = m[1] + (this.R() - 0.5) * 0.3; }
    }
    return best < 4 && this.free(SPOT.x, SPOT.y, Layer.Floor, false);
  }

  // ------------------------------------------------------------------ who lives here

  private settle(s: State, motes: boolean) {
    const R = this.R, w = s.w;
    let floors = 0, walls = 0;
    for (let i = 0; i < this.grid.length; i++) { if (this.grid[i] === G.Free) floors++; else if (this.grid[i] === G.Wall) walls++; }
    // the joints where a floor hex meets a wall behind it; and here and there a joint between two slabs worn open
    const Q = rng((this.seed * 31 + 5) >>> 0 || 3);   // (its own dice, so the rest of the room's life is as it was)
    const along = (m: [number, number], d: number, o: number): [number, number] => [m[0] + VX[d] * 0.47 - VY[d] * o, m[1] + VY[d] * 0.47 + VX[d] * o];
    for (let y = 0; y < s.h; y++) for (let x = 0; x < w; x++) {
      if (tileAt(s, x, y) !== FLOOR) continue;
      const m = mid(x, y);
      for (const d of [4, 5]) {
        const nx = stepX(x, y, d), ny = stepY(y, d);
        if (y > 0 && nx >= 0 && nx < w && tileAt(s, nx, ny) === WALL) {
          const [px, py] = along(m, d, (R() - 0.5) * 0.24), into = Math.atan2(VY[d], VX[d]);
          this.floorCracks.push([px, py + 0.01, into]); this.gaps.push(px, py + 0.01, into + Math.PI / 2, into);
        }
      }
      for (const d of [0, 1, 2]) {
        const nx = stepX(x, y, d), ny = stepY(y, d);
        if (nx < 0 || nx >= w || ny >= s.h || tileAt(s, nx, ny) !== FLOOR || Q() > 0.3) continue;
        const [px, py] = along(m, d, (Q() - 0.5) * 0.3); this.gaps.push(px + VX[d] * 0.03, py + VY[d] * 0.03, Math.atan2(VY[d], VX[d]) + Math.PI / 2, NaN);
      }
    }
    const n = 2 + (floors > 26 ? 1 : 0) + (floors > 48 ? 1 : 0);
    // ?critters=cobra,scarab puts just those in the room (for looking at them)
    const ask = typeof location !== "undefined" && isDevBuild() ? new URLSearchParams(location.search).get("critters") : null;
    if (ask || ASK) (globalThis as unknown as { __life: RoomLife }).__life = this;
    const kinds = ask ? (ask.split(",") as Kind[]) : cast(this.alien, n, R, (k: Kind) => (layerOf(k) === Layer.Wall ? walls > 4 : floors > 8) && (k !== "cobra" && k !== "eelpede" || floors > 20));
    for (const k0 of kinds) {
      // (asked for with a "!", it starts close to him)
      const k = k0.replace("!", "") as Kind, close = k0 !== k && this.him;
      if (k === "ants" || k === "nanites") { this.road(k); continue; }
      const layer = layerOf(k);
      if (close ? !this.spot(layer, this.him![0], this.him![1], 1.25, false) : !this.spot(layer, 0, 0, 0, false)) continue;
      this.col.add(k, SPOT.x, SPOT.y, this, close ? true : R() < 0.5);
    }
    this.col.eco.settle(this);
    // in the air: flies down low, lamp-jellies up high
    if (motes) {
      if (this.alien < 0.45 && R() < 0.75) for (let k = 0; k < 1 + Math.floor(R() * 2); k++) { if (this.spot(Layer.Floor, 0, 0, 0, false)) { const b = this.col.add("fly", SPOT.x, SPOT.y, null); b.z = 0.3; b.layer = Layer.Air; } }
      if (this.alien > 0.45) for (let k = 0; k < 1 + Math.floor(R() * 2 + this.alien); k++) { const b = this.col.add("floater", R() * w, R() * s.h * 0.7, null); b.layer = Layer.Air; }
    }
  }

  /** A road of ants from a crack to a find, if there is a clear way between. */
  private road(k: "ants" | "nanites") {
    const R = this.R;
    for (let tries = 0; tries < 20; tries++) {
      // the nest is a real gap: the foot of a wall for the ants, if there is one; any joint, else
      let nx: number, ny: number, into: number | undefined;
      if (this.floorCracks.length && k === "ants" && tries < 14) [nx, ny, into] = this.floorCracks[Math.floor(R() * this.floorCracks.length)];
      else if (this.gaps.length) { const i = Math.floor(R() * (this.gaps.length / 4)) * 4; nx = this.gaps[i]; ny = this.gaps[i + 1]; into = isNaN(this.gaps[i + 3]) ? undefined : this.gaps[i + 3]; }
      else { if (!this.spot(Layer.Floor, 0, 0, 0, false)) continue; nx = SPOT.x; ny = SPOT.y; }
      if (!this.spot(Layer.Floor, nx, ny, 3.2, false)) continue;
      const fx = SPOT.x, fy = SPOT.y, L = Math.hypot(fx - nx, fy - ny); if (L < 1.4) continue;
      const bend = (R() - 0.5) * 0.6, mx = (nx + fx) / 2 - (fy - ny) * bend, my = (ny + fy) / 2 + (fx - nx) * bend;
      let ok = true;
      for (let j = 1; j < 16 && ok; j++) { const u = j / 16, q = 1 - u; ok = this.free(q * q * nx + 2 * q * u * mx + u * u * fx, q * q * ny + 2 * q * u * my + u * u * fy, Layer.Floor, false); }
      if (!ok) continue;
      this.col.road(k, nx, ny, fx, fy, bend, k === "ants" ? 9 + Math.floor(R() * 5) : 7 + Math.floor(R() * 4), into);
      return;
    }
  }

  // ------------------------------------------------------------------ time

  update(s: State, now: number, dt: number) {
    this.now = now; this.notice(s); this.age += dt;
    if (now - this.stepAt > 0.7) this.alarm = Math.max(0, this.alarm - dt * 0.22);
    this.seldomly(dt); if (this.col.duel) this.col.hunt.stop(); else this.col.hunt.tick(this, this.mouse, dt);
    if (this.noise.length && now - this.noise[0].at > 1) this.noise.shift();
    this.col.update(this, now, dt);
    for (const b of this.col.bugs) if (b.layer === Layer.Air) this.col.air(b, this, dt, 0.5, 0.4, this.w - 0.5, this.h * 0.8);
  }

  /** Once in a long while, in a quiet corner, the mongoose and the cobra (duel.ts). */
  private seldomly(dt: number) {
    if (ASK && !this.col.duel && this.age > 1.5) { const t = asked(ASK); if (t && (this.look -= dt) < 0) { this.look = 0.7; if ((this.col.duel = Duel.begin(this.col, this, t))) ASK = null; } if (ASK === "hunt" && this.mouse) { if (!this.col.bugs.some((b) => b.kind === "cobra") && this.spot(Layer.Floor, 0, 0, 0, false)) this.col.add("cobra", SPOT.x, SPOT.y, this, false); this.coax = true; this.col.hunt.next = Math.min(this.col.hunt.next, 1); if (this.col.hunt.st) { ASK = null; this.coax = false; } } return; }
    seldom.count(); if (this.alien >= HEIGHT || save.noBugs || this.col.duel || DUEL.on || (this.look -= dt) > 0) return; this.look = 7;
    if (this.age > 25 && this.alarm < 0.2 && this.R() < 0.15 && seldom.due() && (this.col.duel = Duel.begin(this.col, this))) seldom.came();
  }

  /** Something moved or was walked into: a fright, there and then. */
  onEvents(s: State, ev: Event[], now: number) {
    const he = ev.find((e) => (e.t === "move" && !e.pushed || e.t === "bump") && s.ents.some((o) => o.id === e.id && o.kind === "vyse"));
    if (he) { const d = now - this.stepAt; this.moves++; this.stepAt = now; this.alarm = Math.min(1, this.alarm + (he.t === "bump" ? 0.06 : d < 0.3 ? 0.27 : d < 0.6 ? 0.18 : d < 1 ? 0.08 : 0.02)); }
    for (const e of ev) {
      if (e.t === "move" && e.pushed) { const m = mid(e.tx, e.ty); this.noise.push({ x: m[0], y: m[1], at: now }); }
      else if (e.t === "bump") { const who = s.ents.find((o) => o.id === e.id); if (who) { const m = mid(who.x, who.y); this.noise.push({ x: m[0] + VX[e.dir] * 0.5, y: m[1] + VY[e.dir] * 0.5, at: now }); } }
    }
    if (this.noise.length > 12) this.noise.splice(0, this.noise.length - 12);
  }

  // ------------------------------------------------------------------ drawing

  /** Where each creature is on screen (for looking at them while working on them). */
  where() {
    return this.col.bugs.map((b) => ({ kind: b.kind as string, x: this.at[1] + b.x * this.at[0], y: this.at[2] + b.y * this.at[0], mode: b.mode, alpha: b.alpha, T: this.at[0] }))
      .concat(this.col.eco.morsels.map((m) => ({ kind: "morsel", x: this.at[1] + m.x * this.at[0], y: this.at[2] + m.y * this.at[0], mode: m.stage, alpha: 1, T: this.at[0] })));
  }
  private at = [1, 0, 0];
  private begin(c: C, T: number, ox: number, oy: number) { this.at[0] = T; this.at[1] = ox; this.at[2] = oy; K.px = 1 / T; K.up = 1; c.save(); c.translate(ox, oy); c.scale(T, T); }

  /** Tracks, trails, cracks, and the creatures on the floor and the wall-tops: under every piece. */
  drawFloor(c: C, T: number, ox: number, oy: number, now: number) {
    K.now = now; this.begin(c, T, ox, oy);
    this.col.drawMarks(c); this.col.drawCracks(c, Layer.Floor);
    this.col.draw(c, Layer.Floor); this.col.draw(c, Layer.Wall);
    c.restore();
  }
  /** Flies and lamp-jellies, over everything (they are "busy air", and keep to the motes setting). */
  drawAir(c: C, T: number, ox: number, oy: number, now: number) {
    K.now = now; this.begin(c, T, ox, oy); this.col.draw(c, Layer.Air); c.restore();
  }
}
