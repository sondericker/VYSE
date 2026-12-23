// A window onto a mural: zoom and pan over content of any size, eased, with the inputs that drive it (wheel, drag,
// pinch, sticks, keys) and "frame this rect" for stepping from scene to scene. Today it looks at one spread of the
// notebook's murals (src/ui/journal.ts); the same piece is meant for the big wall, a single mural many spreads wide.
//
// It holds no pictures and draws nothing: the owner draws, using the transform (sx = vx + (x - ox) * s) and the
// visible rect it hands out, so off-screen panels can be skipped. Content is in its own units (book units for the
// notebook); the view is in screen pixels.
import type { Rect } from "./journal-order";

export interface View { /** Screen pixels per content unit. */ s: number; /** Content point at the view's top-left. */ ox: number; oy: number }

export class MuralView {
  /** Where on screen the window is, in pixels. */
  vp: Rect = { x: 0, y: 0, w: 1, h: 1 };
  /** The current (eased) and wanted zoom, as a multiple of the least zoom, and the content point at the centre. */
  z = 1; cx = 0; cy = 0;
  private tz = 1; private tcx = 0; private tcy = 0;
  /** How far in it may go, as a multiple of the least zoom. */
  maxZoom = 4;
  /** The least zoom fits the whole content ("fit"), or only its height, for a wall wider than any screen ("height"). */
  constructor(public content: Rect, public least: "fit" | "height" = "fit") { this.home(true); }

  /** Pixels per content unit at zoom 1. */
  get base() { const k = this.vp.h / this.content.h; return this.least === "height" ? k : Math.min(this.vp.w / this.content.w, k); }
  get s() { return this.base * this.z; }
  /** Zoomed in at all (or on the way there). */
  get zoomed() { return this.tz > 1.001 || this.z > 1.001; }
  /** Still easing toward where it was sent. */
  get moving() { return Math.abs(this.z - this.tz) > 1e-4 * this.tz || Math.abs(this.cx - this.tcx) * this.s > 0.3 || Math.abs(this.cy - this.tcy) * this.s > 0.3; }
  get target() { return { z: this.tz, cx: this.tcx, cy: this.tcy }; }

  /** Place the window on screen; keeps what it was looking at. */
  setViewport(r: Rect) { this.vp = r; this.clampTarget(); this.clampNow(); }
  /** The transform now: screen = vp + (p - o) * s. */
  view(): View { const s = this.s; return { s, ox: this.cx - this.vp.w / 2 / s, oy: this.cy - this.vp.h / 2 / s }; }
  toScreen(x: number, y: number): [number, number] { const v = this.view(); return [this.vp.x + (x - v.ox) * v.s, this.vp.y + (y - v.oy) * v.s]; }
  toContent(px: number, py: number): [number, number] { const v = this.view(); return [v.ox + (px - this.vp.x) / v.s, v.oy + (py - this.vp.y) / v.s]; }
  /** The content in sight, in content units. */
  visible(): Rect { const v = this.view(); return { x: v.ox, y: v.oy, w: this.vp.w / v.s, h: this.vp.h / v.s }; }

