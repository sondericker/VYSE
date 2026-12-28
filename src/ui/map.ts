// The overworld: a cross-section of the pyramid. Every tier is a floor, every chamber a doorway.
import { app } from "../app";
import { audio } from "../audio/audio";
import { Ent } from "../core/sim";
import { Q } from "../core/words";
import { TIERS, Tier, roomOpen, tierOpen, floorNo } from "../levels";
import { drawEnt } from "../render/sprites";
import { hallLife } from "../render/critters/scenes";
import { visitor } from "../render/critters/anubis";
import { drawGuest, drawLife, drawOver, lifeTick } from "../render/critters/maplife";
import { Flight, HALLS, HIM, Hall } from "../render/critters/mapstage";
import { hallMural, stairGuardian } from "../render/mural";
import { EXAM_CRESTS } from "../render/muralcrests";
import { wedgeArt } from "./mapart";
import { FONT_DISPLAY, GOLD, Palette, TEAL, mixHex, palette, rgba, rng } from "../render/theme";
import { save, storeSave } from "../save";
import { arrows, first } from "../input";
import { C, Menu, Scene, menuSpot, body, clamp01, diamond, drawSky, ease, easeOut, fillFit, fit, goldFill, keyHints, makeCanvas, ornament, spaced, spacedLeft, vignette } from "./common";
import { andList, t, tk, upper, wide } from "../i18n";
import { Notebook, bookParam } from "./notebook";
import { PlayScene } from "./play";
import { TitleScene } from "./title";
import { settingsMenu } from "./settings";
import type { LevelDef } from "../core/level";
import { devMarks, isDevBuild } from "../devmode";

/** The new rules a room is built on (a list its definition may carry): marked on the map in dev builds only. */
const newRules = (def: LevelDef): string[] => (devMarks() ? def.newRules ?? [] : []);

// All in world units: one tier is BH high, the capstone CAP; a hall runs from CEIL to FLOOR inside its band, and
// the stone between one hall's floor and the next one's ceiling is BH - (FLOOR - CEIL) deep. The world is drawn
// ZOOM times the size of the panels, so a hall fills the screen and the view scrolls through the pyramid.
const BH = 185, CAP = 280, SLOPE = 1.05;
const CEIL = 30, FLOOR = 178, HALL_MAX = 700;
/** How much the world is drawn larger than the panels; how much larger the doorways are than they once were. */
const ZOOM = 1.3, DOOR = 1.3;
/** The rock under the lowest floor, down to the ground the pyramid stands on. */
const BASE = 14;
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

const bandTop = (n: number) => CAP + (TIERS.length - 1 - n) * BH;
const floorY = (n: number) => bandTop(n) + FLOOR;
const TOTAL = CAP + TIERS.length * BH + BASE;
const hallHalf = (n: number) => Math.min(HALL_MAX, (bandTop(n) + CEIL) * SLOPE - 46);
/**
 * The Apex's walls lean out with the faces of the pyramid, so its floor is wider than its ceiling. So does any hall
 * whose doors would not fit between square walls; every other hall is square.
 */
const leans = new Map<number, boolean>();
const slanted = (n: number): boolean => {
  // the Apex, and the two floors under it (7 and 8), always lean with the pyramid
  if (n >= TIERS.length - 3) return true;
  let v = leans.get(n);
  if (v === undefined) {
    const half = hallHalf(n), xs = TIERS[n].rooms.map((_, j) => doorX(n, j, half, false));
    leans.set(n, (v = xs.length > 0 && Math.max(...xs.map(Math.abs)) + 55 > half));
  }
  return v;
};
/** Half the width of a hall at its floor. */
const floorHalf = (n: number) => (slanted(n) ? Math.min(HALL_MAX, (floorY(n) + 10) * SLOPE - 46) : hallHalf(n));
/** The upper floors (6 to 8), where the pyramid narrows: smaller doorways set closer, so a hall has room for more rooms. */
const upper3 = (n: number) => n >= TIERS.length - 4 && n <= TIERS.length - 2;
/** How much larger the doorways are than they once were: a little less on the upper floors. */
const doorK = (n: number) => (upper3(n) ? 1.12 : DOOR);
function doorX(n: number, j: number, room = slanted(n) ? floorHalf(n) : hallHalf(n), inw = inward(n)) {
  const cnt = TIERS[n].rooms.length;
  const dx = Math.min(upper3(n) ? 76 : 88, (room * 2 - 110) / Math.max(1, cnt));
  // the floors zig-zag: odd floors are walked right to left, so chamber I is always where the stair comes in
  let x = (n % 2 ? (cnt - 1) / 2 - j : j - (cnt - 1) / 2) * dx;
  // where the hall above is much narrower (the Apex), the stair up stands inside this hall: the doors move along
  // the hall to keep clear of its foot
  if (n < TIERS.length - 1) {
    // (a stair that climbs inward from the outer wall hides the hall from where it meets the ceiling outward)
    const foot = (inw ? inwardFoot(n) - (FLOOR - CEIL) : floorHalf(n + 1) - 30 - BH) - 40, last = ((cnt - 1) / 2) * dx + 14;
    if (last > foot) x += (flip(n) ? 1 : -1) * (last - foot);
  }
  return x;
}
/** Odd floors' stairs climb to the left, even floors' to the right. */
const flip = (n: number) => n % 2 === 1;
/**
 * Does the stair up from tier n stand at this hall's outer wall and climb back toward the middle? Where a hall leans
 * out and the hall above is narrower, the stair moves outward that way, and the middle is free for doors.
 */
const inward = (n: number) => n < TIERS.length - 1 && slanted(n) && floorHalf(n) > floorHalf(n + 1);
/** The foot of an inward stair: its landing above stays clear of the upper hall's wall, opening and all. */
const inwardFoot = (n: number) => Math.min(floorHalf(n) - 30, floorHalf(n + 1) - 76 + BH);
/** The stair from tier n to the one above, as it would stand on the right (an inward one climbs leftward). */
function stairRight(n: number) {
  if (inward(n)) { const xBot = inwardFoot(n); return { xBot, xTop: xBot - BH, yBot: floorY(n), yTop: floorY(n) - BH }; }
  const xTop = floorHalf(Math.min(TIERS.length - 1, n + 1)) - 30;
  return { xBot: xTop - BH, xTop, yBot: floorY(n), yTop: floorY(n) - BH };
}
/** The stair from tier n to the one above: it climbs at 45 degrees, to the right from even floors, to the left from odd. */
function stair(n: number) {
  const s = stairRight(n);
  return flip(n) ? { ...s, xBot: -s.xBot, xTop: -s.xTop } : s;
}

/**
 * One hall as the small lives in it know it (src/render/critters/maplife.ts): its doors, pillars, torches and stairs,
 * the chinks at the foot of its wall, and the stretch of floor that neither flight of stairs covers. In the pyramid's units.
 */
function lifeHall(n: number): Hall {
  const rooms = TIERS[n].rooms, half = hallHalf(n), wide = floorHalf(n), top = TIERS.length - 1, R = rng(7700 + n * 13);
  const doors = rooms.map((q, j) => { const big = (q.exam ? 1.22 : 1) * doorK(n); return { x: doorX(n, j), half: 15 * big, h: 48 * big, lit: false, barred: false, kind: "door" as const }; });
  const xs = doors.map((d) => d.x).sort((a, b) => a - b), gap = xs.length > 1 ? xs[1] - xs[0] : 88, rowL = xs[0] - gap / 2, rowR = xs[xs.length - 1] + gap / 2;
  const torches = [rowL, rowR], far = flip(n) ? half - 20 : 20 - half; if (n > 0 && Math.abs(far - (flip(n) ? rowR : rowL)) > 230) torches.push(far);
  let lo = 14 - wide, hi = wide - 14, up: Flight | null = null, down: Flight | null = null;
  const stop = (x: number, side: number) => { if (side > 0) hi = Math.min(hi, x); else lo = Math.max(lo, -x); };
  if (n < top) { const s = stair(n), side = Math.sign(s.xBot); stop(Math.abs(s.xBot) - (inward(n) ? FLOOR - CEIL + 12 : 30), side); up = { x: s.xBot, far: s.xTop, dy: -BH, other: n + 1 }; }
  if (n > 0) { const s = stair(n - 1), side = Math.sign(s.xTop); stop(Math.abs(s.xTop) - (inward(n - 1) ? 6 : 52), side); down = { x: s.xTop, far: s.xBot, dy: BH, other: n - 1 }; }
  // chinks: in the narrow strips between a door's frame and the next pillar, and out along the bare wall
  const w = Math.min(3.2, (gap / 2 - 10 - 15 * doorK(n) - 5) / 2), chinks: Hall["chinks"] = [], put = (x: number) => { if (x > lo + 6 && x < hi - 6 && !chinks.some((q) => Math.abs(q.x - x) < 40)) chinks.push({ x, half: Math.max(2.4, w), kind: "chink" }); };
  put(rowL - 26 - R() * 20); put(rowR + 26 + R() * 20); const plain = doors.filter((_, j) => !rooms[j].exam);
  for (let k = 0; k < 12 && chinks.length < 5 && plain.length; k++) { const d = plain[Math.floor(R() * plain.length)]; put(d.x + (R() < 0.5 ? -1 : 1) * (d.half + 4.5 + (gap / 2 - 10 - d.half - 4.5) / 2)); }
  return { n, alien: TIERS[n].alien, half, wide, ceil: CEIL - FLOOR, frieze: CEIL + 27 - FLOOR, doors, pillars: Array.from({ length: xs.length + 1 }, (_, k) => rowL + k * gap), torches, torchY: CEIL + 66 - FLOOR,
    lo, hi, up, down, chinks, here: false, seen: false, clear: false, v0: 0, v1: 0, y: floorY(n) };
}

interface Way { x: number; y: number; tier: number }

const MOTES = (() => {
  const R = rng(2203);
  return Array.from({ length: 40 }, () => ({ x: R() * 2 - 1, y: R(), v: 0.02 + R() * 0.05, p: R() * 6.28, f: 0.4 + R() * 1.4 }));
})();

/** A tile of masonry for the mass of the pyramid; it repeats in both directions. */
function buildStone(u: number) {
  const bw = 64 * u, ch = 30 * u, cols = 8, rows = 10;
  const tw = Math.round(bw * cols), th = Math.round(ch * rows);
  const [cv, g] = makeCanvas(tw, th);
  const R = rng(631);
  g.fillStyle = "#4b3a27"; g.fillRect(0, 0, tw, th);
  for (let r = 0; r < rows; r++) {
    const y = (r * th) / rows, hh = th / rows;
    const off = (r % 2) * bw * 0.5 + (R() - 0.5) * bw * 0.2;
    for (let k = 0; k < cols; k++) {
      const x = k * bw + off;
      const v = R();
      const tint = v < 0.5 ? `rgba(255,214,160,${R() * 0.075})` : `rgba(0,0,0,${R() * 0.16})`;
      for (const xx of [x, x - tw]) {
        g.fillStyle = tint; g.fillRect(xx, y, bw, hh);
        // the joint: dark, with a little light on the edge that faces up and left
        g.fillStyle = "rgba(0,0,0,0.34)"; g.fillRect(xx, y, Math.max(1, u * 1.2), hh);
        g.fillStyle = "rgba(255,226,180,0.05)"; g.fillRect(xx + Math.max(1, u * 1.2), y, Math.max(1, u), hh);
      }
    }
    g.fillStyle = "rgba(0,0,0,0.36)"; g.fillRect(0, y, tw, Math.max(1, u * 1.3));
    g.fillStyle = "rgba(255,226,180,0.06)"; g.fillRect(0, y + Math.max(1, u * 1.3), tw, Math.max(1, u));
  }
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = R() < 0.5 ? `rgba(255,230,190,${R() * 0.06})` : `rgba(0,0,0,${R() * 0.12})`;
    const s = Math.max(1, u * (0.8 + R() * 1.4));
    g.fillRect(R() * tw, R() * th, s * (1 + R() * 2.5), s);
  }
  // a few cracks
  g.strokeStyle = "rgba(0,0,0,0.2)"; g.lineWidth = Math.max(1, u * 0.8);
  for (let i = 0; i < 4; i++) {
    let x = R() * tw, y = R() * th;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (R() - 0.3) * 9 * u; y += (0.4 + R()) * 9 * u; g.lineTo(x, y); }
    g.stroke();
  }
  return cv;
}

export class MapScene implements Scene {
  readonly counts = true;
  private t = 0;
  private r = 0;
  private camY = 0;
  private camX = 0;
  /** RB, or Tab: the view draws back to show the whole pyramid; once more and it comes in again. back eases 0..1. */
  private wide = false;
  private back = 0;
  /** The scale the painted walls and stair guardians are painted at. Painting one is slow, so while the view eases in
   *  or out they keep the near size and are drawn stretched; only at rest is each painted afresh at the size shown. */
  private paintU = 0;
  private seek: Way = { x: 0, y: 0, tier: 0 };
  private path: Way[] = [];
  private goal = "";
  private seekDir: 0 | 3 = 0;
  private walking = 0;
  private stride = 0;
  private doors: { t: number; r: number; x: number; y: number; w: number; h: number }[] = [];
  private banner = "";
  private bannerAt = -1;
  private first = true;
  private selAt = -9;
  private selKey = "";
  private stone: { u: number; cv: HTMLCanvasElement } | null = null;
  private left = -1;      // the chamber just solved: he steps out of its door, then runs to the next unlit one
  private leftT = -1;     // ... and its floor, which is below when the floor was finished and he climbs
  private holdUntil = 0;

  constructor(focus: string | null = null, private justSolved = false) {
    const id = focus ?? save.last;
    for (const tier of TIERS) {
      const i = tier.rooms.findIndex((q) => q.id === id);
      if (i >= 0) { this.t = tier.n; this.r = i; }
    }
    if (justSolved) {
      // step to the next unlit chamber on this floor
      this.left = this.r;
      this.leftT = this.t;
      const rooms = TIERS[this.t].rooms;
      for (let k = 1; k <= rooms.length; k++) {
        const j = (this.r + k) % rooms.length;
        if (!(rooms[j].id in save.solved)) { this.r = j; break; }
      }
      // the floor is all lit: up the stairs, past any floor that is lit too, to the lowest unlit chamber
      if (rooms.every((q) => q.id in save.solved)) {
        for (let n = this.t + 1; n < TIERS.length; n++) {
          if (!TIERS[n].rooms.length) continue;
          if (!this.open(n)) break;
          if (TIERS[n].rooms.some((q) => !(q.id in save.solved))) { this.t = n; this.r = this.landing(n); break; }
        }
      }
    }
  }

