// A chamber being played: input, undo, the frame around the room, and what you hear.
import { app } from "../app";
import { audio } from "../audio/audio";
import { LevelDef, buildState } from "../core/level";
import { Dir, Input, State, anyYou, cloneState, has, stateKey, step } from "../core/sim";
import { P, wordColor } from "../core/words";
import { ALL_LEVELS, Tier, tierOf, tierOpen } from "../levels";
import { RoomView } from "../render/room";
import { BEAM, beamMark, FONT_DISPLAY, FONT_MONO, FONT_TEXT, GOLD, NIGHT, rgba } from "../render/theme";
import { save, storeSave } from "../save";
import { C, Menu, Scene, bar, body, drawSky, spaced, vignette } from "./common";
import { EndScene } from "./end";
import { MapScene } from "./map";

const MOVE: Record<string, Dir> = {
  ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3,
};

import { paceMs, settingsMenu } from "./settings";
export { settingsMenu };

export class PlayScene implements Scene {
  private s: State;
  private view: RoomView;
  private undo: State[] = [];
  private tier: Tier;
  private moves = 0;
  private inspect = false;
  private lastAct = 0;
  private menu: Menu | null = null;
  private pause: Menu;
  private wonAt = -1;
  private hadYou = true;
  private darkAt = -1;
  private shut = "";
  private tone = "";
  private bornAt = -1;
  private muffled = false;
  private buttons: { x: number; y: number; r: number; code: string; icon: string }[] = [];
  /** Moves to play back at once, for screenshots and tests ("EEN.S"). */
  constructor(private def: LevelDef, auto = "") {
    this.tier = tierOf(def.id);
    this.s = buildState(def);
    // ?alien=0.7 shows a chamber as it would look higher up the pyramid
    const q = new URLSearchParams(location.search).get("alien");
    const alien = q ? parseFloat(q) : this.tier.alien;
    this.view = new RoomView(this.s, def.id, alien);
    audio.alien = alien;
    this.pause = new Menu([
      { label: "Resume", select: () => (this.menu = null) },
      { label: "Restart the chamber", select: () => { this.menu = null; this.reset(); } },
      { label: "Settings", select: () => (this.menu = settingsMenu(() => (this.menu = this.pause))) },
      { label: "Leave to the map", select: () => app.go(new MapScene(this.def.id)) },
    ], "Paused");
    for (const ch of auto) this.act(ch === "." ? "wait" : ("ESWN".indexOf(ch) as Dir), true);
    if (auto || location.search.includes("t=")) this.view.settle();
    save.last = def.id; storeSave();
  }

  enter() { this.bornAt = app.now; audio.setMood("room"); audio.sfx("enter"); }

  private doorKey() {
    return this.s.ents.filter((e) => e.kind === "door").map((e) => (has(e, P.SHUT) && !has(e, P.OPEN) ? "s" : "o")).join("");
  }

  private act(input: Input, quiet = false) {
    if (this.s.won) return;
    const before = cloneState(this.s);
    const k0 = stateKey(this.s);
    const doors = this.doorKey();
    const ev = step(this.s, input);
    if (input !== "wait" && stateKey(this.s) === k0 && !this.s.won) {
      // nothing gave way: no turn passes
      const bumps = ev.filter((e) => e.t === "bump");
      this.s = before; this.view.setState(this.s);
      this.view.onEvents(bumps, app.now);
      if (!quiet && bumps.length) audio.sfx("bump");
      return;
    }
    this.undo.push(before);
    this.moves++;
    this.view.onEvents(ev, app.now);
    if (quiet) return;
    let pushed = false, stepped = "", died = "";
    for (const e of ev) {
      if (e.t === "move") { if (e.pushed) pushed = true; else stepped = this.s.ents.find((q) => q.id === e.id)?.kind ?? ""; }
      else if (e.t === "die") died = e.cause;
    }
    if (died) audio.sfx(died === "sink" ? "sink" : "die");
    if (pushed) audio.sfx("push");
    else if (stepped) audio.sfx(stepped === "scarab" || stepped === "rats" ? "skitter" : "step");
    else if (input === "wait") audio.sfx("wait");
    if (this.doorKey() !== doors) audio.sfx("door");
    if (this.s.won) { audio.sfx("win"); this.wonAt = app.now; this.finish(); }
  }

  private finish() {
    const best = save.solved[this.def.id];
    if (best === undefined || this.moves < best) save.solved[this.def.id] = this.moves;
    storeSave();
  }

  private undoOne() {
    if (this.s.won) return;
    const prev = this.undo.pop();
    if (!prev) return;
    this.s = prev; this.view.setState(prev);
    this.moves = Math.max(0, this.moves - 1);
    this.view.rewind = 1;
    audio.sfx("undo");
  }

