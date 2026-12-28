// Small pictures of what the designer places: the game's own sprites, drawn once into little canvases and kept.
import { Ent } from "../../core/sim";
import { Color, Kind, Q } from "../../core/words";
import { art, hexPath } from "../../render/pieces";
import { drawEnt } from "../../render/sprites";
import { mixHex, palette } from "../../render/theme";
import { Piece, Tile } from "./model";
import { Entry } from "./palette";

/** A piece as the engine's thing, standing still, for drawing. */
export function entOf(p: Piece, id = 7): Ent {
  const k = p.kind as Kind;
  return {
    id, kind: k, x: 0, y: 0, dir: (p.dir % 6) as Ent["dir"], color: p.color as Color | undefined, word: p.word, socket: p.socket,
    rail: p.rail === undefined ? undefined : p.rail % 3, pivot: p.pivot, asleep: p.asleep, burning: p.burning, watch: p.watch, chained: p.chained,
    closed: k === "door" || k === "gate", props: k === "stair" && !p.chained ? Q.OPEN : k === "coal" ? Q.HOT : k === "brazier" && p.burning ? Q.HOT | Q.GLOW : 0, neg: 0, given: 0,
  };
}

/** A hex of tile, in the colours of the floor. */
export function drawTile(c: CanvasRenderingContext2D, tile: Tile, x: number, y: number, T: number, alien: number) {
  const pal = palette(alien);
  c.save();
  c.beginPath(); hexPath(c, x, y, T * 0.96);
  if (tile === "void") {
    c.setLineDash([T * 0.08, T * 0.08]); c.strokeStyle = "rgba(240,212,138,0.45)"; c.lineWidth = Math.max(1, T * 0.03); c.stroke();
    c.restore(); return;
  }
  const top = tile === "wall" ? pal.wallLight : pal.floorA, low = tile === "wall" ? pal.wall : pal.floorB;
  const g = c.createLinearGradient(0, y - T * 0.5, 0, y + T * 0.5);
  g.addColorStop(0, top); g.addColorStop(1, low);
  c.fillStyle = g; c.fill();
  c.strokeStyle = tile === "wall" ? pal.mortar : pal.floorEdge; c.lineWidth = Math.max(1, T * 0.04); c.stroke();
  c.clip();
  if (tile === "grille") {
    c.strokeStyle = mixHex(pal.wall, "#000000", 0.2); c.lineWidth = Math.max(1.5, T * 0.075);
    for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x + k * T * 0.2, y - T * 0.6); c.lineTo(x + k * T * 0.2, y + T * 0.6); c.stroke(); }
    c.lineWidth = Math.max(1, T * 0.05); c.beginPath(); c.moveTo(x - T, y); c.lineTo(x + T, y); c.stroke();
  } else if (tile === "lintel") {
    c.fillStyle = pal.wall; c.translate(x, y); c.rotate(-0.35);
    c.fillRect(-T * 0.6, -T * 0.13, T * 1.2, T * 0.26);
    c.strokeStyle = pal.mortar; c.lineWidth = Math.max(1, T * 0.03); c.strokeRect(-T * 0.6, -T * 0.13, T * 1.2, T * 0.26);
  } else if (tile === "wall") {
    c.strokeStyle = pal.mortar; c.lineWidth = Math.max(1, T * 0.025);
    for (const yy of [-0.18, 0.12]) { c.beginPath(); c.moveTo(x - T, y + yy * T); c.lineTo(x + T, y + yy * T); c.stroke(); }
  }
  c.restore();
}

/** A piece, centred on (x, y), a hex T across. */
export function drawPiece(c: CanvasRenderingContext2D, p: Piece, x: number, y: number, T: number, now = 0, alpha = 1) {
  c.save();
  drawEnt(c, entOf(p), x, y, T, { t: now, alpha, open: p.kind === "stair" && !p.chained ? 1 : 0, still: 0, icon: false, shore: p.kind === "water" ? 0 : undefined });
  c.restore();
}

const CACHE = new Map<string, HTMLCanvasElement>();
/** An entry's picture, `size` pixels square, kept. */
export function iconOf(e: Entry, size: number, alien: number, piece?: Piece): HTMLCanvasElement {
  const p = piece ?? e.piece?.();
  const key = `${e.id}|${size}|${alien}|${p ? JSON.stringify({ ...p, raw: 0 }) : ""}`;
  let cv = CACHE.get(key);
  if (cv) return cv;
  cv = document.createElement("canvas");
  cv.width = cv.height = Math.max(8, Math.round(size));
  const c = cv.getContext("2d")!;
  const T = size * 0.78, x = size / 2, y = size / 2;
  const keep = art.alien;
  art.alien = alien;
  try {
    if (e.tile) drawTile(c, e.tile, x, y, T, alien);
    else if (p) {
      // a pale floor under it, so dark things read
      drawTile(c, "floor", x, y + size * 0.04, T, alien);
      c.globalAlpha = 1;
      drawPiece(c, p, x, y + size * 0.02, T * 0.95);
    } else drawToolIcon(c, e.tool!, x, y, size);
  } catch { /* a kind the sprites do not know yet: its name will do */ }
  art.alien = keep;
  if (CACHE.size > 600) CACHE.clear();
  CACHE.set(key, cv);
  return cv;
}

function drawToolIcon(c: CanvasRenderingContext2D, tool: string, x: number, y: number, size: number) {
  c.strokeStyle = "#f0d48a"; c.fillStyle = "#f0d48a"; c.lineWidth = Math.max(1.5, size * 0.05); c.lineCap = "round";
  if (tool === "rail") {
    c.setLineDash([size * 0.06, size * 0.08]);
    c.beginPath(); c.moveTo(x - size * 0.32, y + size * 0.2); c.quadraticCurveTo(x, y - size * 0.4, x + size * 0.32, y + size * 0.2); c.stroke();
    c.setLineDash([]);
    for (const [dx, dy] of [[-0.32, 0.2], [0, -0.1], [0.32, 0.2]]) { c.beginPath(); c.arc(x + dx * size, y + dy * size, size * 0.06, 0, 6.283); c.fill(); }
  } else {
    // a little slab with a line of light: a sentence in the floor
    c.fillStyle = "#4a3820"; c.beginPath(); c.roundRect(x - size * 0.34, y - size * 0.18, size * 0.68, size * 0.36, size * 0.05); c.fill();
    c.strokeStyle = "#a87d2c"; c.lineWidth = Math.max(1, size * 0.025); c.stroke();
    c.strokeStyle = "#ff4a3d"; c.lineWidth = Math.max(1.5, size * 0.05); c.beginPath(); c.moveTo(x - size * 0.12, y); c.lineTo(x + size * 0.12, y); c.stroke();
    c.fillStyle = "#f3e4bf";
    for (const dx of [-0.22, 0.22]) { c.beginPath(); c.roundRect(x + dx * size - size * 0.07, y - size * 0.07, size * 0.14, size * 0.14, size * 0.02); c.fill(); }
  }
}
