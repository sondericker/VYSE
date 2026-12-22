// The desert's own small life, drawn in the world's units (one unit = one hex). Seen from above, as the
// rooms are; "up" off the ground is drawn up the screen by K.up. Every one is small and has no outline.
import { Bug, C, K, NX, NY, Pal, SX, SY, TAU, blinkOf, flickOf, frame, hair, legPairs, normal, shadow, step, tube } from "./kit";

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

// ------------------------------------------------------------------ snakes

/** The forked tongue, out along `a` from (x, y), by f 0..1. */
function tongue(c: C, x: number, y: number, a: number, f: number, len: number, ink: boolean) {
  if (f <= 0.02) return;
  const l = len * f, ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l, fk = len * 0.28 * f;
  c.strokeStyle = ink ? "rgba(20,10,20,0.9)" : "#b8242c"; c.lineWidth = hair(len * 0.07, 0.6); c.lineCap = "round";
  c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey);
  const w = Math.sin(K.now * 60) * 0.25;
  c.lineTo(ex + Math.cos(a - 0.5 + w) * fk, ey + Math.sin(a - 0.5 + w) * fk); c.moveTo(ex, ey); c.lineTo(ex + Math.cos(a + 0.5 - w) * fk, ey + Math.sin(a + 0.5 - w) * fk); c.stroke();
}

const COBRA_N = 28;
/** The Egyptian cobra. It glides with its body in the track its head made; near him it rears, spreads its hood and sways. */
export function cobra(c: C, b: Bug) {
  const N = COBRA_N, P = b.pal, sz = b.sz, rear = b.rear, t = K.now + b.seed;
  b.spine!.sample(b.x, b.y, N);
  // the front of the body rises off the ground into a column, the hood at the top
  const kR = 10, H = sz * 0.34 * rear, sway = Math.sin(t * 1.9) * sz * 0.05 * rear, sway2 = Math.cos(t * 1.9) * sz * 0.02 * rear;
  // its shadow: the body on the ground, and the risen part laid down along the light
  c.fillStyle = "rgba(0,0,0,0.2)"; c.save(); c.translate(sz * 0.02, sz * 0.03); tube(c, N, sz * 0.07, (u) => 1 - u * 0.75); c.restore();
  if (rear > 0.02) {
    const bx = SX[kR], by = SY[kR], ang = normal(kR, N);
    for (let i = 0; i < kR; i++) {
      const u = (kR - i) / kR, gx = bx + Math.cos(ang) * sz * 0.012 * (kR - i), gy = by + Math.sin(ang) * sz * 0.012 * (kR - i);
      SX[i] = SX[i] + (gx - SX[i]) * rear + sway * u * u + sway2 * u; SY[i] = SY[i] + (gy - SY[i]) * rear - Math.pow(u, 0.85) * H * K.up;
    }
    shadow(c, bx + sz * 0.14 * rear, by + sz * 0.02, sz * 0.13 * rear, sz * 0.035, 0.18 * rear);
  }
  const hood = clamp((rear - 0.4) / 0.5);
  const w = (u: number) => {
    const neck = u * (N - 1), hd = neck < 1 ? 0.9 : neck < 7 ? 1 + hood * 1.9 * Math.sin(((neck - 1) / 6) * Math.PI) : 1;
    return hd * (u < 0.1 ? 0.85 : u < 0.55 ? 1 : 1 - (u - 0.55) * 1.9);
  };
  c.fillStyle = P.a; tube(c, N, sz * 0.08, w);
  if (!P.ink) {
    // round: shaded on the side away from the light, a gleam along the side toward it
    c.save(); c.globalAlpha = K.ga * (0.32); c.fillStyle = P.b; c.translate(sz * 0.006, sz * 0.009); tube(c, N, sz * 0.05, w); c.restore();
    c.strokeStyle = P.c; c.globalAlpha = K.ga * (0.55); c.lineWidth = hair(sz * 0.009, 0.5); c.beginPath();
    for (let i = 1; i < N - 4; i++) { const r = sz * 0.08 * 0.3 * w(i / (N - 1)), px = SX[i] - r * 0.6, py = SY[i] - r * 0.8; i === 1 ? c.moveTo(px, py) : c.lineTo(px, py); }
    c.stroke(); c.globalAlpha = K.ga;
    // the dark throat band shows on the spread hood
    if (hood > 0.05) {
      c.globalAlpha = K.ga * (hood); c.fillStyle = P.b;
      for (const k of [3, 5]) { normal(k, N); const r = sz * 0.032 * w(k / (N - 1)); c.beginPath(); c.ellipse(SX[k], SY[k], r * 0.95, sz * 0.012, Math.atan2(NY, NX), 0, TAU); c.fill(); }
      c.fillStyle = P.d; c.beginPath(); normal(4, N); c.ellipse(SX[4], SY[4], sz * 0.032 * w(4 / (N - 1)) * 0.5, sz * 0.009, Math.atan2(NY, NX), 0, TAU); c.fill(); c.globalAlpha = K.ga;
    }
  }
  // the head
  const ha = Math.atan2(SY[0] - SY[1], SX[0] - SX[1]) + (rear > 0.3 ? Math.sin(t * 1.3) * 0.2 * rear : 0);
  frame(c, SX[0], SY[0], ha, sz);
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0.012, 0, 0.042, 0.03, 0, 0, TAU); c.fill();
  c.fillStyle = P.b; c.beginPath(); c.ellipse(-0.004, 0, 0.018, 0.022, 0, 0, TAU); c.globalAlpha = K.ga * (P.ink ? 0 : 0.5); c.fill(); c.globalAlpha = K.ga;
  c.fillStyle = P.ink ? P.e : "#120a04"; for (const s of [-1, 1]) { c.beginPath(); c.arc(0.026, s * 0.019, 0.0065, 0, TAU); c.fill(); }
  if (!P.ink) { c.fillStyle = "rgba(255,240,210,.7)"; for (const s of [-1, 1]) { c.beginPath(); c.arc(0.028, s * 0.017, 0.0022, 0, TAU); c.fill(); } }
  c.restore();
  tongue(c, SX[0] + Math.cos(ha) * sz * 0.05, SY[0] + Math.sin(ha) * sz * 0.05, ha, Math.max(b.flick, rear > 0.5 ? flickOf(t, 0.3, 1.1) : 0), sz * 0.09, P.ink);
}

