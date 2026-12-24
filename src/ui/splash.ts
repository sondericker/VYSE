// The company's splash, before the title: Sonder Technologies, under Pikes Peak. A scan line traces the mountain's
// ridge and the range resolves into a wireframe of light; the first sun touches the summit. Then the company's mark,
// the same ridge drawn small with the sun on its summit, over the name. Any key skips it.
import { app } from "../app";
import { audio } from "../audio/audio";
import { isDevBuild } from "../devmode";
import { glow } from "../render/sprites";
import { rng } from "../render/theme";
import { C, Scene, clamp01, ease, easeOut } from "./common";
import { TitleScene } from "./title";

const FONT = '"Space Grotesk", "Segoe UI", system-ui, sans-serif';
const CYAN = [95, 236, 255] as const;
const END = 7.4;
/** The sequence is laid out over END units and plays in four seconds. */
const PACE = END / 4;
/** Dev: ?splash=1.5 holds the splash at that second, for screenshots. */
const HOLD = (() => { if (typeof location === "undefined" || !isDevBuild()) return NaN; const v = new URLSearchParams(location.search).get("splash"); return v === null ? NaN : parseFloat(v) * PACE; })();
const HZ = 640;                       // the plains, where the range stands
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const cy = (a: number) => `rgba(${CYAN[0]},${CYAN[1]},${CYAN[2]},${a})`;

/** Pikes Peak from the east: a long rise from the north, the broad summit, a steeper fall to the south. */
const RIDGE: [number, number][] = (() => {
  const K: [number, number][] = [[-40, 600], [90, 572], [200, 540], [300, 512], [390, 476], [470, 444], [540, 420], [590, 404], [630, 396], [665, 392], [700, 398], [745, 414], [800, 440], [860, 466], [930, 490], [1010, 506], [1090, 528], [1180, 552], [1320, 574]];
  const R = rng(1858), out: [number, number][] = [];
  for (let x = -40; x <= 1320; x += 8) {
    let i = 0; while (K[i + 1][0] < x) i++;
    const [x0, y0] = K[i], [x1, y1] = K[i + 1], k = (x - x0) / (x1 - x0);
    out.push([x, lerp(y0, y1, k * k * (3 - 2 * k)) + (R() - 0.5) * 5 + Math.sin(x / 23) * 2]);
  }
  return out;
})();
const ridgeY = (x: number) => { const i = Math.max(0, Math.min(RIDGE.length - 2, Math.floor((x + 40) / 8))); const [x0, y0] = RIDGE[i], [, y1] = RIDGE[i + 1]; return lerp(y0, y1, (x - x0) / 8); };

const GRID = (() => { const R = rng(4); return Array.from({ length: 90 }, () => ({ x: R() * 1280, y: R() * 330, a: 0.15 + R() * 0.5, p: R() * 6.3 })); })();

// ---- the small life of the scene: all placed once, from seeded randomness, and only moved per frame ----

/** Colorado Springs on the plains at the mountain's foot: denser toward the range, along a few streets; some of the
 *  lights go out as the dawn comes. y is depth, compressed toward the horizon. */
