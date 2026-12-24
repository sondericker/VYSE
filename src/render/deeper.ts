// The deeper world's pieces (src/core/rules.ts): the shaft of daylight, the temple cat, the crocodile, glass fused
// from sand, the cinder, and the Aten for the word LIGHT. House rules as in sprites.ts: one dark outline, light from
// the top left, a soft shadow at the foot; state is shown by the world, never by a mark.
import type { Ent } from "../core/sim";
import { art, kit, plinth } from "./pieces";
import { C, Look, OUT, RGB, TAU, glint, glow, hash, sand, shadow } from "./sprites";
import { rimmed } from "./rim";
import { rgba } from "./theme";

// kit is read when called, never at load: pieces.ts and this file import each other
const ang: typeof kit.ang = (...a: Parameters<typeof kit.ang>) => (kit.ang as (...b: unknown[]) => any)(...a);
const clamp: typeof kit.clamp = (...a: Parameters<typeof kit.clamp>) => (kit.clamp as (...b: unknown[]) => any)(...a);
const ease: typeof kit.ease = (...a: Parameters<typeof kit.ease>) => (kit.ease as (...b: unknown[]) => any)(...a);
const D: typeof kit.D = (...a: Parameters<typeof kit.D>) => (kit.D as (...b: unknown[]) => any)(...a);
const unit: typeof kit.unit = (...a: Parameters<typeof kit.unit>) => (kit.unit as (...b: unknown[]) => any)(...a);
const line: typeof kit.line = (...a: Parameters<typeof kit.line>) => (kit.line as (...b: unknown[]) => any)(...a);
const grad: typeof kit.grad = (...a: Parameters<typeof kit.grad>) => (kit.grad as (...b: unknown[]) => any)(...a);
const dot: typeof kit.dot = (...a: Parameters<typeof kit.dot>) => (kit.dot as (...b: unknown[]) => any)(...a);
const shape: typeof kit.shape = (...a: Parameters<typeof kit.shape>) => (kit.shape as (...b: unknown[]) => any)(...a);
const HEX: typeof kit.HEX = (...a: Parameters<typeof kit.HEX>) => (kit.HEX as (...b: unknown[]) => any)(...a);
const mix: typeof kit.mix = (...a: Parameters<typeof kit.mix>) => (kit.mix as (...b: unknown[]) => any)(...a);
const parse: typeof kit.parse = (...a: Parameters<typeof kit.parse>) => (kit.parse as (...b: unknown[]) => any)(...a);
/** Daylight: warm, pale, a little gold. Torchlight is redder and smaller. */
export const SUN: RGB = [255, 236, 188];
const hexOf = (v: RGB) => "#" + v.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
/** A colour k of the way from the Egyptians' stone to the builders' metal. */
const toward = (a: string, b: string, k: number) => (k <= 0 ? a : k >= 1 ? b : hexOf(mix(parse(a), parse(b), k)));
const hullK = () => ease(0.4, 0.62, art.alien);

// ------------------------------------------------------------------------------------------ shaft
/**
 * A shaft of daylight: a squat pier of coursed stone with a window cut through it, the way its light goes. The sun
 * falls into it from high up on the left, through a hole in its cap, dust turning in the column; and it pours out of
 * the window, pale gold, nothing like a lamp's flame.
 */
export function shaft(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = line(T), t = L.t, k = hullK(), a = ang(e.dir + (L.spin ?? 0)), ux = Math.cos(a), uy = Math.sin(a), back = uy < -0.4;
  const hi = toward("#ecd6a6", "#9fb0c8", k), mid = toward("#b89466", "#56647a", k), lo = toward("#6e5232", "#1a212d", k), edge = k > 0.5 ? "#06080d" : OUT;
  const breathe = 0.9 + 0.1 * Math.sin(t * 0.7 + e.id) * Math.sin(t * 0.23 + e.id * 2);
  shadow(c, x, y, T, 0.34, 0.36);
  // the light it throws on the floor round its window
  if (!L.icon) glow(c, x + ux * T * 0.36, y + T * 0.12 + uy * T * 0.3, T * 0.62, SUN, 0.38 * breathe);
  unit(c, x, y, T, 1, () => {
    c.save(); c.translate(0, 0.13); c.scale(1, 0.86); plinth(c, T, 0.72, e.dir + (L.spin ?? 0), [hi, mid, lo], "#fff3c4"); c.restore();
    const wx = ux * 0.15, wy = -0.1 + uy * 0.05, ww = 0.038 + 0.04 * (1 - Math.abs(ux)), wh = 0.13;
    // a window on the far side lights the air behind the pier
    if (back) glow(c, ux * 0.3, -0.12 + uy * 0.2, 0.5, SUN, 0.55 * breathe);
    // the pier stands a good deal taller than it is wide
    c.translate(0, 0.16); c.scale(1.22, 1.42); c.translate(0, -0.16);
    const body = D("M-.23 .16V-.34Q-.23 -.43 0 -.45Q.23 -.43 .23 -.34V.16Q0 .24 -.23 .16Z");
    shape(c, body, grad(c, -0.23, 0, 0.23, 0, hi, mid, lo), lw, edge);
    c.save(); c.clip(body);
    // coursed blocks, the joints staggered
    c.strokeStyle = k > 0.5 ? rgba([80, 235, 220], 0.35 * k) : "rgba(70,44,16,0.45)"; c.lineWidth = lw * 0.5; c.beginPath();
    const rows = [-0.4, -0.25, -0.1, 0.05, 0.2];
    for (let i = 1; i < rows.length - 1; i++) { c.moveTo(-0.24, rows[i]); c.quadraticCurveTo(0, rows[i] + 0.055, 0.24, rows[i]); }
    for (let i = 0; i < rows.length - 1; i++) for (const jx of i % 2 ? [-0.1, 0.13] : [0.02]) { const sag = 0.055 * (1 - (jx / 0.24) ** 2); c.moveTo(jx, rows[i] + sag); c.lineTo(jx, rows[i + 1] + sag); }
    c.stroke();
    // chips and weathering, and the side away from the light
    for (let i = 0; i < 7; i++) dot(c, (hash(e.id * 1.7 + i) - 0.5) * 0.4, -0.35 + hash(e.id * 2.3 + i) * 0.48, 0.006 + 0.008 * hash(i), "rgba(60,36,12,0.35)");
    c.fillStyle = "rgba(255,248,220,0.2)"; c.fillRect(-0.23, -0.45, 0.06, 0.7);
    c.fillStyle = "rgba(20,10,0,0.18)"; c.fillRect(0.12, -0.45, 0.12, 0.7);
    // where the window lights the inside of the stone round it
    if (!back) { const g = c.createRadialGradient(wx, wy, 0, wx, wy, 0.2); g.addColorStop(0, rgba(SUN, 0.45)); g.addColorStop(1, rgba(SUN, 0)); c.fillStyle = g; c.fillRect(-0.3, -0.5, 0.6, 0.8); }
    c.restore();
    // the cap, and the hole in it where the sun comes in
    const cap = D("M-.235 -.36Q-.235 -.44 0 -.445Q.235 -.44 .235 -.36Q.235 -.29 0 -.285Q-.235 -.29 -.235 -.36Z");
    c.fillStyle = grad(c, -0.2, -0.45, 0.2, -0.28, toward("#fff0c8", "#c4d2e4", k), toward("#c8a878", "#6b7a92", k)); c.fill(cap); c.strokeStyle = edge; c.lineWidth = lw * 0.7; c.stroke(cap);
    dot(c, -0.02, -0.365, 0.105, "#22160a", 0.034);
    dot(c, -0.025, -0.368, 0.08, grad(c, -0.1, -0.38, 0.06, -0.35, "#ffffff", "#ffe7a6"), 0.022);
    glow(c, -0.025, -0.37, 0.16, SUN, 0.7 * breathe);
    if (!back) {
      // the window: a deep reveal, and the sky in it, white with sun
      c.save(); c.translate(wx, wy);
      c.fillStyle = "#1c1208"; c.beginPath(); c.roundRect(-ww - 0.02, -wh - 0.02, (ww + 0.02) * 2, (wh + 0.02) * 2, [0.06, 0.06, 0.012, 0.012]); c.fill();
      c.fillStyle = grad(c, 0, -wh, 0, wh, "#ffffff", "#fff4cf", "#ffd98a"); c.beginPath(); c.roundRect(-ww, -wh, ww * 2, wh * 2, [0.05, 0.05, 0.008, 0.008]); c.fill();
      c.strokeStyle = toward("#fff6da", "#dff8ff", k); c.lineWidth = lw * 0.5; c.beginPath(); c.moveTo(-ww - 0.02, wh + 0.03); c.lineTo(ww + 0.02, wh + 0.03); c.stroke();
      glow(c, 0, 0, 0.3, SUN, 0.9 * breathe);
      c.restore();
      // the light leaving it: soft blades that widen as they go, and turn slowly
      c.save(); c.globalCompositeOperation = "lighter";
      const px = -uy, py = ux;
      for (let i = 0; i < 4; i++) {
        const o = (i - 1.5) * 0.05 + Math.sin(t * 0.4 + i * 1.9) * 0.02, len = 0.46 + 0.08 * Math.sin(t * 0.6 + i * 2.3), sw = 0.03 + 0.02 * hash(i + e.id);
        const g = c.createLinearGradient(wx, wy, wx + ux * len, wy + uy * len); g.addColorStop(0, rgba(SUN, 0.32 * breathe)); g.addColorStop(1, rgba(SUN, 0));
        c.fillStyle = g; c.beginPath(); c.moveTo(wx + px * (o - sw * 0.4), wy + py * (o - sw * 0.4)); c.lineTo(wx + ux * len + px * (o * 2.6 - sw), wy + uy * len + py * (o * 2.6 - sw)); c.lineTo(wx + ux * len + px * (o * 2.6 + sw), wy + uy * len + py * (o * 2.6 + sw)); c.lineTo(wx + px * (o + sw * 0.4), wy + py * (o + sw * 0.4)); c.closePath(); c.fill();
      }
      c.restore();
    }
  });
  if (!L.icon) sunfall(c, x, y, T, t, e.id, breathe);
  glint(c, x - T * 0.15, y - T * 0.38, T * 0.08, 0.35 + 0.5 * Math.max(0, Math.sin(t * 0.9 + e.id)) ** 8);
}

