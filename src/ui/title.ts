// The title: the pyramid at dusk, one red and one blue beam meeting on its face.
import { app } from "../app";
import { audio } from "../audio/audio";
import { TIERS } from "../levels";
import { FONT_DISPLAY, FONT_TEXT, GOLD, TEAL, rgba } from "../render/theme";
import { resetSave, save } from "../save";
import { C, Menu, Scene, body, drawSky, spaced, vignette } from "./common";
import { MapScene } from "./map";
import { PlayScene, settingsMenu } from "./play";

export class TitleScene implements Scene {
  private menu!: Menu;
  private main!: Menu;
  private credits = false;
  private born = -1;
  private star = { at: 4, x: 0.2, y: 0.1 };

  constructor() { this.build(); }

  private build() {
    const started = Object.keys(save.solved).length > 0 || save.last;
    const items = [];
    if (started) items.push({ label: "Continue", select: () => app.go(new MapScene()) });
    items.push({
      label: started ? "New game" : "Begin",
      select: () => {
        if (started) {
          this.menu = new Menu([
            { label: "Keep my progress", select: () => (this.menu = this.main) },
            { label: "Start over", select: () => { resetSave(); app.go(new PlayScene(TIERS[0].rooms[0])); } },
          ], "Start over?");
        } else app.go(new PlayScene(TIERS[0].rooms[0]));
      },
    });
    items.push({ label: "Settings", select: () => (this.menu = settingsMenu(() => (this.menu = this.main))) });
    items.push({ label: "Credits", select: () => (this.credits = true) });
    if ((window as any).penumra?.quit) items.push({ label: "Quit", select: () => (window as any).penumra.quit() });
    this.main = this.menu = new Menu(items);
  }

  enter() { this.born = app.now; }

  key(code: string) {
    if (this.credits) { this.credits = false; audio.sfx("back"); return; }
    if (code === "Escape" && this.menu !== this.main) { this.menu = this.main; audio.sfx("back"); return; }
    this.menu.key(code);
  }
  click(x: number, y: number) {
    if (this.credits) { this.credits = false; return; }
    this.menu.click(x, y, app.w);
  }
  hover(x: number, y: number) { if (!this.credits) this.menu.hover(x, y); }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    const u = app.u;
    const t = now - this.born;
    drawSky(c, w, h, now);

