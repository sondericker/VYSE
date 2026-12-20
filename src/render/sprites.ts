// Every object is drawn with code: no image files, so the art stays crisp at any size.
import { Ent, has } from "../core/sim";
import { P, wordColor } from "../core/words";
import { BEAM, BEAM_RGB, FONT_MONO, rgba } from "./theme";

type C = CanvasRenderingContext2D;
const OUT = "#24170b";
const TAU = Math.PI * 2;

function shadow(c: C, x: number, y: number, T: number, w = 0.28, a = 0.32) {
  c.fillStyle = `rgba(0,0,0,${a})`;
  c.beginPath();
  c.ellipse(x, y + T * 0.36, T * w, T * w * 0.36, 0, 0, TAU);
  c.fill();
}

function rr(c: C, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

export interface Look {
  t: number;        // seconds
  alpha: number;
  active?: boolean; // glyph: a beam of its color passes through it
  open?: number;    // door: 0 shut .. 1 open
  moving?: number;  // 0..1 how far through a step, for the little hop
}

export function drawFlame(c: C, x: number, y: number, r: number, t: number, seed = 0) {
  const f = 1 + 0.12 * Math.sin(t * 17 + seed) + 0.08 * Math.sin(t * 29.3 + seed * 2);
  const sway = Math.sin(t * 7 + seed) * r * 0.18;
  const g = c.createRadialGradient(x, y, 0, x, y - r * 0.3, r * 1.5 * f);
  g.addColorStop(0, "#fffbe0");
  g.addColorStop(0.35, "#ffd35a");
  g.addColorStop(0.75, "#ff8a2a");
  g.addColorStop(1, "rgba(255,90,20,0)");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - r * 0.62, y + r * 0.3);
  c.bezierCurveTo(x - r * 0.9, y - r * 0.5, x - r * 0.1 + sway, y - r * 1.0, x + sway, y - r * 1.9 * f);
  c.bezierCurveTo(x + r * 0.2 + sway, y - r * 1.0, x + r * 0.9, y - r * 0.5, x + r * 0.62, y + r * 0.3);
  c.quadraticCurveTo(x, y + r * 0.85, x - r * 0.62, y + r * 0.3);
  c.fill();
}

