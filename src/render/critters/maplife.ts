// What goes on in the halls of the map besides the bugs of scenes.ts: the small everyday business of each floor, the
// few things that are always there (chinks, drips, a patch on the Engine), how they take notice of him, and the
// director who lets one little drama (mapdrama.ts) play at a time, with quiet between. Anubis is in anubis.ts.
import { isDevBuild } from "../../devmode";
import { save } from "../../save";
import { rng } from "../theme";
import { drawVisitor, drawVisitorOver, godHall, summonAnubis, visitor } from "./anubis";
import { BLACK, CAT, LINEN, TAWNY, cat, crab, eyes, frog, hedgehog, mender, mouse, orb } from "./mapcast";
import { DRAMAS, Drama, PATCH, hops, lick, patch, patchesOf } from "./mapdrama";
import { Act, C, G, HALLS, HIM, Hall, OUTSIDE, Pup, Stage, TAU, clamp, drawGrains, dust, ease, grain, himTo, himY, lerp, mini, show, small, SMALL, stepGrains, stir } from "./mapstage";
import { DUEL, HEIGHT, asked, seldom } from "./duel";
import { MOOD, hallCount, hallDuel, hallDuelAt, hallQuake } from "./scenes";

const rnd = (a: number, b: number) => a + Math.random() * (b - a), pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const mend = () => { PATCH.x = NaN; PATCH.sag = 0; PATCH.a = PATCH.b = true; };

// ------------------------------------------------------------------ something going on

/** A story in progress, and what ends it early. */
class Run {
  readonly s: Stage; private g: Act; fled = false; done = false;
  constructor(readonly name: string, readonly d: Drama, h: Hall, at: number) { this.s = new Stage(h); this.s.at = at; this.g = d.play(this.s); }
  /** Something has frightened them: whatever they were at, they end it now, each in the way the story knows. */
  fright() { if (this.fled) return; this.fled = true; this.s.bold = true; this.s.tick = null; for (const p of this.s.cast) if (!p.thing && !p.wing) p.fall = true; this.g = this.d.flee ? this.d.flee(this.s) : this.s.scatter(); }
  step(dt: number, now: number) {
    // (small legs are quick: a little more time goes by for them)
    dt *= 1.3; const s = this.s; s.dt = dt; s.now = now; s.t += dt;
    if (this.d.near && !this.fled && !s.bold) for (const p of s.cast) if (p.on && himTo(s.h, p.x, Math.min(0, p.y)) < this.d.near * 1.5 * (0.42 + 1.1 * HIM.alarm * (this.d.nerve ?? 1))) { this.fright(); break; }
    try { if (this.g.next().done) this.done = true; s.tick?.(); } catch (e) { this.done = true; if (isDevBuild()) console.warn("map life:", this.name, e); }
    for (const p of s.cast) { p.step(dt); if (p.held) p.held.t += dt; }
    if (this.d.bugs && save.noBugs) this.done = true;
    if (this.done) { if (this.name === "repair") mend(); s.cast.length = 0; }
  }
  draw(c: C, over: boolean) { if (!over) this.s.back?.(c); for (const p of this.s.cast) if (p.over === over) show(c, p); }
}

// ------------------------------------------------------------------ everyday life, floor by floor

const near = (s: Stage, p: Pup, d: number) => himTo(s.h, p.x) < d;
/** Is he on this floor, standing about, and is there a clear way along the floor to him? */
const idleHim = (s: Stage, p: Pup, sec = 2.5, far = 190) => HIM.still > sec && Math.abs(himY(s.h)) < 3 && Math.abs(HIM.x - p.x) < far && HIM.x > s.h.lo - 20 && HIM.x < s.h.hi + 20;
/** The side of him to come up on. */
const beside = (p: Pup, d: number) => HIM.x + (Math.sign(p.x - HIM.x) || 1) * d;

