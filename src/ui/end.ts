// The ending, after the Apex: a short silent film in the style of the opening, a shadow play against painted light.
// Every beam turns white. Outside, at dawn, the capstone of the Great Pyramid, the very top that VYSE climbed to,
// cracks along seams of teal light and breaks apart: it was a ship all along, a tiny dart of a thing against the
// pyramid, and it lifts out and is gone. Aboard, VYSE at a porthole watches the Earth fall away. The camera pans to
// his hosts, jackal-headed surgeons, chuckling over their instruments. It draws back out through his window, and the
// ship goes into warp. Title. The end.
import { app } from "../app";
import { audio } from "../audio/audio";
import { INK, bird, camel, drawVyse, jackal, layer, stars, type Rim } from "../render/introArt";
import { glow } from "../render/sprites";
import { actor } from "../render/critters/scenes";
import { BEAM, FONT_DISPLAY, FONT_TEXT, GOLD, TEAL, rgba, rng } from "../render/theme";
import { save, storeSave } from "../save";
import { C, Scene, clamp01, ease, easeOut, goldFill, ornament, spaced, vignette } from "./common";
import { t as tl, upper } from "../i18n";
import { paintDuskSky, paintPyramid } from "./intro";
import { MapScene } from "./map";

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** When each part begins, in seconds. */
const AT = { out: 4.9, crack: 8, burst: 10.4, rise: 14.2, window: 19, pan: 31, back: 44, warp: 51.5, title: 55.5, end: 62 };
const CUES: [number, string][] = [[8, "rumble"], [10.4, "blast"], [10.9, "rubble"], [11.4, "rubble"], [12.1, "rubble"], [14.2, "stair"], [AT.warp + 0.9, "win"]];
const HORIZON = 606;

// ---------------------------------------------------------------- the capstone, in pieces
const APX = 640, APY = 250, HALF = 360, CAP = 279;
const hwAt = (y: number) => (HALF * (y - APY)) / (HORIZON - APY);
interface Chunk { pts: [number, number][]; cx: number; cy: number; vx: number; vy: number; spin: number; d: number; r: number }
const CHUNKS: Chunk[] = (() => {
  const R = rng(909), out: Chunk[] = [], rows = [APY, 263, CAP];
  for (let i = 0; i < rows.length - 1; i++) {
    const y0 = rows[i], y1 = rows[i + 1], n = i + 2, cuts = [-1];
    for (let j = 1; j < n; j++) cuts.push(-1 + (2 * j) / n + ((R() - 0.5) * 0.6) / n);
    cuts.push(1);
    for (let j = 0; j < n; j++) {
      const a = cuts[j], b = cuts[j + 1];
      const pts: [number, number][] = [[APX + a * hwAt(y0), y0], [APX + b * hwAt(y0), y0], [APX + b * hwAt(y1), y1], [APX + a * hwAt(y1), y1]];
      const cx = pts.reduce((s, p) => s + p[0], 0) / 4, cy = (y0 + y1) / 2;
      out.push({ pts, cx, cy, vx: (cx - APX) * (3 + R() * 3) + (R() - 0.5) * 60, vy: -(70 + R() * 130), spin: (R() - 0.5) * 6, d: R() * 0.15, r: R() });
    }
  }
  return out;
})();
const DUST = (() => { const R = rng(331); return Array.from({ length: 14 }, () => ({ s: R() * 2 - 1, v: 0.5 + R() * 0.8, r: 8 + R() * 14, y: R() * 30, d: R() * 0.5 })); })();
const FLOCK = (() => { const R = rng(55); return Array.from({ length: 7 }, () => ({ x: 420 + R() * 440, y: 330 + R() * 200, vx: (R() < 0.5 ? -1 : 1) * (120 + R() * 140), vy: -(90 + R() * 120), p: R() * TAU })); })();
const SPACE = (() => { const R = rng(2026); return Array.from({ length: 220 }, () => ({ x: R() * 1500 - 110, y: R() * 1000 - 100, a: 0.3 + R() * 0.7, r: 0.5 + Math.pow(R(), 3) * 1.8, p: R() * TAU })); })();
const LAND = (() => { const R = rng(77); return Array.from({ length: 16 }, () => ({ lon: R() * TAU, lat: (R() - 0.5) * 2.2, a: 0.3 + R() * 0.45, b: 0.16 + R() * 0.3, g: R(), rot: R() * 3 })); })();
const CLOUD = (() => { const R = rng(78); return Array.from({ length: 18 }, () => ({ lon: R() * TAU, lat: (R() - 0.5) * 2.6, a: 0.2 + R() * 0.5, b: 0.03 + R() * 0.06 })); })();

export class EndScene implements Scene {
  private born = -1;
  private done = false;
  private fired = new Set<number>();
  /** `then`: where it goes at its end (the Developer menu's preview: the launch is not marked as seen). */
  constructor(private then?: () => void) {}
  enter() { this.born = app.now; audio.sfx("stair"); }
  key(code: string, repeat: boolean) {
    if (repeat) return;
    const t = app.now - this.born;
    if (t > AT.end) { this.finish(); if (this.then) this.then(); else app.go(new MapScene()); }
    else if (code === "Escape" && t < AT.title) { this.born = app.now - AT.title; CUES.forEach((_, i) => this.fired.add(i)); } // seen it before: straight to the title
  }
  click() { this.key("Enter", false); }
  private finish() { if (!this.done) { this.done = true; if (!this.then) { save.ended = true; storeSave(); } } }

