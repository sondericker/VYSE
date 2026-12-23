// The journal murals: the light is read. Painters register into PANELS (src/render/journal-kit.ts).
import { BEAM, TEAL, hashText, mixHex, rgba, rng } from "./theme";
import { MURAL, MuralG, MuralWho, muralTools } from "./mural";
import { REGISTERS, SLOT_BY_ID, isFilled, type Chapter } from "../ui/journal-order";
import { drawSign } from "./pieces";
import type { Sign } from "../core/words";
import { BIG, COURSES, D, EARTH, GILT, LINE, MUSTR, NOUNS, P, PAINT, PANELS, RUNG_COL, SAND, TAU, VC, WALL, WALLS, apartSpread, at, back, beam, big, blockRun, braid, brazier, bump, capstoneGround, cartoucheAt, carving, casing, coal, croc, crystal, disc, djed, door, echoRings, egyptian, emptyCourse, flame, floe, fo, foot, frame, frieze, frost, gained, ghost, grammarCourse, graniteCourse, graniteWall, grille, head, heat, ice, icon, isNoun, legs, line, lost, mirror, moved, numeral, paint, paintB, papyrusColumn, placeholder, plaster, plasterWall, processionCourse, pulseX, recut, rock, rod, roseGranite, rungOf, sand, scar, scene, sentence, sleeper, speaker, stair, star, starWall, statue, steam, stone, sun, tablet, thenArrow, tier, torch, turnStela, vyse, walker, water, wedjat, wood } from "./journal-kit";
import type { Box, CourseInfo, K, Noun, Painter, SceneOpt, VOpt, VPose, WallInfo } from "./journal-kit";
type C = CanvasRenderingContext2D;
import * as KIT from "./journal-kit";

// ------------------------------------------------------------------------------------------------ fitting
// Each panel is drawn in a small design of its own (vw x vh, its ground at vh - 4), and that design is fitted into
// the panel's art band: below the band kept for VYSE's notes (the top noteBand(id) of the panel), and in from the
// sides where a jigsaw tab nibbles. So the art grows with the panel's importance, and never runs under the notes.
function stage(k: K, vw: number, vh: number, f: (v: K) => void, side = 0.08) {
  const top = k.H * KIT.noteBand(k.id), bot = k.gy, ax = k.W * side;
  const z = Math.min((k.W - ax * 2) / vw, (bot - top) / (vh - 4));
  const ox = (k.W - vw * z) / 2, oy = bot - (vh - 4) * z;
  const c = k.c; c.save(); c.translate(ox, oy); c.scale(z, z);
  const v: K = { ...k, W: vw, H: vh, gy: vh - 4, x0: -ox / z, x1: (k.W - ox) / z, y0: -oy / z, anchor: (n, x, y) => k.anchor(n, ox + x * z, oy + y * z) };
  f(v);
  c.restore();
}
/** A panel drawn in its own vw x vh design, fitted under the notes band. */
const panel = (id: string, vw: number, vh: number, f: (k: K) => void) => paint(id, (k) => stage(k, vw, vh, f, KIT.isJotting(id) ? 4 / k.W : 0.08));

// ------------------------------------------------------------------------------------------------ the light is read
// Inside the light's station: what the light does, in order, top to bottom. Every piece is one idea, cause on the
// left and what follows on the right, the room's own objects drawn large (larger the more the rule matters), and
// the top of each piece left as calm plaster for VYSE's notes. Pieces flow into one another: nothing is framed,
// everything stands on the register's ground. The small jottings at the foot of the page are one vignette each.
//
// Plain light, from torches and coloured lamps, is painted as a soft pale band; a sentence beam is the crisp
// outlined band of its verb's colour; darkness is a band of night with stars in it.

