// Small wordless scenes, painted as a tomb painter would have done it: flat colour, one brown line, everyone
// in profile on a ground line. What each sign does. Used on walls, on the backs of tablets and in the notebook.
import { Sign } from "../core/words";
import { drawSign, kit } from "./pieces";
import { hash } from "./sprites";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
// the six earths of an Egyptian paint box
const RED = "#ad3b24", OCHRE = "#dca03c", BLUE = "#2f7396", SKY = "#7fb4bf", GREEN = "#3f8a68", BLACK = "#2a1a12", WHITE = "#f7ecd0", BROWN = "#8a5a30", SKIN = "#a85c34", GREY = "#8c7f6e", LINE = "#4d2413";

/** Everything below is drawn standing on y = 0, about one unit tall, with x running right. */
interface Pen { c: C; lw: number; t: number }
const fill = (p: Pen, d: string, f: string, lw = 1) => { const q = kit.D(d); p.c.fillStyle = f; p.c.fill(q); if (lw) { p.c.strokeStyle = LINE; p.c.lineWidth = p.lw * lw; p.c.stroke(q); } };
const ink = (p: Pen, d: string, f = LINE, lw = 1) => { p.c.strokeStyle = f; p.c.lineWidth = p.lw * lw; p.c.stroke(kit.D(d)); };
const at = (p: Pen, x: number, y: number, f: () => void, sx = 1, sy = sx, r = 0) => { p.c.save(); p.c.translate(x, y); if (r) p.c.rotate(r); p.c.scale(sx, sy); f(); p.c.restore(); };

