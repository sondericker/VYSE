// The opening: Giza, 1837. Vyse blasts his way into the Great Pyramid and finds the first chamber.
// No words but the place and the year, and at the very end the one the light gives him.
// Everything is drawn in a 1280 x 800 stage, scaled to the window. Any key skips it.
import { app } from "../app";
import { audio } from "../audio/audio";
import { TIERS } from "../levels";
import { BEAM, FONT_DISPLAY, FONT_MONO, FONT_TEXT, GOLD, LAW, rgba, rng } from "../render/theme";
import { C, Scene, clamp01, drawSky, ease, easeOut, goldFill, makeCanvas, spaced, vignette } from "./common";
import { PlayScene } from "./play";

const END = 24.2;            // seconds: the scene hands over to the first chamber here
const GROUND_A = 600, GROUND = 640;
const INK = "#120b10";       // Vyse and his keg against the dusk

// ---------------------------------------------------------------- the cast, drawn

interface Pose {
  walk?: number;     // phase of the stride, in radians; undefined = standing
  facing?: number;   // 1 east, -1 west
  crouch?: number;   // 0..1
  ears?: number;     // 0..1: hands over the ears
  torch?: boolean;   // carrying the torch
  hat?: boolean;     // the hat is on his head
  bob?: number;      // a small hop, in stage units
}

/** Vyse in silhouette: frock coat, top hat, a torch. x, y are his feet. Returns the torch flame's position. */
function drawVyse(c: C, x: number, y: number, k: number, p: Pose, now: number): [number, number] {
  const f = p.facing ?? 1, cr = p.crouch ?? 0, ears = p.ears ?? 0;
  const sw = p.walk === undefined ? 0 : Math.sin(p.walk);
  c.save();
  c.translate(x, y - (p.bob ?? 0) * k);
  c.scale(k * f, k);
  c.fillStyle = INK; c.strokeStyle = INK; c.lineCap = "round"; c.lineJoin = "round";
  const hip = -30 + cr * 10;
  // legs
  c.lineWidth = 4.2;
  c.beginPath();
  c.moveTo(-1, hip); c.lineTo(-2 + sw * 8 - cr * 6, hip + 14 - cr * 2); c.lineTo(-3 + sw * 10, 0);
  c.moveTo(1, hip); c.lineTo(2 - sw * 8 + cr * 8, hip + 14 - cr * 2); c.lineTo(3 - sw * 10, 0);
  c.stroke();
  // boots
  c.beginPath(); c.ellipse(-1 + sw * 10, -1, 4, 1.8, 0, 0, 6.283); c.ellipse(5 - sw * 10, -1, 4, 1.8, 0, 0, 6.283); c.fill();
  // the frock coat, its tails swinging behind
  const sh = hip - 25, tail = 4 + Math.abs(sw) * 3 + cr * 2;
  c.beginPath();
  c.moveTo(-7, sh); c.lineTo(7, sh);
  c.lineTo(9, hip + 1); c.lineTo(3, hip + 3);
  c.lineTo(-6 - tail, hip + 6 - cr * 2); c.lineTo(-9, hip - 2);
  c.closePath(); c.fill();
  // head and side-whiskers
  const hy = sh - 7;
  c.beginPath(); c.arc(0.6, hy, 5.6, 0, 6.283); c.fill();
  // arms
  c.lineWidth = 3.4;
  let flame: [number, number];
  if (ears > 0) {
    // hands clapped over his ears, elbows out
    const e = ease(ears);
    c.beginPath();
    c.moveTo(-5, sh + 2); c.lineTo(-11 - 2 * e, sh - 4 * e); c.lineTo(-5, hy);
    c.moveTo(5, sh + 2); c.lineTo(11 + 2 * e, sh - 4 * e); c.lineTo(6, hy);
    c.stroke();
    flame = [NaN, NaN];
  } else {
    // the free arm swings
    c.beginPath(); c.moveTo(-4, sh + 2); c.lineTo(-6 - sw * 5, sh + 13); c.lineTo(-5 - sw * 7, sh + 22); c.stroke();
    if (p.torch) {
      // the torch arm reaches forward and up (or down to the fuse when he crouches)
      const hx = 12 + cr * 4, hhy = sh + 9 + cr * 10;
      c.beginPath(); c.moveTo(4, sh + 2); c.lineTo(9, sh + 9); c.lineTo(hx, hhy); c.stroke();
      const tx = hx + 4 + cr * 6, ty = hhy - 15 + cr * 22;
      c.strokeStyle = "#2a1a10"; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(hx - 1, hhy + 5); c.lineTo(tx, ty); c.stroke();
      flame = [tx, ty - 2];
    } else {
      c.beginPath(); c.moveTo(4, sh + 2); c.lineTo(6 + sw * 5, sh + 13); c.lineTo(5 + sw * 7, sh + 22); c.stroke();
      flame = [NaN, NaN];
    }
  }
  if (p.hat !== false) drawHat(c, 0.6, hy - 4.6, 1, 0);
  c.restore();
  if (isNaN(flame[0])) return flame;
  // the flame, in stage units
  return [x + flame[0] * k * f, y - (p.bob ?? 0) * k + flame[1] * k];
}

