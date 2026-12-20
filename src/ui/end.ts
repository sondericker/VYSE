// The card after the last chamber that has been dug out so far.
import { app } from "../app";
import { audio } from "../audio/audio";
import { FONT_DISPLAY, GOLD, TEAL, rgba } from "../render/theme";
import { C, Scene, body, drawSky, spaced, vignette } from "./common";
import { MapScene } from "./map";

export class EndScene implements Scene {
  private born = -1;
  enter() { this.born = app.now; audio.sfx("stair"); }
  key(code: string, repeat: boolean) { if (!repeat && app.now - this.born > 2.5) app.go(new MapScene()); }
  click() { this.key("Enter", false); }

  draw(c: C, w: number, h: number, now: number) {
    const u = app.u, t = now - this.born, cx = w / 2;
    drawSky(c, w, h, now);
    // a stair climbing into sand, and far above it the capstone's light
    const fade = (t0: number, d = 1.2) => Math.max(0, Math.min(1, (t - t0) / d));
    const halo = c.createRadialGradient(cx, h * 0.2, 0, cx, h * 0.2, u * 260);
    halo.addColorStop(0, rgba(TEAL, 0.3 * fade(0.3, 2.5) * (0.9 + 0.1 * Math.sin(now * 1.2)))); halo.addColorStop(1, rgba(TEAL, 0));
    c.fillStyle = halo; c.fillRect(0, 0, w, h * 0.6);
    c.strokeStyle = rgba(GOLD, 0.8 * fade(0.2)); c.lineWidth = Math.max(1, u * 2);
    c.shadowColor = GOLD; c.shadowBlur = u * 10;
    c.beginPath();
    const n = 9, sx = cx - u * 108, sy = h * 0.56;
    c.moveTo(sx, sy);
    const shown = Math.floor(fade(0.2, 2.2) * n);
    for (let i = 0; i < shown; i++) { c.lineTo(sx + i * u * 24, sy - (i + 1) * u * 20); c.lineTo(sx + (i + 1) * u * 24, sy - (i + 1) * u * 20); }
    c.stroke(); c.shadowBlur = 0;

    c.textAlign = "center"; c.textBaseline = "middle";
    c.globalAlpha = fade(1.6);
    c.font = `600 ${u * 34}px ${FONT_DISPLAY}`; c.fillStyle = GOLD;
    c.shadowColor = rgba(GOLD, 0.5); c.shadowBlur = u * 20;
    spaced(c, "THE STAIR GOES ON", cx, h * 0.66, u * 10);
    c.shadowBlur = 0;
    c.globalAlpha = fade(2.4);
    body(c, u, 23, true); c.fillStyle = "#e2d4b8";
    c.fillText("Above the Antechamber the halls are still full of sand.", cx, h * 0.74);
    c.fillText("The Hall of Bronze Mirrors is being dug out. Thank you for climbing this far.", cx, h * 0.74 + u * 34);
    c.globalAlpha = fade(3.6) * (0.5 + 0.3 * Math.sin(now * 2.4));
    c.font = `500 ${u * 11}px ${FONT_DISPLAY}`; c.fillStyle = "#c8bca0";
    spaced(c, "PRESS ANY KEY", cx, h * 0.9, u * 4);
    c.globalAlpha = 1;
    vignette(c, w, h, 0.55);
  }
}
