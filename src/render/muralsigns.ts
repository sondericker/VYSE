// The scribes' signs on the map's walls, and the builders' (mural.ts).
import { TEAL, rgba } from "./theme";
import { C, G, TAU } from "./muralkit";

// ------------------------------------------------------------------------------------------------ signs
/** Hieroglyphs: tall ones go two to a block, flat ones one over another, as the scribes grouped them. */
export type Shape = "tall" | "flat" | "sq";
export const SIGNS: [Shape, (c: C) => void][] = [
  ["tall", (c) => { c.beginPath(); c.moveTo(0, 0.5); c.quadraticCurveTo(-0.22, 0, 0.02, -0.5); c.quadraticCurveTo(0.2, 0, 0, 0.5); c.fill(); }],                    // reed
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.5, 0); for (let i = 0; i <= 8; i++) c.lineTo(-0.5 + i / 8, i % 2 ? -0.12 : 0.06); c.lineWidth = 0.12; c.stroke(); }], // water
  ["flat", (c) => { c.beginPath(); c.ellipse(0, 0, 0.42, 0.16, 0, 0, TAU); c.fill(); }],                                                                         // mouth
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.4, 0.15); c.quadraticCurveTo(0, -0.38, 0.4, 0.15); c.closePath(); c.fill(); }],                                  // bread
  ["sq", (c) => { c.beginPath(); c.moveTo(-0.32, 0.45); c.lineTo(-0.1, 0.1); c.quadraticCurveTo(-0.3, -0.1, -0.05, -0.38); c.quadraticCurveTo(0.12, -0.48, 0.2, -0.32); c.lineTo(0.36, -0.28); c.lineTo(0.18, -0.2); c.quadraticCurveTo(0.3, 0.15, 0.1, 0.25); c.lineTo(0.15, 0.45); c.closePath(); c.fill(); }], // bird
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.48, 0.12); c.quadraticCurveTo(-0.1, -0.06, 0.3, 0.06); c.lineTo(0.42, -0.08); c.lineTo(0.48, 0.12); c.closePath(); c.fill(); c.fillRect(0.28, -0.2, 0.05, 0.14); }], // viper
  ["tall", (c) => { c.beginPath(); c.moveTo(-0.15, 0.5); c.quadraticCurveTo(0.25, 0.3, -0.05, 0.05); c.quadraticCurveTo(-0.25, -0.2, 0.05, -0.45); c.lineTo(0.15, -0.38); c.quadraticCurveTo(-0.1, -0.2, 0.08, 0.05); c.quadraticCurveTo(0.35, 0.35, -0.05, 0.5); c.fill(); }], // cobra
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.45, 0.1); c.lineTo(0.3, 0.1); c.quadraticCurveTo(0.5, 0.05, 0.4, -0.08); c.lineTo(-0.45, -0.08); c.fill(); }],          // hand
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.38, -0.1); c.quadraticCurveTo(0, 0.4, 0.38, -0.1); c.closePath(); c.fill(); c.fillRect(0.3, -0.18, 0.12, 0.08); }],  // basket
  ["tall", (c) => { c.lineWidth = 0.13; c.beginPath(); c.ellipse(0, -0.28, 0.13, 0.18, 0, 0, TAU); c.moveTo(-0.25, -0.05); c.lineTo(0.25, -0.05); c.moveTo(0, -0.1); c.lineTo(0, 0.5); c.stroke(); }], // ankh
  ["tall", (c) => { c.fillRect(-0.09, -0.5, 0.18, 1); for (let i = 0; i < 4; i++) c.fillRect(-0.24, -0.45 + i * 0.1, 0.48, 0.06); }],                            // djed
  ["sq", (c) => { c.beginPath(); c.moveTo(-0.42, 0); c.quadraticCurveTo(0, -0.3, 0.42, 0); c.quadraticCurveTo(0, 0.2, -0.42, 0); c.fill(); c.fillRect(-0.05, 0.08, 0.07, 0.32); c.beginPath(); c.moveTo(0.08, 0.1); c.quadraticCurveTo(0.2, 0.42, 0.38, 0.3); c.lineWidth = 0.07; c.stroke(); }], // eye
  ["sq", (c) => { c.lineWidth = 0.1; c.beginPath(); c.arc(0, 0, 0.34, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, 0.08, 0, TAU); c.fill(); }],                  // sun
  ["sq", (c) => { c.beginPath(); c.arc(0.02, -0.33, 0.12, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-0.08, -0.2); c.lineTo(0.12, -0.2); c.lineTo(0.12, 0.15); c.lineTo(0.38, 0.2); c.lineTo(0.38, 0.45); c.lineTo(-0.22, 0.45); c.closePath(); c.fill(); }], // seated man
  ["tall", (c) => { c.fillRect(-0.12, -0.45, 0.24, 0.9); c.clearRect(-0.04, -0.3, 0.08, 0.6); }],                                                                // cloth
  ["flat", (c) => { c.lineWidth = 0.1; c.strokeRect(-0.38, -0.16, 0.76, 0.3); }],                                                                                 // house
  ["sq", (c) => { c.lineWidth = 0.1; c.beginPath(); c.moveTo(0, 0.45); c.lineTo(0, -0.1); c.bezierCurveTo(-0.4, -0.5, 0.4, -0.5, 0, -0.1); c.stroke(); }],       // rope
  ["flat", (c) => { c.beginPath(); c.moveTo(-0.45, 0.12); c.lineTo(-0.3, -0.1); c.lineTo(0.2, -0.12); c.lineTo(0.3, -0.25); c.lineTo(0.45, -0.1); c.lineTo(0.35, 0.12); c.closePath(); c.fill(); }], // lion couchant
];
/** Signs of the builders: they read like the scribes' but they are nodes and traces. */
export const ALIEN_SIGNS: [Shape, (c: C) => void][] = [
  ["sq", (c) => { c.lineWidth = 0.1; c.strokeRect(-0.25, -0.25, 0.5, 0.5); c.fillRect(-0.08, -0.08, 0.16, 0.16); c.beginPath(); c.moveTo(-0.25, 0); c.lineTo(-0.5, 0); c.moveTo(0.25, 0); c.lineTo(0.5, 0); c.stroke(); }],
  ["tall", (c) => { c.lineWidth = 0.1; c.beginPath(); c.moveTo(0, -0.5); c.lineTo(0, -0.1); c.lineTo(0.18, 0.08); c.lineTo(0.18, 0.5); c.stroke(); c.beginPath(); c.arc(0, -0.1, 0.1, 0, TAU); c.fill(); }],
  ["flat", (c) => { for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-0.3 + i * 0.3, 0, 0.1, 0, TAU); c.fill(); } c.lineWidth = 0.06; c.beginPath(); c.moveTo(-0.45, 0); c.lineTo(0.45, 0); c.stroke(); }],
  ["sq", (c) => { c.lineWidth = 0.09; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.lineTo(Math.cos(a) * 0.32, Math.sin(a) * 0.32); } c.closePath(); c.stroke(); c.beginPath(); c.arc(0, 0, 0.08, 0, TAU); c.fill(); }],
  ["tall", (c) => { c.lineWidth = 0.1; c.beginPath(); c.moveTo(-0.15, -0.5); c.lineTo(-0.15, 0.5); c.moveTo(0.15, -0.5); c.lineTo(0.15, -0.1); c.lineTo(-0.15, 0.15); c.stroke(); }],
  ["sq", (c) => { c.lineWidth = 0.09; c.beginPath(); c.ellipse(0, 0, 0.38, 0.16, 0, 0, TAU); c.stroke(); for (const k of [-0.18, 0, 0.18]) { c.beginPath(); c.arc(k, 0, 0.055, 0, TAU); c.fill(); } }],
];

/** One sign in a box `s` wide, centred at (x, y); `strange` 0..1 is the chance it is the builders' sign. */
export function sign(g: G, x: number, y: number, s: number, k: number, col: string, alien: boolean) {
  const c = g.c, [, f] = alien ? ALIEN_SIGNS[k % ALIEN_SIGNS.length] : SIGNS[k % SIGNS.length];
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.strokeStyle = col; c.lineCap = "round"; c.lineJoin = "round"; f(c); c.restore();
  if (alien && g.gl) { g.gl.save(); g.gl.setTransform(g.c.getTransform()); g.gl.translate(x, y); g.gl.scale(s, s); g.gl.fillStyle = rgba(TEAL, 0.75); g.gl.strokeStyle = rgba(TEAL, 0.75); g.gl.lineCap = "round"; f(g.gl); g.gl.restore(); }
}
