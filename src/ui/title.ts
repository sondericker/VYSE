// The title: the pyramid at dusk, and before it one red crystal, saying a man's name and the sign for I.
import { app } from "../app";
import { audio } from "../audio/audio";
import { FONT_DISPLAY, GOLD, TEAL, rgba, rng } from "../render/theme";
import { SlotInfo, eraseSlot, save, slots, useSlot } from "../save";
import { SlotsPage } from "./slots";
import { C, Menu, Scene, fitStep, body, clamp01, drawSky, ease, easeOut, fillFit, fit, goldFill, makeCanvas, ornament, panel, spaced, vignette } from "./common";
import { t as tl, tk, upper } from "../i18n";
import { IntroScene } from "./intro";
import { MapScene } from "./map";
import { settingsMenu } from "./play";
import { crystal, face } from "../render/pieces";
import { desertLife } from "../render/critters/scenes";
import type { Look } from "../render/sprites";
import type { Ent } from "../core/sim";
import { isDevBuild } from "../devmode";
import { TitleEggs } from "./eggs";

const RED = "#ff4a3d", EMBER = "#ff8a5c";
const HORIZON = 0.69;

interface Geo {
  cx: number; apex: number; base: number; half: number; ridge: number; rise: number; capF: number;
  px: number; py: number;
  west: { x: number; y: number; foot: number; w: number };
  east: { x: number; y: number; foot: number; w: number };
}

function geometry(w: number, h: number): Geo {
  const cx = w / 2, apex = h * 0.298, base = h * 0.708;
  const half = (base - apex) * 0.86;
  const ob = (x: number, foot: number, hgt: number, wd: number) => ({ x, y: foot - hgt, foot, w: wd });
  return {
    cx, apex, base, half, ridge: half * 0.4, rise: h * 0.012, capF: 0.2,
    px: cx, py: h * 0.66,   // level with the tops of the obelisks: light runs straight
    west: ob(Math.max(w * 0.09, cx - half * 1.5), h * 0.775, h * 0.115, h * 0.0125),
    east: ob(Math.min(w * 0.91, cx + half * 1.5), h * 0.775, h * 0.115, h * 0.0125),
  };
}

/** The crest line of one dune (its seeded waves), and the generator, left ready for the dune's grains. */
function duneCurve(seed: number, y0: number, amp: number, w: number) {
  const S = rng(seed);
  const p = [S() * 6.28, S() * 6.28, S() * 6.28], f = [1.3 + S() * 1.2, 3.1 + S() * 2, 7 + S() * 4];
  const yAt = (x: number) => {
    const k = x / w;
    return y0 + amp * (0.62 * Math.sin(k * f[0] * 3.1 + p[0]) + 0.28 * Math.sin(k * f[1] * 3.1 + p[1]) + 0.1 * Math.sin(k * f[2] * 3.1 + p[2]));
  };
  return { S, yAt };
}

