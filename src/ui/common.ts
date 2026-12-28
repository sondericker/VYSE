// Shared drawing helpers and the menu used by the title, pause and settings screens.
import { audio } from "../audio/audio";
import { FONT_DISPLAY, FONT_TEXT, GOLD, TEAL, rgba, rng } from "../render/theme";
import { CJK, t, upper } from "../i18n";

export type C = CanvasRenderingContext2D;

export interface Scene {
  /** A right click or a long press on (x, y): look closely at what is there. */
  examineClick?(x: number, y: number): void;
  /** Time on this screen counts toward the slot's time played. */
  counts?: boolean;
  update?(dt: number): void;
  draw(c: C, w: number, h: number, now: number, dt: number): void;
  key?(code: string, repeat: boolean): void;
  keyUp?(code: string): void;
  click?(x: number, y: number): void;
  hover?(x: number, y: number): void;
  enter?(): void;
  /** Where the iris opens and closes: the middle of the screen, unless the scene says otherwise. */
  focus?(): [number, number] | null;
  /** The scene walks on hexes: swipes and the stick snap to six ways. */
  hex?: boolean;
  /** A finger came down: true if a control on the glass took it. */
  press?(x: number, y: number, id: number): boolean;
  release?(id: number): void;
  /** A finger's tap, or a long press. */
  tap?(x: number, y: number, held: boolean): void;
  /** Is this point on empty floor? A long press there reads the light. */
  floorAt?(x: number, y: number): boolean;
  /** The mouse wheel turned (down is positive). */
  wheel?(dy: number): void;
  /** A key that belongs to something being written. */
  typing?(e: KeyboardEvent): boolean;
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Smooth step 0..1. */
export const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
/** Fast start, soft landing. */
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, C] {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  return [cv, cv.getContext("2d")!];
}

/** Chinese, Japanese and Korean look wrong spread out: their letters keep only a hair of the spacing. */
const gap = (text: string, spacing: number) => (CJK.test(text) ? spacing * 0.12 : spacing);

/** Text with wide letter spacing, centred on x. */
export function spaced(c: C, text: string, x: number, y: number, spacing: number) {
  spacing = gap(text, spacing);
  const chars = [...text];
  const widths = chars.map((ch) => c.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let cx = x - total / 2;
  const align = c.textAlign;
  c.textAlign = "left";
  chars.forEach((ch, i) => { c.fillText(ch, cx, y); cx += widths[i] + spacing; });
  c.textAlign = align;
  return total;
}

/** Spaced text that starts at x (left aligned). Returns its width. */
export function spacedLeft(c: C, text: string, x: number, y: number, spacing: number) {
  spacing = gap(text, spacing);
  const chars = [...text];
  const align = c.textAlign;
  c.textAlign = "left";
  let cx = x;
  for (const ch of chars) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + spacing; }
  c.textAlign = align;
  return cx - spacing - x;
}

/** The gold of the lettering: pale at the top of the line, deep at its foot. */
export function goldFill(c: C, y: number, size: number, bright = 0): CanvasGradient {
  const g = c.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
  g.addColorStop(0, bright > 0.5 ? "#fffbe6" : "#fff3cf");
  g.addColorStop(0.42, bright > 0.5 ? "#ffe9b0" : "#f0d48a");
  g.addColorStop(0.58, "#e2bd6a");
  g.addColorStop(1, "#b0812f");
  return g;
}

export function diamond(c: C, x: number, y: number, r: number, tall = 1.25) {
  c.beginPath(); c.moveTo(x, y - r * tall); c.lineTo(x + r, y); c.lineTo(x, y + r * tall); c.lineTo(x - r, y); c.closePath();
}

