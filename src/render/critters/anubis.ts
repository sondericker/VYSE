// The Anubis visit: on very rare occasion, on a floor of the map where Colonel Vyse is not, a door opens in its frame
// and somebody comes out to see what all this is about: the god himself, or, on the ship's own floors, its machine of him. (He is drawn in anubisart.ts; he plays on the stage of
// mapstage.ts.) He takes only doors that are really there and not barred, and changes nothing. Once in a run of the
// game at most, and hardly ever: see Rarity. In one visit of three he comes all the way to the Colonel, and pays him
// his respects; and so he does whenever the Colonel walks in on him.
import { TIERS } from "../../levels";
import { save } from "../../save";
import { God, anubis, god, offered, stomp } from "./anubisart";
import { mecha } from "./mechaart";
import { bolt, mouse } from "./mapcast";
import { Act, C, Door, Flight, G, HALLS, HIM, Hall, Pup, Stage, TAU, clamp, dust, ease, grain, himY, lerp, show } from "./mapstage";

// ------------------------------------------------------------------ how seldom

/** Hours played between one visit and the next: anything from the first to the second. */
export const APART: [number, number] = [3, 7];
/** Never in the first minutes of a run; nor this soon after the last one by the clock on the wall. */
export const SETTLE = 8 * 60, WALL = 90 * 60e3;
/** He keeps to his own time until the player has come as far as the Barque of Ra (Floor 5). */
export const FROM = 4;
/** Has the player opened floor n by solving rooms? (tierOpen would say yes to everything while the developer's "Unlock every room" is on.) */
export function reached(n: number, solved: Record<string, number>): boolean {
  for (let k = 0; k < n; k++) { const q = TIERS[k]; if (q.rooms.filter((r) => r.id in solved).length < Math.min(q.need, q.rooms.length) || q.rooms.some((r) => r.required && !(r.id in solved))) return false; }
  return true;
}
const KEY = "vyse.visit";
/** When he last came (0: never), and how many seconds of play must still go by; `far` once the player has come far enough for it to count. */
interface Last { at: number; left: number; far: boolean; him: boolean }
/** One visit in so many is to the Colonel himself. It is settled with the wait, so that starting the game again does not throw the dice again. */
export const TO_HIM = 1 / 3;
export interface Ways { get(): string | null; set(v: string): void; clock(): number; run(): number; play(): number; slot(): number; far(): boolean; R?(): number }
/**
 * When he may come. The last visit is kept in localStorage under a key of its own (not in the save), with the play
 * still to go by before the next; so starting the game again brings him no sooner. Only play since the player reached
 * Floor 5 counts, and if that is undone (Erase progress) the whole wait begins again. Where nothing can be kept, the
 * wait begins anew with each run, which only makes him rarer.
 */
export class Rarity {
  private rec: Last | null = null; private p0 = NaN; private s0 = -1; private f0 = false; private kept = 0; spent = false;
  constructor(readonly w: Ways) {}
  private write() { this.kept = 0; try { this.w.set(JSON.stringify(this.rec)); } catch { /* nothing can be kept: this run remembers */ } }
  private rnd() { return (this.w.R ?? Math.random)(); }
  private wait() { return (APART[0] + this.rnd() * (APART[1] - APART[0])) * 3600; }
  /** Every so often, on the map: counts the play since the last time. */
  count() {
    if (!this.rec) { try { const r = JSON.parse(this.w.get() ?? "null"); if (r && isFinite(r.at) && isFinite(r.left)) this.rec = { at: +r.at, left: clamp(+r.left, 0, APART[1] * 3600), far: r.far === true, him: r.him === true }; } catch { /* as if there had been none */ } if (!this.rec) { this.rec = { at: 0, left: this.wait(), far: false, him: this.rnd() < TO_HIM }; this.write(); } }
    const r = this.rec, p = this.w.play(), s = this.w.slot(), far = this.w.far(), d = p - this.p0;
    if (!far) { if (r.far) { r.far = false; this.write(); } }
    else if (!r.far) { r.far = true; r.left = this.wait(); this.write(); }
    else if (this.f0 && s === this.s0 && d > 0) { r.left = Math.max(0, r.left - d); if ((this.kept += d) > 20) this.write(); }
    this.p0 = p; this.s0 = s; this.f0 = far;
  }
  due(): boolean { const r = this.rec, now = this.w.clock(); return !!r && !this.spent && this.w.far() && r.far && r.left <= 0 && this.w.run() >= SETTLE && !(now >= r.at && now - r.at < WALL); }
  /** Is the visit that is due one to him? */
  get him() { return !!this.rec?.him; }
  /** He is here: that is that, for this run and a good while after. */
  came() { this.spent = true; this.rec = { at: this.w.clock(), left: this.wait(), far: true, him: this.rnd() < TO_HIM }; this.write(); }
}
const rarity = new Rarity({ get: () => localStorage.getItem(KEY), set: (v) => localStorage.setItem(KEY, v), clock: () => Date.now(), run: () => performance.now() / 1000, play: () => save.time ?? 0, slot: () => save.slot ?? 0, far: () => reached(FROM, save.solved) });

// ------------------------------------------------------------------ the visit