const VIPER_N = 22;
/** The horned viper, side-winding: its body lies across the way it goes, and it leaves its J-shaped tracks behind. */
export function viperTracks(c: C, b: Bug) {
  const T = b.trail; if (!T || !b.tn) return;
  c.lineCap = "round";
  const ga = c.globalAlpha, dark = b.pal.ink ? "rgba(0,0,0,0.3)" : "rgba(78,50,20,0.17)", light = b.pal.ink ? "rgba(255,170,150,0.12)" : "rgba(255,238,200,0.1)";
  for (let k = 0; k < b.tn; k++) {
    const x = T[k * 4], y = T[k * 4 + 1], a = T[k * 4 + 2], age = K.now - T[k * 4 + 3], f = clamp(1 - age / 20) * clamp(age * 2);
    if (f <= 0) continue;
    // each a short straight bar with a hook at the head end: a J, laid where the body touched down
    const L = b.sz * 0.3, ux = Math.cos(a), uy = Math.sin(a), hk = b.sz * 0.07;
    c.globalAlpha = ga * f; c.strokeStyle = dark; c.lineWidth = hair(b.sz * 0.045);
    c.beginPath(); c.moveTo(x - ux * L, y - uy * L); c.lineTo(x + ux * L, y + uy * L); c.quadraticCurveTo(x + ux * (L + hk), y + uy * (L + hk), x + ux * (L + hk * 0.4) + uy * hk, y + uy * (L + hk * 0.4) - ux * hk); c.stroke();
    c.strokeStyle = light; c.lineWidth = hair(b.sz * 0.014); c.beginPath(); c.moveTo(x - ux * L + uy * b.sz * 0.03, y - uy * L - ux * b.sz * 0.03); c.lineTo(x + ux * L + uy * b.sz * 0.03, y + uy * L - ux * b.sz * 0.03); c.stroke();
  }
  c.globalAlpha = ga;
}
export function viper(c: C, b: Bug) {
  const N = VIPER_N, P = b.pal, sz = b.sz, t = K.now + b.seed, moving = clamp(b.v / 0.05);
  // the body's axis, tail to head, lies across its way
  const ax = b.a - 1.15, ux = Math.cos(ax), uy = Math.sin(ax), nx = -uy, ny = ux, A = sz * (0.1 + 0.03 * moving), L = sz * 0.8;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1), s = L * (0.5 - u), wv = Math.sin(u * TAU * 0.95 - b.ph) + (1 - moving) * 0.6 * Math.sin(u * 7 + 1);
    SX[i] = b.x + ux * s + nx * A * wv; SY[i] = b.y + uy * s + ny * A * wv;
  }
  const bury = b.bury;
  if (bury > 0.01) {
    // a shallow scoop of sand where it lies
    c.fillStyle = P.ink ? `rgba(0,0,0,${0.16 * bury})` : `rgba(90,62,30,${0.18 * bury})`; c.beginPath(); c.ellipse(b.x, b.y, L * 0.55, L * 0.3, ax, 0, TAU); c.fill();
  }
  c.globalAlpha = K.ga * (1 - bury * 0.82);
  c.fillStyle = "rgba(0,0,0,0.18)"; c.save(); c.translate(sz * 0.015, sz * 0.025); tube(c, N, sz * 0.11, (u) => (u < 0.08 ? 0.8 : 1 - u * 0.75)); c.restore();
  const w = (u: number) => (u < 0.07 ? 0.95 : u < 0.12 ? 0.7 : 1 - Math.pow(u, 1.6) * 0.8);
  c.fillStyle = P.a; tube(c, N, sz * 0.11, w);
  if (!P.ink) {
    // paired blotches down the back, and a pale line between
    c.fillStyle = P.b;
    for (let i = 4; i < N - 2; i += 2) { normal(i, N); const r = sz * 0.022 * w(i / (N - 1)); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(SX[i] + NX * r * s, SY[i] + NY * r * s, sz * 0.016, sz * 0.011, Math.atan2(NY, NX), 0, TAU); c.fill(); } }
    c.strokeStyle = P.c; c.globalAlpha = K.ga * ((1 - bury * 0.82) * 0.4); c.lineWidth = hair(sz * 0.01); c.beginPath(); for (let i = 3; i < N - 3; i++) i === 3 ? c.moveTo(SX[i], SY[i]) : c.lineTo(SX[i], SY[i]); c.stroke();
  }
  c.globalAlpha = K.ga;
  // a little sand flicked over its back as it settles
  if (bury > 0.05 && bury < 0.98 && !P.ink) {
    c.fillStyle = "rgba(232,206,152,0.8)";
    for (let k = 0; k < 7; k++) { const q = (t * 2.3 + k * 0.37) % 1, i = 3 + ((k * 5) % (N - 6)); c.beginPath(); c.arc(SX[i] + Math.sin(k * 7) * sz * 0.05 * q, SY[i] - Math.sin(q * Math.PI) * sz * 0.06, sz * 0.008, 0, TAU); c.fill(); }
  }
  // the head, with a horn over each eye; buried, they are all that shows
  const ha = Math.atan2(SY[0] - SY[2], SX[0] - SX[2]);
  frame(c, SX[0], SY[0], ha, sz);
  c.globalAlpha = K.ga * (1 - bury * 0.7);
  c.fillStyle = P.a; c.beginPath(); c.moveTo(0.06, 0); c.quadraticCurveTo(0.05, 0.045, -0.01, 0.042); c.quadraticCurveTo(-0.035, 0.02, -0.03, 0); c.quadraticCurveTo(-0.035, -0.02, -0.01, -0.042); c.quadraticCurveTo(0.05, -0.045, 0.06, 0); c.fill();
  c.globalAlpha = K.ga;
  c.strokeStyle = P.ink ? P.a : P.d; c.lineWidth = hair(0.01); c.lineCap = "round"; c.beginPath();
  for (const s of [-1, 1]) { c.moveTo(0.022, s * 0.03); c.quadraticCurveTo(0.03, s * 0.05, 0.022, s * 0.064); } c.stroke();
  const bl = blinkOf(t, b.seed, 5.3);
  c.fillStyle = P.ink ? P.e : "#1a0f04"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(0.025, s * 0.027, 0.0085, 0.0085 * bl, 0, 0, TAU); c.fill(); }
  if (!P.ink) { c.fillStyle = "rgba(255,226,150,.8)"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(0.025, s * 0.027, 0.0028, 0.006 * bl, 0, 0, TAU); c.fill(); } }
  c.restore();
  if (bury < 0.5) tongue(c, SX[0] + Math.cos(ha) * sz * 0.06, SY[0] + Math.sin(ha) * sz * 0.06, ha, b.flick, sz * 0.08, P.ink);
}

