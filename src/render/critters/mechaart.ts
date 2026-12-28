// The other Anubis: what the ship keeps on its own floors (7 to 9) for the same errand. Basalt plates on a frame of
// brass, a crystal for a heart, ears that turn to listen, and a slit of light where his eyes would be. He holds
// himself by the same God as the one in anubisart.ts, so that both can play one visit (anubis.ts); every part is his own.
import { God, joint, offered, stomp } from "./anubisart";
import { C, TAU, ease, lerp } from "./mapstage";

const INK = "#06080d", STONE = "#303847", STONED = "#1b212c", STONEL = "#586579", BRASS = "#c8943c", BRASSL = "#f6dc96", BRASSD = "#6e4a1c", STEEL = "#9fb0bc", TEAL = "#6af7e2";
const D = (d: string) => new Path2D(d);
const CHESTP = D("M-13.4 -50.6L-9.4 -54.4H9.4L13.4 -50.6L11.8 -43L7.4 -39.6H-7.4L-11.8 -43Z"), CHESTL = D("M-12 -50.2L-8.8 -53.2H-1L-2.6 -51.6H-8Z");
const HEART = D("M0 -51.4L3.4 -49V-44.6L0 -42.2L-3.4 -44.6V-49Z"), HEARTL = D("M0 -51.4L-3.4 -49L0 -46.8L3.4 -49Z");
const HEAD = D("M-6.4 3.4L-7 -3.8L-2.6 -7.2L4.6 -5.6L15.4 -2.6L16.6 -.4L15.4 1.4L6 2.6L3 4.8L-4.6 5.2Z"), CHEEK = D("M-6.4 3.4L-7 -3.8L-2.4 .2L3 4.8L-4.6 5.2Z"), JAW = D("M2.4 3.4L6 2.8L14.6 1.8L13.4 4L6.4 5.8L3.4 5.6Z"), BROW = D("M-2.6 -7.2L4.6 -5.6L8 -4.6L6.6 -3.4L-1.6 -4.4Z");
const FHEAD = D("M-6.6 -4L-3.6 -7.8H3.6L6.6 -4L5.4 1.6L2.8 8.6L0 10L-2.8 8.6L-5.4 1.6Z"), FNOSE = D("M-2 -7.4H2L1.5 3L2.5 7.6L0 9.2L-2.5 7.6L-1.5 3Z"), FBROW = D("M-6.6 -4L-3.6 -7.8L-1.8 -6L-1.6 -2.8Z");
const EAR = D("M-2.8 1L-3.6 -9L-1.2 -17.6L.6 -15L2.8 -7L2.4 1Z"), EARIN = D("M-1.6 -.6L-2.2 -8.6L-.9 -13.6L1.2 -7L1 -.6Z");
/** A wheel of eight teeth, one unit across the middle of them. */
const GEAR = (() => { const p = new Path2D(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 0.8 : 1.12; p.lineTo(Math.cos(a - 0.13) * r, Math.sin(a - 0.13) * r); p.lineTo(Math.cos(a + 0.13) * r, Math.sin(a + 0.13) * r); } p.closePath(); return p; })();
function put(c: C, p: Path2D, f: string, w = 1.5) { c.lineJoin = "round"; c.lineWidth = w; c.strokeStyle = INK; c.stroke(p); c.fillStyle = f; c.fill(p); }
function gear(c: C, x: number, y: number, r: number, a: number, f = BRASS) { c.save(); c.translate(x, y); c.scale(r, r); c.rotate(a); c.lineWidth = 1.4 / r; c.strokeStyle = INK; c.stroke(GEAR); c.fillStyle = f; c.fill(GEAR); c.fillStyle = BRASSD; c.beginPath(); c.arc(0, 0, 0.52, 0, TAU); c.fill(); c.fillStyle = STEEL; c.beginPath(); c.arc(0, 0, 0.26, 0, TAU); c.fill(); c.strokeStyle = BRASSL; c.lineWidth = 0.5 / r; c.beginPath(); c.moveTo(0.5, 0); c.lineTo(0.8, 0); c.moveTo(-0.5, 0); c.lineTo(-0.8, 0); c.stroke(); c.restore(); }
/** A plate of stone from one joint to the next, broad at the top, bound in brass. */
function plate(c: C, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, f: string) {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1; c.save(); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0)); c.beginPath(); c.moveTo(-1, -w0 / 2 + 1.2); c.lineTo(1.4, -w0 / 2); c.lineTo(l - 1.6, -w1 / 2); c.lineTo(l - 1.6, w1 / 2); c.lineTo(1.4, w0 / 2); c.lineTo(-1, w0 / 2 - 1.2); c.closePath(); c.lineJoin = "round"; c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); c.fillStyle = f; c.fill();
  c.fillStyle = STONEL; c.fillRect(1.6, w0 / 2 - 1.5, Math.max(1, l - 4.4), 0.8); c.fillStyle = BRASS; c.fillRect(l * 0.62, -w0 * 0.46, 1.3, (w0 + w1) * 0.46); c.restore();
}
/** A ram: a brass sleeve and the bright rod that slides in it. */
function ram(c: C, x0: number, y0: number, x1: number, y1: number, w: number) {
  c.lineCap = "butt"; const xm = lerp(x0, x1, 0.56), ym = lerp(y0, y1, 0.56); for (const [ax, ay, bx, by, k, f] of [[x0, y0, x1, y1, w * 0.5 + 1.4, INK], [x0, y0, x1, y1, w * 0.5, STEEL], [x0, y0, xm, ym, w + 1.5, INK], [x0, y0, xm, ym, w, BRASS], [x0, y0, xm, ym, w * 0.26, BRASSL]] as const) { c.strokeStyle = f; c.lineWidth = k; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); }
}
function claw(c: C, x: number, y: number, a: number, open: number, s: number) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, 1); c.lineCap = "round"; c.lineJoin = "round";
  for (let pass = 0; pass < 2; pass++) { c.strokeStyle = pass ? STEEL : INK; c.lineWidth = pass ? 1.9 : 3.3; for (let i = 0; i < 3; i++) { const q = lerp(-0.1, -0.7 + i * 0.7, open), up = lerp(-1, 1, open); c.beginPath(); c.moveTo((i - 1) * 1.9, -1 * up); c.lineTo((i - 1) * 1.9 + Math.sin(q) * 3.4, -4.2 * up); c.lineTo((i - 1) * 1.9 + Math.sin(q) * 5.4 + (1 - open) * (1 - i), -7.6 * up + (1 - open) * -2); c.stroke(); } c.beginPath(); c.moveTo(-2.4, 0.4); c.lineTo(-5 * open - 2, -1.8 * open + 2 * (1 - open)); c.stroke(); }
  c.fillStyle = INK; c.fillRect(-3.9, -2.7, 7.8, 5); c.fillStyle = STONE; c.fillRect(-3.2, -2, 6.4, 3.6); c.fillStyle = TEAL; c.globalAlpha = 0.35 + 0.6 * open; c.fillRect(-1.2, -1.1, 2.4, 1.6); c.globalAlpha = 1; c.restore();
}
/** The hand laid flat, a lamp in the palm of it. */
function tray(c: C, s: number, on: number) {
  c.save(); c.scale(s, 1); c.lineCap = "round"; for (const [w, f] of [[3.6, INK], [2.2, STEEL]] as const) { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.moveTo(-1, 0.6); c.lineTo(3, 1.2); c.lineTo(6.4, -0.6); c.moveTo(-0.6, 0.2); c.lineTo(0.8, -2.2); c.stroke(); } c.fillStyle = INK; c.fillRect(-4.6, -1.8, 5, 4.6); c.fillStyle = STONE; c.fillRect(-3.9, -1.1, 3.6, 3.2); c.fillStyle = TEAL; c.globalAlpha = 0.4 + 0.6 * on; c.fillRect(0.6, -0.4, 2.6, 0.9); c.globalAlpha = 1; c.restore();
}
/** What it has to give: the noblest thing in its memory, line by line in light. It is a hat. And then the salute: the light goes straight up, and is gone. */
function hat(c: C, x: number, y: number, k: number, t: number, up: number) {
  c.save(); c.translate(x, y); c.globalCompositeOperation = "lighter"; c.lineJoin = "round";
  if (k > 0.01) {
    const a = k * (0.85 + 0.15 * Math.sin(t * 27)), by = -8, w = 6.2, hh = 10.5, turn = Math.sin(t * 0.8) * 0.5; const g = c.createLinearGradient(0, 0, 0, by - hh); g.addColorStop(0, `rgba(106,247,226,${(0.4 * a).toFixed(3)})`); g.addColorStop(1, "rgba(106,247,226,.02)"); c.fillStyle = g; c.beginPath(); c.moveTo(-1.6, -0.6); c.lineTo(1.6, -0.6); c.lineTo(w * 1.7, by - hh); c.lineTo(-w * 1.7, by - hh); c.fill();
    c.save(); c.beginPath(); c.rect(-14, by + 3 - ease(k) * (hh + 6), 28, 40); c.clip(); c.globalAlpha = a; c.strokeStyle = "#a8fff0"; c.fillStyle = "rgba(106,247,226,.2)"; c.lineWidth = 0.9; c.beginPath(); c.ellipse(0, by, w * 1.65, 2, 0, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-w * 0.86, by - 0.4); c.lineTo(-w, by - hh); c.lineTo(w, by - hh); c.lineTo(w * 0.86, by - 0.4); c.fill(); c.stroke(); c.beginPath(); c.ellipse(0, by - hh, w, 1.4, 0, 0, TAU); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.moveTo(-w * 0.88, by - 2.4); c.quadraticCurveTo(0, by - 0.8, w * 0.88, by - 2.4); c.stroke(); c.lineWidth = 0.4; c.beginPath(); for (let i = -1; i <= 2; i++) { const q = Math.sin(turn + i * 0.8) * w * 0.94; c.moveTo(q * 0.88, by - 2); c.lineTo(q, by - hh); } c.stroke(); c.restore();
  }
  if (up > 0.01) { const q = Math.sin(Math.PI * up), h = 62 * ease(up * 1.6), g = c.createLinearGradient(0, 0, 0, -h - 1); g.addColorStop(0, `rgba(190,255,246,${(0.75 * q).toFixed(3)})`); g.addColorStop(1, "rgba(106,247,226,0)"); c.fillStyle = g; c.fillRect(-1.1, -h, 2.2, h); c.globalAlpha = 0.35; c.fillRect(-3.4, -h, 6.8, h); }
  c.restore();
}
/** Light through a slit, with what it throws round itself. */
function slit(c: C, x0: number, y0: number, x1: number, y1: number, on: number, w = 1.6) { c.lineCap = "round"; c.strokeStyle = INK; c.lineWidth = w + 1.5; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); if (on < 0.05) return; c.strokeStyle = "rgba(106,247,226,.28)"; c.lineWidth = w + 2.6 * on; c.stroke(); c.strokeStyle = TEAL; c.lineWidth = w * on; c.stroke(); c.strokeStyle = "#f2fffc"; c.lineWidth = w * 0.4 * on; c.stroke(); }