/** A tall 1830s top hat; (x, y) is the middle of the brim. */
function drawHat(c: C, x: number, y: number, k: number, rot: number) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k);
  c.fillStyle = INK;
  c.beginPath(); c.ellipse(0, 0, 9.5, 1.8, 0, 0, 6.283); c.fill();
  c.beginPath(); c.moveTo(-6, 0); c.lineTo(-6.8, -13); c.quadraticCurveTo(0, -14.6, 6.8, -13); c.lineTo(6, 0); c.closePath(); c.fill();
  c.restore();
}

/** A torch flame with its glow. Size in stage units. */
function drawFlame(c: C, x: number, y: number, size: number, now: number, glow = 1) {
  if (isNaN(x)) return;
  const fl = 0.85 + 0.15 * Math.sin(now * 23) * Math.sin(now * 7.3 + 1);
  c.save();
  c.globalCompositeOperation = "lighter";
  const r = size * 9 * fl * glow;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "rgba(255,210,130,0.55)"); g.addColorStop(0.3, "rgba(255,150,60,0.18)"); g.addColorStop(1, "rgba(255,120,40,0)");
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  const hgt = size * 2.4 * fl, wid = size * 0.9;
  const fg = c.createLinearGradient(0, y + size * 0.6, 0, y - hgt);
  fg.addColorStop(0, "#fff6d8"); fg.addColorStop(0.35, "#ffd27a"); fg.addColorStop(0.75, "#ff8a2a"); fg.addColorStop(1, "rgba(255,80,20,0)");
  c.fillStyle = fg;
  const lean = Math.sin(now * 5.1) * size * 0.25;
  c.beginPath();
  c.moveTo(x - wid, y + size * 0.3);
  c.quadraticCurveTo(x - wid * 1.1, y - hgt * 0.5, x + lean, y - hgt);
  c.quadraticCurveTo(x + wid * 1.1, y - hgt * 0.5, x + wid, y + size * 0.3);
  c.quadraticCurveTo(x, y + size * 0.9, x - wid, y + size * 0.3);
  c.fill();
  c.restore();
}

/** The powder keg, its staves and hoops, with XXX burnt into it. */
function drawKeg(c: C, x: number, y: number, k: number, roll: number, lit = 0) {
  c.save(); c.translate(x, y - 11 * k); c.scale(k, k);
  if (roll) { c.rotate(roll); }
  const g = c.createLinearGradient(-10, 0, 10, 0);
  g.addColorStop(0, "#2b1a10"); g.addColorStop(0.45, lit ? "#8a5a32" : "#4a2e1a"); g.addColorStop(1, "#1e120a");
  c.fillStyle = g;
  c.beginPath(); c.moveTo(-8, -11); c.quadraticCurveTo(-11.5, 0, -8, 11); c.lineTo(8, 11); c.quadraticCurveTo(11.5, 0, 8, -11); c.closePath(); c.fill();
  c.strokeStyle = "#141010"; c.lineWidth = 1.4;
  for (const yy of [-7, 7]) { c.beginPath(); c.moveTo(-10, yy); c.lineTo(10, yy); c.stroke(); }
  if (lit) {
    c.fillStyle = `rgba(255,230,190,${0.55 * lit})`;
    c.font = `800 6px ${FONT_MONO}`; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("XXX", 0, 0.5);
  }
  c.restore();
}

// ---------------------------------------------------------------- the blast, worked out once

interface Bit { x: number; y: number; vx: number; vy: number; r: number; spin: number; shade: number }
const R = rng(1837);
const CHUNKS: Bit[] = Array.from({ length: 46 }, () => {
  const a = -Math.PI * (0.08 + R() * 0.84), s = 260 + R() * 620;
  return { x: (R() - 0.5) * 40, y: -(R() * 50), vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 3 + R() * 9, spin: (R() - 0.5) * 18, shade: R() };
});
const SPARKS: Bit[] = Array.from({ length: 40 }, () => {
  const a = -Math.PI * R(), s = 400 + R() * 900;
  return { x: 0, y: -20, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 1 + R() * 1.6, spin: 0, shade: R() };
});
const SMOKE: Bit[] = Array.from({ length: 30 }, () => {
  const a = -Math.PI * (0.05 + R() * 0.9), s = 40 + R() * 160;
  return { x: (R() - 0.5) * 60, y: -R() * 60, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, r: 28 + R() * 46, spin: R() * 6.28, shade: R() };
});
const HOLE: [number, number][] = (() => {
  const pts: [number, number][] = [];
  const n = 15;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * Math.PI;   // the upper half: a ragged arch
    const j = 0.82 + R() * 0.3;
    pts.push([Math.cos(a) * 58 * j, Math.sin(a) * 92 * j]);
  }
  return pts;
})();

