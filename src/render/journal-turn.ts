// The journal murals: THE TURN. What happens in one turn, station by station, painted as the map halls paint:
// figures in profile on the register's ground line, flat colour, black outlines. Painters register into PANELS
// (src/render/journal-kit.ts).
//
// How these pieces speak, the same in every one (so a player learns it once):
//  - Each piece shows one rule. Read it left to right: what happens first is on the left.
//  - A red arrow between two pictures of the same place means "and then".
//  - Faint paint is where a thing was a moment ago; three short lines behind a thing mean it has just moved.
//  - A red burst is a bump: the thing would not go.
//  - The figure who wears the red I cartouche on the chest is I, and walks with the keys. A cartouche over a thing
//    is a quality it has: red-ringed when the light gave it, earth-ringed when it has it by nature. A faint empty
//    ring is a quality it had a moment ago and has lost.
//  - Suns over a scene count turns (one sun, the first turn; two suns, the second). The station strokes are cut
//    only on the white stelae at the head of each register, and nowhere else.
//  - The top of each piece (NOTE_BAND of its height) is left calm for VYSE's own notes when he copies it into his
//    book. Each painting is drawn at its own natural size and fitted into the rest of its piece (fit()), so a
//    change of layout never breaks it: the KEY pieces are allowed to grow, the others are held back a little, and
//    the small "jottings" are single vignettes that read as thumbnails.
import { BEAM, mixHex, rgba, rng } from "./theme";
import { MURAL } from "./mural";
import type { Sign } from "../core/words";
import { drawSign } from "./pieces";
import { EARTH, GILT, LINE, P, SAND, TAU, WALL, beam, brazier, bump, cartoucheAt, casing, coal, croc, crystal, disc, door, fo, flame, floe, foot, gained, ghost, head, heat, ice, line, lost, mirror, noteBand, moved, paintB, rock, rod, stair, statue, steam, stone, tablet, thenArrow, torch, vyse, water, wedjat, wood } from "./journal-kit";
import type { K, Noun } from "./journal-kit";
type C = CanvasRenderingContext2D;

// ------------------------------------------------------------------------------------------------ local pieces
const INK = "#1d1712";
/** Draw in a frame at (x, y), L units to 1, facing dir; f gets the line width to use in those units. */
function unit(c: C, x: number, y: number, L: number, dir: number, f: (lw: number) => void) {
  c.save(); c.translate(x, y); c.scale(dir * L, L); f(0.62 / L); c.restore();
}
/** A stroke in a unit frame, outlined. */
function limb(c: C, pts: number[][], col: string, w: number, lw: number, edge = LINE) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = edge; c.lineWidth = w + lw * 2; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
}
/** The walker, as the rooms have it: the black jackal of the corridor, edged in gold, striding on four legs.
 *  L is its length from tail to nose; it stands about 0.8 L to its ear tips. */
function jackal(c: C, x: number, gy: number, L: number, dir: number, stride = 1) {
  const coat = "#1f1a2a", far = "#0f0c16", gold = mixHex("#edc264", WALL, 0.1);
  unit(c, x, gy, L, dir, (lw) => {
    c.lineCap = "round"; c.lineJoin = "round";
    const s = 0.07 * stride;
    limb(c, [[-0.24, -0.32], [-0.27 - s, -0.15], [-0.25 - s * 1.6, 0]], far, 0.055, lw, gold);
    limb(c, [[0.17, -0.32], [0.2 + s, -0.15], [0.22 + s * 1.5, 0]], far, 0.05, lw, gold);
    limb(c, [[-0.34, -0.43], [-0.45, -0.36], [-0.48, -0.16]], coat, 0.05, lw, gold);
    const body = new Path2D("M-.37 -.45Q-.1 -.5 .14 -.47Q.2 -.5 .25 -.6L.3 -.66L.31 -.83L.37 -.69L.41 -.69L.43 -.83L.46 -.66L.52 -.62L.66 -.58L.66 -.545L.5 -.52L.4 -.49L.3 -.38L.26 -.29Q0 -.26 -.3 -.29Q-.4 -.33 -.37 -.45Z");
    c.fillStyle = coat; c.fill(body); c.strokeStyle = gold; c.lineWidth = lw * 2.2; c.stroke(body); c.strokeStyle = LINE; c.lineWidth = lw; c.stroke(body);
    limb(c, [[0.27, -0.56], [0.36, -0.46]], gold, 0.035, lw * 0.6);
    c.fillStyle = "#e0402c"; c.beginPath(); c.ellipse(0.47, -0.615, 0.022, 0.014, -0.2, 0, TAU); c.fill();
    limb(c, [[-0.28, -0.32], [-0.22 + s, -0.15], [-0.2 + s * 1.6, 0]], coat, 0.06, lw, gold);
    limb(c, [[0.2, -0.32], [0.16 - s, -0.15], [0.13 - s * 1.5, 0]], coat, 0.055, lw, gold);
  });
}
/** The scarab the rooms send about: a low beetle seen from the side, its shell blue-black with a gold seam. */
function beetle(c: C, x: number, gy: number, s: number, dir: number) {
  const shell = mixHex(P.blue, INK, 0.5);
  unit(c, x, gy, s, dir, (lw) => {
    c.lineCap = "round"; c.lineJoin = "round";
    for (const [hx, fx] of [[-0.25, -0.38], [0, -0.04], [0.2, 0.32]]) limb(c, [[hx, -0.14], [(hx + fx) / 2, -0.06], [fx, 0]], INK, 0.035, lw * 0.5);
    fo(c, "M-.48 -.1Q-.46 -.5 -.05 -.52Q.3 -.5 .32 -.12Q.3 -.06 .2 -.06H-.4Q-.48 -.06 -.48 -.1Z", shell, lw);
    c.strokeStyle = rgba(P.gold, 0.9); c.lineWidth = lw * 1.4; c.beginPath(); c.moveTo(-0.38, -0.34); c.quadraticCurveTo(-0.05, -0.46, 0.22, -0.3); c.stroke();
    fo(c, "M.28 -.32Q.44 -.36 .5 -.2Q.48 -.1 .3 -.1Z", shell, lw);
    limb(c, [[0.46, -0.22], [0.58, -0.2], [0.62, -0.26]], INK, 0.025, lw * 0.4);
  });
}
/** A sleeper: one of the crew, wrapped head to foot in pale linen, a dark band across its eyes; S tall. It is I,
 *  so it wears the I cartouche on its breast as the figures do. */