export type Guest = "anubis" | "mecha";
type Mode = "door" | "hall" | "stair";
class Visit {
  /** The Colonel's answer, 0..1 (map.ts draws it); whether he has been met; and whether that is under way. */
  reply = 0; met = false; busy = false;
  /** The machine's light on the floor, and where. */
  scan = 0; sweep = 0;
  readonly s: Stage; readonly g: God = god(); g0: Act; mode: Mode = "door"; going = false;
  x = 0; y = 0; size = 1; k = 0; seam = 0; glint = 0; door: Door; mouse: Pup | null = null; private fa = 0; private fb = 0; done = false;
  constructor(public h: Hall, door: Door, readonly stay: boolean, readonly kind: Guest = "anubis", readonly toHim = false) { this.s = new Stage(h); this.door = door; this.x = door.x; this.g0 = this.come(); }
  tick(dt: number, now: number) {
    const s = this.s; s.dt = dt; s.now = now; s.t += dt; this.g.t += dt;
    // the Colonel himself, on this floor: whatever he was about, that comes first
    if (!this.stay && !this.busy && !this.met && this.mode === "hall" && this.size > 0.97 && atHim(this.h)) { this.busy = true; this.g0 = this.walkedIn(); }
    try { if (this.g0.next().done) this.done = true; } catch (e) { this.done = true; console.warn("map life: the visit", e); }
    if (this.also?.next().done) this.also = null; this.mouse?.step(dt);
    // each foot as it comes down
    const a = stomp(this.g.ph, 0) * this.g.mv, b = stomp(this.g.ph, 0.5) * this.g.mv; if ((this.fa > 0.05 && a <= 0.001) || (this.fb > 0.05 && b <= 0.001)) this.land(now); this.fa = a; this.fb = b;
  }
  private land(now: number) {
    const n = this.h.n, iron = this.kind === "mecha", soft = this.going || this.busy ? 0.5 : 1; if (this.mode === "door") { if (this.k > 0.6) visitor.shake(n, now); return; }
    dust(n, this.x + this.g.dir * 8 * (1 - this.g.turn), this.y + 1, Math.round(7 * soft), 1.6 * soft); if (this.mode === "stair") return; visitor.shake(n, now);
    if (iron) { dust(n, this.x, this.y + 1, 5, 2.4); for (let i = 0; i < 5; i++) grain(n, G.Spark, this.x + this.g.dir * 6 * (1 - this.g.turn) + (Math.random() - 0.5) * 12, 0, (Math.random() - 0.5) * 70, -18 - Math.random() * 26, 0.3 + Math.random() * 0.4, 0.9); }
    for (let i = 0; i < (iron ? 7 : 4) * soft; i++) grain(n, G.Dust, this.x + (Math.random() - 0.5) * 90, this.h.ceil + 28 + Math.random() * 3, 0, 6 + Math.random() * 12, 1.4 + Math.random(), 1 + Math.random());
  }
  /** How small he has to be to stand in the doorway, stooping. */
  private get fit() { return Math.min(0.92, (this.door.h - 2) / (this.kind === "mecha" ? 60 : 57)); }

  private *over(sec: number, f: (k: number) => void): Act { yield* this.s.over(sec, f); }
  private *to(o: Partial<God>, sec: number): Act { const g = this.g as unknown as Record<string, number>, keys = Object.keys(o), v0 = keys.map((k) => g[k]), v1 = keys.map((k) => (o as unknown as Record<string, number>)[k]); yield* this.over(sec, (k) => keys.forEach((n, i) => (g[n] = lerp(v0[i], v1[i], this.how(k))))); }
  /** A god moves like a cat; a machine in three clicks, each going a little too far. */
  private how(k: number) { if (this.kind === "anubis" || k >= 1) return ease(k); const n = Math.floor(k * 3), u = k * 3 - n; return (n + Math.min(1, u * 2.6) + (u > 0.38 && u < 0.7 ? 0.18 : 0)) / 3; }
  /** His head round to one side (-1, 1), or to face us (0). */
  private *see(side: number, sec = this.kind === "mecha" ? 0.5 : 0.3): Act { const g = this.g; if (side && g.face < 0.5 && g.look !== side) { yield* this.to({ face: 1 }, sec * 0.6); g.look = side; } if (side) g.look = side; yield* this.to({ face: side ? 0 : 1 }, sec); }
  private *turn(side: number, sec = 0.4): Act { // to one side, or (0) square to us
    const g = this.g; if (!side) { yield* this.to({ turn: 1, face: 1 }, sec); return; } if (g.turn < 0.5 && g.dir !== side) yield* this.to({ turn: 1, face: 1 }, sec * 0.6); g.dir = side; g.look = side; yield* this.to({ turn: 0, face: 0 }, sec); }
  /** On foot to x. Every step is meant. */
  private *stomp(x: number, v = 25, stop?: () => boolean): Act {
    if (this.kind === "mecha") v *= 0.92;
    const g = this.g, o = Math.sign(x - this.x) || 1; if (Math.abs(x - this.x) < 2) { this.x = x; return; } yield* this.turn(o); let on = 0;
    while ((x - this.x) * o > 0.05 && !stop?.()) { const left = (x - this.x) * o; on = Math.min(1, on + this.s.dt * 3); g.mv = Math.min(on, 0.25 + left / 14); const beat = 0.55 + 0.75 * Math.pow(Math.abs(Math.sin(g.ph)), 1.3), dx = Math.min(left, v * beat * Math.max(0.3, on) * this.s.dt); this.x += dx * o; g.ph += (dx / 30) * TAU; yield; }
    const m = g.mv; yield* this.over(0.2, (k) => (g.mv = m * (1 - k)));
  }

