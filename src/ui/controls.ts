// The Controls lists: every action with what it is bound to, for the keyboard or for a controller. Choose a line and a
// slot on it, press the new key or button, and it is bound; a clash with another action swaps the two.
import { app } from "../app";
import { audio } from "../audio/audio";
import { ACTION, ACTIONS, Device, MAX, PADDLES, PaddleId, assign, binds, first, label, paddle, restoreDefaults, unbind } from "../input";
import { FONT_DISPLAY, FONT_MONO, FONT_TEXT, GOLD, TEAL, rgba } from "../render/theme";
import { save, storeSave } from "../save";
import { C, MenuPage, diamond, fillFit, fit, goldFill, ornament, panel, spaced, spacedLeft, spacedWidth, wrapLines } from "./common";
import { t, tk, upper } from "../i18n";

type Row =
  | { kind: "head"; text: string }
  | { kind: "note"; text: string }
  | { kind: "act"; id: string }
  | { kind: "paddle"; id: PaddleId }
  | { kind: "toggle" }
  | { kind: "reset" }
  | { kind: "back" };

const STEP = 38, HEAD = 46;
/** How long a slot waits for a press, in milliseconds. */
const WAIT = { keys: 7000, pad: 8000, paddle: 12000 };

/** The one line about back buttons that a player on a Steam Deck needs. */
// i18n: a note under "Back buttons" in the controller list. Steam, Steam Deck, Elite and L4 R4 L5 R5 are names; "slants" are the four diagonal directions
export const PADDLE_NOTE = tk("A Steam Deck's L4 R4 L5 R5, or an Elite pad's paddles, reach a browser only when Steam (or the pad's own app) maps them. In Steam's controller settings give each a key (Q E Z X already walk the slants) or a spare button, then press it here.");

export class BindPage implements MenuPage {
  private rows: Row[] = [];
  private sel = 0;
  private slot = 0;
  private scroll = 0;
  private scrollTo = 0;
  private follow = true;
  private listening: { row: number; slot: number; start: number; until: number } | null = null;
  private note = { text: "", at: -9, bad: false };
  private boxes: { row: number; slot: number; x: number; y: number; w: number; h: number }[] = [];
  private buttons: { what: "clear" | "cancel"; x: number; y: number; w: number; h: number }[] = [];
  private bandY = NaN;
  private glow: number[] = [];
  private seq = false;
  private clock = 0;

  /** `paddles` opens it on the back buttons and asks for each one in turn. */
  constructor(private dev: Device, private close: () => void, paddles = false) {
    const groups = [...new Set(ACTIONS.map((a) => a.group))];
    for (const g of groups) {
      this.rows.push({ kind: "head", text: g });
      for (const a of ACTIONS) if (a.group === g) this.rows.push({ kind: "act", id: a.id });
    }
    if (dev === "pad") {
      this.rows.push({ kind: "head", text: tk("Back buttons") }, { kind: "note", text: PADDLE_NOTE }, { kind: "toggle" });
      for (const p of PADDLES) this.rows.push({ kind: "paddle", id: p.id });
    }
    this.rows.push({ kind: "reset" }, { kind: "back" });
    this.sel = this.rows.findIndex((r) => this.pickable(r));
    if (paddles) { this.seq = true; this.nextPaddle(); }
  }

  private pickable(r: Row) { return r.kind === "act" || r.kind === "paddle" || r.kind === "toggle" || r.kind === "reset" || r.kind === "back"; }
  /** The bindings on a line, in order. */
  private list(r: Row): string[] {
    if (r.kind === "act") return binds(this.dev, r.id);
    if (r.kind === "paddle") return [paddle(r.id)].filter(Boolean);
    return [];
  }
  /** How many slots a line shows: its bindings and one empty one to add to, up to the most it can hold. */
  private slots(r: Row) {
    if (r.kind === "paddle") return 1;
    if (r.kind !== "act") return 0;
    return Math.min(MAX, this.list(r).length + 1);
  }
  private name(r: Row) {
    if (r.kind === "act") return t(ACTION[r.id].label);
    if (r.kind === "paddle") return t(PADDLES.find((p) => p.id === r.id)!.side);
    // i18n: a switch in the controller list: the back buttons walk the four diagonal directions
    if (r.kind === "toggle") return t("Walk the slants");
    // i18n: the last line of the Keyboard and Controller lists: put every binding on this page back as it came
    if (r.kind === "reset") return t("Restore defaults");
    return t("Back");
  }
  private say(text: string, bad = false) { this.note = { text, at: this.clock, bad }; }

