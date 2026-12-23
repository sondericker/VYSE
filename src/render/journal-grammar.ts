// The journal murals: the grammar (the stack, and the granite band). Painters register into PANELS (src/render/journal-kit.ts).
//
// The stack is read from the bottom up: each course is applied after the one under it, so where two courses disagree
// over one thing, the higher (later) course wins. Every panel paints ONE idea, cause before effect, with its things
// large and drawn as the rooms draw them. Where two sentences disagree, the crystals carry red strokes for the order
// they are read in (| first, || after), and the cartouche over the thing shows how it ended, ringed in the colour of
// light that decided it: whole where a quality was given, chiselled out where it was taken, re-cut in gold where MUST
// put it back over the scar. The one who is I is an Egyptian wearing the I cartouche (the kit's vyse()).
//
// Each panel is a jigsaw piece of one continuous wall: everything stands on the course's ground (k.gy), nothing is
// framed, the key action keeps clear of the piece's outer edge, and a calm corner is left for VYSE's notes.
import { BEAM, mixHex, rgba } from "./theme";
import { MURAL } from "./mural";
import { SLOT_BY_ID } from "../ui/journal-order";
import { drawSign } from "./pieces";
import type { Sign } from "../core/words";
import { NOTE_BAND, isJotting, EARTH, GILT, LINE, MUSTR, P, SAND, TAU, back, beam, braid, brazier, bump, cartoucheAt, carving, casing, coal, croc, crystal, disc, djed, door, echoRings, egyptian, fo, gained, ghost, heat, icon, legs, line, lost, moved, numeral, paint, pulseX, recut, rock, rod, sand, speaker, stair, star, statue, sun, tablet, thenArrow, turnStela, vyse, walker, water } from "./journal-kit";
import type { K, Noun } from "./journal-kit";
import * as KIT from "./journal-kit";
type C = CanvasRenderingContext2D;

// ------------------------------------------------------------------------------------------------ local pieces
/** A row of cartouches centred on x at height y: what a thing is, each ringed in the colour that gave it. */
function names(c: C, x: number, y: number, r: number, signs: Sign[], col: string, gap = r * 1.75) {
  signs.forEach((s, i) => gained(c, x + (i - (signs.length - 1) / 2) * gap, y, r, s, col));
}
/** A cartouche with nothing in it: a thing that, by nature, is nothing at all. */
function blank(c: C, x: number, y: number, r: number, col: string) { cartoucheAt(c, x, y, r, col); }
/** A cartouche whose sign is there but silent, faint, as a sentence that is not in force leaves it. */
function silent(c: C, x: number, y: number, r: number, s: Sign) {
  ghost(c, () => cartoucheAt(c, x, y, r, P.grey), 0.55);
  ghost(c, () => drawSign(c, s, x, y, r * 1.35, "#2a1a0c"), 0.22);
}
/** A thin stem from a cartouche down to what it names. */
function stem(c: C, x: number, y0: number, y1: number) { line(c, [[x, y0], [x, y1]], rgba(LINE, 0.45), 0.5); }
/** The noun SHADOW on a tablet: a flat black silhouette lying in a cartouche (the kit has no picture for it). */
function shadowTablet(c: C, x: number, gy: number, s: number) {
  fo(c, `M${x - s / 2} ${gy}V${gy - s}H${x + s / 2}V${gy}Z`, SAND.face, 0.7);
  c.fillStyle = SAND.lit; c.fillRect(x - s / 2 + 0.4, gy - s + 0.4, s - 0.8, s * 0.1);
  fo(c, `M${x - s * 0.3} ${gy - s * 0.5}a${s * 0.3} ${s * 0.38} 0 1 0 ${s * 0.6} 0a${s * 0.3} ${s * 0.38} 0 1 0 ${-s * 0.6} 0Z`, P.white, 0.55);
  c.fillStyle = LINE; c.fillRect(x - s * 0.3, gy - s * 0.1, s * 0.6, 0.7);
  fo(c, `M${x - s * 0.2} ${gy - s * 0.32}L${x + s * 0.06} ${gy - s * 0.32}L${x + s * 0.2} ${gy - s * 0.7}L${x - s * 0.02} ${gy - s * 0.7}Z`, "#2a2230", 0);
}
/** A sentence about a noun, as the rooms set it out on the floor: the noun at the crystal's tip (left), the sign at
 *  its base (right), the light between. For SHADOW, whose tablet the kit does not have. */
function shadowSentence(c: C, x: number, gy: number, w: number, s: number, col: string, obj: Sign) {
  const by = gy - s * 0.5;
  beam(c, [[x + s, by], [x + w - s, by]], col, s * 0.2);
  shadowTablet(c, x + s / 2, gy, s);
  tablet(c, x + w - s / 2, gy, s, obj);
  crystal(c, x + w / 2, by, Math.min(w * 0.34, s * 1.4), Math.PI, col);
}
/** A sentence spoken by touch (the kit's speaker), its order of reading (| first, || after) cut in red under its
 *  tablet, where it stays clear of the panel's top edge. */