/** The column of sun that comes down from high on the left into the pier's cap, dust turning in it. */
function sunfall(c: C, x: number, y: number, T: number, t: number, id: number, k: number) {
  const tx = x - T * 0.72, ty = y - T * 1.75, bx = x - T * 0.03, by = y - T * 0.58, w0 = T * 0.2, w1 = T * 0.1;
  c.save(); c.globalCompositeOperation = "lighter";
  const g = c.createLinearGradient(tx, ty, bx, by); g.addColorStop(0, rgba(SUN, 0)); g.addColorStop(0.55, rgba(SUN, 0.1 * k)); g.addColorStop(1, rgba(SUN, 0.3 * k));
  c.fillStyle = g; c.beginPath(); c.moveTo(tx - w0, ty); c.lineTo(tx + w0, ty); c.lineTo(bx + w1, by); c.lineTo(bx - w1, by); c.closePath(); c.fill();
  // motes: they drift down the light slowly, wandering, and catch it as they turn
  for (let i = 0; i < 9; i++) {
    const u = (t * (0.05 + 0.03 * hash(id + i)) + hash(id * 3 + i)) % 1, w = (hash(id * 7 + i) - 0.5) * 1.4 + 0.25 * Math.sin(t * 0.8 + i * 2.1);
    const px = tx + (bx - tx) * u + w * (w0 + (w1 - w0) * u), py = ty + (by - ty) * u + Math.sin(t * 1.1 + i) * T * 0.02;
    const tw = 0.4 + 0.6 * Math.max(0, Math.sin(t * (1.5 + hash(i)) + i * 3)) ** 3;
    c.fillStyle = `rgba(255,246,214,${0.85 * tw * Math.sin(u * Math.PI) * k})`; c.beginPath(); c.arc(px, py, Math.max(0.6, T * 0.011), 0, TAU); c.fill();
  }
  c.restore();
}

// -------------------------------------------------------------------------------------------- cat
/** The cat's head in profile, facing +x, its origin where the neck meets it: a lean wedge, after Bastet. */
const CAT_HEAD = "M-.06 -.02Q-.065 -.09 -.01 -.1Q.05 -.1 .09 -.065L.125 -.045Q.135 -.035 .125 -.025L.085 -.005Q.03 .015 -.02 .01Q-.058 .005 -.06 -.02Z";
/**
 * The temple cat: black, as the Egyptians kept them, a gold ring in its ear and a collar of beads, kohl about its eyes. It stalks low and
 * long toward the beetle it can see; sits up, after Bastet, when it has lost it; turns its head from one to the other
 * when two are as near; and sleeps curled up in the sun.
 */
