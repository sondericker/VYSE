// The notebook's Rules pages: VYSE's notes on the colours of light and the order they are read in, one sentence for
// each verb, a few clashes and how they come out, and the things he saw happen. Every row fills in once a room that
// shows it is finished (the rooms come from the harvest, src/ui/rules-data.ts); until then it is a blank line, so the
// pages never shift and nothing is given away.
import type { Ent } from "../core/sim";
import { Color, Kind, Q, VERB } from "../core/words";
import { drawEnt } from "../render/sprites";
import { hexPath } from "../render/pieces";
import { FONT_DISPLAY, FONT_TEXT } from "../render/theme";
import { save } from "../save";
import { C, wrapLines } from "./common";
import { t, tk, upper, lang } from "../i18n";
import { BECOMES_NOTE, CLASHES, COLOURS, EFFECTS, HOW_A_BEAM_READS, ORDER_HEAD, RuleRow, SENTENCES, STACK, STEP, STEP_HEAD } from "./rules-data";
import { devNotebook, isDevBuild } from "../devmode";

const INK = "#33210d", inkA = (a: number) => `rgba(60,38,14,${a})`;
/** The verbs' colours, deepened to read as ink on paper. */
const VERB_INK: Partial<Record<Color, string>> = {
  red: "#b3352a", green: "#2c7a38", blue: "#2c5cad", magenta: "#a0318a", yellow: "#9a7600", cyan: "#14808e", white: "#7d725e",
};
/** The two pages of a spread, in book units (the book is 940 by 610). */
const PAGE = [{ x: 44, w: 392 }, { x: 504, w: 392 }];
const TOP = 74, BOTTOM = 566;
const NOTE = 12.5, LINE = 15.5;

// i18n-all: VYSE's notebook, the Rules pages: headings, in capitals
const HEAD = {
  colours: tk("The colours of light"),
  order: tk("Which word wins"),
  step: tk("A step, in order"),
  sentences: tk("One sentence for each verb"),
  clashes: tk("When sentences clash"),
  effects: tk("What I have seen happen"),
};

/** ?rules=all shows every row filled in: for screenshots and checks. */
const showAll = () => devNotebook() || (typeof location !== "undefined" && isDevBuild() && new URLSearchParams(location.search).get("rules") === "all");
const seen = (r: RuleRow) => showAll() || r.rooms.length === 0 || r.rooms.some((id) => id in save.solved);
/** The row a slot shows: the first of its candidates the player has seen, if any. */
const chosen = (slot: RuleRow[]) => slot.find(seen);

type Block =
  | { k: "head"; text: string }
  | { k: "para"; text: string }
  | { k: "row"; slot: RuleRow[]; style: "colour" | "sentence" | "clash" | "effect" }
  | { k: "stack" }
  | { k: "step" };