function said(c: C, x: number, y: number, col: string, sign: Sign, tx: number, ty: number, n: number, s = 11) {
  speaker(c, x, y, col, sign, tx, ty, { s }); void n; // strokes now mean stages only: no layer-order numeral
}
/** A sentence about a noun standing on the floor: noun tablet at the tip (left), sign at the base (right). */
function nounSentence(c: C, x: number, gy: number, w: number, s: number, subj: Noun, col: string, obj: Sign, n?: number) {
  const by = gy - s * 0.5;
  beam(c, [[x + s, by], [x + w - s, by]], col, s * 0.2);
  tablet(c, x + s / 2, gy, s, subj); tablet(c, x + w - s / 2, gy, s, obj);
  crystal(c, x + w / 2, by, Math.min(w * 0.34, s * 1.4), Math.PI, col);
  void n; // strokes now mean stages only: no layer-order numeral
}
/** A yellow crystal's light: yellow, its heart red on an even turn (it counts as IS), green on an odd one. */
function pulseBeam(c: C, pts: number[][], even: boolean) {
  line(c, pts, LINE, 3.6); line(c, pts, BEAM.yellow, 2.5); line(c, pts, even ? BEAM.red : BEAM.green, 0.9);
}
/** A yellow crystal at (cx, cy), its tip turned to (tx, ty), the PUSH tablet at its base; its light, in the beat's
 *  colour, straight to the target; the braid of its beat running from it to the panel's edge at by. */
function pulseSpeaker(c: C, cx: number, cy: number, tx: number, ty: number, even: boolean, by: number) {
  const L = 20, s = 11, a = Math.atan2(ty - cy, tx - cx), ca = Math.cos(a), sa = Math.sin(a);
  braid(c, cx, Math.min(cy, by), Math.max(cy, by));
  const bk = L / 2 + s / 2 / Math.max(Math.abs(ca), Math.abs(sa)) + 1.2;
  tablet(c, cx - ca * bk, cy - sa * bk + s / 2, s, "PUSH");
  pulseBeam(c, [[cx + (ca * L) / 2, cy + (sa * L) / 2], [tx, ty]], even);
  crystal(c, cx, cy, L, a, BEAM.yellow);
}
/** Where a pulse panel's crystal stands, in its own units: on the braid's line if the layout allows. */
function pulseAt(id: string, fallback: number, lo: number, hi: number) {
  const r = SLOT_BY_ID.get(id)?.rect; const x = r ? pulseX() - r.x : fallback;
  return Math.max(lo, Math.min(hi, x));
}

// ------------------------------------------------------------------------------------------------ fitting
// Each panel is drawn in its own small box, w x h, its ground at y = h, and the box is fitted into the part of the
// panel the art may use: below the band left calm for VYSE's notes (NOTE_BAND of its height), above its ground, and
// clear of the outer 6% each side where the jigsaw tabs bite. Sizes follow the slot, whatever the layout gives it.
const BAND = NOTE_BAND;
interface Fit { s: number; ox: number; oy: number }
const bandOf = (id: string): number => (KIT as { noteBand?: (id: string) => number }).noteBand?.(id) ?? BAND;
function fitOf(k: K, w: number, h: number): Fit {
  const top = k.H * (isJotting(k.id) ? Math.min(0.25, bandOf(k.id)) : bandOf(k.id)), bot = k.gy, L = k.W * 0.06, R = k.W * 0.94;
  const s = Math.min((R - L) / w, (bot - top) / h);
  return { s, ox: (L + R) / 2 - (s * w) / 2, oy: bot - s * h };
}
/** Paint f in a w x h box fitted into the panel's art area. k.anchor takes the box's own units. */
function art(k: K, w: number, h: number, f: (k: K) => void, m = fitOf(k, w, h)) {
  const c = k.c;
  c.save(); c.translate(m.ox, m.oy); c.scale(m.s, m.s);
  f({ ...k, W: w, H: h, gy: h, x0: 0, x1: w, y0: 0, anchor: (n, x, y) => k.anchor(n, m.ox + x * m.s, m.oy + y * m.s) });
  c.restore();
}
/** The art area's shape for this panel, so a design can be laid out to fill it: [w, h] with h fixed. */
function areaW(k: K, h: number) { return ((k.W * 0.88) / (k.gy - k.H * bandOf(k.id))) * h; }

// ------------------------------------------------------------------------------------------------ 1 NATURE (KEY)
paint("grammar.nature", (K0) => art(K0, Math.max(300, areaW(K0, 41)), 41, (k) => {
  // with no light on anything, each thing is only what its kind is: over each, its name-rings in the earth colour
  // of nature. The person, by nature, is nothing at all: an empty ring (I comes only from words).
  const c = k.c, h = k.gy, r = 5, n = 7, st = (k.W - 40) / (n - 1), X = (i: number) => 20 + i * st;
  const over = (x: number, y: number, s: Sign[]) => names(c, x, y, r, s, EARTH, r * 2.2);
  egyptian(k, X(0), h, 38, 1, { legs: "stand", arms: "down", head: "wig", kilt: P.white, seed: 5, w: 0 });
  blank(c, X(0) + 13, h - 30, r, EARTH); k.anchor("figure", X(0), h - 20); k.anchor("emptyOval", X(0) + 13, h - 30);
  rock(c, X(1), h, 26); over(X(1), h - 26, ["STOP"]);
  tablet(c, X(2), h, 17, "SCARAB"); over(X(2), h - 25, ["STOP", "PUSH"]);
  coal(c, X(3), h, 24); heat(c, X(3), h - 15, 7); over(X(3), h - 31, ["STOP", "PUSH", "HOT"]);
  brazier(c, X(4), h, 24, true); over(X(4), h - 35, ["STOP", "HOT", "GLOW"]);
  sand(c, X(5), h, 30, 9); over(X(5), h - 18, ["PUSH"]);
  walker(k, X(6), h, 38, -1); names(c, X(6) - 23, h - 31, 4.6, ["STOP", "WALK", "DEADLY"], EARTH, 4.6 * 2.1);
  k.anchor("row", (X(1) + X(5)) / 2, h - 30);
}));

