// The little dramas of the map's halls: short stories with a beginning, a turn and an end, each on the floors where it
// belongs. Told one at a time by the director in maplife.ts. Everybody comes from somewhere real (a door, a chink at
// the foot of the wall, the frieze) and goes back to one, and every story knows how to end if he walks into it.
import { Act, C, G, HALLS, HIM, Hall, Pup, Stage, TAU, clamp, dust, ease, grain, himTo, lerp, mini, SMALL } from "./mapstage";
import { APE, BLACK, CAT, TAWNY, ant, baboon, ball, bolt, cat, cobra, crab, cricket, crumb, fish, fly, frog, hand, hedgehog, mender, mirror, moth, mouse, orb, scarab, scorpion, shell, star, ushabti } from "./mapcast";

export interface Drama {
  floors: number[];
  /** It has insects in it: not for those who asked for none. */
  bugs?: boolean;
  /** How far to each side of its middle it needs the floor. */
  half: number;
  /** Where in this hall it must be, if it matters (else anywhere between two doors). */
  at?(h: Hall): number;
  /** Is everything there that it needs? */
  can?(h: Hall): boolean;
  play(s: Stage): Act;
  /** How near he may come before it breaks off, and what they do then. Without `flee`, everyone runs. */
  near?: number;
  /** How easily they take fright when he is in a hurry (1: as most do). */
  nerve?: number;
  flee?(s: Stage): Act;
}

const add = (s: Stage, name: string, draw: (c: C, p: Pup) => void, o: Partial<Pup> = {}) => { const p = s.add(draw); Object.assign(p, o); s.as[name] = p; return p; };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** A drift of the look from side to side. */
function* looks(s: Stage, p: Pup, a: number, b: number): Act { const l0 = p.look; yield* s.over(0.2, (k) => (p.look = lerp(l0, a, ease(k)))); yield* s.wait(0.5); yield* s.over(0.25, (k) => (p.look = lerp(a, b, ease(k)))); yield* s.wait(0.5); yield* s.over(0.2, (k) => (p.look = lerp(b, 0, ease(k)))); }

// ------------------------------------------------------------------ the ball that got away

const STEPS = 19;
/** How low the stair down lies at x, seen from the floor it leads down from. */
function stairY(h: Hall, x: number) { const f = h.down!, up = Math.sign(f.x - f.far), k = ((x - f.far) * up) / (f.dy / STEPS); return k < 0 ? f.dy : k >= STEPS ? 0 : f.dy - (Math.floor(k) + 1) * (f.dy / STEPS); }
const runaway: Drama = {
  floors: [1, 2, 3, 4], bugs: true, half: 50, near: 34, nerve: 0.5,
  can: (h) => !!h.down && !!HALLS[h.n - 1],
  at: (h) => { const f = h.down!; return f.x - Math.sign(f.x) * 110; },
  *play(s) {
    const h = s.h, f = h.down!, out = Math.sign(f.x), edge = f.x - (out * 45) / SMALL, bl = add(s, "ball", ball, { thing: true, over: true }), b = add(s, "beetle", scarab, { over: true, run: 26, stride: 5, long: 10 });
    // it comes in pushing, backwards, its head to the floor and its hind legs on the ball
    b.a = 1; b.rot = -out * -0.3; const from = s.way(edge - out * 90, ["door"], -out);
    const push = () => { bl.x = b.x + out * 10.4; bl.y = b.y; bl.ph = (bl.x / 5); bl.cx = b.cx; bl.cs = b.cs; }; s.tick = push;
    const go = s.enter(b, from, edge - out * 34, 26, 5, 17); for (;;) { b.dir = -out; b.rot = 0.3 * -out * -out; if (go.next().done) break; b.dir = -out; b.ph -= 0.3 * s.dt * 17; yield; }
    b.dir = -out; b.mv = 0; s.tick = null; b.ph += 1;
    // a rest: it comes down off the ball to mop its brow, and does not see it move
    yield* s.over(0.35, (k) => { b.a = 1 - k; b.rot = 0.3 * (1 - k); }); yield* s.wait(0.5); b.d = 0.6;
    const roll = function* (): Act { let v = 0; while ((edge - bl.x) * out > 0) { v = Math.min(34, v + 9 * s.dt); bl.x += out * v * s.dt; bl.ph = bl.x / 5; yield; } };
    const see = function* (): Act { yield* s.wait(1.5); b.dir = out; b.d = 1.4; yield* s.hop(b, b.x, 2.5, 0.25); yield* s.go(b, edge - out * 9, 26, 5); };
    s.bold = true; yield* s.all(roll(), see());
    // over the edge, and down, a step at a time
    let vx = -out * 4, vy = 0, done = false; const lower = mini(HALLS[h.n - 1]!); const drop = f.dy;
    const fall = function* (): Act { for (let t = 0; t < 9; t += s.dt) { vy += 270 * s.dt; bl.y += vy * s.dt; bl.x += vx * s.dt; bl.ph += (vx / 5) * s.dt; const g = stairY(h, bl.x) + 2; if (bl.y >= g && vy > 0) { bl.y = g; const flat = g > drop; if (!flat) vx = -out * Math.min(62, Math.abs(vx) + 14); else vx *= 1 - 1.3 * s.dt; vy = flat ? (vy > 40 ? -vy * 0.4 : 0) : -Math.max(46, vy * 0.42); if (vy) dust(flat ? h.n - 1 : h.n, bl.x, flat ? 2 : bl.y, 2, 0.5); if (flat && Math.abs(vx) < 5) break; } yield; } done = true; };
    const after = function* (): Act { b.look = -0.8; yield* s.wait(1.1); b.look = 0; yield* s.over(0.3, (k) => { b.b = k; b.z = k * 4; }); b.wing = true; while (!done || Math.hypot(bl.x - b.x, bl.y - b.y) > 14) { const tx = bl.x + out * 11, ty = Math.min(bl.y - 12, stairY(h, b.x) - 8), d = Math.hypot(tx - b.x, ty - b.y) || 1, v = Math.min(66, d * 2.2 + 8); b.x += ((tx - b.x) / d) * v * s.dt; b.y += ((ty - b.y) / d) * v * s.dt; b.dir = Math.sign(bl.x - b.x) || 1; if (done && d < 3) break; yield; } };
    yield* s.all(fall(), after());
    // now they are on the floor below
    s.h = lower; bl.y -= drop; b.y -= drop; yield* s.over(0.4, (k) => { b.b = 1 - k; b.z = 4 * (1 - k); b.y = lerp(b.y, 2, k); }); b.wing = false; b.y = bl.y = 2; s.bold = false;
    // it walks round it, pats it all over, and gives it a piece of its mind
    yield* s.go(b, bl.x + Math.sign(b.x - bl.x) * 9.6, 14, 5); b.dir = Math.sign(bl.x - b.x); for (let i = 0; i < 3; i++) { yield* s.over(0.16, (k) => (b.rot = -b.dir * 0.2 * Math.sin(k * Math.PI))); bl.ph += 0.05 * b.dir; yield* s.wait(0.14); } yield* s.wait(0.5);
    yield* away(s, b, bl, 19);
  },
  *flee(s) { // it holds on to what it has, very still; and if he stays, takes it away
    const { beetle: b, ball: bl } = s.as; s.tick = null; const f = b.fear; yield* s.over(0.15, (k) => (b.fear = Math.max(f, k))); yield* s.until(() => himTo(s.h, b.x) > 60, 2.5); b.fear = 0; yield* away(s, b, bl, 30);
  },
};
/** The beetle turns its back on the ball, and rolls it out by the nearest door ahead of it. */
function* away(s: Stage, b: Pup, bl: Pup, v: number): Act {
  const near = s.way(bl.x, ["door"]), o = Math.sign(near.x - bl.x) || 1; if (Math.sign(bl.x - b.x) !== o) yield* s.go(b, bl.x - o * 10.4, 22, 5);
  b.dir = -o; const x0 = b.x, r0 = b.rot, a0 = b.a; yield* s.over(0.3, (k) => { b.a = lerp(a0, 1, k); b.rot = lerp(r0, 0.3, k) * o * o; b.x = lerp(x0, bl.x - o * 10.4, k); }); b.rot = -b.dir * -0.3 * 1;
  const edge = near.x + o * near.half, end = edge + o * 24; bl.cx = b.cx = edge; bl.cs = b.cs = o; b.mv = 1;
  while ((end - b.x) * o > 0) { b.x += o * v * s.dt; b.ph -= ((v * s.dt) / 5) * TAU; bl.x = b.x + o * 10.4; bl.ph = bl.x / 5; b.y = bl.y = lerp(2, 0.2, clamp(1 - (edge - bl.x) * o / 24)); yield; }
  s.drop(b, bl);
}

// ------------------------------------------------------------------ one ant, and far too much

