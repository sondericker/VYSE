// The tenants: small animals that live in the walls and the water, and mean nothing. They are drawn small,
// without the heavy outline the pieces have, so that none of them is ever taken for a piece. `tech` 0..1 is
// how far the ship has got into them: scales turn to metal, eyes to lamps.
import { rimmed } from "./rim";
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const PATHS = new Map<string, Path2D>();
const P = (d: string) => { let p = PATHS.get(d); if (!p) PATHS.set(d, (p = new Path2D(d))); return p; };
const mix = (a: number[], b: number[], t: number, al = 1) => `rgba(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()},${al})`;
const own = (c: C, x: number, y: number, T: number, a: number, f: () => void, sx = 1) => { c.save(); c.translate(x, y); if (a) c.rotate(a); c.scale(T * sx, T); f(); c.restore(); };

/** What a lizard is doing besides walking: each 0..1. `look` is how far its head is turned (radians). */
export interface LizardPose { push: number; lick: number; bask: number; snap: number; look: number }
const STILL_LIZARD: LizardPose = { push: 0, lick: 0, bask: 0, snap: 0, look: 0 };

/** Seen from above, clinging to the top of a wall. Its head points along `a`. A push-up lifts its front off the stone
 *  (nearer us, so larger), its head flushing orange as an agama's does when it shows off; basking it lies flat and wide. */
export function drawLizard(c: C, x: number, y: number, T: number, a: number, t: number, run: boolean, tech: number, p: LizardPose = STILL_LIZARD) {
  const w = run ? Math.sin(t * 26) : Math.sin(t * 1.3) * 0.12 * (1 - p.bask), bob = run ? 0 : Math.max(0, Math.sin(t * 5)) * (Math.sin(t * 0.7) > 0.6 ? 0.012 : 0) * (1 - p.bask);
  const up = p.push, flat = p.bask * (1 + 0.06 * Math.sin(t * 1.1)), fs = 1 + up * 0.22;
  c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.ellipse(x + T * (0.012 + up * 0.02), y + T * (0.018 + up * 0.016), T * 0.1, T * 0.03, a, 0, TAU); c.fill();
  own(c, x, y, T, a, () => {
    const body = mix([138, 110, 62], [88, 112, 130], tech), sp = 1 + flat * 0.45; c.strokeStyle = body; c.lineWidth = 0.016; c.beginPath();
    for (const [lx, s, k] of [[0.055, 1, 1], [0.055, -1, -1], [-0.045, 1, -1], [-0.045, -1, 1]]) { const r = w * k * 0.03, f = lx > 0 ? fs : 1; c.moveTo(lx, s * 0.015); c.lineTo(lx + 0.012 + r, s * 0.05 * sp * f); c.lineTo(lx + 0.034 + r - flat * 0.01, s * 0.062 * sp * f); }
    c.stroke();
    c.lineWidth = 0.022; c.beginPath(); c.moveTo(-0.06, 0); c.bezierCurveTo(-0.12, w * 0.05, -0.17, -w * 0.06, -0.225, w * 0.035 + 0.01); c.stroke();
    c.fillStyle = body; c.beginPath(); c.ellipse(0, 0, 0.085, 0.029 + flat * 0.008, 0, 0, TAU); c.fill();
    c.fillStyle = tech > 0.5 ? "rgba(110,240,222,.85)" : "rgba(70,46,18,.7)"; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(0.055 - i * 0.03, 0, 0.0075, 0, TAU); c.fill(); }
    // the head: turned to look, lifted in a push-up
    c.save(); c.translate(0.075 + bob, 0); c.rotate(p.look); c.scale(fs, fs);
    const flush = tech > 0.5 ? body : mix([138, 110, 62], [214, 104, 40], up * 0.9);
    c.fillStyle = flush; c.beginPath(); c.ellipse(0.033, 0, 0.036, 0.024, 0, 0, TAU); c.fill();
    if (up > 0.2 && tech < 0.5) { c.fillStyle = `rgba(236,170,60,${0.6 * up})`; c.beginPath(); c.ellipse(0.022, 0, 0.012, 0.028 * up, 0, 0, TAU); c.fill(); }
    c.fillStyle = tech > 0.5 ? "#8ffbe9" : "#1a0f05"; for (const s of [-1, 1]) { c.beginPath(); c.arc(0.043, s * 0.017, 0.007, 0, TAU); c.fill(); }
    // the tongue: over its own eye to wipe it, or out after a moth
    c.strokeStyle = tech > 0.5 ? "rgba(120,240,225,.8)" : "#c45a5a"; c.lineWidth = 0.009;
    if (p.lick > 0.05) { const k = Math.sin(p.lick * Math.PI); c.beginPath(); c.moveTo(0.066, 0.004); c.quadraticCurveTo(0.075 + 0.01 * k, 0.03 * k, 0.07 - 0.03 * k, 0.02 * k); c.stroke(); }
    if (p.snap > 0.02) { const l = 0.13 * Math.sin(Math.min(1, p.snap) * Math.PI); c.beginPath(); c.moveTo(0.066, 0); c.lineTo(0.066 + l, 0); c.stroke(); c.beginPath(); c.arc(0.066 + l, 0, 0.007, 0, TAU); c.fillStyle = c.strokeStyle; c.fill(); }
    c.restore();
  });
}