// ------------------------------------------------------------------------------------------------ 2 IS (narrow)
paint("grammar.is", (K0) => art(K0, 100, 38, (k) => {
  // red light adds a quality on top of nature: the rock (STOP by nature) is told PUSH, and it can be pushed
  const c = k.c, h = k.gy, rx = 44;
  speaker(c, 9, h - 27, BEAM.red, "PUSH", rx - 9, h - 10, { s: 9 });
  rock(c, rx, h, 24);
  gained(c, rx - 6, h - 27, 4.4, "STOP", EARTH); gained(c, rx + 5, h - 27, 4.4, "PUSH", BEAM.red);
  k.anchor("cartouche", rx, h - 27); k.anchor("rock", rx, h - 8);
  back(c, rx - 14, h - 3, rx - 24, 2.8);
  vyse(k, rx + 30, h, 34, -1, "push");
}));
paint("grammar.carved", (K0) => art(K0, 100, 38, (k) => {
  // a sentence cut in the floor counts just as red light does, light or none: STATUE IS WALK, and the statue walks
  const c = k.c, h = k.gy;
  carving(c, 6, h, 88, 8, "STATUE", BEAM.red, "WALK"); k.anchor("slab", 50, h - 4);
  statue(k, 46, h - 8, 30, 1); moved(c, 36, h - 20, 7);
  gained(c, 70, h - 26, 4.6, "WALK", EARTH);
}));
paint("grammar.buried", (K0) => art(K0, 134, 38, (k) => {
  // sand heaped over a floor carving silences it: DOOR IS SHUT is buried, and the door stands open
  const c = k.c, h = k.gy, dx = 100;
  carving(c, 6, h, 58, 8, "DOOR", BEAM.red, "SHUT");
  sand(c, 35, h - 1, 30, 13); sand(c, 44, h - 1, 18, 8); k.anchor("sand", 36, h - 6);
  door(c, dx, h, 34, false); k.anchor("door", dx, h - 16);
  vyse(k, dx + 1, h, 27, 1, "walk"); moved(c, dx - 7, h - 14, 5);
  silent(c, dx + 25, h - 28, 4.4, "SHUT");
}));
paint("grammar.standStill", (K0) => art(K0, 110, 38, (k) => {
  // a tablet can always be pushed by nature; one told it is solid, and not told it can be pushed, stands still
  const c = k.c, h = k.gy, tx = 52;
  speaker(c, 10, h - 26, BEAM.red, "STOP", tx - 6, h - 12, { s: 9 });
  tablet(c, tx, h, 18, "SCARAB");
  gained(c, tx - 6, h - 28, 4.2, "PUSH", EARTH); gained(c, tx + 5, h - 28, 4.2, "STOP", BEAM.red);
  vyse(k, tx + 26, h, 34, -1, "push", { lean: -0.2 }); bump(c, tx + 11, h - 11, 3);
}));
paint("grammar.shadow", (K0) => art(K0, 172, 38, (k) => {
  // a shadow is a thing too, and a sentence about SHADOW names every shadow: told it is solid, the shadow is a wall
  const c = k.c, h = k.gy;
  brazier(c, 14, h, 20, true);
  statue(k, 40, h, 32, 1);
  fo(c, `M46 ${h}L124 ${h}L128 ${h - 5}L50 ${h - 5}Z`, "#2a2230", 0.6);
  shadowSentence(c, 56, h - 22, 58, 9, BEAM.red, "STOP"); k.anchor("tablets", 85, h - 27);
  gained(c, 90, h - 11, 4.2, "STOP", BEAM.red);
  vyse(k, 148, h, 34, -1, "walk", { lean: -0.12 }); bump(c, 131, h - 5, 3); k.anchor("bump", 131, h - 6);
}));