/** A hairline that fades out at both ends, with a small diamond in the middle. */
export function ornament(c: C, cx: number, y: number, half: number, u: number, alpha = 1, color = GOLD) {
  if (alpha <= 0 || half <= 0) return;
  const gap = u * 11;
  c.lineWidth = Math.max(1, u);
  for (const s of [-1, 1]) {
    const g = c.createLinearGradient(cx + s * gap, 0, cx + s * half, 0);
    g.addColorStop(0, rgba(color, 0.75 * alpha)); g.addColorStop(1, rgba(color, 0));
    c.strokeStyle = g;
    c.beginPath(); c.moveTo(cx + s * gap, y); c.lineTo(cx + s * half, y); c.stroke();
    c.fillStyle = rgba(color, 0.55 * alpha);
    c.beginPath(); c.arc(cx + s * (gap + u * 5), y, Math.max(0.8, u * 1.3), 0, 6.283); c.fill();
  }
  c.fillStyle = rgba(color, 0.95 * alpha);
  diamond(c, cx, y, u * 4.2); c.fill();
  c.fillStyle = rgba("#1a1408", 0.85 * alpha);
  diamond(c, cx, y, u * 1.7); c.fill();
}

/** A dark glass plate with a gold hairline and four small corner marks. */
export function panel(c: C, x: number, y: number, w: number, h: number, u: number, alpha = 1) {
  if (alpha <= 0) return;
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `rgba(14,16,30,${0.86 * alpha})`); g.addColorStop(1, `rgba(6,7,14,${0.9 * alpha})`);
  c.fillStyle = g;
  c.beginPath(); c.roundRect(x, y, w, h, u * 4); c.fill();
  c.strokeStyle = rgba(GOLD, 0.34 * alpha); c.lineWidth = Math.max(1, u);
  c.stroke();
  // an inner line, a little fainter
  c.strokeStyle = rgba(GOLD, 0.1 * alpha);
  c.beginPath(); c.roundRect(x + u * 4, y + u * 4, w - u * 8, h - u * 8, u * 2); c.stroke();
  // corner marks
  c.fillStyle = rgba(GOLD, 0.85 * alpha);
  for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { diamond(c, px, py, u * 3, 1); c.fill(); }
}

/** Key caps with their meaning (already in the player's language; set here in capitals), laid out leftwards from xRight.
 *  Given `maxW`, a row that would be wider is set smaller. Returns where each begins, so that one can be clicked. */
export function keyHints(c: C, u: number, xRight: number, y: number, items: [string, string][], alpha = 1, maxW = 0): number[] {
  const from: number[] = [];
  const align = c.textAlign, base = c.textBaseline;
  c.textBaseline = "middle"; c.textAlign = "left";
  if (maxW > 0) {
    let total = -u * 22;
    for (const [key, said] of items) {
      c.font = `500 ${u * 10.5}px ${FONT_DISPLAY}`; total += spacedWidth(c, upper(said), u * 1.6);
      c.font = `600 ${u * 10}px ${FONT_DISPLAY}`; total += spacedWidth(c, key, u * 1.2) + u * 14 + u * 8 + u * 22;
    }
    if (total > maxW) u *= maxW / total;
  }
  let x = xRight;
  for (let i = items.length - 1; i >= 0; i--) {
    const [key, said] = items[i], what = upper(said);
    c.font = `500 ${u * 10.5}px ${FONT_DISPLAY}`;
    const ww = spacedWidth(c, what, u * 1.6);
    x -= ww;
    c.fillStyle = `rgba(206,194,166,${0.62 * alpha})`;
    spacedLeft(c, what, x, y + u * 0.5, u * 1.6);
    c.font = `600 ${u * 10}px ${FONT_DISPLAY}`;
    const kw = spacedWidth(c, key, u * 1.2) + u * 14;
    x -= kw + u * 8;
    c.fillStyle = `rgba(240,212,138,${0.07 * alpha})`;
    c.beginPath(); c.roundRect(x, y - u * 10, kw, u * 20, u * 3.5); c.fill();
    c.strokeStyle = rgba(GOLD, 0.42 * alpha); c.lineWidth = Math.max(1, u * 0.9); c.stroke();
    c.fillStyle = rgba(GOLD, 0.92 * alpha);
    spacedLeft(c, key, x + u * 7, y + u * 0.5, u * 1.2);
    from[i] = x;
    x -= u * 22;
  }
  c.textAlign = align; c.textBaseline = base;
  return from;
}
export function spacedWidth(c: C, text: string, spacing: number) {
  spacing = gap(text, spacing);
  let t = 0; const chars = [...text];
  for (const ch of chars) t += c.measureText(ch).width;
  return t + spacing * (chars.length - 1);
}