/** gait: 0 sitting up to sniff, 1 trotting, 2 running for its life, 3 sitting up washing its face, 4 frozen flat to
 *  the floor (it has been seen, or thinks it has), 5 sitting up nibbling a crumb in its hands. */
export function drawMouse(c: C, x: number, y: number, T: number, s: number, t: number, gait: number, tech: number) {
  const run = gait === 1 || gait === 2, sit = gait === 0 || gait === 3 || gait === 5, frozen = gait === 4;
  const fur = mix([112, 88, 66], [120, 134, 150], tech), hop = run ? Math.abs(Math.sin(t * (gait > 1 ? 30 : 17))) * 0.012 : 0, nose = gait === 0 ? Math.sin(t * 19) * 0.004 : gait === 5 ? Math.sin(t * 31) * 0.003 : 0;
  const wash = gait === 3 ? Math.sin(t * 11) : 0;
  c.fillStyle = "rgba(30,16,4,0.3)"; c.beginPath(); c.ellipse(x, y + T * 0.003, T * 0.07, T * 0.018, 0, 0, TAU); c.fill();
  own(c, x, y - hop * T, T, 0, () => {
    // the tail: swinging, or laid dead straight when it is frozen
    c.strokeStyle = mix([186, 134, 112], [150, 164, 180], tech); c.lineWidth = 0.009; c.beginPath(); c.moveTo(-0.05, -0.012);
    if (frozen) c.lineTo(-0.16, -0.004); else c.bezierCurveTo(-0.1, 0.004, -0.12, -0.04 - hop, -0.16, -0.012 + Math.sin(t * 6) * 0.01);
    c.stroke();
    c.fillStyle = fur;
    if (!sit) { const lo = frozen ? 0.012 : 0; c.beginPath(); c.ellipse(-0.008, -0.034 + lo, 0.058 + lo * 0.6, 0.033 - lo, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(0.03, -0.06 + lo); c.quadraticCurveTo(0.09, -0.056 + lo, 0.1, -0.026 + lo * 0.7); c.quadraticCurveTo(0.06, -0.006, 0.03, -0.012); c.fill(); }
    else { c.beginPath(); c.ellipse(-0.014, -0.042, 0.04, 0.044, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(0, -0.1 + wash * 0.004); c.quadraticCurveTo(0.05, -0.105, 0.074, -0.074 + nose); c.quadraticCurveTo(0.04, -0.052, 0.004, -0.058); c.fill(); }
    const hy = sit ? -0.044 + Math.abs(wash) * 0.006 : frozen ? 0.012 : 0, hx = sit ? -0.026 : 0;
    c.beginPath(); c.arc(0.038 + hx, -0.064 + hy, 0.02, 0, TAU); c.fill(); c.fillStyle = "rgba(226,160,140,.8)"; c.beginPath(); c.arc(0.04 + hx, -0.062 + hy, frozen ? 0.007 : 0.011, 0, TAU); c.fill();
    c.fillStyle = tech > 0.5 ? "#7ff5e6" : "#140a04"; c.beginPath(); c.arc(0.069 + hx, -0.042 + hy, frozen ? 0.009 : 0.0075, 0, TAU); c.fill();
    // little pink hands: rubbing over its face, or holding the crumb up to its teeth
    if (gait === 3 || gait === 5) {
      const px = gait === 3 ? 0.05 + wash * 0.012 : 0.062, py = gait === 3 ? -0.075 + Math.abs(wash) * 0.016 : -0.06;
      c.fillStyle = "rgba(226,160,140,.95)"; for (const o of [0, 0.008]) { c.beginPath(); c.arc(px - o, py + o, 0.006, 0, TAU); c.fill(); }
      if (gait === 5) { c.fillStyle = "rgba(240,222,176,.95)"; c.beginPath(); c.arc(px + 0.008, py - 0.004, 0.009, 0, TAU); c.fill(); }
    }
  }, s);
}

/** A crumb, or a seed, or a grain of something left by the offering tables. */
export function drawCrumb(c: C, x: number, y: number, T: number) {
  c.fillStyle = "rgba(40,24,8,.3)"; c.beginPath(); c.ellipse(x, y + T * 0.004, T * 0.014, T * 0.005, 0, 0, TAU); c.fill();
  c.fillStyle = "#e9d6a6"; c.beginPath(); c.ellipse(x, y, T * 0.011, T * 0.007, 0.4, 0, TAU); c.fill();
}

/** A shadow under the surface, no more. */
export function drawFish(c: C, x: number, y: number, T: number, a: number, t: number, tech: number, rise = 0) {
  const w = Math.sin(t * (5.5 + rise * 6)) * 0.028;
  own(c, x, y, T * (1 + rise * 0.12), a, () => {
    c.fillStyle = `rgba(5,34,56,${0.42 - tech * 0.1 + rise * 0.3})`; c.beginPath(); c.moveTo(0.12, 0); c.quadraticCurveTo(0.05, -0.052, -0.07, -0.008 + w * 0.5); c.lineTo(-0.145, -0.04 + w); c.lineTo(-0.12, w); c.lineTo(-0.145, 0.04 + w); c.lineTo(-0.07, 0.01 + w * 0.5); c.quadraticCurveTo(0.05, 0.052, 0.12, 0); c.fill();
    c.strokeStyle = tech > 0.5 ? "rgba(120,240,225,.5)" : "rgba(205,236,240,.28)"; c.lineWidth = 0.011; c.beginPath(); c.moveTo(0.075, -0.012); c.quadraticCurveTo(0.02, -0.028, -0.05, -0.006); c.stroke();
  });
}

/** sit: on his hat. down: 1 tumbling out of the air after the flame caught it (a is then its spin), 2 lying on the floor. */
export function drawMoth(c: C, x: number, y: number, T: number, t: number, a: number, sit: number, tech: number, down = 0) {
  const f = down === 1 ? 0.55 : down === 2 ? 0.8 + 0.2 * Math.max(0, Math.sin(t * 9)) * (Math.sin(t * 1.3) > 0.7 ? 1 : 0) : sit > 0.5 ? 0.3 + 0.12 * Math.max(0, Math.sin(t * 1.7)) : 0.35 + 0.65 * Math.abs(Math.sin(t * 21));
  own(c, x, y, T, down ? a : sit > 0.5 ? -Math.PI / 2 : a, () => {
    // a singed moth is a moth with brown at the edges of its wings
    c.fillStyle = down ? (tech > 0.5 ? "rgba(110,190,180,.8)" : "rgba(196,170,126,.92)") : tech > 0.5 ? "rgba(150,250,236,.85)" : "rgba(244,228,190,.92)";
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.016, 0); c.quadraticCurveTo(0.03, s * 0.055 * f, -0.012, s * 0.05 * f); c.quadraticCurveTo(-0.034, s * 0.03 * f, -0.014, 0); c.fill(); }
    c.fillStyle = "#6b5134"; c.beginPath(); c.ellipse(0, 0, 0.02, 0.006, 0, 0, TAU); c.fill();
  });
}