interface Pose { stride?: number; reach?: number; halt?: number; asleep?: number }
/** The Colonel, as an Egyptian would have had him. */
function man(p: Pen, x: number, y: number, o: Pose = {}, s = 1, tilt = 0) {
  const { c } = p, k = Math.sin((o.stride ?? 0) * TAU) * 0.09 + 0.075, grey = (o.asleep ?? 0) > 0.5, coat = grey ? GREY : RED, skin = grey ? "#b5a890" : SKIN;
  at(p, x, y, () => {
    c.lineCap = c.lineJoin = "round";
    // legs in white breeches, both feet in profile
    for (const d of [-1, 1]) { const fx = d * k; c.strokeStyle = LINE; c.lineWidth = 0.075 + p.lw * 2; c.beginPath(); c.moveTo(d * 0.03, -0.32); c.lineTo(fx, -0.04); c.stroke(); c.strokeStyle = WHITE; c.lineWidth = 0.075; c.stroke(); c.fillStyle = BLACK; c.beginPath(); c.moveTo(fx - 0.05, 0); c.lineTo(fx - 0.045, -0.1); c.lineTo(fx + 0.045, -0.1); c.lineTo(fx + 0.06, -0.04); c.lineTo(fx + 0.13, 0); c.fill(); }
    // the far arm
    const r = o.reach ?? 0, h = o.halt ?? 0;
    const arm = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = LINE; c.lineWidth = 0.06 + p.lw * 2; c.stroke(); c.strokeStyle = coat; c.lineWidth = 0.06; c.stroke(); kit.dot(c, x2, y2, 0.036, skin); };
    if (r > 0 || h > 0) arm(0.1, -0.56, 0.2, -0.5 + h * 0.03, 0.31, -0.5 - h * 0.16);
    // coat: square shoulders, a waist, long tails
    fill(p, "M-.15 -.62L.15 -.62L.085 -.4L.17 -.2L.05 -.22L0 -.34L-.05 -.18L-.2 -.16L-.085 -.4Z", coat);
    ink(p, "M0 -.6L0 -.36", OCHRE, 1.1);
    fill(p, "M-.1 -.635L.1 -.635L.05 -.56L-.05 -.56Z", grey ? "#a29a8a" : GREEN, 0.8);
    // head in profile, the eye seen from the front
    fill(p, "M-.07 -.64L-.085 -.8L.075 -.8L.08 -.745L.12 -.715L.085 -.695L.08 -.655L.03 -.625L.02 -.62Z", skin);
    c.fillStyle = grey ? "#6e6353" : "#5e2f18"; c.fill(kit.D("M-.085 -.8L-.02 -.8L-.01 -.7L.02 -.655L-.035 -.63L-.095 -.64Z")); c.fill(kit.D("M.05 -.7L.13 -.69L.09 -.665L.045 -.675Z"));
    if (grey) ink(p, "M.02 -.755L.065 -.75", BLACK, 1); else { fill(p, "M.012 -.757Q.04 -.79 .072 -.757Q.04 -.738 .012 -.757Z", WHITE, 0.6); kit.dot(c, 0.044, -0.76, 0.012, BLACK); }
    fill(p, "M-.15 -.8L.15 -.8L.15 -.835L.09 -.835L.1 -1.02L-.1 -1.02L-.09 -.835L-.15 -.835Z", BLACK, 0.6); c.fillStyle = grey ? GREY : OCHRE; c.fillRect(-0.09, -0.868, 0.18, 0.034);
    // the near arm, pushing, or holding up the torch
    if (r > 0) arm(-0.1, -0.57, 0.08, -0.46, 0.31, -0.42);
    else { arm(-0.12, -0.57, -0.21, -0.45, -0.24, -0.56); ink(p, "M-.24 -.49L-.25 -.68", BROWN, 2.4); if (!grey) flame(p, -0.25, -0.68, 0.13); }
  }, s, 1, tilt);
}
function flame(p: Pen, x: number, y: number, h: number) { const f = 1 + 0.12 * Math.sin(p.t * 11 + x * 9); at(p, x, y, () => { fill(p, "M-.32 0Q-.5 -.42 -.06 -1Q.02 -.7 .2 -.68Q.52 -.3 .3 0Z", RED, 0); fill(p, "M-.18 0Q-.26 -.28 0 -.6Q.26 -.28 .16 0Z", OCHRE, 0); }, h, h * f); }
const rock = (p: Pen, x: number, y: number, s = 1, col = GREY) => at(p, x, y, () => { fill(p, "M-.32 0L-.36 -.24L-.2 -.47L.08 -.52L.3 -.36L.35 -.12L.27 0Z", col); ink(p, "M-.2 -.47L-.08 -.26L.3 -.36M-.08 -.26L-.12 0", "rgba(77,36,19,.55)", 0.8); if (col === GREY) { p.c.fillStyle = "rgba(247,236,208,.35)"; p.c.fill(kit.D("M-.2 -.47L-.08 -.26L.3 -.36L.08 -.52Z")); } }, s);
/** Water, the way they always wrote it: a blue band of zigzags. */
function pool(p: Pen, x0: number, x1: number, y = 0, h = 0.3, col = BLUE) {
  const { c } = p; c.fillStyle = col; c.fillRect(x0, y - h, x1 - x0, h); c.strokeStyle = WHITE; c.lineWidth = p.lw * 1.1; c.lineJoin = "miter"; c.beginPath();
  const n = Math.round((x1 - x0) / 0.09), rows = Math.max(1, Math.round(h / 0.1));
  for (let r = 0; r < rows; r++) for (let i = 0; i <= n; i++) c[i ? "lineTo" : "moveTo"](x0 + ((x1 - x0) * i) / n, y - h + ((r + 0.5) * h) / rows + ((i + r + Math.floor(p.t * 1.5)) % 2 ? 0.02 : -0.02));
  c.stroke(); c.lineJoin = "round"; c.strokeStyle = LINE; c.lineWidth = p.lw; c.strokeRect(x0, y - h, x1 - x0, h);
}
const scarab = (p: Pen, x: number, y: number, tall: number) => at(p, x, y - tall * 0.3, () => {
  const { c } = p; c.strokeStyle = BLACK; c.lineWidth = p.lw * 1.8; c.beginPath(); for (const i of [-0.18, 0, 0.18]) { c.moveTo(i, -0.08); c.lineTo(i * 1.5 - 0.03, 0.02 + tall * 0.13); c.lineTo(i * 1.6, tall * 0.3); } c.stroke();
  fill(p, "M-.3 -.05Q-.28 -.32 0 -.33Q.18 -.33 .2 -.05Z", GREEN); fill(p, "M.2 -.05Q.16 -.25 .28 -.24Q.4 -.2 .38 -.05Z", BLUE); ink(p, "M-.27 -.14Q0 -.22 .19 -.12M-.05 -.32Q-.14 -.2 -.12 -.05", LINE, 0.8); kit.dot(c, 0.32, -0.15, 0.018, WHITE);
});
/** A ray: a line of red strokes, as the sun's are in the Amarna tombs. */
const ray = (p: Pen, x0: number, x1: number, y: number, a = 1) => { const { c } = p, ga = c.globalAlpha; c.globalAlpha = ga * a; c.strokeStyle = OCHRE; c.lineWidth = 0.075; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); c.strokeStyle = RED; c.lineWidth = 0.028; c.stroke(); c.globalAlpha = ga; };
const sun = (p: Pen, x: number, y: number, r = 0.13) => { kit.dot(p.c, x, y, r, RED); p.c.strokeStyle = LINE; p.c.lineWidth = p.lw; p.c.beginPath(); p.c.arc(x, y, r, 0, TAU); p.c.stroke(); p.c.strokeStyle = OCHRE; p.c.beginPath(); p.c.arc(x, y, r * 0.72, 0, TAU); p.c.stroke(); };
const coal = (p: Pen, x: number) => at(p, x, 0, () => { for (const [a, h] of [[-0.18, 0.2], [0.02, 0.3], [0.2, 0.19]]) flame(p, a, -0.24, h); fill(p, "M-.34 0L-.3 -.2L-.14 -.33L.04 -.3L.18 -.34L.32 -.18L.34 0Z", BLACK); ink(p, "M-.2 -.05L-.12 -.18L0 -.12L.1 -.22L.2 -.08", RED, 1.6); });
const ice = (p: Pen, x: number, s: number) => at(p, x, 0, () => { fill(p, "M-.3 0V-.5L-.2 -.6H.34V-.1L.24 0Z", "#cfe6e4"); ink(p, "M-.3 -.5H.24V0M.24 -.5L.34 -.6", LINE, 0.8); ink(p, "M-.18 -.12L.02 -.36M-.02 -.1L.1 -.24", SKY, 1.4); }, 0.4 + 0.6 * s, s);
/** A crystal lies on a small stand, its hot point to the right. */
const crystal = (p: Pen, x: number, lit: number) => at(p, x, 0, () => { const { c } = p; fill(p, "M-.2 0L-.12 -.16H.12L.2 0Z", BROWN); if (lit > 0.02) { const ga = c.globalAlpha; c.globalAlpha = ga * lit; ray(p, 0.3, 0.62, -0.32); c.globalAlpha = ga; } fill(p, "M-.26 -.47H.08L.36 -.32L.08 -.17H-.26Z", lit > 0.5 ? RED : "#c98d78"); ink(p, "M-.26 -.32H.36", lit > 0.5 ? "#f1a27c" : "#e8c6ae", 1); fill(p, "M-.34 -.5H-.24V-.14H-.34Z", OCHRE); });
/** A seated king; when he walks, he is on his feet. */
const king = (p: Pen, x: number, up: number, stride: number) => at(p, x, 0, () => {
  const { c } = p, k = Math.sin(stride * TAU) * 0.08 + 0.08;
  if (up > 0.5) { c.lineCap = "butt"; for (const d of [-1, 1]) { c.strokeStyle = LINE; c.lineWidth = 0.1 + p.lw * 2; c.beginPath(); c.moveTo(d * 0.03, -0.36); c.lineTo(d * k, 0); c.stroke(); c.strokeStyle = GREY; c.lineWidth = 0.1; c.stroke(); fill(p, d < 0 ? `M${(-k - 0.05).toFixed(2)} 0h.17l-.06 -.05h-.11Z` : `M${(k - 0.05).toFixed(2)} 0h.17l-.06 -.05h-.11Z`, GREY, 0.8); } fill(p, "M-.12 -.44H.1L.17 -.24H-.13Z", WHITE); }
  else { fill(p, "M-.26 0V-.3H.02V0Z", BROWN); fill(p, "M-.14 -.44H.1L.2 -.36V0H.28V-.05H.3V0H.1V-.26H-.16Z", GREY); }
  fill(p, "M-.17 -.68H.15L.09 -.42H-.12Z", GREY); fill(p, "M.05 -.64L.2 -.5L.28 -.42L.24 -.38L.14 -.44L.02 -.54Z", GREY, 0.8);
  fill(p, "M-.17 -.64L-.12 -.94Q0 -1.03 .09 -.92L.1 -.86L.06 -.66Z", OCHRE); ink(p, "M-.15 -.72H.04M-.14 -.8H.04M-.12 -.88H.04", BLUE, 1.6); fill(p, "M.03 -.9H.1L.14 -.8L.1 -.7H.04Z", GREY, 0.8); kit.dot(c, 0.08, -0.82, 0.014, BLACK); ink(p, "M.08 -.7L.09 -.61", BLACK, 1.8);
});

