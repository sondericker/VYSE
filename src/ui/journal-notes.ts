// VYSE's notes on his copies of the temple murals. He copied the paintings faithfully; once he had seen a rule at work
// in a room he wrote down, beside the copy, what it means: a title slip pinned to the panel, a few plain lines in
// ink with an arrow to the thing that matters, and here and there a longer paragraph on the page. The words are the
// game's own, set in capitals: signs as their glyph and name, verbs in their light's colour (REPORT §5).
//
// The text is src/ui/journal-notes-data.ts, made from the specialist's ANNOTATIONS.md by tools/journal-notes-import.ts.
// Where each note goes is worked out here, from the panel's box, so the notes follow any change of layout. Everything
// is in book units (the notebook's 940 x 610) and drawn at whatever scale the caller asks, so it stays crisp when the
// murals are zoomed. Sizes have a floor: text is never drawn smaller than NOTE book units at the book's own size.
import { audio } from "../audio/audio";
import { ANCHORS, PAINT, PANELS, isJotting, noteBand } from "../render/journal";
import { drawSign } from "../render/pieces";
import { FONT_TEXT, hashText } from "../render/theme";
import { save } from "../save";
import { CJK, lang, lower, t, tk, upper } from "../i18n";
import type { Sign } from "../core/words";
import { C, makeCanvas } from "./common";
import { BORDER, PAGE_RECTS, Rect, RegisterBox, SPREADS, SLOT_BY_ID, isFilled, registersOn, slotsOn } from "./journal-order";
import { FRONT, FRONT_TITLE, IMPORTED_PAGE_NOTES, LIGHT_STEPS, NOTES, PLATES, STAGES } from "./journal-notes-data";

/** Where an arrow points: a named anchor the panel's painter exported (k.anchor), or [x, y] as fractions of the panel. */
export type Anchor = string | [number, number];
export interface NoteDef {
  /** A tk() string. Tokens: {SIGN}, [colour VERB] or [VERB], <SHADOW>, ~~struck~~. */
  text: string;
  /** Arrow target; none for a note with no arrow. */
  at?: Anchor;
  /** Fraction of the panel to point at when the named anchor has not been exported by the painter. */
  fb?: [number, number];
  /** Written without an arrow. */
  margin?: boolean;
  /** Shown only once this other panel is filled: a later addition. */
  when?: string;
  /** Top-left of the text as panel fractions, overriding the automatic place; w its wrap width in book units. */
  pos?: [number, number]; w?: number;
  /** On a pasted slip rather than in ink (dark or busy ground). */
  slip?: boolean;
}
/** tier: the specialist's sorting (TIERS.md): "key" panels are drawn large, "obvious" ones are jottings. */
export interface PanelNotes { title?: string; tier?: "key" | "useful" | "obvious"; notes: NoteDef[] }
/** A longer paragraph on the page. where: a named place (empty courses "empty0", "empty1", or on the stack "echo" and
 *  "nature"; "margin-left" / "margin-right" up the book's outer margin; "foot-left" / "foot-right" on the paper under
 *  the wall), or [x, y, w] in book units. Shown once `when` is filled (always, without one). */
export interface PageNote { spread: number; where: string | [number, number, number]; text: string; when?: string; slip?: boolean;
  /** The panel whose account this is: its title heads the paragraph on the account leaf. */
  after?: string }

// ------------------------------------------------------------------------------------------------- sizes
/** Text sizes in book units. The floor: NOTE is 15 px at 1280 x 800 (where a book unit is 1.18 px), 19 px at 1600 x 1000;
 *  titles are larger. Nothing is drawn smaller than that at the size it is seen: what will not fit at the floor is set
 *  smaller as detail, and drawn only once the murals are zoomed in far enough to read it (see legible()). */
export const NOTE = 13, TITLE = 14.5, PAGE = 13.5, PLATE = 16, STAGE = 13, LAYER = 13.5, ACCOUNT = 15;
/** The least size detail is set at: readable at the deepest zoom. */
const DETAIL_MIN = 4.6;
/** Pixels per book unit at the book's own size (zoom 1), set by the journal each frame. */
let base = 1;
export function setBase(b: number) { base = b; }
/** Is text of this many book units readable at s pixels per unit? As large as the notes at zoom 1, or 15 px. */
export const legible = (size: number, s: number) => size >= NOTE - 1e-6 || size * s >= Math.min(NOTE * base, 15) - 0.01;
/** Pen ink, and the paper halo that keeps it legible over paint. */
const PEN = "#3d2410", HALO = "rgba(243,231,200,0.94)", SLIP = "#f6ecd2", SLIP_EDGE = "rgba(90,60,25,0.42)";
/** Each verb in a darkened version of its beam, so it reads on paper (white ink would vanish: MUST is gilt). */
const VERB_INK: Record<string, string> = { "IS": "#b3241b", "IS NOT": "#23801f", "BECOMES": "#2a58b0", "GIVES": "#b12f95", "PULSES": "#8f6c00", "TAKES": "#127f8c", "MUST": "#8a6a1c" };
const VERB_COLOUR: Record<string, string> = { "IS": "red", "IS NOT": "green", "BECOMES": "blue", "GIVES": "magenta", "PULSES": "yellow", "TAKES": "cyan", "MUST": "white" };

// i18n-all: VYSE's notes on the temple murals: the name of a hieroglyph sign, set in small capitals after its picture (a game term: keep it short, as the game names the sign elsewhere)
const SIGN_NAMES: Record<Sign, string> = {
  I: tk("I"), PUSH: tk("PUSH"), STOP: tk("STOP"), UP: tk("UP"), SHUT: tk("SHUT"), TALL: tk("TALL"), CLEAR: tk("CLEAR"), FLOAT: tk("FLOAT"),
  DEVOURS: tk("DEVOURS"), WALK: tk("WALK"), HOT: tk("HOT"), DEADLY: tk("DEADLY"), GLOW: tk("GLOW"), COLD: tk("COLD"), ECHO: tk("ECHO"),
  TURN: tk("TURN"), UNTURN: tk("UNTURN"),
};
// i18n-all: VYSE's notes on the temple murals: the colour of a crystal's light, written in lower case before its verb ("red IS", "green IS NOT")
const COLOUR_WORDS: Record<string, string> = {
  red: tk("red"), green: tk("green"), blue: tk("blue"), magenta: tk("magenta"), yellow: tk("yellow"), cyan: tk("cyan"), white: tk("white"),
};
// i18n: VYSE's notes on the temple murals: the noun word SHADOW (it has no picture), in small capitals
const SHADOW_WORD = tk("SHADOW");
// the verbs are the notebook's own (VERB_WORDS in notebook.ts): IS, IS NOT, BECOMES, GIVES, PULSES, TAKES, MUST

/** Page notes: VYSE's account of each plate (where "account", on the leaf after its spread), and the few short ones
 *  written on the spread itself (the stack's ribbon and margin). */
export const PAGE_NOTES: PageNote[] = IMPORTED_PAGE_NOTES;

// ------------------------------------------------------------------------------------------------- tokens
// (the tokens live in their own small module, so tests can read them without the painters' code)
export { parse, tokenSet, type Token } from "./journal-tokens";
import { parse } from "./journal-tokens";

// ------------------------------------------------------------------------------------------------- setting text
/** One unbreakable piece of a line, measured in book units at the block's size. */
interface Atom { kind: "w" | "sign" | "verb" | "noun"; s: string; w: number; sp: boolean; strike?: boolean; sign?: Sign; colour?: string; verb?: string; x?: number }
export interface Block { lines: Atom[][]; w: number; h: number; size: number; lh: number; weight: number }
const K = 8; // measuring in pixels at K per book unit
let meas: C | null = null;
const measurer = () => (meas ??= makeCanvas(4, 4)[1]);
const hand = (px: number, weight: number) => `italic ${weight} ${px}px ${FONT_TEXT}`;
const caps = (px: number) => `700 ${px * 0.78}px ${FONT_TEXT}`;
/** A sign's picture is this wide, in text sizes. */
const GLYPH_W = 1.12;

