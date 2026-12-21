// The card after the last chamber that has been dug out so far.
import { app } from "../app";
import { audio } from "../audio/audio";
import { TIERS } from "../levels";
import { FONT_DISPLAY, GOLD, TEAL, rgba, rng } from "../render/theme";
import { C, Scene, body, clamp01, drawSky, ease, easeOut, goldFill, ornament, spaced, vignette } from "./common";
import { MapScene } from "./map";

const MOTES = (() => {
  const R = rng(1207);
  return Array.from({ length: 34 }, () => ({ x: R() * 2 - 1, y: R(), v: 0.015 + R() * 0.03, p: R() * 6.28, f: 0.5 + R() * 1.5, r: 0.5 + R() }));
})();

export class EndScene implements Scene {
  private born = -1;
  enter() { this.born = app.now; audio.sfx("stair"); }
  key(_code: string, repeat: boolean) { if (!repeat && app.now - this.born > 2.5) app.go(new MapScene()); }
  click() { this.key("Enter", false); }

  draw(c: C, w: number, h: number, now: number) {
    const u = app.u, t = now - this.born, cx = w / 2;
    const fade = (t0: number, d = 1.2) => ease((t - t0) / d);
    const HOR = 0.6;
    drawSky(c, w, h, now, 1, HOR);

    // ---- the pyramid, seen from the front: dark against the dusk, the way up drawn inside it
    const apex = h * 0.085, base = h * 0.585, half = (base - apex) * 0.98;
    const n = TIERS.length;
    const capB = apex + (base - apex) * 0.14;
    const th = (base - capB) / n;
    const hwAt = (y: number) => ((y - apex) / (base - apex)) * half;
    const breath = 0.5 + 0.5 * Math.sin(now * 0.9);
    const wake = fade(0.2, 2.6);

    // the halo of the capstone
    {
      const hy = apex + (capB - apex) * 0.6, r = u * (230 + 22 * breath);
      const g = c.createRadialGradient(cx, hy, 0, cx, hy, r);
      g.addColorStop(0, rgba(TEAL, (0.55 + 0.12 * breath) * wake)); g.addColorStop(0.25, rgba(TEAL, 0.24 * wake)); g.addColorStop(1, rgba(TEAL, 0));
      c.fillStyle = g; c.fillRect(cx - r, hy - r, r * 2, r * 2);
    }
    const body0 = c.createLinearGradient(0, apex, 0, base);
    body0.addColorStop(0, "#1c1830"); body0.addColorStop(1, "#0c0a14");
    c.fillStyle = body0;
    c.beginPath(); c.moveTo(cx, apex); c.lineTo(cx + half, base); c.lineTo(cx - half, base); c.closePath(); c.fill();
    // one side takes a little of the dusk
    const sg = c.createLinearGradient(cx - half, 0, cx, 0);
    sg.addColorStop(0, "rgba(190,120,110,0.16)"); sg.addColorStop(1, "rgba(190,120,110,0)");
    c.fillStyle = sg; c.fill();
    c.strokeStyle = "rgba(200,190,255,0.22)"; c.lineWidth = Math.max(1, u);
    c.beginPath(); c.moveTo(cx - half, base); c.lineTo(cx, apex); c.lineTo(cx + half, base); c.stroke();
    // the floors
    for (let i = 0; i <= n; i++) {
      const y = base - i * th, hw = hwAt(y);
      c.strokeStyle = `rgba(200,190,255,${i <= 2 ? 0.13 : 0.06})`;
      c.beginPath(); c.moveTo(cx - hw, y); c.lineTo(cx + hw, y); c.stroke();
    }

    // the capstone
    {
      const hw = hwAt(capB);
      const g = c.createLinearGradient(cx - hw, 0, cx + hw, 0);
      g.addColorStop(0, "#fbe6a6"); g.addColorStop(0.5, "#ecc670"); g.addColorStop(1, "#b98a3a");
      c.globalAlpha = 0.35 + 0.65 * wake;
      c.fillStyle = g;
      c.beginPath(); c.moveTo(cx, apex); c.lineTo(cx + hw, capB); c.lineTo(cx - hw, capB); c.closePath(); c.fill();
      c.globalAlpha = 1;
      c.save();
      c.strokeStyle = rgba(TEAL, (0.75 + 0.25 * breath) * wake); c.lineWidth = Math.max(1, u * 1.6); c.lineCap = "round";
      c.shadowColor = TEAL; c.shadowBlur = u * (8 + 6 * breath);
      const ch = capB - apex;
      c.beginPath(); c.moveTo(cx, apex + ch * 0.36); c.lineTo(cx, apex + ch * 0.84); c.moveTo(cx - hw * 0.42, apex + ch * 0.84); c.lineTo(cx + hw * 0.42, apex + ch * 0.84); c.stroke();
      c.beginPath();
      for (let i = 0; i <= 12; i++) { const xx = cx + (i / 12 - 0.5) * 2 * hw * 1.05, yy = capB + u * 5 + (i % 2 ? -u * 2.4 : u * 2.4); i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); }
      c.stroke();
      c.restore();
    }