// ---- PULSES: the yellow braid runs up the wall from this panel's crystal to its twin's, so the crystal stands on
// the braid's line (book x pulseX()), and the braid is painted in the panel's own units, past the fitted box.
function pulsePanel(K0: K, id: string, w: number, h: number, even: boolean, f: (k: K, cx: number) => void) {
  const m = fitOf(K0, w, h), r = SLOT_BY_ID.get(id)?.rect;
  const px = r ? pulseX() - r.x : K0.W * 0.4;
  const cx = Math.max(24, Math.min(w - 50, (px - m.ox) / m.s)), cy = h - 28;
  const bx = m.ox + cx * m.s, by = m.oy + cy * m.s;
  braid(K0.c, bx, even ? 0 : by, even ? by : K0.H);
  art(K0, w, h, (k) => f(k, cx), m);
}
paint("grammar.pulseIs", (K0) => pulsePanel(K0, "grammar.pulseIs", 172, 38, true, (k, cx) => {
  // yellow, on an even step (||), counts as red: this step the rock can be pushed
  const c = k.c, h = k.gy, rx = cx + 30;
  turnStela(c, 10, h, 2, 30, 13); k.anchor("stela", 10, h - 15);
  pulseSpeaker(c, cx, h - 28, rx - 7, h - 12, true, h - 28); k.anchor("yellowCrystal", cx, h - 28);
  rock(c, rx, h, 24); back(c, rx - 15, h - 3, rx - 25, 2.8);
  gained(c, rx, h - 27, 4.6, "PUSH", BEAM.yellow);
  vyse(k, rx + 30, h, 36, -1, "push");
}));
paint("grammar.pulseIsNot", (K0) => pulsePanel(K0, "grammar.pulseIsNot", 92, 58, false, (k, cx) => {
  // and on an odd step (|||) it counts as green: this step the rock cannot be pushed
  const c = k.c, h = k.gy, rx = cx + 18;
  turnStela(c, 8, h, 3, 28, 12); k.anchor("stela", 8, h - 14);
  pulseSpeaker(c, cx, h - 28, rx - 6, h - 12, false, h - 28);
  rock(c, rx, h, 22);
  lost(c, rx, h - 30, 4.8, "PUSH", BEAM.yellow); k.anchor("scar", rx, h - 30);
  vyse(k, rx + 22, h, 38, -1, "push"); bump(c, rx + 11, h - 11, 3);
}));

// ------------------------------------------------------------------------------------------------ 3 ECHO
paint("grammar.echo", (K0) => art(K0, Math.max(290, areaW(K0, 37)), 37, (k) => {
  // a thing that is ECHO keeps what red light gave it for three more steps after the beam breaks, then loses it.
  // I: a red sentence lights the rock: PUSH (and the rock is ECHO); he pushes it. II: a block is pushed into the
  // beam and breaks it, but the rock remembers PUSH, three rings; III, IV: two rings, one; V: none, and it stays.
  const c = k.c, h = k.gy, S = 35, r = 4.4, cy = h - 31, st = (k.W - 72 - 16) / 4;
  for (let i = 0; i < 5; i++) {
    const x = 42 + i * st + (i ? 16 : 0); // the beat where the beam breaks gets more room
    if (i) thenArrow(c, x - 30, h - 34, x - 22, 2.6);
    rock(c, x, h, 18);
    if (i === 0) {
      speaker(c, x - 34, h - 16, BEAM.red, "PUSH", x - 9, h - 8, { s: 7 });
      gained(c, x - 9, cy, r, "PUSH", BEAM.red); gained(c, x + 1, cy, r, "ECHO", BEAM.red);
      k.anchor("firstBeat", x - 10, h - 12);
    } else if (i === 1) {
      // the beam broken: a block stands in it now, and its light stops there
      speaker(c, x - 34, h - 18, BEAM.red, "PUSH", x - 22, h - 12, { s: 7 });
      fo(c, `M${x - 22} ${h}V${h - 14}H${x - 17.5}V${h}Z`, SAND.face, 0.6);
    }
    if (i > 0 && i < 4) { gained(c, x - 4, cy, r, "PUSH", BEAM.red); echoRings(c, x - 4, cy, r * 1.05, 4 - i); }
    if (i === 4) { silent(c, x - 4, cy, r, "PUSH"); k.anchor("lastBeat", x - 4, cy); }
    if (i < 4) { vyse(k, x + 21, h, S, -1, "push"); back(c, x - 11, h - 3, i === 1 ? x - 16 : x - 18, 2.4); }
    else { vyse(k, x + 21, h, S, -1, "push", { lean: -0.2 }); bump(c, x + 10, h - 9, 2.8); }
  }
}));

