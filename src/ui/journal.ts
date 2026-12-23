// The order-of-things spreads at the back of VYSE's notebook, drawn: painted walls on the open pages, registers on
// ground lines, the order shown by the run of the registers and by arrowheads between panels, and each panel
// either bare plaster (not yet seen) or painted (src/render/journal.ts). The paint is wordless; VYSE's notes on his
// copy are src/ui/journal-notes.ts. Zoomed in, the spread is drawn again at the zoomed size, in tiles.
//
// The still parts of a spread are drawn once into an offscreen picture, kept until the scale or what is painted
// changes; only live panels and fresh paint being revealed are drawn each frame, and nothing at all is drawn
// unless the notebook is open on one of these spreads.
import { audio } from "../audio/audio";
import { Box, COURSES, PAINT, PANELS, WALLS, isJotting, placeholder } from "../render/journal";
import { rng } from "../render/theme";
import { save } from "../save";
import { C, clamp01, makeCanvas } from "./common";
import { BOOK_H, BOOK_W, BORDER, PAGE_RECTS, Rect, RegisterBox, SLOT_BY_ID, SPREADS, Slot, debugOn, isFilled, overridden, refresh, registersOn, slotsOn } from "./journal-order";
import { beginWriting, drawPageNotes, drawPanelNotes, finishWriting, handReady, notedOn, notesKey, notesOn, penStart, placePanel, setBase, writeTime, writingIds } from "./journal-notes";
import { drawMarks } from "../render/journal-sketch";

/** How long fresh paint takes to go on, and the wait between two panels painted at once. */
const REVEAL = 2.1, STAGGER = 0.55;
/** Zoomed pictures: the still spread in tiles this many pixels square; the panel pictures kept, in pixels at most. */
const TILE = 512, PANEL_PIXELS = 48e6;
const BARE = "#eadcbc", WALL = "#e4d1a6", LINE = PAINT.black, OCHRE_RED = "#9c3a22";

export class Journal {
  /** Pictures of single painted panels, by id and pixel size. */
  private panels = new Map<string, HTMLCanvasElement>();
  /** The still picture of the spread last drawn, at the book's own size. */
  private still: { key: string; cv: HTMLCanvasElement } | null = null;
  /** Zoomed in, the still picture in tiles at the zoomed size, made as they come into sight. */
  private tiles = new Map<string, HTMLCanvasElement>();
  private tileKey = "";
  /** Panels whose fresh paint is going on: id -> when it starts. */
  private reveal = new Map<string, number>();
  /** Where the last spread was drawn, for clicks: book unit, origin, spread. */
  private at = { u: 1, x0: 0, y0: 0, spread: -1 };

