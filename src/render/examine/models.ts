// What the Examine viewer holds up: a stone block and the thing on it, built for the turntable in view3d.ts.
// Every model is drawn from the game's own art: sprites stand on the block as thick cut-outs, crystals are faceted
// glass in their verb's colour, tablets and inlays are slabs carrying the game's engraved bitmaps under raking light.
import { Ent, State, has, isWayOut } from "../../core/sim";
import { Color, Q, SIGNS, Sign, isSign } from "../../core/words";
import { save } from "../../save";
import { aid, colorMark } from "../colorAid";
import { drawSign, face as tabletFace, cutPicture, hexPath, kit, plinth } from "../pieces";
import { paintedInlay, type Clause } from "../room";
import { drawScene } from "../scenes";
import { drawEnt, drawWater, glint, glow, type Look } from "../sprites";
import { BEAM_RGB, palette } from "../theme";
import { Relit } from "./carving";
import { hexRGB, iceFace, kept, mixRGB, softGlow, softShadow, stars, stoneFace, toolMarks } from "./textures";
import { Cam, Face, KEY, Mesh, RGB, V3, face, lightOf, mesh, plane, pt, render } from "./view3d";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const S3 = Math.sqrt(3);
/** The block: corner radius and height, in object units. */
export const R = 1, H = 0.5;
/** A sprite's hex, in object units: a little wider than the block, as a figure on a pedestal is. */
const TU = 1.95;

export interface Model {
  /** How high it reaches above the floor of the turntable, for framing. */
  top: number;
  /** Anything to draw before the block (shadows), the block, the thing; told whether we look from below. */
  draw(c: C, cam: Cam, t: number): void;
}

// ------------------------------------------------------------------------------------------------ the block

/** Corners of a pointy hex (a corner toward the eye at rest, like the room's hexes) of corner radius r. */
const corner = (k: number, r: number): [number, number] => { const a = Math.PI / 6 + (k * Math.PI) / 3; return [Math.cos(a) * r, Math.sin(a) * r]; };

interface BlockLook { top: [string, string]; side: [string, string]; seam: number; key: string; courses?: number; panel?: boolean; flags?: boolean; dark?: string }
/** The room's own stone, as its floor and walls are painted. */
export function roomStone(alien: number, key: string): BlockLook {
  const p = palette(alien);
  return { top: [p.floorA, p.floorB], side: [mixHex(p.floorB, p.floorEdge, 0.3), mixHex(p.floorB, p.floorEdge, 0.62)], seam: p.seamGlow, key };
}
/** The scribes' sandstone, as the carved stones are painted (#cdb48a to #a88b62). */
export const SANDSTONE = (key: string): BlockLook => ({ top: ["#d6bd92", "#b89c70"], side: ["#cdb48a", "#a88b62"], seam: 0, key });
function mixHex(a: string, b: string, t: number) { const m = mixRGB(hexRGB(a), hexRGB(b), t); return "#" + m.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""); }

/**
 * A hex block of stone with worn edges: a bevel all round its top and foot (each corner knocked about a little
 * differently), faces carrying grain, pits, cracks and chips. Its top is at y0 + h.
 */
export function block(m: Mesh, L: BlockLook, o: { r?: number; h?: number; y0?: number; seed?: number; topTex?: HTMLCanvasElement | null } = {}) {
  const r = o.r ?? R, h = o.h ?? H, y0 = o.y0 ?? 0, seed = o.seed ?? 1, bev = Math.min(0.07, h * 0.18);
  const jit = (k: number, s: number) => { const v = Math.sin(k * 12.9898 + seed * 78.233 + s * 3.1) * 43758.5453; return v - Math.floor(v); };
  const ring = (y: number, rr: number, s: number) => Array.from({ length: 6 }, (_, k) => { const q = rr * (1 - jit(k, s) * 0.035), [x, z] = corner(k, q); return pt(m, x, y + (jit(k, s + 7) - 0.5) * bev * 0.5 * (s === 1 ? 1 : 0), z); });
  const top = ring(y0 + h, r - bev, 1), up = ring(y0 + h - bev, r, 2), lo = ring(y0 + bev, r, 3), bot = ring(y0, r - bev, 4);
  const inside: V3 = [0, y0 + h / 2, 0];
  const edge = r; // a side's width
  const tw = 256, th = Math.max(32, Math.round((256 * (h - bev * 2)) / edge));
  const sideTex = stoneFace(L.key + "|side", tw * 6, th, L.side[0], L.side[1], { courses: L.courses, panel: false, seam: L.seam > 0.5 ? L.seam : 0, dark: L.dark });
  const S = 256, topTex = o.topTex === null ? null : o.topTex ?? stoneFace(L.key + "|top", S, S, L.top[0], L.top[1], { chips: false, flags: L.flags });
  const tuv = (k: number, rr: number) => { const [x, z] = corner(k, rr); return [(x / r) * 0.5 * S + S / 2, (z / r) * 0.5 * S + S / 2]; };
  const topRGB = hexRGB(L.top[0]), sideRGB = hexRGB(L.side[0]), lipRGB = mixRGB(topRGB, [255, 244, 214], 0.15);
  face(m, top, topTex ? { rgb: topRGB, tex: { img: topTex, uv: top.flatMap((_, k) => tuv(k, r - bev)) }, line: 0.35 } : { rgb: topRGB, line: 0.35 }, inside);
  for (let k = 0; k < 6; k++) {
    const n = (k + 1) % 6;
    face(m, [top[k], top[n], up[n], up[k]], { rgb: lipRGB, lip: 0.55, line: 0.25 }, inside);
    face(m, [up[k], up[n], lo[n], lo[k]], { rgb: sideRGB, tex: { img: sideTex, uv: [k * tw, 0, k * tw + tw, 0, k * tw + tw, th, k * tw, th] }, line: 0.4 }, inside);
    face(m, [lo[k], lo[n], bot[n], bot[k]], { rgb: mixRGB(sideRGB, [30, 18, 8], 0.35), line: 0.3 }, inside);
  }
  const under = stoneFace(L.key + "|under", 256, 256, L.side[1], L.side[1], { chips: false });
  face(m, bot.slice(), { rgb: mixRGB(sideRGB, [20, 12, 6], 0.3), tex: { img: under, uv: bot.flatMap((_, k) => tuv(k, r - bev)) }, line: 0.35 }, inside);
  return { top: y0 + h, r };
}

/** A flat bitmap lying on a level face (a decal): drawn after the face it lies on. */
function decal(m: Mesh, img: HTMLCanvasElement, cx: number, cz: number, y: number, half: number, f: Partial<Face> = {}) {
  const s = img.width, q = [pt(m, cx - half, y, cz - half), pt(m, cx + half, y, cz - half), pt(m, cx + half, y, cz + half), pt(m, cx - half, y, cz + half)];
  face(m, q, { rgb: [255, 255, 255], tex: { img, uv: [0, 0, s, 0, s, s, 0, s], lit: true }, late: true, ...f }, [cx, y - 1, cz]);
}

// ------------------------------------------------------------------------------------- a sprite as a cut-out

const FLAT_TOP = new Set(["stair", "plate", "well", "portal", "apex", "glass", "croc"]);

function lookOf(e: Ent, s: State, t: number, blank: boolean): Look {
  let lit: Color | undefined;
  for (const g of s.segs) if (g.formed && g.din >= 0 && g.dout < 0 && g.x === e.x && g.y === e.y) lit = g.color;
  const held = e.kind === "plate" && s.ents.some((o) => !o.dead && o !== e && o.x === e.x && o.y === e.y);
  // a crocodile in the hand is drawn out of its water, basking
  return { t, alpha: 1, blank, lit, open: e.closed || (e.kind === "stair" && !isWayOut(e)) ? 0 : 1, held, will: has(e, Q.I) ? 1 : 0, still: 10, dry: e.kind === "croc" };
}

/**
 * Things that stand on a little plinth of their own in the room (a statue, a lamp, an eye): the room draws that plinth
 * from above under the figure. Here it is taken out of the figure and laid on the top of the block, its pointer still
 * showing the way the thing faces.
 */
