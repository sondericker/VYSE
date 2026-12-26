// Colors and fonts. The pyramid drifts from sandstone to starship hull as you climb: `alien` 0..1.

export let FONT_DISPLAY = '"Cinzel", "Trajan Pro", serif';
export let FONT_TEXT = '"Cormorant Garamond", "Georgia", serif';
export let FONT_MONO = '"JetBrains Mono", "Consolas", monospace';
/** Faces for the letters these lack (Cyrillic, Chinese, Japanese, Korean), set by the language in use (src/i18n). */
export function setFontFallback(fb: string) {
  FONT_DISPLAY = `"Cinzel", "Trajan Pro", ${fb}serif`;
  FONT_TEXT = `"Cormorant Garamond", "Georgia", ${fb}serif`;
  FONT_MONO = `"JetBrains Mono", "Consolas", ${fb}monospace`;
}

export const FONT_HIERO = '"Hiero", "Noto Sans Egyptian Hieroglyphs", "Segoe UI Historic"';

export const NIGHT = "#0b1020";
export const GOLD = "#f0d48a";
export const GOLD_DEEP = "#c9973a";
export const TEAL = "#3fd6c4";
export const PAPER = "#f2e8d5";
export const INK = "#2a1d10";

/** Every verb is a colour of light (design document, section 6). */
export const BEAM: Record<string, string> = {
  red: "#ff4a3d", green: "#4ee03e", blue: "#3f86ff", magenta: "#ff4fd8", yellow: "#ffd23f", cyan: "#3fe0f0", white: "#fff6e0",
  night: "#e0bb62", clear: "#cfe8ee", fire: "#ff8a1e",
};
export const BEAM_RGB: Record<string, [number, number, number]> = {
  red: [255, 74, 61], green: [78, 224, 62], blue: [63, 134, 255], magenta: [255, 79, 216], yellow: [255, 210, 63], cyan: [63, 224, 240],
  white: [255, 246, 224], night: [40, 26, 66], clear: [207, 232, 238], fire: [255, 138, 30],
};

