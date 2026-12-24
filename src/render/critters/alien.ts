// The ship's small life: things that came aboard with it, or grew in it, or were made by it. The higher
// the floor, the more of them. Odd numbers of legs and eyes, light of their own, a little brass.
import { Act, Bug, C, K, NX, NY, SX, SY, TAU, actE, actP, blinkOf, frame, hair, normal, shadow, step, tube } from "./kit";

const ease = (u: number) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const glowA = (P: { g: string }, a: number) => `rgba(${P.g},${a})`;
/** A dot of light: a soft halo and a hot centre, added to what is there. */
function spark(c: C, x: number, y: number, r: number, P: { h1: string; h2: string; ink: boolean }, a: number) {
  if (P.ink || a <= 0.01) return;
  const o = c.globalCompositeOperation, ga = c.globalAlpha; c.globalCompositeOperation = "lighter"; c.globalAlpha = ga * Math.min(1, a);
  c.fillStyle = P.h1; c.beginPath(); c.arc(x, y, r * 3.2, 0, TAU); c.fill();
  c.fillStyle = P.h2; c.beginPath(); c.arc(x, y, r * 1.7, 0, TAU); c.fill();
  c.fillStyle = "rgba(240,255,250,0.9)"; c.beginPath(); c.arc(x, y, r * 0.7, 0, TAU); c.fill();
  c.globalCompositeOperation = o; c.globalAlpha = ga;
}

// ------------------------------------------------------------------ skitter: an insect with five legs and three eyes

/** Three legs on its left, two on its right, stepping in a ring, so it never quite walks straight. */
export function skitter(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, moving = clamp(b.v / 0.05), t = K.now + b.seed, lamps = actE(b, Act.Lamps, 0.1), groom = actE(b, Act.Groom, 0.2), pulse = actE(b, Act.Pulse, 0.2);
  shadow(c, b.x + sz * 0.06, b.y + sz * 0.1, sz * 0.45, sz * 0.2, 0.22);
  frame(c, b.x, b.y, b.a + Math.sin(b.ph * 0.5) * 0.06 * moving, sz);
  c.lineCap = "round"; c.lineJoin = "round";
  // five jointed legs, each three-segmented: up from the hip, out, and a fine hooked foot
  c.strokeStyle = P.b; c.lineWidth = hair(0.03); c.beginPath();
  for (let k = 0; k < 5; k++) {
    const s = k < 3 ? -1 : 1, i = k < 3 ? k : (k - 3) * 2 + 0.5, hx = 0.12 - i * 0.12, f = step(b.ph + (k * TAU) / 5, 0.6), d = f * 0.12 * moving;
    const kx = hx + 0.06 - i * 0.03, ky = s * 0.3, ax = hx + 0.12 - i * 0.12 + d, ay = s * (0.46 + (1 - Math.abs(f)) * 0.02), fx = ax + 0.04 - i * 0.04, fy = s * 0.55;
    c.moveTo(hx, s * 0.06); c.lineTo(kx, ky); c.lineTo(ax, ay); c.lineTo(fx + d * 0.3, fy);
  }
  c.stroke();
  // the abdomen, a shell you can see light moving inside
  c.fillStyle = P.a; c.beginPath(); c.moveTo(0.02, -0.16); c.bezierCurveTo(-0.3, -0.24, -0.55, -0.1, -0.6, 0); c.bezierCurveTo(-0.55, 0.1, -0.3, 0.24, 0.02, 0.16); c.closePath(); c.fill();
  if (!P.ink) {
    c.globalCompositeOperation = "lighter";
    for (let k = 0; k < 4; k++) { const q = (t * (0.8 + pulse * 2.5) + k / 4) % 1; c.fillStyle = glowA(P, (0.3 + pulse * 0.3) * Math.sin(q * Math.PI)); c.beginPath(); c.ellipse(-0.05 - q * 0.45, 0, 0.07 * (1 - q * 0.5), 0.1 * (1 - q * 0.6), 0, 0, TAU); c.fill(); }
    c.globalCompositeOperation = "source-over";
    c.strokeStyle = P.c; c.globalAlpha = K.ga * (0.6); c.lineWidth = hair(0.018); c.beginPath(); c.moveTo(-0.02, -0.12); c.quadraticCurveTo(-0.3, -0.16, -0.5, -0.04); c.stroke(); c.globalAlpha = K.ga;
  }
  c.fillStyle = P.b; c.beginPath(); c.ellipse(0.1, 0, 0.12, 0.13, 0, 0, TAU); c.fill();
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0.25, 0, 0.09, 0.1, 0, 0, TAU); c.fill();
  // grooming: its lone right foreleg comes up and wipes across its three eyes, again and again
  if (groom > 0) { const w = Math.sin(t * 6) * 0.07 * groom; c.strokeStyle = P.b; c.lineWidth = hair(0.03); c.beginPath(); c.moveTo(0.12, 0.06); c.lineTo(0.26, 0.2 - groom * 0.05); c.lineTo(0.33, w); c.stroke(); }
  // feelers with lamps at the ends, swinging to whatever moved
  const sw = Math.sin(t * 4.3) * 0.12 + b.look * 0.3;
  c.strokeStyle = P.c; c.lineWidth = hair(0.014); c.beginPath();
  for (const s of [-1, 1]) { c.moveTo(0.3, s * 0.05); c.bezierCurveTo(0.45, s * 0.12 + sw, 0.6, s * 0.08 + sw, 0.72, s * 0.22 + sw * 1.3); }
  c.stroke();
  c.restore();
  // three eyes in a row, and the two lamps
  const ca = Math.cos(b.a), sa = Math.sin(b.a), bl = blinkOf(t, b.seed, 2.9);
  for (let k = -1; k <= 1; k++) { const ex = b.x + (ca * 0.3 - sa * k * 0.05) * sz, ey = b.y + (sa * 0.3 + ca * k * 0.05) * sz; spark(c, ex, ey, sz * 0.022 * bl, P, 0.9); if (P.ink) { c.fillStyle = P.e; c.beginPath(); c.arc(ex, ey, sz * 0.015, 0, TAU); c.fill(); } }
  // its lamps: a slow glow; now and then a burst of short and long flashes, as if it were saying something
  const code = lamps > 0 ? (((Math.floor(t * 7) * 2654435761) >>> 0) % 3 === 0 ? 0.05 : 1) : -1;
  for (const s of [-1, 1]) { const lx = 0.72, ly = s * 0.22 + (Math.sin(t * 4.3) * 0.12 + b.look * 0.3) * 1.3; spark(c, b.x + (ca * lx - sa * ly) * sz, b.y + (sa * lx + ca * ly) * sz, sz * (0.025 + (code > 0.5 ? 0.012 : 0)), P, code >= 0 ? code : 0.6 + 0.4 * Math.sin(t * 3 + s)); }
}