const OWN_PLINTH: Partial<Record<string, { w: number; tone: [string, string, string]; point: string; extra?: number[] }>> = {
  statue: { w: 0.82, tone: ["#e6d6b0", "#ab976e", "#6a583c"], point: "#e0ae4c" },
  torch: { w: 0.66, tone: ["#e2c48a", "#a88652", "#6a4f2a"], point: "#ffd977" },
  eye: { w: 0.8, tone: ["#5b4a44", "#362a28", "#1a1210"], point: "#c9973a", extra: [0.68] },
  shaft: { w: 0.72, tone: ["#ecd6a6", "#b89466", "#6e5232"], point: "#fff3c4" },
};
/** A drawing context that draws everything except the given paths. */
function without(g: C, skip: Set<Path2D>): C {
  return new Proxy(g, {
    get(t, k) {
      const v = (t as any)[k];
      if (k === "fill" || k === "stroke") return (...a: any[]) => (a[0] instanceof Path2D && skip.has(a[0]) ? undefined : v.apply(t, a));
      return typeof v === "function" ? v.bind(t) : v;
    },
    set(t, k, v) { (t as any)[k] = v; return true; },
  });
}

/** The figure as the room draws it, made solid: a slab as thick as a hand, its back the same shape in worked stone. */
class Card implements Model {
  top = H + TU * 1.2;
  private cv = document.createElement("canvas"); private back = document.createElement("canvas"); private edge = document.createElement("canvas");
  private base = mesh();
  private frame = 0;
  constructor(private e: Ent, private s: State, private blank: boolean, stone: BlockLook) {
    block(this.base, stone);
    decal(this.base, softShadow(), 0, 0, H + 0.002, 0.95, { a: 0.9 });
    const own = OWN_PLINTH[e.kind];
    if (own) {
      const w = own.w, paths = [kit.HEX(w), kit.HEX(w * 0.95), `M${w * 0.62} 0L${w * 0.42} -0.09Q${w * 0.47} 0 ${w * 0.42} 0.09Z`, ...(own.extra ?? []).map((q) => kit.HEX(q))];
      this.skip = new Set(paths.map((d) => kit.D(d)));
      // the plinth itself, flat on the block, the size it is in the room
      const cv = document.createElement("canvas"); cv.width = cv.height = 512; const g = cv.getContext("2d")!, T = ((256 * TU) / R) * 0.86;
      g.translate(256, 256); g.scale(T, T); g.lineJoin = g.lineCap = "round"; plinth(g, T, w, e.dir, own.tone, own.point);
      decal(this.base, cv, 0, 0, H + 0.003, R);
    }
  }
  private skip: Set<Path2D> | null = null;
  draw(c: C, cam: Cam, t: number) {
    const T = Math.max(48, Math.min(400, Math.round((TU * cam.s) / 8) * 8)), W = Math.round(T * 1.5), Hc = Math.round(T * 1.6), cy = T * 1.15;
    // repaint the figure at thirty frames a second: it breathes and looks about, as in the room
    if (this.cv.width !== W || this.cv.height !== Hc || this.frame++ % 2 === 0) this.paint(W, Hc, T, cy, t);
    const wu = (W / T) * TU, yTop = H + (cy / T + 0.36) * TU, yBot = yTop - (Hc / T) * TU;
    const under = cam.pitch < 0;
    if (!under) render(c, cam, [this.base]);
    // the slab: layers from the far face to the near one
    const d = 0.11, nz = cam.dir(0, 0, 1), front = nz[2] > 0;
    const edgeOn = Math.hypot(nz[0], nz[1]), n = Math.max(2, Math.min(30, Math.ceil((d * cam.s * edgeOn) / 1.1)));
    const [lr, , lb] = lightOf(front ? nz : [-nz[0], -nz[1], -nz[2]]), m = (lr + lb) / 2;
    // the side of the slab we can see, and how much of the key light it takes
    const sx = cam.dir(1, 0, 0)[2] > 0 ? 1 : -1, side = lightOf(cam.dir(sx, 0, 0));
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), z = front ? -d / 2 + d * k : d / 2 - d * k;
      const img = i === n - 1 ? (front ? this.cv : this.back) : this.edge;
      plane(c, cam, img, W, Hc, [-wu / 2, yTop, z], [wu / 2, yTop, z], [-wu / 2, yBot, z]);
      // the thickness catches the key light on one side
      if (i === n - 2 && n > 3) { c.save(); c.globalAlpha = Math.min(0.45, Math.max(0, side[0] - 0.4) * 0.5); c.globalCompositeOperation = "lighter"; plane(c, cam, this.lit, W, Hc, [-wu / 2, yTop, z], [wu / 2, yTop, z], [-wu / 2, yBot, z]); c.restore(); }
    }
    // the face turned from the light falls into shade
    if (m < 0.95) { c.save(); c.globalAlpha = Math.min(0.7, (1 - m) * 0.75); plane(c, cam, this.edge, W, Hc, [-wu / 2, yTop, front ? d / 2 : -d / 2], [wu / 2, yTop, front ? d / 2 : -d / 2], [-wu / 2, yBot, front ? d / 2 : -d / 2]); c.restore(); }
    if (under) render(c, cam, [this.base]);
  }
  private lit = document.createElement("canvas");
  private paint(W: number, Hc: number, T: number, cy: number, t: number) {
    for (const cv of [this.cv, this.back, this.edge, this.lit]) if (cv.width !== W || cv.height !== Hc) { cv.width = W; cv.height = Hc; }
    const g = this.cv.getContext("2d", { willReadFrequently: true })!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, Hc);
    drawEnt(this.skip ? without(g, this.skip) : g, this.e, W / 2, cy, T, lookOf(this.e, this.s, t, this.blank));
    // the shadow the room lays at its foot belongs to the floor, and the glow it throws to the air: lift both off, so
    // that only the figure itself is cut out (faint pixels go; the edge keeps its anti-aliasing)
    const im = g.getImageData(0, 0, W, Hc), p = im.data, foot = Math.round(cy + T * 0.16) * W * 4;
    for (let i = 3; i < p.length; i += 4) {
      const a = p[i]; if (a === 255 || a === 0) continue;
      if (i > foot && a < 160 && p[i - 3] < 80 && p[i - 2] < 56 && p[i - 1] < 36) { p[i] = 0; continue; }
      p[i] = a < 96 ? 0 : a < 160 ? ((a - 96) * 255) / 64 : a;
    }
    g.putImageData(im, 0, 0);
    // its edge: the shape, in the dark of the sprites' outline
    const e = this.edge.getContext("2d")!; e.clearRect(0, 0, W, Hc); e.globalCompositeOperation = "source-over"; e.drawImage(this.cv, 0, 0); e.globalCompositeOperation = "source-in"; e.fillStyle = "#2a1a0c"; e.fillRect(0, 0, W, Hc); e.globalCompositeOperation = "source-over";
    const l = this.lit.getContext("2d")!; l.clearRect(0, 0, W, Hc); l.drawImage(this.cv, 0, 0); l.globalCompositeOperation = "source-in"; l.fillStyle = "#ffcf8a"; l.fillRect(0, 0, W, Hc); l.globalCompositeOperation = "source-over";
    // its back: the same figure in the stone it was cut from, darker, with the tool marks still on it
    const b = this.back.getContext("2d")!; b.clearRect(0, 0, W, Hc); b.filter = "grayscale(0.55) brightness(0.48) sepia(0.35)"; b.drawImage(this.cv, 0, 0); b.filter = "none";
    b.globalCompositeOperation = "source-atop"; b.drawImage(toolMarks("back", 256, 256), 0, 0, W, Hc); b.globalCompositeOperation = "source-over";
  }
}