const DAILY: Record<string, Drama> = {
  // a jerboa in from the desert: two bounds and a look about
  jerboa: { floors: [0], half: 40, near: 55, nerve: 1.4, at: (h) => -h.half + rnd(120, 260), *play(s) {
    const j = s.add(mouse); j.e = 1; j.run = 90; s.as.j = j; j.x = OUTSIDE(s.h).x - 26; j.dir = 1;
    while (j.x < s.at - 6) { yield* s.hop(j, Math.min(s.at, j.x + rnd(17, 26)), 9, 0.34); if (Math.random() < 0.4) { yield* s.over(0.2, (k) => (j.a = k)); yield* s.wait(rnd(0.6, 1.6)); j.look = -1; yield* s.wait(0.3); j.look = 0; j.a = 0; } yield* s.wait(rnd(0.12, 0.5)); }
    yield* s.over(0.2, (k) => (j.a = k)); yield* s.over(2.4, (k) => { j.look = Math.sin(k * 14) * 0.4; }); j.a = 0; yield* bound(s, j, 1); },
    *flee(s) { const j = s.as.j; j.a = 0; j.fear = 1; yield* s.hop(j, j.x, 11, 0.32); j.fear = 0; yield* bound(s, j, 1.6); } },
  // the cat of the house: crosses the hall as if it had been sent for; if he stands about, his boots are looked into
  stroll: { floors: [1, 2], half: 40, *play(s) {
    const k = s.add(cat(s.h.n === 2 ? BLACK : TAWNY)); k.run = 78; k.stride = 15; k.long = 26; k.pose(CAT.stand, 9, true); const w = s.way(s.at, ["door"]); yield* s.enter(k, w, s.at, 20, 13, 26);
    if (idleHim(s, k)) yield* boots(s, k); else { k.pose(CAT.sit, 6); yield* s.wait(rnd(0.7, 1.4)); if (Math.random() < 0.6) { k.pose(CAT.wash, 7); yield* lick(s, k, rnd(1.5, 3)); k.pose(CAT.sit, 7); } yield* watch(s, k, rnd(2, 6)); if (idleHim(s, k)) yield* boots(s, k); }
    k.look = 0; k.pose(CAT.stand, 6); yield* s.wait(0.4); yield* s.leave(k, s.way(k.x, ["door"], pick([-1, 1])), 21, 13, 26); },
    *flee(s) { const k = s.cast[0]; if (!k) return; k.look = 0; k.pose(CAT.stand, 14); yield* s.scatter(); } },
  // the polished floor throws the torchlight about; the cat has views on that
  glint: { floors: [2], half: 55, near: 34, nerve: 0.8, *play(s) {
    const k = s.add(cat(BLACK)); s.as.k = k; k.run = 70; k.stride = 15; k.long = 26; k.pose(CAT.stand, 9, true); let gx = s.at + 20, gy = -9, ga = 0, ph = 0; const from = s.way(s.at - 30, ["door"], -1);
    s.back = (c) => { if (ga < 0.02) return; c.save(); c.globalCompositeOperation = "lighter"; c.translate(gx, gy); c.rotate(Math.sin(ph) * 0.3); c.globalAlpha = ga * (0.75 + 0.25 * Math.sin(ph * 7)); c.fillStyle = "rgba(255,226,150,.22)"; c.beginPath(); c.ellipse(0, 0, 8, 4.2, 0, 0, TAU); c.fill(); c.fillStyle = "rgba(255,240,200,.5)"; c.beginPath(); c.ellipse(0, 0, 4.4, 2, 0, 0, TAU); c.fill(); c.restore(); };
    s.tick = () => { ph += s.dt; }; yield* s.all(s.enter(k, from, s.at - 16, 20, 13, 26), s.over(1.2, (q) => (ga = q))); k.pose(CAT.stalk, 7); yield* s.over(1.6, (q) => { gx = s.at + 20 + Math.sin(q * 5) * 6; gy = -9 + Math.sin(q * 8) * 2; k.rot = Math.sin(s.t * 13) * 0.012; }); k.rot = 0;
    for (let i = 0; i < 3; i++) { const o = Math.sign(gx - k.x) || 1, to = gx - o * 11; k.pose(CAT.leap, 20); const x0 = gx; const slip = s.over(0.5, (q) => { if (q > 0.72) { gx = lerp(x0, x0 + (i === 1 ? -o * 34 : o * 17), ease((q - 0.72) / 0.28)); gy = i === 2 ? -30 : -8; } }); yield* s.all(s.hop(k, to, 7 + i * 2, 0.42), slip); k.pose(CAT.stalk, 14); yield* s.wait(0.5); k.dir = Math.sign(gx - k.x) || 1; yield* s.wait(0.4); }
    // up the wall with it, where a cat of any standing would not follow
    k.pose(CAT.sit, 6); k.look = -0.6; const x0 = gx; yield* s.over(1.6, (q) => { gy = lerp(-30, -74, ease(q)); gx = x0 + Math.sin(q * 5) * 8; ga = 1 - q * q; }); ga = 0; k.look = 0; yield* s.wait(0.5); k.pose(CAT.wash, 7); yield* lick(s, k, 1.6); k.pose(CAT.stand, 7); yield* s.wait(0.3); yield* s.leave(k, s.way(k.x, ["door"]), 20, 13, 26); },
    *flee(s) { const k = s.as.k, b = s.back; k.look = k.rot = k.z = 0; k.pose(CAT.stand, 14); let a = 1; s.back = (c) => { if (a <= 0) return; c.save(); c.beginPath(); c.rect(s.at - 90, -120 * a, 180, 124); c.clip(); b?.(c); c.restore(); }; yield* s.all(s.over(0.25, (q) => (a = 1 - q)), s.scatter()); } },
  // a mouse from one chink to another, with something to see to; it stops dead for him, and then does not
  errand: { floors: [1, 2, 3, 4, 6], half: 45, near: 30, nerve: 1.8, *play(s) {
    const m = s.add(mouse); m.run = 78; m.stride = 5; m.long = 9; m.d = s.h.n === 6 ? 1 : 0; const w = s.way(s.at, ["chink"]), o = Math.sign(s.at - w.x) || 1; yield* s.enter(m, w, w.x + o * 14, 26, 5, 10); const end = s.way(s.at + o * 20, ["chink", "door"], o), to = end.x - o * 12;
    while ((to - m.x) * o > 4) { yield* s.go(m, Math.min(to * o, (m.x + o * rnd(18, 40)) * o) * o, 44, 5); if (near(s, m, 80)) { m.fear = 1; yield* s.wait(0.7); m.fear = 0; } else if (Math.random() < 0.5) { yield* s.over(0.15, (k) => (m.a = k)); yield* s.wait(rnd(0.4, 1.3)); m.a = 0; } else yield* s.wait(rnd(0.1, 0.5)); } yield* s.leave(m, end, 44, 5, 10); },
    *flee(s) { const m = s.cast[0]; if (!m) return; m.a = m.fear = 0; yield* s.scatter(); } },
  // a frog, for the damp. He waits for something to happen; when it is the Colonel, he goes
  frog: { floors: [3], half: 40, near: 42, *play(s) {
    const f = s.add(frog), w = s.way(s.at, ["door"]), o = Math.sign(s.at - w.x) || 1; s.as.f = f; f.x = w.x - o * (w.half + 12); f.y = 0.2; f.cx = w.x - o * w.half; f.cs = -o; f.dir = o;
    while ((s.at - f.x) * o > 4) { yield* s.hop(f, f.x + o * Math.min(19, (s.at - f.x) * o), 7, 0.36); if ((f.x - f.cx) * o > 13) { f.cx = NaN; f.y = 2; } yield* s.wait(rnd(0.3, 0.9)); } f.cx = NaN; f.y = 2; yield* s.wait(rnd(2, 5)); f.fear = 1; yield* s.wait(0.4); f.fear = 0; f.blink = 1; yield* s.wait(0.25); f.blink = 0; yield* s.wait(rnd(1, 4)); yield* hops(s, f); },
    *flee(s) { const f = s.as.f; f.z = f.fear = f.blink = 0; if (!isNaN(f.cx)) { yield* s.leave(f, s.way(f.x, ["door"]), 60, 12, 14); return; } yield* hops(s, f, 1.8); } },
  // a hedgehog about its rounds: a ball while he is near
  rounds: { floors: [4], half: 45, near: 46, nerve: 0.7, *play(s) {
    const g = s.add(hedgehog); s.as.g = g; const w = s.way(s.at, ["door", "chink"]), o = Math.sign(s.at - w.x) || 1; yield* s.enter(g, w, s.at, 13, 6, 10); yield* s.wait(0.4); for (let i = 0; i < 2; i++) { g.look = 0.5; yield* s.wait(rnd(0.5, 1.2)); g.look = -0.4; yield* s.wait(0.5); g.look = 0; yield* s.go(g, clamp(g.x + pick([-1, 1]) * 14, s.h.lo, s.h.hi), 11, 6); } yield* s.leave(g, s.way(g.x, ["door", "chink"], o), 15, 6, 10); },
    *flee(s) { const g = s.as.g; g.look = 0; if (!isNaN(g.cx)) { yield* s.leave(g, s.way(g.x), 30, 6, 10); return; } g.mv = 0; yield* s.over(0.2, (k) => (g.a = k)); g.fear = 0.8; yield* s.until(() => himTo(s.h, g.x) > 66, 12); g.fear = 0; yield* s.over(0.4, (k) => (g.a = 1 - 0.7 * k)); g.look = 0.4; yield* s.wait(0.6); yield* s.over(0.3, (k) => (g.a = 0.3 * (1 - k))); g.look = 0; yield* s.leave(g, s.way(g.x), 26, 6, 10); } },
  // a crab with a gem for a house: when he comes, there is only the gem
  house: { floors: [5], bugs: true, half: 45, near: 48, *play(s) {
    const a = s.add(crab); s.as.a = a; a.a = pick([0, 1, 2]); a.e = Math.random() < 0.5 ? 1 : 0; const w = s.way(s.at, ["door"]), o = Math.sign(s.at - w.x) || 1; yield* s.enter(a, w, s.at, 13, 6, 15); a.look = 1; yield* s.wait(0.6); a.look = -1; yield* s.wait(0.5); a.look = 0; for (let i = 0; i < 3; i++) yield* s.over(0.25, (k) => (a.d = Math.sin(k * Math.PI) * 0.6)); yield* s.wait(rnd(0.5, 2)); yield* s.leave(a, s.way(a.x + o * 20, ["door", "chink"], o), 14, 6, 15); },
    *flee(s) { const a = s.as.a; a.mv = a.look = a.d = 0; yield* s.over(0.15, (k) => (a.b = k)); yield* s.until(() => himTo(s.h, a.x) > 70, 14); yield* s.over(0.5, (k) => (a.b = 1 - k * 0.5)); yield* s.wait(0.5); yield* s.over(0.2, (k) => (a.b = 0.5 * (1 - k))); yield* s.leave(a, s.way(a.x, ["door", "chink"]), 24, 6, 15); } },
  // a kitten in linen. It was told to lie still, and lies still whenever anybody looks
  kitten: { floors: [6], half: 45, near: 58, nerve: 1.2, *play(s) {
    const k = s.add(cat(LINEN)); s.as.k = k; k.size = 0.8; k.long = 22; k.pose(CAT.stiff, 9, true); const w = s.way(s.at, ["door"]); const go = s.enter(k, w, s.at, 11, 9, 21); while (!go.next().done) { k.rot = Math.sin(k.ph) * 0.09; yield; } k.rot = 0; k.pose(CAT.sit, 3); yield* s.wait(1); k.pose(CAT.wash, 3); yield* lick(s, k, 1.3); k.pose(CAT.stiff, 4); yield* s.wait(1); const out = s.leave(k, s.way(k.x, ["door"]), 12, 9, 21); while (!out.next().done) { k.rot = Math.sin(k.ph) * 0.09; yield; } },
    *flee(s) { const k = s.as.k; k.mv = k.look = 0; if (!isNaN(k.cx)) { yield* s.leave(k, s.way(k.x), 40, 9, 21); return; } k.pose(CAT.stiff, 20); k.blink = 1; const r = k.rot; yield* s.wait(0.12); yield* s.over(0.4, (q) => { k.rot = lerp(r, -1.5, q * q); k.x += k.dir * 5 * s.dt; k.z = 3.4 * q * q; }); dust(s.h.n, k.x, 2, 5); yield* s.until(() => himTo(s.h, k.x) > 80, 16); yield* s.wait(0.7); k.blink = 0; yield* s.wait(0.5); yield* s.over(0.5, (q) => { k.rot = -1.5 * (1 - ease(q)); k.z = 3.4 * (1 - q); }); k.z = k.rot = 0; const out = s.leave(k, s.way(k.x), 22, 9, 21); while (!out.next().done) { k.rot = Math.sin(k.ph) * 0.1; yield; } } },
  // the Engine's mender with its brush; and if somebody stands about in dusty boots
  sweep: { floors: [7], half: 45, *play(s) {
    const m = s.add(mender); m.run = 50; m.stride = 8; m.long = 14; const w = s.way(s.at, ["door"]), o = Math.sign(s.at - w.x) || 1, n = s.h.n; yield* s.enter(m, w, s.at - o * 10, 17, 8, 15); m.b = 1; let v = 0;
    const go = s.go(m, clamp(s.at + o * 30, s.h.lo, s.h.hi), 9, 8); while (!go.next().done) { if ((v += s.dt) > 0.4) { v = 0; dust(n, m.x + m.dir * 11, 2, 2, 0.5); } if (near(s, m, 34) && HIM.v > 20) { m.mv = 0; m.blink = 1; m.look = Math.sign(HIM.x - m.x) * m.dir; yield* s.wait(0.5); m.blink = 0; } yield; } m.look = 0;
    if (idleHim(s, m, 2)) { m.b = 0; m.glow = 1; yield* s.wait(0.5); yield* s.go(m, beside(m, 23), 24, 8); m.dir = Math.sign(HIM.x - m.x) || 1; m.look = 1; yield* s.wait(0.8); m.look = 0; m.b = 1; m.y = 3; yield* s.until(() => { if (Math.random() < s.dt * 5) grain(n, G.Glint, HIM.x + rnd(-6, 6), rnd(-3, 1), 0, 0, 0.5, 2); return HIM.v > 5; }, 3); m.glow = 0; m.b = 0; m.look = -0.6; yield* s.wait(0.8); m.look = 0; }
    yield* s.wait(0.4); m.b = 0; yield* s.leave(m, s.way(m.x, ["door"]), 19, 8, 15); } },
  // an eye on its beat. It takes an interest in him, at a distance it thinks discreet
  beat: { floors: [8, 9], half: 45, *play(s) {
    const e = s.add(orb), w = s.way(s.at, ["door"]), o = Math.sign(s.at - w.x) || 1; e.wing = true; e.x = w.x - o * (w.half + 8); e.y = -30; e.cx = w.x - o * w.half; e.cs = -o; const fly = s.fly(e, s.at, -34, 26, 2); while (!fly.next().done) { if ((e.x - e.cx) * o > 9) e.cx = NaN; yield; } e.cx = NaN; let t = 0, g = 0, a = s.at; const L = rnd(9, 18);
    while (t < L) { // round about; or, if he is here, where he goes
      t += s.dt; let tx = a, ty = -36; if (Math.abs(himY(s.h)) < 40 && Math.abs(HIM.x - e.x) < 230) { const sd = Math.sign(e.x - HIM.x) || 1; tx = clamp(HIM.x + sd * 52, s.h.lo, s.h.hi); ty = HIM.still > 2 ? -44 + Math.sin(t * 1.3) * 6 : -38; e.dir = -sd; e.look = 0.4; if (himTo(s.h, e.x) < 30) { ty = -78; e.fear = 1; } else e.fear = Math.max(0, e.fear - s.dt); e.a = 1; } else { if ((g -= s.dt) < 0) { g = rnd(1.5, 3.5); a = clamp(e.x + rnd(-70, 70), s.h.lo + 20, s.h.hi - 20); } e.look = Math.sin(t * 2) * 0.6; if (Math.abs(a - e.x) > 4) e.dir = Math.sign(a - e.x); }
      const k = Math.min(1, s.dt * 1.7); e.x += clamp((tx - e.x) * k, -75 * s.dt, 75 * s.dt); e.y += (ty - e.y) * k; yield; }
    e.look = e.fear = 0; yield* s.flyOff(e, 32); } },
};
/** Out over the sill into the night, by leaps. */
function* bound(s: Stage, j: Pup, v: number): Act { while (j.x > -s.h.half - 12) { yield* s.hop(j, j.x - 24, 10, 0.34 / v); yield* s.wait(0.12 / v / v); } s.drop(j); }
/** Sitting and seeing what there is; it follows him with its eyes. */
function* watch(s: Stage, k: Pup, sec: number): Act { yield* s.over(sec, () => { if (Math.abs(himY(s.h)) < 40 && Math.abs(HIM.x - k.x) > 14) k.dir = Math.sign(HIM.x - k.x); }); }
/** To his feet, a thorough sniff at his boots, and a seat beside them; and if he goes, some way after him. */
function* boots(s: Stage, k: Pup): Act {
  k.pose(CAT.stand, 7); yield* s.wait(0.3); const go = s.go(k, beside(k, 27), 24, 13); while (!go.next().done) { if (HIM.v > 5) break; yield; } k.mv = 0; k.dir = Math.sign(HIM.x - k.x) || 1; k.y = 3.2;
  if (HIM.still > 1) { k.pose(CAT.reach, 6); yield* s.over(2, () => { k.look = Math.sin(s.t * 8) * 0.18; if (HIM.v > 5) k.pose(CAT.stand, 9); }); k.pose(CAT.sit, 5); k.look = -0.6; yield* s.until(() => HIM.v > 5, 6); k.look = 0; }
  if (HIM.v > 5 || HIM.still < 1) for (let t = 0, v = 0; t < 7 && Math.abs(himY(s.h)) < 3; t += s.dt) { const d = HIM.x - k.x, a = Math.abs(d); k.pose(CAT.stand, 9); v += ((a > 34 ? Math.min(62, a) : 0) - v) * Math.min(1, s.dt * 5); if (v < 2 && HIM.still > 1.5) break; if (a > 6) k.dir = Math.sign(d); const nx = clamp(k.x + k.dir * v * s.dt, s.h.lo, s.h.hi); k.ph += (Math.abs(nx - k.x) / 14) * TAU; k.x = nx; k.mv = clamp(v / 14); yield; }
  k.mv = 0; k.y = 2; k.pose(CAT.sit, 6); yield* s.wait(1.4);
}