    // the stair: it climbs from side to side, one flight to a floor
    const pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const y = base - i * th - (i === 0 ? u * 2 : 0);
      pts.push([cx + (i % 2 ? 1 : -1) * hwAt(y) * 0.56, y]);
    }
    const climbed = 2;                       // the floors that are open so far
    const grow = easeOut((t - 0.5) / 2.6) * climbed;
    c.save();
    c.lineCap = "round"; c.lineJoin = "round";
    // the part still under the sand: a broken line with a slow shimmer running up it
    c.setLineDash([u * 3, u * 9]);
    for (let i = climbed; i < n; i++) {
      const k = (now * 0.35 - i * 0.16) % 1;
      const a = (0.2 + 0.4 * Math.pow(Math.max(0, Math.sin(k * Math.PI)), 6)) * fade(2.4, 1.6);
      c.strokeStyle = rgba(GOLD, a); c.lineWidth = Math.max(1, u * 1.4);
      c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[i + 1][0], pts[i + 1][1]); c.stroke();
    }
    c.setLineDash([]);
    // the part that has been climbed
    c.strokeStyle = rgba(GOLD, 0.95); c.lineWidth = Math.max(1, u * 2.2);
    c.shadowColor = GOLD; c.shadowBlur = u * 12;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    let hx = pts[0][0], hy2 = pts[0][1];
    for (let i = 0; i < climbed; i++) {
      const k = clamp01(grow - i);
      if (k <= 0) break;
      hx = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k; hy2 = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k;
      c.lineTo(hx, hy2);
    }
    c.stroke();
    c.shadowBlur = 0;
    c.restore();
    // a lamp where the climb has reached
    {
      const a = fade(0.4, 0.6), p = 0.5 + 0.5 * Math.sin(now * 2.6);
      c.save(); c.globalCompositeOperation = "lighter";
      const r = u * (30 + 6 * p);
      const g = c.createRadialGradient(hx, hy2, 0, hx, hy2, r);
      g.addColorStop(0, `rgba(255,250,225,${0.95 * a})`); g.addColorStop(0.18, `rgba(255,214,130,${0.6 * a})`); g.addColorStop(1, "rgba(255,200,110,0)");
      c.fillStyle = g; c.fillRect(hx - r, hy2 - r, r * 2, r * 2);
      // motes of dust rising inside the pyramid, towards the light at the top
      for (const m of MOTES) {
        const k = (m.y + now * m.v) % 1;
        const y = base - k * (base - capB);
        const x = cx + m.x * hwAt(y) * 0.85 + Math.sin(now * m.f + m.p) * u * 5;
        const al = Math.sin(k * Math.PI) * (0.5 + 0.5 * Math.sin(now * m.f * 2 + m.p)) * wake;
        c.fillStyle = k > 0.6 ? rgba(TEAL, 0.5 * al) : `rgba(255,220,160,${0.42 * al})`;
        c.beginPath(); c.arc(x, y, Math.max(0.6, m.r * u), 0, 6.283); c.fill();
      }
      c.restore();
    }

    // ---- the ground in front
    const dune = (y0: number, amp: number, ph: number, top: string, bot: string, rim: number) => {
      const g = c.createLinearGradient(0, y0 - amp, 0, y0 + h * 0.2);
      g.addColorStop(0, top); g.addColorStop(1, bot);
      c.fillStyle = g;
      c.beginPath(); c.moveTo(0, h);
      for (let i = 0; i <= 48; i++) { const k = i / 48; c.lineTo(k * w, y0 + amp * (0.7 * Math.sin(k * 5.1 + ph) + 0.3 * Math.sin(k * 13.3 + ph * 2))); }
      c.lineTo(w, h); c.closePath(); c.fill();
      c.strokeStyle = `rgba(255,196,146,${rim})`; c.lineWidth = Math.max(1, u);
      c.beginPath();
      for (let i = 0; i <= 48; i++) { const k = i / 48, y = y0 + amp * (0.7 * Math.sin(k * 5.1 + ph) + 0.3 * Math.sin(k * 13.3 + ph * 2)); i ? c.lineTo(k * w, y) : c.moveTo(k * w, y); }
      c.stroke();
    };
    dune(h * 0.588, h * 0.006, 1.2, "#2e2236", "#17111c", 0.22);
    dune(h * 0.62, h * 0.01, 3.9, "#1d1524", "#0b080e", 0.1);
    {
      const g = c.createLinearGradient(0, h * 0.6, 0, h);
      g.addColorStop(0, "rgba(5,4,8,0)"); g.addColorStop(0.4, "rgba(5,4,8,0.55)"); g.addColorStop(1, "rgba(5,4,8,0.85)");
      c.fillStyle = g; c.fillRect(0, h * 0.6, w, h * 0.4);
    }
    vignette(c, w, h, 0.55);

    // ---- the words
    c.textAlign = "center"; c.textBaseline = "middle";
    const a1 = fade(1.8, 1.2);
    c.globalAlpha = a1;
    c.font = `600 ${u * 38}px ${FONT_DISPLAY}`; c.fillStyle = goldFill(c, h * 0.705, u * 36);
    c.shadowColor = rgba(GOLD, 0.5); c.shadowBlur = u * 22;
    spaced(c, "THE STAIR GOES ON", cx, h * 0.705 + (1 - a1) * u * 8, u * (12 + (1 - easeOut((t - 1.8) / 2.4)) * 8));
    c.shadowBlur = 0;
    c.globalAlpha = 1;
    ornament(c, cx, h * 0.755, u * 230 * easeOut((t - 2.2) / 1.4), u, fade(2.2, 0.8));
    const a2 = fade(2.8, 1.2);
    c.globalAlpha = a2;
    body(c, u, 23, true); c.fillStyle = "#e6d8bc";
    c.fillText("Above the Antechamber the halls are still full of sand.", cx, h * 0.805 + (1 - a2) * u * 6);
    const a3 = fade(3.3, 1.2);
    c.globalAlpha = a3;
    c.fillText("The Hall of Bronze Mirrors is being dug out. Thank you for climbing this far.", cx, h * 0.805 + u * 34 + (1 - a3) * u * 6);
    c.globalAlpha = fade(4.2) * (0.45 + 0.3 * Math.sin(now * 2.4));
    c.font = `500 ${u * 11}px ${FONT_DISPLAY}`; c.fillStyle = "#c8bca0";
    spaced(c, "PRESS ANY KEY", cx, h * 0.935, u * 4.5);
    c.globalAlpha = 1;
  }
}
