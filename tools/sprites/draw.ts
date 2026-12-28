// Draws every sprite and tile of VYSE with the game's own drawing code, each to its own PNG, for tools/sprites/save.mjs
// (`node tools/sprites/save.mjs sprites`, with the dev server running). Nothing here changes how the game draws: it
// calls the same functions the rooms, the map, the films and the examine view call, with set states and times.
// Each picture goes to the page's saveSprite(name, dataURL); a contact sheet per folder, and one of everything, follow.
import "@fontsource/cinzel/500.css"; import "@fontsource/cinzel/600.css"; import "@fontsource/cinzel/700.css";
import "@fontsource/cormorant-garamond/500.css"; import "@fontsource/cormorant-garamond/700.css";
import "@fontsource/jetbrains-mono/700.css"; import "@fontsource/jetbrains-mono/800.css";
import { drawEnt, Look } from "../../src/render/sprites";
import { drawSign, drawNoun, art, hexPath } from "../../src/render/pieces";
import { drawLizard, drawMouse, drawFish, drawMoth, drawDragonfly, drawCat, drawGnat, drawCrumb } from "../../src/render/creatures";
import { Stone } from "../../src/render/stone";
import { palette, hashText, rng, mixHex, BEAM } from "../../src/render/theme";
import { paintedInlay, paintedSentence, stoneTones, drawClause, clauseWidth, Clause } from "../../src/render/room";
import { drawScene, drawMural } from "../../src/render/scenes";
import { hallMural, stairGuardian } from "../../src/render/mural";
import { wedgeArt } from "../../src/ui/mapart";
import { icon as touchIcon } from "../../src/ui/touch";
import { colorMark } from "../../src/render/colorAid";
import { Colony } from "../../src/render/critters/life";
import { K as CK } from "../../src/render/critters/kit";
import { drawVyse, drawHat, torchFlame, kegRolling, kegStanding, camel, jackal, bird, perched, palm, moon, INK } from "../../src/render/introArt";
import { modelFor } from "../../src/render/examine/models";
import { Cam } from "../../src/render/examine/view3d";
import { natureOf, WALL, FLOOR, GRILLE, LINTEL, VOID } from "../../src/core/sim";
import { hexX, hexY, ROW } from "../../src/core/hex";
import { Q, SIGNS, NOUNS, Kind, Color, Sign } from "../../src/core/words";
import { TIERS } from "../../src/levels";

type C = CanvasRenderingContext2D;
const W = 256, T = 160, HEX_H = 2 / Math.sqrt(3);
const only = new URLSearchParams(location.search).get("only")?.split(",") ?? null;
const want = (top: string) => !only || only.includes(top);
const status = document.getElementById("status")!;
const say = (s: string) => { status.textContent = s; console.log("[sprites] " + s); };

// ------------------------------------------------------------------------------------------------ keeping them

interface Kept { name: string; w: number; h: number; thumb: HTMLCanvasElement }
const kept: Kept[] = [];
const THUMB = 220;
function thumbOf(cv: HTMLCanvasElement): HTMLCanvasElement {
  const k = Math.min(1, THUMB / cv.height, 1400 / cv.width), t = document.createElement("canvas");
  t.width = Math.max(1, Math.round(cv.width * k)); t.height = Math.max(1, Math.round(cv.height * k));
  const g = t.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(cv, 0, 0, t.width, t.height);
  return t;
}
async function put(name: string, cv: HTMLCanvasElement) {
  await (window as any).saveSprite(name, cv.toDataURL("image/png"));
  if (!name.split("/").pop()!.startsWith("_")) kept.push({ name, w: cv.width, h: cv.height, thumb: thumbOf(cv) });
}
function canvas(w: number, h: number): [HTMLCanvasElement, C] {
  const cv = document.createElement("canvas"); cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  return [cv, cv.getContext("2d")!];
}
const fails: string[] = [];
async function shot(name: string, f: (c: C) => void, w = W, h = W) {
  const [cv, c] = canvas(w, h);
  try { c.save(); f(c); c.restore(); } catch (e: any) { fails.push(`${name}: ${e?.message ?? e}`); console.error(`${name}: ${e?.stack ?? e}`); return; }
  await put(name, cv);
}

/**
 * A picture whose subject is sized to fill it: drawn once on a large canvas to find where its solid pixels lie, then
 * drawn again, centred and scaled to fit (never more than `max` times the size it was drawn at). `draw` draws the
 * subject round (0, 0). For small creatures, whose sizes differ a hundredfold, so that each can be seen.
 */
async function fitShot(name: string, draw: (c: C) => void, o: { max?: number; pad?: number; size?: number; floor?: number; fade?: boolean } = {}) {
  const size = o.size ?? W, pad = o.pad ?? 16, B = 2048;
  const [m, mc] = canvas(B, B);
  try { mc.save(); mc.translate(B / 2, B / 2); draw(mc); mc.restore(); } catch (e: any) { fails.push(`${name}: ${e?.message ?? e}`); console.error(`${name}: ${e?.stack ?? e}`); return; }
  const d = mc.getImageData(0, 0, B, B).data, cut = o.floor ?? 40;
  let x0 = B, y0 = B, x1 = -1, y1 = -1;
  for (let y = 0; y < B; y += 2) for (let x = 0; x < B; x += 2) if (d[(y * B + x) * 4 + 3] > cut) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { fails.push(`${name}: nothing drawn`); return; }
  const bw = x1 - x0 + 2, bh = y1 - y0 + 2, k = Math.min(o.max ?? 1, (size - pad * 2) / Math.max(bw, bh)), cx = (x0 + x1) / 2 - B / 2, cy = (y0 + y1) / 2 - B / 2;
  await shot(name, (c) => {
    c.save(); c.translate(size / 2, size / 2); c.scale(k, k); c.translate(-cx, -cy); draw(c); c.restore();
    // a glow far wider than the thing: let it fade out before the edge, so it does not end in a square
    if (o.fade) { const g = c.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size * 0.5); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); c.globalCompositeOperation = "destination-in"; c.fillStyle = g; c.fillRect(0, 0, size, size); }
  }, size, size);
}

// ------------------------------------------------------------------------------------------------ pieces