// ------------------------------------------------------------------ what is always there

/** The fixed small things of one hall, and their clocks. */
class Place {
  readonly chinks: Path2D[]; readonly rubble: Path2D; readonly spots: number[];
  clock = [0, 0, 0, 0]; heap = 0; hum: number[]; up: number[];
  eye = new Pup(() => {}); eyeAt = -1; eyeT = 6;
  daily: Run | null = null; wait = rnd(6, 70); last: Record<string, number> = {};
  constructor(readonly h: Hall) {
    const R = rng(5200 + h.n * 77); this.rubble = new Path2D();
    this.chinks = h.chinks.map((w) => { // each broken in its own way, with its own few crumbs of stone
      const p = new Path2D(), k = w.half, n = 5 + Math.floor(R() * 3); p.moveTo(w.x - k, 0.4); for (let i = 1; i < n; i++) { const u = i / n; p.lineTo(w.x - k + u * 2 * k + (R() - 0.5) * 0.9, -(Math.sin(u * Math.PI) ** 0.6) * (4.6 + R() * 1.6)); } p.lineTo(w.x + k, 0.4); p.closePath();
      for (let i = 0; i < 2 + R() * 3; i++) { const x = w.x + (R() - 0.5) * k * 4, s = 0.5 + R(); this.rubble.moveTo(x - s, 1.2); this.rubble.lineTo(x - s * 0.5, 1.2 - s * (0.7 + R() * 0.5)); this.rubble.lineTo(x + s * (0.2 + R() * 0.6), 1 - s * 0.8); this.rubble.lineTo(x + s, 1.2); this.rubble.closePath(); } return p; });
    // where sand or water comes in: beside two of the pillars
    const free = h.pillars.filter((x) => x > h.lo + 20 && x < h.hi - 20), a = free.length ? free[Math.floor(R() * free.length)] : 0, far = free.filter((x) => Math.abs(x - a) > 60), b = far.length ? far[Math.floor(R() * far.length)] : a; this.spots = [a - 13, b + 13];
    this.hum = h.chinks.map(() => 0); this.up = [0, 1, 2, 3, 4].map(() => R() * 6);
  }
}
const PLACES: (Place | undefined)[] = [];