const load: Drama = {
  floors: [0, 1, 2, 3], bugs: true, half: 60, near: 38, nerve: 0.6,
  *play(s) {
    const cr = add(s, "crumb", crumb, { thing: true, z: 2.7 }), as = Array.from({ length: 6 }, (_, i) => { const p = add(s, "ant" + i, ant, { run: 40, stride: 3, long: 5 }); p.a = 1; p.t = i * 0.7; return p; });
    const from = s.way(s.at - 30, ["door"], -1), o = Math.sign(s.at - from.x) || 1, at = as.map((_, i) => (i - 2.5) * 2.9), under = as.map(() => true);
    s.tick = () => as.forEach((p, i) => { if (!under[i]) return; p.x = cr.x + at[i] * o; p.y = cr.y + (i % 2) * 0.5; p.dir = o; p.mv = cr.mv; p.ph = (cr.x * 2.1) * o + i * 1.7; p.cx = cr.cx; p.cs = cr.cs; });
    yield* s.enter(cr, from, s.at, 13, 9, 14); s.bold = false; yield* s.wait(0.6);
    // something more important: one after another they remember it, and go
    const back = s.way(s.at, ["chink", "door"], o), one = 2; const gone: Act[] = [];
    for (const i of [5, 0, 4, 1, 3]) { const p = as[i], w = gone.length * 0.42; gone.push((function* (): Act { yield* s.wait(w); under[i] = false; p.a = 0; yield* s.leave(p, back, 27 + i, 3, 5); })()); }
    const last = as[one]; under[one] = false;
    const sag = function* (): Act { yield* s.over(2.4, (k) => { cr.z = 2.7 - 1 * ease(k * 1.4) + Math.sin(k * 60) * 0.1 * k; last.b = 0.55 * ease(k); last.x = cr.x + lerp(at[one] * o, 0, ease(k * 2)); }); };
    yield* s.all(...gone, sag());
    // it looks after them; it will manage; it does not manage
    last.dir = o; const tot = function* (d: number, sec: number): Act { const x0 = cr.x; yield* s.over(sec, (k) => { cr.x = x0 + d * ease(k); last.x = cr.x; last.mv = 1; last.ph += s.dt * 26; cr.rot = Math.sin(k * Math.PI) * 0.16 * Math.sign(d); cr.z = 1.7 + Math.abs(Math.sin(k * 9)) * 0.3; }); last.mv = 0; cr.rot = 0; };
    yield* s.wait(0.5); yield* tot(o * 5, 0.8); yield* tot(-o * 8, 1); yield* tot(o * 6, 0.7); yield* s.over(0.7, (k) => { cr.rot = Math.sin(k * 34) * 0.07 * (1 - k); cr.z = lerp(1.7, 1.3, k); last.b = lerp(0.55, 0.9, k); }); yield* s.wait(0.3);
    yield* s.over(0.12, (k) => (cr.z = 1.3 * (1 - k * k))); dust(s.h.n, cr.x, 2, 6, 1.2); last.x = cr.x - o * 8.4; last.e = 1; last.b = 0; yield* s.wait(1.7);
    // and here they come again, as though nothing had happened
    as.forEach((p, i) => { if (i !== one) { p.on = true; if (!s.cast.includes(p)) s.cast.push(p); p.cx = NaN; } });
    yield* s.all(...as.filter((_, i) => i !== one).map((p, k) => (function* (): Act { p.on = false; yield* s.wait(k * 0.25); p.on = true; p.y = 2 + (k % 2) * 0.5; yield* s.enter(p, back, cr.x + at[k < 2 ? k : k + 1] * o, 30, 3, 5); p.dir = o; })()));
    yield* s.over(0.5, (k) => { cr.z = 2.7 * ease(k); as.forEach((p, i) => { if (i !== one) p.a = k; }); }); as.forEach((_, i) => { if (i !== one) under[i] = true; });
    const off = s.way(cr.x + o * 30, ["door"], o), lead = s.leave(cr, off, 15, 9, 15), up = function* (): Act { yield* s.wait(0.9); yield* s.over(0.3, (k) => { last.e = 1 - k; last.z = Math.sin(k * Math.PI) * 3; }); last.e = 0; last.dir = o; yield* s.wait(0.6); yield* s.leave(last, off, 25, 3, 5); };
    yield* s.all(lead, up()); s.drop(...as);
  },
  *flee(s) { // the crumb gets up and runs
    const cr = s.as.crumb, as = Object.values(s.as).filter((p) => p !== cr && s.cast.includes(p)); s.tick = null; if (!s.cast.includes(cr)) { yield* s.scatter(); return; }
    const w = s.way(cr.x, ["door"]), o = Math.sign(w.x - cr.x) || 1; cr.z = Math.max(cr.z, 0); for (const p of as) p.b = p.e = 0; const off = as.map((_, i) => (i - (as.length - 1) / 2) * 2.9), x0 = as.map((p) => p.x); let j = 0; s.tick = () => { j = Math.min(1, j + s.dt * 5); as.forEach((p, i) => { p.x = lerp(x0[i], cr.x + off[i], j); p.a = j; p.dir = o; p.mv = 1; p.ph += s.dt * 30; p.cx = cr.cx; p.cs = cr.cs; }); cr.rot = Math.sin(s.t * 21) * 0.06; cr.z = Math.max(cr.z, 2.7 * j); };
    yield* s.wait(0.2); yield* s.leave(cr, w, 40, 9, 16); s.drop(...as);
  },
};

// ------------------------------------------------------------------ the cat's fish

const supper: Drama = {
  floors: [1, 2, 3], half: 58, near: 42, nerve: 0.8,
  *play(s) {
    const o = Math.random() < 0.5 ? 1 : -1, k = add(s, "cat", cat(s.h.n === 2 ? BLACK : TAWNY), { run: 78, stride: 15, long: 26 }), f = add(s, "fish", fish, { thing: true, on: false }); f.rot = 0; k.pose(CAT.stand, 9, true);
    const door = s.way(s.at, ["door"], -o); k.held = f; yield* s.enter(k, door, s.at - o * 6, 20, 13, 26);
    // it sets its fish down, looks at it with love, and lies down beside it
    k.dir = o; k.pose(CAT.reach, 8); yield* s.wait(0.5); k.held = null; f.on = true; f.dir = o; f.x = k.x + o * 21; f.y = 0.6; yield* s.wait(0.3); k.pose(CAT.sit, 6); yield* s.wait(1); k.pose(CAT.sleep, 4); yield* s.wait(1.5);
    // someone has been waiting for that
    const hole = s.way(f.x + o * 8, ["chink", "door"], o), m = add(s, "mouse", mouse, { run: 62, stride: 5, long: 9 });
    yield* s.enter(m, hole, f.x + o * 30, 30, 5, 10); m.a = 0; yield* s.over(0.25, (q) => (m.a = q)); yield* s.wait(0.6); m.a = 0; yield* s.go(m, f.x + o * 16, 11, 5);
    k.a = 1; m.fear = 1; yield* s.wait(0.18); k.a = 0; yield* s.wait(0.2); k.a = 1; yield* s.wait(0.2); k.a = 0; yield* s.wait(1.1); m.fear = 0; // an ear turned: nobody breathes
    yield* s.go(m, f.x + o * 8.6, 9, 5); const tow = () => { f.x = m.x - o * 8.4; f.rot = Math.sin(s.t * 16) * 0.05 * m.mv; }; m.dir = -o; yield* s.wait(0.2);
    // tail first, a heave at a time
    for (let i = 0; i < 3; i++) { const x0 = m.x; yield* s.over(0.34, (q) => { m.x = x0 + o * 4.4 * ease(q); m.ph -= s.dt * 24; m.mv = 1; m.rot = o * 0.12 * Math.sin(q * Math.PI); tow(); }); m.mv = 0; yield* s.wait(0.2); }
    s.tick = null; const end = hole.x - o * 5; { let v = 6; while ((end - m.x) * o > 0) { v = Math.min(32, v + 26 * s.dt); m.x += o * v * s.dt; m.ph -= v * s.dt * 1.3; m.mv = 1; m.dir = -o; tow(); yield; } }
    // the mouse goes in; the fish does not
    m.cx = hole.x + o * hole.half; m.cs = o; m.y = 0.3; yield* s.over(0.3, (q) => { m.x = lerp(end, hole.x + o * (hole.half + 5), q); f.x = Math.min(m.x * o, (hole.x + o * 1) * o) * o - o * 8.4; });
    if (hole.kind === "chink") for (let i = 0; i < 3; i++) { const x0 = f.x; yield* s.over(0.2, (q) => { f.x = x0 + o * 2 * Math.sin(q * Math.PI); f.rot = 0.16 * Math.sin(q * 6.3); }); yield* s.wait(0.16); }
    f.cx = hole.x + o * hole.half; f.cs = o; f.y = 0.2; { const x0 = f.x; yield* s.over(0.22, (q) => (f.x = x0 + o * q * q * (hole.half * 2 + 20))); } if (hole.kind === "chink") dust(s.h.n, hole.x, 1, 4, 0.6); s.drop(m, f);
    // it wakes, stretches, and turns to its supper
    yield* s.wait(0.9); k.pose(CAT.sit, 5); yield* s.wait(0.8); k.pose(CAT.reach, 7); yield* s.wait(0.9); k.pose(CAT.stand, 9); k.fear = 1; yield* looks(s, k, 1, -1); k.dir = -o; yield* s.wait(0.5); k.dir = o; k.fear = 0;
    // nothing was ever there. It meant to get up anyway
    k.pose(CAT.sit, 6); yield* s.wait(0.7); k.pose(CAT.wash, 7); yield* lick(s, k, 1.5); k.pose(CAT.stand, 7); yield* s.wait(0.35); yield* s.leave(k, s.way(k.x, ["door"]), 19, 13, 26);
  },
  *flee(s) {
    const { cat: k, fish: f, mouse: m } = s.as; s.tick = null; const has = s.cast.includes(f) && f.on && !isNaN(f.x), acts: Act[] = [];
    if (m && s.cast.includes(m)) { m.fear = 0; m.a = 0; const near = has && Math.abs(m.x - f.x) < 12; const w = s.way(m.x), o = Math.sign(w.x - m.x) || 1; if (near) { s.drop(f); f.on = true; f.cx = NaN; f.rot = 0; m.held = f; f.size = 1; } acts.push(s.leave(m, w, near ? 42 : m.run, 5, near ? 20 : 9, o)); if (!near && has) acts.push(grab()); else acts.push(up()); } else acts.push(has ? grab() : up());
    function* up(): Act { if (!s.cast.includes(k)) return; k.pose(CAT.puff, 16); yield* s.hop(k, k.x, 6, 0.3); k.pose(CAT.stand, 14); yield* s.leave(k, s.way(k.x, ["door"]), k.run, 17, 26); }
    function* grab(): Act { k.pose(CAT.stand, 14); if (!k.held) { yield* s.go(k, f.x - k.dir * 21, 40, 15, false); k.pose(CAT.reach, 14); yield* s.wait(0.22); s.drop(f); f.on = true; k.held = f; } k.pose(CAT.stand, 12); yield* s.leave(k, s.way(k.x, ["door"]), 60, 16, 26); }
    yield* s.all(...acts);
  },
};
/** Its paw over its face, up and down. */
export function* lick(s: Stage, k: Pup, sec: number): Act { yield* s.over(sec, () => { k.look = Math.sin(s.t * 7) * 0.5; }); k.look = 0; }