  draw(c: C, w: number, h: number, now: number) {
    const t = now - this.born, u = app.u;
    CUES.forEach(([at, s], i) => { if (t >= at && !this.fired.has(i)) { this.fired.add(i); if (t - at < 0.5) audio.sfx(s); } });
    if (t > AT.end) this.finish();
    const ox = (w - 1280 * u) / 2, oy = (h - 800 * u) / 2, [shx, shy] = shake(t);
    const stage = () => c.setTransform(u, 0, 0, u, ox + shx * u, oy + shy * u);

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#05040a"; c.fillRect(0, 0, w, h);
    if (t < AT.out) this.inside(c, w, h, t, u);
    else if (t < AT.window) { stage(); this.dawn(c, now, t); }
    else if (t < AT.back) { stage(); this.aboard(c, now, t); }
    else { stage(); this.away(c, now, t); }

    c.setTransform(1, 0, 0, 1, 0, 0);
    if (t > AT.title) this.title(c, w, h, now, t, u);
    vignette(c, w, h, 0.6);
    // letterbox bars: it is a film
    const bar = h * 0.075;
    c.fillStyle = "#030306"; c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar);
    // the white that every beam became, clearing to the dawn; and a dip to black between the shots
    const white = t < 4.6 ? 0 : Math.max(0, 1 - (t - 4.6) / 1.8);
    if (white > 0) { c.fillStyle = `rgba(255,252,240,${white})`; c.fillRect(0, 0, w, h); }
    const dip = (at: number, half: number) => 1 - ease(Math.abs(t - at) / half);
    const d = Math.max(dip(AT.window, 0.35), dip(AT.back, 0.3));
    if (d > 0) { c.fillStyle = `rgba(3,3,6,${d})`; c.fillRect(0, 0, w, h); }
  }

  // ------------------------------------------------------------ in the chamber under the capstone: every beam turns white
  private inside(c: C, w: number, h: number, t: number, u: number) {
    const cx = w / 2, cy = h * 0.55, T = u * 70, white = ease(t / 3), flash = t < 4.6 ? Math.max(0, 1 - (4.6 - t) / 1.2) : 1;
    c.fillStyle = "#07060b"; c.fillRect(0, 0, w, h);
    const cols = ["red", "blue", "green", "magenta", "yellow", "cyan"];
    c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
    cols.forEach((k, i) => {
      const a = (i / cols.length) * TAU + 0.3, x0 = cx + Math.cos(a) * w, y0 = cy + Math.sin(a) * w * 0.7, col = mixHex(BEAM[k], "#ffffff", white);
      for (const [lw, al] of [[T * 0.4, 0.12], [T * 0.14, 0.35], [T * 0.04, 0.9]] as const) { c.strokeStyle = rgba(col, al); c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y0); c.lineTo(cx, cy); c.stroke(); }
    });
    c.restore();
    const hex = (x: number, y: number, s: number) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU - Math.PI / 2; c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } c.closePath(); };
    const cells: [number, number][] = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * TAU) * T, Math.sin((i / 6) * TAU) * T] as [number, number])];
    for (const [dx, dy] of cells) {
      const g = c.createLinearGradient(cx + dx - T / 2, cy + dy - T / 2, cx + dx + T / 2, cy + dy + T / 2); g.addColorStop(0, "#fff3c4"); g.addColorStop(0.5, "#e6b852"); g.addColorStop(1, "#8a5a1a");
      c.fillStyle = g; hex(cx + dx, cy + dy, T * 0.56); c.fill(); c.strokeStyle = rgba(TEAL, 0.6 + 0.4 * white); c.lineWidth = Math.max(1, u * 2); c.stroke();
    }
    const r = T * (2 + 6 * flash), g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(255,255,255,${0.5 + 0.5 * white})`); g.addColorStop(0.3, `rgba(255,240,200,${0.4 * white})`); g.addColorStop(1, "rgba(255,240,200,0)");
    c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = g; c.fillRect(cx - r, cy - r, r * 2, r * 2); c.restore();
    if (flash > 0) { c.fillStyle = `rgba(255,252,240,${flash})`; c.fillRect(0, 0, w, h); }
  }

  // ------------------------------------------------------------ shot one: dawn at Giza; the casing breaks away
  private dawn(c: C, now: number, t: number) {
    const u = app.u, burst = t - AT.burst, rise = Math.max(0, t - AT.rise);
    c.drawImage(layer("e1sky", 1400, 860, u, (g) => { g.translate(60, 60); paintDuskSky(g, HORIZON, 1010); }), -60, -60, 1400, 860);
    stars(c, now, HORIZON, 0.45);
    c.drawImage(layer("e1far", 1600, 400, u, (g) => { g.translate(100, -260); paintPyramid(g, 1170, 340, 250, HORIZON, 0.45); paintPyramid(g, 170, 455, 130, HORIZON, 0.55); }), -100, 260, 1600, 400);

    // the casing: whole until the capstone bursts; then the pyramid stands, cut flat, and the capstone is in pieces
    const pyr = layer("e1pyr", 780, 380, u, (g) => { g.translate(-250, -240); paintPyramid(g, APX, APY, HALF, HORIZON, 0.08); });
    if (burst <= 0) {
      c.drawImage(pyr, 250, 240, 780, 380);
      // the seams of the capstone light up, one after another, and the stone hums
      if (t > AT.crack) {
        c.save(); c.globalCompositeOperation = "lighter"; c.lineJoin = "round";
        c.shadowColor = TEAL; c.shadowBlur = 8 * u;
        for (const k of CHUNKS) {
          const a = ease((t - AT.crack - k.r * 1.2) / 0.6) * (0.65 + 0.35 * Math.sin(now * 9 + k.r * 7));
          if (a <= 0) continue;
          c.strokeStyle = rgba(TEAL, 0.95 * a); c.lineWidth = 1.3;
          c.beginPath(); k.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke();
        }
        c.restore();
        glow(c, APX, APY + 16, 46, [63, 214, 196], 0.55 * ease((t - AT.crack) / 2) * (0.8 + 0.2 * Math.sin(now * 13)));
      }
    } else {
      c.save(); c.beginPath(); c.rect(0, CAP, 1280, 600); c.clip(); c.drawImage(pyr, 250, 240, 780, 380); c.restore();
      // the cut where the capstone was, glowing from the hangar under it
      const hw = hwAt(CAP), hg = 0.35 + 0.65 * Math.max(0, 1 - burst / 4);
      c.save(); c.globalCompositeOperation = "lighter"; c.strokeStyle = rgba(TEAL, 0.9 * hg); c.lineWidth = 2;
      c.beginPath(); c.moveTo(APX - hw, CAP); c.lineTo(APX + hw, CAP); c.stroke(); c.restore();
      glow(c, APX, CAP, 40 + 30 * hg, [63, 214, 196], 0.5 * hg);
      // the flash of it going
      if (burst < 0.8) glow(c, APX, APY + 14, 70 + 300 * burst, [220, 255, 245], 0.9 * (1 - burst / 0.8));
    }

    // the ship that was the capstone all along: tiny, out of the top of it; it hovers a moment, tips its nose up, and goes
    if (burst > 0) {
      const up = ease((burst - 0.25) / 1.9), hover = lerp(CAP + 8, 204, up) + (burst > 2 ? Math.sin(now * 2.1) * 1.5 : 0);
      const ang = -0.55 * ease(rise / 0.9), d = Math.pow(rise, 2.4) * 150;
      const sx = APX + Math.cos(ang) * d, sy = hover + Math.sin(ang) * d;
      if (rise > 0.3) {
        // the streak it leaves
        c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
        const tg = c.createLinearGradient(APX, hover, sx, sy); tg.addColorStop(0, "rgba(63,214,196,0)"); tg.addColorStop(1, `rgba(190,255,245,${0.7 * Math.max(0, 1 - (rise - 2) / 1.5)})`);
        c.strokeStyle = tg; c.lineWidth = 2.2; c.beginPath(); c.moveTo(APX, hover); c.lineTo(sx, sy); c.stroke(); c.restore();
      }
      if (sy > -80 && sx < 1400) {
        c.save(); if (up < 1) { c.beginPath(); c.rect(0, -200, 1280, CAP + 200); c.clip(); }
        ship(c, sx, sy, 0.2, ang, now, { dx: 1.2, dy: -0.8, color: "rgba(255,190,140,0.9)" }, ease((burst - 0.4) / 1), Math.min(1, rise * 0.6));
        c.restore();
      }
    }
    // the capstone's pieces, flung out and tumbling down the faces
    if (burst > 0) {
      for (const k of CHUNKS) {
        const tb = burst - k.d;
        let dx = 0, dy = 0, rot = 0;
        if (tb > 0) { dx = k.vx * tb; dy = k.vy * tb + 300 * tb * tb; rot = k.spin * tb; }
        if (k.cy + dy > 640) continue;
        c.save();
        c.translate(k.cx + dx, k.cy + dy); c.rotate(rot); c.translate(-k.cx, -k.cy);
        c.beginPath(); k.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
        c.save(); c.clip(); c.drawImage(pyr, 250, 240, 780, 380); c.restore();
        c.strokeStyle = rgba(TEAL, 0.8 * (1 - clamp01(tb / 1.4))); c.lineWidth = 1.2; c.stroke();
        c.restore();
      }
    }

    // the middle dunes, which the pieces fall behind
    c.drawImage(layer("e1mid", 1700, 200, u, (g) => {
      g.translate(100, -600);
      const top = (x: number) => 610 + 9 * Math.sin(x / 170) + 6 * Math.sin(x / 61 + 2);
      const dg = g.createLinearGradient(0, 600, 0, 700); dg.addColorStop(0, "#56304e"); dg.addColorStop(1, "#24142a");
      g.fillStyle = dg; g.beginPath(); g.moveTo(-100, 800); for (let x = -100; x <= 1600; x += 10) g.lineTo(x, top(x)); g.lineTo(1600, 800); g.closePath(); g.fill();
      g.strokeStyle = "rgba(255,190,150,0.32)"; g.lineWidth = 1.2; g.beginPath(); for (let x = -100; x <= 1600; x += 10) x === -100 ? g.moveTo(x, top(x)) : g.lineTo(x, top(x)); g.stroke();
    }), -100, 600, 1700, 200);

    // a puff of stone dust off the top
    if (burst > 0) {
      for (const d of DUST) {
        const q = clamp01(((burst - d.d) * d.v) / 3.5), x = APX + d.s * (14 + q * 90), r = d.r * (0.6 + q * 2.2), a = Math.sin(q * Math.PI) * 0.45;
        if (a < 0.01) continue;
        const y = CAP - 4 + d.y * 0.3 + q * q * 60, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(196,128,118,${a})`); g.addColorStop(1, "rgba(150,90,100,0)");
        c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // and every bird for a mile goes
      for (const b of FLOCK) { const f = burst; bird(c, b.x + b.vx * f, b.y + b.vy * f - f * f * 20, 1.4, now * 20 + b.p, b.vx > 0 ? 1 : -1, "#2a1730"); }
    }

    // the near dune, and the two who saw it: the camel looks up; the jackal flattens its ears, then cocks its head
    c.fillStyle = INK; c.beginPath(); c.moveTo(-60, 860);
    for (let x = -60; x <= 1340; x += 10) c.lineTo(x, 712 + 14 * Math.sin(x / 150) + 8 * Math.sin(x / 53 + 1));
    c.lineTo(1340, 860); c.closePath(); c.fill();
    const rim: Rim = { dx: 1.6, dy: -1.2, color: "rgba(255,190,140,0.55)" };
    camel(c, 210, 722, 2.5, 1, now, ease((t - AT.crack) / 1.6), rim);
    jackal(c, 1085, 722, 2.7, -1, now, burst > 3 ? -0.45 * ease((burst - 3) / 1) : 0, burst > 0 && burst < 3 ? 1 : 0, rim);
    // a scarab rolls its ball into the sunrise, as Khepri rolls the sun; at the bang it climbs up on top to look
    {
      const halt = burst > 0 && burst < 3.2, bx = 470 + Math.min(t, AT.burst) * 7 + Math.max(0, burst - 3.2) * 7;
      actor(c, "e1scarab", "scarab", bx, 712 + 14 * Math.sin(bx / 150) + 8 * Math.sin(bx / 53 + 1) - 3, 230, 0.5, now, { ink: INK, rim, dance: halt && burst > 0.4 ? 1 : 0 });
    }
  }

  // ------------------------------------------------------------ shots two and three: aboard; the window, then the hosts
  private aboard(c: C, now: number, t: number) {
    const u = app.u, pan = 1300 * ease((t - AT.pan) / 4.5);
    c.save(); c.translate(-pan, 0);
    c.drawImage(layer("e2wall", 2700, 860, u, (g) => { g.translate(60, 60); paintWall(g); }), -60, -60, 2700, 860);
    this.porthole(c, now, t);
    c.translate(1300, 0);
    this.surgeons(c, now, t);
    c.restore();
  }

  /** VYSE at the porthole, the Earth falling away behind the glass. */
  private porthole(c: C, now: number, t: number) {
    const W = { x: 860, y: 360, r: 235 }, k = clamp01((t - AT.window - 0.8) / 10.5), ke = k * k * (3 - 2 * k);
    // the window's blue light on the wall
    glow(c, W.x, W.y, 560, [90, 150, 230], 0.16);
    c.save(); c.beginPath(); c.arc(W.x, W.y, W.r, 0, TAU); c.clip();
    const sp = c.createLinearGradient(0, W.y - W.r, 0, W.y + W.r); sp.addColorStop(0, "#02030b"); sp.addColorStop(1, "#0a0d24"); c.fillStyle = sp; c.fillRect(W.x - W.r, W.y - W.r, W.r * 2, W.r * 2);
    for (const s of SPACE) {
      // the stars slide out from the middle as the ship climbs
      const sx = W.x + (s.x - 640) * 0.4 * (1 + ke * 0.4), sy = W.y + (s.y - 400) * 0.4 * (1 + ke * 0.4);
      c.fillStyle = `rgba(255,248,232,${s.a * (0.6 + 0.4 * Math.sin(now * 2 + s.p))})`; c.beginPath(); c.arc(sx, sy, s.r * 0.8, 0, TAU); c.fill();
    }
    const er = W.r * 2.7 * Math.pow(0.012, ke), ey = W.y + W.r * 1.85 * (1 - ke), ex = W.x - 40 * (1 - ke);
    earth(c, ex, ey, er, now);
    // the glass: a long cold highlight
    c.save(); c.globalCompositeOperation = "lighter"; c.rotate(0); const hl = c.createLinearGradient(W.x - W.r, W.y - W.r, W.x + W.r, W.y + W.r);
    hl.addColorStop(0.25, "rgba(200,230,255,0)"); hl.addColorStop(0.32, "rgba(200,230,255,0.07)"); hl.addColorStop(0.38, "rgba(200,230,255,0)"); c.fillStyle = hl; c.fillRect(W.x - W.r, W.y - W.r, W.r * 2, W.r * 2); c.restore();
    c.restore();
    // the frame: a heavy ring, rivets catching the Earth-light
    c.strokeStyle = INK; c.lineWidth = 46; c.beginPath(); c.arc(W.x, W.y, W.r + 22, 0, TAU); c.stroke();
    c.strokeStyle = "rgba(140,200,255,0.45)"; c.lineWidth = 2.5; c.beginPath(); c.arc(W.x, W.y, W.r + 1, Math.PI * 0.9, Math.PI * 2.1); c.stroke();
    c.strokeStyle = rgba(TEAL, 0.35); c.lineWidth = 1.5; c.beginPath(); c.arc(W.x, W.y, W.r + 44, 0, TAU); c.stroke();
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, rx = W.x + Math.cos(a) * (W.r + 22), ry = W.y + Math.sin(a) * (W.r + 22); c.fillStyle = `rgba(140,200,255,${0.25 + 0.3 * Math.max(0, -Math.sin(a + 0.6))})`; c.beginPath(); c.arc(rx, ry, 3.2, 0, TAU); c.fill(); }
    // the floor
    c.fillStyle = INK; c.fillRect(-60, 722, 1460, 200);
    c.strokeStyle = rgba(TEAL, 0.3); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-60, 722); c.lineTo(1400, 722); c.stroke();
    // one of the ship's small creatures has come to the window with him, its eyes up at the glass; when he
    // understands, they all pull in at once
    {
      const sh = t - (AT.window + 3.4), hop = clamp01((t - AT.window - 0.5) / 2.2);
      actor(c, "e2blinker", "blinker", 1000 - hop * 120, 724, 420, 1, now, { ink: INK, rim: { dx: 2, dy: -1.6, color: "rgba(140,200,255,0.85)" }, face: Math.PI, look: -1.4, fear: sh > 0 && sh < 2.4 ? 1 : 0 });
    }

    // VYSE: the Colonel in his tall hat, one gloved hand flat on the glass, the other on his heart. His monocle is in
    // his eye; when he understands, it drops out and swings on its cord, and his hat gives a little jump.
    const pop = t - (AT.window + 3.4), tr = Math.sin(now * 37) * (pop > 0 ? 0.9 : 0.3);
    const K = 4.3, X = 618 + tr, jolt = pop > 0 && pop < 0.6 ? Math.sin((pop / 0.6) * Math.PI) * 5 : 0;
    const at = drawVyse(c, X, 722, K, {
      facing: 1, lean: 0.06, spread: 4, eye: pop > 0 ? 1.7 : 1.1, head: pop > 0 ? -0.05 : 0.02,
      hatLift: jolt, hatTilt: -jolt * 0.03,
      front: { x: 20, y: -24 }, frontBend: -1, back: { x: 7, y: -19 }, backBend: -1,
    }, now, { dx: 3, dy: -1.6, color: "rgba(140,200,255,0.85)" });
    const [hx, hy] = at.head;
    if (!isNaN(hx)) {
      // the cord runs from his waistcoat button; the glass is in his eye, then on the end of the cord
      const bx = X + 9 * K, by = 722 + (-30 - 15) * K, ex = hx + 3.6 * K, ey = hy - 1.9 * K;
      let mx = ex, my = ey;
      if (pop > 0) {
        const L = Math.hypot(ex - bx, ey - by) * 0.85, fall = ease(pop / 0.35), th = 0.9 * Math.exp(-pop * 0.7) * Math.cos(pop * 4.2);
        const sx = bx + Math.sin(th) * L, sy = by + Math.cos(th) * L * 0.6;
        mx = lerp(ex, sx, fall); my = lerp(ey, sy, fall);
      }
      c.strokeStyle = "rgba(255,226,160,0.55)"; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo((bx + mx) / 2 - 6, Math.max(by, my) + 14, mx, my); c.stroke();
      c.strokeStyle = "rgba(255,228,170,0.95)"; c.lineWidth = 2.2; c.beginPath(); c.ellipse(mx, my, 2.4 * K, 2.6 * K, 0, 0, TAU); c.stroke();
      c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = "rgba(170,215,255,0.22)"; c.beginPath(); c.ellipse(mx, my, 2.2 * K, 2.4 * K, 0, 0, TAU); c.fill();
      c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = 1.4; c.beginPath(); c.arc(mx, my, 1.6 * K, -2.4, -1.5); c.stroke(); c.restore();
    }
  }

  /** His hosts: three jackal-headed surgeons behind the table, chuckling over what they have brought. */
  private surgeons(c: C, now: number, t: number) {
    // the lamp over the table, and the cone of its light
    c.save(); c.globalCompositeOperation = "lighter";
    const g = c.createLinearGradient(0, 70, 0, 760); g.addColorStop(0, "rgba(170,255,225,0.2)"); g.addColorStop(1, "rgba(170,255,225,0.03)");
    c.fillStyle = g; c.beginPath(); c.moveTo(560, 70); c.lineTo(720, 70); c.lineTo(1010, 760); c.lineTo(270, 760); c.closePath(); c.fill(); c.restore();
    c.fillStyle = INK; c.beginPath(); c.ellipse(640, 58, 110, 26, 0, 0, TAU); c.fill(); c.fillRect(632, -60, 16, 100);
    c.fillStyle = "rgba(220,255,240,0.9)"; c.beginPath(); c.ellipse(640, 70, 84, 10, 0, 0, TAU); c.fill();
    glow(c, 640, 72, 140, [190, 255, 230], 0.35);
    // the three of them
    const rim: Rim = { dx: 2.4, dy: -2.6, color: "rgba(170,255,225,0.75)" };
    surgeon(c, 380, 440, 3.9, now, 0, "forceps", true, rim);
    surgeon(c, 700, 410, 4.2, now, 1.9, "probe", false, rim);
    surgeon(c, 1040, 445, 3.8, now, 3.7, "saw", false, rim);
    // the table, its straps undone and waiting
    c.fillStyle = INK;
    c.beginPath(); c.roundRect(120, 628, 860, 44, 10); c.fill(); c.fillRect(200, 660, 26, 140); c.fillRect(870, 660, 26, 140);
    c.strokeStyle = "rgba(170,255,225,0.55)"; c.lineWidth = 2; c.beginPath(); c.moveTo(130, 629); c.lineTo(970, 629); c.stroke();
    for (const sx of [300, 520, 760]) {
      c.fillStyle = INK; c.beginPath(); c.moveTo(sx, 640); c.quadraticCurveTo(sx - 6, 700, sx + 12, 742); c.lineTo(sx + 26, 738); c.quadraticCurveTo(sx + 10, 700, sx + 18, 640); c.closePath(); c.fill();
      c.strokeStyle = "rgba(230,255,245,0.7)"; c.lineWidth = 1.6; c.strokeRect(sx + 9, 720, 12, 9);
    }
    // something of theirs, five-legged, picking its way along the table
    { const k = Math.max(0, t - AT.pan - 1.5), sx = 930 - k * 26 + Math.sin(k * 0.9) * 6; actor(c, "e3skitter", "skitter", sx, 627 + Math.sin(k * 0.5) * 2, 330, 0.45, now, { ink: INK, rim }); }
    // a tray of the rest of the kit, glinting
    c.fillStyle = INK; c.fillRect(1060, 600, 190, 14); c.fillRect(1146, 610, 14, 200);
    c.strokeStyle = "rgba(230,255,245,0.75)"; c.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) { const x = 1074 + i * 29; c.beginPath(); c.moveTo(x, 598); c.lineTo(x + 16, 560 - (i % 3) * 8); c.stroke(); }
    // the floor
    c.fillStyle = INK; c.fillRect(-60, 722, 1460, 200);
  }

  // ------------------------------------------------------------ shot four: back out through the window; warp
  private away(c: C, now: number, t: number) {
    const bg = c.createLinearGradient(0, -60, 0, 860); bg.addColorStop(0, "#02030a"); bg.addColorStop(1, "#0b0c22");
    c.fillStyle = bg; c.fillRect(-60, -60, 1400, 920);
    const k = ease((t - AT.back) / 6.5), wk = clamp01((t - AT.warp) / 1.2), vp: [number, number] = [930, 320];
    const streak = Math.sin(clamp01(wk / 0.95) * Math.PI * 0.5) * (1 - clamp01((t - AT.warp - 1.1) / 0.6));
    for (const s of SPACE) {
      const a = s.a * (0.6 + 0.4 * Math.sin(now * 1.6 + s.p));
      if (streak > 0.02) {
        const dx = s.x - vp[0], dy = s.y - vp[1];
        c.strokeStyle = `rgba(230,245,255,${a})`; c.lineWidth = s.r * 1.2;
        c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x + dx * streak * 0.9, s.y + dy * streak * 0.9); c.stroke();
      } else { c.fillStyle = `rgba(255,248,232,${a})`; c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill(); }
    }
    earth(c, 250, 650, 64 - 20 * k, now);
    // the camera draws back from his window to the whole ship
    const ANG = -0.27, wr = rotP(WIN.x, WIN.y, ANG);
    let s = Math.exp(lerp(Math.log(15), Math.log(1.6), k));
    let x = 640 - wr[0] * s * (1 - k), y = 410 - wr[1] * s * (1 - k);
    if (t > AT.warp - 1.3 && wk < 1) { const q = clamp01((t - AT.warp + 1.3) / 1.3); x += Math.sin(now * 70) * 2 * q; y += Math.cos(now * 63) * 2 * q; }
    if (wk > 0) {
      const q = Math.pow(wk, 2.4), x0 = x, y0 = y;
      x = lerp(x, vp[0], q); y = lerp(y, vp[1], q); s *= 1 - q * 0.985;
      // the smear it leaves
      c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
      const tg = c.createLinearGradient(x0, y0, x, y); tg.addColorStop(0, "rgba(63,214,196,0)"); tg.addColorStop(1, `rgba(190,255,245,${0.7 * (1 - wk)})`);
      c.strokeStyle = tg; c.lineWidth = 30 * (1 - wk) + 4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.stroke(); c.restore();
    }
    if (wk < 0.97) ship(c, x, y, s, ANG, now, { dx: -3, dy: 2.5, color: "rgba(120,180,255,0.75)" }, 1, 0.3 + wk * 2, (g) => winInside(g, now));
    // gone: a point of white where it was, and a ring
    const f = clamp01((t - AT.warp - 1.05) / 2.2);
    if (f > 0 && f < 1) {
      glow(c, vp[0], vp[1], 40 + 260 * f, [220, 255, 250], 0.9 * (1 - f));
      c.strokeStyle = `rgba(190,255,245,${0.6 * (1 - f)})`; c.lineWidth = 3 * (1 - f) + 0.5; c.beginPath(); c.arc(vp[0], vp[1], 30 + 420 * easeOut(f), 0, TAU); c.stroke();
    }
    const flash = Math.max(0, 1 - Math.abs(t - AT.warp - 1.1) / 0.25);
    if (flash > 0) { c.fillStyle = `rgba(240,255,252,${flash * 0.8})`; c.fillRect(-60, -60, 1400, 920); }
  }

  // ------------------------------------------------------------ the title
  private title(c: C, w: number, h: number, now: number, t: number, u: number) {
    const cx = w / 2, a = ease((t - AT.title) / 2);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.globalAlpha = a; c.font = `600 ${u * 64}px ${FONT_DISPLAY}`; c.fillStyle = goldFill(c, h * 0.45, u * 62);
    c.shadowColor = rgba(GOLD, 0.5); c.shadowBlur = u * 24;
    spaced(c, "VYSE", cx, h * 0.45, u * (24 + (1 - easeOut((t - AT.title) / 3)) * 14)); c.shadowBlur = 0;
    ornament(c, cx, h * 0.52, u * 220 * easeOut((t - AT.title - 1) / 1.6), u, ease((t - AT.title - 1) / 1));
    c.globalAlpha = ease((t - AT.title - 2.2) / 1.5); c.font = `italic 500 ${u * 28}px ${FONT_TEXT}`; c.fillStyle = "#e6d8bc";
    c.fillText(tl("The End"), cx, h * 0.585);  // i18n: the last words of the ending film, under the title
    c.globalAlpha = ease((t - AT.end) / 1) * (0.45 + 0.3 * Math.sin(now * 2.4));
    c.font = `500 ${u * 11}px ${FONT_DISPLAY}`; c.fillStyle = "#c8bca0";
    spaced(c, upper(tl("Press any key")), cx, h * 0.87, u * 4.5);  // i18n: blinking at the foot of the screen; set in capitals
    c.globalAlpha = 1;
  }
}

