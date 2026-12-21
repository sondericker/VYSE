// Vyse's field notebook: every sign he has met, what it was seen to do, and what it is called.
import { app } from "../app";
import { audio } from "../audio/audio";
import { Color, SIGNS, Sign, VERB } from "../core/words";
import { drawSign, face } from "../render/pieces";
import { verbBar } from "../render/room";
import { drawScene } from "../render/scenes";
import { FONT_DISPLAY, FONT_TEXT, GOLD, rgba } from "../render/theme";
import { save, storeSave } from "../save";
import { C, clamp01, ease, spaced } from "./common";

/** His own reading, written only after the sign has helped him out of a room. */
const READING: Record<Sign, string> = {
  I: "A seated man. Myself, I had supposed; yet it sits quite as well upon a beetle. Whoever wears it goes where I would go.",
  PUSH: "A hand. What it touches will be shoved, and no complaint from the masonry.",
  STOP: "A walled enclosure. Solid; one does not argue with it.",
  UP: "A stair. The way up, and I am all for up.",
  SHUT: "A door bolt. Say it and the door stands there. Unsay it, and one doubts there ever was a door.",
  TALL: "An obelisk. The thing is no larger to look at, and yet the light can no longer step over it.",
  CLEAR: "A feather. Weighty as ever to the hand, and nothing at all to the light.",
  FLOAT: "A boat. I have watched a granite block ride the river like a duck. I shall not be believed.",
  DEVOURS: "The crocodile. It takes what enters, and is finished by the meal.",
  WALK: "A pair of legs. The statue walked. I record it without remark.",
  HOT: "A brazier. Hands off. Ice, water and timber all have their own opinion of it.",
  DEADLY: "The cobra. Let nothing that is I go near it. That includes myself.",
  GLOW: "The sun's disc. Sleeping crystals wake beside it.",
  COLD: "Not one of theirs. Six points, like frost on a window. The river stops to listen.",
  ECHO: "Not one of theirs. The word goes on being true a little after it is spoken.",
  TURN: "A coil of rope. Whatever its light passes through goes round a notch, with the sun. So does whatever it is shoved past.",
  UNTURN: "The same coil, wound the other way, and it does the same thing the other way.",
};
const COLORS: Color[] = ["red", "green", "blue", "magenta", "yellow", "cyan", "white"];
const INK = "#33210d", inkA = (a: number) => `rgba(60,38,14,${a})`;

export class Notebook {
  private i: number;
  private at = -1;
  private edit = false;
  private hits: { x: number; y: number; w: number; h: number; f: () => void }[] = [];
  private field: HTMLInputElement | null = null;

  constructor(private close: () => void) { this.i = Math.max(0, save.seen.length - 1); audio.sfx("page"); }
  private get sign(): Sign | undefined { return save.seen[this.i] as Sign | undefined; }

  private write() {
    if (!this.sign) return;
    this.edit = true;
    // on a touch screen the letters have to come from the system's own keyboard
    if (app.input !== "touch") return;
    const f = (this.field = document.createElement("input"));
    f.maxLength = 16; f.value = save.names[this.sign] ?? "";
    f.style.cssText = "position:fixed;left:10%;top:0;width:80%;opacity:0.01;font-size:16px";
    f.oninput = () => { if (this.sign) save.names[this.sign] = f.value; };
    f.onblur = () => this.done();
    f.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") f.blur(); };
    document.body.append(f); f.focus();
  }
  private done() { this.edit = false; storeSave(); const f = this.field; this.field = null; f?.remove(); }

  /** Letters go to the name being written, not to the game. */
  typing(e: KeyboardEvent): boolean {
    if (!this.edit || !this.sign) return false;
    const n = save.names[this.sign] ?? "";
    if (e.key === "Enter" || e.key === "Escape" || e.key === "Tab") { this.done(); audio.sfx("on"); }
    else if (e.key === "Backspace") save.names[this.sign] = n.slice(0, -1);
    else if (e.key.length === 1 && n.length < 16) save.names[this.sign] = n + e.key;
    return true;
  }
  key(code: string) {
    const go = (d: number) => { const j = clamp01((this.i + d) / Math.max(1, save.seen.length - 1)) * Math.max(0, save.seen.length - 1); if (Math.round(j) !== this.i) { this.i = Math.round(j); audio.sfx("page"); } };
    if (code === "Escape" || code === "KeyN" || code === "KeyU") { this.done(); audio.sfx("back"); this.close(); }
    else if (code === "ArrowLeft" || code === "KeyA") go(-1);
    else if (code === "ArrowRight" || code === "KeyD") go(1);
    else if (code === "ArrowUp" || code === "KeyQ" || code === "KeyE" || code === "KeyW") go(-4);
    else if (code === "ArrowDown" || code === "KeyX" || code === "KeyZ") go(4);
    else if ((code === "Enter" || code === "Space") && app.input === "keys") this.write();
  }
  click(x: number, y: number) {
    for (const h of this.hits) if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { h.f(); return; }
    if (this.edit) this.done();
  }