const SECTIONS: Block[][] = [
  [{ k: "head", text: HEAD.colours }, { k: "para", text: HOW_A_BEAM_READS }, ...COLOURS.map((r) => ({ k: "row", slot: [r], style: "colour" }) as Block)],
  [{ k: "head", text: HEAD.order }, { k: "para", text: ORDER_HEAD }, { k: "stack" }, { k: "row", slot: [BECOMES_NOTE], style: "colour" }, { k: "head", text: HEAD.step }, { k: "step" }],
  [{ k: "head", text: HEAD.sentences }, ...SENTENCES.map((slot) => ({ k: "row", slot, style: "sentence" }) as Block)],
  [{ k: "head", text: HEAD.clashes }, ...CLASHES.map((slot) => ({ k: "row", slot, style: "clash" }) as Block)],
  [{ k: "head", text: HEAD.effects }, ...EFFECTS.map((slot) => ({ k: "row", slot, style: "effect" }) as Block)],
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
const iconsWidth = (icons: string[]) => icons.reduce((a, s) => a + (s === "+" || s === "=" ? SEP + 6 : ICON + 2), 0) + (icons.length > 1 && !icons.includes("+") ? (icons.length - 1) * SEP : 0);
/** The column a row's pictures take (the same for every row of a style, so the notes line up). */
const COL: Record<string, number> = { colour: 46, sentence: 112, effect: 132, clash: 0 };
function verbLead(r: RuleRow) { return r.color ? upper(t(VERB[r.color])) : r.title ? t(r.title) : ""; }

function rowHeight(c: C, u: number, r: RuleRow, style: string): number {
  if (style === "clash") return (ICON + 8 + noteLines(c, u, t(r.note), PAGE[0].w).length * LINE + 8) * u;
  const w = PAGE[0].w - COL[style] - 8;
  if (style === "colour") {
    font(c, u, 12, false, 700, FONT_DISPLAY);
    const lead = r.color || r.title ? c.measureText(verbLead(r)).width + u * 7 : 0;
    return (Math.max(ICON, noteLines(c, u, t(r.note), w * u, lead).length * LINE) + 8) * u;
  }
  const say = style === "sentence" ? LINE : 0;
  // effects sit a little closer, so their pages have room for the heading carried over
  return (Math.max(ICON + 4, say + noteLines(c, u, t(r.note), w * u).length * LINE) + (style === "effect" ? 4 : 10)) * u;
}
function stackHeight(c: C, u: number) { return STACK.reduce((a, r) => a + rowStackH(c, u, r), 0) + 4 * u; }
function rowStackH(c: C, u: number, r: RuleRow) {
  font(c, u, 12, false, 700, FONT_DISPLAY);
  const lead = c.measureText(t(r.title ?? "")).width + u * 7;
  return (noteLines(c, u, t(r.note), (PAGE[0].w - 22) * u, lead).length * LINE + 9) * u;
}
function stepHeight(c: C, u: number) {
  return STEP.reduce((a, s) => a + noteLines(c, u, t(s), (PAGE[0].w - 22) * u).length * LINE * u + 3 * u, 0);
}
function blockHeight(c: C, u: number, b: Block): number {
  if (b.k === "head") return 30 * u;
  if (b.k === "para") return (noteLines(c, u, t(b.text), PAGE[0].w * u).length * LINE + 8) * u;
  if (b.k === "stack") return stackHeight(c, u);
  if (b.k === "step") return stepHeight(c, u);
  return Math.max(...b.slot.map((r) => rowHeight(c, u, r, b.style)));
}

/** The pages, each a list of blocks with their tops: worked out once for a size and language. */
let laid: { key: string; pages: { b: Block; y: number; h: number }[][] } = { key: "", pages: [] };
function layout(c: C, u: number) {
  const key = `${u.toFixed(3)}|${lang()}`;
  if (laid.key === key) return laid.pages;
  const pages: { b: Block; y: number; h: number }[][] = [];
  for (const sec of SECTIONS) {
    let page: { b: Block; y: number; h: number }[] = [], y = TOP * u;
    pages.push(page);
    let head: Block | null = null;
    sec.forEach((b, i) => {
      const h = blockHeight(c, u, b);
      if (b.k === "head") head = b;
      // a heading goes over with the block it heads
      const need = b.k === "head" && sec[i + 1] ? h + blockHeight(c, u, sec[i + 1]) : h;
      if (y + need > BOTTOM * u && page.length) {
        page = []; pages.push(page); y = TOP * u;
        // a section run over onto another page is headed there too, the way it began
        if (head && b.k !== "head") { const hh = blockHeight(c, u, head); page.push({ b: head, y, h: hh }); y += hh; }
      }
      page.push({ b, y, h }); y += h;
    });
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
  for (const r of STACK) if (seen(r)) out.push(r.id);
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
    if (b.k === "stack" && STACK.some((r) => seen(r) && !shown.includes(r.id))) return Math.floor(p / 2);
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
  const [k, v] = tok.split("-");
  switch (tok) {
    case "stair-up": return e("stair", { props: Q.UP });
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
  const open = e.kind === "door" && e.closed === false ? 1 : 0, held = tok === "plate-held";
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
/** A blank line where a row will go: a faint rule, and nothing to give it away. */
function blank(c: C, u: number, x: number, y: number, w: number, h: number) {
  c.strokeStyle = inkA(0.18); c.lineWidth = Math.max(1, u); c.setLineDash([u * 2, u * 4]);
  c.beginPath(); c.moveTo(x, y + h * 0.55); c.lineTo(x + w, y + h * 0.55); c.stroke(); c.setLineDash([]);
}
function freshDot(c: C, u: number, x: number, y: number, now: number) {
  c.fillStyle = "#ff8a5a"; c.beginPath(); c.arc(x, y, u * (2.6 + 0.5 * Math.sin(now * 4)), 0, 6.283); c.fill();
}

function drawRow(c: C, u: number, slot: RuleRow[], style: string, px: number, pw: number, y: number, h: number, now: number, fresh: string[]) {
  const r = chosen(slot);
  if (!r) { blank(c, u, px + (style === "clash" ? 0 : COL[style] * u), y, (pw - (style === "clash" ? 0 : COL[style])) * u, h); return; }
  if (fresh.includes(slot[0].id)) freshDot(c, u, px - u * 9, y + u * 12, now);
  if (style === "clash") {
    drawIcons(c, u, r.icons, px, y + u * (ICON / 2 + 2), now, false);
    writeLines(c, u, noteLines(c, u, t(r.note), pw * u), px, y + u * (ICON + 6));
    return;
  }
  const tx = px + COL[style] * u, tw = (pw - COL[style] - 8) * u;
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
  for (const r of [...STACK].reverse()) {
    const h = rowStackH(c, u, r);
    const col = r.color ? VERB_INK[r.color]! : inkA(0.5);
    if (seen(r)) {
      c.fillStyle = "rgba(200,175,125,0.22)"; c.fillRect(px, at + u, pw * u, h - u * 2);
      c.fillStyle = col; c.fillRect(px, at + u, u * 4, h - u * 2);
      font(c, u, 12, false, 700, FONT_DISPLAY); c.fillStyle = r.color ? col : INK; c.textAlign = "left"; c.textBaseline = "alphabetic";
      const title = t(r.title ?? "");
      c.fillText(title, px + u * 12, at + LINE * u);
      const lead = c.measureText(title).width + u * 7;
      writeLines(c, u, noteLines(c, u, t(r.note), (pw - 22) * u, lead), px + u * 12, at + u * 4, lead);
      if (fresh.includes(r.id)) freshDot(c, u, px - u * 9, at + u * 11, now);
    } else blank(c, u, px + u * 12, at, (pw - 16) * u, h);
    at += h;
  }
}
function drawStep(c: C, u: number, px: number, pw: number, y: number) {
  let at = y;
  STEP.forEach((s, i) => {
    const lines = noteLines(c, u, t(s), (pw - 22) * u);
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
    for (const { b, y, h } of page) {
      const yy = y0 + y;
      if (b.k === "head") {
        c.textAlign = "left"; c.textBaseline = "middle"; c.font = `600 ${u * 14}px ${FONT_DISPLAY}`; c.fillStyle = INK;
        c.fillText(upper(t(b.text)), px, yy + u * 12);
        c.strokeStyle = "rgba(184,69,47,0.55)"; c.lineWidth = u * 1.2; c.beginPath(); c.moveTo(px, yy + u * 22); c.lineTo(px + pw * u, yy + u * 22); c.stroke();
      } else if (b.k === "para") writeLines(c, u, noteLines(c, u, t(b.text), pw * u), px, yy);
      else if (b.k === "stack") drawStack(c, u, px, pw, yy, now, fresh);
      else if (b.k === "step") drawStep(c, u, px, pw, yy);
      else {
        drawRow(c, u, b.slot, b.style, px, pw, yy, h, now, fresh);
        if (chosen(b.slot)) on.push(b.slot[0].id);
      }
      if (b.k === "stack") for (const r of STACK) if (seen(r)) on.push(r.id);
    }
  }
  return on;
}