/**
 * Shrinks the canvas's current font until `text` (with `spacing` between letters) fits in `max`, so a long
 * translation stays on its panel instead of being squashed or running off. Returns the scale (1 when it already
 * fits): multiply the spacing by it when drawing.
 */
export function fit(c: C, text: string, max: number, spacing = 0): number {
  const w = spacing ? spacedWidth(c, text, spacing) : c.measureText(text).width;
  if (w <= max || w <= 0 || max <= 0) return 1;
  const k = max / w;
  c.font = c.font.replace(/(\d+(?:\.\d+)?)px/, (_, px) => `${parseFloat(px) * k}px`);
  return k;
}

/** fillText that shrinks the font to fit `max` rather than squashing the letters. */
export function fillFit(c: C, text: string, x: number, y: number, max: number) {
  const f = c.font;
  fit(c, text, max);
  c.fillText(text, x, y);
  c.font = f;
}

/** Closing marks that must not start a line in Chinese or Japanese. */
const NO_START = /^[、。，．！？：；）」』】〉》”’・ー…]/;
/**
 * A line of text broken into lines no wider than `max`, with the canvas's current font. Words break at spaces;
 * Chinese and Japanese, which have none, may break between any two characters. The first line may be given a width
 * of its own (`first`), for a line that starts after a lead.
 */