// ------------------------------------------------------------------ triskel: legs all round, no front

/** A dome on three or five legs. It has no front: it goes any way without turning, its body slowly spinning. */
export function triskel(c: C, b: Bug) {
  // spinning, it turns twice round on the spot (and ends as it began); squatting, it settles down on folded legs and dims; rising, it stands tall
  const P = b.pal, sz = b.sz, n = b.legs, moving = clamp(b.v / 0.04), t = K.now + b.seed, spin = b.ph * 0.08 + t * 0.1 + (b.act === Act.Spin ? TAU * 2 * ease(actP(b)) : 0);
  const squat = actE(b, Act.Squat, 0.15), rise = actE(b, Act.Rise, 0.25);
  const bob = moving * Math.abs(Math.sin(b.ph * n * 0.5)) * 0.04 - squat * 0.09 + rise * 0.07;
  shadow(c, b.x + sz * 0.04, b.y + sz * 0.1, sz * 0.5, sz * 0.24, 0.24);
  const ca = Math.cos(b.a), sa = Math.sin(b.a);
  c.save(); c.translate(b.x, b.y); c.scale(sz, sz);
  c.strokeStyle = P.b; c.lineWidth = hair(0.05 / 1, 0.8); c.lineCap = "round"; c.lineJoin = "round"; c.beginPath();
  for (let k = 0; k < n; k++) {
    const th = spin + (k * TAU) / n, rx = Math.cos(th), ry = Math.sin(th), f = step(b.ph + (k * TAU) / n, 0.55) * 0.14 * moving;
    const fx = rx * (0.52 + squat * 0.06 - rise * 0.08) + ca * f, fy = ry * (0.4 + squat * 0.05 - rise * 0.06) + sa * f, kx = rx * (0.4 + squat * 0.12) + ca * f * 0.5, ky = ry * 0.3 - 0.18 - bob * (1 + rise) + sa * f * 0.5;
    c.moveTo(rx * 0.16, ry * 0.12 - 0.12 - bob); c.lineTo(kx, ky); c.lineTo(fx, fy);
  }
  c.stroke();
  // the dome
  const y0 = -0.16 - bob;
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0, y0, 0.24, 0.17, 0, 0, TAU); c.fill();
  if (!P.ink) {
    c.fillStyle = P.c; c.globalAlpha = K.ga * (0.5); c.beginPath(); c.ellipse(-0.06, y0 - 0.06, 0.1, 0.05, -0.3, 0, TAU); c.fill(); c.globalAlpha = K.ga;
    c.strokeStyle = P.b; c.lineWidth = hair(0.015); c.beginPath(); c.ellipse(0, y0 + 0.02, 0.18, 0.1, 0, 0, Math.PI); c.stroke();
  }
  c.restore();
  // its eyes run round the rim, one after another, like a lamp in a lighthouse
  for (let k = 0; k < n; k++) {
    const th = spin + ((k + 0.5) * TAU) / n, on = Math.pow(Math.max(0, Math.cos(th - t * 2.4)), 3), ex = b.x + Math.cos(th) * 0.2 * sz, ey = b.y + (Math.sin(th) * 0.12 - 0.15 - bob) * sz;
    if (Math.sin(th) < -0.2) continue;
    spark(c, ex, ey, sz * 0.022, P, (0.35 + 0.65 * on) * (1 - squat * 0.75));
    if (P.ink) { c.fillStyle = P.e; c.beginPath(); c.arc(ex, ey, sz * 0.02, 0, TAU); c.fill(); }
  }
}