// ------------------------------------------------------------------ beetles, ants, crawlers

const SC_HX = [0.2, 0.02, -0.12], SC_FX = [0.42, 0.06, -0.42], SC_R = [0.36, 0.44, 0.4];
/** The sacred scarab, walking backwards on its front legs, its hind legs up on its ball of dung. */
export function scarab(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, moving = clamp(b.v / 0.02), R = 0.42;
  // the ball rolls the way it goes; the beetle faces back along it, head down
  const bx = b.bx, by = b.by, br = sz * R;
  shadow(c, bx + br * 0.25, by + br * 0.45, br * 1.05, br * 0.45, 0.25);
  if (!b.dance) shadow(c, b.x + sz * 0.05, b.y + sz * 0.12, sz * 0.4, sz * 0.18, 0.2);
  // the ball: dark, lumpy, a few bits of straw that turn with it
  c.fillStyle = P.ink ? P.a : "#4a3520"; c.beginPath(); c.arc(bx, by - br * 0.1, br, 0, TAU); c.fill();
  if (!P.ink) {
    const g = c.createRadialGradient(bx - br * 0.35, by - br * 0.5, br * 0.1, bx, by - br * 0.1, br);
    g.addColorStop(0, "rgba(160,124,80,0.8)"); g.addColorStop(1, "rgba(40,26,12,0)"); c.fillStyle = g; c.beginPath(); c.arc(bx, by - br * 0.1, br, 0, TAU); c.fill();
    const ua = b.a, cx = Math.cos(ua), cy = Math.sin(ua);
    c.strokeStyle = "rgba(196,160,96,0.75)"; c.lineWidth = hair(br * 0.08); c.beginPath();
    for (let k = 0; k < 6; k++) {
      const th = b.ball + k * 1.05, s = Math.sin(th), co = Math.cos(th), side = ((k * 37) % 9) / 9 - 0.5;
      if (co < 0) continue;
      const px = bx + (cx * s - cy * side) * br * 0.85, py = by - br * 0.1 + (cy * s + cx * side) * br * 0.85 - co * br * 0.2;
      c.moveTo(px - br * 0.12, py); c.lineTo(px + br * 0.1, py + br * 0.06);
    }
    c.stroke();
  }
  // the beetle: on the ground behind its ball, or up on top of it turning round to find its way
  const up = b.dance, x = up ? bx : b.x, y = up ? by - br * 1.0 : b.y, a = up ? b.a + Math.PI + Math.sin(K.now * 1.3 + b.seed) * 2.4 : b.a + Math.PI;
  frame(c, x, y, a, sz);
  c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = P.b; c.lineWidth = hair(0.05);
  c.beginPath();
  if (up) legPairs(c, 3, SC_HX, 0.12, SC_FX, SC_R, 0.05, K.now * 9, 1, 0.08);
  else {
    // front legs walk; the middle and hind ones reach back to grip the ball
    for (let s = -1; s <= 1; s += 2) {
      const k = step(b.ph + (s > 0 ? Math.PI : 0)) * 0.14 * moving;
      c.moveTo(0.22, s * 0.12); c.lineTo(0.36 + k * 0.5, s * 0.34); c.lineTo(0.5 + k, s * 0.38);
      const k2 = step(b.ph + (s > 0 ? 0 : Math.PI)) * 0.08 * moving;
      c.moveTo(0.0, s * 0.15); c.lineTo(-0.12, s * 0.42); c.lineTo(-0.34 + k2, s * 0.44);
      c.moveTo(-0.14, s * 0.12); c.lineTo(-0.38, s * 0.3); c.lineTo(-0.56, s * (0.18 + k2));
    }
  }
  c.stroke();
  // the toothed front legs, for digging
  if (!P.ink) { c.strokeStyle = P.b; c.lineWidth = hair(0.02); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(0.4, s * 0.33); c.lineTo(0.42, s * 0.41); c.moveTo(0.45, s * 0.35); c.lineTo(0.47, s * 0.42); } c.stroke(); }
  c.fillStyle = P.a;
  c.beginPath(); c.ellipse(-0.12, 0, 0.32, 0.25, 0, 0, TAU); c.fill();                   // wing cases
  c.beginPath(); c.ellipse(0.2, 0, 0.13, 0.21, 0, 0, TAU); c.fill();                     // pronotum
  // the head, a fan of teeth: the sun-disc's rays, the priests said
  c.beginPath(); c.moveTo(0.3, -0.14);
  for (let k = 0; k <= 6; k++) { const th = -1.1 + (k / 6) * 2.2; c.lineTo(0.33 + Math.cos(th) * (k % 2 ? 0.14 : 0.17), Math.sin(th) * (k % 2 ? 0.14 : 0.17)); }
  c.lineTo(0.3, 0.14); c.closePath(); c.fill();
  if (!P.ink) {
    c.strokeStyle = P.b; c.lineWidth = hair(0.018); c.beginPath(); c.moveTo(0.19, 0); c.lineTo(-0.43, 0); c.moveTo(0.08, -0.2); c.quadraticCurveTo(0.1, 0, 0.08, 0.2); c.stroke();
    // its gloss, which takes the light like a polished stone
    c.fillStyle = P.c; c.globalAlpha = K.ga * (0.55); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(-0.06, s * 0.12, 0.13, 0.04, s * 0.15, 0, TAU); c.fill(); } c.globalAlpha = K.ga;
    c.fillStyle = "rgba(255,250,230,0.8)"; c.beginPath(); c.arc(0.2, -0.08, 0.025, 0, TAU); c.fill();
  }
  c.restore();
}