const CITY = (() => {
  const R = rng(1871), out: { x: number; y: number; s: number; col: string; on: number; off: number; f: number; p: number }[] = [];
  const pick = () => { const r = R(); return r < 0.62 ? "rgb(255,184,112)" : r < 0.86 ? "rgb(236,238,255)" : r < 0.95 ? "rgb(255,214,160)" : "rgb(150,236,255)"; };
  const put = (x: number, z: number) => out.push({ x, y: HZ + 43 + z * z * 96, s: 0.55 + z * 1.2 + R() * 0.35, col: pick(), on: 0.9 + R() * 0.9 + z * 0.3, off: R() < 0.4 ? 3.6 + R() * 3.2 : 99, f: 1.5 + R() * 3, p: R() * 6.3 });
  // streets running out across the plains, lights strung along them unevenly
  for (const z of [0.03, 0.07, 0.12, 0.17, 0.24, 0.32, 0.42, 0.55, 0.7]) {
    const half = 130 + z * 560 + R() * 80, c = 600 + (R() - 0.5) * 90;
    for (let x = c - half; x < c + half; x += 4 + R() * 11 + z * 22) if (R() < 0.78 - Math.abs(x - c) / half * 0.45) put(x + (R() - 0.5) * 3, z + (R() - 0.5) * 0.012);
  }
  // and the scatter between them, thinning toward us and toward the edges
  for (let i = 0; i < 70; i++) { const z = Math.pow(R(), 1.8) * 0.8, sp = 160 + z * 600; put(600 + (R() + R() + R() - 1.5) * sp * 0.75, z); }
  return out;
})();
/** A road along the foot of the range, and the few cars on it at this hour: headlights coming, tail lights going. */
const ROAD_Z = 0.24, ROAD_Y = HZ + 43 + ROAD_Z * ROAD_Z * 96;
const CARS = (() => { const R = rng(25); return [0, 1, 2].map((i) => ({ x0: -60 + R() * 1400, v: (i === 1 ? -1 : 1) * (26 + R() * 18), d: i === 1 ? 1 : 0, on: 1.2 + R() * 0.6 })); })();
/** The cog railway up the east face, from Manitou at the foot to the summit house. */
const COG: [number, number][] = [[548, 676], [562, 642], [584, 606], [576, 572], [598, 532], [618, 494], [636, 458], [650, 428], [660, 404]];
const COG_LEN = (() => { let d = 0; const out = [0]; for (let i = 1; i < COG.length; i++) out.push(d += Math.hypot(COG[i][0] - COG[i - 1][0], COG[i][1] - COG[i - 1][1])); return out; })();
function cogAt(s: number): [number, number] {
  const d = s * COG_LEN[COG_LEN.length - 1]; let i = 1; while (i < COG.length - 1 && COG_LEN[i] < d) i++;
  const k = (d - COG_LEN[i - 1]) / (COG_LEN[i] - COG_LEN[i - 1]);
  return [lerp(COG[i - 1][0], COG[i][0], k), lerp(COG[i - 1][1], COG[i][1], k)];
}
/** Snow on the summit's face, which catches the first sun here and there. */
const GLINTS = (() => { const R = rng(14115); return Array.from({ length: 7 }, (_, i) => { const x = 606 + i * 19 + R() * 12; return { x, y: ridgeY(x) + 3 + R() * 12, at: 3.0 + i * 0.37 + R() * 0.5, len: 0.3 + R() * 0.25, r: 2.5 + R() * 2.5 }; }); })();
/** Spindrift: snow lifted off the summit by the wind, lit once the sun is on it. */
const DRIFT = (() => { const R = rng(8); return Array.from({ length: 64 }, () => { const x = 642 + R() * 56; return { x, y: ridgeY(x) - 0.5, p: R(), v: 0.2 + R() * 0.22, dx: 40 + R() * 80, dy: -4 - R() * 16, w: R() * 6.3, a: 0.35 + R() * 0.65 }; }); })();

function highSky(c: C, t: number, now: number) {
  // a satellite, sunlit long before the ground is, crossing the high sky
  const sa = ease((t - 0.7) / 0.8) * (1 - ease((t - 5.4) / 1.2));
  if (sa > 0) { const k = t / END, x = lerp(150, 470, k), y = lerp(34, 92, k) + Math.sin(k * 3) * 2; c.fillStyle = `rgba(225,240,255,${sa * (0.5 + 0.12 * Math.sin(now * 2.1))})`; c.fillRect(x - 0.7, y - 0.7, 1.4, 1.4); }
  // one meteor, early, far off to the north-east
  const mk = (t - 1.05) / 0.32;
  if (mk > 0 && mk < 1) {
    const hx = lerp(1010, 1118, easeOut(mk)), hy = lerp(52, 104, easeOut(mk)), tl = 46 * Math.sin(Math.PI * mk), a = Math.sin(Math.PI * mk);
    const g = c.createLinearGradient(hx, hy, hx - tl * 0.9, hy - tl * 0.44); g.addColorStop(0, `rgba(230,250,255,${0.75 * a})`); g.addColorStop(1, "rgba(150,236,255,0)");
    c.strokeStyle = g; c.lineWidth = 1; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx - tl * 0.9, hy - tl * 0.44); c.stroke();
  }
}

