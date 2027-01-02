// Draws one chamber: hex stone, darkness, the sentences of light, the things on the floor and the small life of the place.
import { RULES } from "../core/rules";
import { type Dir, ROW, VX, VY, hexDist, hexX, hexY, stepX, stepY } from "../core/hex";
import { Ent, Event, FLOOR, GRILLE, Seg, Sentence, State, VOID, WALL, bodyTall, buried, clone, has, isFlat, isPush, isRooted, isStopped, isTall, isWayOut, leader, step, tileAt } from "../core/sim";
import { SUN } from "./deeper";
import { Color, NOUN_KIND, Q, Sign, TAKES_SIGN, isSign } from "../core/words";
import { save } from "../save";
import { Ambient, Geo } from "./ambient";
import { art, drawNoun, drawSign, engrave, hexPath, railHex, relief } from "./pieces";
import { drawEnt, drawWater, ownEyes, water, type Look } from "./sprites";
import { Stone } from "./stone";
import { air, cellKey } from "./air";
import { drawColdFog } from "./coldfog";
import { BEAM, BEAM_RGB, GOLD, Palette, hashText, hexRGB, mixHex, palette, rgba, rng } from "./theme";
import { aid, colorMark } from "./colorAid";
import { hexAtPoint } from "../ui/walk";

type C = CanvasRenderingContext2D;
type RGB = [number, number, number];
const TAU = Math.PI * 2;
const HEX_H = 2 / Math.sqrt(3);
const LM = 14;   // light map pixels per hex
/** What light goes through or turns in: drawn on top of the beams that meet in it. */
const GLASS = new Set<Ent["kind"]>(["mirror", "prism", "combiner", "splitter", "filter"]);
/** The Apex breaking free, in seconds after the win: it tears loose, is gone off the top, the white peaks, then dark. */
export const LAUNCH = { lift: 2.2, gone: 5.4, white: 5.9, end: 6.7 };
const PAD = 0.6; // stone drawn past the room's edge, in hexes

interface Vis { x: number; y: number; vx: number; vy: number; alpha: number; open: number; bump: number; bdir: number; glide?: Glide }
/** A slide over ice, drawn hex by hex: it eases off, gathers speed, and runs out at the end. */
interface Glide { t0: number; pts: [number, number][]; dur: number }
/** Water being frozen: the ice runs out from (ox, oy), in hex widths, from `at` on. Until it gets there, water is drawn. */
interface Freeze { at: number; ox: number; oy: number; seed: number; devours: boolean; own: boolean; begun?: boolean }
/** How long after the step a thing is drawn where it moved to. */
const arrival = (p?: [number, number][]) => (!p ? 0 : p.length > 2 ? 0.16 + 0.1 * (p.length - 1) : 0.13);
/** How long the ice takes to run out to the far side of the next hexes, and how far that is. */
const FROST = 0.55, FROST_R = 1.7;
/** mote: a speck of the room's own dust, which takes the colour of any beam it drifts into (tint 0..1, of rgb). */
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; glow: boolean; grav?: number; mote?: boolean; tint?: number; rgb?: RGB }
interface Halo { x: number; y: number; fx: number; fy: number; at: number; id: number; a: number }
/** A sentence in force: the crystal that says it, and where that stands. */
interface Said { src: number; x: number; y: number }
interface Flash { id: number; x: number; y: number; at: number }

/** One clause of a sentence, as the player reads it: a picture, a bar of coloured light, a sign or picture. */
export interface Clause { noun: string; color: Color; obj: string; one?: boolean }

export function clauses(s: State, m: Sentence): Clause[] {
  const kind = (id?: number) => { const k = s.ents.find((e) => e.id === id)?.kind; return Object.keys(NOUN_KIND).find((n) => NOUN_KIND[n] === k) ?? (k ? k.toUpperCase() : "ROCK"); };
  return m.subj.flatMap((a) => m.obj.map((b) => ({ noun: a.noun ?? kind(a.id), one: a.id !== undefined, color: m.color, obj: b.sign ?? b.noun ?? kind(b.id) })));
}
/** Everything in force: what is carved first, then what the light says. */
export function inForce(s: State): (Clause & { carved: boolean })[] {
  const out = s.carved.filter((r) => !buried(s, r)).map((r) => ({ noun: r.noun, color: r.color, obj: r.obj, carved: true }));
  const lit = s.sentences.filter((m) => m.formed).flatMap((m) => clauses(s, m)).map((q) => ({ ...q, carved: false }));
  return [...out, ...lit];
}

/** The bar between subject and object, in its verb's colour and its verb's texture. Runs along +x. */
export function verbBar(c: C, x: number, y: number, w: number, h: number, color: Color, t: number) {
  const rgb = BEAM_RGB[color];
  c.save();
  c.fillStyle = rgba(rgb, 0.22); c.fillRect(x, y - h * 0.5, w, h);
  c.strokeStyle = BEAM[color]; c.fillStyle = BEAM[color]; c.lineWidth = Math.max(1.5, h * 0.3); c.lineCap = "butt";
  const line = (oy = 0) => { c.beginPath(); c.moveTo(x, y + oy); c.lineTo(x + w, y + oy); c.stroke(); };
  if (color === "green") for (let k = h * 0.4; k < w; k += h * 0.8) { c.beginPath(); c.arc(x + k, y, h * 0.2, 0, TAU); c.fill(); }
  else if (color === "blue") { c.lineWidth *= 0.7; c.beginPath(); for (let k = h * 0.4; k < w; k += h * 0.8) { c.moveTo(x + k - h * 0.2, y - h * 0.35); c.lineTo(x + k + h * 0.15, y); c.lineTo(x + k - h * 0.2, y + h * 0.35); } c.stroke(); }
  else if (color === "yellow") { c.setLineDash([h * 0.7, h * 0.45]); c.lineDashOffset = -t * h; line(); }
  else if (color === "white") { c.globalAlpha *= 0.75 + 0.25 * Math.sin(t * 9); line(); }
  else line();
  c.restore();
  if (aid()) colorMark(c, color, x + w / 2, y, h * 0.75);
}

/** A whole clause on a dark plate, centred on (x, y). Returns its width. */
export function clauseWidth(h: number) { return h * 3.5; }
export function drawClause(c: C, q: Clause, x: number, y: number, h: number, t: number, o: { alpha?: number; carved?: boolean; blank?: boolean } = {}) {
  const w = clauseWidth(h), x0 = x - w / 2;
  c.save(); c.globalAlpha *= o.alpha ?? 1;
  const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  if (o.carved) { g.addColorStop(0, "#4a3820"); g.addColorStop(1, "#2b2011"); } else { g.addColorStop(0, "#1b1824"); g.addColorStop(1, "#0d0b14"); }
  c.fillStyle = g; c.strokeStyle = o.carved ? rgba(GOLD, 0.6) : BEAM[q.color]; c.lineWidth = Math.max(1, h * 0.045);
  c.beginPath(); c.roundRect(x0, y - h / 2, w, h, h * 0.28); c.fill(); c.stroke();
  // the picture on its own piece of pale stone, ringed like a cartouche
  const chip = (cx: number, r: number) => { c.fillStyle = "#f3e4bf"; c.strokeStyle = "#a87d2c"; c.lineWidth = Math.max(1, h * 0.04); c.beginPath(); c.roundRect(cx - h * 0.4, y - h * 0.4, h * 0.8, h * 0.8, r); c.fill(); c.stroke(); };
  const word = (wd: string, cx: number) => {
    chip(cx, isSign(wd) ? h * 0.1 : h * 0.34);
    if (isSign(wd)) drawSign(c, wd as Sign, cx, y, h * 0.6, "#33210d"); else drawNoun(c, wd, cx, y, h * 0.62, t, o.blank);
  };
  // read left to right, as the carved stones are: the thing on the left, what is said of it on the right
  word(q.noun, x0 + h * 0.55);
  verbBar(c, x0 + h * 1.08, y, w - h * 2.16, h * 0.3, q.color, t);
  word(q.obj, x0 + w - h * 0.55);
  if (q.one) { c.fillStyle = BEAM[q.color]; c.beginPath(); c.arc(x0 + h * 0.92, y - h * 0.36, h * 0.07, 0, TAU); c.fill(); }
  c.restore();
}

// ---------------------------------------------------------------- sentences cut into the wall

const PAINTS = new Map<string, HTMLCanvasElement>();
/**
 * One carved sentence as the scribes painted it on three worn stones, read left to right: the thing,
 * a small crystal in the verb's colour with its flat base toward the thing and its tip toward the sign, and the sign.
 * Painted once, then weathered: faded, chipped and cracked.
 */