// ------------------------------------------------------------------------------------------------ 4 IS NOT
paint("grammar.isnot.carved", (K0) => art(K0, 126, 58, (k) => {
  // the floor carving says doors are shut (|); green says DOORS are not (||): green is read later, and every door
  // stands open. (An open door is low and light passes over it, so green names doors by their noun, not by touch.)
  const c = k.c, h = k.gy, dx = 96;
  carving(c, 4, h, 58, 9, "DOOR", BEAM.red, "SHUT"); k.anchor("slab", 33, h - 5);
  nounSentence(c, 4, h - 28, 58, 10, "DOOR", BEAM.green, "SHUT", 2);
  door(c, dx, h, 40, false); k.anchor("door", dx, h - 20);
  vyse(k, dx + 1, h, 30, 1, "walk"); moved(c, dx - 7, h - 15, 5);
  lost(c, dx, h - 50, 5, "SHUT", BEAM.green);
}));
paint("grammar.isnot.is", (K0) => art(K0, Math.max(150, areaW(K0, 58)), 58, (k) => {
  // red light says the rock can be pushed (|); green says it cannot (||); green is read after red, and the rock stays
  const c = k.c, h = k.gy, rx = k.W * 0.6;
  said(c, 12, h - 24, BEAM.red, "PUSH", rx - 14, h - 9, 1, 10);
  said(c, 12, h - 54, BEAM.green, "PUSH", rx - 10, h - 22, 2, 10);
  k.anchor("redStroke", 12, h - 24 + 15.5); k.anchor("greenStroke", 12, h - 54 + 15.5);
  rock(c, rx, h, 36);
  lost(c, rx, h - 44, 5.8, "PUSH", BEAM.green); k.anchor("scar", rx, h - 44);
  vyse(k, rx + 36, h, 50, -1, "push"); bump(c, rx + 19, h - 18, 3.6);
}));
paint("grammar.isnot.nature", (K0) => art(K0, Math.max(110, areaW(K0, 58)), 58, (k) => {
  // green reaches all the way down to what a thing is by nature: the rock is solid no more, and he walks into it
  const c = k.c, h = k.gy, rx = k.W * 0.48;
  speaker(c, 12, h - 50, BEAM.green, "STOP", rx - 14, h - 20, { s: 10 });
  rock(c, rx, h, 38);
  vyse(k, rx + 8, h, 48, -1, "walk"); moved(c, rx + 22, h - 24, 8, -1); k.anchor("figure", rx + 8, h - 24);
  lost(c, rx + 30, h - 46, 5.4, "STOP", BEAM.green); k.anchor("scar", rx + 30, h - 46);
}));
paint("grammar.isnot.echo", (K0) => art(K0, 90, 58, (k) => {
  // his FLOAT still lingers, one ring left (|); green is read after the echo (||), and the river has him
  const c = k.c, h = k.gy, vx = 44;
  said(c, 9, h - 54, BEAM.green, "FLOAT", vx - 6, h - 30, 2, 9);
  water(k, 4, 86, h - 9, 9); k.anchor("water", 20, h - 4);
  vyse(k, vx, h + 9, 34, 1, "raise"); croc(c, vx + 18, h - 6, 24, -1, 0.7);
  water(k, 4, 86, h - 5, 5);
  lost(c, vx + 24, h - 40, 4.8, "FLOAT", BEAM.green); echoRings(c, vx + 24, h - 40, 5, 1); k.anchor("echoRings", vx + 24, h - 40);

}));

// ------------------------------------------------------------------------------------------------ 5 GIVES / TAKES
paint("grammar.gives", (K0) => art(K0, Math.max(220, areaW(K0, 48)), 48, (k) => {
  // magenta: the thing at the crystal's tip (the coal) gives the thing at its base (the rock) all it is by now. Green
  // took the coal's PUSH first (|), so the rock gets the coal's heat, not that (||). He burns his hands on the rock.
  const c = k.c, h = k.gy, W = k.W, cx = W * 0.2, mx = W * 0.48, rx = W * 0.74;
  said(c, 12, h - 44, BEAM.green, "PUSH", cx - 10, h - 14, 1, 9);
  coal(c, cx, h, 28); heat(c, cx, h - 18, 10);
  gained(c, cx - 6, h - 38, 4.6, "HOT", EARTH); lost(c, cx + 6, h - 38, 4.6, "PUSH", BEAM.green); k.anchor("coalOvals", cx, h - 38);
  beam(c, [[cx + 13, h - 10], [mx - 14, h - 28]], BEAM.magenta, 2.4); beam(c, [[mx + 14, h - 28], [rx - 12, h - 13]], BEAM.magenta, 2.4);
  crystal(c, mx, h - 28, 28, Math.PI, BEAM.magenta); k.anchor("crystal", mx, h - 28);
  k.anchor("point", mx - 14, h - 28); k.anchor("foot", mx + 14, h - 28);
  rock(c, rx, h, 30); heat(c, rx, h - 20, 10);
  gained(c, rx, h - 40, 5, "HOT", BEAM.magenta); k.anchor("rock", rx, h - 10); k.anchor("rockCartouche", rx, h - 40);
  vyse(k, rx + 38, h, 44, -1, "recoil");
  for (const [x, y] of [[rx + 20, h - 32], [rx + 23, h - 25]]) line(c, [[x, y], [x + 4, y - 2.5]], P.red, 0.7);
}));
paint("grammar.givesBack", (K0) => art(K0, 130, 50, (k) => {
  // green took PUSH from the rock (|); the scarab, at the magenta crystal's tip, gives the rock all it is (||), and
  // GIVES is read after IS NOT: PUSH is cut back over the scar, and the rock moves
  const c = k.c, h = k.gy, rx = 78;
  said(c, 10, h - 22, BEAM.green, "PUSH", rx - 10, h - 8, 1, 9);
  MURAL.scarab(k.g, 14, h - 40, 14, 1, 0.5);
  beam(c, [[22, h - 40], [28, h - 40]], BEAM.magenta, 2); beam(c, [[46, h - 40], [rx - 6, h - 16]], BEAM.magenta, 2);
  crystal(c, 37, h - 40, 18, Math.PI, BEAM.magenta);
  rock(c, rx, h, 22); back(c, rx - 14, h - 3, rx - 22, 2.6);
  recut(c, rx, h - 30, 4.8, "PUSH", BEAM.magenta);
  vyse(k, rx + 24, h, 36, -1, "push");
}));
paint("grammar.takes", (K0) => art(K0, Math.max(220, areaW(K0, 48)), 48, (k) => {
  // cyan: the thing at the crystal's tip (the rock) takes all the thing at its base (the jackal) is, and keeps it.
  // Before: the jackal strides, the rock lies still. After: the jackal is stripped and stands; the rock walks off.
  const c = k.c, h = k.gy, W = k.W;
  walker(k, 26, h, 40, 1); moved(c, 15, h - 20, 7); k.anchor("jackal", 26, h - 20);
  gained(c, 44, h - 34, 4.6, "WALK", EARTH);
  rock(c, 66, h, 20);
  thenArrow(c, W * 0.33, h - 22, W * 0.33 + 16, 4);
  const jx = W * 0.5;
  egyptian(k, jx, h, 40, 1, { legs: "stand", arms: "down", head: "jackal", skin: mixHex(P.black, P.blue, 0.3), kilt: P.gold, w: 0, seed: 11 });
  lost(c, jx + 18, h - 34, 4.6, "WALK", BEAM.cyan); k.anchor("jackalCartouche", jx + 18, h - 34);
  const kx = W * 0.68, rx = W * 0.88;
  beam(c, [[jx + 8, h - 26], [kx - 12, h - 22]], BEAM.cyan, 2.2); beam(c, [[kx + 12, h - 22], [rx - 10, h - 11]], BEAM.cyan, 2.2);
  crystal(c, kx, h - 22, 24, 0.1, BEAM.cyan);
  k.anchor("point", kx + 12 * Math.cos(0.1), h - 22 + 12 * Math.sin(0.1)); k.anchor("foot", kx - 12 * Math.cos(0.1), h - 22 - 12 * Math.sin(0.1));
  rock(c, rx, h - 3, 22); legs(c, rx, h, 11); moved(c, rx - 15, h - 12, 7); k.anchor("rock", rx, h - 10);
  gained(c, rx, h - 32, 4.8, "WALK", BEAM.cyan); k.anchor("rockCartouche", rx, h - 32);
}));

