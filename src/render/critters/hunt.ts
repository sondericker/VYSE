// The cobra and the mouse, in a room. The mouse is the one that was always there, keeping to the foot of its wall
// (ambient.ts); the cobra is the one that lives in the room, if one does. It comes up out of a crack near where the
// mouse is busy, or over the floor a little at a time: only while the mouse has something else on its mind; when it
// looks up, there is nothing there but a line on the floor. Then a stillness. Then it is over, one way or the other:
// as often as not the mouse is quicker. Fed, it goes off with a lump in its middle, and wants nothing for a good while.
// If he comes hurrying by, the mouse is gone long before he gets there; it owes him that. Purely to look at.
import type { Colony, Habitat } from "./life";
import { SPOTS } from "./duel";
import { GS, homeGap } from "./gap";
import { Bug, Layer, TAU } from "./kit";

const wrap = (a: number) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const REST = 0, WALK = 1, HIDDEN = 3, F = Layer.Floor;
/** The mouse, as the snake finds it: where it is, whether it is out of its hole, whether it is keeping still, whether it is looking about; and
 *  `held`: it has more to do out here than it had thought (it has no idea). */
export interface Quarry { x: number; y: number; out: boolean; still: boolean; wary: boolean; held: boolean; bolt(): void; taken(): void }

export class Hunt {
  /** How long until it is hungry; what it is about: 0 nothing, 1 coming up out of a gap, 2 creeping, 3 still, 4 striking, 5 swallowing, 6 it got away. */
  next: number; st = 0; t = 0; private b: Bug | null = null; private n = 0; private lucky = false; private a = 0; caught = 0; missed = 0; spoilt = 0;
  constructor(readonly col: Colony) { this.next = 25 + col.R() * 80; }
  owns(b: Bug) { return this.b === b && this.st >= 2; }
  private let(b: Bug, wait = 1) { b.mode = REST; b.wait = wait; b.v = 0; b.base = b.a; this.b = null; this.st = 0; this.next = 60 + this.col.R() * 110; }
  stop() { const b = this.b; if (b && this.st >= 2) this.let(b); this.b = null; this.st = 0; }