/** One of the little flies that find a man who stands still: a speck, and the blur of its wings. */
export function drawGnat(c: C, x: number, y: number, T: number, t: number) {
  const r = Math.max(0.8, T * 0.009);
  c.fillStyle = "rgba(220,226,232,.35)"; c.beginPath(); c.ellipse(x, y - r * 0.6, r * (1.3 + 0.5 * Math.abs(Math.sin(t * 90))), r * 0.6, 0, 0, TAU); c.fill();
  c.fillStyle = "#16120e"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}

/** perched: settled (on his hat), wings laid flat and still, no shadow on the water below. */
export function drawDragonfly(c: C, x: number, y: number, T: number, a: number, t: number, dart: boolean, perched = false) {
  const by = y + (dart || perched ? 0 : Math.sin(t * 3.1) * T * 0.015);
  if (!perched) { c.fillStyle = "rgba(4,26,44,0.25)"; c.beginPath(); c.ellipse(x, y + T * 0.2, T * 0.05, T * 0.012, 0, 0, TAU); c.fill(); }
  own(c, x, by, T, a, () => {
    const f = perched ? 1.05 + 0.04 * Math.max(0, Math.sin(t * 2.3)) * (Math.sin(t * 0.4) > 0.8 ? 1 : 0) : 0.7 + 0.3 * Math.sin(t * 70); c.fillStyle = perched ? "rgba(226,246,250,.62)" : "rgba(226,246,250,.5)";
    for (const s of [-1, 1]) for (const o of [0.018, -0.006]) { c.beginPath(); c.ellipse(o - 0.006, s * 0.038 * f, 0.012, 0.036 * f, s * (o > 0 ? -0.25 : 0.25), 0, TAU); c.fill(); }
    c.strokeStyle = "#2fa7a0"; c.lineWidth = 0.013; c.beginPath(); c.moveTo(0.03, 0); c.lineTo(-0.085, 0); c.stroke(); c.fillStyle = "#c8443a"; c.beginPath(); c.arc(0.034, 0, 0.011, 0, TAU); c.fill();
  });
}