/** Everything on the ground that never moves: dunes, the pyramid and its stone, the two obelisks. */
function buildLand(w: number, h: number, G: Geo) {
  const [cv, g] = makeCanvas(w, h);
  const u = Math.min(w / 1280, h / 800);
  const R = rng(9041);
  const { cx, apex, base, half, ridge, rise, capF } = G;
  const H = base - apex;

  const dune = (y0: number, amp: number, seed: number, top: string, bottom: string, rim: number, drop = 0.2) => {
    const { S, yAt } = duneCurve(seed, y0, amp, w);
    const gr = g.createLinearGradient(0, y0 - amp, 0, y0 + h * drop);
    gr.addColorStop(0, top); gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, h);
    for (let i = 0; i <= 96; i++) g.lineTo((i / 96) * w, yAt((i / 96) * w));
    g.lineTo(w, h); g.closePath(); g.fill();
    if (rim > 0) {
      // the crest catches the last of the dusk
      const rg = g.createLinearGradient(0, 0, w, 0);
      rg.addColorStop(0, `rgba(255,190,140,${rim * 0.3})`); rg.addColorStop(0.5, `rgba(255,200,150,${rim})`); rg.addColorStop(1, `rgba(255,190,140,${rim * 0.3})`);
      g.strokeStyle = rg;
      // a soft band of light just under the crest, and a finer line on it
      for (const [lwd, off, al] of [[u * 7, u * 3.5, 0.22], [u * 3, u * 1.5, 0.3], [Math.max(1, u * 0.9), 0, 0.55]]) {
        g.globalAlpha = al; g.lineWidth = lwd;
        g.beginPath();
        for (let i = 0; i <= 96; i++) { const x = (i / 96) * w; i ? g.lineTo(x, yAt(x) + off) : g.moveTo(x, yAt(x) + off); }
        g.stroke();
      }
      g.globalAlpha = 1;
      // grains and small ripples on the slope
      for (let i = 0; i < 420; i++) {
        const x = S() * w, d = S() * S();
        const y = yAt(x) + u * 3 + d * h * drop * 0.9;
        if (y > h) continue;
        g.fillStyle = S() < 0.6 ? `rgba(255,206,160,${0.03 + S() * 0.05 * (1 - d)})` : `rgba(0,0,0,${0.06 + S() * 0.08})`;
        g.fillRect(x, y, u * (2 + S() * 12 * (0.3 + d)), Math.max(1, u * 0.9));
      }
    }
    return yAt;
  };

  // ---- the far desert, and two small pyramids a long way off
  dune(h * (HORIZON + 0.004), h * 0.006, 11, "#4d3752", "#3a2a42", 0.5, 0.05);
  const far = (x: number, hh: number) => {
    const by = h * (HORIZON + 0.012);
    g.fillStyle = "#5a4258";
    g.beginPath(); g.moveTo(x, by - hh); g.lineTo(x - hh * 0.86, by); g.lineTo(x + hh * 0.3, by); g.closePath(); g.fill();
    g.fillStyle = "#2c2136";
    g.beginPath(); g.moveTo(x, by - hh); g.lineTo(x + hh * 0.3, by); g.lineTo(x + hh * 0.82, by); g.closePath(); g.fill();
  };
  far(cx - half * 1.95, h * 0.05); far(cx - half * 1.62, h * 0.03); far(cx + half * 2.1, h * 0.036);
  dune(h * (HORIZON + 0.015), h * 0.007, 23, "#3d2c44", "#2a1f31", 0.34, 0.06);

  // ---- the great pyramid
  const lx = (f: number) => cx - half * f, rx = (f: number) => cx + half * 0.96 * f, mx = (f: number) => cx + ridge * f;
  const ly = (f: number) => apex + H * f, ry = (f: number) => apex + (H - rise) * f;
  const outline = () => { g.beginPath(); g.moveTo(cx, apex); g.lineTo(rx(1), ry(1)); g.lineTo(mx(1), base); g.lineTo(lx(1), base); g.closePath(); };
  const N = 27;
  const mixc = (a: number[], b: number[], t: number, j: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t + j)).join(",")})`;
  const LT = [222, 178, 112], LB = [150, 110, 66], RT = [104, 78, 50], RB = [58, 42, 30];
  for (let i = 0; i < N; i++) {
    const f0 = capF + ((1 - capF) * i) / N, f1 = capF + ((1 - capF) * (i + 1)) / N;
    const t = i / (N - 1);
    const j = (R() - 0.5) * 12;
    // the lit face
    g.fillStyle = mixc(LT, LB, t, j);
    g.beginPath(); g.moveTo(lx(f0), ly(f0)); g.lineTo(mx(f0), ly(f0)); g.lineTo(mx(f1), ly(f1) + 1); g.lineTo(lx(f1), ly(f1) + 1); g.closePath(); g.fill();
    // the face in shade
    g.fillStyle = mixc(RT, RB, t, j * 0.5);
    g.beginPath(); g.moveTo(mx(f0), ly(f0)); g.lineTo(rx(f0), ry(f0)); g.lineTo(rx(f1), ry(f1) + 1); g.lineTo(mx(f1), ly(f1) + 1); g.closePath(); g.fill();
  }
  g.save(); outline(); g.clip();
  // single blocks, a touch lighter or darker than their course
  for (let i = 0; i < N; i++) {
    const f0 = capF + ((1 - capF) * i) / N, f1 = capF + ((1 - capF) * (i + 1)) / N;
    const ch = ly(f1) - ly(f0);
    const bw = ch * (2.0 + R() * 0.5);
    const x0 = lx(f1), x1 = mx(f1);
    let x = x0 - R() * bw;
    while (x < x1) {
      const nx = x + bw * (0.8 + R() * 0.5);
      const xa = Math.max(x, x0), xb = Math.min(nx, x1);
      const top = (xx: number) => cx + (xx - cx) * (f0 / f1);
      const v = R();
      if (v < 0.42) {
        g.fillStyle = v < 0.2 ? `rgba(255,236,196,${0.03 + R() * 0.07})` : `rgba(44,26,10,${0.04 + R() * 0.1})`;
        g.beginPath(); g.moveTo(top(xa), ly(f0)); g.lineTo(top(xb), ly(f0)); g.lineTo(xb, ly(f1)); g.lineTo(xa, ly(f1)); g.closePath(); g.fill();
      }
      // the joint between two blocks
      g.strokeStyle = "rgba(52,32,12,0.3)"; g.lineWidth = Math.max(1, u * 0.8);
      g.beginPath(); g.moveTo(top(nx), ly(f0)); g.lineTo(nx, ly(f1)); g.stroke();
      x = nx;
    }
    // the same on the shaded face, fainter
    const sw = ch * 1.5;
    let sx = mx(f1) + R() * sw;
    g.strokeStyle = "rgba(0,0,0,0.26)";
    while (sx < rx(f1)) {
      const k = (sx - mx(f1)) / Math.max(1, rx(f1) - mx(f1));
      const yb = ly(f1) + (ry(f1) - ly(f1)) * k, yt = ly(f0) + (ry(f0) - ly(f0)) * k;
      g.beginPath(); g.moveTo(cx + (sx - cx) * (f0 / f1), yt); g.lineTo(sx, yb); g.stroke();
      sx += sw * (0.8 + R() * 0.5);
    }
    // the ledge of the course: a shadow line, and light on the edge under it
    g.strokeStyle = "rgba(46,28,10,0.46)"; g.lineWidth = Math.max(1, u * 1.1);
    g.beginPath(); g.moveTo(lx(f1), ly(f1)); g.lineTo(mx(f1), ly(f1)); g.stroke();
    g.strokeStyle = "rgba(255,238,200,0.13)"; g.lineWidth = Math.max(1, u * 0.8);
    g.beginPath(); g.moveTo(lx(f1), ly(f1) + Math.max(1, u * 1.2)); g.lineTo(mx(f1), ly(f1) + Math.max(1, u * 1.2)); g.stroke();
    g.strokeStyle = "rgba(0,0,0,0.34)"; g.lineWidth = Math.max(1, u);
    g.beginPath(); g.moveTo(mx(f1), ly(f1)); g.lineTo(rx(f1), ry(f1)); g.stroke();
  }
  // grain
  for (let i = 0; i < 2600; i++) {
    const f = Math.sqrt(R()), k = R();
    const x = lx(f) + (rx(f) - lx(f)) * k, y = ly(f);
    g.fillStyle = R() < 0.5 ? `rgba(255,240,205,${R() * 0.09})` : `rgba(30,18,8,${R() * 0.13})`;
    const s = Math.max(1, u * (0.8 + R() * 1.2));
    g.fillRect(x, y, s * (1 + R() * 2), s);
  }
  // the lit face falls off towards its far edge, and both faces sink into the haze of the ground
  const eg = g.createLinearGradient(lx(1), base, mx(0.55), ly(0.45));
  eg.addColorStop(0, "rgba(34,20,46,0.5)"); eg.addColorStop(0.55, "rgba(34,20,46,0.12)"); eg.addColorStop(1, "rgba(34,20,46,0)");
  g.fillStyle = eg; g.fillRect(0, apex, w, H);
  const hz = g.createLinearGradient(0, ly(0.5), 0, base);
  hz.addColorStop(0, "rgba(40,26,52,0)"); hz.addColorStop(1, "rgba(40,26,52,0.5)");
  g.fillStyle = hz; g.fillRect(0, ly(0.5), w, H * 0.5);
  // night at the top: the sky cools the stone a little
  const ng = g.createLinearGradient(0, apex, 0, ly(0.6));
  ng.addColorStop(0, "rgba(20,30,70,0.2)"); ng.addColorStop(1, "rgba(20,30,70,0)");
  g.fillStyle = ng; g.fillRect(0, apex, w, H * 0.6);
  g.restore();
  // the ridge between the two faces
  const rg = g.createLinearGradient(0, apex, 0, base);
  rg.addColorStop(0, "rgba(255,240,200,0.5)"); rg.addColorStop(1, "rgba(255,240,200,0.05)");
  g.strokeStyle = rg; g.lineWidth = Math.max(1, u * 1.2);
  g.beginPath(); g.moveTo(cx, apex); g.lineTo(mx(1), base); g.stroke();

  // ---- the capstone
  const cg = g.createLinearGradient(lx(capF), 0, mx(capF), 0);
  cg.addColorStop(0, "#d9ae58"); cg.addColorStop(0.55, "#f3d388"); cg.addColorStop(1, "#fff0bd");
  g.fillStyle = cg;
  g.beginPath(); g.moveTo(cx, apex); g.lineTo(mx(capF), ly(capF)); g.lineTo(lx(capF), ly(capF)); g.closePath(); g.fill();
  const cg2 = g.createLinearGradient(0, apex, 0, ly(capF));
  cg2.addColorStop(0, "#c2933f"); cg2.addColorStop(1, "#8f6829");
  g.fillStyle = cg2;
  g.beginPath(); g.moveTo(cx, apex); g.lineTo(rx(capF), ry(capF)); g.lineTo(mx(capF), ly(capF)); g.closePath(); g.fill();
  g.strokeStyle = "rgba(60,36,8,0.55)"; g.lineWidth = Math.max(1, u * 1.2);
  g.beginPath(); g.moveTo(lx(capF), ly(capF)); g.lineTo(mx(capF), ly(capF)); g.lineTo(rx(capF), ry(capF)); g.stroke();

  // ---- the nearer ground
  dune(h * (HORIZON + 0.034), h * 0.006, 37, "#33263a", "#1f1726", 0.3, 0.1);
  // the shadow the pyramid lays on the sand, away from the dusk
  g.save();
  g.translate(mx(1) + half * 0.5, base + h * 0.018); g.scale(1, 0.1);
  const sh = g.createRadialGradient(0, 0, 0, 0, 0, half * 1.15);
  sh.addColorStop(0, "rgba(6,4,10,0.6)"); sh.addColorStop(0.6, "rgba(6,4,10,0.3)"); sh.addColorStop(1, "rgba(6,4,10,0)");
  g.fillStyle = sh; g.fillRect(-half * 1.2, 0, half * 2.4, half * 1.2);
  g.restore();

  // the two obelisks the crystal speaks to
  const obelisk = (o: Geo["west"], lit: string) => {
    const hh = o.foot - o.y, tip = hh * 0.13;
    g.fillStyle = "#0e0a10";
    g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x + o.w * 0.62, o.y + tip); g.lineTo(o.x + o.w, o.foot + u * 6); g.lineTo(o.x - o.w, o.foot + u * 6); g.lineTo(o.x - o.w * 0.62, o.y + tip); g.closePath(); g.fill();
    // one side takes the light of its own beam
    const lg = g.createLinearGradient(0, o.y, 0, o.foot);
    lg.addColorStop(0, rgba(lit, 0.75)); lg.addColorStop(0.5, rgba(lit, 0.14)); lg.addColorStop(1, rgba(lit, 0));
    g.fillStyle = lg;
    const s = o.x < w / 2 ? 1 : -1;
    g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x + s * o.w * 0.62, o.y + tip); g.lineTo(o.x + s * o.w, o.foot); g.lineTo(o.x + s * o.w * 0.3, o.foot); g.lineTo(o.x + s * o.w * 0.12, o.y + tip); g.closePath(); g.fill();
  };
  dune(h * (HORIZON + 0.072), h * 0.011, 53, "#291e30", "#17111c", 0.22, 0.12);
  obelisk(G.west, RED); obelisk(G.east, RED);
  dune(h * (HORIZON + 0.105), h * 0.016, 71, "#1f1725", "#100c14", 0.15, 0.16);
  dune(h * (HORIZON + 0.19), h * 0.022, 97, "#15101a", "#09070c", 0.1, 0.2);
  return cv;
}

const DUST = (() => {
  const R = rng(515);
  return Array.from({ length: 64 }, () => ({ s: R(), v: 0.012 + R() * 0.03, o: R() * 2 - 1, p: R() * 6.28, f: 0.6 + R() * 1.8, r: 0.5 + R() * 1.1 }));
})();

// ---- small things for whoever lingers. Each lives in one place on its own seeded clock, and none comes near the
// name, the ornament or the menu: the excavators' camp far off on the dunes, the wind lifting sand off a crest, a
// jackal in the obelisk's light, sand slipping down the stone, a bat, and a moth at the crystal.

/** A seeded generator, its weak first draws thrown away. */
const seeded = (n: number) => { const R = rng(n * 2654435761 + 977); R(); R(); return R; };
/** 1 at c, falling smoothly to 0 at c ± r. */
const bump = (k: number, c: number, r: number) => Math.abs(k - c) >= r ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * (k - c)) / r);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Up over `up` seconds from a, held, down over `down` seconds to b. */
const span = (e: number, a: number, b: number, up: number, down: number) => ease((e - a) / up) * (1 - ease((e - b + down) / down));

/** The wind: a gust now and then (the first soon), which lifts sand off a crest, leans the smoke, swings the lanterns. */
function gustAt(now: number) {
  const SLOT = 17, slot = Math.floor(now / SLOT), R = seeded(slot + 7103);
  const go = R() < 0.75 || slot === 0, at = slot === 0 ? 3.5 : slot * SLOT + 1 + R() * (SLOT - 10), side = R() < 0.5 ? 0 : 1;
  const k = (now - at) / 6;
  const g = !go || k <= 0 || k >= 1 ? 0 : k < 0.25 ? ease(k / 0.25) : 1 - ease((k - 0.25) / 0.75);
  return { go, at, side, slot, g };
}
const windAt = (now: number) => 0.2 + 0.8 * gustAt(now).g;

// ---- the excavators' camp (1837): canvas tents lit from inside, lanterns on poles, the fire, camels kneeling

interface Tent { ridge: boolean; x: number; y: number; fw: number; len: number; th: number; wall: number; base: number; haze: number; p: number; door: number }
interface Camp {
  s: number; x0: number; y0: number; ground: (x: number) => number; tents: Tent[];
  fire: { x: number; y: number }; poles: { x: number; y: number; hgt: number; dir: number; p: number }[];
  camels: { x: number; y: number; dir: number; p: number }[]; clip: [number, number] | null;
}

/** The camp's ground plan, on the crest of the second far dune between the east obelisk and the far pyramid. */
function campAt(w: number, h: number, G: Geo, u: number): Camp {
  const s = h / 900 * 1.15, crest = duneCurve(23, h * (HORIZON + 0.015), h * 0.007, w).yAt;
  const hi = w - 111 * s, lo = G.east.x + 104 * s;
  const x0 = Math.min(hi, Math.max(lo, G.cx + G.half * 1.85));
  const ground = (x: number) => crest(x) + h * 0.002;
  const X = (dx: number) => x0 + dx * s;
  // ridge tents are given by the left foot of the gable; bell tents by their centre
  const ridge = (dx: number, fw: number, len: number, th: number, wall: number, base: number, haze: number, back = 0): Tent =>
    ({ ridge: true, x: X(dx), y: ground(X(dx + fw / 2)) - back * s, fw: fw * s, len: len * s, th: th * s, wall: wall * s, base, haze, p: dx * 1.7, door: X(dx + fw / 2) });
  const bell = (dx: number, r: number, th: number, wall: number, base: number, haze: number): Tent =>
    ({ ridge: false, x: X(dx), y: ground(X(dx)), fw: r * s, len: 0, th: th * s, wall: wall * s, base, haze, p: dx * 2.3, door: X(dx) });
  const tents = [
    ridge(58, 8, 12, 7, 2.2, 0.62, 0.42, 2),    // the far one, before the far pyramid
    ridge(-56, 13, 17, 13, 4, 0.95, 0.16),      // the marquee
    bell(-12, 8, 14, 4, 0.82, 0.2),
    ridge(13, 10, 11, 9, 3, 0.74, 0.24),
    bell(46, 6, 11, 3, 0.7, 0.3),
  ];
  const ob = G.east.x, ow = u * 26;
  return {
    s, x0, y0: ground(x0), ground, tents,
    fire: { x: X(3), y: ground(X(3)) + 4.5 * s },
    poles: [{ x: X(-27), y: ground(X(-27)) + 2 * s, hgt: 15 * s, dir: 1, p: 0.3 }, { x: X(70), y: ground(X(70)) + 2.5 * s, hgt: 13 * s, dir: -1, p: 2.1 }],
    camels: [{ x: X(88), y: ground(X(88)) + 2 * s, dir: -1, p: 0 }, { x: X(101), y: ground(X(101)) + 3 * s, dir: 1, p: 1.3 }],
    clip: X(-60) < ob + ow ? [ob - ow, ob + ow] : null,
  };
}

/** Canvas lit from inside, k from dark to full lamp-light, softened by the haze of the distance. */
function canvasCol(k: number, haze: number) {
  const q = clamp01(k);
  const r = lerp(lerp(40, 255, Math.pow(q, 0.8)), 84, haze), g = lerp(lerp(28, 168, q * q), 62, haze), b = lerp(lerp(48, 84, q * q * q), 88, haze);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
/** A face of canvas with the lamp behind it: brightest low in the middle, where the lamp hangs. */
function canvasFill(c: C, x: number, top: number, bottom: number, b: number, haze: number) {
  const g = c.createLinearGradient(x, top, x, bottom);
  g.addColorStop(0, canvasCol(b * 0.55, haze)); g.addColorStop(0.65, canvasCol(b, haze)); g.addColorStop(1, canvasCol(b * 0.85, haze));
  return g;
}

/** A visit: a flap opens and a man with a lantern crosses the camp to another tent. */
function visitAt(cp: Camp, now: number) {
  const SLOT = 34, slot = Math.floor(now / SLOT), R = seeded(slot + 6067);
  const go = R() < 0.8 || slot === 0, at = slot === 0 ? 5 : slot * SLOT + 1 + R() * 9;
  if (!go) return null;
  // the first time, from the marquee right across the camp to the small bell tent
  const from = slot === 0 ? 1 : R() < 0.6 ? 1 : 2 + Math.floor(R() * 3);
  let to = slot === 0 ? 4 : 1 + Math.floor(R() * 4); if (to === from) to = to === 4 ? 2 : to + 1;
  const A = cp.tents[from].door, B = cp.tents[to].door, D = clamp01(Math.abs(B - A) / (cp.s * 70)) * 5 + 5;
  return { e: now - at, from, to, A, B, D };
}

/** A tent's lamp turned down late, and lit again near the end of its slot. */
function outAt(now: number) {
  const SLOT = 61, slot = Math.floor(now / SLOT), R = seeded(slot + 1187);
  const go = R() < 0.65 || slot === 0, at = slot === 0 ? 26 : slot * SLOT + 4 + R() * 20, tent = 2 + Math.floor(R() * 3);
  if (!go) return { tent: -1, k: 1 };
  const back = (slot + 1) * SLOT - 3;
  if (now < back) return { tent, k: 1 - ease((now - at) / 1.4) };
  const e = now - back;
  return { tent, k: ease(e / 0.9) + 0.5 * bump(e, 0.18, 0.18) };
}

/** When the fire is fed: about every 29 s, by the man sitting at it. */
function feedAt(now: number) {
  const SLOT = 29, slot = Math.floor(now / SLOT), R = seeded(slot + 3301);
  const at = slot * SLOT + 2 + R() * (SLOT - 6);
  return { at, fed: R() < 0.7, R };
}

/** A small robed figure, a dark shape; with a lantern held at his side, lit on that side. */
function figure(c: C, x: number, y: number, s: number, dir: number, bob: number, a: number, lamp: number) {
  c.fillStyle = `rgba(22,15,24,${0.92 * a})`;
  c.beginPath();
  c.moveTo(x - 1.15 * s, y); c.lineTo(x - 0.7 * s, y - 4.4 * s - bob); c.quadraticCurveTo(x, y - 4.9 * s - bob, x + 0.7 * s, y - 4.4 * s - bob); c.lineTo(x + 1.15 * s, y); c.closePath(); c.fill();
  c.beginPath(); c.ellipse(x, y - 5.35 * s - bob, 0.82 * s, 0.75 * s, 0, 0, 6.283); c.fill();
  if (lamp > 0) {
    c.strokeStyle = `rgba(255,178,104,${0.55 * lamp * a})`; c.lineWidth = Math.max(0.6, 0.45 * s);
    c.beginPath(); c.moveTo(x + dir * 1.1 * s, y - 0.4 * s); c.lineTo(x + dir * 0.68 * s, y - 4.3 * s - bob); c.stroke();
  }
}

function lanternLight(c: C, x: number, y: number, s: number, b: number, gy: number) {
  // the glow on the night air, the sand lit under it, and the flame
  c.save(); c.translate(x, gy); c.scale(1, 0.3);
  let g = c.createRadialGradient(0, 0, 0, 0, 0, 10 * s);
  g.addColorStop(0, `rgba(255,160,80,${0.16 * b})`); g.addColorStop(1, "rgba(255,160,80,0)");
  c.fillStyle = g; c.fillRect(-10 * s, -10 * s, 20 * s, 20 * s); c.restore();
  g = c.createRadialGradient(x, y, 0, x, y, 8 * s);
  g.addColorStop(0, `rgba(255,200,130,${0.4 * b})`); g.addColorStop(0.35, `rgba(255,150,70,${0.12 * b})`); g.addColorStop(1, "rgba(255,140,60,0)");
  c.fillStyle = g; c.fillRect(x - 8 * s, y - 8 * s, 16 * s, 16 * s);
  c.fillStyle = `rgba(255,236,190,${Math.min(1, 0.95 * b)})`; c.fillRect(x - 0.55 * s, y - 0.6 * s, 1.1 * s, 1.2 * s);
}

function drawTent(c: C, T: Tent, b: number, door: number, s: number, shadow: number) {
  const { x, y, fw, len, th, wall, haze } = T, d = s * 0.8;
  c.save();
  c.lineWidth = Math.max(0.5, 0.4 * s);
  if (T.ridge) {
    // the side under the roof, the roof, then the gable towards us (the canvas the lamp lights most)
    c.fillStyle = canvasCol(b * 0.66, haze);
    c.beginPath(); c.moveTo(x + fw, y - wall); c.lineTo(x + fw + len, y - wall - d); c.lineTo(x + fw + len, y - d * 0.6); c.lineTo(x + fw, y); c.closePath(); c.fill();
    c.fillStyle = canvasCol(b * 0.5, haze);
    c.beginPath(); c.moveTo(x + fw / 2, y - th); c.lineTo(x + fw / 2 + len, y - th - d); c.lineTo(x + fw + len, y - wall - d); c.lineTo(x + fw, y - wall); c.closePath(); c.fill();
    // the ridge and the seams of the roof, darker
    c.strokeStyle = canvasCol(b * 0.22, haze);
    c.beginPath(); c.moveTo(x + fw / 2, y - th); c.lineTo(x + fw / 2 + len, y - th - d);
    for (const k of [0.34, 0.67]) { c.moveTo(x + fw / 2 + len * k, y - th - d * k); c.lineTo(x + fw + len * k, y - wall - d * k); }
    c.stroke();
    c.fillStyle = canvasFill(c, x, y - th, y, b, haze);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - wall); c.lineTo(x + fw / 2, y - th); c.lineTo(x + fw, y - wall); c.lineTo(x + fw, y); c.closePath(); c.fill();
    // the shadow of someone inside, thrown on the gable by the lamp; it stands up now and then
    if (shadow >= 0 && b > 0.2) {
      c.save(); c.clip();
      const sx = x + fw * 0.72 + Math.sin(T.p + shadow * 2) * 0.3 * s, st = 1 + 0.55 * shadow;
      c.fillStyle = `rgba(70,34,26,${0.3 * clamp01(b)})`;
      c.beginPath(); c.ellipse(sx, y - 1.4 * s * st, 2.1 * s * st, 2.0 * s * st, 0, Math.PI, 0); c.lineTo(sx + 2.1 * s * st, y); c.lineTo(sx - 2.1 * s * st, y); c.fill();
      c.beginPath(); c.arc(sx - 0.2 * s, y - 4.1 * s * st, 0.95 * s * st, 0, 6.283); c.fill();
      c.restore();
    }
  } else {
    // a bell tent: a short wall, the cone over it, its pole's tip
    c.fillStyle = canvasFill(c, x, y - th, y, b, haze);
    c.beginPath(); c.moveTo(x - fw, y); c.lineTo(x - fw, y - wall); c.lineTo(x + fw, y - wall); c.lineTo(x + fw, y); c.closePath(); c.fill();
    c.fillStyle = canvasFill(c, x, y - th, y - wall, b * 0.78, haze);
    c.beginPath(); c.moveTo(x - fw * 1.08, y - wall); c.lineTo(x, y - th); c.lineTo(x + fw * 1.08, y - wall); c.closePath(); c.fill();
    c.strokeStyle = canvasCol(b * 0.25, haze);
    c.beginPath(); c.moveTo(x, y - th - 1.3 * s); c.lineTo(x, y - th);
    for (const k of [-0.5, 0.5]) { c.moveTo(x, y - th); c.lineTo(x + fw * k * 1.08, y - wall); }
    c.moveTo(x - fw * 1.08, y - wall); c.lineTo(x + fw * 1.08, y - wall); c.stroke();
  }
  // the flap: a dark seam when it is shut; open, a wedge of the lamp's light
  const dx = T.door, top = T.ridge ? y - wall - (th - wall) * 0.45 : y - wall - (th - wall) * 0.25;
  if (door < 0.05) {
    c.strokeStyle = canvasCol(b * 0.3, haze);
    c.beginPath(); c.moveTo(dx, top); c.lineTo(dx, y); c.stroke();
  } else {
    const ow = door * (T.ridge ? fw : fw * 2) * 0.24;
    c.fillStyle = canvasCol(Math.min(1.25, b * 1.35), haze * 0.5);
    c.beginPath(); c.moveTo(dx, top); c.lineTo(dx + ow, y); c.lineTo(dx - ow, y); c.closePath(); c.fill();
  }
  c.restore();
}

/** The halo of a lit tent on the haze, the light leaking under its hem, and what spills from an open flap. */
function tentGlow(c: C, T: Tent, b: number, door: number, s: number) {
  const cxT = T.ridge ? T.x + (T.fw + T.len) * 0.45 : T.x, r = (T.ridge ? T.fw + T.len : T.fw * 2.2) * 1.15, gy = T.y - T.th * 0.4;
  const g = c.createRadialGradient(cxT, gy, 0, cxT, gy, r);
  g.addColorStop(0, `rgba(255,160,80,${0.32 * b * (1 - T.haze * 0.6)})`); g.addColorStop(0.4, `rgba(255,150,70,${0.1 * b * (1 - T.haze * 0.6)})`); g.addColorStop(1, "rgba(255,150,70,0)");
  c.fillStyle = g; c.fillRect(cxT - r, gy - r, r * 2, r * 2);
  c.fillStyle = `rgba(255,190,120,${0.42 * b * (1 - T.haze)})`;
  const hx = T.ridge ? T.x : T.x - T.fw, hw = T.ridge ? T.fw : T.fw * 2;
  c.fillRect(hx, T.y - 0.5 * s, hw, Math.max(0.6, 0.5 * s));
  if (door > 0.05) {
    const ow = door * (T.ridge ? T.fw : T.fw * 2) * 0.24;
    const sg = c.createLinearGradient(0, T.y, 0, T.y + 3.6 * s);
    sg.addColorStop(0, `rgba(255,170,96,${0.2 * door * b})`); sg.addColorStop(1, "rgba(255,170,96,0)");
    c.fillStyle = sg;
    c.beginPath(); c.moveTo(T.door - ow, T.y); c.lineTo(T.door + ow, T.y); c.lineTo(T.door + ow * 2, T.y + 3.6 * s); c.lineTo(T.door - ow * 2, T.y + 3.6 * s); c.closePath(); c.fill();
  }
}

/** A camel kneeling, its head lifted now and then. */
function camel(c: C, x: number, y: number, s: number, dir: number, up: number, rim: number, now: number, p: number) {
  c.save(); c.translate(x, y); c.scale(dir * s * 1.1, s * 1.1);
  const br = Math.sin(now * 0.8 + p) * 0.12;
  // the folded body: the rump, the one high hump, the shoulders; the front knees folded under the chest
  const back = () => { c.moveTo(-6.2, -2.4); c.quadraticCurveTo(-5.8, -4.4, -4.0, -5.0); c.quadraticCurveTo(-1.6, -8.2 - br, 0.8, -5.6); c.quadraticCurveTo(1.8, -4.9, 2.4, -4.8); };
  const hx = lerp(6.7, 6.0, up), hy = lerp(-7.2, -10.4, up) + br;
  c.fillStyle = "#211827";
  c.beginPath(); c.moveTo(-6.0, 0); c.quadraticCurveTo(-6.9, -1.2, -6.2, -2.4); back();
  // up the neck to the head, and back down its throat to the chest
  c.quadraticCurveTo(lerp(4.4, 3.8, up), lerp(-5.2, -6.4, up), hx - 0.3, hy - 0.5);
  c.quadraticCurveTo(hx + 0.4, hy - 0.9, hx + 2.6, hy - 0.1 - up * 0.3); c.lineTo(hx + 2.5, hy + 0.6); c.lineTo(hx + 0.6, hy + 0.9);
  c.quadraticCurveTo(lerp(5.0, 4.4, up), lerp(-3.4, -4.4, up), 3.9, -2.2);
  c.quadraticCurveTo(4.4, -1.2, 5.6, -0.7); c.lineTo(5.7, 0); c.closePath(); c.fill();
  c.strokeStyle = "#211827"; c.lineWidth = 0.45; c.lineCap = "round";
  c.beginPath(); c.moveTo(hx + 0.1, hy - 0.6); c.lineTo(hx - 0.2, hy - 1.4); c.stroke();
  // the camp's light along its back
  if (rim > 0.02) {
    c.strokeStyle = `rgba(255,168,104,${0.45 * rim})`; c.lineWidth = 0.45;
    c.beginPath(); back(); c.stroke();
  }
  c.lineCap = "butt"; c.restore();
}

/** The fire: a point of flame that breathes, a thread of smoke leaning with the wind, a log put on now and then. */
function campFire(c: C, x: number, y: number, u: number, now: number, wind: number) {
  const fl = 0.74 + 0.13 * Math.sin(now * 7.3) + 0.08 * Math.sin(now * 17.9 + 1.3) + 0.05 * Math.sin(now * 31.7 + 0.4);
  const { at, fed, R } = feedAt(now), fk = (now - at) / 3.2;
  const flare = fed && fk > 0 && fk < 1 ? Math.sin(Math.PI * Math.min(1, fk * 2.2)) * (1 - fk * 0.5) : 0;
  // the smoke, faint against the night, warm only where the fire lights it
  c.lineCap = "round";
  const lean = 0.5 + wind * 1.3;
  for (let i = 0; i < 18; i++) {
    const s0 = i / 18, s1 = (i + 1) / 18;
    const pt = (s: number) => [x + s * s * u * 34 * lean + Math.sin(now * 0.8 - s * 6) * u * 2.6 * s, y - u * 3 - s * u * 72 / Math.sqrt(lean)] as const;
    const [ax, ay] = pt(s0), [bx, by] = pt(s1);
    const a = 0.17 * (1 - s0) * Math.min(1, s0 * 6) * (0.7 + 0.3 * fl);
    c.strokeStyle = s0 < 0.12 ? `rgba(190,130,100,${a})` : `rgba(118,104,126,${a})`;
    c.lineWidth = u * (0.9 + s0 * 3.2);
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
  }
  c.lineCap = "butt";
  c.save();
  c.globalCompositeOperation = "lighter";
  const b = fl * (0.9 + 0.25 * wind) + flare * 0.6;
  // the light it throws on the sand round it
  c.save(); c.translate(x, y + u * 1.5); c.scale(1, 0.28);
  let g = c.createRadialGradient(0, 0, 0, 0, 0, u * 18);
  g.addColorStop(0, `rgba(255,130,60,${0.16 * b})`); g.addColorStop(1, "rgba(255,130,60,0)");
  c.fillStyle = g; c.fillRect(-u * 18, -u * 18, u * 36, u * 36);
  c.restore();
  const r = u * (6 + 2 * fl + 5 * flare);
  g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,190,110,${0.5 * b})`); g.addColorStop(0.3, `rgba(255,120,50,${0.2 * b})`); g.addColorStop(1, "rgba(255,110,40,0)");
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  c.fillStyle = `rgba(255,228,170,${Math.min(1, 0.8 * b)})`;
  c.beginPath(); c.arc(x, y, Math.max(0.7, u * (0.9 + 0.3 * fl)), 0, 6.283); c.fill();
  if (fed && fk > 0 && fk < 1.6) {
    for (let i = 0; i < 4; i++) {
      const dx = R() - 0.5, up = 16 + R() * 10, sk = fk * 1.3 - i * 0.16;
      if (sk <= 0 || sk >= 1) continue;
      const sx = x + dx * u * 6 + sk * u * 6 * lean, sy = y - u * 2 - sk * u * up;
      c.fillStyle = `rgba(255,190,120,${0.7 * (1 - sk)})`;
      c.fillRect(sx, sy, Math.max(1, u * 0.8), Math.max(1, u * 0.8));
    }
  }
  c.restore();
  return b;
}