function shake(t: number): [number, number] {
  let a = 0;
  if (t > AT.crack && t < AT.burst) a = 1.6 * ease((t - AT.crack) / 2);
  if (t >= AT.burst && t < AT.burst + 2.5) a = 6 * Math.pow(1 - (t - AT.burst) / 2.5, 2);
  return [a * Math.sin(t * 91), a * Math.cos(t * 73)];
}

const WIN = { x: 40, y: -4, r: 7 };
const rotP = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/**
 * The ship in silhouette: nothing a man of 1837 (or of now) would build. A long seed of a hull pointing along +x,
 * three curved blades swept back from it like the fins of some deep-sea thing, their tips lit, a ring of cold fire
 * for an engine and lines of glyphs glowing along its flank. At (x, y), turned by ang, s times its own size (about
 * 230 units nose to blade tips). `win` paints what is seen through VYSE's window (WIN), its only window.
 */
function ship(c: C, x: number, y: number, s: number, ang: number, now: number, rim: Rim | undefined, on: number, thrust: number, win?: (g: C) => void) {
  const TIPS: [number, number][] = [[-116, -54], [-124, 30], [-116, 54]];
  const body = (g: C) => {
    g.beginPath(); g.moveTo(116, 0);
    g.bezierCurveTo(84, -24, -6, -30, -68, -15); g.quadraticCurveTo(-90, -9, -90, 0); g.quadraticCurveTo(-90, 9, -68, 15);
    g.bezierCurveTo(-6, 30, 84, 24, 116, 0); g.closePath(); g.fill();
    // the blades
    g.beginPath(); g.moveTo(34, -21); g.quadraticCurveTo(-34, -44, -116, -54); g.quadraticCurveTo(-46, -30, -14, -23); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(34, 21); g.quadraticCurveTo(-34, 44, -116, 54); g.quadraticCurveTo(-46, 30, -14, 23); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(14, 8); g.quadraticCurveTo(-50, 24, -124, 30); g.quadraticCurveTo(-56, 15, -18, 10); g.closePath(); g.fill();
    // a crest along its back, like a dorsal spine
    g.beginPath(); g.moveTo(70, -15); g.quadraticCurveTo(40, -34, 0, -30); g.quadraticCurveTo(30, -26, 50, -12); g.closePath(); g.fill();
  };
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
  // the engine: a ring of cold teal fire at its tail, and the wake of it
  if (on > 0) {
    const fl = 0.85 + 0.15 * Math.sin(now * 31), L = (30 + thrust * 170) * fl;
    c.save(); c.globalCompositeOperation = "lighter";
    const g = c.createLinearGradient(-90, 0, -90 - L, 0);
    g.addColorStop(0, `rgba(220,255,250,${0.9 * on})`); g.addColorStop(0.3, `rgba(63,214,196,${0.55 * on})`); g.addColorStop(1, "rgba(63,214,196,0)");
    c.fillStyle = g; c.beginPath(); c.moveTo(-88, -9); c.quadraticCurveTo(-90 - L * 0.5, -6, -90 - L, 0); c.quadraticCurveTo(-90 - L * 0.5, 6, -88, 9); c.closePath(); c.fill();
    c.restore();
    glow(c, -92, 0, 30 + thrust * 30, [63, 214, 196], 0.5 * on);
  }
  if (rim) { c.save(); const [rx, ry] = rotP(rim.dx / s, rim.dy / s, -ang); c.translate(rx, ry); c.fillStyle = rim.color; body(c); c.restore(); }
  c.fillStyle = INK; body(c);
  c.save(); c.globalCompositeOperation = "lighter";
  // the engine ring
  c.strokeStyle = `rgba(190,255,245,${0.8 * on})`; c.lineWidth = 2; c.beginPath(); c.ellipse(-89, 0, 2.5, 8, 0, 0, TAU); c.stroke();
  // a seam of light down its length, a pulse running along it
  c.strokeStyle = rgba(TEAL, 0.4 * on); c.lineWidth = 1; c.beginPath(); c.moveTo(108, 1); c.bezierCurveTo(60, 8, -20, 9, -84, 4); c.stroke();
  const q = (now * 0.7) % 1; c.fillStyle = `rgba(200,255,245,${0.8 * on})`; c.beginPath(); c.ellipse(lerp(108, -84, q), 1 + Math.sin(q * Math.PI) * 7, 4, 1.3, 0.05, 0, TAU); c.fill();
  // glyphs along the flank, lighting one after another
  for (let i = 0; i < 9; i++) {
    const gx = 20 - i * 10, gy = -13 + Math.abs(i - 4) * 0.4, a = on * (0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(now * 3 - i * 0.8), 3));
    c.strokeStyle = `rgba(120,240,220,${a})`; c.lineWidth = 0.9; c.beginPath();
    if (i % 3 === 0) { c.arc(gx, gy, 2, 0, TAU); c.moveTo(gx, gy + 2); c.lineTo(gx, gy + 5); }
    else if (i % 3 === 1) { c.moveTo(gx - 2, gy + 3); c.lineTo(gx, gy - 3); c.lineTo(gx + 2, gy + 3); }
    else { c.moveTo(gx - 2, gy - 2); c.lineTo(gx + 2, gy - 2); c.moveTo(gx, gy - 2); c.lineTo(gx, gy + 3); c.arc(gx, gy + 3, 1, 0, Math.PI); }
    c.stroke();
  }
  // the lit tips of the blades, and the nose
  TIPS.forEach(([tx, ty], i) => { const b = on * (0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(now * 2.4 + i * 2.1), 2)); c.fillStyle = `rgba(160,255,235,${b})`; c.beginPath(); c.arc(tx + 3, ty * 0.97, 2, 0, TAU); c.fill(); glow(c, tx + 3, ty * 0.97, 12, [63, 214, 196], 0.5 * b); });
  const nb = on * (Math.sin(now * 4) > 0.5 ? 1 : 0.2); c.fillStyle = `rgba(255,110,120,${nb})`; c.beginPath(); c.arc(114, 0, 1.8, 0, TAU); c.fill(); if (nb > 0.5) glow(c, 114, 0, 12, [255, 110, 120], 0.5);
  c.restore();
  // his window, an eye in its side: lit from inside, so whoever is at it shows
  c.save(); c.beginPath(); c.ellipse(WIN.x, WIN.y, WIN.r * 1.25, WIN.r, 0, 0, TAU); c.clip();
  if (win) win(c); else { c.fillStyle = `rgba(255,205,130,${0.3 + 0.7 * on})`; c.fillRect(WIN.x - WIN.r * 1.3, WIN.y - WIN.r, WIN.r * 2.6, WIN.r * 2); }
  c.restore();
  c.strokeStyle = rgba(TEAL, 0.6 * on + 0.2); c.lineWidth = 1.1; c.beginPath(); c.ellipse(WIN.x, WIN.y, WIN.r * 1.25 + 0.6, WIN.r + 0.6, 0, 0, TAU); c.stroke();
  c.restore();
}