  enter() {
    // ?book=<page> (or rules, scrapbook) opens the notebook there: for screenshots
    const page = bookParam();
    if (page !== undefined && !this.book) this.book = new Notebook(() => (this.book = null), undefined, 0, page);
    // a stair that has just opened. With every floor open (testing) the stairs were never shut, so there is nothing
    // to announce. The climb itself belongs to finishing a floor (see the constructor), not to a stair opening
    for (const tier of TIERS) {
      if (tier.n > 0 && tierOpen(tier.n, save.solved) && !save.stairs.includes(tier.n)) {
        save.stairs.push(tier.n); storeSave();
        if (save.openAll && isDevBuild()) continue;
        // i18n: a banner across the map when a floor opens; {floor} is the floor's name
        this.banner = t("The stair to {floor} is open", { floor: t(tier.name) });
        this.bannerAt = app.now + 0.5;
        audio.sfx("stair");
      }
    }
  }

  private open(n: number) { return tierOpen(n, save.solved); }

  /** The notebook can be read on the map too: it lies over the pyramid until it is closed. */
  private book: Notebook | null = null;
  /** Settings, opened over the map by the menu key; the title screen is at its foot. */
  private menu: Menu | null = null;
  private openSettings() {
    this.wide = false;
    const developer = () => { this.menu = settingsMenu(() => this.openSettings(), [], "developer", () => TIERS[this.t].rooms[this.r] ?? null); };
    // i18n: in Settings opened from the map: leave for the title screen
    this.menu = settingsMenu(() => (this.menu = null), [...(isDevBuild() ? [{ label: "Developer", select: developer }] : []), { label: tk("Main menu"), select: () => app.go(new TitleScene()) }]);
  }
  typing(e: KeyboardEvent) { return !!this.book && this.book.typing(e); }

  key(code: string, repeat = false) {
    if (this.menu) {
      if (code === "Escape" && !this.menu.page) { audio.sfx("back"); this.menu = null; }
      else this.menu.key(code);
      return;
    }
    if (this.book) { if (!repeat) this.book.key(code); return; }
    if (code === "KeyN") { if (!repeat) { this.wide = false; this.book = new Notebook(() => (this.book = null)); } return; }
    if (code === "PageDown") { if (!repeat) { this.wide = !this.wide; audio.sfx("move"); } return; }
    const rooms = TIERS[this.t].rooms;
    // left and right go the way the doors stand, which on odd floors is against the numbering
    const back = flip(this.t) ? "ArrowRight" : "ArrowLeft", on = flip(this.t) ? "ArrowLeft" : "ArrowRight";
    const k = code === "KeyA" ? "ArrowLeft" : code === "KeyD" ? "ArrowRight" : code;
    if (k === back) { if (this.r > 0) { this.r--; audio.sfx("move"); } }
    else if (k === on) { if (this.r < rooms.length - 1) { this.r++; audio.sfx("move"); } }
    else if (code === "ArrowUp" || code === "KeyW") {
      // a floor still being built has no rooms: step over it
      let up = this.t + 1;
      while (up < TIERS.length && !TIERS[up].rooms.length) up++;
      if (up < TIERS.length && this.open(up)) { this.t = up; this.r = this.landing(up); audio.sfx("select"); }
      else audio.sfx("locked");
    } else if (code === "ArrowDown" || code === "KeyS") {
      let down = this.t - 1;
      while (down > 0 && !TIERS[down].rooms.length) down--;
      if (down >= 0) { this.t = down; this.r = this.landing(down); audio.sfx("select"); }
    } else if (code === "Enter" || code === "Space") this.play();
    else if (code === "Escape") { audio.sfx("select"); this.openSettings(); }
  }

  /** A painting made at this.paintU, drawn at the scale u the view is at now. */
  private paint(c: C, img: HTMLCanvasElement, x: number, y: number, u: number) {
    if (u === this.paintU) c.drawImage(img, x, y);
    else { const k = u / this.paintU; c.drawImage(img, x, y, img.width * k, img.height * k); }
  }


  /** Where he stops on arriving at a floor: the lowest-numbered room not yet solved (one that is open, if any is),
   *  or the middle of the hall when every room is done. */
  private landing(n: number) {
    const rooms = TIERS[n].rooms, left = rooms.map((q, i) => ({ q, i })).filter(({ q }) => !(q.id in save.solved));
    const pick = left.find(({ q }) => roomOpen(q.id, save.solved)) ?? left[0];
    return pick ? pick.i : Math.floor((rooms.length - 1) / 2);
  }

  private play() {
    const def = TIERS[this.t].rooms[this.r];
    if (def && !roomOpen(def.id, save.solved)) { audio.sfx("locked"); return; }
    if (def) app.go(new PlayScene(def));
  }

  hover(x: number, y: number) { this.menu?.hover(x, y); }
  wheel(dy: number) {
    if (this.menu) { this.menu.wheel(dy); return; }
    if (this.book || !dy) return;
    // one floor for each push of the wheel, not one for each notch
    if (app.now - this.wheelAt < 0.28) return;
    this.wheelAt = app.now; this.key(dy > 0 ? "ArrowDown" : "ArrowUp");
  }
  private wheelAt = 0;
  /** To another floor, chosen with the pointer. */
  private toFloor(n: number) {
    if (n === this.t) return;
    if (!TIERS[n]?.rooms.length || !this.open(n)) { audio.sfx("locked"); return; }
    this.t = n; this.r = this.landing(n); audio.sfx("select");
  }
  /** What the pointer can choose a floor by: the halls in view, the little pyramid's slices and the arrows beside it. */
  private halls: { t: number; x0: number; x1: number; y0: number; y1: number }[] = [];
  private slices: { t: number; x0: number; x1: number; y0: number; y1: number }[] = [];
  /** The key hints at the foot, as they were last drawn: each is a button too. */
  private hintBoxes: { x: number; y: number; w: number; h: number; code: string }[] = [];
  /** The door was chosen with the pointer: until the way of it is known, say that a second click goes in. */
  private pointed = false;
  private arrows: { d: 1 | -1; x: number; y: number; r: number }[] = [];
  click(x: number, y: number) {
    if (this.menu) { this.menu.click(x, y, app.w); return; }
    if (this.book) { this.book.click(x, y); return; }
    if (x < app.u * 190 && y < app.safe.t + app.u * 70) { this.key("Escape"); return; }
    for (const b of this.hintBoxes) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { this.key(b.code); return; }
    // (the nearest door: with the view drawn back they stand closer together than a finger is wide)
    const d = this.doors.filter((q) => Math.abs(x - q.x) <= Math.max(q.w, app.u * 30) && y >= q.y - q.h * 1.3 && y <= q.y + q.h * 0.3).sort((a, b) => Math.abs(x - a.x) - Math.abs(x - b.x))[0];
    if (d) {
      if (d.t === this.t && d.r === this.r) this.play();
      else { this.t = d.t; this.r = d.r; this.pointed = true; audio.sfx("move"); }
      return;
    }
    for (const a of this.arrows) if (Math.hypot(x - a.x, y - a.y) <= a.r) { this.key(a.d > 0 ? "ArrowUp" : "ArrowDown"); return; }
    const inside = (q: { x0: number; x1: number; y0: number; y1: number }) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1;
    const at = this.slices.find(inside) ?? this.halls.find(inside);
    if (at) this.toFloor(at.t);
  }

  /** The way on foot from where the Seeker is to the chosen door, by the stairs. */
  private route() {
    const pts: Way[] = [];
    let k = this.seek.tier;
    const next = this.path[0];
    if (next && next.tier !== k) {
      // on a stair: finish it in the direction of the goal
      const lo = Math.min(k, next.tier);
      const s = stair(lo);
      if (this.t > lo) { pts.push({ x: s.xTop, y: s.yTop, tier: lo + 1 }); k = lo + 1; }
      else { pts.push({ x: s.xBot, y: s.yBot, tier: lo }); k = lo; }
    }
    while (k < this.t) { const s = stair(k); pts.push({ x: s.xBot, y: s.yBot, tier: k }, { x: s.xTop, y: s.yTop, tier: k + 1 }); k++; }
    while (k > this.t) { const s = stair(k - 1); pts.push({ x: s.xTop, y: s.yTop, tier: k }, { x: s.xBot, y: s.yBot, tier: k - 1 }); k--; }
    pts.push({ x: doorX(this.t, this.r), y: floorY(this.t), tier: this.t });
    this.path = pts;
  }

  private walk(dt: number) {
    const key = `${this.t}/${this.r}`;
    if (this.first) {
      if (this.left >= 0 && (this.left !== this.r || this.leftT !== this.t)) {
        // out of the solved chamber's door: a breath on the threshold, then off to the next one (up the stairs if
        // the floor is done), so it is plain he moved
        this.seek = { x: doorX(this.leftT, this.left), y: floorY(this.leftT), tier: this.leftT };
        this.goal = `${this.leftT}/${this.left}`;
        this.holdUntil = app.now + 0.45;
      }
      else { this.seek = { x: doorX(this.t, this.r), y: floorY(this.t), tier: this.t }; this.goal = key; }
    }
    if (app.now < this.holdUntil) { this.walking = 0; return; }
    if (key !== this.goal) { this.goal = key; this.route(); }
    let left = 0, px = this.seek.x, py = this.seek.y;
    for (const p of this.path) { left += Math.hypot(p.x - px, p.y - py); px = p.x; py = p.y; }
    // the run from a solved chamber is steady enough to watch; a chosen door is reached briskly
    let go = this.left >= 0 ? Math.min(left, 340 * dt) : Math.min(left, Math.max(430, left / 0.7, 0) * dt, left * Math.min(1, dt * 11) + 40 * dt);
    if (this.left >= 0 && left <= 1.5) this.left = -1;
    this.walking += ((left > 1.5 ? 1 : 0) - this.walking) * Math.min(1, dt * 12);
    this.stride += go / 30;
    while (go > 0 && this.path.length) {
      const p = this.path[0];
      const d = Math.hypot(p.x - this.seek.x, p.y - this.seek.y);
      if (Math.abs(p.x - this.seek.x) > 0.5) this.seekDir = p.x > this.seek.x ? 0 : 3;
      if (d <= go) { this.seek = { ...p }; go -= d; this.path.shift(); }
      else { this.seek.x += ((p.x - this.seek.x) / d) * go; this.seek.y += ((p.y - this.seek.y) / d) * go; go = 0; }
    }
  }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    const ui = app.u, near = ui * ZOOM;
    // drawn back, the whole pyramid fits between the top of the screen and the panels at its foot
    const room = h - ui * 200 - app.safe.b - app.safe.t, far = Math.min(near, room / (TOTAL + 40), w / (2 * TOTAL * SLOPE + 120));
    this.back += ((this.wide && !this.book ? 1 : 0) - this.back) * Math.min(1, dt * 7);
    if (Math.abs(this.back - (this.wide ? 1 : 0)) < 0.002) this.back = this.wide ? 1 : 0;
    this.walk(dt);
    // at the Apex the view draws back a little: the whole capstone and the doors of the floor below, both in sight
    const top = TIERS.length - 1, up = clamp01((floorY(top - 1) - this.seek.y) / BH);
    const both = Math.min(near, (h - ui * 134 - app.safe.b - app.safe.t) / (floorY(top - 1) + 18));
    const close = near * Math.pow(both / near, ease(up));
    const k = ease(this.back), u = close * Math.pow(far / close, k);
    this.paintU = this.back === 1 ? far : near;
    const selKey = `${this.t}/${this.r}`;
    if (selKey !== this.selKey) { this.selKey = selKey; if (!this.first) this.selAt = now; }

    drawSky(c, w, h, now);
    // the view follows the Seeker up and down the stairs
    // ... but never so low that bare ground fills the screen: the base of the pyramid rests just above the foot band
    let target = Math.min(this.seek.y - FLOOR + BH / 2, TOTAL - (h * 0.54 - ui * 176) / near);
    // ... and at the top it rises to show the capstone, down to the doors of the floor below it
    target += (floorY(top - 1) + 8 - (h * 0.54 - ui * 126 - app.safe.b) / close - target) * up;
    if (this.first) this.camY = target;
    this.camY += (target - this.camY) * Math.min(1, dt * 4.5);
    // a narrow screen shows part of a hall, and slides along it with him
    const spare = Math.max(0, HALL_MAX + 30 - w / near / 2), aim = Math.max(-spare, Math.min(spare, this.seek.x));
    if (this.first) this.camX = aim;
    this.camX += (aim - this.camX) * Math.min(1, dt * 5);
    // drawn back, the pyramid stands on the ground just above the panels
    const base = app.safe.t + ui * 10 + room;
    const camY = this.camY + (TOTAL - (base - h * 0.46) / u - this.camY) * k, camX = this.camX * (1 - k);
    const cx = w / 2 - camX * u;
    const X = (wx: number) => cx + wx * u;
    const Y = (wy: number) => h * 0.46 + (wy - camY) * u;
    const lw = (k: number) => Math.max(1, u * k);

    // ---- the mass of the pyramid
    // the masonry is cut once at the near size and scaled while the view draws back
    if (!this.stone || this.stone.u !== near) this.stone = { u: near, cv: buildStone(near) };
    const mass = () => { c.beginPath(); c.moveTo(cx, Y(0)); c.lineTo(X(TOTAL * SLOPE), Y(TOTAL)); c.lineTo(X(-TOTAL * SLOPE), Y(TOTAL)); c.closePath(); };
    c.save(); mass(); c.clip();
    const pat = c.createPattern(this.stone.cv, "repeat")!;
    pat.setTransform(new DOMMatrix([u / near, 0, 0, u / near, Math.round(cx), Math.round(Y(0))]));
    c.fillStyle = pat; c.fillRect(0, Math.max(0, Y(0)), w, h);
    const mg = c.createLinearGradient(0, Y(0), 0, Y(TOTAL));
    mg.addColorStop(0, "rgba(255,206,140,0.14)"); mg.addColorStop(0.3, "rgba(60,40,20,0.02)"); mg.addColorStop(1, "rgba(4,3,8,0.24)");
    c.fillStyle = mg; c.fillRect(0, Math.max(0, Y(0)), w, h);
    // the casing stones along both faces catch the night
    c.strokeStyle = "rgba(170,190,255,0.16)"; c.lineWidth = u * 14;
    c.beginPath(); c.moveTo(X(-TOTAL * SLOPE), Y(TOTAL)); c.lineTo(cx, Y(0)); c.lineTo(X(TOTAL * SLOPE), Y(TOTAL)); c.stroke();
    c.restore();
    c.strokeStyle = "rgba(255,236,200,0.3)"; c.lineWidth = lw(1.2);
    c.beginPath(); c.moveTo(X(-TOTAL * SLOPE), Y(TOTAL)); c.lineTo(cx, Y(0)); c.lineTo(X(TOTAL * SLOPE), Y(TOTAL)); c.stroke();