export function cat(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const t = L.t, s = e.dir === 2 || e.dir === 3 || e.dir === 4 ? -1 : 1, lw = line(T);
  const pose = L.icon ? "sit" : L.pose ?? (L.sun ? "sleep" : "sit");
  const pounce = L.act === "pounce" ? clamp((L.since ?? 9) / 0.75) : 1;
  shadow(c, x, y + T * 0.02, T, pose === "sit" ? 0.22 : 0.3, 0.3);
  if (L.sun && !L.icon) glow(c, x, y + T * 0.1, T * 0.42, SUN, 0.22);
  // black, but a blue-black with the lamp's sheen on it rather than a hole in the floor; a cool rim of light round the
  // whole of it (rim.ts) so it reads on dark stone and through a grating, and on lit sandstone the dark outline does
  const k = ease(0.7, 0.9, art.alien);
  const fur = "#222328", dark = "#0b0b0e", pale = "#464a54", gold = toward("#f2c454", "#9ff3e6", k);
  const sheen = toward("rgba(204,216,238,0.5)", "rgba(150,240,230,0.5)", k), glintC = "rgba(255,244,210,0.95)";
  const rimC: RGB = k > 0.5 ? [168, 204, 218] : [176, 196, 226];
  const pad = T * 0.75;
  rimmed(c, "cat", [x - pad, y - T * 0.98, x + pad, y + T * 0.55], T, rimC, 0.8, 0.32, (c) => unit(c, x, y, T * 1.2, s, () => {
    const furG = (y0: number, y1: number) => grad(c, -0.2, y0, 0.2, y1, "#585d69", fur, "#0c0c10");
    c.translate(0, -0.06);
    c.lineCap = c.lineJoin = "round";
    const leg = (pts: number[], col: string, w = 0.048) => { c.strokeStyle = OUT; c.lineWidth = w + lw * 1.6; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    // a black cat has no spots: only a soft sheen where the light runs over the fur
    const spots = (_pts: [number, number][]) => {};
    if (pose === "sleep") {
      // lying long in the sun, as Bastet's bronzes lie: haunch and back one low line, forepaws out, the head up on
      // its long neck and the eyes shut, the tail drawn round in front of it; it breathes slowly
      const br = 1 + 0.03 * Math.sin(t * 1.3 + e.id), tw = Math.sin(t * 0.5 + e.id) > 0.97 ? 0.025 : 0, nod = Math.sin(t * 0.21 + e.id) * 0.02;
      // the far foreleg, a shade darker, out along the floor
      leg([0.07, 0.27, 0.28, 0.31], "#15161b", 0.032);
      c.save(); c.translate(0, 0.33); c.scale(1, br); c.translate(0, -0.33);
      const body = D("M-.33 .3C-.36 .2 -.3 .13 -.2 .13C-.1 .13 -.02 .15 .06 .16C.12 .17 .155 .23 .145 .3C.11 .335 -.25 .34 -.33 .3Z");
      shape(c, body, furG(0.08, 0.34), lw);
      c.save(); c.clip(body);
      // the sun along its back and the haunch's edge
      c.strokeStyle = sheen; c.lineWidth = 0.018; c.stroke(D("M-.33 .23Q-.3 .14 -.2 .143Q-.08 .145 .07 .172"));
      c.strokeStyle = "rgba(0,0,0,0.5)"; c.lineWidth = 0.011; c.stroke(D("M-.12 .315Q-.09 .225 -.18 .18Q-.26 .16 -.3 .22"));
      c.strokeStyle = sheen; c.lineWidth = 0.01; c.stroke(D("M-.27 .2Q-.22 .17 -.16 .19"));
      c.restore();
      // the neck, rising out of the shoulders: the head is up, as the bronzes hold it, only the eyes are shut
      const neck = D("M.02 .24Q.03 .15 .1 .1L.19 .12Q.15 .18 .15 .28Z");
      shape(c, neck, furG(0.08, 0.28), lw);
      c.save(); c.clip(neck); c.strokeStyle = sheen; c.lineWidth = 0.014; c.stroke(D("M.035 .2Q.05 .14 .1 .105")); c.restore();
      c.restore();
      // the tail, drawn round in front of it along the floor, the tip twitching in a dream
      c.strokeStyle = OUT; c.lineWidth = 0.034 + lw * 1.6; const tail = D(`M-.31 .29Q-.33 .35 -.18 .345Q-.02 .34 .06 .336Q.1 .334 .12 ${0.318 - tw}`); c.stroke(tail); c.strokeStyle = fur; c.lineWidth = 0.034; c.stroke(tail);
      c.strokeStyle = dark; c.beginPath(); c.moveTo(0.075, 0.335); c.quadraticCurveTo(0.1, 0.334, 0.12, 0.318 - tw); c.stroke();
      // the near foreleg out before it
      leg([0.1, 0.27, 0.3, 0.322], fur, 0.034);
      dot(c, 0.3, 0.322, 0.026, pale, 0.016);
      // the collar at its throat, the wedjat hanging from it
      c.strokeStyle = gold; c.lineWidth = 0.02; c.stroke(D("M.05 .175Q.105 .205 .163 .19")); c.strokeStyle = "#2a5fa8"; c.lineWidth = 0.006; c.stroke(D("M.055 .182Q.105 .21 .16 .197"));
      dot(c, 0.11, 0.222, 0.012, gold, 0.016);
      // the head, in profile like the sitting one, a little bowed in its doze, eyes shut, the kohl still drawn out
      c.save(); c.translate(0.15, 0.12 + (br - 1) * 0.3); c.rotate(0.16 + nod);
      shape(c, "M-.045 -.07L-.06 -.19L.0 -.09Z", fur, lw * 0.7);
      shape(c, "M-.005 -.09L.02 -.2L.05 -.08Z", fur, lw * 0.7);
      c.strokeStyle = sheen; c.lineWidth = 0.008; c.stroke(D("M-.052 -.095L-.057 -.17M.0 -.1L.016 -.175"));
      const head = D(CAT_HEAD);
      shape(c, head, furG(-0.1, 0.02), lw * 0.8);
      c.save(); c.clip(head); c.strokeStyle = sheen; c.lineWidth = 0.012; c.stroke(D("M-.05 -.07Q-.01 -.1 .06 -.08")); c.restore();
      dot(c, 0.124, -0.036, 0.006, "#050404");
      c.strokeStyle = "#050404"; c.lineWidth = 0.008; c.beginPath(); c.moveTo(0.082, -0.056); c.quadraticCurveTo(0.05, -0.052, 0.012, -0.044); c.stroke();
      c.lineWidth = 0.009; c.beginPath(); c.moveTo(0.05, -0.06); c.quadraticCurveTo(0.067, -0.05, 0.086, -0.06); c.stroke();
      c.strokeStyle = gold; c.lineWidth = 0.007; c.beginPath(); c.arc(-0.03, -0.075, 0.011, 0, TAU); c.stroke();
      c.restore();
      return;
    }
    if (pose === "stalk" || pounce < 1) {
      // low and long, shoulders up, head down and out toward the beetle, the tip of the tail flicking
      const m = L.moving ?? 0, st = Math.sin(m * TAU) * 0.04, hop = pounce < 1 ? Math.sin(pounce * Math.PI) : 0;
      c.translate(hop * 0.06, -hop * 0.22); c.rotate(-hop * 0.18 * (pounce < 0.5 ? 1 : -1));
      const reach = hop * 0.08, tw = Math.sin(t * 7 + e.id) * 0.025;
      leg([-0.22, 0.22, -0.29 + st, 0.28, -0.2 + st - reach, 0.33], "#15161b");
      leg([0.12, 0.2, 0.16 - st + reach, 0.27, 0.2 - st + reach * 2, 0.33], "#15161b");
      c.strokeStyle = OUT; c.lineWidth = 0.05 + lw * 1.6; const tail = D(`M-.3 .2Q-.44 .27 -.5 .2Q-.53 ${0.15 + tw} -.49 ${0.11 + tw * 1.5}`); c.stroke(tail); c.strokeStyle = fur; c.lineWidth = 0.05; c.stroke(tail);
      c.strokeStyle = dark; c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.51, 0.16 + tw); c.lineTo(-0.49, 0.11 + tw * 1.5); c.stroke();
      const body = D("M-.33 .2C-.36 .11 -.3 .07 -.19 .08C-.09 .09 -.01 .11 .09 .09C.16 .08 .21 .12 .2 .18C.19 .23 .14 .245 .06 .24C-.06 .235 -.2 .26 -.28 .25C-.31 .245 -.33 .23 -.33 .2Z");
      shape(c, body, furG(0.05, 0.3), lw);
      c.save(); c.clip(body); spots([[-0.24, 0.12], [-0.16, 0.1], [-0.08, 0.12], [0.0, 0.12], [-0.2, 0.19], [-0.11, 0.18], [0.07, 0.15]]); c.fillStyle = "rgba(200,212,236,0.2)"; c.fill(D("M-.3 .13Q-.2 .07 .1 .1Q-.1 .12 -.28 .17Z")); c.strokeStyle = sheen; c.lineWidth = 0.016; c.stroke(D("M-.325 .17Q-.3 .085 -.19 .09Q-.09 .1 .09 .1")); c.fillStyle = "rgba(96,104,122,0.3)"; c.fill(D("M-.22 .245Q0 .22 .17 .225V.26H-.22Z")); c.restore();
      leg([-0.17, 0.22, -0.24 - st, 0.29, -0.14 - st - reach, 0.335], fur);
      leg([0.15, 0.2, 0.2 + st + reach, 0.28, 0.25 + st + reach * 2, 0.335], fur);
      for (const [px, py] of [[-0.14 - st - reach, 0.335], [0.25 + st + reach * 2, 0.335]]) dot(c, px + 0.015, py, 0.03, pale, 0.016);
      // the head, low and forward: the same lean wedge as when it sits, ears up, the almond eye fixed on the beetle
      c.save(); c.translate(0.24, 0.165 + Math.sin(t * 2.3) * 0.004); c.rotate(0.1); c.scale(0.95, 0.95);
      shape(c, "M-.045 -.07L-.06 -.19L.0 -.09Z", fur, lw * 0.7);
      shape(c, "M-.005 -.09L.02 -.205L.05 -.08Z", fur, lw * 0.7);
      c.strokeStyle = "rgba(80,46,46,0.8)"; c.lineWidth = 0.008; c.stroke(D("M.006 -.1L.02 -.17"));
      // the lamp along the leading edges of the ears
      c.strokeStyle = sheen; c.stroke(D("M-.05 -.09L-.057 -.17M-.002 -.1L.016 -.18"));
      const head = D(CAT_HEAD);
      shape(c, head, furG(-0.1, 0.02), lw * 0.8);
      c.save(); c.clip(head); c.strokeStyle = sheen; c.lineWidth = 0.012; c.stroke(D("M-.05 -.07Q-.01 -.1 .06 -.08")); c.restore();
      dot(c, 0.124, -0.036, 0.006, "#050404");
      c.strokeStyle = "#050404"; c.lineWidth = 0.008; c.beginPath(); c.moveTo(0.075, -0.058); c.quadraticCurveTo(0.05, -0.054, 0.012, -0.044); c.stroke();
      const eye = D("M.05 -.058Q.066 -.072 .085 -.06Q.068 -.048 .05 -.058Z");
      c.fillStyle = "#c8d640"; c.fill(eye); c.strokeStyle = "#050404"; c.lineWidth = 0.006; c.stroke(eye);
      c.fillStyle = "#050404"; c.beginPath(); c.ellipse(0.071, -0.06, 0.0035, 0.008, 0, 0, TAU); c.fill(); dot(c, 0.062, -0.063, 0.0035, glintC);
      c.strokeStyle = gold; c.lineWidth = 0.007; c.beginPath(); c.arc(-0.03, -0.075, 0.011, 0, TAU); c.stroke();
      c.restore();
      // the collar at its throat
      c.strokeStyle = gold; c.lineWidth = 0.02; c.stroke(D("M.15 .1Q.18 .15 .2 .19")); c.strokeStyle = "#2a5fa8"; c.lineWidth = 0.006; c.stroke(D("M.155 .105Q.183 .152 .202 .185"));
      return;
    }
    // sitting up as Bastet's bronzes sit: seen side on, haunch low, chest and neck one tall upright line, a small wedge
    // of a head held high, tall ears, the tail laid round its feet. Black and lean, no softness to it.
    const torn = pose === "torn", turnH = torn ? Math.sin(t * 2.1 + e.id) * 0.5 : Math.sin(t * 0.35 + e.id) * 0.06;
    const wash = !torn && !L.icon && ((t * 0.09 + hash(e.id)) % 1) > 0.86, lash = Math.sin(t * (torn ? 6 : 1.2) + e.id) * (torn ? 0.03 : 0.01);
    // the tail, behind everything, round the front of its feet
    c.strokeStyle = OUT; c.lineWidth = 0.034 + lw * 1.6; const tail = D(`M-.2 .3Q-.04 ${0.37 + lash} .14 ${0.325 + lash}Q.17 ${0.31 + lash} .175 ${0.29 + lash}`); c.stroke(tail); c.strokeStyle = fur; c.lineWidth = 0.034; c.stroke(tail);
    // haunch
    const haunch = D("M-.21 .32Q-.25 .14 -.12 .07Q-.02 .04 .03 .16L.04 .32Z");
    shape(c, haunch, furG(0.05, 0.32), lw);
    c.save(); c.clip(haunch); c.strokeStyle = sheen; c.lineWidth = 0.016; c.stroke(D("M-.205 .26Q-.225 .13 -.12 .08")); c.restore();
    // the far foreleg, a shade darker
    leg([0.045, 0.02, 0.05, 0.32], "#15161b", 0.034);
    // chest and neck: one long lean rise
    const chest = D("M-.11 .32Q-.14 .1 -.05 -.06Q-.01 -.15 .03 -.2L.1 -.17Q.08 -.06 .1 .06Q.115 .2 .1 .32Z");
    shape(c, chest, furG(-0.2, 0.32), lw);
    c.save(); c.clip(chest); c.strokeStyle = sheen; c.lineWidth = 0.018; c.stroke(D("M-.1 .2Q-.11 .02 -.03 -.1Q0 -.15 .03 -.18")); c.restore();
    // the near foreleg, straight down, or raised to wash
    if (wash) leg([0.085, 0.02, 0.14, -0.08, 0.14, -0.17 + Math.sin(t * 9) * 0.01], fur, 0.034);
    else leg([0.085, 0.02, 0.088, 0.32], fur, 0.034);
    // the collar: a band of gold with a lapis bead, and the wedjat hanging from it
    c.strokeStyle = gold; c.lineWidth = 0.022; c.stroke(D("M-.035 -.1Q.03 -.075 .095 -.11"));
    c.strokeStyle = "#2a5fa8"; c.lineWidth = 0.007; c.stroke(D("M-.03 -.093Q.03 -.068 .09 -.103"));
    dot(c, 0.035, -0.06, 0.014, gold, 0.018);
    // the head, held high, in profile: the snout a narrow wedge, ears tall and pointed, an almond eye drawn out with kohl
    c.save(); c.translate(0.06, -0.21); c.rotate(turnH * 0.2 + (wash ? 0.35 : 0)); c.scale(turnH < -0.25 ? -1 : 1, 1);
    shape(c, "M-.045 -.07L-.055 -.2L.0 -.09Z", fur, lw * 0.7);
    shape(c, "M-.005 -.09L.025 -.215L.05 -.08Z", fur, lw * 0.7);
    c.strokeStyle = "rgba(80,46,46,0.8)"; c.lineWidth = 0.008; c.stroke(D("M.006 -.1L.024 -.18"));
    c.strokeStyle = sheen; c.stroke(D("M-.048 -.09L-.053 -.18M-.002 -.1L.02 -.19"));
    const head = D(CAT_HEAD);
    shape(c, head, furG(-0.1, 0.02), lw * 0.8);
    c.save(); c.clip(head); c.strokeStyle = sheen; c.lineWidth = 0.012; c.stroke(D("M-.05 -.07Q-.01 -.1 .06 -.08")); c.restore();
    dot(c, 0.124, -0.036, 0.006, "#050404");
    const blink = wash || (t * 0.31 + e.id * 0.17) % 1 > 0.97;
    // the eye: an almond of green-gold, the kohl run back toward the ear
    c.strokeStyle = "#050404"; c.lineWidth = 0.008; c.beginPath(); c.moveTo(0.075, -0.058); c.quadraticCurveTo(0.05, -0.054, 0.012, -0.044); c.stroke();
    if (blink) { c.beginPath(); c.moveTo(0.052, -0.058); c.lineTo(0.082, -0.058); c.stroke(); }
    else {
      const eye = D("M.05 -.058Q.066 -.074 .085 -.06Q.068 -.046 .05 -.058Z");
      c.fillStyle = "#c8d640"; c.fill(eye); c.strokeStyle = "#050404"; c.lineWidth = 0.006; c.stroke(eye);
      c.fillStyle = "#050404"; c.beginPath(); c.ellipse(0.068 + (torn ? 0.004 : 0), -0.06, 0.003, 0.009, 0, 0, TAU); c.fill(); dot(c, 0.059, -0.064, 0.0035, glintC);
    }
    // one small gold hoop through the ear
    c.strokeStyle = gold; c.lineWidth = 0.007; c.beginPath(); c.arc(-0.03, -0.075, 0.011, 0, TAU); c.stroke();
    c.restore();
  }));
}