// ------------------------------------------------------------------ the moth and the torch

const flame: Drama = {
  floors: [0, 1, 2, 3, 4], bugs: true, half: 40, near: 30,
  at: (h) => { let b = h.torches[0]; for (const t of h.torches) if (t > h.v0 + 30 && t < h.v1 - 30 && t > h.lo - 20 && t < h.hi + 20 && (!h.here || Math.abs(HIM.x - t) > Math.abs(HIM.x - b) || b < h.v0)) b = t; return b; },
  can: (h) => h.torches.length > 0,
  *play(s) {
    const m = add(s, "moth", moth, { wing: true, run: 46 }), w = s.way(s.at, ["door"]), o = Math.sign(s.at - w.x) || 1, fy = s.h.torchY - 9; m.x = w.x - o * (w.half + 8); m.y = -28; m.cx = w.x - o * w.half; m.cs = -o;
    const cross = s.fly(m, s.at - o * 26, fy - 8, 34, 5); while (!cross.next().done) { if ((m.x - m.cx) * o > 8) m.cx = NaN; yield; } m.cx = NaN;
    // round it, and round it, each time a little nearer
    let a = Math.PI + (o > 0 ? 0 : Math.PI); const ring = function* (r0: number, r1: number, sec: number, turn: number): Act { yield* s.over(sec, (k) => { a += s.dt * turn; const r = lerp(r0, r1, k) + Math.sin(s.t * 11) * 1.4; m.x = s.at + Math.cos(a) * r * 1.15; m.y = fy + Math.sin(a) * r * 0.62; m.rot = Math.sin(a) * 0.3; }); };
    yield* ring(26, 13, 3.4, o * 3); yield* ring(13, 15, 0.6, o * 2); yield* ring(15, 7, 1.5, o * 4.6);
    // it knocks on the door of the sun
    { const x0 = m.x, y0 = m.y; yield* s.over(0.14, (k) => { m.x = lerp(x0, s.at, k * 0.8); m.y = lerp(y0, fy + 3, k * 0.8); }); } for (let i = 0; i < 7; i++) grain(s.h.n, G.Spark, s.at, fy, rnd(-22, 22), rnd(-30, -6), rnd(0.3, 0.7)); m.b = 1;
    const px = s.at + o * 13, smoke = () => { if (Math.random() < s.dt * 9) grain(s.h.n, G.Smoke, m.x, m.y - 2, rnd(-1, 1), -8, 1.1, 1.1); };
    { const x0 = m.x, y0 = m.y; yield* s.over(0.75, (k) => { m.x = lerp(x0, px, k); m.y = lerp(y0, -6, k * k); m.rot += s.dt * 9 * o; smoke(); }); } m.rot = 0; m.a = 1; m.y = -2; dust(s.h.n, m.x, 1, 3, 0.5); yield* s.over(1.6, smoke);
    // it sits a while with its thoughts; then goes up again, stops short, and thinks better of it
    m.a = 0; yield* s.fly(m, s.at + o * 22, fy + 4, 26, 4); yield* s.over(1.1, (k) => { m.x = s.at + o * (22 - 5 * ease(k)) + Math.sin(s.t * 13) * 0.7; m.y = fy + 4 + Math.cos(s.t * 10); }); yield* s.over(0.35, (k) => (m.x += o * 30 * k * s.dt)); yield* s.flyOff(m, 40);
  },
};

// ------------------------------------------------------------------ an affair of honour

const duel: Drama = {
  floors: [0, 1, 2, 4], bugs: true, half: 62, near: 40, nerve: 0.7,
  *play(s) {
    const a = add(s, "a", scorpion, { run: 50, stride: 6, long: 14 }), b = add(s, "b", scorpion, { run: 50, stride: 6, long: 14 }); b.size = 0.92;
    const wa = s.way(s.at - 26, ["chink", "door"], -1), wb = s.way(s.at + 26, ["chink", "door"], 1);
    yield* s.all(s.enter(a, wa, s.at - 17, 21, 6, 15), (function* (): Act { b.on = false; yield* s.wait(0.7); b.on = true; yield* s.enter(b, wb, s.at + 17, 19, 6, 15); })()); a.dir = 1; b.dir = -1;
    const both = (f: (p: Pup) => void) => { f(a); f(b); }, up = function* (v: number, sec: number): Act { const a0 = a.a; yield* s.over(sec, (k) => both((p) => { p.a = lerp(a0, v, ease(k)); p.b = p.a; })); };
    yield* s.wait(0.35); yield* up(1, 0.3); yield* s.wait(0.6);
    const step = function* (p: Pup, d: number, sec = 0.4): Act { const x0 = p.x; yield* s.over(sec, (k) => { p.x = x0 + d * p.dir * ease(k); p.mv = 1; p.ph += s.dt * 22 * Math.sign(d); }); p.mv = 0; };
    // a step, and a step; it does not give way; nor does the other
    yield* step(a, 4); yield* step(b, 4); yield* s.wait(0.25); yield* s.all(step(a, 3, 0.25), step(b, 3, 0.25)); yield* s.over(0.7, (k) => both((p) => { p.b = 1 + Math.sin(k * 40) * 0.1; p.x += Math.sin(s.t * 40) * 0.05; }));
    // both have just remembered that they are elsewhere expected
    yield* s.wait(0.5); both((p) => (p.blink = 1)); yield* s.all(step(a, -2, 0.7), step(b, -2, 0.7)); yield* s.wait(0.55); yield* s.all(step(a, -5, 0.9), step(b, -5, 0.9)); yield* up(0.35, 0.6); yield* s.wait(0.3);
    yield* s.all(back(a, wa, -1), back(b, wb, 1));
    /** Out backwards, never turning its back; then it turns its back and runs. */
    function* back(p: Pup, w: typeof wa, o: number): Act { const mid = lerp(p.x, w.x, 0.4); while ((mid - p.x) * o > 0) { p.x += o * 11 * s.dt; p.ph -= s.dt * 11; p.mv = 1; yield; } p.a = p.b = 0; yield* s.leave(p, w, 46, 6, 15, o); }
  },
};

// ------------------------------------------------------------------ the cricket's concert