/** The whole camp, for this moment. `t` is the time on the title (the lamps come up one by one as it wakes). */
function drawCamp(c: C, cp: Camp, u: number, now: number, t: number) {
  const { s, tents } = cp, wind = windAt(now);
  const visit = visitAt(cp, now), out = outAt(now);
  // each tent's lamp: its own slow flicker; a lamp carried out or in; one turned down late
  const lamp = tents.map((T, i) => {
    let b = T.base * ease((t - 0.5 - [4, 0, 1, 2, 3][i] * 0.38) / 0.7);
    b *= 0.9 + 0.05 * Math.sin(now * (1.3 + i * 0.37) + T.p) + 0.03 * Math.sin(now * (4.1 + i * 0.9) + T.p * 2) + 0.02 * Math.sin(now * 11.3 + i);
    if (out.tent === i) b *= out.k;
    if (visit && visit.from === i) b *= 1 - 0.28 * span(visit.e, 0.9, 11, 0.4, 4);
    if (visit && visit.to === i) b += 0.32 * span(visit.e, visit.D + 2.2, visit.D + 14, 0.6, 8);
    return b;
  });
  const doorOf = (i: number) => {
    if (!visit) return 0;
    if (visit.from === i) return span(visit.e, 0, 1.9, 0.7, 0.6);
    if (visit.to === i) return span(visit.e, visit.D + 1.0, visit.D + 2.9, 0.5, 0.6);
    return 0;
  };
  c.save();
  if (cp.clip) { c.beginPath(); c.rect(0, 0, cp.clip[0], 1e5); c.rect(cp.clip[1], 0, 1e5, 1e5); c.clip(); }
  const all = lamp.reduce((a, b) => a + b, 0) / lamp.length;
  // a dome of warm light over the camp, on the night's haze
  c.save(); c.globalCompositeOperation = "lighter";
  c.translate(cp.x0 + 18 * s, cp.y0 - 4 * s); c.scale(1, 0.42);
  const dg = c.createRadialGradient(0, 0, 0, 0, 0, 120 * s);
  dg.addColorStop(0, `rgba(255,150,80,${0.1 * all})`); dg.addColorStop(0.5, `rgba(255,140,80,${0.04 * all})`); dg.addColorStop(1, "rgba(255,140,80,0)");
  c.fillStyle = dg; c.fillRect(-120 * s, -120 * s, 240 * s, 240 * s);
  c.restore();
  // the camels at the edge, lit along their backs by the far lantern
  const CS = 23, cs = Math.floor(now / CS), CR = seeded(cs + 5527), lift = CR() < 0.6, who = CR() < 0.5 ? 0 : 1, cat = cs * CS + 2 + CR() * 12, hold = 2.5 + CR() * 3;
  cp.camels.forEach((m, i) => camel(c, m.x, m.y, s, m.dir, lift && who === i ? span(now - cat, 0, 1.2 + hold, 1.2, 1.6) : 0, lamp[0] * 0.8, now, m.p));
  // the tents, the far one first
  const shadowUp = visit && visit.from === 1 ? span(visit.e, -0.6, 2.4, 0.9, 1.0) : 0;
  tents.forEach((T, i) => drawTent(c, T, lamp[i], doorOf(i), s, i === 1 ? shadowUp : -1));
  // the poles and their lanterns, swinging more when the wind gusts
  c.strokeStyle = "rgba(30,21,32,0.95)"; c.lineWidth = Math.max(0.6, 0.55 * s);
  const lanterns = cp.poles.map((P) => {
    const tx = P.x + P.dir * 2.6 * s, ty = P.y - P.hgt;
    c.beginPath(); c.moveTo(P.x, P.y); c.lineTo(P.x, ty); c.lineTo(tx, ty); c.stroke();
    const th = (0.04 + 0.22 * wind) * Math.sin(now * 2.2 + P.p) + 0.12 * (wind - 0.2) * P.dir;
    const lx = tx + Math.sin(th) * 1.8 * s, ly = ty + Math.cos(th) * 1.8 * s;
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(lx, ly); c.stroke();
    return { x: lx, y: ly + 0.8 * s, gy: P.y, b: ease((t - 1.6) / 0.6) * (0.85 + 0.08 * Math.sin(now * 9.1 + P.p) + 0.07 * Math.sin(now * 3.3 + P.p * 3)) };
  });
  // the man with the lantern, out in the open between the tents
  let walker: { x: number; y: number; dir: number; bob: number; a: number; lx: number; ly: number } | null = null;
  if (visit && visit.e > 0.9 && visit.e < visit.D + 2.2) {
    const { e, A, B, D } = visit, dir = Math.sign(B - A) || 1;
    const k = clamp01((e - 1.4) / D), p = k < 0.08 ? k * k / 0.16 : k > 0.92 ? 1 - (1 - k) * (1 - k) / 0.16 : k - 0.04;
    const x = lerp(A, B, p / 0.96), step = Math.abs(x - A) / (1.5 * s);
    const fwd = span(e, 1.0, D + 1.9, 0.5, 0.5);
    const a = span(e, 0.9, D + 2.15, 0.3, 0.35);
    const bob = Math.abs(Math.sin(step * Math.PI)) * 0.3 * s * (k > 0 && k < 1 ? 1 : 0);
    const y = cp.ground(x) + 2 * s * fwd;
    const sw = Math.sin(step * Math.PI * 0.5) * 0.45 * s;
    walker = { x, y, dir, bob, a, lx: x + dir * 1.25 * s + sw * 0.4, ly: y - 2.2 * s - bob * 0.5 + Math.abs(sw) * 0.2 };
  }
  if (walker) figure(c, walker.x, walker.y, s, walker.dir, walker.bob, walker.a, 1);
  // the fire, and the man who sits at it (he leans in to feed it)
  const fd = feedAt(now), lean = fd.fed ? span(now - fd.at, -0.9, 0.5, 0.5, 0.7) : 0;
  const fb = t > 1 ? campFire(c, cp.fire.x, cp.fire.y, u, now, wind) : 0;
  {
    const x = cp.fire.x + 4.2 * s, y = cp.fire.y + 0.3 * s;
    c.fillStyle = "rgba(22,15,24,0.95)";
    c.beginPath(); c.moveTo(x - 1.9 * s, y); c.quadraticCurveTo(x - 1.6 * s - lean * s, y - 3.4 * s, x - 0.4 * s - lean * 1.1 * s, y - 3.9 * s + lean * 0.5 * s);
    c.quadraticCurveTo(x + 1.0 * s, y - 3.6 * s, x + 1.6 * s, y); c.closePath(); c.fill();
    const hx = x - 0.6 * s - lean * 1.6 * s, hy = y - 4.8 * s + lean * 1.1 * s;
    c.beginPath(); c.arc(hx, hy, 0.85 * s, 0, 6.283); c.fill();
    if (fb > 0) {
      c.strokeStyle = `rgba(255,150,80,${0.5 * Math.min(1, fb)})`; c.lineWidth = Math.max(0.5, 0.45 * s);
      c.beginPath(); c.moveTo(x - 1.9 * s, y - 0.2 * s); c.quadraticCurveTo(x - 1.6 * s - lean * s, y - 3.4 * s, x - 0.4 * s - lean * 1.1 * s, y - 3.9 * s + lean * 0.5 * s); c.stroke();
      c.beginPath(); c.arc(hx, hy, 0.85 * s, Math.PI * 0.6, Math.PI * 1.4); c.stroke();
    }
  }
  // light: the tents' halos, the lanterns, the walker's lantern
  c.globalCompositeOperation = "lighter";
  tents.forEach((T, i) => tentGlow(c, T, lamp[i], doorOf(i), s));
  for (const L of lanterns) lanternLight(c, L.x, L.y, s, L.b, L.gy);
  if (walker) lanternLight(c, walker.lx, walker.ly, s, walker.a * (0.9 + 0.1 * Math.sin(now * 13)), walker.y);
  c.restore();
}