// ------------------------------------------------------------------------------------------ crocodile
/** How far each crocodile has risen out of the water, eased: it rises to bask, sinks a little each turn, then goes under. */
const RISE = new Map<number, { v: number; t: number }>();
/** Its half-width along its length (x from the snout at .46 to the tail's tip at -.56). */
function crocW(x: number) {
  if (x > 0.22) return 0.022 + 0.034 * ease(0.46, 0.22, x);
  if (x > 0.1) return 0.056 + 0.026 * ease(0.22, 0.14, x);
  if (x > 0.04) return 0.074;
  if (x > -0.22) return 0.074 + 0.058 * Math.sin(((0.04 - x) / 0.26) * Math.PI) ** 0.7 * (x > -0.08 ? 1 : 0.85 + 0.15 * ease(-0.22, -0.08, x));
  return 0.006 + 0.096 * ease(-0.56, -0.22, x) ** 1.2;
}
/**
 * The crocodile, seen from above, lying in its water the way it swims. Mostly under: its eyes, nostrils and the ridge
 * of its back break the surface, and it leaves a wake. Fed, it hauls its back out to bask, broad and dry enough to
 * stand on; each turn it lies a little lower and the wet shine goes off its scutes, and then it is gone under again.
 */
export function croc(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  if (L.icon) { crocSide(c, x, y, T); return; }
  const t = L.t, lw = line(T), a = ang(e.dir + (L.spin ?? 0)), bask = e.bask ?? 0;
  const want = L.dry ? 1 : bask >= 3 ? 1 : bask === 2 ? 0.8 : bask === 1 ? 0.6 : 0;
  let r = RISE.get(e.id); if (!r) RISE.set(e.id, (r = { v: want, t }));
  r.v += (want - r.v) * Math.min(1, Math.max(0, t - r.t) * (want < r.v ? 1.6 : 3)); r.t = t; const rise = r.v;
  const shine = L.dry ? 0.6 : bask >= 3 ? 1 : bask === 2 ? 0.45 : 0, swim = 1 - rise, snap = L.act === "snap" ? clamp((L.since ?? 9) / 0.65) : 1, open = snap < 1 ? Math.sin(snap * Math.PI) * 0.42 : 0;
  const sway = (q: number) => Math.sin(t * (1.6 + swim * 1.2) - q * 7 + e.id) * (0.012 + 0.04 * swim) * clamp((0.1 - q) / 0.66);
  c.save(); c.translate(x, y + T * 0.02); c.scale(T * 1.12, T * 0.92); c.rotate(a); c.lineJoin = c.lineCap = "round";
  // the wake, when it swims: a V from its snout, and a ring where its back meets the water
  if (!L.dry && swim > 0.05) {
    c.lineWidth = 0.014;
    for (let i = 0; i < 3; i++) { const p = (t * 0.5 + i / 3 + hash(e.id)) % 1; c.strokeStyle = `rgba(230,250,255,${0.45 * (1 - p) * swim})`; c.beginPath(); for (const sd of [-1, 1]) { c.moveTo(0.44 - p * 0.05, sd * 0.01); c.quadraticCurveTo(0.3 - p * 0.3, sd * (0.05 + p * 0.12), 0.1 - p * 0.55, sd * (0.08 + p * 0.22)); } c.stroke(); }
  }
  const outline = (x1: number, side: number) => {
    // one side of the body from the tail's tip to x1, then back along the other: side picks one half (for the jaws)
    const N = 44, pts: [number, number][] = [];
    for (let i = 0; i <= N; i++) { const q = -0.56 + ((x1 + 0.56) * i) / N; pts.push([q, sway(q) - crocW(q)]); }
    const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]);
    if (side >= 0) for (const [q, v] of pts) p.lineTo(q, side === 0 ? v : sway(q));
    for (let i = N; i >= 0; i--) { const q = pts[i][0]; p.lineTo(q, side === 0 || side === 2 ? sway(q) + crocW(q) : sway(q)); }
    p.closePath(); return p;
  };
  // under the surface its colours go over to the river's: the deeper, the more
  const sub = L.dry ? 0 : 0.62 * (1 - rise) ** 1.2, W = "#2d6f8e", m = (h: string) => toward(h, W, sub);
  const back = grad(c, 0, -0.14, 0, 0.14, m("#5f8446"), m("#3d5f2e"), m("#2a4422")), edge = toward("#1b2a10", "#174860", sub * 0.8);
  // the legs, splayed out flat
  for (const [lx, sd, k] of [[0.06, -1, 1], [0.06, 1, 1], [-0.17, -1, -1], [-0.17, 1, -1]] as const) {
    const sw = Math.sin(t * 3 + lx * 10 + sd) * 0.03 * swim, by = sway(lx) + sd * crocW(lx) * 0.8;
    // upper limb out to the side, elbow, forearm back along the body, and three claws splayed
    const ex = lx - 0.01 * k + sw, ey = by + sd * 0.09, fx = lx - 0.05 * k + sw * 1.4, fy = by + sd * 0.13;
    const leg = new Path2D(`M${lx + 0.02} ${by}L${ex} ${ey}L${fx} ${fy}`), toes = new Path2D();
    for (const o of [-0.5, 0, 0.5]) { const ta = Math.atan2(fy - ey, fx - ex) + o; toes.moveTo(fx, fy); toes.lineTo(fx + Math.cos(ta) * 0.035, fy + Math.sin(ta) * 0.035); }
    c.strokeStyle = edge; c.lineWidth = 0.038 + lw * 1.4; c.stroke(leg); c.lineWidth = 0.012 + lw * 1.2; c.stroke(toes);
    c.strokeStyle = m("#47693a"); c.lineWidth = 0.038; c.stroke(leg); c.lineWidth = 0.012; c.stroke(toes);
  }
  // the body, its head to the hinge of the jaw; then the jaws themselves, which open when it takes something
  const body = outline(0.12, 0);
  c.fillStyle = back; c.strokeStyle = edge; c.lineWidth = lw * 2; c.stroke(body); c.fill(body);
  const jaw = (sd: number) => {
    const N = 16, p = new Path2D(); p.moveTo(0.1, sway(0.1));
    for (let i = 0; i <= N; i++) { const q = 0.1 + (0.36 * i) / N; p.lineTo(q, sway(q) + sd * crocW(q)); }
    p.lineTo(0.46, sway(0.46)); p.closePath(); return p;
  };
  if (open > 0.01) {
    // the inside of the mouth, pale, and the teeth along both jaws
    c.save(); c.translate(0.12, 0); c.fillStyle = "#d9907e"; c.beginPath(); c.moveTo(0, 0); c.lineTo(0.36 * Math.cos(open), -0.36 * Math.sin(open) * 0.6); c.lineTo(0.36 * Math.cos(open), 0.36 * Math.sin(open) * 0.6); c.closePath(); c.fill(); c.restore();
  }
  for (const sd of [-1, 1]) {
    c.save(); c.translate(0.12, 0); c.rotate(sd * open * 0.5); c.translate(-0.12, 0);
    const j = jaw(sd); c.strokeStyle = edge; c.lineWidth = lw * 2; c.stroke(j); c.fillStyle = back; c.fill(j);
    if (open > 0.01) { c.fillStyle = "#fff8e6"; for (let i = 0; i < 6; i++) { const q = 0.16 + i * 0.05; c.beginPath(); c.arc(q, sway(q) + sd * (crocW(q) - 0.006), 0.008, 0, TAU); c.fill(); } }
    c.restore();
  }
  c.save(); c.clip(body);
  // its belly's edge lighter, and the plates of its back in rows, a single ridge down the tail
  c.strokeStyle = `rgba(170,186,110,${0.55 * (1 - sub)})`; c.lineWidth = 0.02; c.beginPath(); for (let i = 0; i <= 30; i++) { const q = -0.5 + i * 0.022; c[i ? "lineTo" : "moveTo"](q, sway(q) + crocW(q) - 0.012); } c.stroke();
  for (let i = 0; i < 16; i++) {
    const q = 0.06 - i * 0.036, w = crocW(q), dull = 0.5 + 0.5 * shine;
    const rowsY = q > -0.24 ? [-0.5, -0.17, 0.17, 0.5] : [-0.2, 0.2];
    for (const f of rowsY) {
      const py = sway(q) + f * w * (q > -0.24 ? 0.9 : 0.8), rr = q > -0.24 ? 0.016 : 0.013;
      dot(c, q, py + 0.006, rr * 1.2, "rgba(20,32,12,0.55)", rr);
      dot(c, q, py, rr, m(toward("#6d8f4c", "#8a9a6c", 1 - dull)), rr * 0.8);
      dot(c, q - 0.004, py - 0.005, rr * 0.45, `rgba(230,245,200,${0.12 + 0.4 * shine})`);
    }
  }
  c.restore();
  // its eyes, up on the head, and the nostrils at the end of the snout
  for (const sd of [-1, 1]) {
    c.save(); c.translate(0.12, 0); c.rotate(sd * open * 0.5); c.translate(-0.12, 0);
    const ex = 0.19, ey = sway(ex) + sd * 0.045, bl = (t * 0.2 + e.id * 0.3) % 1 > 0.975;
    dot(c, ex, ey, 0.03, edge, 0.026); dot(c, ex, ey, 0.024, "#4a6b34", 0.02);
    if (!bl) { dot(c, ex + 0.004, ey, 0.016, "#ffd84a", 0.013); dot(c, ex + 0.004, ey, 0.004, "#1a0d04", 0.012); dot(c, ex - 0.002, ey - 0.006, 0.004, "#fff"); }
    else { c.strokeStyle = edge; c.lineWidth = 0.008; c.beginPath(); c.moveTo(ex - 0.014, ey); c.lineTo(ex + 0.016, ey); c.stroke(); }
    dot(c, 0.43, sway(0.43) + sd * 0.012, 0.006, "#14200c");
    c.restore();
  }
  if (!L.dry) {
    // the water over what is under it: a veil of the river laid over the body, thinning as it rises
    const veil = sub;
    if (veil > 0.01) {
      // what breaks the surface even so: the knobs of its eyes and nostrils, and the top of the ridge
      for (const sd of [-1, 1]) { const ex = 0.19, ey = sway(ex) + sd * 0.045; dot(c, ex, ey, 0.026, "#3d5f2e", 0.022); dot(c, ex + 0.004, ey, 0.014, "#ffd84a", 0.011); dot(c, ex + 0.004, ey, 0.004, "#1a0d04", 0.01); dot(c, 0.43, sway(0.43) + sd * 0.012, 0.007, "#2a4422"); }
      for (let i = 0; i < 9; i++) { const q = -0.04 - i * 0.05; for (const f of i < 4 ? [-0.17, 0.17] : [0]) dot(c, q, sway(q) + f * crocW(q), 0.01, `rgba(60,90,44,${0.6 * (1 - rise)})`, 0.008); }
    }
    // the waterline round the part of it that is out: a lip of white that laps
    if (rise > 0.02) {
      c.strokeStyle = `rgba(235,250,255,${0.55 * Math.min(1, rise * 2) * (0.75 + 0.25 * Math.sin(t * 2.2 + e.id))})`; c.lineWidth = 0.018 + 0.02 * (1 - rise); c.stroke(body);
      // the shine going off it: wet glints run along its back while it is fresh out of the river
      if (shine > 0.05) for (let i = 0; i < 3; i++) { const p = (t * 0.35 + i / 3 + hash(e.id + i)) % 1, q = 0.04 - p * 0.5; glint(c, q, sway(q) - crocW(q) * 0.3, 0.05 * Math.sin(p * Math.PI) * shine, 0.9 * shine); }
      // last turn on top: it is going, and bubbles come up round it
      if (bask === 1) for (let i = 0; i < 5; i++) { const p = (t * 0.6 + i / 5 + hash(e.id * 2 + i)) % 1, q = 0.3 - hash(e.id + i * 3) * 0.8, sd = i % 2 ? 1 : -1; c.strokeStyle = `rgba(235,250,255,${0.7 * (1 - p)})`; c.lineWidth = 0.008; c.beginPath(); c.arc(q, sway(q) + sd * (crocW(q) + 0.03 + p * 0.03), 0.008 + p * 0.016, 0, TAU); c.stroke(); }
    }
  }
  c.restore();
}