// ---------------------------------------------------------------- the scene

/** Steps fall on these beats, in seconds. */
function steps(from: number, to: number, every: number): number[] {
  const out: number[] = [];
  for (let t = from; t < to; t += every) out.push(t);
  return out;
}

export class IntroScene implements Scene {
  private born = -1;
  private done = false;
  private fired = new Set<number>();
  private events: [number, () => void][] = [];
  private dark: [HTMLCanvasElement, C] | null = null;

  enter() {
    this.born = app.now;
    const E = (t: number, f: () => void) => this.events.push([t, f]);
    for (const t of steps(6.3, 7.6, 0.42)) E(t, () => audio.sfx("step"));
    E(8.15, () => audio.sfx("fuse"));
    E(10.4, () => audio.sfx("blast"));
    for (const t of [10.75, 11.05, 11.4, 11.9]) E(t, () => audio.sfx("rubble"));
    E(12.4, () => audio.sfx("bump"));
    for (const t of steps(13.7, 15.0, 0.36)) E(t, () => audio.sfx("step"));
    E(15.55, () => audio.setMood("room"));
    for (const t of steps(15.9, 21.4, 0.4)) E(t, () => audio.sfx("step"));
    E(20.55, () => audio.sfx("enter"));
    E(21.75, () => audio.sfx("light"));
  }

  private finish() {
    if (this.done) return;
    this.done = true;
    app.go(new PlayScene(TIERS[0].rooms[0]));
  }
  key(_code: string, repeat: boolean) { if (!repeat && app.now - this.born > 0.6) this.finish(); }
  click() { if (app.now - this.born > 0.6) this.finish(); }

  update() {
    const t = app.now - this.born;
    this.events.forEach(([at, f], i) => { if (t >= at && !this.fired.has(i)) { this.fired.add(i); if (t - at < 0.5) f(); } });
    if (t > END) this.finish();
  }