// ------------------------------------------------------------------ the eelpede: a serpent with a thousand feet and lights along its back

const EEL_N = 34;
export function eelpede(c: C, b: Bug) {
  const N = EEL_N, P = b.pal, sz = b.sz, moving = clamp(b.v / 0.06), t = K.now + b.seed, rear = actE(b, Act.Rear, 0.25), pulse = actE(b, Act.Pulse, 0.2);
  b.spine!.sample(b.x, b.y, N);
  // rearing, it lifts its front off the deck and holds it there, swaying, tasting the air with its whiskers
  if (rear > 0) for (let i = 0; i < 10; i++) { const u = 1 - i / 10; SY[i] -= sz * 0.12 * rear * u * u * K.up; SX[i] += Math.sin(t * 1.6) * sz * 0.025 * rear * u * u; }
  c.fillStyle = "rgba(0,0,0,0.2)"; c.save(); c.translate(sz * 0.015, sz * 0.025); tube(c, N, sz * 0.06, (u) => 1 - u * 0.6); c.restore();
  // rows of little feet down both sides, rippling
  c.strokeStyle = P.c; c.lineWidth = hair(sz * 0.006, 0.6); c.lineCap = "round"; c.beginPath();
  for (let i = 2; i < N - 2; i++) {
    const ang = normal(i, N), w = (1 - (i / N) * 0.6) * sz * 0.03, ca = Math.cos(ang), sa = Math.sin(ang);
    for (let s = -1; s <= 1; s += 2) {
      const f = Math.sin(b.ph * 6.5 - i * 0.9 + (s > 0 ? 1.4 : 0)) * sz * 0.014 * (0.3 + moving);
      c.moveTo(SX[i] + NX * s * w, SY[i] + NY * s * w); c.lineTo(SX[i] + NX * s * (w + sz * 0.028) + ca * f, SY[i] + NY * s * (w + sz * 0.028) + sa * f);
    }
  }
  c.stroke();
  // a fin down each side, frilled
  if (!P.ink) {
    c.fillStyle = glowA(P, 0.18);
    for (let s = -1; s <= 1; s += 2) {
      c.beginPath();
      for (let i = 3; i < N - 1; i++) { normal(i, N); const w = (1 - (i / N) * 0.6) * sz * 0.03 + sz * (0.012 + 0.01 * Math.sin(t * 6 - i * 0.8)); i === 3 ? c.moveTo(SX[i] + NX * s * w, SY[i] + NY * s * w) : c.lineTo(SX[i] + NX * s * w, SY[i] + NY * s * w); }
      for (let i = N - 2; i >= 3; i--) { normal(i, N); const w = (1 - (i / N) * 0.6) * sz * 0.02; c.lineTo(SX[i] + NX * s * w, SY[i] + NY * s * w); }
      c.fill();
    }
  }
  c.fillStyle = P.a; tube(c, N, sz * 0.06, (u) => (u < 0.04 ? 1.1 : 1 - u * 0.6));
  if (!P.ink) {
    c.strokeStyle = P.b; c.lineWidth = hair(sz * 0.006); c.beginPath();
    for (let i = 2; i < N - 1; i += 2) { normal(i, N); const r = sz * 0.03 * (1 - (i / N) * 0.6); c.moveTo(SX[i] + NX * r, SY[i] + NY * r); c.quadraticCurveTo(SX[i] + (SX[i - 1] - SX[i]) * 0.8, SY[i] + (SY[i - 1] - SY[i]) * 0.8, SX[i] - NX * r, SY[i] - NY * r); }
    c.stroke();
  }
  // its lights: a wave running from head to tail, faster when it is afraid
  for (let i = 3; i < N - 2; i += 3) { const a = Math.pow(0.5 + 0.5 * Math.sin(t * (3 + b.fear * 6 + pulse * 9) - i * (0.35 + pulse * 0.4)), 3); spark(c, SX[i], SY[i], sz * 0.009, P, 0.25 + 0.75 * a); }
  // the head: a blunt lamp-eyed snout and two whiskers
  const ha = Math.atan2(SY[0] - SY[1], SX[0] - SX[1]);
  frame(c, SX[0], SY[0], ha, sz);
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0.01, 0, 0.045, 0.036, 0, 0, TAU); c.fill();
  const w = Math.sin(t * 5) * 0.015;
  c.strokeStyle = P.c; c.lineWidth = hair(0.005); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(0.04, s * 0.015); c.bezierCurveTo(0.08, s * (0.03 + w), 0.1, s * (0.01 - w), 0.14, s * (0.04 + w)); } c.stroke();
  c.restore();
  const ca = Math.cos(ha), sa = Math.sin(ha), bl = blinkOf(t, b.seed, 4.4);
  for (let k = -1; k <= 1; k++) spark(c, SX[0] + (ca * 0.025 - sa * k * 0.018) * sz, SY[0] + (sa * 0.025 + ca * k * 0.018) * sz, sz * 0.007 * bl, P, 1);
}

