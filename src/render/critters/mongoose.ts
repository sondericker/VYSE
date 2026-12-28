// The mongoose, drawn: seen from above like everything on the floor, but a warm-blooded thing on legs, so its back
// stands a little way up off its feet. A long grizzled body that bends as it goes, a sharp face, and a tail that is
// half of it. Its shoulders lead; its hips, and then its tail, come after wherever they went (trail: hips and three
// points of tail). Small, and with no outline, like the rest of the small life; no piece of any puzzle.
import { Bug, C, K, LIFT, SX, SY, TAU, blinkOf, frame, hair, shadow, step, tube } from "./kit";

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v), mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** From shoulders to hips, and each joint of the tail, in body lengths; and how far ahead of its shoulders its jaws are. */
const BACK = 0.36, TAIL = 0.15, JAWS = 0.19;
/** Laid out straight behind its shoulders. */
export function layBack(b: Bug) {
  const T = (b.trail ??= new Float32Array(8)), ca = Math.cos(b.a), sa = Math.sin(b.a);
  for (let i = 0, d = BACK; i < 4; i++, d += TAIL) { T[i * 2] = b.x - ca * d * b.sz; T[i * 2 + 1] = b.y - sa * d * b.sz; }
}
/** Its hips and tail follow its shoulders, however it moved. */
export function trailOn(b: Bug) {
  const T = b.trail; if (!T) return;
  let px = b.x, py = b.y, dx = -Math.cos(b.a), dy = -Math.sin(b.a);
  for (let i = 0; i < 4; i++) {
    const L = (i ? TAIL : BACK) * b.sz, k = i ? 0.1 : 0.16; let vx = T[i * 2] - px, vy = T[i * 2 + 1] - py, l = Math.hypot(vx, vy) || 1;
    // (each joint gives a little toward straight: a spine, not a string)
    vx = (vx / l) * (1 - k) + dx * k; vy = (vy / l) * (1 - k) + dy * k; l = Math.hypot(vx, vy) || 1; dx = vx / l; dy = vy / l;
    px = T[i * 2] = px + dx * L; py = T[i * 2 + 1] = py + dy * L;
  }
}
/** Where its jaws are (what it holds is there). */
export const JAW = { x: 0, y: 0 };
export function jaws(b: Bug) { const a = b.a + b.look * 0.8; JAW.x = b.x + Math.cos(a) * b.sz * JAWS; JAW.y = b.y + Math.sin(a) * b.sz * JAWS; return JAW; }

/** A smooth line through n points (PX, PY), as m points in SX/SY. */
const PX = new Float32Array(6), PY = new Float32Array(6);
function smooth(n: number, m: number) {
  for (let i = 0; i < m; i++) {
    const u = (i / (m - 1)) * (n - 1), k = Math.min(n - 2, Math.floor(u)), f = u - k, a = Math.max(0, k - 1), d = Math.min(n - 1, k + 2);
    const w0 = -0.5 * f + f * f - 0.5 * f * f * f, w1 = 1 - 2.5 * f * f + 1.5 * f * f * f, w2 = 0.5 * f + 2 * f * f - 1.5 * f * f * f, w3 = -0.5 * f * f + 0.5 * f * f * f;
    SX[i] = PX[a] * w0 + PX[k] * w1 + PX[k + 1] * w2 + PX[d] * w3; SY[i] = PY[a] * w0 + PY[k] * w1 + PY[k + 1] * w2 + PY[d] * w3;
  }
}
const BODY = [0.3, 0.56, 0.72, 0.84, 0.86, 0.9, 1, 1.04, 0.92, 0.42], BRUSH = [0.86, 0.8, 0.76, 0.72, 0.64, 0.52, 0.34, 0.1];
const along = (w: number[]) => (u: number) => { const q = u * (w.length - 1), k = Math.min(w.length - 2, Math.floor(q)); return mix(w[k], w[k + 1], q - k); };
const body = along(BODY), brush = along(BRUSH);

/**
 * rear: sitting up, 0..1; bury: crouched low; dance: every hair on end; flick: a paw at its face; z: in the air;
 * off: dead, and on its side; seed settles which side, and how it lies.
 */