/** What the wall cat is about, each 0..1: fixed on the mouse, yawning, giving him the slow blink, the feint at the mouse
 *  (head down, haunches working), and the irritated double flick of its tail-tip. */
export interface CatPose { fix: number; yawn: number; slow: number; feint: number; flick: number }
const STILL_CAT: CatPose = { fix: 0, yawn: 0, slow: 0, feint: 0, flick: 0 };

/** The cat. It sits on a wall and watches: the mouse, if there is one; otherwise him. Black and lean, after Bastet, like
 *  the temple cat that walks the rooms (deeper.ts): kohl at the eyes, a gold collar, a gold ring in one ear. */
export function drawCat(c: C, x: number, y: number, T: number, s: number, to: [number, number], t: number, ph: number, alarm: number, tech: number, close: boolean, p: CatPose = STILL_CAT) {
  const busy = p.fix > 0.1 || p.feint > 0.05 || p.yawn > 0.05;
  const q = (t * 0.035 + ph * 0.13) % 1, wash = !alarm && !busy && q > 0.72 && q < 0.86, sleep = !alarm && !close && !busy && q > 0.3 && q < 0.6, d = Math.hypot(to[0], to[1]) || 1, gx = (to[0] / d) * s, gy = to[1] / d;
  // black, but blue-black with a sheen, and a cool rim of light round it (rim.ts) so it reads against dark stone
  const fur = mix([35, 37, 44], [30, 36, 48], tech), dark = mix([11, 12, 16], [8, 10, 16], tech), pale = mix([64, 69, 82], [60, 70, 88], tech), eye = tech > 0.4 ? "#7ff5e6" : "#c9dc58";
  const sheen = tech > 0.5 ? "rgba(160,230,226,0.45)" : "rgba(204,216,238,0.45)";
  c.fillStyle = "rgba(0,0,0,0.32)"; c.beginPath(); c.ellipse(x, y + T * 0.128, T * 0.15, T * 0.04, 0, 0, TAU); c.fill();
  rimmed(c, "wallcat", [x - T * 0.22, y - T * 0.3, x + T * 0.22, y + T * 0.19], T * 0.75, tech > 0.5 ? [168, 204, 218] : [176, 196, 226], 0.75, 0.3, (c) => own(c, x, y, T, 0, () => {
    c.lineCap = c.lineJoin = "round"; const br = Math.sin(t * 1.5) * 0.004;
    // the tail: slow, quicker when he is close, a fast flicking tip when it has the mouse in its eye, and now and then
    // the double flick that means it is not pleased
    const tail = Math.sin(t * (close || alarm ? 3.2 : 1.1)) + p.fix * Math.sin(t * 13) * 0.6 + p.flick * Math.sin(p.flick * Math.PI * 4) * 1.4;
    if (sleep) {
      c.fillStyle = fur; c.beginPath(); c.ellipse(-0.01, 0.085 - br, 0.13, 0.048 + br, 0, 0, TAU); c.fill();
      c.strokeStyle = sheen; c.lineWidth = 0.009; c.beginPath(); c.ellipse(-0.01, 0.085 - br, 0.118, 0.038 + br, 0, Math.PI * 1.1, Math.PI * 1.75); c.stroke();
      c.strokeStyle = dark; c.lineWidth = 0.013; c.stroke(P("M-.05 .008Q-.035 .03 -.045 .055M-.09 .022Q-.075 .04 -.082 .062M-.01 .004Q.004 .022 0 .046"));
      c.strokeStyle = fur; c.lineWidth = 0.036; c.beginPath(); c.moveTo(-0.13, 0.09); c.quadraticCurveTo(-0.04, 0.16, 0.08, 0.125 + tail * 0.004); c.stroke();
      c.strokeStyle = dark; c.lineWidth = 0.03; c.beginPath(); c.moveTo(0.05, 0.13); c.lineTo(0.08, 0.125 + tail * 0.004); c.stroke();
      c.fillStyle = fur; c.fill(P("M.05 .05L.045 -.005L.08 .02L.115 .018L.145 0L.148 .052Q.15 .1 .1 .1Q.05 .1 .05 .05Z")); c.strokeStyle = dark; c.lineWidth = 0.009; c.stroke(P("M.07 .056Q.08 .064 .09 .056M.112 .056Q.122 .064 .132 .056"));
      return;
    }
    // a temple cat, after Bastet: long neck, long legs, tall ears, a gold collar, the tail curled round its feet
    const gold = tech > 0.5 ? "#9ff3e6" : "#e0b14a", wig = p.feint * Math.sin(t * 15) * 0.012, low = p.fix * 0.018 + p.feint * 0.04;
    c.strokeStyle = fur; c.lineWidth = alarm ? 0.034 : 0.02; c.beginPath(); c.moveTo(-0.07, 0.11); c.bezierCurveTo(-0.1, 0.15, 0.0, 0.142, 0.06 + tail * 0.012, 0.128 - Math.abs(tail) * 0.01); c.stroke();
    c.strokeStyle = dark; c.beginPath(); c.moveTo(0.045 + tail * 0.01, 0.133); c.lineTo(0.06 + tail * 0.012, 0.128 - Math.abs(tail) * 0.01); c.stroke();
    // the haunch works from side to side before a spring
    c.fillStyle = fur; c.beginPath(); c.ellipse(-0.04 + wig, 0.085 - p.feint * 0.008, 0.045, 0.042, 0, 0, TAU); c.fill();
    c.save(); c.translate(0, 0.118); c.scale(1, 1 - low * 1.4); c.translate(0, -0.118);
    c.fill(P("M-.07 .118Q-.082 .02 -.03 -.075Q-.008 -.112 .016 -.105Q.036 -.06 .034 .118Z"));
    c.fillStyle = pale; c.fill(P("M.012 -.085Q.034 -.04 .03 .09L.01 .09Q.0 0 .012 -.085Z"));
    // a little light along the black, where the lamp catches the fur
    c.strokeStyle = sheen; c.lineWidth = 0.009; c.stroke(P("M-.06 .07Q-.06 0 -.028 -.068"));
    // long front legs, straight down
    c.strokeStyle = pale; c.lineWidth = 0.014; c.beginPath(); c.moveTo(0.026, 0.0); c.lineTo(0.028, 0.124); c.moveTo(0.006, 0.01); c.lineTo(0.007, 0.124); c.stroke();
    c.strokeStyle = gold; c.lineWidth = 0.011; c.stroke(P("M-.022 -.086Q.0 -.07 .024 -.09")); c.fillStyle = gold; c.beginPath(); c.arc(0.002, -0.072, 0.007, 0, TAU); c.fill();
    c.restore();
    const hx = 0.004 + gx * 0.014, hy = -0.14 + gy * 0.01 + (wash ? 0.02 + Math.sin(t * 9) * 0.01 : 0) + low * 2.2 - p.yawn * 0.01, ear = alarm > 0.1 ? 0.55 : 1 - p.yawn * 0.3;
    c.save(); c.translate(hx, hy); c.rotate(gx * 0.05 + (wash ? 0.25 : 0) - p.yawn * 0.22 * s);
    c.fillStyle = fur; c.beginPath(); c.ellipse(0, 0, 0.041, 0.041, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-0.026, 0.012); c.lineTo(gx * 0.01, 0.05 + p.yawn * 0.014); c.lineTo(0.026, 0.012); c.fill();
    c.beginPath(); for (const k of [-1, 1]) { c.moveTo(k * 0.042, -0.006); c.lineTo(k * (0.05 + (1 - ear) * 0.04), -0.1 * ear); c.lineTo(k * 0.008, -0.036); } c.fill();
    c.fillStyle = mix([92, 60, 60], [70, 80, 96], tech, 0.7); for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 0.036, -0.012); c.lineTo(k * (0.045 + (1 - ear) * 0.035), -0.08 * ear); c.lineTo(k * 0.016, -0.032); c.fill(); }
    // the lamp on the top of the head and along the outer edge of the left ear
    c.strokeStyle = sheen; c.lineWidth = 0.007; c.beginPath(); c.moveTo(-0.043, -0.008); c.lineTo(-(0.05 + (1 - ear) * 0.04), -0.1 * ear); c.moveTo(-0.022, -0.034); c.quadraticCurveTo(0, -0.042, 0.02, -0.034); c.stroke();
    // the gold ring in its left ear
    c.strokeStyle = gold; c.lineWidth = 0.005; c.beginPath(); c.arc(-0.046 - (1 - ear) * 0.02, -0.03, 0.008, 0, TAU); c.stroke();
    c.strokeStyle = dark; c.lineWidth = 0.007; c.stroke(P("M0 -.038V-.022M-.014 -.036L-.011 -.022M.014 -.036L.011 -.022"));
    c.fillStyle = pale; c.beginPath(); c.ellipse(gx * 0.01, 0.026, 0.02, 0.016, 0, 0, TAU); c.fill();
    // a yawn: the jaw drops on a pink mouth, two white fangs
    if (p.yawn > 0.05) {
      const o = Math.sin(Math.min(1, p.yawn) * Math.PI * 0.5);
      c.fillStyle = "#3a1212"; c.beginPath(); c.ellipse(gx * 0.01, 0.034, 0.016, 0.022 * o, 0, 0, TAU); c.fill();
      c.fillStyle = "#c86a6a"; c.beginPath(); c.ellipse(gx * 0.01, 0.044 * (0.6 + 0.4 * o), 0.01, 0.007 * o, 0, 0, TAU); c.fill();
      c.fillStyle = "#f4ead8"; for (const k of [-0.008, 0.008]) { c.beginPath(); c.moveTo(gx * 0.01 + k - 0.003, 0.016); c.lineTo(gx * 0.01 + k + 0.003, 0.016); c.lineTo(gx * 0.01 + k, 0.016 + 0.008 * o); c.fill(); }
    }
    const shut = wash || p.yawn > 0.4 || p.slow > 0.75 || Math.sin(t * 0.83 + ph) > 0.985, lid = 1 - clamp01(p.slow * 1.35);
    for (const k of [-0.019, 0.019]) {
      const ex = k + gx * 0.01, ey = -0.002 + gy * 0.004;
      if (shut) { c.strokeStyle = dark; c.lineWidth = 0.007; c.beginPath(); c.moveTo(ex - 0.01, ey); c.quadraticCurveTo(ex, ey + (p.slow > 0.5 ? 0.004 : 0), ex + 0.01, ey); c.stroke(); continue; }
      // kohl lines run back from the eyes, as on the temple cats
      c.strokeStyle = dark; c.lineWidth = 0.005; c.beginPath(); c.moveTo(ex + Math.sign(k) * 0.01, ey + 0.002); c.lineTo(ex + Math.sign(k) * 0.022, ey + 0.012); c.stroke();
      const wide = alarm > 0.1 || p.fix > 0.5 || p.feint > 0.2;
      c.fillStyle = eye; c.beginPath(); c.ellipse(ex, ey + (1 - lid) * 0.004, 0.0108, (wide ? 0.0115 : 0.0072) * lid, Math.sign(k) * 0.25, 0, TAU); c.fill();
      c.fillStyle = "#120a04"; c.beginPath(); c.ellipse(ex + gx * 0.004, ey + (1 - lid) * 0.004, wide ? 0.0085 : close ? 0.006 : 0.003, 0.0085 * lid, 0, 0, TAU); c.fill();
      if (lid > 0.5) { c.fillStyle = "rgba(255,244,210,0.9)"; c.beginPath(); c.arc(ex - 0.004, ey - 0.003, 0.0022, 0, TAU); c.fill(); }
    }
    c.fillStyle = "#8a4636"; c.beginPath(); c.arc(gx * 0.012, 0.02, 0.005, 0, TAU); c.fill(); c.restore();
    if (wash) { c.strokeStyle = pale; c.lineWidth = 0.016; c.beginPath(); c.moveTo(0.03, 0.0); c.quadraticCurveTo(0.08, -0.06, 0.04 + Math.sin(t * 9) * 0.01, -0.12); c.stroke(); }
  }, s));
}
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