export function wrapLines(c: C, text: string, max: number, first = max): string[] {
  // pieces, each with whether a space came before it
  const parts: { s: string; sp: boolean }[] = [];
  for (const m of text.matchAll(/([^\S\u00a0\u202f]*)((?:[^\s]|[\u00a0\u202f])+)/g)) {
    const sp = m[1].length > 0 && parts.length > 0;
    const word = m[2];
    if (!/[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/.test(word)) { parts.push({ s: word, sp }); continue; }
    // Chinese and Japanese: a piece per character, closing marks kept with the one before, and a run of Latin letters
    // or figures (VYSE, PUSH) kept whole
    const chars = word.match(/[A-Za-z0-9\u00c0-\u024f'\u2019-]+|[\s\S]/gu) ?? [];
    chars.forEach((ch, i) => {
      if (i > 0 && NO_START.test(ch)) parts[parts.length - 1].s += ch;
      else parts.push({ s: ch, sp: i === 0 && sp });
    });
  }
  const out: string[] = [];
  let line = "";
  for (const p of parts) {
    const next = line ? line + (p.sp ? " " : "") + p.s : p.s;
    if (line && c.measureText(next).width > (out.length ? max : first)) { out.push(line); line = p.s; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

// ---------------------------------------------------------------- the sky

interface Star { x: number; y: number; r: number; p: number; s: number; col: string; a: number }
const STAR_TINTS = ["255,255,255", "255,255,255", "214,228,255", "190,210,255", "255,238,210", "255,214,170"];
const STARS: Star[] = (() => {
  const R = rng(77);
  return Array.from({ length: 150 }, () => {
    const big = R() * R();
    return { x: R(), y: Math.pow(R(), 1.25), r: 0.55 + big * 1.9, p: R() * 6.28, s: 0.4 + R() * 2.2, col: STAR_TINTS[(R() * STAR_TINTS.length) | 0], a: 0.55 + R() * 0.45 };
  });
})();

let skyCache: { key: string; cv: HTMLCanvasElement } | null = null;
let glowSprite: HTMLCanvasElement | null = null;

function starGlow() {
  if (glowSprite) return glowSprite;
  const [cv, g] = makeCanvas(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.12, "rgba(220,232,255,0.4)");
  gr.addColorStop(0.4, "rgba(170,196,255,0.09)"); gr.addColorStop(1, "rgba(170,196,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (glowSprite = cv);
}

function buildSky(w: number, h: number, horizon: number) {
  const [cv, g] = makeCanvas(w, h);
  const u = Math.min(w / 1280, h / 800);
  const hy = h * horizon;
  const bg = g.createLinearGradient(0, 0, 0, hy);
  bg.addColorStop(0, "#03050c"); bg.addColorStop(0.35, "#070b1a"); bg.addColorStop(0.72, "#0e1430"); bg.addColorStop(1, "#1a1c40");
  g.fillStyle = bg; g.fillRect(0, 0, w, h);

  // the Milky Way and a little nebula colour, painted small and scaled up so it stays soft
  const q = 4;
  const [nv, n] = makeCanvas(w / q, h / q);
  const nw = nv.width, nh = nv.height;
  const R = rng(4107);
  const ax = -0.12, ay = 0.0, bx = 1.12, by = 0.62 * horizon / 0.78;
  n.globalCompositeOperation = "lighter";
  const tints: [number, number, number][] = [[70, 96, 190], [104, 84, 176], [52, 120, 170], [168, 120, 130], [200, 170, 140]];
  for (let i = 0; i < 150; i++) {
    const t = R();
    const off = (R() + R() + R() - 1.5) * 0.11;
    const core = Math.exp(-off * off * 160);
    const x = (ax + (bx - ax) * t - off * 0.45) * nw, y = (ay + (by - ay) * t + off) * nh;
    const r = (0.05 + R() * 0.12) * nh;
    const [cr, cg, cb] = tints[core > 0.6 && R() < 0.4 ? 3 + ((R() * 2) | 0) : (R() * 3) | 0];
    const a = 0.045 + 0.065 * core * R();
    const gr = n.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${cr},${cg},${cb},${a})`); gr.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    n.fillStyle = gr; n.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // dark lanes of dust through the middle of the band
  n.globalCompositeOperation = "source-over";
  for (let i = 0; i < 26; i++) {
    const t = R();
    const off = (R() - 0.5) * 0.035;
    const x = (ax + (bx - ax) * t - off * 0.45) * nw, y = (ay + (by - ay) * t + off) * nh;
    const r = (0.018 + R() * 0.04) * nh;
    const gr = n.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(3,5,12,0.3)"); gr.addColorStop(1, "rgba(3,5,12,0)");
    n.fillStyle = gr; n.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.filter = `blur(${q}px)`;
  g.drawImage(nv, 0, 0, w, h);
  g.filter = "none";

  // the dust of faint stars: thick in the band, thin elsewhere
  const px = Math.max(1, Math.round(u * 0.9));
  for (let i = 0; i < 2600; i++) {
    let x: number, y: number;
    if (i < 1700) {
      const t = R(), off = (R() + R() + R() - 1.5) * 0.1;
      x = (ax + (bx - ax) * t - off * 0.45) * w; y = (ay + (by - ay) * t + off) * h;
    } else { x = R() * w; y = R() * h; }
    const a = 0.08 + R() * R() * 0.6;
    g.fillStyle = `rgba(${STAR_TINTS[(R() * STAR_TINTS.length) | 0]},${a})`;
    const s = R() < 0.12 ? px + 1 : px;
    g.fillRect(Math.round(x), Math.round(y), s, s);
  }

  // dusk still on the horizon
  const dg = g.createLinearGradient(0, hy - h * 0.42, 0, hy);
  dg.addColorStop(0, "rgba(60,50,120,0)"); dg.addColorStop(0.4, "rgba(78,58,136,0.2)");
  dg.addColorStop(0.72, "rgba(158,82,118,0.36)"); dg.addColorStop(0.9, "rgba(232,128,84,0.52)"); dg.addColorStop(1, "rgba(255,196,124,0.7)");
  g.fillStyle = dg; g.fillRect(0, hy - h * 0.42, w, h * 0.42);
  // brightest where the sun went down
  g.save();
  g.translate(w * 0.5, hy); g.scale(1, 0.26);
  const sg = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.6);
  sg.addColorStop(0, "rgba(255,200,130,0.5)"); sg.addColorStop(0.4, "rgba(230,120,90,0.16)"); sg.addColorStop(1, "rgba(230,120,90,0)");
  g.fillStyle = sg; g.fillRect(-w, -w, w * 2, w);
  g.restore();
  if (hy < h) { g.fillStyle = "#1a1423"; g.fillRect(0, hy, w, h - hy); }
  return cv;
}

/**
 * The night sky. `dim` 0..1 darkens it (behind a room). `horizon` is where the dusk glow sits,
 * as a fraction of the height.
 */
export function drawSky(c: C, w: number, h: number, now: number, dim = 1, horizon = 1) {
  const key = `${w}x${h}@${horizon}`;
  if (!skyCache || skyCache.key !== key) skyCache = { key, cv: buildSky(w, h, horizon) };
  c.drawImage(skyCache.cv, 0, 0);
  const u = Math.min(w / 1280, h / 800);
  const hy = h * horizon;
  const glow = starGlow();
  for (const s of STARS) {
    const y = s.y * hy;
    const tw = 0.5 + 0.5 * Math.sin(now * s.s + s.p);
    const tw2 = 0.5 + 0.5 * Math.sin(now * s.s * 2.7 + s.p * 3.1);
    const a = s.a * (0.38 + 0.62 * tw * (0.75 + 0.25 * tw2)) * dim * Math.min(1, (hy - y) / (h * 0.12) + 0.25);
    const r = Math.max(0.6, s.r * u);
    if (s.r > 1.25) {
      const gr = r * (5 + 3 * tw);
      c.globalAlpha = a * 0.9;
      c.drawImage(glow, s.x * w - gr, y - gr, gr * 2, gr * 2);
      c.globalAlpha = 1;
    }
    if (s.r > 1.75) {
      // the brightest carry a small cross of light
      const len = r * (5 + 4 * tw);
      c.strokeStyle = `rgba(${s.col},${a * 0.45})`; c.lineWidth = Math.max(1, u * 0.7);
      c.beginPath(); c.moveTo(s.x * w - len, y); c.lineTo(s.x * w + len, y); c.moveTo(s.x * w, y - len); c.lineTo(s.x * w, y + len); c.stroke();
    }
    c.fillStyle = `rgba(${s.col},${a})`;
    c.beginPath(); c.arc(s.x * w, y, r, 0, 6.283); c.fill();
  }

  // a falling star now and then: each stretch of time holds at most one
  const SLOT = 8.5;
  const slot = Math.floor(now / SLOT);
  const R = rng(slot * 7919 + 131);
  R();
  if (R() < 0.8) {
    const at = 0.6 + R() * (SLOT - 2.2), life = 0.75 + R() * 0.5;
    const k = (now - slot * SLOT - at) / life;
    if (k > 0 && k < 1) {
      const dir = R() < 0.5 ? -1 : 1;
      const x0 = (0.2 + R() * 0.6) * w, y0 = (0.04 + R() * 0.24) * hy;
      const len = u * (150 + R() * 120), ang = 0.32 + R() * 0.3;
      const dx = Math.cos(ang) * dir, dy = Math.sin(ang);
      const head = easeOut(k) * len * 1.7;
      const hx = x0 + dx * head, hyy = y0 + dy * head;
      const tail = Math.min(head, len * 0.6);
      const a = Math.sin(Math.PI * Math.min(1, k * 1.15)) * dim;
      const g = c.createLinearGradient(hx, hyy, hx - dx * tail, hyy - dy * tail);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.25, `rgba(190,220,255,${a * 0.5})`); g.addColorStop(1, "rgba(160,200,255,0)");
      c.strokeStyle = g; c.lineWidth = Math.max(1, u * 1.6); c.lineCap = "round";
      c.beginPath(); c.moveTo(hx, hyy); c.lineTo(hx - dx * tail, hyy - dy * tail); c.stroke();
      c.lineCap = "butt";
      const gr = u * 9;
      c.globalAlpha = a; c.drawImage(glow, hx - gr, hyy - gr, gr * 2, gr * 2); c.globalAlpha = 1;
    }
  }
  if (dim < 1) { c.fillStyle = `rgba(4,5,12,${(1 - dim) * 0.7})`; c.fillRect(0, 0, w, h); }
}

export function vignette(c: C, w: number, h: number, a = 0.55) {
  const g = c.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.3, w / 2, h * 0.48, Math.hypot(w, h) * 0.62);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.55, `rgba(2,3,8,${a * 0.38})`); g.addColorStop(1, `rgba(2,3,8,${a})`);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}

// ---------------------------------------------------------------- the menu

export interface MenuItem {
  label: string;
  value?: () => string;
  /** Every value it can show, so its line keeps one width as the value changes (the languages). */
  values?: () => string[];
  select?: () => void;
  adjust?: (d: number) => void;
  /** A line of help, shown at the foot of the list while this line is chosen. */
  note?: string;
}

/** A page that draws and drives itself in place of a menu's lines (the lists of the Controls page). */
export interface MenuPage {
  key(code: string): boolean;
  hover(x: number, y: number): void;
  click(x: number, y: number): void;
  wheel(dy: number): void;
  draw(c: C, now: number, dt: number): void;
}

/** A vertical list: arrows or the mouse to move, Enter or a click to choose, left / right to change a value. */
/** The gap between a menu's lines: `step0` while the page fits in `room` pixels, closer (never under 30) when it would not. */
export function fitStep(n: number, room: number, step0: number, u: number): number {
  return n > 1 ? Math.max(u * 30, Math.min(step0, room / (n - 1))) : step0;
}
/** Where a menu drawn over a dimmed screen goes (pause, map): centred, its lines closing up on a long page so it fits. */
export function menuSpot(m: Menu, h: number, u: number, step0 = u * 46): { top: number; step: number } {
  const n = m.items.length, head = m.title ? u * 76 : 0;
  const step = fitStep(n, h - u * 150 - head, step0, u);
  return { top: Math.max(u * 70, (h - head - (n - 1) * step) / 2), step };
}

export class Menu {
  index = 0;
  private boxes: { y0: number; y1: number }[] = [];
  private glow: number[] = [];
  private markY = NaN;
  private pressed = -1;
  private pressAt = -9;
  private clock = 0;
  /** Half the width the list took when it was last drawn, with its side marks. */
  extent = 0;
  private lastExtent = 0;
  /** The page whose width is being kept: a page never narrows while it is shown, so it doesn't twitch as values change. */
  private keptFor: MenuItem[] | null = null;
  private kept = 0;
  /** While set, the page has the keys, the pointer and the screen. */
  page: MenuPage | null = null;
  constructor(public items: MenuItem[], public title = "") {}

  wheel(dy: number) { this.page?.wheel(dy); }
  key(code: string): boolean {
    if (this.page) return this.page.key(code);
    const n = this.items.length;
    if (code === "ArrowUp" || code === "KeyW") { this.index = (this.index + n - 1) % n; audio.sfx("move"); return true; }
    if (code === "ArrowDown" || code === "KeyS") { this.index = (this.index + 1) % n; audio.sfx("move"); return true; }
    const it = this.items[this.index];
    if ((code === "ArrowLeft" || code === "KeyA") && it.adjust) { it.adjust(-1); audio.sfx("move"); this.press(); return true; }
    if ((code === "ArrowRight" || code === "KeyD") && it.adjust) { it.adjust(1); audio.sfx("move"); this.press(); return true; }
    if (code === "Enter" || code === "Space") {
      this.press();
      if (it.select) { audio.sfx("select"); it.select(); } else if (it.adjust) { it.adjust(1); audio.sfx("move"); }
      return true;
    }
    return false;
  }
  private press() { this.pressed = this.index; this.pressAt = this.clock; }
  hover(_x: number, y: number) {
    if (this.page) { this.page.hover(_x, y); return; }
    this.boxes.forEach((b, i) => { if (y >= b.y0 && y < b.y1 && this.index !== i) { this.index = i; audio.sfx("move"); } });
  }
  click(x: number, y: number, w: number) {
    if (this.page) { this.page.click(x, y); return; }
    this.boxes.forEach((b, i) => {
      if (y < b.y0 || y >= b.y1) return;
      this.index = i;
      this.press();
      const it = this.items[i];
      if (it.adjust && !it.select) { it.adjust(x < w / 2 ? -1 : 1); audio.sfx("move"); }
      else if (it.select) { audio.sfx("select"); it.select(); }
    });
  }

  /** Draws the list centred on cx, starting at y. Returns the y below the last item. */
  draw(c: C, cx: number, y: number, u: number, now: number, dt: number, step = u * 46): number {
    this.clock = now;
    if (this.page) { this.page.draw(c, now, dt); return y; }
    const alpha0 = c.globalAlpha;
    c.textAlign = "center"; c.textBaseline = "middle";
    if (this.title) {
      c.font = `600 ${u * 30}px ${FONT_DISPLAY}`;
      c.fillStyle = goldFill(c, y, u * 30);
      c.shadowColor = rgba(GOLD, 0.45); c.shadowBlur = u * 18;
      const title = upper(t(this.title));
      const k = fit(c, title, c.canvas.width - u * 60, u * 9);
      spaced(c, title, cx, y, u * 9 * k);
      c.shadowBlur = 0;
      y += u * 36;
      ornament(c, cx, y, u * 170, u, 1);
      y += u * 40;
    }
    this.boxes = [];
    this.extent = 0;
    const ys = this.items.map((_, i) => y + i * step);
    const selY = ys[this.index] ?? y;
    if (Number.isNaN(this.markY) || Math.abs(this.markY - selY) > step * this.items.length) this.markY = selY;
    this.markY += (selY - this.markY) * Math.min(1, dt * 16);

    // a low band of light that slides to the chosen line
    {
      const bw = Math.max(u * 250, this.lastExtent + u * 60), bh = step * 0.84;
      const g = c.createLinearGradient(cx - bw, 0, cx + bw, 0);
      g.addColorStop(0, rgba(GOLD, 0)); g.addColorStop(0.5, rgba(GOLD, 0.085 + 0.02 * Math.sin(now * 2.2))); g.addColorStop(1, rgba(GOLD, 0));
      c.fillStyle = g; c.fillRect(cx - bw, this.markY - bh / 2, bw * 2, bh);
      for (const s of [-1, 1]) {
        const lg = c.createLinearGradient(cx - bw * 0.8, 0, cx + bw * 0.8, 0);
        lg.addColorStop(0, rgba(GOLD, 0)); lg.addColorStop(0.5, rgba(GOLD, 0.4)); lg.addColorStop(1, rgba(GOLD, 0));
        c.fillStyle = lg; c.fillRect(cx - bw * 0.8, this.markY + s * bh / 2 - Math.max(1, u) / 2, bw * 1.6, Math.max(1, u * 0.9));
      }
    }

    this.items.forEach((it, i) => {
      const iy = ys[i];
      const on = i === this.index;
      this.glow[i] = (this.glow[i] ?? 0) + ((on ? 1 : 0) - (this.glow[i] ?? 0)) * Math.min(1, dt * 12);
      const gl = this.glow[i];
      const punch = i === this.pressed ? Math.max(0, 1 - (now - this.pressAt) / 0.28) : 0;
      const size = u * (21 + gl * 2.5 - punch * 1.2);
      let sp = u * (4 + gl * 1.5);
      const label = upper(t(it.label));
      const value = it.value ? upper(it.value()) : "";
      const pips = /^[■□]+$/.test(value);
      // a long translation is set smaller rather than run off the screen: each column gets at most its half
      const room = value ? c.canvas.width / 2 - u * 70 : c.canvas.width - u * 140;
      c.font = `${on ? 600 : 500} ${size}px ${FONT_DISPLAY}`;
      const lk = fit(c, label, room, sp);
      sp *= lk;
      const font = c.font;
      c.font = `500 ${size * 0.8}px ${FONT_DISPLAY}`;
      const vk = pips || !value ? 1 : fit(c, value, room, sp * 0.6);
      const vfont = c.font;
      c.font = font;
      const lw = spacedWidth(c, label, sp);
      const pipStep = u * 15;
      c.font = vfont;
      let vw = !value ? 0 : pips ? pipStep * value.length - u * 4 : spacedWidth(c, value, sp * 0.6 * vk);
      if (value && !pips && it.values) for (const v of it.values()) vw = Math.max(vw, Math.min(room, spacedWidth(c, upper(v), sp * 0.6 * vk)));
      // a line with a value is set in two columns that meet in the middle
      const mid = u * 15;
      const half = value ? Math.max(lw, vw) + mid : lw / 2;
      const x0 = value ? cx - mid - lw : cx - lw / 2;

      c.font = font;
      c.fillStyle = gl > 0.5 ? goldFill(c, iy, size, 1) : rgba("#bfae8a", 0.62 + 0.38 * gl);
      c.shadowColor = rgba(GOLD, 0.75 * gl); c.shadowBlur = u * (16 + punch * 14) * gl;
      spacedLeft(c, label, x0, iy, sp);
      c.shadowBlur = 0;

      if (value) {
        const vx = cx + mid;
        c.fillStyle = rgba(GOLD, 0.2 + 0.3 * gl);
        c.fillRect(cx - Math.max(1, u) / 2, iy - u * 8, Math.max(1, u), u * 16);
        if (pips) {
          // a volume as a row of small lozenges
          [...value].forEach((ch, k) => {
            const px = vx + k * pipStep + u * 5, full = ch === "■";
            diamond(c, px, iy, u * 4.4, 1.35);
            if (full) { c.fillStyle = rgba(on ? TEAL : "#6fb9ae", 0.55 + 0.45 * gl); c.fill(); }
            else { c.strokeStyle = rgba("#bfae8a", 0.3 + 0.25 * gl); c.lineWidth = Math.max(1, u); c.stroke(); }
          });
        } else {
          c.font = vfont;
          c.fillStyle = rgba(on ? TEAL : "#6fb9ae", 0.62 + 0.38 * gl);
          spacedLeft(c, value, vx, iy + u * 0.5, sp * 0.6 * vk);
        }
      }
      this.extent = Math.max(this.extent, half + u * 48);

      if (gl > 0.05) {
        // a lozenge on each side of the chosen line, with a hairline running out from it;
        // where the line can be changed, the lozenges become arrowheads
        const b = Math.sin(now * 2.6) * u * 2.5;
        for (const s of [-1, 1]) {
          const dx = cx + s * (half + u * 30 + b);
          c.fillStyle = rgba(GOLD, gl);
          c.shadowColor = rgba(GOLD, 0.8 * gl); c.shadowBlur = u * 8;
          if (it.adjust) { c.beginPath(); c.moveTo(dx + s * u * 6, iy); c.lineTo(dx - s * u * 3, iy - u * 6); c.lineTo(dx - s * u * 3, iy + u * 6); c.closePath(); }
          else diamond(c, dx, iy, u * 4.6);
          c.fill();
          c.shadowBlur = 0;
          const lg = c.createLinearGradient(dx + s * u * 12, 0, dx + s * u * 76, 0);
          lg.addColorStop(0, rgba(GOLD, 0.6 * gl)); lg.addColorStop(1, rgba(GOLD, 0));
          c.fillStyle = lg;
          c.fillRect(Math.min(dx + s * u * 12, dx + s * u * 76), iy - Math.max(1, u) / 2, u * 64, Math.max(1, u));
        }
      }
      this.boxes.push({ y0: iy - step / 2, y1: iy + step / 2 });
    });
    const note = this.items[this.index]?.note;
    if (note) {
      // close under the last line, inside the plate the title sets behind a page
      body(c, u, 17, true); c.textAlign = "center"; c.fillStyle = "rgba(226,212,184,0.75)";
      fillFit(c, t(note), cx, y + (this.items.length - 1) * step + u * 28, c.canvas.width - u * 60);
    }
    if (this.keptFor !== this.items) { this.keptFor = this.items; this.kept = 0; }
    this.extent = this.kept = Math.max(this.kept, this.extent);
    this.lastExtent = this.extent;
    c.globalAlpha = alpha0;
    return y + this.items.length * step;
  }
}

export function bar(v: number) {
  const n = Math.round(v * 10);
  return "■".repeat(n) + "□".repeat(10 - n);
}

export function body(c: C, u: number, size = 20, italic = false) {
  c.font = `${italic ? "italic " : ""}500 ${u * size}px ${FONT_TEXT}`;
}