const concert: Drama = {
  floors: [0, 1, 3], bugs: true, half: 55, near: 44, nerve: 1.1,
  at: (h) => { let b = h.chinks[0].x, bd = -1; for (const w of h.chinks) { if (w.x < h.lo || w.x > h.hi || w.x < h.v0 + 50 || w.x > h.v1 - 50) continue; const d = h.here ? Math.abs(HIM.x - w.x) : Math.random() * 99; if (d > bd) { bd = d; b = w.x; } } return b; },
  *play(s) {
    const o = s.at < (s.h.lo + s.h.hi) / 2 ? 1 : -1, k = add(s, "cricket", cricket, { run: 60, stride: 8, long: 8 }), q = add(s, "cobra", cobra, { thing: true }); q.x = s.at + o * 15; q.dir = o; q.cx = s.at - o * 3.2; q.cs = -o; // the chink is its hole: nothing of it shows on the far side
    const w = s.way(s.at + o * 50, ["door", "chink"], o); yield* s.enter(k, w, s.at + o * 34, 24, 8, 9); k.dir = o; yield* s.wait(0.5); k.b = 1; yield* s.over(0.5, (u) => (k.b = Math.sin(u * Math.PI))); k.b = 0;
    // it plays, to nobody that it knows of
    k.a = 1; yield* s.wait(1.3); yield* s.over(0.9, (u) => (q.a = ease(u))); yield* s.over(1.1, (u) => { q.b = ease(u); q.d = ease(u * 1.5 - 0.5); });
    yield* s.over(3.4, () => (q.look = Math.sin(s.t * 2.6)));
    // it stops to turn a page. So does the cobra
    k.a = 0; yield* s.over(0.3, (u) => (q.look *= 1 - u)); yield* s.wait(0.9); q.blink = 1; yield* s.wait(0.12); q.blink = 0; k.dir = -o; yield* s.wait(0.12); k.z = 0; yield* s.over(0.25, (u) => (k.z = 9 * u * (1 - u) * 1)); k.z = 0; yield* s.wait(0.9);
    // they look at one another. There is only one thing to do
    k.a = 1; let g = 0; yield* s.over(3, (u) => { g += s.dt * lerp(3, 6, u); q.look = Math.sin(g); k.x += o * s.dt * 3.4 * u; k.mv = u * 0.6; k.ph += s.dt * 9 * u; }); k.mv = 0;
    // a last chord, a bow, and off before the applause
    k.a = 0; yield* s.over(0.25, (u) => (q.look *= 1 - u)); yield* s.over(0.6, (u) => (k.b = Math.sin(u * Math.PI))); k.b = 0; const flee = function* (): Act { for (let i = 0; i < 4; i++) { const d = w.x + o * 0 - k.x; if (Math.abs(d) < 9) break; yield* s.hop(k, k.x + clamp(d, -17, 17), 7, 0.3); } yield* s.leave(k, w, 40, 8, 9); };
    yield* s.all(flee(), (function* (): Act { yield* s.wait(0.5); q.look = 0.6; yield* s.wait(1.3); q.look = 0; yield* down(s, q, 1.1); })());
  },
  *flee(s) { const { cricket: k, cobra: q } = s.as; k.a = k.b = 0; const w = s.way(k.x); yield* s.all(down(s, q, 0.5), (function* (): Act { if (!s.cast.includes(k)) return; if (isNaN(k.cx)) yield* s.hop(k, k.x + Math.sign(w.x - k.x) * Math.min(16, Math.abs(w.x - k.x)), 8, 0.3); yield* s.leave(k, w, 50, 8, 9); })()); },
};
function* down(s: Stage, q: Pup, sec: number): Act { const b = q.b, d = q.d, a = q.a, l = q.look; yield* s.over(sec * 0.55 * Math.max(0.1, b), (u) => { q.b = b * (1 - ease(u)); q.d = d * (1 - u); q.look = l * (1 - u); }); yield* s.over(sec * 0.45, (u) => (q.a = a * (1 - ease(u)))); s.drop(q); }

// ------------------------------------------------------------------ the frog and the fly

const lunch: Drama = {
  floors: [3], bugs: true, half: 56, near: 38,
  *play(s) {
    const f = add(s, "frog", frog, { run: 60, stride: 12, long: 15 }), y = add(s, "fly", fly, { wing: true, run: 70 }), w = s.way(s.at, ["door"]), o = Math.sign(s.at - w.x) || 1; y.on = false;
    f.x = w.x - o * (w.half + 12); f.y = 0.2; f.cx = w.x - o * w.half; f.cs = -o; f.dir = o; { let left = Math.abs(s.at - 14 * o - f.x); while (left > 2) { const d = Math.min(18, left); yield* s.hop(f, f.x + o * d, 7, 0.36); left -= d; if ((f.x - f.cx) * o > 13) { f.cx = NaN; f.y = 2; } yield* s.wait(0.3); } } f.cx = NaN; f.y = 2;
    y.on = true; y.x = w.x - o * (w.half + 6); y.y = -30; y.cx = w.x - o * w.half; y.cs = -o; const m = 13; const near = function* (dx: number, dy: number, sec: number): Act { let t = 0; const g = s.fly(y, f.x + o * dx, dy, 44, 9); while (!g.next().done) { if ((y.x - y.cx) * o > 5) y.cx = NaN; yield; } y.cx = NaN; yield* s.over(sec, () => { t += s.dt; y.x = f.x + o * dx + Math.sin(t * 6) * 3; y.y = dy + Math.cos(t * 8.3) * 2.2; }); };
    const shot = function* (dx: number, dy: number, dodge: [number, number]): Act { f.d = dx; f.e = dy; const x0 = y.x, y0 = y.y; yield* s.over(0.09, (k) => { f.a = k; f.b = 0.3; y.x = lerp(x0, f.x + o * dodge[0], k); y.y = lerp(y0, dodge[1], k); }); yield* s.over(0.14, (k) => (f.a = 1 - k)); f.a = 0; f.b = 0; };
    yield* near(m + 7, -17, 1.4); yield* shot(m + 7, -19, [m + 1, -28]); yield* near(m + 11, -24, 1.1); yield* shot(m + 11, -26, [3, -21]);
    // it lands where no tongue will ever reach: on the end of his nose
    yield* near(5, -20, 0.3); y.a = 1; { const x0 = y.x, y0 = y.y; yield* s.over(0.3, (k) => { y.x = lerp(x0, f.x + o * 5.6, k); y.y = lerp(y0, -5.2, k); }); } y.dir = -o; yield* s.over(0.4, (k) => (f.look = k)); yield* s.wait(1.1); f.blink = 1; yield* s.wait(0.15); f.blink = 0; yield* s.wait(0.3);
    f.d = 9; f.e = -13; yield* s.over(0.1, (k) => (f.a = k)); y.a = 0; { yield* s.over(0.35, (k) => { y.x = f.x + o * lerp(5.6, -4, k); y.y = lerp(-5.2, -8.4, k) - Math.sin(k * Math.PI) * 6; if (k > 0.3) f.a = 0; }); } y.a = 1; f.look = -1; yield* s.wait(1.2); f.look = 0;
    // he gives it up. He yawns; and that is that
    y.a = 0; const hover = function* (): Act { yield* s.over(1.5, (k) => { y.x = f.x + o * lerp(-4, 13, ease(k)) + Math.sin(s.t * 7) * 1.2; y.y = lerp(-9, -14, Math.sin(k * 1.5)) + Math.cos(s.t * 9); }); }; const yawn = function* (): Act { yield* s.wait(1); yield* s.over(0.7, (k) => (f.b = ease(k))); f.blink = 1; }; yield* s.all(hover(), yawn());
    { const x0 = y.x, y0 = y.y; yield* s.over(0.35, (k) => { y.x = lerp(x0, f.x + o * 4.4, k); y.y = lerp(y0, -3.6, k); y.size = 1 - 0.4 * k; }); } s.drop(y); f.b = 0; yield* s.wait(0.25); f.blink = 0; f.look = 0.5; f.fear = 1.6; yield* s.wait(0.9); yield* s.over(0.3, (k) => (f.fear = 1.6 * (1 - k))); f.look = 0; yield* s.wait(1.1);
    yield* hops(s, f);
  },
  *flee(s) { const { frog: f, fly: y } = s.as; f.a = f.b = f.look = f.blink = 0; y.a = 0; yield* s.all(hops(s, f, 1.7), s.cast.includes(y) ? (y.on ? s.flyOff(y, 70) : (function* (): Act { s.drop(y); })()) : s.wait(0)); },
};
/** Away by the nearest door, in jumps. */
export function* hops(s: Stage, f: Pup, v = 1): Act { const w = s.way(f.x, ["door"]), o = Math.sign(w.x - f.x) || 1, end = w.x + o * (w.half + 14); while ((end - f.x) * o > 1) { const d = Math.min(19 * Math.sqrt(v), (end - f.x) * o), into = (w.x - o * w.half - f.x) * o < 14; if (into) { f.cx = w.x + o * w.half; f.cs = o; f.y = 0.2; } yield* s.hop(f, f.x + o * d, 7, 0.36 / v); yield* s.wait(0.22 / v / v); } s.drop(f); }

// ------------------------------------------------------------------ the mirror

const vanity: Drama = {
  floors: [2], half: 52, near: 48, nerve: 0.8,
  *play(s) {
    const b = add(s, "ape", baboon, { run: 74, stride: 20, long: 26 }), m = new Pup(mirror); m.rot = 1.2; b.held = m; b.pose(APE.walk, 9, true);
    const w = s.way(s.at, ["door"]), o = Math.sign(s.at - w.x) || 1; yield* s.enter(b, w, s.at, 24, 19, 26); b.pose(APE.sit, 6); yield* s.over(0.6, (k) => (m.rot = lerp(1.2, -0.15, k))); yield* s.wait(0.6);
    // there is somebody in it
    b.pose(APE.gaze, 7); yield* s.over(0.9, (k) => (m.glow = k)); yield* s.wait(0.5); b.pose(APE.start, 22); b.b = 1; yield* s.hop(b, b.x - o * 3, 3, 0.22); b.dir = o; yield* s.wait(0.8);
    // it looks behind the mirror. Nobody. It looks again
    b.b = 0; b.pose(APE.behind, 7); yield* s.over(0.4, (k) => (m.rot = lerp(-0.15, -0.5, k))); yield* s.wait(0.9); b.pose(APE.gaze, 6); yield* s.over(0.4, (k) => (m.rot = lerp(-0.5, -0.15, k))); yield* s.wait(0.6); b.pose(APE.start, 20); b.b = 0.8; yield* s.wait(0.5); b.b = 0; b.pose(APE.gaze, 5); yield* s.wait(0.7);
    // and is rather handsome
    b.pose(APE.preen, 6); yield* s.over(1.7, (k) => { b.look = Math.sin(k * 9) * 0.5; m.glow = 0.6 + 0.4 * Math.sin(k * 11); }); b.pose(APE.gaze, 6); yield* s.over(0.7, () => (b.look = -0.3)); b.blink = 1; yield* s.wait(0.2); b.blink = 0; yield* s.wait(0.6); b.look = 0;
    b.pose(APE.walk, 7); yield* s.over(0.5, (k) => (m.rot = lerp(-0.15, 1.2, k))); yield* s.leave(b, s.way(b.x, ["door"], o), 27, 19, 26);
  },
  *flee(s) { const b = s.as.ape; b.look = b.blink = 0; b.b = 1; b.pose(APE.start, 20); if (b.held) b.held.rot = 1.1; yield* s.wait(0.3); b.b = 0; b.pose(APE.walk, 14); yield* s.leave(b, s.way(b.x, ["door"]), 74, 22, 26); },
};

