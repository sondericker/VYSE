// The notebook's Rules pages: VYSE's notes on the colours of light and the order they are read in, one sentence for
// each verb, a few clashes and how they come out, and the things he saw happen. Every row fills in once a room that
// shows it is finished (the rooms come from the harvest, src/ui/rules-data.ts); until then it is not there at all, so
// nothing is given away and what is there can be set large.
import { type Ent, has } from "../core/sim";
import { Color, Kind, Q, VERB } from "../core/words";
import { drawEnt } from "../render/sprites";
import { hexPath } from "../render/pieces";
import { BEAM_RGB, FONT_DISPLAY, FONT_TEXT, rgba } from "../render/theme";
import { verbBar } from "../render/room";
import { save } from "../save";
import { ALL_LEVELS } from "../levels";
import { C, wrapLines } from "./common";
import { t, tk, upper, lang } from "../i18n";
import { BECOMES_NOTE, CLASHES, COLOURS, EFFECTS, HOW_A_BEAM_READS, ORDER_HEAD, RuleRow, SENTENCES, STACK, STEP } from "./rules-data";
import { devNotebook, isDevBuild } from "../devmode";

const INK = "#33210d", inkA = (a: number) => `rgba(60,38,14,${a})`;
/** The verbs' colours, deepened to read as ink on paper. */
const VERB_INK: Partial<Record<Color, string>> = {
  red: "#b3352a", green: "#2c7a38", blue: "#2c5cad", magenta: "#a0318a", yellow: "#9a7600", cyan: "#14808e", white: "#7d725e",
};
/** The two pages of a spread, in book units (the book is 940 by 610). */
const PAGE = [{ x: 44, w: 392 }, { x: 504, w: 392 }];
const TOP = 74, BOTTOM = 566;
const NOTE = 15, LINE = 18.5;
/** The space over a heading that is not the first on its page. */
const HEAD_GAP = 14;

// i18n-all: VYSE's notebook, the Rules pages: headings, in capitals
const HEAD = {
  colours: tk("What a crystal's light says"),
  order: tk("Which word wins"),
  step: tk("A step, in order"),
  sentences: tk("One sentence for each verb"),
  clashes: tk("When sentences clash"),
  effects: tk("What I have seen happen"),
  word: tk("The word, or the thing itself"),
};

/** A word names every one of its kind, a thing in the beam only itself, and tablets need no word at all: three rows set
 *  side by side, the last two taken from what he saw happen, and his remark on them in pen. */
// i18n-all: VYSE's notebook: the word ROCK in a beam (all rocks) set against a rock standing in the beam (that one). ROCK and PUSH stay in capitals
const WORD_NOTE = tk("The word ROCK in the light means every rock in the room. Say PUSH of it and I may push them all."), WORD_PEN = tk("The word speaks for all its kind. The thing speaks only for itself.");
const fxRow = (id: string, icons: string[]): RuleRow => ({ ...EFFECTS.flat().find((r) => r.id === id)!, icons });
const WORD_OR_THING: RuleRow[] = [
  { id: "e:word", icons: ["T:ROCK", "C:red", "T:PUSH"], note: WORD_NOTE, rooms: SENTENCES[0][0].rooms },
  fxRow("e:1", ["rock", "C:red", "T:PUSH"]),
  fxRow("e:5", ["T:ROCK", "pinned:ROCK"]),
];
const inWord = (slot: RuleRow[]) => WORD_OR_THING.some((r) => r.id === slot[0].id);
/** Has he seen a thing named by standing in the beam; has he pushed a tablet? (the Items pages remark on it) */
export const knowsThing = () => seen(WORD_OR_THING[1]);
export const knowsTablet = () => seen(WORD_OR_THING[2]);

/** A lamp's coloured light is not a sentence: his remark on it in pen, with the picture of how it comes to be one. */
// i18n: VYSE's notebook, a handwritten remark. A lamp's coloured beam means nothing by itself; a clear crystal it falls on then speaks in that colour (red IS, blue BECOMES...)
export const LAMP_PEN = tk("A lamp has colour but no words. It says nothing until a clear crystal takes the colour up.");
const CLEAR = COLOURS.filter((r) => r.id === "beam.clear");