/** A thing that lies flat (a stair, a plate, a portal): set into the top of the block as the room shows it. */
class Inset implements Model {
  top = H + 0.4;
  private cv = document.createElement("canvas");
  private m = mesh();
  private frame = 0;
  constructor(private e: Ent, private s: State, private blank: boolean, stone: BlockLook) {
    this.cv.width = this.cv.height = 512;
    block(this.m, stone);
    decal(this.m, this.cv, 0, 0, H + 0.004, R);
  }
  draw(c: C, cam: Cam, t: number) {
    if (this.frame++ % 2 === 0) {
      const g = this.cv.getContext("2d")!; g.clearRect(0, 0, 512, 512);
      // a hex of the room is T wide across its flats: here the block's top
      drawEnt(g, this.e, 256, 256, 512 * (S3 / 2) * 0.94, lookOf(this.e, this.s, t, this.blank));
      // only what lies within the hex: the light a stair throws up belongs to the room
      g.globalCompositeOperation = "destination-in"; g.beginPath(); hexPath(g, 256, 256, 512 * (S3 / 2) * 0.99); g.fill(); g.globalCompositeOperation = "source-over";
    }
    render(c, cam, [this.m]);
  }
}

// --------------------------------------------------------------------------------------------- crystals

/** Raise a faceted solid around the x axis: rings of (x, radius), closed by a point or a flat end. */
function lathe(m: Mesh, rings: [number, number][], y: number, sides: number, f: (k: number, i: number) => Omit<Face, "idx">, tipF?: Omit<Face, "idx">, baseF?: Omit<Face, "idx">, spin = 0) {
  const ids = rings.map(([x, r]) => r === 0 ? [pt(m, x, y, 0)] : Array.from({ length: sides }, (_, k) => { const a = spin + (k * TAU) / sides; return pt(m, x, y + Math.cos(a) * r, Math.sin(a) * r); }));
  const mid: V3 = [(rings[0][0] + rings[rings.length - 1][0]) / 2, y, 0];
  for (let i = 0; i < rings.length - 1; i++) {
    const A = ids[i], B = ids[i + 1];
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      const q = B.length === 1 ? [A[k], A[n], B[0]] : A.length === 1 ? [A[0], B[n], B[k]] : [A[k], A[n], B[n], B[k]];
      face(m, q, B.length === 1 && tipF ? tipF : f(k, i), mid);
    }
  }
  if (baseF && ids[0].length > 1) face(m, ids[0].slice(), baseF, mid);
  return ids;
}

class Crystal implements Model {
  top = H + 1.05;
  private base = mesh();
  private glass = mesh();
  private mount = mesh();
  private rgb: RGB; private col: Color; private dead: boolean; private night: boolean; private clear: boolean;
  constructor(private e: Ent, stone: BlockLook) {
    const asleep = !!e.asleep && !e.awake, own: Color = e.color ?? "red", col: Color = e.awake ?? own;
    this.col = asleep ? own : col; this.night = col === "night"; this.clear = col === "clear"; this.dead = asleep || this.clear;
    const rgb: RGB = this.night ? [74, 56, 122] : this.clear ? [190, 218, 228] : (BEAM_RGB[col] ?? [205, 235, 240]) as RGB;
    this.rgb = asleep ? mixRGB(rgb, [128, 124, 122], 0.7) : rgb;
    block(this.base, stone);
    decal(this.base, softShadow(), 0, 0, H + 0.002, 0.8, { a: 0.6 });
    if (!this.dead || this.clear) decal(this.base, softGlow(this.night ? [40, 20, 80] : mixRGB(this.rgb, [255, 255, 255], 0.2).map(Math.round) as RGB), 0, 0, H + 0.003, 1.1, { add: !this.night, a: 0.9 });
  }
  /** Rebuilt every frame: it hovers. */
  private build(y: number) {
    const g = this.glass, mt = this.mount; g.p.length = 0; g.f.length = 0; mt.p.length = 0; mt.f.length = 0;
    const rgb = this.rgb, dark = mixRGB(rgb, [12, 4, 26], 0.55), body = (k: number): Omit<Face, "idx"> => ({
      rgb: k % 2 ? mixRGB(rgb, dark, 0.25) : mixRGB(rgb, [255, 255, 255], 0.12), a: this.clear ? 0.42 : 0.6, two: true, shine: 1.2, amb: this.dead ? 0.42 : 0.62,
      edge: this.night ? "rgba(236,200,110,0.85)" : `rgba(255,255,255,${this.dead ? 0.35 : 0.6})`,
    });
    // the flat end (the base, which reads) at -x; its point (which strikes) at +x; widest a little past the middle
    lathe(g, [[-0.72, 0.3], [0.08, 0.35], [0.94, 0]], y, 6, (k) => body(k), undefined, { rgb: this.night ? [42, 27, 77] : this.dead ? [233, 246, 250] : [255, 254, 246], amb: 1, a: 0.95 }, Math.PI / 6);
    // the gold mount round the flat end, wider than the stone
    const gold: Omit<Face, "idx"> = { rgb: [226, 170, 76], shine: 0.5, line: 0.6, lip: 0.6 };
    lathe(mt, [[-0.8, 0.33], [-0.8, 0.42], [-0.67, 0.42], [-0.67, 0.33]], y, 6, (_k, i) => i === 1 ? gold : { ...gold, rgb: [170, 118, 46] }, undefined, undefined, Math.PI / 6);
  }
  draw(c: C, cam: Cam, t: number) {
    const y = H + 0.62 + Math.sin(t * 1.3) * 0.035;
    this.build(y);
    const under = cam.pitch < 0;
    if (!under) render(c, cam, [this.base]);
    const p = (x: number) => cam.project(x, y, 0);
    const [bx, by] = p(-0.72), [tx, ty] = p(0.94), [mx, my] = p(0.08);
    // its colour around it, strongest at the flat end
    if (!this.dead) { glow(c, bx, by, cam.s * 0.9, this.rgb, 0.3); glow(c, tx, ty, cam.s * 0.5, this.rgb, 0.3); }
    // the mount behind the glass if the flat end is away from us, in front if toward
    const baseNear = cam.dir(-1, 0, 0)[2] > 0;
    if (!baseNear) render(c, cam, [this.mount]);
    render(c, cam, [this.glass], { together: true });
    c.save();
    // depth: a soft light within, along the length of it
    c.globalCompositeOperation = "lighter";
    const lg = c.createLinearGradient(bx, by, tx, ty); const a = this.dead ? 0.12 : 0.35;
    lg.addColorStop(0, `rgba(255,255,255,${a})`); lg.addColorStop(0.5, `rgba(${this.rgb.join(",")},${a * 0.6})`); lg.addColorStop(1, `rgba(255,255,255,${a * 0.9})`);
    c.strokeStyle = lg; c.lineCap = "round"; c.lineWidth = cam.s * 0.28; c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.stroke();
    if (this.clear) {
      // quartz: a fire of every colour caught in it, waiting for one light to choose
      ["#ff3b30", "#ffb020", "#f2e23a", "#2fd46a", "#24c8f0", "#3a6cff", "#c04dff"].forEach((h, i) => {
        const q = ((t * 0.13) % 1) * 1.6 - 0.7 + i * 0.05, [x0, y0] = cam.project(q - 0.12, y - 0.25, 0.1), [x1, y1] = cam.project(q + 0.1, y + 0.25, -0.1);
        c.strokeStyle = h; c.globalAlpha = 0.3; c.lineWidth = cam.s * 0.035; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      });
      c.globalAlpha = 1;
    }
    // flaws and glints hung inside it, which catch the light only at their own angle
    for (let i = 0; i < 6; i++) {
      const fx = -0.5 + i * 0.22, fy = Math.sin(i * 2.1) * 0.15, fz = Math.cos(i * 1.7) * 0.15, [gx, gy] = cam.project(fx, y + fy, fz);
      const k = Math.pow(Math.max(0, Math.sin(cam.yaw * 2.2 + cam.pitch * 1.6 + i * 1.9)), 10);
      glint(c, gx, gy, cam.s * (0.05 + 0.08 * k), 0.2 + 0.8 * k);
    }
    c.restore();
    if (baseNear) render(c, cam, [this.mount]);
    // the point, where the word leaves it
    if (!this.dead) { const tw = 0.55 + 0.45 * Math.sin(t * 2.3 + this.e.id * 2); glow(c, tx, ty, cam.s * (0.22 + 0.05 * tw), mixRGB(this.rgb, [255, 255, 255], 0.5), 0.8); glint(c, tx, ty, cam.s * (0.12 + 0.06 * tw), 0.95, this.night ? "240,204,110" : "255,255,255"); }
    if (aid()) colorMark(c, this.col, mx, my, cam.s * 0.13, this.e.asleep && !this.e.awake ? 0.55 : 1);
    if (under) render(c, cam, [this.base]);
  }
}