/** A coil sends its light through a mirror, and the mirror goes round a notch at a time: five notches, then back. */
function turning(p: Pen, w: number, x: number, u: number, sg: Sign) {
  const { c } = p, q = kit.clamp((u - 0.1) / 0.78) * 5, n = Math.floor(q), k = n + kit.ease(0, 0.35, q - n), kick = Math.max(0, 1 - (q - n) * 2.5) * (q > 0 && q < 5 ? 1 : 0);
  ray(p, -0.78, 1.3, -0.44, 0.75 + 0.25 * kick);
  at(p, -0.92, -0.44, () => { fill(p, "M-.3 -.32Q-.3 -.38 -.24 -.38H.24Q.3 -.38 .3 -.32V.32Q.3 .38 .24 .38H-.24Q-.3 .38 -.3 .32Z", WHITE); drawSign(c, sg, 0, 0, 0.46, RED); });
  // the mirror stands on a dial, so that the notches can be counted
  at(p, x, -0.44, () => {
    kit.dot(c, 0, 0, 0.4, "#ecd9a6"); c.strokeStyle = LINE; c.lineWidth = p.lw; c.beginPath(); c.arc(0, 0, 0.4, 0, TAU); c.stroke(); c.lineWidth = p.lw * 1.3; c.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.moveTo(Math.cos(a) * 0.35, Math.sin(a) * 0.35); c.lineTo(Math.cos(a) * 0.4, Math.sin(a) * 0.4); } c.stroke();
    at(p, 0, 0, () => { fill(p, "M-.33 -.05H.33V.05H-.33Z", SKY); ink(p, "M-.28 -.02H.28", WHITE, 1); fill(p, "M-.38 -.07H-.28V.07H-.38Z", OCHRE); fill(p, "M.28 -.07H.38V.07H.28Z", OCHRE); }, 1, 1, -Math.PI / 3 + w * k * (Math.PI / 6));
    // which way: an arc with a barb, outside the dial
    c.strokeStyle = RED; c.lineWidth = 0.035; c.beginPath(); c.arc(0, 0, 0.5, w > 0 ? -2.2 : -0.94, w > 0 ? -1.1 : -2.04, w < 0); c.stroke(); const e = w > 0 ? -1.1 : -2.04; at(p, Math.cos(e) * 0.5, Math.sin(e) * 0.5, () => { c.fillStyle = RED; c.fill(kit.D("M.13 0L-.02 -.075L-.02 .075Z")); }, 1, 1, e + (w * Math.PI) / 2);
  });
}

