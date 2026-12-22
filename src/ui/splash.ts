// The company's splash, before the title: Sonder Technologies, under Pikes Peak. A scan line traces the mountain's
// ridge and the range resolves into a wireframe of light; the first sun touches the summit. Then the company's mark,
// the same ridge drawn small with the sun on its summit, over the name. Any key skips it.
import { app } from "../app";
import { audio } from "../audio/audio";
import { glow } from "../render/sprites";
import { rng } from "../render/theme";
import { C, Scene, clamp01, ease, easeOut } from "./common";
import { TitleScene } from "./title";

const FONT = '"Space Grotesk", "Segoe UI", system-ui, sans-serif';
const CYAN = [95, 236, 255] as const;
const END = 7.4;
/** The sequence is laid out over END units and plays in four seconds. */
const PACE = END / 4;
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

export class SplashScene implements Scene {
  private born = -1;
  private chimed = false;
  private gone = false;
  enter() { this.born = app.now; audio.hush(true); audio.sfx("sonder-rise"); }
  key(_code: string, repeat: boolean) { if (!repeat) this.leave(); }
  click() { this.leave(); }
  private leave() { if (this.gone) return; this.gone = true; audio.hush(false); app.go(new TitleScene()); }

  draw(c: C, w: number, h: number, now: number) {
    const t = (now - this.born) * PACE, u = app.u;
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
    // a fine field of points, the grid of an instrument
    for (const g of GRID) { const a = g.a * ease((t - 0.2) / 1) * (0.6 + 0.4 * Math.sin(now * 1.3 + g.p)); c.fillStyle = cy(a * 0.5); c.fillRect(g.x, g.y, 1.4, 1.4); }

    // the range: filled dark, then the wire mesh of the slopes, row by row toward us
    const trace = easeOut(clamp01((t - 0.3) / 2.1)), sx = lerp(-40, 1320, trace);
    c.save(); c.beginPath(); c.moveTo(L, B); RIDGE.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(R, ridgeY(R)); c.lineTo(R, B); c.closePath();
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
    // the plains, and a thin line of light along them
    c.fillStyle = "#04060c"; c.fillRect(L, HZ + 40, R - L, B - HZ);
    const pl = ease((t - 0.8) / 1.2);
    c.strokeStyle = `rgba(255,170,120,${0.35 * pl * dawn + 0.1 * pl})`; c.lineWidth = 1; c.beginPath(); c.moveTo(L, HZ + 40); c.lineTo(R, HZ + 40); c.stroke();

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