// ----------------------------------------------------------------------------------------- glassware

/** Extrude a plan outline (x, z) between two heights. */
function prismOf(m: Mesh, pts: [number, number][], y0: number, y1: number, side: Omit<Face, "idx">, cap: Omit<Face, "idx">) {
  const a = pts.map(([x, z]) => pt(m, x, y0, z)), b = pts.map(([x, z]) => pt(m, x, y1, z));
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length, inside: V3 = [cx, (y0 + y1) / 2, cz];
  // concave outlines: orient each side from the outline's own winding, not from a middle point
  let area = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }
  for (let i = 0; i < pts.length; i++) { const n = (i + 1) % pts.length; face(m, area > 0 ? [a[i], b[i], b[n], a[n]] : [a[i], a[n], b[n], b[i]], side); }
  face(m, b.slice(), cap, inside); face(m, a.slice(), cap, inside);
}

class Glass implements Model {
  top = H + 1.3;
  private base = mesh(); private m = mesh();
  constructor(private e: Ent, stone: BlockLook) {
    block(this.base, stone);
    decal(this.base, softShadow(), 0, 0, H + 0.002, 0.8, { a: 0.6 });
    const glass: Omit<Face, "idx"> = { rgb: [167, 219, 230], a: 0.5, two: true, shine: 1.1, amb: 0.6, edge: "rgba(244,255,255,0.75)" };
    const k = 2.1, a = (e.dir * Math.PI) / 3;
    const turn = (p: [number, number][]) => p.map(([x, z]) => [(x * Math.cos(a) - z * Math.sin(a)) * k, (x * Math.sin(a) + z * Math.cos(a)) * k] as [number, number]);
    const outline: [number, number][] = e.kind === "combiner" ? [[-0.36, -0.33], [0.4, 0], [-0.36, 0.33], [-0.17, 0]] : e.kind === "splitter" ? [[0.36, -0.33], [0.17, 0], [0.36, 0.33], [-0.4, 0]] : [[-0.27, -0.36], [0.4, 0], [-0.27, 0.36]];
    prismOf(this.m, turn(outline), H, H + 1.05, glass, { ...glass, a: 0.35 });
  }
  draw(c: C, cam: Cam, t: number) {
    const under = cam.pitch < 0;
    if (!under) render(c, cam, [this.base]);
    // it throws a little spectrum on the stone beyond it
    const [sx, sy] = cam.project(0.9, H + 0.01, 0);
    c.save(); c.globalCompositeOperation = "lighter";
    ["#ff4a3d", "#ffd23f", "#4ee03e", "#3f86ff"].forEach((h, i) => { c.fillStyle = h; c.globalAlpha = 0.22; c.beginPath(); c.ellipse(sx + (i - 1.5) * cam.s * 0.07, sy, cam.s * 0.05, cam.s * 0.025, 0, 0, TAU); c.fill(); });
    c.restore();
    render(c, cam, [this.m], { together: true });
    const [gx, gy] = cam.project(-0.2, H + 0.8, 0.1);
    glint(c, gx, gy, cam.s * 0.12, 0.3 + 0.65 * Math.max(0, Math.sin(cam.yaw * 2 + t * 0.5 + this.e.id)) ** 6);
    if (under) render(c, cam, [this.base]);
  }
}

/** A ring of a solid, standing upright facing +z: n segments between radii r0 and r1, d thick. */
function ringUpright(m: Mesh, cy: number, r0: number, r1: number, d: number, n: number, f: Omit<Face, "idx">, spin = 0) {
  const P = (r: number, k: number, z: number) => { const a = spin + (k * TAU) / n; return pt(m, Math.cos(a) * r, cy + Math.sin(a) * r, z); };
  for (let k = 0; k < n; k++) {
    const q = k + 1, ins: V3 = [Math.cos(spin + ((k + 0.5) * TAU) / n) * (r0 + r1) / 2, cy + Math.sin(spin + ((k + 0.5) * TAU) / n) * (r0 + r1) / 2, 0];
    const fo = [P(r0, k, d / 2), P(r1, k, d / 2), P(r1, q, d / 2), P(r0, q, d / 2)], bo = [P(r0, k, -d / 2), P(r1, k, -d / 2), P(r1, q, -d / 2), P(r0, q, -d / 2)];
    face(m, fo, f, ins); face(m, bo, f, ins);
    face(m, [fo[1], fo[2], bo[2], bo[1]], f, ins); if (r0 > 0) face(m, [fo[0], fo[3], bo[3], bo[0]], f, ins);
  }
}

class Lens implements Model {
  top = H + 1.7;
  private base = mesh(); private ring = mesh(); private glass = mesh();
  constructor(private e: Ent, stone: BlockLook, private kind: "filter" | "mirror") {
    block(this.base, stone);
    decal(this.base, softShadow(), 0, 0, H + 0.002, 0.8, { a: 0.7 });
    const cy = H + 0.95, bronze: Omit<Face, "idx"> = { rgb: [214, 156, 72], shine: 0.45, line: 0.55, lip: 0.5 };
    if (kind === "filter") {
      const rgb = (BEAM_RGB[e.color ?? "white"] ?? [255, 255, 255]) as RGB;
      ringUpright(this.ring, cy, 0.56, 0.74, 0.16, 6, bronze, Math.PI / 6);
      const hex = Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 6 + (k * TAU) / 6; return [Math.cos(a) * 0.58, cy + Math.sin(a) * 0.58] as [number, number]; });
      const fr = hex.map(([x, y]) => pt(this.glass, x, y, 0.04)), bk = hex.map(([x, y]) => pt(this.glass, x, y, -0.04));
      const g: Omit<Face, "idx"> = { rgb, a: 0.62, two: true, shine: 1, amb: 0.7, edge: "rgba(255,255,255,0.5)" };
      face(this.glass, fr, g, [0, cy, 0]); face(this.glass, bk, g, [0, cy, 0]);
    } else {
      // a two-sided bronze mirror on edge; in its glass, stars that are not in the room
      ringUpright(this.ring, cy, 0.62, 0.74, 0.14, 16, bronze);
      const disc = (z: number) => Array.from({ length: 16 }, (_, k) => { const a = (k * TAU) / 16; return pt(this.glass, Math.cos(a) * 0.63, cy + Math.sin(a) * 0.63, z); });
      const st = stars("mirror", 256, 256), uv = Array.from({ length: 16 }, (_, k) => { const a = (k * TAU) / 16; return [128 + Math.cos(a) * 126, 128 - Math.sin(a) * 126]; }).flat();
      face(this.glass, disc(0.05), { rgb: [200, 170, 120], tex: { img: polished(st), uv }, shine: 0.6 }, [0, cy, 0]);
      face(this.glass, disc(-0.05), { rgb: [200, 170, 120], tex: { img: polished(st), uv }, shine: 0.6 }, [0, cy, 0]);
    }
    // a post that holds it
    prismOf(this.ring, [[-0.08, -0.08], [0.08, -0.08], [0.08, 0.08], [-0.08, 0.08]], H, cy - 0.7, bronze, bronze);
  }
  draw(c: C, cam: Cam, t: number) {
    const under = cam.pitch < 0;
    if (!under) render(c, cam, [this.base]);
    render(c, cam, [this.ring, this.glass], { together: true });
    const [gx, gy] = cam.project(-0.25, H + 1.2, 0.08);
    glint(c, gx, gy, cam.s * 0.1, 0.3 + 0.6 * Math.max(0, Math.sin(cam.yaw * 2 + t + this.e.id)) ** 6);
    if (this.kind === "filter" && aid() && this.e.color && this.e.color !== "white") { const [x, y] = cam.project(0, H + 0.95, 0); colorMark(c, this.e.color, x, y, cam.s * 0.12); }
    if (under) render(c, cam, [this.base]);
  }
}
function polished(st: HTMLCanvasElement) {
  return kept("polished", 256, 256, (g) => {
    const b = g.createLinearGradient(0, 0, 256, 256); b.addColorStop(0, "#ffe7a8"); b.addColorStop(0.45, "#c99a4a"); b.addColorStop(1, "#6f4a1c"); g.fillStyle = b; g.fillRect(0, 0, 256, 256);
    g.globalAlpha = 0.55; g.beginPath(); g.arc(128, 128, 100, 0, TAU); g.clip(); g.drawImage(st, 0, 0); g.globalAlpha = 1;
    g.strokeStyle = "rgba(255,250,230,0.5)"; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 112, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
  });
}