// ------------------------------------------------------------------ the hexlizard: six legs, three eyes on stalks, a frill

const HX_HIPS = [0.12, 0.0, -0.12];
export function hexlizard(c: C, b: Bug) {
  // a display: the frill flared for nothing; its three eyes off in three directions at once; its two tails lashing
  const P = b.pal, sz = b.sz, moving = clamp(b.v / 0.06), t = K.now + b.seed, bend = Math.sin(b.ph) * 0.22 * moving + Math.sin(t * 0.6) * 0.04;
  const frill = actE(b, Act.Frill, 0.2), roam = actE(b, Act.Eyes, 0.2), lash = actE(b, Act.Lash, 0.15), fear = Math.max(b.fear, frill);
  shadow(c, b.x + sz * 0.03, b.y + sz * 0.06, sz * 0.36, sz * 0.08, 0.22);
  frame(c, b.x, b.y, b.a, sz);
  c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = P.b; c.lineWidth = hair(0.028); c.beginPath();
  for (let i = 0; i < 3; i++) for (let s = -1; s <= 1; s += 2) {
    const f = step(b.ph * 1.2 + ((i + (s > 0 ? 1 : 0)) % 2) * Math.PI + i * 0.5, 0.6) * 0.08 * moving, hx = HX_HIPS[i], hy = s * 0.03 + bend * hx;
    const fx = hx + 0.04 - i * 0.04 + f, fy = s * 0.13 + bend * hx;
    c.moveTo(hx, hy); c.lineTo(hx + 0.01 + f * 0.3, s * 0.11 + bend * hx); c.lineTo(fx, fy);
    for (let j = -1; j <= 1; j += 2) { c.moveTo(fx, fy); c.lineTo(fx + 0.022 * (j * 0.6 + 0.5), fy + s * 0.022); }
  }
  c.stroke();
  // two tails from one root, flicking out of step
  c.fillStyle = P.a;
  for (let s = -1; s <= 1; s += 2) {
    const tw = Math.sin(b.ph - 1.2 + s * 0.6) * 0.1 * moving + Math.sin(t * (1.3 + s * 0.3)) * 0.05 + s * 0.06 + lash * Math.sin(t * (11 + s * 3)) * 0.09;
    c.beginPath(); c.moveTo(-0.14, -0.02 - bend * 0.12); c.bezierCurveTo(-0.3, -0.02 + tw * 0.5, -0.45, tw * 1.4, -0.62, tw * 1.6 + s * 0.04);
    c.bezierCurveTo(-0.45, tw * 1.4 + 0.012, -0.3, 0.02 + tw * 0.5, -0.14, 0.02 - bend * 0.12); c.fill();
  }
  c.beginPath(); c.moveTo(0.18, 0); c.bezierCurveTo(0.14, -0.06, -0.02, -0.065 + bend * 0.1, -0.16, -0.035 - bend * 0.12); c.lineTo(-0.16, 0.035 - bend * 0.12); c.bezierCurveTo(-0.02, 0.065 + bend * 0.1, 0.14, 0.06, 0.18, 0); c.fill();
  // a frill folded at the neck; afraid, it flares, colour running round it
  const fl = 0.25 + fear * 0.75;
  if (!P.ink || fl > 0.3) {
    for (let k = 0; k < 7; k++) {
      const th = -1.35 + (k / 6) * 2.7, r = 0.04 + 0.08 * fl, h = (t * 0.9 + k * 0.13) % 1;
      c.fillStyle = P.ink ? P.a : fear > 0.1 ? `hsla(${170 + 140 * h},80%,${55 + 15 * fear}%,${0.35 + 0.5 * fear})` : P.d;
      c.beginPath(); c.moveTo(0.12, 0); c.lineTo(0.12 - Math.cos(th) * r * 0.4 + Math.cos(th - 0.22) * r * 0.2, Math.sin(th - 0.2) * r); c.lineTo(0.12 - Math.cos(th) * r * 0.3, Math.sin(th + 0.2) * r); c.closePath(); c.fill();
    }
  }
  c.fillStyle = P.a; c.beginPath(); c.moveTo(0.1, -0.04); c.quadraticCurveTo(0.22, -0.05, 0.26, 0); c.quadraticCurveTo(0.22, 0.05, 0.1, 0.04); c.closePath(); c.fill();
  c.restore();
  // lights down the spine
  const ca = Math.cos(b.a), sa = Math.sin(b.a);
  for (let k = 0; k < 4; k++) { const x = 0.08 - k * 0.07, a = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.5 - k), 2); spark(c, b.x + ca * x * sz, b.y + sa * x * sz, sz * 0.008, P, a); }
  // three eyes on stalks that each look about on their own; they pull in when it is frightened
  for (let k = -1; k <= 1; k++) {
    const st = (0.07 + (k ? 0 : 0.02)) * (1 - b.fear * 0.7), look = b.look + Math.sin(t * (1.1 + k * 0.37 + roam * (1.5 + k)) + k * 2) * (0.5 + roam * 1.3), bx = 0.2, by = k * 0.025;
    const ex = bx + Math.cos(look + k * 0.5) * st, ey = by + Math.sin(look + k * 0.5) * st * 0.9;
    const X = (u: number, v: number) => b.x + (ca * u - sa * v) * sz, Y = (u: number, v: number) => b.y + (sa * u + ca * v) * sz;
    c.strokeStyle = P.a; c.lineWidth = hair(sz * 0.012); c.beginPath(); c.moveTo(X(bx, by), Y(bx, by)); c.lineTo(X(ex, ey), Y(ex, ey) - st * sz * 0.4 * K.up); c.stroke();
    c.fillStyle = P.ink ? P.a : "#e8f0e6"; c.beginPath(); c.arc(X(ex, ey), Y(ex, ey) - st * sz * 0.4 * K.up, sz * 0.018, 0, TAU); c.fill();
    spark(c, X(ex + 0.006, ey), Y(ex + 0.006, ey) - st * sz * 0.4 * K.up, sz * 0.007 * blinkOf(t, b.seed + k * 1.7, 3.3), P, 1);
  }
}

