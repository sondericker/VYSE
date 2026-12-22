// A small turntable for the Examine viewer: points turned by yaw and pitch, a weak perspective, and shaded polygons
// drawn back to front on canvas 2D. Lit as the rooms are: a key light from the upper left and a warm torch low on the
// right. No WebGL: everything is paths, clips and affine-mapped bitmaps.
export type C = CanvasRenderingContext2D;
export type RGB = [number, number, number];
export type V3 = [number, number, number];

/** Key light (from the upper left, a little in front) and the torch (low, right, warm), in view space. */
const norm = (v: V3): V3 => { const k = 1 / Math.hypot(v[0], v[1], v[2]); return [v[0] * k, v[1] * k, v[2] * k]; };
export const KEY = norm([-0.62, 0.68, 0.48]);
export const TORCH = norm([0.75, -0.05, 0.55]);
export const TORCH_RGB: RGB = [255, 176, 96];

export class Cam {
  yaw = 0; pitch = 0; cx = 0; cy = 0; s = 100; D = 14;
  private cy_ = 1; private sy_ = 0; private cp = 1; private sp = 0;
  /** Where the object's own (0, oy, 0) sits on the screen: the turntable turns about the vertical through it. */
  oy = 0;
  set(yaw: number, pitch: number, cx: number, cy: number, s: number, oy = 0) {
    this.yaw = yaw; this.pitch = pitch; this.cx = cx; this.cy = cy; this.s = s; this.oy = oy;
    this.cy_ = Math.cos(yaw); this.sy_ = Math.sin(yaw); this.cp = Math.cos(pitch); this.sp = Math.sin(pitch);
  }
  /** Object space to view space (x right, y up, z toward the eye), written at out[i..i+2]. */
  view(x: number, y: number, z: number, out: Float64Array | number[], i: number) {
    const x1 = x * this.cy_ + z * this.sy_, z1 = -x * this.sy_ + z * this.cy_, y0 = y - this.oy;
    out[i] = x1; out[i + 1] = y0 * this.cp - z1 * this.sp; out[i + 2] = y0 * this.sp + z1 * this.cp;
  }
  /** A direction in object space to view space (no translation). */
  dir(x: number, y: number, z: number): V3 {
    const x1 = x * this.cy_ + z * this.sy_, z1 = -x * this.sy_ + z * this.cy_;
    return [x1, y * this.cp - z1 * this.sp, y * this.sp + z1 * this.cp];
  }
  /** A view-space direction back into object space. */
  undir(v: V3): V3 {
    const y = v[1] * this.cp + v[2] * this.sp, z1 = -v[1] * this.sp + v[2] * this.cp;
    return [v[0] * this.cy_ - z1 * this.sy_, y, v[0] * this.sy_ + z1 * this.cy_];
  }
  /** View space to the screen. */
  px(vx: number, vz: number) { return this.cx + vx * this.s * (this.D / (this.D - vz)); }
  py(vy: number, vz: number) { return this.cy - vy * this.s * (this.D / (this.D - vz)); }
  /** Object point straight to the screen. */
  project(x: number, y: number, z: number): [number, number, number] {
    const t = P3; this.view(x, y, z, t, 0); return [this.px(t[0], t[2]), this.py(t[1], t[2]), t[2]];
  }
  /** How many screen pixels one object unit is, near the middle. */
  get unit() { return this.s; }
}
const P3 = [0, 0, 0];

/** A bitmap laid on a face: the image coordinates of the face's vertices. */
export interface Tex { img: CanvasImageSource; uv: number[]; /** Already lit (an engraving relit per pixel): no shade laid over it. */ lit?: boolean }
export interface Face {
  idx: number[];
  rgb: RGB;
  /** Opacity. */
  a?: number;
  tex?: Tex;
  /** Drawn even when it faces away (glass, water). */
  two?: boolean;
  /** 0..1 a sheen where the key light glances off it (glass, water, polish); stone has none. */
  shine?: number;
  /** Outline: the dark line round each face, as the sprites have; 0 for none. */
  line?: number;
  /** A pale lip along the edges that face the light. */
  lip?: number;
  /** Added light rather than paint (glows). */
  add?: boolean;
  /** Draw after everything else in this mesh regardless of depth (decals on a face). */
  late?: boolean;
  /** Sorting bias in view units: + pulls it toward the eye. */
  bias?: number;
  /** Ambient floor for its light (glass glows from within). */
  amb?: number;
  /** A stroke of its own round the face (a crystal's bright facet edges). */
  edge?: string;
}
export interface Mesh { p: number[]; f: Face[] }