/** A veil of sand the gust lifts off a crest and streams east, and the grains hopping along under it. */
function sandVeil(c: C, veils: { x0: number; x1: number; lim: number; yAt: (x: number) => number }[], s: number, now: number) {
  const G = gustAt(now);
  if (!G.go) return;
  const e = now - G.at;
  if (e < 0 || e > 8) return;
  const V = veils[G.side], Q = seeded(G.slot * 31 + 5);
  // (it stays behind the obelisk it blows towards)
  c.save(); c.beginPath(); c.rect(0, 0, V.lim, 1e5); c.clip();
  // the veil: thin plumes off the crest, flowing, longer and brighter as the gust peaks
  c.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const x0 = lerp(V.x0, V.x1, (i + Q()) / 9), lag = Q() * 0.8, Lw = (30 + Q() * 40) * s, lift = (4 + Q() * 7) * s, ph = Q() * 6.28;
    const g = clamp01(G.g === 0 ? 0 : (e - lag) < 0 ? 0 : gustAt(now - lag).g);
    if (g <= 0.02) continue;
    const y0 = V.yAt(x0), n = 9;
    for (let j = 0; j < n; j++) {
      const s0 = j / n, s1 = (j + 1) / n;
      const pt = (q: number) => [x0 + q * Lw * (0.4 + 0.6 * g), y0 - lift * Math.sqrt(q) * g + Math.sin(q * 5 + ph + now * 1.5) * 1.2 * s * q] as const;
      const [ax, ay] = pt(s0), [bx, by] = pt(s1);
      const flow = 0.6 + 0.4 * Math.sin(s0 * 9 - now * 7 + ph);
      c.strokeStyle = `rgba(226,198,168,${0.17 * g * flow * (1 - s0) * Math.min(1, s0 * 5 + 0.2)})`;
      c.lineWidth = (1 + s0 * 3.4) * s;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    }
  }
  c.lineCap = "butt";
  // grains hopping downwind under it
  for (let i = 0; i < 36; i++) {
    const x = lerp(V.x0, V.x1, Q()), born = 0.3 + (Q() + Q()) * 2, hop = 0.35 + Q() * 0.3, dx = (8 + Q() * 10) * s, hh = (1 + Q() * 2.5) * s;
    const a = e - born; if (a <= 0 || a >= hop * 3) continue;
    const n = Math.floor(a / hop), f = a / hop - n;
    c.fillStyle = `rgba(240,214,182,${0.5 * (1 - a / (hop * 3))})`;
    c.fillRect(x + (n + f) * dx, V.yAt(x + (n + f) * dx) - Math.sin(Math.PI * f) * hh * (1 - n * 0.3), Math.max(1, 0.7 * s), Math.max(1, 0.7 * s));
  }
  c.restore();
}