  private reset() {
    if (this.s.won || !this.undo.length) return;
    this.undo.push(cloneState(this.s));
    const fresh = buildState(this.def);
    this.s = fresh; this.view.setState(fresh);
    this.moves = 0;
    this.view.rewind = 1;
    audio.sfx("reset");
  }

  key(code: string, repeat: boolean) {
    if (this.menu) {
      if (code === "Escape") { audio.sfx("back"); this.menu = this.menu === this.pause ? null : this.pause; }
      else this.menu.key(code);
      return;
    }
    if (code === "Tab") { this.inspect = true; return; }
    if (this.s.won) {
      if (!repeat && app.now - this.wonAt > 0.7 && (code === "Enter" || code === "Space" || code === "Escape")) this.leave();
      return;
    }
    if (code === "Escape") { audio.sfx("select"); this.pause.index = 0; this.menu = this.pause; return; }
    const t = performance.now();
    if (repeat && t - this.lastAct < paceMs()) return;
    if (code in MOVE) { this.lastAct = t; this.act(MOVE[code]); }
    else if (code === "Space") { this.lastAct = t; this.act("wait"); }
    else if (code === "KeyZ" || code === "KeyU" || code === "Backspace") { this.lastAct = t - 30; this.undoOne(); }
    else if (code === "KeyR" && !repeat) this.reset();
  }
  keyUp(code: string) { if (code === "Tab") this.inspect = false; }

  click(x: number, y: number) {
    if (this.menu) { this.menu.click(x, y, app.w); return; }
    if (this.s.won) { if (app.now - this.wonAt > 0.7) this.leave(); return; }
    for (const b of this.buttons) if (Math.hypot(x - b.x, y - b.y) < b.r * 1.2) { this.key(b.code, false); return; }
  }
  hover(x: number, y: number) { this.menu?.hover(x, y); }

  private leave() {
    const all = ALL_LEVELS.every((l) => l.id in save.solved);
    if (all && !save.ended) { save.ended = true; storeSave(); app.go(new EndScene()); }
    else app.go(new MapScene(this.def.id, true));
  }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    const u = app.u;
    const s = this.s;
    drawSky(c, w, h, now, 0.5);
    c.fillStyle = rgba(NIGHT, 0.55); c.fillRect(0, 0, w, h);

    const top = u * 112, bottom = u * 118;
    this.view.layout(u * 24, top, w - u * 48, h - top - bottom, app.dpr);
    this.view.draw(c, now, dt, this.inspect);

    // ---- sound follows the light
    for (const f of this.view.formed) audio.rule(f.neg);
    if (this.view.lost && !this.view.formed.length) audio.ruleLost();
    this.view.formed = []; this.view.lost = 0;
    const lv: Record<string, number> = { red: 0, blue: 0, green: 0 };
    for (const q of s.segs) if (q.color in lv) lv[q.color] = Math.max(lv[q.color], q.word ? 1 : 0.45);
    const tone = JSON.stringify(lv) + (this.menu ? "p" : "");
    if (tone !== this.tone) { this.tone = tone; audio.beams(this.menu ? {} : lv); }
    const you = anyYou(s);
    if (!you && this.hadYou && !s.won) { audio.sfx("dark"); this.darkAt = now; }
    else if (you && !this.hadYou && !s.won) audio.sfx("light");
    this.hadYou = you;
    audio.setMood(s.won ? "won" : you ? "room" : "tense");
    if (!!this.menu !== this.muffled) { this.muffled = !!this.menu; audio.muffle(this.muffled); }

    vignette(c, w, h, 0.6);

    // ---- the name of the chamber
    const intro = Math.min(1, (now - this.bornAt) / 0.9);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.globalAlpha = intro;
    c.font = `600 ${u * 12}px ${FONT_DISPLAY}`;
    c.fillStyle = rgba("#7fd9cc", 0.85);
    spaced(c, `TIER ${this.tier.n}  ·  ${this.tier.name.toUpperCase()}`, w / 2, u * 30, u * 3.5);
    c.font = `600 ${u * 32}px ${FONT_DISPLAY}`;
    c.fillStyle = GOLD; c.shadowColor = rgba(GOLD, 0.5); c.shadowBlur = u * 16;
    spaced(c, this.def.name.toUpperCase(), w / 2, u * 60 + (1 - intro) * u * 6, u * 7);
    c.shadowBlur = 0;
    if (this.def.hint && save.hints) {
      body(c, u, 19, true);
      c.fillStyle = "rgba(226,212,184,0.72)";
      c.fillText(this.def.hint, w / 2, u * 92);
    }
    c.globalAlpha = 1;

    // ---- carved law, on cartouches under the room
    this.cartouches(c, w, h - u * 62, u);