/** What is seen through his window from outside: warm light, and VYSE, his hand on the glass. */
function winInside(g: C, now: number) {
  const gr = g.createLinearGradient(0, WIN.y - WIN.r, 0, WIN.y + WIN.r); gr.addColorStop(0, "#ffe6b0"); gr.addColorStop(1, "#c86c3c");
  g.fillStyle = gr; g.fillRect(WIN.x - WIN.r * 1.3, WIN.y - WIN.r, WIN.r * 2.6, WIN.r * 2);
  drawVyse(g, WIN.x - 2.4, WIN.y + 7.6, 0.12, { facing: 1, eye: 1.7, lean: 0.05, front: { x: 20, y: -24 }, back: { x: 7, y: -19 } }, now);
}

type Tool = "probe" | "saw" | "forceps";

/**
 * A jackal-headed surgeon in silhouette, facing west, from the waist up; (x, y) is between the shoulders and k the
 * scale (about 70 units from shoulder to ear-tip). They laugh: shoulders bouncing, snout up, jaw going.
 */
function surgeon(c: C, x: number, y: number, k: number, now: number, ph: number, tool: Tool, mirror: boolean, rim?: Rim) {
  const laugh = Math.abs(Math.sin(now * 7 + ph)), bob = laugh * 2.2, jaw = 0.2 + 0.8 * Math.abs(Math.sin(now * 14 + ph)), tilt = -0.18 - laugh * 0.14;
  const wave = Math.sin(now * 7 + ph) * 0.12;
  const limb = (ax: number, ay: number, bx: number, by: number, bend: number, wd: number) => {
    const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, b = bend * Math.max(0, 34 - l) * 0.55;
    c.lineWidth = wd; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(mx - (dy / l) * b, my + (dx / l) * b, bx, by); c.stroke();
  };
  const pass = (col: string, detail: boolean) => {
    c.save(); c.translate(x, y + bob * k); c.scale(-k, k);
    c.fillStyle = col; c.strokeStyle = col; c.lineCap = "round"; c.lineJoin = "round";
    // the gown, out of the frame below
    c.beginPath(); c.moveTo(-24, 5); c.quadraticCurveTo(0, -5, 24, 5); c.lineTo(31, 120); c.lineTo(-31, 120); c.closePath(); c.fill();
    // the back hand on its belly, for the laughing; the front hand up, with the instrument in it
    limb(-14, 8, -2, 40 + laugh * 2, 1, 7); c.beginPath(); c.arc(-2, 40 + laugh * 2, 4.5, 0, TAU); c.fill();
    const hx = tool === "forceps" ? 38 : 30, hy = tool === "saw" ? -14 : -16;
    limb(16, 6, hx, hy, -1, 7); c.beginPath(); c.arc(hx, hy, 4.6, 0, TAU); c.fill();
    c.save(); c.translate(hx, hy); c.rotate((tool === "saw" ? -1.05 : tool === "forceps" ? -0.55 : -0.6) + wave * 0.6);
    instrument(c, tool, detail, now + ph);
    c.restore();
    // the head: nemes lappets, tall ears, the long snout
    c.save(); c.translate(2, -3); c.rotate(tilt);
    c.beginPath(); c.moveTo(-6, 6); c.lineTo(-4, -16); c.lineTo(8, -16); c.lineTo(10, 6); c.closePath(); c.fill();
    c.beginPath(); c.arc(2, -26, 12, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-8, -34); c.quadraticCurveTo(-17, -14, -15, 8); c.lineTo(-3, 9); c.lineTo(-1, -20); c.closePath(); c.fill();
    for (const [ox, top] of [[-7, -61], [-1, -66]]) { c.beginPath(); c.moveTo(ox - 4, -33); c.lineTo(ox + 1, top); c.lineTo(ox + 8, -32); c.closePath(); c.fill(); }
    c.beginPath(); c.moveTo(6, -37); c.lineTo(36, -27); c.quadraticCurveTo(40, -25, 37.5, -21.5); c.lineTo(10, -19.5); c.closePath(); c.fill();
    c.save(); c.translate(10, -20.5); c.rotate(jaw * 0.42);
    c.beginPath(); c.moveTo(0, -0.5); c.lineTo(25, 0); c.lineTo(23, 3.8); c.lineTo(1, 5.5); c.closePath(); c.fill();
    if (detail && jaw > 0.45) { c.fillStyle = "rgba(255,246,226,0.85)"; for (let i = 0; i < 4; i++) { const tx = 6 + i * 4.6; c.beginPath(); c.moveTo(tx, 0.3); c.lineTo(tx + 1.6, 0.3); c.lineTo(tx + 0.8, -2.2); c.fill(); } }
    c.restore();
    if (detail) {
      if (jaw > 0.45) { c.fillStyle = "rgba(255,246,226,0.9)"; for (let i = 0; i < 5; i++) { const tx = 14 + i * 4.4; c.beginPath(); c.moveTo(tx, -20.2); c.lineTo(tx + 1.7, -20.2); c.lineTo(tx + 0.85, -17.4); c.fill(); } }
      // the eye: a gleeful crescent of gold
      c.strokeStyle = "rgba(255,214,110,0.95)"; c.lineWidth = 1.7; c.shadowColor = "rgba(255,200,90,0.9)"; c.shadowBlur = 6 * k * app.u;
      c.beginPath(); c.moveTo(9, -29.5); c.quadraticCurveTo(13, -34, 17.5, -29.8); c.stroke(); c.shadowBlur = 0;
      // the collar's gold edge, just where the light finds it
      c.strokeStyle = "rgba(240,200,110,0.6)"; c.lineWidth = 1.2; c.beginPath(); c.arc(2, 4, 14, 0.1, Math.PI - 0.1); c.stroke();
      if (mirror) {
        // a surgeon's head mirror on a band, catching the lamp
        c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath(); c.ellipse(2, -33, 12.5, 4, -0.15, 0, TAU); c.stroke();
        const mg = c.createRadialGradient(9, -43, 0, 9, -42, 8); mg.addColorStop(0, "#ffffff"); mg.addColorStop(0.5, "#cfe9e2"); mg.addColorStop(1, "#5b7f78");
        c.fillStyle = mg; c.beginPath(); c.ellipse(9, -42, 7.5, 7.5, 0, 0, TAU); c.fill();
        c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
        const fl = 0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(now * 2.3 + ph), 3);
        c.save(); c.globalCompositeOperation = "lighter"; c.strokeStyle = `rgba(255,255,255,${fl})`; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(9 - 16 * fl, -42); c.lineTo(9 + 16 * fl, -42); c.moveTo(9, -42 - 16 * fl); c.lineTo(9, -42 + 16 * fl); c.stroke(); c.restore();
        glow(c, 9, -42, 26, [230, 255, 250], 0.45 * fl);
      }
    }
    c.restore();
    c.restore();
  };
  if (rim) { c.save(); c.translate(rim.dx, rim.dy); pass(rim.color, false); c.restore(); }
  pass(INK, true);
}

