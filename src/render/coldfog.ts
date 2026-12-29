// Cold fog: what rolls off ice, off a frozen floor and off anything COLD. Only to look at. Cold air is heavy, so it
// keeps to the floor: thin torn wisps, pulled out long by the room's draught (air.ts: toward an open stair, if there is
// one), coming in slow gusts and thinning to nothing. It is drawn under whatever stands and under every beam, so it
// never hides a thing or a sentence.
import { FLOOR, type State, tileAt } from "../core/sim";
import { air, gust } from "./air";

type C = CanvasRenderingContext2D;
export interface Cold { x: number; y: number; id: number; /** a hex of frozen water, not a thing standing */ flat: boolean; /** the hex it is on */ hx: number; hy: number; a: number }

const TAU = Math.PI * 2, W = 224, H = 96, KINDS = 6;
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Smooth noise, 0..1. */
function noise(x: number, y: number, seed: number) {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, f = (q: number) => q * q * (3 - 2 * q);
  const h = (i: number, j: number) => hash(i * 1.7 + j * 57.3 + seed * 13.1);
  const a = h(X, Y), b = h(X + 1, Y), d = h(X, Y + 1), e = h(X + 1, Y + 1), s = f(u), t = f(v);
  return a + (b - a) * s + (d - a) * t + (a - b - d + e) * s * t;
}
const layers = (x: number, y: number, s: number) => 0.66 * noise(x, y, s) + 0.27 * noise(x * 2.1, y * 2.1, s + 5) + 0.07 * noise(x * 4.3, y * 4.3, s + 9);

/** The wisps: threads of fog combed out along the wind, curling where the noise folds them, soft at every edge. */
let wisps: HTMLCanvasElement[] | null = null;
function make(): HTMLCanvasElement[] {
  return Array.from({ length: KINDS }, (_, k) => {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const c = cv.getContext("2d")!, im = c.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H, fx = layers(u * 3, v * 2.4, k * 31) - 0.5, fy = layers(u * 3 + 7, v * 2.4 + 3, k * 31 + 2) - 0.5;
      const n = layers(u * 2.3 + fx * 2.2, v * 3 + fy * 2.6, k * 31 + 4), thread = 1 - Math.abs(n * 2 - 1);
      const body = Math.max(0, layers(u * 2.2 + fx, v * 2.2 + fy, k * 31 + 8) - 0.3) * 1.7;
      // dense where it leaves the ice (left), drawn out to a torn tail (right)
      const dx = u < 0.3 ? (0.3 - u) / 0.3 : (u - 0.3) / 0.7, dy = Math.abs(v - 0.5 - fy * 0.25) / 0.46, edge = Math.max(0, 1 - dx * dx - dy * dy);
      const a = Math.min(1, (Math.pow(Math.max(0, thread), 3) * 0.42 + body * 0.62) * edge * edge * (3 - 2 * edge)), i = (y * W + x) * 4;
      im.data[i] = 226; im.data[i + 1] = 243; im.data[i + 2] = 252; im.data[i + 3] = a * 255;
    }
    c.putImageData(im, 0, 0); return cv;
  });
}

/** How much air has gone by: runs on faster in a gust, and never back. */
let blown = 0, last = -1;

export function drawColdFog(c: C, s: State, from: Cold[], T: number, now: number) {
  const dt = last < 0 || now < last ? 0 : Math.min(0.1, now - last), g = gust(now); last = now; blown += dt * (0.45 + g * 0.9);
  if (!from.length) return;
  const art = (wisps ??= make());
  c.save(); c.globalCompositeOperation = "source-over";
  for (const f of from) {
    // the wind here: toward the nearest open stair; in a shut room it wanders a little about one way
    let wx = Math.cos(0.35 + 0.5 * Math.sin(now * 0.05)), wy = 0.5 * Math.sin(now * 0.07 + 1);
    const cx = f.hx + (f.hy & 1 ? 0.5 : 0) + 0.5, cy = f.hy * 0.866 + 0.577;
    let best = 1e9; for (const [sx, sy] of air.stairs) { const dx = sx - cx, dy = sy - cy, d = Math.hypot(dx, dy); if (d > 0.4 && d < best) { best = d; wx = dx / d; wy = dy / d; } }
    // seen from above and in front: it runs across the floor more than up or down it
    const l = Math.hypot(wx, wy * 0.7) || 1; wx /= l; wy = (wy * 0.7) / l;
    // it rolls as far as there is floor for it to roll on
    let far = f.flat ? 0.95 : 1.3;
    for (let d = 0.6; d <= 1.3; d += 0.35) { const row = Math.round((cy + wy * d - 0.577) / 0.866), col = Math.round(cx + wx * d - 0.5 - (row & 1 ? 0.5 : 0)); if (tileAt(s, col, row) !== FLOOR) { far = Math.min(far, Math.max(0.3, d - 0.35)); break; } }
    const n = f.flat ? 3 : 6, ang = Math.atan2(wy, wx);
    for (let k = 0; k < n; k++) {
      const r = hash(f.id * 3.7 + k * 9.1), run = blown * (f.flat ? 0.1 : 0.13) * (0.85 + 0.3 * r) + k / n + hash(f.id * 1.9), p = run % 1, turn = Math.floor(run), q = hash(f.id + k * 5.3 + turn * 2.9);
      const side = (q - 0.5) * (f.flat ? 0.6 : 0.62), sway = Math.sin(p * 4.2 + q * TAU) * 0.09 * p, d = (f.flat ? -0.35 : -0.18) + far * (0.08 + 0.92 * (1 - Math.pow(1 - p, 1.35)));
      const x = f.x + T * (wx * d - wy * (side + sway)), y = f.y + T * ((f.flat ? 0 : 0.3) + wy * d + wx * (side * 0.45 + sway * 0.6));
      const a = f.a * Math.pow(Math.sin(Math.PI * Math.pow(p, 0.7)), 1.3) * (f.flat ? 0.85 : 1) * (0.65 + 0.35 * g);
      if (a < 0.02) continue;
      const w = T * (0.7 + 0.8 * p) * (0.85 + 0.35 * q) * (0.45 + 0.55 * Math.min(1, far / 0.95)), h = w * (0.42 - 0.08 * p), mix = (now * 0.22 + q * 3) % 1, one = Math.floor(now * 0.22 + q * 3 + k + f.id) % KINDS;
      c.save(); c.translate(x, y); c.rotate(ang * 0.9 + (q - 0.5) * 0.25 + sway); if (q > 0.5) c.scale(1, -1);
      // on ice, white on white: a cold blue shade under it shows where it goes
      if (f.flat) { c.globalAlpha = a * 0.8; c.drawImage(shade(art, one), -w * 0.35, -h * 0.5 + T * 0.03, w, h); }
      // it churns: one shape melts into the next as it goes
      c.globalAlpha = a * (1 - mix); c.drawImage(art[one], -w * 0.35, -h * 0.5, w, h);
      c.globalAlpha = a * mix; c.drawImage(art[(one + 1) % KINDS], -w * 0.35, -h * 0.5, w, h);
      c.restore();
    }
  }
  c.restore();
}

/** The same wisp in the blue of its own shadow. */
const shades: HTMLCanvasElement[] = [];
function shade(art: HTMLCanvasElement[], k: number) {
  return (shades[k] ??= (() => { const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d")!; c.drawImage(art[k], 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = "#4f8fb4"; c.fillRect(0, 0, W, H); return cv; })());
}
