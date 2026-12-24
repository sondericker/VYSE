// The opening: Giza, 1837. VYSE blasts his way into the Great Pyramid and finds the first chamber.
// No words but the place and the year, and at the very end the one the light gives him.
// A shadow play: he and the desert's creatures are silhouettes against a painted dusk, rim-lit by the
// nearest light. Everything is drawn in a 1280 x 800 stage, scaled to the window. Any key skips it.
import { app } from "../app";
import { audio } from "../audio/audio";
import { TIERS } from "../levels";
import { BEAM, FONT_DISPLAY, FONT_TEXT, rgba, rng } from "../render/theme";
import { C, Scene, clamp01, ease, easeOut, fillFit, fit, goldFill, makeCanvas, spaced, vignette } from "./common";
import { t as tl, upper } from "../i18n";
import { PlayScene } from "./play";
import { crystal, face, spark } from "../render/pieces";
import { drawMouse } from "../render/creatures";
import { actor } from "../render/critters/scenes";
import { glow, type Look } from "../render/sprites";
import type { Ent } from "../core/sim";
import {
  INK, type Placed, type Pose, type Rim, bird, camel, drawHat, drawVyse, jackal, kegRolling, kegStanding, layer, moon, palm, perched, stars,
  strideRate, torchFlame,
} from "../render/introArt";

const END = 25.2;            // seconds: the scene hands over to the first chamber here
const CUT2 = 5, CUT3 = 16.3; // the cuts between the shots
const GROUND = 640;
const TAU = Math.PI * 2;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** A spring settling: starts at 1, wobbles, comes to rest at 0. */
const spring = (a: number, f = 18, d = 6) => (a < 0 ? 0 : Math.exp(-a * d) * Math.cos(a * f));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

// ---------------------------------------------------------------- shot one's world

/** The near dune's crest, which he walks along. */
const crest = (x: number) => 652 - 9 * Math.sin((x + 120) / 230) - 4 * Math.sin(x / 83 + 1);
const HORIZON = 606;

export function paintDuskSky(g: C, horizon: number, sunX: number) {
  const sky = g.createLinearGradient(0, 0, 0, horizon + 10);
  sky.addColorStop(0, "#0a0a23"); sky.addColorStop(0.3, "#1c1946"); sky.addColorStop(0.52, "#44285c");
  sky.addColorStop(0.7, "#8c4468"); sky.addColorStop(0.83, "#d6705c"); sky.addColorStop(0.93, "#f5a865"); sky.addColorStop(1, "#ffdc9c");
  g.fillStyle = sky; g.fillRect(-60, -60, 1400, horizon + 70);
  g.fillStyle = "#ffdc9c"; g.fillRect(-60, horizon + 9, 1400, 860 - horizon);
  // where the sun went down
  const sun = g.createRadialGradient(sunX, horizon + 10, 0, sunX, horizon + 10, 560);
  sun.addColorStop(0, "rgba(255,226,160,0.7)"); sun.addColorStop(0.25, "rgba(255,170,110,0.3)"); sun.addColorStop(1, "rgba(255,140,110,0)");
  g.fillStyle = sun; g.fillRect(-60, -60, 1400, horizon + 70);
  // long thin clouds, lit from underneath
  const R = rng(horizon);
  for (let i = 0; i < 7; i++) {
    const cx = R() * 1300, cy = horizon - 90 - R() * 150, w = 140 + R() * 220, h = 4 + R() * 6;
    const cg = g.createLinearGradient(0, cy - h * 2, 0, cy + h);
    cg.addColorStop(0, "rgba(120,70,120,0)"); cg.addColorStop(0.6, `rgba(255,${150 + Math.round(R() * 40)},130,${0.25 + R() * 0.2})`); cg.addColorStop(1, "rgba(255,200,160,0.05)");
    g.fillStyle = cg;
    for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(cx + (j - 1.5) * w * 0.3 + R() * 20, cy + (R() - 0.5) * h, w * (0.3 + R() * 0.25), h * (0.7 + R() * 0.6), 0, 0, TAU); g.fill(); }
  }
}

/** A pyramid on the horizon: west face in the afterglow, east face in violet shadow, hazed with distance. */
export function paintPyramid(g: C, ax: number, ay: number, half: number, by: number, haze: number) {
  const ridge = ax + half * 0.22;
  const lit = g.createLinearGradient(ax - half, by, ax, ay);
  lit.addColorStop(0, "#f2ad7c"); lit.addColorStop(0.55, "#cc6e5e"); lit.addColorStop(1, "#9a4a5a");
  g.fillStyle = lit; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ridge, by); g.lineTo(ax - half, by); g.closePath(); g.fill();
  const dark = g.createLinearGradient(ridge, by, ax + half, ay);
  dark.addColorStop(0, "#4a2c58"); dark.addColorStop(1, "#2c1a42");
  g.fillStyle = dark; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + half, by); g.lineTo(ridge, by); g.closePath(); g.fill();
  // courses, and the odd missing casing stone
  g.save(); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + half, by); g.lineTo(ax - half, by); g.closePath(); g.clip();
  const step = Math.max(5, half / 30);
  g.lineWidth = 1;
  for (let y = ay + step; y < by; y += step) {
    const f = (y - ay) / (by - ay);
    g.strokeStyle = "rgba(60,24,40,0.22)"; g.beginPath(); g.moveTo(ax - half * f, y); g.lineTo(ax + half * f, y); g.stroke();
    g.strokeStyle = "rgba(255,210,170,0.08)"; g.beginPath(); g.moveTo(ax - half * f, y + 1); g.lineTo(ridge + (ax - ridge) * (1 - f), y + 1); g.stroke();
  }
  // haze: the farther, the more it is the colour of the air near the ground
  const hz = g.createLinearGradient(0, ay, 0, by);
  hz.addColorStop(0, `rgba(200,110,120,${haze * 0.45})`); hz.addColorStop(0.7, `rgba(240,150,120,${haze * 0.5})`); hz.addColorStop(1, `rgba(255,200,150,${0.12 + haze * 0.6})`);
  g.fillStyle = hz; g.fillRect(ax - half, ay, half * 2, by - ay);
  g.restore();
  // the sunset catches the west edge
  g.strokeStyle = "rgba(255,214,160,0.6)"; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(ax - half, by); g.lineTo(ax, ay); g.stroke();
}

function paintShot1Far(g: C) {
  paintPyramid(g, 1180, 335, 250, HORIZON, 0.45);       // Khafre, behind
  paintPyramid(g, 760, 278, 330, HORIZON, 0.12);        // Khufu, the Great one
  paintPyramid(g, 300, 470, 120, HORIZON, 0.55);        // Menkaure
  for (const [x, hh] of [[140, 40], [190, 34], [232, 28]]) paintPyramid(g, x, HORIZON - hh, hh * 1.1, HORIZON, 0.75);
}

function paintShot1Mid(g: C) {
  const top = (x: number) => 610 + 9 * Math.sin(x / 170) + 6 * Math.sin(x / 61 + 2);
  const dg = g.createLinearGradient(0, 600, 0, 700);
  dg.addColorStop(0, "#56304e"); dg.addColorStop(1, "#24142a");
  g.fillStyle = dg; g.beginPath(); g.moveTo(-100, 800);
  for (let x = -100; x <= 1600; x += 10) g.lineTo(x, top(x));
  g.lineTo(1600, 800); g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,190,150,0.32)"; g.lineWidth = 1.2; g.beginPath();
  for (let x = -100; x <= 1600; x += 10) x === -100 ? g.moveTo(x, top(x)) : g.lineTo(x, top(x));
  g.stroke();
}

function paintShot1Near(g: C) {
  const fg = g.createLinearGradient(0, 630, 0, 760);
  fg.addColorStop(0, "#241426"); fg.addColorStop(0.3, "#170c18"); fg.addColorStop(1, "#0b060b");
  g.fillStyle = fg; g.beginPath(); g.moveTo(-100, 820);
  for (let x = -100; x <= 1500; x += 6) g.lineTo(x, crest(x));
  g.lineTo(1500, 820); g.closePath(); g.fill();
  // the sky's last light along the crest
  g.strokeStyle = "rgba(255,196,150,0.5)"; g.lineWidth = 1.4; g.beginPath();
  for (let x = -100; x <= 1500; x += 6) x === -100 ? g.moveTo(x, crest(x)) : g.lineTo(x, crest(x));
  g.stroke();
  // ripples the wind left in the sand
  g.strokeStyle = "rgba(255,170,150,0.06)"; g.lineWidth = 1;
  const R = rng(5);
  for (let i = 0; i < 40; i++) {
    const x = R() * 1600 - 100, y = crest(x) + 14 + R() * 70, l = 30 + R() * 60;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke();
  }
  // tufts of desert grass and a few stones on the crest
  g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = "round";
  for (const tx of [560, 610, 880, 1290, 1330, -40, 1460]) {
    const y = crest(tx) + 1, n = 7 + Math.floor(R() * 5);
    g.lineWidth = 1.3; g.beginPath();
    for (let j = 0; j < n; j++) { const a = -Math.PI / 2 + (j / (n - 1) - 0.5) * 1.8, l = 8 + R() * 10; g.moveTo(tx + (j - n / 2) * 1.2, y); g.quadraticCurveTo(tx + Math.cos(a) * l * 0.4, y - l * 0.6, tx + Math.cos(a) * l, y + Math.sin(a) * l); }
    g.stroke();
  }
  for (const sx of [420, 700, 1150]) { g.beginPath(); g.ellipse(sx, crest(sx) + 1, 6 + R() * 5, 3.5, 0, Math.PI, TAU); g.fill(); }
}

// ---------------------------------------------------------------- shot two's world