/** Plain light: a soft band with a pale heart and no hard outline, so it never reads as a sentence. */
function lamp(c: C, pts: number[][], col = "#fff1c8", w = 4.2) {
  line(c, pts, rgba(mixHex(col, LINE, 0.35), 0.35), w + 1.6);
  line(c, pts, rgba(col, 0.85), w);
  line(c, pts, rgba("#ffffff", 0.9), w * 0.32);
}
/** Where speaker() sets its crystal, so an eye can be painted on it. */
function crystalAt(x: number, y: number, tx: number, ty: number, s: number) {
  const L = s * 1.45, a = Math.atan2(ty - y, tx - x), ca = Math.cos(a), sa = Math.sin(a);
  const edge = (s / 2) / Math.max(Math.abs(ca), Math.abs(sa)) + 1.2;
  return { x: x + ca * (edge + L / 2), y: y + sa * (edge + L / 2), a, L };
}
/** A crystal's eye, painted along its length: shut (asleep) or open with little strokes of waking. */
function eyeOn(c: C, x: number, y: number, L: number, a: number, open: boolean) {
  c.save(); c.translate(x, y); c.rotate(a);
  const ex = -L * 0.06, ew = L * 0.15;
  if (open) {
    fo(c, `M${ex - ew} 0Q${ex} ${-L * 0.12} ${ex + ew} 0Q${ex} ${L * 0.1} ${ex - ew} 0Z`, "#fbf4e2", 0.5);
    disc(c, ex, 0, L * 0.045, "#1d1712", 0);
  } else { c.strokeStyle = LINE; c.lineWidth = 0.7; c.beginPath(); c.moveTo(ex - ew, 0); c.quadraticCurveTo(ex, L * 0.08, ex + ew, 0); c.stroke(); }
  c.restore();
  if (open) for (const q of [-0.5, 0, 0.5]) {
    const u = a - Math.PI / 2 + q, r0 = L * 0.26, r1 = L * 0.4;
    line(c, [[x + Math.cos(u) * r0, y + Math.sin(u) * r0], [x + Math.cos(u) * r1, y + Math.sin(u) * r1]], P.red, 0.8);
  }
}
/** A pedestal of dressed stone, its top at gy - h. */
function plinth(c: C, x: number, gy: number, w: number, h: number) {
  stone(c, x, gy, w, h, SAND.face);
  c.fillStyle = rgba(SAND.deep, 0.3); c.fillRect(x + w / 2 - w * 0.16, gy - h + 0.6, w * 0.16 - 0.3, h - 0.6);
}
/** Glass on its stand, seen side on, as the rooms have it: a prism is a wedge pointing the way the light goes;
 *  a splitter a notched wedge that points back at the light it takes. Centre (x, y), s across. */
function glass(c: C, kind: "prism" | "splitter", x: number, y: number, s: number, gy: number) {
  plinth(c, x, gy, s * 0.5, gy - y - s * 0.32);
  c.save(); c.translate(x, y); c.scale(s, s);
  const d = kind === "prism" ? "M-.3 -.4L.42 0L-.3 .4Z" : "M.36 -.4L-.42 0L.36 .4L.16 0Z";
  fo(c, d, rgba("#d4eef3", 0.95), 0.75 / s);
  c.save(); c.clip(D(d)); c.fillStyle = rgba("#ffffff", 0.75); c.fill(D(kind === "prism" ? "M-.3 -.4L.42 0L-.3 -.1Z" : "M.36 -.4L-.42 0L.2 -.12Z")); c.restore();
  c.strokeStyle = rgba("#4f8fae", 0.7); c.lineWidth = 0.5 / s; c.stroke(D(d));
  c.restore();
}
/** A coloured lamp: a torch whose flame burns in the colour of its glass, and so shines that colour. */
function colourLamp(c: C, x: number, gy: number, h: number, col: string) {
  torch(c, x, gy, h);
  const fx = x, fy = gy - h * 0.9, r = h * 0.24;
  fo(c, `M${fx} ${fy + r * 0.35}Q${fx - r * 0.5} ${fy + r * 0.2} ${fx - r * 0.3} ${fy - r * 0.3}Q${fx - r * 0.15} ${fy - r * 0.55} ${fx + r * 0.05} ${fy - r}Q${fx + r * 0.15} ${fy - r * 0.5} ${fx + r * 0.35} ${fy - r * 0.35}Q${fx + r * 0.5} ${fy + r * 0.2} ${fx} ${fy + r * 0.35}Z`, col, 0.6);
  fo(c, `M${fx} ${fy + r * 0.2}Q${fx - r * 0.2} ${fy} ${fx - r * 0.05} ${fy - r * 0.35}Q${fx + r * 0.15} ${fy - r * 0.1} ${fx} ${fy + r * 0.2}Z`, mixHex(col, "#ffffff", 0.6), 0);
}
/** The gold capstone. */
function capstone(c: C, ax: number, gy: number, hw: number, ah: number) {
  fo(c, `M${ax - hw} ${gy}L${ax} ${gy - ah}L${ax + hw} ${gy}Z`, GILT.face, 0.7);
  fo(c, `M${ax} ${gy - ah}L${ax + hw} ${gy}L${ax + hw * 0.33} ${gy}Z`, GILT.shade, 0);
  c.beginPath(); c.moveTo(ax - hw, gy); c.lineTo(ax, gy - ah); c.lineTo(ax + hw, gy); c.strokeStyle = LINE; c.lineWidth = 0.7; c.stroke();
}