  draw(c: C, w: number, h: number, now: number) {
    const t = app.now - this.born;
    const u = app.u, ox = (w - 1280 * u) / 2, oy = (h - 800 * u) / 2;
    // the camera shakes for a second after the blast
    const sk = t > 10.4 && t < 11.8 ? Math.pow(1 - (t - 10.4) / 1.4, 2) * 16 : 0;
    const shx = sk * Math.sin(t * 91), shy = sk * Math.cos(t * 73);
    const stage = () => c.setTransform(u, 0, 0, u, ox + shx * u, oy + shy * u);

    if (t < 5) this.shotDesert(c, w, h, now, t, stage);
    else if (t < 15.3) this.shotFace(c, w, h, now, t, stage);
    else this.shotInside(c, w, h, now, t, stage, u, ox, oy);

    c.setTransform(1, 0, 0, 1, 0, 0);
    vignette(c, w, h, 0.6);
    // letterbox bars: it is a film
    const bar = h * 0.075;
    c.fillStyle = "#030306";
    c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar);
    // a dip to black between the shots
    const dip = (at: number, half: number) => 1 - ease(Math.abs(t - at) / half);
    const d = Math.max(dip(5, 0.28), dip(15.4, 0.32), 1 - ease(t / 0.8));
    if (d > 0) { c.fillStyle = `rgba(3,3,6,${d})`; c.fillRect(0, 0, w, h); }
    // the white of the blast
    if (t > 10.4 && t < 11) { c.fillStyle = `rgba(255,250,235,${Math.pow(1 - (t - 10.4) / 0.6, 2.2)})`; c.fillRect(0, 0, w, h); }
    // how to skip
    const ha = clamp01((t - 1.2) / 1) * (1 - clamp01((t - 6) / 1.5)) * 0.4;
    if (ha > 0) {
      c.font = `italic 500 ${u * 17}px ${FONT_TEXT}`; c.textAlign = "right"; c.textBaseline = "middle";
      c.fillStyle = `rgba(240,225,200,${ha})`;
      c.fillText("any key to skip", w - u * 36, h - bar / 2);
    }
  }

  // ---- shot one: the desert at dusk, the pyramid, a small man rolling a keg
  private shotDesert(c: C, w: number, h: number, now: number, t: number, stage: () => void) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    drawSky(c, w, h, now, 1, 0.75);
    stage();
    // the sun has just gone: a band of rose along the horizon
    const hz = c.createLinearGradient(0, 420, 0, GROUND_A);
    hz.addColorStop(0, "rgba(255,140,110,0)"); hz.addColorStop(1, "rgba(255,150,110,0.38)");
    c.fillStyle = hz; c.fillRect(-800, 420, 2880, GROUND_A - 420);
    // a far pyramid, then the Great one, lit on its west face by the afterglow
    this.pyramid(c, 250, 470, 150, 0.55);
    this.pyramid(c, 860, 140, 520, 1);
    // the sand
    const sand = c.createLinearGradient(0, GROUND_A, 0, 800);
    sand.addColorStop(0, "#3a2630"); sand.addColorStop(1, "#140c14");
    c.fillStyle = sand; c.fillRect(-800, GROUND_A, 2880, 400);
    c.strokeStyle = "rgba(255,170,140,0.18)"; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-800, GROUND_A); c.lineTo(2080, GROUND_A); c.stroke();
    // the place and the year
    const ca = ease((t - 0.7) / 1.1) * (1 - ease((t - 3.7) / 0.9));
    if (ca > 0) {
      c.globalAlpha = ca;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = `600 34px ${FONT_DISPLAY}`;
      c.fillStyle = goldFill(c, 232, 34);
      spaced(c, "GIZA", 400, 232, 16);
      c.font = `italic 500 24px ${FONT_TEXT}`;
      c.fillStyle = "rgba(240,215,170,0.85)";
      spaced(c, "eighteen thirty-seven", 400, 274, 3);
      c.globalAlpha = 1;
    }
    // Vyse, small, rolling his keg towards the foot of the pyramid
    const k = (t - 0.3) / 4.7, x = -40 + 380 * clamp01(k);
    const walk = clamp01(k) < 1 ? t * 7.5 : undefined;
    drawKeg(c, x + 26, GROUND_A, 0.6, (x + 26) / 6.6);
    const fl = drawVyse(c, x, GROUND_A, 0.6, { walk, torch: true }, now);
    drawFlame(c, fl[0], fl[1], 3.2, now);
  }

  /** A pyramid seen a little from the west: a lit face and a face in shadow. */
  private pyramid(c: C, ax: number, ay: number, half: number, light: number) {
    const by = GROUND_A, ridge = ax + half * 0.28;
    c.fillStyle = `rgba(${Math.round(120 * light)},${Math.round(76 * light)},${Math.round(70 * light)},1)`;
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(ridge, by); c.lineTo(ax - half, by); c.closePath(); c.fill();
    c.fillStyle = `rgba(${Math.round(44 * light)},${Math.round(30 * light)},${Math.round(52 * light)},1)`;
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + half, by); c.lineTo(ridge, by); c.closePath(); c.fill();
    // courses of stone, faint
    c.strokeStyle = `rgba(20,10,16,${0.25 * light})`; c.lineWidth = 1;
    for (let y = ay + 18; y < by; y += 14) {
      const f = (y - ay) / (by - ay);
      c.beginPath(); c.moveTo(ax - half * f, y); c.lineTo(ax + half * f, y); c.stroke();
    }
    c.strokeStyle = `rgba(255,190,150,${0.28 * light})`;
    c.beginPath(); c.moveTo(ax - half, by); c.lineTo(ax, ay); c.stroke();
  }

  // ---- shot two: the foot of the pyramid. The keg, the fuse, the blast, the hat.
  private shotFace(c: C, w: number, h: number, now: number, t: number, stage: () => void) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    drawSky(c, w, h, now, 0.85, 0.8);
    stage();
    const blown = t >= 10.4;
    const KX = 760;                       // where the keg stands, and the hole will be
    // the face: big courses of sandstone, sloping away up to the right
    c.save();
    c.beginPath(); c.moveTo(430, GROUND); c.lineTo(1010, -80); c.lineTo(2200, -80); c.lineTo(2200, GROUND); c.closePath();
    const fg = c.createLinearGradient(0, -80, 0, GROUND);
    fg.addColorStop(0, "#4a3038"); fg.addColorStop(1, "#8a5c48");
    c.fillStyle = fg; c.fill();
    c.clip();
    const S = rng(91);
    for (let row = 0, y = GROUND; y > -80; row++, y -= 46) {
      let x = 300 + (row % 2) * 48;
      c.strokeStyle = "rgba(30,16,20,0.45)"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(300, y); c.lineTo(2200, y); c.stroke();
      while (x < 2200) {
        const bw = 80 + S() * 50;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 46); c.stroke();
        c.fillStyle = `rgba(255,200,160,${0.04 + S() * 0.06})`; c.fillRect(x + 2, y - 44, bw - 4, 6);
        x += bw;
      }
    }
    c.restore();
    c.strokeStyle = "rgba(255,190,150,0.35)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(430, GROUND); c.lineTo(1010, -80); c.stroke();
    // the sand
    const sand = c.createLinearGradient(0, GROUND, 0, 800);
    sand.addColorStop(0, "#4a3030"); sand.addColorStop(1, "#1a1016");
    c.fillStyle = sand; c.fillRect(-800, GROUND, 2880, 260);

    // the hole, once there is one
    if (blown) this.hole(c, KX, GROUND, t);

    // the keg and its fuse
    const handX = t < 6.2 ? 700 : t < 7.6 ? 700 - 400 * easeOut((t - 6.2) / 1.4) : 300;
    const fuse: [number, number][] = [];
    const fx0 = KX - 12, fy0 = GROUND - 6, fx1 = handX, fy1 = GROUND - 2;
    for (let i = 0; i <= 40; i++) {
      const s = i / 40;
      fuse.push([fx0 + (fx1 - fx0) * s, fy0 + (fy1 - fy0) * s + Math.sin(s * Math.PI) * 6 + Math.sin(s * 19) * 1.2]);
    }
    if (!blown) {
      const burn = clamp01((t - 8.2) / 2.2);      // how much of the fuse is gone, from Vyse's end
      if (t > 6.2) {
        c.lineWidth = 2; c.lineCap = "round";
        c.strokeStyle = "#c8a878";
        c.beginPath(); fuse.forEach(([x, y], i) => { if (i / 40 <= 1 - burn + 1e-6) i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
        c.strokeStyle = "rgba(30,20,20,0.8)";
        c.beginPath(); fuse.forEach(([x, y], i) => { if (i / 40 >= 1 - burn) i && i / 40 - 1 / 40 >= 1 - burn ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
      }
      drawKeg(c, KX, GROUND, 2.1, 0, 1);
      if (t > 8.2) {
        // the spark, eating its way along
        const i = Math.round((1 - burn) * 40), [sx, sy] = fuse[Math.max(0, Math.min(40, i))];
        c.save(); c.globalCompositeOperation = "lighter";
        const r = 26 + 8 * Math.sin(now * 40);
        const g = c.createRadialGradient(sx, sy, 0, sx, sy, r);
        g.addColorStop(0, "rgba(255,255,230,1)"); g.addColorStop(0.2, "rgba(255,200,90,0.7)"); g.addColorStop(1, "rgba(255,120,40,0)");
        c.fillStyle = g; c.fillRect(sx - r, sy - r, r * 2, r * 2);
        const SP = rng(Math.floor(now * 30));
        c.strokeStyle = "rgba(255,230,160,0.9)"; c.lineWidth = 1.2;
        for (let j = 0; j < 7; j++) {
          const a = -Math.PI * SP(), l = 6 + SP() * 14;
          c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); c.stroke();
        }
        c.restore();
      }
    }

    // the torch, planted in the sand while he waits, picked up again after
    const planted = t > 8.55 && t < 13.4;
    if (planted) {
      c.strokeStyle = "#2a1a10"; c.lineWidth = 5; c.lineCap = "round";
      c.beginPath(); c.moveTo(262, GROUND + 4); c.lineTo(270, GROUND - 70); c.stroke();
      drawFlame(c, 270, GROUND - 74, 8, now);
    }

    // Vyse
    const K = 2.4;
    let x = 700, pose: Pose = { torch: true, facing: -1 };
    if (t < 6.2) {
      // he pats the keg, pleased with it
      x = 700; pose = { torch: true, facing: 1, bob: Math.max(0, Math.sin((t - 5) * 9)) * 1.6 * (t > 5.3 && t < 6 ? 1 : 0) };
    } else if (t < 7.6) {
      x = handX + 10; pose = { torch: true, facing: 1, walk: -t * 7 };   // backing away, paying out the fuse
    } else if (t < 8.5) {
      x = 310; pose = { torch: true, facing: 1, crouch: ease((t - 7.6) / 0.35) * (1 - ease((t - 8.3) / 0.2)) };
    } else if (t < 9.1) {
      x = 310 - 90 * easeOut((t - 8.5) / 0.5); pose = { torch: false, facing: 1, walk: t * 14 };   // scurrying back
    } else if (t < 10.4) {
      // hands over his ears; a nervous little tremble
      x = 220 + Math.sin(now * 60) * 0.6; pose = { facing: 1, ears: ease((t - 9.1) / 0.3), hat: true };
    } else if (t < 13.0) {
      x = 220; pose = { facing: 1, ears: 1 - ease((t - 11.6) / 0.5), hat: t >= 12.4 };
    } else if (t < 13.6) {
      // dusts himself off, picks up the torch
      x = 220 + 40 * ease((t - 13.0) / 0.5); pose = { facing: 1, bob: Math.abs(Math.sin((t - 13) * 18)) * 1.2, torch: t > 13.4 };
    } else {
      // and walks in
      const k = clamp01((t - 13.6) / 1.4);
      x = 260 + 440 * k; pose = { torch: true, facing: 1, walk: t * 7.5 };
    }
    const into = clamp01((t - 14.7) / 0.5);        // swallowed by the dark of the hole
    c.globalAlpha = 1 - into;
    const fl = drawVyse(c, x, GROUND, K * (1 - 0.12 * into), pose, now);
    if (pose.torch) drawFlame(c, fl[0], fl[1], 7, now);
    c.globalAlpha = 1;

    // the hat's flight: up with the blast, a long tumble, and down onto his head
    if (t >= 10.4 && t < 12.4) {
      const p = (t - 10.4) / 2;
      const hx = 221.4 + Math.sin(p * Math.PI) * 30, hy = GROUND - 92 * K / 2.4 * 1 - 4 * 330 * p * (1 - p);
      drawHat(c, hx, hy - 20, K, p * Math.PI * 6);
    }
    // a puff of soot from him when the hat lands, and two coughs
    for (const at of [12.4, 12.75, 13.05]) {
      const a = t - at;
      if (a > 0 && a < 0.8) {
        c.fillStyle = `rgba(50,40,45,${0.55 * (1 - a / 0.8)})`;
        c.beginPath(); c.arc(236 + a * 30, GROUND - 150 - a * 40, 8 + a * 22, 0, 6.283); c.fill();
      }
    }

    if (blown) this.blast(c, KX, GROUND - 18, t - 10.4, now);
  }

  private hole(c: C, x: number, y: number, t: number) {
    c.save(); c.translate(x, y);
    const path = (k: number, dx = 0, dy = 0) => {
      c.beginPath(); HOLE.forEach(([px, py], i) => (i ? c.lineTo(px * k + dx, py * k + dy) : c.moveTo(px * k + dx, py * k + dy))); c.closePath();
    };
    // soot blown out across the stone around it
    const sg = c.createRadialGradient(0, -40, 40, 0, -40, 160);
    sg.addColorStop(0, "rgba(20,10,12,0.75)"); sg.addColorStop(1, "rgba(20,10,12,0)");
    c.fillStyle = sg; c.fillRect(-170, -210, 340, 210);
    // cracks running out from the breach
    const CR = rng(44);
    c.strokeStyle = "rgba(25,12,14,0.7)"; c.lineWidth = 2; c.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + 0.15 + CR() * (Math.PI - 0.3);
      let px = Math.cos(a) * 62, py = Math.sin(a) * 95 - 4;
      c.beginPath(); c.moveTo(px, py);
      for (let j = 0; j < 3; j++) { px += Math.cos(a + (CR() - 0.5)) * (14 + CR() * 18); py += Math.sin(a + (CR() - 0.5)) * (14 + CR() * 18); c.lineTo(px, py); }
      c.stroke();
    }
    // the thickness of the wall: broken stone, lit from outside, seen at a slant
    path(1.12);
    c.fillStyle = "#b07a5a"; c.fill();
    path(1.0, 9, 4);
    c.fillStyle = "#6a4232"; c.fill();
    // and the dark beyond
    path(0.86, 14, 8);
    const g = c.createRadialGradient(14, -30, 4, 14, -30, 100);
    g.addColorStop(0, "#020104"); g.addColorStop(1, "#160c12");
    c.fillStyle = g; c.fill();
    // inside, very deep, the faintest gold: something is lit in there
    const breath = 0.5 + 0.5 * Math.sin(t * 2);
    const ig = c.createRadialGradient(10, -40, 0, 10, -40, 40);
    ig.addColorStop(0, rgba(GOLD, 0.06 + 0.05 * breath * clamp01((t - 12) / 2))); ig.addColorStop(1, rgba(GOLD, 0));
    c.fillStyle = ig; c.fill();
    // rubble at its foot
    const S = rng(1837);
    for (let i = 0; i < 16; i++) {
      const rx = (S() - 0.5) * 170, rs = 6 + S() * 14;
      c.fillStyle = `rgb(${110 + S() * 40},${72 + S() * 30},${58 + S() * 20})`;
      c.save(); c.translate(rx, -rs * 0.4); c.rotate(S() * 3); c.fillRect(-rs / 2, -rs / 2, rs, rs * 0.8); c.restore();
    }
    c.restore();
  }

  private blast(c: C, x: number, y: number, a: number, now: number) {
    c.save();
    // the fireball
    if (a < 1) {
      c.globalCompositeOperation = "lighter";
      const r = 230 * easeOut(a / 0.35), al = 1 - ease(a / 1);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,235,${al})`); g.addColorStop(0.3, `rgba(255,210,110,${al * 0.9})`);
      g.addColorStop(0.65, `rgba(255,110,40,${al * 0.55})`); g.addColorStop(1, "rgba(180,40,20,0)");
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      c.globalCompositeOperation = "source-over";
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
      const life = 4.2, k = a / life;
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
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#050307"; c.fillRect(0, 0, w, h);
    stage();
    const CEIL = 360, MOUTH = 640, CH_CEIL = 230;
    // the stone: a low passage, then the chamber opening up
    c.fillStyle = "#4a3428";
    c.fillRect(-400, CEIL, MOUTH + 400, GROUND - CEIL);
    c.fillRect(MOUTH, CH_CEIL, 1100, GROUND - CH_CEIL);
    c.strokeStyle = "rgba(20,10,8,0.6)"; c.lineWidth = 2;
    const S = rng(7);
    for (let y = GROUND; y > CH_CEIL; y -= 38) {
      const top = y - 38;
      c.beginPath(); c.moveTo(y > CEIL ? -400 : MOUTH, y); c.lineTo(1740, y); c.stroke();
      for (let x = -400 + (Math.round(y / 38) % 2) * 40; x < 1740; x += 70 + S() * 40) {
        if (x < MOUTH && top < CEIL) continue;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x, Math.max(top, x < MOUTH ? CEIL : CH_CEIL)); c.stroke();
      }
    }
    // the ceiling's edge where the passage opens into the chamber
    c.fillStyle = "#24160f"; c.fillRect(MOUTH - 16, CEIL - 130, 16, 130);
    // the floor
    c.fillStyle = "#2a1c16"; c.fillRect(-400, GROUND, 2140, 200);
    c.strokeStyle = "rgba(255,200,150,0.12)"; c.beginPath(); c.moveTo(-400, GROUND); c.lineTo(1740, GROUND); c.stroke();
    // the painted wall of the passage: an ankh, an eye, a heron, water, and a hand with one finger too many
    this.glyphs(c);
    // the breach at the far left: dusk and settling dust
    const bg = c.createLinearGradient(0, 0, 90, 0);
    bg.addColorStop(0, "rgba(120,110,170,0.9)"); bg.addColorStop(1, "rgba(120,110,170,0)");
    c.fillStyle = bg; c.fillRect(-400, CEIL + 40, 490, GROUND - CEIL - 40);

    // the first chamber: two lamps, two words, waiting
    const lit = ease((t - 20.6) / 0.5);
    const RL = 700, BL = 1200, SX = 770, VX = 1130, BY = GROUND - 22;
    this.lamp(c, RL, "red", lit, now, 1);
    this.lamp(c, BL, "blue", lit, now, -1);
    this.stencil(c, SX, "SEEKER", BEAM.red, lit);
    this.stencil(c, VX, "VYSE", BEAM.blue, lit);

    // Vyse walks in from the breach and stops where the two lights will meet
    const K = 2.1;
    const k = clamp01((t - 15.8) / 5.6), x = 70 + 890 * easeOut(k) * 0.15 + 890 * k * 0.85;
    const pose: Pose = { torch: true, facing: 1, walk: k < 1 ? t * 7.6 : undefined };
    const fl = drawVyse(c, x, GROUND, K, pose, now);

    // the beams, which stop at him: he is tall
    if (lit > 0) {
      const reach = easeOut((t - 20.7) / 0.6);
      const left = RL + 14 + (x - 12 - RL - 14) * reach, right = BL - 14 - (BL - 14 - x - 12) * reach;
      this.beam(c, RL + 14, left, BY, BEAM.red, lit, now);
      this.beam(c, right, BL - 14, BY, BEAM.blue, lit, now);
    }

    // darkness, with holes where there is light
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.dark || this.dark[0].width !== w || this.dark[0].height !== h) this.dark = makeCanvas(w, h);
    const [dcv, d] = this.dark;
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.globalCompositeOperation = "source-over";
    d.clearRect(0, 0, w, h);
    d.fillStyle = `rgba(3,2,5,${0.97 - 0.25 * ease((t - 21.8) / 1.2)})`; d.fillRect(0, 0, w, h);
    d.globalCompositeOperation = "destination-out";
    const hole = (sx: number, sy: number, r: number, a: number) => {
      const X = ox + sx * u, Y = oy + sy * u, RR = r * u;
      const g = d.createRadialGradient(X, Y, 0, X, Y, RR);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.55, `rgba(0,0,0,${a * 0.6})`); g.addColorStop(1, "rgba(0,0,0,0)");
      d.fillStyle = g; d.fillRect(X - RR, Y - RR, RR * 2, RR * 2);
    };
    const fl2 = 1 + 0.05 * Math.sin(now * 17) * Math.sin(now * 5.3);
    hole(fl[0], fl[1], 300 * fl2, 1);
    hole(0, 520, 420, 0.75 * (1 - ease((t - 17.5) / 3)));
    if (lit > 0) { hole(RL, BY - 10, 260, lit); hole(BL, BY - 10, 260, lit); hole((RL + BL) / 2, BY, 380, 0.5 * lit); }
    c.drawImage(dcv, 0, 0);

    // light drawn over the dark: the flame and the lamps' cores glow through
    stage();
    drawFlame(c, fl[0], fl[1], 6.2, now, 1.2);
    if (lit > 0) {
      for (const [lx, col] of [[RL, BEAM.red], [BL, BEAM.blue]] as [number, string][]) {
        c.save(); c.globalCompositeOperation = "lighter";
        const g = c.createRadialGradient(lx, BY - 14, 0, lx, BY - 14, 70);
        g.addColorStop(0, rgba(col, 0.7 * lit)); g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g; c.fillRect(lx - 70, BY - 84, 140, 140);
        c.restore();
      }
    }

    // the light names him
    const na = ease((t - 21.8) / 0.9);
    if (na > 0) {
      const hy = GROUND - 132 * K / 2.1 - 30;
      c.save();
      c.globalCompositeOperation = "lighter";
      const lg = c.createRadialGradient(x, GROUND, 0, x, GROUND, 90);
      lg.addColorStop(0, rgba(LAW, 0.45 * na)); lg.addColorStop(1, rgba(LAW, 0));
      c.fillStyle = lg; c.beginPath(); c.ellipse(x, GROUND + 4, 90, 18, 0, 0, 6.283); c.fill();
      c.restore();
      c.globalAlpha = na;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = `700 ${40 + 4 * (1 - na)}px ${FONT_DISPLAY}`;
      c.shadowColor = BEAM.blue; c.shadowBlur = 24;
      c.fillStyle = goldFill(c, hy - 30, 40, 1);
      spaced(c, "VYSE", x, hy - 30 - (1 - na) * 10, 14);
      c.shadowBlur = 0;
      c.globalAlpha = 1;
    }
  }

  private glyphs(c: C) {
    c.save();
    c.strokeStyle = "rgba(190,90,50,0.85)"; c.fillStyle = "rgba(190,90,50,0.85)"; c.lineWidth = 3.4; c.lineCap = "round";
    const y = 470;
    // ankh
    c.beginPath(); c.ellipse(130, y - 22, 9, 13, 0, 0, 6.283); c.moveTo(130, y - 9); c.lineTo(130, y + 30); c.moveTo(114, y - 4); c.lineTo(146, y - 4); c.stroke();
    // the eye
    c.beginPath(); c.moveTo(200, y); c.quadraticCurveTo(225, y - 22, 252, y); c.quadraticCurveTo(225, y + 12, 200, y); c.stroke();
    c.beginPath(); c.arc(226, y - 2, 5, 0, 6.283); c.fill();
    c.beginPath(); c.moveTo(222, y + 8); c.quadraticCurveTo(218, y + 30, 234, y + 30); c.stroke();
    // a heron
    c.beginPath(); c.ellipse(312, y + 4, 16, 9, -0.2, 0, 6.283); c.moveTo(326, y - 2); c.quadraticCurveTo(334, y - 24, 324, y - 32); c.lineTo(340, y - 30);
    c.moveTo(306, y + 12); c.lineTo(302, y + 34); c.moveTo(314, y + 12); c.lineTo(318, y + 34); c.stroke();
    // water
    c.beginPath(); for (let i = 0; i <= 8; i++) { const xx = 370 + i * 7; i ? c.lineTo(xx, y + (i % 2 ? -6 : 6)) : c.moveTo(xx, y + 6); } c.stroke();
    // a hand, open, with six fingers. Nobody will notice. Yet.
    const hx = 500, hy = y + 16;
    c.beginPath(); c.ellipse(hx, hy, 12, 14, 0, 0, 6.283); c.stroke();
    for (let i = 0; i < 6; i++) { const a = -Math.PI * (0.15 + i * 0.14); c.moveTo(hx + Math.cos(a) * 12, hy + Math.sin(a) * 14); c.lineTo(hx + Math.cos(a) * 30, hy + Math.sin(a) * 32); }
    c.stroke();
    c.restore();
  }

  private lamp(c: C, x: number, col: "red" | "blue", lit: number, now: number, face: number) {
    c.fillStyle = "#1e1410";
    c.fillRect(x - 16, GROUND - 26, 32, 26);
    c.fillStyle = "#33241a"; c.fillRect(x - 20, GROUND - 32, 40, 8);
    if (lit <= 0) return;
    const fl = 0.85 + 0.15 * Math.sin(now * 19 + x);
    c.save(); c.globalCompositeOperation = "lighter";
    c.fillStyle = rgba(BEAM[col], 0.9 * lit);
    c.beginPath(); c.ellipse(x + face * 2, GROUND - 40 * fl, 7, 12 * fl, 0, 0, 6.283); c.fill();
    c.fillStyle = `rgba(255,255,255,${0.7 * lit})`;
    c.beginPath(); c.ellipse(x + face * 2, GROUND - 36, 3, 5, 0, 0, 6.283); c.fill();
    c.restore();
  }

  private stencil(c: C, x: number, word: string, col: string, lit: number) {
    const s = 48, y = GROUND - s;
    c.fillStyle = "#e8dcc4"; c.fillRect(x - s / 2, y, s, s);
    c.strokeStyle = col; c.lineWidth = 3; c.strokeRect(x - s / 2 + 1.5, y + 1.5, s - 3, s - 3);
    c.fillStyle = col; c.font = `800 ${word.length > 4 ? 10 : 13}px ${FONT_MONO}`;
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(word, x, y + s / 2 + 1);
    if (lit > 0) {
      c.save(); c.globalCompositeOperation = "lighter";
      c.fillStyle = rgba(col, 0.25 * lit); c.fillRect(x - s / 2, y, s, s);
      c.restore();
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