const X0 = 430, SLOPE = 580 / 720;
/** The courses of the pyramid's face, bottom up: each a little different in height, as the real ones are. */
const ROWS: { yb: number; yt: number; left: number }[] = (() => {
  const Q = rng(77), out: { yb: number; yt: number; left: number }[] = [];
  for (let y = GROUND; y > -120;) {
    const hgt = 58 + Q() * 20, yt = y - hgt;
    // the step: the casing stones are long gone, so the edge goes up in stairs
    out.push({ yb: y, yt, left: X0 + (GROUND - yt) * SLOPE - 12 });
    y = yt;
  }
  return out;
})();
const KX = 760;      // the keg, and the breach it makes
const TX = 445;      // where he plants the torch

function facePath(g: C) {
  g.beginPath(); g.moveTo(X0 - 30, GROUND + 4);
  for (const r of ROWS) { g.lineTo(r.left, r.yb); g.lineTo(r.left, r.yt); }
  g.lineTo(1400, ROWS[ROWS.length - 1].yt); g.lineTo(1400, GROUND + 4); g.closePath();
}

function paintShot2(g: C) {
  paintDuskSky(g, GROUND - 4, 80);
  moon(g, 190, 160, 15);
  // far off on the left: the small pyramids, a grove, in the haze
  paintPyramid(g, 110, GROUND - 4 - 70, 82, GROUND - 4, 0.75);
  paintPyramid(g, 250, GROUND - 4 - 40, 46, GROUND - 4, 0.85);
  for (const [px, ph, s] of [[310, 46, 1], [334, 38, 2], [352, 52, 3], [380, 34, 4]]) palm(g, px, GROUND - 2, ph, 0.08 * (s % 2 ? 1 : -1), 0, s, "#4a2848");
  // the face of the Great Pyramid: course on course of great worn blocks
  g.save(); facePath(g); g.fillStyle = "#24141c"; g.fill(); g.clip();
  const R = rng(91);
  ROWS.forEach((row, r) => {
    const { yb, yt, left } = row, h01 = clamp01((GROUND - yb) / 640);
    let x = left - R() * 60;
    while (x < 1400) {
      const bw = 104 + R() * 96, v = (R() - 0.5) * 0.2, hue = R();
      const near = Math.max(0, 1 - (x - left) / 420);
      const base: [number, number, number] = [lerp(160, 84, h01), lerp(104, 56, h01), lerp(84, 78, h01)];
      const tint: [number, number, number] = hue < 0.3 ? [10, 0, -8] : hue > 0.8 ? [-12, -4, 6] : [0, 0, 0];
      const col = (k: number) => base.map((q, i) => Math.round(q * (1 + v) + tint[i] + near * [26, 14, 6][i] + k)).join(",");
      const bx = x + 1.2, by = yt + 1.2, w = bw - 2.4, h = yb - yt - 2.4;
      // a block is never quite square: its corners are worn round, and unevenly
      const r1 = 3 + R() * 8, r2 = 3 + R() * 8;
      const bg = g.createLinearGradient(0, by, 0, by + h);
      bg.addColorStop(0, `rgb(${col(16)})`); bg.addColorStop(0.5, `rgb(${col(0)})`); bg.addColorStop(1, `rgb(${col(-22)})`);
      g.fillStyle = bg;
      g.beginPath(); g.roundRect(bx, by, w, h, [r1, r2, 3, 3]); g.fill();
      // its top edge catches the sky; its foot sits in the shadow of the course below's lip
      g.fillStyle = "rgba(255,216,176,0.2)"; g.beginPath(); g.roundRect(bx + 3, by, w - 6, 3, 2); g.fill();
      g.fillStyle = "rgba(24,8,16,0.3)"; g.fillRect(bx, by + h - 7, w, 7);
      g.fillStyle = "rgba(24,8,16,0.16)"; g.fillRect(bx + w - 5, by + 4, 5, h - 8);
      // weather: pits, streaks where the rain of four thousand years ran down, a broken corner, a crack
      g.fillStyle = "rgba(46,18,28,0.22)";
      for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(bx + R() * w, by + 6 + R() * (h - 12), 0.8 + R() * 2.2, 0, TAU); g.fill(); }
      for (let i = 0; i < 2; i++) { const sx = bx + R() * w, sl = h * (0.3 + R() * 0.6); const sg = g.createLinearGradient(0, by, 0, by + sl); sg.addColorStop(0, "rgba(40,16,26,0.16)"); sg.addColorStop(1, "rgba(40,16,26,0)"); g.fillStyle = sg; g.fillRect(sx, by + 2, 3 + R() * 5, sl); }
      if (R() < 0.35) { g.fillStyle = "rgba(36,14,22,0.6)"; const cx = R() < 0.5 ? bx : bx + w, d = cx === bx ? 1 : -1; g.beginPath(); g.moveTo(cx, by); g.lineTo(cx + d * (10 + R() * 16), by); g.lineTo(cx + d * (4 + R() * 4), by + 6); g.lineTo(cx, by + 12 + R() * 10); g.fill(); }
      if (R() < 0.22) { g.strokeStyle = "rgba(36,14,22,0.5)"; g.lineWidth = 1.2; g.beginPath(); let cx = bx + R() * w, cy = by + 2; g.moveTo(cx, cy); for (let j = 0; j < 5; j++) { cx += (R() - 0.5) * 14; cy += 6 + R() * 8; g.lineTo(cx, Math.min(by + h, cy)); } g.stroke(); }
      x += bw;
    }
    // sand caught on the ledge of the step, and the step's edge, lit by the open sky
    if (r < ROWS.length - 1) {
      const sg = g.createLinearGradient(0, yt - 2, 0, yt + 6);
      sg.addColorStop(0, "rgba(220,160,120,0.5)"); sg.addColorStop(1, "rgba(220,160,120,0)");
      g.fillStyle = sg; g.beginPath(); g.moveTo(left, yt + 6); g.quadraticCurveTo(left + 40, yt - 4, left + 90 + R() * 80, yt + 6); g.fill();
    }
    g.fillStyle = "rgba(255,206,170,0.4)"; g.fillRect(left, yt + 3, 3, yb - yt - 6);
  });
  // dusk: the face darkens away from the open west, and the highest courses still hold some sun
  const dk = g.createLinearGradient(X0, 0, 1300, 0);
  dk.addColorStop(0, "rgba(30,14,40,0)"); dk.addColorStop(1, "rgba(30,14,40,0.45)");
  g.fillStyle = dk; g.fillRect(0, -100, 1400, 900);
  const up = g.createLinearGradient(0, GROUND, 0, -100);
  up.addColorStop(0, "rgba(30,14,44,0)"); up.addColorStop(0.5, "rgba(30,14,44,0.2)"); up.addColorStop(1, "rgba(30,14,44,0.45)");
  g.fillStyle = up; g.fillRect(0, -100, 1400, 900);
  const sunTop = g.createLinearGradient(0, -100, 0, 280);
  sunTop.addColorStop(0, "rgba(255,170,100,0.22)"); sunTop.addColorStop(1, "rgba(255,170,100,0)");
  g.fillStyle = sunTop; g.fillRect(0, -100, 1400, 380);
  g.restore();
  // sand drifted against the foot of it
  const sandTop = (x: number) => GROUND - 10 - 9 * Math.max(0, Math.sin((x - 380) / 160)) - 4 * Math.sin(x / 47);
  const sd = g.createLinearGradient(0, GROUND - 30, 0, 820);
  sd.addColorStop(0, "#8a5a4c"); sd.addColorStop(0.12, "#6a4040"); sd.addColorStop(0.5, "#3a2230"); sd.addColorStop(1, "#160c14");
  g.fillStyle = sd; g.beginPath(); g.moveTo(-60, GROUND + 2);
  for (let x = -60; x <= 1360; x += 8) g.lineTo(x, x < 420 ? GROUND + 2 - Math.max(0, (x - 360) / 60) * 4 : sandTop(x));
  g.lineTo(1360, 860); g.lineTo(-60, 860); g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,200,160,0.28)"; g.lineWidth = 1.2; g.beginPath();
  for (let x = -60; x <= 1360; x += 8) { const y = x < 420 ? GROUND + 2 - Math.max(0, (x - 360) / 60) * 4 : sandTop(x); x === -60 ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.stroke();
  // ripples
  const S = rng(12);
  for (let i = 0; i < 46; i++) {
    const x = S() * 1400 - 60, y = GROUND + 12 + Math.pow(S(), 0.8) * 110, l = 30 + S() * 80;
    g.strokeStyle = `rgba(255,190,160,${0.05 + S() * 0.05})`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke();
    g.strokeStyle = "rgba(20,8,16,0.12)"; g.beginPath(); g.moveTo(x, y + 2); g.quadraticCurveTo(x + l / 2, y - 1, x + l, y + 2); g.stroke();
  }
  // a few blocks that came down long ago, half in the sand
  for (const [bx, bw, bh, rot] of [[1010, 54, 26, 0.06], [1072, 38, 20, -0.1], [1205, 66, 30, 0.03]]) {
    g.save(); g.translate(bx, GROUND + 6); g.rotate(rot);
    g.fillStyle = "#7a4c40"; g.beginPath(); g.roundRect(-bw / 2, -bh, bw, bh, 3); g.fill();
    g.fillStyle = "rgba(255,210,170,0.25)"; g.fillRect(-bw / 2 + 2, -bh, bw - 4, 3);
    g.fillStyle = "rgba(30,10,20,0.35)"; g.fillRect(bw / 2 - 6, -bh, 6, bh);
    g.restore();
  }
}

/** The rock the jackal sits on, in the near foreground on the left. */
function rockPath(c: C) {
  c.beginPath(); c.moveTo(-40, GROUND + 30);
  c.lineTo(-10, GROUND - 22); c.quadraticCurveTo(10, GROUND - 44, 40, GROUND - 46); c.lineTo(78, GROUND - 50);
  c.quadraticCurveTo(120, GROUND - 52, 138, GROUND - 38); c.lineTo(160, GROUND - 14); c.quadraticCurveTo(170, GROUND + 4, 176, GROUND + 30); c.closePath();
}

// ---------------------------------------------------------------- the blast, worked out once