/** One ant, along `a`; `carry` 0 nothing, 1 a crumb, 2 a bit of leaf. In the body frame a unit is its length. */
export function ant(c: C, x: number, y: number, a: number, sz: number, ph: number, moving: number, carry: number, P: Pal, feel: number) {
  frame(c, x, y, a, sz);
  c.strokeStyle = P.a; c.lineWidth = hair(0.05, 0.5); c.lineCap = "round"; c.beginPath();
  for (let i = 0; i < 3; i++) for (let s = -1; s <= 1; s += 2) {
    const k = step(ph + (((i + (s > 0 ? 1 : 0)) % 2) * Math.PI)) * 0.16 * moving, hx = 0.06 - i * 0.07;
    c.moveTo(hx, 0); c.lineTo(hx + (0.12 - i * 0.12) * 0.6 + k * 0.5, s * 0.2); c.lineTo(hx + (0.18 - i * 0.2) + k, s * 0.34);
  }
  // elbowed antennae, feeling the way
  const w = Math.sin(K.now * 11 + ph * 0.3) * 0.08 + feel * 0.15;
  c.moveTo(0.36, -0.04); c.lineTo(0.48, -0.1 - w); c.lineTo(0.6, -0.05 - w); c.moveTo(0.36, 0.04); c.lineTo(0.48, 0.1 + w); c.lineTo(0.6, 0.05 + w);
  c.stroke();
  c.fillStyle = P.a;
  c.beginPath(); c.ellipse(-0.3, 0, 0.2, 0.15, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(0.04, 0, 0.14, 0.07, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(0.3, 0, 0.1, 0.1, 0, 0, TAU); c.fill();
  if (!P.ink) { c.fillStyle = P.c; c.beginPath(); c.ellipse(-0.33, -0.05, 0.08, 0.04, 0, 0, TAU); c.fill(); }
  if (carry === 1) { c.fillStyle = P.ink ? P.a : "#f2e2bc"; c.beginPath(); c.arc(0.46, 0, 0.11, 0, TAU); c.fill(); }
  else if (carry === 2) { c.fillStyle = P.ink ? P.a : "#7f9a3c"; c.beginPath(); c.moveTo(0.4, 0); c.quadraticCurveTo(0.6, -0.42, 0.85, -0.3); c.quadraticCurveTo(0.7, 0.05, 0.4, 0); c.fill(); }
  c.restore();
}

/** An ant road: a column from one crack to another, carrying home what it has found. The ants are in b.trail, ANT numbers each. */
export const ANT = 7;
export function ants(c: C, b: Bug, x0: number, y0: number, x1: number, y1: number, mx: number, my: number) {
  const T = b.trail!, n = b.tn, P = b.pal;
  for (let k = 0; k < n; k++) {
    const o = k * ANT, u = T[o], dir = T[o + 1], carry = T[o + 2], ph = T[o + 3], scat = T[o + 4], side = T[o + 5], pause = T[o + 6];
    const q = 1 - u, px = q * q * x0 + 2 * q * u * mx + u * u * x1, py = q * q * y0 + 2 * q * u * my + u * u * y1;
    let tx = 2 * q * (mx - x0) + 2 * u * (x1 - mx), ty = 2 * q * (my - y0) + 2 * u * (y1 - my); const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    // they keep to a lane each way, wandering a little in it; scared, they break and run every way
    const wob = Math.sin(ph * 0.35 + k) * b.sz * 0.3 + side * b.sz * 0.9;
    const a = Math.atan2(ty * dir, tx * dir) + Math.sin(ph * 0.45 + k * 2) * 0.22 + scat * Math.sin(k * 3.7) * 2.5;
    const sx = px - ty * wob + Math.cos(k * 2.3) * scat * b.sz * 4, sy = py + tx * wob + Math.sin(k * 1.9) * scat * b.sz * 4;
    ant(c, sx, sy, a, b.sz, ph, pause > 0 ? 0 : 1, carry, P, pause > 0 ? 1 : 0);
  }
}

const CEN_N = 16;
/** A centipede: fifteen pairs of legs rippling from back to front, feelers out ahead, the long last legs trailing. */
export function centipede(c: C, b: Bug) {
  const N = CEN_N, P = b.pal, sz = b.sz, moving = clamp(b.v / 0.05);
  b.spine!.sample(b.x, b.y, N);
  c.fillStyle = "rgba(0,0,0,0.2)"; c.save(); c.translate(sz * 0.02, sz * 0.03); tube(c, N, sz * 0.07, () => 1); c.restore();
  c.strokeStyle = P.c; c.lineWidth = hair(sz * 0.012); c.lineCap = "round"; c.beginPath();
  for (let i = 1; i < N; i++) {
    const ang = normal(i, N), ph = b.ph * 1.6 - i * 0.62;
    for (let s = -1; s <= 1; s += 2) {
      const k = step(ph + (s > 0 ? Math.PI : 0), 0.55) * sz * 0.035 * moving, fx = Math.cos(ang), fy = Math.sin(ang);
      const r = sz * (i === N - 1 ? 0.06 : 0.075), hx = SX[i] + NX * s * sz * 0.025, hy = SY[i] + NY * s * sz * 0.025;
      const ex = SX[i] + NX * s * r + fx * k - (i === N - 1 ? fx * sz * 0.1 : 0), ey = SY[i] + NY * s * r + fy * k - (i === N - 1 ? fy * sz * 0.1 : 0);
      c.moveTo(hx, hy); c.lineTo((hx + ex) / 2 + NX * s * sz * 0.012 + fx * sz * 0.008, (hy + ey) / 2 + NY * s * sz * 0.012 + fy * sz * 0.008); c.lineTo(ex, ey);
    }
  }
  c.stroke();
  c.fillStyle = P.a; tube(c, N, sz * 0.068, (u) => (u < 0.06 ? 0.9 : 1 - u * 0.25));
  if (!P.ink) {
    c.strokeStyle = P.b; c.lineWidth = hair(sz * 0.011); c.beginPath();
    for (let i = 1; i < N - 1; i++) { normal(i, N); const r = sz * 0.032, mx = (SX[i] + SX[i + 1]) / 2, my = (SY[i] + SY[i + 1]) / 2; c.moveTo(mx + NX * r, my + NY * r); c.lineTo(mx - NX * r, my - NY * r); }
    c.stroke();
    c.fillStyle = P.c; c.globalAlpha = K.ga * (0.4); for (let i = 1; i < N - 1; i += 1) { c.beginPath(); c.arc(SX[i], SY[i], sz * 0.01, 0, TAU); c.fill(); } c.globalAlpha = K.ga;
  }
  const ha = Math.atan2(SY[0] - SY[1], SX[0] - SX[1]);
  frame(c, SX[0], SY[0], ha, sz);
  c.fillStyle = P.b; c.beginPath(); c.ellipse(0.01, 0, 0.04, 0.038, 0, 0, TAU); c.fill();
  const w = Math.sin(K.now * 7 + b.seed) * 0.12;
  c.strokeStyle = P.c; c.lineWidth = hair(0.008); c.beginPath();
  for (const s of [-1, 1]) { c.moveTo(0.04, s * 0.02); c.quadraticCurveTo(0.12, s * (0.05 + w * s * 0.2), 0.2, s * (0.09 + w * 0.3)); }
  c.stroke();
  c.strokeStyle = P.b; c.lineWidth = hair(0.012); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(0.03, s * 0.025); c.quadraticCurveTo(0.065, s * 0.03, 0.06, s * 0.005); } c.stroke();
  c.restore();
}

const SP_HX = [0.1, 0.06, 0.0, -0.05], SP_FX = [0.6, 0.25, -0.15, -0.5], SP_R = [0.42, 0.55, 0.52, 0.45];
/** A spider: eight legs in two alternating fours, stopping dead between dashes, its front legs lifted to feel. */
export function spider(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, moving = clamp(b.v / 0.04);
  shadow(c, b.x + sz * 0.08, b.y + sz * 0.12, sz * 0.4, sz * 0.25, 0.2);
  frame(c, b.x, b.y, b.a, sz);
  c.strokeStyle = P.b; c.lineWidth = hair(0.04); c.lineCap = "round"; c.lineJoin = "round"; c.beginPath();
  for (let i = 0; i < 4; i++) for (let s = -1; s <= 1; s += 2) {
    const off = ((i + (s > 0 ? 1 : 0)) % 2) * Math.PI, k = step(b.ph + off, 0.5) * 0.12 * moving, raise = i === 0 ? (1 - moving) * (0.5 + 0.5 * Math.sin(K.now * 3 + b.seed)) * 0.1 : 0;
    const fx = SP_FX[i] + k - raise, fy = s * (SP_R[i] - raise * 0.5), hx = SP_HX[i], hy = s * 0.07, kx = (hx + fx) / 2 + (fx - hx) * 0.15, ky = s * (SP_R[i] * 0.75 + 0.08);
    c.moveTo(hx, hy); c.lineTo(kx, ky); c.lineTo(fx, fy);
  }
  c.stroke();
  c.fillStyle = P.a; c.beginPath(); c.ellipse(-0.22, 0, 0.2, 0.15, 0, 0, TAU); c.fill();
  c.fillStyle = P.b; c.beginPath(); c.ellipse(0.06, 0, 0.12, 0.1, 0, 0, TAU); c.fill();
  if (!P.ink) {
    c.fillStyle = P.c; c.globalAlpha = K.ga * (0.7); c.beginPath(); for (let k = 0; k < 4; k++) { c.moveTo(-0.12 - k * 0.07, 0); c.ellipse(-0.12 - k * 0.07, 0, 0.022, 0.06 - k * 0.01, 0, 0, TAU); } c.fill(); c.globalAlpha = K.ga;
    c.fillStyle = "rgba(255,240,220,0.8)"; for (const [ex, ey] of EYES8) { c.beginPath(); c.arc(ex, ey, 0.014, 0, TAU); c.fill(); }
  }
  c.strokeStyle = P.b; c.lineWidth = hair(0.035); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(0.15, s * 0.04); c.lineTo(0.22, s * 0.07); c.lineTo(0.26, s * 0.03); } c.stroke();
  c.restore();
}
const EYES8: [number, number][] = [[0.14, -0.035], [0.14, 0.035], [0.11, -0.06], [0.11, 0.06]];

