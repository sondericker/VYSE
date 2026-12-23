// The shared kit of the journal murals: the paint box, the order marks, figures, light and words, things, the walls,
// the registers, the panel registry (PANELS) and the placeholder. The painters themselves live one file per chapter:
// journal-grammar.ts, journal-turn.ts, journal-light.ts, journal-matter.ts; src/render/journal.ts gathers them.
//
//
// A painter is { paint(c, b, t), live? }:
//   c  the canvas to paint on;
//   b  the panel's box in pixels: { x, y, w, h, s }, where s is pixels per book unit (the notebook is 940 x 610
//      book units; a slot's size in book units is its rect in journal-order.ts). Paint inside the box; it is
//      clipped to it. Design in book units and multiply by b.s, or work in fractions of b.w and b.h.
//   t  seconds, for a painter that moves.
//   live: false (the default) paints once into a cached picture, with t = 0; true repaints every frame while
//      the notebook shows it, so keep a live painter cheap.
//
// The panel's ground is already bare plaster; the frame, registers, ground lines and order arrows are drawn
// around it by src/ui/journal.ts. Murals: flat colour, black outlines, figures in profile, the beam colours of
// src/render/theme.ts (BEAM) for the colours of light. No words, no letters, no numerals but Egyptian ones.
//
// The painting is the halls' own (src/render/mural.ts lends its people, beasts and borders), at the bottom of the
// pyramid where the paint is still Egyptian, with now and then something from higher up slipped in: an eye too
// many, a teal glint, a finger too long. Never the subject; the subject is always the order of things.
import { BEAM, TEAL, hashText, mixHex, rgba, rng } from "./theme";
import { MURAL, MuralG, MuralWho, muralTools } from "./mural";
import { drawSign } from "./pieces";
import type { Sign } from "../core/words";
import { REGISTERS, SLOT_BY_ID, isFilled, type Chapter } from "../ui/journal-order";

export type C = CanvasRenderingContext2D;
export interface Box { x: number; y: number; w: number; h: number; s: number }
export interface Painter { paint: (c: C, b: Box, t: number) => void; live?: boolean }

/** The mural's paint box: the earth colours of the tomb painters, and the outline. */
export const PAINT = {
  plaster: "#dcc497", red: "#a83a22", ochre: "#d39a3a", yellow: "#e2bf58", blue: "#2f5f8e", green: "#3f7d5a",
  black: "#1d1712", white: "#f4ecd8", skin: "#a8532c", gold: "#c9973a",
};

/** What the frame knows about a page's wall or a register, for a painter that takes over drawing it. */
export interface WallInfo { chapter: Chapter; spread: number; page: number; up: boolean }
export interface CourseInfo extends WallInfo { reg: number; apart: boolean; inset: number; mark?: number;
  /** The register's panels, as pixel boxes, left to right. */
  slots: Box[];
  /** The ground band under the panels, in pixels (part of the register's box). */
  ground: Box }

export const TAU = Math.PI * 2;
export const WALL = "#dcc497";
/** The halls' paints, aged toward the page's plaster. */
export const P = MURAL.paints(0, WALL);
export const LINE = P.line;
/** Sandstone, as the courses of the grammar are built of it: lit face, face, shade, the mortar. */
export const SAND = { lit: "#e6c78e", face: "#d2ad6e", shade: "#a47c43", deep: "#7a5a30" };
/** The gold of the capstone, and the white light that falls on it. */
export const GILT = { lit: "#fbe7a4", face: "#e2b24a", shade: "#a8792a", deep: "#6e4a14" };

// ------------------------------------------------------------------------------------------------ the kit
/** A panel being painted, in its design's units: W x H the design (fitted whole into the panel, standing on its
 *  floor), gy its ground; x0..x1 and y0 how far the panel actually reaches, for what runs out to its edges. */
export interface K { c: C; g: MuralG; W: number; H: number; gy: number; x0: number; x1: number; y0: number; t: number; R: () => number; id: string;
  /** Name a point of the design (in its units) for VYSE's notes to point their arrows at: k.anchor("cartouche", 60, 30). */
  anchor: (name: string, x: number, y: number) => void }
/** Each panel's named points, as fractions of its box (0,0 top-left), recorded as it is painted (src/ui/journal-notes.ts). */
export const ANCHORS: Record<string, Record<string, [number, number]>> = {};
export interface SceneOpt { w?: number; h?: number; live?: boolean; ground?: string; granite?: boolean; capstone?: boolean }
/** Paint a panel: the design (w x h, default 140 x 96) is fitted into the panel and stands on its foot. */
export function scene(id: string, f: (k: K) => void, o: SceneOpt = {}): Painter {
  // designed at the size its slot has in the registry's layout; if the layout changes, the design is fitted whole
  const r = SLOT_BY_ID.get(id)?.rect;
  const dw = o.w ?? r?.w ?? 140, dh = o.h ?? r?.h ?? 96;
  return {
    live: o.live,
    paint(c, b, t) {
      const W = b.w / b.s, H = b.h / b.s, k = Math.min(W / dw, H / dh);
      c.save(); c.translate(b.x, b.y); c.scale(b.s, b.s);
      if (o.ground) { c.fillStyle = o.ground; c.fillRect(0, 0, W, H); }
      if (o.granite) roseGranite(c, W, H, hashText(id));
      if (o.capstone && r) capstoneGround(c, W, H, r.x);
      if (!o.ground && !o.granite && !o.capstone) hallPlaster(c, W, H, hashText(id));
      const jot = isJotting(id);
      if (jot) jottingGround(c, W, H, hashText(id), !!o.granite);
      c.save();
      c.translate((W - dw * k) / 2, H - dh * k); c.scale(k, k);
      c.lineJoin = "round"; c.lineCap = "round";
      const x0 = -((W / k - dw) / 2), y0 = -(H / k - dh);
      // a named point, as a fraction of the panel: where the design sits in it, as fitted above
      const anchor = (name: string, x: number, y: number) => { (ANCHORS[id] ??= {})[name] = [((W - dw * k) / 2 + x * k) / W, (H - dh * k + y * k) / H]; };
      const kk: K = { c, g: muralTools(c, { lw: jot ? 0.82 : 0.62, seed: hashText(id) }), W: dw, H: dh, gy: dh - 4, x0, x1: dw - x0, y0, t, R: rng(hashText(id) + 7), id, anchor };
      f(kk);
      c.restore();
      c.restore();
    },
  };
}
/** Is this panel a jotting: one of the small obvious things in a low strip set apart at the foot of a page? */
export function isJotting(id: string): boolean {
  const reg = REGISTERS.find((q) => q.slots.some((sl) => sl.id === id));
  if (!reg?.apart) return false;
  const others = REGISTERS.filter((q) => q.spread === reg.spread && q.page === reg.page && q !== reg);
  const tall = Math.max(0, ...others.map((q) => q.rect.h));
  return tall > 0 && reg.rect.h < tall * 0.75;
}
/** A jotting's ground: a flake of pale limestone, as the painters sketched on, set into the wall with a hairline of
 *  wall round it so each reads as its own small vignette, and the painters' red guide line ruled inside its edge. */
export function jottingGround(c: C, W: number, H: number, seed: number, granite: boolean) {
  // the whole piece is the flake (its jigsaw tabs must match its neighbours'); the painters' red guide line, ruled
  // a little inside, is what sets each one off as its own small picture
  const R = rng(seed + 11), m = 2.4;
  if (!granite) {
    c.fillStyle = "#ead9b2"; c.fillRect(0, 0, W, H);
    for (let i = 0; i < (W * H) / 300; i++) { c.fillStyle = R() < 0.5 ? rgba("#fffaea", 0.1) : rgba("#3a2a14", 0.04); c.beginPath(); c.ellipse(R() * W, R() * H, 1 + R() * 5, 0.6 + R() * 1.8, R() * 3, 0, TAU); c.fill(); }
  }
  c.strokeStyle = rgba(granite ? GILT.face : "#b8452f", granite ? 0.7 : 0.5); c.lineWidth = 0.5;
  c.strokeRect(m, m, W - 2 * m, H - 2 * m);
}
/** The halls' plaster (src/render/mural.ts ground()): warm, mottled light and dark in little strokes. */
export function hallPlaster(c: C, W: number, H: number, seed: number) {
  const R = rng(seed);
  c.fillStyle = WALL; c.fillRect(0, 0, W, H);
  for (let i = 0; i < (W * H) / 260; i++) {
    c.fillStyle = R() < 0.5 ? rgba("#fff4d8", 0.07) : rgba("#2a1a0a", 0.05);
    c.beginPath(); c.ellipse(R() * W, R() * H, 1.5 + R() * 7, 0.8 + R() * 2.4, R() * 3, 0, TAU); c.fill();
  }
}
export const D = (d: string) => new Path2D(d);
/** Fill and outline. */
export function fo(c: C, p: Path2D | string, col: string, lw = 0.62) {
  const q = typeof p === "string" ? D(p) : p;
  c.fillStyle = col; c.fill(q);
  if (lw) { c.strokeStyle = LINE; c.lineWidth = lw; c.stroke(q); }
}
export function disc(c: C, x: number, y: number, r: number, col: string, lw = 0.62) {
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill();
  if (lw) { c.strokeStyle = LINE; c.lineWidth = lw; c.stroke(); }
}
export function line(c: C, pts: number[][], col: string, w: number) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = col; c.lineWidth = w; c.stroke();
}
/** A limb or a rod: a stroke outlined. */
export function rod(c: C, pts: number[][], col: string, w: number, lw = 0.62) {
  line(c, pts, LINE, w + lw * 2); line(c, pts, col, w);
}
/** Draw in a frame standing at (x, y), scaled s, facing dir, tilted. The callback gets the line width to use. */
export function at(k: K, x: number, y: number, s: number, dir: number, f: (lw: number) => void, tilt = 0) {
  const c = k.c; c.save(); c.translate(x, y); if (tilt) c.rotate(tilt * dir); c.scale(dir * s, s); f(0.62 / s); c.restore();
}

// ------------------------------------------------------------------------------------------------ order marks
/** Egyptian numerals, fitted in a w x h box centred on (x, y): the hobble for each ten, then the ones as strokes
 *  in the painters' groups (five is three over two, seven four over three, nine three rows of three). */
export function numeral(c: C, x: number, y: number, n: number, w: number, h: number, col = P.red) {
  const tens = Math.floor(n / 10), ones = n % 10;
  const groups: Record<number, number[]> = { 0: [], 1: [1], 2: [2], 3: [3], 4: [4], 5: [3, 2], 6: [3, 3], 7: [4, 3], 8: [4, 4], 9: [3, 3, 3] };
  const rows: number[] = [...Array(tens).fill(-1), ...groups[ones]];
  const across = Math.max(1, ...rows.map((r) => (r < 0 ? 2 : r)));
  const pitch = Math.min(w / across, (h / rows.length) * 0.55), sh = Math.min(h / rows.length - pitch * 0.35, pitch * 2.6);
  const sw = pitch * 0.42;
  let yy = y - (rows.length * (sh + pitch * 0.35) - pitch * 0.35) / 2;
  c.save(); c.lineCap = "round"; c.strokeStyle = col; c.lineWidth = sw;
  for (const r of rows) {
    if (r < 0) {
      // the hobble: a yoke, its legs down
      const hw = pitch * 0.8;
      c.beginPath(); c.moveTo(x - hw, yy + sh - sw / 2); c.lineTo(x - hw, yy + hw); c.arc(x, yy + hw, hw, Math.PI, 0); c.lineTo(x + hw, yy + sh - sw / 2); c.stroke();
    } else for (let i = 0; i < r; i++) {
      const sx = x + (i - (r - 1) / 2) * pitch;
      c.beginPath(); c.moveTo(sx, yy + sw / 2); c.lineTo(sx, yy + sh - sw / 2); c.stroke();
    }
    yy += sh + pitch * 0.35;
  }
  c.restore();
}
/** A red arrowhead outlined, pointing at angle a. */
export function head(c: C, x: number, y: number, s: number, a: number, col = P.red) {
  c.save(); c.translate(x, y); c.rotate(a);
  fo(c, `M${s} 0L${-s * 0.7} ${-s * 0.8}L${-s * 0.3} 0L${-s * 0.7} ${s * 0.8}Z`, col, Math.max(0.4, s * 0.12));
  c.restore();
}
/** "Then": a shaft and a head, from (x0, y) to (x1, y). */
export function thenArrow(c: C, x0: number, y: number, x1: number, s = 4) {
  rod(c, [[x0, y], [x1 - s * 0.6, y]], P.red, s * 0.32, 0.45);
  head(c, x1 - s * 0.2, y, s, 0);
}


