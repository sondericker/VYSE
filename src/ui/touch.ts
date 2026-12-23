// The controls drawn on the glass for fingers: a pad of six ways round a "wait", and four round buttons.
import { app } from "../app";
import { VX, VY } from "../core/hex";
import { hexPath } from "../render/pieces";
import { GOLD, rgba } from "../render/theme";
import { C } from "./common";

const CODES = ["KeyD", "KeyX", "KeyZ", "KeyA", "KeyQ", "KeyE"];
interface Btn { x: number; y: number; r: number; code: string; icon: string }

export class TouchPad {
  private btns: Btn[] = [];
  private held = new Map<number, { b: Btn; next: number }>();
  /** Room the controls need below the chamber (tall screens) or beside it (wide ones), in pixels. */
  below = 0; beside = 0;

  layout(w: number, h: number) {
    const px = app.dpr, sf = app.safe, tall = h > w * 1.05;
    // big enough for a thumb, never more than the screen can spare
    const r = Math.min(px * 33, (tall ? w : h) * 0.085), step = r * 1.9, span = step + r, m = px * 14;
    this.below = tall ? span * 2 + m * 2 + sf.b : 0;
    this.beside = tall ? 0 : span * 2 + m;
    const cx = w - span - m - sf.r, cy = h - span - m - sf.b, b: Btn[] = [{ x: cx, y: cy, r, code: "Space", icon: "wait" }];
    for (let d = 0; d < 6; d++) b.push({ x: cx + VX[d] * step, y: cy + VY[d] * step, r, code: CODES[d], icon: "way" + d });
    const q = r * 0.95, lx = m + q + sf.l, gap = q * 2.35;
    const left: [string, string][] = [["KeyU", "undo"], ["Tab", "eye"], ["KeyR", "reset"], ["KeyN", "book"]];
    left.forEach(([code, icon], i) => b.push({ x: lx + (i % 2) * gap, y: cy + (i < 2 ? 1 : -1) * gap * 0.5, r: q, code, icon }));
    this.btns = b;
  }

  /** A finger came down: true if it landed on a control. */
  press(x: number, y: number, id: number, key: (code: string, repeat: boolean) => void): boolean {
    let best: Btn | null = null, bd = Infinity;
    for (const b of this.btns) { const d = Math.hypot(x - b.x, y - b.y); if (d < b.r * 1.15 && d < bd) { bd = d; best = b; } }
    if (!best) return false;
    this.held.set(id, { b: best, next: performance.now() + 280 });
    key(best.code, false);
    return true;
  }
  release(id: number, keyUp: (code: string) => void) { const p = this.held.get(id); if (p) { this.held.delete(id); keyUp(p.b.code); } }
  /** A held way keeps walking; a held undo keeps rewinding. */
  repeat(key: (code: string, repeat: boolean) => void, every: number) {
    const t = performance.now();
    for (const p of this.held.values()) if (t > p.next && (p.b.icon.startsWith("way") || p.b.code === "KeyU")) { p.next = t + every; key(p.b.code, true); }
  }
  clear() { this.held.clear(); }

  /** dot: the code of a button with something new behind it (the notebook), marked with a beating dot. */
  draw(c: C, dot?: string, now = 0) {
    const down = new Set([...this.held.values()].map((p) => p.b));
    c.save(); c.lineCap = c.lineJoin = "round";
    for (const b of this.btns) {
      const on = down.has(b), way = b.icon.startsWith("way"), wait = b.icon === "wait";
      c.fillStyle = on ? "rgba(240,212,138,0.4)" : "rgba(18,16,24,0.55)"; c.strokeStyle = rgba(GOLD, on ? 0.95 : 0.45); c.lineWidth = Math.max(1, b.r * 0.05);
      c.beginPath(); if (way || wait) hexPath(c, b.x, b.y, b.r * 1.78); else c.arc(b.x, b.y, b.r, 0, 6.283); c.fill(); c.stroke();
      c.strokeStyle = c.fillStyle = rgba(GOLD, 0.95); c.lineWidth = Math.max(1.5, b.r * 0.1);
      if (way) {
        const d = +b.icon[3], s = b.r * 0.36, vx = VX[d], vy = VY[d];
        const at = (f: number, k: number): [number, number] => [b.x + (vx * f - vy * k) * s, b.y + (vy * f + vx * k) * s];
        // an arrow with a shaft: a plain triangle turned by sixty degrees looks like one pointing elsewhere
        c.lineWidth = b.r * 0.14; c.beginPath(); c.moveTo(...at(-1.1, 0)); c.lineTo(...at(1.1, 0)); c.moveTo(...at(0.35, -0.75)); c.lineTo(...at(1.1, 0)); c.lineTo(...at(0.35, 0.75)); c.stroke();
      } else icon(c, b.icon, b.x, b.y, b.r * 0.45);
      if (b.code === dot) { c.fillStyle = "#ff8a5a"; c.beginPath(); c.arc(b.x + b.r * 0.72, b.y - b.r * 0.72, b.r * (0.16 + 0.03 * Math.sin(now * 4)), 0, 6.283); c.fill(); }
    }
    c.restore();
  }
}

/** The small line drawings on the round buttons. */
export function icon(c: C, name: string, x: number, y: number, r: number) {
  c.beginPath();
  if (name === "menu") for (const k of [-1, 0, 1]) { c.moveTo(x - r, y + k * r * 0.7); c.lineTo(x + r, y + k * r * 0.7); }
  else if (name === "undo") { c.arc(x, y + r * 0.1, r, Math.PI * 1.15, Math.PI * 0.35); c.moveTo(x - r * 1.25, y - r); c.lineTo(x - r * 0.95, y - r * 0.3); c.lineTo(x - r * 0.25, y - r * 0.6); }
  else if (name === "reset") { c.arc(x, y, r, Math.PI * 1.7, Math.PI * 1.35); c.moveTo(x + r * 0.2, y - r * 1.45); c.lineTo(x + r * 0.65, y - r * 0.9); c.lineTo(x - r * 0.05, y - r * 0.55); }
  else if (name === "book") { c.moveTo(x, y - r * 0.7); c.lineTo(x, y + r * 0.9); for (const k of [-1, 1]) { c.moveTo(x, y - r * 0.7); c.quadraticCurveTo(x + k * r * 0.7, y - r * 1.05, x + k * r * 1.2, y - r * 0.7); c.lineTo(x + k * r * 1.2, y + r * 0.7); c.quadraticCurveTo(x + k * r * 0.7, y + r * 0.5, x, y + r * 0.9); } }
  else if (name === "eye") { c.moveTo(x - r * 1.2, y); c.quadraticCurveTo(x, y - r * 1.3, x + r * 1.2, y); c.quadraticCurveTo(x, y + r * 1.3, x - r * 1.2, y); c.moveTo(x + r * 0.35, y); c.arc(x, y, r * 0.35, 0, 6.283); }
  else if (name === "wait") { c.moveTo(x - r * 0.6, y - r * 0.85); c.lineTo(x + r * 0.6, y - r * 0.85); c.lineTo(x - r * 0.6, y + r * 0.85); c.lineTo(x + r * 0.6, y + r * 0.85); c.closePath(); }
  c.stroke();
}