/** The air and the stone of a hall: sparks, drips, breath, dust; and what his passing does to them. */
function weather(P: Place, dt: number, now: number) {
  const h = P.h, n = h.n, K = P.clock, on = Math.abs(himY(h)) < 6, run = on && HIM.v > 40, cold = h.alien >= 0.65; for (let i = 0; i < 4; i++) K[i] -= dt;
  // the torches spit now and then; and as he runs by, after him
  for (const x of h.torches) if (Math.random() < dt * (cold ? 0.12 : 0.3) || (run && Math.abs(HIM.x - x) < 16 && Math.random() < dt * 26)) grain(n, G.Spark, x + rnd(-2, 2), h.torchY - 8, rnd(-9, 9) + (run ? HIM.dir * 16 : 0), rnd(-26, -8), rnd(0.5, 1.1), rnd(0.8, 1.3));
  // his boots on the floor above: a little of our ceiling comes down
  const ab = HALLS[n + 1]; if (ab && Math.abs(HIM.y - ab.y) < 4 && HIM.v > 40 && Math.abs(HIM.x) < h.half - 6 && Math.random() < dt * 14) grain(n, G.Dust, HIM.x + rnd(-12, 12), h.ceil + 1, rnd(-2, 2), rnd(4, 14), rnd(1.6, 3), rnd(0.8, 1.6));
  switch (n) {
    case 0: case 1: { // sand, still finding its way in: a thread of it, and a heap that he scatters
      if (K[0] < -4) K[0] = rnd(6, 14); const x = P.spots[0]; if (K[0] < 0 && Math.random() < dt * 34) grain(n, G.Sand, x + rnd(-0.6, 0.6), h.frieze + 6, rnd(-0.8, 0.8), 30, 0.95, rnd(0.8, 1.3));
      P.heap = clamp(P.heap + (K[0] < 0 ? dt * 0.11 : -dt * 0.012)); if (run && Math.abs(HIM.x - x) < 9 && P.heap > 0.1) { for (let i = 0; i < 9; i++) grain(n, G.Sand, x + rnd(-5, 5), 0, HIM.dir * rnd(6, 34), rnd(-40, -12), rnd(0.4, 0.8), 1.2); P.heap = 0; } break; }
    case 3: for (let i = 0; i < 2; i++) if (K[i] < 0) { K[i] = rnd(2.2, 6.5); grain(n, G.Drop, P.spots[i], h.frieze + 4, 0, 0, 1.3, 1); P.up[i] = now + 0.93; } break;
    case 4: if (K[0] < 0) { K[0] = rnd(0.7, 2.6); grain(n, G.Glint, rnd(-h.half + 20, h.half - 20), h.frieze + rnd(2, 9), 0, 0, rnd(0.6, 1.2), rnd(1, 2.4)); } break;
    case 5: for (let i = 0; i < P.hum.length; i++) P.hum[i] = clamp(P.hum[i] + (on && HIM.v > 5 && Math.abs(HIM.x - h.chinks[i].x) < 26 ? dt * 5 : -dt * 0.45)); break;
    case 6: if (K[0] < 0) { K[0] = rnd(0.25, 0.6); const d = pick(h.doors), s = pick([-1, 1]); grain(n, G.Steam, d.x + s * d.half * 0.6, 1, s * rnd(3, 9), -0.5, rnd(2, 3.4), rnd(1.6, 2.8)); } break;
    case 7: if (K[0] < 0) { K[0] = rnd(4, 9); K[1] = 0.9; P.up[0] = Math.floor(Math.random() * h.chinks.length); } if (K[1] > 0 && Math.random() < dt * 22) grain(n, G.Steam, h.chinks[P.up[0]]?.x ?? 0, -2, rnd(-3, 3), rnd(-22, -10), rnd(0.7, 1.4), rnd(1.2, 2.2)); if (K[3] < 0) { K[3] = rnd(3, 8); grain(n, G.Drop, P.spots[1], h.frieze + 6, 0, 0, 1.3, 0.8); } break;
    case 8: if (K[0] < 0) { K[0] = rnd(0.5, 1.6); grain(n, G.Glint, pick(h.pillars) + rnd(-4, 4), rnd(-60, -20), 0, rnd(-14, -6), rnd(0.8, 1.6), rnd(0.9, 1.6)); } break;
  }
  // somebody in one of the chinks, watching. Not if you come and look
  const e = P.eye; e.t += dt; P.eyeT -= dt;
  if (P.eyeAt >= 0) { const w = h.chinks[P.eyeAt], shut = himTo(h, w.x) < 30 || P.eyeT < 0; e.a = clamp(e.a + (shut ? -dt * 7 : dt * 2)); e.look = clamp((HIM.x - w.x) / 60, -1, 1); if (shut && e.a <= 0) { P.eyeAt = -1; P.eyeT = rnd(5, 18); } }
  else if (P.eyeT < 0) { let b = -1, bd = 1e9; for (let i = 0; i < h.chinks.length; i++) { const w = h.chinks[i]; if (w.x < h.v0 || w.x > h.v1 || (P.daily && Math.abs(P.daily.s.at * SMALL - w.x) < 60) || play?.s.h.n === h.n) continue; const d = on ? Math.abs(Math.abs(HIM.x - w.x) - 70) : Math.random() * 99; if (himTo(h, w.x) > 45 && d < bd) { bd = d; b = i; } } P.eyeAt = b; P.eyeT = b < 0 ? 4 : rnd(4, 11); }
}