// ------------------------------------------------------------------------------------------------ VYSE, painted
// Colonel Vyse as the painters would have done a foreigner: shoulders square to us, head in profile with the whole
// eye, his own colours (the red frock coat, the pale trousers, the top hat with its gold band, the side whiskers)
// and his torch. Standing at (0, 0), about one unit tall with his hat, facing +x.
export const VC = {
  coat: mixHex("#a8322d", WALL, 0.1), coatD: mixHex("#6c1c20", WALL, 0.1), coatL: mixHex("#d95b45", WALL, 0.15),
  trou: mixHex("#e6d6ab", WALL, 0.1), skin: mixHex("#f2c597", WALL, 0.12), hair: mixHex("#8e5228", WALL, 0.08),
  hat: "#2b2430", band: mixHex("#d8a13c", WALL, 0.1), boot: "#2a1c14",
};
export type VPose = "walk" | "stand" | "push" | "raise" | "recoil" | "point" | "climb" | "carried" | "fall";
export interface VOpt { torch?: boolean; lean?: number; arms?: number[][]; feet?: number[][]; /** not the I in this rule: no I pectoral */ plain?: boolean }
/** "The one who is I", as the temple painters show him: an Egyptian, not VYSE (the murals are ancient; VYSE only
 *  copies them into his book). Who it is varies from panel to panel (a man in a wig, a shaven priest with a staff,
 *  a woman in a sheath dress, an older official), but within one panel it is the same person, frame to frame. The
 *  figure always wears the I cartouche on the chest, red-ringed, so a reader learns: the figure with the I walks.
 *  The pose names are kept; lean tips the whole figure from the feet, forward when negative. */
export const ACTORS: { head: MuralWho["head"]; female?: boolean; kilt: string; item2?: MuralWho["item2"]; dark?: number }[] = [
  { head: "wig", kilt: P.white },
  { head: "bald", kilt: P.gold, item2: "staff" },
  { head: "wig", female: true, kilt: P.white, item2: "lotus" },
  { head: "wig", kilt: mixHex(P.white, P.ochre, 0.35), item2: "ankh", dark: 0.25 },
  { head: "bald", kilt: P.white, item2: "fan", dark: 0.15 },
  { head: "wig", female: true, kilt: P.white, item2: "sistrum", dark: 0.2 },
  { head: "wig", kilt: P.gold, item2: "papyrus", dark: 0.35 },
];
export function vyse(k: K, x: number, gy: number, S: number, dir: number, pose: VPose = "walk", o: VOpt = {}) {
  const c = k.c, a = ACTORS[hashText(k.id) % ACTORS.length];
  const tilt = pose === "fall" ? -1.45 : 0;
  const lean = o.lean ?? ({ push: -0.5, recoil: 0.3, climb: -0.15, raise: 0.05 } as Partial<Record<VPose, number>>)[pose] ?? 0;
  let arms: MuralWho["arms"] = ({ push: "haul", raise: "lift", carried: "lift", recoil: "adore", point: "offer", climb: "offer" } as Partial<Record<VPose, MuralWho["arms"]>>)[pose] ?? "down";
  if (o.arms) arms = o.arms[0][1] < -0.8 ? "lift" : "haul";
  const legs: MuralWho["legs"] = pose === "stand" || pose === "raise" || pose === "carried" ? "stand" : "walk";
  const skin = mixHex(a.female ? P.skinF : P.skin, "#5a2a14", a.dark ?? 0);
  c.save(); c.translate(x, gy);
  if (tilt) c.rotate(tilt * dir);
  if (lean) c.transform(1, 0, dir * lean * 0.55, 1, 0, 0);
  MURAL.person(k.g, 0, 0, S, dir, { legs, arms, head: a.head, female: a.female, kilt: a.kilt, skin, item2: arms === "down" || arms === "offer" ? a.item2 : undefined, w: 0, seed: hashText(k.id) });
  // the I this figure is, worn as a pectoral
  if (!o.plain) {
    const r = Math.max(1.5, S * 0.05), px = dir * S * 0.012, py = -S * 0.58;
    cartoucheAt(c, px, py, r, BEAM.red);
    drawSign(c, "I", px, py, r * 1.35, "#2a1a0c");
  }
  void o.torch; void o.feet;
  c.restore();
}
/** A flame: an orange tongue round a yellow heart, at (x, y), r tall. */
export function flame(c: C, x: number, y: number, r: number, lw = 0.6) {
  fo(c, `M${x} ${y + r * 0.35}Q${x - r * 0.5} ${y + r * 0.2} ${x - r * 0.3} ${y - r * 0.3}Q${x - r * 0.15} ${y - r * 0.55} ${x + r * 0.05} ${y - r}Q${x + r * 0.15} ${y - r * 0.5} ${x + r * 0.35} ${y - r * 0.35}Q${x + r * 0.5} ${y + r * 0.2} ${x} ${y + r * 0.35}Z`, mixHex(BEAM.fire, WALL, 0.08), lw);
  fo(c, `M${x} ${y + r * 0.25}Q${x - r * 0.25} ${y + r * 0.1} ${x - r * 0.1} ${y - r * 0.25}Q${x} ${y - r * 0.5} ${x + r * 0.05} ${y - r * 0.55}Q${x + r * 0.2} ${y - r * 0.2} ${x + r * 0.18} ${y}Q${x + r * 0.15} ${y + r * 0.2} ${x} ${y + r * 0.25}Z`, "#f6d25a", 0);
}

// ------------------------------------------------------------------------------------------------ light and words
/** A beam of light: a flat band of its colour, outlined, with a pale heart. */
export function beam(c: C, pts: number[][], col: string, w = 3.2) {
  line(c, pts, LINE, w + 1.1);
  line(c, pts, col, w);
  line(c, pts, mixHex(col, "#ffffff", 0.6), w * 0.3);
}
/** A crystal lying along angle a, its tip at +x: long, six-sided, its base capped in gold. Centre (x, y), length L. */
export function crystal(c: C, x: number, y: number, L: number, a: number, col: string) {
  // the game's own verb crystal (src/render/pieces.ts), flattened into paint: the flat end cut square in a wide gold
  // mount (where the sign soaks in), the long point (where it strikes), lit facets above, its own dark below, and the
  // verb's mark down its middle. L long, its point toward angle a.
  const k = L / 0.81, lw = 0.7 / k, verb = VERB_OF[col];
  c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.translate(-0.055, 0);
  fo(c, "M-.35 -.215L.07 -.185L.46 0L.07 .185L-.35 .215Z", mixHex(col, "#1d1712", 0.18), lw);
  c.fillStyle = mixHex(col, "#ffffff", 0.55); c.fill(D("M-.35 -.215L.07 -.185L.46 0L.07 -.02L-.35 -.05Z"));
  c.fillStyle = mixHex(col, "#ffffff", 0.2); c.fill(D("M-.35 -.05L.07 -.02L.46 0L.07 .07L-.35 .09Z"));
  c.strokeStyle = rgba(LINE, 0.45); c.lineWidth = lw * 0.6; c.beginPath(); c.moveTo(0.07, -0.185); c.lineTo(0.07, 0.185); c.moveTo(-0.35, -0.05); c.lineTo(0.46, 0); c.stroke();
  // the verb's mark, as the game cuts it
  c.strokeStyle = c.fillStyle = rgba(mixHex(col, "#1d1712", 0.65), 0.85); c.lineWidth = 0.035; c.lineCap = "round";
  const x0 = -0.27, x1 = 0.22;
  c.beginPath();
  if (verb === "green") { for (let i = 0; i < 5; i++) { c.moveTo(x0 + 0.04 + i * 0.1 + 0.02, 0.06); c.arc(x0 + 0.04 + i * 0.1, 0.06, 0.02, 0, TAU); } c.fill(); }
  else if (verb === "blue") { for (let i = 0; i < 4; i++) { const q = x0 + 0.06 + i * 0.11; c.moveTo(q - 0.03, 0.02); c.lineTo(q + 0.02, 0.06); c.lineTo(q - 0.03, 0.1); } c.stroke(); }
  else if (verb === "magenta") { for (const d of [0.035, 0.085]) { c.moveTo(x0, d); c.lineTo(x1, d * 0.6); } c.stroke(); }
  else if (verb === "yellow") { for (let i = 0; i < 4; i++) { c.moveTo(x0 + i * 0.13, 0.06); c.lineTo(x0 + i * 0.13 + 0.07, 0.06); } c.stroke(); }
  else if (verb === "cyan") { for (let i = 0; i <= 16; i++) { const q = x0 + ((x1 - x0) * i) / 16; if (i) c.lineTo(q, 0.06 + Math.sin(i * 1.3) * 0.03); else c.moveTo(q, 0.06); } c.stroke(); }
  else if (verb === "white") { for (let i = 0; i < 3; i++) star(c, x0 + 0.08 + i * 0.15, 0.05, 0.04, rgba("#7a5a20", 0.9)); }
  else if (verb === "red") { c.moveTo(x0, 0.06); c.lineTo(x1, 0.05); c.stroke(); }
  // the gold mount round the flat end
  fo(c, "M-.42 -.27H-.33V.27H-.42Z", P.gold, lw);
  c.fillStyle = rgba("#fff3c4", 0.8); c.fillRect(-0.405, -0.25, 0.025, 0.5);
  c.restore();
}
/** Which verb a beam colour is, for the mark down a crystal. */
const VERB_OF: Record<string, string> = { [BEAM.red]: "red", [BEAM.green]: "green", [BEAM.blue]: "blue", [BEAM.magenta]: "magenta", [BEAM.yellow]: "yellow", [BEAM.cyan]: "cyan", [BEAM.white]: "white" };
/** A tablet: a block of sandstone, s square, standing on gy, with a sign cut on its face (or a noun's cartouche). */
export function tablet(c: C, x: number, gy: number, s: number, word: Sign | Noun) {
  fo(c, `M${x - s / 2} ${gy}V${gy - s}H${x + s / 2}V${gy}Z`, SAND.face, 0.7);
  c.fillStyle = SAND.lit; c.fillRect(x - s / 2 + 0.4, gy - s + 0.4, s - 0.8, s * 0.1);
  c.fillStyle = rgba(SAND.deep, 0.35); c.fillRect(x + s / 2 - s * 0.1, gy - s + 0.4, s * 0.1 - 0.4, s - 0.8);
  if (isNoun(word)) {
    // the noun's cartouche, its picture inside
    fo(c, D(`M${x - s * 0.3} ${gy - s * 0.5}a${s * 0.3} ${s * 0.38} 0 1 0 ${s * 0.6} 0a${s * 0.3} ${s * 0.38} 0 1 0 ${-s * 0.6} 0Z`), P.white, 0.55);
    c.fillStyle = LINE; c.fillRect(x - s * 0.3, gy - s * 0.1, s * 0.6, 0.7);
    icon(c, word, x, gy - s * 0.52, s * 0.44);
  } else drawSign(c, word, x - s * 0.04, gy - s * 0.52, s * 0.66, "#3a2410");
}
export type Noun = "ROCK" | "VYSE" | "STAIR" | "SCARAB" | "DOOR" | "STATUE" | "WATER" | "COAL" | "WOOD" | "ICE" | "CRYSTAL" | "MIRROR" | "BRAZIER" | "TORCH";
export const NOUNS = new Set<string>(["ROCK", "VYSE", "STAIR", "SCARAB", "DOOR", "STATUE", "WATER", "COAL", "WOOD", "ICE", "CRYSTAL", "MIRROR", "BRAZIER", "TORCH"]);
export const isNoun = (w: string): w is Noun => NOUNS.has(w);
/** A noun's little picture, s across, centred on (x, y). */
export function icon(c: C, n: Noun, x: number, y: number, s: number) {
  c.save(); c.translate(x, y); c.scale(s, s); const lw = 0.5 / s;
  switch (n) {
    case "ROCK": fo(c, "M-.45 .35Q-.52 -.15 -.15 -.32Q.25 -.45 .45 -.05Q.52 .2 .42 .35Z", P.grey, lw); break;
    case "VYSE": fo(c, "M-.2 .45Q-.2 .12 0 .1Q.2 .12 .22 .45Z", P.skin, lw); fo(c, "M-.16 .16Q0 .3 .18 .16Q0 .22 -.16 .16Z", P.blue, lw); disc(c, 0.03, -0.13, 0.15, P.skin, lw); fo(c, "M-.17 .08L-.16 -.26Q0 -.38 .13 -.27L.09 -.19L-.02 -.2L-.05 .08Z", P.black, lw); disc(c, 0.09, -0.15, 0.022, P.white, 0); break;
    case "SCARAB": fo(c, "M0 -.38Q.3 -.3 .28 .05Q.26 .38 0 .42Q-.26 .38 -.28 .05Q-.3 -.3 0 -.38Z", P.blue, lw); c.strokeStyle = LINE; c.lineWidth = lw; c.beginPath(); c.moveTo(0, -0.2); c.lineTo(0, 0.42); c.moveTo(-0.28, -0.12); c.lineTo(0.28, -0.12); c.stroke(); break;
    case "STAIR": fo(c, "M-.45 .4V.15H-.15V-.1H.15V-.35H.45V.4Z", SAND.face, lw); break;
    case "DOOR": fo(c, "M-.35 .45V-.25L0 -.45L.35 -.25V.45Z", P.ochre, lw); fo(c, "M-.15 .45V-.1H.15V.45Z", "#2a1c14", lw); break;
    case "STATUE": fo(c, "M-.12 .45L-.1 -.05L-.18 -.1L-.1 -.3Q0 -.48 .1 -.3L.16 -.1L.1 -.05L.12 .45Z", P.grey, lw); break;
    case "WATER": for (const yy of [-0.2, 0, 0.2]) { c.strokeStyle = P.blue; c.lineWidth = 0.1; c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(-0.42 + i * 0.14, yy + (i % 2 ? -0.07 : 0.07)); c.stroke(); } break;
    case "COAL": fo(c, "M-.4 .3Q-.4 -.1 -.1 -.2Q.3 -.3 .4 .05Q.42 .3 .3 .35Z", "#2a2420", lw); c.strokeStyle = BEAM.fire; c.lineWidth = 0.06; c.beginPath(); c.moveTo(-0.2, 0.1); c.lineTo(0, 0); c.lineTo(0.2, 0.12); c.stroke(); break;
    case "WOOD": for (const yy of [0.18, -0.08]) fo(c, `M-.42 ${yy - 0.11}H.42V${yy + 0.11}H-.42Z`, P.ochre, lw); break;
    case "ICE": fo(c, "M-.38 .38V-.2L-.1 -.4H.38V.2L.1 .38Z", "#d9eef2", lw); break;
    case "CRYSTAL": fo(c, "M-.45 -.13H.25L.45 0L.25 .13H-.45Z", "#f0eae0", lw); break;
    case "MIRROR": fo(c, "M-.06 .45V.05H.06V.45Z", P.ochre, lw); fo(c, "M0 -.45A.25 .3 0 1 1 0 .15A.25 .3 0 1 1 0 -.45Z", P.gold, lw); break;
    case "TORCH": fo(c, "M-.05 .45L-.03 -.12H.05L.07 .45Z", "#8a5a2b", lw); fo(c, "M-.08 -.12H.1L.08 -.2H-.06Z", P.gold, lw); flame(c, 0.01, -0.24, 0.26, lw); break;
    case "BRAZIER": fo(c, "M-.35 -.05H.35L.2 .2H-.2Z", P.ochre, lw); c.strokeStyle = LINE; c.lineWidth = lw * 1.5; c.beginPath(); c.moveTo(-0.15, 0.2); c.lineTo(-0.25, 0.45); c.moveTo(0.15, 0.2); c.lineTo(0.25, 0.45); c.stroke(); flame(c, 0, -0.08, 0.35, lw); break;
  }
  c.restore();
}
/** A sentence as the rooms speak it: the noun's tablet at the crystal's tip, the sign's at its base, and the light
 *  between, in the verb's colour. Laid out from x to x + w on ground gy, tablets s square. */