  /** One spread (index into SPREADS) on the open book at (x0, y0), u pixels to the book unit. Zoomed in (src/ui/mural-view.ts),
   *  u is the zoomed scale and base the book's own; clip is the window on screen, and settled says the view has stopped
   *  moving, so pictures at the zoomed size are worth making. */
  draw(c: C, u: number, x0: number, y0: number, now: number, spread: number, o: { base?: number; clip?: Rect; settled?: boolean } = {}) {
    refresh();
    const sp = SPREADS[spread];
    if (!sp) return;
    this.at = { u, x0, y0, spread };
    const slots = slotsOn(spread), base = o.base ?? u;
    handReady(); setBase(base);
    // newly painted panels, seen for the first time: their paint goes on now, one after another in the order
    if (!overridden()) {
      let k = 0;
      for (const s of slots) if (isFilled(s.id) && !save.orderShown.includes(s.id) && !this.reveal.has(s.id)) this.reveal.set(s.id, now + 0.35 + STAGGER * k++);
      if (k) audio.sfx("on");
    }
    // dry: looked at, and part of the still picture from now on (the notebook saves it when it turns or shuts); then
    // VYSE writes it up
    for (const [id, at] of this.reveal) if (now > at + REVEAL) { this.reveal.delete(id); if (!debugOn() && !save.orderShown.includes(id)) { save.orderShown.push(id); beginWriting(id, now); } this.still = null; }
    const pen = new Set(writingIds(now));
    const painted = slots.filter((s) => isFilled(s.id) && !this.reveal.has(s.id));
    const noted = notedOn(spread).filter((id) => !this.reveal.has(id) && !pen.has(id));
    const key = `${spread}|${painted.map((s) => s.id).join(",")}|${notesKey()}|${noted.join(",")}`;
    const set = new Set(painted.map((s) => s.id)), notes = new Set(noted);
    if (!this.still || this.still.key !== `${key}|${base.toFixed(4)}`) {
      const [cv, cc] = makeCanvas(BOOK_W * base, BOOK_H * base);
      this.paintStill(cc, base, spread, set, notes);
      this.still = { key: `${key}|${base.toFixed(4)}`, cv };
    }
    if (Math.abs(u - base) < 1e-4) c.drawImage(this.still.cv, x0, y0);
    else this.zoomed(c, u, x0, y0, spread, key, set, notes, o.clip, !!o.settled);
    // the live panels, and fresh paint going on
    const clip = o.clip;
    for (const s of slots) {
      const at = this.reveal.get(s.id), live = PANELS[s.id]?.live && isFilled(s.id);
      if (at === undefined && !live) continue;
      const b = box(s.rect, u, x0, y0);
      if (clip && (b.x > clip.x + clip.w || b.x + b.w < clip.x || b.y > clip.y + clip.h || b.y + b.h < clip.y)) continue;
      if (at === undefined) {
        this.panelLive(c, s, b, now);
        // a live panel is painted over the still picture each frame, so its marks and notes go over it again
        if (notes.has(s.id)) { c.save(); piece(c, s, b); c.clip(); drawMarks(c, s.id, b); c.restore(); drawPanelNotes(c, s.id, u, x0, y0); }
        continue;
      }
      const p = clamp01((now - at) / REVEAL);
      if (p <= 0) continue;
      this.wipe(c, s, b, p, now);
    }
    // and VYSE's pen, writing up what has just dried
    // (his pen marks on the painting go on in step with the words, inside the piece's outline)
    for (const id of pen) {
      const s = SLOT_BY_ID.get(id);
      if (s?.spread !== spread) continue;
      const t = now - (penStart(id) ?? now), b = box(s.rect, u, x0, y0);
      c.save(); piece(c, s, b); c.clip(); drawMarks(c, id, b, Math.min(1, t / Math.max(0.1, writeTime(id)))); c.restore();
      drawPanelNotes(c, id, u, x0, y0, t);
    }
  }