/** The crocodile on a tablet: Sobek's beast in profile, as their painters drew it, on its belly with its legs out. */
function crocSide(c: C, x: number, y: number, T: number) {
  const lw = line(T);
  unit(c, x, y + T * 0.06, T * 1.05, 1, () => {
    for (const lx of [0.1, -0.15]) shape(c, `M${lx + 0.04} .02L${lx + 0.06} .13L${lx + 0.11} .14L${lx} .14L${lx - 0.01} .03Z`, "#3d5f2e", lw * 0.8);
    const p = D("M.48 .03L.34 .0Q.26 -.075 .16 -.07Q.06 -.1 -.06 -.1Q-.2 -.1 -.3 -.06Q-.42 -.02 -.56 .07Q-.42 .06 -.3 .06Q-.2 .08 -.06 .08Q.08 .08 .18 .06L.34 .055L.48 .045Z");
    shape(c, p, grad(c, 0, -0.1, 0, 0.08, "#6d8f4c", "#4a6b34", "#2e4a24"), lw);
    c.save(); c.clip(p);
    c.fillStyle = "rgba(200,210,140,0.5)"; c.fill(D("M.3 .04L-.3 .05L-.5 .07V.12H.4Z"));
    c.strokeStyle = "rgba(20,32,12,0.5)"; c.lineWidth = 0.008; c.beginPath(); for (let i = 0; i < 12; i++) { const q = 0.12 - i * 0.05; c.moveTo(q, -0.1); c.lineTo(q - 0.01, 0.06); } c.stroke();
    c.restore();
    for (let i = 0; i < 10; i++) { const q = 0.08 - i * 0.055, top = q > -0.3 ? -0.1 + Math.abs(q + 0.06) * 0.15 : -0.06 + (q + 0.3) * -0.35; shape(c, `M${q - 0.02} ${top + 0.012}L${q} ${top - 0.022}L${q + 0.02} ${top + 0.012}Z`, "#4a6b34", lw * 0.6); }
    dot(c, 0.22, -0.055, 0.024, "#ffd84a", 0.02); dot(c, 0.225, -0.055, 0.006, "#1a0d04", 0.016);
    c.strokeStyle = OUT; c.lineWidth = lw * 0.6; c.beginPath(); c.moveTo(0.46, 0.035); c.lineTo(0.2, 0.03); c.stroke();
    c.fillStyle = "#fff8e6"; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(0.42 - i * 0.045, 0.028); c.lineTo(0.43 - i * 0.045, 0.045); c.lineTo(0.44 - i * 0.045, 0.028); c.fill(); }
  });
}