export const mesh = (): Mesh => ({ p: [], f: [] });
export function pt(m: Mesh, x: number, y: number, z: number) { m.p.push(x, y, z); return m.p.length / 3 - 1; }
/** Add a face, turned so that its normal points away from `inside` (a point within the solid it bounds). */
export function face(m: Mesh, idx: number[], f: Omit<Face, "idx">, inside?: V3): Face {
  if (inside) {
    const n = normalOf(m.p, idx), [x, y, z] = centroid(m.p, idx);
    if (n[0] * (x - inside[0]) + n[1] * (y - inside[1]) + n[2] * (z - inside[2]) < 0) { idx = idx.slice().reverse(); if (f.tex) f = { ...f, tex: { ...f.tex, uv: revUV(f.tex.uv) } }; }
  }
  const o = { idx, ...f } as Face; m.f.push(o); return o;
}
function revUV(uv: number[]) { const o: number[] = []; for (let i = uv.length - 2; i >= 0; i -= 2) o.push(uv[i], uv[i + 1]); return o; }
export function centroid(p: number[], idx: number[]): V3 {
  let x = 0, y = 0, z = 0; for (const i of idx) { x += p[i * 3]; y += p[i * 3 + 1]; z += p[i * 3 + 2]; }
  const k = 1 / idx.length; return [x * k, y * k, z * k];
}
/** Newell's normal: steady for any planar-ish polygon. */
export function normalOf(p: number[], idx: number[]): V3 {
  let nx = 0, ny = 0, nz = 0;
  for (let k = 0; k < idx.length; k++) {
    const a = idx[k] * 3, b = idx[(k + 1) % idx.length] * 3;
    nx += (p[a + 1] - p[b + 1]) * (p[a + 2] + p[b + 2]);
    ny += (p[a + 2] - p[b + 2]) * (p[a] + p[b]);
    nz += (p[a] - p[b]) * (p[a + 1] + p[b + 1]);
  }
  const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l];
}

/** How a face with view normal n is lit: [r, g, b] multipliers and a sheen. */
export function lightOf(n: V3, amb = 0.34, flicker = 1): [number, number, number, number] {
  const d = Math.max(0, n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2]);
  const t = Math.max(0, n[0] * TORCH[0] + n[1] * TORCH[1] + n[2] * TORCH[2]) * 0.3 * flicker;
  const k = amb + 0.16 + d * 0.72;
  // the sheen: the key light mirrored toward the eye
  const rz = 2 * (n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2]) * n[2] - KEY[2];
  return [k + t, k + t * 0.69, k + t * 0.38, Math.pow(Math.max(0, rz), 18)];
}

interface Item { m: Mesh; f: Face; z: number; o: number; vis: boolean }
const pool: Item[] = [];
let vbuf = new Float64Array(3 * 256), sbuf = new Float64Array(2 * 256);

/**
 * Draw meshes. Each is lit and sorted on its own unless `together`, when their faces are sorted as one.
 * Returns nothing; the screen positions of the last mesh drawn stay in `screen` for overlays.
 */
export function render(c: C, cam: Cam, meshes: Mesh[], o: { together?: boolean; flicker?: number; alpha?: number } = {}) {
  if (o.together) { drawSet(c, cam, meshes, o); return; }
  for (const m of meshes) drawSet(c, cam, [m], o);
}