function atoms(text: string, size: number, weight: number): Atom[] {
  const c = measurer(), px = size * K, out: Atom[] = [];
  const width = (s: string, font: string) => { c.font = font; return c.measureText(s).width / K; };
  const words = (s: string, struck = false) => {
    // words, and in Chinese and Japanese each character (with closing marks kept on the one before)
    for (const m of s.matchAll(/(\s*)(\S+)/g)) {
      const sp = m[1].length > 0 && out.length > 0, w = m[2];
      if (CJK.test(w)) [...w].forEach((ch, i) => { if (i && /[、。，．！？）」』,.!?)]/.test(ch) && out.length) { const a = out[out.length - 1]; a.s += ch; a.w = width(a.s, hand(px, weight)); } else out.push({ kind: "w", s: ch, w: width(ch, hand(px, weight)), sp: i === 0 && sp, strike: struck }); });
      else out.push({ kind: "w", s: w, w: width(w, hand(px, weight)), sp, strike: struck });
    }
  };
  let prev = "";
  for (const tk of parse(text)) {
    const sp = out.length > 0 && /\s$/.test(prev);
    if (tk.k === "text") { words(tk.s); prev = tk.s; continue; }
    if (tk.k === "struck") { words((sp ? " " : "") + tk.s, true); prev = "x"; continue; }
    let a: Atom;
    if (tk.k === "sign") { const name = upper(t(SIGN_NAMES[tk.sign])); a = { kind: "sign", s: name, sign: tk.sign, w: size * GLYPH_W + size * 0.12 + width(name, caps(px)), sp }; }
    else if (tk.k === "verb") {
      const verb = upper(t(tk.verb)), col = tk.colour ? lower(t(COLOUR_WORDS[tk.colour])) : "";
      a = { kind: "verb", s: verb, colour: col, verb: tk.verb, w: (col ? width(col + " ", hand(px, weight)) : 0) + width(verb, caps(px)), sp };
    } else { const n = upper(t(tk.noun === "SHADOW" ? SHADOW_WORD : tk.noun)); a = { kind: "noun", s: n, w: width(n, caps(px)), sp }; }
    out.push(a);
    prev = "x";
  }
  return out;
}
const blocks = new Map<string, Block>();
/** Set a text to a width (book units): lines of atoms, each placed. Cached by language, text, width and size. */
export function setText(text: string, width: number, size: number, weight = 600): Block {
  const key = `${lang()}|${size}|${weight}|${width.toFixed(1)}|${fontsReady}|${text}`;
  let b = blocks.get(key);
  if (b) return b;
  const lh = size * 1.12, lines: Atom[][] = [];
  let line: Atom[] = [], x = 0, widest = 0;
  for (const a of atoms(text, size, weight)) {
    const gap = a.sp && line.length ? size * 0.26 : 0;
    if (line.length && x + gap + a.w > width) {
      // what follows a word with no space between ("{HOT}.") goes down with it
      const carry = !a.sp && line.length > 1 ? line.pop()! : null;
      const end = line[line.length - 1];
      lines.push(line); widest = Math.max(widest, end.x! + end.w); line = []; x = 0;
      if (carry) { carry.x = 0; line.push(carry); x = carry.w; }
    }
    a.x = x + (line.length && a.sp ? size * 0.26 : 0); line.push(a); x = a.x + a.w;
  }
  if (line.length) { lines.push(line); widest = Math.max(widest, x); }
  b = { lines, w: widest, h: lines.length * lh, size, lh, weight };
  if (blocks.size > 3000) blocks.clear();
  blocks.set(key, b);
  return b;
}

// ------------------------------------------------------------------------------------------------- fonts
let fontsReady = typeof document === "undefined";
let fontsAsked = false;
/** The hand must be loaded before anything is set in it, or the cached pictures keep the fallback face. */
export function handReady(): boolean {
  if (fontsReady || fontsAsked || typeof document === "undefined") return fontsReady;
  fontsAsked = true;
  Promise.all(['italic 600 20px "Cormorant Garamond"', 'italic 700 20px "Cormorant Garamond"', '700 20px "Cormorant Garamond"'].map((f) => document.fonts.load(f)))
    .catch(() => undefined).then(() => { fontsReady = true; blocks.clear(); });
  return fontsReady;
}

// ------------------------------------------------------------------------------------------------- drawing text
/** Draw a set block with its top-left at (x, y) in pixels, s pixels per book unit. reveal: how many characters are
 *  written so far (the pen moving along), Infinity for all. */
export function drawBlock(c: C, b: Block, x: number, y: number, s: number, o: { halo?: boolean; ink?: string; reveal?: number } = {}) {
  const px = b.size * s, ink = o.ink ?? PEN;
  let left = o.reveal ?? Infinity;
  c.save(); c.textBaseline = "alphabetic"; c.textAlign = "left"; c.lineJoin = "round";
  b.lines.forEach((line, i) => {
    if (left <= 0) return;
    const by = y + (i * b.lh + b.size * 0.86) * s;
    // the pen's sweep: a clip that runs along the line as its characters are written
    const chars = line.reduce((n, a) => n + a.s.length + (a.colour?.length ?? 0) + 1, 0);
    const lineW = line.length ? (line[line.length - 1].x! + line[line.length - 1].w) * s : 0;
    c.save();
    if (left < chars) { c.beginPath(); c.rect(x - px, by - px * 1.3, px + lineW * (left / chars), px * 2); c.clip(); }
    left -= chars;
    for (const pass of o.halo === false ? [1] : [0, 1]) {
      for (const a of line) {
        const ax = x + a.x! * s;
        if (pass === 0) { c.strokeStyle = HALO; c.lineWidth = b.size * s * 0.3; }
        const text = (str: string, font: string, col: string, tx: number) => { c.font = font; if (pass === 0) c.strokeText(str, tx, by); else { c.fillStyle = col; c.fillText(str, tx, by); } return c.measureText(str).width; };
        if (a.kind === "w") {
          const w = text(a.s, hand(px, b.weight), ink, ax);
          if (a.strike && pass === 1) { c.strokeStyle = ink; c.lineWidth = Math.max(1, s * 1.2); c.beginPath(); c.moveTo(ax - s, by - px * 0.28); c.lineTo(ax + w + s, by - px * 0.3); c.stroke(); }
        } else if (a.kind === "sign") {
          const g = b.size * GLYPH_W * s, gx = ax + g / 2, gy = by - px * 0.34;
          if (pass === 0) { c.fillStyle = HALO; c.beginPath(); c.arc(gx, gy, g * 0.62, 0, 6.283); c.fill(); }
          else drawSign(c, a.sign!, gx, gy, g * 0.96, ink);
          text(a.s, caps(px), ink, ax + g + b.size * 0.12 * s);
        } else if (a.kind === "verb") {
          let tx = ax;
          if (a.colour) tx += text(a.colour + " ", hand(px, b.weight), ink, tx);
          const vw = text(a.s, caps(px), VERB_INK[a.verb!] ?? ink, tx);
          // MUST: white light, written in gilt and double underlined
          if (a.verb === "MUST" && pass === 1) { c.strokeStyle = "rgba(138,106,28,0.7)"; c.lineWidth = Math.max(0.8, s * 0.7); for (const dy of [0.12, 0.24]) { c.beginPath(); c.moveTo(tx, by + px * dy); c.lineTo(tx + vw, by + px * dy); c.stroke(); } }
        } else text(a.s, caps(px), ink, ax);
      }
    }
    c.restore();
  });
  c.restore();
}
/** How many characters a block holds, for the pen's pace. */
const charsOf = (b: Block) => b.lines.reduce((n, l) => n + l.reduce((m, a) => m + a.s.length + (a.colour?.length ?? 0) + 1, 0), 0);

/** A pasted paper slip, a little askew, with its pin: rect in pixels. */
function slip(c: C, x: number, y: number, w: number, h: number, s: number, seed: string, pin = true) {
  const a = (-1.2 + ((hashText(seed) % 9) - 4) * 0.1) * (Math.PI / 180);
  c.translate(x + w / 2, y + h / 2); c.rotate(a); c.translate(-(x + w / 2), -(y + h / 2));
  c.save();
  c.shadowColor = "rgba(40,24,8,0.3)"; c.shadowBlur = s * 3; c.shadowOffsetX = s * 0.8; c.shadowOffsetY = s * 1.4;
  c.fillStyle = SLIP; c.fillRect(x, y, w, h);
  c.restore();
  c.strokeStyle = SLIP_EDGE; c.lineWidth = Math.max(0.8, s * 0.6); c.strokeRect(x, y, w, h);
  if (pin) { c.fillStyle = "#8a6a3a"; c.beginPath(); c.arc(x + s * 4, y + s * 0.5, s * 2.2, 0, 6.283); c.fill(); c.fillStyle = "rgba(255,240,200,0.6)"; c.beginPath(); c.arc(x + s * 3.4, y - s * 0.1, s * 0.8, 0, 6.283); c.fill(); }
}

// ------------------------------------------------------------------------------------------------- placing notes
export interface PlacedNote { def: NoteDef; b: Block; x: number; y: number; slip: boolean; overflow: boolean }
export interface PlacedTitle { b: Block; x: number; y: number; w: number; h: number; slip: boolean }
export interface PlacedPanel { id: string; rect: Rect; title?: PlacedTitle; notes: PlacedNote[]; bounds: Rect; jotting: boolean;
  /** Notes set smaller than the floor: read only when zoomed in. */
  detail: boolean;
  /** Notes left off: not even the smallest size fits the panel's quiet band. */
  dropped?: number }
const PAD = 4, SLIP_PAD = 4;

/** Notes shown for a panel now: those whose `when` is met. */
const live = (n: NoteDef) => !n.when || isFilled(n.when);
/** The wall a rect lies on. */
const wallOf = (r: Rect) => PAGE_RECTS[r.x + r.w / 2 < PAGE_RECTS[1].x ? 0 : 1];
/** Is the paper under a page's wall spoken for before the paragraph? (No longer: jottings write their captions inside
 *  the wall now.) Kept as the one place to say so if that changes. */
