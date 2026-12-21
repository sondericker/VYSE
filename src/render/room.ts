// Draws one chamber: stone, darkness, beams, the words on the floor, the objects and the little things.
import { DX, DY, Ent, Event, FLOOR, State, VOID, WALL, anyYou, has, litRules, tileAt } from "../core/sim";
import { P, wordColor } from "../core/words";
import { save } from "../save";
import { drawEnt, drawWater, fitWord } from "./sprites";
import { BEAM, BEAM_RGB, EXCEPTION, FONT_MONO, LAW, Palette, hashText, palette, rgba, rng } from "./theme";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const LM = 12; // light map pixels per tile

interface Vis { x: number; y: number; alpha: number; open: number; bump: number; bdir: number; vx?: number; vy?: number }
interface Ghost { x: number; y: number; neg: boolean; at: number }
interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; max: number;
  size: number; color: string; glow: boolean; grav?: number;
}
interface Pop { text: string; neg: boolean; x: number; y: number; born: number }

export class RoomView {
  T = 64; ox = 0; oy = 0;
  private stat: HTMLCanvasElement | null = null;
  private statT = 0;
  private lm = document.createElement("canvas");
  private buf = document.createElement("canvas");
  private vis = new Map<number, Vis>();
  private parts: Particle[] = [];
  private rules = new Map<string, Pop>();
  private pal: Palette;
  private seed: number;
  private gloom = 0;
  private shake = 0;
  winAt = -1;
  /** Rules that formed since the last frame, for the sound. */
  formed: { neg: boolean }[] = [];
  lost = 0;
  private first = true;
  private born = -1;
  private ghosts: Ghost[] = [];
  private winX = 0; private winY = 0;
  /** Set to 1 on undo: a brief wash of cold light, as if time ran back. */
  rewind = 0;

  constructor(private s: State, id: string, public alien: number) {
    this.pal = palette(alien);
    this.seed = hashText(id);
    for (const e of s.ents) this.vis.set(e.id, { x: e.x, y: e.y, alpha: 1, open: has(e, P.SHUT) ? 0 : 1, bump: 0, bdir: 0 });
  }

  setState(s: State) { this.s = s; }
  /** Skip the kindling of the lamps (screenshots). */
  settle() { this.born = -100; }

  layout(x: number, y: number, w: number, h: number, dpr: number) {
    const T = Math.floor(Math.min(w / (this.s.w + 0.6), h / (this.s.h + 0.6), (h / 6.2)));
    this.T = Math.max(12, T);
    this.ox = Math.round(x + (w - this.s.w * this.T) / 2);
    this.oy = Math.round(y + (h - this.s.h * this.T) / 2);
  }

  // ------------------------------------------------------------ static stone

