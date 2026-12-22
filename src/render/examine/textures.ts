// Bitmaps for the faces of the Examine viewer, painted once and kept: the same sandstone as the carved stones in the
// rooms (grain, pitting, hairline cracks, a worn lip), the room's own stone, ice, water and the night between the stars.
import { hashText, rng, rgba } from "../theme";

type RGB = [number, number, number];
const TAU = Math.PI * 2;
const KEEP = new Map<string, HTMLCanvasElement>();
export function kept(key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D, R: () => number) => void): HTMLCanvasElement {
  let cv = KEEP.get(key);
  if (cv) return cv;
  cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d")!; paint(g, rng(hashText(key)));
  if (KEEP.size > 80) KEEP.clear();
  KEEP.set(key, cv);
  return cv;
}
export const hexRGB = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
export const mixRGB = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;

/**
 * A face of stone: two tones laid in a soft diagonal, grain running across it, pits and specks, a few hairline cracks
 * and, along the top edge, chips knocked out of the lip. `courses` lays mortar joints across it (a wall), `panel`
 * cuts a framing groove, `seam` lays the builders' glowing line in it.
 */
export function stoneFace(key: string, w: number, h: number, a: string, b: string, o: { courses?: number; panel?: boolean; seam?: number; chips?: boolean; flags?: boolean; dark?: string } = {}) {
  return kept(`stone|${key}|${w}|${h}|${a}|${b}|${JSON.stringify(o)}`, w, h, (g, R) => {
    const A = hexRGB(a), B = hexRGB(b), u = Math.min(256, Math.max(w, h));
    const sg = g.createLinearGradient(0, 0, w * 0.4, h); sg.addColorStop(0, a); sg.addColorStop(1, b); g.fillStyle = sg; g.fillRect(0, 0, w, h);
    // broad mottling, then the fine grain
    for (let i = 0; i < 26; i++) { const r = u * (0.08 + R() * 0.22); const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); const c = R() < 0.5 ? mixRGB(A, [255, 240, 210], 0.25) : mixRGB(B, [40, 24, 10], 0.25); gr.addColorStop(0, rgba(c.map((v) => v | 0) as RGB, 0.16)); gr.addColorStop(1, rgba(c.map((v) => v | 0) as RGB, 0)); g.save(); g.translate(R() * w, R() * h); g.scale(1.8, 0.7); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore(); }
    for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(90,62,34,${0.06 + R() * 0.08})`; g.lineWidth = Math.max(1, u * 0.006); const y0 = R() * h; g.beginPath(); g.moveTo(0, y0); g.bezierCurveTo(w * 0.3, y0 + (R() - 0.5) * u * 0.12, w * 0.7, y0 + (R() - 0.5) * u * 0.12, w, y0 + (R() - 0.5) * u * 0.08); g.stroke(); }
    const n = Math.round((w * h) / 90);
    for (let i = 0; i < n; i++) { g.fillStyle = R() < 0.5 ? `rgba(70,46,24,${0.05 + R() * 0.13})` : `rgba(255,242,214,${0.05 + R() * 0.12})`; g.beginPath(); g.arc(R() * w, R() * h, u * (0.002 + R() * 0.007), 0, TAU); g.fill(); }
    // pits: a dark hollow with a pale lower lip, lit from the top left
    for (let i = 0; i < Math.round((w * h) / 2400); i++) { const x = R() * w, y = R() * h, r = u * (0.006 + R() * 0.014); g.fillStyle = "rgba(255,240,210,0.16)"; g.beginPath(); g.arc(x + r * 0.3, y + r * 0.3, r, 0, TAU); g.fill(); g.fillStyle = "rgba(58,36,16,0.32)"; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    if (o.flags) {
      // flagstones: worn joints between slabs
      g.strokeStyle = "rgba(60,40,20,0.35)"; g.lineWidth = Math.max(1, u * 0.012);
      g.beginPath(); g.moveTo(w * 0.05, h * (0.35 + R() * 0.2)); g.lineTo(w * 0.95, h * (0.4 + R() * 0.2)); g.moveTo(w * (0.4 + R() * 0.2), 0); g.lineTo(w * (0.45 + R() * 0.1), h * 0.45); g.stroke();
    }
    if (o.courses) {
      // the joints between courses of a wall, shaded under each course's lip
      for (let k = 1; k < o.courses; k++) {
        const y = (h * k) / o.courses + (R() - 0.5) * h * 0.02;
        g.fillStyle = o.dark ?? "rgba(30,20,10,0.55)"; g.fillRect(0, y - u * 0.008, w, u * 0.016);
        g.fillStyle = "rgba(255,240,210,0.18)"; g.fillRect(0, y + u * 0.008, w, u * 0.008);
        g.fillStyle = o.dark ?? "rgba(30,20,10,0.5)"; for (let j = 0; j < Math.ceil(w / 256); j++) if (R() < 0.7) g.fillRect(j * 256 + 30 + R() * 196, y - h / o.courses, u * 0.012, h / o.courses);
      }
    }
    if (o.panel) {
      // the framing groove the scribes cut round a face: shadow under its upper edge, light on its lip
      const i = u * 0.1; g.lineWidth = Math.max(1.5, u * 0.016);
      g.strokeStyle = "rgba(255,240,205,0.4)"; g.strokeRect(i + u * 0.006, i + u * 0.006, w - i * 2, h - i * 2);
      g.strokeStyle = "rgba(60,38,18,0.55)"; g.strokeRect(i, i, w - i * 2, h - i * 2);
    }
    if (o.seam) {
      // the builders' seam: a line of their light let into the stone
      const y = h * 0.5; g.save(); g.shadowColor = "rgba(63,214,196,0.9)"; g.shadowBlur = u * 0.04; g.fillStyle = rgba([63, 214, 196], 0.45 + 0.4 * o.seam); g.fillRect(0, y - u * 0.007, w, u * 0.014); g.restore();
    }
    // hairline cracks: a pale lit side and a dark cut
    for (let i = 0; i < 2; i++) {
      let x = R() * w, y = R() < 0.5 ? 0 : h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (R() - 0.5) * u * 0.18; y += (y < h / 2 ? 1 : -1) * R() * u * 0.09; g.lineTo(x, y); }
      g.strokeStyle = "rgba(255,240,210,0.3)"; g.lineWidth = Math.max(1, u * 0.008); g.save(); g.translate(1, 1); g.stroke(); g.restore();
      g.strokeStyle = "rgba(60,36,16,0.5)"; g.lineWidth = Math.max(1, u * 0.006); g.stroke();
    }
    if (o.chips !== false) {
      // chips out of the top lip: a dark bite, its floor in shadow
      for (let i = 0; i < 6; i++) { const x = R() * w, r = u * (0.012 + R() * 0.03); g.fillStyle = "rgba(50,30,12,0.45)"; g.beginPath(); g.ellipse(x, 0, r * 1.6, r, 0, 0, Math.PI); g.fill(); g.fillStyle = "rgba(255,240,210,0.25)"; g.beginPath(); g.ellipse(x + r * 0.3, r * 0.75, r * 1.1, r * 0.2, 0, 0, TAU); g.fill(); }
    }
    // the lit edge along the top, the shade toward the foot
    const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, "rgba(255,246,222,0.18)"); sh.addColorStop(0.08, "rgba(255,246,222,0)"); sh.addColorStop(0.75, "rgba(30,16,4,0)"); sh.addColorStop(1, "rgba(30,16,4,0.25)"); g.fillStyle = sh; g.fillRect(0, 0, w, h);
  });
}

/** Translucent ice: frost along the edges, cracks with a bright lit side, trapped bubbles. */
export function iceFace(key: string, w: number, h: number) {
  return kept(`ice|${key}|${w}|${h}`, w, h, (g, R) => {
    const u = Math.min(w, h);
    const bg = g.createLinearGradient(0, 0, w * 0.3, h); bg.addColorStop(0, "rgba(226,248,255,0.85)"); bg.addColorStop(0.5, "rgba(150,210,236,0.55)"); bg.addColorStop(1, "rgba(90,160,200,0.7)"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // frost: a dusting gathered toward the edges
    for (let i = 0; i < (w * h) / 60; i++) { const x = R() * w, y = R() * h, e = Math.min(x, y, w - x, h - y) / u; if (R() > 1.2 - e * 6) continue; g.fillStyle = `rgba(255,255,255,${0.15 + R() * 0.4})`; g.fillRect(x, y, 1 + R() * 2, 1 + R() * 2); }
    // cracks: a few long fractures that wander and fork, bright on their lit side
    g.lineCap = "round"; g.lineJoin = "round";
    const crack = (x: number, y: number, a: number, n: number, wdt: number) => {
      const pts: [number, number][] = [[x, y]];
      for (let k = 0; k < n; k++) { a += (R() - 0.5) * 0.7; x += Math.cos(a) * u * 0.045; y += Math.sin(a) * u * 0.045; pts.push([x, y]); if (R() < 0.18 && wdt > 0.5) crack(x, y, a + (R() < 0.5 ? 0.9 : -0.9), Math.floor(n / 2), wdt * 0.6); }
      for (const [col, lw, o] of [["rgba(255,255,255,0.8)", u * 0.008 * wdt, 1], ["rgba(50,110,150,0.45)", u * 0.004 * wdt, 0]] as const) { g.strokeStyle = col; g.lineWidth = Math.max(0.8, lw); g.beginPath(); pts.forEach(([px, py], k) => (k ? g.lineTo(px + o, py + o) : g.moveTo(px + o, py + o))); g.stroke(); }
    };
    for (let i = 0; i < 3; i++) crack(R() * w, R() * h, R() * TAU, 10, 1);
    for (let i = 0; i < 14; i++) { const x = R() * w, y = R() * h, r = u * (0.006 + R() * 0.014); g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
    g.strokeStyle = "rgba(255,255,255,0.9)"; g.lineWidth = Math.max(1.5, u * 0.02); g.strokeRect(1, 1, w - 2, h - 2);
  });
}

/** The night beyond the void: deep blue-black, stars of three sizes, a faint band of the river of stars. */
export function stars(key: string, w: number, h: number) {
  return kept(`stars|${key}|${w}|${h}`, w, h, (g, R) => {
    g.fillStyle = "#05060d"; g.fillRect(0, 0, w, h);
    const band = g.createLinearGradient(0, h * 0.2, w, h * 0.8); band.addColorStop(0, "rgba(60,50,110,0)"); band.addColorStop(0.5, "rgba(90,80,150,0.22)"); band.addColorStop(1, "rgba(60,50,110,0)"); g.fillStyle = band; g.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 500; i++) { const s = R(), a = 0.3 + R() * 0.7; g.fillStyle = s > 0.97 ? `rgba(255,236,200,${a})` : `rgba(220,230,255,${a})`; g.beginPath(); g.arc(R() * w, R() * h, s > 0.97 ? 1.6 : s > 0.8 ? 1 : 0.6, 0, TAU); g.fill(); }
  });
}

/** Grain for the back of a figure: tool marks in the cut stone. */
export function toolMarks(key: string, w: number, h: number) {
  return kept(`tool|${key}|${w}|${h}`, w, h, (g, R) => {
    g.clearRect(0, 0, w, h); g.lineCap = "round";
    for (let i = 0; i < (w * h) / 220; i++) { const x = R() * w, y = R() * h, l = 4 + R() * 9; g.strokeStyle = R() < 0.5 ? "rgba(255,236,200,0.07)" : "rgba(10,6,2,0.22)"; g.lineWidth = 1 + R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * 0.5, y + l); g.stroke(); }
  });
}

/** A soft round shadow, for under things. */
export function softShadow() {
  return kept("softshadow", 128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(24,12,0,0.6)"); r.addColorStop(0.5, "rgba(24,12,0,0.32)"); r.addColorStop(1, "rgba(24,12,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
}
/** A soft round glow in a colour, added. */
export function softGlow(rgb: RGB) {
  return kept(`glow|${rgb.join(",")}`, 128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, rgba(rgb, 0.8)); r.addColorStop(0.4, rgba(rgb, 0.32)); r.addColorStop(1, rgba(rgb, 0)); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
}
export { css };