  private nextPaddle() {
    const i = this.rows.findIndex((r) => r.kind === "paddle" && !paddle(r.id));
    // i18n: a short note at the foot of the Controls list
    if (i < 0) { this.seq = false; this.say(t("The back buttons walk the four slants")); return; }
    this.sel = i; this.slot = 0; this.follow = true;
    this.listen();
  }

  private listen() {
    const r = this.rows[this.sel], paddleRow = r.kind === "paddle";
    const ms = paddleRow ? WAIT.paddle : WAIT[this.dev], now = performance.now();
    this.listening = { row: this.sel, slot: this.slot, start: now, until: now + ms };
    audio.sfx("select");
    app.listen({
      keys: this.dev === "keys" || paddleRow,
      pad: this.dev === "pad" || paddleRow,
      until: now + ms,
      done: (b, why) => {
        this.listening = null;
        if (!b) {
          audio.sfx("back");
          // i18n: a short note at the foot of the Controls list: no key was pressed in time, or the wait was cancelled
          this.say(why === "time" ? t("Nothing was pressed: left as it was") : t("Left as it was"));
          // i18n: a short note at the foot of the Controls list
          if (paddleRow && this.seq) { this.seq = false; if (!PADDLES.some((p) => paddle(p.id))) this.say(t("No back buttons heard: map them in Steam, then try again"), true); }
          return;
        }
        const target = r.kind === "paddle" ? { paddle: r.id } : { id: (r as { id: string }).id };
        const res = assign(this.dev, target, this.slot, b);
        audio.sfx(res.ok ? "on" : "locked");
        this.say(res.note, !res.ok);
        if (res.ok && this.seq) setTimeout(() => this.nextPaddle(), 280);
      },
    });
  }

  private clear() {
    const r = this.rows[this.sel];
    if (r.kind !== "act" && r.kind !== "paddle") return;
    if (this.slot >= this.list(r).length) return;
    const res = unbind(this.dev, r.kind === "paddle" ? { paddle: r.id } : { id: r.id }, this.slot);
    audio.sfx(res.ok ? "off" : "locked");
    // i18n: a short note: the key was taken off
    this.say(res.note || t("Cleared"), !res.ok);
    this.slot = Math.min(this.slot, Math.max(0, this.slots(r) - 1));
  }

  /** The first press asks, a second within a few seconds puts this device's bindings back as they came. */
  private armed = -9;
  private reset() {
    if (this.clock - this.armed > 3) { this.armed = this.clock; audio.sfx("select"); this.say(t("Press again to restore the defaults")); return; }  // i18n: a short note at the foot of the Controls list
    this.armed = -9; restoreDefaults(this.dev); audio.sfx("erase");
    this.say(t("Defaults restored"));  // i18n: a short note at the foot of the Controls list
  }

  private toggle() {
    save.backDiag = !save.backDiag; storeSave();
    audio.sfx(save.backDiag ? "on" : "off");
    if (save.backDiag && !PADDLES.some((p) => paddle(p.id))) { this.seq = true; this.nextPaddle(); }
  }

  private choose() {
    const r = this.rows[this.sel];
    if (r.kind === "back") { audio.sfx("back"); this.close(); }
    else if (r.kind === "toggle") this.toggle();
    else if (r.kind === "reset") this.reset();
    else this.listen();
  }

  private move(d: number) {
    let i = this.sel;
    do { i = (i + d + this.rows.length) % this.rows.length; } while (!this.pickable(this.rows[i]));
    this.sel = i; this.follow = true;
    this.slot = Math.min(this.slot, Math.max(0, this.slots(this.rows[i]) - 1));
    audio.sfx("move");
  }