  private *come(): Act {
    const s = this.s; yield* this.emerge(); const own = this.toHim && atHim(this.h), way = own ? Math.sign(this.x - HIM.x) || 1 : 0;
    if (own) { yield* this.see(way); yield* s.wait(0.5); } else { yield* this.see(-1); yield* s.wait(0.45); yield* this.see(1); yield* s.wait(0.4); }
    // to the middle of things: between two doors, where there is room to be indignant
    const st = this.toHim && !own ? this.flight()?.x : undefined, o = own ? way : st !== undefined && Math.abs(st - this.x) > 90 ? Math.sign(st - this.x) : this.room(), at = this.spot(o); yield* this.stomp(at, 25);
    if (own && atHim(this.h)) { yield* this.caught(o); return; }
    yield* this.turn(0); yield* s.wait(0.3);
    if (this.kind === "mecha") yield* this.query(o); else yield* this.what();
    if (this.toHim) yield* this.seek(o); else yield* this.go(o);
  }
  private *emerge(): Act {
    const g = this.g, s = this.s; g.back = false; g.mv = g.up = g.jaw = g.hang = g.tilt = g.nod = g.brow = g.blink = 0; g.turn = g.face = 1; g.duck = 0.5; g.ears = 0.5; this.mode = "door"; this.y = 0; this.size = this.fit * 0.74; this.k = 0; this.glint = 0; this.seam = 0; this.x = this.door.x;
    // a line of light down the back of the passage; it widens; two eyes; and he is in the way of it
    yield* this.over(1.3, (k) => { this.seam = ease(k); this.glint = clamp(k * 3 - 1.4); }); g.blink = 1; yield* s.wait(0.13); g.blink = 0; yield* s.wait(0.35);
    yield* this.over(1.9, (k) => { this.k = k; g.mv = Math.min(1, k * 5) * 0.8; g.ph += s.dt * 6.6; g.duck = lerp(0.5, 1, ease(k * 1.6 - 0.5)); g.ears = lerp(0.5, 1, ease(k * 1.6 - 0.5)); });
    // over the threshold, and up to his full height
    this.mode = "hall"; const f0 = this.fit; yield* this.over(0.8, (k) => { this.size = lerp(f0, 1, ease(k)); this.y = lerp(0.2, 1.6, k); g.mv = 0.8 * (1 - k * k); g.ph += s.dt * 6; g.duck = 1 - ease(k * 1.3 - 0.3); g.ears = 1 - ease(k * 1.5 - 0.5); }); g.mv = 0; yield* s.all(this.to({ brow: 0.4 }, 0.2), this.over(0.9, (k) => (this.seam = 1 - k))); this.glint = 0;
  }
  /** WHAT?? */
  private *what(): Act {
    const g = this.g, s = this.s, h = this.h;
    yield* this.see(-1); yield* this.to({ nod: 0.5 }, 0.15); yield* s.wait(0.6); yield* this.to({ nod: 0 }, 0.1); yield* this.see(1, 0.4); yield* s.wait(0.7); yield* this.see(0); g.blink = 1; yield* s.wait(0.12); g.blink = 0; yield* s.wait(0.45);
    yield* this.to({ hang: 0.6, nod: 0.5 }, 0.16); yield* this.to({ up: 1, ears: 1, brow: 1, jaw: 1, tilt: 0.55, hang: 0, nod: -0.3 }, 0.2); this.witness(); yield* this.over(0.55, (k) => (g.shake = Math.sin(k * Math.PI))); g.shake = 0; yield* s.wait(0.5); yield* this.to({ tilt: -0.55, up: 0.86 }, 0.18); yield* this.to({ up: 1 }, 0.12); yield* this.over(0.5, (k) => (g.shake = Math.sin(k * Math.PI))); g.shake = 0; yield* s.wait(0.75);
    // nobody. Down they come; and he shakes his head over it all the way home
    yield* this.to({ up: 0, jaw: 0, ears: 0.35, brow: 0, tilt: 0, hang: 1, nod: 1 }, 0.42); dust(h.n, this.x, -46, 2, 0.6); yield* s.wait(0.4); for (const q of [-0.3, 0.3, -0.3, 0]) yield* this.to({ tilt: q }, 0.16); yield* this.to({ hang: 0.35, nod: 0.3, ears: 0 }, 0.3);
  }
  /** The same question, from a machine: it reads the floor from end to end, considers, and raises its hands by stages. */
  private *query(o: number): Act {
    const g = this.g, s = this.s, n = this.h.n, hiss = (many: number) => { for (let i = 0; i < many; i++) { const e = i % 2 ? 1 : -1; grain(n, G.Steam, this.x + e * 15, this.y - 53, e * (10 + Math.random() * 22), -14 - Math.random() * 16, 0.8 + Math.random() * 0.8, 1.6 + Math.random() * 1.8); } };
    this.sweep = -34; yield* this.to({ nod: 1 }, 0.3); yield* this.over(0.2, (k) => (this.scan = k)); yield* this.over(1.5, (k) => (this.sweep = lerp(-34, 34, ease(k)))); yield* this.over(0.5, (k) => (this.sweep = lerp(34, 8, ease(k)))); yield* s.wait(0.25); yield* this.over(0.15, (k) => (this.scan = 1 - k)); yield* this.to({ nod: 0 }, 0.3); g.blink = 1; yield* s.wait(0.12); g.blink = 0; yield* s.wait(0.12); g.blink = 1; yield* s.wait(0.1); g.blink = 0; yield* s.wait(0.4);
    // up: click; click; and all the way
    yield* this.to({ hang: 0.6 }, 0.15); yield* this.to({ up: 0.3, hang: 0, brow: 0.3 }, 0.16); yield* s.wait(0.3); yield* this.to({ up: 0.6, ears: 0.4, brow: 0.6 }, 0.16); yield* s.wait(0.3); hiss(12); yield* this.to({ up: 1, ears: 1, brow: 1, jaw: 1, tilt: 0.6 }, 0.2); yield* this.over(0.5, (k) => (g.shake = Math.sin(k * Math.PI))); g.shake = 0; yield* s.wait(0.5); yield* this.to({ tilt: -0.6 }, 0.3); yield* this.over(0.4, (k) => (g.shake = Math.sin(k * Math.PI))); g.shake = 0; yield* s.wait(0.6);
    // it was not built to be asked for that much feeling: something drops off
    this.shed(o); yield* s.wait(0.35); yield* this.to({ jaw: 0, tilt: 0 }, 0.15); g.look = o; yield* this.to({ face: 0, nod: 1 }, 0.35); yield* s.wait(0.9); yield* this.to({ face: 1, nod: 0 }, 0.35); g.blink = 1; yield* s.wait(0.2); g.blink = 0; yield* s.wait(0.3); hiss(6); yield* this.to({ up: 0.55, ears: 0.6 }, 0.14); yield* s.wait(0.12); yield* this.to({ up: 0, ears: 0, brow: 0, hang: 1 }, 0.3); yield* s.wait(0.4); yield* this.to({ hang: 0 }, 0.3);
  }
  /** A bolt out of its elbow: it bounces, and rolls away into the nearest chink. */
  private shed(o: number) {
    const s = this.s, v = this, p = (this.mouse = new Pup(bolt, this.x + o * 21)); p.y = -42; let to = NaN, bd = 1e9; for (const w of this.h.chinks) { const d = Math.abs(w.x - p.x); if (d < bd) { bd = d; to = w.x; } }
    this.also = (function* (): Act { let q = 0, hits = 0; while (hits < 3) { q += 240 * s.dt; p.y += q * s.dt; p.ph += 9 * s.dt; if (p.y >= 2 && q > 0) { p.y = 2; q *= -0.42; hits++; grain(v.h.n, G.Spark, p.x, 1, 20 * o, -22, 0.4); } yield; } p.y = 2; const e = Math.sign(to - p.x) || 1, end = to + e * 7; p.cx = to + e * 3; p.cs = e; while ((end - p.x) * e > 0) { p.x += e * 30 * s.dt; p.ph += e * 15 * s.dt; p.y = lerp(2, 0.4, clamp(1 - ((to - p.x) * e) / 12)); yield; } v.mouse = null; })();
  }
  /** The mouse in the nearest chink has no idea either. */
  private witness() {
    let b: number = NaN, bd = 90; for (const w of this.h.chinks) { const d = Math.abs(w.x - this.x); if (d > 26 && d < bd && w.x > this.h.v0 && w.x < this.h.v1) { bd = d; b = w.x; } } if (isNaN(b)) return;
    const m = (this.mouse = new Pup(mouse, b)); m.dir = Math.sign(this.x - b) || 1; m.y = 0.6; m.size = 0; const s = this.s, v = this; this.also = (function* (): Act { yield* s.wait(0.5); m.size = 1; m.cx = b - m.dir * 3; m.cs = -m.dir; m.a = 1; m.x = b - m.dir * 11; yield* s.over(0.25, (k) => (m.x = lerp(b - m.dir * 11, b, k))); yield* s.wait(0.35); yield* s.over(0.12, (k) => (m.b = k)); yield* s.wait(1.1); yield* s.over(0.15, (k) => (m.b = 1 - k)); yield* s.over(0.2, (k) => (m.x = lerp(b, b - m.dir * 12, k))); v.mouse = null; })();
  }
  private also: Act | null = null;
  /** The side with more floor to it (and away from the Colonel, if he is here). */
  private room() { const h = this.h; if (h.here) return Math.sign(this.x - HIM.x) || 1; return Math.min(h.hi, h.v1) - this.x > this.x - Math.max(h.lo, h.v0) ? 1 : -1; }
  private spot(o: number) { let b = this.x + o * 60, bd = 1e9; for (const x of this.h.pillars) { const d = (x - this.x) * o; if (d < 30 || x < Math.max(this.h.lo, this.h.v0) + 30 || x > Math.min(this.h.hi, this.h.v1) - 30) continue; const q = Math.abs(d - 115); if (q < bd) { bd = q; b = x; } } return b; }
  /** The way out: the stair up, if it leads anywhere the Colonel is not; or another door. Never past him. */
  private *go(o: number): Act {
    const h = this.h, up = h.up, over = up ? HALLS[up.other] : undefined; this.going = true; const how = ask.way, past = (x: number) => atHim(h) && ((HIM.x - this.x) * (HIM.x - x) < 0 || Math.abs(HIM.x - x) < 44);
    if (up && over && over.n <= LAST && !past(up.x) && !over.here && Math.abs(HIM.y - over.y) > 60 && how !== "door" && (how === "stairs" || (Math.abs(up.x - this.x) < 190 && up.x > h.v0 && up.x < h.v1 && Math.random() < 0.6))) {
      yield* this.ride(up, over); if (!over.seen) return; // up there he takes the first door; if nobody can see up there, he is gone
      let d = over.doors[0]; for (const q of over.doors) if (!q.barred && (d.barred || Math.abs(q.x - this.x) < Math.abs(d.x - this.x))) d = q; yield* this.out(d); return; }
    let d: Door | null = null, bd = 1e9; for (const q of h.doors) { if (q.barred && !this.door.barred) continue; const a = Math.abs(q.x - this.x), e = a + (q === this.door ? 200 : 0) + ((q.x - this.x) * o < 0 ? 40 : 0) + (q.x < Math.max(h.lo, h.v0) || q.x > Math.min(h.hi, h.v1) ? 400 : 0) + Math.abs(a - 130) * 0.6 + (past(q.x) ? 900 : 0); if (e < bd) { bd = e; d = q; } }
    // (the only door is the one the Colonel is standing at: by the stairs, then)
    if (d && past(d.x)) for (const f of [h.down, h.up]) { const q = f && HALLS[f.other]; if (!f || !q || past(f.x)) continue; yield* this.ride(f, q); if (!q.seen) return; let e = q.doors[0]; for (const w of q.doors) if (!w.barred && (e.barred || Math.abs(w.x - this.x) < Math.abs(e.x - this.x))) e = w; d = e; break; }
    yield* this.out(d ?? this.door);
  }
  /** By a flight of stairs to another floor, up or down; he has to stoop where it goes through the stone. */
  private *ride(f: Flight, over: Hall): Act {
    const g = this.g, v = this.busy ? 34 : 28; yield* this.stomp(f.x, v); yield* this.turn(Math.sign(f.far - f.x) || 1); this.mode = "stair"; const len = Math.hypot(f.far - f.x, f.dy), y0 = this.y; let at = 0, on = 0;
    while (at < len) { on = Math.min(1, on + this.s.dt * 3); g.mv = on; const dx = 46 * on * (0.6 + 0.6 * Math.abs(Math.sin(g.ph))) * this.s.dt; at += dx; g.ph += (dx / 30) * TAU; const k = Math.min(1, at / len), up = f.dy < 0 ? k : 1 - k; this.x = lerp(f.x, f.far, k); this.y = y0 + f.dy * k; g.duck = 0.7 * clamp(Math.sin(clamp((up - 0.45) / 0.55) * Math.PI) * 2); yield; }
    this.h = this.s.h = over; this.y = 1.6; this.mode = "hall"; g.duck = 0;
  }

