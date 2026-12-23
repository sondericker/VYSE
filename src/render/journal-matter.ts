// The journal murals: matter. Painters register into PANELS (src/render/journal-kit.ts).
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

// ------------------------------------------------------------------------------------------------ matter
// What things do to one another by their nature, with no sentence: fire, water, ice, steam and sand. Each piece is
// one rule, read left to right on the register's own ground: the cause, a red "then" arrow where a change needs
// one, and what follows. The figure wearing the I is whoever acts. The top of each piece is left calm for notes;
// the jottings at the foot of the left page are one small vignette each.

/** A pool in the floor: the painters' blue zigzag water, sunk into the ground line, with sloping banks. */
function pool(k: K, x0: number, x1: number, h = 10) {
  const c = k.c, gy = k.gy;
  water(k, x0, x1, gy - h, h);
  for (const [x, d] of [[x0, 1], [x1, -1]] as [number, number][]) fo(c, `M${x - d * 1} ${gy}L${x - d * 1} ${gy - h}L${x + d * 3.5} ${gy}Z`, SAND.face, 0.55);
}
/** The stage a moment belongs to, as the register heads show it: a round-topped stela with the strokes cut in. */
function station(c: C, x: number, y: number, n: number) {
  const w = 11, h = 21;
  fo(c, `M${x - w / 2} ${y + h}V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${y + w / 2}V${y + h}Z`, P.white, 0.6);
  disc(c, x, y + w / 2 - 0.4, 1.9, P.red, 0.4);
  numeral(c, x, y + w / 2 + (h - w / 2) / 2 + 0.6, n, w - 3.5, h - w / 2 - 3, P.black);
}
/** A quality a thing has by its nature (earth-ringed). */
const nature = (c: C, x: number, y: number, sign: Sign, r = 5.6) => gained(c, x, y, r, sign, EARTH);

panel("matter.hotHands", 200, 70, (k) => {
  // bare hands cannot push a hot thing: they spring back. Push a rock into it instead, and both move
  const c = k.c, gy = k.gy;
  // beat one: the hand at the coal, and it will not go
  vyse(k, 36, gy, 54, 1, "recoil");
  coal(c, 64, gy, 24); heat(c, 64, gy - 20, 11);
  bump(c, 51, gy - 31, 5);
  nature(c, 66, gy - 48, "HOT", 6.2);
  thenArrow(c, 88, gy - 34, 106, 4.4);
  // beat two: a rock between, and the row goes
  vyse(k, 124, gy, 54, 1, "push");
  rock(c, 146, gy, 20);
  coal(c, 166, gy, 20); heat(c, 166, gy - 16, 9);
  moved(c, 136, gy - 8, 5);
  k.anchor("recoil", 46, gy - 34); k.anchor("rock", 146, gy - 8); k.anchor("rockAndCoal", 156, gy - 10);
});

panel("matter.steamHides", 90, 92, (k) => {
  // steam stays, and the light finds the cloud, not what stands inside it
  const c = k.c, gy = k.gy, sx = 60, s = 12;
  vyse(k, sx, gy, 40, -1, "stand");
  steam(c, sx, gy + 2, 62);
  ghost(c, () => vyse(k, sx, gy, 40, -1, "stand"), 0.25);
  speaker(c, 11, gy - s / 2, BEAM.red, "PUSH", sx - 24, gy - 24, { s });
  bump(c, sx - 24, gy - 24, 4);
  gained(c, sx + 4, gy - 74, 6, "PUSH", BEAM.red);
  k.anchor("cloud", sx + 8, gy - 30); k.anchor("figure", sx, gy - 22); k.anchor("beamStop", sx - 24, gy - 24);
});

panel("matter.boilFirst", 140, 96, (k) => {
  // heat comes before the crocodile: a hot coal pushed into its water boils it at the fifth stage, so at the sixth
  // the jaws close on steam. The coal is spent all the same
  const c = k.c, gy = k.gy;
  station(c, 36, 8, 5); station(c, 106, 8, 6);
  // the fifth: the hot coal goes into the river, and the water under it boils
  vyse(k, 12, gy, 40, 1, "push");
  rock(c, 26, gy, 13);
  pool(k, 34, 66);
  croc(c, 52, gy - 7, 26, -1, 0.8);
  coal(c, 42, gy - 2, 16); heat(c, 42, gy - 16, 7);
  steam(c, 44, gy - 12, 22);
  thenArrow(c, 70, gy - 52, 84, 4);
  // the sixth: steam where the river was; the jaws snap shut on nothing, and the coal lies dead in the cloud
  steam(c, 108, gy + 2, 42);
  coal(c, 104, gy, 18, false);
  ghost(c, () => croc(c, 126, gy - 6, 30, -1, 0), 0.55);
  bump(c, 113, gy - 9, 4.4);
  k.anchor("leftHalf", 40, gy - 20); k.anchor("stela5", 36, 18); k.anchor("stela6", 106, 18); k.anchor("jaws", 116, gy - 8);
});