  key(code: string): boolean {
    if (this.listening) return true;
    const r = this.rows[this.sel];
    if (code === "ArrowUp" || code === "KeyW") this.move(-1);
    else if (code === "ArrowDown" || code === "KeyS") this.move(1);
    else if (code === "ArrowLeft" || code === "ArrowRight" || code === "KeyA" || code === "KeyD") {
      const d = code === "ArrowLeft" || code === "KeyA" ? -1 : 1;
      if (r.kind === "toggle") this.toggle();
      else if (this.slots(r) > 1) { const s = Math.max(0, Math.min(this.slots(r) - 1, this.slot + d)); if (s !== this.slot) { this.slot = s; audio.sfx("move"); } }
    } else if (code === "Enter" || code === "Space") this.choose();
    else if (code === "Clear") this.clear();
    else if (code === "Escape") { audio.sfx("back"); this.close(); }
    else return false;
    return true;
  }

  hover(x: number, y: number) {
    if (this.listening) return;
    for (const b of this.boxes) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.row !== this.sel || (b.slot >= 0 && b.slot !== this.slot)) { audio.sfx("move"); this.sel = b.row; if (b.slot >= 0) this.slot = b.slot; else this.slot = Math.min(this.slot, Math.max(0, this.slots(this.rows[b.row]) - 1)); }
        this.follow = false;
        return;
      }
    }
  }

  /** The word Back at the foot of the page, to click on. */
  private backAt: { x: number; y: number; w: number; h: number } | null = null;
  click(x: number, y: number) {
    if (this.listening) {
      const b = this.buttons.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
      const { row, slot } = this.listening;
      app.endCapture(null, "cancel");
      if (b?.what === "clear") { this.sel = row; this.slot = slot; this.clear(); }
      return;
    }
    const q = this.backAt; if (q && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) { audio.sfx("back"); this.close(); return; }
    // a slot is the most precise thing under the pointer, so it wins over the line it sits on
    const hits = this.boxes.filter((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h).sort((a, b) => b.slot - a.slot);
    const b = hits[0];
    if (!b) return;
    this.follow = false;
    const r = this.rows[b.row];
    if (b.slot >= 0) { this.sel = b.row; this.slot = b.slot; this.listen(); return; }
    if (r.kind === "back" || r.kind === "toggle" || r.kind === "reset") { this.sel = b.row; this.choose(); return; }
    // a click on the name: the first empty slot, or the first one
    this.sel = b.row; this.slot = Math.min(this.list(r).length, this.slots(r) - 1); audio.sfx("move");
  }

  wheel(dy: number) { if (!this.listening) { this.follow = false; this.scrollTo += dy * app.dpr * 0.8; } }

  // ---------------------------------------------------------------- drawing

  draw(c: C, now: number, dt: number) {
    this.clock = now;
    const W = c.canvas.width, H = c.canvas.height, u = app.u, sf = app.safe;
    const narrow = W < u * 760;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "rgba(4,5,11,0.92)"; c.fillRect(0, 0, W, H);
    const pw = Math.min(W - sf.l - sf.r - u * 24, u * 880), px = (W - pw) / 2;
    const py = Math.max(sf.t + u * 14, H * 0.04), pb = H - Math.max(sf.b + u * 14, H * 0.04);
    panel(c, px, py, pw, pb - py, u, 1);
    const cx = W / 2;

    // ---- the heading
    c.textAlign = "center"; c.textBaseline = "middle";
    const ty = py + u * 46;
    c.font = `600 ${u * 28}px ${FONT_DISPLAY}`;
    c.fillStyle = goldFill(c, ty, u * 28);
    c.shadowColor = rgba(GOLD, 0.45); c.shadowBlur = u * 18;
    // i18n: the heading of the Controls list, in capitals
    const head = upper(this.dev === "keys" ? t("Keyboard") : t("Controller"));
    spaced(c, head, cx, ty, u * 9 * fit(c, head, pw - u * 40, u * 9));
    c.shadowBlur = 0;
    ornament(c, cx, ty + u * 32, u * 170, u, 1);
    c.font = `italic 500 ${u * 16}px ${FONT_TEXT}`;
    c.fillStyle = "rgba(226,212,184,0.72)";
    // i18n: under the heading of the Controls list: how to rebind (a line is a control, its slots hold its keys)
    const sub = this.dev === "keys" ? t("Choose a line and a slot, then press the key you want. Up to four keys for each.")
      : t("Choose a line and a slot, then press the button. Hold two together for a pair. Either stick always walks.");  // i18n: under the heading of the controller list: how to rebind; a pair is two buttons held together
    const subLines = wrap(c, sub, pw - u * 60);
    subLines.forEach((l, i) => c.fillText(l, cx, ty + u * (60 + i * 19)));

    // ---- the list, in a window that scrolls
    const top = ty + u * (60 + subLines.length * 19 + 8), bottom = pb - u * (narrow ? 80 : 74);
    const lx = px + u * (narrow ? 26 : 44), rx = px + pw - u * (narrow ? 22 : 40);
    const sx = px + pw * (narrow ? 0.43 : 0.45);
    // lay the rows out
    c.font = `italic 500 ${u * 14}px ${FONT_TEXT}`;
    const ys: number[] = [], hs: number[] = [];
    const noteLines = new Map<number, string[]>();
    let y = 0;
    this.rows.forEach((r, i) => {
      const hgt = r.kind === "head" ? HEAD * u : r.kind === "note" ? (() => { const ls = wrap(c, t(r.text), rx - lx); noteLines.set(i, ls); return (ls.length * 17 + 8) * u; })() : r.kind === "back" ? STEP * u * 1.5 : STEP * u;
      ys.push(y + hgt / 2); hs.push(hgt); y += hgt;
    });
    const total = y, view = bottom - top;
    if (this.follow) {
      const sy = ys[this.sel], sh = hs[this.sel];
      // keep the chosen line, and the heading above it, in view
      let lead = 0;
      for (let k = this.sel - 1; k >= 0 && !this.pickable(this.rows[k]); k--) lead += hs[k];
      if (sy - sh / 2 - lead < this.scrollTo + u * 6) this.scrollTo = sy - sh / 2 - lead - u * 6;
      if (sy + sh / 2 > this.scrollTo + view - u * 6) this.scrollTo = sy + sh / 2 - view + u * 6;
    }
    this.scrollTo = Math.max(0, Math.min(Math.max(0, total - view), this.scrollTo));
    this.scroll += (this.scrollTo - this.scroll) * Math.min(1, dt * 14);
    if (Math.abs(this.scroll - this.scrollTo) < 0.5) this.scroll = this.scrollTo;

    c.save();
    c.beginPath(); c.rect(px + u * 6, top, pw - u * 12, view); c.clip();
    this.boxes = [];
    const selY = top + ys[this.sel] - this.scroll;
    if (Number.isNaN(this.bandY) || Math.abs(this.bandY - selY) > H) this.bandY = selY;
    this.bandY += (selY - this.bandY) * Math.min(1, dt * 16);
    // the band of light on the chosen line, as in the menus
    {
      const bh = STEP * u * 0.86, bw = (rx - lx) / 2 + u * 30, bc = (lx + rx) / 2;
      const g = c.createLinearGradient(bc - bw, 0, bc + bw, 0);
      g.addColorStop(0, rgba(GOLD, 0)); g.addColorStop(0.5, rgba(GOLD, 0.085 + 0.02 * Math.sin(now * 2.2))); g.addColorStop(1, rgba(GOLD, 0));
      c.fillStyle = g; c.fillRect(bc - bw, this.bandY - bh / 2, bw * 2, bh);
      for (const s of [-1, 1]) {
        const lg = c.createLinearGradient(bc - bw * 0.8, 0, bc + bw * 0.8, 0);
        lg.addColorStop(0, rgba(GOLD, 0)); lg.addColorStop(0.5, rgba(GOLD, 0.36)); lg.addColorStop(1, rgba(GOLD, 0));
        c.fillStyle = lg; c.fillRect(bc - bw * 0.8, this.bandY + s * bh / 2 - Math.max(1, u) / 2, bw * 1.6, Math.max(1, u * 0.9));
      }
    }
    this.rows.forEach((r, i) => {
      const yy = top + ys[i] - this.scroll, hh = hs[i];
      if (yy + hh / 2 < top - u * 4 || yy - hh / 2 > bottom + u * 4) return;
      const on = i === this.sel;
      this.glow[i] = (this.glow[i] ?? 0) + ((on ? 1 : 0) - (this.glow[i] ?? 0)) * Math.min(1, dt * 12);
      const gl = this.glow[i];
      c.textBaseline = "middle";
      if (r.kind === "head") {
        c.font = `600 ${u * 12}px ${FONT_DISPLAY}`;
        c.fillStyle = rgba("#7fd9cc", 0.9);
        const tw = spacedLeft(c, upper(t(r.text)), lx, yy + u * 8, u * 3.5);
        const g = c.createLinearGradient(lx + tw + u * 14, 0, rx, 0);
        g.addColorStop(0, rgba(TEAL, 0.4)); g.addColorStop(1, rgba(TEAL, 0));
        c.fillStyle = g; c.fillRect(lx + tw + u * 14, yy + u * 8 - Math.max(1, u) / 2, rx - lx - tw - u * 14, Math.max(1, u * 0.9));
        return;
      }
      if (r.kind === "note") {
        c.font = `italic 500 ${u * 14}px ${FONT_TEXT}`;
        c.fillStyle = "rgba(226,212,184,0.62)"; c.textAlign = "left";
        const ls = noteLines.get(i) ?? [];
        ls.forEach((l, k) => c.fillText(l, lx, yy - ((ls.length - 1) * 17 * u) / 2 + k * 17 * u));
        return;
      }
      const dim = r.kind === "paddle" && !save.backDiag ? 0.45 : 1;
      const size = u * ((narrow ? 15 : 17) + gl * 1.5), sp = u * (narrow ? 1.6 : 2.6);
      c.font = `${on ? 600 : 500} ${size}px ${FONT_DISPLAY}`;
      c.fillStyle = gl > 0.5 ? goldFill(c, yy, size, 1) : rgba("#bfae8a", (0.62 + 0.38 * gl) * dim);
      c.shadowColor = rgba(GOLD, 0.7 * gl); c.shadowBlur = u * 14 * gl;
      if (r.kind === "back") {
        c.textAlign = "center";
        const tw = spaced(c, upper(t("Back")), cx, yy, u * 5);
        c.shadowBlur = 0;
        if (gl > 0.05) for (const s of [-1, 1]) { c.fillStyle = rgba(GOLD, gl); diamond(c, cx + s * (tw / 2 + u * 26 + Math.sin(now * 2.6) * u * 2.5), yy, u * 4.6); c.fill(); }
        this.boxes.push({ row: i, slot: -1, x: px, y: yy - hh / 2, w: pw, h: hh });
        return;
      }
      c.textAlign = "left";
      const name = upper(this.name(r));
      spacedLeft(c, name, lx, yy, sp * fit(c, name, sx - lx - u * 12, sp));
      c.shadowBlur = 0;
      if (gl > 0.05) { c.fillStyle = rgba(GOLD, gl); diamond(c, lx - u * 14 - Math.sin(now * 2.6) * u * 2, yy, u * 4); c.fill(); }
      this.boxes.push({ row: i, slot: -1, x: px, y: yy - hh / 2, w: pw, h: hh });
      if (r.kind === "toggle") {
        c.font = `500 ${size * 0.82}px ${FONT_DISPLAY}`;
        c.fillStyle = rgba(on ? TEAL : "#6fb9ae", 0.62 + 0.38 * gl);
        spacedLeft(c, upper(save.backDiag ? t("On") : t("Off")), sx, yy + u * 0.5, u * 2.5);
        return;
      }
      if (r.kind === "reset") {
        // asked once: the line says so until it is pressed again or the moment passes
        if (this.clock - this.armed <= 3) {
          c.font = `500 ${size * 0.82}px ${FONT_DISPLAY}`; c.fillStyle = rgba(TEAL, 0.62 + 0.38 * gl);
          spacedLeft(c, upper(t("Press again")), sx, yy + u * 0.5, u * 2.5);  // i18n: beside "Restore defaults" after one press; keep short
        }
        return;
      }
      // the slots
      const list = this.list(r), n = this.slots(r);
      let x = sx;
      const lim = rx;
      for (let k = 0; k < n; k++) {
        const b = list[k] ?? "", waiting = !!this.listening && this.listening.row === i && this.listening.slot === k;
        const chosen = on && this.slot === k;
        // i18n: in a key slot while it waits for a key, followed by dots; keep very short
        const press = upper(t("Press"));
        const text = waiting ? press + ".".repeat(1 + (Math.floor(now * 3) % 3)) : b ? label(b) : "+";
        let fs = u * 11;
        c.font = `700 ${fs}px ${FONT_MONO}`;
        let tw = c.measureText(waiting ? press + "..." : text).width;
        const room = lim - x - (n - k - 1) * u * 62;
        if (tw + u * 22 > room && room > u * 40) { fs *= (room - u * 22) / tw; c.font = `700 ${fs}px ${FONT_MONO}`; tw = c.measureText(text).width; }
        const bw = Math.max(u * 58, tw + u * 22), bh = u * 26, by = yy - bh / 2;
        const pulse = waiting ? 0.5 + 0.5 * Math.sin(now * 7) : 0;
        c.beginPath(); c.roundRect(x, by, bw, bh, u * 4);
        if (waiting) {
          c.fillStyle = rgba(TEAL, 0.14 + 0.1 * pulse); c.fill();
          c.shadowColor = rgba(TEAL, 0.9); c.shadowBlur = u * (10 + 8 * pulse);
          c.strokeStyle = rgba(TEAL, 0.7 + 0.3 * pulse); c.lineWidth = Math.max(1.5, u * 1.6); c.stroke();
          c.shadowBlur = 0;
        } else if (b) {
          c.fillStyle = rgba(GOLD, chosen ? 0.2 : 0.07 * dim); c.fill();
          c.strokeStyle = rgba(GOLD, chosen ? 0.95 : 0.4 * dim); c.lineWidth = Math.max(1, u * (chosen ? 1.4 : 1)); c.stroke();
          c.fillStyle = rgba(GOLD, (chosen ? 0.3 : 0.16) * dim); c.fillRect(x + u * 3, by + bh - u * 4, bw - u * 6, Math.max(1, u * 1.2));
        } else {
          c.setLineDash([u * 3, u * 3]);
          c.strokeStyle = rgba(GOLD, chosen ? 0.8 : 0.22 * dim); c.lineWidth = Math.max(1, u); c.stroke();
          c.setLineDash([]);
        }
        if (chosen && !waiting) { c.shadowColor = rgba(GOLD, 0.8); c.shadowBlur = u * 10; c.strokeStyle = rgba(GOLD, 0.5); c.stroke(); c.shadowBlur = 0; }
        c.fillStyle = waiting ? rgba("#c8fff6", 0.75 + 0.25 * pulse) : b ? rgba("#f0deaa", (chosen ? 1 : 0.88) * dim) : rgba(GOLD, chosen ? 0.85 : 0.3 * dim);
        capText(c, text, x + bw / 2, yy - u * 0.5, fs);
        this.boxes.push({ row: i, slot: k, x, y: by, w: bw, h: bh });
        x += bw + u * 8;
      }
    });
    c.restore();

    // faint shades where the list runs on past the window
    for (const [edge, more] of [[top, this.scroll > 1], [bottom, this.scroll < total - view - 1]] as const) {
      if (!more) continue;
      const s = edge === top ? 1 : -1, g = c.createLinearGradient(0, edge, 0, edge + s * u * 26);
      g.addColorStop(0, "rgba(8,9,18,0.92)"); g.addColorStop(1, "rgba(8,9,18,0)");
      c.fillStyle = g; c.fillRect(px + u * 6, Math.min(edge, edge + s * u * 26), pw - u * 12, u * 26);
      c.fillStyle = rgba(GOLD, 0.7);
      const ay = edge + s * u * 8;
      c.beginPath(); c.moveTo(cx - u * 6, ay); c.lineTo(cx + u * 6, ay); c.lineTo(cx, ay - s * u * 6); c.closePath(); c.fill();
    }

    // ---- the foot: what just happened, and the keys for this page
    const fy = pb - u * 26;
    if (now - this.note.at < 4 && this.note.text) {
      c.globalAlpha = Math.min(1, (4 - (now - this.note.at)) / 0.6);
      c.font = `italic 500 ${u * 16}px ${FONT_TEXT}`; c.textAlign = "center";
      c.fillStyle = this.note.bad ? "#ff9a7a" : "#9fe8dc";
      fillFit(c, this.note.text, cx, bottom + u * (narrow ? 22 : 20), pw - u * 40);
      c.globalAlpha = 1;
    }
    // i18n: key hints at the foot of the Controls list: a key cap, then what it does; "TAP" is written on a key cap on touch screens
    const hints: [string, string][] = app.input === "touch" ? [[t("TAP"), t("Change")]]
      : [[first(app.input === "pad" ? "pad" : "keys", "confirm"), t("Change")], [first(app.input === "pad" ? "pad" : "keys", "clear"), t("Clear")], [first(app.input === "pad" ? "pad" : "keys", "back"), t("Back")]];
    const shown = hints.filter(([k]) => k), hy = narrow ? fy + u * 6 : fy, [fx, fw] = footHints(c, u, cx, hy, shown);
    this.backAt = shown[shown.length - 1]?.[1] === t("Back") ? { x: fx - u * 6, y: hy - u * 16, w: fw + u * 12, h: u * 32 } : null;

    if (this.listening) this.drawListen(c, W, H, u, now, px, pw);
    c.restore();
  }

  private drawListen(c: C, W: number, H: number, u: number, now: number, px: number, pw: number) {
    const L = this.listening!, r = this.rows[L.row], paddleRow = r.kind === "paddle";
    const left = Math.max(0, (L.until - performance.now()) / 1000), whole = (L.until - L.start) / 1000;
    const bw = Math.min(pw - u * 40, u * 560), x0 = W / 2 - bw / 2;
    c.font = `italic 500 ${u * 15}px ${FONT_TEXT}`;
    // i18n: help while waiting for a back button: Steam is a name
    const extra = paddleRow ? wrap(c, t("Nothing happens? The browser cannot see that button yet: map it in Steam first, to a key or a spare button."), bw - u * 60) : [];
    const bh = u * (176 + (extra.length ? 24 + extra.length * 19 : 0)), y0 = H / 2 - bh / 2;
    c.fillStyle = "rgba(2,3,8,0.5)"; c.fillRect(px, 0, pw, H);
    panel(c, x0, y0, bw, bh, u, 1);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `600 ${u * 12}px ${FONT_DISPLAY}`; c.fillStyle = rgba("#7fd9cc", 0.9);
    // i18n: heading of the box that waits for a key; the control's name follows on the next line, large
    const ask = upper(paddleRow ? t("Press the back button for") : this.dev === "keys" ? t("Press a key for") : t("Press a button for"));
    spaced(c, ask, W / 2, y0 + u * 34, u * 3.5 * fit(c, ask, bw - u * 40, u * 3.5));
    c.font = `600 ${u * 26}px ${FONT_DISPLAY}`;
    c.fillStyle = goldFill(c, y0 + u * 68, u * 26, 1); c.shadowColor = rgba(GOLD, 0.6); c.shadowBlur = u * 16;
    const name = upper(this.name(r));
    spaced(c, name, W / 2, y0 + u * 68, u * 5 * fit(c, name, bw - u * 40, u * 5));
    c.shadowBlur = 0;
    if (paddleRow) {
      // which grip button that is on a Steam Deck, as most players with back buttons will be holding one
      c.font = `600 ${u * 10}px ${FONT_DISPLAY}`; c.fillStyle = rgba(GOLD, 0.6);
      // i18n: in the waiting box: which grip button that is on a Steam Deck; {button} is L4, R4, L5 or R5
      spaced(c, upper(t("On a Steam Deck, {button}", { button: PADDLES.find((p) => p.id === r.id)!.deck })), W / 2, y0 + u * 90, u * 2.5);
    }
    // the time left, as a ring running down
    const ry = y0 + u * (paddleRow ? 118 : 108);
    c.lineWidth = Math.max(1.5, u * 2.2);
    c.strokeStyle = rgba(GOLD, 0.15); c.beginPath(); c.arc(W / 2, ry, u * 11, 0, 6.283); c.stroke();
    c.strokeStyle = rgba(TEAL, 0.85); c.beginPath(); c.arc(W / 2, ry, u * 11, -Math.PI / 2, -Math.PI / 2 + 6.283 * (left / whole)); c.stroke();
    c.font = `700 ${u * 10}px ${FONT_MONO}`; c.fillStyle = rgba("#c8fff6", 0.85); c.fillText(String(Math.ceil(left)), W / 2, ry + u * 0.5);
    c.font = `italic 500 ${u * 15}px ${FONT_TEXT}`; c.fillStyle = "rgba(226,212,184,0.7)";
    extra.forEach((l, i) => c.fillText(l, W / 2, ry + u * (32 + i * 19)));
    // buttons for the pointer, and the keys that do the same
    const by = y0 + bh - u * 34, kb = u * 120, kh = u * 28;
    this.buttons = [];
    // i18n: the two buttons of the waiting box: take the key off, or stop waiting
    const items: ["clear" | "cancel", string][] = [["clear", upper(t("Clear"))], ["cancel", upper(t("Cancel")) + (app.input === "keys" ? "  ·  ESC" : "")]];
    items.forEach(([what, text], i) => {
      c.font = `600 ${u * 11}px ${FONT_DISPLAY}`;
      const w = Math.max(kb, spacedWidth(c, text, u * 2) + u * 14), x = W / 2 + (i === 0 ? -w - u * 8 : u * 8);
      c.beginPath(); c.roundRect(x, by - kh / 2, w, kh, u * 4);
      c.fillStyle = rgba(GOLD, 0.07); c.fill(); c.strokeStyle = rgba(GOLD, 0.42); c.lineWidth = Math.max(1, u); c.stroke();
      c.fillStyle = rgba(GOLD, 0.9); spaced(c, text, x + w / 2, by + u * 0.5, u * 2);
      this.buttons.push({ what, x, y: by - kh / 2, w, h: kh });
    });
    c.globalAlpha = 1;
  }
}

