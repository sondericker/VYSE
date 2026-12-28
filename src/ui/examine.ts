// Examine: what VYSE is facing, brought close and turned in the hands. Opens over a chamber; the sticks (or the arrow
// keys, or a drag of the mouse or a finger) turn it; Examine again, Back or Escape puts it down.
//
// THE INTERFACE BELOW IS SHARED WITH src/ui/play.ts: keep the exported names and signatures.
import { app } from "../app";
import { audio } from "../audio/audio";
import { t } from "../i18n";
import { arrows, first } from "../input";
import type { Ent, State } from "../core/sim";
import { clauseWidth, clauses, drawClause, type Clause } from "../render/room";
import { Cam } from "../render/examine/view3d";
import { Model, modelFor } from "../render/examine/models";
import { keyHints, vignette, type C } from "./common";
import { isDevBuild } from "../devmode";
import { ExamineEggs } from "./eggs";

/** What can be examined: a thing in the room, an inlay cut in the floor, or the hex itself (wall, floor, grille ...). */
export type ExamineTarget =
  | { kind: "ent"; e: Ent }
  | { kind: "inlay"; q: Clause; x: number; y: number }
  | { kind: "tile"; tile: number; x: number; y: number };

export interface ExamineContext {
  /** The room as it stands now (read-only). */
  s: State;
  /** 0 earthly .. 1 alien: the room's palette. */
  alien: number;
  /** VYSE's own cartouche is still hidden. */
  blank: boolean;
  /** The room has been solved before: there is nothing left in it to mistake for a clue (eggs.ts). */
  solved?: boolean;
}

const DEG = Math.PI / 180;
const PITCH = 70 * DEG;
/** The walking keys as nudges: [yaw, pitch] in steps. Up turns its face up toward the eye, as a drag upward does. */
const NUDGE: Record<string, [number, number]> = {
  KeyA: [-1, 0], ArrowLeft: [-1, 0], Numpad4: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], Numpad6: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1], Numpad8: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], Numpad2: [0, 1],
  KeyQ: [-1, -1], Numpad7: [-1, -1], KeyE: [1, -1], Numpad9: [1, -1], KeyZ: [-1, 1], Numpad1: [-1, 1], KeyX: [1, 1], Numpad3: [1, 1],
};
const clampP = (p: number) => Math.max(-PITCH, Math.min(PITCH, p));

export class Examine {
  private at = -1;
  private cam = new Cam();
  private model: Model;
  /** Where it is turned now, where it is going, and how fast it is spinning (radians a second). */
  private yaw = 0.35; private pitch = 22 * DEG;
  private yawT = 0.35; private pitchT = 22 * DEG;
  private vy = 0; private vp = 0;
  private stickAt = -10;
  private lastInput = 0;
  private now = 0;
  private zoom = 1;
  private fixed = false;
  private drag: { id: number; x: number; y: number; moved: boolean; t: number; vx: number; vy: number } | null = null;
  private off: () => void;
  private said: Clause[] = [];
  private eggs: ExamineEggs; private eggAt = 0;

  constructor(private target: ExamineTarget, private ctx: ExamineContext, private close: () => void) {
    audio.sfx("page");
    this.model = modelFor(target, ctx.s, ctx.alien, ctx.blank);
    const wall = target.kind === "tile" && target.tile === 0, glass = target.kind === "ent" && target.e.kind === "mirror";
    this.eggs = new ExamineEggs(wall ? "wall" : glass ? "mirror" : "", wall ? target.x : 0, wall ? target.y : 0, ctx.alien, !!ctx.solved);
    // ?yaw=60&pitch=-20 holds it at that angle, for screenshots
    const q = new URLSearchParams(isDevBuild() ? location.search : "");
    if (q.has("yaw")) { this.yaw = this.yawT = parseFloat(q.get("yaw")!) * DEG; this.fixed = true; }
    if (q.has("pitch")) { this.pitch = this.pitchT = clampP(parseFloat(q.get("pitch")!) * DEG); this.fixed = true; }
    // what a crystal's light is saying now, under it
    if (target.kind === "ent" && target.e.kind === "crystal") this.said = ctx.s.sentences.filter((m) => m.formed && m.src === target.e.id).flatMap((m) => clauses(ctx.s, m));
    this.off = this.listen();
    const shut = close;
    this.close = () => { this.off(); shut(); };
  }