  // ---------------------------------------------------------------------------------------------- moving it
  /** Back to the least zoom, centred (at once, or eased). */
  home(now = false) {
    this.tz = 1; this.tcx = this.content.x + this.content.w / 2; this.tcy = this.content.y + this.content.h / 2;
    if (this.least === "height") this.tcx = this.content.x + this.vp.w / 2 / this.base; // a wall starts at its left end
    this.clampTarget(); if (now) this.snap();
  }
  snap() { this.z = this.tz; this.cx = this.tcx; this.cy = this.tcy; }
  /** Zoom by factor f about a screen point (default the window's centre), keeping that point where it is. */
  zoomBy(f: number, px = this.vp.x + this.vp.w / 2, py = this.vp.y + this.vp.h / 2) {
    const z = Math.max(1, Math.min(this.maxZoom, this.tz * f));
    // the content under the point, at the wanted view, stays under the point
    const s0 = this.base * this.tz, s1 = this.base * z;
    const ax = this.tcx + (px - this.vp.x - this.vp.w / 2) / s0, ay = this.tcy + (py - this.vp.y - this.vp.h / 2) / s0;
    this.tz = z; this.tcx = ax - (px - this.vp.x - this.vp.w / 2) / s1; this.tcy = ay - (py - this.vp.y - this.vp.h / 2) / s1;
    this.clampTarget();
  }
  /** Move by screen pixels (a drag): instant, as the hand moves. */
  panBy(dx: number, dy: number, eased = false) {
    const s = this.base * this.tz;
    this.tcx -= dx / s; this.tcy -= dy / s; this.clampTarget();
    if (!eased) { this.cx = this.tcx; this.cy = this.tcy; this.clampNow(); }
  }
  /** Frame a content rect, with a margin in screen pixels: as large as fits, centred. */
  frameRect(r: Rect, pad = 16) {
    const s = Math.min((this.vp.w - pad * 2) / r.w, (this.vp.h - pad * 2) / r.h);
    this.tz = Math.max(1, Math.min(this.maxZoom, s / this.base));
    this.tcx = r.x + r.w / 2; this.tcy = r.y + r.h / 2; this.clampTarget();
  }
  /** Of rects in reading order, the one framed after (d = 1) or before (-1) the one nearest the centre. */
  step(rects: Rect[], d: 1 | -1, pad = 16): number {
    if (!rects.length) return -1;
    const at = this.nearest(rects), i = at < 0 ? (d > 0 ? 0 : rects.length - 1) : Math.max(0, Math.min(rects.length - 1, at + d));
    this.frameRect(rects[i], pad);
    return i;
  }
  /** The rect whose centre is nearest the wanted centre, if the view is zoomed in at all. */
  nearest(rects: Rect[]): number {
    if (this.tz <= 1.001) return -1;
    let best = -1, bd = Infinity;
    rects.forEach((r, i) => { const d = Math.hypot(r.x + r.w / 2 - this.tcx, r.y + r.h / 2 - this.tcy); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  /** Ease toward the target; dt in seconds. */
  update(dt: number) {
    const k = 1 - Math.exp(-dt * 14);
    // zoom eases in log space, and the centre follows so the point being zoomed about stays put
    this.z = Math.exp(Math.log(this.z) + (Math.log(this.tz) - Math.log(this.z)) * k);
    this.cx += (this.tcx - this.cx) * k; this.cy += (this.tcy - this.cy) * k;
    if (!this.moving) this.snap();
    this.clampNow();
  }

  // ---------------------------------------------------------------------------------------------- the edges
  /** The centre's allowed range at scale s: content wider than the window may be panned end to end; narrower, it is centred. */
  range(s: number): { x0: number; x1: number; y0: number; y1: number } {
    const c = this.content, hw = this.vp.w / 2 / s, hh = this.vp.h / 2 / s;
    const ax = c.w / 2 <= hw ? [c.x + c.w / 2, c.x + c.w / 2] : [c.x + hw, c.x + c.w - hw];
    const ay = c.h / 2 <= hh ? [c.y + c.h / 2, c.y + c.h / 2] : [c.y + hh, c.y + c.h - hh];
    return { x0: ax[0], x1: ax[1], y0: ay[0], y1: ay[1] };
  }
  private clampTarget() { const r = this.range(this.base * this.tz); this.tcx = Math.max(r.x0, Math.min(r.x1, this.tcx)); this.tcy = Math.max(r.y0, Math.min(r.y1, this.tcy)); }
  private clampNow() { const r = this.range(this.s); this.cx = Math.max(r.x0, Math.min(r.x1, this.cx)); this.cy = Math.max(r.y0, Math.min(r.y1, this.cy)); }
}

// ------------------------------------------------------------------------------------------------- the inputs
/** Something on screen that wants the pointer, the wheel and the sticks while it is shown. The app asks it first. */
export interface PointerOwner {
  /** A pointer went down, moved or came up at (x, y) in canvas pixels. Return true to take it (the scene does not see it). */
  pointer(kind: "down" | "move" | "up" | "cancel", x: number, y: number, id: number, touch: boolean): boolean;
  wheel(dy: number, x: number, y: number): boolean;
  /** The sticks (-1..1), each frame; return which ones it used, so they do not also move the menus. */
  stick(lx: number, ly: number, rx: number, ry: number, dt: number): { left: boolean; right: boolean };
}
let owner: PointerOwner | null = null, ownedAt = -Infinity;
/** Claim the pointer for this frame: an owner must claim it every frame it is drawn, so a closed book lets go by itself. */
export function claimPointer(o: PointerOwner) { owner = o; ownedAt = performance.now(); }
/** The owner, if it was drawn in the last few frames. */
export function pointerOwner(): PointerOwner | null { return owner && performance.now() - ownedAt < 120 ? owner : null; }
export function releasePointer(o: PointerOwner) { if (owner === o) owner = null; }

/** Drag, pinch, click and wheel on a MuralView: turns raw pointers into pans and zooms. click(x, y) is called for a
 *  press that did not travel; swipe(dx) for a quick sideways drag when there is nothing to pan (to turn a page). */
export class Gestures {
  private pts = new Map<number, { x: number; y: number; x0: number; y0: number; t0: number }>();
  private pinch = 0;
  private travelled = false;
  constructor(private v: MuralView, private on: { click: (x: number, y: number) => void; swipe?: (dx: number, dy: number) => void }) {}
  get active() { return this.pts.size > 0; }
  pointer(kind: "down" | "move" | "up" | "cancel", x: number, y: number, id: number, touch: boolean): boolean {
    const p = this.pts.get(id);
    if (kind === "down") {
      if (!this.pts.size) this.travelled = false;
      this.pts.set(id, { x, y, x0: x, y0: y, t0: performance.now() });
      if (this.pts.size === 2) { this.pinch = this.spread(); this.travelled = true; }
      return true;
    }
    if (!p) return false;
    if (kind === "move") {
      const slop = touch ? 12 : 5;
      if (Math.hypot(x - p.x0, y - p.y0) > slop) this.travelled = true;
      if (this.pts.size >= 2) {
        const [m0x, m0y] = this.mid();
        p.x = x; p.y = y;
        const [m1x, m1y] = this.mid(), d = this.spread();
        if (this.pinch > 0 && d > 0) this.v.zoomBy(d / this.pinch, m1x, m1y);
        this.v.snap();
        this.v.panBy(m1x - m0x, m1y - m0y);
        this.pinch = d;
      } else {
        if (this.travelled && this.v.zoomed) this.v.panBy(x - p.x, y - p.y);
        p.x = x; p.y = y;
      }
      return true;
    }
    this.pts.delete(id);
    if (kind === "up" && !this.pts.size) {
      const dx = x - p.x0, dy = y - p.y0;
      if (!this.travelled) this.on.click(x, y);
      else if (!this.v.zoomed && this.on.swipe && Math.abs(dx) > 40 && performance.now() - p.t0 < 700) this.on.swipe(dx, dy);
    }
    if (this.pts.size < 2) this.pinch = 0;
    return true;
  }
  private mid(): [number, number] { const a = [...this.pts.values()]; return [(a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2]; }
  private spread() { const a = [...this.pts.values()]; return a.length < 2 ? 0 : Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); }
  /** Wheel: zoom toward the pointer. */
  wheel(dy: number, x: number, y: number) { this.v.zoomBy(Math.exp(-Math.max(-300, Math.min(300, dy)) * 0.0018), x, y); }
  /** Left stick pans while zoomed in; right stick (up and down) zooms. */
  stick(lx: number, ly: number, _rx: number, ry: number, dt: number): { left: boolean; right: boolean } {
    const dead = (a: number) => (Math.abs(a) < 0.18 ? 0 : (a - Math.sign(a) * 0.18) / 0.82);
    const L = [dead(lx), dead(ly)], R = dead(ry);
    if (R) this.v.zoomBy(Math.exp(-R * dt * 2.2));
    const left = this.v.zoomed;
    if (left && (L[0] || L[1])) { const sp = Math.min(this.v.vp.w, this.v.vp.h) * 1.1 * dt; this.v.panBy(-L[0] * sp, -L[1] * sp); }
    return { left, right: true };
  }
}