  // ---- to the Colonel
  /** The stair between this hall and the one he is in, if they are next to each other and it is not too far to go. */
  private flight(): Flight | null {
    const h = this.h, v = HALLS.find((q) => q && atHim(q)), f = !v ? null : h.up?.other === v.n ? h.up : h.down?.other === v.n ? h.down : null;
    return f && v && f.x > h.v0 + 10 && f.x < h.v1 - 10 && f.far > h.v0 && f.far < h.v1 && Math.abs(f.x - this.x) < 300 && Math.abs(f.far - HIM.x) > 80 && Math.abs(f.far - HIM.x) < 520 ? f : null;
  }
  /** He goes to find him: by the stairs if they are near, and otherwise by ways of his own (in at one door, out at another). */
  private *seek(o: number): Act {
    const s = this.s, g = this.g; this.busy = true;
    for (let i = 0; i < 5 && !this.met; i++) {
      yield* s.until(() => HALLS.some((q) => q && atHim(q)), 8); const v = HALLS.find((q) => q && atHim(q)); if (!v || !v.seen) break;
      if (v !== this.h) { const f = this.flight(); if (f) { yield* this.ride(f, v); if (atHim(v)) { const e = Math.sign(HIM.x - this.x) || 1, x0 = this.x; g.hang = 0.3; if ((HIM.x - this.x) * e > 165) yield* this.stomp(HIM.x - e * 150, 34, () => !atHim(v) || Math.abs(this.x - x0) > 46); } }
        else { this.going = true; let d = this.h.doors[0], bd = 1e9; for (const q of this.h.doors) { const e = Math.abs(q.x - this.x) + (q.barred ? 900 : 0) + (q.x < this.h.v0 + 20 || q.x > this.h.v1 - 20 ? 500 : 0) + ((q.x - this.x) * o < 0 ? 30 : 0); if (e < bd) { bd = e; d = q; } } yield* this.out(d); this.going = false; this.glint = -1; yield* s.wait(1.1);
          const w = HALLS.find((q) => q && atHim(q)) ?? v, d2 = doorBy(w); this.h = this.s.h = w; if (d2) this.door = d2; else this.door = w.doors[0]; yield* this.emerge(); const e = Math.sign(HIM.x - this.x) || 1; yield* this.see(-e); yield* s.wait(0.6); } }
      if (atHim(this.h)) yield* this.tribute();
    }
    if (!this.met) { yield* this.to({ hang: 0.7, nod: 0.6 }, 0.4); yield* s.wait(0.5); this.busy = this.met = true; yield* this.go(o); }
  }
  /** He was in the middle of asking, with his back to the answer. */
  private *caught(o: number): Act {
    const g = this.g, s = this.s; this.busy = true; yield* this.turn(0); yield* this.see(o); yield* this.to({ nod: 0.4 }, 0.15); yield* s.wait(0.5); yield* this.see(0); yield* this.to({ hang: 0.5, nod: 0.4 }, 0.16); yield* this.to({ up: 1, ears: 1, brow: 1, jaw: 1, tilt: 0.55 * o, hang: 0, nod: -0.2 }, 0.2); yield* this.over(0.6, (k) => (g.shake = Math.sin(k * Math.PI))); g.shake = 0; yield* s.wait(0.6); yield* this.seek(o);
  }
  /** The Colonel has walked in on him. */
  private *walkedIn(): Act {
    const o = Math.sign(HIM.x - this.x) || 1; yield* this.tribute(); if (this.met) return; if (this.toHim) { yield* this.seek(-o); return; } this.met = true; const g = this.g; yield* this.to({ hang: 0.5, nod: 0.5, brow: 0 }, 0.3); yield* this.s.wait(0.5); yield* this.go(-o);
  }
  /** Where to stop: between two doors, a respectful way from him, on this side of him. */
  private before(): number {
    const h = this.h, lo = Math.max(h.lo, h.v0) + 30, hi = Math.min(h.hi, h.v1) - 30, e = Math.sign(this.x - HIM.x) || 1, far = Math.abs(this.x - HIM.x), near = HIM.x + e * Math.max(95, Math.min(115, far)), own = (near > lo && near < hi) || far >= 95 ? near : this.x, stay = own === near || far > 70; let b = own, bd = 1e9;
    // (never past him, or through him, if there is floor to stand on this side; by the stairs there are no pillars)
    for (const x of h.pillars) { const d = Math.abs(x - HIM.x), over = Math.sign(x - HIM.x) !== e; if (d < 70 || x < lo || x > hi || (over && stay) || (!over && d > 190)) continue; const q = Math.abs(d - 120) + 0.3 * Math.abs(x - this.x) + (over ? 400 : 0); if (q < bd) { bd = q; b = x; } } return b;
  }
  /** The tribute, and then away. If he does not stay for it (before it begins), it does not take place: `met` says so. */
  private *tribute(): Act {
    const g = this.g, s = this.s, h = this.h, iron = this.kind === "mecha", n = h.n, here = () => atHim(h), side = () => Math.sign(HIM.x - this.x) || 1;
    // it is him. Whatever he had in hand (his own hands, it may be) stays up for a moment
    let o = side(); const mv = g.mv, up = g.up; g.shake = 0; g.back = false; yield* s.all(this.over(0.25, (k) => { g.mv = mv * (1 - k); this.size = lerp(this.size, 1, k); this.y = lerp(this.y, 1.6, k); this.seam *= 1 - k; this.scan *= 1 - k; }), this.see(o, 0.22));
    yield* this.to({ ears: 0, brow: 1, jaw: 0.7, nod: -0.4, tilt: 0, hang: 0 }, 0.12); yield* this.over(0.16, (k) => { this.y = 1.6 - Math.sin(k * Math.PI) * 3; this.x -= o * 12 * s.dt; }); dust(n, this.x, this.y + 1, 3); if (iron) for (let i = 0; i < 4; i++) grain(n, G.Spark, this.x + (Math.random() - 0.5) * 20, -46, (Math.random() - 0.5) * 50, -20, 0.5, 0.9);
    g.up = up; yield* s.wait(0.5); g.blink = 1; yield* s.wait(0.12); g.blink = 0; yield* this.to({ up: 0, jaw: 0, brow: 0.4 }, up > 0.2 ? 0.16 : 0.2); yield* s.wait(0.25);
    // up to a respectful distance; and if he is still on his way somewhere, after him
    for (let i = 0; i < 4 && here(); i++) { const x = this.before(), at = HIM.x; if (Math.abs(x - this.x) > 3) yield* this.stomp(x, 26, () => !here() || Math.abs(HIM.x - at) > 24); if (Math.abs(HIM.x - at) < 24) { if (HIM.still > 0.15) break; } yield* s.wait(0.2); }
    if (!here()) return; this.met = true; o = side(); yield* this.turn(o, 0.35); const stay = (t: number) => s.until(() => !here(), t);
    // to his full height; a fist on the heart; a bow from the waist
    yield* this.to({ nod: -0.5, ears: 0, brow: 0.2, heart: 1 }, 0.5); yield* stay(0.35); yield* this.to({ bow: 1, nod: 0.5, ears: 0.5 }, 0.9); if (!iron) g.blink = 1; yield* stay(0.45); g.blink = 0; yield* this.to({ bow: 0, nod: 0, ears: 0.1 }, 0.6);
    // and that is not enough. Down on one knee; his hands out, empty; his head low
    yield* s.all(this.to({ kneel: 1 }, 0.75), this.to({ heart: 0 }, 0.45)); dust(n, this.x - o * 4, this.y + 1, 6, 1.3); if (iron) for (let i = 0; i < 6; i++) grain(n, G.Steam, this.x - o * 8, -8, -o * (6 + Math.random() * 12), -8 - Math.random() * 8, 0.9, 1.8);
    yield* this.to({ offer: 1 }, 0.55); if (here()) { yield* s.all(this.to({ bow: 1, ears: 0.9, nod: 0.6 }, 0.7), this.to({ lift: 1 }, 0.95)); if (!iron) g.blink = 1;
      yield* this.to({ gift: 1 }, 0.7); let t = 0; yield* s.until(() => { t += s.dt; g.gift = 1; this.reply = here() && HIM.still > 0.8 ? ease(Math.min(clamp((t - 0.35) / 0.4), clamp((1.75 - t) / 0.4))) : 0; return !here(); }, 1.8); this.reply = 0;
      // it is given: it goes up, and is not there any more
      const [gx, gy] = offered(g, 0, -16.6); yield* this.over(0.6, (k) => { g.gift = 1 - k; if (iron) g.salute = k; if (Math.random() < s.dt * 14) grain(n, iron ? G.Glint : G.Spark, this.x + gx + (Math.random() - 0.5) * 6, gy - 8 - k * 10, (Math.random() - 0.5) * 6, -16, 0.8, 1); }); g.gift = g.salute = 0; }
    g.blink = 0; const left = !here(); yield* s.all(this.to({ lift: 0, bow: 0, nod: 0, ears: 0.1 }, 0.6), this.to({ offer: 0 }, 0.7)); yield* this.to({ kneel: 0 }, 0.75);
    if (left) { yield* this.see(-o); yield* s.wait(0.4); } else { yield* this.to({ nod: 0.6 }, 0.25); yield* s.wait(0.25); yield* this.to({ nod: 0 }, 0.25); }
    // the way he came, without looking back
    yield* this.go(-o);
  }
  /** In at a door, stooping, his back to us; and it closes. */
  private *out(d: Door): Act {
    const g = this.g, s = this.s; yield* this.stomp(d.x, this.met ? 24 : this.busy ? 34 : 26); this.door = d; g.back = true; yield* s.all(this.to({ turn: 1, face: 1, hang: 0, nod: 0 }, 0.45), this.over(0.45, (k) => (this.seam = ease(k))));
    const f0 = this.fit, y0 = this.y, s0 = this.size; yield* this.over(0.75, (k) => { this.size = lerp(s0, f0, ease(k)); this.y = lerp(y0, 0.2, k); g.mv = 0.7 * Math.min(1, k * 4); g.ph += s.dt * 6; g.duck = g.ears = ease(k * 1.4); }); this.mode = "door"; this.k = 1;
    yield* this.over(1.5, (k) => { this.k = 1 - k; g.ph += s.dt * 6.4; g.mv = 0.7; }); this.glint = -1; g.mv = 0; yield* this.over(0.9, (k) => (this.seam = 1 - ease(k)));
  }