interface Bit { x: number; y: number; vx: number; vy: number; r: number; spin: number; shade: number }
const R = rng(1837);
const CHUNKS: Bit[] = Array.from({ length: 50 }, () => {
  const a = -Math.PI * (0.08 + R() * 0.84), s = 260 + R() * 620;
  return { x: (R() - 0.5) * 40, y: -(R() * 50), vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 3 + R() * 10, spin: (R() - 0.5) * 18, shade: R() };
});
const SPARKS: Bit[] = Array.from({ length: 44 }, () => {
  const a = -Math.PI * R(), s = 400 + R() * 900;
  return { x: 0, y: -20, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 1 + R() * 1.8, spin: 0, shade: R() };
});
const SMOKE: Bit[] = Array.from({ length: 30 }, () => {
  const a = -Math.PI * (0.05 + R() * 0.9), s = 40 + R() * 160;
  return { x: (R() - 0.5) * 60, y: -R() * 60, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, r: 28 + R() * 46, spin: R() * 6.28, shade: R() };
});
const HOLE: [number, number][] = (() => {
  const pts: [number, number][] = [];
  const n = 17;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * Math.PI;   // the upper half: a ragged arch
    const j = 0.86 + R() * 0.24;
    pts.push([Math.cos(a) * 82 * j, Math.sin(a) * 196 * j]);
  }
  return pts;
})();
const PERCH: [number, number, number][] = [[0, 3, 1], [24, 3, -1], [10, 4, 1], [40, 5, 1], [64, 5, -1]];
const MOTES = (() => { const M = rng(4242); return Array.from({ length: 56 }, () => ({ x: M() * 1300 - 20, y: 380 + M() * 260, s: 4 + M() * 10, p: M() * TAU, r: 0.6 + M() * 1.4 })); })();

// ---------------------------------------------------------------- the scene

/** Steps fall on these beats, in seconds. */
function steps(from: number, to: number, every: number): number[] {
  const out: number[] = [];
  for (let t = from; t < to; t += every) out.push(t);
  return out;
}

/** VYSE in shot two: where he is and how he stands, moment by moment. */
function shot2Vyse(t: number, now: number): { x: number; p: Pose; torch: boolean; hatOn: boolean; coil: boolean } {
  const K = 2, rate = (s: number) => strideRate(s, K);
  const ears = (k: number, peek = 0): Partial<Pose> => ({
    front: { x: lerp(9, 9.5, k) + peek * 5, y: lerp(-8, -40, k * (1 - peek)) + peek * 14 }, frontBend: -1,
    back: { x: lerp(-2, -7.5, k), y: lerp(-6, -40, k) }, backBend: k > 0.3 ? 1 : -1,
  });
  if (t < 6.05) {
    // he pats the keg, pleased with it: three pats and a nod
    const reach = ease(seg(t, 5.05, 5.3)) * (1 - ease(seg(t, 5.9, 6.05)));
    const pat = Math.max(0, Math.sin(seg(t, 5.3, 5.9) * Math.PI * 3)) * reach;
    return { x: 712, torch: true, hatOn: true, coil: t > 5.95, p: { facing: 1, torchBack: true, back: { x: -9, y: -36 }, backBend: 1, torchAng: -0.25, front: { x: lerp(9, 21, reach), y: lerp(-8, -3, reach) - pat * 6 }, lean: 0.16 * reach, head: 0.16 * pat - 0.05, eye: pat > 0.6 ? 0 : 1 } };
  }
  if (t < 7.6) {
    // tiptoes backwards, paying out the fuse, torch held well up and away
    const k = seg(t, 6.05, 7.6), x = lerp(712, 470, k);
    return { x, torch: true, hatOn: true, coil: true, p: { facing: 1, torch: true, walk: x / rate(6), stride: 6, lift: 7, crouch: 0.18, lean: 0.22, front: { x: 6, y: -42 }, torchAng: 0.05, back: { x: 6, y: -6 }, head: -0.1, vx: -160, eye: 1.25 } };
  }
  if (t < 8.55) {
    // down on his heels, the torch to the fuse; it catches, and he jumps
    const down = ease(seg(t, 7.6, 7.9)) * (1 - ease(seg(t, 8.15, 8.3)));
    const jump = t > 8.15 ? Math.sin(seg(t, 8.15, 8.45) * Math.PI) : 0;
    return { x: 470, torch: t < 8.45, hatOn: true, coil: false, p: { facing: 1, torch: t < 8.45, crouch: down * 0.9, lean: down * 0.32 - jump * 0.15, front: { x: lerp(8, 13, down), y: lerp(-24, 2, down) }, torchAng: lerp(0.3, 2.1, down), bob: jump * 9, hatLift: jump * 5, eye: t > 8.15 ? 1.6 : 1, head: down * -0.2 } };
  }
  if (t < 9.1) {
    // and runs for it
    const k = seg(t, 8.55, 9.1), x = lerp(470, 252, k * k * (3 - 2 * k) * 0.3 + k * 0.7);
    return { x, torch: false, hatOn: true, coil: false, p: { facing: -1, walk: -x / rate(11), stride: 11, lift: 10, lean: 0.38, eye: 1.6, hatTilt: 0.25, hatLift: 2, vx: 380 } };
  }
  if (t < 10.4) {
    // hands over his ears; and then, because nothing has happened, a peek
    const on = ease(seg(t, 9.1, 9.3));
    const peek = ease(seg(t, 9.7, 9.85)) * (1 - ease(seg(t, 10.0, 10.1)));
    const shake = (1 - peek) * Math.sin(now * 61) * 0.5;
    return { x: 252 + shake + peek * 4, torch: false, hatOn: true, coil: false, p: { facing: 1, crouch: 0.32 - peek * 0.15, lean: 0.05 + peek * 0.22, ...ears(on, peek), eye: peek > 0.3 ? 1.1 : 0, head: peek * 0.18, spread: 2 } };
  }
  const a = t - 10.4;
  if (t < 12.4) {
    // blown back a step, a wobble, and the hat is gone; he lowers his hands and looks for it
    const down = ease(seg(t, 11.55, 11.95)), look = ease(seg(t, 11.85, 12.2));
    return { x: 252 - 20 * easeOut(a / 0.3), torch: false, hatOn: false, coil: false, p: { facing: 1, crouch: 0.32 * (1 - down), lean: -0.4 * spring(a, 11, 3.5) + 0.05 * (1 - down), squash: 1 - 0.1 * spring(a, 20, 6), ...ears(1 - down), eye: t > 11.9 ? 1.4 : 0, head: -0.55 * look, soot: 1, spread: 2 + down * 1.5 } };
  }
  const land = t - 12.4;
  const tilt = 0.42 * (1 - ease(seg(t, 13.0, 13.25)));
  const cough = Math.max(0, Math.sin(seg(t, 12.55, 12.7) * Math.PI)) + Math.max(0, Math.sin(seg(t, 12.82, 12.97) * Math.PI));
  if (t < 13.3) {
    const fix = Math.sin(seg(t, 12.98, 13.3) * Math.PI);
    return { x: 232, torch: false, hatOn: true, coil: false, p: { facing: 1, squash: 1 - 0.2 * spring(land, 22, 7), crouch: 0.25 * spring(land, 22, 7) > 0 ? 0.25 * spring(land, 22, 7) : 0, lean: cough * 0.16, head: -0.2 * (1 - ease(land / 0.25)) + cough * 0.12, hatTilt: tilt, eye: land < 0.15 ? 0 : 1, soot: 1, front: fix > 0 ? { x: lerp(9, 9, fix), y: lerp(-8, -47, fix) } : undefined, frontBend: 1 } };
  }
  if (t < 14.0) {
    const k = seg(t, 13.3, 14.0), x = lerp(232, 408, k);
    return { x, torch: false, hatOn: true, coil: false, p: { facing: 1, walk: x / rate(10), stride: 10, lift: 6, soot: 1, vx: 250 } };
  }
  if (t < 14.35) {
    const dip = Math.sin(seg(t, 14.0, 14.35) * Math.PI);
    return { x: 408, torch: t > 14.18, hatOn: true, coil: false, p: { facing: 1, crouch: dip * 0.7, lean: dip * 0.3, front: t > 14.18 ? undefined : { x: lerp(9, 17, dip), y: lerp(-8, 8, dip) }, torch: t > 14.18, soot: 1 } };
  }
  // and in he goes, chin up
  const k = seg(t, 14.35, 15.85), x = lerp(408, 752, k);
  return { x, torch: true, hatOn: true, coil: false, p: { facing: 1, walk: x / rate(10), stride: 10, lift: 6, torch: true, lean: -0.03, head: -0.06, soot: 1, vx: 230 } };
}

/** VYSE in shot three. */
function shot3Vyse(t: number): { x: number; p: Pose } {
  const K = 2, rate = strideRate(10, K);
  if (t < 20.8) {
    const k = seg(t, 16.55, 20.8), x = lerp(90, 900, k);
    return { x, p: { facing: 1, torch: true, walk: x / rate, stride: 10, lift: 5.5, vx: 190, head: Math.sin(t * 0.9) * 0.08 } };
  }
  // he stops, and peers at the thing on the block
  const peer = ease(seg(t, 20.8, 21.3)) * (1 - ease(seg(t, 21.95, 22.05)));
  const jolt = t > 21.95 ? Math.sin(seg(t, 21.95, 22.35) * Math.PI) : 0;
  const proud = ease(seg(t, 22.4, 22.9));
  const jazz = jolt;
  return {
    x: 900 - jolt * 6, p: {
      facing: 1, torch: true, lean: peer * 0.2 - jolt * 0.16 - proud * 0.08, head: peer * 0.12 - proud * 0.1, bob: jolt * 9,
      front: { x: lerp(lerp(13, 17, peer), 6, proud) + jazz * 2, y: lerp(lerp(-15, -18, peer), -40, proud) - jazz * 14 }, torchAng: lerp(lerp(0.28, 0.75, peer), 0.06, proud),
      back: jazz > 0.05 ? { x: -10, y: -22 - jazz * 14 } : proud > 0 ? { x: lerp(-1, 6, proud), y: lerp(-5, -12, proud) } : undefined, backBend: proud > 0.5 ? 1 : -1,
      hatLift: jolt * 7, eye: jolt > 0.1 ? 1.6 : t > 21.6 ? 1.15 : 1, squash: 1 + jolt * 0.06,
    },
  };
}