// ------------------------------------------------------------------------------------------------ 7 MUST, the capstone
paint("grammar.must", (K0) => art(K0, Math.max(130, areaW(K0, 50)), 50, (k) => {
  // white is read last of all, over everything: the statue's STOP, given by red (|), taken by green (||), is cut
  // back in gold by white (|||). He pushes, and it does not move.
  const c = k.c, h = k.gy, W = k.W, cx = 16, sx = W * 0.5;
  rod(c, [[cx, h - 2], [cx, h - 44]], P.gold, 1, 0.4);
  [[gained, BEAM.red], [lost, BEAM.green], [recut, MUSTR]].forEach(([f, col], i) => {
    const y = h - 9 - i * 15;
    (f as typeof gained)(c, cx, y, 5, "STOP", col as string);
  });
  k.anchor("cartouches", cx, h - 24); k.anchor("goldCartouche", cx, h - 39);
  line(c, [[cx + 6, h - 39], [sx - 8, h - 34]], rgba(GILT.shade, 0.8), 0.6);
  statue(k, sx, h, 44, 1);
  vyse(k, sx + 36, h, 44, -1, "push", { lean: -0.4 }); bump(c, sx + 14, h - 22, 3.2); k.anchor("bump", sx + 14, h - 22);
}), { capstone: true });
paint("grammar.mustBeatsNot", (K0) => art(K0, 104, 50, (k) => {
  // green says the statue may not walk (|); white says it must (||); white is read last of all, and it strides
  const c = k.c, h = k.gy, sx = 74;
  said(c, 8, h - 20, BEAM.green, "WALK", sx - 12, h - 14, 1, 9);
  said(c, 8, h - 47, BEAM.white, "WALK", sx - 10, h - 26, 2, 9); k.anchor("crystals", 24, h - 30);
  statue(k, sx, h, 40, 1); moved(c, sx - 11, h - 18, 7); k.anchor("statue", sx, h - 18);
  recut(c, sx + 16, h - 42, 4.8, "WALK", MUSTR);
}), { capstone: true });
paint("grammar.law", (K0) => art(K0, Math.max(232, areaW(K0, 51)), 51, (k) => {
  // a white sentence left standing in the floor's map room, the room of the star chart, holds in every room of that
  // floor: DOOR MUST SHUT, and in each chamber of the floor the door is shut
  const c = k.c, h = k.gy, W = k.W;
  fo(c, `M4 ${h}V${h - 46}H82V${h}Z`, rgba("#24406e", 0.92), 0.6);
  for (let i = 0; i < 9; i++) { const x = 14 + (i % 5) * 15 + (i > 4 ? 7 : 0), y = h - 38 + Math.floor(i / 5) * 11; star(c, x, y, 2, P.yellow); }
  beam(c, [[16, h - 8], [70, h - 8]], BEAM.white, 2); tablet(c, 10, h - 2.5, 11, "DOOR"); tablet(c, 76, h - 2.5, 11, "SHUT"); crystal(c, 43, h - 8, 22, Math.PI, BEAM.white);
  k.anchor("chart", 43, h - 30); k.anchor("chartCrystal", 43, h - 8);
  const xs = [0.49, 0.7, 0.91].map((q) => q * W - 12);
  const extra = [(x: number) => rock(c, x + 18, h, 11), (x: number) => water(k, x - 22, x - 12, h - 3, 3), (x: number) => statue(k, x - 19, h, 17, 1)];
  xs.forEach((x, i) => {
    const ray = [[83, h - 30], [x - 8, h - 46]];
    line(c, ray, LINE, 2.2); line(c, ray, BEAM.white, 1.4);
    door(c, x, h, 33, true); extra[i](x);
    gained(c, x, h - 45, 4.6, "SHUT", MUSTR);
  });
  k.anchor("rooms", xs[1], h - 14);
}), { capstone: true });