// ------------------------------------------------------------------ larva: a glowing grub that inches, leaving light behind

const LAR_N = 9;
export function larvaTrail(c: C, b: Bug) {
  const T = b.trail; if (!T || !b.tn || b.pal.ink) return;
  c.save(); c.globalCompositeOperation = "lighter";
  c.fillStyle = b.pal.g1;
  for (let k = 0; k < b.tn; k++) { const age = K.now - T[k * 3 + 2], f = 1 - age / 9; if (f <= 0) continue; c.globalAlpha = K.ga * (0.22 * f * f); c.beginPath(); c.arc(T[k * 3], T[k * 3 + 1], b.sz * (0.06 + 0.05 * f), 0, TAU); c.fill(); }
  c.globalAlpha = K.ga;
  c.restore();
}
export function larva(c: C, b: Bug) {
  // its light goes down and comes back, slowly, like breath; or it rears its front up and waves it, blind, searching
  const rear = actE(b, Act.Rear, 0.25), dim = actE(b, Act.Dim, 0.3);
  const N = LAR_N, P = b.pal, sz = b.sz, t = K.now + b.seed, lit = (0.55 + 0.45 * b.glow) * (1 - dim * 0.75);
  b.spine!.sample(b.x, b.y, N);
  if (rear > 0) for (let i = 0; i < 4; i++) { const u = 1 - i / 4; SY[i] -= sz * 0.3 * rear * u * K.up; SX[i] += Math.sin(t * 2.1) * sz * 0.12 * rear * u * u; }
  shadow(c, b.x + sz * 0.05, b.y + sz * 0.1, sz * 0.5, sz * 0.18, 0.18);
  if (!P.ink) {
    c.save(); c.globalCompositeOperation = "lighter";
    c.fillStyle = glowA(P, 0.08 * lit); c.beginPath(); c.arc(SX[4], SY[4], sz * 0.9, 0, TAU); c.fill();
    c.fillStyle = glowA(P, 0.12 * lit); c.beginPath(); c.arc(SX[4], SY[4], sz * 0.5, 0, TAU); c.fill();
    c.restore();
  }
  // the segments bunch and stretch in a wave from tail to head: that is how it goes
  for (let i = N - 1; i >= 0; i--) {
    const u = i / (N - 1), bulge = 1 + 0.18 * Math.sin(b.ph * 1.3 + i * 0.9), r = sz * 0.15 * (u < 0.15 ? 0.8 : 1 - u * 0.45) * bulge;
    c.fillStyle = P.a; c.beginPath(); c.arc(SX[i], SY[i] - r * 0.3, r, 0, TAU); c.fill();
    if (!P.ink) { c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = glowA(P, (0.25 + 0.25 * Math.sin(t * 3 - i * 0.7)) * lit); c.beginPath(); c.arc(SX[i], SY[i] - r * 0.45, r * 0.65, 0, TAU); c.fill(); c.restore(); }
  }
  const ha = Math.atan2(SY[0] - SY[1], SX[0] - SX[1]), ca = Math.cos(ha), sa = Math.sin(ha);
  c.strokeStyle = P.b; c.lineWidth = hair(sz * 0.02); c.beginPath(); for (const s of [-1, 1]) { const m = Math.sin(t * 6) * 0.3; c.moveTo(SX[0] + ca * sz * 0.07 - sa * s * sz * 0.03, SY[0] + sa * sz * 0.07 + ca * s * sz * 0.03 - sz * 0.03); c.lineTo(SX[0] + ca * sz * 0.13 - sa * s * sz * (0.02 + m * 0.02), SY[0] + sa * sz * 0.13 + ca * s * sz * (0.02 + m * 0.02) - sz * 0.03); } c.stroke();
}

// ------------------------------------------------------------------ blinker: a soft thing on three legs with eyes on stalks