export function sentence(c: C, x: number, gy: number, w: number, s: number, subj: Sign | Noun, col: string, obj: Sign | Noun) {
  const by = gy - s * 0.5, cx = x + w / 2, cl = Math.min(w * 0.34, s * 1.4);
  beam(c, [[x + s, by], [x + w - s, by]], col, s * 0.2);
  tablet(c, x + s / 2, gy, s, subj);
  tablet(c, x + w - s / 2, gy, s, obj);
  crystal(c, cx, by, cl, Math.PI, col);
}
// What a thing is, shown as the painters showed a name: a small upright cartouche held over it, edged in the colour
// of whatever decided it. A quality taken away is chiselled out, as masons hacked out a name: the cartouche stays,
// the sign is a rough pale scar. A quality overruled back is re-cut over the scar in gold.
export function cartoucheAt(c: C, x: number, y: number, r: number, col: string) {
  const w = r * 1.5, h = r * 2.1;
  const p = D(`M${x - w / 2} ${y - h / 2 + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${y - h / 2 + w / 2}V${y + h / 2 - w / 2}A${w / 2} ${w / 2} 0 0 1 ${x - w / 2} ${y + h / 2 - w / 2}Z`);
  c.save(); c.lineJoin = "round";
  c.strokeStyle = LINE; c.lineWidth = r * 0.62 + 1.1; c.stroke(p);
  c.strokeStyle = col; c.lineWidth = r * 0.62; c.stroke(p);
  c.fillStyle = P.white; c.fill(p); c.strokeStyle = LINE; c.lineWidth = 0.5; c.stroke(p);
  c.fillStyle = LINE; c.fillRect(x - w * 0.42, y + h / 2 + r * 0.31 + 0.2, w * 0.84, r * 0.28);
  c.restore();
}
/** A quality a thing has. */
export function gained(c: C, x: number, y: number, r: number, sign: Sign, col: string) {
  cartoucheAt(c, x, y, r, col);
  drawSign(c, sign, x, y, r * 1.35, "#2a1a0c");
}
/** The chisel's scar where a sign was cut away. */
export function scar(c: C, x: number, y: number, r: number, seed: number) {
  const R = rng(seed);
  c.beginPath();
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, q = r * (0.62 + R() * 0.28); c.lineTo(x + Math.cos(a) * q * 0.78, y + Math.sin(a) * q); }
  c.closePath(); c.fillStyle = "#f6ecd6"; c.fill(); c.strokeStyle = rgba(SAND.deep, 0.55); c.lineWidth = 0.45; c.stroke();
  c.fillStyle = rgba(SAND.deep, 0.55);
  for (let i = 0; i < 9; i++) { const a = R() * TAU, q = R() * r * 0.6; c.beginPath(); c.arc(x + Math.cos(a) * q * 0.7, y + Math.sin(a) * q, 0.28 + R() * 0.3, 0, TAU); c.fill(); }
}
/** A quality taken away: chiselled out. */
export function lost(c: C, x: number, y: number, r: number, sign: Sign, col: string) {
  cartoucheAt(c, x, y, r, col);
  c.save(); c.globalAlpha = 0.18; drawSign(c, sign, x, y, r * 1.35, "#2a1a0c"); c.restore();
  scar(c, x, y, r, Math.round(x * 31 + y * 7));
}
/** A quality taken away and given back over it: the scar, and the sign re-cut over it in gold. */
export function recut(c: C, x: number, y: number, r: number, sign: Sign, col: string) {
  cartoucheAt(c, x, y, r, col);
  scar(c, x, y, r, Math.round(x * 31 + y * 7));
  drawSign(c, sign, x + 0.3, y + 0.3, r * 1.35, "#3a2410");
  drawSign(c, sign, x, y, r * 1.35, GILT.face);
}

// ------------------------------------------------------------------------------------------------ things
/** A boulder, s wide, on gy. */
export function rock(c: C, x: number, gy: number, s: number) {
  // the game's boulder (src/render/sprites.ts): a faceted block of pale limestone, its top face lit, its sides in
  // their own tones, a little rubble at its foot. Flat paint, black outline; each rock is cut differently.
  const R = rng(Math.round(x * 13.7 + gy * 3.1 + s * 7));
  c.save(); c.translate(x, gy); c.scale(s, s); const lw = 0.62 / s;
  for (const [px, pr] of [[-0.5, 0.05], [0.47, 0.04], [0.36, 0.03]]) { c.beginPath(); c.ellipse(px + (R() - 0.5) * 0.06, -pr * 0.8, pr * 1.3, pr * 0.85, 0.2, 0, TAU); c.fillStyle = "#a99c86"; c.fill(); c.strokeStyle = LINE; c.lineWidth = lw * 0.7; c.stroke(); }
  const j = () => (R() - 0.5) * 0.07;
  const o = [[-0.46, 0], [-0.5 + j(), -0.28 + j()], [-0.3 + j(), -0.56 + j()], [0.02 + j(), -0.64 + j()], [0.32 + j(), -0.54 + j()], [0.48 + j(), -0.3 + j()], [0.44, 0]];
  const i = [[-0.3 + j(), -0.36 + j()], [-0.12 + j(), -0.52 + j()], [0.16 + j(), -0.5 + j()], [0.26 + j(), -0.34 + j()], [0.02 + j(), -0.28 + j()]];
  const poly = (pts: number[][]) => { c.beginPath(); pts.forEach(([a, b], n) => (n ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); };
  poly(o); c.fillStyle = "#8f826e"; c.fill();
  // the sides, each in its own tone
  const tones = ["#9c8f78", "#b3a68c", "#c4b79c", "#a99b81", "#857967", "#7a6e5c"];
  for (let n = 0; n < 6; n++) { const a = o[n], b = o[n + 1], q = i[Math.min(4, Math.round((n / 6) * 5))]; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(q[0], q[1]); c.closePath(); c.fillStyle = tones[n]; c.fill(); }
  // the top face, lit
  poly(i); c.fillStyle = "#ddd2bb"; c.fill();
  c.strokeStyle = rgba(LINE, 0.4); c.lineWidth = lw * 0.6; poly(i); c.stroke();
  c.beginPath(); for (const [a, b] of [[o[1], i[0]], [o[3], i[2]], [o[5], i[3]], [o[0], i[4]]]) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } c.stroke();
  c.strokeStyle = rgba("#fffaeb", 0.75); c.lineWidth = lw * 0.7; c.beginPath(); c.moveTo(i[0][0], i[0][1]); c.lineTo(i[1][0], i[1][1]); c.lineTo(i[2][0], i[2][1]); c.stroke();
  poly(o); c.strokeStyle = LINE; c.lineWidth = lw; c.stroke();
  c.restore();
}