export const footTaken = (_spread: number, _page: number) => false;

/** Stack the notes in a box at the given sizes: their blocks, or null if they do not fit its height. */
function stack(notes: NoteDef[], x: number, y: number, w: number, h: number, sizes: number[]): PlacedNote[] | null {
  const out: PlacedNote[] = [];
  let yy = y;
  for (let i = 0; i < notes.length; i++) {
    const b = setText(t(notes[i].text), w, sizes[i]);
    out.push({ def: notes[i], b, x, y: yy, slip: false, overflow: false });
    yy += b.h + Math.max(2, sizes[i] * 0.25);
  }
  return yy - y <= h + 0.5 ? out : null;
}
/** The largest detail size at which the notes fit: those after `head` all at one size, the first ones at head's sizes. */
function fitDetail(notes: NoteDef[], x: number, y: number, w: number, h: number, head: number[]): { at: PlacedNote[]; size: number } | null {
  let lo = DETAIL_MIN, hi = NOTE - 0.01, best: PlacedNote[] | null = null, bs = 0;
  const sized = (z: number) => [...head, ...notes.slice(head.length).map(() => z)];
  const first = stack(notes, x, y, w, h, sized(lo));
  if (!first) return null;
  for (let k = 0; k < 9; k++) { const mid = (lo + hi) / 2, r = stack(notes, x, y, w, h, sized(mid)); if (r) { best = r; bs = mid; lo = mid; } else hi = mid; }
  return { at: best ?? first, size: bs || DETAIL_MIN };
}

/** A caption's forms, longest first: as written, without a trailing "(…)", and without a short leading "…:" too. */
function captionForms(text: string): string[] {
  const a = text.replace(/\s*[(（][^)）]*[)）]\s*$/, ""), b = a.replace(/^[^:：]{1,18}[:：]\s*/, "");
  return [...new Set([text, a, b])];
}
/** A title set to fit a height (with its slip's padding): the first form that fits at TITLE, then down to NOTE; else the
 *  shortest form as large as fits, as detail (read zoomed in). */
function fitTitle(forms: string[], w: number, h: number, pad: number): Block {
  for (let z = TITLE; z >= NOTE - 1e-6; z -= 0.5) for (const f of forms) { const b = setText(f, w, z, 700); if (b.h + pad * 1.2 <= h + 0.5) return b; }
  const f = forms[forms.length - 1];
  let z = NOTE - 0.5, b = setText(f, w, z, 700);
  while (b.h + pad * 1.2 > h + 0.5 && z > DETAIL_MIN) { z = Math.max(DETAIL_MIN, z - 0.5); b = setText(f, w, z, 700); }
  return b;
}

/** Lay out one panel's notes. A panel: its title slip pinned at the top-left of its quiet band (the top noteBand(id) of
 *  it, which the painters leave as plaster), the notes in the rest of the band, at the floor size if they fit, else
 *  the first at the floor and the rest as detail, else all as detail (read zoomed in). Never on the figures below.
 *  A jotting: its title written under the strip, on the paper below the wall; its caption as detail in its band. */
export function placePanel(id: string): PlacedPanel | null {
  const s = SLOT_BY_ID.get(id), def = NOTES[id];
  if (!s || !def) return null;
  const r = s.rect, wall = wallOf(r), inner = { x0: wall.x + BORDER, x1: wall.x + wall.w - BORDER };
  const band = { x: r.x, y: r.y, w: r.w, h: r.h * noteBand(id) };
  const notes = def.notes.filter(live);
  const out: PlacedPanel = { id, rect: r, notes: [], bounds: { ...r }, jotting: isJotting(id), detail: false };
  if (out.jotting) {
    // one caption, written across the jotting's calm bottom band (noteBand of its height), inside the wall: its title,
    // shortened if need be (no "Stage one:" before it, no "(stage …)" after: the margin gives the stage), as large as
    // fits; else small, read zoomed in. Its longer note is left for the account.
    if (def.title) {
      const bh = r.h * noteBand(id), b = fitTitle(captionForms(t(def.title)), r.w - 6, bh, 0);
      out.title = { b, x: r.x + (r.w - b.w) / 2, y: r.y + r.h - bh + (bh - b.h) / 2, w: b.w, h: b.h, slip: false };
      out.detail = b.size < NOTE;
    }
  } else {
    let tb: PlacedTitle | undefined;
    if (def.title) {
      // the title slip must sit inside the panel's quiet band: TITLE size, else the notes' size, else smaller (zoom)
      const pad = noteBand(id) <= 0.24 ? SLIP_PAD * 0.6 : SLIP_PAD;
      let b = fitTitle([t(def.title)], r.w - 8 - pad * 2, band.h - 4, pad);
      // a key panel's title is read at the book's own size even if it reaches a little below the band: it is the rule
      if (def.tier === "key" && b.size < NOTE) b = setText(t(def.title), r.w - 8 - pad * 2, NOTE, 700);
      const w = b.w + pad * 2, h = b.h + pad * 1.2;
      tb = { b, x: Math.max(inner.x0 + 1, Math.min(r.x + 4, inner.x1 - w - 1)), y: r.y + 3, w, h, slip: true };
      out.title = tb;
    }
    // two places in the band: under the title, or beside it; the one that takes the larger text wins
    const under = { x: r.x + PAD + 1, y: (tb ? tb.y + tb.h : r.y) + 2.5, w: r.w - PAD * 2 - 2 };
    const beside = tb ? { x: tb.x + tb.w + 5, y: r.y + 3, w: r.x + r.w - PAD - (tb.x + tb.w + 5) } : under;
    // or beside the register: the bare wall a stepped course leaves at the end of its row (the stack's starry steps),
    // on pasted slips, the whole height of the panel (on the left step, under the course's name slip). Never the page's
    // foot: that is the account's, and notes crowded under it read as one jumble.
    const sideL = s.col === 0 ? r.x - inner.x0 : 0, sideR = s.col === s.cols - 1 ? inner.x1 - (r.x + r.w) : 0;
    const named = s.page === 0 ? courseSlip(s.spread, s.reg) : null, top = named && !named.up ? named.y + named.b.h + SLIP_PAD * 1.2 + 4 : r.y + 3;
    const side = sideL >= 50 ? { x: inner.x0 + 4, y: top, w: sideL - 10 } : sideR >= 50 ? { x: r.x + r.w + 6, y: r.y + 3, w: sideR - 10 } : null;
    const roomOf = (p: { y: number }) => (side && p === side ? r.y + r.h - 3 - p.y : band.y + band.h - p.y);
    const places = [under, beside, ...(side ? [side] : [])].filter((p) => p.w > 40);
    let got: { at: PlacedNote[]; size: number } | null = null;
    for (const p of places) { const at = stack(notes, p.x, p.y, p.w, roomOf(p), notes.map(() => NOTE)); if (at) { got = { at, size: 99 }; break; } }
    // else the first note at the floor and the rest as detail, else all as detail
    if (!got && notes.length > 1) for (const p of places) { const f = fitDetail(notes, p.x, p.y, p.w, roomOf(p), [NOTE]); if (f && (!got || f.size > got.size)) got = f; }
    if (!got) for (const p of places) { const f = fitDetail(notes, p.x, p.y, p.w, roomOf(p), []); if (f && (!got || f.size > got.size)) got = f; }
    if (got) { out.notes = got.at.map((n) => ({ ...n, slip: !!side && n.x === side.x })); out.detail = got.size < 99; }
    else {
      // not even the smallest fits: as many as the band holds, smallest; the rest are left off (the account has them)
      // rather than written over the figures. The panel is reported (fitReport) with what was dropped.
      let all: PlacedNote[] = [];
      for (const p of places) {
        const at = stack(notes, p.x, p.y, p.w, 1e9, notes.map(() => DETAIL_MIN)) ?? [], keep = at.filter((n) => n.y + n.b.h <= p.y + roomOf(p) + 0.5);
        if (keep.length > out.notes.length || !all.length) { out.notes = keep.map((n) => ({ ...n, slip: !!side && p === side })); all = at; }
      }
      out.dropped = all.length - out.notes.length;
      out.detail = true;
    }
  }
  const xs = [r.x, r.x + r.w, ...(out.title ? [out.title.x, out.title.x + out.title.w] : [])];
  const ys = [r.y, r.y + r.h, ...(out.title ? [out.title.y + out.title.h] : []), ...out.notes.map((n) => n.y + n.b.h)];
  out.bounds = { x: Math.min(...xs) - 3, y: Math.min(...ys) - 3, w: Math.max(...xs) - Math.min(...xs) + 6, h: Math.max(...ys) - Math.min(...ys) + 6 };
  return out;
}

/** Where a note's arrow points, in book units: the painter's named anchor, else the note's fallback, else the middle. */
export function anchorAt(id: string, n: NoteDef): [number, number] | null {
  if (!n.at) return null;
  const r = SLOT_BY_ID.get(id)?.rect;
  if (!r) return null;
  const f = typeof n.at === "string" ? ANCHORS[id]?.[n.at] ?? n.fb ?? [0.5, 0.65] : n.at;
  return [r.x + f[0] * r.w, r.y + f[1] * r.h];
}