  draw(c: C, w: number, h: number, now: number) {
    if (this.at < 0) this.at = now;
    // the book always fits: on a tall screen it simply gets smaller
    const u = Math.min(w / 1010, h / 680), k = ease((now - this.at) / 0.35);
    const W = u * 940, H = u * 610, x0 = w / 2 - W / 2, y0 = h / 2 - H / 2 + (1 - k) * u * 60;
    this.hits = [{ x: x0 + W - u * 52, y: y0, w: u * 52, h: u * 52, f: () => this.key("Escape") }];
    c.save();
    c.fillStyle = `rgba(5,5,10,${0.72 * k})`; c.fillRect(0, 0, w, h); c.globalAlpha = k;
    c.fillStyle = "#3a2013"; c.beginPath(); c.roundRect(x0 - u * 14, y0 - u * 14, W + u * 28, H + u * 28, u * 16); c.fill();
    c.strokeStyle = rgba(GOLD, 0.4); c.lineWidth = u * 1.5; c.stroke();
    const g = c.createLinearGradient(x0, 0, x0 + W, 0);
    for (const [p, q] of [[0, "#efe0bd"], [0.47, "#f5e9cc"], [0.5, "#c9b488"], [0.53, "#f5e9cc"], [1, "#e9d8b0"]] as const) g.addColorStop(p, q);
    c.fillStyle = g; c.fillRect(x0, y0, W, H);
    c.strokeStyle = "rgba(90,60,25,0.13)"; c.lineWidth = 1;
    for (let y = y0 + u * 74; y < y0 + H - u * 20; y += u * 26) { c.beginPath(); c.moveTo(x0 + u * 24, y); c.lineTo(x0 + W - u * 24, y); c.stroke(); }
    const text = (s: string, x: number, y: number, size: number, col: string) => { c.font = `italic 500 ${u * size}px ${FONT_TEXT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = col; c.fillText(s, x, y); };
    c.textBaseline = "middle"; c.fillStyle = INK; c.font = `600 ${u * 17}px ${FONT_DISPLAY}`; c.textAlign = "center"; spaced(c, "SIGNS MET WITH", x0 + W * 0.25, y0 + u * 38, u * 3);

    save.seen.forEach((s, i) => {
      const cx = x0 + u * 78 + (i % 4) * u * 104, cy = y0 + u * 112 + Math.floor(i / 4) * u * 104;
      this.hits.push({ x: cx - u * 48, y: cy - u * 48, w: u * 96, h: u * 100, f: () => { this.done(); this.i = i; audio.sfx("page"); } });
      if (i === this.i) { c.fillStyle = "rgba(184,69,47,0.14)"; c.beginPath(); c.arc(cx, cy, u * 46, 0, 6.283); c.fill(); c.strokeStyle = "rgba(184,69,47,0.6)"; c.lineWidth = u * 2; c.stroke(); }
      drawSign(c, s as Sign, cx, cy - u * 5, u * 46, INK);
      text(save.names[s] || "?", cx, cy + u * 38, 17, inkA(0.8));
    });
    // the colours he has used, each by its own mark
    const cols = COLORS.filter((q) => save.used.includes("verb:" + q));
    cols.forEach((q, i) => {
      const x = x0 + u * 36 + (i % 4) * u * 106, y = y0 + H - u * (cols.length > 4 ? 66 : 36) + Math.floor(i / 4) * u * 32;
      c.fillStyle = "#1b1521"; c.fillRect(x, y - u * 9, u * 36, u * 18); verbBar(c, x, y, u * 36, u * 12, q, now);
      text(VERB[q].toLowerCase(), x + u * 70, y, 15, inkA(0.85));
    });

    const s = this.sign, px = x0 + W * 0.75;
    if (s) {
      const used = save.used.includes(s), n = save.names[s] ?? "", by = y0 + u * 402;
      face(c, s, px, y0 + u * 120, u * 190, now, { flat: true });
      if (used) drawScene(c, s, px, y0 + u * 292, u * 360, u * 140, now);
      else {
        c.setLineDash([u * 5, u * 6]); c.strokeStyle = inkA(0.4); c.lineWidth = u * 1.4; c.strokeRect(px - u * 150, y0 + u * 232, u * 300, u * 120); c.setLineDash([]);
        text("Not yet seen at work", px, y0 + u * 292, 20, inkA(0.55));
      }
      this.hits.push({ x: px - u * 160, y: by - u * 30, w: u * 320, h: u * 60, f: () => this.write() });
      c.strokeStyle = this.edit ? "#b8452f" : inkA(0.45); c.lineWidth = u * 1.6; c.beginPath(); c.moveTo(px - u * 150, by + u * 20); c.lineTo(px + u * 150, by + u * 20); c.stroke();
      text(n + (this.edit && now % 1 < 0.55 ? "|" : "") || (this.edit ? "" : "I call it…"), px, by, 28, n || this.edit ? "#5a1c08" : inkA(0.45));
      if (used) { text("", px, 0, 21, INK); wrap(c, READING[s], px, y0 + u * 462, W * 0.4, u * 26); }
    } else text("Nothing yet to record.", px, y0 + H / 2, 22, inkA(0.6));
    text("×", x0 + W - u * 26, y0 + u * 26, 32, INK);
    c.restore();
  }
}

function wrap(c: C, text: string, x: number, y: number, w: number, lh: number) {
  let line = "";
  for (const q of text.split(" ")) {
    if (line && c.measureText(line + " " + q).width > w) { c.fillText(line, x, y); y += lh; line = q; } else line = line ? line + " " + q : q;
  }
  c.fillText(line, x, y);
}

/** Every new sign in a room goes in the book the first time he sees it. */
export function meet(words: string[]): boolean {
  let fresh = false;
  for (const s of SIGNS) if (words.includes(s) && !save.seen.includes(s)) { save.seen.push(s); fresh = true; }
  if (fresh) storeSave();
  return fresh;
}

/** A tablet lifted off the floor and turned in the hand. The back stays blank until the sign has been seen to work. */
export class Turned {
  private at = -1;
  private flip = 0;
  private to = 0;
  constructor(private word: string, private close: () => void) { audio.sfx("page"); }
  key(code: string) { if (code === "Escape" || code === "KeyU") { audio.sfx("back"); this.close(); } else this.turn(); }
  click(_x: number, _y: number) { this.turn(); }
  private turn() { if (this.to) { audio.sfx("back"); this.close(); } else { this.to = 1; audio.sfx("page"); } }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    if (this.at < 0) this.at = now;
    const k = ease((now - this.at) / 0.3), T = Math.min(w, h) * 0.62 * (0.6 + 0.4 * k);
    this.flip += (this.to - this.flip) * Math.min(1, dt * 7);
    const a = this.flip * Math.PI, s = this.word as Sign;
    c.save();
    c.fillStyle = `rgba(5,5,10,${0.75 * k})`; c.fillRect(0, 0, w, h); c.globalAlpha = clamp01(k);
    c.translate(w / 2, h / 2 + Math.sin(now * 1.3) * T * 0.01); c.scale(Math.max(0.02, Math.abs(Math.cos(a))), 1);
    if (Math.cos(a) > 0) face(c, this.word, 0, 0, T, now, { blank: !save.used.includes("VYSE") });
    else {
      c.fillStyle = "#24170b"; c.beginPath(); c.roundRect(-T * 0.36, -T * 0.38, T * 0.72, T * 0.8, T * 0.09); c.fill();
      c.fillStyle = "#d9c08d"; c.beginPath(); c.roundRect(-T * 0.35, -T * 0.37, T * 0.7, T * 0.74, T * 0.08); c.fill();
      if (SIGNS.includes(s) && save.used.includes(s)) drawScene(c, s, 0, 0, T * 0.62, T * 0.5, now);
      else { c.strokeStyle = "rgba(80,50,20,0.25)"; c.lineWidth = T * 0.005; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-T * 0.28 + i * T * 0.065, -T * 0.3); c.lineTo(-T * 0.31 + i * T * 0.07, T * 0.3); c.stroke(); } }
    }
    c.restore();
  }
}