    // ---- corner notes
    c.font = `500 ${u * 12}px ${FONT_DISPLAY}`;
    c.fillStyle = "rgba(200,188,160,0.5)";
    c.textAlign = "left";
    c.fillText(`MOVES  ${this.moves}`, u * 28, h - u * 24);
    if (save.prompts) keycaps(c, [["Z", "UNDO"], ["R", "RESTART"], ["SPACE", "WAIT"], ["TAB", "READ THE LIGHT"], ["ESC", "MENU"]], w - u * 28, h - u * 24, u);

    // ---- buttons for mouse and touch
    this.buttons = [
      { x: w - u * 44, y: u * 44, r: u * 20, code: "Escape", icon: "menu" },
      { x: w - u * 96, y: u * 44, r: u * 20, code: "KeyR", icon: "reset" },
      { x: w - u * 148, y: u * 44, r: u * 20, code: "KeyZ", icon: "undo" },
    ];
    for (const b of this.buttons) this.button(c, b, u);

    // ---- the very first room says how to move, until you do
    if (this.def.id === "0-1" && this.moves === 0 && !s.won) {
      c.textAlign = "center";
      c.globalAlpha = 0.55 + 0.35 * Math.sin(now * 2.4);
      c.font = `600 ${u * 13}px ${FONT_DISPLAY}`;
      c.fillStyle = "#fff1c4";
      spaced(c, "ARROW KEYS OR WASD TO WALK", w / 2, h - u * 150, u * 4);
      c.globalAlpha = 1;
    }

    // ---- no one is YOU
    if (!you && !s.won) {
      const a = Math.min(1, (now - this.darkAt) / 0.6);
      c.globalAlpha = a;
      c.textAlign = "center";
      const y = h - u * 150;
      c.fillStyle = "rgba(8,8,14,0.7)";
      c.beginPath(); c.roundRect(w / 2 - u * 250, y - u * 34, u * 500, u * 68, u * 10); c.fill();
      body(c, u, 24, true);
      c.fillStyle = "#e9dcc0";
      c.fillText("The light has left Vyse.", w / 2, y - u * 10);
      c.font = `500 ${u * 11}px ${FONT_DISPLAY}`;
      c.fillStyle = rgba(GOLD, 0.8);
      spaced(c, "Z  UNDO   ·   SPACE  WAIT   ·   R  RESTART", w / 2, y + u * 16, u * 2);
      c.globalAlpha = 1;
    }

    // ---- cleared
    if (s.won) {
      const t = now - this.wonAt;
      const a = Math.max(0, Math.min(1, (t - 0.5) / 0.6));
      if (a > 0) {
        c.globalAlpha = a;
        c.fillStyle = "rgba(6,6,12,0.55)"; c.fillRect(0, h / 2 - u * 70, w, u * 140);
        c.textAlign = "center";
        c.font = `600 ${u * 40}px ${FONT_DISPLAY}`;
        c.fillStyle = "#fff1c4"; c.shadowColor = GOLD; c.shadowBlur = u * 30;
        spaced(c, "THE WAY OPENS", w / 2, h / 2 - u * 8, u * 12);
        c.shadowBlur = 0;
        body(c, u, 20, true);
        c.fillStyle = "rgba(233,220,192,0.85)";
        const best = save.solved[this.def.id];
        c.fillText(`${this.moves} moves` + (best < this.moves ? `   ·   your best is ${best}` : ""), w / 2, h / 2 + u * 32);
        c.globalAlpha = 1;
      }
      if (t > 3.2) this.leave();
    }