// ------------------------------------------------------------------------------------------------- the foot of the page
/** The paper under each wall, between its border and the book's edge. */
const FOOT_TOP = PAGE_RECTS[0].y + PAGE_RECTS[0].h + 2, FOOT_BOTTOM = 607;
/** How far right a page's foot runs: the right page stops short of the turned-up corner. */
const footRight = (page: number) => (page === 0 ? PAGE_RECTS[0].x + PAGE_RECTS[0].w - 4 : 870);
const footRegion = (page: number): Region => ({ x: PAGE_RECTS[page].x + 4, y: FOOT_TOP, w: footRight(page) - PAGE_RECTS[page].x - 4, h: FOOT_BOTTOM - FOOT_TOP });

// ------------------------------------------------------------------------------------------------- the pen
/** Panels being written up now: id -> when the pen started. The title goes on first, then each note at CPS characters a
 *  second, each arrow drawn after its note. */
const writing = new Map<string, number>();
const TITLE_T = 0.35, CPS = 40, ARROW_T = 0.5;
/** The longest arrow drawn, in book units. */
const ARROW_MAX = 80;
/** Is a note readable at the book's own size (so it is written, and timed, at once)? */
const shownAt1 = (n: PlacedNote) => legible(n.b.size, base);
/** How long the pen takes over a panel. */
export function writeTime(id: string): number {
  const p = placePanel(id);
  if (!p) return 0;
  return (p.title ? TITLE_T : 0) + p.notes.filter(shownAt1).reduce((a, n) => a + charsOf(n.b) / CPS + (n.def.at && !p.jotting ? ARROW_T : 0), 0);
}
/** A panel has just dried: VYSE writes it up (with notes on, and something to write). */
export function beginWriting(id: string, now: number) {
  if (!notesOn() || !NOTES[id]) return;
  writing.set(id, now); audio.sfx("inscribe");
}
export const penStart = (id: string) => writing.get(id);
/** The panels still being written at now; the finished ones are let go (and join the still picture). */
export function writingIds(now: number): string[] {
  for (const [id, at] of writing) if (now > at + writeTime(id)) writing.delete(id);
  return [...writing.keys()];
}
/** Finish all writing at once (a click, a key, a page turned): true if there was any. */
export function finishWriting(): boolean {
  const any = writing.size > 0 || !!accountPen;
  writing.clear();
  if (accountPen) { for (const k of accountPen.keys) if (!save.orderShown.includes(k)) save.orderShown.push(k); accountPen = null; }
  return any;
}

// ------------------------------------------------------------------------------------------------- the switch
/** VYSE's notes on the murals: a setting, on unless switched off. */
export const notesOn = () => save.notes !== false;
export function setNotes(on: boolean) { save.notes = on; writing.clear(); }

// ------------------------------------------------------------------------------------------------- drawing a panel's notes
/** One panel's notes at u pixels per book unit with the book's corner at (x0, y0). t: seconds since the pen began
 *  (Infinity: all written). Detail too small to read at this zoom is left out, and a small lens says it is there. */
export function drawPanelNotes(c: C, id: string, u: number, x0: number, y0: number, t = Infinity) {
  if (!notesOn()) return;
  const p = placePanel(id);
  if (!p) return;
  const X = (bx: number) => x0 + bx * u, Y = (by: number) => y0 + by * u;
  let at = 0;
  if (p.title && !legible(p.title.b.size, u)) { if (t === Infinity) lens(c, X(p.title.x), Y(p.title.y), u); }
  else if (p.title) {
    const T = p.title, k = Math.min(1, t / TITLE_T), rev = k >= 1 ? Infinity : charsOf(T.b) * k;
    c.save();
    if (T.slip) { slip(c, X(T.x), Y(T.y), T.w * u, T.h * u, u, id); const pd = (T.w - T.b.w) / 2; drawBlock(c, T.b, X(T.x + pd), Y(T.y + pd * 0.6), u, { halo: false, reveal: rev }); }
    else drawBlock(c, T.b, X(T.x), Y(T.y), u, { reveal: rev });
    c.restore();
    at = TITLE_T;
  }
  let hidden: PlacedNote | null = null;
  for (const n of p.notes) {
    if (!legible(n.b.size, u)) { hidden ??= n; continue; }
    const ch = charsOf(n.b), rev = (t - at) * CPS;
    if (rev <= 0) break;
    c.save();
    if (n.slip) slip(c, X(n.x - 3), Y(n.y - 2), (n.b.w + 6) * u, (n.b.h + 3) * u, u, n.def.text, false);
    drawBlock(c, n.b, X(n.x), Y(n.y), u, { reveal: rev >= ch ? Infinity : rev, halo: !n.slip });
    c.restore();
    at += ch / CPS;
    if (n.def.at && !p.jotting && rev >= ch) {
      const to = anchorAt(id, n.def);
      if (to) arrow(c, n, to, u, x0, y0, Math.min(1, (t - at) / ARROW_T));
      at += ARROW_T;
    }
  }
  // (not for slips on the star field: a lens there reads as a stray star; zooming in shows them anyway)
  if (hidden && !hidden.slip && t === Infinity) lens(c, X(hidden.x + 2), Y(hidden.y + 1), u);
}

/** A pen arrow from a note to the thing it is about: a gentle curve with an open head, on a paper halo. k: how much is drawn. */
function arrow(c: C, n: PlacedNote, to: [number, number], u: number, x0: number, y0: number, k: number) {
  if (k <= 0) return;
  const below = to[1] > n.y + n.b.h;
  const sx = Math.max(n.x + 4, Math.min(n.x + n.b.w - 4, to[0])), sy = below ? n.y + n.b.h + 1.5 : n.y - 1.5;
  const dx = to[0] - sx, dy = to[1] - sy, len = Math.hypot(dx, dy);
  // only short arrows: a long one wanders across other pictures and other arrows, and the note sits by its panel anyway
  if (len < 8 || len > ARROW_MAX) return;
  // stop short of the thing, so the head does not cover it
  const ex = to[0] - (dx / len) * 4, ey = to[1] - (dy / len) * 4;
  const bend = (hashText(n.def.text) % 2 ? 1 : -1) * Math.min(18, len * 0.18), mx = (sx + ex) / 2 - (dy / len) * bend, my = (sy + ey) / 2 + (dx / len) * bend;
  const P = (q: number): [number, number] => { const a = (1 - q) * (1 - q), b = 2 * q * (1 - q), d = q * q; return [x0 + (a * sx + b * mx + d * ex) * u, y0 + (a * sy + b * my + d * ey) * u]; };
  c.save(); c.lineCap = "round"; c.lineJoin = "round";
  for (const pass of [0, 1]) {
    c.strokeStyle = pass ? PEN : HALO; c.lineWidth = Math.max(pass ? 1 : 2.5, u * (pass ? 1.05 : 3));
    c.beginPath();
    for (let i = 0; i <= 20 * k; i++) { const [px, py] = P(i / 20); if (i) c.lineTo(px, py); else c.moveTo(px, py); }
    if (k >= 1) {
      const [ax, ay] = P(1), [bx, by] = P(0.93), a = Math.atan2(ay - by, ax - bx), h = u * 5;
      for (const s of [-1, 1]) { c.moveTo(ax, ay); c.lineTo(ax - Math.cos(a + s * 0.45) * h, ay - Math.sin(a + s * 0.45) * h); }
    }
    c.stroke();
  }
  c.restore();
}

/** A small reading glass: notes here, too small to read until the murals are zoomed in. */
function lens(c: C, x: number, y: number, u: number) {
  c.save(); c.strokeStyle = "rgba(61,36,16,0.6)"; c.fillStyle = HALO; c.lineWidth = Math.max(1, u * 1.2); c.lineCap = "round";
  c.beginPath(); c.arc(x + u * 4, y + u * 4, u * 3.6, 0, 6.283); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(x + u * 6.6, y + u * 6.6); c.lineTo(x + u * 10, y + u * 10); c.stroke();
  c.restore();
}

/** Write a few words in VYSE's hand at (x, y) pixels, s pixels per book unit: for words written on the painting itself
 *  (src/render/journal-sketch.ts). Never smaller than the notes. Returns the block, for measuring. */
export function handNote(c: C, text: string, x: number, y: number, s: number, o: { w?: number; size?: number; reveal?: number; align?: "left" | "center" | "right" } = {}): Block {
  const b = setText(text, o.w ?? 400, Math.max(NOTE, o.size ?? NOTE));
  const dx = o.align === "center" ? -b.w / 2 : o.align === "right" ? -b.w : 0;
  drawBlock(c, b, x + dx * s, y, s, { reveal: o.reveal });
  return b;
}