function seeker(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const you = has(e, P.YOU);
  const hop = L.moving ? Math.sin(L.moving * Math.PI) * T * 0.07 : 0;
  const breathe = Math.sin(L.t * 2.2) * T * 0.008;
  shadow(c, x, y, T, 0.27 - hop / T * 0.5);
  y -= hop;
  const side = e.dir === 2 ? -1 : 1;
  const lw = Math.max(1.5, T * 0.035);
  c.lineJoin = "round";
  c.lineWidth = lw;
  c.strokeStyle = OUT;
  // torch (behind the cloak when facing away)
  const tx = x + side * T * 0.27, ty = y - T * 0.17;
  c.beginPath();
  c.moveTo(x + side * T * 0.17, y + T * 0.16);
  c.lineTo(tx, ty);
  c.lineWidth = lw * 2.4; c.stroke();
  c.strokeStyle = "#8a5a2b"; c.lineWidth = lw * 1.2; c.stroke();
  // cloak
  const g = c.createLinearGradient(x - T * 0.25, 0, x + T * 0.25, 0);
  if (you) { g.addColorStop(0, "#ffd772"); g.addColorStop(0.55, "#f2b441"); g.addColorStop(1, "#c98524"); }
  else { g.addColorStop(0, "#b3a590"); g.addColorStop(1, "#7b6d5a"); }
  c.fillStyle = g;
  c.strokeStyle = OUT; c.lineWidth = lw;
  c.beginPath();
  c.moveTo(x, y - T * 0.16 - breathe);
  c.quadraticCurveTo(x + T * 0.1, y + T * 0.05, x + T * 0.25, y + T * 0.3);
  c.quadraticCurveTo(x, y + T * 0.4, x - T * 0.25, y + T * 0.3);
  c.quadraticCurveTo(x - T * 0.1, y + T * 0.05, x, y - T * 0.16 - breathe);
  c.fill(); c.stroke();
  // a fold in the cloak
  c.strokeStyle = rgba(OUT, 0.35); c.lineWidth = lw * 0.6;
  c.beginPath(); c.moveTo(x + side * T * 0.03, y - T * 0.02); c.quadraticCurveTo(x + side * T * 0.07, y + T * 0.15, x + side * T * 0.05, y + T * 0.32); c.stroke();
  // head
  c.strokeStyle = OUT; c.lineWidth = lw;
  c.fillStyle = you ? "#ffe6b0" : "#c9bda8";
  c.beginPath(); c.arc(x, y - T * 0.24 - breathe, T * 0.115, 0, TAU); c.fill(); c.stroke();
  // headcloth band
  c.fillStyle = you ? "#3b6fb5" : "#6d6a70";
  c.beginPath(); c.arc(x, y - T * 0.24 - breathe, T * 0.115, Math.PI * 1.08, Math.PI * 1.92); c.closePath(); c.fill(); c.stroke();
  // flame or smoke
  if (you) drawFlame(c, tx, ty - T * 0.03, T * 0.075, L.t, e.id);
  else {
    c.strokeStyle = "rgba(190,190,200,0.35)"; c.lineWidth = lw * 0.8;
    for (let k = 0; k < 2; k++) {
      const ph = (L.t * 0.5 + k * 0.5) % 1;
      c.globalAlpha = L.alpha * (1 - ph) * 0.8;
      c.beginPath();
      c.arc(tx + Math.sin(ph * 6 + k) * T * 0.03, ty - T * 0.05 - ph * T * 0.25, T * 0.02 + ph * T * 0.03, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = L.alpha;
  }
}

function ankh(c: C, x: number, y: number, T: number, L: Look, win: boolean) {
  shadow(c, x, y, T, 0.16, 0.25);
  y += Math.sin(L.t * 2) * T * 0.025 - T * 0.03;
  const path = () => {
    c.beginPath();
    c.ellipse(x, y - T * 0.17, T * 0.085, T * 0.12, 0, 0, TAU);
    c.moveTo(x, y - T * 0.05); c.lineTo(x, y + T * 0.3);
    c.moveTo(x - T * 0.15, y + T * 0.02); c.lineTo(x + T * 0.15, y + T * 0.02);
  };
  c.lineCap = "round";
  c.strokeStyle = OUT; c.lineWidth = T * 0.115; path(); c.stroke();
  const g = c.createLinearGradient(x - T * 0.15, y - T * 0.3, x + T * 0.15, y + T * 0.3);
  g.addColorStop(0, "#fff3b8"); g.addColorStop(0.5, "#f5c542"); g.addColorStop(1, "#c98a1b");
  c.strokeStyle = g; c.lineWidth = T * 0.065; path(); c.stroke();
  if (win) {
    const tw = (L.t * 0.7) % 1;
    const gx = x - T * 0.09 + tw * T * 0.18, gy = y - T * 0.26 + tw * T * 0.3;
    const a = Math.sin(tw * Math.PI);
    c.strokeStyle = `rgba(255,255,255,${0.9 * a})`; c.lineWidth = T * 0.02;
    c.beginPath(); c.moveTo(gx - T * 0.05 * a, gy); c.lineTo(gx + T * 0.05 * a, gy);
    c.moveTo(gx, gy - T * 0.05 * a); c.lineTo(gx, gy + T * 0.05 * a); c.stroke();
  }
  c.lineCap = "butt";
}

function rock(c: C, e: Ent, x: number, y: number, T: number) {
  shadow(c, x, y, T, 0.33, 0.35);
  const g = c.createRadialGradient(x - T * 0.1, y - T * 0.12, T * 0.02, x, y, T * 0.4);
  g.addColorStop(0, "#b9b4aa"); g.addColorStop(0.6, "#8d877c"); g.addColorStop(1, "#5e594f");
  c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = Math.max(1.5, T * 0.035); c.lineJoin = "round";
  c.beginPath();
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = T * (0.36 + 0.03 * Math.sin(i * 2.7 + e.id * 1.3));
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.9;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.25)"; c.lineWidth = T * 0.025;
  c.beginPath(); c.arc(x - T * 0.03, y - T * 0.02, T * 0.2, Math.PI * 1.1, Math.PI * 1.55); c.stroke();
  c.strokeStyle = "rgba(0,0,0,0.25)";
  c.beginPath(); c.moveTo(x + T * 0.05, y + T * 0.02); c.lineTo(x + T * 0.14, y + T * 0.12); c.lineTo(x + T * 0.1, y + T * 0.2); c.stroke();
}

function scarab(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  shadow(c, x, y + -T * 0.1, T, 0.2, 0.25);
  c.save();
  c.translate(x, y);
  c.rotate([Math.PI / 2, Math.PI, -Math.PI / 2, 0][e.dir]);
  const lw = Math.max(1.2, T * 0.03);
  c.strokeStyle = OUT; c.lineWidth = lw; c.lineCap = "round";
  const wig = L.moving ? Math.sin(L.moving * Math.PI * 4) * 0.25 : Math.sin(L.t * 3 + e.id) * 0.04;
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) {
    c.beginPath();
    c.moveTo(s * T * 0.12, k * T * 0.09);
    c.lineTo(s * T * 0.24, k * T * 0.12 + (k + wig * s) * T * 0.05);
    c.stroke();
  }
  const g = c.createRadialGradient(-T * 0.05, -T * 0.06, T * 0.01, 0, 0, T * 0.24);
  const you = has(e, P.YOU);
  g.addColorStop(0, you ? "#9ff5e6" : "#5fd6c2"); g.addColorStop(0.6, "#1f9c8f"); g.addColorStop(1, "#0d5a55");
  c.fillStyle = g;
  c.beginPath(); c.ellipse(0, T * 0.02, T * 0.16, T * 0.2, 0, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = "#0d4a47";
  c.beginPath(); c.ellipse(0, -T * 0.17, T * 0.09, T * 0.065, 0, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(0, -T * 0.1); c.lineTo(0, T * 0.21); c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = lw * 0.7;
  c.beginPath(); c.arc(-T * 0.02, 0, T * 0.11, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
  c.restore();
}

function statue(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  shadow(c, x, y, T, 0.3, 0.38);
  const lw = Math.max(1.5, T * 0.035);
  c.strokeStyle = OUT; c.lineWidth = lw; c.lineJoin = "round";
  const g = c.createLinearGradient(x - T * 0.25, 0, x + T * 0.25, 0);
  g.addColorStop(0, "#cdb98f"); g.addColorStop(1, "#8f7b55");
  c.fillStyle = g;
  rr(c, x - T * 0.24, y + T * 0.2, T * 0.48, T * 0.16, T * 0.03); c.fill(); c.stroke();
  // body and headdress
  c.beginPath();
  c.moveTo(x - T * 0.17, y + T * 0.2);
  c.lineTo(x - T * 0.19, y - T * 0.05);
  c.lineTo(x - T * 0.13, y - T * 0.33);
  c.quadraticCurveTo(x, y - T * 0.42, x + T * 0.13, y - T * 0.33);
  c.lineTo(x + T * 0.19, y - T * 0.05);
  c.lineTo(x + T * 0.17, y + T * 0.2);
  c.closePath(); c.fill(); c.stroke();
  // face
  c.fillStyle = "#b29a6c";
  c.beginPath(); c.ellipse(x, y - T * 0.17, T * 0.085, T * 0.11, 0, 0, TAU); c.fill(); c.stroke();
  // stripes of the headdress
  c.strokeStyle = rgba(OUT, 0.35); c.lineWidth = lw * 0.6;
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    c.beginPath(); c.moveTo(x + s * T * 0.11, y - T * (0.27 - k * 0.07)); c.lineTo(x + s * T * 0.18, y - T * (0.24 - k * 0.08)); c.stroke();
  }
  const live = has(e, P.LIVE), evil = has(e, P.EVIL), you = has(e, P.YOU);
  if (live || evil || you) {
    const col = evil ? "#ff3b30" : you ? "#ffd35a" : "#5ff5e0";
    const a = 0.7 + 0.3 * Math.sin(L.t * 6);
    c.fillStyle = col; c.shadowColor = col; c.shadowBlur = T * 0.15 * a;
    for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * T * 0.035, y - T * 0.19, T * 0.018, 0, TAU); c.fill(); }
    c.shadowBlur = 0;
  }
  // which way it faces
  c.fillStyle = rgba(OUT, 0.55);
  const a = [0, Math.PI / 2, Math.PI, -Math.PI / 2][e.dir];
  c.save(); c.translate(x, y + T * 0.28); c.rotate(a);
  c.beginPath(); c.moveTo(T * 0.07, 0); c.lineTo(-T * 0.03, -T * 0.045); c.lineTo(-T * 0.03, T * 0.045); c.closePath(); c.fill();
  c.restore();
}