function mummy(c: C, x: number, gy: number, S: number) {
  const k = S / 0.92, cy = gy - 0.38 * k;
  c.save(); c.translate(x, cy); c.scale(k, k); const lw = 0.62 / k;
  const p = new Path2D("M0 -.54C.14 -.54 .17 -.42 .13 -.31C.11 -.25 .12 -.22 .2 -.17C.27 -.1 .25 .08 .19 .2L.13 .38Q0 .43 -.13 .38L-.19 .2C-.25 .08 -.27 -.1 -.2 -.17C-.12 -.22 -.11 -.25 -.13 -.31C-.17 -.42 -.14 -.54 0 -.54Z");
  c.fillStyle = mixHex("#e4ece6", WALL, 0.12); c.fill(p);
  c.save(); c.clip(p);
  c.fillStyle = mixHex("#a9c0c2", WALL, 0.15); c.fillRect(0.08, -0.6, 0.3, 1.1);
  c.strokeStyle = rgba("#30505c", 0.55); c.lineWidth = lw * 0.8; c.beginPath();
  for (let i = 0; i < 11; i++) { const q = -0.48 + i * 0.085, o = i % 2 ? 0.05 : -0.04; c.moveTo(-0.3, q + o); c.quadraticCurveTo(0, q + 0.05, 0.3, q - o); }
  c.stroke(); c.restore();
  c.strokeStyle = LINE; c.lineWidth = lw * 1.2; c.stroke(p);
  c.fillStyle = "#1c3440"; c.fill(new Path2D("M-.12 -.41Q0 -.35 .12 -.41L.11 -.33Q0 -.27 -.11 -.33Z"));
  for (const s of [-1, 1]) disc(c, s * 0.05, -0.36, 0.022, "#7fe8dc", 0);
  c.restore();
  gained(c, x, cy - 0.04 * k, 0.065 * k, "I", BEAM.red);
}
/** A crystal on its stone post, the way the rooms set them: centre at height h over gy, lying along a. */
function postCrystal(c: C, x: number, gy: number, h: number, L: number, a: number, col: string) {
  fo(c, `M${x - 4} ${gy}V${gy - h + 4}H${x + 4}V${gy}Z`, SAND.face, 0.6);
  c.fillStyle = SAND.lit; c.fillRect(x - 3.6, gy - h + 4.4, 7.2, 0.9);
  crystal(c, x, gy - h, L, a, col);
}
/** A flat black shadow lying on the floor. */
function shade(c: C, x0: number, x1: number, y: number, h = 3) {
  c.save(); c.fillStyle = "#231b26"; c.globalAlpha = 0.88;
  c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.lineTo(x1 - 2, y - h); c.lineTo(x0 + 1, y - h); c.closePath(); c.fill(); c.restore();
}
/** Turns counted as suns in a row, centred on (x, y). */
function suns(c: C, x: number, y: number, n: number, r = 3) {
  for (let i = 0; i < n; i++) {
    const sx = x + (i - (n - 1) / 2) * r * 3.4;
    for (let j = 0; j < 8; j++) { const a = (j / 8) * TAU; line(c, [[sx + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3], [sx + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.7]], P.gold, 0.7); }
    disc(c, sx, y, r, P.red, 0.6);
  }
}
/** A quality lost a moment ago: the ring stays, empty and faint. */
function emptyRing(c: C, x: number, y: number, r: number, col: string) {
  ghost(c, () => cartoucheAt(c, x, y, r, col), 0.35);
}
/** Upright bronze bars with a low gap under them: a grille. Burst, the bars lie bent and flung on the floor. */
function bars(c: C, x: number, gy: number, w: number, top: number, gap: number, burst = false) {
  const bronze = "#c9a45a";
  if (!burst) {
    fo(c, `M${x - w / 2 - 2} ${top - 3}H${x + w / 2 + 2}V${top}H${x - w / 2 - 2}Z`, "#7a6444", 0.6);
    const n = Math.max(4, Math.round(w / 4.4));
    for (let i = 0; i <= n; i++) rod(c, [[x - w / 2 + (i * w) / n, top], [x - w / 2 + (i * w) / n, gy - gap]], bronze, 1.1, 0.45);
    rod(c, [[x - w / 2 - 1, gy - gap], [x + w / 2 + 1, gy - gap]], bronze, 1.3, 0.45);
    return;
  }
  const R = rng(17);
  for (let i = 0; i < 7; i++) {
    const xx = x - w * 0.9 + R() * w * 1.8, yy = gy - 1 - R() * 2, a = (R() - 0.5) * 0.6, l = 6 + R() * 7;
    c.save(); c.translate(xx, yy); c.rotate(a); rod(c, [[-l / 2, 0], [0, -1.5 - R() * 2], [l / 2, 0]], bronze, 1, 0.4); c.restore();
  }
}
/** The Eye on its dark plinth, looking along dir. */
function eyeStand(c: C, x: number, gy: number, s: number, dir = 1) {
  fo(c, `M${x - s * 0.5} ${gy}L${x - s * 0.42} ${gy - s * 0.6}H${x + s * 0.42}L${x + s * 0.5} ${gy}Z`, "#4a3a34", 0.6);
  c.fillStyle = P.gold; c.fillRect(x - s * 0.44, gy - s * 0.58, s * 0.88, s * 0.06);
  wedjat(c, x, gy - s * 0.95, s * 0.95, dir);
}
/** A little oil lamp, lit or just put out. */
function lamp(c: C, x: number, gy: number, s: number, lit: boolean) {
  fo(c, `M${x - s * 0.5} ${gy - s * 0.15}Q${x - s * 0.45} ${gy} ${x} ${gy}Q${x + s * 0.45} ${gy} ${x + s * 0.55} ${gy - s * 0.2}L${x + s * 0.7} ${gy - s * 0.32}L${x + s * 0.4} ${gy - s * 0.3}Q${x} ${gy - s * 0.38} ${x - s * 0.5} ${gy - s * 0.15}Z`, mixHex(P.red, P.ochre, 0.4), 0.55);
  if (lit) flame(c, x + s * 0.62, gy - s * 0.6, s * 0.45, 0.5);
  else { c.save(); c.strokeStyle = rgba(INK, 0.45); c.lineWidth = 0.6; c.beginPath(); c.moveTo(x + s * 0.62, gy - s * 0.36); c.bezierCurveTo(x + s * 0.4, gy - s * 0.6, x + s * 0.85, gy - s * 0.8, x + s * 0.6, gy - s * 1.1); c.stroke(); c.restore(); }
}
/** The sun barque as the rooms have it: a gilded hull, ends raised, the red sun riding amidships in its gold ring. */
function barque(c: C, x: number, gy: number, L: number) {
  unit(c, x, gy, L, 1, (lw) => {
    limb(c, [[-0.3, -0.16], [-0.4, 0.02]], "#a9762f", 0.03, lw);
    fo(c, "M-.5 -.3Q-.42 -.3 -.42 -.2Q-.4 -.06 -.2 -.05H.2Q.4 -.06 .42 -.2Q.42 -.3 .5 -.3Q.54 -.15 .48 -.05Q.38 .04 .16 .04H-.16Q-.38 .04 -.48 -.05Q-.54 -.15 -.5 -.3Z", GILT.face, lw);
    c.strokeStyle = "#1f7f86"; c.lineWidth = 0.03; c.beginPath(); c.moveTo(-0.42, -0.06); c.quadraticCurveTo(0, 0.0, 0.42, -0.06); c.stroke();
    disc(c, 0.3, -0.03, 0.025, "#fff8e0", lw * 0.6);
    c.strokeStyle = P.gold; c.lineWidth = 0.025; c.beginPath(); c.arc(0, -0.2, 0.15, 0, TAU); c.stroke();
    disc(c, 0, -0.2, 0.12, P.red, lw);
  });
}
/** A star-well: a round shaft in the floor, a star at its bottom. */
function starWell(c: C, x: number, gy: number, r: number) {
  c.beginPath(); c.ellipse(x, gy - 0.4, r, r * 0.3, 0, 0, TAU); c.fillStyle = "#1f2a44"; c.fill(); c.strokeStyle = LINE; c.lineWidth = 0.6; c.stroke();
  const s = r * 0.5; c.save(); c.translate(x, gy - 0.6); c.scale(1, 0.5);
  c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? s * 0.42 : s; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fillStyle = P.yellow; c.fill(); c.restore();
}
/** A portal: a ring of lapis set in the floor. */
function portalDisc(c: C, x: number, gy: number, r: number) {
  c.beginPath(); c.ellipse(x, gy - 0.4, r, r * 0.28, 0, 0, TAU); c.fillStyle = P.blue; c.fill(); c.strokeStyle = LINE; c.lineWidth = 0.6; c.stroke();
  c.beginPath(); c.ellipse(x, gy - 0.4, r * 0.62, r * 0.16, 0, 0, TAU); c.strokeStyle = P.yellow; c.lineWidth = 0.7; c.stroke();
}
/** A dotted arc of travel from (x0, y0) to (x1, y1), bowing up by h, with its head. */
function hop(c: C, x0: number, y0: number, x1: number, y1: number, h: number, col = P.blue) {
  const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - h;
  c.save(); c.setLineDash([2, 1.8]); c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.strokeStyle = col; c.lineWidth = 0.9; c.stroke(); c.restore();
  head(c, x1, y1, 2.6, Math.atan2(y1 - my, x1 - mx), col);
}
/** A turning arrow: an arc round (x, y), ending in a head, clockwise from a0 to a1. */
function turnArrow(c: C, x: number, y: number, r: number, a0: number, a1: number) {
  c.beginPath(); c.arc(x, y, r, a0, a1); c.strokeStyle = rgba(P.red, 0.85); c.lineWidth = 0.9; c.stroke();
  head(c, x + Math.cos(a1) * r, y + Math.sin(a1) * r, 2.2, a1 + Math.PI / 2);
}
/** The floor marked in places, one stone to a place, so a step reads as one place on. */
function places(c: C, x0: number, x1: number, gy: number, w: number) {
  for (let x = x0; x <= x1 + 0.1; x += w) line(c, [[x, gy], [x, gy - 1.6]], rgba(LINE, 0.4), 0.5);
  line(c, [[x0, gy - 1.6], [x1, gy - 1.6]], rgba(LINE, 0.25), 0.4);
}
/** A sentence spoken, as the rooms lay it out: the word's tablet at tx, the crystal at cx on a post, all in one
 *  straight line from the tablet's face to `aim`: the base beam back to the tablet, the tip beam out to the thing. */