function cog(c: C, t: number, now: number) {
  const a = ease((t - 1.5) / 0.6); if (a <= 0) return;
  const s = 0.6 + t * 0.012;
  const [x, y] = cogAt(s), [bx, by] = cogAt(s - 0.012);
  glow(c, x, y, 7, [255, 200, 130], 0.22 * a);
  c.fillStyle = `rgba(255,236,190,${0.95 * a})`; c.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
  c.fillStyle = `rgba(255,170,90,${0.7 * a * (0.85 + 0.15 * Math.sin(now * 7))})`; c.fillRect(bx - 0.6, by - 0.5, 1.3, 1.0);
  // the summit house, a single warm window waiting for it
  c.fillStyle = `rgba(255,190,120,${0.55 * a * (1 - ease((t - 4.2) / 1.5) * 0.6)})`; c.fillRect(661.5, 401, 1.1, 1.1);
}

function summit(c: C, t: number, now: number, sun: number) {
  if (sun <= 0) return;
  c.save(); c.globalCompositeOperation = "lighter";
  // spindrift streaming off the summit to the south
  const lit = ease((t - 2.8) / 1.0);
  if (lit > 0) for (const d of DRIFT) {
    const k = (d.p + t * d.v) % 1, j = Math.max(0, k - 0.05);
    const x = d.x + d.dx * k + Math.sin(k * 5 + d.w) * 3, y = d.y + d.dy * k * (1 - k * 0.3) + Math.cos(k * 4 + d.w) * 1.5;
    const x0 = d.x + d.dx * j + Math.sin(j * 5 + d.w) * 3, y0 = d.y + d.dy * j * (1 - j * 0.3) + Math.cos(j * 4 + d.w) * 1.5;
    c.globalAlpha = 0.4 * d.a * lit * Math.sin(Math.PI * Math.min(1, k * 1.6)) * (1 - k);
    c.strokeStyle = "rgb(255,228,206)"; c.lineWidth = 0.9 - k * 0.4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.stroke();
  }
  c.globalAlpha = 1;
  // the snow catching the sun
  c.strokeStyle = "rgb(255,240,214)"; c.lineWidth = 0.7;
  for (const g of GLINTS) {
    const k = (t - g.at) / g.len; if (k <= 0 || k >= 1) continue;
    const a = Math.sin(Math.PI * k), r = g.r * a;
    c.globalAlpha = 0.85 * a; c.beginPath(); c.moveTo(g.x - r, g.y); c.lineTo(g.x + r, g.y); c.moveTo(g.x, g.y - r * 0.8); c.lineTo(g.x, g.y + r * 0.8); c.stroke();
    c.fillRect(g.x - 0.6, g.y - 0.6, 1.2, 1.2);
  }
  c.restore();
}