const SCO_HX = [0.12, 0.06, 0.0, -0.06], SCO_FX = [0.24, 0.06, -0.14, -0.32], SCO_R = [0.32, 0.38, 0.38, 0.34];
/**
 * A scorpion. Its tail is jointed in three dimensions: back along the ground, then up and forward over its back,
 * the sting held over the middle of it. Afraid, it lifts tail and claws. In a beam it glows, as scorpions do.
 */
export function scorpion(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, moving = clamp(b.v / 0.03), fear = b.fear, t = K.now + b.seed;
  shadow(c, b.x + sz * 0.06, b.y + sz * 0.1, sz * 0.5, sz * 0.24, 0.22);
  const glow = b.glow;
  if (glow > 0.02 && !P.ink) {
    c.save(); c.globalCompositeOperation = "lighter";
    const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, sz * 0.8); g.addColorStop(0, `rgba(110,255,220,${0.35 * glow})`); g.addColorStop(1, "rgba(110,255,220,0)");
    c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, sz * 0.8, 0, TAU); c.fill(); c.restore();
  }
  const body = glow > 0.02 && !P.ink ? `rgba(${Math.round(196 - 60 * glow)},${Math.round(176 + 79 * glow)},${Math.round(110 + 110 * glow)},1)` : P.a;
  frame(c, b.x, b.y, b.a, sz);
  c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = P.b; c.lineWidth = hair(0.035); c.beginPath(); legPairs(c, 4, SCO_HX, 0.08, SCO_FX, SCO_R, 0.07, b.ph, moving, 0.07, 0.9); c.stroke();
  // the claws: arms out ahead, pincers that open and close
  const open = 0.25 + 0.25 * Math.max(0, Math.sin(t * 2.1)) + fear * 0.4;
  for (let s = -1; s <= 1; s += 2) {
    const ex = 0.3 + fear * 0.04, ey = s * (0.22 + fear * 0.12), px = 0.46 + fear * 0.02, py = s * (0.2 + fear * 0.1);
    c.strokeStyle = body; c.lineWidth = hair(0.05); c.beginPath(); c.moveTo(0.16, s * 0.06); c.lineTo(ex, ey); c.lineTo(px, py); c.stroke();
    c.fillStyle = body; c.beginPath(); c.ellipse(px + 0.04, py, 0.075, 0.05, s * 0.2, 0, TAU); c.fill();
    c.strokeStyle = body; c.lineWidth = hair(0.03); c.beginPath(); c.moveTo(px + 0.08, py - s * 0.02); c.lineTo(px + 0.17, py - s * 0.02 - s * open * 0.08); c.moveTo(px + 0.08, py + s * 0.02); c.lineTo(px + 0.16, py + s * 0.03 + s * open * 0.04); c.stroke();
  }
  // carapace and the segments of the back
  c.fillStyle = body; c.beginPath(); c.ellipse(0.12, 0, 0.1, 0.09, 0, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(0.06, -0.1); c.quadraticCurveTo(-0.14, -0.15, -0.28, -0.06); c.lineTo(-0.28, 0.06); c.quadraticCurveTo(-0.14, 0.15, 0.06, 0.1); c.closePath(); c.fill();
  if (!P.ink) { c.strokeStyle = P.b; c.globalAlpha = K.ga * (0.6); c.lineWidth = hair(0.015); c.beginPath(); for (let k = 0; k < 5; k++) { const x = 0.02 - k * 0.06; c.moveTo(x, -0.11 + k * 0.008); c.lineTo(x, 0.11 - k * 0.008); } c.stroke(); c.globalAlpha = K.ga; c.fillStyle = "#140c04"; c.beginPath(); c.arc(0.16, -0.02, 0.014, 0, TAU); c.arc(0.16, 0.02, 0.014, 0, TAU); c.fill(); }
  c.restore();
  // the tail, in three dimensions: back from the body, then up and over; drawn in screen space so "up" stays up
  const ca = Math.cos(b.a), sa = Math.sin(b.a), lash = Math.sin(t * 7) * 0.06 * fear;
  let px = b.x - ca * sz * 0.28, py = b.y - sa * sz * 0.28, pz = 0, back = 1, upz = 0, side = 0;
  c.strokeStyle = body; c.lineCap = "round";
  for (let k = 0; k < 6; k++) {
    const curl = 0.55 + fear * 0.25 + k * (0.3 + fear * 0.06) + Math.sin(t * 1.3) * 0.04, len = sz * (k === 5 ? 0.08 : 0.1);
    back = Math.cos(curl * (k / 5) * 1.9); upz = Math.sin(curl * (k / 5) * 1.9 + 0.3); side = lash * k;
    const nx = px + (-ca * back - sa * side) * len, ny = py + (-sa * back + ca * side) * len, nz = pz + Math.abs(upz) * len * 1.2;
    c.lineWidth = hair(sz * (0.075 - k * 0.006)); c.beginPath(); c.moveTo(px, py - pz * K.up); c.lineTo(nx, ny - nz * K.up); c.stroke();
    px = nx; py = ny; pz = nz;
  }
  // the bulb and the sting, pointing forward
  c.fillStyle = body; c.beginPath(); c.arc(px, py - pz * K.up, sz * 0.045, 0, TAU); c.fill();
  c.strokeStyle = P.ink ? P.a : P.b; c.lineWidth = hair(sz * 0.02); c.beginPath(); c.moveTo(px, py - pz * K.up); c.lineTo(px + ca * sz * 0.07, py + sa * sz * 0.07 - pz * K.up + sz * 0.03 * K.up); c.stroke();
}