// ------------------------------------------------------------------------------------------------- the page's own notes
interface Region { x: number; y: number; w: number; h: number }
/** A note on the page: set horizontally at (x, y), or turned to run up a margin centred on (x, y). */
interface PlacedText { b: Block; x: number; y: number; up?: boolean; slip?: boolean; ink?: string; pad?: number }
interface PagePlan { plate?: PlacedText; texts: PlacedText[];
  /** The stack's course names, one slip per course: its structure, so shown with the plate whatever the switch. */
  names: PlacedText[]; paras: { note: PageNote; b: Block; x: number; y: number; foot?: number; cut: boolean }[];
  /** What goes on the account leaf after the spread. */
  leaf: PageNote[]; more?: PlacedText }
const plans = new Map<string, PagePlan>();
const MARGIN = [PAGE_RECTS[0].x / 2, PAGE_RECTS[1].x + PAGE_RECTS[1].w + (940 - PAGE_RECTS[1].x - PAGE_RECTS[1].w) / 2];
const PENCIL = "#5d544a";

/** A label up a margin, in L book units of length: the whole text if it fits at the size, else its first sentence,
 *  else that sentence smaller (detail, read zoomed in). */
function upText(text: string, x: number, y: number, L: number, size: number): PlacedText {
  let b = setText(text, 1e4, size);
  if (b.w > L) { const first = text.match(/^.*?[.:。：](?=\s|$)/)?.[0] ?? text; b = setText(first, 1e4, size); if (b.w > L) b = setText(first, 1e4, Math.max(DETAIL_MIN, (size * L) / b.w)); }
  return { b, x, y, up: true };
}
/** The paragraph's candidates: VYSE's accounts of what is painted, the key panels first, then in reading order. */
function accounts(spread: number) {
  const seq = (id?: string) => SLOT_BY_ID.get(id ?? "")?.seq ?? 1e9;
  return PAGE_NOTES.filter((n) => n.spread === spread && n.where === "account" && (!n.when || isFilled(n.when)))
    .sort((a, b) => Number(NOTES[b.after ?? ""]?.tier === "key") - Number(NOTES[a.after ?? ""]?.tier === "key") || seq(a.after) - seq(b.after));
}

// i18n-all: VYSE's notebook, the stack mural (a pile of six layers of words, read from the bottom up): the short name he pins beside one layer. Keep [colour VERB] and {SIGN} tokens exactly; very short
const COURSE_NAMES: Record<number, string> = { 5: tk("by nature"), 4: tk("[red IS]"), 3: tk("{ECHO}"), 2: tk("[green IS NOT]"), 1: tk("[magenta GIVES], [cyan TAKES]"), 0: tk("[white MUST]") };
/** A course of the stack named on a slip (the plate and the margin say to read them upward): flat on its starry step
 *  at the left end when the step is wide enough, else turned up the narrow step, else (NATURE has no step) at the top
 *  of the course's empty right half. Readable at the book's own size. */
function courseSlip(spread: number, reg: number): PlacedText | null {
  const name = COURSE_NAMES[reg], rs = registersOn(spread).filter((r) => r.reg === reg), left = rs.find((r) => r.page === 0);
  if (!SPREADS[spread].up || !name || !left) return null;
  const text = t(name), inset = left.inset ?? 0, x0 = PAGE_RECTS[0].x + BORDER;
  if (inset >= 50) { const b = setText(text, inset - 6 - SLIP_PAD * 2, NOTE); return { b, x: x0 + (inset - b.w) / 2 - SLIP_PAD, y: left.rect.y + 3, slip: true }; }
  const b = setText(text, 1e4, NOTE), pad = 2;
  if (inset > 0 && b.h + pad * 1.2 <= inset && b.w + pad * 2 <= left.rect.h - 6) return { b, x: x0 + inset / 2, y: left.rect.y + 3 + b.w / 2 + pad, up: true, slip: true, pad };
  const half = rs.find((r) => r.page === 1 && !r.slots.length);
  return half ? { b, x: half.rect.x + 8, y: half.rect.y + 4, slip: true } : null;
}

/** Lay out a spread's own notes: its plate's title on a slip over the left frieze; the stage beside each numbered
 *  register up the outer margin; the stack's layers; the short notes on the page; and the one paragraph of VYSE's
 *  account kept on the spread, in the first free place it fits whole at the floor size (the rest go overleaf). */
export function placePage(spread: number): PagePlan {
  const sp = SPREADS[spread], regs = registersOn(spread);
  const key = `${spread}|${lang()}|${fontsReady}|${slotsOn(spread).map((s) => +isFilled(s.id)).join("")}`;
  const had = plans.get(key);
  if (had) return had;
  const plan: PagePlan = { texts: [], paras: [], leaf: [], names: [] };
  const P = PLATES[spread];
  if (P) { const b = setText(t(P.title), PAGE_RECTS[0].w - 60, PLATE, 700); plan.plate = { b, x: PAGE_RECTS[0].x + (PAGE_RECTS[0].w - b.w) / 2 - SLIP_PAD, y: PAGE_RECTS[0].y - 8, slip: true }; }
  // the stages, up the outer margin beside each numbered register that has something painted
  for (const r of regs) {
    if (r.mark === undefined || !r.slots.some((s) => isFilled(s.id))) continue;
    const text = sp.chapter === "grammar" ? LIGHT_STEPS[r.mark - 1] : STAGES[r.mark];
    if (text) plan.texts.push(upText(t(text), MARGIN[r.page], r.rect.y + (r.rect.h - r.ground) / 2, r.rect.h - 6, STAGE));
  }
  // the stack's courses, each named on its starry step (only once something in the course is painted)
  for (const r of regs) if (r.page === 0 && registersOn(spread).some((q) => q.reg === r.reg && q.slots.some((s) => isFilled(s.id)))) { const n = courseSlip(spread, r.reg); if (n) plan.names.push(n); }
  const named = (where: string): Region | null => {
    if (where === "foot-left") return footRegion(0);
    if (where === "foot-right") return footRegion(1);
    return null;
  };
  // the short notes on the spread itself
  for (const n of PAGE_NOTES) {
    if (n.spread !== spread || n.where === "account" || (n.when && !isFilled(n.when))) continue;
    const text = t(n.text);
    if (n.where === "margin-left" || n.where === "margin-right" || n.where === "echo") { const pg = n.where === "margin-left" ? 0 : 1, pr = PAGE_RECTS[pg]; plan.texts.push(upText(text, MARGIN[pg], pr.y + pr.h / 2, pr.h - 10, PAGE)); continue; }
    const r = Array.isArray(n.where) ? { x: n.where[0], y: n.where[1], w: n.where[2], h: 1e4 } : named(n.where);
    if (!r) continue;
    plan.texts.push({ b: setText(text, r.w, PAGE), x: r.x, y: r.y, slip: n.slip });
  }
  // VYSE's account, on the spread itself and readable without zooming: in the spread's empty register (the room the
  // layout leaves for it), on the stack in NATURE's empty right half, then on the paper under the walls, and last in
  // ECHO's half (whose cartouches come first). Each paragraph as large as fits, down to the notes' size; what fits
  // nowhere goes on the leaf overleaf.
  const more = setText(t(CONTINUED), 400, NOTE);
  const places: (Region & { foot?: number })[] = [];
  const inReg = (r: RegisterBox): Region => {
    // under a course name pinned in this half (NATURE's), if any
    const g = { x: r.rect.x + 8, y: r.rect.y + 5, w: r.rect.w - 16, h: r.rect.h - r.ground - 8 }, n = courseSlip(spread, r.reg);
    if (n && !n.up && n.x >= r.rect.x && n.x < r.rect.x + r.rect.w) { const d = n.y + n.b.h + SLIP_PAD * 1.2 + 3 - g.y; g.y += d; g.h -= d; }
    return g;
  };
  const empty = regs.filter((r) => !r.slots.length).sort((a, b) => b.reg - a.reg);
  if (!sp.up) empty.forEach((r) => places.push(inReg(r)));
  else if (empty[0]) places.push(inReg(empty[0]));
  // (the right foot keeps its last line for the pencilled "continued overleaf", clear of the turned-up corner)
  for (const pg of [0, 1]) if (!footTaken(spread, pg)) { const f = footRegion(pg); places.push({ ...f, h: pg ? f.h - more.h - 1 : f.h, foot: pg }); }
  if (sp.up && empty[1]) places.push(inReg(empty[1]));
  const cands = accounts(spread), left: PageNote[] = [];
  for (const n of cands) {
    let done = false;
    for (let z = ACCOUNT; z >= NOTE - 1e-6 && !done; z -= 0.5) for (const r of places) {
      const b = setText(t(n.text), r.w, z);
      if (b.h > r.h + 0.5) continue;
      plan.paras.push({ note: n, b, x: r.x, y: r.y, foot: r.foot, cut: false });
      r.y += b.h + z * 0.7; r.h -= b.h + z * 0.7; done = true; break;
    }
    if (!done) left.push(n);
  }
  // none fits whole: the first, as far as whole sentences go, and the rest overleaf
  if (!plan.paras.length && cands.length && places.length) {
    const r = places.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a)), all = t(cands[0].text).match(/[^.!?。！？]+[.!?。！？]+\s*/g) ?? [];
    let text = "";
    for (const s of all) { const next = (text + s).trim() + " …"; if (setText(next, r.w, NOTE).h > r.h + 0.5) break; text += s; }
    if (text) plan.paras.push({ note: cands[0], b: setText(text.trim() + " …", r.w, NOTE), x: r.x, y: r.y, foot: r.foot, cut: true });
  }
  plan.leaf = cands.filter((n) => left.includes(n) || plan.paras.some((p) => p.cut && p.note === n)).sort((a, b) => (SLOT_BY_ID.get(a.after ?? "")?.seq ?? 0) - (SLOT_BY_ID.get(b.after ?? "")?.seq ?? 0));
  if (plan.leaf.length) plan.more = { b: more, x: footRight(1) + 6 - more.w, y: FOOT_BOTTOM - more.h, ink: PENCIL };
  if (plans.size > 60) plans.clear();
  plans.set(key, plan);
  return plan;
}
// i18n: VYSE's notebook murals: pencilled at the foot of a spread when more of his account is written on the next leaf
const CONTINUED = tk("continued overleaf →");

