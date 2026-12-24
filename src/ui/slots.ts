// The list of save slots: what each holds, how long it has been played and when it was last saved.
import { app } from "../app";
import { audio } from "../audio/audio";
import { lang, t, tk, upper } from "../i18n";
import { FONT_DISPLAY, FONT_TEXT, GOLD, rgba } from "../render/theme";
import { SlotInfo, slots } from "../save";
import { floorNo } from "../levels";
import { C, MenuPage, fillFit, fit, goldFill, ornament, panel, spaced, spacedLeft } from "./common";

/** Time played, in hours and minutes. */
export function played(sec: number): string {
  const m = Math.floor(sec / 60), h = Math.floor(m / 60);
  // i18n: time played in a save, under an hour
  if (!h) return t("{m} min", { m });
  // i18n: time played in a save: hours and minutes
  return t("{h} h {m} min", { h, m: m % 60 });
}

/** When a save was last saved, in the player's own way of writing dates. */
export function savedWhen(ms: number): string {
  try { return new Intl.DateTimeFormat(lang(), { dateStyle: "medium", timeStyle: "short" }).format(new Date(ms)); }
  catch { return new Date(ms).toLocaleString(); }
}

/** One card a slot, then Back. Enter on a card calls `pick`; Back or Escape calls `close`. */
export class SlotsPage implements MenuPage {
  private sel: number;
  private info: SlotInfo[] = slots();
  private boxes: { i: number; x: number; y: number; w: number; h: number }[] = [];
  private glow: number[] = [];

  constructor(private pick: (i: number, s: SlotInfo) => void, private close: () => void, at = 0) { this.sel = at; }

  /** Read the slots again, after one has been erased. */
  refresh() { this.info = slots(); }

  private get n() { return this.info.length + 1; }
  private choose() {
    audio.sfx("select");
    if (this.sel >= this.info.length) this.close(); else this.pick(this.sel, this.info[this.sel]);
  }
  key(code: string): boolean {
    if (code === "ArrowUp" || code === "KeyW") { this.sel = (this.sel + this.n - 1) % this.n; audio.sfx("move"); return true; }
    if (code === "ArrowDown" || code === "KeyS") { this.sel = (this.sel + 1) % this.n; audio.sfx("move"); return true; }
    if (code === "Enter" || code === "Space") { this.choose(); return true; }
    if (code === "Escape" || code === "Backspace") { audio.sfx("back"); this.close(); return true; }
    return false;
  }
  private at(x: number, y: number) { return this.boxes.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h); }
  hover(x: number, y: number) { const b = this.at(x, y); if (b && b.i !== this.sel) { this.sel = b.i; audio.sfx("move"); } }
  click(x: number, y: number) { const b = this.at(x, y); if (b) { this.sel = b.i; this.choose(); } }
  wheel() { /* three cards always fit */ }

  draw(c: C, now: number, dt: number) {
    const W = c.canvas.width, H = c.canvas.height, u = app.u, cx = W / 2;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.textBaseline = "middle";
    const cw = Math.min(W - u * 48, u * 620), ch = u * 104, gap = u * 18;
    const total = u * 80 + this.info.length * (ch + gap) + u * 50;
    let y = Math.max(u * 30, (H - total) / 2);

    // ---- the heading
    c.textAlign = "center";
    c.font = `600 ${u * 30}px ${FONT_DISPLAY}`;
    c.fillStyle = goldFill(c, y, u * 30);
    c.shadowColor = rgba(GOLD, 0.45); c.shadowBlur = u * 18;
    // i18n: the heading of the list of save slots, in capitals; also the title-menu line that opens it
    const head = upper(t("Saves"));
    spaced(c, head, cx, y, u * 9 * fit(c, head, W - u * 60, u * 9));
    c.shadowBlur = 0;
    ornament(c, cx, y + u * 36, u * 170, u, 1);
    y += u * 80;

    this.boxes = [];
    const x0 = cx - cw / 2;
    this.info.forEach((s, i) => {
      const on = i === this.sel;
      this.glow[i] = (this.glow[i] ?? 0) + ((on ? 1 : 0) - (this.glow[i] ?? 0)) * Math.min(1, dt * 12);
      const g = this.glow[i];
      c.fillStyle = "rgba(4,5,11,0.62)"; c.beginPath(); c.roundRect(x0, y, cw, ch, u * 4); c.fill();
      panel(c, x0, y, cw, ch, u, 0.75 + 0.25 * g);
      if (g > 0.01) {
        c.strokeStyle = rgba(GOLD, 0.7 * g); c.lineWidth = Math.max(1, u * 1.5);
        c.shadowColor = rgba(GOLD, 0.6 * g); c.shadowBlur = u * 14 * g;
        c.beginPath(); c.roundRect(x0, y, cw, ch, u * 4); c.stroke(); c.shadowBlur = 0;
      }
      const lx = x0 + u * 28, rx = x0 + cw - u * 28, half = cw / 2 - u * 40;
      // the slot's name, and under it how far it has come
      c.textAlign = "left";
      c.font = `600 ${u * 22}px ${FONT_DISPLAY}`;
      c.fillStyle = g > 0.5 ? goldFill(c, y + u * 34, u * 22, 1) : rgba("#d9c595", 0.8 + 0.2 * g);
      // i18n: the name of a save slot (set in capitals): Save 1, Save 2, Save 3
      const name = upper(t("Save {n}", { n: i + 1 }));
      spacedLeft(c, name, lx, y + u * 34, u * 4 * fit(c, name, half, u * 4));
      c.font = `italic 500 ${u * 18}px ${FONT_TEXT}`;
      c.fillStyle = rgba("#e2d4b8", 0.6 + 0.3 * g);
      // i18n: a save slot with nothing in it yet
      const what = !s.started ? t("Empty")
        // i18n: how far a save has come: the floor reached and the rooms solved
        : t("Floor {f}, {n, plural, one {# room} other {# rooms}}", { f: floorNo(s.floor), n: s.rooms });
      fillFit(c, what, lx, y + u * 72, half);
      if (s.started) {
        // on the right: time played, and when it was saved
        c.textAlign = "right";
        c.font = `500 ${u * 19}px ${FONT_TEXT}`;
        c.fillStyle = rgba("#efe2c2", 0.75 + 0.25 * g);
        // i18n: time played in a save: {time} is "2 h 14 min" or "40 min"
        fillFit(c, t("{time} played", { time: played(s.time) }), rx, y + u * 34, half);
        c.font = `italic 500 ${u * 16}px ${FONT_TEXT}`;
        c.fillStyle = rgba("#cdbb94", 0.6 + 0.3 * g);
        if (s.savedAt) fillFit(c, savedWhen(s.savedAt), rx, y + u * 72, half);
      }
      this.boxes.push({ i, x: x0, y, w: cw, h: ch });
      y += ch + gap;
    });

    // ---- Back
    const on = this.sel === this.info.length;
    c.textAlign = "center";
    c.font = `${on ? 600 : 500} ${u * 21}px ${FONT_DISPLAY}`;
    c.fillStyle = on ? goldFill(c, y + u * 24, u * 21, 1) : rgba("#bfae8a", 0.62);
    if (on) { c.shadowColor = rgba(GOLD, 0.6); c.shadowBlur = u * 14; }
    spaced(c, upper(t(tk("Back"))), cx, y + u * 24, u * 5);
    c.shadowBlur = 0;
    this.boxes.push({ i: this.info.length, x: cx - u * 120, y, w: u * 240, h: u * 48 });
    c.restore();
    void now;
  }
}
