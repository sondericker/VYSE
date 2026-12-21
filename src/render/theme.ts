// Colors and fonts. The pyramid drifts from sandstone to starship hull as you climb: `alien` 0..1.

export const FONT_DISPLAY = '"Cinzel", "Trajan Pro", serif';
export const FONT_TEXT = '"Cormorant Garamond", "Georgia", serif';
export const FONT_MONO = '"JetBrains Mono", "Consolas", monospace';

export const FONT_HIERO = '"Hiero", "Noto Sans Egyptian Hieroglyphs", "Segoe UI Historic"';

export const NIGHT = "#0b1020";
export const GOLD = "#f0d48a";
export const GOLD_DEEP = "#c9973a";
export const TEAL = "#3fd6c4";
export const PAPER = "#f2e8d5";
export const INK = "#2a1d10";

/** Every verb is a colour of light (design document, section 6). */
export const BEAM: Record<string, string> = {
  red: "#ff4a3d", green: "#3ddc74", blue: "#3f86ff", magenta: "#ff4fd8", yellow: "#ffd23f", cyan: "#3fe0f0", white: "#fff6e0",
  night: "#e0bb62", clear: "#cfe8ee", fire: "#ff8a1e",
};
export const BEAM_RGB: Record<string, [number, number, number]> = {
  red: [255, 74, 61], green: [61, 220, 116], blue: [63, 134, 255], magenta: [255, 79, 216], yellow: [255, 210, 63], cyan: [63, 224, 240],
  white: [255, 246, 224], night: [40, 26, 66], clear: [207, 232, 238], fire: [255, 138, 30],
};

export interface Palette {
  floorA: string; floorB: string; floorEdge: string;
  wall: string; wallLight: string; mortar: string; frame: string;
  seam: string; seamGlow: number;
}

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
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

export function palette(alien: number): Palette {
  const t = Math.max(0, Math.min(1, alien));
  const [A, B, u] = t < 0.5 ? [EGYPT, DEEP, t / 0.5] : [DEEP, HULL, (t - 0.5) / 0.5];
  const out: any = {};
  for (const k of Object.keys(EGYPT) as (keyof Palette)[]) {
    out[k] = typeof A[k] === "string" ? mix(A[k] as string, B[k] as string, u) : t;
  }
  return out;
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