  private buildStatic() {
    const { s, T, pal } = this;
    const pad = Math.round(T * 0.5);
    const cv = document.createElement("canvas");
    cv.width = s.w * T + pad * 2; cv.height = s.h * T + pad * 2;
    const c = cv.getContext("2d")!;
    const R = rng(this.seed);
    c.translate(pad, pad);
    // the frame: one dark slab under every tile of the room, with a soft shadow
    c.fillStyle = pal.frame;
    c.shadowColor = "rgba(0,0,0,0.6)"; c.shadowBlur = T * 0.35; c.shadowOffsetY = T * 0.08;
    const fr = T * 0.16;
    c.beginPath();
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      if (tileAt(s, x, y) !== VOID) c.roundRect(x * T - fr, y * T - fr, T + fr * 2, T + fr * 2, fr);
    }
    c.fill();
    c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0;

    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const t = tileAt(s, x, y);
      const px = x * T, py = y * T;
      if (t === FLOOR) {
        const lampHere = s.ents.some((e) => e.kind === "lamp" && e.x === x && e.y === y);
        if (lampHere) { this.brick(c, px, py, T, R, x, y); continue; }
        c.fillStyle = (x + y) % 2 ? pal.floorA : pal.floorB;
        c.fillRect(px, py, T + 0.5, T + 0.5);
        // flagstone joint
        c.strokeStyle = rgba(pal.floorEdge, 0.28); c.lineWidth = Math.max(1, T * 0.018);
        c.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
        // grain
        for (let k = 0; k < 26; k++) {
          c.fillStyle = R() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(60,40,10,0.06)";
          const r = T * (0.008 + R() * 0.02);
          c.beginPath(); c.arc(px + R() * T, py + R() * T, r, 0, TAU); c.fill();
        }
        if (R() < 0.13) {
          c.strokeStyle = "rgba(60,40,15,0.18)"; c.lineWidth = Math.max(1, T * 0.012);
          c.beginPath();
          let cx = px + R() * T, cy = py + R() * T * 0.3;
          c.moveTo(cx, cy);
          for (let k = 0; k < 4; k++) { cx += (R() - 0.5) * T * 0.3; cy += R() * T * 0.2; c.lineTo(Math.min(px + T, Math.max(px, cx)), Math.min(py + T, cy)); }
          c.stroke();
        }
        if (R() < 0.07) this.mark(c, px + T / 2, py + T / 2, T, R);
      } else if (t === WALL) this.brick(c, px, py, T, R, x, y);
    }
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      if (tileAt(s, x, y) !== WALL || tileAt(s, x, y + 1) !== FLOOR) continue;
      if (s.ents.some((e) => e.kind === "lamp" && e.x === x && e.y === y + 1)) continue;
      this.face(c, x * T, y * T, T, R, x);
    }
    // contact shadows where a wall stands over the floor (light from the top left)
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      if (tileAt(s, x, y) !== FLOOR || s.ents.some((e) => e.kind === "lamp" && e.x === x && e.y === y)) continue;
      const px = x * T, py = y * T;
      const solid = (xx: number, yy: number) => tileAt(s, xx, yy) === WALL;
      const sh = (x0: number, y0: number, x1: number, y1: number, a: number) => {
        const g = c.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, `rgba(20,10,0,${a})`); g.addColorStop(1, "rgba(20,10,0,0)");
        c.fillStyle = g; c.fillRect(px, py, T, T);
      };
      if (solid(x, y - 1)) sh(px, py, px, py + T * 0.42, 0.42);
      if (solid(x - 1, y)) sh(px, py, px + T * 0.3, py, 0.3);
      if (solid(x + 1, y)) sh(px + T, py, px + T * 0.82, py, 0.16);
      if (solid(x, y + 1)) sh(px, py + T, px, py + T * 0.85, 0.14);
    }
    this.stat = cv; this.statT = T;
  }

  private brick(c: C, px: number, py: number, T: number, R: () => number, x: number, y: number) {
    const { pal, s } = this;
    c.fillStyle = pal.mortar;
    c.fillRect(px, py, T + 0.5, T + 0.5);
    const g = Math.max(1, T * 0.03);
    for (let r = 0; r < 2; r++) {
      const off = (y * 2 + r) % 2 ? T / 2 : 0;
      for (let k = -1; k < 2; k++) {
        const bx = px + k * T + off - (x % 1) * T;
        const x0 = Math.max(px, bx + g / 2), x1 = Math.min(px + T, bx + T - g / 2);
        if (x1 <= x0) continue;
        const v = R();
        c.fillStyle = v < 0.18 ? pal.wallLight : pal.wall;
        c.globalAlpha = 0.82 + v * 0.18;
        c.fillRect(x0, py + r * T / 2 + g / 2, x1 - x0, T / 2 - g);
        c.globalAlpha = 1;
        c.fillStyle = "rgba(255,255,255,0.05)";
        c.fillRect(x0, py + r * T / 2 + g / 2, x1 - x0, Math.max(1, T * 0.03));
      }
    }
    // hull seams glow through the higher you climb
    if (pal.seamGlow > 0.3 && R() < pal.seamGlow * 0.25) {
      c.fillStyle = rgba(pal.seam, 0.35 * pal.seamGlow);
      c.fillRect(px, py + T / 2 - 1, T, 2);
    }
    // a lit lip where the wall meets the floor below it
    if (tileAt(s, x, y + 1) === FLOOR) {
      c.fillStyle = "rgba(255,230,180,0.10)";
      c.fillRect(px, py + T - Math.max(2, T * 0.05), T, Math.max(2, T * 0.05));
    }
  }

  /** The upright face of a wall seen from the room, with a painted band that has seen three thousand years. */
  private face(c: C, px: number, py: number, T: number, R: () => number, x: number) {
    const { pal } = this;
    const fy = py + T * 0.42, fh = T * 0.58;
    c.fillStyle = "rgba(0,0,0,0.2)"; c.fillRect(px, py, T + 0.5, T * 0.42);
    c.fillStyle = pal.wallLight; c.fillRect(px, fy, T + 0.5, fh + 0.5);
    const g = c.createLinearGradient(0, fy, 0, fy + fh);
    g.addColorStop(0, "rgba(255,225,170,0.26)"); g.addColorStop(0.5, "rgba(255,225,170,0.08)"); g.addColorStop(1, "rgba(0,0,0,0.3)");
    c.fillStyle = g; c.fillRect(px, fy, T + 0.5, fh + 0.5);
    // block joints
    c.strokeStyle = rgba(pal.mortar, 0.55); c.lineWidth = Math.max(1, T * 0.02);
    c.beginPath(); c.moveTo(px + (x % 2 ? T * 0.5 : 0) + 0.5, fy + fh * 0.5); c.lineTo(px + (x % 2 ? T * 0.5 : 0) + 0.5, fy + fh);
    c.moveTo(px, fy + fh * 0.5); c.lineTo(px + T, fy + fh * 0.5); c.stroke();
    // the frieze fades as the stone gives way to hull
    const keep = 1 - pal.seamGlow;
    if (keep > 0.05) {
      const by = fy + fh * 0.1, bh = fh * 0.3;
      c.globalAlpha = 0.85 * keep;
      c.fillStyle = "#1e5b57"; c.fillRect(px, by, T + 0.5, bh);
      const n = 4, tw = T / n;
      for (let i = 0; i < n; i++) {
        c.fillStyle = (i + x * n) % 2 ? "#b8552f" : "#e6d2a0";
        c.beginPath();
        c.moveTo(px + i * tw, by + bh); c.lineTo(px + (i + 0.5) * tw, by + bh * 0.12); c.lineTo(px + (i + 1) * tw, by + bh); c.closePath(); c.fill();
      }
      c.fillStyle = "#d8b25c";
      c.fillRect(px, by - Math.max(1, T * 0.02), T + 0.5, Math.max(1, T * 0.025));
      c.fillRect(px, by + bh, T + 0.5, Math.max(1, T * 0.025));
      // paint lost to time
      c.globalAlpha = 1;
      for (let k = 0; k < 5; k++) {
        if (R() < 0.6) continue;
        c.fillStyle = rgba(pal.wallLight, 0.9);
        c.beginPath(); c.ellipse(px + R() * T, by + R() * bh, T * (0.03 + R() * 0.07), T * (0.02 + R() * 0.04), R() * 3, 0, TAU); c.fill();
      }
    } else {
      c.fillStyle = rgba(pal.seam, 0.5); c.fillRect(px, fy + fh * 0.3, T + 0.5, Math.max(1, T * 0.03));
    }
    // the roof edge above, and the foot where it meets the floor
    c.fillStyle = "rgba(255,235,190,0.2)"; c.fillRect(px, fy, T + 0.5, Math.max(1, T * 0.03));
    c.fillStyle = "rgba(0,0,0,0.35)"; c.fillRect(px, fy + fh - Math.max(1, T * 0.04), T + 0.5, Math.max(1, T * 0.04));
  }

  /** A faint carving on a flagstone. */
  private mark(c: C, x: number, y: number, T: number, R: () => number) {
    c.save();
    c.strokeStyle = "rgba(70,45,15,0.16)"; c.lineWidth = Math.max(1, T * 0.022); c.lineCap = "round";
    const k = Math.floor(R() * 5), u = T * 0.14;
    c.beginPath();
    if (k === 0) { c.ellipse(x, y, u * 1.3, u * 0.6, 0, 0, TAU); c.moveTo(x + u * 0.3, y); c.arc(x, y, u * 0.3, 0, TAU); }
    else if (k === 1) { for (let i = -1; i <= 1; i++) { c.moveTo(x - u * 1.4, y + i * u * 0.6); for (let j = 0; j < 4; j++) c.lineTo(x - u * 1.4 + (j + 1) * u * 0.7, y + i * u * 0.6 + (j % 2 ? u * 0.25 : -u * 0.25)); } }
    else if (k === 2) { c.arc(x, y, u, 0, TAU); c.moveTo(x + u * 0.15, y); c.arc(x, y, u * 0.15, 0, TAU); }
    else if (k === 3) { c.moveTo(x - u, y + u); c.lineTo(x, y - u); c.lineTo(x + u, y + u); c.closePath(); }
    else { c.moveTo(x - u, y - u * 0.5); c.quadraticCurveTo(x, y - u * 1.5, x + u * 0.4, y - u * 0.2); c.lineTo(x + u, y + u); c.moveTo(x + u * 0.4, y - u * 0.2); c.lineTo(x - u * 0.6, y + u); }
    c.stroke();
    c.restore();
  }

  // ------------------------------------------------------------ events

  onEvents(ev: Event[], now: number) {
    for (const e of ev) {
      if (e.t === "move") {
        const n = e.pushed ? 6 : 2;
        for (let k = 0; k < n; k++) this.parts.push({
          x: e.fx + 0.5 + (Math.random() - 0.5) * 0.5, y: e.fy + 0.8, vx: (Math.random() - 0.5) * 0.8,
          vy: -Math.random() * 0.5, life: 0, max: 0.45 + Math.random() * 0.3, size: 0.022 + Math.random() * 0.025,
          color: "rgba(214,190,140,0.32)", glow: false,
        });
      } else if (e.t === "bump") {
        const v = this.vis.get(e.id);
        if (v) { v.bump = 1; v.bdir = e.dir; }
        if (save.shake) this.shake = 1;
      } else if (e.t === "die") {
        const col = e.cause === "sink" ? "rgba(150,215,255,0.9)" : e.cause === "evil" ? "rgba(255,80,60,0.9)" : "rgba(255,200,90,0.9)";
        for (let k = 0; k < 22; k++) {
          const a = Math.random() * TAU, sp = 0.6 + Math.random() * 1.8;
          this.parts.push({
            x: e.x + 0.5, y: e.y + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 0,
            max: 0.5 + Math.random() * 0.5, size: 0.04 + Math.random() * 0.05, color: col, glow: true, grav: 4,
          });
        }
      } else if (e.t === "win") {
        this.winAt = now; this.winX = e.x; this.winY = e.y;
        for (let k = 0; k < 90; k++) {
          const a = Math.random() * TAU, sp = 0.5 + Math.random() * 4;
          this.parts.push({
            x: e.x + 0.5, y: e.y + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0,
            max: 0.8 + Math.random() * 1.2, size: 0.03 + Math.random() * 0.06,
            color: Math.random() < 0.7 ? "rgba(255,220,130,0.95)" : "rgba(255,255,255,0.95)", glow: true,
          });
        }
      }
    }
  }

  // ------------------------------------------------------------ frame

  draw(c: C, now: number, dt: number, inspect: boolean) {
    const { s } = this;
    const T = this.T;
    if (this.born === -1) this.born = now;
    if (!this.stat || this.statT !== T) this.buildStatic();
    const pad = Math.round(T * 0.5);
    const you = anyYou(s);
    this.gloom += ((you || s.won ? 0 : 1) - this.gloom) * Math.min(1, dt * 3);
    this.shake = Math.max(0, this.shake - dt * 9);
    const sx = this.shake > 0 ? Math.sin(now * 90) * this.shake * T * 0.02 : 0;
    const ox = this.ox + sx, oy = this.oy;
    const win = this.winAt >= 0 ? Math.min(1, (now - this.winAt) / 1.2) : 0;

    // ---- smooth the objects toward where the rules say they are
    for (const e of s.ents) {
      let v = this.vis.get(e.id);
      if (!v) { v = { x: e.x, y: e.y, alpha: 0, open: 1, bump: 0, bdir: 0 }; this.vis.set(e.id, v); }
      // a spring with a touch of overshoot, so things arrive with weight
      const hstep = Math.min(dt, 0.033), damp = Math.exp(-hstep * 38);
      v.vx = ((v.vx ?? 0) + (e.x - v.x) * 620 * hstep) * damp;
      v.vy = ((v.vy ?? 0) + (e.y - v.y) * 620 * hstep) * damp;
      v.x += v.vx * hstep; v.y += v.vy * hstep;
      if (Math.abs(e.x - v.x) < 0.003 && Math.abs(v.vx) < 0.05) { v.x = e.x; v.vx = 0; }
      if (Math.abs(e.y - v.y) < 0.003 && Math.abs(v.vy) < 0.05) { v.y = e.y; v.vy = 0; }
      v.alpha += ((e.dead ? 0 : 1) - v.alpha) * Math.min(1, dt * 9);
      const shut = has(e, P.SHUT) && !has(e, P.OPEN);
      v.open += ((shut ? 0 : 1) - v.open) * Math.min(1, dt * 10);
      v.bump = Math.max(0, v.bump - dt * 7);
    }
    const pos = (e: Ent): [number, number, Vis] => {
      const v = this.vis.get(e.id)!;
      const b = Math.sin(v.bump * Math.PI) * 0.12;
      return [ox + (v.x + 0.5 + DX[v.bdir] * b) * T, oy + (v.y + 0.5 + DY[v.bdir] * b) * T, v];
    };

    // ---- stone and water, then darkness and the light that pushes it back (only inside the room)
    const st = this.stat!;
    if (this.buf.width !== st.width || this.buf.height !== st.height) { this.buf.width = st.width; this.buf.height = st.height; }
    const b = this.buf.getContext("2d")!;
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalCompositeOperation = "source-over";
    b.clearRect(0, 0, st.width, st.height);
    b.drawImage(st, 0, 0);
    b.setTransform(1, 0, 0, 1, pad - ox, pad - oy);
    for (const e of s.ents) if (e.kind === "water") {
      const [x, y, v] = pos(e);
      if (v.alpha < 0.02) continue;
      b.globalAlpha = v.alpha; drawWater(b, x, y, T, now, e.id); b.globalAlpha = 1;
    }
    b.setTransform(1, 0, 0, 1, 0, 0);
    this.lightMap(now, win);
    b.globalCompositeOperation = "multiply";
    b.imageSmoothingEnabled = true; b.imageSmoothingQuality = "high";
    b.drawImage(this.lm, 0, 0, st.width, st.height);
    b.globalCompositeOperation = "destination-in";
    b.drawImage(st, 0, 0);
    c.drawImage(this.buf, ox - pad, oy - pad);
    this.shadows(c, ox, oy);

    // ---- law: the tiles where a rule holds
    const live = new Set<string>();
    for (const r of litRules(s)) {
      const key = r.id + ":" + r.text;
      live.add(key);
      let p = this.rules.get(key);
      if (!p) {
        p = { text: r.text, neg: r.neg, x: r.x, y: r.y, born: this.first ? now - 0.2 : now };
        this.rules.set(key, p);
        if (!this.first) {
          this.formed.push({ neg: r.neg });
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * TAU;
            this.parts.push({
              x: r.x + 0.5 + Math.cos(a) * 0.45, y: r.y + 0.5 + Math.sin(a) * 0.45, vx: Math.cos(a) * 1.1, vy: Math.sin(a) * 1.1,
              life: 0, max: 0.55, size: 0.045, color: r.neg ? "rgba(255,255,255,0.9)" : "rgba(255,90,220,0.9)", glow: true,
            });
          }
        }
      }
      p.x = r.x; p.y = r.y;
    }
    for (const key of [...this.rules.keys()]) if (!live.has(key)) {
      const p = this.rules.get(key)!;
      if (!this.ghosts.some((gh) => gh.x === p.x && gh.y === p.y && now - gh.at < 0.05)) this.ghosts.push({ x: p.x, y: p.y, neg: p.neg, at: now });
      this.rules.delete(key); if (!this.first) this.lost++;
    }
    this.first = false;

    const tiles = new Map<string, { neg: boolean; x: number; y: number; id: number; born: number }>();
    for (const [key, p] of this.rules) {
      const id = key.split(":")[0];
      tiles.set(id, { neg: p.neg, x: p.x, y: p.y, id: +id, born: Math.min(p.born, tiles.get(id)?.born ?? 1e9) });
    }
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const t of tiles.values()) {
      const e = s.ents.find((q) => q.id === t.id);
      if (!e) continue;
      const [x, y] = pos(e);
      const col = t.neg ? EXCEPTION : LAW;
      const pulse = 0.65 + 0.35 * Math.sin(now * 4.2);
      const g = c.createRadialGradient(x, y, T * 0.1, x, y, T * 0.75);
      g.addColorStop(0, rgba(col, 0.22 * pulse)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.fillRect(x - T, y - T, T * 2, T * 2);
    }
    c.restore();

    // ---- low things, then beams, then tall things (they stand in the light)
    const glyphLit = new Set<number>();
    for (const g of s.segs) {
      if (!g.text) continue;
      for (const e of s.ents) if (!e.dead && e.kind === "glyph" && e.x === g.x && e.y === g.y && e.word === g.text && wordColor(e.word!) === g.color) glyphLit.add(e.id);
    }
    const look = (e: Ent, v: Vis) => {
      const d = Math.abs(e.x - v.x) + Math.abs(e.y - v.y);
      return { t: now, alpha: v.alpha, active: glyphLit.has(e.id), open: v.open, moving: d > 0.01 && d < 1 ? 1 - d : 0 };
    };
    const LOW = new Set(["door", "sand", "ankh", "star", "rats", "scarab", "glyph"]);
    const reach = (now - this.born) * 16 - 4;
    this.words(c, ox, oy, win, reach);
    this.beams(c, ox, oy, now, win, reach);
    const put = (e: Ent) => {
      const [x, y, v] = pos(e);
      if (v.alpha <= 0.02) return;
      const sp = Math.min(1, Math.hypot(v.vx ?? 0, v.vy ?? 0) / 13);
      if (sp > 0.06 && e.kind !== "seeker" && e.kind !== "lamp") {
        const hx = Math.abs(v.vx ?? 0) > Math.abs(v.vy ?? 0);
        c.save(); c.translate(x, y);
        c.scale(hx ? 1 + sp * 0.16 : 1 - sp * 0.1, hx ? 1 - sp * 0.1 : 1 + sp * 0.16);
        c.translate(-x, -y);
        drawEnt(c, e, x, y, T, look(e, v));
        c.restore();
      } else drawEnt(c, e, x, y, T, look(e, v));
    };
    for (const e of s.ents) if (LOW.has(e.kind)) put(e);

    const tall = s.ents.filter((e) => !LOW.has(e.kind) && e.kind !== "water").sort((a, b) => a.y - b.y);
    for (const e of tall) put(e);

    // ---- the law's outline sits over everything
    for (const t of tiles.values()) {
      const e = s.ents.find((q) => q.id === t.id);
      if (!e || e.dead) continue;
      const [x, y] = pos(e);
      const col = t.neg ? EXCEPTION : LAW;
      const pulse = 0.6 + 0.4 * Math.sin(now * 4.2);
      const age = now - t.born;
      const snap = Math.max(0, 1 - age * 4.2);
      const h = T * (0.47 + 0.015 * pulse) * (1 + 0.6 * snap * snap);
      c.globalAlpha = Math.min(1, age * 9);
      c.strokeStyle = col; c.lineWidth = Math.max(2, T * 0.05);
      c.shadowColor = col; c.shadowBlur = T * 0.22 * pulse;
      c.lineCap = "round";
      const L = T * 0.2;
      c.beginPath();
      for (const [sx2, sy2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        c.moveTo(x + sx2 * h, y + sy2 * (h - L)); c.lineTo(x + sx2 * h, y + sy2 * h); c.lineTo(x + sx2 * (h - L), y + sy2 * h);
      }
      c.stroke();
      c.shadowBlur = 0; c.lineCap = "butt"; c.globalAlpha = 1;
    }
    // a rule that has just ended lets go: its outline opens and fades
    this.ghosts = this.ghosts.filter((gh) => now - gh.at < 0.4);
    for (const gh of this.ghosts) {
      const k2 = (now - gh.at) / 0.4;
      const x = ox + (gh.x + 0.5) * T, y = oy + (gh.y + 0.5) * T, h = T * (0.47 + 0.3 * k2), L = T * 0.2;
      c.globalAlpha = (1 - k2) * 0.7;
      c.strokeStyle = gh.neg ? EXCEPTION : LAW; c.lineWidth = Math.max(1.5, T * 0.035 * (1 - k2)); c.lineCap = "round";
      c.beginPath();
      for (const [sx2, sy2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        c.moveTo(x + sx2 * h, y + sy2 * (h - L)); c.lineTo(x + sx2 * h, y + sy2 * h); c.lineTo(x + sx2 * (h - L), y + sy2 * h);
      }
      c.stroke(); c.lineCap = "butt"; c.globalAlpha = 1;
    }

    // dust in the air, and embers off the torch of whoever is YOU
    if (save.motes && this.parts.length < 380) {
      if (Math.random() < 0.08) {
        const fx = Math.floor(Math.random() * s.w), fy = Math.floor(Math.random() * s.h);
        if (tileAt(s, fx, fy) === FLOOR) this.parts.push({
          x: fx + Math.random(), y: fy + Math.random(), vx: (Math.random() - 0.5) * 0.08, vy: -0.02 - Math.random() * 0.05,
          life: 0, max: 4 + Math.random() * 4, size: 0.008 + Math.random() * 0.012, color: "rgba(255,236,200,0.35)", glow: true,
        });
      }
      for (const e of s.ents) {
        if (e.dead || e.kind !== "seeker" || !has(e, P.YOU) || Math.random() > 0.22) continue;
        const v = this.vis.get(e.id)!;
        const side = e.dir === 2 ? -1 : 1;
        this.parts.push({
          x: v.x + 0.5 + side * 0.28 + (Math.random() - 0.5) * 0.05, y: v.y + 0.5 - 0.3, vx: (Math.random() - 0.5) * 0.3 - (v.vx ?? 0) * 0.08,
          vy: -0.4 - Math.random() * 0.6, life: 0, max: 0.5 + Math.random() * 0.7, size: 0.01 + Math.random() * 0.014,
          color: Math.random() < 0.5 ? "rgba(255,170,60,0.9)" : "rgba(255,225,130,0.9)", glow: true,
        });
      }
    }

    this.particles(c, ox, oy, now, dt);

    // ---- rule names: for a moment when they form, or while the inspector is held
    const shown = new Map<string, number>();
    for (const p of this.rules.values()) {
      const age = now - p.born;
      const a = inspect ? 1 : age < 2.4 ? Math.min(1, age * 6) * Math.min(1, (2.4 - age) * 2) : 0;
      if (a <= 0.01) continue;
      const tk = p.x + "," + p.y;
      const row = shown.get(tk) ?? 0;
      shown.set(tk, row + 1);
      const rise = inspect ? 0 : Math.min(1, age * 3) * T * 0.1;
      this.pill(c, p.text, ox + (p.x + 0.5) * T, oy + p.y * T - T * 0.2 - row * T * 0.32 - rise, a, p.neg);
    }

    // ---- winning: the room fills with light
    if (this.rewind > 0.01) {
      c.save();
      c.globalCompositeOperation = "lighter";
      c.fillStyle = `rgba(110,150,255,${0.13 * this.rewind})`;
      c.fillRect(ox, oy, s.w * T, s.h * T);
      c.restore();
      this.rewind = Math.max(0, this.rewind - dt * 7);
    }
    if (win > 0) {
      c.save();
      c.globalCompositeOperation = "lighter";
      const wx = ox + (this.winX + 0.5) * T, wy = oy + (this.winY + 0.5) * T;
      const ra = Math.sin(Math.min(1, (now - this.winAt) / 2.2) * Math.PI);
      c.translate(wx, wy); c.rotate(now * 0.35);
      for (let i = 0; i < 12; i++) {
        c.rotate(TAU / 12);
        const len = T * (2.2 + 1.6 * Math.sin(now * 2 + i * 1.7)) * (0.4 + win);
        const rg = c.createLinearGradient(0, 0, len, 0);
        rg.addColorStop(0, `rgba(255,232,160,${0.5 * ra})`); rg.addColorStop(1, "rgba(255,232,160,0)");
        c.fillStyle = rg;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(len, -len * 0.07); c.lineTo(len, len * 0.07); c.closePath(); c.fill();
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = `rgba(255,236,190,${0.25 * Math.sin(win * Math.PI)})`;
      c.fillRect(ox - pad, oy - pad, s.w * T + pad * 2, s.h * T + pad * 2);
      c.restore();
    }
  }

  /** Behind every tall thing a beam lands on, the floor it would have lit lies in shadow. */
  private shadows(c: C, ox: number, oy: number) {
    const { s, T } = this;
    const done = new Set<number>();
    for (const q of s.segs) {
      if (q.din < 0 || q.dout >= 0) continue;
      if (s.ents.some((e) => !e.dead && e.kind === "mirror" && e.x === q.x && e.y === q.y)) continue;
      const key = (q.y * s.w + q.x) * 4 + q.din;
      if (done.has(key)) continue;
      done.add(key);
      let n = 0, x = q.x, y = q.y;
      while (n < 4) {
        x += DX[q.din]; y += DY[q.din];
        if (tileAt(s, x, y) !== FLOOR || s.ents.some((e) => !e.dead && e.kind === "lamp" && e.x === x && e.y === y)) break;
        n++;
      }
      if (!n) continue;
      const v = this.vis.get(s.ents.find((e) => !e.dead && e.x === q.x && e.y === q.y && e.kind !== "glyph" && e.kind !== "water")?.id ?? -1);
      const cx = ox + ((v?.x ?? q.x) + 0.5) * T, cy = oy + ((v?.y ?? q.y) + 0.5) * T;
      const dx = DX[q.din], dy = DY[q.din], len = (n + 0.1) * T;
      const g = c.createLinearGradient(cx + dx * T * 0.2, cy + dy * T * 0.2, cx + dx * len, cy + dy * len);
      g.addColorStop(0, "rgba(6,4,14,0.42)"); g.addColorStop(0.55, "rgba(6,4,14,0.2)"); g.addColorStop(1, "rgba(6,4,14,0)");
      c.fillStyle = g;
      const w0 = T * 0.3, w1 = T * 0.46;
      c.beginPath();
      c.moveTo(cx + dx * T * 0.2 - dy * w0, cy + dy * T * 0.2 + dx * w0);
      c.lineTo(cx + dx * len - dy * w1, cy + dy * len + dx * w1);
      c.lineTo(cx + dx * len + dy * w1, cy + dy * len - dx * w1);
      c.lineTo(cx + dx * T * 0.2 + dy * w0, cy + dy * T * 0.2 - dx * w0);
      c.closePath(); c.fill();
    }
  }

  private lightMap(now: number, win: number) {
    const { s } = this;
    const W = (s.w + 1) * LM, H = (s.h + 1) * LM;
    if (this.lm.width !== W || this.lm.height !== H) { this.lm.width = W; this.lm.height = H; }
    const c = this.lm.getContext("2d")!;
    const g = this.gloom;
    const amb = [150 - 62 * g + 90 * win, 136 - 58 * g + 95 * win, 150 - 50 * g + 90 * win];
    c.globalCompositeOperation = "source-over";
    c.fillStyle = `rgb(${amb[0]},${amb[1]},${amb[2]})`;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "lighter";
    const o = LM / 2;
    const glow = (x: number, y: number, r: number, col: [number, number, number], a: number) => {
      const gr = c.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
      c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    c.lineCap = "butt";
    for (const q of s.segs) {
      const col = BEAM_RGB[q.color];
      const [x0, y0, x1, y1] = segLine(q, LM, o, o);
      c.strokeStyle = rgba(col, q.text ? 0.15 : 0.07);
      c.lineWidth = LM * 1.25;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    }
    for (const e of s.ents) {
      if (e.dead) continue;
      const v = this.vis.get(e.id);
      const x = o + ((v?.x ?? e.x) + 0.5) * LM, y = o + ((v?.y ?? e.y) + 0.5) * LM;
      if (e.kind === "lamp") glow(x, y, LM * 2.2, BEAM_RGB[e.color!], 0.55);
      else if (e.kind === "ankh") glow(x, y, LM * 1.5, [255, 215, 120], 0.35);
      else if (e.kind === "star") glow(x, y, LM * 1.6, [255, 245, 170], 0.4);
      if (has(e, P.YOU)) {
        const f = 1 + 0.05 * Math.sin(now * 13 + e.id) + 0.04 * Math.sin(now * 23.7);
        glow(x, y, LM * 3.4 * f, [255, 196, 120], 0.62);
      }
    }
    for (const p of this.rules.values()) glow(o + (p.x + 0.5) * LM, o + (p.y + 0.5) * LM, LM * 1.3, p.neg ? [255, 255, 255] : [255, 90, 220], 0.3);
  }

  /** The word each beam carries, written faintly on the floor it crosses. */
  private words(c: C, ox: number, oy: number, win: number, reach: number) {
    const { s, T } = this;
    const busy = new Set<number>();
    for (const e of s.ents) if (!e.dead && (e.kind === "glyph" || e.kind === "lamp" || e.kind === "mirror")) busy.add(e.y * s.w + e.x);
    c.save();
    c.textAlign = "center"; c.textBaseline = "middle";
    let n = 0;
    for (const q of s.segs) {
      n = q.din < 0 && !q.text ? 0 : n + 1;
      if (n > reach) continue;
      if (!q.text || q.din < 0 || busy.has(q.y * s.w + q.x)) continue;
      const cx = ox + (q.x + 0.5) * T, cy = oy + (q.y + 0.5) * T;
      const horiz = q.din % 2 === 0;
      const side = q.color === "red" ? -1 : q.color === "blue" ? 1 : q.color === "green" ? -1.9 : 1.9;
      c.save();
      c.translate(cx + (horiz ? 0 : side * T * 0.3), cy + (horiz ? side * T * 0.3 : 0));
      if (!horiz) c.rotate(q.din === 1 ? Math.PI / 2 : -Math.PI / 2);
      if (!q.word) c.scale(-1, 1); // mirror-writing
      fitWord(c, q.text, T * 0.92, T * 0.185, 800);
      const col = win > 0 ? BEAM_RGB.white : BEAM_RGB[q.color];
      c.fillStyle = rgba(col.map((v) => Math.min(255, v + 70)) as any, q.word ? 0.8 : 0.35);
      c.fillText(q.text, 0, 0);
      c.restore();
    }
    c.restore();
  }

  private beams(c: C, ox: number, oy: number, now: number, win: number, reach: number) {
    const { s, T } = this;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.lineCap = "butt";
    let n = 0;
    for (const q of s.segs) {
      n = q.din < 0 && !q.text ? 0 : n + 1;
      const kindle = Math.max(0, Math.min(1, reach - n));
      if (kindle <= 0) continue;
      const base = BEAM_RGB[q.color];
      const col = base.map((v) => v + (255 - v) * win) as [number, number, number];
      const [x0, y0, x1, y1] = segLine(q, T, ox, oy);
      const garbled = q.text && !q.word;
      let a = q.text ? 1 : 0.42;
      if (garbled) a = 0.45 + 0.12 * Math.sin(now * 31 + q.x * 3 + q.y);
      a *= kindle;
      c.strokeStyle = rgba(col, 0.07 * a); c.lineWidth = T * 0.36;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      c.strokeStyle = rgba(col, 0.16 * a); c.lineWidth = T * 0.16;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      c.strokeStyle = rgba(col, 0.55 * a); c.lineWidth = T * 0.07;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      c.strokeStyle = `rgba(255,255,255,${0.6 * a})`; c.lineWidth = Math.max(1, T * 0.022);
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      // each color has its own moving texture, so the beams can be told apart without color
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len > T * 0.3) {
        const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
        const ph = (now * 0.7 + (q.x + q.y) * 0.5) % 1;
        for (let m = 0; m < 2; m++) {
          const d = ((ph + m * 0.5) % 1) * len;
          const mx = x0 + ux * d, my = y0 + uy * d;
          c.fillStyle = c.strokeStyle = `rgba(255,255,255,${0.42 * a})`;
          c.lineWidth = Math.max(1, T * 0.028);
          if (q.color === "red") { c.beginPath(); c.moveTo(mx - ux * T * 0.07, my - uy * T * 0.07); c.lineTo(mx + ux * T * 0.07, my + uy * T * 0.07); c.lineWidth = T * 0.06; c.stroke(); }
          else if (q.color === "blue") {
            c.beginPath();
            c.moveTo(mx - ux * T * 0.05 - uy * T * 0.07, my - uy * T * 0.05 + ux * T * 0.07);
            c.lineTo(mx + ux * T * 0.04, my + uy * T * 0.04);
            c.lineTo(mx - ux * T * 0.05 + uy * T * 0.07, my - uy * T * 0.05 - ux * T * 0.07);
            c.stroke();
          } else { c.beginPath(); c.arc(mx, my, T * 0.04, 0, TAU); c.fill(); }
        }
      }
      // where a beam ends on something, it flares
      if (q.dout < 0 && q.din >= 0) {
        const f = 0.8 + 0.2 * Math.sin(now * 20 + q.x);
        const g = c.createRadialGradient(x1, y1, 0, x1, y1, T * 0.3 * f);
        g.addColorStop(0, rgba(col, 0.7 * a)); g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g; c.fillRect(x1 - T * 0.4, y1 - T * 0.4, T * 0.8, T * 0.8);
      }
      // motes drifting in the light
      if (Math.random() < 0.035 && this.parts.length < 400) {
        const d = Math.random();
        this.parts.push({
          x: (x0 + (x1 - x0) * d - ox) / T + (Math.random() - 0.5) * 0.2, y: (y0 + (y1 - y0) * d - oy) / T + (Math.random() - 0.5) * 0.2,
          vx: (Math.random() - 0.5) * 0.12, vy: -0.05 - Math.random() * 0.12, life: 0, max: 1.5 + Math.random() * 1.5,
          size: 0.012 + Math.random() * 0.02, color: rgba(col.map((v) => Math.min(255, v + 80)) as any, 0.8), glow: true,
        });
      }
    }
    c.restore();
  }

  private particles(c: C, ox: number, oy: number, now: number, dt: number) {
    const T = this.T;
    const keep: Particle[] = [];
    for (const p of this.parts) {
      p.life += dt;
      if (p.life >= p.max) continue;
      p.vy += (p.grav ?? 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 1 - dt * 1.5; if (!p.grav) p.vy *= 1 - dt * 1.5;
      const a = Math.sin((p.life / p.max) * Math.PI);
      c.globalAlpha = a;
      c.globalCompositeOperation = p.glow ? "lighter" : "source-over";
      c.fillStyle = p.color;
      c.beginPath(); c.arc(ox + p.x * T, oy + p.y * T, Math.max(0.6, p.size * T), 0, TAU); c.fill();
      keep.push(p);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    this.parts = keep;
  }

  /** "SCARAB IS YOU" on a small dark plate, each word in its color. */
  private pill(c: C, text: string, x: number, y: number, a: number, neg: boolean) {
    const T = this.T;
    const px = Math.max(10, Math.min(T * 0.2, 22 * (window.devicePixelRatio || 1)));
    c.save();
    c.globalAlpha = a;
    c.font = `800 ${px}px ${FONT_MONO}`;
    const words = text.split(" ");
    const gap = px * 0.45;
    const widths = words.map((w) => c.measureText(w).width);
    const total = widths.reduce((p, w) => p + w, 0) + gap * (words.length - 1);
    const w = total + px * 1.2, h = px * 1.8;
    const left = Math.max(this.ox + 2, Math.min(this.ox + this.s.w * T - w - 2, x - w / 2));
    c.fillStyle = "rgba(12,10,18,0.88)";
    c.strokeStyle = neg ? EXCEPTION : LAW; c.lineWidth = Math.max(1.5, px * 0.12);
    c.shadowColor = neg ? EXCEPTION : LAW; c.shadowBlur = px * 0.8;
    c.beginPath(); c.roundRect(left, y - h, w, h, h / 2); c.fill(); c.stroke();
    c.shadowBlur = 0;
    c.textBaseline = "middle"; c.textAlign = "left";
    let cx = left + px * 0.6;
    words.forEach((word, i) => {
      const col = wordColor(word);
      c.fillStyle = word === "IS" ? "#e9dcc0" : col ? BEAM[col] : "#fff";
      c.fillText(word, cx, y - h / 2 + px * 0.05);
      cx += widths[i] + gap;
    });
    c.restore();
  }
}

/** The line of one beam segment inside its tile. */
function segLine(q: { x: number; y: number; din: number; dout: number }, T: number, ox: number, oy: number) {
  const cx = ox + (q.x + 0.5) * T, cy = oy + (q.y + 0.5) * T;
  let x0 = cx, y0 = cy, x1 = cx, y1 = cy;
  if (q.din >= 0) { x0 = cx - DX[q.din] * T * 0.5; y0 = cy - DY[q.din] * T * 0.5; }
  if (q.dout >= 0) { x1 = cx + DX[q.dout] * T * 0.5; y1 = cy + DY[q.dout] * T * 0.5; }
  else if (q.din >= 0) { x1 = cx - DX[q.din] * T * 0.22; y1 = cy - DY[q.din] * T * 0.22; }
  return [x0, y0, x1, y1];
}