function fixtures(c: C, P: Place, now: number) {
  const h = P.h, n = h.n, cold = h.alien >= 0.65;
  c.lineWidth = 0.5; c.strokeStyle = cold ? "rgba(170,210,215,.28)" : "rgba(255,226,180,.26)"; c.fillStyle = cold ? "#05080c" : "#0b0705"; for (const p of P.chinks) { c.fill(p); c.stroke(p); }
  c.fillStyle = cold ? "#64747c" : n === 5 ? "#857c98" : "#8d7650"; c.fill(P.rubble);
  if (P.eyeAt >= 0) { c.save(); c.translate(h.chinks[P.eyeAt].x, 0.6); eyes(c, P.eye, cold); c.restore(); }
  if (n < 2 && P.heap > 0.03) { const k = Math.sqrt(P.heap), x = P.spots[0]; c.fillStyle = "#c3a469"; c.beginPath(); c.moveTo(x - 8 * k, 1.6); c.quadraticCurveTo(x - 1, 1.2 - 5.4 * k, x + 0.5, 1 - 4.8 * k); c.quadraticCurveTo(x + 3, 0.6 - 2 * k, x + 8 * k, 1.6); c.fill(); c.fillStyle = "rgba(255,238,196,.45)"; c.beginPath(); c.moveTo(x - 6 * k, 1.2); c.quadraticCurveTo(x - 1, 1 - 5 * k, x + 0.4, 1 - 4.6 * k); c.quadraticCurveTo(x - 1, 0.6 - 2 * k, x - 6 * k, 1.2); c.fill(); }
  if (n === 3) for (let i = 0; i < 2; i++) { const x = P.spots[i], q = now - P.up[i]; c.fillStyle = "rgba(120,176,190,.42)"; c.beginPath(); c.ellipse(x, 2.6, 9, 1.3, 0, 0, TAU); c.fill(); c.fillStyle = "rgba(224,248,250,.4)"; c.fillRect(x - 5, 2, 4, 0.35); if (q > 0 && q < 0.9) { c.strokeStyle = `rgba(226,250,252,${(0.8 * (1 - q / 0.9)).toFixed(2)})`; c.lineWidth = 0.4; c.beginPath(); c.ellipse(x, 2.6, 1 + q * 8, 0.3 + q * 1.1, 0, 0, TAU); c.stroke(); } }
  if (n === 5) for (let i = 0; i < h.chinks.length; i++) { // small crystals have come up through the cracks; they answer to a footstep
    const x = h.chinks[i].x + (i % 2 ? 6 : -6), g = P.hum[i], tw = Math.pow(Math.max(0, Math.sin(now * 0.9 + i * 2.1)), 14); for (let j = 0; j < 3; j++) { const bx = x + (j - 1) * 1.9, hh = [3.4, 5.6, 2.8][(j + i) % 3], l = (j - 1) * 1.1; c.fillStyle = "#4a4362"; c.beginPath(); c.moveTo(bx - 1.3, 1.4); c.lineTo(bx - 1 + l, -hh * 0.7); c.lineTo(bx + l, -hh - 0.6); c.lineTo(bx + 1.2 + l, -hh * 0.6); c.lineTo(bx + 1.3, 1.4); c.fill(); c.fillStyle = j === 1 ? "#cdb8ec" : "#a9cfe0"; c.beginPath(); c.moveTo(bx - 0.8, 1); c.lineTo(bx - 0.6 + l, -hh * 0.7); c.lineTo(bx + l, -hh); c.lineTo(bx + 0.2, 1); c.fill(); }
    if (g + tw > 0.03) { c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = Math.min(1, g * 0.8 + tw * 0.5); c.strokeStyle = "#e6f6ff"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x - 1, 0.6); c.lineTo(x - 0.4, -5); c.stroke(); if (g > 0.05) { c.fillStyle = "rgba(190,170,255,.22)"; c.beginPath(); c.arc(x, -2, 8, 0, TAU); c.fill(); } c.restore(); } }
  if (n === 7) { c.save(); c.scale(SMALL, SMALL); for (const x of patchesOf(mini(h))) if (x !== undefined) patch(c, x); c.restore(); }
  if (n === 9) for (let i = 0; i < 5; i++) { // up here a pebble is not sure which way is down. When he is near it remembers
    const x = lerp(h.lo + 12, h.hi - 12, (i + 0.5 + Math.sin(i * 7) * 0.2) / 5), far = ease((himTo(h, x) - 34) / 30), k = P.up[i], z = far * (9 + (i % 3) * 7 + Math.sin(now * 0.7 + k) * 3.4), s = 1 + (i % 3) * 0.35;
    c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.ellipse(x, 2.4, s * 1.6, 0.5, 0, 0, TAU); c.fill(); c.save(); c.translate(x, 1.6 - z); c.rotate(far * Math.sin(now * 0.3 + k) * 2); c.fillStyle = "#0d1016"; c.beginPath(); c.moveTo(-1.9 * s, 0.6); c.lineTo(-1 * s, -1.5 * s); c.lineTo(1.1 * s, -1.4 * s); c.lineTo(2 * s, 0.5); c.lineTo(0.4 * s, 1.4); c.closePath(); c.fill(); c.fillStyle = "#9aa8b6"; c.beginPath(); c.moveTo(-1.3 * s, 0.3); c.lineTo(-0.8 * s, -1 * s); c.lineTo(0.8 * s, -1 * s); c.lineTo(1.3 * s, 0.3); c.closePath(); c.fill(); c.restore(); }
}