// ---- jottings: one small vignette each
panel("matter.wade", 50, 50, (k) => {
  // plain water, with no crocodile: you simply wade
  const c = k.c, gy = k.gy;
  vyse(k, 24, gy + 1, 42, 1, "walk");
  pool(k, 5, 45, 11);
  MURAL.fish(k.g, 11, gy - 5, 6, 1);
  for (const x of [19, 31]) { c.beginPath(); c.ellipse(x, gy - 11, 4, 1, 0, 0, TAU); c.strokeStyle = rgba("#ffffff", 0.75); c.lineWidth = 0.5; c.stroke(); }
  k.anchor("wader", 24, gy - 20);
});
panel("matter.iceFloe", 50, 50, (k) => {
  // ice into water: a floe, and the ice is gone
  const c = k.c, gy = k.gy;
  ice(c, 11, gy, 14); moved(c, 5, gy - 7, 3);
  pool(k, 20, 46);
  thenArrow(c, 13, gy - 24, 28, 3.2);
  floe(c, 33, gy - 8, 20);
  ghost(c, () => ice(c, 33, gy - 11, 14), 0.22);
  k.anchor("floe", 33, gy - 8);
});
panel("matter.sandStops", 50, 50, (k) => {
  // sliding ice stops dead on sand
  const c = k.c, gy = k.gy;
  for (const [x, a] of [[8, 0.22], [18, 0.14]]) ghost(c, () => ice(c, x, gy, 13), a);
  for (const y of [gy - 7, gy - 3]) line(c, [[14, y], [27, y]], rgba(LINE, 0.35), 0.6);
  sand(c, 36, gy, 24, 7);
  ice(c, 35, gy - 2, 15);
  k.anchor("sand", 37, gy - 3);
});
panel("matter.boil", 50, 50, (k) => {
  // a hot thing in water boils that water to steam; the rest stays water
  const c = k.c, gy = k.gy;
  pool(k, 5, 45, 9);
  coal(c, 16, gy - 2, 14);
  steam(c, 17, gy - 6, 32);
  k.anchor("steam", 18, gy - 20);
});
panel("matter.quench", 50, 50, (k) => {
  // boiling spends the coal: a dead lump in the cloud
  const c = k.c, gy = k.gy;
  steam(c, 22, gy + 1, 38);
  coal(c, 22, gy, 22, false);
  lost(c, 41, gy - 32, 4.8, "HOT", EARTH);
  k.anchor("deadCoal", 22, gy - 6);
});
panel("matter.kindle", 50, 50, (k) => {
  // lit by heat, a brazier burns for good
  const c = k.c, gy = k.gy;
  coal(c, 10, gy, 14); heat(c, 10, gy - 11, 6);
  for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(32, gy - 15, 12 + i * 6, 0, TAU); c.strokeStyle = rgba(P.ochre, 0.7 - i * 0.25); c.lineWidth = 0.8; c.stroke(); }
  brazier(c, 32, gy, 26, true);
  k.anchor("brazier", 32, gy - 12);
});

// ---- the right page
panel("matter.char", 84, 64, (k) => {
  // heat turns the crate beside it to coal, one crate a step: the new coal heats its neighbour only the next step
  // (heat turns wood straight to coal: no crate ever burns)
  const c = k.c, gy = k.gy;
  // the spread, link by link: dotted arcs from each hot thing to the crate it turned
  const link = (x0: number, x1: number) => {
    c.save(); c.setLineDash([1.2, 1.8]); c.strokeStyle = rgba(BEAM.fire, 0.85); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(x0 + 3, gy - 14); c.quadraticCurveTo((x0 + x1) / 2, gy - 22, x1 - 3, gy - 14); c.stroke(); c.restore();
    head(c, x1 - 3, gy - 14, 1.8, 0.75, BEAM.fire);
  };
  brazier(c, 13, gy, 24, true);
  coal(c, 34, gy, 18); heat(c, 34, gy - 13, 6); turnStela(c, 34, gy - 22, 1, 18, 10);
  coal(c, 54, gy, 18); heat(c, 54, gy - 13, 6); turnStela(c, 54, gy - 22, 2, 18, 10);
  wood(c, 73, gy, 17);
  // the links of the spread are VYSE's own pen marks over this copy (they hang on the anchors below); with his notes
  // hidden the mural keeps a faint painted trace of them
  ghost(c, () => { link(13, 34); link(34, 54); }, 0.45);
  k.anchor("crates", 54, gy - 7); k.anchor("coal", 34, gy - 7); k.anchor("crate2", 54, gy - 7); k.anchor("crate3", 72, gy - 7);
});

panel("matter.fireWarms", 84, 64, (k) => {
  // the Eye's killing light heats what it falls on: the crate in it is coal, low, and the light runs on over it
  const c = k.c, gy = k.gy, y = gy - 15;
  stone(c, 12, gy, 17, 25, mixHex(SAND.face, SAND.lit, 0.4));
  wedjat(c, 12, gy - 14, 12, 1);
  beam(c, [[20.5, y], [80, y]], BEAM.fire, 3.8);
  ghost(c, () => wood(c, 46, gy, 22), 0.3);
  coal(c, 46, gy, 20); heat(c, 46, gy - 17, 8);
  heat(c, 70, y - 4, 6);
  k.anchor("crate", 46, gy - 7);
});

panel("matter.freeze", 160, 72, (k) => {
  // a cold thing freezes the water under it and round it into floe, and stands on it
  const c = k.c, gy = k.gy;
  vyse(k, 22, gy, 52, 1, "push");
  pool(k, 42, 150);
  floe(c, 74, gy - 10, 46);
  rock(c, 74, gy - 12, 24); frost(c, 74, gy - 26, 11); frost(c, 55, gy - 13, 6); frost(c, 93, gy - 13, 6);
  gained(c, 74, gy - 48, 6, "COLD", BEAM.red);
  moved(c, 60, gy - 22, 4);
  k.anchor("coldRock", 74, gy - 18); k.anchor("floe", 74, gy - 10);
});