function speak(c: C, tx: number, cx: number, gy: number, _h: number, L: number, col: string, word: Sign | Noun, aim: number[]) {
  const sx = tx + 8, sy = gy - 8, a = Math.atan2(aim[1] - sy, aim[0] - sx), y = sy + Math.tan(a) * (cx - sx);
  const ux = Math.cos(a), uy = Math.sin(a);
  tablet(c, tx, gy, 16, word);
  beam(c, [[sx, sy], [cx - ux * L * 0.45, y - uy * L * 0.45]], col, 2.4);
  beam(c, [[cx + ux * L * 0.45, y + uy * L * 0.45], aim], col, 2.4);
  postCrystal(c, cx, gy, gy - y, L, a, col);
}
/** Ripples where something has gone under. */
function ripples(c: C, x: number, y: number) {
  for (const r of [4, 8]) { c.beginPath(); c.ellipse(x, y, r, r * 0.3, 0, 0, TAU); c.strokeStyle = rgba("#ffffff", 0.7); c.lineWidth = 0.6; c.stroke(); }
}
/** Something going under: drawn only above the water's surface y. */
function sinking(c: C, x0: number, x1: number, y: number, f: () => void) {
  c.save(); c.beginPath(); c.rect(x0, -50, x1 - x0, y + 50); c.clip(); f(); c.restore();
}

/** A sign cut bare, with no ring: what lies in a pan of the scales. */
function bareSign(c: C, x: number, y: number, s: number, sign: Sign) { drawSign(c, sign, x, y, s, "#2a1a0c"); }

// ------------------------------------------------------------------------------------------------ fitting
/** The panels that carry the order of the turn, drawn large. */
const KEY = new Set(["turn.front", "turn.light1", "turn.walk", "turn.portal", "turn.light2", "turn.fireLight", "turn.light3", "turn.judgment", "turn.judgmentAny"]);
/** The jottings: the obvious rules, each a single small vignette in a low strip, with a title slip and a caption. */
const JOT = new Set(["turn.act", "turn.fixed", "turn.grille", "turn.push", "turn.chain", "turn.rail", "turn.walkTurn", "turn.barque", "turn.slideIce", "turn.slideFloe", "turn.devour", "turn.devourSpent", "turn.deadly", "turn.peel"]);
/** Paint a picture drawn at its own size (aw x ah, its ground along y = ah) into the piece: under the notes band,
 *  inside the side margins, standing on the piece's ground, centred. Sizes come from the piece itself (k.W, k.H),
 *  so a new layout only rescales. A KEY picture grows as far as it fits; the useful ones are held a little smaller;
 *  a jotting fills its little frame (inside the kit's red guide line) so it reads as a thumbnail. */
function fit(k: K, aw: number, ah: number, f: (k: K) => void) {
  const jot = JOT.has(k.id);
  const top = jot ? k.H * Math.min(0.22, noteBand(k.id)) : k.H * noteBand(k.id), side = jot ? 4 : k.W * 0.07, bottom = jot ? Math.min(k.gy, k.H - 3.5) : k.gy;
  let s = Math.min((k.W - side * 2) / aw, Math.max(1, bottom - top) / ah);
  const c = k.c;
  c.save(); c.translate(k.W / 2 - (aw * s) / 2, bottom - ah * s); c.scale(s, s);
  const ox = k.W / 2 - (aw * s) / 2, oy = bottom - ah * s;
  f({ ...k, W: aw, H: ah, gy: ah, x0: 0, x1: aw, y0: 0, anchor: (n, x, y) => k.anchor(n, ox + x * s, oy + y * s) });
  c.restore();
}
/** Register a turn painter: a picture aw x ah, fitted into its piece. */
function turn(id: string, aw: number, ah: number, f: (k: K) => void) { paintB(id, (k) => fit(k, aw, ah, f)); }