/** A hawk riding the first warm air over the summit, seen from below: a dark shape against the sunrise, circling. */
function hawk(c: C, t: number) {
  const a = ease((t - 2.9) / 0.6); if (a <= 0) return;
  const th = 0.7 + t * 0.42, x = 708 + Math.cos(th) * 40, y = 344 + Math.sin(th) * 9 - t * 1.4;
  const near = Math.sin(th), bank = Math.cos(th) * 0.28, flex = Math.sin(t * 1.7) * 0.3;
  c.save(); c.translate(x, y); c.rotate(bank); c.fillStyle = `rgba(5,5,12,${0.94 * a})`;
  // each wing broad, a little raised, foreshortened as the circle turns it away
  for (const side of [-1, 1]) {
    const sp = 5.6 * (0.8 + 0.2 * side * near), d = 0.9 + flex;
    c.beginPath(); c.moveTo(side * 0.5, -0.5);
    c.quadraticCurveTo(side * sp * 0.45, -1.2 - d, side * sp, -0.6 - d * 1.3);           // leading edge out to the tip
    c.lineTo(side * sp * 0.93, -0.1 - d * 1.1); c.lineTo(side * sp * 0.97, 0.15 - d);    // the spread primaries
    c.quadraticCurveTo(side * sp * 0.5, 0.9 - d * 0.4, side * 0.5, 0.8); c.fill();
  }
  // body, head, and the short fanned tail
  c.beginPath(); c.moveTo(0, -1.6); c.quadraticCurveTo(0.8, -0.6, 0.55, 0.9); c.lineTo(1.25, 2.7); c.quadraticCurveTo(0, 3.1, -1.25, 2.7); c.lineTo(-0.55, 0.9); c.quadraticCurveTo(-0.8, -0.6, 0, -1.6); c.fill();
  c.restore();
}

function city(c: C, t: number, now: number, pl: number, dawn: number) {
  if (pl <= 0) return;
  // the town's own faint glow on the haze at the foot of the range
  c.save(); c.translate(600, HZ + 42); c.scale(1, 0.16); glow(c, 0, 0, 300, [255, 160, 100], 0.07 * pl * (1 - 0.55 * dawn)); c.restore();
  for (const l of CITY) {
    let a = ease((t - l.on) / 0.4) * (1 - ease((t - l.off) / 0.25));
    if (a <= 0) continue;
    a *= 0.62 + 0.38 * Math.sin(now * l.f + l.p) * Math.sin(now * l.f * 0.37 + l.p * 2); // the air over the plains
    c.globalAlpha = Math.max(0, a) * (0.5 + 0.5 * (l.y - HZ - 40) / 96 + 0.35);
    c.fillStyle = l.col; c.fillRect(l.x - l.s / 2, l.y - l.s / 2, l.s, l.s);
  }
  // the cars on the road
  for (const car of CARS) {
    const a = ease((t - car.on) / 0.5); if (a <= 0) continue;
    const x = ((car.x0 + car.v * t) % 1500 + 1500) % 1500 - 110;
    c.globalAlpha = a * 0.9; c.fillStyle = car.d ? "rgb(255,70,60)" : "rgb(240,244,255)";
    c.fillRect(x - 1.4, ROAD_Y - 0.5, 1.1, 1.0); c.fillRect(x + 0.6, ROAD_Y - 0.5, 1.1, 1.0);
    if (!car.d) { c.globalAlpha = a * 0.12; c.fillRect(x + Math.sign(car.v) * 3 - 3, ROAD_Y - 0.6, 6, 1.2); }
  }
  c.globalAlpha = 1;
}

export class SplashScene implements Scene {
  private born = -1;
  private chimed = false;
  private gone = false;
  enter() { this.born = app.now; audio.hush(true); audio.sfx("sonder-rise"); }
  key(_code: string, repeat: boolean) { if (!repeat) this.leave(); }
  click() { this.leave(); }
  private leave() { if (this.gone) return; this.gone = true; audio.hush(false); app.go(new TitleScene()); }