// ------------------------------------------------------------------------------------------- glass
/**
 * Glass: sand that heat has run together into a low clear slab, fixed to the floor. Faintly green, as such glass is,
 * full of small bubbles, its edges slumped where it ran; the floor and any carving under it show through.
 */
export function glassSlab(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const g0 = L.act === "glaze" && !L.icon ? clamp((L.since ?? 9) / 1.6) : 1, ga = c.globalAlpha, t = L.t;
  if (g0 < 1) {
    // just now it was sand: the heap slumps, glows, and runs flat
    const k = ease(0, 1, g0), heat = Math.sin(Math.min(1, g0 * 1.3) * Math.PI);
    glow(c, x, y + T * 0.05, T * 0.6, [255, 150, 60], 0.75 * heat);
    c.save(); c.globalAlpha = ga * (1 - k); c.translate(x, y + T * 0.3); c.scale(1 + 0.15 * k, 1 - 0.75 * k); c.translate(-x, -y - T * 0.3); sand(c, e, x, y, T * 0.96, L); c.restore();
    c.globalAlpha = ga * k;
  }
  if (L.icon) { glassIcon(c, x, y, T); c.globalAlpha = ga; return; }
  const lw = line(T);
  unit(c, x, y, T, 1, () => {
    // the slab's thickness, and the face of it, both clear
    // a hex with its corners slumped round and its edges a little wavy, where the glass ran
    const rim = new Path2D(), R = 0.5, V = [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(((k * 60 - 90) * Math.PI) / 180) * R, Math.sin(((k * 60 - 90) * Math.PI) / 180) * R]);
    for (let k = 0, n = 0; k < 6; k++) for (let i = 0; i < 8; i++, n++) {
      const u = i / 8, [ax, ay] = V[k], [bx, by] = V[(k + 1) % 6], corner = 1 - 0.09 * Math.max(0, 1 - Math.min(u, 1 - u) * 5) ** 2, wob = 0.955 + 0.02 * Math.sin(n * 0.9 + e.id) + 0.012 * Math.sin(n * 2.3 + e.id * 3);
      const px = (ax + (bx - ax) * u) * corner * wob, py = (ay + (by - ay) * u) * corner * wob;
      n ? rim.lineTo(px, py) : rim.moveTo(px, py);
    }
    rim.closePath();
    c.save(); c.translate(0, 0.035); c.fillStyle = "rgba(30,74,66,0.42)"; c.fill(rim); c.restore();
    c.fillStyle = grad(c, -0.4, -0.45, 0.4, 0.45, "rgba(226,250,238,0.34)", "rgba(170,222,206,0.22)", "rgba(120,190,176,0.3)"); c.fill(rim);
    c.strokeStyle = "rgba(18,54,48,0.7)"; c.lineWidth = lw * 0.8; c.stroke(rim);
    c.save(); c.clip(rim);
    // its edge, thicker and greener where it ran and slumped
    c.strokeStyle = "rgba(140,210,190,0.35)"; c.lineWidth = 0.07; c.stroke(rim);
    c.strokeStyle = "rgba(255,255,255,0.75)"; c.lineWidth = lw * 0.7; c.save(); c.translate(0.012, 0.014); c.beginPath(); c.moveTo(-0.38, 0.2); c.lineTo(-0.39, -0.21); c.lineTo(0, -0.44); c.lineTo(0.38, -0.23); c.stroke(); c.restore();
    c.strokeStyle = "rgba(20,60,52,0.35)"; c.beginPath(); c.moveTo(0.39, -0.2); c.lineTo(0.38, 0.22); c.lineTo(0, 0.44); c.lineTo(-0.37, 0.23); c.stroke();
    // bubbles caught in it
    for (let i = 0; i < 9; i++) {
      const bx = (hash(e.id * 2.7 + i) - 0.5) * 0.62, by = (hash(e.id * 5.3 + i * 1.7) - 0.5) * 0.6, br = 0.008 + 0.016 * hash(e.id + i * 9);
      c.strokeStyle = "rgba(240,255,250,0.55)"; c.lineWidth = lw * 0.35; c.beginPath(); c.arc(bx, by, br, 0, TAU); c.stroke();
      dot(c, bx - br * 0.35, by - br * 0.35, br * 0.35, "rgba(255,255,255,0.85)");
    }
    // the streaks of the pour, and a sheen that crosses it slowly as the light moves
    c.strokeStyle = "rgba(255,255,255,0.3)"; c.lineWidth = lw * 0.5; c.beginPath(); c.moveTo(-0.26, -0.1); c.quadraticCurveTo(-0.1, -0.24, 0.1, -0.3); c.moveTo(-0.2, 0.06); c.quadraticCurveTo(0.0, -0.08, 0.22, -0.12); c.stroke();
    const u = ((t * 0.12 + hash(e.id)) % 1) * 2.2 - 0.6;
    c.globalCompositeOperation = "lighter"; const sh = c.createLinearGradient(u - 0.25, -0.45, u + 0.05, 0.45); sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(0.5, "rgba(225,255,245,0.28)"); sh.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = sh; c.fillRect(-0.5, -0.5, 1, 1);
    c.restore();
  });
  const tw = Math.pow(Math.max(0, Math.sin(t * 0.8 + e.id * 2.1)), 12); glint(c, x - T * 0.22, y - T * 0.24, T * 0.09 * tw, 0.95 * tw);
  c.globalAlpha = ga;
}