  draw(c: C) {
    const d = this.door, h = this.h; if (this.mouse && this.mouse.size) show(c, this.mouse); if (this.mode === "stair") return;
    if (this.mode !== "door") { if (this.seam > 0.01) this.passage(c, d, h, () => {}); this.him(c, this.x, this.y); return; }
    this.passage(c, d, h, () => { const f = ease(this.k); if (this.glint >= 0) { c.globalAlpha = 1; this.size = this.fit * lerp(0.74, 1, f); this.him(c, d.x, lerp(-3.4, 0.2, f)); } });
  }
  stair(c: C) { if (this.mode === "stair") this.him(c, this.x, this.y); }
  private him(c: C, x: number, y: number) { c.save(); c.translate(x, y); c.scale(this.size, this.size); if (this.kind === "mecha") mecha(c, this.g, this.scan, this.sweep); else anubis(c, this.g); c.restore(); }
  /** The inside of a doorway while the door at the far end of it stands open: only light, and what is in the way of it. */
  private passage(c: C, d: Door, h: Hall, inside: () => void) {
    const w = d.half, t = -d.h, sm = this.seam, cold = h.alien >= 0.65; c.save(); c.beginPath(); c.moveTo(d.x - w, 0.4); c.lineTo(d.x - w, t + w); c.arc(d.x, t + w, w, Math.PI, 0); c.lineTo(d.x + w, 0.4); c.closePath(); c.clip();
    // the far door, smaller and a step up; its two leaves draw apart
    const iw = w * 0.56, it = t * 0.8, ib = -4.4, open = iw * sm; if (sm > 0.01) { const g = c.createLinearGradient(d.x - open, 0, d.x + open, 0), a = d.lit ? "255,255,246" : cold ? "96,214,206" : "214,116,52", m = d.lit ? 0.9 : 0.75; g.addColorStop(0, `rgba(${a},0)`); g.addColorStop(0.22, `rgba(${a},${m * 0.8})`); g.addColorStop(0.5, `rgba(${a},${m})`); g.addColorStop(0.78, `rgba(${a},${m * 0.8})`); g.addColorStop(1, `rgba(${a},0)`); c.fillStyle = g; c.fillRect(d.x - open, it, open * 2, ib - it); c.globalAlpha = 0.35 * sm; c.beginPath(); c.moveTo(d.x - open, ib); c.lineTo(d.x + open, ib); c.lineTo(d.x + open * 1.8, 0.4); c.lineTo(d.x - open * 1.8, 0.4); c.fill(); c.globalAlpha = 1; }
    if (this.mode !== "door" || sm > 0.34) inside();
    // the depth of the passage lies between him and us
    if (this.mode === "door") { const k = 1 - ease(this.k * 1.15); c.globalAlpha = k * (this.glint < 0 ? sm : lerp(1, d.lit ? 0.5 : 0.8, Math.min(1, this.glint))) * Math.min(1, sm * 3); if (k > 0.01) { c.fillStyle = d.lit ? "#f6d68c" : "#0b0910"; c.fillRect(d.x - w, t, w * 2, -t + 1); } c.globalAlpha = 1;
      if (this.glint > 0 && !this.g.back && this.g.blink < 0.5 && k > 0.02 && !d.lit && this.kind === "anubis") { const sz = this.size, y = lerp(-3.4, 0.2, ease(this.k)) - 47.6 * sz; c.globalAlpha = Math.min(1, this.glint) * Math.min(1, k * 2); c.fillStyle = "#ffbf4a"; for (const e of [-1, 1]) { c.beginPath(); c.ellipse(d.x + e * 3.05 * sz, y, 1.3 * sz, 1 * sz, 0, 0, TAU); c.fill(); } c.globalAlpha = 1; } }
    c.restore();
  }
}