  /** Where the thing is held (x, y, how far round it counts as touching it), and the word Back in the corner. */
  private held: [number, number, number] = [0, 0, 0]; private backAt: [number, number, number, number] | null = null;
  /** The mouse and fingers: a drag turns it (and a flick keeps it turning); a press on it with no drag turns it half
   *  round, and a press beside it, or on Back, puts it down. */
  private listen() {
    const dpr = () => window.devicePixelRatio || 1, born = performance.now();
    const down = (e: PointerEvent) => {
      if (performance.now() - born < 200 || (e.pointerType === "mouse" && e.button !== 0) || this.drag) return;
      this.drag = { id: e.pointerId, x: e.clientX * dpr(), y: e.clientY * dpr(), moved: false, t: performance.now(), vx: 0, vy: 0 };
    };
    const move = (e: PointerEvent) => {
      const d = this.drag; if (!d || e.pointerId !== d.id) return;
      const x = e.clientX * dpr(), y = e.clientY * dpr(), dx = x - d.x, dy = y - d.y, now = performance.now(), dt = Math.max(1, now - d.t) / 1000;
      if (!d.moved && Math.hypot(dx, dy) < 6 * dpr()) return;
      d.moved = true;
      const k = 3.4 / Math.max(300, Math.min(window.innerWidth, window.innerHeight) * dpr());
      this.yawT += dx * k; this.pitchT = clampP(this.pitchT - dy * k);
      // keep up with the hand at once while it holds it
      this.yaw += dx * k * 0.6; this.pitch = clampP(this.pitch - dy * k * 0.6);
      d.vx = d.vx * 0.5 + ((dx * k) / dt) * 0.5; d.vy = d.vy * 0.5 + ((-dy * k) / dt) * 0.5;
      d.x = x; d.y = y; d.t = now; this.vy = 0; this.vp = 0; this.lastInput = this.now;
    };
    const up = (e: PointerEvent) => {
      const d = this.drag; if (!d || e.pointerId !== d.id) return;
      this.drag = null; this.lastInput = this.now;
      if (!d.moved) {
        const [hx, hy, hr] = this.held, b = this.backAt, back = !!b && d.x >= b[0] && d.x <= b[2] && d.y >= b[1] && d.y <= b[3];
        if (back || Math.hypot(d.x - hx, d.y - hy) > hr) { audio.sfx("back"); this.close(); } else this.half();
        return;
      }
      // a flick: it goes on turning, and eases to a stop (unless the hand stopped before letting go)
      if (performance.now() - d.t < 90) { this.vy = Math.max(-9, Math.min(9, d.vx)); this.vp = Math.max(-6, Math.min(6, d.vy)); }
    };
    const wheel = (e: WheelEvent) => { this.zoom = Math.max(0.7, Math.min(1.6, this.zoom * Math.exp(-e.deltaY * 0.0012))); this.lastInput = this.now; };
    window.addEventListener("pointerdown", down); window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); window.addEventListener("wheel", wheel, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); window.removeEventListener("wheel", wheel);
    };
  }

  /** Put it away without a sound: the room is being left. */
  dispose() { this.off(); this.off = () => {}; }

  private half() { this.yawT += Math.PI; this.lastInput = this.now; audio.sfx("page"); }

  /** Codes as the play scene receives them: "Examine", "Escape", "KeyU" (B), the walking keys (KeyA, KeyD, ArrowUp ...). */
  key(code: string) {
    if (code === "Examine" || code === "Escape" || code === "KeyU" || code === "Backspace" || code === "Clear") { audio.sfx("back"); this.close(); return; }
    const n = NUDGE[code];
    // a stick sends walking codes too: while it is held, it turns the thing itself
    if (!n || this.now - this.stickAt < 0.3) return;
    this.yawT += n[0] * 45 * DEG; this.pitchT = clampP(this.pitchT + n[1] * 30 * DEG); this.vy = this.vp = 0; this.lastInput = this.now;
  }
  /** The app sends a click on every press; the viewer's own pointer listeners tell a click from a drag. */
  click(_x: number, _y: number) { /* see listen() */ }

  /** The analog sticks, read directly: whichever stick of any pad is pushed furthest. */
  private sticks(): [number, number] {
    let bx = 0, by = 0, bm = 0;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      for (let i = 0; i + 1 < p.axes.length && i < 4; i += 2) { const x = p.axes[i], y = p.axes[i + 1], m = Math.hypot(x, y); if (m > bm) { bm = m; bx = x; by = y; } }
    }
    if (bm < 0.15) return [0, 0];
    // past the dead zone, the push grows from nothing, and gently at first
    const k = ((bm - 0.15) / 0.85) ** 1.6 / bm;
    return [bx * k, by * k];
  }

  private step(dt: number) {
    const [sx, sy] = this.sticks();
    if (sx || sy) {
      this.stickAt = this.now; this.lastInput = this.now;
      // the stick sets the speed; the thing takes a moment to get going and to stop
      this.vy += (sx * 3.6 - this.vy) * Math.min(1, dt * 9); this.vp += (-sy * 2.4 - this.vp) * Math.min(1, dt * 9);
    } else {
      const f = Math.exp(-dt * (this.now - this.stickAt < 0.4 ? 9 : 2.6)); this.vy *= f; this.vp *= f;
    }
    this.yawT += this.vy * dt;
    const p = clampP(this.pitchT + this.vp * dt); if (p !== this.pitchT + this.vp * dt) this.vp = 0; this.pitchT = p;
    // left alone for a while, it turns slowly by itself
    const idle = this.now - this.lastInput;
    if (!this.fixed && idle > 4 && !this.drag) { const a = Math.min(1, (idle - 4) / 2.5); this.yawT += a * 0.24 * dt; this.pitchT += (22 * DEG - this.pitchT) * Math.min(1, dt * 0.4 * a); }
    const k = Math.min(1, dt * (this.drag ? 16 : 7));
    this.yaw += (this.yawT - this.yaw) * k; this.pitch += (this.pitchT - this.pitch) * k;
  }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    if (this.at < 0) { this.at = now; this.lastInput = now; }
    this.now = now;
    this.step(Math.min(0.05, dt));
    const k = Math.min(1, (now - this.at) / 0.45), e = 1 - (1 - k) ** 3;
    c.save();
    // the room goes dark around it, and a warm light falls where it is held
    c.fillStyle = `rgba(6,8,18,${0.86 * e})`; c.fillRect(0, 0, w, h);
    const said = this.said.length, rows = Math.min(3, said), band = rows ? Math.min(h * 0.085, w * 0.06) * (rows * 1.15 + 0.4) : 0;
    const cx = w / 2, cy = (h - band) * 0.5;
    const pool = c.createRadialGradient(cx, cy, 0, cx, cy, Math.min(w, h) * 0.55);
    pool.addColorStop(0, `rgba(255,176,96,${0.13 * e})`); pool.addColorStop(0.5, `rgba(255,150,80,${0.05 * e})`); pool.addColorStop(1, "rgba(255,150,80,0)");
    c.fillStyle = pool; c.fillRect(0, 0, w, h);
    vignette(c, w, h, 0.5 * e);
    const m = this.model, tall = m.top + 0.5;
    const s = Math.min(((h - band) * 0.64) / Math.max(tall, 2.9), w * 0.2) * this.zoom * (0.86 + 0.14 * e);
    this.held = [cx, cy, s * Math.max(1.5, m.top / 2 + 0.75)];
    this.cam.set(this.yaw, this.pitch, cx, cy + (1 - e) * h * 0.18, s, m.top / 2);
    c.globalAlpha = e;
    // its shadow on the dark below it
    const [fx, fy] = this.cam.project(0, 0, 0), sh = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    sh.addColorStop(0, "rgba(0,0,0,0.55)"); sh.addColorStop(1, "rgba(0,0,0,0)");
    c.save(); c.translate(fx, fy + s * 0.04); c.scale(s * 1.5, s * (0.12 + 0.5 * Math.abs(Math.sin(this.pitch)))); c.fillStyle = sh; c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill(); c.restore();
    m.draw(c, this.cam, now);
    if (this.lastInput > this.eggAt) { this.eggAt = this.lastInput; this.eggs.stir(); }
    this.eggs.draw(c, this.cam, now, e);
    // under a crystal: what its light is saying now
    if (said) {
      const ch = Math.min(h * 0.085, (w * 0.8) / 3.5 / Math.min(2, said)), per = Math.max(1, Math.floor((w * 0.9) / (clauseWidth(ch) * 1.1)));
      this.said.slice(0, per * 3).forEach((q, i) => {
        const r = Math.floor(i / per), inRow = Math.min(per, said - r * per), col = i % per;
        const x = w / 2 + (col - (inRow - 1) / 2) * clauseWidth(ch) * 1.1, y = h - band + ch * (0.7 + r * 1.15);
        drawClause(c, q, x, y, ch, now, { alpha: e, blank: this.ctx.blank });
      });
    }
    // how to turn it and how to put it down, in the corner, for the device in hand
    if (app.input !== "touch") {
      const pad = app.input === "pad", u = Math.min(w / 1010, h / 680) * 1.3;
      // i18n: the examine viewer's corner hint: the stick or arrow keys turn the thing being looked at
      const at = keyHints(c, u, w - u * 28, u * 34, [[pad ? t("STICK") : arrows(), t("Turn it")], [first(pad ? "pad" : "keys", "back"), t("Back")]], e * 0.85);
      this.backAt = [at[1] - u * 8, u * 14, w, u * 54];
    }
    c.restore();
  }
}
