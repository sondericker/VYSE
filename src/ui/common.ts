// Shared drawing helpers and the menu used by the title, pause and settings screens.
import { audio } from "../audio/audio";
import { FONT_DISPLAY, FONT_TEXT, GOLD, rgba, rng } from "../render/theme";

export type C = CanvasRenderingContext2D;

export interface Scene {
  update?(dt: number): void;
  draw(c: C, w: number, h: number, now: number, dt: number): void;
  key?(code: string, repeat: boolean): void;
  keyUp?(code: string): void;
  click?(x: number, y: number): void;
  hover?(x: number, y: number): void;
  enter?(): void;
}

/** Text with wide letter spacing, centred on x. */
export function spaced(c: C, text: string, x: number, y: number, spacing: number) {
  const widths = [...text].map((ch) => c.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let cx = x - total / 2;
  const align = c.textAlign;
  c.textAlign = "left";
  [...text].forEach((ch, i) => { c.fillText(ch, cx, y); cx += widths[i] + spacing; });
  c.textAlign = align;
  return total;
}

const STARS = (() => {
  const R = rng(77);
  return Array.from({ length: 260 }, () => ({ x: R(), y: R(), r: 0.4 + R() * R() * 1.6, p: R() * 6.28, s: 0.5 + R() * 2 }));
})();

export function drawSky(c: C, w: number, h: number, now: number, dim = 1) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#070a16"); g.addColorStop(0.6, "#0d1326"); g.addColorStop(1, "#141a30");
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const u = Math.min(w, h) / 900;
  for (const s of STARS) {
    const a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * s.s + s.p))) * dim;
    c.fillStyle = `rgba(255,255,255,${a * (s.r > 1.4 ? 1 : 0.7)})`;
    c.beginPath(); c.arc(s.x * w, s.y * h, Math.max(0.5, s.r * u), 0, 6.283); c.fill();
  }
}

export function vignette(c: C, w: number, h: number, a = 0.55) {
  const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${a})`);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}

export interface MenuItem {
  label: string;
  value?: () => string;
  select?: () => void;
  adjust?: (d: number) => void;
}

/** A vertical list: arrows or the mouse to move, Enter or a click to choose, left / right to change a value. */
export class Menu {
  index = 0;
  private boxes: { y0: number; y1: number }[] = [];
  private glow: number[] = [];
  constructor(public items: MenuItem[], public title = "") {}

  key(code: string): boolean {
    const n = this.items.length;
    if (code === "ArrowUp" || code === "KeyW") { this.index = (this.index + n - 1) % n; audio.sfx("move"); return true; }
    if (code === "ArrowDown" || code === "KeyS") { this.index = (this.index + 1) % n; audio.sfx("move"); return true; }
    const it = this.items[this.index];
    if ((code === "ArrowLeft" || code === "KeyA") && it.adjust) { it.adjust(-1); audio.sfx("move"); return true; }
    if ((code === "ArrowRight" || code === "KeyD") && it.adjust) { it.adjust(1); audio.sfx("move"); return true; }
    if (code === "Enter" || code === "Space") {
      if (it.select) { audio.sfx("select"); it.select(); } else if (it.adjust) { it.adjust(1); audio.sfx("move"); }
      return true;
    }
    return false;
  }
  hover(_x: number, y: number) {
    this.boxes.forEach((b, i) => { if (y >= b.y0 && y < b.y1 && this.index !== i) { this.index = i; audio.sfx("move"); } });
  }
  click(x: number, y: number, w: number) {
    this.boxes.forEach((b, i) => {
      if (y < b.y0 || y >= b.y1) return;
      this.index = i;
      const it = this.items[i];
      if (it.adjust && !it.select) { it.adjust(x < w / 2 ? -1 : 1); audio.sfx("move"); }
      else if (it.select) { audio.sfx("select"); it.select(); }
    });
  }

  /** Draws the list centred on cx, starting at y. Returns the y below the last item. */
  draw(c: C, cx: number, y: number, u: number, now: number, dt: number): number {
    c.textAlign = "center"; c.textBaseline = "middle";
    if (this.title) {
      c.font = `600 ${u * 30}px ${FONT_DISPLAY}`;
      c.fillStyle = GOLD;
      spaced(c, this.title.toUpperCase(), cx, y, u * 8);
      y += u * 34;
      c.strokeStyle = rgba(GOLD, 0.5); c.lineWidth = Math.max(1, u);
      c.beginPath(); c.moveTo(cx - u * 150, y); c.lineTo(cx + u * 150, y); c.stroke();
      y += u * 40;
    }
    const step = u * 46;
    this.boxes = [];
    this.items.forEach((it, i) => {
      const on = i === this.index;
      this.glow[i] = (this.glow[i] ?? 0) + ((on ? 1 : 0) - (this.glow[i] ?? 0)) * Math.min(1, dt * 12);
      const gl = this.glow[i];
      const text = it.label + (it.value ? "   " + it.value() : "");
      c.font = `${on ? 600 : 500} ${u * (22 + gl * 2)}px ${FONT_DISPLAY}`;
      c.fillStyle = rgba(on ? "#ffe9b0" : "#b9a988", 0.6 + 0.4 * gl);
      c.shadowColor = rgba(GOLD, 0.8 * gl); c.shadowBlur = u * 14 * gl;
      const tw = spaced(c, text.toUpperCase(), cx, y, u * 4);
      c.shadowBlur = 0;
      if (gl > 0.05) {
        // a small diamond on each side of the chosen line
        c.fillStyle = rgba(GOLD, gl);
        const b = Math.sin(now * 3) * u * 2;
        for (const s of [-1, 1]) {
          const dx = cx + s * (tw / 2 + u * 26 + b);
          c.beginPath(); c.moveTo(dx, y - u * 6); c.lineTo(dx + u * 5, y); c.lineTo(dx, y + u * 6); c.lineTo(dx - u * 5, y); c.closePath(); c.fill();
        }
      }
      this.boxes.push({ y0: y - step / 2, y1: y + step / 2 });
      y += step;
    });
    return y;
  }
}

export function bar(v: number) {
  const n = Math.round(v * 10);
  return "■".repeat(n) + "□".repeat(10 - n);
}

export function body(c: C, u: number, size = 20, italic = false) {
  c.font = `${italic ? "italic " : ""}500 ${u * size}px ${FONT_TEXT}`;
}