function drawSet(c: C, cam: Cam, meshes: Mesh[], o: { flicker?: number; alpha?: number }) {
  let n = 0, base = 0;
  let total = 0; for (const m of meshes) total += m.p.length / 3;
  if (vbuf.length < total * 3) { vbuf = new Float64Array(total * 3 * 2); sbuf = new Float64Array(total * 2 * 2); }
  const offs: number[] = [];
  for (const m of meshes) {
    offs.push(base);
    for (let i = 0; i < m.p.length; i += 3) {
      const j = base + i; cam.view(m.p[i], m.p[i + 1], m.p[i + 2], vbuf, j);
      sbuf[(j / 3) * 2] = cam.px(vbuf[j], vbuf[j + 2]); sbuf[(j / 3) * 2 + 1] = cam.py(vbuf[j + 1], vbuf[j + 2]);
    }
    base += m.p.length;
  }
  meshes.forEach((m, mi) => {
    const b = offs[mi] / 3;
    for (const f of m.f) {
      let z = 0; for (const i of f.idx) z += vbuf[(b + i) * 3 + 2]; z /= f.idx.length;
      const it = pool[n] ?? (pool[n] = { m, f, z: 0, o: 0, vis: true });
      it.m = m; it.f = f; it.z = z + (f.bias ?? 0) + (f.late ? 1000 : 0); it.o = b; n++;
    }
  });
  const list = pool.slice(0, n).sort((a, b) => a.z - b.z);
  const ga = c.globalAlpha * (o.alpha ?? 1);
  for (const it of list) drawFace(c, cam, it.f, it.o, ga, o.flicker ?? 1);
  c.globalAlpha = ga / (o.alpha ?? 1);
}

const nv: V3 = [0, 0, 0];
function drawFace(c: C, cam: Cam, f: Face, b: number, ga: number, flicker: number) {
  const idx = f.idx, k = idx.length;
  // the normal in view space, from three spread vertices
  const i0 = (b + idx[0]) * 3, i1 = (b + idx[Math.floor(k / 3)]) * 3, i2 = (b + idx[Math.floor((2 * k) / 3)]) * 3;
  void i1; void i2;
  // Newell's normal, so that a concave face (an arrowhead of glass) still knows which way it looks
  let nx = 0, ny = 0, nz = 0;
  for (let q = 0; q < k; q++) {
    const a = (b + idx[q]) * 3, e = (b + idx[(q + 1) % k]) * 3;
    nx += (vbuf[a + 1] - vbuf[e + 1]) * (vbuf[a + 2] + vbuf[e + 2]);
    ny += (vbuf[a + 2] - vbuf[e + 2]) * (vbuf[a] + vbuf[e]);
    nz += (vbuf[a] - vbuf[e]) * (vbuf[a + 1] + vbuf[e + 1]);
  }
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  // facing the eye? (the eye is at z = D)
  const facing = nx * -vbuf[i0] + ny * -vbuf[i0 + 1] + nz * (cam.D - vbuf[i0 + 2]) > 0;
  if (!facing && !f.two) return;
  if (!facing) { nx = -nx; ny = -ny; nz = -nz; }
  nv[0] = nx; nv[1] = ny; nv[2] = nz;
  const [lr, lg, lb, sh] = lightOf(nv, f.amb ?? 0.34, flicker);
  c.beginPath();
  for (let q = 0; q < k; q++) { const s = (b + idx[q]) * 2; if (q) c.lineTo(sbuf[s], sbuf[s + 1]); else c.moveTo(sbuf[s], sbuf[s + 1]); }
  c.closePath();
  const a = (f.a ?? 1) * (facing ? 1 : 0.8);
  const col = (m: number) => `rgb(${Math.min(255, f.rgb[0] * lr * m) | 0},${Math.min(255, f.rgb[1] * lg * m) | 0},${Math.min(255, f.rgb[2] * lb * m) | 0})`;
  c.globalAlpha = ga * a;
  if (f.add) c.globalCompositeOperation = "lighter";
  if (f.tex) {
    const t = f.tex, s0 = (b + idx[0]) * 2, s1 = (b + idx[Math.floor(k / 3)]) * 2, s2 = (b + idx[Math.floor((2 * k) / 3)]) * 2;
    const u0 = 0, u1 = Math.floor(k / 3) * 2, u2 = Math.floor((2 * k) / 3) * 2;
    c.save(); c.clip();
    // close the hairline the clip leaves at shared edges: paint the face's own colour under the bitmap first
    if (!t.lit && !f.late) { c.fillStyle = col(1); c.fill(); }
    affine(c, t.uv[u0], t.uv[u0 + 1], t.uv[u1], t.uv[u1 + 1], t.uv[u2], t.uv[u2 + 1], sbuf[s0], sbuf[s0 + 1], sbuf[s1], sbuf[s1 + 1], sbuf[s2], sbuf[s2 + 1]);
    c.drawImage(t.img, 0, 0);
    c.restore();
    if (!t.lit) {
      // the bitmap is painted in full light: lay the shade over it, and the torch's warmth
      const m = (lr + lg + lb) / 3;
      if (m < 1) { c.fillStyle = `rgba(14,8,18,${Math.min(0.92, (1 - m) * 1.05) * a})`; c.globalAlpha = ga; c.fill(); }
      const w = lr - lb; if (w > 0.02) { c.globalCompositeOperation = "lighter"; c.fillStyle = `rgba(255,150,60,${Math.min(0.3, w * 0.22)})`; c.globalAlpha = ga * a; c.fill(); c.globalCompositeOperation = "source-over"; }
    }
  } else {
    c.fillStyle = col(1); c.fill();
    if (!f.add && (f.a ?? 1) >= 0.99) { c.strokeStyle = c.fillStyle; c.lineWidth = 1; c.stroke(); }
  }
  if (f.shine && sh > 0.01) { c.globalCompositeOperation = "lighter"; c.fillStyle = `rgba(255,248,226,${Math.min(0.8, sh * f.shine)})`; c.globalAlpha = ga; c.fill(); }
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = ga;
  if (f.edge) { c.strokeStyle = f.edge; c.lineWidth = Math.max(1, cam.s * 0.008); c.lineJoin = "round"; c.stroke(); }
  if (f.line) { c.strokeStyle = `rgba(36,23,11,${f.line})`; c.lineWidth = Math.max(1, cam.s * 0.012); c.lineJoin = "round"; c.stroke(); }
  if (f.lip) {
    // the edges that face the key light catch it: a pale lip, as the room's bevels have
    c.lineWidth = Math.max(1, cam.s * 0.01); c.lineCap = "round";
    for (let q = 0; q < k; q++) {
      const s = (b + idx[q]) * 2, e = (b + idx[(q + 1) % k]) * 2, ex = sbuf[e] - sbuf[s], ey = sbuf[e + 1] - sbuf[s + 1];
      // the outward side of the edge on screen, against the light's direction on screen (up and left)
      const L = Math.hypot(ex, ey) || 1, ox = ey / L, oy = -ex / L, w = -(ox * -0.7 + oy * -0.7) * (facing ? 1 : -1);
      if (w > 0.25) { c.strokeStyle = `rgba(255,244,214,${f.lip * Math.min(1, w)})`; c.beginPath(); c.moveTo(sbuf[s], sbuf[s + 1]); c.lineTo(sbuf[e], sbuf[e + 1]); c.stroke(); }
    }
  }
}