/** Glass on a tablet: a low clear slab seen from the side, a cut line showing through it. */
function glassIcon(c: C, x: number, y: number, T: number) {
  const lw = line(T);
  unit(c, x, y, T, 1, () => {
    const top = D("M-.42 -.02L0 -.2L.42 -.02L0 .16Z"), side = D("M-.42 -.02V.1L0 .28L.42 .1V-.02L0 .16Z");
    c.fillStyle = "#3a2a18"; c.fillRect(-0.3, 0.02, 0.6, 0.03);
    shape(c, side, grad(c, 0, 0, 0, 0.28, "rgba(150,210,196,0.85)", "rgba(80,150,140,0.85)"), lw, "#1c3a34");
    c.fillStyle = grad(c, -0.3, -0.2, 0.3, 0.16, "rgba(240,255,250,0.9)", "rgba(170,225,210,0.75)"); c.fill(top); c.strokeStyle = "#1c3a34"; c.lineWidth = lw * 0.9; c.stroke(top);
    // the carving under it, seen through
    c.strokeStyle = "rgba(60,40,20,0.7)"; c.lineWidth = lw * 0.9; c.beginPath(); c.moveTo(-0.16, -0.02); c.lineTo(0.0, 0.05); c.lineTo(0.16, -0.02); c.moveTo(-0.06, -0.08); c.lineTo(0.06, -0.08); c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.95)"; c.lineWidth = lw * 0.8; c.beginPath(); c.moveTo(-0.36, -0.02); c.lineTo(-0.02, -0.17); c.stroke();
    for (const [bx, by, br] of [[0.18, -0.03, 0.02], [0.25, 0.0, 0.012], [-0.2, 0.02, 0.014]]) { c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = lw * 0.4; c.beginPath(); c.arc(bx, by, br, 0, TAU); c.stroke(); }
  });
}

