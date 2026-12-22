// Raking light over a carving. The game's own engraved bitmap is kept exactly as painted (its light baked in from
// the top left); from where it is cut we work out how deep each pixel lies, and as the stone turns in the hands the
// light is moved across it: walls of the cuts that turn toward the light brighten, the others darken, and the cuts
// throw short shadows across their own floors. Held as it lies in the room, it looks just as it does there.
import type { V3 } from "./view3d";

export class Relit {
  readonly cv = document.createElement("canvas");
  private g: CanvasRenderingContext2D;
  private base: Uint8ClampedArray;
  private H: Float32Array;
  private nx: Float32Array; private ny: Float32Array; private nz: Float32Array;
  private im: ImageData;
  private last = "";
  readonly w: number; readonly h: number;

  /**
   * `albedo`: the carving as the game paints it. `cut`: alpha marks how deep the stone is cut there (0 surface .. 1
   * deepest). Both the same size. `depth`: how deep a full cut is, in pixels.
   */
  constructor(albedo: HTMLCanvasElement, cut: HTMLCanvasElement, private depth: number) {
    const w = (this.w = albedo.width), h = (this.h = albedo.height);
    this.cv.width = w; this.cv.height = h;
    this.g = this.cv.getContext("2d")!;
    this.base = albedo.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
    const cd = cut.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data, n = w * h;
    // the chisel leaves sloped walls: soften the cut twice
    let H = new Float32Array(n);
    for (let i = 0; i < n; i++) H[i] = -(cd[i * 4 + 3] / 255) * depth;
    for (let pass = 0; pass < 2; pass++) {
      const B = new Float32Array(n);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let t = 0, k = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) { t += H[yy * w + xx]; k++; } }
        B[y * w + x] = t / k;
      }
      H = B;
    }
    this.H = H;
    this.nx = new Float32Array(n); this.ny = new Float32Array(n); this.nz = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, l = x > 0 ? H[i - 1] : H[i], r = x < w - 1 ? H[i + 1] : H[i], u = y > 0 ? H[i - w] : H[i], d = y < h - 1 ? H[i + w] : H[i];
      const gx = (r - l) * 0.5, gy = (d - u) * 0.5, m = 1 / Math.hypot(gx, gy, 1);
      this.nx[i] = -gx * m; this.ny[i] = -gy * m; this.nz[i] = m;
    }
    this.im = this.g.createImageData(w, h);
    this.g.drawImage(albedo, 0, 0);
  }

  /**
   * Light it from `L`, the direction to the light in the carving's own frame (x along the bitmap's x, y down the
   * bitmap, z out of the face). Cheap enough to do every frame; skipped when the light has hardly moved.
   */
  relight(L: V3) {
    const key = `${L[0].toFixed(2)},${L[1].toFixed(2)},${L[2].toFixed(2)}`;
    if (key === this.last) return this.cv;
    this.last = key;
    const { w, h, base, H, nx, ny, nz } = this, o = this.im.data;
    // the light the bitmap was painted under: from the upper left, a little in front
    const k0 = 1 / Math.hypot(0.6, 0.6, 0.55), B0x = -0.6 * k0, B0y = -0.6 * k0, B0z = 0.55 * k0;
    const lz = Math.max(0.08, L[2]), lx = L[0], ly = L[1], flat = lz, flat0 = B0z;
    // shadows: march toward the light; a rise that climbs faster than the light falls hides it
    const pl = Math.hypot(lx, ly) || 1, sx = lx / pl, sy = ly / pl, rise = lz / pl;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, j = i * 4, a = base[j + 3];
      if (!a) { o[j + 3] = 0; continue; }
      const d = nx[i] * lx + ny[i] * ly + nz[i] * lz - flat, d0 = nx[i] * B0x + ny[i] * B0y + nz[i] * B0z - flat0;
      let f = 1 + (d - d0) * 1.35;
      const hh = H[i];
      if (hh < -0.05) {
        for (let s = 1; s <= 4; s++) {
          const xx = Math.round(x + sx * s * 1.5), yy = Math.round(y + sy * s * 1.5);
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) break;
          if (H[yy * w + xx] - hh > s * 1.5 * rise) { f *= 0.62; break; }
        }
      }
      if (f < 0.25) f = 0.25; else if (f > 1.6) f = 1.6;
      o[j] = base[j] * f; o[j + 1] = base[j + 1] * f; o[j + 2] = base[j + 2] * f; o[j + 3] = a;
    }
    this.g.putImageData(this.im, 0, 0);
    return this.cv;
  }
}