// ------------------------------------------------------------------ a star comes loose from the ceiling

const fallen: Drama = {
  floors: [4], bugs: true, half: 48, near: 34, nerve: 0.5,
  *play(s) {
    const top = s.h.frieze + 1, st = add(s, "star", star, { thing: true, x: s.at, y: top + 4, glow: 0 }); st.size = 0.9;
    // it twinkles up there a while like the others, and lets go
    yield* s.over(1.2, (k) => { st.glow = k * 0.8; st.ph = Math.sin(k * 20) * 0.12 * k; }); { let v = 0; while (st.y < 2) { v += 120 * s.dt; st.y = Math.min(2, st.y + v * s.dt); st.ph += s.dt * 5; if (Math.random() < s.dt * 22) grain(4, G.Glint, st.x + rnd(-3, 3), st.y - 6, 0, 0, 0.5, 1.6); yield; } } for (let i = 0; i < 8; i++) grain(4, G.Spark, st.x, 0, rnd(-30, 30), rnd(-34, -8), rnd(0.3, 0.8)); yield* s.hop(st, st.x + 7, 7, 0.4); yield* s.hop(st, st.x + 3, 2, 0.2);
    // a beetle has seen the sun come up often enough to know what is wanted
    const w = s.way(st.x + 20, ["chink", "door"]), b = add(s, "beetle", scarab, { run: 30, stride: 5, long: 9 }), o = Math.sign(st.x - w.x) || 1; yield* s.enter(b, w, st.x - o * 17, 25, 5, 9); b.d = 1.4; yield* s.wait(0.8); yield* s.go(b, st.x - o * 10, 12, 5); yield* s.wait(0.3); b.d = 0;
    // it tries it as a ball: it has corners
    for (let i = 0; i < 2; i++) { const x0 = b.x, sx = st.x, p0 = st.ph; yield* s.over(0.5, (k) => { b.x = x0 + o * 5 * ease(k); b.mv = 1; b.ph += s.dt * 22; st.x = sx + o * 5 * ease(k); st.ph = p0 + o * 1.257 * ease(k); st.z = Math.sin(k * Math.PI) * 1.6; }); b.mv = 0; yield* s.wait(0.4); } b.d = 1.2; yield* s.wait(0.6); b.d = 0;
    yield* rise(s, b, st, 1);
  },
  *flee(s) { const { beetle: b, star: st } = s.as; if (!s.cast.includes(st)) { yield* s.scatter(); return; } if (!b || !s.cast.includes(b)) { yield* s.over(0.9, (k) => (st.glow = 0.9 - k * 0.4)); const f = add(s, "beetle", scarab, { run: 30, stride: 5, long: 9 }), w = s.way(st.x, ["chink", "door"]); yield* s.enter(f, w, st.x - (Math.sign(st.x - w.x) || 1) * 10, 48, 5, 9); yield* rise(s, f, st, 1.8); } else { b.d = 0; b.cx = NaN; b.y = 2; yield* rise(s, b, st, 1.8); } },
};
/** It takes the star in its arms and flies it home. */
function* rise(s: Stage, b: Pup, st: Pup, v: number): Act {
  const x0 = b.x, bz = b.z, top = s.h.frieze + 5; st.z = 0; yield* s.over(0.5 / v, (k) => { b.b = Math.max(b.b, k); b.x = lerp(x0, st.x, ease(k)); b.z = lerp(bz, 9, ease(k)); }); const y0 = b.y - b.z; b.z = 0; b.y = y0; b.wing = true; let t = 0; const sx = st.x;
  while (b.y > top - 6) { t += s.dt; b.y -= Math.min(24, 6 + t * 12) * v * s.dt; b.x = sx + Math.sin(t * 2.1) * 5; b.rot = Math.sin(t * 2.1) * 0.1; st.x = b.x; st.y = b.y + 8; st.ph *= 1 - Math.min(1, s.dt * 3); if (Math.random() < s.dt * 9) grain(s.h.n, G.Glint, st.x + rnd(-4, 4), st.y - 2, 0, 6, 0.6, 1.4); yield; }
  // it hammers it in with its head, and it is a painted star again
  for (let i = 0; i < 3; i++) { const y = b.y; yield* s.over(0.13, (k) => (b.y = y + Math.sin(k * Math.PI) * 3)); yield* s.wait(0.12 / v); } for (let i = 0; i < 5; i++) grain(s.h.n, G.Glint, st.x + rnd(-6, 6), st.y - rnd(0, 7), 0, 0, 0.7, 2.4); yield* s.all(s.over(1.1, (k) => { st.glow = 0.8 * (1 - k); st.size = 0.9 * (1 - k * k); }), s.flyOff(b, 36)); s.drop(st);
}

// ------------------------------------------------------------------ the market in shells

const shells: Drama = {
  floors: [5], bugs: true, half: 62, near: 44, nerve: 0.8,
  *play(s) {
    const big = add(s, "shell", shell, { thing: true, x: s.at + 6 }); big.a = 3; big.b = 0; // it walks in as itself, and sits down
    const w0 = s.way(s.at + 30, ["door", "chink"], 1); big.b = 1; big.stride = 5; yield* s.enter(big, w0, s.at + 6, 15, 5, 12); yield* s.wait(0.3); yield* s.over(0.5, (k) => (big.b = 1 - ease(k)));
    const a = add(s, "a", crab, { run: 40, stride: 6, long: 14 }), b = add(s, "b", crab, { run: 40, stride: 6, long: 14 }); a.a = 0; b.a = 2; b.e = 1; b.size = 0.86; const w = s.way(s.at - 20, ["door", "chink"], -1);
    yield* s.all(s.enter(a, w, s.at - 10, 16, 6, 15), (function* (): Act { b.on = false; yield* s.wait(1.6); b.on = true; yield* s.enter(b, w, s.at - 32, 15, 6, 15); })());
    // what a house! It measures it, knocks; nobody home
    a.look = 1; a.d = 1; yield* s.wait(0.7); yield* s.go(a, big.x - 9, 14, 6); for (let i = 0; i < 2; i++) { yield* s.over(0.14, (k) => (a.d = 1 - Math.sin(k * Math.PI))); yield* s.wait(0.13); } a.d = 0; yield* s.wait(0.6);
    // out of the old one, quick; and the one behind has it at once
    const old = add(s, "old", shell, { thing: true, x: a.x - 2.4, y: a.y }); old.a = 0; a.a = -1; const x0 = a.x; yield* s.over(0.3, (k) => { a.x = x0 + 4 * k; old.x = lerp(x0 - 2.4, x0 - 6, k); }); a.look = -1;
    const bx = function* (): Act { yield* s.go(b, old.x - 6, 30, 6); const left = add(s, "left", shell, { thing: true, x: b.x - 2.4, y: b.y }); left.a = 2; left.size = 0.86; b.a = -1; const q = b.x; yield* s.over(0.25, (k) => (b.x = lerp(q, old.x + 2.4, k))); s.drop(old); b.a = 0; b.b = 1; yield* s.over(0.4, (k) => (b.b = 1 - k)); b.d = 1; yield* s.wait(0.4); b.d = 0; };
    const ax = function* (): Act { yield* s.wait(0.5); a.look = 0; // and as it puts its foot in the door, the house opens its eyes
      yield* s.over(0.35, (k) => (big.b = ease(k))); big.dir = -1; yield* s.wait(0.6); a.d = 1; yield* s.hop(a, a.x - 3, 4, 0.25); };
    yield* s.all(bx(), ax()); yield* s.wait(0.5);
    // it is a small world. The big one goes, much offended; the bare one has the little yellow one, and is glad of it
    const left = s.as.left, go = function* (): Act { big.dir = 1; yield* s.leave(big, s.way(big.x + 20, ["door", "chink"], 1), 20, 5, 13); };
    const mine = function* (): Act { a.d = 0; yield* s.wait(0.4); a.y = 3; yield* s.go(a, left.x + 2.4, 34, 6); s.drop(left); a.a = 2; a.b = 1; a.dir = 1; yield* s.over(0.3, (k) => (a.b = 1 - 0.4 * k)); yield* s.over(0.9, (k) => { a.x += Math.sin(k * 30) * 0.12; a.b = 0.6 * (1 - k); }); a.y = 2; };
    const off = function* (): Act { yield* s.wait(0.8); yield* s.leave(b, s.way(b.x + 30, ["door", "chink"], 1), 16, 6, 15); };
    yield* s.all(go(), mine(), off()); a.look = 1; yield* s.wait(0.7); a.look = 0; yield* s.leave(a, s.way(a.x, ["door", "chink"], -1), 17, 6, 15);
  },
  *flee(s) { // three stones that were not here a moment ago
    const cs = [s.as.a, s.as.b].filter((p) => p && s.cast.includes(p)), big = s.as.shell; const bare = cs.find((p) => p.a < 0), free = ["old", "left"].map((k) => s.as[k]).filter((p) => p && s.cast.includes(p));
    if (bare && free[0]) { yield* s.go(bare, free[0].x + 2.4, 60, 6); bare.a = free[0].a; s.drop(free[0]); } yield* s.over(0.2, (k) => { for (const p of cs) p.b = Math.max(p.b, k); if (big) big.b = Math.min(big.b, 1 - k); }); for (const p of cs) p.mv = 0; if (big) big.mv = 0;
    yield* s.until(() => himTo(s.h, s.at) > 85, 14); yield* s.over(0.6, (k) => { for (const p of cs) p.b = 1 - k; if (big && s.cast.includes(big)) big.b = k; }); free.shift(); const rest = free.filter((p) => s.cast.includes(p));
    const acts = [...cs, ...(big && s.cast.includes(big) ? [big] : [])].map((p) => s.leave(p, s.way(p.x, ["door", "chink"]), 24, 6, 15)); for (const p of rest) { p.b = 1; acts.push(s.leave(p, s.way(p.x, ["door", "chink"]), 20, 5, 12)); } yield* s.all(...acts);
  },
};

