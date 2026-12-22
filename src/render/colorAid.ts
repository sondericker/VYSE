// The colour-blind aid (Settings → Picture). An accessibility mapping of colour only, never a hint:
//   0  off: the game as painted
//   1  symbols: every coloured light also carries a small mark of its own, so no verb needs telling apart by hue
//   2  symbols and safe colours: the verb palette is swapped for one that stays apart under protanopia, deuteranopia
//      and tritanopia (searched with scratch/agents/cb/opt.mjs; each verb keeps its colour family)
import type { Color } from "../core/words";
import { save } from "../save";
import { BEAM, BEAM_RGB } from "./theme";

type C = CanvasRenderingContext2D;
type RGB = [number, number, number];
const TAU = Math.PI * 2;

const SAFE: Partial<Record<Color, string>> = {
  red: "#ea3a1a", green: "#12fda6", blue: "#3a66ed", magenta: "#f619a0", yellow: "#e4d226", cyan: "#46b0de", white: "#ffffff",
};
const ORIG_HEX = { ...BEAM }, ORIG_RGB = Object.fromEntries(Object.entries(BEAM_RGB).map(([k, v]) => [k, [...v] as RGB]));
const toRgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;

let applied = -1;
/** The aid's setting, 0..2. Swaps the shared beam palette in place when it changes, so every drawing follows. */
export function aid(): number {
  const m = save.colorAid ?? 0, safe = m >= 2 ? 1 : 0;
  if (safe !== applied) {
    applied = safe;
    for (const k of Object.keys(ORIG_HEX)) {
      const h = safe ? SAFE[k as Color] ?? ORIG_HEX[k] : ORIG_HEX[k];
      BEAM[k] = h;
      const rgb = safe && SAFE[k as Color] ? toRgb(h) : ORIG_RGB[k];
      BEAM_RGB[k][0] = rgb[0]; BEAM_RGB[k][1] = rgb[1]; BEAM_RGB[k][2] = rgb[2];
    }
  }
  return m;
}
aid();

/** Whether this light gets a mark: the verbs, the night and fire. Clear light has no colour to read. */
export const marked = (col: Color | undefined) => !!col && col !== "clear";

/**
 * The colour's own mark, drawn upright on a small dark stone disc ringed in the light's colour, centred on (x, y), radius r.
 *   red IS       a full sun disc            green IS NOT   the disc struck through
 *   blue BECOMES a pyramid                  magenta GIVES  a cross (adds)
 *   cyan TAKES   a bar (takes away)         yellow PULSES  a zigzag pulse
 *   white MUST   a six-rayed star           night          a crescent moon       fire  a flame
 */
export function colorMark(c: C, col: Color, x: number, y: number, r: number, alpha = 1) {
  if (!marked(col) || alpha <= 0.01) return;
  const rgb = col === "night" ? [224, 187, 98] as RGB : BEAM_RGB[col] ?? [255, 255, 255];
  const ink = `rgb(${rgb.map((v) => Math.round(v + (255 - v) * 0.55)).join(",")})`;
  c.save(); c.globalAlpha *= alpha; c.globalCompositeOperation = "source-over"; c.shadowBlur = 0; c.setLineDash([]);
  // the disc: dark stone, a hair of gold, then the light's own ring
  c.fillStyle = "rgba(14,10,22,0.88)"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.strokeStyle = `rgb(${rgb.join(",")})`; c.lineWidth = Math.max(1, r * 0.16); c.beginPath(); c.arc(x, y, r * 0.9, 0, TAU); c.stroke();
  c.strokeStyle = "rgba(240,212,138,0.55)"; c.lineWidth = Math.max(0.6, r * 0.06); c.beginPath(); c.arc(x, y, r * 1.02, 0, TAU); c.stroke();
  c.fillStyle = c.strokeStyle = ink; c.lineCap = c.lineJoin = "round"; c.lineWidth = Math.max(1.1, r * 0.2);
  const g = r * 0.5;
  c.beginPath();
  switch (col) {
    case "red": c.arc(x, y, g * 0.9, 0, TAU); c.fill(); break;
    case "green": c.arc(x, y, g * 0.72, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(x - g * 0.95, y + g * 0.95); c.lineTo(x + g * 0.95, y - g * 0.95); c.stroke(); break;
    case "blue": c.moveTo(x, y - g * 0.9); c.lineTo(x + g * 0.95, y + g * 0.72); c.lineTo(x - g * 0.95, y + g * 0.72); c.closePath(); c.fill(); break;
    case "magenta": c.lineWidth = Math.max(1.3, r * 0.26); c.moveTo(x - g * 0.85, y); c.lineTo(x + g * 0.85, y); c.moveTo(x, y - g * 0.85); c.lineTo(x, y + g * 0.85); c.stroke(); break;
    case "cyan": c.lineWidth = Math.max(1.4, r * 0.3); c.moveTo(x - g * 0.85, y); c.lineTo(x + g * 0.85, y); c.stroke(); break;
    case "yellow": c.lineWidth = Math.max(1.1, r * 0.18); c.moveTo(x - g * 1.0, y + g * 0.1); c.lineTo(x - g * 0.55, y - g * 0.6); c.lineTo(x, y + g * 0.6); c.lineTo(x + g * 0.55, y - g * 0.6); c.lineTo(x + g * 1.0, y + g * 0.1); c.stroke(); break;
    case "white": c.lineWidth = Math.max(1, r * 0.16); for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3 + Math.PI / 2, u = Math.cos(a) * g * 0.9, v = Math.sin(a) * g * 0.9; c.moveTo(x - u, y - v); c.lineTo(x + u, y + v); } c.stroke(); break;
    case "night": c.arc(x, y, g * 0.8, 0, TAU); c.fill(); c.fillStyle = "#0e0a16"; c.beginPath(); c.arc(x + g * 0.42, y - g * 0.25, g * 0.66, 0, TAU); c.fill(); break;
    case "fire": c.moveTo(x, y - g * 0.95); c.bezierCurveTo(x + g * 0.95, y - g * 0.1, x + g * 0.7, y + g * 0.85, x, y + g * 0.85); c.bezierCurveTo(x - g * 0.7, y + g * 0.85, x - g * 0.95, y - g * 0.1, x, y - g * 0.95); c.fill(); break;
  }
  c.restore();
}