const ARROW = /([←↑→↓↖↗↘↙])/;
/** A key cap's name centred on x, in the monospaced face; arrows are drawn larger, as that face sets them very small. */
export function capText(c: C, text: string, x: number, y: number, fs: number) {
  const parts = text.split(ARROW).filter(Boolean);
  const font = (p: string) => (ARROW.test(p) ? `700 ${fs * 1.5}px "Segoe UI Symbol", "Noto Sans Symbols 2", sans-serif` : `700 ${fs}px ${FONT_MONO}`);
  const ws = parts.map((p) => { c.font = font(p); return c.measureText(p).width; });
  let cx = x - ws.reduce((a, b) => a + b, 0) / 2;
  const align = c.textAlign;
  c.textAlign = "left";
  parts.forEach((p, i) => { c.font = font(p); c.fillText(p, cx, ARROW.test(p) ? y - fs * 0.08 : y); cx += ws[i]; });
  c.textAlign = align;
}

/** Words broken into lines no wider than `max`, with the canvas's current font. */
const wrap = wrapLines;

/** Key caps with their meaning (set here in capitals), centred on cx. */
/** Returns where the last one is: its left edge and its width. */
function footHints(c: C, u: number, cx: number, y: number, items: [string, string][]): [number, number] {
  c.textBaseline = "middle"; c.textAlign = "left";
  const parts = items.map(([k, said]) => {
    const what = upper(said);
    c.font = `700 ${u * 10}px ${FONT_MONO}`; const kw = Math.max(u * 22, c.measureText(k).width + u * 14);
    c.font = `500 ${u * 10.5}px ${FONT_DISPLAY}`; const ww = spacedWidth(c, what, u * 1.4) + u * 1.4;
    return { k, what, kw, ww };
  });
  const total = parts.reduce((s, p) => s + p.kw + u * 8 + p.ww, 0) + (parts.length - 1) * u * 24;
  let x = cx - total / 2;
  for (const p of parts) {
    c.beginPath(); c.roundRect(x, y - u * 10, p.kw, u * 20, u * 3.5);
    c.fillStyle = rgba(GOLD, 0.07); c.fill(); c.strokeStyle = rgba(GOLD, 0.42); c.lineWidth = Math.max(1, u * 0.9); c.stroke();
    c.fillStyle = rgba(GOLD, 0.92);
    capText(c, p.k, x + p.kw / 2, y - u * 0.5, u * 10);
    c.textAlign = "left";
    x += p.kw + u * 8;
    c.font = `500 ${u * 10.5}px ${FONT_DISPLAY}`; c.fillStyle = "rgba(206,194,166,0.62)";
    spacedLeft(c, p.what, x, y + u * 0.5, u * 1.4);
    x += p.ww + u * 24;
  }
  const last = parts[parts.length - 1], lw = last ? last.kw + u * 8 + last.ww : 0;
  return [x - u * 24 - lw, lw];
}