  draw(c: C, w: number, h: number, now: number) {
    const t = HOLD === HOLD ? HOLD : (now - this.born) * PACE, u = app.u;
    if (t > 3.05 && !this.chimed) { this.chimed = true; audio.sfx("sonder"); }
    if (t > END) this.leave();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#03050b"; c.fillRect(0, 0, w, h);
    const ox = (w - 1280 * u) / 2, oy = (h - 800 * u) / 2;
    c.setTransform(u, 0, 0, u, ox, oy);
    // a stage wider than the screen's 16:10, so that nothing ends at its edges
    const L = -ox / u - 2, R = (w - ox) / u + 2, T = -oy / u - 2, B = (h - oy) / u + 2;

    // the sky before dawn, warming at the horizon as it goes
    const dawn = ease((t - 1.6) / 3);
    const sky = c.createLinearGradient(0, T, 0, HZ);
    sky.addColorStop(0, "#03050c"); sky.addColorStop(0.55, "#0a1430");
    sky.addColorStop(0.85, mix("#1b1a3c", "#4a2240", dawn)); sky.addColorStop(1, mix("#2a1d3a", "#a8463a", dawn));
    c.fillStyle = sky; c.fillRect(L, T, R - L, HZ - T + 2);
    // a fine field of points, the grid of an instrument, each answering as the scan passes under it
    const trace = easeOut(clamp01((t - 0.3) / 2.1)), sx = lerp(-40, 1320, trace);
    for (const g of GRID) {
      const ping = sx > g.x && trace < 1 ? Math.exp(-(sx - g.x) / 70) : 0, a = g.a * ease((t - 0.2) / 1) * (0.6 + 0.4 * Math.sin(now * 1.3 + g.p));
      c.fillStyle = cy(Math.min(1, a * 0.5 + ping * 0.8)); const z = 1.4 + ping * 1.2; c.fillRect(g.x - (z - 1.4) / 2, g.y - (z - 1.4) / 2, z, z);
    }
    highSky(c, t, now);

    // the range: filled dark, then the wire mesh of the slopes, row by row toward us
    c.save(); c.beginPath(); c.moveTo(L, B); c.lineTo(L, Math.min(HZ + 40, RIDGE[0][1] + (-40 - L) * 0.22)); RIDGE.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(R, ridgeY(R)); c.lineTo(R, B); c.closePath();
    const mg = c.createLinearGradient(0, 390, 0, HZ + 60); mg.addColorStop(0, "#0c1430"); mg.addColorStop(1, "#05070f");
    c.fillStyle = mg; c.fill(); c.clip();
    const rows = 9;
    for (let k = 1; k <= rows; k++) {
      const a = ease((t - 0.9 - k * 0.12) / 0.7) * (0.36 - k * 0.025);
      if (a <= 0) continue;
      c.strokeStyle = cy(a); c.lineWidth = 0.9; c.beginPath();
      for (let x = -40; x <= Math.min(sx, 1320); x += 8) { const y = HZ + 30 - (HZ + 30 - ridgeY(x)) * (1 - k / (rows + 1.5)) + k * 4; x === -40 ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke();
    }
    for (let x = -40; x <= Math.min(sx, 1320); x += 40) {
      const a = ease((t - 1.1) / 0.8) * 0.16; if (a <= 0) break;
      c.strokeStyle = cy(a); c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, ridgeY(x)); c.lineTo(x + (x - 640) * 0.08, HZ + 40); c.stroke();
    }
    cog(c, t, now);
    c.restore();
    // the ridge line itself, drawn by the scan, and the scan's bright head
    c.save(); c.lineJoin = "round"; c.shadowColor = cy(0.9); c.shadowBlur = 8 * u;
    c.strokeStyle = cy(0.95); c.lineWidth = 1.8; c.beginPath();
    let started = false;
    for (const [x, y] of RIDGE) { if (x > sx) break; started ? c.lineTo(x, y) : c.moveTo(x, y); started = true; }
    c.stroke(); c.restore();
    if (trace > 0 && trace < 1) {
      const hy = ridgeY(sx);
      c.save(); c.globalCompositeOperation = "lighter";
      const vg = c.createLinearGradient(0, hy - 140, 0, HZ + 40); vg.addColorStop(0, cy(0)); vg.addColorStop(0.5, cy(0.25)); vg.addColorStop(1, cy(0));
      c.fillStyle = vg; c.fillRect(sx - 1, hy - 140, 2, HZ + 180 - hy); c.restore();
      glow(c, sx, hy, 26, [...CYAN], 0.9);
    }
    // the first sun on the summit
    const sun = ease((t - 2.4) / 0.9) * (1 - 0.3 * ease((t - 4) / 2));
    if (sun > 0) {
      glow(c, 665, 392, 90, [255, 200, 140], 0.55 * sun);
      c.save(); c.globalCompositeOperation = "lighter"; c.strokeStyle = `rgba(255,236,200,${0.8 * sun})`; c.lineWidth = 1.1;
      const f = 18 + 26 * sun; c.beginPath(); c.moveTo(665 - f, 392); c.lineTo(665 + f, 392); c.moveTo(665, 392 - f * 0.6); c.lineTo(665, 392 + f * 0.6); c.stroke(); c.restore();
    }
    summit(c, t, now, sun);
    hawk(c, t);
    // the plains, and a thin line of light along them
    c.fillStyle = "#04060c"; c.fillRect(L, HZ + 40, R - L, B - HZ);
    const pl = ease((t - 0.8) / 1.2);
    c.strokeStyle = `rgba(255,170,120,${0.35 * pl * dawn + 0.1 * pl})`; c.lineWidth = 1; c.beginPath(); c.moveTo(L, HZ + 40); c.lineTo(R, HZ + 40); c.stroke();
    city(c, t, now, pl, dawn);

    // the name
    wordmark(c, t, u);

    // in and out of black
    c.setTransform(1, 0, 0, 1, 0, 0);
    const fade = Math.max(1 - clamp01(t / 0.6), clamp01((t - (END - 0.8)) / 0.8));
    if (fade > 0) { c.fillStyle = `rgba(3,5,11,${fade})`; c.fillRect(0, 0, w, h); }
  }
}