// ------------------------------------------------------------------ when, and where

let visit: Visit | null = null, asked: Guest | null = null, askedHim = false, ready = 0, looked = 0;
const ask = { way: "" };
/** Which of a hall's doors he could come by: on the screen, not barred, clear of the stairs; the ones with floor to one side. */
function doorIn(h: Hall, any = false): Door | null {
  const lo = Math.max(h.lo, h.v0) + 24, hi = Math.min(h.hi, h.v1) - 24; let n = 0, b: Door | null = null;
  for (const d of h.doors) { if (d.x < lo || d.x > hi || (d.barred && !any) || Math.max(hi - d.x, d.x - lo) < 100) continue; if (h.here && Math.abs(d.x - HIM.x) < 100) continue; if (Math.random() < 1 / ++n) b = d; } return b;
}
/** The highest floor he comes to (the Apex has its own business), and the first of those where the ship sends its machine instead, as a rule. */
const LAST = 8, SHIP = 6;
const free = (h: Hall) => h.clear && !h.here && Math.abs(himY(h)) > 90;
/** Is he on this floor (not on a stair, or running past)? */
const atHim = (h: Hall) => h.seen && Math.abs(himY(h)) < 3;
/** A door of his own floor to come out of: not next to him, not far from him, not barred if that can be helped. */
function doorBy(h: Hall): Door | null {
  let b: Door | null = null, bd = 1e9; for (const d of h.doors) { const a = Math.abs(d.x - HIM.x), e = Math.abs(a - 175) + (a < 85 ? 600 : 0) + (d.barred ? 250 : 0) + (d.x < Math.max(h.lo, h.v0) + 24 || d.x > Math.min(h.hi, h.v1) - 24 ? 500 : 0); if (e < bd) { bd = e; b = d; } } return b;
}
type Place = { h: Hall; d: Door };
/** For a visit to him: a floor next to his with the stair on the screen, and a door not far from it; else his own floor. */
function toHim(kind: Guest | null): Place | null {
  const v = HALLS.find((h) => h && atHim(h)); if (!v) return null; let b: Place | null = null, bd = 1e9;
  for (const [f, o] of [[v.up, 1], [v.down, 0]] as const) { const h = f && HALLS[f.other]; if (!f || !h || h.n > LAST || !free(h) || (kind === "mecha" && h.n < SHIP && v.n >= SHIP)) continue; const x = f.far, near = f.x > h.v0 + 10 && f.x < h.v1 - 10 && x > h.v0 + 10 && x < h.v1 - 10 && Math.abs(f.x - HIM.x) > 80 && Math.abs(f.x - HIM.x) < 520;
    for (const d of h.doors) { if (d.barred || d.x < Math.max(h.lo, h.v0) + 24 || d.x > Math.min(h.hi, h.v1) - 24) continue; const e = (near ? Math.abs(Math.abs(d.x - x) - 190) : 400 + Math.random() * 200) + o; if (e < bd) { bd = e; b = { h, d }; } } }
  if (b) return b; const d = doorBy(v); return d ? { h: v, d } : null;
}
function find(ok: (h: Hall) => boolean): Place | null { const a: Place[] = []; for (const h of HALLS) if (h && h.n <= LAST && free(h) && ok(h)) { const d = doorIn(h); if (d) a.push({ h, d }); } return a.length ? a[Math.floor(Math.random() * a.length)] : null; }
/** The same, but somebody has asked for him: any floor there is, and as a last resort the Colonel's own. */
function must(kind: Guest): Place | null {
  const a = (kind === "mecha" ? find((h) => h.n >= SHIP) : null) ?? find(() => true); if (a) return a;
  const on = HALLS.filter((h): h is Hall => !!h?.seen).sort((p, q) => +p.here - +q.here);
  for (const any of [false, true]) for (const h of on) { const d = doorIn(h, any); if (d) return { h, d }; }
  let b: Place | null = null, bd = -1e9; for (const h of on) for (const d of h.doors) { const v = Math.abs(d.x - HIM.x) + (h.here ? 0 : 500) - (d.x < h.v0 || d.x > h.v1 ? 2000 : 0); if (v > bd) { b = { h, d }; bd = v; } } return b;
}