export class IntroScene implements Scene {
  private born = -1;
  private done = false;
  private fired = new Set<number>();
  private events: [number, () => void][] = [];
  private dark: [HTMLCanvasElement, C] | null = null;
  /** `then`: where it goes at its end instead of the first room (the Developer menu's preview: no save is touched). */
  constructor(private then?: () => void) {}

  enter() {
    this.born = app.now;
    const E = (t: number, f: () => void) => this.events.push([t, f]);
    for (const t of steps(6.15, 7.6, 0.3)) E(t, () => audio.sfx("step"));
    E(8.15, () => audio.sfx("fuse"));
    E(10.4, () => audio.sfx("blast"));
    for (const t of [10.75, 11.05, 11.4, 11.9]) E(t, () => audio.sfx("rubble"));
    E(12.4, () => audio.sfx("bump"));
    for (const t of [...steps(13.4, 14.0, 0.3), ...steps(14.45, 15.6, 0.3)]) E(t, () => audio.sfx("step"));
    E(16.55, () => audio.setMood("room"));
    for (const t of steps(16.85, 20.8, 0.4)) E(t, () => audio.sfx("step"));
    E(21.55, () => audio.sfx("enter"));
    E(22.75, () => audio.sfx("light"));
  }

  private finish() {
    if (this.done) return;
    this.done = true;
    if (this.then) this.then(); else app.go(new PlayScene(TIERS[0].rooms[0]));
  }
  key(_code: string, repeat: boolean) { if (!repeat && app.now - this.born > 0.6) this.finish(); }
  click() { if (app.now - this.born > 0.6) this.finish(); }

  update() {
    const t = app.now - this.born;
    this.events.forEach(([at, f], i) => { if (t >= at && !this.fired.has(i)) { this.fired.add(i); if (t - at < 0.5) f(); } });
    if (t > END) this.finish();
  }

  /** Where he stands at the end, so the iris closes on him. */
  focus(): [number, number] | null {
    return app.now - this.born > CUT3 + 0.1 ? [app.w / 2 + (900 - 640) * app.u, app.h / 2 + (GROUND - 90 - 400) * app.u] : null;
  }