panel("light.night", 264, 67, (k) => {
  // darkness is cast first: a band of night falls from the night crystal, and the red sentence that runs into it
  // ends there, so the rock beyond is never named; the torch's plain light runs straight through the same band
  const c = k.c, gy = k.gy, nx = 146, nw = 24;
  c.save(); c.fillStyle = rgba("#1d1828", 0.9); c.fillRect(nx - nw / 2, 26, nw, gy - 26); c.restore();
  line(c, [[nx - nw / 2, 26], [nx - nw / 2, gy]], LINE, 0.7); line(c, [[nx + nw / 2, 26], [nx + nw / 2, gy]], LINE, 0.7);
  for (const [x, y, r] of [[nx - 5, 34, 1.7], [nx + 6, 43, 1.3], [nx - 3, 51, 1.5], [nx + 5, 58, 1.1]]) star(c, x, y, r, P.yellow);
  crystal(c, nx, 16, 20, Math.PI / 2, "#3b3352");
  const s = 14, ty = gy - 9;
  speaker(c, 34, gy - s / 2, BEAM.red, "PUSH", nx - nw / 2, ty, { s });
  bump(c, nx - nw / 2 - 1, ty, 4.5);
  rock(c, 214, gy, 28);
  torch(c, 236, gy, 32);
  lamp(c, [[234, gy - 29], [40, gy - 29]]);
  k.anchor("cutBeam", nx - nw / 2 - 8, ty); k.anchor("lampBeam", 196, gy - 29);
});

panel("light.wake", 127, 80, (k) => {
  // plain light carries no sentence: it wakes a sleeping crystal, and the crystal then speaks its own sentence
  const c = k.c, gy = k.gy, s = 12, tx = 33, py = gy - 11;
  plinth(c, tx, gy, 15, 11);
  const ty = py - s / 2, aim: [number, number] = [96, gy - 11];
  const q = crystalAt(tx, ty, aim[0], aim[1], s);
  torch(c, 14, gy, 48);
  lamp(c, [[14, gy - 43], [q.x - 1, q.y - 2]]);
  speaker(c, tx, ty, BEAM.red, "PUSH", aim[0], aim[1], { s });
  eyeOn(c, q.x, q.y, q.L, q.a, true);
  rock(c, 104, gy, 24);
  gained(c, 104, gy - 31, 6.4, "PUSH", BEAM.red);
  k.anchor("wokenCrystal", q.x, q.y);
});

panel("light.clear", 127, 80, (k) => {
  // a clear crystal speaks in the colour of the light that reaches it: a red lamp and a blue lamp make it speak magenta
  const c = k.c, gy = k.gy, cx = 82, cy = gy - 30;
  colourLamp(c, 14, gy, 62, BEAM.red);
  colourLamp(c, 36, gy, 26, BEAM.blue);
  lamp(c, [[14, gy - 56], [cx - 11, cy - 2]], BEAM.red, 3.6);
  lamp(c, [[36, gy - 24], [cx - 11, cy + 2]], BEAM.blue, 3.6);
  beam(c, [[cx + 12, cy], [118, cy]], BEAM.magenta, 2.8);
  plinth(c, cx, gy, 14, gy - cy - 5);
  crystal(c, cx, cy, 24, 0, mixHex(BEAM.clear, BEAM.magenta, 0.35));
  eyeOn(c, cx, cy, 24, 0, true);
  k.anchor("clearCrystal", cx, cy);
});

panel("light.fire", 264, 67, (k) => {
  // then the Eye opens and casts its killing light, straight on to the first tall thing
  const c = k.c, gy = k.gy, y = gy - 30;
  plinth(c, 42, gy, 34, 46);
  fo(c, `M28 ${gy - 44}H56V${gy - 16}H28Z`, mixHex(SAND.face, SAND.lit, 0.4), 0.6);
  wedjat(c, 42, y - 2, 24, 1);
  beam(c, [[58, y], [196, y]], BEAM.fire, 5.2);
  bump(c, 197, y, 5);
  stone(c, 214, gy, 30, 46, SAND.shade); stone(c, 214, gy - 46, 30, 8, SAND.face);
  k.anchor("eye", 42, y - 2);
});