// --------------------------------------------------------------------------------------------- tablets

/** A rounded rectangle outline, (x, y) in its own plane, centred on 0. */
function roundRect(w: number, h: number, r: number, n = 5): [number, number][] {
  const out: [number, number][] = [], cs: [number, number, number][] = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]];
  for (const [cx, cy, q] of cs) for (let i = 0; i <= n; i++) { const a = (q * Math.PI) / 2 + (i / n) * (Math.PI / 2); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
}

/** A slab standing upright on the block: an outline extruded d deep, a bitmap on its front and one on its back. */
function slab(m: Mesh, outline: [number, number][], cy: number, d: number, side: Omit<Face, "idx">, front: { img: CanvasImageSource; w: number; h: number; lit?: boolean }, back: { img: CanvasImageSource; w: number; h: number; lit?: boolean }, sw: number, sh: number) {
  const fz = d / 2, F = outline.map(([x, y]) => pt(m, x, cy + y, fz)), B = outline.map(([x, y]) => pt(m, x, cy + y, -fz)), ins: V3 = [0, cy, 0];
  const uv = (img: { w: number; h: number }, flip: boolean) => outline.flatMap(([x, y]) => [((flip ? -x : x) / sw + 0.5) * img.w, (0.5 - y / sh) * img.h]);
  const ff = face(m, F, { rgb: [230, 214, 180], tex: { img: front.img, uv: uv(front, false), lit: front.lit }, line: 0.6 }, ins);
  const bf = face(m, B, { rgb: [200, 176, 130], tex: { img: back.img, uv: uv(back, true), lit: back.lit }, line: 0.6 }, ins);
  for (let i = 0; i < outline.length; i++) { const n = (i + 1) % outline.length; face(m, [F[i], F[n], B[n], B[i]], { ...side }, ins); }
  return { front: ff, back: bf };
}

class Tablet implements Model {
  top = H + 1.62;
  private base = mesh(); private m = mesh();
  private frontCv = document.createElement("canvas"); private backCv = document.createElement("canvas");
  private relit: Relit | null = null;
  private word: string; private sign: boolean; private lit?: Color; private used: boolean;
  private w = 0.74 * TU * 0.86; private h = 0.8 * TU * 0.86;
  constructor(private e: Ent, private s: State, private blank: boolean, stone: BlockLook) {
    this.word = e.word ?? "?"; this.sign = isSign(this.word); this.lit = lookOf(e, s, 0, blank).lit;
    this.used = SIGNS.includes(this.word as Sign) && save.used.includes(this.word);
    block(this.base, stone);
    decal(this.base, softShadow(), 0, 0, H + 0.002, 0.95, { a: 0.8 });
    if (this.lit) decal(this.base, softGlow(BEAM_RGB[this.lit] as RGB), 0, 0, H + 0.003, 1.2, { add: true, a: 0.8 });
    const P = 512, w = this.w, h = this.h, r = this.sign ? 0.085 * TU * 0.86 : 0.31 * TU * 0.86;
    // the face as the game cuts it; its pixel scale: 0.74 T across
    const T = Math.round(P / 0.8), fw = Math.round(T * 0.74), fh = Math.round(T * 0.8);
    this.frontCv.width = fw; this.frontCv.height = fh; this.backCv.width = fw; this.backCv.height = fh;
    const g = this.frontCv.getContext("2d")!;
    tabletFace(g, this.word, fw / 2, fh / 2, T, 0, { flat: true, blank, lit: this.lit, id: e.id });
    // where it is cut, for the raking light
    const cut = document.createElement("canvas"); cut.width = fw; cut.height = fh; const k = cut.getContext("2d")!;
    if (this.sign) drawSign(k, this.word as Sign, fw / 2, fh / 2, T * 0.54, "#000");
    else {
      const S = Math.max(8, Math.round(T * (this.word === "VYSE" ? 0.6 : 0.52)));
      k.globalAlpha = 0.55; k.drawImage(cutPicture(this.word, S, blank), fw / 2 - S / 2, fh / 2 - T * 0.02 - S / 2); k.globalAlpha = 1;
      const i = T * 0.06, x0 = fw / 2 - fw / 2, y0 = 0; k.strokeStyle = "#000"; k.lineWidth = T * 0.034; k.beginPath(); k.roundRect(x0 + i, y0 + i, fw - i * 2, fh - i * 2 - T * 0.03, T * 0.31 * 0.84); k.stroke();
      k.beginPath(); k.moveTo(x0 + fw * 0.24, fh - T * 0.05); k.lineTo(x0 + fw * 0.76, fh - T * 0.05); k.stroke();
    }
    this.relit = new Relit(this.frontCv, cut, 3.2);
    this.paintBack(0);
    const side: Omit<Face, "idx"> = { rgb: [168, 138, 94], line: 0.5 };
    slab(this.m, roundRect(w, h, r), H + h / 2, 0.2, side, { img: this.relit.cv, w: fw, h: fh }, { img: this.backCv, w: fw, h: fh }, w, h);
  }
  private paintBack(t: number) {
    const b = this.backCv.getContext("2d")!, fw = this.backCv.width, fh = this.backCv.height, T = fw / 0.74;
    b.clearRect(0, 0, fw, fh);
    b.drawImage(stoneFace("tablet-back", 256, 256, "#d9c08d", "#b99a6b", { chips: false }), 0, 0, fw, fh);
    // the back: what the sign does, once it has been used; until then only the tooling
    if (this.used) { b.save(); b.globalAlpha = 0.9; drawScene(b, this.word as Sign, fw / 2, fh / 2, T * 0.62, T * 0.5, t); b.restore(); }
    else { b.strokeStyle = "rgba(80,50,20,0.25)"; b.lineWidth = T * 0.005; for (let i = 0; i < 9; i++) { b.beginPath(); b.moveTo(fw / 2 - T * 0.28 + i * T * 0.065, fh / 2 - T * 0.3); b.lineTo(fw / 2 - T * 0.31 + i * T * 0.07, fh / 2 + T * 0.3); b.stroke(); } }
  }
  draw(c: C, cam: Cam, t: number) {
    const under = cam.pitch < 0;
    // the raking light across the cut face: the key light, as the face sees it
    const L = cam.undir(KEY); this.relit!.relight([L[0], -L[1], L[2]]);
    if (this.used && cam.dir(0, 0, -1)[2] > 0) this.paintBack(t);
    if (!under) render(c, cam, [this.base]);
    if (this.lit) { const [x, y] = cam.project(0, H + this.h / 2, 0); glow(c, x, y, cam.s * 1.1, BEAM_RGB[this.lit] as RGB, 0.35 + 0.06 * Math.sin(t * 3)); }
    render(c, cam, [this.m]);
    if (under) render(c, cam, [this.base]);
  }
}

// ---------------------------------------------------------------------------------------------- inlays