// ================================================================================================ station |: act
turn("turn.front", 82, 60, (k) => {
  // KEY. two are I: the one in front steps first, so the one behind can step into the place it has just left
  const c = k.c, gy = k.gy;
  foot(c, 44, gy, 3.4);
  ghost(c, () => statue(k, 44, gy, 36, 1), 0.18);
  statue(k, 64, gy, 36, 1); gained(c, 64, gy - 46, 6.6, "I", BEAM.red); moved(c, 52, gy - 22, 6);
  vyse(k, 28, gy, 56, 1, "walk"); moved(c, 16, gy - 30, 7);
  k.anchor("frontFigure", 64, k.gy - 20); k.anchor("ghost", 44, k.gy - 20);
  k.anchor("backFigure", 30, k.gy - 50);
});
turn("turn.shadowI", 82, 58, (k) => {
  // when SHADOW is I, what casts a shadow steps with the keys too: the statue goes along beside the figure
  const c = k.c, gy = k.gy;
  ghost(c, () => statue(k, 16, gy, 40, 1), 0.15);
  shade(c, 36, 58, gy, 3.2);
  statue(k, 28, gy, 40, 1); moved(c, 14, gy - 22, 7);
  gained(c, 48, gy - 13, 6.6, "I", BEAM.red);
  vyse(k, 68, gy, 52, 1, "walk"); moved(c, 58, gy - 30, 6);
  k.anchor("shadow", 47, k.gy - 2); k.anchor("statue", 28, k.gy - 22);
});
turn("turn.sleeper", 82, 70, (k) => {
  // a sleeper steps only on the even turns: on the first sun it stays, on the second it takes its step
  const c = k.c, gy = k.gy;
  suns(c, 20, gy - 63, 1, 3.6); suns(c, 60, gy - 63, 2, 3.6);
  mummy(c, 20, gy, 44);
  thenArrow(c, 32, gy - 26, 42, 3);
  ghost(c, () => mummy(c, 52, gy, 44), 0.16);
  mummy(c, 64, gy, 44); moved(c, 55, gy - 22, 6);
  k.anchor("suns", 40, k.gy - 63);
  k.anchor("sun1", 20, k.gy - 63); k.anchor("sun2", 60, k.gy - 63); k.anchor("sleeper1", 20, k.gy - 20); k.anchor("sleeper2", 64, k.gy - 20);
});
turn("turn.deadlyAhead", 82, 56, (k) => {
  // a step into something deadly and solid kills the stepper first: he falls where he stood; the jackal is unmoved
  const c = k.c, gy = k.gy;
  ghost(c, () => vyse(k, 24, gy, 52, 1, "walk"), 0.2);
  vyse(k, 22, gy, 44, 1, "fall");
  jackal(c, 60, gy, 34, -1, 0.4);
  gained(c, 60, gy - 40, 6.6, "DEADLY", EARTH);
  k.anchor("fallenFigure", 22, k.gy - 8); k.anchor("jackal", 60, k.gy - 18);
  k.anchor("ghostFigure", 24, k.gy - 34); k.anchor("contact", 42, k.gy - 20);
});
turn("turn.well", 82, 54, (k) => {
  // a step into a star-well comes out of its twin and lands one place beyond it, still going the same way
  const c = k.c, gy = k.gy;
  starWell(c, 14, gy, 9); starWell(c, 46, gy, 9);
  ghost(c, () => vyse(k, 14, gy, 50, 1, "walk"), 0.2);
  hop(c, 18, gy - 3, 44, gy - 3, 22);
  hop(c, 49, gy - 3, 62, gy - 6, 7);
  vyse(k, 66, gy, 50, 1, "stand");
  k.anchor("landing", 66, k.gy - 25);
});
turn("turn.shadowWall", 82, 66, (k) => {
  // when SHADOW is STOP, a shadow on dry floor is a wall: the figure's hands meet it and he stays
  const c = k.c, gy = k.gy;
  shade(c, 38, 58, gy, 3.2);
  statue(k, 66, gy, 32, -1);
  c.save(); c.fillStyle = "#231b26"; c.globalAlpha = 0.82;
  c.beginPath(); c.moveTo(38, gy); c.lineTo(38, gy - 50); c.lineTo(43, gy - 46); c.lineTo(43, gy - 3); c.closePath(); c.fill(); c.restore();
  gained(c, 50, gy - 56, 6.6, "STOP", BEAM.red);
  vyse(k, 24, gy, 54, 1, "push", { lean: -0.15 }); bump(c, 37, gy - 32, 3.4);
  k.anchor("wallShadow", 40, k.gy - 30);
});