// ------------------------------------------------------------------ the director

let play: Run | null = null, gap = rnd(35, 90), last = -1;
/** When each drama was last seen (a count, not a time): the one longest unseen comes next. */
const seen: Record<string, number> = {}; let count = 0;
const ask = (k: string) => (typeof location !== "undefined" && isDevBuild() ? new URLSearchParams(location.search).get(k) : null);
let wantDrama = ask("drama"), wantDaily = ask("daily");
/** The mongoose and the cobra (duel.ts): if ?drama= wants them; and how long until we look again whether it is time. */
let wantDuel = asked(wantDrama), look = 20; if (wantDuel) { wantDrama = null; look = 1.5; }
/** Very seldom, at the foot of some wall that can be seen, and not next to him: a hall with nothing else going on in it. */
function fight(dt: number) {
  seldom.count(); if ((look -= dt) > 0) return; look = wantDuel ? 0.6 : 8; if (DUEL.on || play || godHall() || save.noBugs || (!wantDuel && (!seldom.due() || HIM.alarm > 0.3 || Math.random() > 0.2))) return;
  const on = HALLS.filter((h): h is Hall => !!h?.seen && h.alien < HEIGHT && !PLACES[h.n]?.daily); if (!on.length) return; const h = pick(on), lo = Math.max(h.lo, h.v0) + 30, hi = Math.min(h.hi, h.v1) - 30; if (hi - lo < 90) return;
  let x = NaN; for (let k = 0; k < 12 && isNaN(x); k++) { const q = rnd(lo + 30, hi - 30); if (himTo(h, q) > 130) x = q; } if (isNaN(x)) return; if (hallDuel(h.n, wantDuel ?? {}, x, lo, hi)) { if (!wantDuel) seldom.came(); wantDuel = null; }
}
if (wantDrama) gap = 1.5;