// ---- jottings: one small vignette each
panel("light.glow", 60, 46, (k) => {
  // a burning brazier wakes the crystal right beside it, with no beam
  const c = k.c, gy = k.gy, bx = 24;
  c.save(); c.fillStyle = rgba("#ffe9a8", 0.4); c.beginPath(); c.arc(bx, gy - 14, 18, 0, TAU); c.fill(); c.restore();
  for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(bx, gy - 14, 12 + i * 6, 0, TAU); c.strokeStyle = rgba(P.ochre, 0.8 - i * 0.25); c.lineWidth = 0.9; c.stroke(); }
  brazier(c, bx, gy, 24, true);
  sleeper(c, 47, gy - 8, 16, BEAM.green, true);
  k.anchor("brazier", bx, gy - 14);
});
panel("light.mix", 60, 46, (k) => {
  // lamp light in; red, green and blue out
  const c = k.c, gy = k.gy, gx = 30, y = gy - 22;
  torch(c, 9, gy, 30);
  lamp(c, [[9, gy - 27], [gx - 6, y]], undefined, 3.4);
  for (const [col, a] of [[BEAM.red, -0.45], [BEAM.green, 0], [BEAM.blue, 0.45]] as [string, number][])
    lamp(c, [[gx + 3, y], [gx + 3 + Math.cos(a) * 26, y + Math.sin(a) * 26]], col, 2.8);
  glass(c, "splitter", gx, y, 15, gy);
  k.anchor("splitter", gx, y);
});
panel("light.mirror", 60, 46, (k) => {
  // a mirror turns a beam
  const c = k.c, gy = k.gy, mx = 34, my = gy - 14;
  beam(c, [[4, my], [mx, my]], BEAM.green, 2.4);
  beam(c, [[mx, my], [mx - 0.5 * 30, my - 0.866 * 30]], BEAM.green, 2.4);
  mirror(c, mx, gy, 14 / 0.58, Math.PI / 6);
  k.anchor("mirror", mx, my);
});
panel("light.prism", 60, 46, (k) => {
  // one beam in, two out
  const c = k.c, gy = k.gy, px = 24, y = gy - 20;
  beam(c, [[4, y], [px, y]], BEAM.blue, 2.4);
  for (const a of [-0.6, 0.6]) beam(c, [[px + 4, y], [px + 4 + Math.cos(a) * 30, y + Math.sin(a) * 30]], BEAM.blue, 2.4);
  glass(c, "prism", px, y, 13, gy);
  k.anchor("prism", px, y);
});
panel("light.through", 60, 46, (k) => {
  // in at one ring, out of its twin, going the same way
  const c = k.c, gy = k.gy, a = [20, gy - 26], b = [40, gy - 10];
  const well = (x: number, y: number) => {
    c.beginPath(); c.ellipse(x, y, 5, 9.5, 0, 0, TAU); c.fillStyle = P.gold; c.fill(); c.strokeStyle = LINE; c.lineWidth = 0.7; c.stroke();
    c.beginPath(); c.ellipse(x, y, 3.3, 7.2, 0, 0, TAU); c.fillStyle = "#1c2440"; c.fill(); c.stroke();
    star(c, x - 0.4, y - 2.4, 1, P.yellow); star(c, x + 0.8, y + 2.4, 0.8, P.yellow);
  };
  c.save(); c.setLineDash([1.4, 1.8]); c.beginPath(); c.moveTo(a[0] + 3, a[1] + 9); c.quadraticCurveTo(a[0] + 3, b[1], b[0] - 5, b[1]); c.strokeStyle = rgba(P.blue, 0.85); c.lineWidth = 0.8; c.stroke(); c.restore();
  beam(c, [[4, a[1]], [a[0] - 3, a[1]]], BEAM.red, 2.4); well(a[0], a[1]);
  well(b[0], b[1]); beam(c, [[b[0] + 3, b[1]], [57, b[1]]], BEAM.red, 2.4);
  k.anchor("ring", a[0], a[1]);
});

// ---- the key panels of the right page
panel("light.speak", 108, 64, (k) => {
  // the crystals speak: ROCK at the point, PUSH at the foot, red between, and every rock in the room is PUSH
  const c = k.c, gy = k.gy;
  sentence(c, 3, gy, 54, 17, "ROCK", BEAM.red, "PUSH");
  for (const [x, s, h] of [[69, 19, 0], [86, 26, 6], [103, 18, 0]] as [number, number, number][]) {
    rock(c, x, gy, s); gained(c, x, gy - s * 0.62 - 11 - h, 6.6, "PUSH", BEAM.red);
  }
  k.anchor("crystal", 30, gy - 8); k.anchor("rocks", 84, gy - 8);
  k.anchor("point", 30 - 9.2, gy - 8.5); k.anchor("foot", 30 + 9.2, gy - 8.5); k.anchor("nounTablet", 11.5, gy - 8.5); k.anchor("signTablet", 48.5, gy - 8.5);
});