let nextId = 1;
const ent = (kind: Kind, o: any = {}): any => {
  const e: any = { id: nextId++, kind, x: 0, y: 0, dir: 0, props: 0, neg: 0, given: 0, ...o };
  e.props = natureOf(e) | (o.addProps ?? 0); e.given = o.addProps ?? 0; delete e.addProps;
  return e;
};
/** One piece, as a room draws it: the hex's middle a little below the middle of the picture, so tall things fit. */
const piece = (name: string, e: any, L: Partial<Look> = {}) => shot(name, (c) => { drawEnt(c, e, W / 2, W * 0.56, T, { t: 1, alpha: 1, ...L } as Look); edgeFade(c, W, W); });
/** A glow wider than the picture would end in a hard square: it fades out over the last few pixels instead. */
function edgeFade(c: C, w: number, h: number, band = 14) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "destination-in";
  for (const [x0, y0, x1, y1] of [[0, 0, band, 0], [w, 0, w - band, 0], [0, 0, 0, band], [0, h, 0, h - band]]) {
    const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  c.restore();
}

const COLORS: Color[] = ["red", "green", "blue", "yellow", "magenta", "cyan", "white", "night", "clear", "fire"];
const LIGHTS: Color[] = ["red", "green", "blue", "yellow", "magenta", "cyan", "white"];
const slug = (s: string) => s.toLowerCase().replace(/^the /, "").replace(/^hall of (the )?/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const FLOORS = TIERS.map((t) => ({ n: t.n, alien: t.alien, name: t.name, dir: `floor-${t.n}-${slug(t.name)}` }));

async function vyseSet() {
  const v = (o: any = {}) => ent("vyse", { addProps: Q.I, dir: 1, ...o });
  await piece("vyse/vyse", v(), { will: 1, still: 0 });
  await piece("vyse/vyse-asleep", ent("vyse", { dir: 1 }), { will: 0 });
  for (let d = 0; d < 6; d++) await piece(`vyse/facing-${["e", "se", "sw", "w", "nw", "ne"][d]}`, v({ dir: d }), { will: 1, still: 0 });
  // walking: his gait is picked by the hex he sets off from, so three hexes give three different gaits
  for (const [i, x] of [3, 5, 11].entries()) await piece(`vyse/walk-${i + 1}`, v({ dir: 0, x }), { will: 1, moving: 0.3 + i * 0.15 });
  await piece("vyse/push", v({ dir: 0 }), { will: 1, push: 1 });
  await piece("vyse/bump", v({ dir: 0 }), { will: 1, bump: 0.5 });
  await piece("vyse/glare", v(), { will: 1, glare: 1 });
  await piece("vyse/waking", v(), { will: 0.6, wake: 0.6 });
  for (const idle of ["look", "watch", "hat", "brow", "whisker", "shift", "peer", "torch", "shiver", "swat", "yawn", "sneeze", "doze"])
    await piece(`vyse/idle-${idle}`, v(), { will: 1, idle, idleU: idle === "doze" ? 2.6 : idle === "sneeze" ? 1.1 : 1.2, idleLen: idle === "doze" ? 5 : 3.1, peer: 1, still: 9 });
}

async function piecesSet() {
  await piece("pieces/vyse", ent("vyse", { addProps: Q.I, dir: 1 }), { will: 1, still: 0 });
  await piece("pieces/vyse-asleep", ent("vyse", { dir: 1 }), { will: 0 });
  await piece("pieces/stair", ent("stair", { chained: true }));
  await piece("pieces/stair-open", ent("stair"));
  await piece("pieces/stair-barred", ent("stair", { addProps: Q.STOP }));
  await piece("pieces/stair-breaking", ent("stair", { addProps: Q.STOP }), { broke: 0.4 });
  const plain: Kind[] = ["rock", "scarab", "statue", "coal", "wood", "steam", "ice", "floe", "sand", "sleeper", "stone", "apex", "eye", "walker", "barque", "well", "portal", "glass"];
  for (const k of plain) await piece(`pieces/${k}`, ent(k, { word: "A" }));
  await piece("pieces/water", ent("water"), { shore: 63 });
  await piece("pieces/scarab-I", ent("scarab", { addProps: Q.I }), { will: 1 });
  for (const k of ["rock", "wood", "ice", "coal", "brazier", "sand", "stone"] as Kind[]) await piece(`pieces/${k}-I`, ent(k, { addProps: Q.I }), { will: 1 });
  for (const [s, q] of [["hot", Q.HOT], ["glow", Q.GLOW], ["clear", Q.CLEAR], ["float", Q.FLOAT], ["cold", Q.COLD]] as const) await piece(`pieces/rock-${s}`, ent("rock", { addProps: q }));
  await piece("pieces/statue-hot", ent("statue", { addProps: Q.HOT }));
  await piece("pieces/door-shut", ent("door", { closed: true }), { open: 0 });
  await piece("pieces/door-open", ent("door", { closed: false }), { open: 1 });
  await piece("pieces/gate-shut", ent("gate", { closed: true, word: "A" }));
  await piece("pieces/gate-open", ent("gate", { closed: false, word: "A" }));
  await piece("pieces/plate", ent("plate", { word: "A" }));
  await piece("pieces/plate-held", ent("plate", { word: "A" }), { held: true });
  await piece("pieces/brazier", ent("brazier"));
  await piece("pieces/brazier-burning", ent("brazier", { burning: true }));
  await piece("pieces/coal-out", ent("coal", { out: true }));
  for (const col of COLORS) await piece(`pieces/torch-${col}`, ent("torch", { color: col, dir: 1 }));
  for (let d = 0; d < 6; d++) await piece(d === 1 ? "pieces/mirror" : `pieces/mirror-${d * 30}`, ent("mirror", { dir: d }));
  await piece("pieces/mirror-pivot", ent("mirror", { dir: 1, pivot: true }));
  for (let r = 0; r < 3; r++) await piece(r ? `pieces/mirror-rail-${r}` : "pieces/mirror-rail", ent("mirror", { dir: 1, rail: r }));
  for (const k of ["prism", "combiner", "splitter"] as Kind[]) await piece(`pieces/${k}`, ent(k));
  for (const col of LIGHTS) await piece(`pieces/filter-${col}`, ent("filter", { color: col }));
  await piece("pieces/sleeper-lamp", ent("sleeper"), { lamp: true });
  await piece("pieces/sleeper-cold", ent("sleeper"), { cold: true });
  await piece("pieces/eye-watch", ent("eye", { watch: true }), { gaze: [1, 0] });
  await piece("pieces/barque-back", ent("barque", { back: true, dir: 3 }));
  for (const k of ["cat", "croc", "shaft"] as Kind[]) await piece(`pieces/${k}`, ent(k, { dir: 1 }));
  // the room's own rules, built in the alcoves under it: dulled toward the stone and still (room.ts, quietly)
  const quiet = (name: string, e: any) => shot(name, (c) => {
    const [cv, k] = canvas(W, W), gem = e.kind === "crystal";
    k.filter = gem ? "saturate(0.85) brightness(0.9)" : "saturate(0.6) brightness(0.86)";
    drawEnt(k, e, W / 2, W * 0.56, T, { t: 0, alpha: 1 } as Look);
    k.filter = "none"; k.globalCompositeOperation = "source-atop";
    k.fillStyle = palette(0).floorA; k.globalAlpha = gem ? 0.16 : 0.34; k.fillRect(0, 0, W, W);
    c.drawImage(cv, 0, 0);
  });
  await quiet("pieces/sealed-crystal", ent("crystal", { color: "red", dir: 3, sealed: true, socket: true }));
  await quiet("pieces/sealed-tablet", ent("tablet", { word: "ROCK", sealed: true }));
}

async function crystalSet() {
  for (const col of COLORS) {
    await piece(`crystals/${col}`, ent("crystal", { color: col, dir: 3 }));
    await piece(`crystals/${col}-socket`, ent("crystal", { color: col, dir: 3, socket: true }));
    await piece(`crystals/${col}-speaking`, ent("crystal", { color: col, dir: 3 }), { speaks: true, formed: 0.5 });
  }
  await piece("crystals/sleeping", ent("crystal", { color: "clear", dir: 3, asleep: true }));
  await piece("crystals/sleeping-woken", ent("crystal", { color: "clear", dir: 3, asleep: true, awake: "red" }), { speaks: true });
  await piece("crystals/clear-woken", ent("crystal", { color: "clear", dir: 3, awake: "blue" }), { speaks: true });
  for (let d = 0; d < 6; d++) await piece(`crystals/red-dir${d}`, ent("crystal", { color: "red", dir: d }));
}

async function tabletSet() {
  for (const w of [...NOUNS, ...SIGNS]) {
    await piece(`tablets/${w}`, ent("tablet", { word: w }));
    await piece(`tablets/${w}-lit-red`, ent("tablet", { word: w }), { lit: "red" });
  }
  await piece("tablets/VYSE-blank", ent("tablet", { word: "VYSE" }), { blank: true });
  for (const col of LIGHTS) if (col !== "red") await piece(`tablets/ROCK-lit-${col}`, ent("tablet", { word: "ROCK" }), { lit: col });
}

async function glyphSet() {
  for (const s of SIGNS) await shot(`glyphs/${s}`, (c) => drawSign(c, s, W / 2, W / 2, 180, "#f0d9a0"));
  for (const n of NOUNS) await shot(`nouns/${n}`, (c) => { drawNoun(c, n, W / 2, W / 2, 180, 1); edgeFade(c, W, W); });
  // (only his own picture is drawn differently before he has worked out his name)
  await shot("nouns/VYSE-blank", (c) => { drawNoun(c, "VYSE", W / 2, W / 2, 180, 1, true); edgeFade(c, W, W); });
}

/** The pieces whose look changes as the pyramid turns to ship, once for each floor. */
async function byFloorSet() {
  for (const f of FLOORS) {
    art.alien = f.alien;
    const p = (n: string, e: any, L: Partial<Look> = {}) => piece(`pieces-by-floor/${f.dir}/${n}`, e, L);
    await p("stair", ent("stair", { chained: true })); await p("stair-open", ent("stair"));
    await p("crystal-red", ent("crystal", { color: "red", dir: 3 })); await p("crystal-red-socket", ent("crystal", { color: "red", dir: 3, socket: true }));
    await p("crystal-sleeping", ent("crystal", { color: "clear", dir: 3, asleep: true }));
    await p("tablet-ROCK", ent("tablet", { word: "ROCK" })); await p("tablet-PUSH", ent("tablet", { word: "PUSH" }));
    await p("mirror", ent("mirror", { dir: 1 }));
    for (const k of ["prism", "combiner", "splitter"] as Kind[]) await p(k, ent(k));
    await p("filter-red", ent("filter", { color: "red" }));
    await p("torch-white", ent("torch", { color: "white", dir: 1 }));
    await p("stone", ent("stone")); await p("eye", ent("eye")); await p("eye-watch", ent("eye", { watch: true }), { gaze: [1, 0] });
    await p("walker", ent("walker", { dir: 1 })); await p("shaft", ent("shaft", { dir: 1 })); await p("cat", ent("cat"));
  }
  art.alien = 0;
}

async function deeperSet() {
  const cat = (o: any = {}) => ent("cat", { dir: 1, ...o });
  for (const pose of ["sit", "stalk", "torn", "sleep"] as const) await piece(`deeper/cat-${pose}`, cat(), { pose });
  await piece("deeper/cat-in-sun", cat(), { sun: true });
  await piece("deeper/cat-pounce", cat(), { pose: "stalk", act: "pounce", since: 0.35 });
  for (let d = 0; d < 6; d++) await piece(`deeper/cat-facing-${d}`, cat({ dir: d }), { pose: "stalk" });
  for (let b = 0; b <= 3; b++) await piece(`deeper/croc-bask-${b}`, ent("croc", { dir: 0, bask: b }));
  await piece("deeper/croc-snap", ent("croc", { dir: 0 }), { act: "snap", since: 0.3 });
  await piece("deeper/croc-dry", ent("croc", { dir: 0 }), { dry: true });
  await shot("deeper/croc-in-water", (c) => {
    drawEnt(c, ent("water"), W / 2, W * 0.56, T, { t: 1, alpha: 1, shore: 63, croc: true } as Look);
    drawEnt(c, ent("croc", { dir: 0 }), W / 2, W * 0.56, T, { t: 1, alpha: 1 } as Look);
  });
  await piece("deeper/glass", ent("glass"));
  await piece("deeper/sand-glazing", ent("glass"), { act: "glaze", since: 0.7 });
  for (let d = 0; d < 6; d++) await piece(`deeper/shaft-${d}`, ent("shaft", { dir: d }));
  await piece("deeper/cinder", ent("coal", { out: true }));
  await piece("deeper/coal-quench", ent("coal", { out: true }), { act: "quench", since: 0.9 });
  await piece("deeper/coal-relight", ent("coal"), { act: "relight", since: 0.4 });
  await piece("deeper/sleeper-in-sun", ent("sleeper"), { sun: true });
  await piece("deeper/vyse-in-sun", ent("vyse", { addProps: Q.I, dir: 1 }), { will: 1, sun: true });
}

// ------------------------------------------------------------------------------------------------ the creatures

/** The small creatures of the rooms (creatures.ts), drawn four times their size. */
async function creatureSet() {
  // drawn four times their size in a room (never larger), shrunk where that would not fit
  const big = (f: (c: C) => void, k = 4) => (c: C) => { c.scale(k, k); f(c); };
  const sh = (name: string, f: (c: C) => void, k = 4) => fitShot(`creatures/${name}`, big(f, k));
  const still = { push: 0, lick: 0, bask: 0, snap: 0, look: 0 };
  await sh("lizard", (c) => drawLizard(c, 0, 0, T, 0, 1, false, 0));
  await sh("lizard-run", (c) => drawLizard(c, 0, 0, T, 0, 1.03, true, 0));
  await sh("lizard-pushup", (c) => drawLizard(c, 0, 0, T, 0, 1, false, 0, { ...still, push: 1 }));
  await sh("lizard-bask", (c) => drawLizard(c, 0, 0, T, 0, 1, false, 0, { ...still, bask: 1 }));
  await sh("lizard-snap", (c) => drawLizard(c, 0, 0, T, 0, 1, false, 0, { ...still, snap: 1 }));
  await sh("lizard-machine", (c) => drawLizard(c, 0, 0, T, 0, 1, false, 1));
  await sh("mouse", (c) => drawMouse(c, 0, 0, T, 1, 1, 0, 0));
  await sh("mouse-sniff", (c) => drawMouse(c, 0, 0, T, 1, 1, 1, 0));
  await sh("mouse-groom", (c) => drawMouse(c, 0, 0, T, 1, 1, 3, 0));
  await sh("mouse-run", (c) => drawMouse(c, 0, 0, T, 1, 1.1, 2, 0));
  await sh("mouse-freeze", (c) => drawMouse(c, 0, 0, T, 1, 1, 4, 0));
  await sh("mouse-nibble", (c) => drawMouse(c, 0, 0, T, 1, 1, 5, 0));
  await sh("mouse-machine", (c) => drawMouse(c, 0, 0, T, 1, 1, 0, 1));
  await sh("crumb", (c) => drawCrumb(c, 0, 0, T), 10);
  await sh("fish", (c) => drawFish(c, 0, 0, T, 0, 1, 0));
  await sh("fish-rising", (c) => drawFish(c, 0, 0, T, 0, 1, 0, 1));
  await sh("fish-machine", (c) => drawFish(c, 0, 0, T, 0, 1, 1));
  await sh("moth", (c) => drawMoth(c, 0, 0, T, 1, 0, 0, 0), 8);
  await sh("moth-sitting", (c) => drawMoth(c, 0, 0, T, 1, -1.2, 1, 0), 8);
  await sh("moth-machine", (c) => drawMoth(c, 0, 0, T, 1, 0, 0, 1), 8);
  await sh("gnat", (c) => drawGnat(c, 0, 0, T, 1), 14);
  await sh("dragonfly", (c) => drawDragonfly(c, 0, 0, T, 0, 1, false));
  await sh("dragonfly-darting", (c) => drawDragonfly(c, 0, 0, T, 0, 1.02, true));
  await sh("dragonfly-perched", (c) => drawDragonfly(c, 0, 0, T, 0, 1, false, true));
  // the wall cat: sitting, watching the mouse, yawning, feinting, asleep, washing; and high up, the ship's
  const cat = (name: string, t: number, o: any = {}, tech = 0, alarm = 0, close = true) =>
    sh(name, (c) => drawCat(c, 0, 0, T, 1, [1, 0], t, 0, alarm, tech, close, { fix: 0, yawn: 0, slow: 0, feint: 0, flick: 0, ...o }));
  await cat("cat", 1);
  await cat("cat-watching", 1, { fix: 1 });
  await cat("cat-yawn", 1, { yawn: 1 });
  await cat("cat-slow-blink", 1, { slow: 1 });
  await cat("cat-feint", 1, { feint: 1, fix: 1 });
  await cat("cat-tail-flick", 1, { flick: 0.5 });
  await cat("cat-alarmed", 1, {}, 0, 1);
  await cat("cat-asleep", 12.86, {}, 0, 0, false);
  await cat("cat-washing", 22.6, {}, 0, 0, false);
  await cat("cat-machine", 1, {}, 1);
}

const CRITTERS = ["cobra", "viper", "scarab", "ants", "centipede", "scorpion", "spider", "cricket", "agama", "gecko", "fly", "mantis", "antlion", "solifuge", "millipede", "bat", "toad", "silverfish",
  "skitter", "triskel", "eelpede", "hexlizard", "larva", "blinker", "drone", "nanites", "floater", "nutcrab", "prismite", "reeler"] as const;
const SHIP = new Set(["skitter", "triskel", "eelpede", "hexlizard", "larva", "blinker", "drone", "nanites", "floater", "nutcrab", "prismite", "reeler"]);
/** The small life of the rooms and halls (critters/), each alone, turned to face right, its body filling the picture. */
async function critterSet() {
  for (const kind of CRITTERS) {
    for (const tech of SHIP.has(kind) ? [0] : [0, 1]) {
      await fitShot(`critters/${kind}${tech ? "-high" : ""}`, (c) => {
        const col = new Colony(tech, rng(hashText(kind) || 1));
        let b: any;
        if (kind === "ants" || kind === "nanites") { b = col.road(kind, -0.22, 0.05, 0.22, -0.05, 0.25, 9); b.a = 0; }
        else { b = col.add(kind as any, 0, 0, null); b.bury = 0; b.z = 0; }
        const span = kind === "ants" || kind === "nanites" ? 0.5 : b.sz * (b.spine ? 1.7 : 1.5), S = 300 / span;
        CK.now = 2; CK.px = 1 / S; CK.up = 1; CK.ga = 1;
        // turned so that it faces right
        c.scale(S, S); if (kind !== "ants" && kind !== "nanites") c.rotate(-b.a);
        col.drawMarks(c); col.draw(c, b.layer);
      }, { max: 4, floor: kind === "antlion" || kind === "larva" || kind === "floater" ? 10 : 40 });
    }
  }
}

// ------------------------------------------------------------------------------------------------ the floors' tiles

/** A small room for each floor, painted by its own Stone: walls round it, a pillar, a grating, a fallen lintel. */
const RW = 13, RH = 9;
function roomTile(x: number, y: number) {
  if (y <= 1 || y === RH - 1 || x === 0 || x === RW - 1) return WALL;
  if ((y === 4 && (x === 4 || x === 5)) || (y === 6 && x === 9)) return WALL;
  if (x === 8 && y === 3) return GRILLE;
  if (x === 2 && y === 6) return LINTEL;
  return FLOOR;
}
const near = (x: number, y: number, t: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [y & 1 ? 1 : -1, 1], [y & 1 ? 1 : -1, -1]].some(([dx, dy]) => roomTile(x + dx, y + dy) === t);
const TS = 224; // a tile's picture: one hex, T wide, in the middle

async function tilesSet() {
  const PADP = Math.round(T * 0.6), cxOf = (x: number, y: number) => PADP + (hexX(x, y) + 0.5) * T, cyOf = (y: number) => PADP + (hexY(y) + HEX_H / 2) * T;
  const q: Clause = { noun: "ROCK", color: "red", obj: "PUSH" };
  for (const f of FLOORS) {
    art.alien = f.alien;
    const pal = palette(f.alien), st = new Stone(pal, f.alien, hashText(`sprites|${f.n}`));
    const [room, c] = canvas((RW + 0.5) * T + PADP * 2, ((RH - 1) * ROW + HEX_H) * T + PADP * 2);
    c.save(); c.translate(PADP, PADP); st.paint(c, T, RW, RH, roomTile); c.restore();
    st.life(c, PADP, PADP, T, 10, 0.016, 1);
    st.over(c, PADP, PADP, T, roomTile, RW, RH);
    const dir = `tiles/${f.dir}`;
    await put(`${dir}/room`, room);
    // one hex cut out of the room: what is painted inside its own outline
    const cut = (name: string, x: number, y: number, extra?: (c: C, cx: number, cy: number) => void) => shot(`${dir}/${name}`, (k) => {
      const cx = cxOf(x, y), cy = cyOf(y);
      k.save(); k.beginPath(); hexPath(k, TS / 2, TS / 2, T + 1); k.clip();
      k.drawImage(room, TS / 2 - cx, TS / 2 - cy); k.restore();
      if (extra) extra(k, TS / 2, TS / 2);
    }, TS, TS);
    let n = 0;
    for (let y = 3; y < RH - 1 && n < 10; y++) for (let x = 1; x < RW - 1 && n < 10; x++) if (roomTile(x, y) === FLOOR && !near(x, y, WALL) && !near(x, y, GRILLE) && !near(x, y, LINTEL) && true) await cut(`floor-${++n}`, x, y);
    await cut("floor-by-wall", 6, 2);
    await cut("wall-top", 6, 0);
    await cut("wall-face", 6, 1);
    await cut("wall-pillar", 4, 4);
    await cut("wall-edge", 6, RH - 1);
    await cut("grille", 8, 3);
    await cut("lintel", 2, 6);
    await shot(`${dir}/rim-stone`, (k) => { k.beginPath(); hexPath(k, TS / 2, TS / 2, T + 1); k.clip(); st.rimStone(k, TS / 2, TS / 2, T, 3, RH + 1); }, TS, TS);
    // a sentence inlaid in the floor, as drawInlays sets it in its sunk bed (room.ts)
    await cut("inlay", 6, 5, (k, cx, cy) => {
      const im = paintedInlay(q, T, false);
      k.save(); k.beginPath(); hexPath(k, cx, cy, T * 0.9); k.fillStyle = "rgba(12,8,4,0.55)"; k.fill();
      k.beginPath(); hexPath(k, cx + T * 0.01, cy + T * 0.015, T * 0.84);
      const g = k.createLinearGradient(cx - T * 0.4, cy - T * 0.45, cx + T * 0.4, cy + T * 0.45), [hi, lo] = stoneTones(pal), up = Math.min(1, pal.seamGlow / 0.3);
      g.addColorStop(0, mixHex("#d6bd92", hi, up)); g.addColorStop(1, mixHex("#9c8058", lo, up)); k.fillStyle = g; k.fill();
      k.strokeStyle = "rgba(255,240,205,0.45)"; k.lineWidth = Math.max(1, T * 0.02); k.stroke(); k.clip();
      k.drawImage(im, cx - im.width / 2, cy - im.height / 2); k.restore();
    });
    // a sentence carved on a slab, set in the row of old stones under the room
    const slab = paintedSentence(q, T, false, pal);
    await shot(`${dir}/carved-stone`, (k) => {
      for (let i = 0; i < 4; i++) { k.save(); k.beginPath(); hexPath(k, T * (0.5 + i) + 8, slab.height / 2 + 30, T + 1); k.clip(); st.rimStone(k, T * (0.5 + i) + 8, slab.height / 2 + 30, T, i, RH + 1); k.restore(); }
      const mx = 2 * T + 8, my = slab.height / 2 + 30;
      k.save(); k.shadowColor = "rgba(0,0,0,0.5)"; k.shadowBlur = T * 0.06; k.shadowOffsetY = T * 0.03; k.drawImage(slab, mx - slab.width / 2, my - slab.height / 2); k.restore();
    }, 4 * T + 16, slab.height + 60);
  }
  art.alien = 0;
  // water: open, a pool alone, and its shores (a bit for each way that is not water: E SE SW W NW NE)
  for (const [name, shore] of [["open", 0], ["pool", 63], ["shore-north", 48], ["shore-south", 6], ["shore-west", 28], ["shore-east", 35], ["shore-north-west", 56]] as const)
    await shot(`tiles/water/water-${name}`, (k) => { k.beginPath(); hexPath(k, TS / 2, TS / 2, T + 1); k.clip(); drawEnt(k, ent("water", { x: 2, y: 2 }), TS / 2, TS / 2, T, { t: 1, alpha: 1, shore } as Look); }, TS, TS);
}

// ------------------------------------------------------------------------------------------------ murals

// The map's hall geometry (a copy of src/ui/map.ts's helpers), for the halls' painted walls and the stairs' guardians.
const BH = 185, CAP = 280, SLOPE = 1.05, CEIL = 30, FLOORL = 178, HALL_MAX = 700, DOOR = 1.3, NT = TIERS.length;
const bandTop = (n: number) => CAP + (NT - 1 - n) * BH, floorY = (n: number) => bandTop(n) + FLOORL;
const hallHalf = (n: number) => Math.min(HALL_MAX, (bandTop(n) + CEIL) * SLOPE - 46);
const leans = new Map<number, boolean>();
const slanted = (n: number): boolean => {
  if (n >= NT - 3) return true;
  let v = leans.get(n);
  if (v === undefined) { const half = hallHalf(n), xs = TIERS[n].rooms.map((_, j) => doorX(n, j, half, false)); leans.set(n, (v = xs.length > 0 && Math.max(...xs.map(Math.abs)) + 55 > half)); }
  return v;
};
const floorHalf = (n: number) => (slanted(n) ? Math.min(HALL_MAX, (floorY(n) + 10) * SLOPE - 46) : hallHalf(n));
const upper3 = (n: number) => n >= NT - 4 && n <= NT - 2;
const doorK = (n: number) => (upper3(n) ? 1.12 : DOOR);
const flip = (n: number) => n % 2 === 1;
const inward = (n: number) => n < NT - 1 && slanted(n) && floorHalf(n) > floorHalf(n + 1);
const inwardFoot = (n: number) => Math.min(floorHalf(n) - 30, floorHalf(n + 1) - 76 + BH);
function doorX(n: number, j: number, room = slanted(n) ? floorHalf(n) : hallHalf(n), inw = inward(n)) {
  const cnt = TIERS[n].rooms.length, dx = Math.min(upper3(n) ? 76 : 88, (room * 2 - 110) / Math.max(1, cnt));
  let x = (n % 2 ? (cnt - 1) / 2 - j : j - (cnt - 1) / 2) * dx;
  if (n < NT - 1) {
    const foot = (inw ? inwardFoot(n) - (FLOORL - CEIL) : floorHalf(n + 1) - 30 - BH) - 40, last = ((cnt - 1) / 2) * dx + 14;
    if (last > foot) x += (flip(n) ? 1 : -1) * (last - foot);
  }
  return x;
}
function stairRight(n: number) {
  if (inward(n)) { const xBot = inwardFoot(n); return { xBot, xTop: xBot - BH }; }
  const xTop = floorHalf(Math.min(NT - 1, n + 1)) - 30; return { xBot: xTop - BH, xTop };
}
const stairOf = (n: number) => { const s = stairRight(n); return flip(n) ? { xBot: -s.xBot, xTop: -s.xTop } : s; };

async function muralSet() {
  // the signs painted on a room's far wall, and the scenes in them
  for (const s of SIGNS) await shot(`murals/signs/${s}`, (c) => drawMural(c, s, 220, 90, T * 2.5, T * 0.88, 3.6), 440, 180);
  for (const s of SIGNS) await shot(`murals/scenes/${s}`, (c) => drawScene(c, s, 160, 120, 300, 126, 2.1), 320, 200);
  // each floor's hall on the map: its painted wall (and the leaning wedges past it), and the guardian under its stair
  const u = 2;
  for (const f of FLOORS) {
    const n = f.n, pal = palette(f.alien), half = hallHalf(n), bh = floorHalf(n), lean = bh !== half, tier = TIERS[n];
    const xs = tier.rooms.map((_, j) => doorX(n, j)), gap = xs.length > 1 ? xs[1] - xs[0] : 88;
    const st0 = n < NT - 1 ? stairOf(n) : null, st = st0 && inward(n) ? { xBot: st0.xBot - Math.sign(st0.xBot) * (FLOORL - CEIL) } : st0;
    const m = hallMural({ n, alien: f.alien, half, doors: xs, exam: tier.rooms.map((r: any) => !!r.exam), gap, stair: st ? st.xBot : 0, wall: pal.wall, mortar: pal.mortar, door: doorK(n), wide: lean ? bh : undefined }, u);
    const Wd = Math.max(half, lean ? bh : 0);
    await shot(`murals/halls/hall-${f.dir}`, (c) => {
      const H = m.base.height, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, pal.mortar); g.addColorStop(0.3, pal.wall); g.addColorStop(1, pal.wallLight);
      c.fillStyle = g; c.fillRect(0, 0, m.base.width, H);
      c.drawImage(m.base, 0, 0);
      if (m.glow) { c.globalCompositeOperation = "lighter"; c.globalAlpha = Math.max(0.35, Math.min(1, (f.alien - 0.3) / 0.6)) * 0.6; c.drawImage(m.glow, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; }
      if (lean) wedgeArt(c, { n, alien: f.alien, half, wide: bh, stair: st0 && inward(n) ? st0.xBot : 0, wall: pal.wall }, Wd * u, 0, u, u, 3, 1);
    }, m.base.width, m.base.height);
    if (n < NT - 1) {
      const gd = stairGuardian(n, f.alien, pal.wall, FLOORL - CEIL, u);
      await shot(`murals/guardians/guardian-${f.dir}`, (c) => {
        c.drawImage(gd.base, 0, 0);
        if (gd.glow) { c.globalCompositeOperation = "lighter"; c.globalAlpha = Math.max(0.35, Math.min(1, (f.alien - 0.3) / 0.6)) * 0.65; c.drawImage(gd.glow, 0, 0); }
      }, gd.base.width, gd.base.height);
    }
  }
}

// ------------------------------------------------------------------------------------------------ examine, films, UI

function stateFor(e: any): any {
  return { w: 3, h: 3, tiles: new Uint8Array(9).fill(FLOOR), ents: [e], carved: [], rail: [], every: 1, turn: 0, won: false, segs: [], sentences: [],
    dark: new Uint8Array(9), shade: new Int16Array(9), shadeQ: 0, start: [], paradox: false, uses: { shadow: false, parity: false } };
}
/** The turntable the examine view shows a thing on (ui/examine.ts), at rest. */
async function examineOne(name: string, target: any, alien: number) {
  const S = 320, e = target.kind === "ent" ? target.e : ent("rock");
  await shot(name, (c) => {
    const m = modelFor(target, stateFor(e), alien, false), cam = new Cam(), tall = m.top + 0.5, s = (S * 0.78) / Math.max(tall, 2.6);
    cam.set(0.35, (22 * Math.PI) / 180, S / 2, S * 0.5, s, m.top / 2);
    const [fx, fy] = cam.project(0, 0, 0), sh = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    sh.addColorStop(0, "rgba(0,0,0,0.55)"); sh.addColorStop(1, "rgba(0,0,0,0)");
    c.save(); c.translate(fx, fy + s * 0.04); c.scale(s * 1.5, s * (0.12 + 0.5 * Math.abs(Math.sin((22 * Math.PI) / 180)))); c.fillStyle = sh; c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill(); c.restore();
    m.draw(c, cam, 1);
  }, S, S);
}
async function examineSet() {
  const kinds: [string, any][] = [["vyse", ent("vyse", { addProps: Q.I, dir: 1 })], ["crystal-red", ent("crystal", { color: "red", dir: 3 })], ["tablet-ROCK", ent("tablet", { word: "ROCK" })],
    ["tablet-PUSH", ent("tablet", { word: "PUSH" })], ["mirror", ent("mirror", { dir: 1 })], ["filter-blue", ent("filter", { color: "blue" })], ["prism", ent("prism")], ["combiner", ent("combiner")], ["splitter", ent("splitter")],
    ["water", ent("water")], ["floe", ent("floe")], ["ice", ent("ice")], ["steam", ent("steam")], ["sand", ent("sand")], ["rock", ent("rock")], ["scarab", ent("scarab")], ["statue", ent("statue")],
    ["door", ent("door", { closed: true })], ["gate", ent("gate", { closed: true, word: "A" })], ["plate", ent("plate", { word: "A" })], ["stair", ent("stair")], ["coal", ent("coal")], ["wood", ent("wood")],
    ["brazier", ent("brazier", { burning: true })], ["torch", ent("torch", { color: "white", dir: 1 })], ["barque", ent("barque")], ["sleeper", ent("sleeper")], ["stone", ent("stone")], ["apex", ent("apex")],
    ["eye", ent("eye")], ["walker", ent("walker", { dir: 1 })], ["well", ent("well", { word: "A" })], ["portal", ent("portal", { word: "A" })], ["cat", ent("cat")], ["croc", ent("croc")], ["glass", ent("glass")], ["shaft", ent("shaft", { dir: 1 })]];
  for (const [n, e] of kinds) await examineOne(`examine/${n}`, { kind: "ent", e }, 0);
  await examineOne("examine/inlay", { kind: "inlay", q: { noun: "ROCK", color: "red", obj: "PUSH" }, x: 1, y: 1 }, 0);
  for (const f of FLOORS) for (const [n, t] of [["floor", FLOOR], ["wall", WALL], ["grille", GRILLE], ["lintel", LINTEL]] as const) await examineOne(`examine/tiles/${f.dir}/${n}`, { kind: "tile", tile: t, x: 3, y: 2 }, f.alien);
}

/** The shadow-play figures of the opening and closing films (introArt.ts). */
async function introSet() {
  const f = (name: string, d: (c: C) => void, fade = false) => fitShot(`intro/${name}`, d, { max: 3, floor: 60, fade, pad: fade ? 70 : 16 });
  await f("vyse-standing", (c) => drawVyse(c, 0, 0, 2.1, { facing: 1 }, 1));
  await f("vyse-walking", (c) => drawVyse(c, 0, 0, 2.1, { facing: 1, walk: 1.2, stride: 10, lift: 5, lean: 0.1, vx: 40 }, 1));
  await f("vyse-torch", (c) => { const p = drawVyse(c, 0, 0, 2.1, { facing: 1, torch: true, front: { x: 15, y: -22 }, torchAng: 0.4 }, 1); torchFlame(c, p.flame[0], p.flame[1], 7, 1, 1); });
  await f("vyse-pushing", (c) => drawVyse(c, 0, 0, 2.1, { facing: 1, walk: 0.6, stride: 10, lift: 5, lean: 0.38, crouch: 0.12, head: -0.3, vx: 80, back: { x: 21, y: -1 }, front: { x: 21, y: -6 } }, 1));
  await f("vyse-crouching", (c) => drawVyse(c, 0, 0, 2.1, { facing: 1, crouch: 0.8, head: -0.4, eye: 1.7 }, 1));
  await f("hat", (c) => drawHat(c, 0, 0, 4, 0));
  await f("torch-flame", (c) => torchFlame(c, 0, 0, 26, 1, 1), true);
  await f("keg-rolling", (c) => kegRolling(c, 0, 0, 4, 0.4));
  await f("keg-standing", (c) => kegStanding(c, 0, 0, 3.4, 1));
  await f("camel", (c) => camel(c, 0, 0, 2.5, 1, 1, 0));
  await f("jackal", (c) => jackal(c, 0, 0, 2.7, 1, 1, 0, 0));
  await f("bird-flying", (c) => bird(c, 0, 0, 6, 1, 1));
  await f("bird-perched", (c) => perched(c, 0, 0, 6, 1, 0, 0));
  await f("palm", (c) => palm(c, 0, 0, 200, 0.06, 1, 2, INK));
  await f("moon", (c) => moon(c, 0, 0, 60), true);
}

async function uiSet() {
  // the round buttons of the touch screen
  for (const name of ["menu", "undo", "reset", "book", "eye", "wait"]) await shot(`ui/button-${name}`, (c) => {
    c.fillStyle = "rgba(20,14,8,0.72)"; c.beginPath(); c.arc(64, 64, 56, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "rgba(240,212,138,0.55)"; c.lineWidth = 3; c.stroke();
    c.strokeStyle = "#f0d48a"; c.lineWidth = 6; c.lineCap = c.lineJoin = "round"; touchIcon(c, name, 64, 64, 25);
  }, 128, 128);
  // the colour-blind aid's marks, one for each light
  for (const col of LIGHTS) await shot(`ui/color-mark-${col}`, (c) => colorMark(c, col, 64, 64, 40), 128, 128);
  // a sentence as the screen writes it: the noun, the verb's coloured bar, the sign
  for (const col of LIGHTS) await shot(`ui/sentence-${col}`, (c) => drawClause(c, { noun: "ROCK", color: col, obj: col === "blue" || col === "magenta" || col === "cyan" ? "SAND" : "PUSH" }, clauseWidth(64) / 2 + 12, 44, 64, 1), clauseWidth(64) + 24, 88);
}

async function cursorSet() {
  for (const f of ["cursor", "cursor@2x"]) {
    const im = new Image(); im.src = `/src/images/${f}.png`; await im.decode();
    const [cv, c] = canvas(im.width, im.height); c.drawImage(im, 0, 0);
    kept.push({ name: `cursor/${f}`, w: cv.width, h: cv.height, thumb: thumbOf(cv) });
  }
}

// ------------------------------------------------------------------------------------------------ contact sheets

function checker(c: C, w: number, h: number) {
  c.fillStyle = "#3c3228"; c.fillRect(0, 0, w, h);
  c.fillStyle = "#463a2e"; for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 16 : 0; x < w; x += 32) c.fillRect(x, y, 16, 16);
}
async function sheet(name: string, list: Kept[], title: string) {
  if (!list.length) return;
  // a common scale from the usual size in the folder; anything wider takes as much of its row as it needs. Pictures
  // from folders inside this one start a new row under the folder's name
  const dir = name.split("/").slice(0, -1).join("/"), groupOf = (it: Kept) => it.name.slice(dir.length + 1).split("/").slice(0, -1).join("/");
  const hs = list.map((k) => k.thumb.height).sort((a, b) => a - b), typical = hs[Math.floor(hs.length / 2)];
  const base = Math.min(1, 180 / typical), SW = 1600;
  type Cell = { it: Kept; k: number; w: number; h: number };
  const rows: { head?: string; cells: Cell[] }[] = []; let row: Cell[] = [], used = 0, group: string | null = null;
  const flush = () => { if (row.length) rows.push({ cells: row }); row = []; used = 0; };
  for (const it of list) {
    const g = groupOf(it);
    if (g !== group) { flush(); if (g) rows.push({ head: g, cells: [] }); group = g; }
    const k = Math.min(base, 180 / it.thumb.height, (SW - 24) / it.thumb.width), c: Cell = { it, k, w: Math.max(110, Math.ceil(it.thumb.width * k) + 12), h: Math.ceil(it.thumb.height * k) + 26 };
    if (row.length && used + c.w > SW) flush();
    row.push(c); used += c.w;
  }
  flush();
  const rh = (r: (typeof rows)[number]) => (r.head ? 30 : Math.max(...r.cells.map((q) => q.h)));
  const width = Math.max(400, ...rows.map((r) => r.cells.reduce((s, c) => s + c.w, 0))) + 16, height = rows.reduce((s, r) => s + rh(r), 0) + 56;
  const [cv, c] = canvas(width, height);
  checker(c, cv.width, cv.height);
  c.fillStyle = "#f0d48a"; c.font = "600 22px Cinzel"; c.fillText(title, 12, 30);
  let y = 44;
  for (const r of rows) {
    const h = rh(r);
    if (r.head) { c.textAlign = "left"; c.fillStyle = "#f0d48a"; c.font = "600 16px Cinzel"; c.fillText(r.head, 12, y + 22); y += h; continue; }
    let x = 8; c.font = "11px sans-serif"; c.textAlign = "center";
    for (const q of r.cells) {
      const w = q.it.thumb.width * q.k, hh = q.it.thumb.height * q.k;
      c.drawImage(q.it.thumb, x + (q.w - w) / 2, y + (h - 20 - hh) / 2, w, hh);
      c.fillStyle = "#e8dcc0"; c.fillText(q.it.name.split("/").pop()!.slice(0, Math.floor(q.w / 6)), x + q.w / 2, y + h - 8);
      x += q.w;
    }
    y += h;
  }
  await put(name, cv);
}
async function sheets() {
  const dirs = new Map<string, Kept[]>();
  for (const it of kept) {
    const parts = it.name.split("/");
    for (let i = 1; i < parts.length; i++) { const d = parts.slice(0, i).join("/"); if (!dirs.has(d)) dirs.set(d, []); dirs.get(d)!.push(it); }
  }
  for (const [d, list] of dirs) {
    // a folder with folders in it gets a sheet of the lot only when it stays readable
    if (list.length > 400) continue;
    await sheet(`${d}/_sheet`, list, d);
  }
  if (only) return;
  // everything, small, folder by folder
  const cell = 72, cols = 22, tops = [...new Set(kept.map((k) => k.name.split("/")[0]))];
  let rows = 0; for (const t of tops) rows += Math.ceil(kept.filter((k) => k.name.split("/")[0] === t).length / cols);
  const [cv, c] = canvas(cols * cell + 16, rows * cell + tops.length * 30 + 50);
  checker(c, cv.width, cv.height);
  c.fillStyle = "#f0d48a"; c.font = "600 24px Cinzel"; c.fillText("VYSE — every sprite and tile", 10, 32);
  let y = 50;
  for (const t of tops) {
    const list = kept.filter((k) => k.name.split("/")[0] === t);
    c.fillStyle = "#f0d48a"; c.font = "600 16px Cinzel"; c.fillText(`${t} (${list.length})`, 10, y + 18); y += 26;
    list.forEach((it, i) => {
      const x = 8 + (i % cols) * cell, yy = y + Math.floor(i / cols) * cell, s = Math.min((cell - 4) / it.thumb.width, (cell - 4) / it.thumb.height);
      c.drawImage(it.thumb, x + (cell - it.thumb.width * s) / 2, yy + (cell - it.thumb.height * s) / 2, it.thumb.width * s, it.thumb.height * s);
    });
    y += Math.ceil(list.length / cols) * cell + 4;
  }
  await put("_contact-sheet", cv);
}

// ------------------------------------------------------------------------------------------------ all of it

try {
  const hiero = new FontFace("Hiero", "url(/src/fonts/hiero.woff2)"); document.fonts.add(hiero); await hiero.load().catch(() => {});
  await document.fonts.load("700 40px Cinzel"); await document.fonts.load("800 40px 'JetBrains Mono'"); await document.fonts.load("600 20px Cinzel"); await document.fonts.ready;
  const sets: [string, () => Promise<void>][] = [
    ["pieces", piecesSet], ["vyse", vyseSet], ["crystals", crystalSet], ["tablets", tabletSet], ["glyphs", glyphSet], ["pieces-by-floor", byFloorSet], ["deeper", deeperSet],
    ["creatures", creatureSet], ["critters", critterSet], ["tiles", tilesSet], ["murals", muralSet], ["examine", examineSet], ["intro", introSet], ["ui", uiSet], ["cursor", cursorSet],
  ];
  for (const [top, f] of sets) {
    if (!want(top) && !(top === "glyphs" && want("nouns"))) continue;
    nextId = 1 + hashText(top) % 1000;
    say(`drawing ${top}...`); await f();
  }
  say(`sheets for ${kept.length} pictures...`); await sheets();
  if (fails.length) console.error("FAILED:\n" + fails.join("\n"));
  say(`done: ${kept.length} pictures, ${fails.length} failed`);
  (window as any).SPRITES_DONE = true;
} catch (e: any) {
  (window as any).SPRITES_ERR = String(e?.stack ?? e);
}