export function blinker(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, moving = clamp(b.v / 0.04), fear = b.fear, n = b.legs, m = b.eyes;
  const wink = b.act === Act.Wink ? actP(b) : -1, stretch = actE(b, Act.Stretch, 0.25), sigh = actE(b, Act.Squash, 0.2);
  const hop = moving * Math.abs(Math.sin(b.ph * 1.5)) * 0.12, squash = 1 + moving * 0.12 * Math.cos(b.ph * 3) - fear * 0.25 - sigh * 0.22 * Math.sin(actP(b) * Math.PI), shiver = fear > 0.5 ? Math.sin(t * 50) * 0.015 : 0;
  shadow(c, b.x, b.y + sz * 0.05, sz * 0.4 * (1 - hop), sz * 0.15 * (1 - hop), 0.24);
  c.save(); c.translate(b.x + shiver * sz, b.y - hop * sz * K.up); c.scale(sz, sz);
  const face = Math.cos(b.a) >= 0 ? 1 : -1;
  // legs: n of them, thin, the odd one at the back
  c.strokeStyle = P.b; c.lineWidth = hair(0.05); c.lineCap = "round"; c.beginPath();
  for (let k = 0; k < n; k++) {
    const sx = (k - (n - 1) / 2) * (0.34 / Math.max(1, n - 1)) * 2, f = step(b.ph + (k * TAU) / n, 0.5) * 0.08 * moving;
    c.moveTo(sx * 0.6, -0.1); c.lineTo(sx * 0.9 + f * face, -0.02 - LIFTOF(b.ph + (k * TAU) / n) * 0.05 * moving); c.lineTo(sx + f * face * 1.4, 0.04 + hop * 0.5);
  }
  c.stroke();
  // the body: a soft drop that squashes as it lands
  const rw = 0.3 / Math.sqrt(squash), rh = 0.24 * squash, cy = -0.22 * squash;
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0, cy, rw, rh, 0, 0, TAU); c.fill();
  if (!P.ink) {
    c.fillStyle = P.c; c.globalAlpha = K.ga * (0.5); c.beginPath(); c.ellipse(-0.08 * face, cy - rh * 0.4, rw * 0.4, rh * 0.25, -0.3 * face, 0, TAU); c.fill(); c.globalAlpha = K.ga;
    c.fillStyle = P.b; c.globalAlpha = K.ga * (0.5); for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(Math.cos(k * 2.4) * rw * 0.6, cy + Math.sin(k * 1.7) * rh * 0.5 + rh * 0.2, 0.025, 0, TAU); c.fill(); } c.globalAlpha = K.ga;
    // a little mouth that opens when it is surprised
    c.fillStyle = "#1a0d18"; c.beginPath(); c.ellipse(0.17 * face, cy + rh * 0.35, 0.04, 0.015 + fear * 0.03, 0, 0, TAU); c.fill();
  }
  c.restore();
  // eyes on stalks: each one looks about by itself and blinks when it likes; afraid, they all pull in
  for (let k = 0; k < m; k++) {
    const sp = (k - (m - 1) / 2) / Math.max(1, (m - 1) / 2), len = (0.32 + 0.08 * Math.cos(k * 2.1)) * (1 - fear * 0.85) * (1 + stretch * 0.6), sway = Math.sin(t * (1.3 + k * 0.4) + k * 2) * 0.25 * (1 - stretch * 0.6) + sp * 0.5 * (1 - stretch * 0.4);
    const bx = sp * 0.16, by = -0.22 * squash - 0.2;
    const ex = bx + Math.sin(sway) * len, ey = by - Math.cos(sway) * len;
    const X = b.x + shiver * sz, Y = b.y - hop * sz * K.up;
    c.strokeStyle = P.a; c.lineWidth = hair(sz * 0.035); c.lineCap = "round"; c.beginPath(); c.moveTo(X + bx * sz, Y + by * sz); c.quadraticCurveTo(X + (bx + ex) * 0.5 * sz - sz * 0.05 * sp, Y + (by + ey) * 0.5 * sz, X + ex * sz, Y + ey * sz); c.stroke();
    // a wink runs along its eyes, one shutting after another
    const wk = wink >= 0 ? Math.abs(wink * (m + 1) - (k + 1)) : 9, r = sz * (0.065 + 0.015 * Math.cos(k * 3.3)), bl = Math.min(blinkOf(t, b.seed * 3 + k * 1.91, 2.3 + k * 0.7), wk < 0.5 ? wk * 2 : 1);
    c.fillStyle = P.ink ? P.a : "#f4efe4"; c.beginPath(); c.ellipse(X + ex * sz, Y + ey * sz, r, r * Math.max(0.12, bl), 0, 0, TAU); c.fill();
    if (bl > 0.3) {
      const lx = Math.cos(b.look + k) * r * 0.35 + face * r * 0.2, ly = Math.sin(b.look * 1.3 + k * 2) * r * 0.25;
      if (P.ink) { c.fillStyle = P.e; c.beginPath(); c.arc(X + ex * sz + lx, Y + ey * sz + ly, r * 0.4, 0, TAU); c.fill(); }
      else { c.fillStyle = "#120a18"; c.beginPath(); c.arc(X + ex * sz + lx, Y + ey * sz + ly, r * 0.48, 0, TAU); c.fill(); spark(c, X + ex * sz + lx, Y + ey * sz + ly, r * 0.22, P, 0.9); }
    }
  }
}
/** How high a foot is, by its phase (the gait's lift, without its stride). */
function LIFTOF(ph: number) { let u = (ph / TAU) % 1; if (u < 0) u += 1; return u < 0.5 ? 0 : Math.sin((u - 0.5) * 2 * Math.PI); }

