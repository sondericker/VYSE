// A rim of cool light round a dark figure, so a black animal reads on black stone: the figure is drawn once to a
// buffer, its silhouette grown by a pixel or two and filled with a pale edge (brighter on the side the light comes
// from, top left), and the figure laid back over it. Used by the cats, which are black and must stay black.
type C = CanvasRenderingContext2D;
interface Buf { a: HTMLCanvasElement; b: HTMLCanvasElement }
const BUFS = new Map<string, Buf>();
const canvas = () => document.createElement("canvas");

/**
 * Draws `draw` onto c with a light contour round its silhouette. box is the figure's extent in c's current units
 * [x0, y0, x1, y1]; px the rim's width in units of the figure's own size T (device pixels follow from c's transform);
 * rgb its colour; hi and lo its strength on the lit and the far side. Falls back to drawing plainly where a buffer
 * can't be had.
 */
export function rimmed(c: C, key: string, box: [number, number, number, number], T: number, rgb: [number, number, number], hi: number, lo: number, draw: (g: C) => void) {
  if (typeof document === "undefined" || !c.getTransform) { draw(c); return; }
  const m = c.getTransform(), sc = Math.hypot(m.a, m.b);
  const pts = [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
  const r = Math.max(1, Math.min(3, T * sc * 0.017)), pad = Math.ceil(r) + 2;
  const bx = Math.floor(Math.min(...pts.map((p) => p[0]))) - pad, by = Math.floor(Math.min(...pts.map((p) => p[1]))) - pad;
  const w = Math.ceil(Math.max(...pts.map((p) => p[0]))) + pad - bx, h = Math.ceil(Math.max(...pts.map((p) => p[1]))) + pad - by;
  if (!(w > 0 && h > 0) || w * h > 1600 * 1600) { draw(c); return; }
  let B = BUFS.get(key); if (!B) BUFS.set(key, (B = { a: canvas(), b: canvas() }));
  for (const cv of [B.a, B.b]) { if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h); } }
  const ga = B.a.getContext("2d")!, gb = B.b.getContext("2d")!;
  ga.setTransform(1, 0, 0, 1, 0, 0); ga.clearRect(0, 0, w + 1, h + 1); ga.globalAlpha = 1; ga.globalCompositeOperation = "source-over";
  ga.setTransform(m.a, m.b, m.c, m.d, m.e - bx, m.f - by);
  draw(ga);
  ga.setTransform(1, 0, 0, 1, 0, 0);
  // the silhouette grown outward: a ring of offsets, the lit side a little further out than the far one
  gb.setTransform(1, 0, 0, 1, 0, 0); gb.globalCompositeOperation = "source-over"; gb.globalAlpha = 1; gb.clearRect(0, 0, w + 1, h + 1);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), k = r * (1 + 0.35 * Math.max(0, -(dx + dy) * 0.7071));
    gb.drawImage(B.a, 0, 0, w, h, dx * k, dy * k, w, h);
  }
  gb.globalCompositeOperation = "source-in";
  const g = gb.createLinearGradient(0, 0, w, h), col = (al: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${al})`;
  g.addColorStop(0, col(hi)); g.addColorStop(0.55, col((hi + lo) / 2)); g.addColorStop(1, col(lo));
  gb.fillStyle = g; gb.fillRect(0, 0, w, h);
  // only outside the figure
  gb.globalCompositeOperation = "destination-out"; gb.drawImage(B.a, 0, 0, w, h, 0, 0, w, h);
  gb.globalCompositeOperation = "source-over";
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(B.b, 0, 0, w, h, bx, by, w, h);
  c.drawImage(B.a, 0, 0, w, h, bx, by, w, h);
  c.restore();
}