/**
 * Shows the visit now: on the map within a second or two, or as soon as it is next opened. For the developer menu and
 * ?anubis=1 (or mecha, tribute, mecha-tribute). With `tribute` he comes all the way to the Colonel. It may be called again and again (he starts afresh), wherever the player has got to, and has
 * nothing to do with when he comes of himself.
 */
export function summonAnubis(kind: Guest = "anubis", tribute = false): void { asked = kind; askedHim = tribute; ready = 0; }

export const visitor = {
  /** Set by maplife.ts: what a footfall of his does to a hall. */
  shake: (_n: number, _now: number) => {},
  /** The map has been away: so has he. */
  away() { visit = null; ready = 0; },
  tick(dt: number, now: number) {
    ready += dt;
    if ((looked -= dt) < 0) { looked = 1; rarity.count(); }
    if (asked) { const q = ready < 0.6 ? null : askedHim ? toHim(asked) : must(asked); if (q) { visit = new Visit(q.h, q.d, !askedHim && q.h.here, asked, askedHim); asked = null; } }
    else if (!visit && ready > 4 && Math.random() < dt / 22 && rarity.due()) { const him = rarity.him, t = him ? toHim(null) : null, q = him ? (t && t.h.n <= LAST ? t : null) : find(() => true); if (q) { rarity.came(); visit = new Visit(q.h, q.d, false, q.h.n >= SHIP && Math.random() < 0.8 ? "mecha" : "anubis", him); } }
    if (visit) { visit.tick(dt, now); if (visit.done) { visit = null; ready = 0; } }
  },
  get visit() { return visit; },
  /** While he is being paid his respects: which way that is (-1, 1), and how far he bows in return. Nothing if he is on the move. */
  answer(): { side: number; bow: number } | null { return visit && visit.met && visit.reply > 0.001 && HIM.still > 0.3 ? { side: Math.sign(visit.x - HIM.x) || 1, bow: visit.reply } : null; },
};
/** The hall he is in, if he is anywhere. */
export const godHall = (): Hall | null => visit?.h ?? null;
export const drawVisitor = (c: C) => visit?.draw(c);
export const drawVisitorOver = (c: C) => visit?.stair(c);
try { const q = new URLSearchParams(location.search).get("anubis"); if (q === "door" || q === "stairs") ask.way = q; } catch { /* no address: nothing asked */ }