function door(c: C, x: number, y: number, T: number, L: Look) {
  const open = L.open ?? 0;
  const lw = Math.max(1.5, T * 0.035);
  // the frame is always there
  c.strokeStyle = rgba(OUT, 0.8); c.lineWidth = lw;
  c.fillStyle = "rgba(0,0,0,0.28)";
  rr(c, x - T * 0.42, y - T * 0.42, T * 0.84, T * 0.84, T * 0.04); c.fill();
  const leaf = (1 - open) * T * 0.4;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? x - T * 0.4 : x + T * 0.4 - leaf;
    if (leaf > 1) {
      const g = c.createLinearGradient(x0, 0, x0 + leaf, 0);
      g.addColorStop(0, "#8a5a2e"); g.addColorStop(0.5, "#a46d38"); g.addColorStop(1, "#7a4d26");
      c.fillStyle = g;
      c.beginPath(); c.rect(x0, y - T * 0.4, leaf, T * 0.8); c.fill(); c.stroke();
      c.strokeStyle = rgba(OUT, 0.3);
      c.beginPath(); c.moveTo(x0 + leaf * 0.5, y - T * 0.4); c.lineTo(x0 + leaf * 0.5, y + T * 0.4); c.stroke();
      c.strokeStyle = rgba(OUT, 0.8);
      c.fillStyle = "#d9a441";
      for (const yy of [-0.24, 0.24]) { c.beginPath(); c.rect(x0, y + T * yy - T * 0.03, leaf, T * 0.06); c.fill(); c.stroke(); }
    }
    // door posts
    c.fillStyle = "#6b4a28";
    c.beginPath(); c.rect(s < 0 ? x - T * 0.46 : x + T * 0.4, y - T * 0.44, T * 0.06, T * 0.88); c.fill(); c.stroke();
  }
  if (open < 0.5) {
    c.fillStyle = "#f0c860";
    c.beginPath(); c.arc(x, y, T * 0.035, 0, TAU); c.fill(); c.stroke();
  }
}