/** Water as the painters always paint it: a blue band of black zigzags, x0..x1, its surface at y, h deep. */
export function water(k: K, x0: number, x1: number, y: number, h: number) {
  MURAL.water(k.g, x0, x1, y, h);
  k.c.strokeStyle = LINE; k.c.lineWidth = 0.6; k.c.beginPath(); k.c.moveTo(x0, y); k.c.lineTo(x1, y); k.c.stroke();
}
/** A block of ice, s across, on gy: pale, faceted, with a cold glint. */
export function ice(c: C, x: number, gy: number, s: number) {
  fo(c, `M${x - s / 2} ${gy}V${gy - s * 0.7}L${x - s * 0.25} ${gy - s * 0.92}H${x + s / 2}V${gy - s * 0.22}L${x + s * 0.3} ${gy}Z`, "#dcefF2", 0.65);
  fo(c, `M${x - s / 2} ${gy - s * 0.7}L${x - s * 0.25} ${gy - s * 0.92}H${x + s / 2}L${x + s * 0.28} ${gy - s * 0.7}Z`, "#f4fbfb", 0.5);
  line(c, [[x + s * 0.28, gy - s * 0.7], [x + s * 0.3, gy]], rgba(LINE, 0.5), 0.45);
  line(c, [[x - s * 0.3, gy - s * 0.5], [x - s * 0.1, gy - s * 0.3]], "#ffffff", 0.8);
}
/** A floe: frozen water, a flat white slab lying in the river, walkable. */
export function floe(c: C, x: number, y: number, w: number) {
  fo(c, `M${x - w / 2} ${y}L${x - w * 0.42} ${y - 2.6}H${x + w * 0.44}L${x + w / 2} ${y}L${x + w * 0.42} ${y + 1.4}H${x - w * 0.44}Z`, "#eef7f6", 0.6);
  line(c, [[x - w * 0.3, y - 1.4], [x - w * 0.1, y - 1.6]], "#c4e2e6", 0.6);
}
/** A coal: a black lump, cracked with fire when hot. */
export function coal(c: C, x: number, gy: number, s: number, hot = true) {
  // the game's coal: angular lumps heaped together, plum-black, with fire showing in the cracks when it is hot
  c.save(); c.translate(x, gy - s * 0.36); c.scale(s, s); const lw = 0.62 / s;
  const lumps = ["M-.46 .32L-.42 .1L-.27 -.04L-.08 -.02L-.02 .14L-.1 .32Z", "M.0 .32L.04 .12L.16 -.02L.33 .02L.46 .18L.44 .32Z", "M-.24 -.02L-.16 -.22L.02 -.3L.18 -.18L.16 .0L-.04 .08Z", "M-.16 .32L-.12 .14L.02 .06L.16 .14L.18 .32Z"];
  if (hot) { c.strokeStyle = BEAM.fire; c.lineWidth = lw * 3.2; c.lineJoin = "round"; for (const d of lumps) c.stroke(D(d)); }
  lumps.forEach((d, n) => {
    fo(c, d, ["#3a3138", "#2e272d", "#4a4048", "#241e22"][n], lw);
    const p = D(d); c.save(); c.clip(p);
    const cx = [-0.24, 0.24, -0.03, 0.02][n], cy = [0.08, 0.1, -0.13, 0.2][n];
    c.fillStyle = rgba("#cdc8dc", 0.3); c.beginPath(); c.moveTo(cx - 0.14, cy - 0.02); c.lineTo(cx - 0.04, cy - 0.13); c.lineTo(cx + 0.06, cy - 0.1); c.lineTo(cx - 0.02, cy); c.fill();
    if (hot) { c.strokeStyle = "#ffcf60"; c.lineWidth = lw * 0.9; c.beginPath(); c.moveTo(cx - 0.09, cy + 0.06); c.lineTo(cx, cy + 0.02); c.lineTo(cx + 0.03, cy + 0.09); c.lineTo(cx + 0.1, cy + 0.05); c.stroke(); }
    c.restore();
  });
  c.restore();
}
/** Heat rising off something hot: three red wavering strokes. */
export function heat(c: C, x: number, y: number, s: number) {
  for (const dx of [-0.32, 0, 0.32]) {
    c.beginPath(); c.moveTo(x + dx * s, y);
    for (let i = 1; i <= 6; i++) c.lineTo(x + dx * s + Math.sin(i * 1.7) * s * 0.07, y - (i * s) / 6);
    c.strokeStyle = rgba(BEAM.fire, 0.85); c.lineWidth = s * 0.06; c.stroke();
  }
}
/** Wood: a bundle of logs, tied. */
export function wood(c: C, x: number, gy: number, s: number) {
  // the game's wooden crate (src/render/sprites.ts): planks in a frame, a cross brace, a nail at each corner. s wide.
  const w = s * 0.82, h = s * 0.76, x0 = x - w / 2, y0 = gy - h, f = s * 0.09, R = rng(Math.round(x * 7 + gy * 11));
  fo(c, `M${x0} ${y0}H${x0 + w}V${gy}H${x0}Z`, "#b07a40", 0.65);
  c.strokeStyle = rgba("#3c1e0a", 0.55); c.lineWidth = 0.45; c.beginPath();
  for (let n = 1; n < 4; n++) { const py = y0 + (h * n) / 4; c.moveTo(x0, py); c.lineTo(x0 + w, py); } c.stroke();
  c.strokeStyle = rgba("#ffdcaa", 0.35); c.beginPath();
  for (let n = 0; n < 4; n++) { const py = y0 + (h * (n + 0.5)) / 4 + (R() - 0.5) * h * 0.05; c.moveTo(x0 + f, py); c.quadraticCurveTo(x, py - h * 0.03, x0 + w - f, py + h * 0.01); } c.stroke();
  // the frame and brace
  c.lineWidth = f * 0.9; c.strokeStyle = "#8a5526"; c.beginPath(); c.moveTo(x0 + f, gy - f); c.lineTo(x0 + w - f, y0 + f); c.stroke();
  for (const [fx, fy, fw, fh] of [[x0, y0, w, f], [x0, gy - f, w, f], [x0, y0, f, h], [x0 + w - f, y0, f, h]]) fo(c, `M${fx} ${fy}h${fw}v${fh}h${-fw}Z`, "#a56a33", 0.45);
  for (const [nx, ny] of [[x0 + f / 2, y0 + f / 2], [x0 + w - f / 2, y0 + f / 2], [x0 + f / 2, gy - f / 2], [x0 + w - f / 2, gy - f / 2]]) disc(c, nx, ny, s * 0.016, "#3b2a1a", 0);
  fo(c, `M${x0} ${y0}H${x0 + w}V${gy}H${x0}Z`, "rgba(0,0,0,0)", 0.65);
}
/** A brazier: a bronze bowl on three lion's feet, lit or cold. */
export function brazier(c: C, x: number, gy: number, s: number, lit: boolean) {
  // the game's brazier (src/render/sprites.ts): three bronze lion's feet, a deep bowl with a band of lotus and a
  // turquoise line, a wide rim, coals inside; lit, a fire of three tongues
  c.save(); c.translate(x, gy - s * 0.41); c.scale(s, s); const lw = 0.62 / s;
  for (const d of ["M-.24 .1Q-.3 .26 -.29 .41H-.17Q-.2 .26 -.14 .13Z", "M.24 .1Q.3 .26 .29 .41H.17Q.2 .26 .14 .13Z", "M-.045 .16L-.055 .41H.055L.045 .16Z"]) fo(c, d, "#a9762f", lw);
  fo(c, "M-.4 -.12Q-.38 .22 0 .24Q.38 .22 .4 -.12Z", "#c78f3e", lw);
  c.strokeStyle = rgba("#4e2e0a", 0.65); c.lineWidth = lw * 0.6; c.beginPath();
  for (let n = -3; n <= 3; n++) { const q = n * 0.09, d = Math.abs(n) * 0.012; c.moveTo(q - 0.032, 0.09 - d); c.quadraticCurveTo(q, 0.2 - d, q + 0.032, 0.09 - d); } c.stroke();
  c.strokeStyle = "#2f9c98"; c.lineWidth = 0.03; c.stroke(D("M-.37 .0Q0 .07 .37 .0"));
  fo(c, "M-.44 -.17H.44V-.1H-.44Z", "#e0b562", lw);
  for (let n = 0; n < 6; n++) disc(c, -0.27 + n * 0.11, -0.19, 0.05, lit ? (n % 2 ? "#ff7a1e" : "#7a2208") : n % 2 ? "#4a4440" : "#77706a", lw * 0.6);
  c.restore();
  if (lit) { flame(c, x - s * 0.13, gy - s * 0.62, s * 0.26, 0.5); flame(c, x + s * 0.14, gy - s * 0.62, s * 0.3, 0.5); flame(c, x, gy - s * 0.63, s * 0.5, 0.6); }
}
/** Steam: a cloud of white curls, standing. */
export function steam(c: C, x: number, gy: number, s: number) {
  // the painters' smoke, as over an incense burner: a standing column of cream curls, each a flat lobe with a
  // spiral cut into it, black-outlined, rising in rows and leaning a little as they go
  const R = rng(Math.round(x * 5 + gy * 3 + s));
  const lobes: number[][] = [];
  for (let row = 0; row < 4; row++) {
    const n = row < 2 ? 3 : row === 2 ? 2 : 1, y = gy - s * (0.14 + row * 0.22), r = s * (0.17 - row * 0.02);
    for (let q = 0; q < n; q++) lobes.push([x + (q - (n - 1) / 2) * r * 1.55 + row * s * 0.04 + (R() - 0.5) * s * 0.04, y, r, R() < 0.5 ? 1 : -1]);
  }
  for (const [lx, ly, r] of lobes) disc(c, lx, ly, r, "#f3ead6", 0.6);
  for (const [lx, ly, r] of lobes) disc(c, lx, ly, r * 0.92, "#f3ead6", 0);
  c.strokeStyle = rgba(LINE, 0.7); c.lineWidth = 0.5; c.lineCap = "round";
  for (const [lx, ly, r, d] of lobes) {
    c.beginPath();
    for (let i = 0; i <= 20; i++) { const a = d * (i / 20) * TAU * 1.3 + 2.2, rr = r * 0.7 * (1 - i / 26); const px = lx + Math.cos(a) * rr, py = ly + Math.sin(a) * rr * 0.9; i ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.stroke();
  }
}
/** A mirror on its pivot: a polished bronze pane, set at angle a (0 upright), on a squat base. */
export function mirror(c: C, x: number, gy: number, s: number, a: number) {
  // the game's bronze-framed mirror on its pivot (src/render/pieces.ts): a pane of blue-black glass in a bronze rim,
  // a glint across it; seen from the side it is a tall pane, set at angle a (0 upright)
  fo(c, `M${x - s * 0.22} ${gy}L${x - s * 0.16} ${gy - s * 0.16}H${x + s * 0.16}L${x + s * 0.22} ${gy}Z`, SAND.face, 0.6);
  disc(c, x, gy - s * 0.2, s * 0.07, P.gold, 0.5); disc(c, x, gy - s * 0.2, s * 0.03, "#5b3d18", 0);
  c.save(); c.translate(x, gy - s * 0.58); c.rotate(a);
  fo(c, `M${-s * 0.075} ${-s * 0.4}H${s * 0.075}V${s * 0.4}H${-s * 0.075}Z`, "#c78f3e", 0.65);
  fo(c, `M${-s * 0.045} ${-s * 0.36}H${s * 0.045}V${s * 0.36}H${-s * 0.045}Z`, "#2f5b80", 0.4);
  c.fillStyle = "#9fd2dc"; c.fillRect(-s * 0.045, -s * 0.1, s * 0.09, s * 0.05);
  c.fillStyle = rgba("#ffffff", 0.7); c.fillRect(-s * 0.03, -s * 0.3, s * 0.015, s * 0.5);
  for (const yy of [-0.4, 0.4]) disc(c, 0, s * yy, s * 0.03, "#cf9640", 0.4);
  c.restore();
}
/** A stone statue striding, as the walkers do: a figure in grey stone on its plinth. */
export function statue(k: K, x: number, gy: number, S: number, dir: number) {
  // the game's statue (src/render/sprites.ts): a king seated on a block throne, cut in limestone, the broad collar's
  // paint faded to gold and turquoise, on a plinth
  const c = k.c, stone = "#c8b88f", dark = "#8a7756";
  fo(c, `M${x - S * 0.3} ${gy}V${gy - S * 0.1}H${x + S * 0.3}V${gy}Z`, "#d8c8a4", 0.6);
  c.fillStyle = rgba("#fffae6", 0.6); c.fillRect(x - S * 0.29, gy - S * 0.1, S * 0.58, S * 0.012);
  // the throne block behind
  fo(c, `M${x - dir * S * 0.22} ${gy - S * 0.1}V${gy - S * 0.62}H${x - dir * S * 0.1}V${gy - S * 0.42}H${x + dir * S * 0.12}V${gy - S * 0.1}Z`, "#6f5e45", 0.6);
  MURAL.person(k.g, x + dir * S * 0.02, gy - S * 0.1, S * 0.98, dir, { legs: "seat", arms: "down", head: "king", skin: stone, kilt: mixHex(stone, "#ffffff", 0.3), item2: "ankh", seed: 3 + Math.round(x) });
  line(c, [[x - dir * S * 0.21, gy - S * 0.36], [x - dir * S * 0.21, gy - S * 0.12]], rgba(dark, 0.6), 0.5);
}
/** The stair: a flight of stone steps going up to the right. */
export function stair(c: C, x: number, gy: number, s: number, dir = 1) {
  const n = 4, st = s / n;
  let d = `M${x - (dir * s) / 2} ${gy}`;
  for (let i = 0; i < n; i++) d += `V${gy - st * (i + 1)}h${dir * st}`;
  d += `V${gy}Z`;
  fo(c, d, SAND.face, 0.65);
  for (let i = 0; i < n; i++) { c.fillStyle = SAND.lit; c.fillRect(Math.min(x - (dir * s) / 2 + dir * st * i, x - (dir * s) / 2 + dir * st * (i + 1)), gy - st * (i + 1), st, 0.8); }
}
/** A grille in the floor seen side on: a low frame of bronze bars. Burst, its bars are bent and flung. */
export function grille(c: C, x: number, gy: number, w: number, burst = false) {
  if (!burst) {
    fo(c, `M${x - w / 2} ${gy}V${gy - 2.2}H${x + w / 2}V${gy}Z`, "#6a5a40", 0.6);
    for (let i = 0; i <= 6; i++) { const xx = x - w / 2 + (i * w) / 6; line(c, [[xx, gy - 2.2], [xx, gy]], "#c9a45a", 0.7); }
    return;
  }
  const R = rng(9);
  for (let i = 0; i < 6; i++) { const xx = x - w / 2 + R() * w, a = (R() - 0.5) * 2.4; c.save(); c.translate(xx, gy - 3 - R() * 8); c.rotate(a); rod(c, [[-w * 0.12, 0], [w * 0.12, 0]], "#c9a45a", 0.8, 0.4); c.restore(); }
}
/** A sleeping crystal: lying on its side, its eye shut. */
export function sleeper(c: C, x: number, y: number, L: number, col: string, awake: boolean) {
  crystal(c, x, y, L, 0, awake ? col : mixHex(col, "#8a8070", 0.6));
  const ex = x - L * 0.05;
  if (awake) { fo(c, `M${ex - L * 0.12} ${y}Q${ex} ${y - L * 0.1} ${ex + L * 0.12} ${y}Q${ex} ${y + L * 0.08} ${ex - L * 0.12} ${y}Z`, "#fbf4e2", 0.5); disc(c, ex, y, L * 0.04, "#1d1712", 0); }
  else { c.strokeStyle = LINE; c.lineWidth = 0.6; c.beginPath(); c.moveTo(ex - L * 0.12, y); c.quadraticCurveTo(ex, y + L * 0.07, ex + L * 0.12, y); c.stroke(); }
}
/** Sand: a heaped drift, stippled. */
export function sand(c: C, x: number, gy: number, w: number, h: number) {
  fo(c, `M${x - w / 2} ${gy}Q${x - w * 0.2} ${gy - h * 1.3} ${x + w * 0.1} ${gy - h}Q${x + w * 0.35} ${gy - h * 0.8} ${x + w / 2} ${gy}Z`, "#e3c27a", 0.55);
  const R = rng(Math.round(x * 7));
  c.fillStyle = rgba("#8a6a30", 0.6);
  for (let i = 0; i < w * 0.8; i++) { const px = x - w * 0.4 + R() * w * 0.8, py = gy - R() * h * 0.8; c.fillRect(px, py, 0.5, 0.5); }
}
/** The crocodile that devouring water holds: green, ridged, its jaws open. */
export function croc(c: C, x: number, y: number, s: number, dir: number, open = 0.5) {
  c.save(); c.translate(x, y); c.scale(dir * s, s); const lw = 0.6 / s, hide = mixHex(P.green, "#1d1712", 0.2);
  fo(c, "M-.6 .05Q-.4 -.02 -.2 -.08Q.1 -.14 .3 -.1L.34 .02Q.1 .08 -.2 .06Z", hide, lw);
  fo(c, `M.28 -.1L.62 ${-0.08 - open * 0.18}L.64 ${-0.04 - open * 0.18}L.33 -.03Z`, hide, lw);
  fo(c, `M.32 -.02L.62 ${0.0 + open * 0.06}L.6 ${0.04 + open * 0.06}L.3 .03Z`, hide, lw);
  c.fillStyle = "#f4ecd8"; for (let i = 0; i < 4; i++) { const xx = 0.38 + i * 0.06; c.beginPath(); c.moveTo(xx, -0.08 - (xx - 0.28) * open * 0.5); c.lineTo(xx + 0.02, -0.04 - (xx - 0.28) * open * 0.5); c.lineTo(xx + 0.04, -0.085 - (xx - 0.28) * open * 0.5); c.fill(); }
  c.fillStyle = mixHex(hide, "#000000", 0.3); for (let i = 0; i < 8; i++) { const xx = -0.45 + i * 0.09; c.beginPath(); c.moveTo(xx, -0.04 - i * 0.008); c.lineTo(xx + 0.03, -0.09 - i * 0.008); c.lineTo(xx + 0.06, -0.05 - i * 0.008); c.fill(); }
  disc(c, 0.25, -0.12, 0.025, "#f6d25a", lw * 0.6); disc(c, 0.255, -0.12, 0.011, "#1d1712", 0);
  c.restore();
}
/** A door in its pylon: the leaf down (shut) or drawn up (open). */
export function door(c: C, x: number, gy: number, s: number, shut: boolean) {
  fo(c, `M${x - s / 2} ${gy}L${x - s * 0.42} ${gy - s}H${x + s * 0.42}L${x + s / 2} ${gy}Z`, SAND.face, 0.65);
  fo(c, `M${x - s * 0.46} ${gy - s}H${x + s * 0.46}V${gy - s * 1.08}H${x - s * 0.46}Z`, P.blue, 0.5);
  fo(c, `M${x - s * 0.18} ${gy}V${gy - s * 0.7}H${x + s * 0.18}V${gy}Z`, "#2a1c14", 0.5);
  if (shut) { fo(c, `M${x - s * 0.17} ${gy}V${gy - s * 0.69}H${x + s * 0.17}V${gy}Z`, mixHex(P.ochre, P.red, 0.3), 0.5); for (const q of [0.25, 0.5]) { c.fillStyle = P.gold; c.fillRect(x - s * 0.17, gy - s * 0.69 * q - 0.4, s * 0.34, 0.8); } }
}
/** An Egyptian, painted in the halls' way. */
export function egyptian(k: K, x: number, gy: number, S: number, dir: number, who: MuralWho) {
  MURAL.person(k.g, x, gy, S, dir, who);
}

// ------------------------------------------------------------------------------------------------ the walls
// The turn and matter are painted on plaster, framed as the halls are: a frieze of reed bundles along the top, a
// border of coloured blocks, a dado at the foot. The grammar is a building: a stepped pyramid of sandstone courses
// under a ceiling of stars, its top course sheathed in gold and lit white, as MUST outranks everything under it.
export function plaster(c: C, x: number, y: number, w: number, h: number, seed: number, base = WALL) {
  const R = rng(seed);
  c.fillStyle = base; c.fillRect(x, y, w, h);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(120,85,40,${0.018 + R() * 0.03})`; c.beginPath(); c.ellipse(x + R() * w, y + R() * h, 10 + R() * 40, 6 + R() * 22, R() * 3, 0, TAU); c.fill(); }
  // hairline cracks in the plaster
  c.strokeStyle = "rgba(90,60,30,0.12)"; c.lineWidth = 0.35;
  for (let i = 0; i < 5; i++) { let px = x + R() * w, py = y + R() * h; c.beginPath(); c.moveTo(px, py); for (let j = 0; j < 6; j++) { px += (R() - 0.5) * 14; py += R() * 9; c.lineTo(px, py); } c.stroke(); }
  c.restore();
}
/** The kheker frieze across the top border. */
export function frieze(c: C, x: number, y: number, w: number, h: number) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  MURAL.kheker(muralTools(c, { lw: 0.45 }), x, x + w, y, h);
  c.restore();
}
/** A run of the halls' block border: black, coloured oblongs on white, black. */
export function blockRun(c: C, x: number, y: number, len: number, B: number, vertical: boolean) {
  c.save();
  if (vertical) { c.translate(x + B, y); c.rotate(Math.PI / 2); }
  else c.translate(x, y);
  const cols = [P.blue, P.white, P.red, P.white, P.green, P.white], n = Math.max(6, Math.round(len / (B * 1.7) / 6) * 6), st = len / n;
  c.fillStyle = P.black; c.fillRect(0, 0, len, B);
  for (let i = 0; i < n; i++) { c.fillStyle = cols[i % 6]; c.fillRect(i * st + B * 0.12, B * 0.16, st - B * 0.24, B * 0.68); }
  c.restore();
}
export function frame(c: C, W: number, H: number, B: number) {
  frieze(c, 0, 0, W, B);
  MURAL.blocks(muralTools(c, { lw: 0.5, wall: WALL }), B, W - B, B, 2.2);
  blockRun(c, 0, H - B, W, B, false);
  blockRun(c, 0, B, H - B * 2, B, true);
  blockRun(c, W - B, B, H - B * 2, B, true);
  c.strokeStyle = P.black; c.lineWidth = 1; c.strokeRect(0, 0, W, H);
}
export function plasterWall(c: C, b: Box, w: WallInfo) {
  const s = b.s;
  c.save(); c.translate(b.x, b.y); c.scale(s, s);
  const W = b.w / s, H = b.h / s;
  c.save(); c.shadowColor = "rgba(50,30,10,0.3)"; c.shadowBlur = 6 * s; c.shadowOffsetY = 2 * s; c.fillStyle = WALL; c.fillRect(0, 0, W, H); c.restore();
  hallPlaster(c, W, H, w.spread * 7 + w.page + 3);
  frame(c, W, H, 11);
  c.restore();
}
/** The night sky the pyramid stands in, as it is painted on a tomb's ceiling: blue, with yellow stars. */
export function starWall(c: C, b: Box, w: WallInfo) {
  const s = b.s;
  c.save(); c.translate(b.x, b.y); c.scale(s, s);
  const W = b.w / s, H = b.h / s, B = 11, R = rng(w.page * 31 + 5);
  c.save(); c.shadowColor = "rgba(50,30,10,0.3)"; c.shadowBlur = 6 * s; c.shadowOffsetY = 2 * s; c.fillStyle = "#24406e"; c.fillRect(0, 0, W, H); c.restore();
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#1f3963"); sky.addColorStop(1, "#2c4f80");
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // the paint worn thin in places, the plaster showing through
  for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(228,209,166,${0.03 + R() * 0.05})`; c.beginPath(); c.ellipse(R() * W, R() * H, 8 + R() * 30, 5 + R() * 18, R() * 3, 0, TAU); c.fill(); }
  // stars in rows, offset, as the painters set them out
  const st = 17;
  for (let row = 0, y = B + 9; y < H - B; y += st * 0.86, row++) for (let x = B + 8 + (row % 2) * st / 2; x < W - B; x += st) star(c, x + (R() - 0.5) * 1.2, y + (R() - 0.5) * 1.2, 3.1, P.yellow);
  frame(c, W, H, B);
  c.restore();
}
/** A five-pointed star, the sign for star (and for hour). */
export function star(c: C, x: number, y: number, r: number, col: string) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.36 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath(); c.fillStyle = col; c.fill();
}

