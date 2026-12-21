// Colors and fonts. The pyramid drifts from sandstone to starship hull as you climb: `alien` 0..1.

export const FONT_DISPLAY = '"Cinzel", "Trajan Pro", serif';
export const FONT_TEXT = '"Cormorant Garamond", "Georgia", serif';
export const FONT_MONO = '"JetBrains Mono", "Consolas", monospace';

export const NIGHT = "#0b1020";
export const GOLD = "#f0d48a";
export const GOLD_DEEP = "#c9973a";
export const TEAL = "#3fd6c4";
export const PAPER = "#f2e8d5";
export const INK = "#2a1d10";

export const BEAM: Record<string, string> = {
  red: "#ff4a3d", blue: "#3f86ff", green: "#3ddc74", white: "#fff6e0",
};
export const BEAM_RGB: Record<string, [number, number, number]> = {
  red: [255, 74, 61], blue: [63, 134, 255], green: [61, 220, 116], white: [255, 246, 224],
};
export const LAW = "#ff4fd8";        // magenta: a rule in force
export const EXCEPTION = "#ffffff";  // white light: negated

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
 * The sign that joins a rule: a ray of light with a lozenge at its heart. It stands where a word
 * would ("SCARAB ◇ YOU"), in the slot from x to x + w, centred on y.
 */
export function beamMark(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color = "#fff1c4") {
  c.save();
  const cx = x + w / 2, r = h * 0.3;
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.25, rgba(color, 0.9)); g.addColorStop(0.75, rgba(color, 0.9)); g.addColorStop(1, rgba(color, 0));
  c.shadowColor = color; c.shadowBlur = h * 0.5;
  c.fillStyle = g; c.fillRect(x - w * 0.08, y - Math.max(0.75, h * 0.055), w * 1.16, Math.max(1.5, h * 0.11));
  c.fillStyle = color;
  c.beginPath(); c.moveTo(cx - r * 0.72, y); c.lineTo(cx, y - r); c.lineTo(cx + r * 0.72, y); c.lineTo(cx, y + r); c.closePath(); c.fill();
  c.shadowBlur = 0;
  c.fillStyle = "rgba(255,255,255,0.9)";
  c.beginPath(); c.arc(cx, y, Math.max(0.6, r * 0.22), 0, Math.PI * 2); c.fill();
  c.restore();
}