// ------------------------------------------------------------------------------------------- cinder
/**
 * A coal that water has put out: a low cake of black and grey lumps, crusted with ash, cold to the hand. Somewhere deep
 * in it a spark keeps on, very faint; now and then a thread of smoke comes off it.
 */
export function cinder(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const lw = line(T), t = L.t, ember = 0.5 + 0.5 * Math.sin(t * 0.9 + e.id) * Math.sin(t * 0.37 + e.id * 2);
  shadow(c, x, y - T * 0.1, T, 0.36, 0.3);
  unit(c, x, y, T, 1, () => {
    c.translate(0, 0.17); c.scale(1, 0.62);
    const lump = ["M-.36 .04L-.28 -.09L-.1 -.1L-.03 .06L-.11 .22L-.3 .21Z", "M.0 .06L.11 -.09L.29 -.07L.36 .08L.27 .22L.07 .22Z", "M-.17 -.06L-.1 -.22L.06 -.26L.18 -.16L.15 -.02L-.02 .05Z", "M-.12 .13L.0 .05L.13 .11L.15 .25L.02 .3L-.12 .26Z"];
    c.strokeStyle = OUT; c.lineWidth = lw * 2.4; for (const d of lump) c.stroke(D(d));
    // deep in the cracks, the last of the fire
    c.strokeStyle = `rgba(160,40,12,${0.25 + 0.3 * ember})`; c.lineWidth = lw * 1.2; c.beginPath(); c.moveTo(-0.05, 0.08); c.lineTo(0.0, 0.05); c.lineTo(0.04, 0.1); c.stroke();
    lump.forEach((d, k) => {
      const p = D(d), cx = [-0.2, 0.19, 0, 0.02][k], cy = [0.04, 0.05, -0.13, 0.17][k];
      c.fillStyle = grad(c, -0.25, -0.3, 0.3, 0.35, "#57524f", "#302b2a", "#171312"); c.fill(p); c.save(); c.clip(p);
      c.fillStyle = "rgba(190,186,180,0.3)"; c.beginPath(); c.moveTo(cx - 0.16, cy - 0.01); c.lineTo(cx - 0.05, cy - 0.15); c.lineTo(cx + 0.06, cy - 0.11); c.lineTo(cx - 0.03, cy - 0.01); c.fill();
      for (let i = 0; i < 6; i++) dot(c, cx + (hash(e.id + k * 7 + i) - 0.5) * 0.24, cy + (hash(e.id * 3 + k + i * 5) - 0.5) * 0.2, 0.012, "rgba(214,208,200,0.4)", 0.008);
      c.restore();
    });
  });
  glow(c, x + T * 0.0, y + T * 0.2, T * 0.16, [255, 90, 30], 0.12 + 0.18 * ember);
  // a thread of smoke, now and then
  const p = (t * 0.18 + hash(e.id)) % 1;
  if (p < 0.6 && !L.icon) { const q = p / 0.6; c.strokeStyle = `rgba(150,146,142,${0.35 * Math.sin(q * Math.PI)})`; c.lineWidth = Math.max(1, T * 0.014); c.beginPath(); for (let i = 0; i <= 8; i++) { const v = i / 8; c[i ? "lineTo" : "moveTo"](x + T * (0.02 + 0.04 * Math.sin(v * 5 + t * 1.3)), y + T * (0.1 - v * 0.38 * (0.4 + q))); } c.stroke(); }
  // just now: the steam it made going up off it
  if (L.act === "quench" && !L.icon) {
    const q = clamp((L.since ?? 9) / 2.2);
    for (let i = 0; i < 6; i++) { const u = (q + i * 0.11) % 1; if (u > q + 0.2) continue; c.fillStyle = `rgba(236,242,246,${0.55 * (1 - q) * Math.sin(u * Math.PI)})`; c.beginPath(); c.arc(x + T * (hash(e.id + i) - 0.5) * 0.5, y - T * (0.05 + u * 0.55), T * (0.06 + 0.07 * u), 0, TAU); c.fill(); }
  }
}

// -------------------------------------------------------------------------------------------- LIGHT
/**
 * LIGHT as their late kings wrote it: the Aten, the sun's disc, its rays coming down and every ray ending in a small
 * open hand; the middle one holds out an ankh.
 */
export function aten(c: C, x: number, y: number, size: number, t = 0) {
  unit(c, x, y, size, 1, () => {
    const lw = 0.034, cx = 0, cy = -0.2, R = 0.17;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.12 + (0.76 * i) / 8), ca = Math.cos(a), sa = Math.sin(a), r1 = 0.48 + (i % 2 ? -0.04 : 0) + 0.006 * Math.sin(t * 2 + i);
      const x0 = cx + ca * (R + 0.02), y0 = cy + sa * (R + 0.02), x1 = cx + ca * r1, y1 = cy + sa * r1;
      c.strokeStyle = OUT; c.lineWidth = lw + 0.02; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      c.strokeStyle = "#e9b54a"; c.lineWidth = lw * 0.6; c.stroke();
      c.save(); c.translate(x1, y1); c.rotate(a - Math.PI / 2);
      if (i === 4) {
        // the ankh held out in the middle hand
        c.strokeStyle = OUT; c.lineWidth = 0.05; c.beginPath(); c.ellipse(0, 0.06, 0.028, 0.035, 0, 0, TAU); c.moveTo(0, 0.095); c.lineTo(0, 0.17); c.moveTo(-0.04, 0.1); c.lineTo(0.04, 0.1); c.stroke();
        c.strokeStyle = "#ffd36a"; c.lineWidth = 0.022; c.stroke();
      }
      shape(c, "M-.03 -.01Q-.035 .04 -.012 .055L-.012 .075Q-.004 .08 0 .07L.004 .08Q.012 .08 .012 .07L.016 .075Q.024 .074 .024 .062Q.034 .04 .03 -.01Z", "#f2c25a", 0.012);
      c.restore();
    }
    const sun = c.createRadialGradient(cx - 0.05, cy - 0.06, 0.01, cx, cy, R); sun.addColorStop(0, "#fffbe6"); sun.addColorStop(0.45, "#ffd35a"); sun.addColorStop(1, "#d9781c");
    shape(c, `M${cx + R} ${cy}A${R} ${R} 0 1 1 ${cx - R} ${cy}A${R} ${R} 0 1 1 ${cx + R} ${cy}Z`, sun, 0.02);
    // the cobra rearing at the front of the disc
    shape(c, `M${cx - 0.02} ${cy + R - 0.01}Q${cx - 0.04} ${cy + R - 0.09} ${cx} ${cy + R - 0.1}Q${cx + 0.04} ${cy + R - 0.09} ${cx + 0.02} ${cy + R - 0.01}Z`, "#2f9c98", 0.012);
    c.strokeStyle = "rgba(255,255,240,0.8)"; c.lineWidth = 0.014; c.beginPath(); c.arc(cx, cy, R * 0.78, Math.PI * 1.1, Math.PI * 1.55); c.stroke();
  });
}