/** Painters that take over a chapter's page walls (b is the whole wall) or its registers (b is the register,
 *  panels and band together). The order arrows between registers and spreads are drawn over them either way. */
/** The capstone's panels: pale gold leaf, the white light falling on it from straight above the gutter (book x 470),
 *  so the top course across both pages reads as one gilded pyramidion lit at its peak. x: the panel's book x. */
export function capstoneGround(c: C, W: number, H: number, x: number) {
  c.fillStyle = "#f2e1ae"; c.fillRect(0, 0, W, H);
  const gx = 470 - x, g = c.createRadialGradient(gx, -6, 4, gx, -6, 300);
  g.addColorStop(0, "rgba(255,254,244,0.95)"); g.addColorStop(0.3, "rgba(255,250,232,0.55)"); g.addColorStop(1, "rgba(255,250,232,0)");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}
/** Polished rose granite of Aswan, as a panel's ground: warm pink, flecked black and white. */
export function roseGranite(c: C, W: number, H: number, seed: number) {
  const R = rng(seed);
  c.fillStyle = "#e6cdbd"; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(160,96,80,${0.04 + R() * 0.06})`; c.beginPath(); c.ellipse(R() * W, R() * H, 6 + R() * 24, 4 + R() * 14, R() * 3, 0, TAU); c.fill(); }
  for (let i = 0; i < W * H * 0.05; i++) { c.fillStyle = R() < 0.55 ? "rgba(60,40,40,0.28)" : "rgba(255,246,240,0.5)"; c.fillRect(R() * W, R() * H, 0.4 + R() * 0.7, 0.4 + R() * 0.5); }
}
/** Does this spread stand apart from the order (the granite band)? */
export const apartSpread = (spread: number) => { const rs = REGISTERS.filter((q) => q.spread === spread); return rs.length > 0 && rs.every((q) => q.apart); };
/** The granite band: what the stack does not decide, cut in hard dark stone, not painted on plaster. Black basalt,
 *  flecked, a border of red granite blocks with gold seams in place of the halls' painted border. */
export function graniteWall(c: C, b: Box, w: WallInfo) {
  const s = b.s;
  c.save(); c.translate(b.x, b.y); c.scale(s, s);
  const W = b.w / s, H = b.h / s, B = 11, R = rng(w.page * 13 + 41);
  c.save(); c.shadowColor = "rgba(20,10,5,0.4)"; c.shadowBlur = 6 * s; c.shadowOffsetY = 2 * s; c.fillStyle = "#2b2729"; c.fillRect(0, 0, W, H); c.restore();
  // the same rose granite as its pieces, so they sit in it seamlessly
  roseGranite(c, W, H, w.page * 13 + 41); void R;
  // the border: blocks of red granite, gold in the seams
  const blocks = (x: number, y: number, len: number, vert: boolean) => {
    const n = Math.max(3, Math.round(len / 34)), st = len / n;
    for (let i = 0; i < n; i++) {
      const bx = vert ? x : x + i * st, by = vert ? y + i * st : y, bw = vert ? B : st, bh = vert ? st : B;
      c.fillStyle = i % 2 ? "#8e5a4e" : "#9a6656"; c.fillRect(bx, by, bw, bh);
      for (let j = 0; j < bw * bh * 0.08; j++) { c.fillStyle = R() < 0.5 ? "rgba(30,18,16,0.5)" : "rgba(240,220,206,0.45)"; c.fillRect(bx + R() * bw, by + R() * bh, 0.6, 0.6); }
      c.strokeStyle = GILT.face; c.lineWidth = 0.7; c.strokeRect(bx + 0.35, by + 0.35, bw - 0.7, bh - 0.7);
    }
  };
  blocks(0, 0, W, false); blocks(0, H - B, W, false); blocks(0, B, H - 2 * B, true); blocks(W - B, B, H - 2 * B, true);
  c.strokeStyle = P.black; c.lineWidth = 1; c.strokeRect(0, 0, W, H);
  c.restore();
}
/** A register on the granite band: a base of black stone with a gold rule, and a slot between panels cut deep. */
export function graniteCourse(c: C, b: Box, r: CourseInfo) {
  const s = b.s;
  c.save(); c.scale(s, s);
  const g = { x: r.ground.x / s, y: r.ground.y / s, w: r.ground.w / s, h: r.ground.h / s };
  c.fillStyle = "#1c191a"; c.fillRect(g.x, g.y, g.w, g.h);
  c.fillStyle = GILT.face; c.fillRect(g.x, g.y + 1.2, g.w, 0.8); c.fillRect(g.x, g.y + g.h - 2, g.w, 0.8);
  for (let x = g.x + 12; x < g.x + g.w - 6; x += 24) { c.save(); c.translate(x, g.y + g.h / 2); c.rotate(Math.PI / 4); c.fillStyle = GILT.shade; c.fillRect(-1.3, -1.3, 2.6, 2.6); c.restore(); }
  c.restore();
}
export const WALLS: Partial<Record<Chapter, (c: C, b: Box, w: WallInfo) => void>> = {
  turn: plasterWall,
  matter: plasterWall,
  // the stack is a building under the stars; the reading of the light, in the same chapter, is a painted wall
  grammar: (c, b, w) => (w.up ? starWall(c, b, w) : apartSpread(w.spread) ? graniteWall(c, b, w) : plasterWall(c, b, w)),
};

// ------------------------------------------------------------------------------------------------ the registers
/** A procession's register: its ground line as the halls paint it, a papyrus column between its scenes with the
 *  order's arrowhead on it, and its count at its head on a little stela. */
export function processionCourse(c: C, b: Box, r: CourseInfo) {
  const s = b.s;
  c.save(); c.scale(s, s);
  const g = { x: r.ground.x / s, y: r.ground.y / s, w: r.ground.w / s, h: r.ground.h / s };
  if (r.apart) {
    // set apart from the procession: a plinth of carved stone, not the procession's ground
    fo(c, D(`M${g.x} ${g.y}h${g.w}v${g.h}h${-g.w}Z`), SAND.face, 0.7);
    c.fillStyle = SAND.lit; c.fillRect(g.x, g.y + 0.6, g.w, 1.2);
    for (let x = g.x + 26; x < g.x + g.w - 6; x += 26) { c.fillStyle = SAND.deep; c.fillRect(x, g.y + 0.6, 0.6, g.h - 0.6); }
    c.restore(); return;
  }
  // the ground line as the halls paint it: black, blue, black; a run of coloured blocks; then the dado, black with
  // its red band and gold rule
  const mg = muralTools(c, { lw: 0.5, wall: WALL });
  MURAL.groundLine(mg, g.x, g.x + g.w, g.y);
  MURAL.blocks(mg, g.x, g.x + g.w, g.y + 2.2, Math.min(1.8, g.h * 0.2));
  c.fillStyle = P.black; c.fillRect(g.x, g.y + 4.2, g.w, g.h - 4.2);
  c.fillStyle = P.red; c.fillRect(g.x, g.y + 5, g.w, Math.min(1.2, g.h - 5.4));
  c.fillStyle = P.gold; c.fillRect(g.x, g.y + g.h - 1.2, g.w, 0.5);
  if (r.mark !== undefined) {
    // the count, cut on a little round-topped stela at the register's head
    const top = r.slots[0].y / s, bot = g.y + g.h, w = 15, cx = b.x / s - 10;
    const sh = Math.min(bot - top - 6, 24 + (r.mark % 10 > 4 ? 9 : 0) + (r.mark % 10 === 9 ? 7 : 0) + Math.floor(r.mark / 10) * 9), sy = top + (bot - top) / 2 - sh / 2;
    fo(c, `M${cx - w / 2} ${sy + sh}V${sy + w / 2}A${w / 2} ${w / 2} 0 0 1 ${cx + w / 2} ${sy + w / 2}V${sy + sh}Z`, P.white, 0.7);
    disc(c, cx, sy + w / 2 - 0.5, 2.6, P.red, 0.5);
    numeral(c, cx, sy + w / 2 + (sh - w / 2) / 2 + 0.5, r.mark, w - 5, sh - w / 2 - 3, P.black);
  }
  c.restore();
}
/** A slender papyrus column, its umbel capital open, from `top` to `bot` at x. */
export function papyrusColumn(c: C, x: number, top: number, bot: number, w: number) {
  const cap = w * 1.25;
  fo(c, `M${x - w * 0.5} ${bot}L${x - w * 0.32} ${top + cap}H${x + w * 0.32}L${x + w * 0.5} ${bot}Z`, P.green, 0.6);
  for (const k of [0.3, 0.6]) { c.fillStyle = P.yellow; c.fillRect(x - w * 0.36, top + cap + (bot - top - cap) * k, w * 0.72, 0.8); }
  fo(c, `M${x - w * 0.32} ${top + cap}Q${x - w * 0.95} ${top + cap * 0.2} ${x - w * 0.6} ${top}H${x + w * 0.6}Q${x + w * 0.95} ${top + cap * 0.2} ${x + w * 0.32} ${top + cap}Z`, P.green, 0.6);
  c.strokeStyle = P.yellow; c.lineWidth = 0.5; c.beginPath();
  for (const q of [-0.3, 0, 0.3]) { c.moveTo(x + q * w * 0.4, top + cap); c.lineTo(x + q * w, top + 0.6); }
  c.stroke();
  c.fillStyle = P.red; c.fillRect(x - w * 0.34, top + cap - 0.9, w * 0.68, 0.9);
}

/** Which rung of the grammar a register holds, from its panels' ids. */
export function rungOf(r: CourseInfo): string {
  const reg = REGISTERS.find((q) => q.spread === r.spread && q.page === r.page && q.reg === r.reg);
  const id = reg?.slots[0]?.id ?? "";
  for (const k of ["must", "takes", "gives", "isnot", "pulses", "echo", "cold", "carved", "becomes", "nature", "is"]) if (id.includes(k)) return k;
  return "";
}
/** The colour of light each rung answers to: its course carries a band of it, as courses carried painted bands. */
export const RUNG_COL: Record<string, string> = {
  nature: "#b88a4a", is: BEAM.red, carved: BEAM.red, echo: "#b9a6d8", isnot: BEAM.green, pulses: BEAM.yellow,
  gives: BEAM.magenta, takes: BEAM.cyan, cold: "#bfe4ee", must: BEAM.white, becomes: BEAM.blue,
};
/** One course of the stepped pyramid: sandstone, the joints of its blocks, its step at the outer end, and its
 *  band of colour. The top course is the capstone, gilded, with the white light on it. */
export function grammarCourse(c: C, b: Box, r: CourseInfo) {
  const s = b.s;
  c.save(); c.scale(s, s);
  const x = b.x / s, y = b.y / s, w = b.w / s, h = b.h / s;
  const rung = rungOf(r), gilt = rung === "must" || r.reg === 0;
  const S = gilt ? GILT : SAND;
  const outer = r.page === 0 ? -1 : 1, ox = outer < 0 ? x : x + w;
  if (r.apart) {
    // set apart from the stack, under it: a predella of red granite, speckled, its own frame round it
    fo(c, D(`M${x} ${y}h${w}v${h}h${-w}Z`), "#8e5a4e", 0.8);
    const G = rng(r.page * 7 + 1);
    for (let i = 0; i < w * h * 0.06; i++) { c.fillStyle = G() < 0.5 ? "rgba(30,18,16,0.5)" : "rgba(236,214,200,0.45)"; c.fillRect(x + G() * w, y + G() * h, 0.6 + G() * 0.6, 0.6 + G() * 0.5); }
    c.strokeStyle = GILT.face; c.lineWidth = 0.8; c.strokeRect(x + 2, y + 2, w - 4, h - 4);
    c.restore(); return;
  }
  // the face of the course
  const face = c.createLinearGradient(0, y, 0, y + h);
  face.addColorStop(0, S.lit); face.addColorStop(0.18, S.face); face.addColorStop(1, mixHex(S.face, S.shade, 0.45));
  c.fillStyle = face; c.fillRect(x, y, w, h);
  // the joints between its blocks, staggered course to course
  const R = rng(r.reg * 17 + r.page * 5 + 3), bw = gilt ? 46 : 34 + R() * 8;
  c.strokeStyle = mixHex(S.deep, S.face, 0.25); c.lineWidth = 0.55;
  c.beginPath();
  for (let jx = x + ((r.reg % 2) * bw) / 2 + bw * (0.3 + R() * 0.4); jx < x + w - 3; jx += bw * (0.85 + R() * 0.3)) { c.moveTo(jx, y + 0.8); c.lineTo(jx, y + h); }
  c.stroke();
  // the weathering of the stone
  if (!gilt) for (let i = 0; i < 18; i++) { c.fillStyle = `rgba(110,70,30,${0.05 + R() * 0.07})`; c.beginPath(); c.ellipse(x + R() * w, y + R() * h, 0.5 + R() * 2.4, 0.4 + R() * 1.3, R() * 3, 0, TAU); c.fill(); }
  // the bed joint along its foot, the ground band: a shadow under the course above, and the course's band of colour
  const g = { y: r.ground.y / s, h: r.ground.h / s };
  c.fillStyle = mixHex(S.deep, S.shade, 0.3); c.fillRect(x, g.y, w, 1.2);
  c.fillStyle = S.face; c.fillRect(x, g.y + 1.2, w, g.h - 1.2);
  const band = RUNG_COL[rung] ?? SAND.shade;
  c.fillStyle = P.black; c.fillRect(x, g.y + 3.2, w, 3.8);
  c.fillStyle = band; c.fillRect(x, g.y + 3.9, w, 2.4);
  if (gilt) {
    // the capstone's light: white, falling from above onto the gold, brightest at the top
    const lit = c.createLinearGradient(0, y, 0, y + h);
    lit.addColorStop(0, "rgba(255,252,236,0.55)"); lit.addColorStop(0.5, "rgba(255,248,224,0.12)"); lit.addColorStop(1, "rgba(255,248,224,0)");
    c.fillStyle = lit; c.fillRect(x, y, w, h);
  } else {
    // the course's own colour in a thin wash over the stone, so the stack reads as bands of light
    c.fillStyle = rgba(band, 0.07); c.fillRect(x, y, w, g.y - y);
  }
  if (!r.slots.length) emptyCourse(c, r, rung, x, y, w, g.y - y);
  // the outer end: the step, lit on its top, shaded on its riser
  c.fillStyle = mixHex(S.lit, "#ffffff", 0.25); c.fillRect(x, y, w, 0.9);
  c.fillStyle = rgba(S.deep, 0.5); c.fillRect(outer < 0 ? ox : ox - 1.6, y, 1.6, h);
  c.strokeStyle = LINE; c.lineWidth = 0.7; c.strokeRect(x, y, w, h);
  if (gilt) {
    // the pyramidion's sloped end, out past the course, gilded; with its fellow across the gutter it makes one
    // capstone, and the white light falls on it from straight above the gutter, brightest at its peak
    const run = h * 0.3, ix = outer < 0 ? x + w : x;
    fo(c, `M${ox} ${y}L${ox + outer * run} ${y + h}L${ox} ${y + h}Z`, GILT.face, 0.7);
    fo(c, `M${ox} ${y}L${ox + outer * run * 0.5} ${y + h * 0.5}L${ox} ${y + h * 0.5}Z`, GILT.lit, 0);
    c.save(); c.beginPath(); c.rect(Math.min(ox, ox + outer * run), y, w + run, h); c.clip();
    const glow = c.createRadialGradient(ix, y, 2, ix, y, w * 0.9);
    glow.addColorStop(0, "rgba(255,253,240,0.75)"); glow.addColorStop(0.35, "rgba(255,250,228,0.28)"); glow.addColorStop(1, "rgba(255,250,228,0)");
    c.fillStyle = glow; c.fillRect(Math.min(ox, ox + outer * run), y, w + run, h);
    // rays fanning down and outward from the peak, mirrored across the gutter
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 2 + -outer * (0.25 + i * 0.22), L = w * 1.1;
      c.strokeStyle = rgba(BEAM.white, 0.32 - i * 0.04); c.lineWidth = 2.2 - i * 0.2;
      c.beginPath(); c.moveTo(ix, y); c.lineTo(ix + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke();
    }
    c.restore();
  }
  c.restore();
}
/** A course with no panels: the half of a course across the gutter from its panels. Under PULSES' two panels the
 *  yellow ribbon runs up through it, from the beat that is IS to the beat that is IS NOT; the foundation goes on as
 *  a frieze of the signs things have by nature, cut low in the stone. */
export function emptyCourse(c: C, r: CourseInfo, _rung: string, x: number, y: number, w: number, h: number) {
  const a = SLOT_BY_ID.get("grammar.pulseIs")?.rect, b = SLOT_BY_ID.get("grammar.pulseIsNot")?.rect;
  if (a && b && y > b.y && y < a.y) {
    if (!isFilled("grammar.pulseIs") && !isFilled("grammar.pulseIsNot")) return;
    // PULSES: one straight braid between the two yellow crystals, the beat that is IS (||) below, IS NOT (|||) above
    const rx = pulseX(), top = y - 7, bot = a.y;
    braid(c, rx, top, bot);
    turnStela(c, rx + 14, y + h - 2, 2, 24, 11);
    turnStela(c, rx - 14, y + 26, 3, 24, 11);
    if (isFilled("grammar.echo")) echoBand(c, x + 24, Math.min(rx - 44, x + w - 24), y, h);
    return;
  }
  if (r.reg === REGISTERS.filter((q) => q.spread === r.spread && q.page === r.page && !q.apart).length - 1) {
    if (!isFilled("grammar.nature")) return;
    // the foundation frieze: each quality things have by nature, cut once in the sandstone
    const signs: Sign[] = ["STOP", "PUSH", "HOT", "GLOW", "WALK", "DEADLY"];
    const gap = Math.min(54, (w - 30) / signs.length);
    signs.forEach((sg, i) => {
      const sx = x + (w - gap * (signs.length - 1)) / 2 + i * gap, sy = y + h / 2;
      fo(c, `M${sx - 10} ${sy + 10}V${sy - 10}H${sx + 10}V${sy + 10}Z`, mixHex(SAND.face, SAND.shade, 0.2), 0.4);
      c.fillStyle = rgba(SAND.deep, 0.45); c.fillRect(sx - 10, sy - 10, 20, 0.9);
      drawSign(c, sg, sx, sy, 15, rgba("#3a2410", 0.75));
    });
  }
}
/** ECHO's inscription, cut along its course across the gutter: a PUSH ringed red, its echo rings dying away
 *  turn by turn (three, two, one, none), each with its count in Egyptian numerals, stepping down the stone. */
export function echoBand(c: C, x0: number, x1: number, y: number, h: number) {
  const n = 4, gap = (x1 - x0) / n, r = Math.min(9, h * 0.16);
  for (let i = 0; i < n; i++) {
    const cx = x0 + gap * (i + 0.5), cy = y + h * (0.36 + i * 0.1), rings = 3 - i;
    c.save(); if (rings === 0) c.globalAlpha = 0.45;
    // a sunk panel cut for it, as in the foundation frieze
    fo(c, `M${cx - r * 2.3} ${cy + r * 2.1}V${cy - r * 2.1}H${cx + r * 2.3}V${cy + r * 2.1}Z`, mixHex(SAND.face, SAND.shade, 0.18), 0.4);
    c.fillStyle = rgba(SAND.deep, 0.45); c.fillRect(cx - r * 2.3, cy - r * 2.1, r * 4.6, 0.9);
    // drawn as grammar.echo draws it: the PUSH cartouche with its echo rings, the count beside it in black; the
    // last one silent, a grey ring with the sign gone faint
    if (rings) { cartoucheAt(c, cx, cy, r * 0.8, BEAM.red); drawSign(c, "PUSH", cx, cy, r * 1.1, "#2a1a0c"); echoRings(c, cx, cy, r * 0.85, rings); }
    else { cartoucheAt(c, cx, cy, r * 0.8, P.grey); c.globalAlpha = 0.6; drawSign(c, "PUSH", cx, cy, r * 1.1, "#2a1a0c"); }
    c.restore();
    // the rings alone count the steps left: strokes are kept for stages
  }
}
/** The book x where PULSES' braid runs: through both yellow crystals. */
export function pulseX() { const b = SLOT_BY_ID.get("grammar.pulseIsNot")?.rect; return b ? b.x + 50 : 789; }
/** A yellow crystal's beat as a braid: a yellow band, red and green twisted through it, x, from top to bot. */
export function braid(c: C, x: number, top: number, bot: number) {
  fo(c, `M${x - 3.2} ${top}V${bot}H${x + 3.2}V${top}Z`, BEAM.yellow, 0.6);
  for (let y = top + 2, i = 0; y < bot - 2; y += 5, i++) {
    c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x + 3, y + 3.4); c.strokeStyle = i % 2 ? BEAM.green : BEAM.red; c.lineWidth = 1.3; c.stroke();
  }
}
export const COURSES: Partial<Record<Chapter, (c: C, b: Box, r: CourseInfo) => void>> = {
  turn: processionCourse,
  matter: processionCourse,
  grammar: (c, b, r) => (r.up ? grammarCourse(c, b, r) : r.apart && apartSpread(r.spread) ? graniteCourse(c, b, r) : processionCourse(c, b, r)),
};

// ------------------------------------------------------------------------------------------------ the panels
/** The painters, by slot id. */
export const PANELS: Record<string, Painter> = {};
export const paint = (id: string, f: (k: K) => void, o: SceneOpt = {}) => { PANELS[id] = scene(id, f, o); };
void thenArrow; void TEAL;

// ---- pieces of a panel
/** Nature's colour: what a thing is without any light on it. */
export const EARTH = "#b88a4a";
/** MUST's cartouche ring: white light set in gold, so it reads on pale plaster. */
export const MUSTR = mixHex(BEAM.white, GILT.face, 0.45);
/** "Then" the other way: a shaft and a head, from (x0, y) leftward to x1. */
export function back(c: C, x0: number, y: number, x1: number, s = 4) {
  rod(c, [[x0, y], [x1 + s * 0.6, y]], P.red, s * 0.32, 0.45);
  head(c, x1 + s * 0.2, y, s, Math.PI);
}
/** A sentence spoken by touch, seen from the side: the sign's tablet, the crystal with its base to the tablet, and
 *  the tip's light running on to (tx, ty) on the thing it names. dir: which way the tip looks (-1 left). */
export function speaker(c: C, x: number, y: number, col: string, sign: Sign | Noun, tx: number, ty: number, o: { n?: number; s?: number; dir?: number } = {}) {
  // the crystal's base set against the tablet's edge, its tip turned to what it names, and its light straight on
  const s = o.s ?? 13, L = s * 1.45, a = Math.atan2(ty - y, tx - x), ca = Math.cos(a), sa = Math.sin(a);
  const edge = (s / 2) / Math.max(Math.abs(ca), Math.abs(sa)) + 1.2;
  const cx = x + ca * (edge + L / 2), cy = y + sa * (edge + L / 2);
  beam(c, [[cx + (ca * L) / 2 - ca, cy + (sa * L) / 2 - sa], [tx, ty]], col, 2.4);
  tablet(c, x, y + s / 2, s, sign);
  crystal(c, cx, cy, L, a, col);
  if (o.n) numeral(c, cx, Math.min(cy, y) - s * 0.55 - 3.5, o.n, 10, 6, P.red);
}
/** A carved sentence: a slab of sandstone in the floor, the noun's cartouche and the sign cut in it with the
 *  verb's colour painted between. Always on; no light needed. x..x+w, its top at gy - h. */
export function carving(c: C, x: number, gy: number, w: number, h: number, subj: Sign | Noun, col: string, obj: Sign | Noun, n?: number) {
  fo(c, `M${x} ${gy}V${gy - h}H${x + w}V${gy}Z`, SAND.face, 0.7);
  c.fillStyle = SAND.lit; c.fillRect(x + 0.4, gy - h + 0.4, w - 0.8, 1.4);
  for (const jx of [x + w * 0.33, x + w * 0.67]) line(c, [[jx, gy - h + 1.8], [jx, gy]], rgba(SAND.deep, 0.5), 0.5);
  const s = h * 0.78, my = gy - h / 2;
  // the words sunk into the stone: a shadow on their upper edge
  for (const [wx, word] of [[x + s * 0.7, subj], [x + w - s * 0.7, obj]] as [number, Sign | Noun][]) {
    fo(c, `M${wx - s / 2} ${my + s / 2}V${my - s / 2}H${wx + s / 2}V${my + s / 2}Z`, mixHex(SAND.face, SAND.shade, 0.25), 0.45);
    c.fillStyle = rgba(SAND.deep, 0.5); c.fillRect(wx - s / 2, my - s / 2, s, 0.9);
    if (isNoun(word)) icon(c, word, wx, my, s * 0.7); else drawSign(c, word, wx, my, s * 0.72, "#3a2410");
  }
  fo(c, `M${x + s * 1.35} ${my - 1.6}H${x + w - s * 1.35}V${my + 1.6}H${x + s * 1.35}Z`, col, 0.5);
  if (n) numeral(c, x + 4, gy - h - 7, n, 10, 6);
}
/** The rings of an echo round a disc: how many turns it has left. */
export function echoRings(c: C, x: number, y: number, r: number, n: number) {
  for (let i = 0; i < n; i++) { c.beginPath(); c.arc(x, y, r + 1.6 + i * 1.8, -0.9, 0.9); c.strokeStyle = rgba(LINE, 0.65 - i * 0.12); c.lineWidth = 0.7; c.stroke(); }
}
/** A pair of striding legs, as the sign for walking has them, under a thing that walks. */
export function legs(c: C, x: number, gy: number, s = 10) {
  for (const [hx, fx] of [[-0.12, -0.45], [0.12, 0.42]]) {
    rod(c, [[x + hx * s, gy - s * 0.55], [x + fx * s, gy - 0.6]], P.ochre, s * 0.11, 0.5);
    fo(c, `M${x + fx * s - s * 0.1} ${gy}L${x + fx * s - s * 0.08} ${gy - s * 0.1}L${x + fx * s + s * 0.2} ${gy}Z`, P.ochre, 0.5);
  }
}
/** Frost: little six-armed stars of cold about a thing. */
export function frost(c: C, x: number, y: number, r: number) {
  const R = rng(Math.round(x * 13 + y));
  for (let i = 0; i < 4; i++) {
    const fx = x + (R() - 0.5) * r * 2, fy = y + (R() - 0.5) * r, s = 1.4 + R() * 1.2;
    c.strokeStyle = "#7ab8c8"; c.lineWidth = 0.55; c.beginPath();
    for (let j = 0; j < 3; j++) { const a = (j * Math.PI) / 3; c.moveTo(fx - Math.cos(a) * s, fy - Math.sin(a) * s); c.lineTo(fx + Math.cos(a) * s, fy + Math.sin(a) * s); }
    c.stroke();
  }
}
/** The djed pillar, the sign of what lasts. */
export function djed(c: C, x: number, gy: number, h: number) {
  const w = h * 0.22;
  fo(c, `M${x - w * 0.4} ${gy}V${gy - h * 0.62}H${x + w * 0.4}V${gy}Z`, P.blue, 0.6);
  for (let i = 0; i < 4; i++) { const y = gy - h * 0.66 - i * h * 0.09; fo(c, `M${x - w / 2} ${y}h${w}v${-h * 0.05}h${-w}Z`, i % 2 ? P.red : P.green, 0.5); }
  fo(c, `M${x - w / 2} ${gy - h}h${w}v${h * 0.05}h${-w}Z`, P.gold, 0.5);
}
/** Little strokes of motion behind something that moved. */
export function moved(c: C, x: number, y: number, h: number, dir = 1) {
  for (const [dy, l] of [[-0.35, 1], [0, 1.4], [0.35, 1]]) line(c, [[x - dir * 2, y + dy * h], [x - dir * (2 + 6 * l), y + dy * h]], rgba(LINE, 0.55), 0.7);
}
/** It would not go: a little burst where it was struck, and it stays. */
export function bump(c: C, x: number, y: number, r = 4) {
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; line(c, [[x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45], [x + Math.cos(a) * r, y + Math.sin(a) * r]], P.red, 0.8); }
}


// ------------------------------------------------------------------------------------------------ placeholder
/** Until the artist paints a slot: a figure in profile on a ground line, a beam of light, a sign in a cartouche,
 *  all chosen from the id, so each slot looks a little different and none is mistaken for finished art. */
export function placeholder(c: C, b: Box, _t: number, id: string) {
  const R = rng(hashText(id)), lw = Math.max(1, b.s * 1.4);
  const beams = ["red", "green", "blue", "magenta", "yellow", "cyan", "white", "fire"];
  const col = BEAM[beams[Math.floor(R() * beams.length)]];
  c.save();
  c.lineJoin = c.lineCap = "round"; c.lineWidth = lw; c.strokeStyle = PAINT.black;
  const gy = b.y + b.h * 0.86;
  const fx = b.x + b.w * (0.18 + R() * 0.1), fh = b.h * 0.62;
  c.fillStyle = PAINT.skin;
  c.beginPath(); c.arc(fx, gy - fh * 0.88, fh * 0.1, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = PAINT.white;
  c.beginPath(); c.moveTo(fx - fh * 0.1, gy - fh * 0.74); c.lineTo(fx + fh * 0.1, gy - fh * 0.74); c.lineTo(fx + fh * 0.14, gy - fh * 0.3); c.lineTo(fx - fh * 0.14, gy - fh * 0.3); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(fx - fh * 0.06, gy - fh * 0.3); c.lineTo(fx - fh * 0.16, gy); c.moveTo(fx + fh * 0.06, gy - fh * 0.3); c.lineTo(fx + fh * 0.18, gy); c.stroke();
  c.beginPath(); c.moveTo(fx + fh * 0.08, gy - fh * 0.66); c.lineTo(fx + fh * 0.34, gy - fh * 0.6); c.stroke();
  const cx = b.x + b.w * 0.5, cy = gy - b.h * 0.34;
  c.save(); c.globalAlpha = 0.85; c.strokeStyle = col; c.lineWidth = b.s * 5;
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(b.x + b.w * 0.92, cy); c.stroke(); c.restore();
  c.fillStyle = col; c.beginPath(); c.moveTo(cx - b.s * 9, cy - b.s * 7); c.lineTo(cx + b.s * 4, cy); c.lineTo(cx - b.s * 9, cy + b.s * 7); c.closePath(); c.fill(); c.stroke();
  const kx = b.x + b.w * 0.78, ky = b.y + b.h * 0.2, kw = Math.min(b.w * 0.14, b.s * 26), kh = Math.min(b.h * 0.26, b.s * 34);
  c.fillStyle = PAINT.yellow; c.beginPath(); c.roundRect(kx - kw / 2, ky - kh / 2, kw, kh, kw / 2); c.fill(); c.stroke();
  c.fillStyle = [PAINT.red, PAINT.blue, PAINT.green][Math.floor(R() * 3)];
  c.beginPath(); c.arc(kx, ky, Math.min(kw, kh) * 0.22, 0, Math.PI * 2); c.fill();
  c.restore();
}

// ---- moved from the grammar painters: shared with the others
/** The turn's count on a little round-topped stela, a star of the hour over it. */
export function turnStela(c: C, x: number, gy: number, n: number, h = 26, w = 13) {
  fo(c, `M${x - w / 2} ${gy}V${gy - h + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${gy - h + w / 2}V${gy}Z`, P.white, 0.6);
  star(c, x, gy - h + w / 2 - 0.5, w * 0.26, P.blue);
  numeral(c, x, gy - (h - w / 2) / 2 + 0.5, n, w - 4, h - w / 2 - 4, LINE);
}
/** A jackal-headed walker striding: the automaton the rooms call a walker. */
export function walker(k: K, x: number, gy: number, S: number, dir: number, o: { w?: number; arms?: MuralWho["arms"] } = {}) {
  egyptian(k, x, gy, S, dir, { legs: "walk", arms: o.arms ?? "down", head: "jackal", skin: mixHex(P.black, P.blue, 0.3), kilt: P.gold, w: o.w ?? 0, seed: 11 });
}
/** A casing stone: a block of smooth white limestone, bevelled. Cracked, it is coming away. */
export function casing(c: C, x: number, gy: number, s: number, cracked = false) {
  fo(c, `M${x - s / 2} ${gy}V${gy - s * 0.9}L${x - s * 0.38} ${gy - s}H${x + s / 2}V${gy}Z`, "#f1ead8", 0.65);
  c.fillStyle = "#ffffff"; c.fillRect(x - s * 0.36, gy - s * 0.97, s * 0.84, s * 0.06);
  if (cracked) {
    line(c, [[x - s * 0.1, gy - s], [x, gy - s * 0.62], [x - s * 0.18, gy - s * 0.4], [x - s * 0.05, gy]], LINE, 0.7);
    line(c, [[x, gy - s * 0.62], [x + s * 0.3, gy - s * 0.5], [x + s / 2, gy - s * 0.55]], LINE, 0.6);
    for (const [dx, dy, r] of [[0.62, -0.25, 0.08], [0.7, -0.05, 0.06], [-0.6, -0.1, 0.05]]) fo(c, `M${x + dx * s} ${gy + dy * s}l${r * s} ${r * s * 0.6}l${-r * s * 0.9} ${r * s * 0.5}Z`, "#f1ead8", 0.45);
  }
}

/** The sun in its course: high, setting (half sunk in the ground line) or new. */
export function sun(c: C, x: number, y: number, r: number, set = false) {
  c.save();
  if (set) { c.beginPath(); c.rect(x - r * 3, y - r * 3, r * 6, r * 3); c.clip(); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; line(c, [[x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35], [x + Math.cos(a) * r * 1.8, y + Math.sin(a) * r * 1.8]], P.gold, 0.9); }
  disc(c, x, y, r, P.red, 0.7);
  c.strokeStyle = P.gold; c.lineWidth = 1; c.beginPath(); c.arc(x, y, r + 1.4, 0, TAU); c.stroke();
  c.restore();
}

// ---- moved from the turn painters: shared with the others
export const big = (id: string, o: SceneOpt = {}): SceneOpt => { const r = SLOT_BY_ID.get(id)?.rect; return { ...o, w: r ? r.w / BIG : 82, h: r ? r.h / BIG : 100 }; };
export const paintB = (id: string, f: (k: K) => void, o: SceneOpt = {}) => paint(id, f, big(id, o));

/** Paint faintly: what was, or what is about to be. */
export function ghost(c: C, f: () => void, a = 0.3) { c.save(); c.globalAlpha *= a; f(); c.restore(); }
/** A painted rule across a tall panel, under an upper scene whose ground is y. */
export function tier(k: K, y: number) { line(k.c, [[2, y + 3], [k.W - 2, y + 3]], rgba(LINE, 0.4), 0.6); line(k.c, [[2, y], [k.W - 2, y]], LINE, 0.7); }
/** A footprint left in the floor. */
export function foot(c: C, x: number, gy: number, s = 5) {
  for (const dx of [-0.6, 0.6]) { c.beginPath(); c.ellipse(x + dx * s, gy - 0.6 - (dx > 0 ? 0.4 : 0), s * 0.55, s * 0.18, 0, 0, TAU); c.fillStyle = rgba(LINE, 0.35); c.fill(); }
}
/** The Eye of Horus, the wedjat, facing dir. */
export function wedjat(c: C, x: number, y: number, s: number, dir = 1) {
  c.save(); c.translate(x, y); c.scale(dir * s, s); const lw = 0.7 / s, ink = "#1d1712";
  fo(c, "M-.5 0Q0 -.38 .5 0Q0 .3 -.5 0Z", "#fbf4e2", lw);
  disc(c, 0.04, -0.02, 0.16, ink, 0);
  fo(c, "M-.58 -.3Q0 -.62 .6 -.3L.56 -.21Q0 -.5 -.54 -.22Z", ink, 0);
  line(c, [[0.5, 0], [0.9, -0.03]], ink, 0.08);
  line(c, [[-0.06, 0.2], [-0.12, 0.64]], ink, 0.09);
  c.beginPath(); c.moveTo(0.18, 0.2); c.quadraticCurveTo(0.5, 0.58, 0.26, 0.74); c.quadraticCurveTo(0.06, 0.8, 0.12, 0.6); c.strokeStyle = ink; c.lineWidth = 0.08; c.stroke();
  c.restore();
}
/** A torch on its stand, burning; tilted a (0 upright). */
export function torch(c: C, x: number, gy: number, h: number, a = 0) {
  // the game's torch (src/render/pieces.ts): a bronze lamp on a stepped stand, its flame in the bowl
  c.save(); c.translate(x, gy); c.rotate(a);
  fo(c, `M${-h * 0.16} 0V${-h * 0.06}H${h * 0.16}V0Z`, SAND.face, 0.5);
  rod(c, [[0, -h * 0.06], [0, -h * 0.72]], "#a9762f", h * 0.06, 0.5);
  fo(c, `M${-h * 0.1} ${-h * 0.4}H${h * 0.1}V${-h * 0.44}H${-h * 0.1}Z`, "#e0b562", 0.4);
  fo(c, `M${-h * 0.15} ${-h * 0.8}Q0 ${-h * 0.66} ${h * 0.15} ${-h * 0.8}L${h * 0.12} ${-h * 0.72}Q0 ${-h * 0.64} ${-h * 0.12} ${-h * 0.72}Z`, "#c78f3e", 0.55);
  flame(c, 0, -h * 0.82, h * 0.22);
  c.restore();
}
/** A block of dressed stone. */
export function stone(c: C, x: number, gy: number, w: number, h: number, col = SAND.face) {
  fo(c, `M${x - w / 2} ${gy}V${gy - h}H${x + w / 2}V${gy}Z`, col, 0.65);
  c.fillStyle = rgba("#ffffff", 0.25); c.fillRect(x - w / 2 + 0.4, gy - h + 0.4, w - 0.8, Math.min(1.4, h * 0.1));
}

// ---- moved from the turn painters: shared with the others
// ------------------------------------------------------------------------------------------------ the turn
// The turn is a procession through seven gates; each register starts at its gate's numeral, and its panels follow
// in the engine's order. These panels, and the light's and matter's, are painted at 1/1.47 of their size, so the
// line is as bold as the figures are big.
export const BIG = 1.47;
/** The top of every panel, this fraction of its height, is left as quiet plaster for VYSE's notes (src/ui/journal-notes.ts):
 *  his title slip and notes are written there, so keep figures and the things that matter below it. */
export const NOTE_BAND = 0.32;
/** Per-panel tuning of the note band, by panel id: the lead artist's to set, when one panel's art or notes need it. */
export const NOTE_BAND_BY_ID: Record<string, number> = {
  "turn.light2": 0.24,   // KEY: let it grow to lead its page
};
/** The quiet band a panel keeps for VYSE's notes (top or bottom), as a fraction of its height. A squat panel (a
 *  stack course or a jotting, much wider than tall) keeps a thinner band: its notes run long across the width
 *  instead of deep. The placement of the notes (src/ui/journal-notes.ts) and every painter's fit read this. */
export function noteBand(id: string): number {
  const o = NOTE_BAND_BY_ID[id];
  if (o !== undefined) return o;
  const r = SLOT_BY_ID.get(id)?.rect;
  if (!r || r.h <= 0) return NOTE_BAND;
  const a = r.w / r.h;
  return a > 3.4 ? 0.18 : a > 2.6 ? 0.24 : NOTE_BAND;
}