/** ?rules=all shows every row filled in: for screenshots and checks. */
const showAll = () => devNotebook() || (typeof location !== "undefined" && isDevBuild() && new URLSearchParams(location.search).get("rules") === "all");
const seen = (r: RuleRow) => showAll() || r.rooms.length === 0 || r.rooms.some((id) => id in save.solved);
/** The row a slot shows: the first of its candidates the player has seen, if any. */
const chosen = (slot: RuleRow[]) => slot.find(seen);

/** The words and pieces of every finished room, as its author wrote them down: what the lines about a step are met by. */
function finished(): string {
  const key = Object.keys(save.solved).length + "/" + (save.slot ?? 0);
  if (told.key !== key) told = { key, text: ALL_LEVELS.filter((d) => d.id in save.solved).flatMap((d) => [...(d.carved ?? []), ...Object.values(d.legend ?? {})]).join("\n") };
  return told.text;
}
let told = { key: "", text: "" };
const steps = () => STEP.filter((s) => !s.met || showAll() || new RegExp(s.met).test(finished()));
/** The pile, once there is something on it to disagree with IS: before that nothing can clash. */
const pile = () => { const on = STACK.filter(seen); return on.length > 2 ? on : []; };
/** The note, without what it says in brackets of PULSES while that is still to come. */
const noteOf = (r: RuleRow) => { const s = t(r.note); return showAll() || !/PULSES/.test(r.note) || COLOURS.some((q) => q.color === "yellow" && seen(q)) ? s : s.replace(/\s*[(（][^)）]*[)）]/, ""); };

type Block =
  | { k: "head"; text: string }
  | { k: "para"; text: string }
  | { k: "row"; slot: RuleRow[]; style: "colour" | "sentence" | "clash" | "effect" }
  | { k: "pen"; text: string; after: RuleRow[]; lamp?: boolean }
  | { k: "stack" }
  | { k: "step" };
const SECTIONS: Block[][] = [
  [{ k: "head", text: HEAD.colours }, { k: "para", text: HOW_A_BEAM_READS }, ...COLOURS.map((r) => ({ k: "row", slot: [r], style: "colour" }) as Block), { k: "pen", text: LAMP_PEN, after: CLEAR, lamp: true }],
  [{ k: "head", text: HEAD.word }, ...WORD_OR_THING.map((r) => ({ k: "row", slot: [r], style: "sentence" }) as Block), { k: "pen", text: WORD_PEN, after: WORD_OR_THING }],
  [{ k: "head", text: HEAD.order }, { k: "para", text: ORDER_HEAD }, { k: "stack" }, { k: "row", slot: [BECOMES_NOTE], style: "colour" }, { k: "head", text: HEAD.step }, { k: "step" }],
  [{ k: "head", text: HEAD.sentences }, ...SENTENCES.map((slot) => ({ k: "row", slot, style: "sentence" }) as Block)],
  [{ k: "head", text: HEAD.clashes }, ...CLASHES.map((slot) => ({ k: "row", slot, style: "clash" }) as Block)],
  [{ k: "head", text: HEAD.effects }, ...EFFECTS.filter((slot) => !inWord(slot)).map((slot) => ({ k: "row", slot, style: "effect" }) as Block)],
];

// ---------------------------------------------------------------- measuring (in book units, at u = 1)
const font = (c: C, u: number, size: number, italic = true, weight = 500, face = FONT_TEXT) => { c.font = `${italic ? "italic " : ""}${weight} ${u * size}px ${face}`; };
/** Lines of a note, the first shortened by a lead (a coloured verb, say) set before it. */
function noteLines(c: C, u: number, text: string, w: number, lead = 0): string[] {
  font(c, u, NOTE);
  // at spaces, or between any two characters of Chinese and Japanese (src/ui/common.ts)
  return wrapLines(c, text, w, w - lead);
}
const ICON = 30, SEP = 13;
/** The column a row's pictures take (the same for every row of a style, so the notes line up). */
const COL: Record<string, number> = { colour: 46, sentence: 112, effect: 132, clash: 0 };
/** (a line of colour style with neither picture nor name is a remark on what stands above it, and lines up with that) */
const colOf = (r: RuleRow, style: string) => (style === "colour" && !r.icons.length && !r.color && !r.title ? 12 : COL[style]);
function verbLead(r: RuleRow) { return r.color ? upper(t(VERB[r.color])) : r.title ? t(r.title) : ""; }