    // a falling star now and then
    if (now > this.star.at) {
      const k = (now - this.star.at) / 0.9;
      if (k > 1) this.star = { at: now + 5 + Math.random() * 9, x: 0.1 + Math.random() * 0.7, y: 0.04 + Math.random() * 0.2 };
      else {
        const sx = (this.star.x + k * 0.16) * w, sy = (this.star.y + k * 0.07) * h;
        const g = c.createLinearGradient(sx, sy, sx - u * 90, sy - u * 40);
        g.addColorStop(0, `rgba(255,255,255,${Math.sin(k * Math.PI)})`); g.addColorStop(1, "rgba(255,255,255,0)");
        c.strokeStyle = g; c.lineWidth = Math.max(1, u * 1.5);
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - u * 90, sy - u * 40); c.stroke();
      }
    }

    const cx = w / 2;
    const apex = h * 0.3, base = h * 0.735, half = (base - apex) * 0.83;
    // the land
    c.fillStyle = "#1f170d";
    c.beginPath(); c.ellipse(cx, h * 1.02, w * 0.95, h * 0.3, 0, 0, 6.283); c.fill();

    // the halo of the capstone
    const capH = (base - apex) * 0.2;
    const hy = apex + capH * 0.75;
    for (let i = 7; i >= 0; i--) {
      c.fillStyle = rgba(TEAL, 0.05 + 0.006 * Math.sin(now * 1.1 + i));
      c.beginPath(); c.arc(cx, hy, u * (70 + i * 16) * (1 + 0.012 * Math.sin(now * 0.8 + i * 0.6)), 0, 6.283); c.fill();
    }
    // the two faces
    const lf = c.createLinearGradient(cx - half, base, cx, apex);
    lf.addColorStop(0, "#9a7440"); lf.addColorStop(1, "#c79a58");
    c.fillStyle = lf;
    c.beginPath(); c.moveTo(cx, apex); c.lineTo(cx, base); c.lineTo(cx - half, base); c.closePath(); c.fill();
    c.fillStyle = "#6e5330";
    c.beginPath(); c.moveTo(cx, apex); c.lineTo(cx + half, base); c.lineTo(cx, base); c.closePath(); c.fill();
    // courses
    c.strokeStyle = "rgba(40,25,8,0.35)"; c.lineWidth = Math.max(1, u * 0.9);
    for (let i = 1; i < 16; i++) {
      const y = apex + capH + ((base - apex - capH) * i) / 16;
      const hw = ((y - apex) / (base - apex)) * half;
      c.beginPath(); c.moveTo(cx - hw, y); c.lineTo(cx + hw, y); c.stroke();
    }
    // the capstone and the crack beneath it
    const chw = (capH / (base - apex)) * half;
    const cg = c.createLinearGradient(cx - chw, 0, cx + chw, 0);
    cg.addColorStop(0, "#f6da92"); cg.addColorStop(0.5, "#ebc56c"); cg.addColorStop(1, "#c4953f");
    c.fillStyle = cg;
    c.beginPath(); c.moveTo(cx, apex); c.lineTo(cx + chw, apex + capH); c.lineTo(cx - chw, apex + capH); c.closePath(); c.fill();
    c.strokeStyle = rgba(TEAL, 0.95); c.lineWidth = Math.max(1, u * 1.6);
    c.shadowColor = TEAL; c.shadowBlur = u * 8;
    c.beginPath(); c.moveTo(cx, apex + capH * 0.3); c.lineTo(cx, apex + capH * 0.84);
    c.moveTo(cx - chw * 0.58, apex + capH * 0.84); c.lineTo(cx + chw * 0.58, apex + capH * 0.84); c.stroke();
    c.beginPath();
    for (let i = 0; i <= 12; i++) {
      const xx = cx + (i / 12 - 0.5) * 2 * chw * 1.04, yy = apex + capH + u * 5 + (i % 2 ? -u * 2.5 : u * 2.5);
      i ? c.lineTo(xx, yy) : c.moveTo(xx, yy);
    }
    c.stroke(); c.shadowBlur = 0;

    // the beams: red from the west, blue from the east, law where they meet
    const px = cx - half * 0.17, py = apex + (base - apex) * 0.62;
    const beamIn = Math.max(0, Math.min(1, (t - 0.8) / 1.2));
    c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
    const beam = (x0: number, y0: number, col: string) => {
      const x1 = x0 + (px - x0) * beamIn, y1 = y0 + (py - y0) * beamIn;
      for (const [lw, a] of [[u * 16, 0.08], [u * 6, 0.35], [u * 1.6, 0.9]] as const) {
        c.strokeStyle = rgba(col, a * (0.9 + 0.1 * Math.sin(now * 5))); c.lineWidth = lw;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      }
    };
    beam(cx - half * 0.96, py + (base - py) * 0.52, "#ff4a3d");
    beam(cx + half * 0.7, py + (base - py) * 0.68, "#3f86ff");
    if (beamIn >= 1) {
      const pulse = 0.8 + 0.2 * Math.sin(now * 3);
      const g = c.createRadialGradient(px, py, 0, px, py, u * 46 * pulse);
      g.addColorStop(0, "rgba(255,255,255,0.95)"); g.addColorStop(0.15, "rgba(255,90,220,0.8)"); g.addColorStop(1, "rgba(255,90,220,0)");
      c.fillStyle = g; c.fillRect(px - u * 60, py - u * 60, u * 120, u * 120);
    }
    c.restore();

    vignette(c, w, h, 0.5);

    // the name
    c.textAlign = "center"; c.textBaseline = "middle";
    const name = "PENUMRA";
    c.font = `700 ${u * 84}px ${FONT_DISPLAY}`;
    const widths = [...name].map((ch) => c.measureText(ch).width);
    const sp = u * 44;
    const total = widths.reduce((a, b) => a + b, 0) + sp * (name.length - 1);
    let x = cx - total / 2;
    c.textAlign = "left";
    [...name].forEach((ch, i) => {
      const a = Math.max(0, Math.min(1, (t - 0.15 - i * 0.13) / 0.7));
      c.globalAlpha = a;
      c.fillStyle = GOLD; c.shadowColor = rgba(GOLD, 0.55); c.shadowBlur = u * 26;
      c.fillText(ch, x, h * 0.125 + (1 - a) * u * 10);
      x += widths[i] + sp;
    });
    c.shadowBlur = 0; c.textAlign = "center";
    const a2 = Math.max(0, Math.min(1, (t - 1.3) / 0.8));
    c.globalAlpha = a2;
    c.font = `italic 500 ${u * 25}px ${FONT_TEXT}`;
    c.fillStyle = "#d8c9a6";
    c.fillText("A puzzle game where the rules are made of light", cx, h * 0.205);
    c.strokeStyle = rgba(GOLD, 0.6); c.lineWidth = Math.max(1, u);
    c.beginPath(); c.moveTo(cx - u * 190, h * 0.243); c.lineTo(cx + u * 190, h * 0.243); c.stroke();
    c.globalAlpha = 1;

    if (this.credits) {
      c.fillStyle = "rgba(5,6,12,0.88)"; c.fillRect(0, 0, w, h);
      c.font = `600 ${u * 30}px ${FONT_DISPLAY}`; c.fillStyle = GOLD;
      spaced(c, "PENUMRA", cx, h * 0.26, u * 14);
      const lines: [string, string][] = [
        ["A game by", "Sonder Technologies"],
        ["Design", "John Sondericker III"],
        ["Code, art, sound", "Built with Claude"],
        ["Type", "Cinzel · Cormorant Garamond · JetBrains Mono"],
      ];
      lines.forEach(([k, v], i) => {
        const y = h * 0.38 + i * u * 62;
        c.font = `500 ${u * 12}px ${FONT_DISPLAY}`; c.fillStyle = rgba("#7fd9cc", 0.85);
        spaced(c, k.toUpperCase(), cx, y, u * 3);
        body(c, u, 24); c.fillStyle = "#e9dcc0";
        c.fillText(v, cx, y + u * 26);
      });
      body(c, u, 18, true); c.fillStyle = "rgba(226,212,184,0.6)";
      c.fillText("“The first lesson is the last move: step out of the light.”", cx, h * 0.8);
      return;
    }

    const a3 = Math.max(0, Math.min(1, (t - 1.8) / 0.8));
    c.globalAlpha = a3;
    const n = this.menu.items.length + (this.menu.title ? 1.6 : 0);
    this.menu.draw(c, cx, h * 0.97 - n * u * 46 + u * 23, u, now, dt);
    c.font = `500 ${u * 10.5}px ${FONT_DISPLAY}`; c.fillStyle = "rgba(200,188,160,0.4)";
    c.textAlign = "right"; c.fillText("F  FULL SCREEN", w - u * 28, h - u * 24);
    c.textAlign = "left"; c.fillText("SONDER TECHNOLOGIES", u * 28, h - u * 24);
    c.globalAlpha = 1;
  }
}