const CR_HX = [0.16, 0.04], CR_FX = [0.36, 0.12], CR_R = [0.22, 0.26];
/** A cricket. It sits, sings (its wings shiver), and jumps: a long arc, its shadow staying on the ground. */
export function cricket(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, z = b.z, sing = b.pump, t = K.now + b.seed;
  shadow(c, b.x + sz * 0.05, b.y + sz * 0.08, sz * 0.45 / (1 + z * 6), sz * 0.16 / (1 + z * 6), 0.24);
  frame(c, b.x, b.y - z * K.up, b.a, sz);
  const fly = z > 0.002 ? 1 : 0;
  c.strokeStyle = P.b; c.lineWidth = hair(0.035); c.lineCap = "round"; c.beginPath(); legPairs(c, 2, CR_HX, 0.06, CR_FX, CR_R, 0.08, b.ph, clamp(b.v / 0.05), 0.06); c.stroke();
  // the big hind legs, folded in a Z; out straight behind it in the air
  c.strokeStyle = P.a; c.lineWidth = hair(0.06); c.beginPath();
  for (const s of [-1, 1]) {
    if (fly) { c.moveTo(-0.05, s * 0.08); c.lineTo(-0.45, s * 0.2); c.lineTo(-0.75, s * 0.16); }
    else { c.moveTo(-0.05, s * 0.08); c.lineTo(-0.42, s * 0.2); c.lineTo(-0.12, s * 0.27); }
  }
  c.stroke();
  c.fillStyle = P.a; c.beginPath(); c.ellipse(-0.12, 0, 0.32, 0.12, 0, 0, TAU); c.fill();
  // wing covers: they lift and shiver as it sings
  const sh = sing ? Math.sin(t * 90) * 0.02 + 0.03 : 0;
  c.fillStyle = P.b; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.08, s * 0.02); c.quadraticCurveTo(-0.15, s * (0.13 + sh), -0.44, s * (0.03 + sh * 0.5)); c.lineTo(-0.44, 0); c.lineTo(0.08, 0); c.fill(); }
  if (sing && !P.ink) { c.strokeStyle = "rgba(255,240,200,0.25)"; c.lineWidth = hair(0.012); for (const k of [0, 1]) { const q = (t * 2.2 + k * 0.5) % 1; c.globalAlpha = K.ga * (1 - q); c.beginPath(); c.arc(-0.1, 0, 0.3 + q * 0.4, -0.5, 0.5); c.stroke(); c.beginPath(); c.arc(-0.1, 0, 0.3 + q * 0.4, Math.PI - 0.5, Math.PI + 0.5); c.stroke(); } c.globalAlpha = K.ga; }
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0.22, 0, 0.1, 0.1, 0, 0, TAU); c.fill();
  c.strokeStyle = P.c; c.lineWidth = hair(0.012); c.beginPath();
  const sw = Math.sin(t * 2.7) * 0.35;
  for (const s of [-1, 1]) { c.moveTo(0.3, s * 0.04); c.bezierCurveTo(0.6, s * (0.1 + sw * 0.2), 0.9, s * (0.1 - sw * 0.3), 1.1, s * (0.3 + sw * 0.25)); }
  c.stroke();
  if (!P.ink) { c.fillStyle = "#120a04"; c.beginPath(); c.arc(0.26, -0.06, 0.025, 0, TAU); c.arc(0.26, 0.06, 0.025, 0, TAU); c.fill(); }
  c.restore();
}