function rowHeight(c: C, u: number, r: RuleRow, style: string): number {
  if (style === "clash") return (ICON + 8 + noteLines(c, u, t(r.note), PAGE[0].w).length * LINE + 8) * u;
  const w = PAGE[0].w - colOf(r, style) - 8;
  if (style === "colour") {
    font(c, u, 12, false, 700, FONT_DISPLAY);
    const lead = r.color || r.title ? c.measureText(verbLead(r)).width + u * 7 : 0;
    return (Math.max(ICON, noteLines(c, u, t(r.note), w * u, lead).length * LINE) + 8) * u;
  }
  const say = style === "sentence" && r.say ? LINE : 0;
  // effects sit a little closer, so their pages have room for the heading carried over
  return (Math.max(ICON + 4, say + noteLines(c, u, t(r.note), w * u).length * LINE) + (style === "effect" ? 4 : 10)) * u;
}
function stackHeight(c: C, u: number) { return pile().reduce((a, r) => a + rowStackH(c, u, r), 0) + 4 * u; }
function rowStackH(c: C, u: number, r: RuleRow) {
  font(c, u, 12, false, 700, FONT_DISPLAY);
  const lead = c.measureText(t(r.title ?? "")).width + u * 7;
  return (noteLines(c, u, noteOf(r), (PAGE[0].w - 22) * u, lead).length * LINE + 9) * u;
}
function stepHeight(c: C, u: number) {
  return steps().reduce((a, s) => a + noteLines(c, u, t(s.say), (PAGE[0].w - 22) * u).length * LINE * u + 3 * u, 0);
}
function blockHeight(c: C, u: number, b: Block): number {
  if (b.k === "head") return 30 * u;
  if (b.k === "para") return (noteLines(c, u, t(b.text), PAGE[0].w * u).length * LINE + 8) * u;
  if (b.k === "pen") return (penLines(c, u, t(b.text), (PAGE[0].w - PEN_IN * 2) * u).length * PEN_LINE + 12 + (b.lamp ? LAMP_H + 6 : 0)) * u;
  if (b.k === "stack") return stackHeight(c, u);
  if (b.k === "step") return stepHeight(c, u);
  return rowHeight(c, u, chosen(b.slot)!, b.style);
}

/** The blocks of a section that have something to show; none, if only headings would be left. */
function open(sec: Block[]): Block[] {
  const lit = (b: Block) => b.k === "row" ? !!chosen(b.slot) : b.k === "stack" ? pile().length > 0 : b.k === "pen" ? b.after.every(seen) : b.k === "step";
  const out: Block[] = [];
  let lead: Block[] = [];
  for (const b of sec) {
    if (b.k === "head") lead = [b];
    else if (b.k === "para") lead.push(b);
    else if (lit(b)) { out.push(...lead, b); lead = []; }
  }
  return out;
}

/** A remark added in pen, a little askew, under what it speaks of. */
const PEN = "#7a2c1c", PEN_SIZE = 18, PEN_LINE = 20, PEN_IN = 24;
export function penLines(c: C, u: number, text: string, w: number) { font(c, u, PEN_SIZE); return wrapLines(c, text, w); }
export function drawPen(c: C, u: number, lines: string[], x: number, y: number, align: CanvasTextAlign = "left") {
  c.save(); c.translate(x, y); c.rotate(-0.018); font(c, u, PEN_SIZE); c.fillStyle = PEN; c.textAlign = align; c.textBaseline = "alphabetic";
  let w = 0; lines.forEach((l, i) => { c.fillText(l, 0, (i + 1) * PEN_LINE * u - 4 * u); w = Math.max(w, i === lines.length - 1 ? c.measureText(l).width : 0); });
  // the last line underscored, in two strokes of the nib
  const l = align === "center" ? -w / 2 : 0, b = lines.length * PEN_LINE * u + 2 * u;
  c.strokeStyle = PEN; c.lineCap = "round"; c.lineWidth = 1.1 * u; c.beginPath(); c.moveTo(l, b); c.quadraticCurveTo(l + w * 0.5, b - 2.5 * u, l + w, b + 0.5 * u); c.stroke();
  c.restore();
}