/** A spread's own notes, at u pixels per book unit with the book's corner at (x0, y0). The plate's title is the
 *  spread's name and always shows; the rest are VYSE's notes and follow the switch. */
export function drawPageNotes(c: C, spread: number, u: number, x0: number, y0: number) {
  const plan = placePage(spread);
  const draw = (p: PlacedText, seed: string) => {
    if (!legible(p.b.size, u)) return;
    c.save();
    if (p.up) {
      c.translate(x0 + p.x * u, y0 + p.y * u); c.rotate(-Math.PI / 2);
      const k = p.pad ?? SLIP_PAD;
      if (p.slip) slip(c, -(p.b.w / 2 + k) * u, -(p.b.h / 2 + k * 0.6) * u, (p.b.w + k * 2) * u, (p.b.h + k * 1.2) * u, u, seed);
      drawBlock(c, p.b, (-p.b.w / 2) * u, (-p.b.h / 2) * u, u, { halo: !p.slip });
    }
    else if (p.slip) { slip(c, x0 + p.x * u, y0 + p.y * u, (p.b.w + SLIP_PAD * 2) * u, (p.b.h + SLIP_PAD * 1.2) * u, u, seed); drawBlock(c, p.b, x0 + (p.x + SLIP_PAD) * u, y0 + (p.y + SLIP_PAD * 0.6) * u, u, { halo: false }); }
    else drawBlock(c, p.b, x0 + p.x * u, y0 + p.y * u, u, { ink: p.ink, halo: !p.ink });
    c.restore();
  };
  if (plan.plate) draw(plan.plate, `plate${spread}`);
  plan.names.forEach((p, i) => draw(p, `course${spread}.${i}`));
  if (!notesOn()) return;
  plan.texts.forEach((p, i) => draw(p, `${spread}.${i}`));
  for (const p of plan.paras) drawBlock(c, p.b, x0 + p.x * u, y0 + p.y * u, u);
  if (plan.more) draw(plan.more, "more");
}

/** The panels of a spread whose notes show now (painted, and the notes on). */
export const notedOn = (spread: number) => (notesOn() ? slotsOn(spread).filter((s) => NOTES[s.id] && isFilled(s.id)).map((s) => s.id) : []);
/** What the still picture of the notes depends on beyond what is painted. */
export const notesKey = () => `${+notesOn()}|${lang()}|${+fontsReady}|${base.toFixed(4)}`;

// ------------------------------------------------------------------------------------------------- the account leaf
/** The leaf after a spread: VYSE's account of it in a large hand, in two columns (the two pages), each paragraph headed
 *  by its panel's title. Set at ACCOUNT size, smaller only as far as NOTE if it must; what still will not fit is
 *  reported (fitReport). */
interface AccountPlan { head: Block; sub?: Block; paras: { key: string; title?: Block; b: Block; x: number; y: number; ty: number }[]; size: number; overflow: boolean }
const accountPlans = new Map<string, AccountPlan>();
const COL = [{ x: PAGE_RECTS[0].x + 12, w: PAGE_RECTS[0].w - 24 }, { x: PAGE_RECTS[1].x + 12, w: PAGE_RECTS[1].w - 24 }], COL_TOP = 66, COL_BOTTOM = 596;
export const hasAccount = (spread: number) => PAGE_NOTES.some((n) => n.spread === spread && n.where === "account");
export function placeAccount(spread: number): AccountPlan {
  const leaf = placePage(spread).leaf, key = `${spread}|${lang()}|${fontsReady}|${leaf.map((n) => n.after).join(",")}`;
  const had = accountPlans.get(key);
  if (had) return had;
  const P = PLATES[spread];
  const head = setText(t(P?.title ?? ""), COL[0].w, PLATE, 700), sub = P?.sub ? setText(t(P.sub), COL[0].w, NOTE) : undefined;
  const top0 = COL_TOP + head.h + (sub ? sub.h + 4 : 0) + 10;
  let plan: AccountPlan | null = null;
  for (let size = ACCOUNT; size >= NOTE - 1e-6; size -= 0.5) {
    const paras: AccountPlan["paras"] = [];
    let col = 0, y = top0, ok = true;
    for (const n of leaf) {
      const tt = n.after && NOTES[n.after]?.title;
      const set = (k: number) => ({ title: tt ? setText(t(tt), COL[k].w, Math.max(TITLE, size), 700) : undefined, b: setText(t(n.text), COL[k].w, size) });
      let s = set(col);
      if (y + (s.title?.h ?? 0) + s.b.h > COL_BOTTOM && col === 0) { col = 1; y = COL_TOP; s = set(1); }
      if (y + (s.title?.h ?? 0) + s.b.h > COL_BOTTOM) ok = false;
      paras.push({ key: `account:${spread}:${n.after}`, title: s.title, b: s.b, x: COL[col].x, ty: y, y: y + (s.title ? s.title.h + 1 : 0) });
      y += (s.title ? s.title.h + 1 : 0) + s.b.h + size * 0.9;
    }
    plan = { head, sub, paras, size, overflow: !ok };
    if (ok) break;
  }
  if (accountPlans.size > 40) accountPlans.clear();
  accountPlans.set(key, plan!);
  return plan!;
}
/** The account being written now: its spread, when the pen began, and the paragraphs it is writing. */
let accountPen: { spread: number; start: number; keys: string[] } | null = null;
/** Does a spread have account paragraphs not yet read? (Their leaf is written on when it is opened.) */
export const accountFresh = (spread: number) => placePage(spread).leaf.some((n) => !save.orderShown.includes(`account:${spread}:${n.after}`));
// i18n: VYSE's notebook: an account leaf after a mural spread when nothing on it has been painted yet
const ACCOUNT_EMPTY = tk("Nothing more to write here, yet.");

/** The account leaf after a spread. still: show it all at once (show-all, testing), without writing anything as read. */
export function drawAccount(c: C, u: number, x0: number, y0: number, spread: number, now: number, still: boolean) {
  const plan = placeAccount(spread), X = (bx: number) => x0 + bx * u, Y = (by: number) => y0 + by * u;
  drawBlock(c, plan.head, X(COL[0].x), Y(COL_TOP), u, { halo: false });
  if (plan.sub) drawBlock(c, plan.sub, X(COL[0].x), Y(COL_TOP + plan.head.h + 4), u, { halo: false, ink: PENCIL });
  if (!plan.paras.length) { drawBlock(c, setText(t(ACCOUNT_EMPTY), COL[0].w, ACCOUNT), X(COL[0].x), Y(COL_TOP + plan.head.h + 40), u, { halo: false, ink: PENCIL }); return; }
  // paragraphs not yet read are written on now, one after another
  const fresh = still ? [] : plan.paras.filter((p) => !save.orderShown.includes(p.key)).map((p) => p.key);
  if (fresh.length && (!accountPen || accountPen.spread !== spread)) { accountPen = { spread, start: now, keys: fresh }; audio.sfx("inscribe"); }
  const pen = accountPen?.spread === spread ? accountPen : null, pace = CPS * 1.5;
  let at = pen ? pen.start : 0;
  for (const p of plan.paras) {
    const writing = !!pen && pen.keys.includes(p.key), tch = p.title ? charsOf(p.title) : 0;
    const rev = writing ? (now - at) * pace : Infinity;
    if (rev <= 0) break;
    if (p.title) drawBlock(c, p.title, X(p.x), Y(p.ty), u, { halo: false, reveal: rev });
    drawBlock(c, p.b, X(p.x), Y(p.y), u, { halo: false, reveal: rev - tch });
    if (writing) at += (tch + charsOf(p.b)) / pace;
  }
  if (pen && now > at) { for (const k of pen.keys) if (!save.orderShown.includes(k)) save.orderShown.push(k); accountPen = null; }
}