  /** Zoomed in: the still picture at the book's size drawn large as a backdrop, and over it crisp tiles at the zoomed
   *  size, a few made each frame once the view has settled. */
  private zoomed(c: C, u: number, x0: number, y0: number, spread: number, key: string, painted: Set<string>, noted: Set<string>, clip: Rect | undefined, settled: boolean) {
    c.drawImage(this.still!.cv, x0, y0, BOOK_W * u, BOOK_H * u);
    if (!settled) return;
    const tk = `${key}|${u.toFixed(4)}`;
    if (tk !== this.tileKey) { this.tiles.clear(); this.tileKey = tk; }
    const cl = clip ?? { x: x0, y: y0, w: BOOK_W * u, h: BOOK_H * u }, ox = Math.round(x0), oy = Math.round(y0);
    const i0 = Math.max(0, Math.floor((cl.x - ox) / TILE)), i1 = Math.min(Math.ceil((BOOK_W * u) / TILE) - 1, Math.floor((cl.x + cl.w - ox) / TILE));
    const j0 = Math.max(0, Math.floor((cl.y - oy) / TILE)), j1 = Math.min(Math.ceil((BOOK_H * u) / TILE) - 1, Math.floor((cl.y + cl.h - oy) / TILE));
    const t0 = performance.now();
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      let cv = this.tiles.get(`${i},${j}`);
      // a frame's worth of work at most: the rest come next frame, the backdrop standing in meanwhile
      if (!cv && performance.now() - t0 < 14) {
        let cc: C;
        [cv, cc] = makeCanvas(TILE, TILE);
        cc.translate(-i * TILE, -j * TILE);
        this.paintStill(cc, u, spread, painted, noted, { x: i * TILE, y: j * TILE, w: TILE, h: TILE });
        if (this.tiles.size > 80) this.tiles.clear();
        this.tiles.set(`${i},${j}`, cv);
      }
      if (cv) c.drawImage(cv, ox + i * TILE, oy + j * TILE);
    }
  }

  // ---------------------------------------------------------------------------------------------- the still layer
  /** The still parts of a spread at u pixels per book unit, into c with the book's corner at (0, 0); only what meets
   *  part (a tile, in those pixels) if given. */
  private paintStill(c: C, u: number, spread: number, painted: Set<string>, noted: Set<string>, part?: Rect) {
    const sp = SPREADS[spread];
    if (part) { c.beginPath(); c.rect(part.x, part.y, part.w, part.h); c.clip(); }
    const meets = (b: Box, m = 0) => !part || !(b.x - m > part.x + part.w || b.x + b.w + m < part.x || b.y - m > part.y + part.h || b.y + b.h + m < part.y);
    sp.pages.forEach((_, pi) => {
      const pb = box(PAGE_RECTS[pi], u, 0, 0);
      if (!meets(pb, u * 10)) return;
      const own = WALLS[sp.chapter];
      if (own) { c.save(); own(c, pb, { chapter: sp.chapter, spread, page: pi, up: !!sp.up }); c.restore(); }
      else wall(c, u, PAGE_RECTS[pi], spread * 7 + pi);
    });
    const regs = registersOn(spread);
    for (const r of regs) {
      const own = COURSES[sp.chapter];
      if (!meets(box(r.rect, u, 0, 0), u * 12)) continue;
      if (!own) { register(c, u, r); continue; }
      const g = { ...r.rect, y: r.rect.y + r.rect.h - r.ground, h: r.ground };
      c.save();
      own(c, box(r.rect, u, 0, 0), { chapter: r.chapter, spread, page: r.page, up: !!r.up, reg: r.reg, apart: !!r.apart, inset: r.inset, mark: r.mark,
        slots: r.slots.map((q) => box(q.rect, u, 0, 0)), ground: box(g, u, 0, 0) });
      c.restore();
    }
    order(c, u, spread, regs);
    // one mural: each rule a piece of it, cut like a jigsaw; a piece not yet seen is the bare wall with a faint outline
    for (const s of slotsOn(spread)) {
      const b = box(s.rect, u, 0, 0);
      if (!meets(b, tabPad(b) + 2)) continue;
      if (painted.has(s.id) && !PANELS[s.id]?.live) { c.save(); piece(c, s, b); c.clip(); this.drawPiece(c, s, b); if (noted.has(s.id)) drawMarks(c, s.id, b); c.restore(); }
      else if (!painted.has(s.id)) bare(c, s, b);
    }
    // VYSE's notes over his copy: the page's own, then each panel's (a note may run onto the plaster beyond its panel)
    drawPageNotes(c, spread, u, 0, 0);
    for (const s of slotsOn(spread)) if (noted.has(s.id)) drawPanelNotes(c, s.id, u, 0, 0);
  }

  /** The stops when stepping through a spread, in reading order: each panel framed with its notes, and a jottings strip
   *  as one stop (its cells are too small to visit one by one). */
  frames(spread: number): { id: string; rect: Rect }[] {
    const out: { id: string; rect: Rect; reg?: string }[] = [];
    for (const s of slotsOn(spread).slice().sort((a, b) => a.seq - b.seq)) {
      const r = (isFilled(s.id) && notesOn() ? placePanel(s.id)?.bounds : null) ?? s.rect;
      const reg = isJotting(s.id) ? `${s.page}.${s.reg}` : undefined, last = out[out.length - 1];
      if (reg && last?.reg === reg) { last.rect = union(last.rect, r); continue; }
      out.push({ id: s.id, rect: r, reg });
    }
    return out.map(({ id, rect }) => ({ id, rect }));
  }
  /** The stop under a point of the book (book units): the panel there, else the panel whose notes are there. */
  frameAt(spread: number, bx: number, by: number): number {
    const fs = this.frames(spread), within = (r: Rect) => bx >= r.x && bx <= r.x + r.w && by >= r.y && by <= r.y + r.h;
    const s = this.panelAt(spread, bx, by);
    if (s) { const i = fs.findIndex((f) => f.id === s.id || (isJotting(s.id) && isJotting(f.id) && SLOT_BY_ID.get(f.id)!.reg === s.reg && SLOT_BY_ID.get(f.id)!.page === s.page)); if (i >= 0) return i; }
    // on a note: the smallest framed area holding the point
    let best = -1, area = Infinity;
    fs.forEach((f, i) => { if (within(f.rect) && f.rect.w * f.rect.h < area) { best = i; area = f.rect.w * f.rect.h; } });
    return best;
  }
  /** The panel under a point of the book (book units), if any. */
  panelAt(spread: number, bx: number, by: number) { return slotsOn(spread).find((s) => bx >= s.rect.x && bx <= s.rect.x + s.rect.w && by >= s.rect.y && by <= s.rect.y + s.rect.h); }

  /** A painted panel, from the cache or painted now. */
  private panel(s: Slot, b: Box): HTMLCanvasElement {
    const key = `${s.id}|${Math.round(b.w)}x${Math.round(b.h)}`;
    let cv = this.panels.get(key);
    if (!cv) {
      let c: C;
      [cv, c] = makeCanvas(b.w, b.h);
      paintPanel(c, s, { x: 0, y: 0, w: b.w, h: b.h, s: b.s }, 0);
      this.keep(key, cv);
    }
    return cv;
  }
  /** A painted piece, as wide as its jigsaw tabs reach: its outer columns of paint are drawn on out under the tabs,
   *  so a tab carries its own piece's colours. Drawn at (b.x - pad, b.y); clip it with piece(). */
  private padded(s: Slot, b: Box): HTMLCanvasElement {
    const pad = tabReach(b), key = `${s.id}|${Math.round(b.w)}x${Math.round(b.h)}|pad`;
    let cv = this.panels.get(key);
    if (!cv) {
      const src = this.panel(s, b);
      let c: C;
      [cv, c] = makeCanvas(src.width + pad * 2, src.height);
      c.drawImage(src, pad, 0);
      c.drawImage(src, 0, 0, 2, src.height, 0, 0, pad, src.height);
      c.drawImage(src, src.width - 2, 0, 2, src.height, src.width + pad, 0, pad, src.height);
      this.keep(key, cv);
    }
    return cv;
  }
  /** Keep a picture, letting the oldest go past a budget of pixels: zoomed in, each panel is many times larger. */
  private keep(key: string, cv: HTMLCanvasElement) {
    this.panels.set(key, cv); this.pixels += cv.width * cv.height;
    for (const [k, old] of this.panels) { if (this.pixels < PANEL_PIXELS) break; this.panels.delete(k); this.pixels -= old.width * old.height; }
  }
  private pixels = 0;
  private drawPiece(c: C, s: Slot, b: Box) { c.drawImage(this.padded(s, b), b.x - tabReach(b), b.y); }
  /** The painter's draft of a panel: only its lines, in thin red ochre on nothing, as the tomb painters sketched first. */
  private drafts = new Map<string, HTMLCanvasElement>();
  private draft(s: Slot, b: Box, pic: HTMLCanvasElement | null): HTMLCanvasElement {
    const key = `${s.id}|${Math.round(b.w)}x${Math.round(b.h)}`;
    let cv = this.drafts.get(key);
    if (cv) return cv;
    const src = pic ?? this.panel(s, b);
    let c: C;
    [cv, c] = makeCanvas(src.width, src.height);
    c.drawImage(src, 0, 0);
    try {
      const im = c.getImageData(0, 0, cv.width, cv.height), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        const L = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
        // dark strokes become ink, and coloured fills a faint wash; the plaster itself drops away
        const a = Math.max(0, Math.min(1, (0.72 - L) * 3.2));
        d[i] = 168; d[i + 1] = 58; d[i + 2] = 30; d[i + 3] = a * 255;
      }
      c.putImageData(im, 0, 0);
    } catch { /* a tainted canvas cannot be read: no draft */ c.clearRect(0, 0, cv.width, cv.height); }
    if (this.drafts.size > 200) this.drafts.clear();
    this.drafts.set(key, cv);
    return cv;
  }
  private panelLive(c: C, s: Slot, b: Box, now: number) {
    c.save(); piece(c, s, b); c.clip();
    paintPanel(c, s, b, now);
    c.restore();
  }

  /** Fresh paint going on, the way the tomb painters worked: first the red draft lines of the whole scene, then the colour
   *  laid in from left to right behind a ragged wet edge with a sheen that dries off, gold dust off the brush, and a last
   *  glint round the frame as it dries. */
  private wipe(c: C, s: Slot, b: Box, p: number, now: number) {
    const R = rng(s.seq * 31 + 7);
    const pic = PANELS[s.id]?.live ? null : this.panel(s, b);
    const draw = () => { if (pic) this.drawPiece(c, s, b); else paintPanel(c, s, b, now); };
    c.save(); piece(c, s, b); c.clip();
    // 1. the draft: the scene in thin red ochre, drawn in from the top
    const d = clamp01(p / 0.3), fade = 1 - clamp01((p - 0.75) / 0.25);
    if (d > 0 && fade > 0) {
      c.save();
      c.beginPath(); c.rect(b.x, b.y, b.w, b.h * (0.15 + 0.85 * d) + b.s); c.clip();
      c.globalAlpha *= 0.85 * fade;
      c.drawImage(this.draft(s, b, pic), b.x, b.y);
      c.restore();
    }
    // 2. the colour, behind a ragged wet edge
    const q = clamp01((p - 0.22) / 0.6), e = q * q * (3 - 2 * q);
    if (q > 0) {
      const edge = b.x - b.w * 0.12 + e * b.w * 1.24, rag = b.w * 0.06;
      c.save();
      c.beginPath(); c.moveTo(b.x, b.y);
      const n = 11;
      for (let i = 0; i <= n; i++) c.lineTo(edge + (R() - 0.5) * rag * 2 + Math.sin(now * 3 + i) * rag * 0.15, b.y + (b.h * i) / n);
      c.lineTo(b.x, b.y + b.h); c.closePath(); c.clip();
      draw();
      const g = c.createLinearGradient(edge - b.w * 0.25, 0, edge, 0);
      g.addColorStop(0, "rgba(255,250,230,0)"); g.addColorStop(1, `rgba(255,250,230,${0.5 * (1 - q)})`);
      c.fillStyle = g; c.fillRect(b.x, b.y, b.w, b.h);
      c.restore();
      // gold dust shaken off the brush along the wet edge
      if (q < 1) {
        c.save(); c.fillStyle = PAINT.gold;
        for (let i = 0; i < 14; i++) {
          const life = (now * 1.3 + R()) % 1, y = b.y + R() * b.h + life * b.s * 14;
          if (y > b.y + b.h) continue;
          c.globalAlpha = (1 - life) * 0.8 * Math.sin(q * Math.PI);
          c.beginPath(); c.arc(edge + (R() - 0.3) * b.s * 10 - life * b.s * 4, y, b.s * (0.6 + R() * 1.1), 0, 6.283); c.fill();
        }
        c.restore();
      }
    }
    c.restore();
    // 3. a last glint round the piece as it dries and sets into the wall
    if (p > 0.82) {
      const k = (p - 0.82) / 0.18;
      c.save(); c.globalAlpha *= Math.sin(k * Math.PI) * 0.6; c.strokeStyle = PAINT.gold; c.lineWidth = b.s * 1.8;
      c.shadowColor = PAINT.gold; c.shadowBlur = b.s * 8;
      piece(c, s, b); c.stroke(); c.restore();
    }
  }

  /** Show-all was switched on or off: forget paint going on, and draw the spread again. */
  reset() { this.reveal.clear(); this.still = null; this.tiles.clear(); finishWriting(); }

  /** The book has been opened again: paint left half on when it was last shut goes on again from the start. */
  opened() { this.reveal.clear(); this.still = null; this.tiles.clear(); }
  /** Forget the pictures. */
  dispose() { this.panels.clear(); this.pixels = 0; this.drafts.clear(); this.still = null; this.tiles.clear(); }
}