export function paintedSentence(q: Clause, T: number, blank: boolean, pal?: Palette): HTMLCanvasElement {
  const key = `${q.noun}|${q.color}|${q.obj}|${T}|${blank}|${aid() >= 2}|${pal ? pal.floorA + pal.seamGlow.toFixed(2) : ""}`;
  let cv = PAINTS.get(key);
  if (cv) return cv;
  cv = document.createElement("canvas");
  const W = Math.ceil(T * 2.9), H = Math.ceil(T * 0.86); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!, R = rng(hashText(key)), r = T * 0.07, cy = H / 2;
  // the tablet: one slab of sandstone, set into the row, its edges worn round
  const slab = () => { g.beginPath(); g.roundRect(T * 0.03, T * 0.03, W - T * 0.06, H - T * 0.06, r); };
  slab(); const sg = g.createLinearGradient(0, 0, W * 0.3, H); sg.addColorStop(0, "#cdb48a"); sg.addColorStop(1, "#a88b62"); g.fillStyle = sg; g.fill();
  // grain and pitting
  g.save(); slab(); g.clip();
  for (let i = 0; i < 260; i++) { g.fillStyle = R() < 0.5 ? `rgba(80,55,30,${0.05 + R() * 0.1})` : `rgba(255,240,210,${0.05 + R() * 0.1})`; g.beginPath(); g.arc(R() * W, R() * H, T * (0.003 + R() * 0.012), 0, TAU); g.fill(); }
  for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(90,62,34,${0.08 + R() * 0.08})`; g.lineWidth = Math.max(1, T * 0.01); const y0 = R() * H; g.beginPath(); g.moveTo(0, y0); g.bezierCurveTo(W * 0.3, y0 + (R() - 0.5) * T * 0.2, W * 0.7, y0 + (R() - 0.5) * T * 0.2, W, y0 + (R() - 0.5) * T * 0.1); g.stroke(); }
  g.restore();
  // a bevel: lit from the top left, in shade toward the foot
  g.lineWidth = Math.max(1.5, T * 0.035);
  slab(); const bv = g.createLinearGradient(0, 0, W * 0.15, H); bv.addColorStop(0, "rgba(255,244,214,0.7)"); bv.addColorStop(0.5, "rgba(255,244,214,0)"); bv.addColorStop(0.55, "rgba(60,38,18,0)"); bv.addColorStop(1, "rgba(60,38,18,0.6)"); g.strokeStyle = bv; g.stroke();
  // a groove cut round the face, as the scribes framed their texts
  g.beginPath(); g.roundRect(T * 0.13, T * 0.12, W - T * 0.26, H - T * 0.24, r * 0.6);
  g.strokeStyle = "rgba(255,240,205,0.45)"; g.lineWidth = Math.max(1, T * 0.012); g.save(); g.translate(T * 0.008, T * 0.008); g.stroke(); g.restore();
  g.strokeStyle = "rgba(70,45,22,0.55)"; g.stroke();
  // the words, cut into the face, read left to right: the thing, the crystal and its light, the sign
  const S = Math.round(T * 0.56);
  const put = (w: string, x: number) => g.drawImage(isSign(w)
    ? engrave(S, S, (h) => drawSign(h, w as Sign, S / 2, S / 2, S, "#000"))
    : relief(S, (h) => drawNoun(h, w, S / 2, S / 2, S * 1.02, 0, blank), 0.12), x - S / 2, cy - S / 2);
  put(q.noun, T * 0.5);
  const VW = Math.round(T * 1.2), VH = Math.round(T * 0.36);
  // the crystal and its light, cut last; when the stone takes the floor's colour the light's own colour is kept (inStone)
  const arrow = () => g.drawImage(engrave(VW, VH, (h) => {
    h.translate(VW / 2, VH / 2); h.fillStyle = "#000"; h.strokeStyle = "#000";
    h.beginPath(); h.moveTo(-T * 0.17, -T * 0.1); h.lineTo(T * 0.05, -T * 0.1); h.lineTo(T * 0.19, 0); h.lineTo(T * 0.05, T * 0.1); h.lineTo(-T * 0.17, T * 0.1); h.closePath();
    h.globalAlpha = 0.55; h.fill(); h.globalAlpha = 1; h.lineWidth = Math.max(1.5, T * 0.03); h.stroke();
    h.lineCap = "round"; h.setLineDash([T * 0.05, T * 0.05]);
    h.lineWidth = Math.max(1.5, T * 0.05); h.beginPath(); h.moveTo(-T * 0.23, 0); h.lineTo(-T * 0.55, 0); h.stroke();
    h.lineWidth = Math.max(1, T * 0.022); h.beginPath(); h.moveTo(T * 0.25, 0); h.lineTo(T * 0.56, 0); h.stroke();
  }, BEAM_RGB[q.color]), T * 1.45 - VW / 2, cy - VH / 2);
  put(q.obj, T * 2.4);
  // the years: chips off the edges and a crack or two
  // a chip is a shallow scoop out of the edge in shadow, with its far lip catching the light (not a hole through the slab)
  g.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 9; i++) {
    const e = R() < 0.5, x = e ? R() * W : (R() < 0.5 ? T * 0.04 : W - T * 0.04), y = e ? (R() < 0.5 ? T * 0.04 : H - T * 0.04) : R() * H, cr = T * (0.012 + R() * 0.03);
    g.fillStyle = "rgba(255,240,210,0.3)"; g.beginPath(); g.arc(x + cr * 0.25, y + cr * 0.25, cr, 0, TAU); g.fill();
    g.fillStyle = "rgba(70,46,22,0.5)"; g.beginPath(); g.arc(x, y, cr, 0, TAU); g.fill();
  }
  g.globalCompositeOperation = "source-over"; g.lineCap = "round";
  for (let i = 0; i < 2; i++) {
    let x = R() * W, y = R() < 0.5 ? T * 0.05 : H - T * 0.05; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (R() - 0.5) * T * 0.25; y += (y < H / 2 ? 1 : -1) * R() * T * 0.12; g.lineTo(x, y); }
    g.strokeStyle = "rgba(255,240,210,0.35)"; g.lineWidth = Math.max(1, T * 0.014); g.save(); g.translate(T * 0.006, T * 0.006); g.stroke(); g.restore();
    g.strokeStyle = "rgba(60,36,16,0.6)"; g.lineWidth = Math.max(1, T * 0.01); g.stroke();
  }
  arrow();
  if (pal) {
    inStone(cv, pal);
    // higher up the stone is the ship's: a thread of its light runs in the groove, as in the walls' seams
    if (pal.seamGlow > 0.45) {
      g.beginPath(); g.roundRect(T * 0.13, T * 0.12, W - T * 0.26, H - T * 0.24, r * 0.6);
      g.strokeStyle = rgba(pal.seam, 0.5 * pal.seamGlow); g.lineWidth = Math.max(1, T * 0.012);
      g.shadowColor = rgba(pal.seam, 0.8 * pal.seamGlow); g.shadowBlur = T * 0.05; g.stroke(); g.shadowBlur = 0;
    }
  }
  if (PAINTS.size > 120) PAINTS.clear();
  PAINTS.set(key, cv);
  return cv;
}

/** The floor's stone for a carving: its light face and its shadow, lit as the floor is. */
export function stoneTones(pal: Palette): [string, string] {
  return [mixHex(pal.floorA, "#ffffff", 0.22), mixHex(pal.floorEdge, "#000000", 0.25)];
}
const SAND = [205, 180, 138];
/** Re-cut a sandstone carving in the floor's own stone: every pixel keeps its light and shade and takes the stone's
 *  colour, so it still reads as cut work, in granite, slate or hull as the floor is. On Egypt's floors it stays
 *  sandstone; between, it goes over by degrees (a palette's seamGlow is how far up the pyramid it is). */
function inStone(cv: HTMLCanvasElement, pal: Palette) {
  const w = Math.min(1, pal.seamGlow / 0.3);
  if (w < 0.02) return;
  const [hi, lo] = stoneTones(pal).map(hexRGB);
  const g = cv.getContext("2d")!, im = g.getImageData(0, 0, cv.width, cv.height), p = im.data;
  const L0 = (0.3 * SAND[0] + 0.59 * SAND[1] + 0.11 * SAND[2]) / 255;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    // how light this pixel is against the sandstone's face: 1 the face, less a shade or a cut, more a lit lip
    const k = ((0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255) / L0;
    for (let c = 0; c < 3; c++) {
      let v: number;
      if (k > 1) v = hi[c] + (255 - hi[c]) * Math.min(1, (k - 1) * 1.4);
      else if (k >= 0.3) v = lo[c] + (hi[c] - lo[c]) * ((k - 0.3) / 0.7);
      else v = lo[c] * (k / 0.3);
      // what is not sandstone in it (the light's colour in a cut) is carried over as it was
      v += (p[i + c] - SAND[c] * Math.min(1.25, k)) * 0.9;
      p[i + c] = Math.max(0, Math.min(255, p[i + c] + (v - p[i + c]) * w));
    }
  }
  g.putImageData(im, 0, 0);
}

/**
 * The words of a floor inlay, as large as one hex allows: the thing on the left and the sign on the right, read left
 * to right as on the wall, and under them the little crystal in its light, its tip toward the sign.
 */
export function paintedInlay(q: Clause, T: number, blank: boolean): HTMLCanvasElement {
  const key = `inlay|${q.noun}|${q.color}|${q.obj}|${T}|${blank}|${aid() >= 2}`;
  let cv = PAINTS.get(key);
  if (cv) return cv;
  cv = document.createElement("canvas");
  const W = Math.ceil(T * 0.84), H = Math.ceil(T * 0.97); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!, S = Math.round(T * 0.36), iy = H * 0.42;
  const put = (w: string, x: number) => g.drawImage(isSign(w)
    ? engrave(S, S, (h) => drawSign(h, w as Sign, S / 2, S / 2, S, "#000"))
    : relief(S, (h) => drawNoun(h, w, S / 2, S / 2, S * 1.02, 0, blank), 0.12), x - S / 2, iy - S / 2);
  put(q.noun, W * 0.27);
  put(q.obj, W * 0.73);
  const VW = Math.round(T * 0.6), VH = Math.round(T * 0.2), k = 0.55;
  g.drawImage(engrave(VW, VH, (h) => {
    h.translate(VW / 2, VH / 2); h.scale(k, k); h.fillStyle = "#000"; h.strokeStyle = "#000";
    h.beginPath(); h.moveTo(-T * 0.17, -T * 0.1); h.lineTo(T * 0.05, -T * 0.1); h.lineTo(T * 0.19, 0); h.lineTo(T * 0.05, T * 0.1); h.lineTo(-T * 0.17, T * 0.1); h.closePath();
    h.globalAlpha = 0.55; h.fill(); h.globalAlpha = 1; h.lineWidth = Math.max(1.5, T * 0.04); h.stroke();
    h.lineCap = "round"; h.lineWidth = Math.max(1.5, T * 0.06); h.beginPath(); h.moveTo(-T * 0.23, 0); h.lineTo(-T * 0.5, 0); h.stroke();
    h.lineWidth = Math.max(1, T * 0.03); h.beginPath(); h.moveTo(T * 0.24, 0); h.lineTo(T * 0.5, 0); h.stroke();
  }, BEAM_RGB[q.color]), W / 2 - VW / 2, H * 0.72 - VH / 2);
  if (PAINTS.size > 120) PAINTS.clear();
  PAINTS.set(key, cv);
  return cv;
}


/** The colours that say a verb by their hue (white says its own by having none). */
const HUED = new Set<string>(["red", "green", "blue", "yellow", "magenta", "cyan"]);
/** The eye takes green for far brighter than red at the same strength, so green light is drawn with less of it. */
const gain = (color: string) => (color === "green" ? 0.7 : 1);
/** Whether the way is clear: a door or gate not shut, a stair that is a way out (no chain across it). */
const isOpen = (e: Ent) => (e.kind === "stair" ? isWayOut(e) : !e.closed);

export class RoomView {
  T = 64; ox = 0; oy = 0;
  /** The view has moved in: only part of the room shows. */
  close = false;
  private cam: [number, number] | null = null;
  private stat: HTMLCanvasElement | null = null;
  private statT = 0;
  private lm = document.createElement("canvas");
  private buf = document.createElement("canvas");
  private vis = new Map<number, Vis>();
  private parts: Particle[] = [];
  private said = new Map<string, Said>();
  private halos = new Map<string, Halo>();
  private flashes: Flash[] = [];
  private pal: Palette;
  private stone: Stone | null = null;
  private seed: number;
  private ambient: Ambient;
  private gloom = 0;
  private shake = 0;
  private first = true;
  private born = -1;
  private winX = 0; private winY = 0;
  winAt = -1;
  /** Colours of the sentences formed since the last frame, for the sound; and how many ended. */
  formed: Color[] = [];
  lost = 0;
  rewind = 0;
  /** The room can no longer be solved: the torch gutters. */
  gutter = false;
  /** Hide VYSE's own cartouche until he has worked it out. */
  blank = true;
  /** The hex under the pointer, if any. */
  hover: { x: number; y: number } | null = null;
  /** Sentences carved in a row of old stones along the foot of the room, three stones to a sentence. */
  carvings: { q: Clause & { at?: [number, number] }; x: number; y: number; off?: number; shown?: number; mx?: number; my?: number }[] = [];
  private stripPer = 1;
  /** The first row those stones lie in, below the room's last row; 0 when there are none. */
  strip = 0;
  /** How many rows of old stones: as many as the carved sentences need. */
  stripRows = 0;
  /** The rows the room makes room for, easing toward the rows the readable stones need: a buried inlay takes its stone away. */
  private stripEase = -1;
  onWall = new Set<string>();
  /** Sentences inlaid in the floor itself, where sand can bury them. */
  inlays: { q: Clause; x: number; y: number }[] = [];
  /** One-off things just done, for their animation: a cat's pounce, a crocodile's snap, sand running to glass. */
  private acts = new Map<number, { act: string; at: number }>();
  private freezing = new Map<number, Freeze>();
  /** Things that came to an end where they moved to: each is seen until it is there (an ice block, until the ice runs). */
  private sinking = new Map<number, number>();
  /** Things that drop into open water, as they get there: rings and drops. */
  private splashes: { x: number; y: number; at: number; done?: boolean; end?: string; dry?: boolean }[] = [];
  /** Water that was ice a moment ago, and the turn it melted: the river does not hold it to its law until next turn. */
  private melted = new Map<number, { turn: number; at: number }>();
  /** How each crocodile lay last turn, to see it go under. */
  private basked = new Map<number, number>();
  /** What each cat is about this turn: worked out once a turn, by looking one turn ahead. */
  private catKey = ""; private catPose = new Map<number, Look["pose"]>();

  constructor(private s: State, id: string, public alien: number) {
    this.pal = palette(alien);
    this.seed = hashText(id);
    this.ambient = new Ambient(s, this.seed, alien);
    for (const e of s.ents) this.vis.set(e.id, { x: hexX(e.x, e.y), y: hexY(e.y), vx: 0, vy: 0, alpha: 1, open: isOpen(e) ? 1 : 0, bump: 0, bdir: 0 });
  }

  /** When the room's own sentences last showed what they do (the first steps in the first room): they flare and settle. */
  told = -100;
  private flare = 0;
  setState(s: State) { this.s = s; }
  settle() { this.born = -100; }
  /** 0..1 while the pyramid settles on itself. */
  get rumble() { return this.ambient.rumble; }
  /** A key or a press: VYSE drops whatever idle business he was about at once. */
  poke(now: number) { this.ambient.poke(now); }
  /** VYSE does one of his rare things (src/ui/eggs.ts); and how far into it he is, -1 if he is not. */
  playEgg(k: string, len: number, now: number) { this.ambient.play(k, len, now); }
  eggAt(k: string, now: number) { return this.ambient.playing(k, now); }

  /** Lay the carved sentences in the row of stones below the room, and the inlays in the floor where they lie. */
  placeCarvings() {
    // every carving has its stone below the room, an inlay's too: that stone shows only while the inlay can be read
    const s = this.s, list = s.carved.filter((r) => !RULES.sealed || !r.at).map((r): Clause & { at?: [number, number] } => ({ noun: r.noun, color: r.color, obj: r.obj, at: r.at }));
    // (RULES.sealed: the room's rules are built in the alcoves under it, and an inlay is read where it lies: no carved stones)
    this.carvings = []; this.onWall.clear();
    // an inlay is cut into the floor where it lies, for sand to bury
    this.inlays = s.carved.filter((r) => r.at).map((r) => ({ q: { noun: r.noun, color: r.color, obj: r.obj }, x: r.at![0], y: r.at![1] }));
    for (const k of this.inlays) this.onWall.add(k.q.noun + k.q.color + k.q.obj);
    // as many to a row as fit; a sentence that doesn't fit goes to another row of stones below, never back to the bar
    const per = this.stripPer = Math.max(1, Math.floor((s.w + 1) / 4));
    this.stripRows = Math.ceil(list.length / per);
    this.strip = list.length ? s.h : 0;
    for (let r = 0; r < this.stripRows; r++) {
      const row = list.slice(r * per, (r + 1) * per), start = Math.floor((s.w - (row.length * 4 - 1)) / 2);
      row.forEach((q, i) => { this.carvings.push({ q, x: start + i * 4, y: s.h + r }); this.onWall.add(q.noun + q.color + q.obj); });
    }
  }
  private buriedStone(k: { q: { at?: [number, number] } }) {
    return !!k.q.at && this.s.ents.some((o) => !o.dead && o.kind === "sand" && o.x === k.q.at![0] && o.y === k.q.at![1]);
  }
  /** Rows of stones the readable carvings fill now. */
  private liveRows() { return Math.ceil(this.carvings.filter((k) => !this.buriedStone(k)).length / this.stripPer); }
  private stripCv = [document.createElement("canvas"), document.createElement("canvas")];
  private stripLit = document.createElement("canvas");
  private stripKey = "";
  /** The light the light map starts from this frame (before torches and beams), for the stones under the room. */
  private lmBase = "rgb(158,146,156)";
  /**
   * The rows of carved stones are the room's own bottom edge: the rim's own wall stone, inside the same dark frame and
   * shadow as the rest of the room, and in the same light as the room's stone. Two layers, painted once for a size: the
   * frame (0), laid under the room so that the two frames are one, and the stones (1), laid over it.
   */
  private stripLayer(c: C, n: 0 | 1) {
    const { s, T, ox } = this, rowsN = Math.ceil(this.stripEase - 0.01), pad = PAD * T, top = this.cy(this.strip) - T * 1.1;
    if (rowsN <= 0 || !this.stone) return;
    const W = Math.ceil((s.w + 0.5) * T + pad * 2), H = Math.ceil(((rowsN - 1) * ROW + 2.2) * T), key = `${T}|${rowsN}|${s.w}`;
    if (key !== this.stripKey) {
      this.stripKey = key;
      for (const cv of this.stripCv) { cv.width = W; cv.height = H; }
      const f = this.stripCv[0].getContext("2d")!, g = this.stripCv[1].getContext("2d")!;
      f.translate(pad - ox, -top); g.translate(pad - ox, -top);
      f.fillStyle = this.pal.frame; f.shadowColor = "rgba(0,0,0,0.6)"; f.shadowBlur = T * 0.35; f.shadowOffsetY = T * 0.08;
      f.beginPath(); for (let y = this.strip; y < this.strip + rowsN; y++) for (let x = 0; x < s.w; x++) hexPath(f, this.cx(x, y), this.cy(y), T * 1.2);
      f.fill();
      for (let y = this.strip; y < this.strip + rowsN; y++) for (let x = 0; x < s.w; x++) this.stone.rimStone(g, this.cx(x, y), this.cy(y), T, x, y);
    }
    // lit as the room's stone is: multiplied by the light the light map starts from
    const cv = this.stripCv[n], lit = this.stripLit; if (lit.width !== W || lit.height !== H) { lit.width = W; lit.height = H; }
    const l = lit.getContext("2d")!;
    l.globalCompositeOperation = "source-over"; l.clearRect(0, 0, W, H); l.drawImage(cv, 0, 0);
    l.globalCompositeOperation = "multiply"; l.fillStyle = this.lmBase; l.fillRect(0, 0, W, H);
    l.globalCompositeOperation = "destination-in"; l.drawImage(cv, 0, 0);
    c.drawImage(lit, ox - pad, top);
  }
  private drawStrip(c: C) {
    const { s, T } = this;
    c.save();
    this.stripLayer(c, 1);
    // a buried inlay's stone is not there at all: the others close up, so no gap gives the sand away
    const buriedAt = (k: (typeof this.carvings)[number]) => this.buriedStone(k);
    const shown = this.carvings.filter((k) => !buriedAt(k)), per = this.stripPer, ease = Math.min(1, (this.dtLast || 0.016) * 7);
    shown.forEach((k, i) => {
      const r = Math.floor(i / per), inRow = Math.min(per, shown.length - r * per), start = Math.floor((s.w - (inRow * 4 - 1)) / 2);
      k.x = start + (i % per) * 4; k.y = this.strip + r; k.off = (i % per) - (inRow - 1) / 2;
    });
    // each row of slabs stands on the middle of the room, four stones apart, whichever way its row of hexes is staggered
    const mid = this.ox + ((s.w + 0.5) / 2) * T;
    for (const k of this.carvings) {
      const gone = buriedAt(k), tx = k.off === undefined ? this.cx(k.x + 1, k.y) : mid + k.off * 4 * T, ty = this.cy(k.y);
      if (k.shown === undefined) { k.shown = gone ? 0 : 1; k.mx = tx; k.my = ty; }
      k.shown += ((gone ? 0 : 1) - k.shown) * ease;
      if (!gone) { k.mx! += (tx - k.mx!) * ease; k.my! += (ty - k.my!) * ease; }
      if (k.shown < 0.01) { if (gone) { k.mx = tx; k.my = ty; } continue; }
      c.globalAlpha = k.shown;
      const im = paintedSentence(k.q, Math.round(T), this.blank, this.pal), mx = k.mx!, cy = k.my!;
      // the bed cut in the stones for it, then the slab set in, its shadow cast by the slab itself (so a chip is a chip)
      const e = T * 0.03 - T * 0.035;
      c.fillStyle = "rgba(8,5,2,0.55)"; c.beginPath(); c.roundRect(mx - im.width / 2 + e, cy - im.height / 2 + e, im.width - e * 2, im.height - e * 2, T * 0.1); c.fill();
      c.save(); c.shadowColor = "rgba(0,0,0,0.5)"; c.shadowBlur = T * 0.06; c.shadowOffsetX = T * 0.015; c.shadowOffsetY = T * 0.03;
      c.drawImage(im, mx - im.width / 2, cy - im.height / 2); c.restore();
      // the colour-blind aid: the light's mark on the thin line between the sign and the crystal
      if (aid()) colorMark(c, k.q.color, mx - im.width / 2 + T * 1.02, cy, T * 0.12);
    }
    c.restore();
  }
  /** The floor inlays: a sunk hex of pale stone with the sentence cut across it. Sand drawn later covers them. */
  private drawInlays(c: C) {
    const T = this.T;
    for (const k of this.inlays) {
      const cx = this.cx(k.x, k.y), cy = this.cy(k.y), im = paintedInlay(k.q, Math.round(T), this.blank);
      const under = this.s.ents.some((o) => !o.dead && o.kind === "sand" && o.x === k.x && o.y === k.y);
      c.save();
      // buried: nothing shows, so the sand looks like any other sand
      if (under) { c.restore(); continue; }
      // the bed cut for it, then the slab set in, lit from the top left
      c.beginPath(); hexPath(c, cx, cy, T * 0.9); c.fillStyle = "rgba(12,8,4,0.55)"; c.fill();
      c.beginPath(); hexPath(c, cx + T * 0.01, cy + T * 0.015, T * 0.84);
      const g = c.createLinearGradient(cx - T * 0.4, cy - T * 0.45, cx + T * 0.4, cy + T * 0.45);
      // sandstone in Egypt, the floor's own stone higher up
      const [hi, lo] = stoneTones(this.pal), up = Math.min(1, this.pal.seamGlow / 0.3);
      g.addColorStop(0, mixHex("#d6bd92", hi, up)); g.addColorStop(1, mixHex("#9c8058", lo, up)); c.fillStyle = g; c.fill();
      c.strokeStyle = "rgba(255,240,205,0.45)"; c.lineWidth = Math.max(1, T * 0.02); c.stroke();
      c.clip();
      // the words, cut as large as the slab allows
      c.drawImage(im, cx - im.width / 2, cy - im.height / 2);
      if (aid()) colorMark(c, k.q.color, cx - T * 0.2, cy + T * 0.23, T * 0.07);
      c.restore();
    }
  }
  /** The carved stone under the room at a point on the canvas, if any (only those that can be read now). */
  carvingAt(px: number, py: number): Clause | null {
    const T = this.T;
    for (const k of this.carvings) {
      if (k.shown === undefined || k.shown < 0.5 || k.mx === undefined || k.my === undefined) continue;
      if (Math.abs(px - k.mx) < T * 1.45 && Math.abs(py - k.my) < T * 0.43) return { noun: k.q.noun, color: k.q.color, obj: k.q.obj };
    }
    return null;
  }
  cx(x: number, y: number) { return this.ox + (hexX(x, y) + 0.5) * this.T; }
  cy(y: number) { return this.oy + (hexY(y) + HEX_H / 2) * this.T; }
  /** The hex at a point on the canvas. */
  pick(px: number, py: number): { x: number; y: number } | null { return hexAtPoint(px, py, this.ox, this.oy, this.T, this.s.w, this.s.h); }

  /** The hex size the room would have in a box this big (layout's sum, with nothing changed). */
  fitT(w: number, h: number) {
    const cols = this.s.w + 0.5, rows = (this.s.h - 1 + (this.strip ? this.liveRows() : 0)) * ROW + HEX_H;
    return Math.max(12, Math.floor(Math.min(w / (cols + 0.4), h / (rows + 0.4), h / 6)));
  }

  /** Fit the room in this box. When that would make hexes smaller than `least`, the view moves in and follows him instead. */
  layout(x: number, y: number, w: number, h: number, least = 0, dt = 0) {
    // the carvings' rows
    const need = this.strip ? this.liveRows() : 0;
    this.stripEase = this.stripEase < 0 || !dt ? need : this.stripEase + (need - this.stripEase) * Math.min(1, dt * 6);
    if (Math.abs(this.stripEase - need) < 0.002) this.stripEase = need;
    const cols = this.s.w + 0.5, rows = (this.s.h - 1 + (this.strip ? this.stripEase : 0)) * ROW + HEX_H;
    this.T = Math.max(12, Math.floor(Math.min(w / (cols + 0.4), h / (rows + 0.4), h / 6)));
    this.ox = Math.round(x + (w - cols * this.T) / 2);
    this.oy = Math.round(y + (h - rows * this.T) / 2);
    this.close = this.T < least;
    if (!this.close) { this.cam = null; return; }
    this.T = Math.round(least);
    const me = leader(this.s), W = cols * this.T, H = rows * this.T;
    const aim = (size: number, box: number, at: number) => (size <= box ? (box - size) / 2 : Math.max(box - size, Math.min(0, box / 2 - at)));
    const tx = x + aim(W, w, me ? (hexX(me.x, me.y) + 0.5) * this.T : W / 2), ty = y + aim(H, h, me ? (hexY(me.y) + 0.58) * this.T : H / 2);
    const k = this.cam ? Math.min(1, dt * 6) : 1, [px, py] = this.cam ?? [tx, ty];
    this.cam = [px + (tx - px) * k, py + (ty - py) * k];
    this.ox = Math.round(this.cam[0]); this.oy = Math.round(this.cam[1]);
  }

  // ------------------------------------------------------------ static stone

  private wadeCv = document.createElement("canvas");

  private buildStatic() {
    const { s, T, pal } = this;
    const cv = document.createElement("canvas");
    cv.width = Math.ceil((s.w + 0.5 + PAD * 2) * T); cv.height = Math.ceil(((s.h - 1) * ROW + HEX_H + PAD * 2) * T);
    const c = cv.getContext("2d")!;
    const st = (this.stone = new Stone(pal, this.alien, this.seed));
    st.wet = (x, y) => this.s.ents.some((e) => !e.dead && e.kind === "water" && e.x === x && e.y === y);
    c.translate(PAD * T, PAD * T);
    st.paint(c, T, s.w, s.h, (x, y) => tileAt(s, x, y));
    this.stat = cv; this.statT = T;
  }

  // ------------------------------------------------------------ events

  private burst(x: number, y: number, n: number, color: string, speed: number, o: { glow?: boolean; grav?: number; up?: number; life?: number; size?: number } = {}) {
    if (!save.motes) n = Math.ceil(n / 3);
    const px = hexX(x, y) + 0.5, py = hexY(y) + HEX_H / 2;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, sp = speed * (0.4 + Math.random());
      this.parts.push({ x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up ?? 0), life: 0, max: (o.life ?? 0.6) * (0.6 + Math.random() * 0.8), size: (o.size ?? 0.04) * (0.6 + Math.random() * 0.8), color, glow: !!o.glow, grav: o.grav });
    }
  }

  onEvents(ev: Event[], now: number) {
    this.ambient.onEvents(this.s, ev, now);
    // more than one step for the same thing in a turn is a slide (and whatever rides on it): draw it along its path
    const steps = new Map<number, [number, number][]>();
    for (const e of ev) if (e.t === "move" && !e.warp) {
      let p = steps.get(e.id); if (!p) steps.set(e.id, (p = [[hexX(e.fx, e.fy), hexY(e.fy)]]));
      p.push([hexX(e.tx, e.ty), hexY(e.ty)]);
    }
    for (const [id, pts] of steps) {
      const v = this.vis.get(id); if (!v) continue;
      if (pts.length > 2) { v.glide = { t0: now, pts, dur: 0.16 + 0.1 * (pts.length - 1) }; } else v.glide = undefined;
    }
    this.freeze(ev, steps, now);
    for (const e of ev) {
      if (e.t === "move") {
        if (e.warp) {
          const v = this.vis.get(e.id); if (v) { v.x = hexX(e.tx, e.ty); v.y = hexY(e.ty); v.vx = v.vy = 0; }
          this.burst(e.fx, e.fy, 14, "rgba(90,240,220,0.85)", 1.2, { glow: true }); this.burst(e.tx, e.ty, 14, "rgba(90,240,220,0.85)", 1.2, { glow: true });
        } else if (e.pushed) this.burst(e.fx, e.fy, 6, "rgba(214,190,140,0.35)", 0.6, { life: 0.5, size: 0.035 });
      } else if (e.t === "bump") {
        const v = this.vis.get(e.id); if (v) { v.bump = 1; v.bdir = e.dir; }
        if (save.shake) this.shake = 1;
      } else if (e.t === "change") {
        const who = this.s.ents.find((o) => o.id === e.id);
        if ((e.from === "ice" || e.from === "floe") && e.to === "water") this.melted.set(e.id, { turn: this.s.turn, at: now });
        if (e.from === "coal" && e.to === "coal" && who?.out) {
          // put out: a gout of steam and a hiss of grey
          this.acts.set(e.id, { act: "quench", at: now });
          this.burst(e.x, e.y, 22, "rgba(236,242,246,0.75)", 0.7, { up: 1.1, life: 1.3, size: 0.07 });
          this.burst(e.x, e.y, 8, "rgba(120,112,106,0.6)", 0.5, { up: 0.5, life: 0.9, size: 0.03 });
        } else if (e.from === "coal" && e.to === "coal") {
          this.acts.set(e.id, { act: "relight", at: now });
          this.burst(e.x, e.y, 22, "rgba(255,190,90,0.9)", 1.2, { glow: true, up: 0.9, life: 0.8, size: 0.03 });
        } else if (e.to === "floe") {
          // its frost flies when the ice gets there (frost(), below)
        } else if (e.to === "glass") {
          this.acts.set(e.id, { act: "glaze", at: now });
          this.burst(e.x, e.y, 16, "rgba(255,160,70,0.85)", 0.7, { glow: true, up: 0.6, life: 0.9, size: 0.03 });
          this.burst(e.x, e.y, 10, "rgba(220,255,240,0.9)", 0.5, { glow: true, up: 0.2, life: 1.4, size: 0.02 });
        } else {
          const hot = e.to === "coal" || e.to === "steam" || e.to === "brazier";
          this.burst(e.x, e.y, 18, hot ? "rgba(255,170,80,0.8)" : "rgba(235,248,255,0.8)", 0.9, { glow: hot, up: 0.7 });
        }
      } else if (e.t === "die") {
        // the cat that caught it springs; the crocodile that took it snaps
        const by = this.s.ents.find((o) => !o.dead && o.x === e.x && o.y === e.y && o.id !== e.id && (o.kind === "cat" || o.kind === "croc"));
        if (by?.kind === "cat" && e.cause === "deadly") { this.acts.set(by.id, { act: "pounce", at: now }); this.burst(e.x, e.y, 10, "rgba(214,190,140,0.5)", 0.8, { life: 0.6, size: 0.04 }); }
        if (by?.kind === "croc" && e.cause === "devour" && (by.bask ?? 0) >= 3) { this.acts.set(by.id, { act: "snap", at: now }); this.burst(e.x, e.y, 12, "rgba(220,245,255,0.8)", 1.4, { grav: 4, up: 1.2, size: 0.028, life: 0.7 }); }
        const col = { devour: "rgba(150,215,255,0.9)", quench: "rgba(220,235,240,0.8)", freeze: "rgba(200,240,255,0.9)", peel: "rgba(230,205,150,0.9)", burn: "rgba(255,170,70,0.9)", deadly: "rgba(255,90,60,0.9)" }[e.cause];
        // its end is seen when it gets there; an ice block that froze the water has its splash and its frost already
        // (and so is the end of the water it fills)
        const at = now + Math.max(0, ...ev.map((q) => (q.t === "move" && q.tx === e.x && q.ty === e.y && ev.some((o) => o.t === "die" && o.id === q.id) ? arrival(steps.get(q.id)) : 0))), wet = this.s.ents.some((o) => o.x === e.x && o.y === e.y && (o.kind === "water" || o.kind === "floe"));
        if (this.freezing.has(this.s.ents.find((o) => !o.dead && o.kind === "floe" && o.x === e.x && o.y === e.y)?.id ?? -1) && e.cause === "freeze") continue;
        this.sinking.set(e.id, at);
        if (!this.splashes.some((q) => q.end && q.at === at && q.x === e.x && q.y === e.y)) this.splashes.push({ x: e.x, y: e.y, at, end: col, dry: !wet });
      } else if (e.t === "smash") {
        // the bars burst outward: iron, sparks and old dust
        this.burst(e.x, e.y, 26, "rgba(60,50,44,0.95)", 2.6, { grav: 6, up: 1.4, size: 0.05, life: 0.9 });
        this.burst(e.x, e.y, 14, "rgba(255,200,120,0.9)", 2.2, { glow: true, life: 0.35, size: 0.025 });
        this.burst(e.x, e.y, 20, "rgba(214,190,140,0.45)", 0.9, { life: 1.2, size: 0.08, up: 0.3 });
        this.shake = 1;
      } else if (e.t === "win") {
        this.winAt = now; this.winX = e.x; this.winY = e.y;
        this.burst(e.x, e.y, 80, "rgba(255,222,140,0.95)", 3, { glow: true, life: 1.4, size: 0.05 });
      }
    }
  }

  /** Water that froze this turn. The rule freezes it at once; it is drawn in the order it came about: the cold thing gets
   *  to where it stops, in open water if it was open, and only then does the ice run out from it. */
  private freeze(ev: Event[], steps: Map<number, [number, number][]>, now: number) {
    // he has walked on: what was still freezing hurries up
    for (const f of this.freezing.values()) f.at = Math.min(f.at, now - FROST * 0.7);
    const s = this.s, devours = s.ents.some((o) => o.kind === "water" && has(o, Q.DEVOURS));
    const fresh = ev.flatMap((e) => (e.t === "change" && e.from === "water" && e.to === "floe" ? [e] : []));
    const there = (id: number) => arrival(steps.get(id));
    for (const e of fresh) {
      const block = ev.find((q) => q.t === "die" && q.cause === "freeze" && q.x === e.x && q.y === e.y);
      const from = block ? s.ents.find((o) => o.id === (block as { id: number }).id)
        : s.ents.filter((o) => !o.dead && has(o, Q.COLD) && hexDist(o.x, o.y, e.x, e.y) <= 1)
          .sort((a, b) => Number(steps.has(b.id)) - Number(steps.has(a.id)) || hexDist(a.x, a.y, e.x, e.y) - hexDist(b.x, b.y, e.x, e.y))[0];
      const at = from ?? e, wet = !!from && ev.some((q) => q.t === "move" && q.id === from.id) && fresh.some((q) => q.x === at.x && q.y === at.y), arrive = now + (from ? there(from.id) : 0);
      if (wet && !this.splashes.some((q) => q.x === at.x && q.y === at.y && q.at === arrive)) this.splashes.push({ x: at.x, y: at.y, at: arrive });
      if (block && from) this.sinking.set(from.id, arrive + 0.3);
      this.freezing.set(e.id, { at: arrive + (wet ? 0.2 : 0), ox: hexX(at.x, at.y), oy: hexY(at.y), seed: at.x * 7 + at.y * 13, devours, own: at.x === e.x && at.y === e.y });
    }
  }
  /** A floe still freezing: the water it was, and over it the ice as far as it has run, with a bright ragged edge. */
  private frost(c: C, e: Ent, x: number, y: number, L: Look, now: number): boolean {
    const f = this.freezing.get(e.id); if (!f) return false;
    const T = this.T, k = (now - f.at) / FROST;
    if (k >= 1 || e.dead || e.kind !== "floe") { this.freezing.delete(e.id); return false; }
    if (k <= 0) return true;
    const cx = this.ox + (f.ox + 0.5) * T, cy = this.oy + (f.oy + HEX_H / 2) * T, r = T * FROST_R * (1 - Math.pow(1 - k, 1.7));
    if (!f.begun && r > Math.hypot(x - cx, y - cy) - T * 0.3) { f.begun = true; this.burst(e.x, e.y, 9, "rgba(235,248,255,0.8)", 0.6, { up: 0.5, life: 0.5, size: 0.028 }); }
    const edge = () => { c.beginPath(); for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, n = Math.sin(i * 12.9898 + f.seed) * 43758.5453, q = r * (i % 2 ? 0.86 : 0.97 + 0.1 * (n - Math.floor(n))); c.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } c.closePath(); };
    c.save(); c.beginPath(); hexPath(c, x, y, T); c.clip();
    c.save(); edge(); c.clip(); drawEnt(c, e, x, y, T, L); c.restore();
    c.lineJoin = "round"; edge(); c.strokeStyle = `rgba(150,215,240,${0.55 * (1 - k)})`; c.lineWidth = T * 0.09; c.stroke();
    c.strokeStyle = `rgba(255,255,255,${0.95 * (1 - k * k)})`; c.lineWidth = Math.max(1, T * 0.028); c.stroke();
    c.restore();
    return true;
  }
  /** Rings and drops where something has just gone into open water. */
  private drawSplashes(c: C, now: number) {
    const T = this.T; this.splashes = this.splashes.filter((q) => now - q.at < 0.7);
    for (const q of this.splashes) {
      const t = now - q.at; if (t < 0) continue;
      if (!q.done) {
        q.done = true;
        if (q.end) this.burst(q.x, q.y, 24, q.end, 1.8, { glow: true, grav: 4, up: 1, size: 0.055 });
        else {
        this.burst(q.x, q.y, 20, "rgba(205,238,250,0.95)", 1.3, { grav: 6, up: 1.7, life: 0.5, size: 0.036 });
        this.burst(q.x, q.y, 8, "rgba(245,252,255,0.9)", 0.8, { grav: 5, up: 2.1, life: 0.55, size: 0.024 });
        }
      }
      if (q.dry) continue;
      const x = this.cx(q.x, q.y), y = this.cy(q.y) + T * 0.16;
      for (let j = 0; j < 3; j++) {
        const p = (t - j * 0.09) / 0.5; if (p <= 0 || p >= 1) continue;
        c.strokeStyle = `rgba(230,248,255,${0.85 * (1 - p)})`; c.lineWidth = Math.max(1, T * 0.035 * (1 - p * 0.6)); c.beginPath(); c.ellipse(x, y, T * (0.34 + p * 0.55), T * (0.15 + p * 0.3), 0, 0, TAU); c.stroke();
      }
    }
  }

  /** A crocodile that has basked its last goes under: rings and bubbles where its back was. */
  private sunk() {
    for (const e of this.s.ents) {
      if (e.kind !== "croc" || e.dead) continue;
      const was = this.basked.get(e.id) ?? 0, b = e.bask ?? 0;
      if (was > 0 && b === 0) this.burst(e.x, e.y, 18, "rgba(225,248,255,0.75)", 0.6, { up: 0.4, life: 1.2, size: 0.03 });
      this.basked.set(e.id, b);
    }
  }
  /** Each cat's pose: one turn ahead, does it step (stalking) or sit; torn when two beetles are as near; asleep in the sun. */
  private catPoses() {
    const s = this.s, cats = s.ents.filter((e) => !e.dead && e.kind === "cat");
    if (!cats.length) return;
    const key = s.turn + "|" + s.ents.map((e) => e.x + "," + e.y + (e.dead ? "x" : "")).join(";");
    if (key === this.catKey) return;
    this.catKey = key; this.catPose.clear();
    let next: State | null = null;
    try { next = { ...clone(s), tiles: s.tiles.slice(), start: [...s.start], broken: s.broken && [...s.broken] }; for (const e of next.ents) if (e.echo) e.echo = [...e.echo]; step(next, "wait"); } catch { next = null; }
    for (const c of cats) {
      if (s.sun?.[c.y * s.w + c.x]) { this.catPose.set(c.id, "sleep"); continue; }
      const n = next?.ents.find((o) => o.id === c.id);
      if (n && (n.x !== c.x || n.y !== c.y)) { this.catPose.set(c.id, "stalk"); continue; }
      // two beetles as near, along clear lines of floor: it cannot choose
      const near: number[] = [];
      for (let d = 0; d < 6; d++) {
        let x = c.x, y = c.y;
        for (let k = 1; k < 30; k++) {
          const nx = stepX(x, y, d), ny = stepY(y, d), t = tileAt(s, nx, ny); if (t === WALL || t === VOID) break; x = nx; y = ny;
          const here = s.ents.filter((o) => !o.dead && o.x === x && o.y === y);
          if (here.some((o) => o.kind === "scarab")) { near.push(k); break; }
          if (here.some((o) => isTall(o) || o.kind === "mirror")) break;
        }
      }
      const best = Math.min(...near);
      this.catPose.set(c.id, near.filter((k) => k === best).length > 1 ? "torn" : "sit");
    }
  }
  /** Is this beam daylight (from a shaft)? */
  private sunny(q: Seg) { return q.half === "plain" && this.s.ents.some((e) => e.id === q.src && e.kind === "shaft"); }
  /** Something sliding over the ice: streaks of air behind it, and a spray of frost off its feet. */
  private streaks(c: C, e: Ent, x: number, y: number, v: Vis, now: number) {
    const g = v.glide; if (!g || isFlat(e)) return;
    const u = Math.min(1, (now - g.t0) / g.dur), n = g.pts.length - 1, i = Math.min(n - 1, Math.floor(u * n)), [ax, ay] = g.pts[i], [bx, by] = g.pts[i + 1];
    const l = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / l, dy = (by - ay) / l, T = this.T, k = Math.sin(u * Math.PI);
    c.save(); c.lineCap = "round";
    for (let j = 0; j < 4; j++) {
      const o = (j - 1.5) * T * 0.14, len = T * (0.35 + 0.25 * ((j * 7) % 3) / 2) * k, sx = x - dx * T * 0.3 - dy * o, sy = y - T * 0.05 - dy * T * 0.3 + dx * o * 0.7;
      c.strokeStyle = `rgba(235,248,255,${0.8 * k})`; c.lineWidth = Math.max(1.2, T * 0.026); c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - dx * len, sy - dy * len); c.stroke();
    }
    for (let j = 0; j < 6; j++) { const p = (now * 3 + j / 6) % 1; c.fillStyle = `rgba(240,252,255,${0.7 * (1 - p) * k})`; c.beginPath(); c.arc(x - dx * T * (0.2 + p * 0.3) + Math.sin(j * 2.3) * T * 0.12, y + T * 0.3 - p * T * 0.1, Math.max(0.8, T * 0.015), 0, TAU); c.fill(); }
    c.restore();
  }

  // ------------------------------------------------------------ frame

  private dtLast = 0;
  draw(c: C, now: number, dt: number) {
    this.dtLast = dt;
    const { s, T } = this, marks = aid();
    if (this.born === -1) this.born = now;
    if (!this.stat || this.statT !== T) this.buildStatic();
    const alive = s.won || s.ents.some((e) => !e.dead && has(e, Q.I) && !isRooted(e)) || (s.shadeQ & Q.I) !== 0;
    const gut = this.gutter && !s.won ? 0.45 + 0.12 * Math.sin(now * 11) * Math.sin(now * 3.1) : 0;
    this.gloom += ((alive ? gut : 1) - this.gloom) * Math.min(1, dt * 3);
    this.shake = Math.max(0, this.shake - dt * 9);
    const keepX = this.ox; if (this.shake > 0) this.ox += Math.sin(now * 90) * this.shake * T * 0.02;
    { // the whole room shudders as the Apex works loose
      const lt = this.winAt >= 0 && art.apex.size ? now - this.winAt : -1;
      if (lt > 0.6 && lt < LAUNCH.gone) { const q = Math.min(1, (lt - 0.6) / 1.2); this.ox += Math.sin(now * 77) * T * 0.022 * q; }
    }
    if (save.shake && this.ambient.rumble > 0) this.ox += Math.sin(now * 61) * this.ambient.rumble * T * 0.008;
    const { ox, oy } = this, win = this.winAt >= 0 ? Math.min(1, (now - this.winAt) / 1.2) : 0;
    const geo: Geo = { T, ox, oy };
    this.ambient.update(s, now, dt);
    // the open stairs draw the room's air (flames and smoke lean to them); the panels feel the pyramid shift
    air.now = now; air.stairs = s.ents.filter((e) => !e.dead && e.kind === "stair" && isWayOut(e)).map((e): [number, number] => [hexX(e.x, e.y) + 0.5, hexY(e.y) + HEX_H / 2]);
    if (this.stone) this.stone.jolt = this.ambient.rumble;
    air.beamed.clear(); for (const q of s.segs) if (q.half !== "night") air.beamed.add(cellKey(q.x, q.y));
    this.sunk(); this.catPoses();
    // what the pieces need to know about the room they are in
    art.alien = this.alien; art.apex.clear();
    for (const e of s.ents) if (e.kind === "apex" && !e.dead) art.apex.add(e.x + "," + e.y);

    for (const e of s.ents) {
      const tx = hexX(e.x, e.y), ty = hexY(e.y);
      let v = this.vis.get(e.id);
      if (!v) { v = { x: tx, y: ty, vx: 0, vy: 0, alpha: 0, open: 1, bump: 0, bdir: 0 }; this.vis.set(e.id, v); }
      const h = Math.min(dt, 0.033), damp = Math.exp(-h * 38);
      if (v.glide) {
        // along the slide: slow off the mark, quick across the ice, easing out where it stops
        const g = v.glide, u = Math.min(1, (now - g.t0) / g.dur), n = g.pts.length - 1;
        const q = u < 0.35 ? 0.35 * Math.pow(u / 0.35, 2) * 0.6 : u < 0.85 ? 0.21 + (u - 0.35) * 1.36 : 0.89 + 0.11 * (1 - Math.pow(1 - (u - 0.85) / 0.15, 2));
        const f = Math.min(n, q * n), i = Math.min(n - 1, Math.floor(f)), r = f - i;
        v.x = g.pts[i][0] + (g.pts[i + 1][0] - g.pts[i][0]) * r; v.y = g.pts[i][1] + (g.pts[i + 1][1] - g.pts[i][1]) * r; v.vx = v.vy = 0;
        if (u >= 1) v.glide = undefined;
      } else {
        v.vx = (v.vx + (tx - v.x) * 620 * h) * damp; v.vy = (v.vy + (ty - v.y) * 620 * h) * damp;
        v.x += v.vx * h; v.y += v.vy * h;
      }
      if (Math.abs(tx - v.x) < 0.003 && Math.abs(v.vx) < 0.05) { v.x = tx; v.vx = 0; }
      if (Math.abs(ty - v.y) < 0.003 && Math.abs(v.vy) < 0.05) { v.y = ty; v.vy = 0; }
      v.alpha += ((e.dead && !v.glide && !(now < (this.sinking.get(e.id) ?? 0)) ? 0 : 1) - v.alpha) * Math.min(1, dt * 9);
      v.open += ((isOpen(e) ? 1 : 0) - v.open) * Math.min(1, dt * 8);
      v.bump = Math.max(0, v.bump - dt * 7);
    }
    const pos = (e: Ent): [number, number, Vis] => {
      const v = this.vis.get(e.id)!, b = Math.sin(v.bump * Math.PI) * 0.12;
      return [ox + (v.x + 0.5 + VX[v.bdir] * b) * T, oy + (v.y + HEX_H / 2 + VY[v.bdir] * b) * T, v];
    };

    // ---- stone and water under the light map
    const st = this.stat!, pad = PAD * T;
    if (this.buf.width !== st.width || this.buf.height !== st.height) { this.buf.width = st.width; this.buf.height = st.height; }
    const b = this.buf.getContext("2d")!;
    b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "source-over"; b.clearRect(0, 0, st.width, st.height); b.drawImage(st, 0, 0);
    b.setTransform(1, 0, 0, 1, pad - ox, pad - oy);
    // (water just filled in is out of the law's reach, but looks as it did until it is gone)
    const deadly = s.ents.some((o) => !o.dead && o.kind === "water" && has(o, Q.DEVOURS));
    for (const e of s.ents) if (e.kind === "water" || e.kind === "floe") {
      const [x, y, v] = pos(e); if (v.alpha < 0.02) continue;
      const icing = e.kind === "floe" && this.freezing.get(e.id);
      if (icing && now - icing.at < FROST) { b.globalAlpha = v.alpha; water(b, icing.devours ? { ...e, kind: "water", props: e.props | Q.DEVOURS } : { ...e, kind: "water" }, x, y, T, { t: now, alpha: v.alpha }); b.globalAlpha = 1; continue; }
      b.globalAlpha = v.alpha; if (e.kind === "water") { const L: Look = { t: now, alpha: v.alpha, croc: s.ents.some((o) => !o.dead && o.kind === "croc" && o.x === e.x && o.y === e.y), ...this.ambient.look(s, e, now) }; water(b, e.dead && deadly ? { ...e, props: e.props | Q.DEVOURS } : e, x, y, T, L); ownEyes(b, e, x, y, T, L); } else drawWater(b, x, y, T, now, e.id); b.globalAlpha = 1;
    }
    b.setTransform(1, 0, 0, 1, 0, 0);
    this.lightMap(now, win);
    b.globalCompositeOperation = "multiply"; b.imageSmoothingEnabled = true; b.drawImage(this.lm, 0, 0, st.width, st.height);
    b.globalCompositeOperation = "destination-in"; b.drawImage(st, 0, 0);
    if (this.strip) this.stripLayer(c, 0);
    c.drawImage(this.buf, ox - pad, oy - pad);
    // Vyse's torch: warm light spilling over the stone round him, breathing with the flame (the light map can only
    // take light away, so the torch adds its own)
    for (const e of s.ents) if (!e.dead && e.kind === "vyse") {
      const [x, y, v] = pos(e); if (v.alpha < 0.02) continue;
      const f = 1 + 0.08 * Math.sin(now * 13 + e.id) + 0.06 * Math.sin(now * 23.7) + 0.05 * Math.sin(now * 4.1 + e.id * 2) - (this.gutter ? 0.45 + 0.2 * Math.sin(now * 17) : 0);
      const hx = x + T * 0.14, hy = y - T * 0.2, R = T * 2.6 * f, a = 0.2 * f * v.alpha;
      const gr = c.createRadialGradient(hx, hy, 0, hx, hy, R);
      gr.addColorStop(0, `rgba(255,190,110,${a})`); gr.addColorStop(0.3, `rgba(255,150,70,${a * 0.5})`); gr.addColorStop(1, "rgba(255,120,50,0)");
      c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = gr; c.fillRect(hx - R, hy - R, R * 2, R * 2); c.restore();
    }
    const him = s.ents.find((e) => !e.dead && e.kind === "vyse"), hp = him && pos(him);   // whom the eyes in the walls follow
    if (this.stone) this.stone.life(c, ox, oy, T, now, dt, 1 - 0.45 * this.gloom, hp && [(hp[0] - ox) / T, (hp[1] - oy) / T]);
    this.ambient.drawFloor(c, geo, now);
    if (this.strip) this.drawStrip(c);
    if (this.inlays.length) this.drawInlays(c);
    if (s.rail.length) this.rail(c, s);
    for (const e of s.ents) if (!e.dead && e.kind === "mirror" && e.rail !== undefined) this.mirrorRail(c, e);
    this.shadows(c);
    this.read(now);

    // ---- low things, light, then what stands in the light
    const lit = this.tabletsLit();
    const look = (e: Ent, v: Vis): Look => {
      const d = Math.hypot(hexX(e.x, e.y) - v.x, hexY(e.y) - v.y);
      const held = e.kind === "plate" && s.ents.some((o) => !o.dead && o !== e && o.x === e.x && o.y === e.y && !isFlat(o));
      const L: Look = { t: now, alpha: v.alpha, lit: lit.get(e.id), blank: this.blank, open: v.open, moving: d > 0.01 && d < 1 ? 1 - d : 0, held, ...this.ambient.look(s, e, now) };
      // the deeper world: what it has just done, and what the light and the cold are doing to it
      const a = this.acts.get(e.id); if (a && now - a.at < 3) { L.act = a.act; L.since = now - a.at; }
      if (e.kind === "crystal") L.reads = this.wordAt.has(e.id);
      if (e.kind === "ice" && d < 0.5) {
        const o = s.ents.find((q) => !q.dead && q.x === e.x && q.y === e.y && (q.kind === "plate" || q.kind === "portal" || q.kind === "stair" || q.kind === "door" || q.kind === "gate"));
        if (o) L.through = [o, look(o, this.vis.get(o.id)!)];
      }
      if ((e.kind === "tablet" || e.kind === "crystal") && !e.socket && !e.sealed) L.near = this.nearness(e, now);
      if (e.kind === "scarab" && !e.sealed) L.near = this.nearness(e, now, isPush(e) && !has(e, Q.I));
      if (GLASS.has(e.kind)) { L.near = this.nearness(e, now, isPush(e), has(e, Q.PUSH) ? undefined : e.rail); L.track = e.rail !== undefined; }
      const i = e.y * s.w + e.x;
      if (s.sun?.[i]) L.sun = true;
      if (v.glide) L.slide = 1;
      if (e.kind === "cat") L.pose = this.catPose.get(e.id);
      if (e.kind === "sleeper") {
        L.cold = has(e, Q.COLD) || s.ents.some((o) => !o.dead && o !== e && has(o, Q.COLD) && Math.hypot(hexX(o.x, o.y) - hexX(e.x, e.y), hexY(o.y) - hexY(e.y)) < 1.1);
        L.lamp = !!(s.lamp?.[i] || s.glowAt?.[i]);
      }
      if (e.kind === "ice" || e.kind === "steam") {
        const g = s.segs.find((q) => q.half === "plain" && q.dout < 0 && q.din >= 0 && q.x === e.x && q.y === e.y);
        if (g) L.caught = this.sunny(g) ? SUN : BEAM_RGB[g.color];
      }
      return L;
    };
    // standing in harmless water: whatever stands there is drawn sunk to the shins, the lit pool laid back over its
    // feet, with rings going out from it; how deep follows where it is drawn, so it wades in and out step by step
    const icy = (o: Ent) => { const f = o.kind === "floe" ? this.freezing.get(o.id) : undefined; return f?.own ? Math.max(0, Math.min(1, 1 - (now - f.at) / (FROST * 0.4))) : 0; };
    // (and in water that is only now freezing about it, until the ice bears it up)
    const pools = s.ents.filter((o) => !o.dead && ((o.kind === "water" && !has(o, Q.DEVOURS)) || icy(o) > 0));
    const wade = (e: Ent, x: number, y: number, a: number) => {
      if (!pools.length || e.kind === "steam") return false;
      let best: Ent | null = null, w = 0;
      for (const o of pools) { const d = Math.hypot(this.cx(o.x, o.y) - x, this.cy(o.y) - y) / T, k = Math.max(0, Math.min(1, (0.72 - d) / 0.32)) * (o.kind === "floe" ? icy(o) : 1); if (k > w) { w = k; best = o; } }
      if (!best || w < 0.02) return false;
      const hx = this.cx(best.x, best.y), hy = this.cy(best.y), line = y + T * (0.2 - 0.13 * w);
      // the figure is drawn on its own, the lit pool laid over it below the waterline (only where the figure is), then put down
      const cv = this.wadeCv, m = c.getTransform();
      if (cv.width !== c.canvas.width || cv.height !== c.canvas.height) { cv.width = c.canvas.width; cv.height = c.canvas.height; }
      const k = cv.getContext("2d")!;
      k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = "source-over"; k.globalAlpha = 1; k.clearRect(0, 0, cv.width, cv.height);
      k.setTransform(m); drawEnt(k, e, x, y, T, look(e, this.vis.get(e.id)!));
      k.save(); k.beginPath(); hexPath(k, hx, hy, T * 1.02); k.clip(); k.beginPath(); k.rect(x - T, line, T * 2, T); k.clip();
      k.globalCompositeOperation = "source-atop"; k.globalAlpha = 0.86; k.drawImage(this.buf, ox - pad, oy - pad);
      k.fillStyle = "rgba(150,215,225,0.18)"; k.fillRect(x - T, line, T * 2, T);
      k.restore();
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(cv, 0, 0); c.restore();
      // rings going out from the shins, and the bright line where the water meets them
      c.save(); c.beginPath(); hexPath(c, hx, hy, T); c.clip();
      c.lineWidth = Math.max(1, T * 0.016);
      for (let j = 0; j < 2; j++) {
        const p = (now * 0.55 + j / 2 + e.id * 0.13) % 1;
        c.strokeStyle = `rgba(225,248,255,${0.5 * (1 - p) * w * a})`; c.beginPath(); c.ellipse(x, line + T * 0.005, T * (0.13 + p * 0.26), T * (0.04 + p * 0.09), 0, 0, Math.PI * 2); c.stroke();
      }
      c.strokeStyle = `rgba(240,252,255,${0.55 * w * a})`; c.lineWidth = Math.max(1, T * 0.018); c.beginPath(); c.ellipse(x, line, T * 0.11, T * 0.03, 0, 0, Math.PI * 2); c.stroke();
      c.restore();
      return true;
    };
    // what is told to FLOAT hangs dry a little above the river, out of the crocodiles' reach: its shadow lies on the water
    // below, and rings go out from under it
    const hover = (e: Ent, x: number, y: number, a: number, hx: number, hy: number) => {
      const w = Math.max(0, Math.min(1, (1 - Math.hypot(hx - x, hy - y) / T) / 0.5)), foot = y + T * 0.34;
      c.save(); c.beginPath(); for (const o of s.ents) if (!o.dead && o.kind === "water") hexPath(c, this.cx(o.x, o.y), this.cy(o.y), T); c.clip();
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(2,14,28,${0.62 * w * a})`); g.addColorStop(0.55, `rgba(2,14,28,${0.4 * w * a})`); g.addColorStop(1, "rgba(2,14,28,0)");
      c.save(); c.translate(x, foot); c.scale(T * 0.3, T * 0.1); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
      c.lineWidth = Math.max(1, T * 0.016);
      for (let j = 0; j < 3; j++) {
        const p = (now * 0.35 + j / 3 + e.id * 0.17) % 1;
        c.strokeStyle = `rgba(225,248,255,${0.55 * (1 - p) * w * a})`; c.beginPath(); c.ellipse(x, foot, T * (0.2 + p * 0.34), T * (0.065 + p * 0.115), 0, 0, TAU); c.stroke();
      }
      c.restore();
      drawEnt(c, e, x, y - T * (0.13 + 0.02 * Math.sin(now * 1.7 + e.id * 1.3)) * w, T, look(e, this.vis.get(e.id)!));
      return true;
    };
    // a thing that floats by nature (a crate) rides in the water: it bobs and rolls a little, the river laid over its lower part, rings going out
    const ride = (e: Ent, x: number, y: number, a: number) => {
      if (isFlat(e) || e.kind === "croc" || !has(e, Q.FLOAT)) return false;
      const w = s.ents.find((o) => !o.dead && o.kind === "water" && o.x === e.x && o.y === e.y); if (!w) return false;
      if (e.given & Q.FLOAT) return hover(e, x, y, a, this.cx(w.x, w.y), this.cy(w.y));
      const hx = this.cx(w.x, w.y), hy = this.cy(w.y), bob = Math.sin(now * 1.7 + e.id * 1.3) * T * 0.018, roll = Math.sin(now * 1.1 + e.id) * 0.045, line = y + T * 0.16 + bob * 0.3;
      const cv = this.wadeCv, m = c.getTransform();
      if (cv.width !== c.canvas.width || cv.height !== c.canvas.height) { cv.width = c.canvas.width; cv.height = c.canvas.height; }
      const k = cv.getContext("2d")!;
      k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = "source-over"; k.globalAlpha = 1; k.clearRect(0, 0, cv.width, cv.height);
      k.setTransform(m); k.translate(x, line); k.rotate(roll); k.translate(-x, -line);
      drawEnt(k, e, x, y + bob + T * 0.1, T, look(e, this.vis.get(e.id)!));
      k.setTransform(m);
      // under the waterline: the river over it, darker and bluer with depth
      k.save(); k.beginPath(); k.rect(x - T, line, T * 2, T); k.clip();
      k.globalCompositeOperation = "source-atop"; k.globalAlpha = 0.8; k.drawImage(this.buf, ox - pad, oy - pad);
      const g = k.createLinearGradient(0, line, 0, line + T * 0.3); g.addColorStop(0, "rgba(120,200,220,0.25)"); g.addColorStop(1, "rgba(12,50,80,0.55)"); k.globalAlpha = 1; k.fillStyle = g; k.fillRect(x - T, line, T * 2, T);
      // and lost in the water a little way down
      const f = k.createLinearGradient(0, line + T * 0.04, 0, line + T * 0.2); f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(1, "rgba(0,0,0,1)"); k.globalCompositeOperation = "destination-out"; k.fillStyle = f; k.fillRect(x - T, line, T * 2, T);
      k.restore();
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(cv, 0, 0); c.restore();
      c.save(); c.beginPath(); hexPath(c, hx, hy, T); c.clip(); c.lineWidth = Math.max(1, T * 0.016);
      for (let j = 0; j < 3; j++) {
        const p = (now * 0.35 + j / 3 + e.id * 0.17) % 1;
        c.strokeStyle = `rgba(225,248,255,${0.45 * (1 - p) * a})`; c.beginPath(); c.ellipse(x, line + T * 0.01, T * (0.4 + p * 0.3), T * (0.09 + p * 0.1), roll, 0, TAU); c.stroke();
      }
      // the bright line where it meets the water, lapping
      c.strokeStyle = `rgba(240,252,255,${0.7 * a})`; c.lineWidth = Math.max(1, T * 0.02); c.beginPath();
      for (let i = 0; i <= 12; i++) { const u = i / 12, px = x - T * 0.42 + u * T * 0.84, py = line + Math.sin(roll) * (px - x) + Math.sin(u * 9 + now * 3 + e.id) * T * 0.008; c[i ? "lineTo" : "moveTo"](px, py); }
      c.stroke(); c.restore();
      return true;
    };
    const put = (e: Ent) => { const [x, y, v] = pos(e); if (e.kind === "floe" && this.frost(c, e, x, y, look(e, v), now)) return; if (e.sealed && !this.isLaw(e)) { drawEnt(c, e, x, y, T, { ...look(e, v), t: 0 }); return; } if (v.alpha > 0.02) { if (isFlat(e) || e.kind === "croc" || !(ride(e, x, y, v.alpha) || wade(e, x, y, v.alpha))) drawEnt(c, e, x, y, T, look(e, v)); this.streaks(c, e, x, y, v, now); } };
    // the Apex breaking free: once it rises, the flower and whoever stands on it are drawn last, lifted
    const L = this.launch(now), rider = (e: Ent) => L.rising && (e.kind === "apex" || art.apex.has(e.x + "," + e.y));
    // (a door or gate last: shut, it lies over whatever shares its hex)
    const across = (e: Ent) => e.kind === "door" || e.kind === "gate";
    for (const over of [false, true]) for (const e of s.ents) if (across(e) === over && (isFlat(e) || e.kind === "croc") && e.kind !== "water" && e.kind !== "steam" && !rider(e)) put(e);
    this.drawSplashes(c, now);
    if (save.motes) drawColdFog(c, s, s.ents.filter((e) => !e.dead && !rider(e) && (e.kind === "ice" || e.kind === "floe" || has(e, Q.COLD)) && !(e.kind === "floe" && this.freezing.has(e.id)) && e.kind !== "tablet").map((e) => { const [x, y, v] = pos(e); return { x, y, id: e.id, flat: e.kind === "floe", hx: e.x, hy: e.y, a: v.alpha }; }), T, now);
    // a low creature inside a grating is drawn before the bars, so it shows between them, not on top of them
    const caged = (e: Ent) => !e.dead && !isFlat(e) && e.kind !== "croc" && e.kind !== "cat" && e.kind !== "steam" && !isTall(e) && tileAt(s, e.x, e.y) === GRILLE;
    for (const e of s.ents) if (caged(e) && !rider(e)) put(e);
    // light passes over whatever is low (a scarab, a cat), so that is drawn before the beams too. Glass is not: it bends
    // them; nor is a cat on a grating, which crouches on top of the bars
    const under = (e: Ent) => tileAt(s, e.x, e.y) !== GRILLE && !isFlat(e) && e.kind !== "croc" && !bodyTall(e) && !GLASS.has(e.kind);
    for (const e of s.ents.filter(under).sort((p, q) => p.y - q.y)) if (!rider(e)) put(e);
    this.lawPlace(c, now);
    this.shards(c, now, T);
    if (L.t >= 0) this.cracks(c, now, L);
    if (this.hover && tileAt(s, this.hover.x, this.hover.y) === FLOOR) { c.strokeStyle = "rgba(255,240,200,0.35)"; c.lineWidth = Math.max(1, T * 0.025); c.beginPath(); hexPath(c, this.cx(this.hover.x, this.hover.y), this.cy(this.hover.y), T * 0.92); c.stroke(); }
    const reach = (now - this.born) * 16 - 4;
    this.blocked(c, now, reach);
    this.beams(c, now, win, reach);
    if (this.stone) this.stone.over(c, ox, oy, T, (x, y) => tileAt(s, x, y), s.w, s.h);
    c.save(); this.spectra(c, reach); c.restore();
    if (marks) this.beamMarks(c, reach);
    this.drawHalos(c, now, false);
    const standing = s.ents.filter((e) => (!isFlat(e) && e.kind !== "croc") || e.kind === "steam").sort((p, q) => (p.kind === "steam" ? 1 : 0) - (q.kind === "steam" ? 1 : 0) || p.y - q.y);
    for (const e of standing) if (!rider(e) && !caged(e) && !under(e)) put(e);
    if (L.rising) this.liftOff(c, now, L, s.ents.filter(rider).sort((p, q) => (isFlat(q) ? 1 : 0) - (isFlat(p) ? 1 : 0) || p.y - q.y), put);
    this.drawHalos(c, now, true);
    this.flareUp(c, now);
    this.drawFlashes(c, now);
    this.ambient.drawAir(c, geo, now);
    this.particles(c, now, dt);

    if (this.rewind > 0.01) {
      c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = `rgba(110,150,255,${0.13 * this.rewind})`;
      c.beginPath(); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (tileAt(s, x, y) !== VOID) hexPath(c, this.cx(x, y), this.cy(y), T); c.fill(); c.restore();
      this.rewind = Math.max(0, this.rewind - dt * 7);
    }
    if (win > 0) this.glory(c, now, win);
    if (L.flash > 0) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = L.t < LAUNCH.white ? `rgba(255,250,235,${L.flash})` : `rgba(4,5,12,${L.flash})`; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); }
    this.ox = keepX;
  }

  // ------------------------------------------------------------ the Apex breaks free
  /** Where the launch has got to: t seconds since the win (or -1), how far the flower has risen, the flash at the end. */
  private launch(now: number) {
    const t = this.winAt >= 0 && art.apex.size ? now - this.winAt : -1;
    if (t < 0) return { t, rising: false, up: 0, k: 1, shake: 0, flash: 0, cx: 0, cy: 0 };
    let cx = 0, cy = 0;
    for (const a of art.apex) { const [x, y] = a.split(",").map(Number); cx += this.cx(x, y); cy += this.cy(y); }
    cx /= art.apex.size; cy /= art.apex.size;
    const p = Math.max(0, (t - LAUNCH.lift) / (LAUNCH.gone - LAUNCH.lift));
    const up = Math.pow(p, 2.3), k = 1 + 0.9 * up;
    const shake = Math.min(1, Math.max(0, (t - 0.6) / 1.2)) * (p > 0.85 ? 0.3 : 1);
    const flash = t < LAUNCH.gone ? 0 : t < LAUNCH.white ? (t - LAUNCH.gone) / (LAUNCH.white - LAUNCH.gone) : Math.min(1, 0.6 + (t - LAUNCH.white) * 1.2);
    return { t, rising: t >= LAUNCH.lift, up, k, shake, flash, cx, cy };
  }

  /** Broken ice still afloat on water that melted this turn: you have a moment to step off before the river takes it. */
  private shards(c: C, now: number, T: number) {
    for (const [id, m] of this.melted) {
      const w = this.s.ents.find((o) => o.id === id);
      if (!w || w.dead || w.kind !== "water" || this.s.turn !== m.turn) { this.melted.delete(id); continue; }
      const cx = this.cx(w.x, w.y), cy = this.cy(w.y), k = Math.min(1, (now - m.at) / 0.4), bob = Math.sin(now * 2.4 + id) * T * 0.008;
      c.save(); c.lineJoin = "round";
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + id * 0.7, r = T * (0.1 + 0.08 * k + (i % 2) * 0.05), px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * 0.6 + bob, sz = T * (0.11 - i * 0.012);
        c.beginPath(); c.moveTo(px - sz, py - sz * 0.2); c.lineTo(px - sz * 0.1, py - sz * 0.55); c.lineTo(px + sz * 0.9, py - sz * 0.1); c.lineTo(px + sz * 0.3, py + sz * 0.45); c.lineTo(px - sz * 0.7, py + sz * 0.35); c.closePath();
        c.fillStyle = "rgba(226,242,250,0.82)"; c.fill(); c.strokeStyle = "rgba(90,130,150,0.7)"; c.lineWidth = Math.max(1, T * 0.012); c.stroke();
        c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = Math.max(0.8, T * 0.008); c.beginPath(); c.moveTo(px - sz * 0.6, py - sz * 0.15); c.lineTo(px + sz * 0.2, py - sz * 0.35); c.stroke();
      }
      c.restore();
    }
  }

  /** Teal cracks race out across the floor from the flower's rim, then a dark hole is left where it stood. */
  private cracks(c: C, now: number, L: ReturnType<RoomView["launch"]>) {
    const T = this.T, grow = Math.min(1, Math.max(0, (L.t - 0.7) / 1.5));
    c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.sin(i * 7.3) * 0.2, len = T * (1.6 + 1.4 * ((Math.sin(i * 3.7) + 1) / 2)) * grow;
      let x = L.cx + Math.cos(a) * T * 1.35, y = L.cy + Math.sin(a) * T * 1.2;
      c.strokeStyle = `rgba(90,245,225,${0.55 * grow})`; c.lineWidth = Math.max(1, T * 0.035); c.beginPath(); c.moveTo(x, y);
      for (let j = 1; j <= 5; j++) { const q = a + Math.sin(i * 5.1 + j * 2.3) * 0.5; x += Math.cos(q) * len / 5; y += Math.sin(q) * len / 5; c.lineTo(x, y); }
      c.stroke();
    }
    if (L.rising) {
      // the hole it leaves, and the light pouring up out of it
      for (const a of art.apex) {
        const [x, y] = a.split(",").map(Number), hx = this.cx(x, y), hy = this.cy(y);
        c.globalCompositeOperation = "source-over"; c.fillStyle = "#020308"; c.beginPath(); hexPath(c, hx, hy, T * 0.98); c.fill();
        c.globalCompositeOperation = "lighter"; c.strokeStyle = `rgba(90,245,225,${0.7 + 0.3 * Math.sin(now * 20 + x)})`; c.lineWidth = Math.max(1, T * 0.03); c.stroke();
      }
      const top = L.cy - L.up * T * 14, g = c.createLinearGradient(0, L.cy, 0, top);
      g.addColorStop(0, "rgba(160,255,240,0.5)"); g.addColorStop(1, "rgba(255,250,220,0)");
      c.fillStyle = g; c.beginPath(); c.moveTo(L.cx - T * 1.3, L.cy); c.lineTo(L.cx + T * 1.3, L.cy); c.lineTo(L.cx + T * 1.3 * L.k, top); c.lineTo(L.cx - T * 1.3 * L.k, top); c.closePath(); c.fill();
    }
    c.restore();
  }

  /** The flower and its rider, torn free and rising towards the viewer, shedding stone as it goes. */
  private liftOff(c: C, now: number, L: ReturnType<RoomView["launch"]>, riders: Ent[], put: (e: Ent) => void) {
    const T = this.T, dy = -L.up * T * 14, j = L.shake * T * 0.03;
    // falling chips of casing
    c.save();
    for (let i = 0; i < 26; i++) {
      const born = LAUNCH.lift + (i / 26) * (LAUNCH.gone - LAUNCH.lift), age = L.t - born;
      if (age < 0 || age > 1.4) continue;
      const a = i * 2.39996, r = T * 1.3, ux = L.cx + Math.cos(a) * r * L.k, uy = L.cy + Math.sin(a) * r * 0.9 * L.k + dy * Math.min(1, born / L.t);
      const x = ux + Math.cos(a) * T * 0.6 * age, y = uy + T * 4.5 * age * age, s = T * (0.05 + 0.04 * ((i * 7) % 3)) * L.k;
      c.globalAlpha = Math.max(0, 1 - age / 1.4); c.fillStyle = i % 3 ? "#d8b06a" : "#7a5426";
      c.save(); c.translate(x, y); c.rotate(age * (3 + (i % 5))); c.fillRect(-s, -s * 0.7, s * 2, s * 1.4); c.restore();
    }
    c.globalAlpha = 1; c.restore();
    c.save();
    c.translate(L.cx + Math.sin(now * 83) * j, L.cy + dy + Math.cos(now * 71) * j); c.scale(L.k, L.k); c.translate(-L.cx, -L.cy);
    // its own light, so it reads against the dark as it climbs
    const g = c.createRadialGradient(L.cx, L.cy, 0, L.cx, L.cy, T * 2.6);
    g.addColorStop(0, "rgba(255,240,190,0.55)"); g.addColorStop(1, "rgba(255,220,140,0)");
    c.globalCompositeOperation = "lighter"; c.fillStyle = g; c.fillRect(L.cx - T * 2.6, L.cy - T * 2.6, T * 5.2, T * 5.2); c.globalCompositeOperation = "source-over";
    for (const e of riders) put(e);
    c.restore();
  }

  /** Work out what has just been said, what has just stopped being true, and whose name each beam now carries. */
  private read(now: number) {
    const { s } = this;
    this.readWords(now);
    const live = new Set<string>(), wearing = new Set<string>();
    for (const m of s.sentences) {
      const src = s.ents.find((e) => e.id === m.src)!;
      if (m.formed) for (const q of clauses(s, m)) {
        const key = `${m.src}:${q.noun}:${m.color}:${q.obj}`;
        live.add(key);
        const p = this.said.get(key);
        if (!p) {
          this.said.set(key, { src: m.src, x: src.x, y: src.y });
          if (!this.first) { this.formed.push(m.color); this.burst(src.x, src.y, 14, rgba(BEAM_RGB[m.color], 0.9), 1.3, { glow: true }); }
        } else { p.x = src.x; p.y = src.y; }
      }
      // the halo belongs to the first thing the tip finds
      m.subj.forEach((a, i) => {
        const tip = a.id !== undefined ? s.ents.find((e) => e.id === a.id) : this.tipTablet(m, a.noun!);
        if (!tip) return;
        const key = m.src + "/" + i; wearing.add(key);
        const h = this.halos.get(key), X = hexX(tip.x, tip.y), Y = hexY(tip.y);
        if (!h) this.halos.set(key, { x: X, y: Y, fx: src ? hexX(src.x, src.y) : X, fy: hexY(src.y), at: this.first ? now - 1 : now, id: tip.id, a: 1 });
        else if (h.id !== tip.id) { const [px, py] = this.haloAt(h, now); h.fx = px; h.fy = py; h.x = X; h.y = Y; h.at = now; h.id = tip.id; }
        else if (now - h.at > 0.35) { const v = this.vis.get(tip.id); h.x = v ? v.x : X; h.y = v ? v.y : Y; h.fx = h.x; h.fy = h.y; }
        else { h.x = X; h.y = Y; }
      });
    }
    for (const k of [...this.halos.keys()]) if (!wearing.has(k)) this.halos.delete(k);
    for (const [key, p] of [...this.said]) if (!live.has(key)) {
      this.said.delete(key);
      if (this.first) continue;
      this.lost++;
      // whatever stands at the end of the broken beam did it: show it
      const m = s.sentences.find((q) => q.src === p.src);
      const end = s.segs.find((g) => g.src === p.src && g.half === (m && !m.subj.length ? "tip" : "base") && g.din >= 0 && g.dout < 0);
      const body = m?.cutBy !== undefined ? s.ents.find((e) => e.id === m.cutBy) : end ? s.ents.find((e) => !e.dead && e.x === end.x && e.y === end.y && isTall(e) && e.kind !== "tablet") : undefined;
      if (body && !this.flashes.some((f) => f.id === body.id && now - f.at < 0.1)) this.flashes.push({ id: body.id, x: body.x, y: body.y, at: now });
    }
    this.first = false;
  }
  /**
   * Which crystals have found their word (the side their point looks), and since when. The light goes that way first;
   * only once the word is read does it run out of the flat end to look for the thing.
   */
  private readWords(now: number) {
    const { s } = this, found = new Set<number>();
    for (const m of s.sentences) if (m.obj.length) found.add(m.src);
    // through coloured glass a sentence is only listed once both its sides are read: look at the beam's end itself
    for (const q of s.segs) if (q.half === "base" && q.dout < 0 && q.din >= 0 && !found.has(q.src))
      if (s.ents.some((e) => !e.dead && e.kind === "tablet" && e.x === q.x && e.y === q.y && isSign(e.word!) === TAKES_SIGN.has(q.color))) found.add(q.src);
    for (const id of [...this.wordAt.keys()]) if (!found.has(id)) this.wordAt.delete(id);
    for (const id of found) if (!this.wordAt.has(id)) this.wordAt.set(id, this.first ? now - 9 : now);
  }
  private wordAt = new Map<number, number>();
  private tipTablet(m: Sentence, noun: string): Ent | undefined {
    for (const g of this.s.segs) if (g.src === m.src && g.half === "tip" && g.din >= 0 && g.dout < 0) { const e = this.s.ents.find((q) => !q.dead && q.x === g.x && q.y === g.y && (noun === "APEX" ? q.kind === "apex" : q.kind === "tablet" && q.word === noun)); if (e) return e; }
    return undefined;
  }
  /** How far a loose word, crystal, scarab or glass has stirred, 0..1: it lifts off the floor a little while someone who could push it stands beside it (`axis`: in line with its rail). */
  private nearness(e: Ent, now: number, loose = true, axis?: number): number {
    const v = this.vis.get(e.id)!, by = loose && this.s.ents.some((o) => !o.dead && o !== e && has(o, Q.I) && hexDist(o.x, o.y, e.x, e.y) === 1
      && (axis === undefined || [axis, axis + 3].some((d) => stepX(o.x, o.y, d) === e.x && stepY(o.y, d) === e.y)));
    const h = this.stir.get(e.id) ?? { k: 0, at: now }, dt = Math.min(0.1, now - h.at);
    h.k += ((by ? 1 : 0) - h.k) * Math.min(1, dt * 9); h.at = now; this.stir.set(e.id, h);
    return v.alpha < 1 ? 0 : h.k;
  }
  private stir = new Map<number, { k: number; at: number }>();
  /** The crystal in the floor's law while it has nothing to say: dulled toward the stone, and never moving. */
  private quietCv = document.createElement("canvas");
  private quietly(c: C, gem: Ent, x: number, y: number, T: number) {
    // drawn apart, dulled, then washed with the room's own floor colour
    const cv = this.quietCv, W = Math.ceil(T * 2.2), H = Math.ceil(T * 2.6), ax = W / 2, ay = H * 0.62;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const k = cv.getContext("2d")!;
    k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, W, H);
    k.filter = "saturate(0.85) brightness(0.9)";
    drawEnt(k, gem, ax, ay, T, { alpha: 1, t: 0 } as Look);
    k.filter = "none"; k.globalCompositeOperation = "source-atop";
    k.fillStyle = rgba(hexRGB(this.pal.floorA), 0.16); k.fillRect(0, 0, W, H);
    k.globalCompositeOperation = "source-over";
    c.drawImage(cv, x - ax, y - ay);
  }
  /** Which tablets a formed sentence is reading, and in what colour. */
  private tabletsLit(): Map<number, Color> {
    const out = new Map<number, Color>();
    for (const g of this.s.segs) if (g.formed && g.din >= 0 && g.dout < 0) for (const e of this.s.ents) if (!e.dead && e.kind === "tablet" && e.x === g.x && e.y === g.y) out.set(e.id, g.color);
    return out;
  }
  private haloAt(h: Halo, now: number): [number, number] {
    const k = Math.min(1, (now - h.at) / 0.32), e = k * k * (3 - 2 * k);
    return [h.fx + (h.x - h.fx) * e, h.fy + (h.y - h.fy) * e];
  }
  /** A ring on the floor round the subject: its far half behind the body, its near half in front. */
  private drawHalos(c: C, now: number, front: boolean) {
    const { T } = this;
    c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
    for (const [key, h] of this.halos) {
      const m = this.s.sentences.find((q) => q.src === +key.split("/")[0]);
      if (!m) continue;
      if (this.s.ents.some((e) => e.id === m.src && e.sealed)) continue;   // the room's own rules wear no ring
      const [hx, hy] = this.haloAt(h, now), x = this.ox + (hx + 0.5) * T, y = this.oy + (hy + HEX_H / 2) * T + T * 0.24;
      const a = m.formed ? 1 : 0.32, p = 0.8 + 0.2 * Math.sin(now * 3.4), rgb = BEAM_RGB[m.color];
      for (const [w, al] of [[0.14, 0.25], [0.05, 0.95]]) { c.strokeStyle = rgba(rgb.map((v) => Math.min(255, v + 60 * gain(m.color))) as RGB, al * a * p * (0.4 + 0.6 * gain(m.color))); c.lineWidth = T * w; c.beginPath(); c.ellipse(x, y, T * 0.42, T * 0.17, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); c.stroke(); }
      if (front) for (let k = 0; k < 3; k++) { const q = now * 1.6 + (k * TAU) / 3; if (Math.sin(q) < 0) continue; c.fillStyle = `rgba(255,255,255,${0.9 * a})`; c.beginPath(); c.arc(x + Math.cos(q) * T * 0.42, y + Math.sin(q) * T * 0.17, T * 0.025, 0, TAU); c.fill(); }
    }
    c.restore();
  }
  private drawFlashes(c: C, now: number) {
    this.flashes = this.flashes.filter((f) => now - f.at < 0.7);
    for (const f of this.flashes) {
      const k = (now - f.at) / 0.7, v = this.vis.get(f.id), x = this.ox + ((v?.x ?? f.x) + 0.5) * this.T, y = this.oy + ((v?.y ?? hexY(f.y)) + HEX_H / 2) * this.T;
      c.save(); c.globalAlpha = (1 - k) * Math.abs(Math.cos(k * 9)); c.strokeStyle = "#fff"; c.lineWidth = this.T * 0.06; c.shadowColor = "#fff"; c.shadowBlur = this.T * 0.2;
      c.beginPath(); hexPath(c, x, y, this.T * (0.86 + 0.25 * k)); c.stroke(); c.restore();
    }
  }
  /** Small signs that hang by a thing for the qualities the light has given it. The common ones show in the thing itself. */
  /** The rail a mirror slides on, laid over the floor as far as it can run each way (to a wall, water or something held fast), with a buffer at each end. It stays put as the mirror moves. */
  private mirrorRail(c: C, e: Ent) {
    const { s, T } = this, dir = e.rail!, open = (x: number, y: number) => { const t = tileAt(s, x, y); return t !== WALL && t !== VOID && !s.ents.some((o) => !o.dead && (o.kind === "water" || o.socket) && o.x === x && o.y === y); };
    const run = (d: number) => { const out: [number, number][] = []; let x = e.x, y = e.y; for (;;) { const nx = stepX(x, y, d), ny = stepY(y, d); if (!open(nx, ny)) return out; out.push([nx, ny]); x = nx; y = ny; } };
    const line = [...run(dir + 3).reverse(), [e.x, e.y] as [number, number], ...run(dir)];
    line.forEach(([x, y], i) => railHex(c, this.cx(x, y), this.cy(y), T, dir, [...(i === 0 ? [-1] : []), ...(i === line.length - 1 ? [1] : [])]));
  }
  private rail(c: C, s: State) {
    const T = this.T;
    c.save(); c.lineJoin = "round";
    for (const [w, col] of [[0.16, "rgba(20,12,4,0.55)"], [0.1, "#c99b4a"], [0.045, "#3a2a14"]] as const) {
      c.strokeStyle = col; c.lineWidth = T * w; c.beginPath(); s.rail.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](this.cx(x, y), this.cy(y))); c.stroke();
    }
    c.restore();
  }

  private shadows(c: C) {
    const { s, T } = this;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const i = y * s.w + x;
      if (s.dark[i]) { c.fillStyle = "rgba(12,6,28,0.55)"; c.beginPath(); hexPath(c, this.cx(x, y), this.cy(y), T); c.fill(); }
      if (s.uses.shadow && s.shade[i]) {
        c.fillStyle = s.shadeQ & Q.STOP ? "rgba(10,6,24,0.82)" : "rgba(10,6,24,0.5)"; c.beginPath(); hexPath(c, this.cx(x, y), this.cy(y), T * 0.97); c.fill();
        if (s.shadeQ & Q.STOP) { c.strokeStyle = "rgba(190,165,255,0.7)"; c.lineWidth = Math.max(1.5, T * 0.04); c.stroke(); }
      }
    }
    if (s.uses.shadow) return;
    // where the word SHADOW isn't in play, a shadow is only a softness behind a body
    const done = new Set<number>();
    for (const g of s.segs) {
      if (g.din < 0 || g.dout >= 0 || g.half === "night") continue;
      const k = (g.y * s.w + g.x) * 6 + g.din; if (done.has(k)) continue; done.add(k);
      if (!s.ents.some((e) => !e.dead && e.x === g.x && e.y === g.y && isTall(e))) continue;
      const nx = stepX(g.x, g.y, g.din), ny = stepY(g.y, g.din); if (tileAt(s, nx, ny) !== FLOOR) continue;
      const x = this.cx(g.x, g.y), y = this.cy(g.y), dx = VX[g.din], dy = VY[g.din], L = T * 1.5;
      const gr = c.createLinearGradient(x + dx * T * 0.2, y + dy * T * 0.2, x + dx * L, y + dy * L); gr.addColorStop(0, "rgba(6,4,14,0.4)"); gr.addColorStop(1, "rgba(6,4,14,0)"); c.fillStyle = gr;
      const w0 = T * 0.26, w1 = T * 0.42; c.beginPath(); c.moveTo(x - dy * w0, y + dx * w0); c.lineTo(x + dx * L - dy * w1, y + dy * L + dx * w1); c.lineTo(x + dx * L + dy * w1, y + dy * L - dx * w1); c.lineTo(x + dy * w0, y - dx * w0); c.closePath(); c.fill();
    }
  }

  private lightMap(now: number, win: number) {
    const { s } = this;
    const W = Math.ceil((s.w + 0.5 + PAD * 2) * LM), H = Math.ceil(((s.h - 1) * ROW + HEX_H + PAD * 2) * LM);
    if (this.lm.width !== W || this.lm.height !== H) { this.lm.width = W; this.lm.height = H; }
    const c = this.lm.getContext("2d")!, g = this.gloom;
    c.globalCompositeOperation = "source-over";
    if (this.alien > 0.45) {
      // each high floor has its own air: the Sanctum's pale light, the Sleepers' cold, the Engine's breath, the bridge's glow
      const [r, gg, bb] = this.air(now);
      c.fillStyle = `rgb(${r - 70 * g + 80 * win},${gg - 66 * g + 85 * win},${bb - 56 * g + 80 * win})`;
    } else c.fillStyle = `rgb(${158 - 70 * g + 80 * win},${146 - 66 * g + 85 * win},${156 - 56 * g + 80 * win})`;
    this.lmBase = c.fillStyle as string;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "lighter";
    const o = PAD * LM;
    const glow = (x: number, y: number, r: number, col: RGB, a: number) => { const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0)); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const f of this.stone?.feats ?? []) if (f.k === "lamp") glow(o + f.x * LM, o + f.y * LM, LM * 1.1, [255, 170, 80], 0.25);
    const quiet = this.sealedSrc();
    for (const q of s.segs) {
      if (q.half === "night" || quiet.has(q.src)) continue;
      const [x0, y0, xm, ym, x1, y1] = this.line(q, LM, o, o);
      const day = this.sunny(q);
      c.strokeStyle = day ? rgba(SUN, 0.22) : rgba(BEAM_RGB[q.color], gain(q.color) * (q.formed ? (q.half === "tip" ? 0.2 : 0.12) : q.half === "tip" && !this.wordAt.has(q.src) ? 0.012 : 0.07)); c.lineWidth = LM * (day ? 1.5 : q.half === "tip" ? 1.3 : 0.9);
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(xm, ym); c.lineTo(x1, y1); c.stroke();
    }
    for (const e of s.ents) {
      if (e.dead || e.sealed) continue;
      const v = this.vis.get(e.id)!, x = o + (v.x + 0.5) * LM, y = o + (v.y + HEX_H / 2) * LM;
      if (has(e, Q.GLOW) || e.kind === "barque") glow(x, y, LM * 2.4, [255, 206, 112], 0.85);
      else if (e.kind === "torch") glow(x, y, LM * 1.9, BEAM_RGB[e.color ?? "white"], 0.42);
      else if (e.kind === "shaft") glow(x, y, LM * 2.4, SUN, 0.6);
      else if (has(e, Q.HOT)) glow(x, y, LM * 1.6, [255, 130, 50], 0.45);
      else if (e.kind === "stair" && isWayOut(e)) glow(x, y, LM * 1.7, [255, 215, 120], 0.45);
      else if (e.kind === "crystal" && !(e.asleep && !e.awake)) glow(x, y, LM * 1.4, BEAM_RGB[e.awake ?? e.color ?? "clear"], 0.3);
      if (has(e, Q.I)) {
        // the torch: a wide warm pool and a hot core, both breathing with the flame
        const f = 1 + 0.07 * Math.sin(now * 13 + e.id) + 0.05 * Math.sin(now * 23.7) + 0.04 * Math.sin(now * 4.1 + e.id * 2) - (this.gutter ? 0.3 + 0.15 * Math.sin(now * 17) : 0);
        glow(x, y, LM * 4.4 * f, [255, 176, 96], 0.72 * f);
        glow(x, y, LM * 2.2 * f, [255, 214, 150], 0.4 * f);
      }
    }
  }

  /** The colour of the air on the high floors, which the light map starts from. */
  private air(now: number): RGB {
    const K: [number, RGB][] = [[0.45, [158, 146, 156]], [0.55, [166, 162, 170]], [0.7, [128, 148, 178]], [0.85, [132, 132, 140]], [0.95, [140, 150, 172]], [1, [136, 158, 170]]];
    let out: RGB = K[K.length - 1][1];
    for (let i = 1; i < K.length; i++) if (this.alien <= K[i][0]) { const [a0, c0] = K[i - 1], [a1, c1] = K[i], u = (this.alien - a0) / (a1 - a0); out = c0.map((v, j) => v + (c1[j] - v) * u) as RGB; break; }
    // the Engine breathes: the room brightens and warms as it draws breath, and sinks back
    const e = Math.max(0, 1 - Math.abs(this.alien - 0.85) / 0.08);
    if (e > 0) { const b = Stone.breath(now), m = (lo: number, hi: number) => 1 + e * (lo - 1 + (hi - lo) * b); out = [out[0] * m(0.84, 0.98), out[1] * m(0.84, 1.08), out[2] * m(0.86, 1.08)]; }
    return out.map(Math.round) as RGB;
  }

  /** A beam's path inside its hex: in at one edge, through the centre, out at another. */
  private line(q: Seg, T: number, ox: number, oy: number): number[] {
    const cx = ox + (hexX(q.x, q.y) + 0.5) * T, cy = oy + (hexY(q.y) + HEX_H / 2) * T;
    let x0 = cx, y0 = cy, x1 = cx, y1 = cy;
    if (q.din >= 0) { x0 = cx - VX[q.din] * T * 0.5; y0 = cy - VY[q.din] * T * 0.5; }
    if (q.dout >= 0) { x1 = cx + VX[q.dout] * T * 0.5; y1 = cy + VY[q.dout] * T * 0.5; }
    return [x0, y0, cx, cy, x1, y1];
  }

  /**
   * Where a beam is cut by something tall, the light breaks on its face and a shadow falls behind it,
   * so a rock in a beam reads at a glance as a wall to light, and a scarab under one plainly doesn't.
   */
  private blocked(c: C, now: number, reach: number) {
    const { s, T } = this;
    for (const q of s.segs) {
      if (q.din < 0 || q.dout >= 0 || q.n === 0 || q.half === "night" || s.ents.some((o) => o.id === q.src && o.sealed)) continue;
      const kindle = Math.max(0, Math.min(1, reach - q.n)); if (kindle <= 0) continue;
      const e = s.ents.find((o) => !o.dead && o.x === q.x && o.y === q.y && isTall(o) && o.kind !== "tablet" && o.kind !== "crystal");
      if (!e) continue;
      // how far the shade runs before a wall: up to two and a half hexes
      let n = 0, x = q.x, y = q.y;
      while (n < 3) { const nx = stepX(x, y, q.din), ny = stepY(y, q.din); const t = tileAt(s, nx, ny); if (t === WALL || t === VOID) break; x = nx; y = ny; n++; }
      // a stair lies open in the floor: its shade starts at its far edge, and leaves the steps to be seen
      const from = e.kind === "stair" ? T * 0.49 : 0, len = Math.min(2.5, n + 0.45) * T; if (len < T * 0.5 + from) continue;
      const v = this.vis.get(e.id), cx = this.ox + ((v?.x ?? hexX(q.x, q.y)) + 0.5) * T, cy = this.oy + ((v?.y ?? hexY(q.y)) + HEX_H / 2) * T;
      const dx = VX[q.din], dy = VY[q.din], px = -dy, py = dx, w0 = T * 0.34, w1 = T * 0.5;
      const g = c.createLinearGradient(cx, cy, cx + dx * len, cy + dy * len);
      g.addColorStop(0, `rgba(10,6,2,${0.72 * kindle})`); g.addColorStop(0.6, `rgba(10,6,2,${0.36 * kindle})`); g.addColorStop(1, "rgba(12,7,3,0)");
      c.save(); c.fillStyle = g; c.beginPath();
      c.moveTo(cx + dx * from + px * w0, cy + dy * from + py * w0); c.lineTo(cx + dx * len + px * w1, cy + dy * len + py * w1);
      c.lineTo(cx + dx * len - px * w1, cy + dy * len - py * w1); c.lineTo(cx + dx * from - px * w0, cy + dy * from - py * w0); c.closePath(); c.fill();
      // and the light splashes on the face it hits
      const col = q.half === "fire" ? [255, 150, 60] as RGB : this.sunny(q) ? SUN : q.half === "plain" ? [255, 236, 190] as RGB : BEAM_RGB[q.color];
      const fx = cx - dx * T * 0.28, fy = cy - dy * T * 0.28, r = T * (0.3 + 0.03 * Math.sin(now * 9 + q.src));
      const hg = c.createRadialGradient(fx, fy, 0, fx, fy, r); hg.addColorStop(0, rgba(col, 0.55 * kindle * gain(q.color))); hg.addColorStop(1, rgba(col, 0));
      c.globalCompositeOperation = "lighter"; c.fillStyle = hg; c.beginPath(); c.arc(fx, fy, r, 0, TAU); c.fill();
      c.restore();
    }
  }

  /** The rules built under the room, but for the floor's law: these burn at full strength and never move, and that one is alive. */
  private sealedSrc(): Set<number> { return new Set(this.s.ents.filter((e) => e.sealed && !this.isLaw(e)).map((e) => e.id)); }
  private isLaw(e: Ent) { const l = this.s.law; return !!l?.on && !!e.sealed && e.y === l.y && e.x >= l.x && e.x < l.x + 3; }
  /** The place of the floor's law. While no law stands: two empty sockets, and a white crystal with nothing to say. While
   *  one does: the same places, with a white light breathing round its stones, since it was white light that wrote it. */
  private lawPlace(c: C, now: number) {
    const l = this.s.law, { T } = this; if (!l) return;
    if (l.on) {
      const y = this.cy(l.y), k = 0.75 + 0.25 * Math.sin(now * 1.3);
      c.save(); c.globalCompositeOperation = "lighter"; c.lineJoin = "round";
      for (const x of [this.cx(l.x, l.y), this.cx(l.x + 2, l.y)]) for (const [r, w, a] of [[0.53, 0.16, 0.13], [0.5, 0.09, 0.28], [0.485, 0.035, 0.85]]) {
        c.strokeStyle = `rgba(232,240,255,${a * k})`; c.lineWidth = Math.max(1, T * w); c.beginPath(); c.roundRect(x - r * T, y - r * T, r * T * 2, r * T * 2, r * T * 0.4); c.stroke();
      }
      c.restore(); return;
    }
    const y = this.cy(l.y), a = 0.34 + 0.12 * Math.sin(now * 1.3);
    for (const x of [this.cx(l.x, l.y), this.cx(l.x + 2, l.y)]) {
      const r = T * 0.4, g = c.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, "rgba(2,3,9,0.92)"); g.addColorStop(1, "rgba(20,24,38,0.85)");
      c.fillStyle = g; c.beginPath(); c.roundRect(x - r, y - r, r * 2, r * 2, r * 0.32); c.fill();
      c.strokeStyle = `rgba(232,240,255,${a})`; c.lineWidth = Math.max(1, T * 0.035); c.stroke();
    }
    const gem = { id: -7, kind: "crystal", color: "white", x: l.x + 1, y: l.y, dir: 0, props: 0, neg: 0, given: 0, socket: true, sealed: true } as Ent;
    c.save(); c.globalAlpha = 0.6; this.quietly(c, gem, this.cx(l.x + 1, l.y), y, T); c.restore();
  }

  /** After `told`: the light of the room's own sentences swells over their stones, and a spark runs from the thing named,
   *  through the crystal, to the word. Steps in quick succession keep it up instead of making it blink. */
  private flareUp(c: C, now: number) {
    const { T } = this, since = now - this.told;
    this.flare += ((since < 0.3 ? 1 : 0) - this.flare) * Math.min(1, this.dtLast * (since < 0.3 ? 16 : 3.5));
    if (this.flare < 0.01) return;
    c.save(); c.globalCompositeOperation = "lighter";
    const soft = (x: number, y: number, rx: number, ry: number, col: RGB, a: number) => {
      c.save(); c.translate(x, y); c.scale(rx, ry);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.55, rgba(col, a * 0.55)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
    };
    for (const e of this.s.ents) if (e.kind === "crystal" && e.sealed && !e.dead) {
      const x = this.cx(e.x, e.y), y = this.cy(e.y), col = BEAM_RGB[e.color ?? "red"];
      soft(x, y, T * 2.5, T * 1.15, col, 0.42 * this.flare);
      const u = since / 0.55; if (u < 1) soft(x + (2 * u - 1) * T * 1.1, y, T * 0.5, T * 0.32, [255, 236, 214], 0.7 * Math.sin(u * Math.PI));
    }
    c.restore();
  }

  private beams(c: C, now: number, win: number, reach: number) {
    const { s, T } = this;
    const quiet = this.sealedSrc();
    c.save();
    for (const q of s.segs) if (quiet.has(q.src) && q.half !== "night") {
      // a rule of the room: a steady line at full strength with a small glow round it, as true as any light in the room
      const [x0, y0, xm, ym, x1, y1] = this.line(q, T, this.ox, this.oy);
      c.globalCompositeOperation = "source-over"; c.lineCap = "round";
      const wide = T * (q.half === "tip" ? 0.09 : 0.06);
      for (const [w, a] of [[wide * 3.4, 0.16], [wide * 2, 0.26], [wide, 1]]) { c.strokeStyle = rgba(BEAM_RGB[q.color], (q.formed ? 1 : 0.35) * a); c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(xm, ym); c.lineTo(x1, y1); c.stroke(); }
    }
    for (const q of s.segs) {
      if (quiet.has(q.src)) continue;
      const kindle = Math.max(0, Math.min(1, reach - q.n)); if (kindle <= 0) continue;
      const [x0, y0, xm, ym, x1, y1] = this.line(q, T, this.ox, this.oy);
      const path = () => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(xm, ym); c.lineTo(x1, y1); };
      if (q.half === "night") {
        c.globalCompositeOperation = "source-over"; c.strokeStyle = `rgba(14,8,34,${0.85 * kindle})`; c.lineWidth = T * 0.42; path(); c.stroke();
        const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / d) * T * 0.21, ny = ((x1 - x0) / d) * T * 0.21;
        c.strokeStyle = rgba(GOLD, 0.8 * kindle); c.lineWidth = Math.max(1, T * 0.022); for (const k of [-1, 1]) { c.beginPath(); c.moveTo(x0 + nx * k, y0 + ny * k); c.lineTo(x1 + nx * k, y1 + ny * k); c.stroke(); }
        continue;
      }
      c.globalCompositeOperation = "lighter";
      const day = this.sunny(q), col = (day ? SUN : BEAM_RGB[q.color]).map((v) => Math.round(v + (255 - v) * win)) as RGB, tip = q.half === "tip", fire = q.half === "fire", plain = q.half === "plain";
      // the word is looked for first: until it is read, the side toward the thing is only a faint dotted trace, there to
      // plan by; when it is read that side runs out from the crystal, hex by hex, and the word's side burns steadily
      const word = this.wordAt.get(q.src), aims = tip && !q.formed;
      if (aims && (word === undefined || (now - word) * 22 < q.n)) {
        c.strokeStyle = rgba(col, 0.3 * kindle); c.lineCap = "round"; c.lineWidth = Math.max(1, T * 0.028); c.setLineDash([0.01, T * 0.17]); path(); c.stroke(); c.setLineDash([]);
        continue;
      }
      const seeks = !plain && !fire && !q.formed && (tip || word === undefined);
      const sput = !seeks ? (q.formed || plain || fire ? 1 : 0.8) : 0.5 + 0.16 * Math.sin(now * 23 + q.src) * Math.sin(now * 7.3 + q.src * 2), a = sput * kindle;
      // the band of glow; the subject's half is wide, the object's half is thin and hard
      const hued = HUED.has(q.color) && !fire;
      // (a coloured band is solid, not a glow: drawn as wide as the white one it looks far fatter)
      const band = tip ? (hued ? 0.23 : 0.36) : fire ? 0.5 : day ? 0.46 : plain ? (hued ? 0.2 : 0.3) : hued ? 0.13 : 0.16;
      if (day) { this.daylight(c, q, [x0, y0, xm, ym, x1, y1], a, now); continue; }
      c.lineCap = "butt"; c.lineJoin = "round";
      // light only added to pale lit stone goes white, whatever its colour (and blue on the cold high floors), and here
      // the colour is the verb: the beam's own hue is laid down first, over the stone, and the light added to that
      const under = hued ? 0.5 * gain(q.color) : 0.2 * Math.max(0, Math.min(1, (this.alien - 0.6) * 8));
      if (under > 0) {
        c.globalCompositeOperation = "source-over"; c.strokeStyle = rgba(col, under * a); c.lineWidth = T * band * 0.85; path(); c.stroke();
        c.globalCompositeOperation = "lighter";
      }
      const g = plain ? 0.82 : fire ? 1 : gain(q.color);   // (a lamp's plain light, a little softer)
      c.strokeStyle = rgba(col, 0.1 * a * g); c.lineWidth = T * (band + 0.2); path(); c.stroke();
      c.strokeStyle = rgba(col, (tip ? 0.24 : 0.2) * a * g); c.lineWidth = T * band; path(); c.stroke();
      if (seeks) { c.setLineDash([T * 0.13, T * 0.12]); c.lineDashOffset = -now * T * 0.2; }   // (out from the crystal, looking)
      this.texture(c, q, [x0, y0, xm, ym, x1, y1], col, a, now, tip ? 0.1 : 0.055, path);
      c.globalCompositeOperation = "lighter";
      c.setLineDash([]);
      // motes run with the arrow: from the thing named, in at the crystal's base, and out of its point to the word
      // (the engine's halves keep their old names: "tip" is the side toward the thing, "base" the side toward the word)
      if (!plain) {
        const len = [Math.hypot(xm - x0, ym - y0), Math.hypot(x1 - xm, y1 - ym)], tot = len[0] + len[1];
        for (let m = 0; m < 2 && tot > 1; m++) {
          let u = (now * 0.8 + m * 0.5 + q.src * 0.3) % 1; if (q.half === "tip") u = 1 - u;
          const d = u * tot, w = d < len[0] ? [x0 + ((xm - x0) * d) / (len[0] || 1), y0 + ((ym - y0) * d) / (len[0] || 1)] : [xm + ((x1 - xm) * (d - len[0])) / (len[1] || 1), ym + ((y1 - ym) * (d - len[0])) / (len[1] || 1)];
          c.fillStyle = `rgba(255,255,255,${0.85 * a * g})`; c.beginPath(); c.arc(w[0], w[1], T * (q.formed ? 0.032 : 0.02), 0, TAU); c.fill();
        }
      }
    }
    c.restore();
  }

  /**
   * A shaft of daylight across the floor: broad and soft, pale gold rather than a lamp's white line, its edges
   * feathered, slow bright bars drifting through it and dust turning over in it.
   */
  private daylight(c: C, q: Seg, p: number[], a: number, now: number) {
    const T = this.T, [x0, y0, xm, ym, x1, y1] = p, path = () => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(xm, ym); c.lineTo(x1, y1); };
    c.lineCap = "butt"; c.lineJoin = "round";
    for (const [w, al] of [[0.8, 0.035], [0.6, 0.045], [0.42, 0.06], [0.24, 0.07]]) { c.strokeStyle = rgba(SUN, al * a); c.lineWidth = T * w; path(); c.stroke(); }
    c.strokeStyle = `rgba(255,244,210,${0.28 * a})`; c.lineWidth = Math.max(1, T * 0.03); path(); c.stroke();
    // the drifting bars and the dust, along each half of the hex
    for (const [ax, ay, bx, by] of [[x0, y0, xm, ym], [xm, ym, x1, y1]]) {
      const L = Math.hypot(bx - ax, by - ay); if (L < 1) continue;
      const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux;
      for (let k = 0; k < 2; k++) {
        const u = ((now * 0.06 + k * 0.5 + q.n * 0.37 + (ax + ay) / T * 0.13) % 1) * L, px = ax + ux * u, py = ay + uy * u, h = T * 0.26, f = 0.5 + 0.5 * Math.sin(now * 0.7 + k * 2 + q.n);
        const g = c.createLinearGradient(px - ux * T * 0.08, py - uy * T * 0.08, px + ux * T * 0.08, py + uy * T * 0.08); g.addColorStop(0, rgba(SUN, 0)); g.addColorStop(0.5, rgba(SUN, 0.13 * f * a)); g.addColorStop(1, rgba(SUN, 0));
        c.fillStyle = g; c.beginPath(); c.moveTo(px + nx * h - ux * T * 0.1, py + ny * h - uy * T * 0.1); c.lineTo(px + nx * h + ux * T * 0.06, py + ny * h + uy * T * 0.06); c.lineTo(px - nx * h + ux * T * 0.1, py - ny * h + uy * T * 0.1); c.lineTo(px - nx * h - ux * T * 0.06, py - ny * h - uy * T * 0.06); c.closePath(); c.fill();
      }
      if (!save.motes) continue;
      for (let k = 0; k < 3; k++) {
        const sd = q.x * 7.1 + q.y * 3.3 + k * 1.9 + (ax === x0 ? 0 : 5), u = ((now * 0.03 * (0.5 + (k % 2)) + Math.sin(sd) * 0.5 + 0.5) % 1) * L, o = Math.sin(now * 0.5 + sd * 2) * T * 0.17;
        const tw = 0.3 + 0.7 * Math.max(0, Math.sin(now * (1.2 + k * 0.4) + sd * 3)) ** 3;
        c.fillStyle = `rgba(255,248,220,${0.85 * tw * a})`; c.beginPath(); c.arc(ax + ux * u + nx * o, ay + uy * u + ny * o - Math.sin(now * 0.3 + sd) * T * 0.03, Math.max(0.7, T * 0.013), 0, TAU); c.fill();
      }
    }
  }

  /** The colour-blind aid: every third hex of a beam carries its colour's mark, where nothing stands on it. */
  private beamMarks(c: C, reach: number) {
    const { s, T } = this, done = new Set<number>();
    for (const q of s.segs) {
      if (q.n % 3 !== 2 || q.din < 0 || q.dout < 0) continue;
      if (q.half === "plain" && q.color === "white") continue;   // plain white light is the uncoloured light
      const kindle = Math.max(0, Math.min(1, reach - q.n)); if (kindle <= 0) continue;
      const i = q.y * s.w + q.x; if (done.has(i)) continue;
      if (s.ents.some((e) => !e.dead && e.x === q.x && e.y === q.y && e.kind !== "water" && e.kind !== "floe" && e.kind !== "plate")) continue;
      done.add(i);
      const col = q.half === "night" ? "night" : q.half === "fire" ? "fire" : q.color;
      colorMark(c, col, this.cx(q.x, q.y), this.cy(q.y), T * 0.13, kindle * (q.formed || q.half !== "tip" && q.half !== "base" ? 1 : 0.85));
    }
  }

  /** Where a splitting prism parts white light, the colours fan out of the glass as one soft spread, red through green
   *  to blue, before they settle into their three rays. */
  private spectra(c: C, reach: number) {
    const hsl = (h: number): RGB => { const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (0.55 - 0.45 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
    const { s, T } = this;
    for (const e of s.ents) {
      if (e.dead || e.kind !== "splitter") continue;
      const rays = s.segs.filter((q) => q.src === e.id && q.din < 0 && q.half === "plain" && q.dout >= 0);
      if (rays.length < 2) continue;
      const k = Math.max(0, Math.min(1, reach - 0.5)); if (k <= 0) continue;
      const cx = this.cx(e.x, e.y), cy = this.cy(e.y);
      // the rays' directions on screen, and their colours, in the order the glass sends them
      const at = (q: Seg) => (q.dout * Math.PI) / 3;   // E, SE, SW, W, NW, NE: 60 degrees apart, clockwise on screen
      const ORDER = ["red", "green", "blue"];
      const lit = rays.filter((q) => ORDER.includes(q.color)).sort((a, b) => ORDER.indexOf(a.color) - ORDER.indexOf(b.color));
      if (lit.length < 2) continue;
      const a0 = at(lit[0]), a2 = at(lit[lit.length - 1]);
      let span = a2 - a0; while (span > Math.PI) span -= TAU; while (span < -Math.PI) span += TAU;
      const R = T * 1.25, N = 36, cols = lit.map((q) => BEAM_RGB[q.color]);
      // painted on, not added: the floor around a lamp is already near white
      c.globalCompositeOperation = "source-over";
      for (let i = 0; i < N; i++) {
        const f = (i + 0.5) / N, g = f * (cols.length - 1), j = Math.min(cols.length - 2, Math.floor(g)), u = g - j;
        // a true spectrum between the outer rays: red through orange, yellow and green to cyan and blue
        const hue = lit[0].color === "red" && lit[lit.length - 1].color === "blue" ? 4 + f * 226 : -1;
        const col = hue >= 0 ? hsl(hue) : cols[j].map((v, n) => Math.round(v + (cols[j + 1][n] - v) * u)) as RGB;
        const s0 = a0 + span * (i / N), s1 = a0 + span * ((i + 1) / N);
        // rings of the colour, fading as they spread
        const lo = Math.min(s0, s1), hi = Math.max(s0, s1) + 0.004, RINGS = 6;
        for (let r = 0; r < RINGS; r++) {
          const r0 = T * 0.1 + (R - T * 0.1) * (r / RINGS), r1 = T * 0.1 + (R - T * 0.1) * ((r + 1) / RINGS);
          c.fillStyle = rgba(col, 0.62 * k * (1 - r / RINGS) ** 1.4);
          c.beginPath(); c.arc(cx, cy, r1, lo, hi); c.arc(cx, cy, r0, hi, lo, true); c.closePath(); c.fill();
        }
      }
      c.globalCompositeOperation = "lighter";
    }
  }

  /** The core line, in its colour's own texture, so that no two verbs need telling apart by hue. (Arrows run as the
   *  crystal points: from the thing named, through it, to the word.) */
  private texture(c: C, q: Seg, p: number[], col: RGB, a: number, now: number, w: number, path: () => void) {
    const T = this.T, on = q.formed, hued = HUED.has(q.color) && q.half !== "fire";
    // a coloured core is painted over what is under it, not added to it, or it too would go white on pale stone. An
    // unbroken one is the true colour; dots, chevrons and dashes are a pale tint of it, to be seen on their own band
    const solid = on && (q.color === "red" || q.half === "plain");
    if (hued) c.globalCompositeOperation = "source-over";
    c.strokeStyle = c.fillStyle = rgba(col.map((v) => (!hued ? Math.min(255, v + 50) : solid ? v : Math.round(v + (255 - v) * (q.color === "yellow" ? 0.95 : 0.62)))) as RGB, (q.color === "green" && !hued ? 0.72 : q.half === "plain" ? 0.82 : 0.95) * a); c.lineWidth = T * w;
    const along = (step: number, f: (x: number, y: number, ux: number, uy: number) => void) => { for (const [ax, ay, bx, by] of [[p[0], p[1], p[2], p[3]], [p[2], p[3], p[4], p[5]]]) { const L = Math.hypot(bx - ax, by - ay); if (L < 1) continue; const ux = (bx - ax) / L, uy = (by - ay) / L; for (let d = step / 2; d < L; d += step) f(ax + ux * d, ay + uy * d, ux, uy); } };
    if (!on || q.half === "plain" || q.color === "red" || q.color === "fire" || q.color === "clear") { path(); c.stroke(); if (on) { c.strokeStyle = `rgba(255,255,255,${(q.half === "plain" ? 0.5 : 0.7) * a})`; c.lineWidth = Math.max(1, T * w * 0.3); path(); c.stroke(); } return; }
    if (q.color === "green") along(T * 0.125, (x, y) => { c.beginPath(); c.arc(x, y, T * w * 0.75, 0, TAU); c.fill(); });
    else if (q.color === "blue") { c.lineWidth = T * w * 0.55; const s = q.half === "tip" ? -1 : 1; along(T * 0.166, (x, y, ux, uy) => { const h = T * w * 1.2; c.beginPath(); c.moveTo(x - ux * h * s - uy * h, y - uy * h * s + ux * h); c.lineTo(x + ux * h * 0.6 * s, y + uy * h * 0.6 * s); c.lineTo(x - ux * h * s + uy * h, y - uy * h * s - ux * h); c.stroke(); }); }
    else if (q.color === "yellow") { c.setLineDash([T * 0.166, T * 0.0835]); path(); c.stroke(); c.setLineDash([]); }
    else { c.globalAlpha = 0.7 + 0.3 * Math.sin(now * 11 + q.n * 1.7); path(); c.stroke(); c.globalAlpha = 1; }
  }

  private particles(c: C, now: number, dt: number) {
    const T = this.T, keep: Particle[] = [];
    if (save.motes && this.parts.length < 300 && Math.random() < 0.07) this.parts.push({ x: Math.random() * this.s.w, y: Math.random() * this.s.h * ROW, vx: (Math.random() - 0.5) * 0.08, vy: -0.03, life: 0, max: 5, size: 0.012, color: "rgba(255,236,200,0.35)", glow: true, mote: true, tint: 0 });
    for (const p of this.parts) {
      p.life += dt; if (p.life >= p.max) continue;
      p.vy += (p.grav ?? 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 1.5; if (!p.grav) p.vy *= 1 - dt * 1.5;
      c.globalAlpha = Math.sin((p.life / p.max) * Math.PI); c.globalCompositeOperation = p.glow ? "lighter" : "source-over"; c.fillStyle = p.color;
      let r = Math.max(0.6, p.size * T);
      if (p.mote) {
        // a speck that drifts into a beam lights up in its colour, and goes back to grey dust when it drifts out
        const hit = this.beamNear(p.x, p.y);
        if (hit) p.rgb = hit;
        p.tint = (p.tint ?? 0) + ((hit ? 1 : 0) - (p.tint ?? 0)) * Math.min(1, dt * 4);
        if (p.tint > 0.02 && p.rgb) { c.fillStyle = rgba(p.rgb.map((v) => Math.min(255, v + 70)) as RGB, 0.35 + 0.55 * p.tint); r *= 1 + 0.5 * p.tint; }
      }
      c.beginPath(); c.arc(this.ox + p.x * T, this.oy + p.y * T, r, 0, TAU); c.fill(); keep.push(p);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; this.parts = keep;
  }

  /** The colour of the beam passing within a speck's width of (x, y) (room units), if any: the room's own sealed
   *  rules and night beams give no light to catch. */
  private beamNear(x: number, y: number): RGB | null {
    const s = this.s, row = Math.round((y - HEX_H / 2) / ROW), col = Math.round(x - 0.5 - (row & 1 ? 0.5 : 0));
    if (row < 0 || row >= s.h || col < 0 || col >= s.w) return null;
    for (const q of s.segs) {
      if (q.x !== col || q.y !== row || q.half === "night") continue;
      if (s.ents.some((e) => e.id === q.src && e.sealed)) continue;
      const p = this.line(q, 1, 0, 0);
      for (let i = 0; i < 4; i += 2) {
        const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
        const u = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
        if (Math.hypot(x - ax - dx * u, y - ay - dy * u) < (q.half === "tip" || q.half === "plain" ? 0.17 : 0.11)) return this.sunny(q) ? SUN : q.half === "fire" ? [255, 150, 60] : q.half === "plain" && q.color === "white" ? [255, 236, 190] : BEAM_RGB[q.color];
      }
    }
    return null;
  }

  /** How much a box on the screen (its middle, its size) would cover of what matters: VYSE, whatever is I and the ways out most. */
  covers(x: number, y: number, w: number, h: number, but = -1): number {
    const T = this.T; let sum = 0;
    for (const e of this.s.ents) {
      if (e.dead || e.sealed || e.id === but) continue;
      const v = this.vis.get(e.id), ex = v ? this.ox + (v.x + 0.5) * T : this.cx(e.x, e.y), ey = v ? this.oy + (v.y + HEX_H / 2) * T : this.cy(e.y), r = T * 0.42;
      const ox = Math.min(x + w / 2, ex + r) - Math.max(x - w / 2, ex - r), oy = Math.min(y + h / 2, ey + r) - Math.max(y - h / 2, ey - (e.kind === "vyse" ? r * 1.7 : r));
      if (ox <= 0 || oy <= 0) continue;
      sum += ((ox * oy) / (4 * r * r)) * (e.kind === "vyse" || e.kind === "stair" || e.kind === "apex" || has(e, Q.I) ? 6 : e.kind === "water" || e.kind === "plate" ? 1 : 2.5);
    }
    // and a little for every hex of a beam it would hide
    for (const g of this.s.segs) if (!this.s.ents.some((e) => e.id === g.src && e.sealed) && Math.abs(this.cx(g.x, g.y) - x) < w / 2 && Math.abs(this.cy(g.y) - y) < h / 2) sum += 0.5;
    return sum;
  }
  /** What is I and fixed where it is, or told to STOP, tries to go too: it strains that way, and stays. */
  strain(dir: Dir) { for (const e of this.s.ents) if (!e.dead && !e.sealed && has(e, Q.I) && (isRooted(e) || isStopped(e))) { const v = this.vis.get(e.id); if (v && v.bump < 0.2) { v.bump = 0.75; v.bdir = dir; } } }
  /** Where he went out, on the screen. */
  get wonAt(): [number, number] { return [this.cx(this.winX, this.winY), this.cy(this.winY)]; }

  private glory(c: C, now: number, win: number) {
    const T = this.T; c.save(); c.globalCompositeOperation = "lighter"; c.translate(this.cx(this.winX, this.winY), this.cy(this.winY)); c.rotate(now * 0.35);
    const ra = Math.sin(Math.min(1, (now - this.winAt) / 2.2) * Math.PI);
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12); const len = T * (2.2 + 1.6 * Math.sin(now * 2 + i * 1.7)) * (0.4 + win), g = c.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, `rgba(255,232,160,${0.5 * ra})`); g.addColorStop(1, "rgba(255,232,160,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(len, -len * 0.07); c.lineTo(len, len * 0.07); c.closePath(); c.fill();
    }
    c.restore();
  }
}