// ------------------------------------------------------------------------------------------------- the key page
// i18n-all: VYSE's notebook, his key to the mural plates (the page before them): how to read the paintings. Keep {…} and [colour VERB] tokens exactly
const KEY_HEAD = tk("How to read the plates");
const KEY_SUB = tk("The priests paint every rule as it happens in a room. These are their conventions, as far as I have them.");
const KEY_LINES: [string, string][] = [
  ["ghost", tk("A pale ghost of a thing: where it stood before the step.")],
  ["then", tk("An arrow between two pictures: then. Read from left to right.")],
  ["oval", tk("An oval over a thing shows what it is at that moment; the sign inside is the game's own sign. Its rim says who made it so:")],
  // the rims, each beside a small oval in its colour
  ["oval:red", tk("red: red light;")],
  ["oval:green", tk("green, hacked rough: green light took it (the green crystal's foot shows what);")],
  ["oval:magenta", tk("magenta or cyan: given or taken through a crystal;")],
  ["oval:gold", tk("gold: white MUST put it back;")],
  ["oval:grey", tk("grey and faint: gone.")],
  ["earth", tk("A brown rim: always so in this room, by nature or by carving.")],
  ["I", tk("The oval on a figure's chest is {I}: the one who moves when you press a key.")],
  ["stela", tk("A stela with a red dot: its strokes count the stage, one to seven.")],
  ["star", tk("A stela with a star: its strokes count the steps. Suns count steps too.")],
  ["croc", tk("A crocodile in the water: this water {DEVOURS}.")],
  ["crystal", tk("A crystal speaks from its point and stands on its foot. Its colour is the verb.")],
];
const KEY_STAGES = tk("Every step, in seven stages");
const KEY_ORDER = tk("Each plate is numbered with its stage in strokes, as the priests count.");

/** The key to the plates: the painters' conventions on the left, the seven stages of a step on the right. */
export function drawKey(c: C, u: number, x0: number, y0: number, _all = false) {
  const X = (bx: number) => x0 + bx * u, Y = (by: number) => y0 + by * u, L = COL[0], R = COL[1];
  let y = COL_TOP;
  const write = (text: string, x: number, w: number, size: number, weight = 600, ink?: string) => { const b = setText(text, w, size, weight); drawBlock(c, b, X(x), Y(y), u, { halo: false, ink }); y += b.h; };
  write(t(KEY_HEAD), L.x, L.w, PLATE, 700); y += 2;
  write(t(KEY_SUB), L.x, L.w, NOTE, 600, PENCIL); y += 8;
  for (const [icon, text] of KEY_LINES) {
    // a rim's colour is a short row under the oval's line, its own small oval beside it
    const sub = icon.startsWith("oval:"), ix = sub ? 52 : 18, tx = sub ? 66 : 42, rh = sub ? 15 : 22;
    const top = y, b = setText(t(text), L.w - tx, NOTE);
    keyIcon(c, icon, X(L.x + ix), Y(top + Math.max(b.h, rh) / 2), u);
    drawBlock(c, b, X(L.x + tx), Y(top + Math.max(0, (rh - b.h) / 2)), u, { halo: false });
    y = top + Math.max(b.h, rh) + (sub ? 1 : 5);
    // the crystal's line: the seven colours, each with its verb
    if (icon === "crystal") {
      let x = L.x + 42;
      for (const [verb, col] of Object.entries(VERB_COLOUR)) {
        const vb = setText(`[${col} ${verb}]`, 300, NOTE);
        if (x + 13 + vb.w > L.x + L.w) { x = L.x + 42; y += 17; }
        c.fillStyle = (PAINT as Record<string, string>)[col] ?? VERB_INK[verb]; c.strokeStyle = "rgba(40,25,10,0.6)"; c.lineWidth = Math.max(1, u * 0.6);
        c.beginPath(); c.roundRect(X(x), Y(y + 2), 9 * u, 11 * u, 2 * u); c.fill(); c.stroke();
        drawBlock(c, vb, X(x + 12), Y(y), u, { halo: false });
        x += 13 + vb.w + 10;
      }
      y += 20;
    }
  }
  // the seven stages, each on its stela of strokes
  y = COL_TOP;
  write(t(KEY_STAGES), R.x, R.w, PLATE, 700); y += 2;
  write(t(KEY_ORDER), R.x, R.w, NOTE, 600, PENCIL); y += 10;
  const room = (COL_BOTTOM - y) / 7;
  for (let s = 1; s <= 7; s++) {
    const top = y + (s - 1) * room, b = setText(t(STAGES[s]), R.w - 64, NOTE);
    keyStela(c, s, X(R.x + 4), Y(top + 2), 44 * u, (room - 6) * u, u);
    drawBlock(c, b, X(R.x + 60), Y(top + (room - 4 - b.h) / 2), u, { halo: false });
  }
}
/** A stage's stela: a small slab with its count in red strokes, as on the murals' register heads. */
function keyStela(c: C, n: number, x: number, y: number, w: number, h: number, u: number) {
  c.save();
  c.fillStyle = "#d9c391"; c.strokeStyle = PAINT.black; c.lineWidth = Math.max(1, u * 0.9);
  c.beginPath(); c.rect(x, y, w, h); c.fill(); c.stroke();
  c.strokeStyle = PAINT.red; c.lineWidth = u * 2.4; c.lineCap = "round";
  const rows = Math.ceil(n / 4), sh = Math.min((h - u * 6) / rows - u * 3, u * 12), gx = w / 5;
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / 4), inRow = Math.min(4, n - r * 4), cx = x + w / 2 + ((i % 4) - (inRow - 1) / 2) * gx * 0.9;
    const cy = y + h / 2 + (r - (rows - 1) / 2) * (sh + u * 3);
    c.beginPath(); c.moveTo(cx, cy - sh / 2); c.lineTo(cx, cy + sh / 2); c.stroke();
  }
  c.restore();
}
/** The small picture beside each convention, centred on (x, y), about 30 book units across. */
function keyIcon(c: C, kind: string, x: number, y: number, u: number) {
  const ring = (col: string, a = 1, dash = false, lw = 2, rx = 9, ry = 11) => { c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = u * lw; if (dash) c.setLineDash([u * 2, u * 2]); c.beginPath(); c.ellipse(x, y, u * rx, u * ry, 0, 0, 6.283); c.stroke(); c.restore(); };
  c.save(); c.lineCap = "round"; c.lineJoin = "round";
  switch (kind) {
    case "ghost": fig(c, x + u * 5, y, u, PAINT.black, 1); fig(c, x - u * 6, y, u, PAINT.black, 0.28); break;
    case "then": c.fillStyle = PAINT.red; c.strokeStyle = PAINT.black; c.lineWidth = u; c.beginPath(); c.moveTo(x + u * 8, y); c.lineTo(x - u * 6, y - u * 7); c.lineTo(x - u * 2.5, y); c.lineTo(x - u * 6, y + u * 7); c.closePath(); c.fill(); c.stroke(); break;
    case "stela": case "star": {
      // a round-topped tablet with its mark at the head and three strokes under it, as on the register heads
      c.fillStyle = "#efe4c8"; c.strokeStyle = PAINT.black; c.lineWidth = u * 0.9;
      c.beginPath(); c.moveTo(x - u * 6, y + u * 11); c.lineTo(x - u * 6, y - u * 5); c.arc(x, y - u * 5, u * 6, Math.PI, 0); c.lineTo(x + u * 6, y + u * 11); c.closePath(); c.fill(); c.stroke();
      if (kind === "stela") { c.fillStyle = PAINT.red; c.beginPath(); c.arc(x, y - u * 6, u * 2, 0, 6.283); c.fill(); }
      else { c.fillStyle = PAINT.blue; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? u * 1.1 : u * 2.6, a = -Math.PI / 2 + (i * Math.PI) / 5; c.lineTo(x + Math.cos(a) * r, y - u * 6 + Math.sin(a) * r); } c.fill(); }
      c.strokeStyle = PAINT.black; c.lineWidth = u * 1.3;
      for (const dx of [-2.6, 0, 2.6]) { c.beginPath(); c.moveTo(x + dx * u, y - u * 1); c.lineTo(x + dx * u, y + u * 8); c.stroke(); }
      break;
    }
    case "suns": for (let i = 0; i < 3; i++) { c.fillStyle = PAINT.red; c.beginPath(); c.arc(x - u * 10 + i * u * 10, y, u * 3.6, 0, 6.283); c.fill(); } break;
    case "oval": ring(PAINT.red); drawSign(c, "PUSH", x, y, u * 12, PAINT.black); break;
    case "oval:red": case "oval:green": case "oval:magenta": case "oval:gold": case "oval:grey": {
      const k = kind.slice(5), col = { red: PAINT.red, green: PAINT.green, magenta: "#b12f95", gold: PAINT.gold, grey: "#8a8278" }[k]!;
      c.save(); c.globalAlpha = k === "grey" ? 0.55 : 1; c.fillStyle = "#f4ecd8"; c.strokeStyle = col; c.lineWidth = u * (k === "gold" ? 1.1 : 1.6);
      c.beginPath(); c.ellipse(x, y, u * 5, u * 6.2, 0, 0, 6.283); c.fill(); c.stroke();
      if (k === "gold") { c.beginPath(); c.ellipse(x, y, u * 6.8, u * 8, 0, 0, 6.283); c.stroke(); }
      // hacked rough: a few chisel nicks across the green rim
      if (k === "green") { c.lineWidth = u; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - u * 3 + i * u * 3, y - u * 3); c.lineTo(x - u * 1.5 + i * u * 3, y + u * 3); c.stroke(); } }
      // magenta or cyan: half of each
      if (k === "magenta") { c.strokeStyle = "#127f8c"; c.beginPath(); c.ellipse(x, y, u * 5, u * 6.2, 0, -Math.PI / 2, Math.PI / 2); c.stroke(); }
      c.restore(); break;
    }
    case "lost":
      ring(PAINT.black, 0.3, true, 1.4); c.strokeStyle = PAINT.green; c.lineWidth = u * 1.2;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - u * 4 + i * u * 3, y - u * 4); c.lineTo(x - u * 2 + i * u * 3, y + u * 4); c.stroke(); }
      break;
    case "earth": ring("#7a4a22", 1, false, 3); drawSign(c, "STOP", x, y, u * 12, PAINT.black); break;
    case "I": fig(c, x, y + u * 2, u * 1.25, PAINT.black, 0.55); c.fillStyle = "#f4ecd8"; c.beginPath(); c.ellipse(x, y + u, u * 4.5, u * 5.5, 0, 0, 6.283); c.fill(); c.strokeStyle = PAINT.red; c.lineWidth = u * 1.3; c.stroke(); drawSign(c, "I", x, y + u, u * 6, PAINT.black); break;
    case "gilt": ring(PAINT.gold, 1, false, 1.6); ring(PAINT.gold, 1, false, 1.6, 12, 14); break;
    case "croc":
      c.strokeStyle = PAINT.blue; c.lineWidth = u * 1.4;
      for (const dy of [5, 9]) { c.beginPath(); for (let i = 0; i <= 12; i++) { const px = x - u * 13 + i * u * 2.2, py = y + u * dy + Math.sin(i) * u; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); }
      c.fillStyle = PAINT.green; c.beginPath(); c.moveTo(x - u * 13, y + u * 2); c.quadraticCurveTo(x, y - u * 6, x + u * 13, y); c.lineTo(x + u * 4, y + u * 3); c.quadraticCurveTo(x - u * 4, y + u * 4, x - u * 13, y + u * 2); c.fill();
      break;
    case "crystal":
      c.fillStyle = PAINT.red; c.strokeStyle = PAINT.black; c.lineWidth = u;
      c.beginPath(); c.moveTo(x, y - u * 12); c.lineTo(x + u * 5, y - u * 2); c.lineTo(x + u * 3, y + u * 9); c.lineTo(x - u * 3, y + u * 9); c.lineTo(x - u * 5, y - u * 2); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = PAINT.gold; c.fillRect(x - u * 6, y + u * 9, u * 12, u * 3);
      break;
    case "jot": c.strokeStyle = PAINT.red; c.lineWidth = u; c.fillStyle = "#e6d6b0"; for (let i = 0; i < 3; i++) { c.beginPath(); c.rect(x - u * 13 + i * u * 9, y - u * 5, u * 8, u * 10); c.fill(); c.stroke(); } break;
  }
  c.restore();
}
/** A standing figure in profile, as the murals draw a man: a head, a body, a stride. */
function fig(c: C, x: number, y: number, u: number, col: string, a: number) {
  c.save(); c.globalAlpha = a; c.fillStyle = col; c.strokeStyle = col; c.lineWidth = u * 1.8;
  c.beginPath(); c.arc(x, y - u * 9, u * 2.6, 0, 6.283); c.fill();
  c.beginPath(); c.moveTo(x, y - u * 6); c.lineTo(x, y + u * 3); c.lineTo(x - u * 3, y + u * 11); c.moveTo(x, y + u * 3); c.lineTo(x + u * 3.5, y + u * 11); c.moveTo(x - u * 4, y - u * 3); c.lineTo(x + u * 4, y - u * 1); c.stroke();
  c.restore();
}