// ------------------------------------------------------------------ drone: brass legs, a lens, a scanning light

export function drone(c: C, b: Bug) {
  // off: run down (ecology.ts): its light out, its body sunk on its legs
  const off = b.off ?? 0, P = b.pal, sz = b.sz, t = K.now + b.seed, moving = clamp(b.v / 0.04) * (1 - off);
  shadow(c, b.x + sz * 0.05, b.y + sz * 0.12, sz * 0.48, sz * 0.22, 0.26);
  // the scan: a thin fan of light swept over the floor ahead of it
  // a full scan: its turret goes once right round; a calibration: it lifts each leg in turn and sets it down
  const scan = b.act === Act.Scan ? ease(actP(b)) : 0, calib = b.act === Act.Calib ? actP(b) : -1;
  const look = b.a + b.look + scan * TAU, sweep = look + Math.sin(t * 1.7) * 0.5 * (1 - b.fear) * (1 - Math.sin(scan * Math.PI));
  if (!P.ink && off < 0.95) {
    c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha *= 1 - off;
    const L = sz * (1.4 + b.fear * 0.6), ex = Math.cos(sweep), ey = Math.sin(sweep);
    c.fillStyle = glowA(P, 0.07); c.beginPath(); c.moveTo(b.x + Math.cos(look) * sz * 0.12, b.y + Math.sin(look) * sz * 0.12 - sz * 0.16 * K.up);
    c.lineTo(b.x + (ex - ey * 0.14) * L, b.y + (ey + ex * 0.14) * L); c.lineTo(b.x + (ex + ey * 0.14) * L, b.y + (ey - ex * 0.14) * L); c.closePath(); c.fill();
    c.strokeStyle = glowA(P, 0.4); c.lineWidth = hair(sz * 0.012); c.beginPath(); c.moveTo(b.x + (ex - ey * 0.14) * L, b.y + (ey + ex * 0.14) * L); c.lineTo(b.x + (ex + ey * 0.14) * L, b.y + (ey - ex * 0.14) * L); c.stroke();
    c.restore();
  }
  frame(c, b.x, b.y, b.a, sz);
  // six legs of straight brass, jointed with pins
  c.strokeStyle = P.b; c.lineWidth = hair(0.04); c.lineCap = "butt"; c.lineJoin = "miter"; c.beginPath();
  for (let i = 0; i < 3; i++) for (let s = -1; s <= 1; s += 2) {
    const off = ((i + (s > 0 ? 1 : 0)) % 2) * Math.PI, f = step(b.ph + off, 0.55) * 0.1 * moving, hx = 0.14 - i * 0.14, kx = hx + (1 - i) * 0.06 + f * 0.4, fx = hx + (1 - i) * 0.12 + f;
    const li = i * 2 + (s > 0 ? 1 : 0), up = calib >= 0 ? Math.max(0, Math.sin((calib * 6 - li) * Math.PI)) * (Math.floor(calib * 6) === li ? 1 : 0) : 0;
    c.moveTo(hx, s * 0.16); c.lineTo(kx, s * (0.36 + up * 0.06)); c.lineTo(fx + up * 0.06, s * (0.5 - up * 0.16));
  }
  c.stroke();
  c.fillStyle = P.c; for (let i = 0; i < 3; i++) for (let s = -1; s <= 1; s += 2) { const off = ((i + (s > 0 ? 1 : 0)) % 2) * Math.PI, f = step(b.ph + off, 0.55) * 0.1 * moving; c.beginPath(); c.arc(0.14 - i * 0.14 + (1 - i) * 0.06 + f * 0.4, s * 0.36, 0.022, 0, TAU); c.fill(); }
  c.restore();
  // the body: a hexagonal plate, riveted, and its turret, turned to what it is looking at
  c.save(); c.translate(b.x, b.y - sz * 0.12 * (1 - off * 0.55) * K.up); c.scale(sz, sz);
  c.fillStyle = P.a; c.beginPath(); for (let k = 0; k < 6; k++) { const th = b.a + (k * TAU) / 6 + Math.PI / 6; k ? c.lineTo(Math.cos(th) * 0.27, Math.sin(th) * 0.2) : c.moveTo(Math.cos(th) * 0.27, Math.sin(th) * 0.2); } c.closePath(); c.fill();
  if (!P.ink) {
    c.fillStyle = P.b; c.beginPath(); c.ellipse(0, 0.03, 0.27, 0.05, 0, 0, Math.PI); c.fill();
    c.fillStyle = P.c; for (let k = 0; k < 6; k++) { const th = b.a + (k * TAU) / 6; c.beginPath(); c.arc(Math.cos(th) * 0.2, Math.sin(th) * 0.15, 0.014, 0, TAU); c.fill(); }
  }
  const lx = Math.cos(look) * 0.08, ly = Math.sin(look) * 0.06 - 0.06;
  c.fillStyle = P.b; c.beginPath(); c.ellipse(0, -0.05, 0.13, 0.1, 0, 0, TAU); c.fill();
  c.fillStyle = P.ink ? P.a : "#0b1016"; c.beginPath(); c.ellipse(lx, ly, 0.07, 0.06, 0, 0, TAU); c.fill();
  c.restore();
  const iris = 0.6 + b.fear * 0.6;
  spark(c, b.x + Math.cos(look) * 0.08 * sz, b.y + (Math.sin(look) * 0.06 - 0.06 - 0.12 * (1 - off * 0.55) * K.up) * sz, sz * 0.03 * iris, P, 1 - off);
  // a running light at the back: red, red, green
  const led = Math.floor(t * 2) % 3 === 2, bx = b.x - Math.cos(b.a) * 0.22 * sz, by = b.y - Math.sin(b.a) * 0.16 * sz - 0.12 * sz * K.up;
  if (!P.ink && off < 0.5 && (t * 2) % 1 < 0.5) { c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = led ? "rgba(120,255,150,0.9)" : "rgba(255,90,70,0.9)"; c.beginPath(); c.arc(bx, by, sz * 0.02, 0, TAU); c.fill(); c.fillStyle = led ? "rgba(120,255,150,0.2)" : "rgba(255,90,70,0.2)"; c.beginPath(); c.arc(bx, by, sz * 0.06, 0, TAU); c.fill(); c.restore(); }
}