// ------------------------------------------------------------------ lizards

/** A lizard's legs: the spine bends, the feet plant and swing on the diagonal, toes spread. */
function lizardLegs(c: C, ph: number, moving: number, bendK: number, hips: ArrayLike<number>, reach: number, toes: boolean, toe = 0.03) {
  for (let i = 0; i < hips.length; i++) for (let s = -1; s <= 1; s += 2) {
    const f = step(ph + ((i + (s > 0 ? 1 : 0)) % 2) * Math.PI, 0.6), k = f * 0.09 * moving, fwd = i === 0 ? 1 : -1;
    const hx = hips[i], hy = s * 0.035 + bendK * hx, fx = hx + 0.05 * fwd + k, fy = s * reach + bendK * hx;
    const ex = hx + (fwd > 0 ? 0.0 : -0.02) + k * 0.4, ey = s * reach * 0.75 + bendK * hx;
    c.moveTo(hx, hy); c.lineTo(ex, ey); c.lineTo(fx, fy);
    if (toes) for (let j = -1; j <= 1; j++) { const ta = (s > 0 ? 1.57 : -1.57) + fwd * 0.4 + j * 0.55; c.moveTo(fx, fy); c.lineTo(fx + Math.cos(ta) * toe, fy + Math.sin(ta) * toe); }
  }
}

/** The agama: up on its forelegs, nodding its bright head at the world (push-ups), then a dash with its tail held high. */
export function agama(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, moving = clamp(b.v / 0.06), t = K.now + b.seed, bend = Math.sin(b.ph) * 0.25 * moving + Math.sin(t * 0.7) * 0.04;
  const pump = b.pump, lift = pump * Math.max(0, Math.sin(t * 9)) * 0.03;
  shadow(c, b.x + sz * 0.03, b.y + sz * 0.05, sz * 0.32, sz * 0.07, 0.22);
  frame(c, b.x, b.y - lift * sz * K.up, b.a, sz);
  c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = P.a; c.lineWidth = hair(0.03); c.beginPath(); lizardLegs(c, b.ph, moving, bend, LIZ_HIPS, 0.11, true, 0.025); c.stroke();
  // the tail, a long taper, swinging with the spine
  const tw = Math.sin(b.ph - 1.2) * 0.12 * moving;
  c.fillStyle = P.a; c.beginPath(); c.moveTo(-0.1, -0.03 - bend * 0.1);
  c.bezierCurveTo(-0.3, -0.03 - bend * 0.5 + tw, -0.5, tw * 1.5 - bend * 0.2, -0.72, tw * 0.5 + 0.03 * Math.sin(t * 1.1));
  c.bezierCurveTo(-0.5, tw * 1.5 - bend * 0.2 + 0.016, -0.3, 0.03 - bend * 0.5 + tw, -0.1, 0.03 - bend * 0.1); c.fill();
  if (!P.ink) { c.strokeStyle = P.b; c.globalAlpha = K.ga * (0.6); c.lineWidth = hair(0.012); c.beginPath(); for (let k = 1; k < 7; k++) { const x = -0.12 - k * 0.08, y = tw * (k / 5) * 1.2 - bend * 0.3 * (1 - k / 7); c.moveTo(x, y - 0.026 + k * 0.003); c.lineTo(x, y + 0.026 - k * 0.003); } c.stroke(); c.globalAlpha = K.ga; }
  // body: stout, bent in the walk
  c.beginPath(); c.moveTo(0.16, 0); c.bezierCurveTo(0.12, -0.07, -0.02, -0.075 + bend * 0.1, -0.13, -0.035 - bend * 0.1); c.lineTo(-0.13, 0.035 - bend * 0.1); c.bezierCurveTo(-0.02, 0.075 + bend * 0.1, 0.12, 0.07, 0.16, 0); c.fill();
  if (!P.ink) {
    c.fillStyle = P.c; c.globalAlpha = K.ga * (0.55); for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(0.1 - k * 0.055, bend * 0.08 * (k / 4) * 0, 0.011, 0, TAU); c.fill(); } c.globalAlpha = K.ga;
  }
  // the head: in display it flushes orange
  const hc = pump > 0.05 && !P.ink ? `rgba(${230},${Math.round(150 - 40 * pump)},${Math.round(60 - 20 * pump)},1)` : P.a;
  c.save(); c.translate(0.16, 0); c.rotate(b.look * 0.5);
  c.fillStyle = hc; c.beginPath(); c.moveTo(-0.02, -0.045); c.quadraticCurveTo(0.08, -0.05, 0.12, 0); c.quadraticCurveTo(0.08, 0.05, -0.02, 0.045); c.closePath(); c.fill();
  if (!P.ink) { c.fillStyle = "#140a04"; for (const s of [-1, 1]) { c.beginPath(); c.arc(0.05, s * 0.03, 0.009 * blinkOf(t, b.seed), 0, TAU); c.fill(); } }
  c.restore();
  c.restore();
  if (b.flick > 0) tongue(c, b.x + Math.cos(b.a + b.look * 0.5) * sz * 0.29, b.y + Math.sin(b.a + b.look * 0.5) * sz * 0.29, b.a + b.look * 0.5, b.flick * 0.5, sz * 0.05, P.ink);
}
const LIZ_HIPS = [0.08, -0.1];