// ------------------------------------------------------------------ a hand from the Sleepers

const servant: Drama = {
  floors: [6], half: 60, near: 46, nerve: 0.8,
  can: (h) => h.doors.some((d) => !d.barred),
  at: (h) => { let b = h.doors[0].x, bd = -1; for (const w of h.doors) { if (w.x < h.v0 + 60 || w.x > h.v1 - 60 || w.x < h.lo + 20 || w.x > h.hi - 20) continue; const d = h.here ? Math.min(260, Math.abs(HIM.x - w.x)) + Math.random() * 60 : Math.random() * 99; if (d > bd) { bd = d; b = w.x; } } return b; },
  *play(s) {
    let dr = s.h.doors[0]; for (const w of s.h.doors) if (Math.abs(w.x - s.at) < Math.abs(dr.x - s.at)) dr = w;
    const o = s.at < (s.h.lo + s.h.hi) / 2 ? 1 : -1, x0 = dr.x - o * dr.half, h = add(s, "hand", hand, { thing: true, x: x0, y: 1, dir: o }), u = add(s, "doll", ushabti, { thing: true }); h.cx = x0; h.cs = -o; h.a = 0;
    // it had stood its little servant by the door; its fingers knock it down, and it rolls out of reach
    u.x = x0 - o * 6; u.cx = x0; u.cs = -o; u.y = 1.2; const u0 = u.x; yield* s.over(0.9, (k) => (u.x = lerp(u0, x0 + o * 9, ease(k)))); u.cx = NaN; const stand = u.x; yield* s.wait(0.5); yield* s.over(0.7, (k) => (h.a = 12 * ease(k))); yield* s.over(0.3, (k) => { u.rot = o * 1.5 * k * k; h.a = 12 + 2 * k; }); yield* s.over(0.9, (k) => { u.x = stand + o * 24 * ease(k); u.rot = o * (1.5 + 0.12 * Math.sin(k * 14) * (1 - k)); }); u.y = 2; yield* s.over(0.4, (k) => (h.b = k)); yield* s.wait(0.5); h.b = 0;
    // it feels about for it, on its fingertips. Not there. Not there either
    h.d = 1; yield* s.over(1.4, (k) => (h.a = lerp(14, 21, ease(k)))); yield* s.over(0.5, (k) => (h.a = lerp(21, 15, ease(k)))); h.d = 0; yield* s.wait(0.4); h.d = 0.6; yield* s.over(1.2, (k) => (h.a = lerp(15, 22, ease(k)))); h.d = 0; yield* s.over(0.5, (k) => (h.b = k * 0.5)); yield* s.wait(0.5); h.b = 0; // it drums its fingers
    h.d = 1.2; yield* s.wait(1); h.d = 0;
    // a mouse, who has seen all this from the wainscot, gives the thing a push
    const w = s.way(u.x + o * 26, ["chink", "door"], o), m = add(s, "mouse", mouse, { run: 60, stride: 5, long: 9 }); m.d = 1; yield* s.enter(m, w, u.x + o * 14, 26, 5, 10); m.a = 0; yield* s.over(0.2, (k) => (m.a = k)); yield* s.wait(0.6); m.a = 0; yield* s.go(m, u.x + o * 8, 14, 5);
    { const ux = u.x, mx = m.x, to = x0 + o * 24; for (let i = 0; i < 3; i++) { yield* s.over(0.4, (k) => { const q = (i + ease(k)) / 3; u.x = lerp(ux, to, q); m.x = u.x + (mx - ux); m.mv = 1; m.ph += s.dt * 26; }); m.mv = 0; yield* s.wait(0.2); } }
    // the hand has it; and the hand remembers its manners
    h.d = 0.8; yield* s.over(0.5, (k) => (h.a = lerp(22, 24, k))); h.d = 0; m.dir = -o; yield* s.over(0.3, (k) => { h.a = lerp(24, 29, k); }); m.fear = 1; yield* s.wait(0.3); { const hy = h.y; for (let i = 0; i < 2; i++) yield* s.over(0.36, (k) => { h.y = hy - 6 * Math.sin(Math.min(1, k * 1.2) * Math.PI) - 1.5; m.a = 0; }); h.y = hy; } m.fear = 0; m.blink = 1; yield* s.wait(0.4);
    const pull = function* (): Act { h.b = 0; const a0 = h.a, ux = u.x; yield* s.over(0.3, (k) => (h.a = lerp(a0, 23, k))); u.cx = x0; u.cs = -o; yield* s.over(0.9, (k) => { h.a = lerp(23, -4, ease(k)); u.x = ux + (h.a - 23) * o; }); s.drop(u, h); };
    yield* s.all(pull(), (function* (): Act { yield* s.wait(0.5); yield* s.leave(m, w, 34, 5, 10); })());
  },
  *flee(s) { const { hand: h, doll: u, mouse: m } = s.as, acts: Act[] = []; h.d = h.b = 0; h.y = 1; const o = h.dir;
    if (m && s.cast.includes(m)) { m.a = m.fear = 0; acts.push(s.leave(m, s.way(m.x), 60, 5, 10)); }
    acts.push((function* (): Act { const a0 = h.a, need = s.cast.includes(u) ? Math.max(a0, (u.x - h.x) * o - 1) : a0; if (s.cast.includes(u) && Math.abs(need - a0) > 0.5) yield* s.over(0.22, (k) => (h.a = lerp(a0, need, ease(k)))); const ux = u.x; u.cx = h.x; u.cs = -o; yield* s.over(0.35, (k) => { h.a = lerp(need, -5, ease(k)); u.x = ux + (h.a - need) * o; }); s.drop(h, u); })()); yield* s.all(...acts); },
};

// ------------------------------------------------------------------ one bolt too few

/** The patch bolted over the foot of one of the Engine's lungs. It is always there (maplife.ts draws it); here it comes loose. */
export const PATCH = { x: NaN, y: -13, o: 1, sag: 0, a: true, b: true };
export const patchesOf = (h: Hall) => [h.pillars[2], h.pillars[Math.max(4, h.pillars.length - 3)]];
const BOLT = new Pup(bolt);
export function patch(c: C, x: number) {
  const mine = x === PATCH.x, o = mine ? PATCH.o : 1; c.save(); c.translate(x, PATCH.y); if (mine) { c.translate(-7 * o, 0); c.rotate(PATCH.sag * o); c.translate(7 * o, 0); }
  c.fillStyle = "#10151b"; c.fillRect(-9.8, -5.8, 19.6, 11.6); c.fillStyle = "#5e6c74"; c.fillRect(-9, -5, 18, 10); c.fillStyle = "#93a5ad"; c.fillRect(-9, -5, 18, 0.9); c.strokeStyle = "#39444b"; c.lineWidth = 0.6; c.strokeRect(-5, -2.8, 10, 5.6);
  for (let i = 0; i < 2; i++) { const bx = (i ? 7 : -7) * o; c.fillStyle = "#0b0e12"; c.beginPath(); c.arc(bx, 0, 1.4, 0, TAU); c.fill(); if (!mine || (i ? PATCH.b : PATCH.a)) { c.save(); c.translate(bx, 1.4); c.scale(0.85, 0.85); bolt(c, BOLT); c.restore(); } } c.restore();
}