/** Draw sign `s` acting, in a box w wide and h high centred on (x, y). */
export function drawScene(c: C, s: Sign, x: number, y: number, w: number, h: number, t: number) {
  const S = Math.min(w / 2.75, h / 1.16), p: Pen = { c, lw: Math.max(0.9 / S, 0.017), t }, ga = c.globalAlpha;
  // each scene plays once, holds, and fades back to its beginning
  const u = (((t * 0.25) % 1) + 1) % 1, go = kit.ease(0.12, 0.62, u), run = kit.clamp((u - 0.12) / 0.5), seen = kit.ease(0, 0.07, u) * (1 - kit.ease(0.94, 1, u)), steps = run > 0 && run < 1 ? go * 3 : 0;
  c.save(); c.translate(x, y + S * 0.52); c.scale(S, S); c.lineCap = c.lineJoin = "round"; c.globalAlpha = ga * (0.25 + 0.75 * seen);
  const ground = (a = -1.3, b = 1.3) => { c.strokeStyle = LINE; c.lineWidth = p.lw * 1.6; c.beginPath(); c.moveTo(a, 0); c.lineTo(b, 0); c.stroke(); };
  const mark = (mx: number, my: number, dir: number, a = 1) => { c.globalAlpha *= a; at(p, mx, my, () => { c.fillStyle = RED; c.fill(kit.D("M-.13 -.022H.03V-.075L.15 0L.03 .075V.022H-.13Z")); }, 1, 1, dir); c.globalAlpha = a ? c.globalAlpha / a : ga; };
  switch (s) {
    // he is the one who walks
    case "I": { ground(); const q = Math.sin(t * 0.8) * 0.4, d = Math.cos(t * 0.8) < 0 ? -1 : 1; mark(-0.95, -0.42, Math.PI); mark(0.95, -0.42, 0); man(p, q, 0, { stride: Math.abs(q) * 3.2 }, d); break; }
    case "PUSH": ground(); man(p, -0.72 + go * 0.62, 0, { stride: steps, reach: 1 }, 1, 0.12); rock(p, 0.0 + go * 0.62, 0); mark(0.98, -0.82, 0); break;
    // the hand goes up in front of him, and he cannot take another step however he is urged on
    case "STOP": {
      ground(); const a = kit.ease(0.06, 0.4, u), up = kit.ease(0.32, 0.42, u), urge = up > 0.98 && u < 0.92 ? Math.max(0, Math.sin(u * 60)) : 0;
      man(p, -1.0 + a * 0.75 + urge * 0.012, 0, { stride: a > 0 && a < 1 ? a * 2.4 : 0, halt: a });
      const g0 = c.globalAlpha; c.globalAlpha = g0 * (0.25 + 0.75 * urge); mark(0.12, -0.36, 0); c.globalAlpha = g0 * up;
      at(p, 0.78, -0.52, () => { fill(p, "M0 -.38L.33 -.19V.19L0 .38L-.33 .19V-.19Z", RED); ink(p, "M0 -.32L.275 -.16V.16L0 .32L-.275 .16V-.16Z", WHITE, 1.2);
        fill(p, "M-.12 .2V-.12Q-.12 -.15 -.095 -.15Q-.07 -.15 -.07 -.12V-.19Q-.07 -.22 -.04 -.22Q-.01 -.22 -.01 -.19V-.2Q-.01 -.23 .02 -.23Q.05 -.23 .05 -.2V-.16Q.05 -.19 .08 -.19Q.11 -.19 .11 -.16V.02L.17 -.05Q.2 -.07 .215 -.045L.11 .2Z", WHITE); }, 0.6 + 0.4 * up);
      c.globalAlpha = g0; break;
    }
    // the chain across the steps parts, and up he goes; or it swings up and hangs there, and he may stand and look
    case "OPEN": case "CLOSED": {
      const shut = s === "CLOSED";
      ground(-1.3, 0); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? "#e9c979" : OCHRE; c.fillRect(-0.05 + i * 0.27, -0.1 * (i + 1), 1.3 - i * 0.27, 0.1 * (i + 1)); }
      ink(p, "M-.05 0V-.1H.22V-.2H.49V-.3H.76V-.4H1.25V0Z");
      const near = kit.ease(0.04, 0.2, u), off = shut ? 1 - kit.ease(0.08, 0.22, u) : kit.ease(0.34, 0.48, u), climb = shut ? 0 : kit.ease(0.46, 0.86, u), q = -1.0 + near * 0.52 + climb * 1.45, step = Math.min(4, Math.max(0, Math.floor((q + 0.1) / 0.27) + 1));
      for (const k of [-0.35, 0, 0.35]) at(p, 1.02, -0.62, () => { c.globalAlpha *= 0.3 + 0.7 * off; ink(p, "M0 -.12V-.3", OCHRE, 2.4); }, 1, 1, k);
      const post = (px: number, py: number) => { fill(p, `M${px - 0.035} ${py}V${py - 0.36}H${px + 0.035}V${py}Z`, BROWN); kit.dot(c, px, py - 0.38, 0.05, RED); };
      post(0.66, -0.3);
      at(p, q, -0.1 * step, () => man(p, 0, 0, { stride: near > 0 && near < 1 ? near * 2 : climb > 0 && climb < 1 ? climb * 4 : 0, halt: near * (1 - off) }), 0.62);
      post(-0.16, 0);
      // each half swings down to its own post
      for (const [px, py, sg, far] of [[-0.16, -0.34, 1, 0.2], [0.66, -0.64, -1, -0.2]] as const) for (let i = 1; i <= 7; i++) {
        const k = i / 7, x0 = px + sg * 0.41 * k, y0 = py + (far - 0.02) * -0.75 * k + 0.13 * (1 - (1 - k) * (1 - k)), x1 = px + sg * 0.07 * Math.sin(k * 3), y1 = py + k * 0.33;
        const xx = x0 + (x1 - x0) * off, yy = y0 + (y1 - y0) * off;
        c.lineWidth = p.lw * 1.5; c.strokeStyle = LINE; c.fillStyle = OCHRE; c.beginPath(); c.ellipse(xx, yy, i % 2 ? 0.036 : 0.03, i % 2 ? 0.024 : 0.012, off * 1.2 * sg, 0, TAU); c.fill(); c.stroke();
      }
      const pop = Math.sin(kit.clamp((u - 0.33) / 0.1) * Math.PI); if (pop > 0 && !shut) for (const k of [-0.7, 0, 0.7]) at(p, 0.25, -0.5, () => { c.globalAlpha *= pop; ink(p, "M0 -.1V-.22", RED, 2.2); }, 1, 1, k);
      break;
    }
    // low, the ray goes over it; tall, it stands in the way
    case "TALL": { ground(); const k = go; sun(p, -1.12, -0.52); ray(p, -0.98, k > 0.75 ? -0.12 : 1.3, -0.52); if (k > 0.75) { c.fillStyle = "rgba(42,26,18,.32)"; c.fillRect(0.3, -0.64, 1.0, 0.24); }
      at(p, 0.08, 0, () => scarab(p, 0, 0, k), 1, 1 + k * 0.3); break; }
    case "CLEAR": { ground(); sun(p, -1.12, -0.3); const a = 1 - go * 0.78, g0 = c.globalAlpha; ray(p, -0.98, go > 0.5 ? 1.25 : -0.36, -0.3); c.globalAlpha = g0 * a; rock(p, 0, 0, 1.15); c.globalAlpha = g0; ink(p, "M-.37 0L-.41 -.28L-.23 -.54L.09 -.6L.35 -.41L.4 -.14L.31 0", LINE, 1); break; }
    case "FLOAT": { const b = Math.sin(t * 1.8) * 0.02; pool(p, -1.3, 1.3, 0, 0.32); rock(p, -0.75 + go * 1.5, -0.27 + b, 0.95); ink(p, "M-1.3 -.32H1.3", WHITE, 1.2); mark(1.0, -0.82, 0); break; }
    // the river has teeth
    case "DEVOURS": {
      ground(-1.3, -0.35); pool(p, -0.35, 1.3, 0, 0.42); const q = kit.ease(0.1, 0.45, u), e = kit.ease(0.45, 0.6, u);
      c.save(); c.beginPath(); c.rect(-1.4, -2, 3, 1.99); c.clip(); const g0 = c.globalAlpha; c.globalAlpha = g0 * (1 - e * 0.85); rock(p, -0.9 + q * 0.95, -0.04 - Math.sin(q * Math.PI) * 0.3 + e * 0.3, 0.8 - e * 0.2); c.globalAlpha = g0; c.restore();
      const j = (1 - e) * q * 0.42; at(p, 0.6, -0.4, () => { fill(p, "M.6 .02Q.4 -.13 .1 -.13L-.02 -.2L-.1 -.12L-.02 .06L.6 .08Z", GREEN); at(p, -0.02, -0.02, () => { fill(p, "M.06 -.1L-.1 -.1L-.46 -.03L-.46 .02L.02 .04Z", GREEN); ink(p, "M-.4 .02L-.36 .06L-.32 .02L-.27 .07L-.22 .02L-.17 .07L-.12 .03", WHITE, 1.4); }, 1, 1, j); fill(p, "M.02 .02L-.44 .05L-.44 .09L.04 .11Z", GREEN); kit.dot(c, -0.03, -0.14, 0.03, WHITE); kit.dot(c, -0.035, -0.14, 0.015, BLACK); ink(p, "M.14 -.08L.18 -.14L.24 -.08L.3 -.12L.36 -.06L.42 -.09L.48 -.04", LINE, 0.9); }); break;
    }
    case "WALK": ground(); king(p, -0.7 + go * 1.2, kit.ease(0.04, 0.12, u) * (1 - kit.ease(0.64, 0.7, u)), go * 2.5); mark(1.02, -0.86, 0); break;
    case "HOT": ground(); coal(p, -0.52); pool(p, 0.55 - 0.34 * (0.4 + go * 0.6), 0.55 + 0.36 * (0.4 + go * 0.6), 0, 0.04 + go * 0.07, SKY); if (go < 0.97) ice(p, 0.55, 1 - go * 0.85); for (const k of [0, 1, 2]) { const v = (t * 0.6 + k / 3) % 1; c.fillStyle = RED; kit.dot(c, -0.1 + v * 0.3, -0.24 - k * 0.1, 0.016 * (1 - v) + 0.006, RED); } break;
    // it only has to look
    case "DEADLY": {
      ground(); const k = kit.ease(0.3, 0.6, u), g0 = c.globalAlpha; c.globalAlpha = g0 * Math.sin(kit.clamp((u - 0.18) / 0.3) * Math.PI); c.strokeStyle = RED; c.lineWidth = 0.05; for (const d of [-0.14, 0, 0.14]) { c.beginPath(); c.moveTo(-0.32, -0.56); c.lineTo(0.42, -0.5 + d); c.stroke(); } c.globalAlpha = g0;
      man(p, 0.72 - k * 0.3, -k * 0.09, { asleep: k }, -1, k * 1.35);
      at(p, -0.72, -0.56, () => { fill(p, "M-.38 0Q-.1 -.3 .38 -.02Q.02 .2 -.38 0Z", WHITE, 1.4); kit.dot(c, 0.04, -0.03, 0.115, RED); kit.dot(c, 0.06, -0.03, 0.055, BLACK); ink(p, "M-.4 -.17Q-.05 -.42 .4 -.17", BLACK, 3); ink(p, "M-.02 .11V.36M.12 .1Q.16 .36 .34 .32Q.38 .24 .3 .24", BLACK, 2.2); }); break;
    }
    case "GLOW": {
      ground(); const g0 = c.globalAlpha; fill(p, "M-.78 0L-.7 -.24H-.5L-.42 0H-.48L-.55 -.16H-.65L-.72 0Z", OCHRE); fill(p, "M-.88 -.42H-.32Q-.34 -.22 -.6 -.22Q-.86 -.22 -.88 -.42Z", OCHRE); ink(p, "M-.84 -.35H-.36", BLUE, 1.6); flame(p, -0.6, -0.43, 0.36); flame(p, -0.74, -0.43, 0.2); flame(p, -0.46, -0.43, 0.2);
      // rays that end in little hands, as Akhenaten liked them
      c.globalAlpha = g0 * go; for (const [a, l] of [[-0.55, 0.42], [-0.2, 0.55], [0.12, 0.5]]) { const q = [-0.32 + Math.cos(a) * l, -0.5 + Math.sin(a) * l]; c.strokeStyle = OCHRE; c.lineWidth = p.lw * 2; c.beginPath(); c.moveTo(-0.34, -0.5 + a * 0.12); c.lineTo(q[0], q[1]); c.stroke(); kit.dot(c, q[0] + 0.02, q[1], 0.032, SKIN, 0.02, a); } c.globalAlpha = g0;
      crystal(p, 0.62, go); break;
    }
    case "COLD": {
      ground(-1.3, 1.3); pool(p, -1.2, 0.0, 0, 0.36); c.save(); c.beginPath(); c.rect(-1.25 + 0, -0.6, 1.28 * go, 0.7); c.clip(); fill(p, "M-1.2 0V-.36H0V0Z", "#d9ecea"); ink(p, "M-1 -.05L-.85 -.3M-.7 -.08L-.5 -.32L-.4 -.18M-.3 -.05L-.12 -.3", SKY, 1.8); c.restore();
      const m = kit.ease(0.6, 0.72, u); at(p, 0.62, 0, () => man(p, 0, 0), -0.75, 0.75); void m; for (let i = 0; i < 5; i++) { const v = (t * 0.22 + i * 0.37) % 1; at(p, -1.05 + i * 0.22 + Math.sin(v * 6) * 0.03, -1 + v * 0.6, () => ink(p, "M-.04 0H.04M-.02 -.035L.02 .035M.02 -.035L-.02 .035", BLUE, 1), 1); } break;
    }
    case "TURN": case "UNTURN": ground(); fill(p, "M.32 0L.4 -.08H.68L.76 0Z", BROWN); turning(p, s === "TURN" ? 1 : -1, 0.54, u, s); break;
    // where he was, he still is
    case "ECHO": { ground(); const g0 = c.globalAlpha, q = -0.75 + go * 1.4; for (const [d, a] of [[0.36, 0.28], [0.18, 0.5]]) { c.globalAlpha = g0 * a * Math.min(1, go * 3); man(p, Math.max(-0.75, q - d * 1.9 * Math.min(1, go * 2)), 0, { stride: 0 }); } c.globalAlpha = g0; man(p, q, 0, { stride: steps }); break; }
  }
  c.restore(); c.globalAlpha = ga;
}