/** The gecko, up on the walls at night: pale, banded, sticky-toed, with the great eyes it licks clean. */
export function gecko(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, moving = clamp(b.v / 0.05), t = K.now + b.seed, bend = Math.sin(b.ph) * 0.3 * moving + Math.sin(t * 0.5) * 0.05;
  shadow(c, b.x + sz * 0.02, b.y + sz * 0.04, sz * 0.3, sz * 0.07, 0.18);
  frame(c, b.x, b.y, b.a, sz);
  c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = P.a; c.lineWidth = hair(0.032); c.beginPath(); lizardLegs(c, b.ph, moving, bend, LIZ_HIPS, 0.12, false); c.stroke();
  // toe pads: little fans of five
  c.fillStyle = P.c; for (let i = 0; i < 2; i++) for (let s = -1; s <= 1; s += 2) { const f = step(b.ph + ((i + (s > 0 ? 1 : 0)) % 2) * Math.PI, 0.6) * 0.09 * moving, hx = LIZ_HIPS[i], fx = hx + 0.05 * (i ? -1 : 1) + f, fy = s * 0.12 + bend * hx; for (let j = -2; j <= 2; j++) { const a = (s > 0 ? 1.57 : -1.57) + (i ? -0.5 : 0.5) * s + j * 0.38; c.beginPath(); c.arc(fx + Math.cos(a) * 0.03, fy + Math.sin(a) * 0.03, 0.01, 0, TAU); c.fill(); } }
  const tw = Math.sin(b.ph - 1.2) * 0.1 * moving + Math.sin(t * 0.8) * 0.03;
  c.fillStyle = P.a; c.beginPath(); c.moveTo(-0.1, -0.035 - bend * 0.1);
  c.bezierCurveTo(-0.25, -0.05 - bend * 0.5 + tw, -0.42, tw * 1.5, -0.55, tw * 0.6 + 0.04);
  c.bezierCurveTo(-0.42, tw * 1.5 + 0.03, -0.25, 0.05 - bend * 0.5 + tw, -0.1, 0.035 - bend * 0.1); c.fill();
  c.beginPath(); c.moveTo(0.14, 0); c.bezierCurveTo(0.1, -0.065, -0.02, -0.07 + bend * 0.1, -0.12, -0.04 - bend * 0.1); c.lineTo(-0.12, 0.04 - bend * 0.1); c.bezierCurveTo(-0.02, 0.07 + bend * 0.1, 0.1, 0.065, 0.14, 0); c.fill();
  if (!P.ink) { c.strokeStyle = P.b; c.globalAlpha = K.ga * (0.7); c.lineWidth = hair(0.022); c.beginPath(); for (const x of [0.06, -0.03, -0.11, -0.22, -0.33, -0.43]) { const y = x < -0.1 ? tw * ((-x - 0.1) / 0.45) * 1.3 - bend * 0.3 : bend * 0.05; const r = x < -0.1 ? 0.04 - (-x - 0.1) * 0.07 : 0.055; c.moveTo(x, y - r); c.lineTo(x - 0.012, y + r); } c.stroke(); c.globalAlpha = K.ga; }
  // big head, bigger eyes; now and then a lick across one of them
  c.save(); c.translate(0.14, bend * 0.05); c.rotate(b.look * 0.6);
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0.05, 0, 0.075, 0.058, 0, 0, TAU); c.fill();
  const lick = (t % 7.3) < 0.35 ? Math.sin(((t % 7.3) / 0.35) * Math.PI) : 0;
  for (const s of [-1, 1]) {
    c.fillStyle = P.ink ? P.e : "#c9b25a"; c.beginPath(); c.arc(0.06, s * 0.042, 0.022, 0, TAU); c.fill();
    if (!P.ink) { c.fillStyle = "#120a04"; c.beginPath(); c.ellipse(0.06, s * 0.042, 0.004, 0.016 * blinkOf(t, b.seed + s, 4.1), 0, 0, TAU); c.fill(); }
  }
  if (lick > 0 && !P.ink) { c.fillStyle = "#d0607a"; c.beginPath(); c.ellipse(0.1 - lick * 0.02, 0.035 * lick, 0.02, 0.009, 0.8, 0, TAU); c.fill(); }
  c.restore();
  c.restore();
}

// ------------------------------------------------------------------ in the air

/** A fly: a dark speck with a blur of wings, or on the ground, rubbing its hands. */
export function fly(c: C, b: Bug) {
  const sz = b.sz, P = b.pal, t = K.now + b.seed, air = b.z > 0.01;
  if (air) shadow(c, b.x, b.y + b.z * 0.25, sz * 0.25, sz * 0.1, 0.12);
  frame(c, b.x, b.y - b.z * K.up, b.a, sz);
  if (air) {
    c.fillStyle = P.ink ? P.a : "rgba(230,240,255,0.4)"; const f = 0.6 + 0.4 * Math.sin(t * 140);
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(-0.05, s * 0.28 * f, 0.22, 0.12, s * 0.5, 0, TAU); c.fill(); }
  } else {
    c.strokeStyle = P.a; c.lineWidth = hair(0.06, 0.5); c.beginPath(); const rub = Math.sin(t * 22) * 0.05;
    for (const s of [-1, 1]) { c.moveTo(0.1, s * 0.05); c.lineTo(0.32 + rub * s, s * 0.06); c.moveTo(-0.05, s * 0.06); c.lineTo(-0.1, s * 0.3); c.moveTo(-0.15, s * 0.05); c.lineTo(-0.35, s * 0.25); }
    c.stroke();
    c.fillStyle = P.ink ? P.a : "rgba(220,230,240,0.45)"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(-0.25, s * 0.08, 0.25, 0.08, s * 0.25, 0, TAU); c.fill(); }
  }
  c.fillStyle = P.a; c.beginPath(); c.ellipse(-0.05, 0, 0.22, 0.13, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(0.17, 0, 0.1, 0, TAU); c.fill();
  if (!P.ink) { c.fillStyle = "#8e2a1c"; c.beginPath(); c.arc(0.2, -0.07, 0.055, 0, TAU); c.arc(0.2, 0.07, 0.055, 0, TAU); c.fill(); }
  c.restore();
}