/** A floor inlay lifted out of the floor: a slab of pale stone, the sentence cut across it, the light raking it. */
class Inlay implements Model {
  top = H + 1.75;
  private base = mesh(); private m = mesh();
  private relit: Relit;
  constructor(private q: Clause, blank: boolean, stone: BlockLook) {
    block(this.base, stone);
    decal(this.base, softShadow(), 0, 0, H + 0.002, 0.95, { a: 0.8 });
    // the slab as the room sets it into the floor: a pointy hex, lit from the top left, the words as large as it allows
    const T = 400, im = paintedInlay(q, T, blank), W = im.width, Hh = im.height;
    const P = Math.round(T * 1.16), alb = document.createElement("canvas"); alb.width = P; alb.height = P;
    const g = alb.getContext("2d")!, cx = P / 2, cy = P / 2;
    g.beginPath(); hexPath(g, cx, cy, T * 0.98);
    const gr = g.createLinearGradient(cx - T * 0.4, cy - T * 0.45, cx + T * 0.4, cy + T * 0.45); gr.addColorStop(0, "#d6bd92"); gr.addColorStop(1, "#9c8058"); g.fillStyle = gr; g.fill();
    g.save(); g.clip(); g.globalAlpha = 0.55; g.drawImage(stoneFace("inlay", 256, 256, "#d6bd92", "#9c8058", { chips: false }), 0, 0, P, P); g.globalAlpha = 1;
    g.drawImage(im, cx - W / 2, cy - Hh / 2);
    if (aid()) colorMark(g, q.color, cx - T * 0.2, cy + T * 0.23, T * 0.07);
    g.restore();
    g.strokeStyle = "rgba(255,240,205,0.5)"; g.lineWidth = T * 0.02; g.beginPath(); hexPath(g, cx, cy, T * 0.96); g.stroke();
    const cut = document.createElement("canvas"); cut.width = P; cut.height = P; cut.getContext("2d")!.drawImage(im, cx - W / 2, cy - Hh / 2);
    this.relit = new Relit(alb, cut, 4);
    // the slab itself: a pointy hex standing on its lower point, sunk into a slot in the block so that the point is hidden
    const Wo = 1.55, Ro = Wo / S3, span = (P * Wo) / (T * 0.98), sink = 0.12;
    const outline: [number, number][] = [[0, Ro], [Wo / 2, Ro / 2], [Wo / 2, -Ro / 2], [sink * S3, -Ro + sink], [-sink * S3, -Ro + sink], [-Wo / 2, -Ro / 2], [-Wo / 2, Ro / 2]];
    const side: Omit<Face, "idx"> = { rgb: [176, 150, 108], line: 0.5, lip: 0.4 };
    const back = stoneFace("inlay-back", 256, 256, "#cdb48a", "#a88b62", { chips: false });
    slab(this.m, outline, H + Ro - sink, 0.24, side, { img: this.relit.cv, w: P, h: P }, { img: back, w: 256, h: 256 }, span, span);
    this.top = H + 2 * Ro;
    // the slot it stands in
    decal(this.base, kept("slot", 64, 64, (k) => { k.fillStyle = "rgba(20,12,6,0.85)"; k.fillRect(17, 23, 30, 18); }), 0, 0, H + 0.004, 0.5, {});
  }
  draw(c: C, cam: Cam, _t: number) {
    const L = cam.undir(KEY); this.relit.relight([L[0], -L[1], L[2]]);
    const under = cam.pitch < 0;
    if (!under) render(c, cam, [this.base]);
    render(c, cam, [this.m]);
    if (under) render(c, cam, [this.base]);
  }
}

// ------------------------------------------------------------------------------------- water, ice, sand

class Water implements Model {
  top = H + 0.75;
  private base = mesh(); private m = mesh(); private ice = mesh();
  private top_ = document.createElement("canvas"); private side = document.createElement("canvas");
  private frame = 0;
  constructor(private e: Ent, stone: BlockLook, private floe: boolean) {
    // a basin: the block, and the water standing in it to the brim
    block(this.base, stone, { topTex: null });
    this.top_.width = this.top_.height = 384; this.side.width = 512; this.side.height = 192;
    const r = R - 0.07, y0 = H, y1 = H + 0.62, top: number[] = [], bot: number[] = [];
    for (let k = 0; k < 6; k++) { const [x, z] = corner(k, r); bot.push(pt(this.m, x, y0, z)); top.push(pt(this.m, x, y1, z)); }
    const ins: V3 = [0, (y0 + y1) / 2, 0], S = 384;
    face(this.m, top, { rgb: [70, 150, 190], tex: { img: this.top_, uv: top.flatMap((_, k) => { const [x, z] = corner(k, r); return [(x / r) * 0.5 * S + S / 2, (z / r) * 0.5 * S + S / 2]; }) }, a: 0.92, shine: 1, two: false }, ins);
    for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; face(this.m, [top[k], top[n], bot[n], bot[k]], { rgb: [40, 110, 150], tex: { img: this.side, uv: [k * 85, 0, k * 85 + 85, 0, k * 85 + 85, 192, k * 85, 192] }, a: 0.62, two: true, shine: 0.7, amb: 0.5 }, ins); }
    if (floe) {
      const ft: number[] = [], fb: number[] = [], ri = 0.66;
      for (let k = 0; k < 7; k++) { const a = (k * TAU) / 7 + 0.3, q = ri * (0.85 + 0.15 * Math.sin(k * 3.7)); ft.push(pt(this.ice, Math.cos(a) * q, y1 + 0.1, Math.sin(a) * q)); fb.push(pt(this.ice, Math.cos(a) * q, y1 - 0.06, Math.sin(a) * q)); }
      const tx = iceFace("floe", 256, 256), uv = Array.from({ length: 7 }, (_, k) => { const a = (k * TAU) / 7 + 0.3; return [128 + Math.cos(a) * 120, 128 + Math.sin(a) * 120]; }).flat();
      face(this.ice, ft, { rgb: [226, 246, 255], tex: { img: tx, uv }, shine: 0.8, line: 0.3 }, [0, y1, 0]);
      for (let k = 0; k < 7; k++) { const n = (k + 1) % 7; face(this.ice, [ft[k], ft[n], fb[n], fb[k]], { rgb: [170, 220, 240], a: 0.85, shine: 0.6, lip: 0.6 }, [0, y1, 0]); }
    }
  }
  draw(c: C, cam: Cam, t: number) {
    if (this.frame++ % 2 === 0) {
      const g = this.top_.getContext("2d")!; g.clearRect(0, 0, 384, 384); drawWater(g, 192, 192, 384 * (S3 / 2) * 1.02, t, this.e.id);
      // the sides: deep water, darker toward the foot, and the light that wavers through it
      const s = this.side.getContext("2d")!, gr = s.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, "rgba(90,180,210,0.9)"); gr.addColorStop(0.3, "rgba(32,104,148,0.92)"); gr.addColorStop(1, "rgba(10,40,74,0.96)");
      s.fillStyle = gr; s.fillRect(0, 0, 512, 192); s.globalCompositeOperation = "lighter"; s.lineCap = "round";
      for (let i = 0; i < 14; i++) { const x0 = ((i * 41 + t * 18) % 540) - 14; s.strokeStyle = `rgba(150,230,250,${0.1 + 0.08 * Math.sin(t * 1.7 + i)})`; s.lineWidth = 2 + (i % 3); s.beginPath(); for (let y = 0; y <= 192; y += 12) s.lineTo(x0 + Math.sin(y * 0.05 + t * 1.3 + i) * 7, y); s.stroke(); }
      s.globalCompositeOperation = "source-over"; s.fillStyle = "rgba(220,246,252,0.65)"; s.fillRect(0, 0, 512, 4);
    }
    const under = cam.pitch < 0;
    if (!under) render(c, cam, [this.base]);
    render(c, cam, [this.m], { together: true });
    if (this.floe) { const save_ = this.ice.p.slice(), b = Math.sin(t * 1.1) * 0.02; for (let i = 1; i < this.ice.p.length; i += 3) this.ice.p[i] += b; render(c, cam, [this.ice]); this.ice.p = save_; }
    if (under) render(c, cam, [this.base]);
  }
}