/** scan: 0..1, a fan of light from his eyes to the floor, its foot `at` from his own. */
export function mecha(c: C, g: God, scan = 0, at = 0) {
  const s = g.dir, tn = ease(g.turn), side = 1 - tn, m = g.mv, t = g.t;   const fxOf = (off: number) => { const y = stomp(g.ph, off); let u = (g.ph / TAU + off) % 1; if (u < 0) u += 1; return [u < 0.56 ? 1 - (2 * u) / 0.56 : -1 + 2 * ease(((u - 0.56) / 0.44) * 1.12), y]; };
  const [lx, sl] = fxOf(0), [rx, sr] = fxOf(0.5);
  const dip = m * 2 * Math.pow(Math.abs(Math.cos(g.ph)), 4) + g.duck * (6 + 6 * tn) + g.hang * 0.8 + ease(g.kneel) * 12 + g.bow * (1 - g.kneel) * 1.4, lean = s * (g.duck * 0.42 + m * 0.05 + g.bow * lerp(0.84, 0.56, g.kneel)) * side, hum = Math.sin(t * 23) * 0.09, hipY = -28 + dip, beat = 0.6 + 0.4 * Math.sin(t * 3.1);
  c.fillStyle = "rgba(0,0,0,.5)"; c.beginPath(); c.ellipse(0, 0.6, 17, 2, 0, 0, TAU); c.fill();
  // ---- legs: a plate for the thigh, a ram for the shin, a slab for a foot
  for (let n = 0; n < 2; n++) {
    const off = n ? 1 : -1, fx = n ? lx : rx, fy = (n ? sl : sr) * m, hx = off * lerp(2.6 * s, 5, tn), kn = ease(g.kneel), x = lerp(lerp(s * (fx * 9 * m + off * 2.8), off * 7.4, tn), s * (n ? -15 : 11.6), kn), y = lerp(-fy * 8.4 - 4, n ? -10 : -4, kn), kx1 = (hx + x) / 2 + s * side * (3 + fy * 7 + g.duck * 3) + off * tn * (1.4 + g.duck * 3.6), ky1 = (hipY + y) / 2 - fy * 2.4 + 0.6, kx = lerp(kx1, s * (n ? -1.4 : 11.6), kn), ky = lerp(ky1, n ? -4 : -16.6, kn), f = n ? STONE : STONED;
    ram(c, kx, ky, x, y, 4); if (n || tn > 0.5) ram(c, kx - s * side * 2.2 - off * tn * 2, ky + 1, x - s * side * 2.6 - off * tn * 2.2, y, 1.7); plate(c, hx, hipY, kx, ky, 8.6, 6.8, f); gear(c, kx, ky, 3.1, g.ph * 1.5 * off + fx);
    c.save(); c.translate(x, y + 4); c.scale(lerp(s, off * 0.7, tn), 1); c.rotate(-fy * 0.22 + (n ? kn * 0.8 : 0)); c.beginPath(); c.moveTo(-5.4, 0.8); c.lineTo(-4.8, -3); c.lineTo(-1.6, -5.2); c.lineTo(2.6, -4.8); c.lineTo(8.6, -1.8); c.lineTo(9.2, 0.8); c.closePath(); c.lineJoin = "round"; c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); c.fillStyle = f; c.fill(); c.fillStyle = BRASS; c.fillRect(-5, -0.4, 13.8, 1.1); c.fillStyle = STONEL; c.beginPath(); c.moveTo(2.6, -4.4); c.lineTo(8, -1.8); c.lineTo(6.6, -1.8); c.lineTo(1.4, -4.2); c.fill(); for (let i = 0; i < 3; i++) { c.fillStyle = INK; c.fillRect(3.4 + i * 1.8, -1.6 + i * 0.1, 0.6, 1.4); } c.restore();
  }
  // ---- what his eyes throw on the floor, before him
  if (scan > 0.01) { const y0 = -57 + dip, w = 9; c.save(); c.globalCompositeOperation = "lighter"; const gr = c.createLinearGradient(0, y0, at, 2); gr.addColorStop(0, `rgba(106,247,226,${0.42 * scan})`); gr.addColorStop(1, `rgba(106,247,226,${0.12 * scan})`); c.fillStyle = gr; c.beginPath(); c.moveTo(lerp(s * 6, 0, g.face), y0); c.lineTo(at - w, 2.4); c.lineTo(at + w, 2.4); c.fill(); c.fillStyle = `rgba(200,255,246,${0.8 * scan})`; c.fillRect(at - w, 1.4 + Math.sin(t * 31) * 0.5, w * 2, 0.8); c.restore(); }
  c.save(); c.translate(0, hipY); c.rotate(lean + Math.sin(g.ph) * m * 0.03); c.translate(0, 28 + hum); const sx = lerp(0.84, 1, tn), sh = 13 * sx, shY = -49.4 - g.up * 1.4 + g.hang * 1.6;
  // ---- the arms, wheels at shoulder and elbow
  /** A great block with a wheel let into it. */
  const shoulder = (off: number, f: string) => {
      c.save(); c.translate(off * sh * 0.98, shY - 0.6); c.scale(off, 1); c.beginPath(); c.moveTo(-4.8, 3.6); c.lineTo(-4.4, -3.8); c.lineTo(1, -5.4); c.lineTo(5.4, -2); c.lineTo(5.2, 3.4); c.closePath(); c.lineWidth = 1.5; c.strokeStyle = INK; c.lineJoin = "round"; c.stroke(); c.fillStyle = f; c.fill(); c.fillStyle = BRASS; c.fillRect(-4.4, 2, 9.4, 1.2); c.fillStyle = STONEL; c.beginPath(); c.moveTo(-3.8, -3.2); c.lineTo(1, -4.7); c.lineTo(4.4, -2); c.lineTo(3, -2.2); c.lineTo(0.8, -3.6); c.lineTo(-3.8, -2.2); c.fill(); c.restore(); gear(c, off * sh, shY - 0.4, 2.3, g.up * 4 + g.offer * 3 + Math.sin(g.ph + (off > 0 ? 0 : Math.PI)) * m * s * 1.6 + t * 0.2 * off);
  };
  const arm = (n: number, far: boolean) => {
    const off = n ? 1 : -1, sw = Math.sin(g.ph + (n ? 0 : Math.PI)) * m * s, up = g.up, j = Math.sin(t * 34 + n * 2) * g.shake * 0.8, ex = lerp(off * (sh + 2.2 + tn * 1.4) - sw * 4 * side, off * (sh + 9.4), up), ey = lerp(-36.6 + g.hang, -43.6 + j * 0.3, up), hx = lerp(ex + s * side * (2.6 + Math.max(0, -sw) * 5) + off * tn * 1.6, off * (sh + 14.6), up), hy = lerp(-26.4 - Math.max(0, -sw) * 5 * side + g.hang * 1.6, -58.6 + j, up), f = far ? STONED : STONE;
    if (g.offer > 0.001 || g.heart > 0.001) { // the tribute: his hands go where they are sent, whatever his back is doing
      const near = !far, o = g.offer, q = near ? g.heart * (1 - o) : 0, a = lean, ca = Math.cos(a), sa = Math.sin(a), [wx, wy] = offered(g, near ? 1 : 0, hipY), dy = wy - hipY, x0 = lerp(off * sh, s * (near ? 5 : 2), o), tx = lerp(lerp(hx, s * 1.4, q), wx * ca + dy * sa, o), ty = lerp(lerp(hy, -45.4, q), -28 - wx * sa + dy * ca, o), [jx, jy] = joint(x0, shY, tx, ty, 11.6, 12, o > 0 ? s : -s), w = Math.max(q, o), kx = lerp(ex, jx, w), ky = lerp(ey, jy, w);
      ram(c, kx, ky, tx, ty, 4.2); plate(c, x0, shY, kx, ky, 6.8, 5.6, f); gear(c, kx, ky, 2.7, o * 5 + q * 3); if (o > 0.4) { c.save(); c.translate(tx, ty); c.rotate(-a); tray(c, s, g.gift); c.restore(); } else claw(c, tx, ty - 3 * w, 0, 0, off); if (near && o < 0.5) shoulder(off, f); return; }
    ram(c, ex, ey, hx, hy, 4.2); plate(c, off * sh, shY, ex, ey, 6.8, 5.6, f); gear(c, ex, ey, 2.7, up * 5 * off + sw * 2); claw(c, hx, hy, lerp(0, off * 0.5, up), up > 0.4 ? 1 : 0, off > 0 ? 1 : -1);
    if (!far) shoulder(off, f);
  };
  const farArm = tn > 0.5 ? -1 : s > 0 ? 0 : 1; if (farArm >= 0) arm(farArm, true);
  // ---- the middle of him: three rings on a ram; and a kilt of hinged plates
  c.save(); c.scale(sx, 1); ram(c, 0, -30, 0, -41, 6); for (let i = 0; i < 3; i++) { const y = -39 + i * 3.1 + Math.sin(t * 1.7 - i) * 0.2, w = 7.2 - i * 0.5; c.fillStyle = INK; c.fillRect(-w - 0.7, y - 0.7, w * 2 + 1.4, 3.2); c.fillStyle = i % 2 ? STONED : STONE; c.fillRect(-w, y, w * 2, 1.9); c.fillStyle = STONEL; c.fillRect(-w, y, w * 2, 0.5); }
  c.save(); c.translate(0, -29.6); c.rotate(-lean * 0.8 * g.bow); c.translate(0, 29.6); const kl = ease(g.kneel) * side;
  for (let k = 0; k < 2; k++) for (let i = -2; i <= 2; i++) { if ((Math.abs(i) % 2 === 1) !== (k === 0)) continue; const mid = i === 0, a = -i * 0.13 - Math.sin(g.ph * 2 + i) * 0.06 * m; c.save(); c.translate(i * 3.4, -29.6); c.rotate(a - s * kl * (0.5 + i * s * 0.34)); c.scale(1, lerp(1, 0.86, kl)); c.beginPath(); c.moveTo(-2.4, 0); c.lineTo(2.4, 0); c.lineTo(3.2, mid ? 15 : 13.4); c.lineTo(0, mid ? 17.4 : 14.4); c.lineTo(-3.2, mid ? 15 : 13.4); c.closePath(); c.lineWidth = 1.4; c.strokeStyle = INK; c.lineJoin = "round"; c.stroke(); c.fillStyle = mid ? BRASS : k ? STONE : STONED; c.fill(); if (mid) { c.fillStyle = INK; c.fillRect(-0.9, 2.6, 1.8, 10); c.fillStyle = TEAL; c.globalAlpha = 0.5 + 0.5 * beat; c.fillRect(-0.45, 3, 0.9, 9.2); c.globalAlpha = 1; } else { c.fillStyle = BRASS; c.fillRect(-2.9, 11, 5.8, 1.2); c.fillStyle = STONEL; c.fillRect(-2.1, 0.8, 0.7, 9.4); } c.restore(); }
  c.restore(); c.fillStyle = INK; c.fillRect(-9, -31.8, 18, 4); c.fillStyle = BRASS; c.fillRect(-8.3, -31.1, 16.6, 2.6); c.fillStyle = BRASSL; c.fillRect(-8.3, -31.1, 16.6, 0.6); for (let i = -3; i <= 3; i++) { c.fillStyle = BRASSD; c.beginPath(); c.arc(i * 2.4, -29.6, 0.55, 0, TAU); c.fill(); }
  // ---- the chest, with a crystal for a heart; behind, two vents
  put(c, CHESTP, STONE); c.fillStyle = STONEL; c.fill(CHESTL); c.strokeStyle = INK; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-11.6, -43.4); c.lineTo(-4.4, -44.6); c.moveTo(11.6, -43.4); c.lineTo(4.4, -44.6); c.moveTo(0, -41.6); c.lineTo(0, -39.6); c.stroke();
  if (g.back && tn > 0.5) for (const x of [-5, 5]) { c.fillStyle = INK; c.beginPath(); c.arc(x, -47.4, 3.4, 0, TAU); c.fill(); gear(c, x, -47.4, 2.5, t * (x > 0 ? 2 : -2), BRASS); }
  else { for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) { if (!i) continue; const a = Math.PI / 2 - i * 0.44, q = 7.6 + r * 2.7, x = Math.cos(a) * q, y = -53 + Math.sin(a) * q * 0.92; c.save(); c.translate(x, y); c.rotate(a - Math.PI / 2); c.fillStyle = INK; c.fillRect(-2, -1.4, 4, 2.8); c.fillStyle = r ? "#2d7f8c" : BRASS; c.fillRect(-1.5, -0.9, 3, 1.8); c.restore(); }
    put(c, HEART, "#27b8a8", 1.7); c.fillStyle = "#c9fff4"; c.fill(HEARTL); c.save(); c.globalCompositeOperation = "lighter"; const hg = c.createRadialGradient(0, -46.8, 0, 0, -46.8, 11); hg.addColorStop(0, `rgba(106,247,226,${(0.3 + 0.3 * beat + g.up * 0.3).toFixed(3)})`); hg.addColorStop(1, "rgba(60,220,210,0)"); c.fillStyle = hg; c.fillRect(-11, -58, 22, 22); c.restore(); }
  c.restore();
  // ---- the head on its ram; the ears turn by themselves, a notch at a time
  c.save(); c.translate(s * side * 2, -58.6 + g.hang * 1.6 + g.nod * 1.4 + g.duck * (1.6 + 5 * tn)); ram(c, 0, 5.4, 0, 0, 4.6); c.rotate(g.tilt * 0.3 - lean * 0.4 + s * side * g.bow * 0.56);
  const notch = (q: number) => Math.round(Math.sin(t * 0.9 + q) * Math.sin(t * 0.37 + q * 2) * 3) * 0.13, ear = (x: number, y: number, a: number, k: number, far: boolean) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, 1); put(c, EAR, far ? STONED : STONE); c.fillStyle = "#0d2a30"; c.fill(EARIN); c.strokeStyle = TEAL; c.globalAlpha = 0.45 + 0.45 * beat; c.lineWidth = 0.6; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(-1.5, -2 - i * 2.5); c.lineTo(0.9 - i * 0.2, -2.6 - i * 2.5); } c.stroke(); c.globalAlpha = 1; c.restore(); gear(c, x, y, 1.9, a * 3, BRASS); };
  if (g.face > 0.5) {
    c.scale(lerp(0.62, 1, (g.face - 0.5) * 2), 1); for (const e of [-1, 1]) ear(e * 4.6, -6.4, e * (0.14 + g.ears * 1.05 + notch(e)), e, false);
    put(c, FHEAD, g.back ? STONED : STONE); if (g.back) { c.fillStyle = BRASS; c.fillRect(-5, -2, 10, 1); c.fillRect(-4.2, 2, 8.4, 1); c.fillStyle = INK; for (let i = 0; i < 3; i++) c.fillRect(-2.6, -5.8 + i * 1.1, 5.2, 0.5); }
    else { put(c, FNOSE, STONED, 0.9); c.fillStyle = BRASS; c.beginPath(); c.moveTo(-1, -7.4); c.lineTo(1, -7.4); c.lineTo(0.6, 2); c.lineTo(-0.6, 2); c.fill(); if (g.jaw > 0.05) { c.fillStyle = INK; c.fillRect(-2.6, 7.4, 5.2, 0.8 + g.jaw * 3); c.fillStyle = TEAL; c.globalAlpha = 0.7; c.fillRect(-1.6, 8, 3.2, g.jaw * 1.4); c.globalAlpha = 1; c.fillStyle = STEEL; c.fillRect(-2.6, 8.4 + g.jaw * 2.6, 5.2, 1.5); }
      const o = g.blink > 0.5 ? 0 : 1; for (const e of [-1, 1]) { slit(c, e * 5, -2.6 - g.brow * 1.2, e * 2.2, -1.2, o, 1.4 + g.brow * 0.8); c.save(); c.scale(-e, 1); c.translate(0, -g.brow * 1.5); put(c, FBROW, STONEL, 0.9); c.restore(); } c.fillStyle = INK; c.fillRect(-1.6, 5.4, 3.2, 1.4); }
  } else {
    c.scale(g.look * lerp(1, 0.72, g.face * 2), 1); c.rotate(g.nod * 0.3); ear(-3.4, -5, -0.16 - g.ears * 0.9 + notch(2), 1, true); if (g.jaw > 0.02) { c.save(); c.translate(3, 3.6); c.rotate(g.jaw * 0.32); c.translate(-3, -3.6); put(c, JAW, STEEL, 1.2); c.restore(); } else put(c, JAW, STEEL, 1.2);
    put(c, HEAD, STONE); c.fillStyle = STONED; c.fill(CHEEK); c.strokeStyle = STONEL; c.lineWidth = 0.8; c.beginPath(); c.moveTo(4.6, -4.8); c.lineTo(15, -2); c.stroke(); c.fillStyle = BRASS; c.beginPath(); c.moveTo(11.6, -3.4); c.lineTo(13, -3); c.lineTo(13, 1.4); c.lineTo(11.6, 1.6); c.fill(); c.fillStyle = INK; c.fillRect(14.6, -1.6, 1.6, 1.4); slit(c, 0.4, -2.2, 6.6, -1.7, g.blink > 0.5 ? 0 : 1 - 0.62 * g.bow, 1.6 + g.brow * 0.7); c.save(); c.translate(0, -g.brow); put(c, BROW, STONEL, 0.9); c.restore(); gear(c, -4.2, 1, 2, g.nod * 4 + g.jaw * 2); ear(0.4, -6, 0.1 - g.ears * 0.6 + notch(0), 1, false);
  }
  c.restore(); if (tn > 0.5) { arm(0, false); arm(1, false); } else arm(s > 0 ? 1 : 0, false); c.restore();
  if (g.gift > 0.01 || g.salute > 0.01) { const [x, y] = offered(g, 0, hipY); hat(c, x + s * 1.6, y, g.gift, t, g.salute); }
}