export function fitWord(c: C, word: string, maxW: number, maxPx: number, weight = 800) {
  let px = maxPx;
  c.font = `${weight} ${px}px ${FONT_MONO}`;
  const w = c.measureText(word).width;
  if (w > maxW) { px = Math.max(5, (px * maxW) / w); c.font = `${weight} ${px}px ${FONT_MONO}`; }
  return px;
}

function glyph(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const col = wordColor(e.word!) ?? "red";
  const hue = BEAM[col];
  shadow(c, x, y + T * 0.02, T, 0.36, 0.3);
  const s = T * 0.8;
  const g = c.createLinearGradient(0, y - s / 2, 0, y + s / 2);
  g.addColorStop(0, "#fbf1d6"); g.addColorStop(1, "#e4d2a8");
  c.fillStyle = g;
  rr(c, x - s / 2, y - s / 2, s, s, T * 0.07); c.fill();
  c.lineWidth = Math.max(2, T * 0.05);
  c.strokeStyle = hue;
  if (L.active) { c.shadowColor = hue; c.shadowBlur = T * 0.25; }
  c.stroke();
  c.shadowBlur = 0;
  c.lineWidth = Math.max(1, T * 0.012); c.strokeStyle = rgba(OUT, 0.55);
  rr(c, x - s / 2 - T * 0.025, y - s / 2 - T * 0.025, s + T * 0.05, s + T * 0.05, T * 0.085); c.stroke();
  // the word is cut through the stone: dark inside, lit when a beam of its color passes
  c.textAlign = "center"; c.textBaseline = "middle";
  const px = fitWord(c, e.word!, s * 0.86, T * 0.3);
  if (L.active) {
    // lit from behind: the tablet warms and the cut letters burn
    c.fillStyle = rgba(BEAM_RGB[col], 0.16);
    rr(c, x - s / 2, y - s / 2, s, s, T * 0.07); c.fill();
    c.shadowColor = hue; c.shadowBlur = T * 0.16;
    c.fillStyle = rgba(BEAM_RGB[col].map((v) => v * 0.8) as any, 1);
    c.fillText(e.word!, x, y + px * 0.06);
    c.shadowBlur = 0;
  } else {
    c.fillStyle = rgba(BEAM_RGB[col].map((v) => v * 0.55) as any, 0.9);
    c.fillText(e.word!, x, y + px * 0.06);
  }
}