// ---- jottings, station |: one vignette each, read as a thumbnail
turn("turn.act", 56, 60, (k) => {
  // everything that is I takes one step, first of all
  const c = k.c, gy = k.gy;
  foot(c, 14, gy, 3.6);
  vyse(k, 38, gy, 58, 1, "walk"); moved(c, 26, gy - 30, 10);
  k.anchor("figure", 38, k.gy - 30);
});
turn("turn.fixed", 60, 62, (k) => {
  // set in a socket, it never steps, even told it is I: the place it would have stepped to stays empty, struck out
  const c = k.c, gy = k.gy, sx = 20;
  fo(c, `M${sx - 10} ${gy}V${gy - 6}H${sx + 10}V${gy}Z`, SAND.shade, 0.7);
  fo(c, `M${sx - 6} ${gy - 6}V${gy - 11}H${sx + 6}V${gy - 6}Z`, P.gold, 0.6);
  c.fillStyle = GILT.lit; c.fillRect(sx - 5.4, gy - 10.4, 10.8, 1);
  crystal(c, sx, gy - 29, 36, -Math.PI / 2, BEAM.green);
  gained(c, sx, gy - 60, 6.6, "I", BEAM.red);
  ghost(c, () => crystal(c, 46, gy - 29, 36, -Math.PI / 2, BEAM.green), 0.16);
  line(c, [[38, gy - 42], [54, gy - 14]], P.red, 1.4); line(c, [[54, gy - 42], [38, gy - 14]], P.red, 1.4);
  k.anchor("crystal", 20, k.gy - 30);
});
turn("turn.grille", 70, 62, (k) => {
  // tall bodies stop at the bars; a scarab runs under them
  const c = k.c, gy = k.gy, gx = 40;
  bars(c, gx, gy, 18, gy - 58, 10);
  vyse(k, 18, gy, 56, 1, "push", { lean: -0.12 }); bump(c, gx - 11, gy - 34, 3.6);
  beetle(c, 60, gy, 14, 1); moved(c, 51, gy - 4, 4);
  k.anchor("scarab", 60, k.gy - 5);
});
turn("turn.push", 52, 60, (k) => {
  // the block moves on one place; the pusher steps into the place it left
  const c = k.c, gy = k.gy;
  ghost(c, () => tablet(c, 16, gy, 17, "PUSH"), 0.2);
  vyse(k, 16, gy, 56, 1, "push"); tablet(c, 36, gy, 17, "PUSH"); moved(c, 26, gy - 9, 6);
  k.anchor("block", 36, k.gy - 9);
});
turn("turn.chain", 92, 60, (k) => {
  // a whole row moves on together, or none of it does
  const c = k.c, gy = k.gy;
  for (const x of [40, 59, 78]) stone(c, x, gy, 18, 18);
  moved(c, 69, gy - 9, 6);
  vyse(k, 16, gy, 56, 1, "push");
  k.anchor("row", 59, k.gy - 9);
});
turn("turn.rail", 68, 56, (k) => {
  // a mirror on a rail slides along its rail
  const c = k.c, gy = k.gy;
  fo(c, `M12 ${gy}V${gy - 2.4}H66V${gy}Z`, "#6a5a40", 0.5); for (let x = 15; x < 66; x += 5) line(c, [[x, gy - 2.4], [x, gy]], "#c9a45a", 0.6);
  ghost(c, () => mirror(c, 30, gy - 2.4, 40, 0.4), 0.2);
  mirror(c, 50, gy - 2.4, 40, 0.4); moved(c, 42, gy - 24, 6);
  vyse(k, 14, gy, 52, 1, "push", { lean: -0.55 });
  k.anchor("railMirror", 50, k.gy - 20);
});

turn("turn.cog", 172, 60, (k) => {
  // a TURN tablet shoved past two mirrors turns each of them a notch, as it goes by: before, then after
  const c = k.c, gy = k.gy;
  const mirrors = (mx: number, a: number, turned: boolean) => {
    const back = gy - 14;
    line(c, [[mx - 20, back], [mx + 22, back]], rgba(LINE, 0.25), 0.5);
    for (const [y, sz] of [[back, 30], [gy, 38]] as [number, number][]) {
      if (turned) ghost(c, () => mirror(c, mx, y, sz, -0.45), 0.22);
      mirror(c, mx, y, sz, a);
      if (turned) turnArrow(c, mx, y - sz * 0.58, sz * 0.5, -2.3, -1.25);
    }
  };
  // before: the tablet about to go by
  mirrors(64, -0.45, false);
  vyse(k, 16, gy, 54, 1, "push", { lean: -0.55 }); tablet(c, 38, gy, 17, "TURN");
  thenArrow(c, 78, gy - 30, 88, 3.6);
  // after: it has gone by, and both have turned
  mirrors(138, 0.2, true);
  ghost(c, () => tablet(c, 116, gy, 17, "TURN"), 0.2);
  vyse(k, 94, gy, 54, 1, "push", { lean: -0.55 });
  tablet(c, 160, gy, 17, "TURN"); moved(c, 149, gy - 9, 8);
  k.anchor("turnedMirror", 138, k.gy - 20);
  k.anchor("figure", 94, k.gy - 34); k.anchor("tablet", 160, k.gy - 9);
});

// ================================================================================================ station ||: the light
turn("turn.light1", 184, 112, (k) => {
  // KEY. the light is read straight after the step. Above left, first: the sentence stands, the rock is PUSH, the
  // figure about to step. Below right, then: he has stepped into the foot's beam, and in this same step the sentence
  // is broken and the rock's ring is empty. (Two registers, stepped down and along, as a wall reads.)
  const c = k.c, gy = k.gy, mid = gy - 52, ox = 72;
  const scene = (ox: number, g: number, after: boolean) => {
    const y = g - 8, tx = ox + 30, cx = ox + 74, rx = ox + 100, fx = after ? ox + 51 : ox + 10;
    tablet(c, tx, g, 16, "PUSH");
    beam(c, [[after ? fx + 4 : tx + 8, y], [cx - 8, y]], BEAM.red, 2.4);
    beam(c, [[cx + 8, y], [rx - 10, y]], BEAM.red, 2.4);
    postCrystal(c, cx, g, 8, 18, 0, BEAM.red);
    rock(c, rx, g, 22);
    if (after) { emptyRing(c, rx, g - 32, 6.6, BEAM.red); vyse(k, fx, g, 56, 1, "stand"); }
    else { gained(c, rx, g - 32, 6.6, "PUSH", BEAM.red); vyse(k, fx, g, 56, 1, "walk"); }
  };
  scene(0, mid, false);
  line(c, [[0, mid + 2], [114, mid + 2]], rgba(LINE, 0.5), 0.6);
  // "then": down and along, to the second register
  rod(c, [[120, mid - 22], [140, mid - 6]], P.red, 1.3, 0.45); head(c, 142, mid - 4.4, 4, Math.atan2(16, 20));
  scene(ox, gy, true);
  k.anchor("firstRock", 100, mid - 11); k.anchor("figure", ox + 51, gy - 28); k.anchor("lostRing", ox + 100, gy - 32);
  k.anchor("foot1", 64.5, mid - 8); k.anchor("point1", 82, mid - 8); k.anchor("feet2", ox + 51, gy - 2);
});

