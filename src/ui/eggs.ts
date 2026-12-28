// When the small things for whoever lingers happen (what they look like is in src/render/eggs.ts). They only watch: none
// of them touches a room's State, its moves or a save, and none takes or delays a key. Anything pressed ends one at once.
import { audio } from "../audio/audio";
import type { Ent, Event, State } from "../core/sim";
import { has } from "../core/sim";
import { Q } from "../core/words";
import { isDevBuild } from "../devmode";
import type { Cam, V3 } from "../render/examine/view3d";
import { plane } from "../render/examine/view3d";
import { ACT_CUES, ACT_LEN, HAT_LEN, ROCKET_UP, SUN_LEN, gangMarks, hatStars, moonOver, rocket, rocketAt, sunBetween, sunDay, sunGlow, yearDay } from "../render/eggs";
import { vyse } from "../render/pieces";
import type { Look } from "../render/sprites";
import type { RoomView } from "../render/room";
import { save } from "../save";

type C = CanvasRenderingContext2D;

/** Every one of them, by the name ?egg= knows it by (dev builds), with a plain label for a developer's menu. */
export const EGGS: { name: string; label: string }[] = [
  { name: "moon", label: "Title: tonight's moon" },
  { name: "hatstars", label: "Title: the top hat constellation" },
  { name: "sunset", label: "Title: solstice sunset" },
  { name: "newyear", label: "Title: New Year rockets" },
  { name: "pebble", label: "Room: a pebble on the hat" },
  { name: "twirl", label: "Room: the hat toss" },
  { name: "rewatch", label: "Room: the watch runs backwards" },
  { name: "tea", label: "Room: tea" },
  { name: "gang", label: "Examine: the builders' red paint" },
  { name: "mirror", label: "Examine: his reflection" },
  { name: "teastain", label: "Notebook: the tea ring" },
];
/** The egg asked for in the address (?egg=tea), or by a developer's menu through askEgg(). */
let asked: string | null | undefined;
export function egg(): string | null {
  if (asked === undefined) asked = isDevBuild() && typeof location !== "undefined" ? new URLSearchParams(location.search).get("egg") : null;
  return asked;
}
export function askEgg(name: string | null) { asked = name; }
/** The day it is; ?date=2027-06-21 makes it another (dev builds). */
let day: Date | undefined;
const today = () => {
  const q = isDevBuild() && typeof location !== "undefined" ? new URLSearchParams(location.search).get("date") : null;
  return (day ??= q ? new Date(q + "T20:00") : new Date());
};

/** Has he had his tea since the game was opened? Then the cup has stood on the notebook. */
let hadTea = false;
export const teaStain = () => hadTea || egg() === "teastain";

// ------------------------------------------------------------------------------------------------ the title

/** How long the title must be left alone before the stars join up. */
const ALONE = 150;
export class TitleEggs {
  private stirred = -1; private hatAt = -1; private hatDone = false; private left = false; private popped = -1; private gone = -1;
  /** A key, a click, the pointer moving. */
  stir(now: number) { this.stirred = now; if (this.hatAt >= 0 && this.gone < 0) this.gone = now; }
  /** In the sky, behind everything on the ground. `sun`: where the far pyramids leave a gap on the horizon. */
  sky(c: C, w: number, h: number, u: number, now: number, t: number, sun: { x: number; y: number; r: number }) {
    if (this.stirred < 0) this.stirred = now;
    const e = egg();
    this.left = !moonOver(c, w, h, u, Math.min(1, t / 1.5), today());   // the hat takes the side the moon is not on
    if ((sunDay(today()) || e === "sunset") && t < SUN_LEN && sun.x > sun.r * 3) sunBetween(c, sun.x, sun.y, sun.r, t);
    if (this.hatAt < 0 && !this.hatDone && w > h * 1.3 && now - this.stirred > (e === "hatstars" ? 2 : ALONE)) { this.hatAt = now; this.gone = -1; this.hatDone = true; }
    if (this.hatAt >= 0) {
      const k = this.gone < 0 ? 1 : 1 - (now - this.gone) / 0.3;
      if (k <= 0 || now - this.hatAt > HAT_LEN) this.hatAt = -1;
      else { c.save(); c.globalAlpha = k; hatStars(c, w * (this.left ? 0.165 : 0.835), h * 0.29, h * 0.2, u, now - this.hatAt, now); c.restore(); }
    }
  }
  /** Over the land: the last light on the sand, and what the camp is up to on the last night of the year. */
  land(c: C, now: number, t: number, born: number, sun: { x: number; y: number; r: number }, camp: { x: number; y: number; s: number }) {
    const e = egg();
    if ((sunDay(today()) || e === "sunset") && t < SUN_LEN && sun.x > sun.r * 3) sunGlow(c, sun.x, sun.y, sun.r, t);
    if ((yearDay(today()) || e === "newyear") && save.motes) {
      const k = rocketAt(now, born); if (!k) return;
      if (k.e > ROCKET_UP + 0.3 && k.e < ROCKET_UP + 1 && this.popped !== k.n) { this.popped = k.n; audio.sfx("faroff"); }   // it is a good way off: the bang comes after
      rocket(c, camp.x + 24 * camp.s, camp.y - 3 * camp.s, camp.s, k.e, k.R);
    }
  }
}