/** The instrument in a surgeon's raised hand, pointing along +x from the grip. */
function instrument(c: C, tool: Tool, detail: boolean, now: number) {
  const shine = "rgba(225,255,245,0.8)";
  if (tool === "probe") {
    // THE probe: a finned ray-gun housing with a coiled cable, a long tapered shaft, and a rounded tip that glows,
    // pulses and crackles. It must be unmistakable, even in silhouette.
    c.beginPath(); c.roundRect(-14, -7, 34, 14, 5); c.fill();
    c.beginPath(); c.moveTo(-10, -7); c.lineTo(-16, -15); c.lineTo(-2, -7); c.fill();       // fins
    c.beginPath(); c.moveTo(-10, 7); c.lineTo(-16, 15); c.lineTo(-2, 7); c.fill();
    c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i <= 24; i++) { const q = i / 24; c.lineTo(-14 - q * 30 + Math.sin(q * 30) * 3, 4 + q * 34 + Math.cos(q * 30) * 3); } c.stroke(); // its cable
    c.beginPath(); c.moveTo(20, -5); c.lineTo(84, -2.6); c.lineTo(84, 2.6); c.lineTo(20, 5); c.closePath(); c.fill();
    for (const rx of [26, 34, 42]) { c.beginPath(); c.roundRect(rx, -6, 3, 12, 1); c.fill(); }
    c.beginPath(); c.ellipse(92, 0, 10, 7.5, 0, 0, TAU); c.fill();
    if (detail) {
      const p = 0.55 + 0.45 * Math.sin(now * 9);
      c.strokeStyle = shine; c.lineWidth = 1; c.beginPath(); c.moveTo(22, -4.2); c.lineTo(82, -2); c.stroke();
      // the tip, lit from within, and the lights along the housing
      c.save(); c.globalCompositeOperation = "lighter";
      const tg = c.createRadialGradient(92, 0, 0, 92, 0, 10); tg.addColorStop(0, `rgba(255,240,255,${0.9 * p + 0.1})`); tg.addColorStop(0.6, `rgba(220,120,255,${0.8 * p})`); tg.addColorStop(1, "rgba(160,80,255,0.2)");
      c.fillStyle = tg; c.beginPath(); c.ellipse(92, 0, 9, 6.5, 0, 0, TAU); c.fill();
      glow(c, 92, 0, 46, [210, 130, 255], 0.55 * p + 0.15);
      for (let i = 0; i < 3; i++) { const on = Math.sin(now * 7 - i * 1.4) > 0; c.fillStyle = on ? "rgba(255,90,110,0.95)" : "rgba(120,40,60,0.6)"; c.beginPath(); c.arc(-6 + i * 7, -2.5, 1.6, 0, TAU); c.fill(); }
      // a crackle of current off the tip, now and then
      if (Math.sin(now * 13) > 0.2) {
        c.strokeStyle = `rgba(235,200,255,${0.9 * p})`; c.lineWidth = 0.9;
        for (let k = 0; k < 3; k++) { const a = (k - 1) * 0.9 + Math.sin(now * 31 + k) * 0.4; c.beginPath(); c.moveTo(98, 0); c.lineTo(98 + Math.cos(a) * 7 + Math.sin(now * 47 + k) * 2, Math.sin(a) * 7); c.lineTo(98 + Math.cos(a) * 13, Math.sin(a) * 12 + Math.sin(now * 53 + k) * 2); c.stroke(); }
      }
      c.restore();
    }
  } else if (tool === "saw") {
    // a bone saw: a D handle, a deep blade, and its teeth
    c.lineWidth = 3.2; c.beginPath(); c.moveTo(-4, -6); c.lineTo(-4, 6); c.lineTo(6, 6); c.stroke();
    c.beginPath(); c.moveTo(4, -9); c.lineTo(52, -9); c.lineTo(52, 3); c.lineTo(4, 3); c.closePath(); c.fill();
    c.beginPath(); for (let i = 0; i < 12; i++) { const tx = 6 + i * 4; c.moveTo(tx, 3); c.lineTo(tx + 2, 6.5); c.lineTo(tx + 4, 3); } c.fill();
    if (detail) { c.strokeStyle = shine; c.lineWidth = 0.9; c.beginPath(); c.moveTo(6, -8.4); c.lineTo(51, -8.4); c.stroke(); }
  } else {
    // forceps, opening and shutting
    const o = 0.12 + 0.1 * Math.sin(now * 9);
    for (const sgn of [-1, 1]) { c.save(); c.rotate(sgn * o); c.fillRect(0, -1.2, 40, 2.4); c.beginPath(); c.arc(-3, sgn * 3, 3, 0, TAU); c.fill(); c.restore(); }
    if (detail) { c.strokeStyle = shine; c.lineWidth = 0.8; c.save(); c.rotate(-o); c.beginPath(); c.moveTo(4, -1); c.lineTo(39, -1); c.stroke(); c.restore(); }
  }
}