panel("light.touch", 96, 80, (k) => {
  // a point's beam that stops on a thing names that one thing, and not the others behind it
  const c = k.c, gy = k.gy, s = 13, ty = gy - 9;
  rock(c, 50, gy, 24); rock(c, 71, gy, 20); rock(c, 89, gy, 16);
  speaker(c, 12, gy - s / 2, BEAM.red, "STOP", 39, ty, { s });
  gained(c, 50, gy - 31, 6.4, "STOP", BEAM.red);
  k.anchor("namedRock", 50, gy - 10); k.anchor("nextRock", 71, gy - 8);
});

panel("light.touchMe", 72, 70, (k) => {
  // step into a point's beam and the sentence is about you
  const c = k.c, gy = k.gy, vx = 48, s = 11;
  c.beginPath(); c.ellipse(vx, gy - 28, 15, 32, 0, 0, TAU); c.strokeStyle = rgba(BEAM.red, 0.35); c.lineWidth = 1.2; c.stroke();
  speaker(c, 8, gy - s / 2, BEAM.red, "FLOAT", vx - 6, gy - 34, { s });
  vyse(k, vx, gy, 58, -1, "stand");
  gained(c, vx + 15, gy - 60, 6, "FLOAT", BEAM.red);
  k.anchor("figure", vx, gy - 34); k.anchor("cartouche", vx + 15, gy - 60);
  const q = crystalAt(8, gy - s / 2, vx - 6, gy - 34, s); k.anchor("point", q.x + Math.cos(q.a) * q.L / 2, q.y + Math.sin(q.a) * q.L / 2);
});

panel("light.cut", 90, 80, (k) => {
  // a thing standing between the crystal's foot and its sign cuts the sentence: the thing at the point is named nothing
  const c = k.c, gy = k.gy, cy = gy - 8;
  tablet(c, 9, gy, 12, "PUSH");
  beam(c, [[31, cy], [43, cy]], BEAM.red, 2.4);
  rock(c, 24, gy, 17);
  bump(c, 32, cy, 3.6);
  beam(c, [[57, cy], [66, cy]], BEAM.red, 2.4);
  crystal(c, 50, cy, 16, 0, BEAM.red);
  statue(k, 76, gy, 40, -1);
  cartoucheAt(c, 76, gy - 50, 6, BEAM.red);
  k.anchor("blocker", 24, gy - 8); k.anchor("emptyCartouche", 76, gy - 50);
});

panel("light.apex", 58, 80, (k) => {
  // a sentence about the capstone: STOP at the crystal's foot, its point aimed down at the gold, and the capstone
  // named. The foot's beam runs the other way, into its sign; only a point's beam ever stops on the capstone
  const c = k.c, gy = k.gy, ax = 18, hw = 14, ah = 28, s = 12, tx = 45, th = 36;
  capstone(c, ax, gy, hw, ah);
  plinth(c, tx, gy, 13, th);
  const ty = gy - th - s / 2, hy = gy - 14, hx = ax + hw - (14 / ah) * hw;
  speaker(c, tx, ty, BEAM.red, "STOP", hx, hy, { s });
  bump(c, hx, hy, 3.4);
  gained(c, ax - 2, gy - ah - 13, 6.2, "STOP", BEAM.red);
  k.anchor("apex", ax, gy - 10); k.anchor("hit", hx, hy);
});

panel("light.shade", 264, 67, (k) => {
  // shadows are worked out last of all: past the statue that stops the torch's light, the floor and the wall are dark
  const c = k.c, gy = k.gy, fx = 28, fy = gy - 40, sx = 112, wx = 234, sh = 44;
  c.save(); c.fillStyle = rgba("#fff1c8", 0.5);
  c.beginPath(); c.moveTo(fx, fy); c.lineTo(wx, gy - 62); c.lineTo(wx, gy); c.lineTo(fx + 4, gy); c.closePath(); c.fill(); c.restore();
  torch(c, fx, gy, 44);
  const topY = fy + ((gy - sh - fy) / (sx - fx)) * (wx - fx);
  c.save(); c.fillStyle = rgba("#241c26", 0.9);
  c.beginPath(); c.moveTo(sx + 4, gy - sh); c.lineTo(wx, topY); c.lineTo(wx, gy); c.lineTo(sx + 4, gy); c.closePath(); c.fill(); c.restore();
  statue(k, sx, gy, 50, -1);
  for (let i = 0; i < 5; i++) stone(c, wx + 6, gy - i * 13, 12, 13, i % 2 ? SAND.shade : SAND.face);
  k.anchor("shadow", 180, gy - 10); k.anchor("shadowTop", (sx + 4 + wx) / 2, (gy - sh + topY) / 2);
});