/** The crests the wind and the jackal use: the near dune left of the west obelisk, the foreground dune right of the
 *  menu, and the skyline between the west obelisk and the pyramid. */
function crestsAt(w: number, h: number, G: Geo, u: number) {
  const s = h / 900, near = duneCurve(53, h * (HORIZON + 0.072), h * 0.011, w).yAt, fore = duneCurve(71, h * (HORIZON + 0.105), h * 0.016, w).yAt;
  const d11 = duneCurve(11, h * (HORIZON + 0.004), h * 0.006, w).yAt, d23 = duneCurve(23, h * (HORIZON + 0.015), h * 0.007, w).yAt;
  const left = { x0: w * 0.02, x1: G.west.x - 34 * s, lim: G.west.x - 14 * s, yAt: near }, right = { x0: G.cx + u * 210, x1: G.east.x - 40 * s, lim: G.east.x - 16 * s, yAt: fore };
  return { s, veils: [left, right], jackal: { x0: G.west.x + 34 * s, x1: G.cx - G.half - 14 * s, yAt: (x: number) => Math.min(d11(x), d23(x)) } };
}

/** A jackal on the skyline under the beam: up over the crest, a trot, a pause to look at the crystal, and back over. */
function jackal(c: C, J: { x0: number; x1: number; yAt: (x: number) => number }, s: number, now: number) {
  const SLOT = 47, slot = Math.floor(now / SLOT), R = seeded(slot + 2741);
  const go = R() < 0.7 || slot === 0, at = slot === 0 ? 11 : slot * SLOT + 2 + R() * (SLOT - 18);
  if (!go) return;
  const e = now - at;
  if (e < 0 || e > 14) return;
  const xa = J.x0, xm = lerp(J.x0, J.x1, 0.62 + R() * 0.3), look = 2.2 + R() * 1.2, v = 9 * s;
  s *= 0.72;
  const t1 = (xm - xa) / v + 0.4;             // trotting in, slowing to a stop
  const t2 = t1 + look, t3 = t2 + 0.45;       // looking; turning
  let x: number, dir = 1, gait = 1, up = 0, turn = 0, sink = 0;
  if (e < t1) { const k = e / t1; x = lerp(xa, xm, k < 0.85 ? k / 0.85 * 0.92 : 0.92 + 0.08 * easeOut((k - 0.85) / 0.15)); gait = k < 0.85 ? 1 : 1 - (k - 0.85) / 0.15; sink = 1 - ease(e / 0.8); }
  else if (e < t2) { x = xm; gait = 0; const k = (e - t1) / look; up = ease(k / 0.2) * (1 - ease((k - 0.85) / 0.15)); turn = ease((k - 0.15) / 0.2) * (1 - ease((k - 0.75) / 0.2)); }
  else if (e < t3) { x = xm; gait = 0; dir = (e - t2) / 0.45 < 0.5 ? 1 : -1; }
  else { const k = e - t3; x = xm - k * v * Math.min(1, k / 0.4); dir = -1; sink = ease((k - 2.2) / 1.1); if (sink >= 1) return; }
  const flip = e >= t2 && e < t3 ? Math.cos(Math.PI * (e - t2) / 0.45) : dir;
  const y = J.yAt(x);
  c.save();
  // hidden behind the crest when it goes down the far side
  c.beginPath(); c.moveTo(x - 30 * s, y - 40 * s);
  for (let i = -30; i <= 30; i += 5) c.lineTo(x + i * s, J.yAt(x + i * s) + 0.6 * s);
  c.lineTo(x + 30 * s, y - 40 * s); c.closePath(); c.clip();
  c.translate(x, y + sink * 12 * s); c.scale(s * (Math.abs(flip) < 0.15 ? 0.15 * Math.sign(flip || 1) : flip), s);
  // the legs go by the ground covered, so the feet never slide
  const ph = (e < t3 ? Math.abs(x - xa) : 2 * Math.abs(xm - xa) - Math.abs(x - xa)) / (7.6 * s) * Math.PI * 2, bob = gait * Math.abs(Math.sin(ph)) * 0.35;
  c.fillStyle = "#0e0910"; c.strokeStyle = "#0e0910"; c.lineCap = "round";
  // legs in a trot: the diagonal pairs together
  c.lineWidth = 0.85;
  for (const [hx, off] of [[3.6, 0], [-3.4, Math.PI], [3.0, Math.PI], [-4.0, 0]] as const) {
    const sw = Math.sin(ph + off) * 1.9 * gait, lift = Math.max(0, Math.cos(ph + off)) * 1.1 * gait;
    c.beginPath(); c.moveTo(hx, -5.2 - bob); c.lineTo(hx + sw * 0.5, -2.6 - lift * 0.6); c.lineTo(hx + sw, -lift); c.stroke();
  }
  // body, the bushy tail carried low, the neck, the head with its tall ears
  c.beginPath(); c.ellipse(0, -6 - bob, 5.2, 2.1, -0.04, 0, 6.283); c.fill();
  c.lineWidth = 1.5; c.beginPath(); c.moveTo(-4.8, -6.6 - bob); c.quadraticCurveTo(-7.4, -5.6 - bob, -8.6, -3.4 - bob); c.stroke();
  const hx = 6.6 - up * 0.4, hy = -8.2 - up * 1.6 - bob;
  c.lineWidth = 2.1; c.beginPath(); c.moveTo(3.8, -6.6 - bob); c.lineTo(hx - 0.6, hy + 0.6); c.stroke();
  c.beginPath(); c.arc(hx, hy, 1.25, 0, 6.283); c.fill();
  const sn = 2.6 * (1 - 0.65 * turn);
  c.beginPath(); c.moveTo(hx + 0.4, hy - 0.9); c.lineTo(hx + 0.5 + sn, hy + 0.35 + up * 0.2); c.lineTo(hx + 0.2, hy + 1.0); c.closePath(); c.fill();
  for (const ex of [-0.5, 0.45 - turn * 0.5]) { c.beginPath(); c.moveTo(hx + ex - 0.5, hy - 0.7); c.lineTo(hx + ex + 0.05, hy - 2.9 - up * 0.4); c.lineTo(hx + ex + 0.6, hy - 0.8); c.closePath(); c.fill(); }
  // the obelisk's red light along its back and ears
  c.strokeStyle = "rgba(255,110,90,0.5)"; c.lineWidth = 0.5;
  c.beginPath(); c.ellipse(0, -6 - bob, 5.2, 2.1, -0.04, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
  c.beginPath(); c.arc(hx, hy, 1.25, Math.PI * 1.1, Math.PI * 1.7); c.stroke();
  c.lineCap = "butt";
  c.restore();
}

/** Now and then the wind has loosened sand in a joint of the lit face, and a thin stream of it slips down a few courses. */
function sandTrickle(c: C, G: Geo, u: number, now: number) {
  const SLOT = 19, slot = Math.floor(now / SLOT), R = seeded(slot + 9021);
  if (R() > 0.7) return;
  const at = slot * SLOT + 1 + R() * (SLOT - 9), life = 3.2 + R() * 2.2, k = now - at;
  if (k < 0 || k > life + 4) return;
  const { cx, apex, base, half, ridge, capF } = G, H = base - apex, N = 27;
  const f = capF + ((1 - capF) * (6 + Math.floor(R() * 11))) / N, ch = (H * (1 - capF)) / N;
  const lx = cx - half * f, x0 = lx + (cx + ridge * f - lx) * (0.12 + R() * 0.55), y0 = apex + H * f;
  const px = Math.max(1, u * 0.9);
  for (let j = 0; j * 0.06 < life; j++) {
    const e = j * 0.06;
    if (e > k) break;
    const Q = seeded(slot * 4099 + j);
    // a trickle: it starts thin, runs, and thins out again
    if (Q() > 0.15 + 0.85 * Math.sin((Math.PI * e) / life)) continue;
    const v = u * (24 + Q() * 16), stop = ch * (1.6 + Q() * 3.6), a = k - e;
    const d = Math.min(a * v, stop), rest = a - stop / v;
    const fade = rest > 0 ? 1 - rest / 1.4 : 1;
    if (fade <= 0) continue;
    // each ledge it drops from throws it a little wider
    const x = x0 + (Q() - 0.5) * u * 1.4 + (Q() - 0.5) * u * 1.6 * (d / ch);
    c.fillStyle = Q() < 0.18 ? `rgba(64,40,18,${0.55 * fade})` : `rgba(255,232,186,${0.6 * fade})`;
    c.fillRect(x, y0 + d, px, px);
  }
}

/** A bat out hunting, crossing the light of the capstone; on some nights it swoops at the crystal's moth. */
function batAt(G: Geo, u: number, now: number) {
  const SLOT = 37, slot = Math.floor(now / SLOT), R = seeded(slot + 4008);
  if (R() > 0.6) return null;
  const at = slot * SLOT + 4 + R() * (SLOT - 14), dur = 6.5 + R() * 2, k = (now - at) / dur;
  if (k <= 0 || k >= 1) return null;
  const dir = R() < 0.5 ? 1 : -1, dive = R() < 0.4;
  const yb = G.apex + (G.base - G.apex) * (0.04 + R() * 0.13), p1 = R() * 6.28, p2 = R() * 6.28;
  const x = G.cx + dir * G.half * 1.7 * (k * 2 - 1) + Math.sin(k * 9 + p1) * u * 14;
  const swoop = dive ? bump(k, 0.5, 0.2) : 0;
  const y = yb + (Math.sin(k * 7 + p2) * u * 16 + Math.sin(k * 23 + p1) * u * 4) * (1 - swoop) + (G.py - u * 26 - yb) * swoop;
  return { x, y, swoop };
}

function drawBat(c: C, x: number, y: number, u: number, now: number, glow: number) {
  const flap = Math.sin(now * 50), s = u * 4.4;
  c.fillStyle = "rgba(7,5,10,0.92)";
  for (const side of [-1, 1]) {
    c.beginPath(); c.moveTo(x, y - s * 0.05);
    c.quadraticCurveTo(x + side * s * 0.5, y - s * (0.3 + 0.55 * flap), x + side * s, y + s * (0.05 - 0.6 * flap));
    c.quadraticCurveTo(x + side * s * 0.62, y + s * 0.02, x + side * s * 0.45, y + s * 0.2);
    c.quadraticCurveTo(x + side * s * 0.25, y + s * 0.08, x, y + s * 0.22);
    c.closePath(); c.fill();
  }
  c.beginPath(); c.ellipse(x, y + s * 0.06, s * 0.14, s * 0.24, 0, 0, 6.283); c.fill();
  // down by the crystal its belly takes the ember light
  if (glow > 0.02) {
    c.fillStyle = rgba(EMBER, 0.45 * glow);
    c.beginPath(); c.ellipse(x, y + s * 0.16, s * 0.1, s * 0.12, 0, 0, 6.283); c.fill();
  }
}

/**
 * The moth the crystal has drawn in out of the dark, circling its light. When a bat comes down on it, it folds its
 * wings and drops towards the sand, as moths do, then climbs back to the light.
 */
function mothAt(G: Geo, u: number, now: number, t: number) {
  const arrive = ease((t - 5) / 5);
  if (arrive <= 0) return null;
  const a = now * 2.3 + Math.sin(now * 0.71) * 1.1 + Math.sin(now * 0.29) * 0.6;
  const far = 1 + 9 * (1 - arrive);
  const rx = u * (50 + 12 * Math.sin(now * 0.23)) * far, ry = u * (22 + 6 * Math.sin(now * 0.37)) * Math.min(far, 3);
  // it hears the bat a moment before the bat arrives
  const fear = batAt(G, u, now + 0.3)?.swoop ?? 0;
  const x = G.px + Math.cos(a) * rx + Math.sin(now * 13.1) * u * 1.2 * (1 - fear);
  const y = G.py - u * 5 + Math.sin(a * 1.31 + 0.5) * ry + Math.sin(now * 10.3) * u * 1.2 + fear * u * 44;
  return { x, y, behind: Math.sin(a) < 0, fear, arrive };
}

function drawMoth(c: C, m: NonNullable<ReturnType<typeof mothAt>>, G: Geo, u: number, now: number) {
  // against the glow it is a dark fleck; the side towards the crystal catches the light
  const lit = clamp01(1 - Math.hypot(m.x - G.px, m.y - G.py) / (u * 120));
  const open = m.fear > 0.3 ? 0.2 : 0.3 + 0.7 * Math.abs(Math.sin(now * 38));
  const s = u * 1.7, side = m.x < G.px ? 1 : -1;
  c.fillStyle = `rgba(34,20,16,${0.8 * m.arrive})`;
  for (const k of [-1, 1]) {
    c.beginPath(); c.ellipse(m.x + k * s * 0.5 * open, m.y, s * 0.65 * open + u * 0.35, s * 0.45, k * 0.5, 0, 6.283); c.fill();
  }
  c.fillStyle = `rgba(255,214,180,${(0.25 + 0.6 * lit) * m.arrive})`;
  c.beginPath(); c.arc(m.x + side * s * 0.35, m.y - s * 0.1, Math.max(0.5, u * 0.55), 0, 6.283); c.fill();
}

export class TitleScene implements Scene {
  private menu!: Menu;
  private main!: Menu;
  private credits = false;
  private creditsAt = 0;
  private born = -1;
  /** The small things for whoever lingers (eggs.ts). */
  private eggs = new TitleEggs();
  private land: { key: string; cv: HTMLCanvasElement; G: Geo; camp: Camp; crests: ReturnType<typeof crestsAt> } | null = null;

  constructor() {
    this.build();
    // ?credits and ?settings open those panels directly: for screenshots and checks
    if (isDevBuild() && location.search.includes("credits")) { this.credits = true; this.creditsAt = -9; }
    if (isDevBuild() && location.search.includes("settings")) {
      this.menu = settingsMenu(() => (this.menu = this.main));
      const page = new URLSearchParams(location.search).get("settings");
      if (page && !this.menu.page) { this.menu.index = +page; this.menu.key("Enter"); }
    }
  }

  private build() {
    const started = Object.keys(save.solved).length > 0 || !!save.last;
    const any = slots().some((x) => x.started);
    const items = [];
    if (started) items.push({ label: tk("Continue"), select: () => app.go(new MapScene()) });
    // with nothing saved anywhere, Begin starts in the first slot; otherwise the saves are chosen from their list
    if (any) items.push({ label: tk("Saves"), select: () => this.openSlots(save.slot ?? 0) });
    // i18n: title menu: start a new game (when there is no progress yet)
    else items.push({ label: tk("Begin"), select: () => { useSlot(0); app.go(new IntroScene()); } });
    items.push({ label: tk("Settings"), select: () => (this.menu = settingsMenu(() => (this.menu = this.main))) });
    // dev builds only: the testing page, a level up from Settings (plain English, never translated)
    if (isDevBuild()) items.push({ label: "Developer", select: () => (this.menu = settingsMenu(() => (this.menu = this.main), [], "developer")) });
    items.push({ label: tk("Credits"), select: () => { this.credits = true; this.creditsAt = app.now; } });
    if ((window as any).vyse?.quit) items.push({ label: tk("Quit"), select: () => (window as any).vyse.quit() });
    this.main = this.menu = new Menu(items);
  }

  /** The list of saves, with the card for slot `at` chosen. */
  private openSlots(at: number) {
    const holder = new Menu([]);
    holder.page = new SlotsPage((i, s) => this.slotMenu(i, s), () => { this.build(); }, at);
    this.menu = holder;
  }
  /** What to do with one save: an empty one begins at once. */
  private slotMenu(i: number, s: SlotInfo) {
    if (!s.started) { useSlot(i); app.go(new IntroScene()); return; }
    // i18n: the heading of the menu for one save slot: Save 1, Save 2 ...
    const title = tl("Save {n}", { n: i + 1 });
    this.menu = new Menu([
      { label: tk("Continue"), select: () => { useSlot(i); app.go(new MapScene()); } },
      {
        label: tk("Erase"), select: () => {
          this.menu = new Menu([
            { label: tk("Keep it"), select: () => this.openSlots(i) },
            { label: tk("Erase"), select: () => { eraseSlot(i); audio.sfx("erase"); this.openSlots(i); } },
          // i18n: asked before a save slot is emptied
          ], tk("Erase this save?"));
        },
      },
      { label: tk("Back"), select: () => this.openSlots(i) },
    ], title);
  }

  enter() { this.born = app.now; }

  key(code: string) {
    this.eggs.stir(app.now);
    if (this.credits) { this.credits = false; audio.sfx("back"); return; }
    if (code === "Escape" && this.menu !== this.main && !this.menu.page) { this.menu = this.main; audio.sfx("back"); return; }
    this.menu.key(code);
  }
  click(x: number, y: number) {
    this.eggs.stir(app.now);
    if (this.credits) { this.credits = false; return; }
    this.menu.click(x, y, app.w);
  }
  hover(x: number, y: number) { this.eggs.stir(app.now); if (!this.credits) this.menu.hover(x, y); }
  wheel(dy: number) { this.eggs.stir(app.now); if (!this.credits) this.menu.wheel(dy); }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    const u = app.u;
    const t = now - this.born;
    const key = `${w}x${h}`;
    if (!this.land || this.land.key !== key) { const G = geometry(w, h); this.land = { key, cv: buildLand(w, h, G), G, camp: campAt(w, h, G, u), crests: crestsAt(w, h, G, u) }; }
    const G = this.land.G;
    const { cx, apex, base, half, ridge, rise, capF, px, py } = G;
    const H = base - apex;

    drawSky(c, w, h, now, 1, HORIZON + 0.01);
    // the gap the two far pyramids leave on the skyline (see far() above)
    const gap = { x: cx - half * 1.785 + h * 0.0076, y: h * (HORIZON + 0.006), r: h * 0.0215 };
    this.eggs.sky(c, w, h, u, now, t, gap);

    // ---- the halo of the capstone, breathing
    const wake = ease(t / 2.2);
    const breath = 0.5 + 0.5 * Math.sin(now * 0.9);
    const hy = apex + H * capF * 0.6;
    {
      const r = u * (215 + 22 * breath);
      const g = c.createRadialGradient(cx, hy, 0, cx, hy, r);
      g.addColorStop(0, rgba(TEAL, (0.62 + 0.12 * breath) * wake)); g.addColorStop(0.22, rgba(TEAL, (0.32 + 0.07 * breath) * wake));
      g.addColorStop(0.55, rgba(TEAL, 0.1 * wake)); g.addColorStop(1, rgba(TEAL, 0));
      c.fillStyle = g; c.fillRect(cx - r, hy - r, r * 2, r * 2);
      // two thin rings drifting outwards
      for (let i = 0; i < 2; i++) {
        const k = ((now * 0.11 + i * 0.5) % 1);
        c.strokeStyle = rgba(TEAL, 0.07 * Math.sin(k * Math.PI) * wake); c.lineWidth = Math.max(1, u);
        c.beginPath(); c.arc(cx, hy, u * (70 + k * 150), 0, 6.283); c.stroke();
      }
    }

    c.drawImage(this.land.cv, 0, 0);
    drawCamp(c, this.land.camp, u, now, t);
    this.eggs.land(c, now, t, this.born, gap, { x: this.land.camp.x0, y: this.land.camp.y0, s: this.land.camp.s });
    if (t > 3) sandTrickle(c, G, u, now);

    // ---- light on the stone and in the air
    const beamIn = easeOut((t - 1.2) / 1.5);
    const met = clamp01((t - 2.55) / 0.5);
    const flick = 0.93 + 0.05 * Math.sin(now * 5.3) + 0.02 * Math.sin(now * 13.7);
    const pulse = 0.5 + 0.5 * Math.sin(now * 2.4);
    c.save();
    c.globalCompositeOperation = "lighter";

    // the capstone: its sign, the seam under it, a glint at the very tip
    {
      const capH = H * capF;
      const chw = half * capF;
      const ga = (0.75 + 0.25 * breath) * wake;
      c.strokeStyle = rgba(TEAL, 0.95 * ga); c.lineWidth = Math.max(1, u * 1.7); c.lineCap = "round";
      c.shadowColor = TEAL; c.shadowBlur = u * (8 + 6 * breath);
      const gx = cx - chw * 0.14;
      c.beginPath(); c.moveTo(gx, apex + capH * 0.36); c.lineTo(gx, apex + capH * 0.84);
      c.moveTo(gx - chw * 0.4, apex + capH * 0.84); c.lineTo(gx + chw * 0.4, apex + capH * 0.84); c.stroke();
      c.beginPath();
      const sy = apex + capH + u * 5;
      const x0 = cx - chw * 1.03, x1 = cx + ridge * capF * 1.03, x2 = cx + half * 0.96 * capF * 1.03;
      const n = 10;
      for (let i = 0; i <= n; i++) { const xx = x0 + ((x1 - x0) * i) / n, yy = sy + (i % 2 ? -u * 2.4 : u * 2.4); i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); }
      for (let i = 1; i <= 4; i++) { const k = i / 4; c.lineTo(x1 + (x2 - x1) * k, sy - rise * capF * k + (i % 2 ? -u * 2 : u * 2)); }
      c.stroke();
      c.shadowBlur = 0; c.lineCap = "butt";
      // seam light bleeding down the courses
      const sg = c.createLinearGradient(0, sy, 0, sy + u * 46);
      sg.addColorStop(0, rgba(TEAL, 0.2 * ga)); sg.addColorStop(1, rgba(TEAL, 0));
      c.fillStyle = sg;
      c.beginPath(); c.moveTo(x0, sy); c.lineTo(x1, sy); c.lineTo(cx + ridge * (capF + 0.07), sy + u * 46); c.lineTo(cx - half * (capF + 0.07), sy + u * 46); c.closePath(); c.fill();
      // the tip
      const tw = (0.6 + 0.4 * Math.sin(now * 1.7)) * wake;
      const tg = c.createRadialGradient(cx, apex, 0, cx, apex, u * 26);
      tg.addColorStop(0, `rgba(255,255,240,${0.9 * tw})`); tg.addColorStop(0.2, rgba(TEAL, 0.4 * tw)); tg.addColorStop(1, rgba(TEAL, 0));
      c.fillStyle = tg; c.fillRect(cx - u * 26, apex - u * 26, u * 52, u * 52);
      c.strokeStyle = `rgba(230,255,250,${0.55 * tw})`; c.lineWidth = Math.max(1, u * 0.9);
      const sl = u * (16 + 10 * tw);
      c.beginPath(); c.moveTo(cx - sl, apex); c.lineTo(cx + sl, apex); c.moveTo(cx, apex - sl * 0.8); c.lineTo(cx, apex + sl * 0.6); c.stroke();
    }

    // the glow of each beam on the face it crosses
    c.save();
    c.beginPath(); c.moveTo(cx, apex); c.lineTo(cx + half * 0.96, base - rise); c.lineTo(cx + ridge, base); c.lineTo(cx - half, base); c.closePath(); c.clip();
    const wash = (x: number, y: number, r: number, col: string, a: number) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(col, a)); g.addColorStop(0.5, rgba(col, a * 0.35)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    wash(px - u * 70, py + u * 26, u * 190, RED, 0.18 * beamIn * flick);
    wash(px + u * 80, py + u * 22, u * 190, RED, 0.18 * beamIn * flick);
    wash(px, py, u * (120 + 14 * pulse), EMBER, 0.34 * met);
    c.restore();

    // one sentence, both ways out of the crystal: out of the tip to the man, and in at the base from the sign
    c.lineCap = "round";
    const beam = (o: { x: number; y: number }, col: string, seed: number) => {
      const x1 = px + (o.x - px) * beamIn, y1 = py + (o.y - py) * beamIn;
      if (beamIn > 0) {
        for (const [lw, a] of [[u * 30, 0.035], [u * 14, 0.09], [u * 6, 0.3], [u * 2.4, 0.75]] as const) {
          c.strokeStyle = rgba(col, a * flick); c.lineWidth = lw;
          c.beginPath(); c.moveTo(px, py); c.lineTo(x1, y1); c.stroke();
        }
        c.strokeStyle = `rgba(255,244,236,${0.75 * flick})`; c.lineWidth = Math.max(1, u * 0.9);
        c.beginPath(); c.moveTo(px, py); c.lineTo(x1, y1); c.stroke();
        // the running head while the beam is still being drawn
        if (beamIn < 1) wash(x1, y1, u * 26, col, 0.9);
      }
      // its colour on the sand around the foot of the obelisk
      c.save();
      c.translate(o.x, (o as Geo["west"]).foot + u * 4); c.scale(1, 0.2);
      wash(0, 0, u * 150, col, 0.3 * met * flick);
      c.restore();
      // dust drifting through the light
      const len = Math.hypot(px - o.x, py - o.y);
      const nx = -(py - o.y) / len, ny = (px - o.x) / len;
      for (let i = seed; i < DUST.length; i += 2) {
        const d = DUST[i];
        const s = (d.s + now * d.v) % 1;
        if (1 - s > beamIn) continue;
        const off = (d.o * 9 + Math.sin(now * d.f + d.p) * 3) * u;
        const a = Math.pow(0.5 + 0.5 * Math.sin(now * d.f * 1.7 + d.p * 2), 2) * Math.sin(s * Math.PI) * (1 - Math.abs(d.o) * 0.6);
        c.fillStyle = `rgba(255,240,225,${0.75 * a})`;
        c.beginPath(); c.arc(o.x + (px - o.x) * s + nx * off, o.y + (py - o.y) * s + ny * off, Math.max(0.6, d.r * u), 0, 6.283); c.fill();
      }
    };
    beam(G.west, RED, 0);
    beam(G.east, RED, 1);

    // the crystal's own light
    if (met > 0) {
      const r = u * (52 + 8 * pulse);
      const g = c.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(255,240,225,${0.5 * met})`); g.addColorStop(0.14, rgba(EMBER, 0.8 * met)); g.addColorStop(0.5, rgba(EMBER, 0.16 * met)); g.addColorStop(1, rgba(EMBER, 0));
      c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2);
      // the ring of the first touch
      const k = (t - 2.55) / 1.3;
      if (k < 1) {
        c.strokeStyle = rgba(EMBER, 0.7 * (1 - k)); c.lineWidth = Math.max(1, u * 2 * (1 - k));
        c.beginPath(); c.arc(px, py, u * (10 + easeOut(k) * 120), 0, 6.283); c.stroke();
      }
      // sparks that rise from the meeting point
      for (let i = 0; i < 7; i++) {
        const k2 = (now * 0.22 + i / 7) % 1;
        const ang = i * 2.4 + 0.6;
        c.fillStyle = `rgba(255,206,170,${0.7 * met * (1 - k2)})`;
        c.beginPath(); c.arc(px + Math.cos(ang) * u * 26 * k2 + Math.sin(now + i) * u * 3, py - k2 * u * 46 + Math.sin(ang) * u * 8, Math.max(0.6, u * 1.1), 0, 6.283); c.fill();
      }
    }
    c.restore();

    // ---- the first words of the game: VYSE is I
    {
      const said = clamp01((t - 2.6) / 0.4), T = u * 96;
      for (const [o, word] of [[G.west, "VYSE"], [G.east, "I"]] as const) face(c, word, o.x, o.y, u * 46, now, { lit: said > 0.5 ? "red" : undefined, id: 5, flat: true, blank: !save.used.includes("VYSE") });
      const e = { id: 3, kind: "crystal", color: "red", dir: 0, asleep: t < 1.1 } as unknown as Ent;
      const moth = mothAt(G, u, now, t);
      if (moth?.behind) drawMoth(c, moth, G, u, now);
      crystal(c, e, px, py, T, { t: now, alpha: 1, open: 0, speaks: t > 1.1, formed: t > 2.6 ? clamp01(1 - (t - 2.6) / 0.9) : 0 } as Look);
      if (moth && !moth.behind) drawMoth(c, moth, G, u, now);
      const bat = t > 4 ? batAt(G, u, now) : null;
      if (bat) drawBat(c, bat.x, bat.y, u, now, clamp01(1 - Math.hypot(bat.x - px, bat.y - py) / (u * 90)));
    }

    // ---- the wind off a crest, and a jackal in the obelisk's light
    sandVeil(c, this.land.crests.veils, this.land.crests.s, now);
    jackal(c, this.land.crests.jackal, this.land.crests.s, now);

    // ---- small life on the near sand
    desertLife(c, 0, h * 0.735, w, h * 0.1, u, now);

    // ---- a shade under the menu so the words stay clear, then the edges of the frame
    {
      const g = c.createLinearGradient(0, h * 0.7, 0, h);
      g.addColorStop(0, "rgba(5,4,8,0)"); g.addColorStop(0.5, "rgba(5,4,8,0.34)"); g.addColorStop(1, "rgba(5,4,8,0.72)");
      c.fillStyle = g; c.fillRect(0, h * 0.7, w, h * 0.3);
    }
    vignette(c, w, h, 0.55);

    // ---- the name
    c.textBaseline = "middle"; c.textAlign = "left";
    const name = [..."VYSE"];
    const size = u * 84, ty = h * 0.128;
    c.font = `700 ${size}px ${FONT_DISPLAY}`;
    const widths = name.map((ch) => c.measureText(ch).width);
    const settle = easeOut((t - 0.2) / 2.6);
    const sp = u * (44 + (1 - settle) * 16);
    const total = widths.reduce((a, b) => a + b, 0) + sp * (name.length - 1);
    const xs: number[] = [];
    { let x = cx - total / 2; name.forEach((_, i) => { xs.push(x); x += widths[i] + sp; }); }
    const la = name.map((_, i) => ease((t - 0.25 - i * 0.14) / 1.0));
    // a soft dark bed, so the letters hold against the Milky Way
    name.forEach((ch, i) => {
      if (la[i] <= 0) return;
      c.globalAlpha = la[i];
      const y = ty + (1 - easeOut((t - 0.25 - i * 0.14) / 1.0)) * u * 14;
      c.shadowColor = "rgba(0,0,0,0.75)"; c.shadowBlur = u * 10; c.shadowOffsetY = u * 3;
      c.fillStyle = "#3a2a10";
      c.fillText(ch, xs[i], y + u * 2);
      c.shadowOffsetY = 0;
      c.shadowColor = rgba(GOLD, 0.5); c.shadowBlur = u * 30;
      c.fillStyle = goldFill(c, y, size * 0.78);
      c.fillText(ch, xs[i], y);
      c.shadowBlur = 0;
      // a pale edge of light along the top of each letter
      c.strokeStyle = "rgba(255,250,225,0.28)"; c.lineWidth = Math.max(1, u * 0.8);
      c.strokeText(ch, xs[i], y);
    });
    c.shadowBlur = 0; c.shadowOffsetY = 0; c.globalAlpha = 1;
    // a glint that crosses the name now and then
    {
      const period = 7.5, first = 3.3;
      const k = t < first ? -1 : ((t - first) % period) / 1.5;
      if (k >= 0 && k < 1) {
        const gx = cx - total / 2 - u * 120 + (total + u * 240) * ease(k);
        const g = c.createLinearGradient(gx - u * 70, ty - u * 26, gx + u * 70, ty + u * 26);
        g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.42, "rgba(255,248,220,0.25)"); g.addColorStop(0.5, "rgba(255,255,255,0.95)");
        g.addColorStop(0.58, "rgba(255,248,220,0.25)"); g.addColorStop(1, "rgba(255,255,255,0)");
        c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = g;
        name.forEach((ch, i) => c.fillText(ch, xs[i], ty));
        c.restore();
      }
    }
    c.textAlign = "center";
    ornament(c, cx, h * 0.247, u * 210 * easeOut((t - 1.9) / 1.2), u, ease((t - 1.9) / 0.8));

    // ---- the menu, on the dark ground
    // the menu is there at once (the owner wants no wait to choose): only a quick fade, while the scene plays on behind it
    const a3 = ease(t / 0.25);
    if (!this.credits || now - this.creditsAt < 0.4) {
      c.globalAlpha = a3;
      const n = this.menu.items.length;
      const headH = this.menu.title ? u * 76 : 0;
      // a long page closes its lines up rather than run off the foot of the screen
      // the main menu keeps to the sand below the pyramid's foot, closing its lines up when there are many
      const foot = h - u * 46 - app.safe.b, ground = G.base + u * 34;
      const step = this.menu.title ? fitStep(n, h - u * 150 - headH, u * 42, u) : Math.max(u * 26, fitStep(n, foot - ground, u * 42, u));
      let top: number;
      if (this.menu.title) {
        // a page of its own: a plate over the middle of the picture, rising over the title when the page is long
        const hgt = headH + (n - 1) * step;
        top = Math.max(h * 0.3 + u * 50, Math.min(h * 0.62 - hgt / 2, h - u * 86 - hgt));
        if (top + hgt > h - u * 86) top = Math.max(u * 64, h - u * 86 - hgt);
        const half = Math.max(u * 290, this.menu.extent + u * 60);
        c.fillStyle = `rgba(4,5,11,${0.4 * a3})`; c.fillRect(0, 0, w, h);
        panel(c, cx - half, top - u * 52, half * 2, hgt + u * 96, u, a3);
      } else top = foot - (n - 1) * step + (1 - a3) * u * 10;
      c.globalAlpha = a3;
      this.menu.draw(c, cx, top, u, now, dt, step);
      c.globalAlpha = a3;
      c.font = `500 ${u * 10.5}px ${FONT_DISPLAY}`; c.fillStyle = "rgba(206,194,166,0.5)";
      c.textAlign = "left"; c.textBaseline = "middle";
      if (w > u * 900 && !this.menu.page) c.fillText("S O N D E R   T E C H N O L O G I E S", u * 28 + app.safe.l, h - u * 24);
      // the version, in the bottom right corner, in the same quiet type as the maker's name (full screen is in Settings,
      // and the desktop app remembers it between runs)
      if (!this.menu.page && !this.menu.title) {
        c.textAlign = "right";
        c.fillText("V " + __APP_VERSION__.split("").join(" "), w - u * 28 - app.safe.r, h - u * 24);
        c.textAlign = "left";
      }
      c.globalAlpha = 1;
    }

    if (this.credits) this.drawCredits(c, w, h, u, now);
  }

  private drawCredits(c: C, w: number, h: number, u: number, now: number) {
    const k = easeOut((now - this.creditsAt) / 0.45);
    const cx = w / 2, cy = h / 2;
    c.fillStyle = `rgba(4,5,11,${0.9 * k})`; c.fillRect(0, 0, w, h);
    const pw = u * 660, ph = u * 620;
    const x = cx - pw / 2, y = cy - ph / 2 + (1 - k) * u * 14;
    c.globalAlpha = k;
    panel(c, x, y, pw, ph, u, 1);
    c.textAlign = "center"; c.textBaseline = "middle";
    // a small pyramid with its capstone lit
    {
      const py = y + u * 62, s = u * 22;
      c.fillStyle = rgba(GOLD, 0.2);
      c.beginPath(); c.moveTo(cx, py - s); c.lineTo(cx + s * 0.9, py + s * 0.4); c.lineTo(cx - s * 0.9, py + s * 0.4); c.closePath(); c.fill();
      c.strokeStyle = rgba(GOLD, 0.7); c.lineWidth = Math.max(1, u * 1.1); c.stroke();
      c.fillStyle = rgba(TEAL, 0.75 + 0.25 * Math.sin(now * 1.6)); c.shadowColor = TEAL; c.shadowBlur = u * 12;
      c.beginPath(); c.moveTo(cx, py - s); c.lineTo(cx + s * 0.3, py - s * 0.53); c.lineTo(cx - s * 0.3, py - s * 0.53); c.closePath(); c.fill();
      c.shadowBlur = 0;
    }
    c.font = `600 ${u * 32}px ${FONT_DISPLAY}`;
    c.fillStyle = goldFill(c, y + u * 118, u * 30);
    spaced(c, "VYSE", cx, y + u * 118, u * 16);
    ornament(c, cx, y + u * 154, u * 190, u, 1);
    const lines: [string, string][] = [
      [tl("A game by"), "Sonder Technologies"],  // i18n: credits: a heading over a name (the studio)
      [tl("Design"), "John Sondericker III"],  // i18n: credits: a heading over a name (the designer)
      // i18n: credits: Claude is a name
      [tl("Code, art, sound"), tl("Built with Claude")],
      // i18n: in the credits: the typefaces used
      [tl("Type"), "Cinzel · Cormorant Garamond · JetBrains Mono · Space Grotesk"],
      // i18n: in the credits: whose old pictures are pasted into the notebook's scrapbook
      [tl("Scrapbook pictures"), "Vyse & Perring · Roberts & Haghe · Lepsius · Fairland · Perrot & Chipiez · public domain"],
    ];
    lines.forEach(([key, v], i) => {
      const a = ease((now - this.creditsAt - 0.12 - i * 0.07) / 0.4);
      const ly = y + u * 196 + i * u * 66 + (1 - a) * u * 6;
      c.globalAlpha = k * a;
      c.font = `500 ${u * 11.5}px ${FONT_DISPLAY}`; c.fillStyle = rgba("#7fd9cc", 0.9);
      const head = upper(key);
      spaced(c, head, cx, ly, u * 3.4 * fit(c, head, pw - u * 60, u * 3.4));
      // the picture credits are a long list of names: set smaller
      body(c, u, i === 4 ? 17 : 25); c.fillStyle = "#efe2c6";
      fillFit(c, v, cx, ly + u * 27, pw - u * 60);
    });
    c.globalAlpha = k * ease((now - this.creditsAt - 0.5) / 0.5);
    c.strokeStyle = rgba(GOLD, 0.18); c.lineWidth = Math.max(1, u);
    c.beginPath(); c.moveTo(cx - u * 240, y + ph - u * 98); c.lineTo(cx + u * 240, y + ph - u * 98); c.stroke();
    body(c, u, 19, true); c.fillStyle = "rgba(232,218,190,0.78)";
    // i18n: in quotes at the foot of the credits; it echoes the Apex, the last room, whose last move is to step out of the light
    fillFit(c, tl("“The first lesson is the last move: step out of the light.”"), cx, y + ph - u * 66, pw - u * 50);
    c.globalAlpha = k * (0.45 + 0.25 * Math.sin(now * 2.4));
    c.font = `500 ${u * 10}px ${FONT_DISPLAY}`; c.fillStyle = "#c8bca0";
    spaced(c, upper(tl("Press any key")), cx, y + ph - u * 28, u * 4);
    c.globalAlpha = 1;
  }
}