  draw(c: C, w: number, h: number, now: number) {
    const t = app.now - this.born;
    const u = app.u, ox = (w - 1280 * u) / 2, oy = (h - 800 * u) / 2;
    // the camera shakes for a second after the blast
    const sk = t > 10.4 && t < 11.8 ? Math.pow(1 - (t - 10.4) / 1.4, 2) * 16 : 0;
    const shx = sk * Math.sin(t * 91), shy = sk * Math.cos(t * 73);
    const stage = () => c.setTransform(u, 0, 0, u, ox + shx * u, oy + shy * u);

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#05040a"; c.fillRect(0, 0, w, h);
    if (t < CUT2) this.shotDesert(c, now, t, stage, u);
    else if (t < CUT3) this.shotFace(c, now, t, stage, u);
    else this.shotInside(c, w, h, now, t, stage, u, ox, oy);

    c.setTransform(1, 0, 0, 1, 0, 0);
    vignette(c, w, h, 0.6);
    // letterbox bars: it is a film
    const bar = h * 0.075;
    c.fillStyle = "#030306";
    c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar);
    // a dip to black between the shots
    const dip = (at: number, half: number) => 1 - ease(Math.abs(t - at) / half);
    const d = Math.max(dip(CUT2, 0.28), dip(CUT3, 0.32), 1 - ease(t / 0.8));
    if (d > 0) { c.fillStyle = `rgba(3,3,6,${d})`; c.fillRect(0, 0, w, h); }
    // the white of the blast
    if (t > 10.4 && t < 11) { c.fillStyle = `rgba(255,250,235,${Math.pow(1 - (t - 10.4) / 0.6, 2.2)})`; c.fillRect(0, 0, w, h); }
    // how to skip
    const ha = clamp01((t - 1.2) / 1) * (1 - clamp01((t - 6) / 1.5)) * 0.4;
    if (ha > 0) {
      c.font = `italic 500 ${u * 17}px ${FONT_TEXT}`; c.textAlign = "right"; c.textBaseline = "middle";
      c.fillStyle = `rgba(240,225,200,${ha})`;
      // i18n: a faint hint in the corner of the opening film
      c.fillText(tl("any key to skip"), w - u * 36, h - bar / 2);
    }
  }

  // ---- shot one: the desert at dusk, the pyramids, a small man rolling a keg along a dune
  private shotDesert(c: C, now: number, t: number, stage: () => void, u: number) {
    stage();
    const cam = 70 * ease(t / 5.2);
    c.drawImage(layer("i1sky", 1400, 860, u, (g) => { g.translate(60, 60); paintDuskSky(g, HORIZON, 230); moon(g, 1070, 150, 19); }), -60, -60, 1400, 860);
    stars(c, now, HORIZON, 1, -cam * 0.04);
    // a skein of birds going home across the afterglow
    for (let i = 0; i < 7; i++) {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
      const bx = 1340 - t * 62 + row * 22 - cam * 0.1, by = 250 + side * row * 9 + Math.sin(now * 1.3 + i) * 2;
      bird(c, bx, by, 1.25, now * 8.5 + i * 0.9, -1, "#2a1730");
    }
    c.drawImage(layer("i1far", 1600, 400, u, (g) => { g.translate(100, -260); paintShot1Far(g); }), -100 - cam * 0.2, 260, 1600, 400);
    // at the very top of the Great Pyramid, for a moment, something that is not starlight
    const hint = Math.max(0, Math.sin(seg(t, 2.2, 4.2) * Math.PI));
    if (hint > 0) {
      const px = 760 - cam * 0.2, py = 279;
      glow(c, px, py, 16, [63, 214, 196], 0.35 * hint);
      c.fillStyle = `rgba(190,255,245,${0.8 * hint})`; c.beginPath(); c.arc(px, py + 1, 1.2, 0, TAU); c.fill();
    }
    // the middle dunes and the palms of an oasis
    const mid = -cam * 0.5;
    c.drawImage(layer("i1mid", 1700, 200, u, (g) => { g.translate(100, -600); paintShot1Mid(g); }), -100 + mid, 600, 1700, 200);
    for (const [px, ph, ln, s] of [[1150, 86, 0.1, 1], [1182, 70, -0.12, 2], [1212, 96, 0.06, 3], [1262, 64, 0.18, 4], [40, 74, -0.1, 5], [76, 58, 0.12, 6]]) {
      const by = 610 + 9 * Math.sin(px / 170) + 6 * Math.sin(px / 61 + 2) + 4;
      palm(c, px + mid, by, ph, ln, now, s, "#2a1530");
    }
    // the near dune, which he walks along
    c.save(); c.translate(-cam, 0);
    c.drawImage(layer("i1near", 1600, 240, u, (g) => { g.translate(100, -580); paintShot1Near(g); }), -100, 580, 1600, 240);
    // sand lifted off the crest by the evening wind
    for (let i = 0; i < 9; i++) {
      const sx = ((i * 211 + now * (50 + i * 7)) % 1700) - 120, sy = crest(sx) - 3 - (i % 3) * 3;
      const l = 40 + (i % 4) * 18, a = 0.1 + 0.06 * Math.sin(now * 2 + i);
      const sg = c.createLinearGradient(sx - l, 0, sx + l, 0);
      sg.addColorStop(0, "rgba(255,200,170,0)"); sg.addColorStop(0.5, `rgba(255,200,170,${a})`); sg.addColorStop(1, "rgba(255,200,170,0)");
      c.fillStyle = sg; c.beginPath(); c.ellipse(sx, sy, l, 1.3, -0.02, 0, TAU); c.fill();
    }
    // VYSE, small, rolling his keg towards the pyramids
    const K = 0.9, kx0 = clamp01((t - 0.15) / 4.85), x = lerp(-30, 360, kx0);
    const rim: Rim = { dx: 0, dy: -1.3, color: "rgba(255,200,150,0.85)" };
    // the camel he passes lifts its head to watch him go
    camel(c, 1010, crest(1010) + 2, 1.25, -1, now, ease(seg(t, 2.6, 4.2)), rim);
    // a dung beetle on the crest, rolling its ball the way he rolls his keg; a sidewinder crossing the near sand
    { const bx = 640 + t * 9; actor(c, "i1scarab", "scarab", bx, crest(bx) + 1.5, 125, 0.55, now, { ink: INK, rim }); }
    { const sx = 1330 - t * 24; actor(c, "i1viper", "viper", sx, crest(sx) + 3, 110, 0.4, now, { ink: INK, rim }); }
    const kegR = 12 * K * 1.2, kegX = x + (11 + 13) * K;
    const pl = drawVyse(c, x, crest(x), K, {
      facing: 1, walk: x / strideRate(10, K), stride: 10, lift: 5, lean: 0.38, crouch: 0.12, head: -0.3, vx: 80,
      back: { x: 21, y: -1 }, torch: true, front: { x: 15, y: -22 }, torchAng: 0.4,
    }, now, rim);
    kegRolling(c, kegX, crest(kegX) + 1, K * 1.2, kegX / kegR, rim);
    // his torch: the only warm light for miles
    if (!isNaN(pl.flame[0])) {
      glow(c, pl.flame[0], crest(x) + 2, 60, [255, 150, 70], 0.25);
      torchFlame(c, pl.flame[0], pl.flame[1], 4.6, now, 1);
    }
    c.restore();
    // the place and the year
    const ca = ease((t - 0.7) / 1.1) * (1 - ease((t - 3.9) / 0.9));
    if (ca > 0) {
      c.globalAlpha = ca;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = `600 36px ${FONT_DISPLAY}`;
      c.shadowColor = "rgba(10,6,30,0.8)"; c.shadowBlur = 18;
      c.fillStyle = goldFill(c, 200, 36);
      // i18n: the place, shown large over the opening shot of the desert
      const place = upper(tl("Giza"));
      spaced(c, place, 330, 200, 18 * fit(c, place, 560, 18));
      c.font = `italic 500 24px ${FONT_TEXT}`;
      c.fillStyle = "rgba(246,222,180,0.9)";
      // i18n: the year 1837, written out in words under the place name, as a caption
      const year = tl("eighteen thirty-seven");
      spaced(c, year, 330, 244, 3 * fit(c, year, 560, 3));
      c.shadowBlur = 0;
      c.globalAlpha = 1;
    }
  }

  // ---- shot two: the foot of the pyramid. The keg, the fuse, the blast, the hat.
  private shotFace(c: C, now: number, t: number, stage: () => void, u: number) {
    stage();
    const blown = t >= 10.4, a = t - 10.4;
    c.drawImage(layer("i2bg", 1360, 880, u, (g) => { g.translate(40, 40); paintShot2(g); }), -40, -40, 1360, 880);
    // stars over the open sky, not over the stone
    c.save(); c.beginPath(); c.rect(-40, -40, 1400, GROUND); facePath(c); c.clip("evenodd");
    stars(c, now, GROUND - 4, 0.9);
    c.restore();

    // the hole, once there is one
    if (blown) this.hole(c, KX, GROUND, t);

    // birds on the steps of the pyramid, until the bang
    PERCH.forEach(([dx, r, dir], i) => {
      const px = ROWS[r].left + 14 + dx;
      const yb = ROWS[r].yt + 2;
      if (!blown) {
        const peck = Math.max(0, Math.sin(now * 2.2 + i * 1.7) - 0.6) * 2.5, hop = Math.max(0, Math.sin(now * 1.3 + i * 2.1) - 0.93) * 12;
        const alarm = t > 9.6 ? 1 : 0;
        perched(c, px, yb, 1.35, alarm ? -1 : dir, alarm ? 0 : peck, hop + (t > 8.15 && t < 8.4 ? 1 : 0));
      } else {
        const f = Math.max(0, a - i * 0.05);
        bird(c, px + f * (140 + i * 40) * (i % 2 ? 1 : 0.6), yb - f * (260 + i * 30) - f * f * 60, 1.5, now * 22 + i, i % 2 ? 1 : -1);
      }
    });
    // one feather, the last of them, coming down slowly
    if (t > 10.8 && t < 15.5) {
      const f = t - 10.8, fx = 690 + Math.sin(f * 2.2) * 26 + f * 6, fy = 300 + f * 70;
      if (fy < GROUND - 4) { c.save(); c.translate(fx, fy); c.rotate(Math.sin(f * 2.2) * 0.7); c.fillStyle = INK; c.beginPath(); c.ellipse(0, 0, 5, 1.3, 0, 0, TAU); c.fill(); c.restore(); }
    }

    // the keg and its fuse
    const V = shot2Vyse(t, now), K = 2;
    const fe = t < 7.6 ? V.x + 30 : 500;            // the fuse's free end lies just ahead of his toes
    const fuse: [number, number][] = [];
    const bung: [number, number] = [KX + 1, GROUND - 26 * 2.05];
    for (let i = 0; i <= 50; i++) {
      const s = i / 50;
      if (s < 0.12) { const q = s / 0.12; fuse.push([lerp(bung[0], KX - 22, q) + Math.sin(q * Math.PI) * -8, lerp(bung[1], GROUND - 2, q * q)]); }
      else { const q = (s - 0.12) / 0.88; fuse.push([lerp(KX - 22, fe, q), GROUND - 2 + Math.sin(q * 23) * 1.4 + Math.sin(q * Math.PI) * 3]); }
    }
    if (!blown) {
      const burn = t < 8.15 ? 0 : t < 9.6 ? 0.7 * (t - 8.15) / 1.45 : t < 10 ? 0.7 + 0.03 * (t - 9.6) / 0.4 : 0.73 + 0.27 * Math.pow(seg(t, 10, 10.4), 1.4);
      const cut = Math.round(burn * 50);
      c.lineCap = "round"; c.lineJoin = "round";
      c.strokeStyle = "#d4b47e"; c.lineWidth = 2.2;
      c.beginPath(); for (let i = 0; i <= 50 - cut; i++) i ? c.lineTo(...fuse[i]) : c.moveTo(...fuse[i]); c.stroke();
      c.strokeStyle = "rgba(255,236,190,0.35)"; c.lineWidth = 0.8;
      c.beginPath(); for (let i = 0; i <= 50 - cut; i++) i ? c.lineTo(fuse[i][0], fuse[i][1] - 0.8) : c.moveTo(fuse[i][0], fuse[i][1] - 0.8); c.stroke();
      if (cut > 0) { c.strokeStyle = "rgba(24,14,14,0.85)"; c.lineWidth = 1.6; c.beginPath(); for (let i = 50 - cut; i <= 50; i++) i > 50 - cut ? c.lineTo(...fuse[i]) : c.moveTo(...fuse[i]); c.stroke(); }
      const pat = t < 6.05 ? Math.max(0, Math.sin(seg(t, 5.3, 5.9) * Math.PI * 3)) : 0;
      kegStanding(c, KX, GROUND, 2.05, now, { squash: 1 - pat * 0.05 + 0.04 * spring(t - 5.9, 30, 8) * (t > 5.9 ? 1 : 0) });
      if (t > 8.15) {
        // the spark, eating its way along: it sputters once, as if it had thought better of it, then hurries
        const [sx, sy] = fuse[Math.max(0, Math.min(50, 50 - cut))];
        const power = t < 9.6 ? 1 : t < 10 ? 0.35 + 0.15 * Math.sin(now * 30) : 1.4;
        c.save(); c.globalCompositeOperation = "lighter";
        const r = (30 + 8 * Math.sin(now * 40)) * power;
        const g = c.createRadialGradient(sx, sy, 0, sx, sy, r);
        g.addColorStop(0, "rgba(255,255,230,1)"); g.addColorStop(0.2, "rgba(255,200,90,0.7)"); g.addColorStop(1, "rgba(255,120,40,0)");
        c.fillStyle = g; c.fillRect(sx - r, sy - r, r * 2, r * 2);
        glow(c, sx, sy, 120 * power, [255, 160, 70], 0.18 * power);
        const SP = rng(Math.floor(now * 30));
        c.strokeStyle = "rgba(255,230,160,0.9)"; c.lineWidth = 1.2;
        for (let j = 0; j < 9 * power; j++) {
          const an = -Math.PI * SP(), l = (6 + SP() * 16) * power;
          c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(an) * l, sy + Math.sin(an) * l); c.stroke();
        }
        c.restore();
      }
    }

    // the torch, planted in the sand while he waits, picked up again after
    const planted = t > 8.45 && t < 14.18;
    if (planted) {
      c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = "round";
      c.beginPath(); c.moveTo(TX - 4, GROUND + 4); c.lineTo(TX + 4, GROUND - 58); c.stroke();
      c.lineWidth = 7; c.beginPath(); c.moveTo(TX + 3.4, GROUND - 54); c.lineTo(TX + 4.4, GROUND - 62); c.stroke();
    }
    const light: [number, number] = planted ? [TX + 5, GROUND - 64] : [NaN, NaN];

    // the jackal on its rock, who has seen men like this before
    const hide = blown ? ease(seg(t, 10.4, 10.55)) * (1 - 0.5 * ease(seg(t, 13.3, 13.9)) - 0.5 * ease(seg(t, 15.0, 15.4))) : 0;
    const tilt = t > 9.6 && t < 10.2 ? 0.4 * Math.sin(seg(t, 9.6, 10.2) * Math.PI) : t > 13.5 ? 0.3 * Math.sin(seg(t, 13.8, 14.8) * Math.PI) : Math.sin(now * 0.7) * 0.05;
    const flat = t > 8.15 && t < 8.6 ? 0.6 : blown ? 0.8 * (1 - seg(t, 13.6, 14.4)) : 0;
    const sky: Rim = { dx: -1.4, dy: -1.4, color: "rgba(255,206,160,0.75)" };
    jackal(c, 78, GROUND - 49 + hide * 48, 1.7, 1, now, tilt, flat, sky);
    c.fillStyle = INK; rockPath(c); c.fill();
    c.strokeStyle = "rgba(255,200,160,0.4)"; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(-10, GROUND - 22); c.quadraticCurveTo(10, GROUND - 44, 40, GROUND - 46); c.lineTo(78, GROUND - 50); c.quadraticCurveTo(120, GROUND - 52, 138, GROUND - 38); c.stroke();

    // VYSE
    const into = clamp01((t - 15.45) / 0.45);
    const lx = !isNaN(light[0]) ? light[0] : V.x + 40;
    const rim: Rim = { dx: Math.sign(lx - V.x || 1) * 1.6, dy: -1, color: "rgba(255,178,110,0.92)" };
    const pl: Placed = drawVyse(c, V.x, GROUND, K * (1 - 0.1 * into), { ...V.p, hat: V.hatOn && V.p.hat !== false }, now, rim);
    if (V.coil) {
      // the coil of fuse in his other hand
      c.strokeStyle = "#c8a878"; c.lineWidth = 1.6;
      c.beginPath(); c.arc(V.x + 8, GROUND - 52, 6, 0, TAU); c.stroke();
    }
    if (V.torch && !isNaN(pl.flame[0])) { light[0] = pl.flame[0]; light[1] = pl.flame[1]; }
    // swallowed by the dark of the hole
    if (into > 0) this.holeDark(c, KX, GROUND, into);
    if (!isNaN(light[0])) {
      const dim = 1 - into * 0.8;
      c.globalAlpha = dim;
      glow(c, light[0], light[1] + 20, 240, [255, 150, 70], 0.2);
      torchFlame(c, light[0], light[1], 7, now, 1);
      c.globalAlpha = 1;
    }

    // the hat's flight: straight up with the blast, a long tumble, and down onto his head, askew
    if (t >= 10.42 && t < 12.4) {
      const p = (t - 10.42) / (12.4 - 10.42);
      const hx = pl.hat[0] + Math.sin(p * Math.PI) * 60, hy = pl.hat[1] - 4 * 420 * p * (1 - p);
      drawHat(c, hx, hy, K, p * (TAU * 2 + 0.32) - 0.1, rim);
    }
    // smoke curling off his singed whiskers, and two coughs of soot
    if (t > 10.5 && t < 13.6) {
      for (let i = 0; i < 3; i++) {
        const q = ((now * 0.7 + i / 3) % 1), sa = (1 - q) * 0.4 * (1 - seg(t, 12.8, 13.6));
        c.strokeStyle = `rgba(90,80,90,${sa})`; c.lineWidth = 2 + q * 3;
        c.beginPath(); c.moveTo(pl.head[0] - 6 + Math.sin(q * 6 + i) * 4, pl.head[1] - q * 50); c.lineTo(pl.head[0] - 6 + Math.sin(q * 6 + i + 0.8) * 6, pl.head[1] - q * 50 - 10); c.stroke();
      }
    }
    for (const at of [12.6, 12.88]) {
      const q = t - at;
      if (q > 0 && q < 0.9) {
        c.fillStyle = `rgba(40,32,40,${0.6 * (1 - q / 0.9)})`;
        for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(pl.mouth[0] + q * 50 + j * 7, pl.mouth[1] - q * 30 - j * 4, 5 + q * 16 - j * 2, 0, TAU); c.fill(); }
      }
    }

    if (blown) this.blast(c, KX, GROUND - 18, a, now);
    // grass in the near foreground, stirred by the blast
    const gust = blown ? spring(a, 9, 2.5) * 0.6 : 0;
    c.strokeStyle = INK; c.lineWidth = 2; c.lineCap = "round";
    for (const [gx, n] of [[1170, 9], [1222, 7], [-6, 6]]) {
      c.beginPath();
      for (let j = 0; j < n; j++) {
        const an = -Math.PI / 2 + (j / (n - 1) - 0.5) * 1.6 + Math.sin(now * 1.6 + j) * 0.05 - gust, l = 26 + ((j * 7) % 5) * 7;
        c.moveTo(gx + j * 2.4, GROUND + 70); c.quadraticCurveTo(gx + j * 2.4 + Math.cos(an) * l * 0.3, GROUND + 70 - l * 0.6, gx + j * 2.4 + Math.cos(an) * l, GROUND + 70 + Math.sin(an) * l);
      }
      c.stroke();
    }
  }

  private holePath(c: C, k: number, dx = 0, dy = 0) {
    c.beginPath(); HOLE.forEach(([px, py], i) => (i ? c.lineTo(px * k + dx, py * k + dy) : c.moveTo(px * k + dx, py * k + dy))); c.closePath();
  }

  private holeDark(c: C, x: number, y: number, a: number) {
    c.save(); c.translate(x, y); this.holePath(c, 0.86, 10, 6);
    c.fillStyle = `rgba(4,2,6,${a})`; c.fill(); c.restore();
  }

  private hole(c: C, x: number, y: number, t: number) {
    c.save(); c.translate(x, y);
    // soot blown out across the stone around it
    const sg = c.createRadialGradient(0, -70, 50, 0, -70, 220);
    sg.addColorStop(0, "rgba(20,10,12,0.8)"); sg.addColorStop(1, "rgba(20,10,12,0)");
    c.fillStyle = sg; c.fillRect(-230, -300, 460, 300);
    // cracks running out from the breach
    const CR = rng(44);
    c.strokeStyle = "rgba(25,12,14,0.75)"; c.lineWidth = 2; c.lineCap = "round";
    for (let i = 0; i < 11; i++) {
      const an = Math.PI + 0.15 + CR() * (Math.PI - 0.3);
      let px = Math.cos(an) * 72, py = Math.sin(an) * 150 - 4;
      c.beginPath(); c.moveTo(px, py);
      for (let j = 0; j < 3; j++) { px += Math.cos(an + (CR() - 0.5)) * (14 + CR() * 20); py += Math.sin(an + (CR() - 0.5)) * (14 + CR() * 20); c.lineTo(px, py); }
      c.stroke();
    }
    // the thickness of the wall: broken stone, lit from outside, seen at a slant
    this.holePath(c, 1.1);
    c.fillStyle = "#b47e5c"; c.fill();
    this.holePath(c, 1.0, 9, 4);
    c.fillStyle = "#6a4232"; c.fill();
    // and the dark beyond
    this.holePath(c, 0.86, 14, 8);
    const g = c.createRadialGradient(14, -50, 4, 14, -50, 150);
    g.addColorStop(0, "#020104"); g.addColorStop(1, "#160c12");
    c.fillStyle = g; c.fill();
    c.save(); c.clip();
    // inside, very deep, the faintest gold: something is lit in there; and a seam of a colour no stone has
    const breath = 0.5 + 0.5 * Math.sin(t * 2), wake = clamp01((t - 11.5) / 2);
    const ig = c.createRadialGradient(10, -60, 0, 10, -60, 60);
    ig.addColorStop(0, rgba("#f0d48a", (0.08 + 0.06 * breath) * wake)); ig.addColorStop(1, rgba("#f0d48a", 0));
    c.fillStyle = ig; c.fillRect(-80, -160, 180, 170);
    const hum = wake * (0.25 + 0.2 * Math.sin(t * 5.3) * Math.sin(t * 1.7));
    c.strokeStyle = rgba("#3fd6c4", hum); c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-30, -118); c.lineTo(46, -122); c.stroke();
    glow(c, 10, -120, 30, [63, 214, 196], hum * 0.25);
    c.restore();
    // rubble at its foot
    const S = rng(1837);
    for (let i = 0; i < 20; i++) {
      const rx = (S() - 0.5) * 220, rs = 6 + S() * 16;
      c.fillStyle = `rgb(${110 + S() * 40},${72 + S() * 30},${58 + S() * 20})`;
      c.save(); c.translate(rx, -rs * 0.35); c.rotate(S() * 3); c.beginPath(); c.roundRect(-rs / 2, -rs / 2, rs, rs * 0.8, 2); c.fill();
      c.fillStyle = "rgba(255,210,170,0.2)"; c.fillRect(-rs / 2, -rs / 2, rs, 2); c.restore();
    }
    c.restore();
  }

  private blast(c: C, x: number, y: number, a: number, now: number) {
    c.save();
    // the fireball
    if (a < 1) {
      c.globalCompositeOperation = "lighter";
      const r = 260 * easeOut(a / 0.35), al = 1 - ease(a / 1);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,235,${al})`); g.addColorStop(0.3, `rgba(255,210,110,${al * 0.9})`);
      g.addColorStop(0.65, `rgba(255,110,40,${al * 0.55})`); g.addColorStop(1, "rgba(180,40,20,0)");
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      c.globalCompositeOperation = "source-over";
    }
    // a ring of dust thrown out along the ground
    if (a < 1.6) {
      const k = easeOut(a / 1.6), al = 0.5 * (1 - k);
      c.fillStyle = `rgba(150,110,96,${al})`;
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 380 * k, GROUND - 6, 60 + 90 * k, 14 + 20 * k, 0, 0, TAU); c.fill(); }
    }
    // flying stone
    const G = 1100;
    for (const b of CHUNKS) {
      const px = x + b.x + b.vx * a, py = y + b.y + b.vy * a + 0.5 * G * a * a;
      if (py > GROUND + 10 || a > 2.4) continue;
      c.save(); c.translate(px, py); c.rotate(b.spin * a);
      c.fillStyle = `rgb(${90 + b.shade * 60},${58 + b.shade * 40},${48 + b.shade * 26})`;
      c.fillRect(-b.r / 2, -b.r / 2, b.r, b.r * 0.75);
      c.restore();
    }
    // sparks
    if (a < 1.2) {
      c.globalCompositeOperation = "lighter";
      for (const s of SPARKS) {
        const px = x + s.vx * a, py = y + s.y + s.vy * a + 0.5 * G * a * a, al = 1 - a / 1.2;
        c.strokeStyle = `rgba(255,${200 + s.shade * 55},${120 + s.shade * 80},${al})`; c.lineWidth = s.r;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px - s.vx * 0.02, py - (s.vy + G * a) * 0.02); c.stroke();
      }
      c.globalCompositeOperation = "source-over";
    }
    // smoke, rolling up and thinning, warm at first
    for (const s of SMOKE) {
      const life = 4.4, k = a / life;
      if (k >= 1) continue;
      const px = x + s.x + s.vx * easeOut(k) * 2.4 + Math.sin(now * 0.8 + s.spin) * 6;
      const py = y + s.y + s.vy * easeOut(k) * 2.4 - 60 * k;
      const r = s.r * (0.4 + 1.6 * easeOut(k * 1.6));
      const warm = clamp01(1 - a / 0.8);
      const al = 0.6 * Math.pow(1 - k, 1.4) * clamp01(a / 0.08);
      const rgb = `${Math.round(70 + 150 * warm)},${Math.round(56 + 70 * warm)},${Math.round(62 + 10 * warm)}`;
      const sg = c.createRadialGradient(px - r * 0.2, py - r * 0.25, r * 0.1, px, py, r);
      sg.addColorStop(0, `rgba(${rgb},${al})`); sg.addColorStop(0.6, `rgba(${rgb},${al * 0.6})`); sg.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = sg; c.fillRect(px - r, py - r, r * 2, r * 2);
    }
    c.restore();
  }

  // ---- shot three: inside. The breach behind, the torch, the painted wall, and the first chamber waking.
  private shotInside(c: C, w: number, h: number, now: number, t: number, stage: () => void, u: number, ox: number, oy: number) {
    stage();
    const CX = 1090, SX = 1225, BY = GROUND - 66, T = 104;
    c.drawImage(layer("i3wall", 1360, 880, u, (g) => { g.translate(40, 40); paintInside(g); }), -40, -40, 1360, 880);

    const lit = ease((t - 21.6) / 0.5), sinceLit = Math.max(0, t - 21.7);
    // the hum in the chamber wall: a seam of a colour no stone has
    const hum = (0.2 + 0.12 * Math.sin(now * 3.1)) * (0.5 + lit * 0.9);
    c.save(); c.globalCompositeOperation = "lighter";
    c.strokeStyle = rgba("#3fd6c4", hum); c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(700, 452); c.lineTo(1000, 452); c.lineTo(1000, 414); c.lineTo(1280, 414); c.stroke();
    c.restore();

    // the crystal asleep on its block, its tip to the passage, its base to a carved sign
    for (const [bx, bw] of [[CX, 92], [SX, 80]]) {
      c.fillStyle = "#3a2a1f"; c.fillRect(bx - bw / 2, GROUND - 28, bw, 28);
      c.fillStyle = "rgba(255,210,160,0.18)"; c.fillRect(bx - bw / 2, GROUND - 28, bw, 2);
      c.fillStyle = "#5a4230"; c.fillRect(bx - bw / 2 - 6, GROUND - 34, bw + 12, 8);
      c.fillStyle = "rgba(255,220,170,0.25)"; c.fillRect(bx - bw / 2 - 6, GROUND - 34, bw + 12, 2);
    }
    const stoneT = { id: 3, kind: "crystal", color: "red", dir: 0, asleep: lit < 0.5 } as unknown as Ent;
    face(c, "I", SX, BY - 2, T * 0.92, now, { lit: sinceLit > 0.35 ? "red" : undefined, id: 5, flat: true });
    crystal(c, stoneT, CX, BY, T, { t: now, alpha: 0.2, open: 0, still: 0, speaks: lit > 0.5, formed: lit > 0.5 ? clamp01(1 - sinceLit / 0.9) : 0 } as Look);

    // a mouse, who lives here, and leaves
    const V = shot3Vyse(t), K = 2;
    const run = V.x > 520 ? (t - (16.55 + (520 - 90) / (810 / 4.25))) : -1;
    const mx = run < 0 ? 700 : 700 + run * 520;
    if (mx < 1320) drawMouse(c, mx, GROUND + 2, 150, 1, now, run < 0 ? 0 : 2, 0);

    // his shadow, thrown big on the wall behind him by the torch
    const sway = Math.sin(now * 5.3) * 3;
    drawVyse(c, V.x - 150 + sway, GROUND - 40, K * 1.55, { ...V.p, eye: -1 }, now, undefined, "rgba(10,4,8,0.34)", "rgba(10,4,8,0.34)");

    const crimson = lit * clamp01(sinceLit / 0.4);
    const rim: Rim = { dx: 1.8, dy: -0.8, color: crimson > 0.5 ? "rgba(255,110,90,0.95)" : "rgba(255,180,110,0.9)" };
    const pl = drawVyse(c, V.x, GROUND, K, V.p, now, rim);
    const fl = pl.flame;

    // it wakes: the sign's light goes in at the base and out of the tip, at him
    if (lit > 0) {
      const reach = easeOut((t - 21.7) / 0.3), from = CX - T * 0.45, to = CX + T * 0.44;
      this.beam(c, from - (from - V.x - 16) * reach, from, BY, BEAM.red, lit, now);
      this.beam(c, to, to + (SX - T * 0.35 - to) * reach, BY, BEAM.red, lit, now);
    }

    // darkness, with holes where there is light
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.dark || this.dark[0].width !== w || this.dark[0].height !== h) this.dark = makeCanvas(w, h);
    const [dcv, d] = this.dark;
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.globalCompositeOperation = "source-over";
    d.clearRect(0, 0, w, h);
    d.fillStyle = `rgba(3,2,5,${0.96 - 0.22 * ease((t - 22.8) / 1.2)})`; d.fillRect(0, 0, w, h);
    d.globalCompositeOperation = "destination-out";
    const hole = (sx: number, sy: number, r: number, a: number) => {
      const X = ox + sx * u, Y = oy + sy * u, RR = r * u;
      const g = d.createRadialGradient(X, Y, 0, X, Y, RR);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.55, `rgba(0,0,0,${a * 0.6})`); g.addColorStop(1, "rgba(0,0,0,0)");
      d.fillStyle = g; d.fillRect(X - RR, Y - RR, RR * 2, RR * 2);
    };
    const fl2 = 1 + 0.05 * Math.sin(now * 17) * Math.sin(now * 5.3);
    hole(fl[0], fl[1], 330 * fl2, 1);
    hole(10, 540, 380, 0.8);
    if (lit > 0) { hole(CX, BY, 340, lit); hole(SX, BY, 210, lit); hole(V.x, BY, 300, 0.6 * lit); hole(900, 230, 500, 0.35 * lit); }
    c.drawImage(dcv, 0, 0);

    // light drawn over the dark: moonlight through the breach with dust in it, the flame, the crystal
    stage();
    c.save(); c.globalCompositeOperation = "lighter";
    const shaft = c.createLinearGradient(0, 430, 340, 640);
    shaft.addColorStop(0, "rgba(150,170,255,0.16)"); shaft.addColorStop(1, "rgba(150,170,255,0)");
    c.fillStyle = shaft; c.beginPath(); c.moveTo(-10, 440); c.lineTo(50, 420); c.lineTo(420, GROUND); c.lineTo(150, GROUND); c.closePath(); c.fill();
    for (const m of MOTES) {
      const mxx = ((m.x + now * m.s) % 1320) - 20, myy = m.y + Math.sin(now * 0.6 + m.p) * 14;
      const inShaft = myy > 420 && mxx > -10 + (myy - 440) * 0.8 && mxx < 50 + (myy - 420) * 1.7 ? 0.5 : 0;
      const near = Math.max(0, 1 - Math.hypot(mxx - fl[0], myy - fl[1]) / 260);
      const a = Math.max(inShaft, near * 0.8, lit * Math.max(0, 1 - Math.hypot(mxx - CX, myy - BY) / 300)) * (0.5 + 0.5 * Math.sin(now * 2 + m.p));
      if (a < 0.04) continue;
      c.fillStyle = inShaft > near ? `rgba(200,215,255,${a})` : `rgba(255,214,160,${a})`;
      c.beginPath(); c.arc(mxx, myy, m.r, 0, TAU); c.fill();
    }
    c.restore();
    glow(c, fl[0], fl[1] + 30, 260, [255, 140, 60], 0.12);
    torchFlame(c, fl[0], fl[1], 6.5, now, 1.2);
    if (lit > 0) {
      c.save(); c.globalCompositeOperation = "lighter";
      const g = c.createRadialGradient(CX, BY, 0, CX, BY, 130);
      g.addColorStop(0, rgba(BEAM.red, 0.4 * lit)); g.addColorStop(1, rgba(BEAM.red, 0));
      c.fillStyle = g; c.fillRect(CX - 130, BY - 130, 260, 260);
      c.restore();
    }

    // the light names him
    const na = ease((t - 22.8) / 0.9);
    if (t > 22.75 && t < 24.2) spark(c, V.x, GROUND - 100, 150, 1 - seg(t, 22.75, 24.2), 7);
    if (na > 0) {
      const hy = GROUND - 128 * K / 2 - 30 - 70;
      c.save();
      c.globalCompositeOperation = "lighter";
      const lg = c.createRadialGradient(V.x, GROUND, 0, V.x, GROUND, 90);
      lg.addColorStop(0, rgba(BEAM.red, 0.45 * na)); lg.addColorStop(1, rgba(BEAM.red, 0));
      c.fillStyle = lg; c.beginPath(); c.ellipse(V.x, GROUND + 4, 90, 18, 0, 0, TAU); c.fill();
      c.restore();
      c.globalAlpha = na;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = `700 ${40 + 4 * (1 - na)}px ${FONT_DISPLAY}`;
      c.shadowColor = BEAM.red; c.shadowBlur = 24;
      c.fillStyle = goldFill(c, hy, 40, 1);
      spaced(c, "VYSE", V.x, hy - (1 - na) * 10, 14);
      c.shadowBlur = 0;
      c.globalAlpha = 1;
    }
  }

  private beam(c: C, x0: number, x1: number, y: number, col: string, a: number, now: number) {
    if (x1 <= x0) return;
    c.save(); c.globalCompositeOperation = "lighter";
    const g = c.createLinearGradient(0, y - 10, 0, y + 10);
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba(col, 0.75 * a)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(x0, y - 10, x1 - x0, 20);
    c.fillStyle = `rgba(255,255,255,${0.55 * a * (0.85 + 0.15 * Math.sin(now * 9))})`;
    c.fillRect(x0, y - 1, x1 - x0, 2);
    c.restore();
  }
}

// ---------------------------------------------------------------- shot three's world, painted once

function paintInside(g: C) {
  const CEIL = 362, MOUTH = 610, CH = 214, OPEN = 56;
  // the rock everything is cut from
  g.fillStyle = "#120c0a"; g.fillRect(-60, -60, 1400, 900);
  // the passage wall and the chamber wall, block by block
  const R = rng(7);
  const course = (y0: number, y1: number, x0: number, x1: number, hgt: number, base: [number, number, number]) => {
    for (let y = y1, row = 0; y > y0; y -= hgt, row++) {
      const top = Math.max(y0, y - hgt);
      let x = x0 - (row % 2) * 40 - R() * 30;
      while (x < x1) {
        const bw = 70 + R() * 50, v = (R() - 0.5) * 0.18;
        const [r, gg, b] = base.map((q) => Math.round(q * (1 + v)));
        const bg = g.createLinearGradient(0, top, 0, y);
        bg.addColorStop(0, `rgb(${r + 14},${gg + 10},${b + 6})`); bg.addColorStop(1, `rgb(${r - 10},${gg - 8},${b - 6})`);
        g.fillStyle = bg; g.beginPath(); g.roundRect(Math.max(x0, x) + 1.5, top + 1.5, Math.min(x1, x + bw) - Math.max(x0, x) - 3, y - top - 3, 2); g.fill();
        g.fillStyle = "rgba(255,220,170,0.1)"; g.fillRect(Math.max(x0, x) + 2, top + 1.5, Math.min(x1, x + bw) - Math.max(x0, x) - 4, 2);
        g.fillStyle = "rgba(20,8,4,0.2)";
        for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + R() * bw, top + 4 + R() * (y - top - 8), 0.8 + R() * 1.4, 0, TAU); g.fill(); }
        x += bw;
      }
    }
  };
  g.fillStyle = "#24160f"; g.fillRect(OPEN, CEIL, MOUTH - OPEN, GROUND - CEIL);
  course(CEIL, GROUND, OPEN, MOUTH, 40, [106, 78, 56]);
  g.fillStyle = "#24160f"; g.fillRect(MOUTH, CH, 1340 - MOUTH, GROUND - CH);
  course(CH + 48, GROUND, MOUTH, 1340, 46, [96, 72, 58]);
  // the chamber's ceiling, painted as a night: blue, with yellow stars, as the old tombs are
  const cg = g.createLinearGradient(0, CH, 0, CH + 48);
  cg.addColorStop(0, "#14204a"); cg.addColorStop(1, "#1d2c5c");
  g.fillStyle = cg; g.fillRect(MOUTH, CH, 1340 - MOUTH, 48);
  g.fillStyle = "#e2b85c";
  for (let x = MOUTH + 22, i = 0; x < 1340; x += 34, i++) {
    const sy = CH + 14 + (i % 2) * 18;
    g.save(); g.translate(x, sy); g.beginPath();
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.4 : 6, a = -Math.PI / 2 + (k * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill(); g.restore();
  }
  g.fillStyle = "#c46a3a"; g.fillRect(MOUTH, CH + 48, 1340 - MOUTH, 4);
  // the lintel where the passage opens into the chamber
  g.fillStyle = "#3a281c"; g.fillRect(MOUTH - 22, CH, 22, CEIL - CH + 26);
  g.fillStyle = "rgba(255,210,160,0.15)"; g.fillRect(MOUTH - 22, CEIL + 22, 22, 4);
  g.fillStyle = "#2c1d14"; g.fillRect(OPEN, CEIL - 10, MOUTH - OPEN, 16);
  // the floor
  const fg = g.createLinearGradient(0, GROUND, 0, 820);
  fg.addColorStop(0, "#3a281e"); fg.addColorStop(1, "#140c08");
  g.fillStyle = fg; g.fillRect(-60, GROUND, 1400, 200);
  g.strokeStyle = "rgba(255,200,150,0.16)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-60, GROUND); g.lineTo(1340, GROUND); g.stroke();
  for (let x = OPEN; x < 1340; x += 120 + R() * 40) { g.strokeStyle = "rgba(10,4,2,0.35)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, GROUND); g.lineTo(x - 30, 820); g.stroke(); }
  // sand blown in through the breach
  const sand = g.createLinearGradient(0, 0, 260, 0);
  sand.addColorStop(0, "rgba(150,110,90,0.9)"); sand.addColorStop(1, "rgba(150,110,90,0)");
  g.fillStyle = sand; g.beginPath(); g.moveTo(-60, GROUND + 10); g.quadraticCurveTo(80, GROUND - 22, 260, GROUND + 2); g.lineTo(260, GROUND + 30); g.lineTo(-60, GROUND + 30); g.fill();
  // the painted wall of the passage
  paintGlyphs(g);
  // the breach: night outside, through a ragged opening
  g.save();
  g.beginPath(); g.moveTo(-60, CEIL + 40); g.lineTo(18, CEIL + 52); g.lineTo(40, CEIL + 90); g.lineTo(30, CEIL + 130); g.lineTo(58, CEIL + 170); g.lineTo(44, CEIL + 220); g.lineTo(66, GROUND - 6); g.lineTo(-60, GROUND - 6); g.closePath();
  const ng = g.createLinearGradient(0, CEIL + 40, 0, GROUND);
  ng.addColorStop(0, "#10122e"); ng.addColorStop(0.7, "#22213f"); ng.addColorStop(1, "#3c3048");
  g.fillStyle = ng; g.fill(); g.clip();
  g.fillStyle = "#fff4dc"; for (const [sx, sy, sr] of [[8, CEIL + 80, 1.2], [26, CEIL + 140, 0.8], [-20, CEIL + 110, 1]]) { g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill(); }
  g.fillStyle = "#2a1a26"; g.beginPath(); g.moveTo(-60, GROUND - 6); g.quadraticCurveTo(0, GROUND - 40, 70, GROUND - 14); g.lineTo(70, GROUND); g.lineTo(-60, GROUND); g.fill();
  g.restore();
  // rubble from the blast
  const S = rng(31);
  for (let i = 0; i < 14; i++) {
    const rx = 40 + S() * 170, rs = 5 + S() * 14;
    g.fillStyle = `rgb(${96 + S() * 40},${66 + S() * 26},${52 + S() * 18})`;
    g.save(); g.translate(rx, GROUND - rs * 0.3); g.rotate(S() * 3); g.beginPath(); g.roundRect(-rs / 2, -rs / 2, rs, rs * 0.8, 2); g.fill(); g.restore();
  }
}

/** The painted wall of the passage: a frieze, an ankh, an eye, a heron, water, a seated scribe, and a hand with one finger too many. */
function paintGlyphs(g: C) {
  const RED = "#b8482c", BLUE = "#2f6f9a", GOLDP = "#d7a442", BLK = "#1c120c", WHITE = "#e8d8b8";
  // the frieze above and the band below
  for (let x = 90, i = 0; x < 590; x += 16, i++) { g.fillStyle = [RED, BLUE, GOLDP][i % 3]; g.fillRect(x, 400, 12, 14); }
  g.fillStyle = BLK; g.fillRect(90, 396, 500, 3); g.fillRect(90, 416, 500, 2);
  g.fillStyle = RED; g.fillRect(90, 548, 500, 4); g.fillStyle = BLUE; g.fillRect(90, 554, 500, 3);
  const y = 480;
  g.lineCap = "round"; g.lineJoin = "round";
  // ankh
  g.strokeStyle = GOLDP; g.lineWidth = 5;
  g.beginPath(); g.ellipse(140, y - 26, 9, 14, 0, 0, TAU); g.moveTo(140, y - 12); g.lineTo(140, y + 40); g.moveTo(122, y - 6); g.lineTo(158, y - 6); g.stroke();
  // the eye
  g.strokeStyle = BLK; g.lineWidth = 4;
  g.fillStyle = WHITE; g.beginPath(); g.moveTo(196, y); g.quadraticCurveTo(222, y - 24, 252, y); g.quadraticCurveTo(222, y + 13, 196, y); g.fill(); g.stroke();
  g.fillStyle = BLUE; g.beginPath(); g.arc(223, y - 3, 6, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(218, y + 9); g.quadraticCurveTo(214, y + 32, 232, y + 32); g.moveTo(244, y + 6); g.lineTo(254, y + 34); g.moveTo(196, y - 14); g.quadraticCurveTo(224, y - 34, 256, y - 12); g.stroke();
  // a heron
  g.fillStyle = WHITE; g.strokeStyle = BLK; g.lineWidth = 2.5;
  g.beginPath(); g.ellipse(312, y + 4, 18, 10, -0.2, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = WHITE; g.lineWidth = 4; g.beginPath(); g.moveTo(326, y - 2); g.quadraticCurveTo(336, y - 26, 324, y - 34); g.stroke();
  g.strokeStyle = BLK; g.lineWidth = 2.5; g.beginPath(); g.moveTo(322, y - 34); g.lineTo(344, y - 30); g.moveTo(306, y + 13); g.lineTo(302, y + 40); g.moveTo(316, y + 13); g.lineTo(320, y + 40); g.stroke();
  // water
  g.strokeStyle = BLUE; g.lineWidth = 3.5;
  for (const dy of [-8, 6, 20]) { g.beginPath(); for (let i = 0; i <= 8; i++) { const xx = 372 + i * 7; i ? g.lineTo(xx, y + dy + (i % 2 ? -5 : 5)) : g.moveTo(xx, y + dy + 5); } g.stroke(); }
  // a seated scribe, in red ochre
  g.fillStyle = RED;
  g.beginPath(); g.arc(460, y - 22, 7, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(452, y - 14); g.lineTo(468, y - 14); g.lineTo(472, y + 14); g.lineTo(484, y + 16); g.lineTo(484, y + 30); g.lineTo(446, y + 30); g.closePath(); g.fill();
  g.strokeStyle = RED; g.lineWidth = 3.5; g.beginPath(); g.moveTo(466, y - 8); g.lineTo(484, y - 2); g.stroke();
  g.fillStyle = WHITE; g.fillRect(482, y - 8, 10, 7);
  // a hand, open, with six fingers. Nobody will notice. Yet.
  const hx = 540, hy = y + 16;
  g.strokeStyle = RED; g.lineWidth = 3.6;
  g.beginPath(); g.ellipse(hx, hy, 12, 14, 0, 0, TAU); g.stroke();
  g.beginPath(); for (let i = 0; i < 6; i++) { const a = -Math.PI * (0.15 + i * 0.14); g.moveTo(hx + Math.cos(a) * 12, hy + Math.sin(a) * 14); g.lineTo(hx + Math.cos(a) * 30, hy + Math.sin(a) * 32); } g.stroke();
}