export interface Palette {
  floorA: string; floorB: string; floorEdge: string;
  wall: string; wallLight: string; mortar: string; frame: string;
  seam: string; seamGlow: number;
}

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
/** "#rrggbb" as [r, g, b]. */
export const hexRGB = (h: string): RGB => hex(h);
/** Two "#rrggbb" colours mixed, `t` of the way from a to b. */
export const mixHex = (a: string, b: string, t: number) => mix(a, b, t);
const mix = (a: string, b: string, t: number) => {
  const A = hex(a), B = hex(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

const EGYPT: Palette = {
  floorA: "#dcc08c", floorB: "#d0b27c", floorEdge: "#8f7448",
  wall: "#5b452b", wallLight: "#77603d", mortar: "#3d2d1a", frame: "#17110a",
  seam: "#3fd6c4", seamGlow: 0,
};
const HULL: Palette = {
  floorA: "#39424f", floorB: "#313946", floorEdge: "#151a22",
  wall: "#1b2230", wallLight: "#2b3547", mortar: "#0c1018", frame: "#05070b",
  seam: "#3fd6c4", seamGlow: 1,
};

// Deep inside, the stone is older and colder: grey granite before it is hull.
const DEEP: Palette = {
  floorA: "#a59a8c", floorB: "#998e80", floorEdge: "#4f4638",
  wall: "#4a4038", wallLight: "#665a4e", mortar: "#231c15", frame: "#0d0a08",
  seam: "#3fd6c4", seamGlow: 0.5,
};

// Above the Barque each floor has a stone of its own (design document, section 9):
// the Sanctum's pale quartz-shot granite, the Sleepers' cold blue slate, the Engine's soot-dark veneer,
// then the bridge and the ship, which are hull.
const SANCTUM: Palette = {
  floorA: "#c6bfb3", floorB: "#b8b0a3", floorEdge: "#5d5660",
  wall: "#4d4853", wallLight: "#6e6875", mortar: "#221e26", frame: "#0b0a10",
  seam: "#3fd6c4", seamGlow: 0.55,
};
const SLEEPERS: Palette = {
  floorA: "#8f9eab", floorB: "#8492a0", floorEdge: "#35404d",
  wall: "#2e3949", wallLight: "#47566c", mortar: "#121925", frame: "#05080e",
  seam: "#3fd6c4", seamGlow: 0.7,
};
const ENGINE: Palette = {
  floorA: "#77706a", floorB: "#6b645e", floorEdge: "#2a2420",
  wall: "#2c2724", wallLight: "#433a34", mortar: "#120e0c", frame: "#060404",
  seam: "#3fd6c4", seamGlow: 0.85,
};
const BRIDGE: Palette = {
  floorA: "#47515f", floorB: "#3e4756", floorEdge: "#171c25",
  wall: "#1d2433", wallLight: "#2f3a4e", mortar: "#0c1018", frame: "#05070b",
  seam: "#3fd6c4", seamGlow: 0.95,
};
// Below, each floor has its own stone too, so the climb shows from the first stair: the Causeway's sandstone (EGYPT),
// the Antechamber's red-washed plaster, the Hall of Bronze Mirrors' green-gone bronze, the Nile Galleries' river stone.
const ANTECHAMBER: Palette = {
  floorA: "#d29a80", floorB: "#c58b71", floorEdge: "#7d4636",
  wall: "#642d26", wallLight: "#8c4a3b", mortar: "#371712", frame: "#170a08",
  seam: "#3fd6c4", seamGlow: 0.1,
};
const BRONZE: Palette = {
  floorA: "#b3ab62", floorB: "#a59d56", floorEdge: "#5b5426",
  wall: "#41421f", wallLight: "#646433", mortar: "#22230e", frame: "#0f1007",
  seam: "#3fd6c4", seamGlow: 0.15,
};
const NILE: Palette = {
  floorA: "#9fc2b4", floorB: "#90b4a6", floorEdge: "#456b63",
  wall: "#28504f", wallLight: "#417371", mortar: "#112c2d", frame: "#071314",
  seam: "#3fd6c4", seamGlow: 0.25,
};
const HIGH: [number, Palette][] = [[0.55, SANCTUM], [0.7, SLEEPERS], [0.85, ENGINE], [0.95, BRIDGE], [1, HULL]];

const blend = (A: Palette, B: Palette, u: number, t: number): Palette => {
  const out: any = {};
  for (const k of Object.keys(EGYPT) as (keyof Palette)[]) out[k] = typeof A[k] === "string" ? mix(A[k] as string, B[k] as string, u) : t;
  return out;
};

const LOW: [number, Palette][] = [[0.1, ANTECHAMBER], [0.15, BRONZE], [0.25, NILE], [0.4, blend(EGYPT, DEEP, 0.8, 0.4)]];

export function palette(alien: number): Palette {
  const t = Math.max(0, Math.min(1, alien));
  if (t > 0.4) {
    // from the Barque's stone to the Sanctum's, then floor by floor to the ship
    let [a0, P0] = [0.4, palette(0.4)];
    for (const [a1, P1] of HIGH) { if (t <= a1) return blend(P0, P1, (t - a0) / (a1 - a0), t); [a0, P0] = [a1, P1]; }
    return blend(HULL, HULL, 0, t);
  }
  let [a0, P0] = [0, EGYPT];
  for (const [a1, P1] of LOW) { if (t <= a1) return blend(P0, P1, (t - a0) / (a1 - a0), t); [a0, P0] = [a1, P1]; }
  return blend(P0, P0, 0, t);
}

export const rgba = (c: RGB | string, a: number) => {
  const [r, g, b] = typeof c === "string" ? hex(c) : c;
  return `rgba(${r},${g},${b},${a})`;
};

/** Small deterministic random source, so a room's stone looks the same every visit. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export function hashText(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * What joins the two words of a rule: no word, only a beam of light running from one to the other.
 * It fills the slot from x to x + w, centred on y.
 */
export function beamMark(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color = "#fff1c4") {
  c.save();
  const x0 = x - w * 0.12, x1 = x + w * 1.12, t = Math.max(2, h * 0.17);
  const g = c.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.18, rgba(color, 0.95)); g.addColorStop(0.82, rgba(color, 0.95)); g.addColorStop(1, rgba(color, 0));
  // the glow, then the ray, then its white core
  c.globalAlpha *= 0.4; c.fillStyle = g; c.fillRect(x0, y - t * 2.2, x1 - x0, t * 4.4);
  c.globalAlpha /= 0.4;
  c.shadowColor = color; c.shadowBlur = h * 0.8;
  c.fillRect(x0, y - t / 2, x1 - x0, t);
  c.shadowBlur = 0;
  const k = c.createLinearGradient(x0, 0, x1, 0);
  k.addColorStop(0.15, "rgba(255,255,255,0)"); k.addColorStop(0.5, "rgba(255,255,255,0.95)"); k.addColorStop(0.85, "rgba(255,255,255,0)");
  c.fillStyle = k; c.fillRect(x0, y - t * 0.2, x1 - x0, t * 0.4);
  c.restore();
}