/** A place in this hall for something that needs `half` to each side: between two doors, on the screen, and not on top of him. */
function room(h: Hall, d: Drama, clearOf: number): number {
  const lo = Math.max(h.lo + 8, h.v0 + d.half), hi = Math.min(h.hi - 8, h.v1 - d.half); if (hi < lo) return NaN;
  const ok = (x: number) => (!h.here && Math.abs(himY(h)) > 60) || Math.abs(HIM.x - x) > clearOf + d.half * 0.6;
  if (d.at) { const x = d.at(h); return x > h.v0 + d.half * 0.6 && x < h.v1 - d.half * 0.6 && ok(x) ? x : NaN; }
  let n = 0, at = NaN; for (const x of h.pillars) if (x >= lo && x <= hi && ok(x) && Math.random() < 1 / ++n) at = x; return at;
}
function cue() {
  let best = "", bs = 1e9, bh: Hall | null = null, bx = 0;
  for (const name in DRAMAS) {
    if (wantDrama && name !== wantDrama) continue; const d = DRAMAS[name]; if (d.bugs && save.noBugs) continue; const s = (seen[name] ?? -1000) + Math.random(); if (s >= bs) continue;
    const on = d.floors.map((n) => HALLS[n] && mini(HALLS[n]!)).filter((h): h is Hall => !!h?.seen && godHall()?.n !== h.n && (!d.can || d.can(h)) && !(name === "runaway" && godHall()?.n === h.n - 1));
    while (on.length) { const h = on.splice(Math.floor(Math.random() * on.length), 1)[0], x = room(h, d, (d.near ?? 40) + 25), day = PLACES[h.n]?.daily; if (isNaN(x) || (day && Math.abs(day.s.at - x) < d.half + 70)) continue; bs = s; best = name; bh = h; bx = x; break; }
  }
  if (!bh) { gap = 3; return; } seen[best] = ++count; if (wantDrama === best) wantDrama = null; play = new Run(best, DRAMAS[best], bh, bx);
}
function daily(P: Place, dt: number, now: number) {
  const h = mini(P.h); if (P.daily) { P.daily.step(dt, now); if (P.daily.done) { P.daily = null; P.wait = rnd(45, 130); } return; }
  if ((P.wait -= dt) > 0 || !isNaN(hallDuelAt(P.h.n)) || godHall() === P.h || play?.s.h === h) return;
  let best = "", b = 1e9; for (const k in DAILY) { const d = DAILY[k]; if (!d.floors.includes(h.n) || (d.bugs && save.noBugs) || (wantDaily ? k !== wantDaily : PLACES.some((q) => q?.daily?.name === k))) continue; const s = (P.last[k] ?? -99) + Math.random() * 30; if (s < b) { b = s; best = k; } }
  if (!best) { P.wait = 20; return; } const x = room(h, DAILY[best], 40); if (isNaN(x)) { P.wait = 4; return; } P.last[best] = now; P.daily = new Run(best, DAILY[best], h, x);
}