const repair: Drama = {
  floors: [7], half: 48, near: 40, nerve: 0.4, at: (h) => { const [a, b] = patchesOf(h); return h.here && Math.abs(HIM.x - a) < Math.abs(HIM.x - b) ? b : a; },
  *play(s) {
    const m = add(s, "mender", mender, { run: 52, stride: 8, long: 14 }), b1 = new Pup(bolt), b2 = new Pup(bolt), n = s.h.n, px = s.at, py = PATCH.y, w = s.way(px, ["door"]), o = Math.sign(px - w.x) || 1; b1.thing = b2.thing = true; PATCH.x = px; PATCH.o = o;
    yield* s.enter(m, w, px - o * 22, 19, 8, 15); m.dir = o; yield* s.go(m, px - o * 15, 12, 8); yield* s.over(0.4, (k) => (m.a = k)); m.glow = 1;
    const lose = function* (p: Pup, x: number, end: number): Act { p.on = true; if (!s.cast.includes(p)) s.cast.push(p); p.x = x; p.y = py + 1.6; let v = 0; while (p.y < 2) { v += 220 * s.dt; p.y = Math.min(2, p.y + v * s.dt); p.ph += s.dt * 9; yield; } grain(n, G.Spark, p.x, 1, 14, -20, 0.4); yield* s.hop(p, p.x + (end - x) * 0.6, 5, 0.3); const q = p.x; yield* s.over(0.5, (k) => { p.x = lerp(q, end, 1 - (1 - k) ** 2); p.ph += s.dt * 12 * (1 - k); }); };
    const weld = function* (): Act { yield* s.over(0.7, () => { m.a = 1 + Math.sin(s.t * 30) * 0.03; if (Math.random() < s.dt * 40) grain(n, G.Spark, m.x + o * 10, -15, rnd(-20, 20), rnd(-26, 4), rnd(0.2, 0.6)); }); };
    const fetch = function* (p: Pup, x: number): Act { yield* s.over(0.2, (k) => (m.a = 1 - k)); yield* s.go(m, p.x - Math.sign(p.x - m.x || o) * 10.6, 24, 8); yield* s.wait(0.2); s.drop(p); p.on = true; m.held = p; p.ph = 0; yield* s.over(0.3, (k) => (m.a = k * 0.6)); yield* s.go(m, x - o * 10, 22, 8); m.dir = o; yield* s.over(0.3, (k) => (m.a = 0.6 + 0.4 * k)); };
    // one falls; it brings it back; and as that one goes in, the other comes out
    PATCH.b = false; yield* s.all(lose(b1, px + 7 * o, px + 27 * o), s.over(0.25, (k) => (PATCH.sag = 0.35 * k * k))); m.look = 1; yield* s.wait(0.4); m.look = 0; yield* fetch(b1, px + 5 * o); m.held = null; PATCH.b = true; yield* s.over(0.2, (k) => (PATCH.sag = 0.35 * (1 - k))); yield* weld(); yield* s.wait(0.3);
    PATCH.a = false; yield* s.all(lose(b2, px - 7 * o, px - 28 * o), s.over(0.25, (k) => (PATCH.sag = -0.05 * k))); m.look = -1; yield* s.wait(0.9); m.d = 0.6; yield* s.wait(0.7); m.d = 0; m.look = 0;
    // it considers the matter; and bolts on the bolt with a good hard bang of its own head
    yield* fetch(b2, px - 7 * o); m.held = null; PATCH.a = true; PATCH.sag = 0; for (let i = 0; i < 2; i++) { const x0 = m.x; yield* s.over(0.28, (k) => { m.x = x0 + o * (k < 0.6 ? -4 * ease(k / 0.6) : lerp(-4, 2, (k - 0.6) / 0.4)); m.mv = 1; }); for (let j = 0; j < 4; j++) grain(n, G.Spark, m.x + o * 7, -13, rnd(-24, 24), rnd(-26, 0), 0.4); m.x = x0; } m.mv = 0; yield* s.wait(0.5); m.look = 1; m.glow = 0; yield* s.wait(0.5); m.look = 0; yield* s.over(0.3, (k) => (m.a = 1 - k));
    yield* s.leave(m, s.way(m.x, ["door"]), 21, 8, 15);
  },
  *flee(s) { const m = s.as.mender; m.look = m.d = 0; const loose = s.cast.find((p) => p.thing); if (loose && !m.held) { yield* s.go(m, loose.x - Math.sign(loose.x - m.x || 1) * 10.6, 60, 8); s.drop(loose); loose.on = true; m.held = loose; } m.a = 0.5; yield* s.leave(m, s.way(m.x, ["door"]), 52, 8, 15); },
};

// ------------------------------------------------------------------ the eye that reads

const reading: Drama = {
  floors: [6, 7, 8, 9], half: 52, near: 46, nerve: 1.3,
  *play(s) {
    const m = add(s, "mouse", mouse, { run: 60, stride: 5, long: 9 }), e = add(s, "eye", orb, { wing: true, run: 60 }); m.d = 1; e.on = false; const w = s.way(s.at, ["chink", "door"]), o = Math.sign(s.at - w.x) || 1; yield* s.enter(m, w, s.at, 27, 5, 10); yield* s.over(0.25, (k) => (m.a = k)); yield* s.wait(0.6); m.a = 0;
    const d = s.way(s.at + o * 30, ["door"], o); e.on = true; e.x = d.x + o * (d.half + 8); e.y = -26; e.cx = d.x + o * d.half; e.cs = o; e.dir = -o; const fly = s.fly(e, s.at + o * 20, -17, 32, 2); while (!fly.next().done) { if ((e.cx - e.x) * o > 9) e.cx = NaN; yield; } e.cx = NaN; e.dir = -o; e.z = 0;
    // it reads the mouse from end to end. The mouse is a statue
    m.dir = o; m.fear = 1; e.a = 1; yield* s.wait(0.5); yield* s.over(0.3, (k) => (e.b = k)); yield* s.over(2, (k) => { e.d = 0.95 - 0.35 * Math.sin(k * 6.3); }); yield* s.over(0.2, (k) => (e.b = 1 - k)); e.b = 0; yield* s.wait(0.5);
    // then the mouse reads the eye, in the way that mice do
    m.fear = 0; yield* s.over(0.2, (k) => (m.a = k)); yield* s.wait(0.3); m.a = 0; yield* s.go(m, s.at + o * 7, 12, 5); yield* s.over(0.3, (k) => (m.a = k)); { const x0 = e.x; e.blink = 1; yield* s.wait(0.12); e.blink = 0; e.fear = 1; yield* s.over(0.5, (k) => (e.x = x0 + o * 6 * ease(k))); } yield* s.wait(0.5); m.a = 0; yield* s.hop(m, m.x + o * 7, 4, 0.25); m.a = 1;
    // it has never been read before
    yield* s.over(0.15, (k) => (e.y = -17 - 7 * k)); e.dir = o; const go = s.flyOff(e, 58, d); const beat = function* (): Act { yield* s.wait(0.5); m.b = 1; yield* s.wait(0.7); m.b = 0; yield* s.wait(0.5); m.a = 0; yield* s.leave(m, s.way(m.x), 30, 5, 10); }; yield* s.all(go, beat());
  },
};

// ------------------------------------------------------------------ the double

const MAN = ["....HHHHH....", "....HHHHH....", "....HHHHH....", "....HHHHH....", "...HHHHHHH...", "....FFFFF....", "....FEFEF....", "....FMMMF....", ".....FFF.....", "...CCCCCCC..T", "..CCCCCCCCC.T", "..CCCCCCCC.AA", "..CC.CCCC.AA.", "..CC.CCCC....", ".C.CCCCCC....", "...CCCCCCC...", "..CCC...CCC..", "...LL...RR...", "...LL...RR...", "...LLL..RRR.."];
interface Mote { k: string; x: number; y: number; d: number }
const MOTES: Mote[] = []; MAN.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== ".") MOTES.push({ k: r[x], x: (x - 6) * 1.28, y: (y - 19.4) * 1.28, d: (19 - y) / 19 * 0.6 + ((x * 7 + y * 13) % 10) / 45 }); });
/** A little man of the ship's dust, made by something that has seen him once. p.a: how much of him has come together (0..1), out of a chink p.d away; p.b: his hat lifted; p.e: the top of his head too; p.look. */
function double(c: C, p: Pup) {
  const m = p.mv, t = p.t, sw = Math.sin(p.ph); c.fillStyle = `rgba(0,0,0,${(0.25 * p.a).toFixed(3)})`; c.beginPath(); c.ellipse(0, 0.3, 7 * p.a, 0.9, 0, 0, TAU); c.fill();
  for (let i = 0; i < MOTES.length; i++) {
    const q = MOTES[i], k = ease((p.a * 1.8 - q.d) / 1), top = q.k === "H", head = top || q.k === "E" || (q.k === "F" && q.y < -16.5); let x = q.x, y = q.y - Math.abs(sw) * 0.7 * m;
    if (q.k === "L") { x += sw * 2.6 * m; y -= Math.max(0, Math.cos(p.ph)) * 1.8 * m; } else if (q.k === "R") { x -= sw * 2.6 * m; y -= Math.max(0, -Math.cos(p.ph)) * 1.8 * m; } if (top) y -= p.b * 5; else if (head) y -= p.e * 5; if (q.y < -13) x += p.look * 1; if (p.b > 0 && (q.k === "A" || q.k === "T")) { x -= p.b * 4; y -= p.b * 9; }
    if (k <= 0) continue; if (k < 1) { const w = (1 - k) * 9, a = t * 5 + i; x = lerp(p.d + Math.cos(a) * 1.5, x, k) + Math.cos(a) * w * 0.4; y = lerp(-1.6, y, k) + Math.sin(a) * w * 0.35 - Math.sin(k * Math.PI) * 5; }
    const f = 0.75 + 0.25 * Math.sin(t * 6 + i * 2.4); c.globalAlpha = Math.min(1, k * 3) * f; c.fillStyle = q.k === "T" ? "#ffd37a" : q.k === "E" ? "#06181a" : q.k === "M" ? "#d8fff6" : q.k === "F" ? "#9ff3e4" : top ? "#2f8f90" : q.k === "C" ? "#43c4b6" : "#2a8a88"; c.fillRect(x - 0.62, y - 0.62, 1.24, 1.24);
  }
  c.globalAlpha = 1;
}
const copy: Drama = {
  floors: [8, 9], half: 46, near: 40, nerve: 0.8,
  *play(s) {
    const w = s.way(s.at, ["chink"]), o = Math.sign(s.at - w.x) || 1, m = add(s, "man", double, { thing: true, x: s.at, dir: o }); m.d = -Math.abs(s.at - w.x); yield* s.over(3.2, (k) => (m.a = k)); yield* s.wait(0.5); m.look = 1; yield* s.wait(0.4); m.look = -1; yield* s.wait(0.5); m.look = 0;
    // he tries walking. He has seen it done
    const strut = function* (x: number): Act { yield* s.go(m, x, 15, 15); }; yield* strut(s.at + o * 18); yield* s.wait(0.4); yield* strut(s.at - o * 4); m.dir = -m.dir; yield* s.wait(0.3);
    // and the hat: one lifts it, so
    yield* s.over(0.3, (k) => (m.b = ease(k))); yield* s.wait(0.5); yield* s.over(0.3, (k) => (m.b = 1 - ease(k))); yield* s.wait(0.5); yield* s.over(0.3, (k) => { m.b = ease(k); m.e = ease(k); }); yield* s.wait(0.9); for (let i = 0; i < 4; i++) { m.look = i % 2 ? 1 : -1; yield* s.wait(0.12); } m.look = 0; yield* s.over(0.12, (k) => { m.b = m.e = 1 - k; }); yield* s.wait(0.8);
    yield* gone(s, m, w.x);
  },
  *flee(s) { // the man himself! He is saluted; and there is nobody there
    const m = s.as.man; m.mv = 0; m.dir = Math.sign(HIM.x - m.x) || 1; if (m.a > 0.8) { yield* s.over(0.2, (k) => (m.b = Math.max(m.b, ease(k)))); yield* s.wait(0.35); yield* s.over(0.15, (k) => { m.b = 1 - k; m.e *= 1 - k; }); } yield* gone(s, m, s.way(m.x, ["chink"]).x);
  },
};
function* gone(s: Stage, m: Pup, x: number): Act { m.d = (x - m.x) * m.dir; const a0 = m.a; yield* s.over(1.7 * a0, (k) => (m.a = a0 * (1 - k))); s.drop(m); }