function lamp(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const hue = BEAM[e.color!];
  const lw = Math.max(1.5, T * 0.035);
  // the alcove
  c.fillStyle = "rgba(0,0,0,0.45)";
  c.beginPath(); c.arc(x, y, T * 0.42, 0, TAU); c.fill();
  const g = c.createRadialGradient(x, y, T * 0.1, x, y, T * 0.36);
  g.addColorStop(0, "#d8b56a"); g.addColorStop(1, "#6f5226");
  c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = lw;
  c.beginPath(); c.arc(x, y, T * 0.34, 0, TAU); c.fill(); c.stroke();
  const pulse = 0.85 + 0.15 * Math.sin(L.t * 3 + e.id);
  const o = c.createRadialGradient(x, y, 0, x, y, T * 0.24);
  o.addColorStop(0, "#ffffff"); o.addColorStop(0.35, hue); o.addColorStop(1, rgba(BEAM_RGB[e.color!], 0.85));
  c.fillStyle = o; c.shadowColor = hue; c.shadowBlur = T * 0.35 * pulse;
  c.beginPath(); c.arc(x, y, T * 0.2, 0, TAU); c.fill();
  c.shadowBlur = 0; c.stroke();
  // the way it faces
  c.save(); c.translate(x, y); c.rotate([0, Math.PI / 2, Math.PI, -Math.PI / 2][e.dir]);
  c.fillStyle = "#fff8e6"; c.strokeStyle = OUT; c.lineWidth = lw * 0.7;
  c.beginPath(); c.moveTo(T * 0.46, 0); c.lineTo(T * 0.3, -T * 0.1); c.lineTo(T * 0.3, T * 0.1); c.closePath(); c.fill(); c.stroke();
  c.restore();
}

function mirror(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  const s = e.shape === "/" ? -1 : 1;
  const a = T * 0.36;
  c.lineCap = "round";
  c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = T * 0.16;
  c.beginPath(); c.moveTo(x - a, y - a * s + T * 0.05); c.lineTo(x + a, y + a * s + T * 0.05); c.stroke();
  c.strokeStyle = OUT; c.lineWidth = T * 0.15;
  c.beginPath(); c.moveTo(x - a, y - a * s); c.lineTo(x + a, y + a * s); c.stroke();
  const g = c.createLinearGradient(x - a, y - a * s, x + a, y + a * s);
  const sh = (L.t * 0.25 + e.id * 0.37) % 1;
  g.addColorStop(0, "#c98f4a"); g.addColorStop(Math.max(0, sh - 0.12), "#e7b871");
  g.addColorStop(sh, "#fff6dc"); g.addColorStop(Math.min(1, sh + 0.12), "#e7b871"); g.addColorStop(1, "#b97b3a");
  c.strokeStyle = g; c.lineWidth = T * 0.095;
  c.beginPath(); c.moveTo(x - a, y - a * s); c.lineTo(x + a, y + a * s); c.stroke();
  c.lineCap = "butt";
}

function glass(c: C, x: number, y: number, T: number) {
  const s = T * 0.86;
  c.fillStyle = "rgba(170,225,240,0.22)"; c.strokeStyle = "rgba(210,245,255,0.75)"; c.lineWidth = Math.max(1.5, T * 0.03);
  rr(c, x - s / 2, y - s / 2, s, s, T * 0.05); c.fill(); c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.45)"; c.lineWidth = T * 0.03; c.lineCap = "round";
  c.beginPath(); c.moveTo(x - T * 0.25, y - T * 0.05); c.lineTo(x - T * 0.05, y - T * 0.25);
  c.moveTo(x - T * 0.25, y + T * 0.12); c.lineTo(x + T * 0.12, y - T * 0.25); c.stroke();
  c.lineCap = "butt";
}

function star(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  shadow(c, x, y, T, 0.15, 0.2);
  const pulse = 0.8 + 0.2 * Math.sin(L.t * 4 + e.id);
  c.shadowColor = "#fff3a0"; c.shadowBlur = T * 0.3 * pulse;
  c.fillStyle = "#fff6c4"; c.strokeStyle = OUT; c.lineWidth = Math.max(1.2, T * 0.03); c.lineJoin = "round";
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = T * (i % 2 ? 0.1 : 0.24);
    const a = (i / 8) * TAU - Math.PI / 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fill(); c.shadowBlur = 0; c.stroke();
}

