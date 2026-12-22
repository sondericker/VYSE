// The title: the pyramid at dusk, and before it one red crystal, saying a man's name and the sign for I.
import { app } from "../app";
import { audio } from "../audio/audio";
import { TIERS } from "../levels";
import { FONT_DISPLAY, FONT_TEXT, GOLD, TEAL, rgba, rng } from "../render/theme";
import { SlotInfo, eraseSlot, save, slots, useSlot } from "../save";
import { SlotsPage } from "./slots";
import { first } from "../input";
import { C, Menu, Scene, body, clamp01, drawSky, ease, easeOut, fillFit, fit, goldFill, keyHints, makeCanvas, ornament, panel, spaced, vignette } from "./common";
import { t as tl, tk, upper } from "../i18n";
import { EndScene } from "./end";
import { IntroScene } from "./intro";
import { MapScene } from "./map";
import { PlayScene, settingsMenu } from "./play";
import { crystal, face } from "../render/pieces";
import { desertLife } from "../render/critters/scenes";
import type { Look } from "../render/sprites";
import type { Ent } from "../core/sim";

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

/** Everything on the ground that never moves: dunes, the pyramid and its stone, the two obelisks. */
function buildLand(w: number, h: number, G: Geo) {
  const [cv, g] = makeCanvas(w, h);
  const u = Math.min(w / 1280, h / 800);
  const R = rng(9041);
  const { cx, apex, base, half, ridge, rise, capF } = G;
  const H = base - apex;

  const dune = (y0: number, amp: number, seed: number, top: string, bottom: string, rim: number, drop = 0.2) => {
    const S = rng(seed);
    const p = [S() * 6.28, S() * 6.28, S() * 6.28], f = [1.3 + S() * 1.2, 3.1 + S() * 2, 7 + S() * 4];
    const yAt = (x: number) => {
      const k = x / w;
      return y0 + amp * (0.62 * Math.sin(k * f[0] * 3.1 + p[0]) + 0.28 * Math.sin(k * f[1] * 3.1 + p[1]) + 0.1 * Math.sin(k * f[2] * 3.1 + p[2]));
    };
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

export class TitleScene implements Scene {
  private menu!: Menu;
  private main!: Menu;
  private credits = false;
  private creditsAt = 0;
  private born = -1;
  private land: { key: string; cv: HTMLCanvasElement; G: Geo } | null = null;

  constructor() {
    this.build();
    // ?credits and ?settings open those panels directly: for screenshots and checks
    if (location.search.includes("credits")) { this.credits = true; this.creditsAt = -9; }
    if (location.search.includes("settings")) {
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
    if (this.credits) { this.credits = false; audio.sfx("back"); return; }
    if (code === "Escape" && this.menu !== this.main && !this.menu.page) { this.menu = this.main; audio.sfx("back"); return; }
    this.menu.key(code);
  }
  click(x: number, y: number) {
    const tb = this.menu.page ? undefined : this.testButtons(app.u).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (tb) { audio.sfx("select"); tb.go(); return; }
    if (this.credits) { this.credits = false; return; }
    this.menu.click(x, y, app.w);
  }
  hover(x: number, y: number) { if (!this.credits) this.menu.hover(x, y); }
  wheel(dy: number) { if (!this.credits) this.menu.wheel(dy); }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    const u = app.u;
    const t = now - this.born;
    const key = `${w}x${h}`;
    if (!this.land || this.land.key !== key) { const G = geometry(w, h); this.land = { key, cv: buildLand(w, h, G), G }; }
    const G = this.land.G;
    const { cx, apex, base, half, ridge, rise, capF, px, py } = G;
    const H = base - apex;

    drawSky(c, w, h, now, 1, HORIZON + 0.01);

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
      crystal(c, e, px, py, T, { t: now, alpha: 1, open: 0, speaks: t > 1.1, formed: t > 2.6 ? clamp01(1 - (t - 2.6) / 0.9) : 0 } as Look);
    }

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
    const a3 = ease((t - 2.5) / 0.9);
    if (!this.credits || now - this.creditsAt < 0.4) {
      c.globalAlpha = a3;
      const step = u * 42;
      const n = this.menu.items.length;
      const headH = this.menu.title ? u * 76 : 0;
      let top: number;
      if (this.menu.title) {
        // a page of its own: a plate over the middle of the picture
        const hgt = headH + (n - 1) * step;
        top = Math.max(h * 0.3 + u * 50, Math.min(h * 0.62 - hgt / 2, h - u * 86 - hgt));
        const half = Math.max(u * 290, this.menu.extent + u * 60);
        c.fillStyle = `rgba(4,5,11,${0.4 * a3})`; c.fillRect(0, 0, w, h);
        panel(c, cx - half, top - u * 52, half * 2, hgt + u * 96, u, a3);
      } else top = h - u * 46 - app.safe.b - (n - 1) * step + (1 - a3) * u * 10;
      c.globalAlpha = a3;
      this.menu.draw(c, cx, top, u, now, dt, step);
      c.globalAlpha = a3;
      c.font = `500 ${u * 10.5}px ${FONT_DISPLAY}`; c.fillStyle = "rgba(206,194,166,0.5)";
      c.textAlign = "left"; c.textBaseline = "middle";
      if (w > u * 900) c.fillText("S O N D E R   T E C H N O L O G I E S", u * 28 + app.safe.l, h - u * 24);
      if (app.input === "keys" && first("keys", "full") && !this.menu.page) keyHints(c, u, w - u * 28, h - u * 24, [[first("keys", "full"), tl("Full screen")]], a3);
      c.globalAlpha = 1;
    }

    if (this.credits) this.drawCredits(c, w, h, u, now);
    if (!this.menu.page) this.drawTestButtons(c, u);
  }

  // TEMPORARY (owner's request, 2026-12-21): buttons along the top to replay the opening and the ending. Remove before release.
  private testButtons(u: number) {
    const bw = u * 150, bh = u * 34, y = u * 14 + app.safe.t, x0 = app.w / 2 - bw - u * 8;
    return [{ label: "PLAY INTRO", x: x0, y, w: bw, h: bh, go: () => app.go(new IntroScene()) }, { label: "PLAY ENDING", x: x0 + bw + u * 16, y, w: bw, h: bh, go: () => app.go(new EndScene()) }];
  }
  private drawTestButtons(c: C, u: number) {
    for (const b of this.testButtons(u)) {
      c.fillStyle = "rgba(10,12,22,0.75)"; c.strokeStyle = rgba(GOLD, 0.7); c.lineWidth = Math.max(1, u * 1.2);
      c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, u * 6); c.fill(); c.stroke();
      c.font = `600 ${u * 12}px ${FONT_DISPLAY}`; c.fillStyle = "#e6d8bc"; c.textAlign = "center"; c.textBaseline = "middle";
      spaced(c, b.label, b.x + b.w / 2, b.y + b.h / 2, u * 2);
    }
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
      [tl("Type"), "Cinzel · Cormorant Garamond · JetBrains Mono"],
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
    // i18n: a line from the game's first room, in quotes, at the foot of the credits
    fillFit(c, tl("“The first lesson is the last move: step out of the light.”"), cx, y + ph - u * 66, pw - u * 50);
    c.globalAlpha = k * (0.45 + 0.25 * Math.sin(now * 2.4));
    c.font = `500 ${u * 10}px ${FONT_DISPLAY}`; c.fillStyle = "#c8bca0";
    spaced(c, upper(tl("Press any key")), cx, y + ph - u * 28, u * 4);
    c.globalAlpha = 1;
  }
}