/** The ship's inner wall: dark metal, faint ribs, and seams of teal. */
function paintWall(g: C) {
  const bg = g.createLinearGradient(0, -60, 0, 860); bg.addColorStop(0, "#151827"); bg.addColorStop(1, "#06070c");
  g.fillStyle = bg; g.fillRect(-60, -60, 2700, 920);
  for (let x = -40; x < 2640; x += 160) { g.fillStyle = "rgba(255,255,255,0.025)"; g.fillRect(x, -60, 8, 920); g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x + 8, -60, 3, 920); }
  g.strokeStyle = rgba(TEAL, 0.22); g.lineWidth = 1.2;
  for (const y of [110, 690]) { g.beginPath(); g.moveTo(-60, y); g.lineTo(2640, y); g.stroke(); }
  const R = rng(512);
  g.strokeStyle = rgba(TEAL, 0.11); g.lineWidth = 1;
  for (let i = 0; i < 70; i++) {
    let x = R() * 2600, y = 130 + R() * 540; g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 4; j++) { if (R() < 0.5) x += (R() - 0.3) * 120; else y += (R() - 0.5) * 80; g.lineTo(x, y); }
    g.stroke(); g.fillStyle = rgba(TEAL, 0.2); g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill();
  }
}

/** The Earth, at (x, y) with radius r: blue, with land and cloud turning slowly, lit from the east. */
function earth(c: C, x: number, y: number, r: number, now: number) {
  if (r < 0.6) return;
  c.save();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); g.addColorStop(0, "#5aa8e6"); g.addColorStop(0.7, "#1f5f9e"); g.addColorStop(1, "#0c2a52");
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = g; c.fill(); c.clip();
  const turn = now * 0.06;
  for (const l of LAND) {
    const lon = l.lon + turn, cz = Math.cos(lon); if (cz < 0) continue;
    const px = x + Math.sin(lon) * r * Math.cos(l.lat * 0.6), py = y + Math.sin(l.lat * 0.6) * r;
    c.globalAlpha = 0.85 * clamp01(cz * 3); c.fillStyle = l.g < 0.6 ? "#4f8a45" : "#b99a62";
    c.beginPath(); c.ellipse(px, py, r * l.a * 0.5 * Math.max(0.15, cz), r * l.b * 0.5, l.rot, 0, TAU); c.fill();
  }
  for (const l of CLOUD) {
    const lon = l.lon + turn * 1.3, cz = Math.cos(lon); if (cz < 0) continue;
    c.globalAlpha = 0.3 * clamp01(cz * 3); c.fillStyle = "#f4f8ff";
    c.beginPath(); c.ellipse(x + Math.sin(lon) * r * Math.cos(l.lat * 0.6), y + Math.sin(l.lat * 0.6) * r, r * l.a * 0.5 * Math.max(0.15, cz), r * l.b * 0.5, 0, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
  const n = c.createLinearGradient(x + r * 0.6, y - r * 0.3, x - r, y + r * 0.3); n.addColorStop(0, "rgba(0,0,12,0)"); n.addColorStop(0.5, "rgba(0,0,12,0.15)"); n.addColorStop(1, "rgba(0,0,14,0.85)");
  c.fillStyle = n; c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
  c.save(); c.globalCompositeOperation = "lighter";
  const a = c.createRadialGradient(x, y, r * 0.96, x, y, r * 1.14); a.addColorStop(0, "rgba(120,190,255,0.55)"); a.addColorStop(1, "rgba(120,190,255,0)");
  c.fillStyle = a; c.beginPath(); c.arc(x, y, r * 1.14, 0, TAU); c.fill(); c.restore();
}

function mixHex(a: string, b: string, t: number) {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b), k = clamp01(t);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, "0")).join("");
}