// ------------------------------------------------------------------ the cat and the cushion

const cushion: Drama = {
  floors: [2, 3, 4], half: 52, near: 42, nerve: 0.8,
  *play(s) {
    const g = add(s, "hog", hedgehog, { run: 30, stride: 6, long: 10 }), k = add(s, "cat", cat(s.h.n === 2 ? TAWNY : BLACK), { run: 78, stride: 15, long: 26 }); k.on = false; k.pose(CAT.stand, 9, true); const w = s.way(s.at, ["door"]), o = Math.sign(s.at - w.x) || 1;
    yield* s.enter(g, w, s.at, 15, 6, 10); const d = s.way(s.at - o * 10, ["door"], -o); k.on = true; const come = s.enter(k, d, s.at - o * 34, 26, 13, 26); while (!come.next().done) { if (Math.abs(k.x - g.x) < 70) g.look = -0.6; yield; } k.dir = o;
    // round things are for batting
    yield* s.over(0.3, (q) => { g.a = q; g.look = 0; }); k.pose(CAT.stalk, 7); yield* s.wait(0.6); yield* s.go(k, s.at - o * 20, 11, 11); yield* s.wait(0.3); k.pose(CAT.reach, 16); yield* s.wait(0.24); g.fear = 1.4; const gx = g.x; k.fear = 1; k.pose(CAT.puff, 22); yield* s.all(s.hop(k, k.x - o * 9, 8, 0.32), s.over(0.4, (q) => (g.x = gx + o * 4 * ease(q)))); k.dir = o; g.fear = 0; yield* s.wait(0.6);
    // it nurses its paw, and gives the thing a wide berth, as though that were the way it was going
    k.fear = 0; k.pose(CAT.wash, 9); yield* lick(s, k, 1.6); k.pose(CAT.stand, 8); yield* s.wait(0.3); k.y = 3.4; yield* s.all((function* (): Act { yield* s.leave(k, s.way(k.x, ["door"], -o), 24, 13, 26); })(), (function* (): Act { yield* s.wait(1.6); yield* s.over(0.5, (q) => (g.a = 1 - q)); g.look = -0.5; yield* s.wait(0.6); g.look = 0; yield* s.leave(g, s.way(g.x, ["door", "chink"], o), 16, 6, 10); })());
  },
  *flee(s) { const { hog: g, cat: k } = s.as, acts: Act[] = []; if (s.cast.includes(k)) { k.look = k.fear = 0; if (!k.on) s.drop(k); else { k.pose(CAT.stand, 14); acts.push(s.leave(k, s.way(k.x, ["door"]), 78, 16, 26)); } } if (s.cast.includes(g)) acts.push((function* (): Act { const a = g.a; yield* s.over(0.2, (q) => (g.a = Math.max(a, q))); yield* s.until(() => himTo(s.h, g.x) > 62, 9); yield* s.over(0.5, (q) => (g.a = 1 - q)); yield* s.leave(g, s.way(g.x), 24, 6, 10); })()); yield* s.all(...acts); },
};

// ------------------------------------------------------------------ the cobra and the mouse

/** Done, one way or the other: back down where it came from, a good deal more slowly if there is a mouse in it. */
const hunt: Drama = {
  floors: [0, 1, 2, 3, 4], half: 58, near: 44, nerve: 1.5, at: concert.at,
  *play(s) {
    const o = s.at < (s.h.lo + s.h.hi) / 2 ? 1 : -1, m = add(s, "mouse", mouse, { run: 84, stride: 5, long: 9 }), q = add(s, "cobra", cobra, { thing: true }); q.x = s.at + o * 15; q.dir = o; q.cx = s.at - o * 3.2; q.cs = -o;
    const w = s.way(s.at + o * 60, ["door", "chink"], o), here = s.at + o * rnd(27, 33); let x = s.at + o * rnd(62, 74); yield* s.enter(m, w, x, 34, 5, 10);
    // along the foot of the wall, a bit at a time: there is something to be smelt everywhere
    const nose = function* (sec: number): Act { yield* s.over(sec, () => (m.look = 0.35 + Math.sin(s.t * 8) * 0.25)); m.look = 0; }, up = function* (sec: number): Act { yield* s.over(0.15, (k) => (m.a = k)); m.look = -0.2; yield* s.wait(sec); m.look = 0; yield* s.over(0.15, (k) => (m.a = 1 - k)); };
    while (Math.abs(x - here) > 1) { yield* nose(rnd(0.5, 1.4)); if (Math.random() < 0.4) yield* up(rnd(0.4, 1)); x = Math.abs(x - here) < 16 ? here : x - o * rnd(9, 15); yield* s.go(m, x, 26, 5); }
    // it has found something good. And behind the crack in the wall, so has somebody else
    const eat = function* (): Act { yield* s.wait(0.3); yield* s.over(0.15, (k) => (m.a = k)); m.b = 0; for (let t = 0; t < 4.6; t += s.dt) { m.look = Math.sin(s.t * 24) * 0.06; yield; } };
    const rise = function* (): Act { yield* s.wait(rnd(0.4, 1.2)); yield* s.over(1.7, (u) => (q.a = ease(u))); yield* s.over(1.5, (u) => { q.b = 0.62 * ease(u); q.d = 0.35 * ease(u); }); }; yield* s.all(eat(), rise());
    // nothing moves
    m.look = 0; yield* s.over(rnd(0.7, 1.9), () => (q.look = Math.sin(s.t * 0.9) * 0.12)); const wins = Math.random() < 0.5; if (!wins && Math.random() < 0.5) { m.fear = 1; yield* s.wait(0.22); }
    s.bold = true; if (!wins) { m.fear = 0; m.a = 0; const x0 = m.x, hop = s.hop(m, x0 + o * 22, 8, 0.27); yield* s.all(hop, s.over(0.1, (k) => (q.e = k * k))); m.dir = o; yield* s.all(s.leave(m, w, 84, 5, 9), after(s, q, false)); return; }
    yield* s.over(0.09, (k) => (q.e = k * k)); s.drop(m); q.fear = 0.001; yield* after(s, q, true);
  },
  *flee(s) { // the mouse was never here. The cobra has a look at who it was
    const { mouse: m, cobra: q } = s.as, acts: Act[] = []; if (s.cast.includes(m)) { m.a = m.b = m.fear = m.look = 0; acts.push(s.leave(m, s.way(m.x, ["door", "chink"]), 84, 5, 9)); }
    if (q.a > 0.3) acts.push((function* (): Act { const b0 = q.b, d0 = q.d; yield* s.over(0.35, (k) => { q.b = lerp(b0, 1, ease(k)); q.d = lerp(d0, 1, ease(k)); q.e *= 1 - k; q.look = 0; }); yield* s.wait(1.1); yield* down(s, q, 0.6); })()); else acts.push(down(s, q, 0.3)); yield* s.all(...acts);
  },
};
function* after(s: Stage, q: Pup, fed: boolean): Act {
  yield* s.wait(fed ? 0.35 : 0.12); const b0 = q.b; yield* s.over(0.6, (k) => { q.e = 1 - ease(k); q.b = lerp(b0, 0.5, k); q.d *= 0.97; });
  if (fed) { yield* s.over(2.6, (k) => { q.fear = Math.max(0.001, k); q.look = Math.sin(k * 9) * 0.15 * (1 - k); }); yield* s.wait(0.5); yield* down(s, q, 2.6); } else { yield* s.over(1.6, () => (q.look = Math.sin(s.t * 1.7) * 0.5)); yield* down(s, q, 1.4); }
}

export const DRAMAS: Record<string, Drama> = { runaway, load, supper, flame, duel, concert, lunch, vanity, fallen, shells, servant, repair, reading, copy, cushion, hunt };