/** Once a frame, before the halls are drawn. Halls out of sight stand still, except for a story already under way. */
export function lifeTick(now: number) {
  const dt = last < 0 ? 0 : now - last; last = now;
  if (dt > 1 || dt < 0) { // he has been in a room: they have all gone about their business
    DUEL.on?.stop(); play = null; gap = wantDrama ? 1.5 : Math.max(gap, rnd(20, 60)); for (const P of PLACES) if (P) { P.daily = null; P.wait = Math.max(P.wait, rnd(4, 40)); P.eyeAt = -1; P.eye.a = 0; } visitor.away(); mend(); return;
  }
  if (dt <= 0) return; const d = Math.min(dt, 0.05);
  stir(d); MOOD.alarm = HIM.alarm; stepGrains(d); visitor.tick(d, now);
  for (const h of HALLS) if (h && (h.seen || PLACES[h.n]?.daily)) { const P = (PLACES[h.n] ??= new Place(h)); if (h.seen) weather(P, d, now); small(() => daily(P, d, now)); }
  fight(d); if (DUEL.on) gap = Math.max(gap, 30);
  small(() => { if (play) { play.step(d, now); if (play.done) { play = null; gap = rnd(80, 200); } } else if ((gap -= d) < 0) cue(); });
}
/** Something heavy has come down on the floor of hall n: everything small in it bolts. */
visitor.shake = (n, now) => { hallQuake(n, now); PLACES[n]?.daily?.fright(); if (play && play.s.h.n === n) play.fright(); const P = PLACES[n]; if (P) P.eyeT = Math.min(P.eyeT, 0); };

/** One hall's life, drawn inside its clip, over its creatures and under its shade. (ox, oy) is where the middle of its floor is on the canvas. */
export function drawLife(c: C, h: Hall, ox: number, oy: number, u: number, now: number) {
  if (!h.seen) return; const P = PLACES[h.n]; c.save(); c.translate(ox, oy); c.scale(u, u); if (P) { fixtures(c, P, now); } c.save(); c.scale(SMALL, SMALL); P?.daily?.draw(c, false); if (play?.s.h.n === h.n) play.draw(c, false); c.restore(); drawGrains(c, h); c.restore();
}
/** Whoever is too grand for the shade: Anubis. Inside the hall's clip, over everything in it. */
export function drawGuest(c: C, h: Hall, ox: number, oy: number, u: number) { if (godHall() !== h) return; c.save(); c.translate(ox, oy); c.scale(u, u); drawVisitor(c); c.restore(); }
const view = { x: 0, y: 0, u: 1 };
/** What is on the stairs, or falling down them: after the flights are drawn. X and Y put the pyramid on the canvas. */
export function drawOver(c: C, X: (x: number) => number, Y: (y: number) => number, u: number) {
  if (play && play.s.cast.some((p) => p.over)) { c.save(); c.translate(X(0), Y(play.s.h.y * SMALL)); c.scale(u * SMALL, u * SMALL); play.draw(c, true); c.restore(); }
  view.x = X(0); view.y = Y(0); view.u = u; const g = godHall(); if (g) { c.save(); c.translate(X(0), Y(g.y)); c.scale(u, u); drawVisitorOver(c); c.restore(); }
}
// for looking at one thing at a time: ?anubis=1, ?drama=name, ?daily=name (dev builds)
if (ask("anubis")) summonAnubis(ask("anubis")!.startsWith("mecha") ? "mecha" : "anubis", ask("anubis")!.endsWith("tribute"));
if (typeof window !== "undefined" && (ask("drama") || ask("daily") || ask("anubis") || ask("life"))) (window as unknown as { __life: unknown }).__life = { get play() { return play; }, view, PLACES, HALLS, HIM, visitor, summonAnubis, god: godHall, cue: (n: string) => { wantDrama = n; gap = 0; }, day: (n: string) => { wantDaily = n; for (const P of PLACES) if (P) P.wait = 0; }, DRAMAS, DAILY, hallCount, hallDuelAt, DUEL, SMALL };