// ------------------------------------------------------------------------------------------------ the granite band
// Apart from the stack: what is decided after it, or holds whatever it says. Big panels on rose granite, designed at a
// height of 150 so the line is as bold as the figures are big; the jottings below are single small vignettes.
const GR = (id: string) => { const r = SLOT_BY_ID.get(id)?.rect; const s = r ? 150 / r.h : 1; return { granite: true, w: r ? r.w * s : 272, h: 150 }; };
paint("grammar.becomes", (K0) => art(K0, 240, 98, (k) => {
  // blue changes the rock into a stair, for good: at the end of the step, as the sun goes down; and it stays a
  // stair when the light has gone and the next day comes
  const c = k.c, h = k.gy;
  // I: the sun high, the blue light on the rock; it is still a rock
  sun(c, 50, 14, 6); numeral(c, 50, 28, 1, 9, 6, LINE);
  speaker(c, 10, 36, BEAM.blue, "STAIR", 42, h - 20, { s: 13 });
  rock(c, 52, h, 40);
  thenArrow(c, 80, h - 20, 92, 4.5);
  // II: the sun sets, the step ends, and the rock is a stair
  speaker(c, 98, 36, BEAM.blue, "STAIR", 120, h - 14, { s: 13 });
  ghost(c, () => rock(c, 130, h, 40), 0.25);
  stair(c, 130, h, 40); k.anchor("stair", 130, h - 20);
  for (const [x, y] of [[116, h - 44], [146, h - 50], [130, h - 56]]) star(c, x, y, 2.3, BEAM.blue);
  sun(c, 154, h, 6, true); k.anchor("sunset", 154, h - 3);
  cartoucheAt(c, 132, h - 66, 7, BEAM.blue); icon(c, "STAIR", 132, h - 66, 9);
  thenArrow(c, 160, h - 20, 172, 4.5);
  // III: a new day; the crystal gone, the tablet dark, and the stair still a stair. The one who is I climbs it.
  sun(c, 196, 14, 6); numeral(c, 196, 28, 2, 9, 6, LINE);
  ghost(c, () => tablet(c, 180, 50, 13, "STAIR"), 0.35); k.anchor("fadedTablet", 180, 43.5);
  stair(c, 210, h, 40);
  vyse(k, 204, h - 20, 46, 1, "climb"); k.anchor("climber", 204, h - 40);
  cartoucheAt(c, 229, h - 58, 7, BEAM.blue); icon(c, "STAIR", 229, h - 58, 9);
}), GR("grammar.becomes"));
paint("grammar.paradox", (K0) => art(K0, 240, 98, (k) => {
  // a door told by touch that it is not shut: shut, it is tall, the green light touches it, and it opens; open, it
  // is low, the light passes over it, and it shuts again. Step after step (|, ||, |||) it never settles.
  const c = k.c, h = k.gy, s = 48;
  for (let i = 0; i < 3; i++) {
    const x0 = 2 + i * 80, x = x0 + 52, shut = i % 2 === 0, by = h - 22;
    tablet(c, x0 + 5, by + 5, 10, "SHUT");
    crystal(c, x0 + 19, by, 16, 0, BEAM.green);
    door(c, x, h, s, shut);
    if (shut) { beam(c, [[x0 + 27, by], [x - s * 0.17, by]], BEAM.green, 2.4); disc(c, x - s * 0.17, by, 2, "#e8ffd8", 0.4); }
    else beam(c, [[x0 + 27, by], [x + s * 0.5 + 3, by]], BEAM.green, 2);
    if (i < 2) k.anchor(i ? "secondDoor" : "firstDoor", x, h - 24);
    if (i === 0) k.anchor("beamEnd1", x - s * 0.17, by);
    if (i === 1) k.anchor("building2Left", x - s * 0.47, h - 24);
    const ty = h - s * 1.08 - 18;
    turnStela(c, x - 9, ty + 11, i + 1, 22, 12);
    if (i === 2) k.anchor("stela3", x - 9, ty);
    if (shut) gained(c, x + 9, ty, 5.6, "SHUT", EARTH); else lost(c, x + 9, ty, 5.6, "SHUT", BEAM.green);
    if (i < 2) thenArrow(c, x + 20, ty, x + 32, 4);
  }
}), GR("grammar.paradox"));
paint("grammar.held", (K0) => art(K0, 180, 98, (k) => {
  // nothing shuts on what stands in it: the door is told it is shut, and its leaf comes down, finds someone in the
  // doorway, and waits over their head; once they step out, it drops
  const c = k.c, h = k.gy, dx = 48, s = 88;
  door(c, dx, h, s, false);
  const lb = h - 54;
  fo(c, `M${dx - s * 0.17} ${lb}V${h - s * 0.69}H${dx + s * 0.17}V${lb}Z`, mixHex(P.ochre, P.red, 0.3), 0.7);
  c.fillStyle = P.gold; c.fillRect(dx - s * 0.17, lb - 2.6, s * 0.34, 1.1);
  k.anchor("hangingDoor", dx, (lb + h - s * 0.69) / 2);
  vyse(k, dx, h, 56, 1, "raise", { arms: [[0.08, -0.94], [-0.06, -0.94]] }); k.anchor("doorway", dx, h - 30);
  for (const [x, y, a] of [[dx - 19, lb + 4, -1], [dx + 19, lb + 4, 1]]) line(c, [[x, y], [x + a * 4, y - 2.6]], P.red, 0.8);
  gained(c, dx + 36, h - 88, 6, "SHUT", BEAM.red);
  thenArrow(c, 98, h - 40, 112, 4.5);
  // and when they have stepped out, the leaf is down
  door(c, 140, h, 58, true); k.anchor("door2Top", 140, h - 58);
  gained(c, 140, h - 70, 5, "SHUT", BEAM.red);
  vyse(k, 172, h, 40, 1, "walk"); moved(c, 164, h - 20, 6);
}), GR("grammar.held"));
// the jottings: one small thing each
/** A jotting: one small thing, cropped to itself (its box starts vx in) so it fills its low slot. */
function jot(K0: K, vx: number, w: number, h: number, f: (k: K) => void) {
  art(K0, w, h, (k) => { k.c.translate(-vx, 0); f({ ...k, anchor: (n: string, x: number, y: number) => k.anchor(n, x - vx, y) }); });
}
paint("grammar.socket", (K0) => jot(K0, 12, 76, 64, (k) => {
  // a crystal held in its socket stays where it was set: pushed, it does not move
  const c = k.c, h = k.gy, sx = 34;
  c.save(); c.beginPath(); c.ellipse(sx, h - 2, 20, 4.4, 0, 0, TAU); c.fillStyle = "#a9762f"; c.fill(); c.strokeStyle = LINE; c.lineWidth = 0.8; c.stroke(); c.restore();
  c.save(); c.beginPath(); c.ellipse(sx, h - 2.5, 14, 2.8, 0, 0, TAU); c.fillStyle = "#3a2a18"; c.fill(); c.restore();
  for (const dx of [-17, -6, 6, 17]) disc(c, sx + dx, h - 2 + (Math.abs(dx) > 10 ? 0.5 : 2.2), 1.1, "#ffe3a0", 0.4);
  crystal(c, sx, h - 30, 50, -Math.PI / 2, BEAM.green); k.anchor("crystal", sx, h - 30);
  vyse(k, sx + 40, h, 60, -1, "push", { lean: -0.5 }); bump(c, sx + 10, h - 34, 4);
}), GR("grammar.socket"));
paint("grammar.plates", (K0) => jot(K0, 3, 92, 70, (k) => {
  // weight on its plate holds the gate open
  const c = k.c, h = k.gy - 4, gx = 70, gh = 56;
  fo(c, `M${gx - 20} ${h}V${h - gh}H${gx - 15}V${h}Z`, SAND.face, 0.7); fo(c, `M${gx + 15} ${h}V${h - gh}H${gx + 20}V${h}Z`, SAND.face, 0.7);
  fo(c, `M${gx - 22} ${h - gh}H${gx + 22}V${h - gh - 7}H${gx - 22}Z`, P.blue, 0.7);
  for (let i = 0; i < 5; i++) rod(c, [[gx - 11 + i * 5.5, h - gh], [gx - 11 + i * 5.5, h - gh + 12]], "#9a7a40", 1.4, 0.5);
  rod(c, [[gx - 13, h - gh + 12], [gx + 13, h - gh + 12]], "#9a7a40", 1.6, 0.5);
  k.anchor("openGate", gx, h - 30);
  const px = 22, y = h - 1;
  fo(c, `M${px - 17} ${h}V${y}H${px + 17}V${h}Z`, "#8a5e24", 0.7);
  c.beginPath(); c.ellipse(px, y, 17, 3.4, 0, 0, TAU); c.fillStyle = "#d6a24a"; c.fill(); c.strokeStyle = LINE; c.lineWidth = 0.8; c.stroke();
  rock(c, px, y, 26); k.anchor("plateRock", px, y - 10);
  line(c, [[px + 18, h - 3], [gx - 21, h - 3]], rgba("#b8452f", 0.7), 0.6);
}), GR("grammar.plates"));
paint("grammar.shut", (K0) => art(K0, 100, 80, (k) => {
  // a door that is SHUT is closed, and nothing passes
  const c = k.c, h = k.gy, dx = 38;
  door(c, dx, h, 66, true); k.anchor("door", dx, h - 30);
  gained(c, dx + 30, h - 72, 5.6, "SHUT", BEAM.red);
  vyse(k, dx + 48, h, 60, -1, "push", { lean: -0.3 }); bump(c, dx + 34, h - 28, 4);
}), GR("grammar.shut"));
void casing; void djed; void thenArrow;