const union = (a: Rect, b: Rect): Rect => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; };
/** A slot's rect in book units, as a pixel box. */
function box(r: Rect, u: number, x0: number, y0: number): Box { return { x: x0 + r.x * u, y: y0 + r.y * u, w: r.w * u, h: r.h * u, s: u }; }

function paintPanel(c: C, s: Slot, b: Box, t: number) {
  c.save();
  c.fillStyle = PAINT.plaster; c.fillRect(b.x, b.y, b.w, b.h);
  const p = PANELS[s.id];
  try { if (p) p.paint(c, b, t); else placeholder(c, b, t, s.id); } catch (e) { console.warn("journal: panel", s.id, e); }
  c.restore();
}

// ------------------------------------------------------------------------------------------------- the pieces
/** How far a jigsaw tab may reach into the next piece. */
const tabPad = (b: Box) => Math.min(b.h * 0.17, b.s * 22);
/** How far a piece's paint is carried out under its tabs: a knob's round head bulges 15% past its depth, and a head
 *  left unpainted showed the wall behind it as a pale circle (on granite jottings most of all). */
const tabReach = (b: Box) => Math.ceil(tabPad(b) * 1.2) + 1;
/** The piece next to s in its register (dx -1 left, +1 right), if any. */
function beside(s: Slot, dx: number): Slot | undefined {
  return slotsOn(s.spread).find((q) => q.page === s.page && q.reg === s.reg && q.col === s.col + dx);
}
/** Which way the tab on the edge between two neighbours bulges: +1 into the right-hand piece, -1 into the left. */
const bulge = (left: Slot) => ((left.seq * 7 + left.col * 3) % 2 ? 1 : -1);
/** A vertical jigsaw edge at x from y0 to y1 (either way up), its knob bulging d (+1 right, -1 left), p deep. */
function knob(c: C, x: number, y0: number, y1: number, d: number, p: number) {
  const ym = (y0 + y1) / 2, dir = Math.sign(y1 - y0), n = p * 0.42 * dir;
  c.lineTo(x, ym - n);
  c.bezierCurveTo(x - d * p * 0.25, ym - n * 1.25, x + d * p * 0.55, ym - n * 2.3, x + d * p, ym - n * 0.9);
  c.bezierCurveTo(x + d * p * 1.15, ym, x + d * p * 1.15, ym, x + d * p, ym + n * 0.9);
  c.bezierCurveTo(x + d * p * 0.55, ym + n * 2.3, x - d * p * 0.25, ym + n * 1.25, x, ym + n);
  c.lineTo(x, y1);
}
/** The outline of a piece: straight along the register's ground and top and at the ends of the row, cut with a tab
 *  wherever it meets its neighbour (both neighbours draw the same curve, so they fit). Leaves the path built. */