// ------------------------------------------------------------------ nanites: an ant road of the ship's own small machines

/** One of the little machines: a chevron of light with a wake of sparks. Same trail as the ants (see ants()). */
export function nanite(c: C, x: number, y: number, a: number, sz: number, ph: number, P: { a: string; g: string; h1: string; h2: string; ink: boolean }, carry: number) {
  frame(c, x, y, a, sz);
  c.fillStyle = P.a; c.beginPath(); c.moveTo(0.5, 0); c.lineTo(-0.3, -0.3); c.lineTo(-0.15, 0); c.lineTo(-0.3, 0.3); c.closePath(); c.fill();
  c.strokeStyle = P.a; c.lineWidth = hair(0.06, 0.5); c.beginPath(); const f = Math.sin(ph * 2) * 0.12;
  for (const s of [-1, 1]) { c.moveTo(0.1, s * 0.12); c.lineTo(0.15 + f * s, s * 0.35); c.moveTo(-0.1, s * 0.15); c.lineTo(-0.1 - f * s, s * 0.38); }
  c.stroke();
  c.restore();
  spark(c, x, y, sz * (carry ? 0.18 : 0.12), P, carry ? 1 : 0.6);
  if (!P.ink) { c.save(); c.globalCompositeOperation = "lighter"; c.strokeStyle = glowA(P, 0.25); c.lineWidth = hair(sz * 0.1, 0.5); c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(a) * sz * 1.2, y - Math.sin(a) * sz * 1.2); c.stroke(); c.restore(); }
}

// ------------------------------------------------------------------ floater: a lamp-jelly drifting in the air

export function floater(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, pulse = 0.5 + 0.5 * Math.sin(t * 2.2), x = b.x, y = b.y - b.z * K.up;
  if (P.ink) return;
  c.save(); c.globalCompositeOperation = "lighter";
  // trailing threads, each a little behind the last in its sway
  c.strokeStyle = glowA(P, 0.3); c.lineWidth = hair(sz * 0.025, 0.5); c.lineCap = "round"; c.beginPath();
  for (let k = 0; k < 5; k++) {
    const ox = (k - 2) * sz * 0.08; c.moveTo(x + ox, y + sz * 0.05);
    for (let j = 1; j <= 5; j++) c.lineTo(x + ox * (1 + j * 0.15) + Math.sin(t * 2 - j * 0.7 + k) * sz * 0.05 * j * 0.4, y + sz * 0.05 + j * sz * 0.12 * (0.9 + 0.1 * pulse));
  }
  c.stroke();
  // the bell, opening and closing
  const rw = sz * (0.22 + 0.05 * pulse), rh = sz * (0.17 - 0.03 * pulse);
  c.fillStyle = glowA(P, 0.12); c.beginPath(); c.arc(x, y, sz * 0.6, 0, TAU); c.fill();
  c.fillStyle = glowA(P, 0.28); c.beginPath(); c.ellipse(x, y, rw, rh, 0, Math.PI, TAU); c.quadraticCurveTo(x, y + rh * 0.5 * pulse, x - rw, y); c.fill();
  c.strokeStyle = glowA(P, 0.6); c.lineWidth = hair(sz * 0.02, 0.5); c.beginPath(); c.ellipse(x, y, rw, rh, 0, Math.PI, TAU); c.stroke();
  c.fillStyle = "rgba(240,255,250,0.8)"; c.beginPath(); c.arc(x, y - rh * 0.4, sz * 0.04 * (0.7 + 0.3 * pulse), 0, TAU); c.fill();
  c.restore();
}