/** A blue lamp's plain beam falling on a clear crystal, and the crystal speaking both ways in blue, by its own mark. */
const LAMP_H = 98;
function drawLamp(c: C, x: number, y: number, now: number) {
  const W = 210, cx = x, cy = y + 27, T = 40, d = 52, lx = cx - d / 2, ly = cy + d * 0.866;
  const rgb = BEAM_RGB.blue, thing = (more: Partial<Ent>) => ({ id: 7, x: 0, y: 0, props: 0, neg: 0, given: 0, ...more }) as Ent;
  c.save(); c.beginPath(); c.roundRect(x - W / 2, y, W, LAMP_H, 5); c.fillStyle = "#1b1521"; c.fill(); c.clip();
  verbBar(c, x - W / 2 + 6, cy, W - 12, 13, "blue", now);
  c.lineCap = "butt";
  for (const [w, a] of [[11, 0.25], [6, 0.3], [2.2, 1]]) { c.strokeStyle = rgba(rgb, a); c.lineWidth = w; c.beginPath(); c.moveTo(lx, ly); c.lineTo(cx, cy); c.stroke(); }
  drawEnt(c, thing({ kind: "crystal", color: "clear" as Color, awake: "blue", dir: 0 }), cx, cy, T, { t: now, alpha: 1, open: 0, still: 0, icon: true });
  drawEnt(c, thing({ kind: "torch", color: "blue", dir: 5 }), lx, ly, T, { t: now, alpha: 1, open: 0, still: 0, icon: true });
  c.restore();
}

/** How many times lettering has finished loading: what was measured before that, in a stand-in face, is measured again. */
let faces = 0;
if (typeof document !== "undefined") document.fonts?.addEventListener?.("loadingdone", () => faces++);
export const lettering = () => faces;

/** The pages, each a list of blocks with their tops: worked out once for a size and language. */
let laid: { key: string; pages: { b: Block; y: number; h: number }[][] } = { key: "", pages: [] };
function layout(c: C, u: number) {
  const key = `${u.toFixed(3)}|${lang()}|${filledIds().join()}|${steps().length}|${faces}`;
  if (laid.key === key) return laid.pages;
  type Laid = { b: Block; y: number; h: number };
  const pages: Laid[][] = [], full = (BOTTOM - TOP) * u, sum = (q: { h: number }[]) => q.reduce((a, r) => a + r.h, 0);
  let y = 0;
  const lay = (q: { b: Block; h: number }[]) => { for (const { b, h } of q) { pages[pages.length - 1].push({ b, y, h }); y += h; } };
  // every heading, with what stands under it, goes on under the last one if there is room for all of it
  const groups: Block[][] = [];
  for (const sec of SECTIONS) for (const b of open(sec)) { if (b.k === "head") groups.push([b]); else groups[groups.length - 1].push(b); }
  for (const g of groups) {
    const all = g.map((b) => ({ b, h: blockHeight(c, u, b) })), H = sum(all);
    if (pages.length && y + HEAD_GAP * u + H <= BOTTOM * u) { y += HEAD_GAP * u; lay(all); continue; }
    const start = () => { pages.push([]); y = TOP * u; };
    if (H <= full) { start(); lay(all); continue; }
    // one too long for a page is shared out evenly over as few as will hold it, each headed the way it began: the
    // lowest page height that does not need one page more
    const [head, ...rest] = all;
    const share = (most: number) => {
      const out: { b: Block; h: number }[][] = [[head]];
      for (const r of rest) { if (sum(out[out.length - 1]) + r.h > most && out[out.length - 1].length > 1) out.push([head]); out[out.length - 1].push(r); }
      return out;
    };
    const few = share(full).length;
    let best = share(full);
    for (let most = full; most > full / 3; most -= 6 * u) { const q = share(most); if (q.length > few) break; best = q; }
    for (const q of best) { start(); lay(q); }
  }
  laid = { key, pages };
  return pages;
}