export function mongoose(c: C, b: Bug) {
  const T = b.trail; if (!T) return;
  const P = b.pal, sz = b.sz, up = K.up, off = clamp(b.off ?? 0), sit = b.rear * (1 - off), low = b.bury, hair1 = b.dance * (1 - off), side = b.seed % 2 < 1 ? 1 : -1, bend = ((b.seed * 7) % 1) - 0.5;
  const moving = clamp(b.v / 0.12) * (1 - off), bound = clamp((b.v - 0.75) / 0.4), t = K.now + b.seed, breath = off ? 0 : Math.sin(t * 5) * 0.004;
  const hop = Math.max(0, Math.sin(b.ph)) * 0.05 * bound * sz, z = b.z + hop, hx = T[0], hy = T[1];
  let dx = b.x - hx, dy = b.y - hy; { const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; } const nx = -dy, ny = dx;
  // the line of its back: how high it is at the shoulders and at the hips
  const hS = mix(0.085 * (1 - 0.45 * low), 0.028, off) * sz + sit * 0.27 * sz + breath * sz, hH = mix(0.085 * (1 - 0.35 * low), 0.026, off) * sz * (1 - 0.35 * sit);
  const gx = mix(b.x, hx, 0.7 * sit), gy = mix(b.y, hy, 0.7 * sit), sx = gx, sy = gy - (hS + z) * up, px = hx, py = hy - (hH + z * 0.9) * up;
  const mx = (sx + px) / 2 + nx * bend * 0.16 * sz * off, my = (sy + py) / 2 + ny * bend * 0.16 * sz * off - (sit * 0.03 + hair1 * 0.035 * (1 - sit)) * sz * up;
  // its shadow
  if (sit < 0.6) { PX[0] = b.x; PY[0] = b.y; PX[1] = (b.x + hx) / 2; PY[1] = (b.y + hy) / 2; PX[2] = hx; PY[2] = hy; PX[3] = T[2]; PY[3] = T[3]; PX[4] = T[4]; PY[4] = T[5]; smooth(5, 9); c.fillStyle = `rgba(0,0,0,${0.2 / (1 + z * 5)})`; c.save(); c.translate(sz * 0.03, sz * 0.03); tube(c, 9, sz * 0.14, (u) => Math.min(1, 0.35 + u * 6) * (1 - u * 0.7)); c.restore(); }
  else shadow(c, hx + dx * sz * 0.05, hy + dy * sz * 0.05, sz * 0.13, sz * 0.08, 0.2);
  // the tail, under the rest of it
  const hu = (0.05 + hair1 * 0.1) * sz * up * (1 - off);
  PX[0] = px; PY[0] = py; for (let i = 1; i < 4; i++) { PX[i] = T[i * 2]; PY[i] = T[i * 2 + 1] - (hu * (i === 3 ? 0.5 + hair1 * 0.8 : 0.8) + z * 0.6 * up) - (i === 3 ? 0 : 0.01 * sz); }
  if (!off && moving < 0.3) { const w = Math.sin(t * (hair1 > 0.3 ? 9 : 1.7)) * 0.03 * sz; PX[3] += nx * w; PY[3] += ny * w; }
  smooth(4, 8); c.fillStyle = P.a; tube(c, 8, sz * 0.12 * (1 + hair1 * 0.95), brush);
  if (!P.ink) { c.fillStyle = P.b; c.globalAlpha = K.ga * 0.75; c.beginPath(); c.ellipse(SX[6], SY[6], sz * 0.05, sz * 0.026 * (1 + hair1), Math.atan2(SY[7] - SY[5], SX[7] - SX[5]), 0, TAU); c.fill(); c.globalAlpha = K.ga; }
  // the legs
  c.strokeStyle = P.b; c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = hair(sz * 0.038, 0.7); c.beginPath();
  for (let i = 0; i < 4; i++) {
    const fore = i < 2, s = i % 2 ? 1 : -1, qx = fore ? sx : px, qy = fore ? sy : py, ox = fore ? gx : hx, oy = fore ? gy : hy;
    if (off > 0.5) { // stiff, and all to the one side
      const f = 0.02 + (i % 2) * 0.05 * (fore ? 1 : -1), r = (0.17 - (i % 2) * 0.02) * sz * off; c.moveTo(qx, qy); c.lineTo(qx + nx * side * r + dx * f * sz * 1.4, qy + ny * side * r + dy * f * sz * 1.4); continue; }
    if (fore && sit > 0.4) { // held before its chest; or one of them at its face
      const g = 0, w = Math.sin(t * 13) * 0.02 * g, fx = Math.cos(b.a) * sz, fy = Math.sin(b.a) * sz;
      c.moveTo(sx + nx * s * 0.03 * sz, sy + 0.07 * sz * up); c.lineTo(sx + fx * 0.075 + nx * s * 0.02 * sz, sy + fy * 0.075 + mix(0.075, -0.045 + w, g) * sz * up); continue; }
    const q = step(b.ph + (bound > 0.5 ? (fore ? 0 : Math.PI * 0.8) + s * 0.25 : (fore === s > 0 ? 0 : Math.PI))), st = q * 0.075 * sz * moving, li = LIFT * 0.035 * sz * moving;
    c.moveTo(qx + nx * s * 0.03 * sz, qy + 0.02 * sz * up); c.lineTo(ox + nx * s * 0.055 * sz + dx * st, oy + ny * s * 0.055 * sz + dy * st - (li + z * 0.85) * up);
  }
  c.stroke();
  // the body
  const ha = b.a + b.look, fx = Math.cos(ha), fy = Math.sin(ha), nk = 0.07 * sz;
  PX[0] = sx + fx * nk; PY[0] = sy + fy * nk - (0.012 + sit * 0.05) * sz * up; PX[1] = sx; PY[1] = sy; PX[2] = mx; PY[2] = my; PX[3] = px; PY[3] = py; PX[4] = px - dx * 0.06 * sz; PY[4] = py - dy * 0.06 * sz + sit * 0.03 * sz * up;
  smooth(5, 13); c.fillStyle = P.a; const W = sz * 0.155 * (1 + hair1 * 0.3); tube(c, 13, W, body);
  if (!P.ink) {
    // lit along the back, darker under; and the pale-tipped hairs of its coat
    if (off > 0.5) { c.save(); c.translate(nx * side * sz * 0.03, ny * side * sz * 0.03); c.globalAlpha = K.ga * 0.36 * off; c.fillStyle = P.c; tube(c, 13, W * 0.4, body); c.restore(); }
    else { c.save(); c.translate(0, sz * 0.03); c.globalAlpha = K.ga * 0.3; c.fillStyle = P.b; tube(c, 13, W * 0.5, body); c.restore(); }
    c.globalAlpha = K.ga * 0.5; c.strokeStyle = P.c; c.lineWidth = hair(sz * 0.009, 0.5); c.beginPath();
    for (let i = 1; i < 12; i++) { const s = (i % 3) - 1, r = W * 0.24 * s, bx = SX[i], by = SY[i] - sz * 0.012, ex = SX[Math.max(0, i - 1)] - SX[Math.min(12, i + 1)], ey = SY[Math.max(0, i - 1)] - SY[Math.min(12, i + 1)], l = Math.hypot(ex, ey) || 1; c.moveTo(bx - (ey / l) * r, by + (ex / l) * r); c.lineTo(bx - (ey / l) * r * (1.1 + hair1) - (ex / l) * sz * 0.03, by + (ex / l) * r * (1.1 + hair1) - (ey / l) * sz * 0.03); }
    c.stroke(); c.globalAlpha = K.ga;
  }
  // the face: round ears set low and back, a sharp nose
  frame(c, PX[0] + fx * -0.012 * sz, PY[0] - fy * 0.012 * sz, ha + (off ? side * 0.25 * off : 0), sz * 1.28);
  c.fillStyle = P.b; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(-0.004, s * 0.037, 0.016, 0.014, 0, 0, TAU); c.fill(); }
  c.fillStyle = P.d; c.beginPath(); c.moveTo(-0.02, -0.036); c.quadraticCurveTo(0.03, -0.046, 0.06, -0.018); c.quadraticCurveTo(0.098, -0.01, 0.1, 0); c.quadraticCurveTo(0.098, 0.01, 0.06, 0.018); c.quadraticCurveTo(0.03, 0.046, -0.02, 0.036); c.quadraticCurveTo(-0.052, 0, -0.02, -0.036); c.closePath(); c.fill();
  if (!P.ink) {
    c.fillStyle = "#1a0e08"; c.beginPath(); c.arc(0.099, 0, 0.008, 0, TAU); c.fill();
    if (off > 0.5) { c.strokeStyle = "#1a0e08"; c.lineWidth = 0.006; c.beginPath(); c.moveTo(0.032, -side * 0.026); c.lineTo(0.048, -side * 0.021); c.stroke(); }
    else for (const s of [-1, 1]) { c.beginPath(); c.arc(0.043, s * 0.024, 0.0085 * blinkOf(t, b.seed), 0, TAU); c.fill(); }
  }
  c.restore();
  // washing: a paw over its nose, again and again
  if (sit > 0.4 && b.flick > 0.05) { const w = Math.sin(t * 12), g = b.flick, ex = PX[0] + fx * (0.07 + 0.02 * w) * sz, ey = PY[0] + fy * (0.07 + 0.02 * w) * sz + mix(0.09, 0.012 + 0.03 * w, g) * sz * up; c.strokeStyle = P.b; c.lineWidth = hair(sz * 0.034, 0.7); c.beginPath(); c.moveTo(sx + fx * 0.02 * sz, sy + 0.05 * sz * up); c.lineTo(sx + fx * 0.085 * sz, sy + fy * 0.085 * sz + 0.05 * sz * up); c.lineTo(ex, ey); c.stroke(); }
}