class Ice implements Model {
  top = H + 1.0;
  private base = mesh(); private m = mesh();
  private bubbles: V3[] = [];
  constructor(private e: Ent, stone: BlockLook) {
    block(this.base, stone);
    decal(this.base, softShadow(), 0, 0, H + 0.002, 0.95, { a: 0.6 });
    const y0 = H + 0.01, y1 = H + 0.92, rb = 0.82, rt = 0.74, top: number[] = [], bot: number[] = [], mid: number[] = [];
    const j = (k: number, s: number) => 1 + Math.sin(k * 7.1 + s + e.id) * 0.06;
    for (let k = 0; k < 6; k++) {
      const [x, z] = corner(k, 1), [x2, z2] = corner(k + 0.5, 1);
      bot.push(pt(this.m, x * rb * j(k, 1), y0, z * rb * j(k, 1)));
      mid.push(pt(this.m, x * (rb + 0.03) * j(k, 2), y1 - 0.18 + Math.sin(k * 2.3) * 0.05, z * (rb + 0.03) * j(k, 2)));
      top.push(pt(this.m, x2 * 0.2 + x * rt * 0.7 * j(k, 3), y1 + Math.sin(k * 1.7) * 0.05, z2 * 0.2 + z * rt * 0.7 * j(k, 3)));
    }
    const tex = iceFace("ice" + e.id, 256, 256), ins: V3 = [0, (y0 + y1) / 2, 0];
    const ice: Omit<Face, "idx"> = { rgb: [200, 236, 250], a: 0.7, two: true, shine: 1.1, amb: 0.62, edge: "rgba(255,255,255,0.75)" };
    for (let k = 0; k < 6; k++) {
      const n = (k + 1) % 6;
      face(this.m, [mid[k], mid[n], bot[n], bot[k]], { ...ice, tex: { img: tex, uv: [k * 40, 0, k * 40 + 120, 0, k * 40 + 120, 200, k * 40, 200] } }, ins);
      face(this.m, [top[k], top[n], mid[n], mid[k]], { ...ice, rgb: [232, 248, 255], tex: { img: tex, uv: [0, 200, 200, 200, 200, 256, 0, 256] } }, ins);
    }
    face(this.m, top.slice(), { ...ice, rgb: [240, 252, 255], a: 0.82 }, ins);
    for (let i = 0; i < 9; i++) this.bubbles.push([Math.sin(i * 2.4) * 0.4, H + 0.2 + ((i * 0.37) % 0.6), Math.cos(i * 1.9) * 0.4]);
  }
  draw(c: C, cam: Cam, t: number) {
    const under = cam.pitch < 0;
    if (!under) render(c, cam, [this.base]);
    // its cold breath on the stone
    const [fx, fy] = cam.project(0, H + 0.3, 0); glow(c, fx, fy, cam.s * 1.1, [180, 230, 255], 0.18);
    render(c, cam, [this.m], { together: true });
    for (const [i, b] of this.bubbles.entries()) { const [x, y] = cam.project(b[0], b[1], b[2]); c.strokeStyle = "rgba(255,255,255,0.55)"; c.lineWidth = 1; c.beginPath(); c.arc(x, y, cam.s * (0.012 + (i % 3) * 0.006), 0, TAU); c.stroke(); }
    for (let i = 0; i < 4; i++) { const [x, y] = cam.project(Math.sin(i * 1.3) * 0.6, H + 0.4 + (i % 2) * 0.4, Math.cos(i * 1.7) * 0.6); glint(c, x, y, cam.s * 0.08, Math.pow(Math.max(0, Math.sin(cam.yaw * 2.5 + i * 1.7 + t * 0.3)), 8), "210,242,255"); }
    if (under) render(c, cam, [this.base]);
  }
}

class Steam implements Model {
  top = H + 1.6;
  private base = mesh();
  constructor(private e: Ent, stone: BlockLook) {
    block(this.base, stone);
    // where it rises the stone is dark with wet
    decal(this.base, kept("wet", 128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(40,30,20,0.45)"); r.addColorStop(1, "rgba(40,30,20,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), 0, 0, H + 0.002, 0.9, {});
  }
  draw(c: C, cam: Cam, t: number) {
    const under = cam.pitch < 0;
    if (!under) render(c, cam, [this.base]);
    // puffs rise, swell and thin out, drifting; drawn far to near
    const puffs: [number, number, number, number][] = [];
    for (let i = 0; i < 22; i++) {
      const u = (t * 0.16 + i / 22 + Math.sin(i * 7.3) * 0.05) % 1, a = i * 2.39 + t * 0.2;
      const x = Math.cos(a) * (0.25 + u * 0.35), z = Math.sin(a) * (0.25 + u * 0.35), y = H + 0.1 + u * 1.5;
      const [px, py, pz] = cam.project(x, y, z);
      puffs.push([px, py, pz, u]);
    }
    puffs.sort((a, b) => a[2] - b[2]);
    for (const [px, py, , u] of puffs) {
      const r = cam.s * (0.12 + u * 0.3), a = Math.sin(u * Math.PI) * 0.3;
      const g = c.createRadialGradient(px - r * 0.25, py - r * 0.3, 0, px, py, r); g.addColorStop(0, `rgba(255,252,244,${a})`); g.addColorStop(0.6, `rgba(220,226,232,${a * 0.6})`); g.addColorStop(1, "rgba(200,210,220,0)");
      c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill();
    }
    void this.e;
    if (under) render(c, cam, [this.base]);
  }
}

class Sand implements Model {
  top = H + 0.8;
  private base = mesh(); private m = mesh();
  private grains: { p: V3; n: V3; s: number }[] = [];
  private rr = 0.9; private height: (r: number, a: number) => number = () => 0;
  constructor(e: Ent, stone: BlockLook) {
    block(this.base, stone);
    const rings = 14, segs = 40, rr = 0.9, hh = 0.62, ids: number[][] = [];
    const height = (r: number, a: number) => hh * Math.pow(Math.max(0, 1 - (r / rr) ** 2), 1.15) * (1 + 0.07 * Math.sin(a * 3 + e.id) * (r / rr) + 0.04 * Math.sin(a * 7) * (r / rr)) + 0.004;
    for (let i = 0; i <= rings; i++) {
      const r = (i / rings) * rr; const row: number[] = [];
      for (let k = 0; k < (i ? segs : 1); k++) { const a = (k / segs) * TAU, w = r * (1 + 0.05 * Math.sin(a * 5 + e.id)); row.push(pt(this.m, Math.cos(a) * w, H + height(r, a), Math.sin(a) * w)); }
      ids.push(row);
    }
    const ins: V3 = [0, H - 1, 0], sand: Omit<Face, "idx"> = { rgb: [222, 188, 128] };
    for (let i = 0; i < rings; i++) for (let k = 0; k < segs; k++) {
      const n = (k + 1) % segs;
      face(this.m, i === 0 ? [ids[0][0], ids[1][n], ids[1][k]] : [ids[i][k], ids[i][n], ids[i + 1][n], ids[i + 1][k]], sand, ins);
    }
    this.rr = rr; this.height = height;
    let s = e.id * 9.1;
    const rnd = () => { s = (s * 16807 + 11) % 2147483647; return (s % 10000) / 10000; };
    for (let i = 0; i < 520; i++) { const r = Math.sqrt(rnd()) * rr * 0.98, a = rnd() * TAU, y = H + height(r, a); const d = 0.02, gy = (height(r + d, a) - height(Math.max(0, r - d), a)) / (2 * d); const nn = norm3([-Math.cos(a) * gy, 1, -Math.sin(a) * gy]); this.grains.push({ p: [Math.cos(a) * r, y + 0.004, Math.sin(a) * r], n: nn, s: rnd() }); }
    for (let i = 0; i < 18; i++) { const a = rnd() * TAU, r = rr + rnd() * 0.12; this.grains.push({ p: [Math.cos(a) * r * 0.95, H + 0.004, Math.sin(a) * r * 0.95], n: [0, 1, 0], s: rnd() }); }
  }
  draw(c: C, cam: Cam, t: number) {
    const under = cam.pitch < 0;
    if (!under) render(c, cam, [this.base]);
    render(c, cam, [this.m]);
    // grains that catch the light at their own angle, and wink as it moves
    for (const g of this.grains) {
      const n = cam.dir(g.n[0], g.n[1], g.n[2]); if (n[2] < 0) continue;
      const rz = 2 * (n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2]) * n[2] - KEY[2], k = Math.pow(Math.max(0, rz), 6) * (0.6 + 0.4 * Math.sin(t * 2 + g.s * 40));
      const [x, y] = cam.project(g.p[0], g.p[1], g.p[2]);
      c.fillStyle = g.s < 0.45 ? `rgba(120,84,40,${0.35})` : `rgba(255,246,214,${0.2 + 0.7 * k})`; c.fillRect(x - 1, y - 1, 2, 2);
      if (k > 0.6) glint(c, x, y, cam.s * 0.03 * k, k * 0.8);
    }
    if (under) render(c, cam, [this.base]);
  }
}
const norm3 = (v: V3): V3 => { const k = 1 / Math.hypot(v[0], v[1], v[2]); return [v[0] * k, v[1] * k, v[2] * k]; };