    if (this.menu) {
      c.fillStyle = "rgba(5,6,12,0.82)"; c.fillRect(0, 0, w, h);
      this.menu.draw(c, w / 2, h / 2 - u * 120, u, now, dt);
    }
  }

  private cartouches(c: C, w: number, y: number, u: number) {
    const rules = this.def.carved ?? [];
    if (!rules.length) return;
    c.font = `800 ${u * 15}px ${FONT_MONO}`;
    const gap = u * 8, padX = u * 20, hgt = u * 36;
    const sizes = rules.map((r) => r.split(" ").reduce((p, wd) => p + (wd === "IS" ? u * 32 : c.measureText(wd).width), 0) + gap * 2 + padX * 2);
    const total = sizes.reduce((p, v) => p + v, 0) + u * 16 * (rules.length - 1);
    let x = w / 2 - total / 2;
    c.textBaseline = "middle";
    c.font = `500 ${u * 10.5}px ${FONT_DISPLAY}`;
    c.fillStyle = "rgba(200,188,160,0.55)"; c.textAlign = "center";
    spaced(c, "CARVED IN THE WALL", w / 2, y - hgt / 2 - u * 14, u * 3);
    rules.forEach((r, i) => {
      const wd = sizes[i];
      // the stone plate
      const g = c.createLinearGradient(0, y - hgt / 2, 0, y + hgt / 2);
      g.addColorStop(0, "#3a2c1a"); g.addColorStop(1, "#231a0e");
      c.fillStyle = g;
      c.beginPath(); c.roundRect(x, y - hgt / 2, wd, hgt, hgt / 2); c.fill();
      c.strokeStyle = rgba(GOLD, 0.75); c.lineWidth = Math.max(1, u * 1.4); c.stroke();
      c.strokeStyle = rgba(GOLD, 0.25); c.lineWidth = Math.max(1, u);
      c.beginPath(); c.roundRect(x + u * 3.5, y - hgt / 2 + u * 3.5, wd - u * 7, hgt - u * 7, hgt / 2); c.stroke();
      // the bar that closes a cartouche
      c.strokeStyle = rgba(GOLD, 0.75); c.lineWidth = Math.max(1.5, u * 2);
      c.beginPath(); c.moveTo(x + wd + u * 3, y - hgt * 0.38); c.lineTo(x + wd + u * 3, y + hgt * 0.38); c.stroke();
      c.font = `800 ${u * 15}px ${FONT_MONO}`;
      c.textAlign = "left";
      let cx = x + padX;
      for (const word of r.split(" ")) {
        const col = wordColor(word);
        const ww = word === "IS" ? u * 32 : c.measureText(word).width;
        if (word === "IS") beamMark(c, cx, y, ww, u * 15);
        else { c.fillStyle = col ? BEAM[col] : "#fff"; c.fillText(word, cx, y + u); }
        cx += ww + gap;
      }
      x += wd + u * 16;
    });
  }

  private button(c: C, b: { x: number; y: number; r: number; icon: string }, u: number) {
    c.fillStyle = "rgba(20,18,26,0.6)"; c.strokeStyle = rgba(GOLD, 0.45); c.lineWidth = Math.max(1, u * 1.2);
    c.beginPath(); c.arc(b.x, b.y, b.r, 0, 6.283); c.fill(); c.stroke();
    c.strokeStyle = rgba(GOLD, 0.85); c.lineWidth = Math.max(1.5, u * 2); c.lineCap = "round"; c.lineJoin = "round";
    const r = b.r * 0.45;
    c.beginPath();
    if (b.icon === "menu") { for (const k of [-1, 0, 1]) { c.moveTo(b.x - r, b.y + k * r * 0.7); c.lineTo(b.x + r, b.y + k * r * 0.7); } }
    else if (b.icon === "undo") {
      c.arc(b.x, b.y + r * 0.1, r, Math.PI * 1.15, Math.PI * 0.35);
      c.moveTo(b.x - r * 1.25, b.y - r * 1.0); c.lineTo(b.x - r * 0.95, b.y - r * 0.3); c.lineTo(b.x - r * 0.25, b.y - r * 0.6);
    } else {
      c.arc(b.x, b.y, r, Math.PI * 1.7, Math.PI * 1.35);
      c.moveTo(b.x + r * 0.2, b.y - r * 1.45); c.lineTo(b.x + r * 0.65, b.y - r * 0.9); c.lineTo(b.x - r * 0.05, b.y - r * 0.55);
    }
    c.stroke(); c.lineCap = "butt";
  }
}

/** Key hints drawn as small key caps, right-aligned at x. */
export function keycaps(c: C, items: [string, string][], x: number, y: number, u: number) {
  c.textBaseline = "middle";
  for (let i = items.length - 1; i >= 0; i--) {
    const [key, label] = items[i];
    c.font = `500 ${u * 11}px ${FONT_DISPLAY}`;
    c.textAlign = "right";
    c.fillStyle = "rgba(200,188,160,0.55)";
    c.fillText(label, x, y + u * 0.5);
    x -= c.measureText(label).width + u * 7;
    c.font = `700 ${u * 10}px ${FONT_MONO}`;
    const kw = Math.max(u * 20, c.measureText(key).width + u * 12);
    c.fillStyle = "rgba(240,212,138,0.07)"; c.strokeStyle = "rgba(240,212,138,0.4)"; c.lineWidth = Math.max(1, u);
    c.beginPath(); c.roundRect(x - kw, y - u * 10, kw, u * 20, u * 4); c.fill(); c.stroke();
    c.fillStyle = "rgba(240,212,138,0.18)"; c.fillRect(x - kw + u * 3, y + u * 7, kw - u * 6, Math.max(1, u * 1.2));
    c.textAlign = "center"; c.fillStyle = "rgba(240,222,170,0.9)";
    c.fillText(key, x - kw / 2, y - u * 0.5);
    x -= kw + u * 18;
  }
}

export { tierOpen };