// ================================================================================================ station |||: the world moves
turn("turn.wheel", 160, 54, (k) => {
  // a red TURN sentence on a mirror: it goes round a notch, every turn the sentence holds: before, then after
  const c = k.c, gy = k.gy, mx = 88, m2 = 140;
  speak(c, 8, 40, gy, 0, 20, BEAM.red, "TURN", [mx - 4, gy - 30]);
  mirror(c, mx, gy, 48, -0.5);
  gained(c, mx + 18, gy - 40, 6.2, "TURN", BEAM.red);
  thenArrow(c, 108, gy - 26, 118, 3.4);
  ghost(c, () => mirror(c, m2, gy, 48, -0.5), 0.22);
  mirror(c, m2, gy, 48, 0.3);
  turnArrow(c, m2, gy - 28, 22, -2.3, -1.2);
  k.anchor("mirror", m2, k.gy - 22); k.anchor("cartouche", mx + 18, k.gy - 40);
  k.anchor("turnArc", 136, k.gy - 50);
});
turn("turn.walk", 104, 72, (k) => {
  // KEY. a red sentence gives the statue WALK when the light is read; then, later in the same step, it walks on
  const c = k.c, gy = k.gy;
  speak(c, 8, 28, gy, 0, 18, BEAM.red, "WALK", [50, gy - 22]);
  ghost(c, () => statue(k, 60, gy, 50, 1), 0.2);
  statue(k, 88, gy, 50, 1); moved(c, 70, gy - 26, 9);
  gained(c, 88, gy - 70, 6.6, "WALK", BEAM.red);
  k.anchor("cartouche", 88, k.gy - 70); k.anchor("walker", 88, k.gy - 24);
  k.anchor("ghost", 60, k.gy - 32);
});
turn("turn.portal", 82, 66, (k) => {
  // KEY. what stepped onto a portal this turn is carried to its twin
  const c = k.c, gy = k.gy;
  portalDisc(c, 20, gy, 12); portalDisc(c, 62, gy, 12);
  ghost(c, () => vyse(k, 20, gy, 52, 1, "walk"), 0.2);
  hop(c, 26, gy - 54, 58, gy - 54, 10);
  vyse(k, 62, gy, 52, 1, "stand");
  k.anchor("nearRing", 20, k.gy - 0); k.anchor("twinRing", 62, k.gy - 0);
  k.anchor("figure1", 21, k.gy - 48); k.anchor("arc", 42, k.gy - 64);
});
// ---- jottings, station |||
turn("turn.walkTurn", 64, 46, (k) => {
  // blocked, a walker turns right about and steps the other way
  const c = k.c, gy = k.gy;
  stone(c, 8, gy, 10, 40); stone(c, 8, gy - 40, 12, 5, SAND.shade);
  ghost(c, () => jackal(c, 28, gy, 34, -1, 0.5), 0.2); bump(c, 14, gy - 22, 3);
  jackal(c, 44, gy, 34, 1); moved(c, 30, gy - 16, 6);
  turnArrow(c, 40, gy - 32, 7, Math.PI * 1.1, Math.PI * 1.9);
  k.anchor("turnedWalker", 44, k.gy - 14);
});
turn("turn.barque", 60, 44, (k) => {
  // it sails on one stone every few steps: here, on the third
  const c = k.c, gy = k.gy;
  suns(c, 30, gy - 37, 3, 3);
  for (const x of [20, 40]) stone(c, x, gy, 19, 3.4, SAND.shade);
  ghost(c, () => barque(c, 20, gy - 3.4, 26), 0.2);
  barque(c, 40, gy - 3.4, 26); moved(c, 26, gy - 10, 4);
  k.anchor("boat", 40, k.gy - 8);
});
turn("turn.slideIce", 78, 48, (k) => {
  // pushed ice slides until something stops it
  const c = k.c, gy = k.gy;
  vyse(k, 12, gy, 46, 1, "push");
  ice(c, 50, gy, 14); moved(c, 41, gy - 7, 7);
  rock(c, 67, gy, 16); bump(c, 58, gy - 8, 2.6);
  k.anchor("ice", 50, k.gy - 7);
});
turn("turn.slideFloe", 78, 48, (k) => {
  // on a floe you skid on to the first dry floor
  const c = k.c, gy = k.gy;
  water(k, 4, 52, gy - 5, 5);
  for (const x of [12, 28, 44]) floe(c, x, gy - 5, 14);
  for (const y of [gy - 32, gy - 24, gy - 16]) line(c, [[30, y], [54, y]], rgba(LINE, 0.45), 0.8);
  vyse(k, 64, gy, 46, 1, "stand", { lean: -0.12 });
  k.anchor("floe", 28, k.gy - 5);
});

// ================================================================================================ station ||||: the light again
turn("turn.light2", 232, 60, (k) => {
  // KEY. after the world has moved, the light is read again: the jackal's step breaks the sentence that held the
  // door shut, and the door opens before anything burns or drowns
  const c = k.c, gy = k.gy, h = 8;
  const scene = (ox: number, after: boolean) => {
    const tx = ox + 28, cx = ox + 72, dx = ox + 94, jx = after ? ox + 50 : ox + 9;
    tablet(c, tx, gy, 16, "SHUT");
    beam(c, [[after ? jx + 4 : tx + 8, gy - h], [cx - 8, gy - h]], BEAM.red, 2.4);
    beam(c, [[cx + 8, gy - h], [dx - 13, gy - h]], BEAM.red, 2.4);
    postCrystal(c, cx, gy, h, 18, 0, BEAM.red);
    door(c, dx, gy, 34, !after);
    if (after) { emptyRing(c, dx, gy - 50, 6.6, BEAM.red); jackal(c, jx, gy, 24, 1, 0); }
    else { gained(c, dx, gy - 50, 6.6, "SHUT", BEAM.red); jackal(c, jx, gy, 24, 1); }
  };
  scene(0, false);
  thenArrow(c, 111, gy - 30, 121, 4);
  scene(126, true);
  k.anchor("shutDoor", 94, k.gy - 16); k.anchor("jackal", 176, k.gy - 12); k.anchor("openDoor", 220, k.gy - 16);
  k.anchor("jackal2", 176, k.gy - 14); k.anchor("fadedRing", 220, k.gy - 50);
});

// ================================================================================================ station |||||: heat
turn("turn.heat", 248, 50, (k) => {
  // first, water under a hot coal boils away to steam and the coal goes out; then, all in one sweep, ice beside heat
  // melts, wood beside heat chars to coal, and a cold brazier beside heat catches
  const c = k.c, gy = k.gy;
  water(k, 8, 58, gy - 6, 6);
  coal(c, 33, gy - 5, 16, false);
  c.save(); c.globalAlpha = 0.95; steam(c, 33, gy - 12, 36); c.restore();
  thenArrow(c, 68, gy - 24, 82, 4);
  // the sweep: two hot coals, and beside them what their heat reaches, all changed at once
  ghost(c, () => ice(c, 106, gy, 24), 0.2); water(k, 94, 118, gy - 4, 4);           // ice melts ...
  for (const [x, y] of [[104, gy - 12], [111, gy - 18]]) fo(c, `M${x} ${y - 3}Q${x + 1.6} ${y} ${x} ${y + 1}Q${x - 1.6} ${y} ${x} ${y - 3}Z`, "#cfe8ee", 0.45);
  coal(c, 136, gy, 20, true); heat(c, 136, gy - 15, 12);                               // ... beside a hot coal ...
  ghost(c, () => wood(c, 166, gy, 24), 0.2); coal(c, 166, gy, 18, false);              // ... and wood beside it chars to coal
  coal(c, 198, gy, 20, true); heat(c, 198, gy - 15, 12);
  brazier(c, 226, gy, 30, true);                                                       // a cold brazier beside heat catches
  // "all at once": one red rule over them
  line(c, [[94, gy - 40], [240, gy - 40]], rgba(P.red, 0.7), 0.9);
  for (const x of [94, 240]) line(c, [[x, gy - 40], [x, gy - 36]], rgba(P.red, 0.7), 0.9);
  k.anchor("steam", 33, k.gy - 30); k.anchor("afterScenes", 167, k.gy - 15);
  k.anchor("boil", 33, k.gy - 30); k.anchor("together", 167, k.gy - 40);
});