/** How many spreads the Rules take. A canvas is needed to measure the writing. (Laid out once in book units and
 *  drawn scaled, so zooming never moves a line.) */
export function rulesSpreads(c: C) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const n = Math.ceil(layout(c, 1).length / 2); c.restore(); return n; }

/** Every row id now filled in, for marking what is new. */
function filledIds(): string[] {
  const out: string[] = [];
  for (const sec of SECTIONS) for (const b of sec) if (b.k === "row" && chosen(b.slot)) out.push(b.slot[0].id);
  for (const r of pile()) out.push(r.id);
  return out;
}
/** Is there a row filled in that has not been looked at yet? */
export function rulesFresh() { return !showAll() && filledIds().some((id) => !(save.rulesShown ?? []).includes(id)); }
/** The first spread holding something new, or -1. */
export function freshSpread(c: C): number {
  const shown = save.rulesShown ?? [];
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const pages = layout(c, 1); c.restore();
  for (let p = 0; p < pages.length; p++) for (const { b } of pages[p]) {
    const id = b.k === "row" && chosen(b.slot) ? b.slot[0].id : null;
    if (id && !shown.includes(id)) return Math.floor(p / 2);
    if (b.k === "stack" && pile().some((r) => !shown.includes(r.id))) return Math.floor(p / 2);
  }
  return -1;
}