    // ---- the ground it stands on
    const gy = Y(TOTAL);
    if (gy < h) {
      const gg = c.createLinearGradient(0, gy, 0, gy + u * 300);
      gg.addColorStop(0, "#2a1f14"); gg.addColorStop(0.12, "#1c150e"); gg.addColorStop(1, "#0b0907");
      c.fillStyle = gg; c.fillRect(0, gy, w, h - gy);
      c.fillStyle = "rgba(255,214,160,0.2)"; c.fillRect(0, gy, w, lw(1.2));
      // layers of old sand and a few buried stones
      const R = rng(88);
      c.strokeStyle = "rgba(255,214,160,0.05)"; c.lineWidth = lw(1);
      for (let i = 1; i <= 7; i++) {
        const yy = gy + u * (i * 30 + R() * 12), ph = R() * 6.28, am = u * (2 + R() * 4);
        c.beginPath();
        for (let x = 0; x <= w; x += u * 40) { const y2 = yy + Math.sin(x / (u * 170) + ph) * am; x ? c.lineTo(x, y2) : c.moveTo(x, y2); }
        c.stroke();
      }
      c.fillStyle = "rgba(255,214,160,0.03)";
      for (let i = 0; i < 18; i++) {
        const bx = cx + (R() * 2 - 1) * u * 720, by = gy + u * (16 + R() * 240), bs = u * (2 + R() * 5);
        c.beginPath(); c.ellipse(bx, by, bs, bs * 0.55, R() * 0.6, 0, 6.283); c.fill();
      }
    }

    // ---- the capstone
    this.capstone(c, cx, Y, u, now);

    // ---- the floors
    // (the small lives in them move first; each hall then says how much of it shows)
    { const v = dt > 0 ? Math.hypot(this.seek.x - HIM.x, this.seek.y - HIM.y) / dt : 0; HIM.v = v > 900 ? 0 : v; HIM.still = v < 3 ? HIM.still + dt : 0; HIM.x = this.seek.x; HIM.y = this.seek.y; HIM.dir = this.seekDir ? -1 : 1; }
    lifeTick(now); for (const q of HALLS) if (q) q.seen = q.clear = q.here = false;
    this.doors = []; this.numerals = []; this.halls = []; this.slices = []; this.arrows = [];
    const foot = h - ui * 112 - app.safe.b;   // the panels at the foot of the screen cover what is below
    for (const tier of TIERS) {
      const y0 = Y(bandTop(tier.n) + CEIL), yF = Y(floorY(tier.n));
      if (yF < -u * 80 || y0 > h + u * 80) continue;
      // the stone between him and the hall below leads down too: from the Apex, that hall is all behind the panels
      const yt = tier.n === this.t - 1 ? Y(floorY(this.t)) + u * 10 : y0;
      if (yt < foot) this.halls.push({ t: tier.n, x0: X(-floorHalf(tier.n)), x1: X(floorHalf(tier.n)), y0: yt, y1: Math.min(yF + u * 10, foot) });
      if (!tier.rooms.length) this.buried(c, tier, X, Y, u);
      else if (!this.open(tier.n)) this.sealed(c, tier, X, Y, u, now);
      else this.hall(c, tier, X, Y, u, now);
    }
    // the stairs go on top, since each one cuts through the stone between two floors
    for (const tier of TIERS) {
      if (!tier.rooms.length || !this.open(tier.n) || tier.n >= TIERS.length - 1) continue;
      const yF = Y(floorY(tier.n));
      if (yF < -u * 200 || yF - BH * u > h + u * 80) continue;
      this.stairs(c, tier, X, Y, u, now);
    }
    drawOver(c, X, Y, u);
    this.drawNumerals(c, u);

    // ---- the Seeker
    {
      const sx = X(this.seek.x), sy = Y(this.seek.y);
      const T = u * 54;
      c.save(); c.globalCompositeOperation = "lighter";
      // his torch: a warm pool that breathes with the flame
      const fl = 1 + 0.08 * Math.sin(now * 13) + 0.05 * Math.sin(now * 23.7) + 0.04 * Math.sin(now * 4.1), R = T * 2.5 * fl;
      const lg = c.createRadialGradient(sx, sy - T * 0.45, 0, sx, sy - T * 0.45, R);
      lg.addColorStop(0, `rgba(255,200,120,${0.34 * fl})`); lg.addColorStop(0.35, `rgba(255,170,90,${0.14 * fl})`); lg.addColorStop(1, "rgba(255,160,80,0)");
      c.fillStyle = lg; c.fillRect(sx - R, sy - T * 0.45 - R, R * 2, R * 2);
      c.restore();
      // a shadow underfoot
      c.fillStyle = "rgba(0,0,0,0.4)";
      c.beginPath(); c.ellipse(sx, sy + u * 1.5, T * 0.26, T * 0.055, 0, 0, 6.283); c.fill();
      // (somebody is on his knees to him: a glance, and a bow in return, if he is only standing there)
      const bow = this.walking < 0.3 ? visitor.answer() : null; if (bow) { c.save(); c.translate(sx, sy); c.rotate(bow.side * bow.bow * 0.2); c.translate(-sx, -sy); }
      const me = { id: 1, kind: "vyse", x: Math.floor(this.stride), y: 0, dir: bow ? (bow.side > 0 ? 0 : 3) : this.seekDir, props: Q.I, given: 0, neg: 0 } as Ent;
      const idle = Math.sin(now * 1.8) * u * 0.8 * (1 - this.walking);
      drawEnt(c, me, sx, sy - T * 0.38 + idle, T, { t: now, alpha: 1, moving: this.walking > 0.3 ? this.stride % 1 : 0 });
      if (bow) c.restore();
      c.globalAlpha = 1;
    }
    this.first = false;