// ================================================================================================ station ||||||: consequences
turn("turn.grilleBurst", 60, 70, (k) => {
  // a low thing in a grille that grows tall bursts the grille, for good: above, before; below, after
  const c = k.c, gy = k.gy, up = gy - 34;
  bars(c, 14, up, 16, up - 32, 8);
  beetle(c, 14, up, 10, 1);
  line(c, [[0, up + 1.5], [30, up + 1.5]], rgba(LINE, 0.45), 0.6);
  rod(c, [[24, up + 5], [24, up + 15]], P.red, 1.1, 0.45); head(c, 24, up + 17.5, 3.2, Math.PI / 2);
  beetle(c, 42, gy, 26, 1);
  bars(c, 42, gy, 20, 0, 0, true);
  gained(c, 44, gy - 26, 6.6, "TALL", BEAM.red);
  k.anchor("burstBars", 42, k.gy - 12);
});
turn("turn.fireLight", 82, 52, (k) => {
  // KEY. the Eye's light burns what is I and tall in it; a low I under the beam lives
  const c = k.c, gy = k.gy, y = gy - 26;
  eyeStand(c, 12, gy, 16);
  beam(c, [[20, y], [k.W - 2, y]], BEAM.fire, 3.8);
  vyse(k, 42, gy, 46, 1, "fall");
  for (const x of [32, 42, 52]) flame(c, x, gy - 8, 6);
  beetle(c, 68, gy, 14, 1); gained(c, 68, gy - 15, 5.4, "I", BEAM.red);
  k.anchor("burntFigure", 42, k.gy - 8); k.anchor("scarab", 68, k.gy - 8);
  k.anchor("beam", 50, k.gy - 26);
});
turn("turn.steamShield", 64, 58, (k) => {
  // inside a cloud of steam the figure is hidden from the Eye's light, and lives
  const c = k.c, gy = k.gy, y = gy - 26;
  eyeStand(c, 9, gy, 16);
  beam(c, [[17, y], [28, y]], BEAM.fire, 3.8);
  vyse(k, 44, gy, 52, 1, "stand");
  c.save(); c.globalAlpha = 0.72; steam(c, 44, gy + 2, 44); c.restore();
  k.anchor("cloud", 44, k.gy - 22);
});
turn("turn.shadowLid", 88, 66, (k) => {
  // when SHADOW is STOP, a shadow over devouring water is a lid: the figure stands on it; out of the shadow the
  // same water swallows the rock
  const c = k.c, gy = k.gy;
  water(k, 24, 86, gy - 8, 8);
  statue(k, 14, gy, 30, 1);
  shade(c, 24, 54, gy - 8, 3);
  gained(c, 30, gy - 24, 6, "STOP", BEAM.red);
  vyse(k, 44, gy - 10, 46, 1, "stand");
  sinking(c, 56, 88, gy - 8, () => rock(c, 62, gy - 5, 14)); ripples(c, 62, gy - 8);
  croc(c, 80, gy - 6, 18, -1, 0.8);
  gained(c, 80, gy - 22, 6, "DEVOURS", EARTH);
  k.anchor("figure", 44, k.gy - 30); k.anchor("sinkingRock", 62, k.gy - 8);
  k.anchor("figureFeet", 44, k.gy - 10);
});
turn("turn.float", 88, 80, (k) => {
  // what floats is not taken: the figure stands on the devouring water; the plain rock beside it goes under
  const c = k.c, gy = k.gy;
  water(k, 6, 86, gy - 10, 10);
  vyse(k, 26, gy - 11, 46, 1, "stand"); gained(c, 26, gy - 73, 6.6, "FLOAT", BEAM.red);
  sinking(c, 44, 86, gy - 10, () => rock(c, 54, gy - 7, 15)); ripples(c, 54, gy - 10);
  croc(c, 76, gy - 8, 28, -1, 0.8);
  gained(c, 78, gy - 26, 6.2, "DEVOURS", EARTH);
  k.anchor("floater", 26, k.gy - 35); k.anchor("sinkingRock", 54, k.gy - 10);
  k.anchor("floaterFeet", 26, k.gy - 11);
});
turn("turn.becomes", 162, 64, (k) => {
  // last of all, blue light changes what a thing is, for good: the ice becomes a stair, and is still a stair a step
  // later when the light has gone
  const c = k.c, gy = k.gy;
  speak(c, 8, 30, gy, 0, 20, BEAM.blue, "STAIR", [46, gy - 18]);
  ice(c, 60, gy, 30);
  thenArrow(c, 79, gy - 28, 89, 3.4);
  stair(c, 106, gy, 30);
  thenArrow(c, 125, gy - 28, 133, 3.4);
  stair(c, 148, gy, 30);
  suns(c, 70, gy - 56, 1, 3.6); suns(c, 148, gy - 56, 2, 3.6);
  k.anchor("firstStair", 106, k.gy - 12); k.anchor("secondStair", 148, k.gy - 12);
});
turn("turn.becomesTorch", 96, 52, (k) => {
  // a thing that blue light makes a torch (the rock's ghost is where it stood) shines on the way the light was going
  const c = k.c, gy = k.gy;
  speak(c, 8, 28, gy, 0, 18, BEAM.blue, "TORCH", [52, gy - 16]);
  ghost(c, () => rock(c, 56, gy, 22), 0.22);
  torch(c, 56, gy, 44);
  beam(c, [[63, gy - 38], [94, gy - 38]], mixHex(BEAM.white, WALL, 0.15), 2.6);
  k.anchor("torchFlame", 56, k.gy - 40);
  k.anchor("crystalTip", 36, k.gy - 12);
});
// ---- jottings, station ||||||
turn("turn.devour", 66, 40, (k) => {
  // devouring water swallows whatever ends the step in it
  const c = k.c, gy = k.gy;
  ghost(c, () => rock(c, 10, gy, 15), 0.25); moved(c, 24, gy - 8, 5);
  water(k, 22, 64, gy - 10, 10);
  sinking(c, 22, 64, gy - 10, () => rock(c, 34, gy - 6, 15)); ripples(c, 34, gy - 10);
  croc(c, 54, gy - 8, 22, -1, 0.9);
  gained(c, 56, gy - 24, 6.2, "DEVOURS", EARTH);
  k.anchor("rock", 34, k.gy - 10);
});
turn("turn.devourSpent", 70, 48, (k) => {
  // having eaten, the water is used up: dry floor is left, and he walks over it
  const c = k.c, gy = k.gy;
  water(k, 4, 22, gy - 10, 10); water(k, 48, 66, gy - 10, 10);
  fo(c, `M22 ${gy}V${gy - 2}H48V${gy}Z`, SAND.lit, 0.6);
  vyse(k, 35, gy - 2, 46, 1, "walk"); moved(c, 23, gy - 26, 6);
  k.anchor("dryFloor", 35, k.gy - 1);
});
turn("turn.deadly", 86, 42, (k) => {
  // with I, sharing a place with something deadly is death: the scarab comes onto him and he falls
  const c = k.c, gy = k.gy;
  vyse(k, 48, gy, 44, 1, "fall");
  ghost(c, () => beetle(c, 78, gy, 15, -1), 0.25);
  beetle(c, 60, gy, 15, -1); moved(c, 70, gy - 4, 4);
  gained(c, 60, gy - 26, 6.6, "DEADLY", BEAM.red);
  k.anchor("fallen", 44, k.gy - 6);
});
turn("turn.peel", 60, 40, (k) => {
  // without STOP, a casing stone cracks away
  const c = k.c, gy = k.gy;
  casing(c, 22, gy, 26, true); lost(c, 22, gy - 36, 6.6, "STOP", BEAM.green);
  for (const [x, y, r, a] of [[42, gy - 1, 4, 0.2], [50, gy - 2, 3.4, -0.4], [56, gy - 1, 3, 0.6], [46, gy - 7, 2.6, 1]]) {
    c.save(); c.translate(x, y); c.rotate(a); fo(c, `M${-r} 0L${-r * 0.2} ${-r}L${r} ${-r * 0.3}L${r * 0.6} ${r * 0.3}Z`, "#f1ead8", 0.5); c.restore();
  }
  k.anchor("cracked", 22, k.gy - 14);
});