/** Set the transform that carries three image points onto three screen points. */
export function affine(c: C, u0: number, v0: number, u1: number, v1: number, u2: number, v2: number, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number) {
  const du1 = u1 - u0, dv1 = v1 - v0, du2 = u2 - u0, dv2 = v2 - v0, det = du1 * dv2 - du2 * dv1;
  if (Math.abs(det) < 1e-9) return;
  const dx1 = x1 - x0, dy1 = y1 - y0, dx2 = x2 - x0, dy2 = y2 - y0;
  const a = (dx1 * dv2 - dx2 * dv1) / det, cc = (dx2 * du1 - dx1 * du2) / det;
  const b = (dy1 * dv2 - dy2 * dv1) / det, d = (dy2 * du1 - dy1 * du2) / det;
  c.transform(a, b, cc, d, x0 - a * u0 - cc * v0, y0 - b * u0 - d * v0);
}

/** Draw an image on the plane through three object points (its corners (0,0), (w,0) and (0,h) go there). */
export function plane(c: C, cam: Cam, img: CanvasImageSource, w: number, h: number, p0: V3, p1: V3, p2: V3) {
  const a = cam.project(p0[0], p0[1], p0[2]), b = cam.project(p1[0], p1[1], p1[2]), d = cam.project(p2[0], p2[1], p2[2]);
  c.save(); affine(c, 0, 0, w, 0, 0, h, a[0], a[1], b[0], b[1], d[0], d[1]); c.drawImage(img, 0, 0); c.restore();
}