// ---------------------------------------------------------------------------------- the panel
const PANELS = new Map<string, [HTMLCanvasElement, HTMLCanvasElement]>();
/** The plaster, its borders and its sign; and, apart, what time has taken off the top. */
function panel(s: Sign, w: number, h: number): [HTMLCanvasElement, HTMLCanvasElement] {
  const key = `${s}/${Math.round(w)}/${Math.round(h)}`; let got = PANELS.get(key); if (got) return got;
  const R = 2, make = () => { const v = document.createElement("canvas"); v.width = Math.ceil(w * R); v.height = Math.ceil(h * R); const c = v.getContext("2d")!; c.scale(R, R); return [v, c] as const; };
  const seed = s.length * 17.3 + s.charCodeAt(0), rn = (k: number) => hash(seed + k * 7.31), [base, c] = make(), [top, d] = make();
  const g = c.createLinearGradient(0, 0, w * 0.3, h); g.addColorStop(0, "#ead3a0"); g.addColorStop(1, "#cfae74"); c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h, h * 0.04); c.fill(); c.clip();
  for (let k = 0; k < 40; k++) { c.fillStyle = rn(k) < 0.5 ? "rgba(255,246,214,0.13)" : "rgba(120,80,34,0.08)"; c.beginPath(); c.ellipse(rn(k + 50) * w, rn(k + 99) * h, h * (0.05 + rn(k + 140) * 0.25), h * (0.02 + rn(k + 180) * 0.09), rn(k) * 3, 0, TAU); c.fill(); }
  // the frieze above: a row of tied reeds; the ladder border below
  const b = h * 0.12, n = Math.round(w / (h * 0.13));
  c.fillStyle = "#e9dcb4"; c.fillRect(0, 0, w, b);
  for (let i = 0; i < n; i++) { const x = ((i + 0.5) * w) / n, q = w / n; c.fillStyle = [BLUE, RED, GREEN][i % 3]; c.beginPath(); c.moveTo(x - q * 0.3, b); c.quadraticCurveTo(x - q * 0.42, b * 0.55, x - q * 0.1, b * 0.42); c.lineTo(x - q * 0.22, b * 0.08); c.lineTo(x + q * 0.22, b * 0.08); c.lineTo(x + q * 0.1, b * 0.42); c.quadraticCurveTo(x + q * 0.42, b * 0.55, x + q * 0.3, b); c.fill(); }
  c.fillStyle = LINE; c.fillRect(0, b, w, Math.max(0.6, h * 0.012));
  const y0 = h * 0.905, m = Math.round(w / (h * 0.2)); c.fillStyle = WHITE; c.fillRect(0, y0, w, h - y0);
  for (let i = 0; i < m; i++) { c.fillStyle = [BLUE, OCHRE, RED, GREEN][i % 4]; c.fillRect((i * w) / m + h * 0.015, y0 + h * 0.02, w / m - h * 0.03, h * 0.055); } c.fillStyle = LINE; c.fillRect(0, y0 - h * 0.005, w, Math.max(0.6, h * 0.012));
  // the sign has a column to itself, with a ruled line, as writing does
  const cx = w * 0.79; c.fillStyle = "rgba(247,236,208,0.55)"; c.fillRect(cx, b, w - cx, y0 - b); c.fillStyle = LINE; c.fillRect(cx, b, Math.max(0.8, h * 0.016), y0 - b);
  drawSign(c, s, (cx + w) / 2 + h * 0.01, (b + y0) / 2, h * 0.56, "#5a1c08");
  // flakes and a crack, over everything, and the dirt of the edges
  for (let k = 0; k < 9; k++) { const x = rn(k + 300) * w, y = k % 2 ? h * (0.1 + rn(k + 320) * 0.12) : h * (0.82 + rn(k + 320) * 0.14), r = h * (0.02 + rn(k + 340) * 0.055); d.fillStyle = "#b99a66"; d.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q = r * (0.6 + rn(k * 9 + i) * 0.7); d.lineTo(x + Math.cos(a) * q * 1.7, y + Math.sin(a) * q); } d.fill(); d.strokeStyle = "rgba(255,244,212,0.5)"; d.lineWidth = 0.6; d.stroke(); }
  d.strokeStyle = "rgba(88,52,22,0.55)"; d.lineWidth = Math.max(0.6, h * 0.011); d.beginPath(); let x = w * (0.1 + rn(1) * 0.5), y = 0; d.moveTo(x, y); for (let i = 0; i < 6; i++) { x += (rn(i + 400) - 0.42) * h * 0.18; y += h * 0.09; d.lineTo(x, y); } d.stroke();
  const e = d.createLinearGradient(0, 0, 0, h); e.addColorStop(0, "rgba(40,22,8,0.42)"); e.addColorStop(0.2, "rgba(40,22,8,0.06)"); e.addColorStop(0.8, "rgba(40,22,8,0.06)"); e.addColorStop(1, "rgba(40,22,8,0.3)"); d.fillStyle = e; d.fillRect(0, 0, w, h);
  if (PANELS.size > 40) PANELS.clear(); PANELS.set(key, (got = [base, top])); return got;
}

/** A painted panel: the scene, and the sign that names it. */
export function drawMural(c: C, s: Sign, x: number, y: number, w: number, h: number, t: number) {
  const x0 = x - w / 2, y0 = y - h / 2, [base, top] = panel(s, w, h), lw = Math.max(1, h * 0.03);
  c.save();
  // let into the wall: dark at its upper edge, a lit lip below
  c.fillStyle = "#1c1108"; c.beginPath(); c.roundRect(x0 - lw * 1.6, y0 - lw * 1.6, w + lw * 3.2, h + lw * 3.2, h * 0.06); c.fill();
  c.strokeStyle = "rgba(255,226,170,0.35)"; c.lineWidth = lw * 0.6; c.beginPath(); c.moveTo(x0 - lw, y0 + h + lw * 1.7); c.lineTo(x0 + w + lw, y0 + h + lw * 1.7); c.stroke();
  c.drawImage(base, x0, y0, w, h);
  c.beginPath(); c.rect(x0, y0 + h * 0.13, w * 0.79, h * 0.77); c.clip();
  drawScene(c, s, x0 + w * 0.395, y0 + h * 0.52, w * 0.74, h * 0.7, t * 0.55);
  c.restore(); c.drawImage(top, x0, y0, w, h);
}