    vignette(c, w, h, 0.3);
    this.hud(c, w, h, ui, now);
  }

  // ------------------------------------------------------------ the capstone
  private capstone(c: C, cx: number, Y: (wy: number) => number, u: number, now: number) {
    const capY = Y(CAP * 0.72);
    if (capY < -u * 260) return;
    const hw = CAP * 0.72 * SLOPE * u;
    const breath = 0.5 + 0.5 * Math.sin(now * 0.9);
    const hy = Y(CAP * 0.4), r = u * (250 + 20 * breath);
    const halo = c.createRadialGradient(cx, hy, 0, cx, hy, r);
    halo.addColorStop(0, rgba(TEAL, 0.5 + 0.1 * breath)); halo.addColorStop(0.3, rgba(TEAL, 0.2)); halo.addColorStop(1, rgba(TEAL, 0));
    c.fillStyle = halo; c.fillRect(cx - r, hy - r, r * 2, r * 2);
    const cg = c.createLinearGradient(cx - hw, 0, cx + hw, 0);
    cg.addColorStop(0, "#fbe6a6"); cg.addColorStop(0.5, "#ecc670"); cg.addColorStop(1, "#b98a3a");
    c.fillStyle = cg;
    c.beginPath(); c.moveTo(cx, Y(0)); c.lineTo(cx + hw, capY); c.lineTo(cx - hw, capY); c.closePath(); c.fill();
    const sg = c.createLinearGradient(0, Y(0), 0, capY);
    sg.addColorStop(0, "rgba(255,255,255,0.25)"); sg.addColorStop(1, "rgba(120,70,10,0.25)");
    c.fillStyle = sg; c.fill();
    c.save();
    c.strokeStyle = rgba(TEAL, 0.8 + 0.2 * breath); c.lineWidth = Math.max(1, u * 1.8); c.lineCap = "round";
    c.shadowColor = TEAL; c.shadowBlur = u * (8 + 6 * breath);
    c.beginPath(); c.moveTo(cx, Y(CAP * 0.25)); c.lineTo(cx, Y(CAP * 0.62)); c.moveTo(cx - u * 38, Y(CAP * 0.62)); c.lineTo(cx + u * 38, Y(CAP * 0.62)); c.stroke();
    c.beginPath();
    for (let i = 0; i <= 14; i++) {
      const xx = cx + (i / 14 - 0.5) * 2 * (hw + u * 4);
      const yy = capY + u * 6 + (i % 2 ? -u * 3 : u * 3);
      i ? c.lineTo(xx, yy) : c.moveTo(xx, yy);
    }
    c.stroke();
    c.restore();
  }

  // ------------------------------------------------------------ a hall that is still full of sand
  private buried(c: C, tier: Tier, X: (x: number) => number, Y: (y: number) => number, u: number) {
    const half = hallHalf(tier.n);
    const x0 = X(-half), x1 = X(half), y0 = Y(bandTop(tier.n) + CEIL), yF = Y(floorY(tier.n));
    const R = rng(900 + tier.n * 17);
    c.save();
    c.beginPath(); c.roundRect(x0, y0, x1 - x0, yF - y0 + u * 9, u * 4); c.clip();
    const g = c.createLinearGradient(0, y0, 0, yF);
    g.addColorStop(0, "#0d0a08"); g.addColorStop(0.16, "#241a10"); g.addColorStop(1, "#2e2215");
    c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, yF - y0 + u * 9);
    // the sand lies in layers, right up to the ceiling
    c.lineWidth = Math.max(1, u);
    for (let i = 0; i < 6; i++) {
      const yy = y0 + u * (15 + i * 15 + R() * 5), ph = R() * 6.28, am = u * (1.5 + R() * 3);
      c.strokeStyle = `rgba(255,214,160,${0.035 + R() * 0.04})`;
      c.beginPath();
      for (let x = x0; x <= x1 + u * 30; x += u * 30) { const y2 = yy + Math.sin(x / (u * 120) + ph) * am; x === x0 ? c.moveTo(x, y2) : c.lineTo(x, y2); }
      c.stroke();
    }
    c.fillStyle = "rgba(255,214,160,0.05)";
    for (let i = 0; i < 46; i++) c.fillRect(x0 + R() * (x1 - x0), y0 + u * 14 + R() * (yF - y0), u * (1 + R() * 2.5), u * (1 + R()));
    c.restore();
    c.strokeStyle = "rgba(255,226,180,0.07)"; c.lineWidth = Math.max(1, u);
    c.setLineDash([u * 6, u * 6]);
    c.beginPath(); c.roundRect(x0, y0, x1 - x0, yF - y0 + u * 9, u * 4); c.stroke();
    c.setLineDash([]);
    c.textBaseline = "middle"; c.textAlign = "left";
    c.font = `600 ${u * 10.5}px ${FONT_DISPLAY}`; c.fillStyle = "rgba(214,200,172,0.26)";
    // i18n: a floor's number, cut over its hall on the map (set in capitals)
    spacedLeft(c, upper(t("Floor {n}", { n: floorNo(tier.n) })), x0 + u * 16, y0 + u * 17, u * 2.2);
    c.textAlign = "center"; body(c, u, 17, true);
    c.fillStyle = "rgba(214,200,172,0.3)";
    // i18n: a hall of the pyramid not yet dug out
    fillFit(c, t("still buried"), (x0 + x1) / 2, (y0 + yF) / 2 + u * 4, x1 - x0 - u * 30);
  }

  // ------------------------------------------------------------ a hall behind a stair that has not opened
  private sealed(c: C, tier: Tier, X: (x: number) => number, Y: (y: number) => number, u: number, now: number) {
    const half = hallHalf(tier.n);
    const x0 = X(-half), x1 = X(half), y0 = Y(bandTop(tier.n) + CEIL), yF = Y(floorY(tier.n));
    const R = rng(300 + tier.n * 31);
    c.save();
    c.beginPath(); c.roundRect(x0, y0, x1 - x0, yF - y0 + u * 9, u * 4); c.clip();
    const g = c.createLinearGradient(0, y0, 0, yF);
    g.addColorStop(0, "#0c0907"); g.addColorStop(1, "#1d1610");
    c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, yF - y0 + u * 9);
    // the doorways wait in the dark
    const n = tier.rooms.length;
    for (let j = 0; j < n; j++) {
      const x = X(doorX(tier.n, j)), big = (tier.rooms[j].exam ? 1.22 : 1) * doorK(tier.n), dw = u * 15 * big, dh = u * 48 * big;
      c.beginPath(); c.moveTo(x - dw, yF); c.lineTo(x - dw, yF - dh + dw); c.arc(x, yF - dh + dw, dw, Math.PI, 0); c.lineTo(x + dw, yF); c.closePath();
      c.fillStyle = "rgba(0,0,0,0.5)"; c.fill();
      c.strokeStyle = "rgba(255,226,180,0.08)"; c.lineWidth = Math.max(1, u); c.stroke();
    }
    // sand has run in from both ends, and still trickles from the ceiling
    const heap = (side: number, reach: number, hgt: number, col: string) => {
      const xs = side < 0 ? x0 : x1;
      c.fillStyle = col;
      c.beginPath(); c.moveTo(xs, yF + u * 10); c.lineTo(xs, yF - hgt);
      c.bezierCurveTo(xs - side * reach * 0.3, yF - hgt * 0.95, xs - side * reach * 0.55, yF - hgt * 0.12, xs - side * reach, yF);
      c.lineTo(xs - side * reach, yF + u * 10); c.closePath(); c.fill();
    };
    heap(-1, u * 300, u * 74, "#3a2c1b"); heap(-1, u * 200, u * 50, "#4a3923");
    heap(1, u * 360, u * 82, "#3a2c1b"); heap(1, u * 230, u * 54, "#4a3923");
    c.fillStyle = "#2c2115"; c.fillRect(x0, yF, x1 - x0, u * 10);
    for (let k = 0; k < 3; k++) {
      const tx = x0 + (x1 - x0) * (0.2 + 0.3 * k + (R() - 0.5) * 0.1);
      const sg = c.createLinearGradient(0, y0, 0, yF);
      sg.addColorStop(0, "rgba(214,178,120,0.36)"); sg.addColorStop(1, "rgba(214,178,120,0.08)");
      c.fillStyle = sg; c.fillRect(tx - u * 0.8, y0, Math.max(1, u * 1.6), yF - y0);
      for (let i = 0; i < 5; i++) {
        const kk = (now * (0.7 + 0.1 * i) + i * 0.2 + k * 0.37) % 1;
        c.fillStyle = `rgba(236,204,150,${0.5 * (1 - kk)})`;
        c.fillRect(tx + Math.sin(i * 7 + k) * u * 2, y0 + kk * kk * (yF - y0), Math.max(1, u * 1.2), Math.max(1, u * 2.4));
      }
      c.fillStyle = "#4a3923";
      c.beginPath(); c.moveTo(tx - u * 22, yF); c.quadraticCurveTo(tx, yF - u * 16, tx + u * 22, yF); c.closePath(); c.fill();
    }
    if (tier.alien > 0.45) {
      // even sealed, the floors of the ship leak their light through the joints of the stone
      c.globalCompositeOperation = "lighter"; const S = rng(700 + tier.n * 7);
      for (let i = 0; i < 9; i++) {
        const sx = x0 + (x1 - x0) * S(), sy = y0 + u * 20 + (yF - y0 - u * 40) * S(), l = u * (30 + S() * 90), b = 0.5 + 0.5 * Math.sin(now * 0.7 + i * 1.9);
        c.strokeStyle = rgba(TEAL, (0.08 + 0.14 * b) * tier.alien); c.lineWidth = Math.max(1, u * 1.2);
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + l * 0.6, sy); c.lineTo(sx + l * 0.75, sy - u * 8); c.lineTo(sx + l, sy - u * 8); c.stroke();
      }
      c.globalCompositeOperation = "source-over";
    }
    const ag = c.createLinearGradient(0, y0, 0, y0 + u * 22);
    ag.addColorStop(0, "rgba(0,0,0,0.6)"); ag.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = ag; c.fillRect(x0, y0, x1 - x0, u * 22);
    c.restore();
    c.strokeStyle = "rgba(255,226,180,0.1)"; c.lineWidth = Math.max(1, u);
    c.beginPath(); c.roundRect(x0, y0, x1 - x0, yF - y0 + u * 9, u * 4); c.stroke();
    c.textBaseline = "middle"; c.textAlign = "left";
    c.font = `600 ${u * 10.5}px ${FONT_DISPLAY}`; c.fillStyle = "rgba(214,200,172,0.36)";
    // i18n: over a hall whose stair has not opened yet
    const label = upper(t("Floor {n}", { n: floorNo(tier.n) })) + "  ·  " + upper(t("Sealed"));
    spacedLeft(c, label, Math.max(x0 + u * 16, Math.min(this.sightLeft(y0 + u * 17), x1 - u * 24 - c.measureText(label).width - u * 2.2 * label.length)), y0 + u * 17, u * 2.2);
    const below = TIERS[tier.n - 1];
    const need = Math.min(below.need, below.rooms.length);
    const lit = below.rooms.filter((q) => q.id in save.solved).length;
    c.textAlign = "center"; body(c, u, 18, true);
    c.shadowColor = "rgba(0,0,0,0.9)"; c.shadowBlur = u * 8;
    c.fillStyle = "rgba(226,212,184,0.62)";
    // a chamber the stair insists on is named, so "6 of 6" never sits under a sealed stair unexplained
    const must = andList(below.rooms.filter((q) => q.required && !(q.id in save.solved)).map((q) => t(q.name)));
    const v = { need, floor: t(below.name), lit: Math.min(lit, need), rooms: must };
    // i18n: under a sealed hall: {rooms} is a room name (or several joined by "{a} and {b}"), {floor} a floor name, {need} the rooms needed (2 or more), {lit} how many are lit so far
    const text = lit >= need && must ? t("The stair waits for {rooms}", v)
      : must ? t("Light {need} chambers of {floor} to open the stair  ·  {lit} of {need}, and {rooms}", v)  // i18n: under a sealed hall: {need} rooms of the floor below ({floor}) must be lit (solved) to open its stair, {lit} are; {rooms} also must be (a room name, or several joined by "{a} and {b}")
      : t("Light {need} chambers of {floor} to open the stair  ·  {lit} of {need}", v);  // i18n: under a sealed hall: {need} rooms (2 or more) of the floor below, {floor}, must be lit (solved) to open its stair; {lit} are so far
    // (in the middle of the hall, or as near it as keeps the whole line in view)
    const most = Math.min(x1 - x0 - u * 30, app.w - app.safe.l - app.safe.r - u * 48), tw = Math.min(c.measureText(text).width, most) / 2 + u * 24;
    const mid = Math.max(x0 + tw - u * 9, app.safe.l + tw, Math.min(x1 - tw + u * 9, app.w - app.safe.r - tw, (x0 + x1) / 2));
    fillFit(c, text, mid, y0 + u * 34, most);
    c.shadowBlur = 0;
  }

  /** How far left a line on a lintel at this height can stand and be read: the edge of the screen, or past the game's title. */
  private sightLeft(y: number) {
    const au = app.u, k = clamp01((au * 62 + app.safe.t - y) / (au * 12));
    return app.safe.l + au * (24 + 116 * k * k * (3 - 2 * k));
  }

  // ------------------------------------------------------------ an open hall
  private hall(c: C, tier: Tier, X: (x: number) => number, Y: (y: number) => number, u: number, now: number) {
    const half = hallHalf(tier.n);
    const x0 = X(-half), x1 = X(half), y0 = Y(bandTop(tier.n) + CEIL), yF = Y(floorY(tier.n));
    // the floor's own width: wider than the ceiling where the walls lean out (the Apex), and everything is filled that wide
    const bh = floorHalf(tier.n), bx0 = X(-bh), bx1 = X(bh), lean = bh !== half;
    /** The hall's outline, grown by d on every side: square with rounded corners, or leaning out with the pyramid. */
    const outline = (d: number, r: number, extra = 10) => {
      c.beginPath();
      if (!lean) { c.roundRect(x0 - d, y0 - d, x1 - x0 + d * 2, yF - y0 + u * extra + d * 2, r); return; }
      c.moveTo(x0 - d, y0 - d); c.lineTo(x1 + d, y0 - d); c.lineTo(bx1 + d, yF + u * extra + d); c.lineTo(bx0 - d, yF + u * extra + d); c.closePath();
    };
    const pal: Palette = palette(tier.alien);
    const here = tier.n === this.t;
    const lw = (k: number) => Math.max(1, u * k);
    const n = tier.rooms.length;
    const dxs = tier.rooms.map((_, j) => X(doorX(tier.n, j)));
    const gap = n > 1 ? dxs[1] - dxs[0] : u * 88;
    const rowL = dxs[0] - gap / 2, rowR = dxs[n - 1] + gap / 2;
    const frieze = y0 + u * 27;

    // the cut in the stone, a little deeper than the wall
    c.fillStyle = "#0b0806";
    outline(u * 3, u * 5, 9); c.fill();
    c.save();
    outline(0, u * 3); c.clip();
    const wg = c.createLinearGradient(0, y0, 0, yF);
    wg.addColorStop(0, pal.mortar); wg.addColorStop(0.3, pal.wall); wg.addColorStop(1, pal.wallLight);
    c.fillStyle = wg; c.fillRect(bx0, y0, bx1 - bx0, yF - y0 + u * 10);

    // the courses of the wall
    c.strokeStyle = rgba(pal.mortar, 0.55); c.lineWidth = lw(1);
    c.beginPath();
    const ch = (yF - frieze) / 4;
    for (let i = 1; i < 4; i++) { c.moveTo(bx0, frieze + i * ch); c.lineTo(bx1, frieze + i * ch); }
    const bwid = u * 46;
    for (let i = 0; i < 4; i++) {
      for (let x = bx0 + ((i % 2) * bwid) / 2 + (X(0) - bx0) % bwid; x < bx1; x += bwid) { c.moveTo(x, frieze + i * ch); c.lineTo(x, frieze + (i + 1) * ch); }
    }
    c.stroke();

    // the painted wall: tomb paintings at the bottom of the pyramid, stranger floor by floor (src/render/mural.ts)
    const A = tier.alien;
    {
      const st0 = tier.n < TIERS.length - 1 ? stair(tier.n) : null;
      // an inward stair hides the wall from where it meets the ceiling outward
      const st = st0 && inward(tier.n) ? { xBot: st0.xBot - Math.sign(st0.xBot) * (FLOOR - CEIL) } : st0;
      const m = hallMural({
        n: tier.n, alien: A, half, doors: tier.rooms.map((_, j) => doorX(tier.n, j)), exam: tier.rooms.map((q) => !!q.exam),
        gap: gap / u, stair: st ? st.xBot : 0, wall: pal.wall, mortar: pal.mortar, door: doorK(tier.n), wide: lean ? bh : undefined,
      }, this.paintU);
      const mx = Math.round(lean ? bx0 : x0), my = Math.round(frieze);
      c.globalAlpha = here ? 1 : 0.92;
      this.paint(c, m.base, mx, my, u);
      c.globalAlpha = 1;
      if (m.glow) {
        // what shows through the paint breathes, and a slow pulse runs along the wall
        c.globalCompositeOperation = "lighter";
        const k = Math.min(1, (A - 0.3) / 0.6);
        c.globalAlpha = Math.max(0.35, k) * (0.5 + 0.18 * Math.sin(now * 0.9 + tier.n));
        this.paint(c, m.glow, mx, my, u);
        const bw = u * 90, px = x0 + (((now * u * 70) + tier.n * u * 300) % (x1 - x0 + bw * 2)) - bw;
        c.save(); c.beginPath(); c.rect(px, my, bw, yF - my); c.clip();
        c.globalAlpha = Math.max(0.35, k) * 0.55; this.paint(c, m.glow, mx, my, u);
        c.restore();
        c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
      }
      // where the walls lean out, the wedges of wall past the painting have paintings of their own (src/ui/mapart.ts)
      if (lean) wedgeArt(c, { n: tier.n, alien: A, half, wide: bh, stair: st0 && inward(tier.n) ? st0.xBot : 0, wall: pal.wall }, X(0), my, u, this.paintU, now, here ? 1 : 0.92);
    }

    // the lintel band over the painted frieze
    const lg = c.createLinearGradient(0, y0, 0, frieze);
    lg.addColorStop(0, "rgba(10,7,4,0.75)"); lg.addColorStop(1, "rgba(10,7,4,0.35)");
    c.fillStyle = lg; c.fillRect(bx0, y0, bx1 - bx0, frieze - y0);
    c.fillStyle = rgba(GOLD, here ? 0.5 : 0.25); c.fillRect(x0, frieze - lw(1), x1 - x0, lw(1));

    // ---- torches: the light first, the brackets later
    // (on the pilasters at both ends of the row of doors, and one far along the wall the stair does not climb)
    const torches: number[] = [Math.min(rowL, rowR), Math.max(rowL, rowR)];
    {
      const far = flip(tier.n) ? x1 - u * 20 : x0 + u * 20, near = flip(tier.n) ? torches[1] : torches[0];
      if (tier.n > 0 && Math.abs(far - near) > u * 230) torches.push(far);
    }
    const ty = y0 + u * 66;
    // the air of the hall holds some of the torchlight, so the walls between the torches read too
    c.globalCompositeOperation = "soft-light"; c.fillStyle = A >= 0.65 ? "rgba(205,245,245,0.34)" : "rgba(255,232,196,0.34)"; c.fillRect(bx0, y0, bx1 - bx0, yF - y0 + u * 10);
    c.globalCompositeOperation = "lighter";
    torches.forEach((tx, i) => {
      const f = 0.82 + 0.1 * Math.sin(now * 9.1 + i * 2.1) + 0.08 * Math.sin(now * 15.7 + i * 5);
      const r = u * 185 * (0.94 + 0.06 * f);
      const g = c.createRadialGradient(tx, ty, 0, tx, ty, r);
      if (A >= 0.65) { g.addColorStop(0, `rgba(80,230,215,${0.42 * f})`); g.addColorStop(0.3, `rgba(60,200,200,${0.16 * f})`); g.addColorStop(1, "rgba(40,180,190,0)"); }
      else { g.addColorStop(0, `rgba(255,186,96,${0.5 * f})`); g.addColorStop(0.3, `rgba(255,150,60,${0.2 * f})`); g.addColorStop(1, "rgba(255,140,50,0)"); }
      c.fillStyle = g; c.fillRect(tx - r, y0, r * 2, yF - y0);
    });
    c.globalCompositeOperation = "source-over";

    // the way in from outside, on the lowest floor
    if (tier.n === 0) {
      const ew = u * 36, eh = u * 80;
      const eg = c.createLinearGradient(0, yF - eh, 0, yF);
      eg.addColorStop(0, "#0b1230"); eg.addColorStop(0.7, "#27224e"); eg.addColorStop(1, "#6a4660");
      c.fillStyle = eg;
      c.beginPath(); c.moveTo(x0, yF); c.lineTo(x0, yF - eh); c.lineTo(x0 + ew, yF - eh); c.lineTo(x0 + ew, yF); c.closePath(); c.fill();
      c.fillStyle = "rgba(255,255,255,0.8)";
      for (const [sx, sy, a] of [[0.3, 0.2, 1], [0.7, 0.34, 0.6], [0.45, 0.52, 0.8]]) {
        c.globalAlpha = a * (0.6 + 0.4 * Math.sin(now * 2 + sx * 9));
        c.fillRect(x0 + ew * sx, yF - eh + eh * sy, lw(1.2), lw(1.2));
      }
      c.globalAlpha = 1;
      // door posts and the night air that falls across the floor
      c.fillStyle = pal.mortar; c.fillRect(x0 + ew, yF - eh - u * 5, u * 6, eh + u * 5); c.fillRect(x0, yF - eh - u * 5, ew + u * 6, u * 5);
      c.fillStyle = rgba(pal.wallLight, 0.9); c.fillRect(x0 + ew, yF - eh - u * 5, u * 1.5, eh + u * 5);
      const ng = c.createLinearGradient(x0 + ew, 0, x0 + ew + u * 130, 0);
      ng.addColorStop(0, "rgba(120,140,255,0.2)"); ng.addColorStop(1, "rgba(120,140,255,0)");
      c.fillStyle = ng;
      c.beginPath(); c.moveTo(x0 + ew + u * 6, yF - eh); c.lineTo(x0 + ew + u * 130, yF); c.lineTo(x0 + ew + u * 6, yF); c.closePath(); c.fill();
    }

    // ---- pilasters between the doorways
    for (let k = 0; k <= n; k++) {
      const px = rowL + k * gap, pw = u * 6.5;
      if (A > 0.45) { highPillar(c, A, px, frieze, yF, u, now, k); continue; }
      const pg = c.createLinearGradient(px - pw, 0, px + pw, 0);
      pg.addColorStop(0, pal.wallLight); pg.addColorStop(0.35, rgba(pal.floorEdge, 1)); pg.addColorStop(1, pal.mortar);
      c.fillStyle = pg; c.fillRect(px - pw, frieze + u * 5, pw * 2, yF - frieze - u * 5);
      // flutes
      c.fillStyle = "rgba(0,0,0,0.2)"; c.fillRect(px - pw * 0.25, frieze + u * 12, lw(1), yF - frieze - u * 18); c.fillRect(px + pw * 0.4, frieze + u * 12, lw(1), yF - frieze - u * 18);
      // capital and base
      c.fillStyle = rgba(pal.floorEdge, 1);
      c.beginPath(); c.moveTo(px - pw * 1.7, frieze + u * 5); c.lineTo(px + pw * 1.7, frieze + u * 5); c.lineTo(px + pw, frieze + u * 12); c.lineTo(px - pw, frieze + u * 12); c.closePath(); c.fill();
      c.fillRect(px - pw * 1.5, yF - u * 5, pw * 3, u * 5);
      c.fillStyle = rgba(GOLD, 0.4); c.fillRect(px - pw * 1.7, frieze + u * 5, pw * 3.4, lw(1));
      c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(px + pw, frieze + u * 12, u * 4, yF - frieze - u * 17);
    }

    // ---- the doorways
    tier.rooms.forEach((def, j) => {
      const x = dxs[j];
      const big = (def.exam ? 1.22 : 1) * doorK(tier.n);
      const dw = u * 15 * big, dh = u * 48 * big;
      const solved = def.id in save.solved;
      const on = here && j === this.r;
      const pulse = 0.5 + 0.5 * Math.sin(now * 3.2);
      this.doors.push({ t: tier.n, r: j, x, y: yF, w: dw, h: dh });
      const arch = (grow: number) => {
        const a = dw + grow;
        c.beginPath(); c.moveTo(x - a, yF); c.lineTo(x - a, yF - dh + dw); c.arc(x, yF - dh + dw, a, Math.PI, 0); c.lineTo(x + a, yF); c.closePath();
      };
      if (solved) {
        // the light of a lit chamber on the wall around its door
        c.globalCompositeOperation = "lighter";
        const r = u * (58 + 5 * Math.sin(now * 1.7 + j * 1.3)) * big;
        const g = c.createRadialGradient(x, yF - dh * 0.5, 0, x, yF - dh * 0.5, r);
        g.addColorStop(0, "rgba(255,206,110,0.42)"); g.addColorStop(1, "rgba(255,190,90,0)");
        c.fillStyle = g; c.fillRect(x - r, yF - dh * 0.5 - r, r * 2, r * 2);
        c.globalCompositeOperation = "source-over";
      }
      // the stone frame
      arch(u * 4.5);
      const fg = c.createLinearGradient(x - dw, 0, x + dw, 0);
      fg.addColorStop(0, rgba(pal.floorEdge, 1)); fg.addColorStop(1, pal.mortar);
      c.fillStyle = fg; c.fill();
      c.strokeStyle = "rgba(0,0,0,0.4)"; c.lineWidth = lw(1); c.stroke();
      arch(0);
      if (solved) {
        const g = c.createLinearGradient(0, yF - dh, 0, yF);
        g.addColorStop(0, "#fff8dc"); g.addColorStop(0.5, "#f8d484"); g.addColorStop(1, "#dc9a3a");
        c.fillStyle = g;
      } else {
        const g = c.createLinearGradient(0, yF - dh, 0, yF);
        g.addColorStop(0, "#050409"); g.addColorStop(1, "#14101c");
        c.fillStyle = g;
      }
      c.fill();
      if (!solved) {
        // depth: the inner side of the passage, and a first step catching a little light
        c.save(); arch(0); c.clip();
        c.fillStyle = "rgba(255,226,180,0.07)"; c.fillRect(x - dw, yF - dh, u * 3.5, dh);
        c.fillStyle = "rgba(255,226,180,0.09)"; c.fillRect(x - dw, yF - u * 4, dw * 2, u * 4);
        // rooms that wait for another are barred
        if (!roomOpen(def.id, save.solved)) {
          for (const [k, s] of [[2.6, "#1a1008"], [1.3, "#8a6a34"]] as const) { c.strokeStyle = s; c.lineWidth = u * k; c.beginPath(); for (let q = -2; q <= 2; q++) { c.moveTo(x + q * dw * 0.4, yF - dh); c.lineTo(x + q * dw * 0.4, yF); } for (const f of [0.3, 0.66]) { c.moveTo(x - dw, yF - dh * f); c.lineTo(x + dw, yF - dh * f); } c.stroke(); }
        }
        c.restore();
      } else {
        // an ankh in the lit doorway
        c.strokeStyle = "rgba(122,70,12,0.85)"; c.lineWidth = lw(2); c.lineCap = "round";
        const ay = yF - dh * 0.5;
        c.beginPath(); c.ellipse(x, ay - u * 6, u * 3.2, u * 4.5, 0, 0, 6.283);
        c.moveTo(x, ay - u * 1.5); c.lineTo(x, ay + u * 10); c.moveTo(x - u * 5, ay + u * 1.5); c.lineTo(x + u * 5, ay + u * 1.5); c.stroke();
        c.lineCap = "butt";
      }
      arch(0);
      c.strokeStyle = on ? rgba("#fff4cf", 0.85 + 0.15 * pulse) : rgba(GOLD, solved ? 0.9 : 0.38);
      c.lineWidth = lw(on ? 2.2 : 1.2);
      if (on) { c.shadowColor = GOLD; c.shadowBlur = u * (10 + 8 * pulse); }
      c.stroke(); c.shadowBlur = 0;

      if (newRules(def).length) {
        // (dev builds) a room built on the new rules: a small teal gem set in the frame's upper right corner
        const gx = x + dw + u * 4.5, gy = yF - dh + dw * 0.55, gr = u * 4.2, tw = 0.5 + 0.5 * Math.sin(now * 2.2 + j);
        c.shadowColor = TEAL; c.shadowBlur = u * (5 + 4 * tw);
        c.fillStyle = "#0b2a2a"; diamond(c, gx, gy, gr + u * 1.4, 1.25); c.fill(); c.shadowBlur = 0;
        const gg = c.createLinearGradient(gx, gy - gr * 1.3, gx, gy + gr * 1.3);
        gg.addColorStop(0, "#d8fff8"); gg.addColorStop(0.45, TEAL); gg.addColorStop(1, "#1d6f68");
        c.fillStyle = gg; diamond(c, gx, gy, gr, 1.25); c.fill();
        c.fillStyle = "rgba(255,255,255,0.75)"; c.beginPath(); c.arc(gx - gr * 0.25, gy - gr * 0.45, u * 0.9, 0, 6.283); c.fill();
      }

      if (def.exam && !EXAM_CRESTS[tier.n]) {
        // the trial of the floor carries a star
        const sy = yF - dh - u * 13, tw = 0.5 + 0.5 * Math.sin(now * 1.6);
        c.fillStyle = rgba(GOLD, solved ? 1 : 0.55 + 0.2 * tw);
        if (solved) { c.shadowColor = GOLD; c.shadowBlur = u * (6 + 6 * tw); }
        c.beginPath();
        for (let i = 0; i < 8; i++) { const rr = u * (i % 2 ? 2.2 : 6 + (solved ? tw : 0)); const a = (i / 8) * 6.283 - 1.571; c.lineTo(x + Math.cos(a) * rr, sy + Math.sin(a) * rr); }
        c.closePath(); c.fill(); c.shadowBlur = 0;
      }

      if (on) {
        // the chosen door: a ring of light that breathes, and a marker above it
        const k = (now * 0.6) % 1;
        arch(u * (5 + k * 12));
        c.strokeStyle = rgba(GOLD, 0.5 * (1 - k)); c.lineWidth = lw(1.2); c.stroke();
        // (under the arch where a trial has its picture over it: there is no room between the two)
        const under = def.exam && !!EXAM_CRESTS[tier.n], my = yF - dh + u * (under ? 14 : def.exam ? -31 : -17) + Math.sin(now * 3) * u * (under ? 1.8 : 2.5);
        if (under && solved) { c.strokeStyle = "rgba(122,70,12,0.85)"; c.lineWidth = lw(2.4); c.lineJoin = "round"; c.beginPath(); c.moveTo(x - u * 5.5, my - u * 4); c.lineTo(x + u * 5.5, my - u * 4); c.lineTo(x, my + u * 4); c.closePath(); c.stroke(); }
        c.fillStyle = "#fff1c4"; c.shadowColor = GOLD; c.shadowBlur = u * 10;
        c.beginPath(); c.moveTo(x - u * 5.5, my - u * 4); c.lineTo(x + u * 5.5, my - u * 4); c.lineTo(x, my + u * 4); c.closePath(); c.fill();
        c.shadowBlur = 0;
        // motes rising in the doorway
        for (let i = 0; i < 5; i++) {
          const kk = (now * 0.35 + i / 5) % 1;
          c.fillStyle = solved ? `rgba(150,90,20,${0.7 * Math.sin(kk * Math.PI)})` : `rgba(255,226,160,${0.75 * Math.sin(kk * Math.PI)})`;
          c.beginPath(); c.arc(x + Math.sin(i * 2.3 + now * 1.3) * dw * 0.55, yF - u * 4 - kk * (dh - u * 12), lw(1.1), 0, 6.283); c.fill();
        }
      }
    });

    // ---- the floor: a lit top face and a darker edge towards us
    const fg = c.createLinearGradient(0, yF, 0, yF + u * 10);
    fg.addColorStop(0, pal.floorA); fg.addColorStop(0.42, pal.floorB); fg.addColorStop(0.44, pal.floorEdge); fg.addColorStop(1, pal.mortar);
    c.fillStyle = fg; c.fillRect(x0, yF, x1 - x0, u * 10);
    c.fillStyle = "rgba(0,0,0,0.38)"; c.fillRect(x0, yF, x1 - x0, u * 10);
    c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = lw(1);
    c.beginPath();
    for (let x = x0 + ((X(0) - x0) % (u * 37)); x < x1; x += u * 37) { c.moveTo(x, yF + u * 4.4); c.lineTo(x, yF + u * 10); }
    c.stroke();
    c.globalCompositeOperation = "lighter";
    // light on the floor: under each torch, and spilling out of every lit door
    torches.forEach((tx, i) => {
      const f = 0.82 + 0.1 * Math.sin(now * 9.1 + i * 2.1) + 0.08 * Math.sin(now * 15.7 + i * 5);
      const g = c.createLinearGradient(tx - u * 120, 0, tx + u * 120, 0);
      if (A >= 0.65) { g.addColorStop(0, "rgba(60,220,210,0)"); g.addColorStop(0.5, `rgba(80,230,215,${0.26 * f})`); g.addColorStop(1, "rgba(60,220,210,0)"); }
      else { g.addColorStop(0, "rgba(255,170,80,0)"); g.addColorStop(0.5, `rgba(255,180,90,${0.3 * f})`); g.addColorStop(1, "rgba(255,170,80,0)"); }
      c.fillStyle = g; c.fillRect(tx - u * 120, yF, u * 240, u * 4.4);
    });
    tier.rooms.forEach((def, j) => {
      const on = here && j === this.r;
      if (!(def.id in save.solved) && !on) return;
      const x = dxs[j], s = (def.exam ? 1.22 : 1) * doorK(tier.n), lit = def.id in save.solved;
      const a = lit ? 0.62 + 0.1 * Math.sin(now * 1.7 + j * 1.3) : 0.2;
      const g = c.createLinearGradient(x - u * 42 * s, 0, x + u * 42 * s, 0);
      g.addColorStop(0, "rgba(255,206,110,0)"); g.addColorStop(0.5, `rgba(255,214,130,${a})`); g.addColorStop(1, "rgba(255,206,110,0)");
      c.fillStyle = g; c.fillRect(x - u * 42 * s, yF, u * 84 * s, u * 4.4);
      if (lit) { c.fillStyle = `rgba(255,214,130,${a * 0.35})`; c.fillRect(x - u * 15 * s, yF + u * 4.4, u * 30 * s, u * 5.6); }
    });
    c.globalCompositeOperation = "source-over";

    // shade under the ceiling and at both ends
    const ag = c.createLinearGradient(0, y0, 0, y0 + u * 16);
    ag.addColorStop(0, "rgba(0,0,0,0.38)"); ag.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = ag; c.fillRect(x0, y0, x1 - x0, u * 16);
    for (const s of [0, 1]) {
      const sg = c.createLinearGradient(s ? x1 : x0, 0, s ? x1 - u * 70 : x0 + u * 70, 0);
      sg.addColorStop(0, "rgba(0,0,0,0.28)"); sg.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = sg; c.fillRect(s ? x1 - u * 70 : x0, y0, u * 70, yF - y0);
    }

    // ---- torch brackets and their flames
    torches.forEach((tx, i) => {
      c.fillStyle = "#1a120a";
      c.beginPath(); c.moveTo(tx - u * 4.5, ty + u * 3); c.lineTo(tx + u * 4.5, ty + u * 3); c.lineTo(tx + u * 1.6, ty + u * 20); c.lineTo(tx - u * 1.6, ty + u * 20); c.closePath(); c.fill();
      c.fillStyle = rgba(GOLD, 0.55); c.fillRect(tx - u * 5.5, ty + u * 2, u * 11, lw(1.6));
      if (A >= 0.65) lamp(c, tx, ty + u * 2, u * 7, now, i * 3.7 + tier.n);
      else this.flame(c, tx, ty + u * 2, u * 7, now, i * 3.7 + tier.n);
    });
    // dust in the torchlight
    c.globalCompositeOperation = "lighter";
    for (let i = tier.n % 2; i < MOTES.length; i += 2) {
      const m = MOTES[i];
      const mx = (x0 + x1) / 2 + m.x * (x1 - x0) * 0.48 + Math.sin(now * m.f + m.p) * u * 6;
      const my = yF - ((m.y + now * m.v) % 1) * (yF - y0 - u * 10);
      let near = 0;
      for (const tx of torches) near = Math.max(near, 1 - Math.abs(mx - tx) / (u * 185));
      if (near <= 0) continue;
      c.fillStyle = A >= 0.65 ? `rgba(150,255,240,${0.5 * near * (0.5 + 0.5 * Math.sin(now * m.f * 2 + m.p))})` : `rgba(255,214,150,${0.5 * near * (0.5 + 0.5 * Math.sin(now * m.f * 2 + m.p))})`;
      c.fillRect(mx, my, lw(1.2), lw(1.2));
    }
    c.globalCompositeOperation = "source-over";
    hallLife(c, tier.n, A, bx0, bx1, y0, frieze, yF, u, now, dxs, here ? X(this.seek.x) : NaN);
    const life = (HALLS[tier.n] ??= lifeHall(tier.n));
    life.here = here; life.v0 = -X(0) / u; life.v1 = (app.w - X(0)) / u; life.seen = yF > app.u * 70 && yF < app.h - app.u * 124 - app.safe.b; life.clear = life.seen && yF - u * 84 > app.u * 52 + app.safe.t;
    tier.rooms.forEach((def, j) => { const d = life.doors[j]; d.lit = def.id in save.solved; d.barred = !d.lit && !roomOpen(def.id, save.solved); });
    drawLife(c, life, X(0), yF, u, now);
    if (!here) { c.fillStyle = "rgba(6,5,10,0.34)"; c.fillRect(bx0, y0, bx1 - bx0, yF - y0 + u * 10); }
    drawGuest(c, life, X(0), yF, u);
    c.restore();

    // the gold line around the hall you stand in
    c.strokeStyle = rgba(GOLD, here ? 0.5 : 0.16); c.lineWidth = lw(1.2);
    outline(0, u * 3); c.stroke();

    // its name, cut into the lintel
    c.textBaseline = "middle"; c.textAlign = "left";
    c.font = `600 ${u * 10.5}px ${FONT_DISPLAY}`;
    c.fillStyle = rgba(TEAL, here ? 0.9 : 0.4);
    // (on a floor whose stair climbs to the left, the name starts past the stair, which goes up through the lintel)
    let nx = x0 + u * 16;
    if (flip(tier.n) && tier.n < TIERS.length - 1) {
      const st = stairRight(tier.n);
      // where the flight goes up through the lintel: an inward one meets the ceiling nearer the middle
      nx = Math.max(nx, X(st.xTop < st.xBot ? -(st.xBot - (FLOOR - CEIL)) : -(st.xBot + FLOOR - CEIL - 46)) + u * 16);
    }
    // and wherever the view has moved to along the hall, its name stays in sight, as far as the hall reaches (or the
    // stair that goes up through the lintel to the right), and beside the title of the game, not under it
    const floorName = upper(t("Floor {n}", { n: floorNo(tier.n) })), hallName = upper(t(tier.name));
    const sp = wide() ? 0 : u * 2.2, nameW = c.measureText(floorName).width + c.measureText(hallName).width + u * 22 + sp * (floorName.length + hallName.length);
    let end = x1 - u * 24;
    if (!flip(tier.n) && tier.n < TIERS.length - 1) { const st = stairRight(tier.n); end = Math.min(end, X(st.xTop < st.xBot ? st.xBot - (FLOOR - CEIL) : st.xBot + FLOOR - CEIL - 46) - u * 16); }
    nx = Math.max(nx, Math.min(this.sightLeft(y0 + u * 14.5), end - nameW));
    const tw = spacedLeft(c, floorName, nx, y0 + u * 14.5, u * 2.2);
    c.fillStyle = rgba(GOLD, here ? 0.6 : 0.3);
    diamond(c, nx + tw + u * 11, y0 + u * 14, u * 2.4); c.fill();
    c.fillStyle = rgba(GOLD, here ? 0.95 : 0.45);
    spacedLeft(c, hallName, nx + tw + u * 22, y0 + u * 14.5, u * 2.2 * fit(c, hallName, Math.max(end, x1 - u * 38) - nx - tw - u * 22, u * 2.2));

    // numerals under the doors: drawn after the stairs, which would otherwise cover one where a flight comes up
    tier.rooms.forEach((_, j) => this.numerals.push({ x: dxs[j], y: yF + u * 20, n: ROMAN[j] ?? String(j + 1), on: here && j === this.r }));
  }
  /** The doors' numerals, gathered as the halls are drawn and put on last. */
  private numerals: { x: number; y: number; n: string; on: boolean }[] = [];
  private drawNumerals(c: C, u: number) {
    c.save();
    c.textAlign = "center"; c.textBaseline = "alphabetic"; c.font = `600 ${u * 8.5}px ${FONT_DISPLAY}`;
    c.shadowColor = "rgba(0,0,0,0.85)"; c.shadowBlur = u * 3;
    for (const m of this.numerals) {
      // a small dark plate, so a numeral still reads where a lit flight of stairs runs behind it
      const w = c.measureText(m.n).width + u * 8;
      c.shadowBlur = 0; c.fillStyle = "rgba(12,10,8,0.55)"; c.beginPath(); c.roundRect(m.x - w / 2, m.y - u * 9, w, u * 12, u * 3); c.fill();
      c.shadowBlur = u * 3; c.fillStyle = m.on ? rgba(GOLD, 0.95) : "rgba(214,200,172,0.5)"; c.fillText(m.n, m.x, m.y);
    }
    c.restore();
    this.numerals = [];
  }

  private flame(c: C, x: number, y: number, r: number, now: number, seed: number) {
    const f = 1 + 0.14 * Math.sin(now * 17 + seed) + 0.09 * Math.sin(now * 29.3 + seed * 2);
    const sway = Math.sin(now * 6.3 + seed) * r * 0.22;
    c.save(); c.globalCompositeOperation = "lighter";
    const g = c.createRadialGradient(x, y - r * 0.5, 0, x, y - r * 0.5, r * 3.4);
    g.addColorStop(0, "rgba(255,190,90,0.55)"); g.addColorStop(1, "rgba(255,150,50,0)");
    c.fillStyle = g; c.fillRect(x - r * 3.5, y - r * 4, r * 7, r * 7);
    c.restore();
    const tongue = (k: number, hgt: number, col: string) => {
      c.fillStyle = col;
      c.beginPath(); c.moveTo(x - r * 0.55 * k, y);
      c.bezierCurveTo(x - r * 0.75 * k, y - hgt * 0.45, x + sway * 0.4 - r * 0.2 * k, y - hgt * 0.7, x + sway, y - hgt);
      c.bezierCurveTo(x + sway * 0.4 + r * 0.3 * k, y - hgt * 0.65, x + r * 0.75 * k, y - hgt * 0.4, x + r * 0.55 * k, y);
      c.closePath(); c.fill();
    };
    tongue(1, r * 2.1 * f, "#ff8a2a"); tongue(0.7, r * 1.5 * f, "#ffc64a"); tongue(0.38, r * 0.95 * f, "#fff6d0");
  }

  // ------------------------------------------------------------ the stair up from a hall
  private stairs(c: C, tier: Tier, X: (x: number) => number, Y: (y: number) => number, u: number, now: number) {
    const s0 = stairRight(tier.n), inw = s0.xTop < s0.xBot;
    // drawn as if climbing rightward, and mirrored about the middle of the pyramid on odd floors (and for an inward stair)
    const s = inw ? { ...s0, xBot: -s0.xBot, xTop: -s0.xTop } : s0;
    c.save();
    if (flip(tier.n) !== inw) { const mid = X(0); c.translate(mid, 0); c.scale(-1, 1); c.translate(-mid, 0); }
    this.flight(c, tier, s, X, Y, u, now);
    c.restore();
  }
  private flight(c: C, tier: Tier, s: ReturnType<typeof stairRight>, X: (x: number) => number, Y: (y: number) => number, u: number, now: number) {
    const up = this.open(tier.n + 1);
    const A = tier.alien, pal = palette(A), metal = A > 0.5, cold = A >= 0.65;
    const here = tier.n === this.t, above = tier.n + 1 === this.t;
    const lw = (k: number) => Math.max(1, u * k);
    const hallH = FLOOR - CEIL, steps = Math.round(BH / 10), STEP = BH / steps;
    const ceilX = s.xBot + hallH;               // where the flight meets the ceiling
    const yC = Y(s.yBot - hallH), yUp = Y(s.yTop), yB = Y(s.yBot);
    const run = up ? steps : Math.floor(hallH / STEP);
    const R = rng(4100 + tier.n * 17);
    /** The profile of the steps, from the foot, `d` lower than the treads. */
    const profile = (p: Path2D | C, d = 0) => {
      p.moveTo(X(s.xBot), yB + d * u);
      for (let i = 0; i < run; i++) { p.lineTo(X(s.xBot + i * STEP), yB - ((i + 1) * STEP - d) * u); p.lineTo(X(s.xBot + (i + 1) * STEP), yB - ((i + 1) * STEP - d) * u); }
    };

    if (up) {
      // the shaft through the stone, lit from both ends
      const head = 46;
      c.beginPath(); c.moveTo(X(ceilX - head), yC + u); c.lineTo(X(ceilX + 2), yC + u); c.lineTo(X(s.xTop + 2), yUp - u); c.lineTo(X(s.xTop - head), yUp - u); c.closePath();
      const g = c.createLinearGradient(0, yC, 0, yUp);
      g.addColorStop(0, rgba(pal.wallLight, 1)); g.addColorStop(0.5, metal ? "#1c2630" : "#2e2114"); g.addColorStop(1, rgba(palette(TIERS[tier.n + 1].alien).wallLight, 1));
      c.fillStyle = g; c.fill();
      c.strokeStyle = "rgba(0,0,0,0.5)"; c.lineWidth = lw(1.5); c.stroke();
      // the opening in the floor above, with a lintel over it
      c.fillStyle = "#0a0705"; c.fillRect(X(s.xTop - head), yUp - u, u * head, u * 11);
      c.fillStyle = rgba(GOLD, 0.35); c.fillRect(X(s.xTop - head) - u * 2, yUp - u * 12, lw(1.5), u * 12);
      c.fillRect(X(s.xTop - head) - u * 5, yUp - u * 13, u * 8, lw(1.6));
    }
    // ---- the flight itself: solid under the steps while it is still in the hall
    const mass = new Path2D();
    profile(mass);
    if (up) { mass.lineTo(X(s.xTop + 2), yUp + u * 12); mass.lineTo(X(ceilX + 14), yC); mass.lineTo(X(ceilX), yC); }
    mass.lineTo(X(up ? ceilX : s.xBot + run * STEP), yB); mass.closePath();
    c.save(); c.clip(mass);
    // dressed stone, or up in the ship, plate: courses two steps high, every block a little different
    const top = s.yBot - (up ? BH + 16 : hallH + STEP), xEnd = (up ? s.xTop : ceilX) + 20;
    const base = metal ? mixHex("#3c4858", pal.wall, 0.35) : pal.wall;
    const sg = c.createLinearGradient(0, Y(top), 0, yB);
    sg.addColorStop(0, base); sg.addColorStop(1, rgba(metal ? mixHex("#283240", pal.floorEdge, 0.4) : pal.floorEdge, 1));
    c.fillStyle = sg; c.fillRect(X(s.xBot - 6), Y(top), (xEnd - s.xBot + 6) * u, yB - Y(top) + u);
    const ch = STEP * 2;
    for (let y = s.yBot; y > top; y -= ch) {
      for (let x = s.xBot - 6 - R() * 30; x < xEnd;) {
        const bw = metal ? 34 : 24 + R() * 28;
        c.fillStyle = R() < 0.5 ? `rgba(255,226,180,${(0.03 + R() * 0.07).toFixed(3)})` : `rgba(0,0,0,${(0.04 + R() * 0.12).toFixed(3)})`;
        c.fillRect(X(x), Y(y - ch), bw * u, ch * u);
        c.fillStyle = "rgba(0,0,0,0.38)"; c.fillRect(X(x), Y(y - ch), lw(1.1), ch * u);
        c.fillStyle = metal ? "rgba(180,220,230,0.07)" : "rgba(255,232,196,0.07)"; c.fillRect(X(x) + lw(1.1), Y(y - ch), lw(1), ch * u);
        if (metal) for (const k of [0.25, 0.75]) { c.fillStyle = "rgba(10,14,20,0.6)"; c.beginPath(); c.arc(X(x + 4), Y(y - ch * k), lw(0.9), 0, 6.283); c.fill(); }
        x += bw;
      }
      c.fillStyle = "rgba(0,0,0,0.38)"; c.fillRect(X(s.xBot - 6), Y(y) - lw(1.1), (xEnd - s.xBot + 6) * u, lw(1.1));
      c.fillStyle = metal ? "rgba(180,220,230,0.06)" : "rgba(255,232,196,0.08)"; c.fillRect(X(s.xBot - 6), Y(y - ch), (xEnd - s.xBot + 6) * u, lw(1));
    }
    if (metal) {
      // light in the seams of the plates, breathing
      c.globalCompositeOperation = "lighter";
      const b = 0.5 + 0.5 * Math.sin(now * 1.1 + tier.n);
      c.fillStyle = rgba(TEAL, (0.1 + 0.12 * b) * Math.min(1, (A - 0.5) * 2.5));
      for (let y = s.yBot - ch; y > top; y -= ch) c.fillRect(X(s.xBot - 6), Y(y) - lw(0.6), (xEnd - s.xBot + 6) * u, lw(1.2));
      c.globalCompositeOperation = "source-over";
    }
    // the guardian of this stair, carved and painted on its side (src/render/mural.ts)
    {
      const gd = stairGuardian(tier.n, A, pal.wall, hallH, this.paintU);
      const gx = Math.round(X(ceilX - hallH)), gy = Math.round(yB - hallH * u);
      c.globalAlpha = here || above ? 0.95 : 0.82; this.paint(c, gd.base, gx, gy, u); c.globalAlpha = 1;
      if (gd.glow) {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = Math.max(0.35, Math.min(1, (A - 0.3) / 0.6)) * (0.55 + 0.2 * Math.sin(now * 0.9 + tier.n * 1.7));
        this.paint(c, gd.glow, gx, gy, u);
        c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
      }
    }
    // the steps: each its own dressed block, its riser in shade, its nosing worn and catching the light
    {
      const d = STEP * 1.35;
      const band = new Path2D(); profile(band);
      for (let i = run - 1; i >= 0; i--) { band.lineTo(X(s.xBot + (i + 1) * STEP), yB - ((i + 1) * STEP - d) * u); band.lineTo(X(s.xBot + i * STEP), yB - ((i + 1) * STEP - d) * u); }
      band.closePath();
      c.fillStyle = metal ? "rgba(150,190,205,0.14)" : rgba(pal.wallLight, 0.5); c.fill(band);
      c.strokeStyle = "rgba(0,0,0,0.42)"; c.lineWidth = lw(1);
      c.beginPath(); profile(c, d); c.stroke();
      c.beginPath();
      for (let i = 1; i < run; i++) { c.moveTo(X(s.xBot + i * STEP), yB - i * STEP * u); c.lineTo(X(s.xBot + i * STEP), yB - (i * STEP - d) * u); }
      c.stroke();
      for (let i = 0; i < run; i++) {
        const sx = X(s.xBot + i * STEP), sy = yB - (i + 1) * STEP * u;
        c.fillStyle = "rgba(0,0,0,0.22)"; c.fillRect(sx, sy, lw(2.4), STEP * u);
        c.fillStyle = metal ? rgba(TEAL, 0.16) : "rgba(255,232,190,0.2)"; c.fillRect(sx, sy, STEP * u, lw(1.8));
        // wear: the middle of each tread a little hollowed, a chip off a nosing here and there
        c.fillStyle = "rgba(0,0,0,0.16)"; c.fillRect(sx + STEP * u * 0.3, sy + lw(1.8), STEP * u * 0.45, lw(0.9));
        if (R() < 0.3) { c.fillStyle = "rgba(0,0,0,0.4)"; c.fillRect(sx + lw(1), sy, lw(1.6), lw(1.6)); }
      }
    }
    if (!here) { c.fillStyle = "rgba(6,5,10,0.28)"; c.fill(mass); }
    c.restore();
    c.strokeStyle = "rgba(0,0,0,0.5)"; c.lineWidth = lw(1); c.stroke(mass);
    // treads
    c.beginPath(); profile(c);
    c.strokeStyle = up ? rgba(GOLD, here || above ? 0.9 : 0.4) : "rgba(255,226,180,0.16)";
    c.lineWidth = lw(1.5); c.lineJoin = "miter";
    if (up && (here || above)) { c.shadowColor = GOLD; c.shadowBlur = u * 7; }
    c.stroke(); c.shadowBlur = 0;

    // ---- a brazier at the foot of the stair, its light up the first steps
    {
      const bx = s.xBot - 15, f = 0.85 + 0.1 * Math.sin(now * 8.3 + tier.n) + 0.05 * Math.sin(now * 14.1);
      c.save(); c.globalCompositeOperation = "lighter";
      const r = u * 120 * (0.95 + 0.05 * f), gx = X(bx + 18), gy = yB - u * 40;
      const lg = c.createRadialGradient(gx, gy, 0, gx, gy, r);
      if (cold) { lg.addColorStop(0, `rgba(80,230,215,${0.26 * f})`); lg.addColorStop(1, "rgba(40,180,190,0)"); }
      else { lg.addColorStop(0, `rgba(255,180,90,${0.3 * f})`); lg.addColorStop(1, "rgba(255,140,50,0)"); }
      c.fillStyle = lg; c.fillRect(gx - r, gy - r, r * 2, r * 2);
      c.restore();
      const bt = yB - u * 26;
      c.strokeStyle = metal ? "#5a6a7a" : "#2a1c10"; c.lineWidth = lw(1.8); c.lineCap = "round";
      c.beginPath(); c.moveTo(X(bx - 6), yB); c.lineTo(X(bx), bt + u * 4); c.lineTo(X(bx + 6), yB); c.moveTo(X(bx), yB); c.lineTo(X(bx), bt + u * 4); c.stroke();
      c.lineCap = "butt";
      c.fillStyle = metal ? "#7d8ca4" : "#6a4a24";
      c.beginPath(); c.moveTo(X(bx - 8), bt); c.lineTo(X(bx + 8), bt); c.lineTo(X(bx + 5), bt + u * 5); c.lineTo(X(bx - 5), bt + u * 5); c.closePath(); c.fill();
      c.fillStyle = rgba(GOLD, 0.6); c.fillRect(X(bx - 8), bt, u * 16, lw(1.2));
      if (cold) lamp(c, X(bx), bt, u * 7, now, tier.n * 2.3);
      else this.flame(c, X(bx), bt, u * 7, now, tier.n * 2.3);
    }

    if (up) {
      // a glimmer that climbs the steps, to say: this way
      if (here) {
        const k = (now * 0.45) % 1;
        const i = Math.floor(k * steps);
        c.fillStyle = rgba("#fff4cf", 0.9 * Math.sin(k * Math.PI));
        c.shadowColor = GOLD; c.shadowBlur = u * 10;
        c.fillRect(X(s.xBot + i * STEP), yB - (i + 1) * STEP * u - lw(1), u * STEP, lw(2));
        c.shadowBlur = 0;
      }
    } else {
      // not open yet: sand has poured down the flight
      c.beginPath(); c.moveTo(X(ceilX - 40), yC);
      c.quadraticCurveTo(X(ceilX - 44), yC + u * 30, X(s.xBot + 30), yB - u * 30);
      c.lineTo(X(s.xBot + 40), yB - u * 40); c.lineTo(X(ceilX), yC); c.closePath();
      const dg = c.createLinearGradient(0, yC, 0, yB - u * 30);
      dg.addColorStop(0, "#4a3923"); dg.addColorStop(1, "#7a6040");
      c.fillStyle = dg; c.fill();
      for (let i = 0; i < 4; i++) {
        const kk = (now * 0.8 + i * 0.25) % 1;
        c.fillStyle = `rgba(236,204,150,${0.5 * (1 - kk)})`;
        c.fillRect(X(s.xBot + 30 - kk * 26 + i * 2), yB - u * (30 - kk * 26 + i * 2) - lw(2), lw(1.3), lw(1.3));
      }
    }
  }

  // ------------------------------------------------------------ panels, hints, the banner
  private hud(c: C, w: number, h: number, u: number, now: number) {
    const tier = TIERS[this.t];
    const def = tier.rooms[this.r];
    const lit = tier.rooms.filter((q) => q.id in save.solved).length;
    const need = Math.min(tier.need, tier.rooms.length);
    c.textBaseline = "middle";

    // ---- the foot of the screen: one dark band with a gold line along its top
    const sy = h - u * 112 - app.safe.b, narrow = w < u * 900;
    {
      const g = c.createLinearGradient(0, sy - u * 46, 0, h);
      g.addColorStop(0, "rgba(5,6,12,0)"); g.addColorStop(0.3, "rgba(5,6,12,0.86)"); g.addColorStop(1, "rgba(4,5,10,0.97)");
      c.fillStyle = g; c.fillRect(0, sy - u * 46, w, h - sy + u * 46);
      ornament(c, w / 2, sy, w / 2 - u * 170, u, 0.8);
    }

    // what is chosen (left)
    const tx = u * 36 + app.safe.l;
    const k = ease((now - this.selAt) / 0.28);
    c.textAlign = "left";
    c.font = `600 ${u * 10.5}px ${FONT_DISPLAY}`; c.fillStyle = rgba("#7fd9cc", 0.92);
    // i18n: over the chosen room's name: {n} is a Roman numeral
    const where = upper(t("Floor {n}", { n: floorNo(tier.n) })) + "  ·  " + upper(t(tier.name)) + "  ·  " + upper(t("Chamber {n}", { n: ROMAN[this.r] ?? this.r + 1 }));
    spacedLeft(c, where, tx, sy + u * 26, u * 2.2 * fit(c, where, (narrow ? w - u * 30 : w - u * 230) - tx, u * 2.2));
    c.globalAlpha = k;
    const slide = (1 - k) * u * 8;
    c.font = `600 ${u * 27}px ${FONT_DISPLAY}`;
    c.fillStyle = goldFill(c, sy + u * 56, u * 27);
    const title = upper(t(def.name)), tk2 = fit(c, title, (narrow ? w - u * 60 : w * 0.55) - tx, u * 2.5);
    const nw = spacedLeft(c, title, tx + slide, sy + u * 56, u * 2.5 * tk2);
    const best = save.solved[def.id];
    body(c, u, 19, true); c.fillStyle = "rgba(232,218,190,0.8)";
    // i18n: after the chosen room's name on the map: solved in {n} moves, still locked, the floor's final test, or not yet solved (to light a room is to solve it)
    let state = best !== undefined ? t("lit in {n} moves", { n: best }) : !roomOpen(def.id, save.solved) ? t("barred, for now") : def.exam ? t("the trial of this floor, unlit") : t("unlit");
    // i18n: on the map, after the chosen door has been clicked once with the mouse, for the first few rooms only
    const again = app.input === "touch" ? t("tap the door again to go in") : t("click the door again to go in");
    if (this.pointed && app.input !== "pad" && best === undefined && Object.keys(save.solved).length < 6 && roomOpen(def.id, save.solved)) state = again;
    fillFit(c, state, tx + slide + nw + u * 20, sy + u * 58, Math.max(u * 80, (narrow ? w - u * 30 : w - u * 230) - (tx + slide + nw + u * 20)));
    const fresh = newRules(def);
    if (fresh.length) {
      // (dev builds) what is new in the chosen room, after its state, with the gem its door wears
      const gx = tx + slide + nw + u * 20 + Math.min(c.measureText(state).width, w) + u * 22, line = "NEW RULES  ·  " + fresh.map((r) => r.replace(/([a-z])([A-Z])/g, "$1 $2")).join(", ").toUpperCase();
      c.fillStyle = TEAL; diamond(c, gx, sy + u * 56, u * 3.6, 1.25); c.fill();
      c.font = `600 ${u * 10}px ${FONT_DISPLAY}`; c.fillStyle = rgba(TEAL, 0.95);
      spacedLeft(c, line, gx + u * 10, sy + u * 57, u * 1.6 * fit(c, line, Math.max(u * 60, (narrow ? w - u * 30 : w - u * 230) - gx - u * 10), u * 1.6));
    }
    c.globalAlpha = 1;
    // one lozenge for each chamber of the floor
    const y2 = sy + u * 88;
    tier.rooms.forEach((q, j) => {
      const dx = tx + u * 5 + j * u * 15, on = j === this.r;
      diamond(c, dx, y2, u * (on ? 4.6 : 3.8), 1.3);
      if (q.id in save.solved) { c.fillStyle = rgba(GOLD, 0.95); c.fill(); }
      else { c.strokeStyle = rgba(GOLD, 0.45); c.lineWidth = Math.max(1, u); c.stroke(); }
      if (on) { c.fillStyle = rgba("#fff4cf", 0.9); c.fillRect(dx - u * 3.5, y2 + u * 9, u * 7, Math.max(1, u * 1.2)); }
      if (j === need - 1 && need < tier.rooms.length) {
        // the mark after the last chamber needed for the stair
        c.fillStyle = rgba(TEAL, 0.7); c.fillRect(dx + u * 7, y2 - u * 7, Math.max(1, u), u * 14);
      }
    });
    c.font = `500 ${u * 10}px ${FONT_DISPLAY}`; c.fillStyle = "rgba(206,194,166,0.7)";
    const stairOpen = tier.n < TIERS.length - 1 && this.open(tier.n + 1);
    const must = lit >= need ? tier.rooms.find((q) => q.required && !(q.id in save.solved))?.name : undefined;
    // i18n: the floor's progress at the foot of the map, set in capitals: rooms lit (solved), then the state of the stair up; {room} is a room name, {n} how many more rooms are needed
    const note = upper(t("{lit} of {total} lit", { lit, total: tier.rooms.length }) + "   ·   " + (stairOpen ? t("The stair is open") : must ? t("{room} opens the stair", { room: t(must) }) : lit >= need ? t("The stair goes on into sand") : t("{n} more open the stair", { n: need - lit })));
    const nx = tx + tier.rooms.length * u * 15 + u * 14;
    // the keys sit on the same band on the right: each keeps to its own side
    spacedLeft(c, note, nx, y2 + u * 0.5, u * 1.6 * fit(c, note, (narrow ? w - u * 30 : w * 0.46 - u * 10) - nx, u * 1.6));

    if (narrow) {
      body(c, u, 19, true); c.fillStyle = "rgba(232,218,190,0.6)"; c.textAlign = "right";
      // i18n: on touch screens: a door is chosen by the first tap
      c.fillText(app.input === "touch" ? t("tap the door again to go in") : "", w - u * 30, sy + u * 26);
      this.herald(c, w, h, u, now);
      return;
    }
    // where you are in the pyramid (right)
    const pcx = w - u * 98;
    {
      const top = sy - u * 26, bot = sy + u * 82, hw = u * 62;
      const capB = top + (bot - top) * 0.16;
      const n = TIERS.length, sh = (bot - capB) / n;
      const wAt = (y: number) => ((y - top) / (bot - top)) * hw;
      const breath = 0.5 + 0.5 * Math.sin(now * 0.9);
      const hg = c.createRadialGradient(pcx, top + u * 5, 0, pcx, top + u * 5, u * 30);
      hg.addColorStop(0, rgba(TEAL, 0.42 + 0.14 * breath)); hg.addColorStop(1, rgba(TEAL, 0));
      c.fillStyle = hg; c.fillRect(pcx - u * 30, top - u * 25, u * 60, u * 60);
      c.fillStyle = rgba(GOLD, 0.95);
      c.beginPath(); c.moveTo(pcx, top); c.lineTo(pcx + wAt(capB - u), capB - u); c.lineTo(pcx - wAt(capB - u), capB - u); c.closePath(); c.fill();
      for (const tr of TIERS) {
        const ya = capB + (n - 1 - tr.n) * sh + u * 0.7, yb = ya + sh - u * 1.4;
        const open = this.open(tr.n), cur = tr.n === this.t;
        this.slices.push({ t: tr.n, x0: pcx - hw - u * 4, x1: pcx + hw + u * 4, y0: ya - u * 0.7, y1: yb + u * 0.7 });
        const slice = () => { c.beginPath(); c.moveTo(pcx - wAt(ya), ya); c.lineTo(pcx + wAt(ya), ya); c.lineTo(pcx + wAt(yb), yb); c.lineTo(pcx - wAt(yb), yb); c.closePath(); };
        slice();
        c.fillStyle = open ? rgba(GOLD, cur ? 0.28 : 0.16) : tr.rooms.length ? "rgba(214,200,172,0.16)" : "rgba(214,200,172,0.08)";
        c.fill();
        if (open && tr.rooms.length) {
          // filled from the left as its chambers are lit
          const frac = tr.rooms.filter((q) => q.id in save.solved).length / tr.rooms.length;
          c.save(); slice(); c.clip();
          c.fillStyle = rgba(GOLD, cur ? 0.95 : 0.6);
          c.fillRect(pcx - wAt(yb), ya, wAt(yb) * 2 * frac, yb - ya);
          c.restore();
        }
        if (cur) {
          slice(); c.strokeStyle = rgba("#fff4cf", 0.95); c.lineWidth = Math.max(1, u * 1.1);
          c.shadowColor = GOLD; c.shadowBlur = u * 8; c.stroke(); c.shadowBlur = 0;
          // a pointer at its side
          const my = (ya + yb) / 2, mx = pcx - wAt(yb) - u * (9 + 1.5 * Math.sin(now * 3));
          c.fillStyle = "#fff1c4";
          c.beginPath(); c.moveTo(mx + u * 5, my); c.lineTo(mx, my - u * 3.6); c.lineTo(mx, my + u * 3.6); c.closePath(); c.fill();
        }
      }
      // up and down a floor, for the pointer: beside the point of the little pyramid
      for (const d of [1, -1] as const) {
        const ax = pcx + u * 52, ay = top + u * (d > 0 ? 1 : 28), r = u * 12, can = d > 0 ? tier.n < n - 1 && this.open(tier.n + 1) : tier.n > 0;
        c.beginPath(); c.arc(ax, ay, r, 0, 6.283); c.fillStyle = "rgba(20,18,24,0.7)"; c.fill();
        c.strokeStyle = rgba(GOLD, can ? 0.6 : 0.18); c.lineWidth = Math.max(1, u); c.stroke();
        c.strokeStyle = rgba(GOLD, can ? 0.95 : 0.25); c.lineWidth = Math.max(1.2, u * 1.6); c.lineCap = "round"; c.lineJoin = "round";
        c.beginPath(); c.moveTo(ax - u * 4, ay + d * u * 2); c.lineTo(ax, ay - d * u * 2.4); c.lineTo(ax + u * 4, ay + d * u * 2); c.stroke();
        this.arrows.push({ d, x: ax, y: ay, r: r * 1.15 });
      }
      c.textAlign = "center";
      c.font = `600 ${u * 9}px ${FONT_DISPLAY}`; c.fillStyle = rgba(GOLD, 0.8);
      // i18n: under the small pyramid on the map
      const of = upper(t("Floor {n} of {total}", { n: floorNo(tier.n), total: TIERS.length }));
      spaced(c, of, pcx, sy + u * 98, u * 1.8 * fit(c, of, u * 180, u * 1.8));
    }
    // what this floor is, and the keys
    const rx = w - u * 196;
    c.textAlign = "right"; body(c, u, 18, true); c.fillStyle = "rgba(226,212,184,0.6)";
    fillFit(c, t(tier.blurb), rx, sy + u * 34, Math.max(u * 200, rx - w * 0.45));
    // i18n: key hints on the map: a key cap, then what it does. STICK and TAP A DOOR are written on key caps (a controller stick; a touch screen); "Title" is the title screen; "Zoom out": the map draws back to show the whole pyramid, and "Zoom in" brings it near again
    const wide = this.wide ? t("Zoom in") : t("Zoom out");
    const hints = ((app.input === "pad" ? [[t("STICK"), t("Choose"), ""], [first("pad", "confirm"), t("Go in"), "Enter"], [first("pad", "notebook"), t("Notebook"), "KeyN"], [first("pad", "page"), wide, "PageDown"], [first("pad", "back"), t("Settings"), "Escape"]] : app.input === "touch" ? [[t("TAP A DOOR"), t("Go in"), ""]] : [[arrows(), t("Choose"), ""], [first("keys", "confirm"), t("Go in"), "Enter"], [first("keys", "notebook"), t("Notebook"), "KeyN"], [first("keys", "page"), wide, "PageDown"], [first("keys", "back"), t("Settings"), "Escape"]]) as [string, string, string][]).filter(([k]) => k);
    const from = keyHints(c, u, rx, sy + u * 80, hints.map(([k, what]) => [k, what]), 1, rx - w * 0.47);
    this.hintBoxes = hints.map(([, , code], i) => ({ x: from[i] - u * 6, y: sy + u * 64, w: (from[i + 1] ?? rx + u * 22) - from[i] - u * 8, h: u * 32, code })).filter((b) => b.code);
    this.herald(c, w, h, u, now);
    this.book?.draw(c, w, h, now);
    if (this.menu) {
      c.fillStyle = "rgba(5,6,12,0.82)"; c.fillRect(0, 0, w, h);
      const at = menuSpot(this.menu, h, u);
      this.menu.draw(c, w / 2, at.top, u, now, 1 / 60, at.step);
    }
  }

  private herald(c: C, w: number, _h: number, u: number, now: number) {
    const st = app.safe.t, sl = app.safe.l;

    // ---- the name of the game, top left, on a shade of its own
    {
      const g = c.createLinearGradient(0, 0, 0, u * 84);
      g.addColorStop(0, "rgba(4,5,10,0.92)"); g.addColorStop(0.5, "rgba(4,5,10,0.6)"); g.addColorStop(1, "rgba(4,5,10,0)");
      c.fillStyle = g; c.fillRect(0, 0, w, u * 84);
    }
    c.textAlign = "left"; c.font = `600 ${u * 16}px ${FONT_DISPLAY}`;
    c.fillStyle = rgba(GOLD, 0.8);
    c.shadowColor = "rgba(0,0,0,0.8)"; c.shadowBlur = u * 6;
    diamond(c, sl + u * 34, st + u * 33, u * 4); c.fill();
    spacedLeft(c, "VYSE", sl + u * 50, st + u * 34, u * 9);
    c.shadowBlur = 0;

    if (this.banner && now > this.bannerAt) {
      const t = now - this.bannerAt;
      const a = ease(t / 0.6) * clamp01((6 - t) / 1);
      if (a > 0) {
        const by = u * 120, bh = u * 74;
        c.globalAlpha = a;
        const g = c.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, "rgba(6,6,12,0)"); g.addColorStop(0.25, "rgba(6,6,12,0.82)"); g.addColorStop(0.75, "rgba(6,6,12,0.82)"); g.addColorStop(1, "rgba(6,6,12,0)");
        c.fillStyle = g; c.fillRect(0, by - bh / 2, w, bh);
        const open = easeOut(t / 1.2);
        ornament(c, w / 2, by - bh / 2, u * 420 * open, u, a);
        ornament(c, w / 2, by + bh / 2, u * 420 * open, u, a);
        c.textAlign = "center";
        c.font = `600 ${Math.min(u * 22, w / 30)}px ${FONT_DISPLAY}`;
        c.fillStyle = goldFill(c, by, u * 22, 1); c.shadowColor = GOLD; c.shadowBlur = u * 20;
        const said = upper(this.banner), bsp = u * (4 + (1 - open) * 4);
        spaced(c, said, w / 2, by + u, bsp * fit(c, said, w - u * 60, bsp));
        c.shadowBlur = 0; c.globalAlpha = 1;
      }
    }
  }
}