  tick(h: Habitat, q: Quarry | null, dt: number) {
    const { col } = this, R = col.R; this.t += dt; for (const b of col.bugs) if (b.kind === "cobra" && b.lump && this.st !== 5) { b.lump = Math.max(0, b.lump - dt / 260); if (b.lump < 0.25) b.lump = 0; }
    if (!q) return; const b = this.b; q.held = !!b && this.st > 0 && this.st < 4;
    if (!b) {
      if ((this.next -= dt) > 0 || !q.out || (h.alarm ?? 0) > 0.2 || h.danger(q.x, q.y) < 1.6) return; this.next = 4;
      const s = col.bugs.find((o) => o.kind === "cobra" && !col.eco.gone.has(o) && !o.lump && !col.eco.busy(o)); if (!s || (s.gap && s.mode !== HIDDEN) || s.fear > 0.3) return;
      const d = Math.hypot(s.x - q.x, s.y - q.y);
      if (s.mode === HIDDEN) {
        // under the floor it can be anywhere: the crack nearest to where the mouse has its work
        let ok = false; for (let k = 0; k < 24 && !ok; k++) { const a = R() * TAU, r = 0.3 + R() * 0.6, x = q.x + Math.cos(a) * r, y = q.y + Math.sin(a) * r; if (!h.free(x, y, F, false) || !col.crackAt(h, F, x, y)) continue; const g = SPOTS.s, e = Math.hypot(g.x - q.x, g.y - q.y); if (e < 0.45 || e > 1.5 || h.danger(g.x, g.y) < 1.8) continue;
          // (and one that lets it out on the mouse's side, not with its back to it)
          const m = Math.atan2(g.y - q.y, g.x - q.x); let n = g.n; if (isNaN(n)) { if (isNaN(g.t)) continue; n = g.t + Math.PI / 2; if (Math.cos(n - m) < 0) n += Math.PI; } if (Math.cos(n - m) < 0.25) continue;
          ok = [0.15, 0.35, 0.55, 0.75, 0.95].every((d) => h.free(g.x - Math.cos(n) * d, g.y - Math.sin(n) * d, F, false)); if (ok) g.n = n; }
        if (!ok) return; col.setHome(s); s.x = s.hx; s.y = s.hy; s.gap = homeGap(s, GS.Hid); if (!col.peek(s, h)) { s.gap = null; return; } if (s.gap as unknown) s.gap!.wait = 0.8 + R() * 1.2; this.b = s; this.st = 1; this.t = 0; return;
      }
      if (d > 3 || !h.free(s.x, s.y, F, false)) return; this.take(s); return;
    }
    // him, in a hurry: the mouse has heard him, and that is that
    if ((h.alarm ?? 0) > 0.42 && h.danger(q.x, q.y) < 4 && this.st < 5) { if (q.out) q.bolt(); this.spoilt++; if (this.st >= 2) this.let(b, 0.3); else { this.b = null; this.st = 0; this.next = 60; } return; }
    const dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy), to = Math.atan2(dy, dx);
    switch (this.st) {
      case 1: if (!b.gap) this.take(b); else if (b.mode === HIDDEN || this.t > 14) { this.b = null; this.st = 0; this.next = 30; } return;
      case 2: { // a little nearer, while it is not looking
        b.flick = Math.max(0, Math.sin(this.t * 6)) * (Math.sin(this.t * 1.3) > 0.4 ? 1 : 0); b.rear += (0.12 - b.rear) * Math.min(1, dt * 2);
        if (!q.out || this.t > 34 || d > 3.6) { this.let(b); return; }
        if (d < 0.36) { this.st = 3; this.t = 0; this.n = 0.6 + R() * 1.6; b.v = 0; return; }
        const v = q.wary && d < 1.3 ? 0 : d > 1.1 ? 0.34 : d > 0.65 ? 0.2 : 0.11; if (v && this.glide(b, h, q.x, q.y, v, dt) < 0) { this.n += dt; if (this.n > 2) this.let(b); } if (!v) b.v = 0;
        // now and then it is seen
        if (d < 0.9 && !q.wary && R() < dt * 0.05) { q.bolt(); this.missed++; this.st = 6; this.t = 0; } return; }
      case 3: { // nothing moves
        b.v = 0; b.flick = 0; b.rear += (0.3 - b.rear) * Math.min(1, dt * 1.5); b.a += Math.max(-dt * 1.5, Math.min(dt * 1.5, wrap(to - b.a))); if (!q.out || d > 0.62) { this.st = 2; return; }
        if (this.t > this.n && (q.still || this.t > this.n + 3)) { this.st = 4; this.t = 0; this.a = to; this.n = d; this.lucky = R() < (q.still ? 0.5 : 0.2); } return; }
      case 4: { // out, and back
        const reach = Math.min(0.5, this.n) - 0.02; if (this.t < 0.11) { const st = Math.min(reach, (reach / 0.11) * dt); for (let k = 0; k < 4; k++) { b.a = b.base = this.a; col.stepTo(b, b.x + (Math.cos(this.a) * st) / 4, b.y + (Math.sin(this.a) * st) / 4, 0); } if (!this.lucky && this.t > 0.04 && q.out) q.bolt(); return; }
        b.rear = 0.1; if (this.lucky && q.out) { q.taken(); this.caught++; b.lump = 1; b.lumpAt = 0.03; this.st = 5; this.t = 0; } else { q.bolt(); this.missed++; this.st = 6; this.t = 0; } return; }
      case 5: { // down it goes, and so to bed
        b.v = 0; b.rear += ((this.t < 1.6 ? 0.22 : 0) - b.rear) * Math.min(1, dt * 3); b.look = 0; b.flick = this.t > 2.6 ? Math.max(0, Math.sin(this.t * 8)) : 0; b.lumpAt = 0.03 + 0.42 * Math.min(1, Math.max(0, this.t - 0.4) / 4.4); b.lump = 1 - 0.25 * Math.min(1, this.t / 4.8);
        if (this.t > 5) { this.let(b, 0.5); this.next = 320 + R() * 200; if (col.crackAt(h, F, b.x, b.y)) { col.setHome(b); col.aimHome(b, WALK); } } return; }
      case 6: { // where it was. Well
        b.v = 0; b.rear += (0.2 - b.rear) * Math.min(1, dt * 4); b.flick = Math.max(0, Math.sin(this.t * 7)); b.a += Math.sin(this.t * 2.2) * dt * 0.5; if (this.t > 2.4) { this.let(b, 0.4); this.next = 90 + R() * 120; } return; }
    }
  }
  private take(b: Bug) { this.b = b; this.st = 2; this.t = 0; this.n = 0; b.mode = REST; b.gap = null; b.base = b.a; b.act = 0; b.dance = 0; }
  private glide(b: Bug, h: Habitat, x: number, y: number, v: number, dt: number) {
    b.base += Math.max(-2.4 * dt, Math.min(2.4 * dt, wrap(Math.atan2(y - b.y, x - b.x) - b.base))); b.v = v; const st = v * dt;
    for (const o of [Math.sin(b.ph) * 0.8, 0, 0.7, -0.7, 1.4, -1.4]) { const a = b.base + o, nx = b.x + Math.cos(a) * st, ny = b.y + Math.sin(a) * st; if (h.free(nx, ny, F, false)) { b.a = a; this.col.stepTo(b, nx, ny, st); return 1; } } b.v = 0; return -1;
  }
}