function spaced(c: C, s: string, cx: number, y: number, gap: number) {
  const ws = [...s].map((ch) => c.measureText(ch).width), total = ws.reduce((a, b) => a + b, 0) + gap * (s.length - 1);
  let x = cx - total / 2; c.textAlign = "left";
  [...s].forEach((ch, i) => { c.fillText(ch, x, y); x += ws[i] + gap; });
  c.textAlign = "center";
}

function mix(a: string, b: string, k: number) {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b), q = clamp01(k);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * q).toString(16).padStart(2, "0")).join("");
}

/** The mark, drawn from the mountain's own ridge with the sun at its summit, over the name in lower case. */
function wordmark(c: C, t: number, u: number) {
  const n0 = 3.0, a = ease((t - n0) / 0.9), sub = ease((t - n0 - 0.7) / 0.8);
  if (a <= 0) return;
  c.save(); c.textAlign = "center"; c.textBaseline = "alphabetic";
  const k = easeOut(clamp01((t - n0) / 0.9)), mx = 640, my = 140, mw = 120;
  c.save(); c.translate(mx - mw / 2, my); c.lineJoin = "round"; c.lineCap = "round";
  c.strokeStyle = cy(0.95 * a); c.lineWidth = 3; c.shadowColor = cy(0.7); c.shadowBlur = 10 * u; c.beginPath();
  const pts = [[0, 38], [22, 28], [40, 18], [54, 6], [60, 3], [66, 6], [80, 16], [98, 26], [120, 34]];
  pts.slice(0, Math.max(2, Math.ceil(pts.length * k))).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.restore();
  glow(c, mx, my + 3, 22, [255, 210, 150], 0.8 * sub); c.fillStyle = `rgba(255,236,200,${sub})`; c.beginPath(); c.arc(mx, my + 3, 3.2, 0, Math.PI * 2); c.fill();
  c.globalAlpha = a; c.fillStyle = "#ffffff"; c.font = `600 ${74}px ${FONT}`; c.fillText("sonder", 640, 262);
  c.globalAlpha = sub; c.fillStyle = "rgba(170,225,240,0.85)"; c.font = `300 ${21}px ${FONT}`; spaced(c, "technologies", 640, 298, 7);
  c.restore();
}