// ------------------------------------------------------------------------------------------------- fit report
/** What did not fit at the floor size, for tools/journal-notes-fit.mjs: panels whose notes are set as detail or
 *  overflow, each spread's paragraph (which, where, or cut), and account leaves that overflow. */
export function fitReport() {
  const panels = [...SLOT_BY_ID.keys()].map((id) => { const p = placePanel(id); return p && { id, spread: SLOT_BY_ID.get(id)!.spread, detail: p.detail, dropped: p.dropped ?? 0, smallest: +Math.min(99, ...[p.title, ...p.notes].filter((n) => n).map((n) => n!.b.size)).toFixed(1) }; })
    .filter((p): p is NonNullable<typeof p> => !!p && (p.detail || p.dropped > 0));
  const spreads = SPREADS.map((_, i) => { const p = placePage(i), a = placeAccount(i); return { spread: i, on: p.paras.map((q) => `${q.note.after}${q.cut ? " (cut)" : ""} at ${q.b.size}${q.foot !== undefined ? ` foot ${q.foot}` : ""}`), leaf: p.leaf.length, leafSize: a.size, leafOverflow: a.overflow }; });
  return { panels, spreads };
}
// for tools/journal-notes-fit.mjs, in the dev server only
if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV && typeof window !== "undefined") (window as unknown as { __journalFit: typeof fitReport }).__journalFit = fitReport;

// ------------------------------------------------------------------------------------------------- the front page
/** The truths' hand: larger than the notes, readable at a glance with no zoom. */
const FRONT_SIZE = 17;
const pics = new Map<string, HTMLCanvasElement>();
/** A truth's picture, w x h pixels: a small copy of the panel it names (painted by its own painter), cached. */
function panelPic(id: string, w: number, h: number): HTMLCanvasElement | null {
  const P = PANELS[id];
  if (!P) return null;
  const key = `${id}|${Math.round(w)}x${Math.round(h)}`;
  let cv = pics.get(key);
  if (!cv) {
    let c: C;
    [cv, c] = makeCanvas(w, h);
    c.fillStyle = PAINT.plaster; c.fillRect(0, 0, w, h);
    try { P.paint(c, { x: 0, y: 0, w, h, s: h / (SLOT_BY_ID.get(id)?.rect.h ?? h) }, 0); } catch { /* a painter that fails leaves the plaster */ }
    if (pics.size > 40) pics.clear();
    pics.set(key, cv);
  }
  return cv;
}
/** "How the world works": the notebook's first journal page. A few short truths in a large hand, each beside a small
 *  picture, half on each page. Pictures are copies of the panels that show the truth at work (or a Key page icon). */
export function drawFront(c: C, u: number, x0: number, y0: number) {
  const X = (bx: number) => x0 + bx * u, Y = (by: number) => y0 + by * u, PW = 150;
  const head = setText(t(FRONT_TITLE), COL[0].w, 22, 700);
  drawBlock(c, head, X(COL[0].x), Y(COL_TOP), u, { halo: false });
  const half = Math.ceil(FRONT.length / 2), cols = [FRONT.slice(0, half), FRONT.slice(half)];
  const tops = [COL_TOP + head.h + 12, COL_TOP + 4];
  // the pictures give way first: each row gets its share of the page, and the truths keep their large hand unless a
  // truth is taller than its share
  const share = (k: number) => (COL_BOTTOM - tops[k]) / Math.max(1, cols[k].length);
  let z = FRONT_SIZE;
  const fits = (k: number) => cols[k].every((f) => setText(t(f.text), COL[k].w - PW - 14, z).h <= share(k) - 10);
  while (z > NOTE && !(fits(0) && fits(1))) z -= 0.5;
  cols.forEach((rows, k) => {
    const rh = share(k), ph = Math.min(104, rh - 14);
    rows.forEach((f, i) => {
      const y = tops[k] + i * rh, b = setText(t(f.text), COL[k].w - PW - 14, z);
      // the picture, in a thin frame like a plate pasted in
      const slot = SLOT_BY_ID.get(f.pic)?.rect, aspect = slot ? slot.w / slot.h : PW / ph;
      const pw = Math.min(PW, ph * aspect), h = pw / aspect, px = COL[k].x + (PW - pw) / 2, py = y + (rh - h) / 2;
      const pic = panelPic(f.pic, pw * u, h * u);
      if (pic) { c.drawImage(pic, X(px), Y(py), pw * u, h * u); c.strokeStyle = "rgba(60,38,14,0.55)"; c.lineWidth = Math.max(1, u * 0.8); c.strokeRect(X(px), Y(py), pw * u, h * u); }
      else keyIcon(c, f.pic, X(COL[k].x + PW / 2), Y(y + rh / 2), u * 2);
      drawBlock(c, b, X(COL[k].x + PW + 14), Y(y + (rh - b.h) / 2), u, { halo: false });
    });
  });
}