turn("turn.light3", 124, 58, (k) => {
  // KEY. something melted, so the light is read once more before the weighing: the ice that stopped the beam has
  // melted beside a hot coal into low water, and the beam runs on over it and names the statue behind
  const c = k.c, gy = k.gy;
  speak(c, 8, 28, gy, 0, 18, BEAM.red, "PUSH", [94, gy - 18]);
  ghost(c, () => ice(c, 54, gy, 22), 0.2); water(k, 43, 65, gy - 4, 4);
  coal(c, 74, gy, 14, true); heat(c, 74, gy - 9, 8);
  statue(k, 104, gy, 40, -1);
  gained(c, 104, gy - 59, 6.6, "PUSH", BEAM.red);
  k.anchor("meltedIce", 54, k.gy - 4); k.anchor("statue", 104, k.gy - 20);
  k.anchor("coal", 74, k.gy - 6); k.anchor("cartouche", 104, k.gy - 59);
});
turn("turn.echoTick", 94, 72, (k) => {
  // at the very end of the turn, what an echo remembers fades by one: of its three lamps, one goes out each turn
  const c = k.c, gy = k.gy;
  statue(k, 22, gy, 44, 1);
  gained(c, 22, gy - 62, 6.6, "WALK", BEAM.red);
  c.strokeStyle = rgba(P.red, 0.5); c.lineWidth = 0.7;
  for (const r of [10, 13]) for (const a of [0, Math.PI]) { c.beginPath(); c.arc(22, gy - 62, r, a - 0.9, a + 0.9); c.stroke(); }
  for (let i = 0; i < 3; i++) { stone(c, 54 + i * 15, gy, 12, 6, SAND.shade); lamp(c, 53 + i * 15, gy - 6, 9, i < 2); }
  { const sx = 82, sy = gy - 40; c.save(); c.beginPath(); c.rect(sx - 12, sy - 12, 24, 12); c.clip(); disc(c, sx, sy, 5, P.red, 0.6); c.restore(); line(c, [[sx - 10, sy], [sx + 10, sy]], LINE, 0.7); }
  k.anchor("lamps", 68, k.gy - 10); k.anchor("statue", 22, k.gy - 20);
  k.anchor("sun", 82, k.gy - 42); k.anchor("outLamp", 83, k.gy - 10); k.anchor("cartouche", 22, k.gy - 62);
});

// ================================================================================================ station |||||||: judgment
/** The scales: a post, a level beam, a pan at each end with a sign lying in it, I and UP. */
function scales(c: C, px: number, by: number, foot: number, arm: number, s: number) {
  fo(c, `M${px - 2.2 * s} ${foot}V${by}H${px + 2.2 * s}V${foot}Z`, P.gold, 0.6);
  fo(c, `M${px - 9 * s} ${foot}V${foot - 4 * s}H${px + 9 * s}V${foot}Z`, SAND.shade, 0.6);
  disc(c, px, by - 3.4 * s, 3.2 * s, P.gold, 0.6);
  rod(c, [[px - arm, by], [px + arm, by]], P.gold, 2 * s, 0.5);
  for (const [d, sign] of [[-1, "I"], [1, "UP"]] as [number, Sign][]) {
    const x = px + d * arm, py = by + 26 * s;
    line(c, [[x, by], [x - 8 * s, py]], LINE, 0.6); line(c, [[x, by], [x + 8 * s, py]], LINE, 0.6);
    bareSign(c, x, py - 6 * s, 11 * s, sign);
    fo(c, `M${x - 11 * s} ${py}Q${x} ${py + 7 * s} ${x + 11 * s} ${py}Z`, P.gold, 0.6);
  }
}
turn("turn.judgment", 150, 120, (k) => {
  // KEY. last of all, the weighing: something with I shares a place with something with UP, and the room is won
  const c = k.c, gy = k.gy;
  scales(c, 76, gy - 84, gy, 30, 1);
  MURAL.person(k.g, 16, gy, 84, 1, { legs: "stand", arms: "write", head: "ibis", kilt: P.white, skin: P.skin, w: 0, seed: 5 });
  stair(c, 128, gy, 40);
  vyse(k, 136, gy - 35, 52, 1, "raise");
  gained(c, 122, gy - 14, 6, "UP", EARTH);
  k.anchor("pans", 76, k.gy - 58); k.anchor("stair", 124, k.gy - 12);
  k.anchor("manI", 137, k.gy - 65);
});
turn("turn.judgmentAny", 92, 98, (k) => {
  // KEY. any I and any UP will do: here a scarab with I has reached the stair, and the room is won
  const c = k.c, gy = k.gy;
  scales(c, 46, gy - 92, gy - 66, 30, 0.9);
  stair(c, 52, gy, 44);
  beetle(c, 61, gy - 38, 15, 1); gained(c, 61, gy - 53, 6, "I", BEAM.red);
  gained(c, 36, gy - 14, 6, "UP", EARTH);
  k.anchor("scarab", 61, k.gy - 40); k.anchor("stair", 52, k.gy - 15);
  k.anchor("scarabI", 61, k.gy - 53);
});