// ---------------------------------------------------------------- pictures
/** A thing drawn small, from a word of the harvest: "T:WORD" a tablet, "C:colour" a crystal, else a piece. */
function iconEnt(tok: string): Ent | null {
  const e = (kind: Kind, more: Partial<Ent> = {}): Ent => ({ id: 7, kind, x: 0, y: 0, dir: 0, props: 0, neg: 0, given: 0, ...more }) as Ent;
  if (tok.startsWith("T:") || tok.startsWith("G:")) return e("tablet", { word: tok.slice(2) });
  if (tok.startsWith("C:")) {
    const c = tok.slice(2);
    if (c === "sleeping") return e("crystal", { color: "red", asleep: true });
    const [col, how] = c.split("-");
    return e("crystal", { color: col as Color, socket: how === "socket", awake: how === "speaking" ? (col as Color) : undefined });
  }
  if (tok.startsWith("pinned:")) return e("tablet", { word: tok.slice(7), socket: true });
  const [k, v] = tok.split("-");
  switch (tok) {
    case "stair-open": return e("stair", { props: Q.OPEN });
    case "rock-hot": return e("rock", { props: Q.HOT });
    case "coal": return e("coal", { props: Q.HOT });
    case "door-shut": return e("door", { closed: true });
    case "door-open": return e("door", { closed: false });
    case "gate-shut": return e("gate", { closed: true });
    case "gate-open": return e("gate", { closed: false });
    case "brazier-burning": return e("brazier", { burning: true, props: Q.HOT });
    case "plate-held": return e("plate");
    case "vyse-asleep": return e("vyse");
    case "mirror": return e("mirror", { dir: 1 });
    case "coal-out": return e("coal", { out: true });
    case "eye-watch": return e("eye", { watch: true });
  }
  if (k === "torch") return e("torch", { color: (v ?? "red") as Color });
  if (k === "filter") return e("filter", { color: (v ?? "red") as Color });
  return e(k as Kind);
}
function drawIcon(c: C, tok: string, x: number, y: number, s: number, now: number) {
  if (tok === "+" || tok === "=") {
    c.fillStyle = inkA(0.7); c.font = `600 ${s * 0.55}px ${FONT_DISPLAY}`; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(tok === "+" ? "+" : "→", x, y); return;
  }
  if (tok === "floor") { c.beginPath(); hexPath(c, x, y, s * 0.8); c.fillStyle = "rgba(170,140,95,0.55)"; c.fill(); return; }
  const e = iconEnt(tok);
  if (!e) return;
  const open = (e.kind === "door" && e.closed === false) || (e.kind === "stair" && has(e, Q.OPEN)) ? 1 : 0, held = tok === "plate-held";
  c.save(); drawEnt(c, e, x, y, s, { t: now, alpha: c.globalAlpha, open, held, still: 0, icon: true, shore: e.kind === "water" ? 0 : undefined }); c.restore();
}
/** A row's pictures in a line from x, centred on y; effects get a small arrow between them. */
function drawIcons(c: C, u: number, icons: string[], x: number, y: number, now: number, arrows: boolean) {
  let at = x;
  icons.forEach((tok, i) => {
    const sym = tok === "+" || tok === "=";
    const w = (sym ? SEP + 6 : ICON + 2) * u;
    drawIcon(c, tok, at + w / 2, y, ICON * u, now);
    at += w;
    if (arrows && i < icons.length - 1) { c.fillStyle = inkA(0.7); c.font = `700 ${u * 15}px ${FONT_DISPLAY}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("›", at + SEP * u / 2, y); at += SEP * u; }
  });
}

// ---------------------------------------------------------------- drawing
function writeLines(c: C, u: number, lines: string[], x: number, y: number, first = 0) {
  font(c, u, NOTE); c.fillStyle = INK; c.textAlign = "left"; c.textBaseline = "alphabetic";
  lines.forEach((l, i) => c.fillText(l, x + (i === 0 ? first : 0), y + (i + 1) * LINE * u - 4 * u));
}
function freshDot(c: C, u: number, x: number, y: number, now: number) {
  c.fillStyle = "#ff8a5a"; c.beginPath(); c.arc(x, y, u * (2.6 + 0.5 * Math.sin(now * 4)), 0, 6.283); c.fill();
}

function drawRow(c: C, u: number, slot: RuleRow[], style: string, px: number, pw: number, y: number, now: number, fresh: string[]) {
  const r = chosen(slot)!;
  if (fresh.includes(slot[0].id)) freshDot(c, u, px - u * 9, y + u * 12, now);
  if (style === "clash") {
    drawIcons(c, u, r.icons, px, y + u * (ICON / 2 + 2), now, false);
    writeLines(c, u, noteLines(c, u, t(r.note), pw * u), px, y + u * (ICON + 6));
    return;
  }
  const tx = px + colOf(r, style) * u, tw = (pw - colOf(r, style) - 8) * u;
  if (r.icons.length) drawIcons(c, u, r.icons, px, y + u * (style === "colour" ? ICON / 2 + 1 : ICON / 2 + 4), now, style === "effect");
  if (style === "colour") {
    const lead = verbLead(r);
    let first = 0;
    if (lead) {
      font(c, u, 12, false, 700, FONT_DISPLAY); c.fillStyle = r.color ? VERB_INK[r.color]! : INK; c.textAlign = "left"; c.textBaseline = "alphabetic";
      c.fillText(lead, tx, y + LINE * u - 4 * u); first = c.measureText(lead).width + u * 7;
    }
    writeLines(c, u, noteLines(c, u, t(r.note), tw, first), tx, y, first);
    return;
  }
  let ty = y;
  if (style === "sentence" && r.say) {
    const [a, v, b] = r.say;
    font(c, u, 11.5, false, 600, FONT_DISPLAY); c.textAlign = "left"; c.textBaseline = "alphabetic";
    let x = tx;
    for (const [s, col] of [[a + " ", INK], [upper(t(VERB[r.color!])) + " ", VERB_INK[r.color!]!], [b, INK]] as const) { c.fillStyle = col; c.fillText(s, x, ty + LINE * u - 4 * u); x += c.measureText(s).width; }
    void v;
    ty += LINE * u;
  }
  writeLines(c, u, noteLines(c, u, t(r.note), tw), tx, ty);
}

function drawStack(c: C, u: number, px: number, pw: number, y: number, now: number, fresh: string[]) {
  // the pile is read from the bottom up: MUST on top
  let at = y;
  for (const r of pile().reverse()) {
    const h = rowStackH(c, u, r);
    const col = r.color ? VERB_INK[r.color]! : inkA(0.5);
    c.fillStyle = "rgba(200,175,125,0.22)"; c.fillRect(px, at + u, pw * u, h - u * 2);
    c.fillStyle = col; c.fillRect(px, at + u, u * 4, h - u * 2);
    font(c, u, 12, false, 700, FONT_DISPLAY); c.fillStyle = r.color ? col : INK; c.textAlign = "left"; c.textBaseline = "alphabetic";
    const title = t(r.title ?? "");
    c.fillText(title, px + u * 12, at + LINE * u);
    const lead = c.measureText(title).width + u * 7;
    writeLines(c, u, noteLines(c, u, noteOf(r), (pw - 22) * u, lead), px + u * 12, at + u * 4, lead);
    if (fresh.includes(r.id)) freshDot(c, u, px - u * 9, at + u * 11, now);
    at += h;
  }
}
function drawStep(c: C, u: number, px: number, pw: number, y: number) {
  let at = y;
  steps().forEach((s, i) => {
    const lines = noteLines(c, u, t(s.say), (pw - 22) * u);
    font(c, u, 12, false, 700, FONT_DISPLAY); c.fillStyle = inkA(0.7); c.textAlign = "left"; c.textBaseline = "alphabetic";
    c.fillText(`${i + 1}.`, px, at + LINE * u - 4 * u);
    writeLines(c, u, lines, px + u * 20, at);
    at += lines.length * LINE * u + 3 * u;
  });
}

/** Draw one spread of the Rules, the book's corner at x0, y0 and S pixels to a book unit (larger when zoomed).
 *  Returns the ids of the rows on it that are filled in (so they can be marked as seen). */
export function drawRules(c: C, S: number, X0: number, Y0: number, spread: number, now: number): string[] {
  c.save(); c.translate(X0, Y0); c.scale(S, S);
  try { return drawSpread(c, spread, now); } finally { c.restore(); }
}
function drawSpread(c: C, spread: number, now: number): string[] {
  const u = 1, x0 = 0, y0 = 0;
  const pages = layout(c, u), shown = save.rulesShown ?? [];
  const fresh = showAll() ? [] : filledIds().filter((id) => !shown.includes(id));
  const on: string[] = [];
  for (let side = 0; side < 2; side++) {
    const page = pages[spread * 2 + side];
    if (!page) continue;
    const px = x0 + PAGE[side].x * u, pw = PAGE[side].w;
    for (const { b, y } of page) {
      const yy = y0 + y;
      if (b.k === "head") {
        c.textAlign = "left"; c.textBaseline = "middle"; c.font = `600 ${u * 14}px ${FONT_DISPLAY}`; c.fillStyle = INK;
        c.fillText(upper(t(b.text)), px, yy + u * 12);
        c.strokeStyle = "rgba(184,69,47,0.55)"; c.lineWidth = u * 1.2; c.beginPath(); c.moveTo(px, yy + u * 22); c.lineTo(px + pw * u, yy + u * 22); c.stroke();
      } else if (b.k === "para") writeLines(c, u, noteLines(c, u, t(b.text), pw * u), px, yy);
      else if (b.k === "pen") {
        const said = penLines(c, u, t(b.text), (pw - PEN_IN * 2) * u);
        drawPen(c, u, said, px + PEN_IN * u, yy + 2 * u);
        if (b.lamp) drawLamp(c, px + pw / 2, yy + said.length * PEN_LINE + 14, now);
      }
      else if (b.k === "stack") drawStack(c, u, px, pw, yy, now, fresh);
      else if (b.k === "step") drawStep(c, u, px, pw, yy);
      else {
        drawRow(c, u, b.slot, b.style, px, pw, yy, now, fresh);
        on.push(b.slot[0].id);
      }
      if (b.k === "stack") for (const r of pile()) on.push(r.id);
    }
  }
  return on;
}