// ------------------------------------------------------------------------------------------------ tiles

class Tile implements Model {
  top: number;
  private m = mesh(); private extra = mesh();
  constructor(private tile: number, alien: number, seed: number) {
    const p = palette(alien), key = `tile${alien.toFixed(2)}`;
    if (tile === 0) {
      // a wall: a tall block of the room's wall stone in courses, a cap stone over it
      const L: BlockLook = { top: [p.wallLight, p.wall], side: [p.wallLight, p.wall], seam: p.seamGlow, key: key + "wall", courses: 4, dark: rgbaHex(p.mortar, 0.85) };
      block(this.m, L, { h: 1.8, seed });
      block(this.extra, { ...L, key: key + "cap", courses: undefined }, { r: 1.07, h: 0.16, y0: 1.8, seed: seed + 1 });
      this.top = 1.96;
    } else if (tile === 4) {
      // nothing: a hex of night
      this.top = 0.6;
    } else {
      const L: BlockLook = { top: [p.floorA, p.floorB], side: [mixHex(p.floorB, p.floorEdge, 0.3), mixHex(p.floorB, p.floorEdge, 0.62)], seam: p.seamGlow, key: key + "floor", flags: true };
      block(this.m, L, { h: 0.42, seed, topTex: tile === 2 ? pit(L) : undefined });
      this.top = 0.42;
      const hull = alien > 0.5, line = { line: 0.9, lip: 0.55, shine: 0.35 };
      const bronze: Omit<Face, "idx"> = { rgb: hull ? [159, 180, 210] : [181, 138, 74], ...line }, dark: Omit<Face, "idx"> = { ...bronze, rgb: hull ? [90, 106, 130] : [120, 86, 44] };
      if (tile === 2) {
        // a grating set in the way, as the room draws it: five bars in a hex frame, riveted at the corners, over the
        // dark it lets light and low things through
        for (let i = -2; i <= 2; i++) { const x = (i * S3) / 5.6, e = (0.5 - Math.abs(x / S3) * 0.57735) * S3 * 0.92 + 0.02; prismOf(this.extra, [[x - 0.045, -e], [x + 0.045, -e], [x + 0.045, e], [x - 0.045, e]], 0.43, 0.53, bronze, dark); }
        for (let k = 0; k < 6; k++) {
          const [x0, z0] = corner(k, 0.86), [x1, z1] = corner(k + 1, 0.86), nx = z1 - z0, nz = -(x1 - x0), l = Math.hypot(nx, nz), ox = (nx / l) * 0.06, oz = (nz / l) * 0.06;
          prismOf(this.extra, [[x0 - ox, z0 - oz], [x1 - ox, z1 - oz], [x1 + ox, z1 + oz], [x0 + ox, z0 + oz]], 0.42, 0.55, bronze, dark);
          const [rx, rz] = corner(k, 0.86); prismOf(this.extra, Array.from({ length: 6 }, (_, q) => [rx + Math.cos((q * TAU) / 6) * 0.07, rz + Math.sin((q * TAU) / 6) * 0.07] as [number, number]), 0.42, 0.59, bronze, dark);
        }
        this.top = 0.6;
      } else if (tile === 3) {
        // a fallen slab on two stones: only low things and light go under it
        const st = (k: number): Omit<Face, "idx"> => ({ rgb: mixRGB(hexRGB(p.floorB), hexRGB(p.wall), k), line: 0.8, lip: 0.5 });
        for (const sx of [-1, 1]) prismOf(this.extra, [[sx * 0.78, -0.25], [sx * 0.48, -0.22], [sx * 0.42, 0.04], [sx * 0.5, 0.28], [sx * 0.8, 0.24]], 0.42, 0.9, st(sx < 0 ? 0.35 : 0.6), st(0.2));
        prismOf(this.extra, [[-0.95, -0.34], [-0.1, -0.42], [0.9, -0.36], [1.0, -0.1], [0.12, -0.05], [-0.9, -0.08]].map(([x, z]) => [x, z + 0.2] as [number, number]), 0.9, 1.14, st(0.75), st(0.12));
        this.top = 1.14;
      }
    }
  }
  draw(c: C, cam: Cam, t: number) {
    if (this.tile === 4) { voidHex(c, cam, t); return; }
    const under = cam.pitch < 0;
    if (under) { render(c, cam, [this.extra]); render(c, cam, [this.m]); }
    else { render(c, cam, [this.m]); render(c, cam, [this.extra], { together: true }); }
  }
}
/** The floor under a grating: a dark hollow with the stone's lip round it. */
function pit(L: BlockLook) {
  return kept("pit" + L.key, 256, 256, (g) => {
    g.drawImage(stoneFace(L.key + "|top", 256, 256, L.top[0], L.top[1], { chips: false, flags: L.flags }), 0, 0);
    const r = g.createRadialGradient(128, 128, 20, 128, 128, 118); r.addColorStop(0, "rgba(8,5,2,0.95)"); r.addColorStop(0.75, "rgba(14,8,3,0.85)"); r.addColorStop(1, "rgba(14,8,3,0)");
    g.fillStyle = r; g.beginPath(); hexPath(g, 128, 128, 210); g.fill();
  });
}
function rgbaHex(h: string, a: number) { const [r, g, b] = hexRGB(h); return `rgba(${r},${g},${b},${a})`; }

/** A hex of nothing: night in the shape of a hex, stars that lie deeper than the floor, turning with it. */
function voidHex(c: C, cam: Cam, t: number) {
  const st = stars("void", 512, 512);
  const pts = Array.from({ length: 6 }, (_, k) => { const [x, z] = corner(k, R); return cam.project(x, 0.3, z); });
  c.save(); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
  c.fillStyle = "#04050b"; c.fill(); c.clip();
  // the stars lie far below: they slide against the hex as it turns
  const [ox, oy] = cam.project(0, 0.3, 0), sz = cam.s * 4.4;
  c.globalAlpha = 0.85 + 0.15 * Math.sin(t * 0.7); c.drawImage(st, ox - sz / 2 + Math.sin(cam.yaw) * cam.s * 0.5, oy - sz / 2 + Math.sin(cam.pitch) * cam.s * 0.4, sz, sz);
  // and it goes down: the hex again and again, deeper and fainter
  c.globalAlpha = 1; c.lineWidth = Math.max(1, cam.s * 0.008);
  for (let i = 1; i <= 4; i++) { const q = Array.from({ length: 6 }, (_, k) => { const [x, z] = corner(k, R * (1 - i * 0.04)); return cam.project(x, 0.3 - i * 0.35, z); }); c.strokeStyle = `rgba(110,120,190,${0.28 / i})`; c.beginPath(); q.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke(); }
  c.restore();
  c.strokeStyle = "rgba(120,130,200,0.35)"; c.lineWidth = Math.max(1, cam.s * 0.01); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke();
}

// --------------------------------------------------------------------------------------------- choosing

export function modelFor(target: { kind: "ent"; e: Ent } | { kind: "inlay"; q: Clause; x: number; y: number } | { kind: "tile"; tile: number; x: number; y: number }, s: State, alien: number, blank: boolean): Model {
  const seed = target.kind === "ent" ? target.e.id : target.x * 31 + target.y * 7;
  const stone = roomStone(alien, `room${alien.toFixed(2)}`);
  if (target.kind === "tile") return new Tile(target.tile, alien, seed);
  if (target.kind === "inlay") return new Inlay(target.q, blank, stone);
  const e = target.e;
  switch (e.kind) {
    case "crystal": return new Crystal(e, stone);
    case "prism": case "combiner": case "splitter": return new Glass(e, stone);
    case "filter": return new Lens(e, stone, "filter");
    case "mirror": return new Lens(e, stone, "mirror");
    case "tablet": return new Tablet(e, s, blank, SANDSTONE("tablet-block"));
    case "water": return new Water(e, stone, false);
    case "floe": return new Water(e, stone, true);
    case "ice": return new Ice(e, stone);
    case "steam": return new Steam(e, stone);
    case "sand": return new Sand(e, stone);
  }
  if (FLAT_TOP.has(e.kind)) return new Inset(e, s, blank, stone);
  return new Card(e, s, blank, stone);
}