function rats(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  shadow(c, x, y - T * 0.12, T, 0.2, 0.25);
  c.save(); c.translate(x, y); if (e.dir === 2) c.scale(-1, 1);
  c.strokeStyle = OUT; c.lineWidth = Math.max(1.2, T * 0.03); c.lineCap = "round";
  c.beginPath(); c.moveTo(-T * 0.16, T * 0.08);
  c.quadraticCurveTo(-T * 0.34, T * 0.12 + Math.sin(L.t * 5 + e.id) * T * 0.04, -T * 0.3, -T * 0.08); c.stroke();
  c.fillStyle = "#8b8177";
  c.beginPath(); c.ellipse(0, T * 0.05, T * 0.18, T * 0.12, 0, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(T * 0.17, T * 0.01, T * 0.09, T * 0.07, 0.3, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = "#c9a79a";
  c.beginPath(); c.arc(T * 0.13, -T * 0.07, T * 0.045, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = OUT; c.beginPath(); c.arc(T * 0.2, 0, T * 0.014, 0, TAU); c.fill();
  c.restore();
}

function sand(c: C, e: Ent, x: number, y: number, T: number) {
  c.fillStyle = "#e9d28f"; c.strokeStyle = rgba(OUT, 0.5); c.lineWidth = Math.max(1, T * 0.02);
  c.beginPath();
  c.moveTo(x - T * 0.32, y + T * 0.22);
  c.quadraticCurveTo(x - T * 0.1, y - T * 0.2, x + T * 0.02, y - T * 0.1);
  c.quadraticCurveTo(x + T * 0.2, y - T * 0.02, x + T * 0.33, y + T * 0.22);
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle = "rgba(120,90,40,0.5)";
  for (let k = 0; k < 7; k++) {
    c.beginPath();
    c.arc(x + Math.sin(k * 2.1 + e.id) * T * 0.2, y + T * 0.1 + Math.cos(k * 3.3) * T * 0.07, T * 0.012, 0, TAU);
    c.fill();
  }
}

export function drawWater(c: C, x: number, y: number, T: number, t: number, seed: number) {
  const g = c.createLinearGradient(0, y - T / 2, 0, y + T / 2);
  g.addColorStop(0, "#3f8fb8"); g.addColorStop(1, "#2f6f9a");
  c.fillStyle = g;
  c.fillRect(x - T / 2, y - T / 2, T + 0.5, T + 0.5);
  c.strokeStyle = "rgba(210,240,255,0.5)"; c.lineWidth = Math.max(1, T * 0.022); c.lineCap = "round";
  for (let r = 0; r < 3; r++) {
    const yy = y - T * 0.3 + r * T * 0.3 + Math.sin(t * 1.3 + r + seed) * T * 0.02;
    const ph = t * 1.1 + r * 1.7 + seed * 0.7;
    for (let k = -1; k <= 1; k += 2) {
      const xx = x + k * T * 0.22 + Math.sin(ph) * T * 0.05;
      c.beginPath();
      c.moveTo(xx - T * 0.13, yy);
      c.quadraticCurveTo(xx - T * 0.065, yy - T * 0.045, xx, yy);
      c.quadraticCurveTo(xx + T * 0.065, yy + T * 0.045, xx + T * 0.13, yy);
      c.stroke();
    }
  }
  c.lineCap = "butt";
}

/** Draw one object centred on (x, y) in a tile of size T. Water is drawn with the floor. */
export function drawEnt(c: C, e: Ent, x: number, y: number, T: number, L: Look) {
  c.globalAlpha = L.alpha;
  switch (e.kind) {
    case "seeker": seeker(c, e, x, y, T, L); break;
    case "ankh": ankh(c, x, y, T, L, has(e, P.WIN)); break;
    case "rock": rock(c, e, x, y, T); break;
    case "scarab": scarab(c, e, x, y, T, L); break;
    case "statue": statue(c, e, x, y, T, L); break;
    case "door": door(c, x, y, T, L); break;
    case "glyph": glyph(c, e, x, y, T, L); break;
    case "lamp": lamp(c, e, x, y, T, L); break;
    case "mirror": mirror(c, e, x, y, T, L); break;
    case "glass": glass(c, x, y, T); break;
    case "star": star(c, e, x, y, T, L); break;
    case "rats": rats(c, e, x, y, T, L); break;
    case "sand": sand(c, e, x, y, T); break;
  }
  c.globalAlpha = 1;
}