// ------------------------------------------------------------ the high floors on the map
// Above the Barque each hall is its own place (design document, section 9): the Sanctum's quartz pillars; the
// Sleepers' standing coffins and cold lamps; the Engine's ribbed lungs; the bridge's lit consoles. (The walls behind
// them are painted in src/render/mural.ts.) Floors 1-5 never come here.

/** What stands between the doors, floor by floor. */
function highPillar(c: C, A: number, px: number, top: number, yF: number, u: number, now: number, k: number) {
  const y0 = top + u * 5, h = yF - y0, pw = u * 7;
  c.save(); c.lineJoin = "round";
  if (A < 0.62) {
    // the Sanctum: a column of quartz, six-sided, its point in the lintel
    const g = c.createLinearGradient(px - pw, 0, px + pw, 0); g.addColorStop(0, "#f4f0fc"); g.addColorStop(0.45, "#cfc8e2"); g.addColorStop(0.5, "#9d94b8"); g.addColorStop(1, "#6c6488");
    c.fillStyle = g; c.beginPath(); c.moveTo(px - pw, yF); c.lineTo(px - pw, y0 + u * 8); c.lineTo(px, y0); c.lineTo(px + pw, y0 + u * 8); c.lineTo(px + pw, yF); c.closePath(); c.fill();
    c.strokeStyle = "rgba(30,24,44,0.7)"; c.lineWidth = Math.max(1, u); c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.7)"; c.beginPath(); c.moveTo(px - pw * 0.1, yF); c.lineTo(px - pw * 0.1, y0 + u * 7); c.lineTo(px, y0); c.stroke();
    const tw = Math.pow(Math.max(0, Math.sin(now * 0.8 + k * 1.7)), 10);
    c.globalCompositeOperation = "lighter"; const lg = c.createLinearGradient(0, yF, 0, y0); lg.addColorStop(0, rgba(TEAL, 0.3)); lg.addColorStop(1, rgba(TEAL, 0)); c.fillStyle = lg; c.fillRect(px - pw, y0, pw * 2, h);
    c.strokeStyle = `rgba(255,255,255,${0.3 + 0.7 * tw})`; c.lineWidth = Math.max(1, u * 0.9); const gy = y0 + h * 0.3; c.beginPath(); c.moveTo(px - u * 5, gy); c.lineTo(px + u * 5, gy); c.moveTo(px, gy - u * 5); c.lineTo(px, gy + u * 5); c.stroke();
  } else if (A < 0.78) {
    // the Sleepers: a coffin stood on end, cold, its face to the hall
    const cw = u * 9;
    c.fillStyle = "#0a0f16"; c.fillRect(px - cw - u * 2, y0, (cw + u * 2) * 2, h);
    const body = () => { c.beginPath(); c.moveTo(px - cw * 0.55, yF); c.lineTo(px - cw * 0.75, y0 + h * 0.45); c.quadraticCurveTo(px - cw * 1.05, y0 + h * 0.22, px - cw * 0.8, y0 + h * 0.1); c.quadraticCurveTo(px, y0 - u * 2, px + cw * 0.8, y0 + h * 0.1); c.quadraticCurveTo(px + cw * 1.05, y0 + h * 0.22, px + cw * 0.75, y0 + h * 0.45); c.lineTo(px + cw * 0.55, yF); c.closePath(); };
    const g = c.createLinearGradient(px - cw, 0, px + cw, 0); g.addColorStop(0, "#d2cdb4"); g.addColorStop(0.6, "#8f9690"); g.addColorStop(1, "#4c5660"); c.fillStyle = g; body(); c.fill();
    c.save(); body(); c.clip(); c.fillStyle = "rgba(42,79,130,0.8)"; for (let i = 0; i < 4; i++) c.fillRect(px - cw, y0 + h * 0.08 + i * u * 2.6, cw * 2, u * 1.3);
    c.fillStyle = "rgba(214,176,92,0.85)"; c.fillRect(px - cw, y0 + h * 0.32, cw * 2, u * 2); for (let i = 0; i < 3; i++) c.fillRect(px - cw, y0 + h * (0.55 + i * 0.13), cw * 2, u * 1);
    c.restore(); c.strokeStyle = "rgba(10,16,24,0.9)"; c.lineWidth = Math.max(1, u); body(); c.stroke();
    const b = 0.5 + 0.5 * Math.sin(now * 0.6 + k * 2.1); c.fillStyle = `rgba(150,255,240,${0.3 + 0.5 * b * b})`; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(px + s * u * 2.2, y0 + h * 0.2, u * 1.2, u * 0.5, 0, 0, 6.283); c.fill(); }
  } else if (A < 0.9) {
    // the Engine: a lung behind a torn skin of plaster, filling and emptying
    const b = 0.5 + 0.5 * Math.sin(now * 1.2 - k * 0.3), n = 7, gap = 0.2 + 0.5 * b;
    c.fillStyle = `rgba(60,210,200,${0.25 + 0.4 * b})`; c.fillRect(px - pw, y0, pw * 2, h);
    for (let i = 0; i < n; i++) { const yy = y0 + (h * (i + 0.5)) / n, fh = (h / n) * (1 - gap * 0.6); const g = c.createLinearGradient(0, yy - fh / 2, 0, yy + fh / 2); g.addColorStop(0, "#7a746c"); g.addColorStop(0.5, "#3c3833"); g.addColorStop(1, "#161412"); c.fillStyle = g; c.fillRect(px - pw * (1.1 - 0.15 * b), yy - fh / 2, pw * 2 * (1.1 - 0.15 * b), fh); }
  } else {
    // the bridge: a console standing between the doors, its screen alive
    const g = c.createLinearGradient(px - pw, 0, px + pw, 0); g.addColorStop(0, "#7d8ca4"); g.addColorStop(0.5, "#39465a"); g.addColorStop(1, "#151b26");
    c.fillStyle = g; c.fillRect(px - pw, y0, pw * 2, h); c.strokeStyle = rgba(TEAL, 0.5); c.lineWidth = Math.max(1, u); c.strokeRect(px - pw, y0, pw * 2, h);
    c.fillStyle = "#04060a"; c.fillRect(px - pw * 0.7, y0 + h * 0.2, pw * 1.4, h * 0.35);
    for (let i = 0; i < 4; i++) { const hh = h * 0.3 * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(now * 2.1 + i * 1.3 + k))); c.fillStyle = i === Math.floor(now * 1.5 + k) % 4 ? "rgba(255,176,70,0.85)" : rgba(TEAL, 0.8); c.fillRect(px - pw * 0.6 + i * pw * 0.32, y0 + h * 0.53 - hh, pw * 0.22, hh); }
  }
  c.restore();
}

/** A lamp of the builders' light where the torches were. */
function lamp(c: C, x: number, y: number, r: number, now: number, seed: number) {
  const f = 1 + 0.08 * Math.sin(now * 2.3 + seed);
  c.save(); c.globalCompositeOperation = "lighter";
  const g = c.createRadialGradient(x, y - r * 0.6, 0, x, y - r * 0.6, r * 3.4 * f); g.addColorStop(0, "rgba(110,250,235,0.6)"); g.addColorStop(1, "rgba(60,200,200,0)");
  c.fillStyle = g; c.fillRect(x - r * 3.5, y - r * 4.2, r * 7, r * 7); c.restore();
  c.fillStyle = "#dffef8"; c.beginPath(); c.arc(x, y - r * 0.6, r * 0.45 * f, 0, 6.283); c.fill();
  c.strokeStyle = "rgba(120,240,230,0.8)"; c.lineWidth = Math.max(1, r * 0.12); c.beginPath(); c.ellipse(x, y - r * 0.6, r * 0.9, r * 0.3, now * 0.8 + seed, 0, 6.283); c.stroke();
}