// -------------------------------------------------------------------------------------------------- a room

/** What must happen in a row for each, and how long he must then be let stand (seconds) before he does it. */
const BUMPS = 8, UNDOS = 25, WAITS = 14, THINK = 300;
const STILL: Record<string, number> = { pebble: 0.45, twirl: 0.2, rewatch: 0.5, tea: 2.5 };

/** Watches one room being played, and has VYSE do something about it, each thing once a visit at the most. */
export class RoomEggs {
  private bumps = 0; private wall = ""; private undos = 0; private waits = 0; private ring: number[] = [];
  private due = ""; private last = -1; private done = new Set<string>(); private cue = 0; private playing = "";
  private forced = -1;
  constructor(private view: RoomView, private vyse: number) {}

  /** A turn was asked for, and this came of it. `held`: the key was held down, not pressed afresh. */
  acted(input: number | "wait", ev: Event[], moved: boolean, held: boolean, now: number) {
    this.last = now; this.due = ""; this.undos = 0;
    if (input === "wait") { this.ring = []; this.bumps = 0; if (++this.waits >= WAITS) this.due = "tea"; return; }
    this.waits = 0;
    const me = ev.find((e) => (e.t === "move" || e.t === "bump") && e.id === this.vyse);
    if (!moved) {
      this.ring = [];
      const at = me?.t === "bump" ? String(input) : "";
      if (!at || at !== this.wall) { this.bumps = 0; this.wall = at; }
      if (at && !held && ++this.bumps >= BUMPS) this.due = "pebble";
      return;
    }
    this.bumps = 0; this.wall = "";
    // six steps, each a turn on from the last the same way round, and nothing shoved: he has walked a ring
    if (!me || me.t !== "move" || ev.some((e) => e.t === "move" && e.pushed) || me.warp) { this.ring = []; return; }
    this.ring.push(input); if (this.ring.length > 6) this.ring.shift();
    const R = this.ring; if (R.length === 6) { const d = (R[1] - R[0] + 6) % 6; if ((d === 1 || d === 5) && R.every((v, i) => !i || (v - R[i - 1] + 6) % 6 === d)) { this.due = "twirl"; this.ring = []; } }
  }
  undid(now: number) { this.last = now; this.waits = this.bumps = 0; this.ring = []; this.due = ++this.undos >= UNDOS ? "rewatch" : ""; }
  /** Anything pressed: whatever he was at is over (RoomView.poke has seen to it), and the clock starts again. */
  stir(now: number) { this.last = now; this.playing = ""; if (this.forced >= 0) this.forced = 1e9; }

  /** Once a frame. `free`: nothing lies over the room, and it is not won. */
  update(s: State, now: number, free: boolean) {
    if (this.last < 0) this.last = now;
    if (!free) { this.last = now; if (this.playing) { this.view.poke(now); this.playing = ""; } return; }
    if (this.playing) {
      const u = this.view.eggAt(this.playing, now), cues = ACT_CUES[this.playing] ?? [];
      if (u < 0) { this.playing = ""; return; }
      while (this.cue < cues.length && u >= cues[this.cue][0]) audio.sfx(cues[this.cue++][1]);
      if (this.playing === "tea" && u > 5) hadTea = true;
      return;
    }
    const e = egg();
    if (e && e in STILL && this.forced < 1e9) { if (this.forced < 0) this.forced = now + 1.2; if (now > this.forced) { this.forced = 1e9; this.play(e, s, now); } return; }
    if (!this.due) { if (now - this.last < THINK || this.done.has("tea")) return; this.due = "tea"; }
    if (now - this.last < STILL[this.due]) return;
    const k = this.due; this.due = ""; if (!this.done.has(k)) this.play(k, s, now);
  }
  private play(k: string, s: State, now: number) {
    const me = s.ents.find((o) => o.id === this.vyse);
    // he must be himself, awake, and on dry stone with nobody else in the hex
    if (!me || me.dead || me.kind !== "vyse" || !has(me, Q.I) || s.ents.some((o) => o !== me && !o.dead && o.x === me.x && o.y === me.y)) return;
    this.done.add(k); this.playing = k; this.cue = 0; this.view.playEgg(k, ACT_LEN[k], now);
  }
}

// ------------------------------------------------------------------------------------------------ the viewer

const TAU = Math.PI * 2;
/** One wall in seven has the gang's paint on it, on a side turned away; and only in a room already solved, so that
 *  nobody can take it for part of the puzzle. */