function piece(c: C, s: Slot, b: Box) {
  const L = beside(s, -1), R = beside(s, 1);
  const x0 = b.x, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.h;
  const depth = (q: Slot | undefined, mine: Box) => q ? Math.min(tabPad(mine), Math.min(mine.w, q.rect.w * mine.s) * 0.2) : 0;
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0);
  if (R) knob(c, x1, y0, y1, bulge(s), depth(R, b)); else c.lineTo(x1, y1);
  c.lineTo(x0, y1);
  if (L) knob(c, x0, y1, y0, bulge(L), depth(L, b)); else c.lineTo(x0, y0);
  c.closePath();
}
/** Where a piece is still to come: the bare wall, with its outline scratched in faintly, as the painters' guide. */
function bare(c: C, s: Slot, b: Box) {
  c.save();
  piece(c, s, b);
  c.setLineDash([b.s * 3, b.s * 4]); c.strokeStyle = "rgba(120,60,25,0.22)"; c.lineWidth = Math.max(0.8, b.s * 0.7);
  c.stroke();
  c.restore();
}

// ------------------------------------------------------------------------------------------------- the wall
/** One page's painted wall: plaster with a block border of earth colours, set in black. */
function wall(c: C, u: number, r: Rect, seed: number) {
  const x = r.x * u, y = r.y * u, w = r.w * u, h = r.h * u, B = BORDER * u, R = rng(seed + 11);
  c.save();
  c.shadowColor = "rgba(50,30,10,0.3)"; c.shadowBlur = u * 6; c.shadowOffsetY = u * 2;
  c.fillStyle = WALL; c.fillRect(x, y, w, h);
  c.restore();
  // the plaster's own mottling
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(120,85,40,${0.02 + R() * 0.035})`; c.beginPath(); c.ellipse(x + R() * w, y + R() * h, u * (10 + R() * 40), u * (6 + R() * 24), R() * 3, 0, 6.283); c.fill(); }
  c.restore();
  // the block border: blocks of blue, red, green and ochre, each set off by white and outlined in black
  const cols = [PAINT.blue, PAINT.red, PAINT.green, PAINT.ochre];
  const run = (ax: number, ay: number, len: number, horiz: boolean) => {
    const n = Math.max(4, Math.round(len / (u * 22))), bl = len / n;
    for (let i = 0; i < n; i++) {
      const bx = horiz ? ax + i * bl : ax, by = horiz ? ay : ay + i * bl, bw = horiz ? bl : B, bh = horiz ? B : bl;
      c.fillStyle = PAINT.white; c.fillRect(bx, by, bw, bh);
      c.fillStyle = cols[i % 4]; c.fillRect(bx + (horiz ? u * 1.6 : u * 2), by + (horiz ? u * 2 : u * 1.6), bw - (horiz ? u * 3.2 : u * 4), bh - (horiz ? u * 4 : u * 3.2));
    }
  };
  run(x, y, w, true); run(x, y + h - B, w, true); run(x, y + B, h - B * 2, false); run(x + w - B, y + B, h - B * 2, false);
  c.strokeStyle = LINE; c.lineWidth = Math.max(1, u * 1.1);
  c.strokeRect(x, y, w, h); c.strokeRect(x + B, y + B, w - B * 2, h - B * 2);
}

/** A register: its ground line, a band of ochre-red with the procession's chevrons in it (pointing the way the
 *  register is read), its count at its head, and the arrowheads between its panels. */
function register(c: C, u: number, r: RegisterBox) {
  const x = r.rect.x * u, w = r.rect.w * u, gy = (r.rect.y + r.rect.h - r.ground) * u, gh = r.ground * u;
  c.save();
  if (r.apart) {
    // set apart: a band of carved stone instead of the procession's ground
    c.fillStyle = "#b9a684"; c.fillRect(x, gy, w, gh);
    c.strokeStyle = LINE; c.lineWidth = Math.max(1, u); c.strokeRect(x, gy, w, gh);
    c.restore(); return;
  }
  c.fillStyle = OCHRE_RED; c.fillRect(x, gy + u * 1.5, w, gh - u * 1.5);
  c.fillStyle = LINE; c.fillRect(x, gy, w, u * 1.6);
  // chevrons pointing right along the band
  c.fillStyle = "rgba(240,215,160,0.55)";
  const cy = gy + gh * 0.58, ch = gh * 0.26;
  for (let cx = x + u * 10; cx < x + w - u * 6; cx += u * 18) { c.beginPath(); c.moveTo(cx - ch, cy - ch); c.lineTo(cx + ch * 0.4, cy); c.lineTo(cx - ch, cy + ch); c.lineTo(cx - ch * 0.4, cy); c.closePath(); c.fill(); }
  // between panels: a pair of black rules with a red arrowhead pointing on
  for (let i = 1; i < r.slots.length; i++) {
    const a = r.slots[i - 1].rect, mx = (a.x + a.w) * u, nx = r.slots[i].rect.x * u, cx2 = (mx + nx) / 2;
    const top = r.rect.y * u, mid = top + (r.rect.h - r.ground) * u * 0.5;
    c.strokeStyle = LINE; c.lineWidth = Math.max(1, u * 0.9);
    c.beginPath(); c.moveTo(mx + u * 2.5, top + u * 4); c.lineTo(mx + u * 2.5, gy); c.moveTo(nx - u * 2.5, top + u * 4); c.lineTo(nx - u * 2.5, gy); c.stroke();
    arrow(c, cx2, mid, u * 6.5, 0);
  }
  // a numbered procession: the count at the register's head, in strokes and hobbles
  if (r.head && r.mark !== undefined) count(c, u, r.head, r.mark);
  c.restore();
}

/** A red arrowhead outlined in black, pointing at angle a (0 right, -pi/2 up). */
function arrow(c: C, x: number, y: number, s: number, a: number) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * 0.7, -s * 0.85); c.lineTo(-s * 0.3, 0); c.lineTo(-s * 0.7, s * 0.85); c.closePath();
  c.fillStyle = PAINT.red; c.fill(); c.strokeStyle = LINE; c.lineWidth = Math.max(1, s * 0.16); c.stroke();
  c.restore();
}

/** Egyptian numerals in a narrow strip: hobbles (tens) above, then strokes (ones) two abreast. */
function count(c: C, u: number, r: Rect, n: number) {
  const x = r.x * u, y = r.y * u, w = r.w * u, h = r.h * u;
  c.save();
  c.fillStyle = "#d9c391"; c.fillRect(x + u * 2, y + u * 2, w - u * 4, h - u * 4);
  c.strokeStyle = LINE; c.lineWidth = Math.max(1, u * 0.9); c.strokeRect(x + u * 2, y + u * 2, w - u * 4, h - u * 4);
  const tens = Math.floor(n / 10), ones = n % 10, sh = u * 9, gap = u * 3.2;
  const rows = tens + Math.ceil(ones / 2), tall = rows * (sh + gap) - gap;
  let yy = y + h / 2 - tall / 2;
  c.strokeStyle = PAINT.red; c.lineWidth = u * 2.6; c.lineCap = "round";
  for (let i = 0; i < tens; i++) { c.beginPath(); c.moveTo(x + w / 2 - u * 4.5, yy + sh); c.lineTo(x + w / 2 - u * 4.5, yy + sh * 0.45); c.arc(x + w / 2, yy + sh * 0.45, u * 4.5, Math.PI, 0); c.lineTo(x + w / 2 + u * 4.5, yy + sh); c.stroke(); yy += sh + gap; }
  for (let i = 0; i < ones; i += 2) {
    const two = i + 1 < ones;
    for (const dx of two ? [-u * 3.2, u * 3.2] : [0]) { c.beginPath(); c.moveTo(x + w / 2 + dx, yy); c.lineTo(x + w / 2 + dx, yy + sh); c.stroke(); }
    yy += sh + gap;
  }
  c.restore();
}

/** How the registers follow one another: across the gutter in a spread read in rows, up the stack in one read
 *  from the bottom, and out at the end of a spread whose chapter goes on over the page. */
function order(c: C, u: number, spread: number, regs: RegisterBox[]) {
  const sp = SPREADS[spread], seq = regs.filter((r) => !r.apart);
  for (let i = 1; i < seq.length; i++) {
    const a = seq[i - 1], b = seq[i];
    const ay = (a.rect.y + (a.rect.h - a.ground) / 2) * u, by = (b.rect.y + (b.rect.h - b.ground) / 2) * u;
    if (a.page === 0 && b.page === 1 && a.reg === b.reg) {
      // across the gutter: an arrowhead on each wall's inner border, at the register's height
      arrow(c, (PAGE_RECTS[0].x + PAGE_RECTS[0].w - BORDER / 2) * u, ay, u * 6, 0);
      arrow(c, (PAGE_RECTS[1].x + BORDER / 2) * u, by, u * 6, 0);
    } else if (sp.up && b.reg < a.reg) {
      // up the stack: an arrowhead pointing up in the ground band between the two, at the left of the row
      // (at the outer ends of the course, which narrows as the stack rises)
      const yy = (b.rect.y + b.rect.h - b.ground / 2) * u, row = regs.filter((r) => r.reg === b.reg);
      const L = row.find((r) => r.page === 0) ?? b, Rr = row.find((r) => r.page === 1) ?? b;
      arrow(c, (L.rect.x - BORDER / 2) * u, yy, u * 5.5, -Math.PI / 2);
      if (sp.flow === "rows") arrow(c, (Rr.rect.x + Rr.rect.w + BORDER / 2) * u, yy, u * 5.5, -Math.PI / 2);
    } else if (a.page === 0 && b.page === 1) {
      // from the foot of the left page to the head of the right
      // (at the ground of the left page's last register in the sequence: a jottings strip below it is read apart)
      arrow(c, (PAGE_RECTS[0].x + PAGE_RECTS[0].w - BORDER / 2) * u, (a.rect.y + a.rect.h - a.ground / 2) * u, u * 6, 0);
      arrow(c, (PAGE_RECTS[1].x + BORDER / 2) * u, (PAGE_RECTS[1].y + BORDER * 2) * u, u * 6, 0);
    }
  }
  // the chapter goes on over the page, or came from the page before
  const same = (k: number) => SPREADS[k]?.chapter === sp.chapter;
  const last = seq[seq.length - 1], first = seq[0];
  if (last && same(spread + 1)) { const pr = PAGE_RECTS[last.page]; arrow(c, (pr.x + pr.w - BORDER / 2) * u, (last.rect.y + (last.rect.h - last.ground) / 2) * u, u * 6, sp.up ? -Math.PI / 2 : 0); }
  if (first && same(spread - 1)) { const pr = PAGE_RECTS[first.page]; arrow(c, (pr.x + BORDER / 2) * u, (first.rect.y + (first.rect.h - first.ground) / 2) * u, u * 6, sp.up ? -Math.PI / 2 : 0); }
}