const painted = (x: number, y: number) => ((Math.imul(x + 3, 73856093) ^ Math.imul(y + 5, 19349663)) >>> 0) % 7 === 0;
const corner = (k: number): [number, number] => { const a = Math.PI / 6 + (k * Math.PI) / 3; return [Math.cos(a), Math.sin(a)]; };

/** Once each time the game is opened. */
let seenHimself = false;
export class ExamineEggs {
  private gang = false; private side = 3; private mirror = false; private at = -1; private from = -1; private last = 0;
  private cv: HTMLCanvasElement | null = null; private face = 1; private wasZ = 1;
  constructor(kind: "wall" | "mirror" | "", x: number, y: number, alien: number, solved: boolean) {
    const e = egg();
    this.gang = kind === "wall" && (e === "gang" || (solved && alien < 0.45 && painted(x, y))); this.side = 3 + ((x + y) & 1);
    this.mirror = kind === "mirror" && (!seenHimself || e === "mirror");
  }
  /** The viewer was turned, or anything pressed. */
  stir() { this.last = -1; if (this.at >= 0) { this.at = -1; this.mirror = false; } }
  draw(c: C, cam: Cam, now: number, a: number) {
    if (this.gang) this.paint(c, cam, a);
    if (this.mirror) this.himself(c, cam, now, a);
  }
  private paint(c: C, cam: Cam, a: number) {
    const L = corner(this.side + 1), R = corner(this.side), n = cam.dir((L[0] + R[0]) / 2 / 0.866, 0, (L[1] + R[1]) / 2 / 0.866)[2];
    if (n < 0.06) return;
    const at = (f: number, y: number): V3 => [(L[0] + (R[0] - L[0]) * f) * 1.003, y, (L[1] + (R[1] - L[1]) * f) * 1.003];
    c.save(); c.globalAlpha = a * 0.74 * Math.min(1, (n - 0.06) * 3); c.globalCompositeOperation = "multiply";
    plane(c, cam, gangMarks(), 512, 512, at(0.09, 1.5), at(0.93, 1.5), at(0.09, 0.68)); c.restore();
  }
  /** Left with a mirror long enough, he turns up in it: leans in from the side, sees to his moustache, tries his hat, and
   *  is gone. Whichever face is toward us. */
  private himself(c: C, cam: Cam, now: number, a: number) {
    if (this.from < 0 || this.last < 0) this.from = now;
    this.last = now;
    // the glass turns as it is looked at: he waits until a face of it is coming round, so as to have it for himself
    const nz = cam.dir(0, 0, 1)[2], coming = Math.abs(nz) >= this.wasZ - 1e-5; this.wasZ = Math.abs(nz);
    if (this.at < 0) { if (now - this.from < (egg() === "mirror" ? 1.2 : 11) || Math.abs(nz) < 0.55 || !coming) return; this.at = now; this.face = Math.sign(nz); seenHimself = true; }
    const u = now - this.at, LEN = 7.2;
    if (u > LEN) { this.mirror = false; return; }
    if (nz * this.face < 0.05) return;
    const S = 384, cv = (this.cv ??= document.createElement("canvas")); if (cv.width !== S) cv.width = cv.height = S;
    const g = cv.getContext("2d")!, sm = (v: number) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, S, S);
    const inn = sm((u - 0.2) / 0.7) * (1 - sm((u - LEN + 0.8) / 0.6)), T = S * 1.42, act = u < 4.2 ? "whisker" : "hat", au = u < 4.2 ? u - 1.0 : u - 4.3;
    const e = { id: 7001, kind: "vyse", x: 0, y: 0, dir: 1, props: Q.I, given: 0, neg: 0 } as unknown as Ent;
    g.save(); g.translate(S * 0.5 + (1 - inn) * S * 0.75, S * 0.66); g.rotate((1 - inn) * 0.35);
    vyse(g, e, 0, T * 0.2, T, { t: now, alpha: 1, will: 1, still: 60, idle: au > 0 && au < 2.8 ? act : "", idleU: au, idleLen: 2.8 } as Look); g.restore();
    // seen in bronze: everything warm and a little dim, and lost toward the rim
    g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(190,128,52,0.42)"; g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = "destination-in"; const m = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.48); m.addColorStop(0, "rgba(0,0,0,0.86)"); m.addColorStop(0.75, "rgba(0,0,0,0.6)"); m.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = m; g.fillRect(0, 0, S, S);
    const cy = 1.45, r = 0.61, z = 0.056 * this.face, f = this.face;
    c.save(); c.globalAlpha = a; c.beginPath(); for (let i = 0; i < 24; i++) { const [x, y] = cam.project(Math.cos((i / 24) * TAU) * r, cy + Math.sin((i / 24) * TAU) * r, z); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.clip();
    plane(c, cam, cv, S, S, [-r * f, cy + r, z], [r * f, cy + r, z], [-r * f, cy - r, z]); c.restore();
  }
}
