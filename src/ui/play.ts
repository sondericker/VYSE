// A chamber being played: input, undo, the frame around the room, and what you hear.
import { app } from "../app";
import { audio } from "../audio/audio";
import { LevelDef, buildState } from "../core/level";
import { DIR_OF, Dir, stepX, stepY } from "../core/hex";
import { Input, State, type Event as Happening, clone, has, isFlat, isRooted, stateKey, step, tileAt } from "../core/sim";
import { Color, Q, isSign } from "../core/words";
import { TIERS, Tier, tierOf, doorNo, floorNo } from "../levels";
import { LAUNCH, RoomView, inForce } from "../render/room";
import { FONT_DISPLAY, FONT_MONO, GOLD, NIGHT, rgba } from "../render/theme";
import { save, storeSave } from "../save";
import { happened } from "../core/happened";
import { C, Menu, MenuItem, Scene, menuSpot, body, drawSky, fillFit, fit, ornament, spaced, spacedWidth, vignette, wrapLines } from "./common";
import { t, t as tl, tk, upper } from "../i18n";
import { EndScene } from "./end";
import { MapScene } from "./map";
import { Notebook, bookParam, meet } from "./notebook";
import { rulesFresh } from "./rules";
import { Examine, ExamineTarget } from "./examine";
import { TouchPad, icon } from "./touch";
import { ACTION, Device, binds, label, short } from "../input";
import { clickInput, leader } from "./walk";
import { RoomEggs } from "./eggs";

/** Six ways: Q E, A D, Z X and the number pad. W and S, and the up and down arrows, zigzag straight up and down a column. */
const MOVE: Record<string, Dir> = {
  KeyD: 0, KeyX: 1, KeyZ: 2, KeyA: 3, KeyQ: 4, KeyE: 5, ArrowRight: 0, ArrowLeft: 3,
  Numpad6: 0, Numpad3: 1, Numpad1: 2, Numpad4: 3, Numpad7: 4, Numpad9: 5,
};
/** Is anyone I who could walk? (What is built in place can be named, but no key moves it.) */
const anyI = (s: State) => s.ents.some((e) => !e.dead && has(e, Q.I) && !isRooted(e)) || (s.shadeQ & Q.I) !== 0;
/** What is printed along the bottom, on each device, from the player's own bindings. */
function prompts(dev: string): [string, string, string][] {
  if (dev !== "keys" && dev !== "pad") return [];
  // an action with nothing bound (on the keyboard a tablet is turned by clicking it) is left out
  // i18n: key prompts along the bottom of a room, each after its key (set in capitals; keep short)
  const ids: [string, string][] = [["undo", t("Undo")], ["redo", t("Redo")], ["restart", t("Restart")], ["wait", t("Wait")], ["examine", t("Examine")], ["notebook", t("Notebook")], ["pause", t("Menu")]];
  return ids.map(([id, what]) => [short(dev, id), what, ACTION[id].code] as [string, string, string]).filter(([k]) => k);
}
/** "U  UNDO   ·   SPACE  WAIT", from the bindings. */
const said = (dev: Device, items: [string, string][]) => items.map(([id, what]) => [short(dev, id), what]).filter(([k]) => k).map(([k, w]) => `${k}  ${upper(w)}`).join("   ·   ");
/** Why he is no one, when the light has made him into something else: a whole line for each thing, as languages
 *  bend the words around it differently. */
// i18n-all: when the light has turned VYSE (the hero, "he") into a thing, he can no longer move: this line says so. Use the thing's usual name (a water = water, a wood = a crate of wood, a torch = a lamp, a barque = a sacred boat, apex = the capstone)
const BECAME: Record<string, string> = {
  rock: tk("He is a rock now, and a rock has no will."),
  stair: tk("He is a stair now, and a stair has no will."),
  scarab: tk("He is a scarab now, and a scarab has no will."),
  door: tk("He is a door now, and a door has no will."),
  statue: tk("He is a statue now, and a statue has no will."),
  mirror: tk("He is a mirror now, and a mirror has no will."),
  water: tk("He is water now, and water has no will."),
  coal: tk("He is a coal now, and a coal has no will."),
  wood: tk("He is a crate now, and a crate has no will."),
  steam: tk("He is steam now, and steam has no will."),
  brazier: tk("He is a brazier now, and a brazier has no will."),
  torch: tk("He is a torch now, and a torch has no will."),
  barque: tk("He is a barque now, and a barque has no will."),
  ice: tk("He is ice now, and ice has no will."),
  crystal: tk("He is a crystal now, and a crystal has no will."),
  tablet: tk("He is a tablet now, and a tablet has no will."),
  sleeper: tk("He is a sleeper now, and a sleeper has no will."),
  sand: tk("He is sand now, and sand has no will."),
  apex: tk("He is the capstone now, and a capstone has no will."),
  stone: tk("He is a stone now, and a stone has no will."),
  cat: tk("He is a cat now, and a cat has no will."),
  croc: tk("He is a crocodile now, and a crocodile has no will."),
  glass: tk("He is glass now, and glass has no will."),
};

import { paceMs, settingsMenu } from "./settings";
import { isDevBuild } from "../devmode";
export { settingsMenu };

/** A room played from the puzzle designer: its floor's look and law, and the way back. Nothing is saved. */
export interface Trial {
  floor: number;
  law: string[];
  /** Called on leaving, with the moves it took if the room was won. */
  back: (won: number | null) => void;
}

/** Rooms left half done, as they were left, for as long as the game is open. Kept by the progress they belong to, so
 *  that another save slot, or progress erased, has none of them. */
interface Kept { same: string; s: State; undo: { s: State; moves: number }[]; redo: { s: State; moves: number }[]; moves: number; effort: number; resets: number; asked: boolean; worked: Set<string> }
const KEPT = new WeakMap<object, Map<string, Kept>>();
const keptRooms = () => { let m = KEPT.get(save.solved); if (!m) KEPT.set(save.solved, (m = new Map())); return m; };

export class PlayScene implements Scene {
  get counts() { return !this.trial; }
  private s: State;
  private view: RoomView;
  /** What was, and how many moves it had taken; and what was undone, for as long as nothing new is done. */
  private undo: { s: State; moves: number }[] = [];
  private redo: { s: State; moves: number }[] = [];
  private tier: Tier;
  private moves = 0;
  private lastAct = 0;
  private menu: Menu | null = null;
  private pause: Menu;
  private book: Notebook | Examine | null = null;
  /** The way he last walked or turned: Examine looks at the hex that way. */
  private facing: Dir = 0;
  private glass = new TouchPad();
  private worked = new Set<string>();
  private startAt = -1;
  private nudge: Input | undefined;
  private worker: Worker | null = null;
  private asked = 0;
  private freshSign = false;
  /** Six ways while he walks; plain up and down while a menu is open. */
  /** Walking controls only while nothing lies over the room: the notebook and the viewer take the menus' (B shuts them). */
  get hex() { return !this.menu && !this.book; }
  private wonAt = -1;
  /** The small things for whoever lingers (eggs.ts): they watch, and never touch the State. */
  private eggs: RoomEggs;
  private held = false;
  private hadYou = true;
  private darkAt = -1;
  private vyseId = -1;
  // the advice under the name is earned: it shows only once the room has put up a fight
  private effort = 0; private resets = 0; private enteredAt = -1; private hintAt = -1; private learntAt = -1; private darkY = 0; private darkX = 0;
  private tone = "";
  private bornAt = -1;
  private muffled = false;
  private rumbled = false;
  /** The key prompts along the bottom, as they were last drawn: each is a button too. */
  private hintBoxes: { x: number; y: number; w: number; h: number; code: string }[] = [];
  /** The key prompt under the mouse, by its code. */
  private over = "";
  private buttons: { x: number; y: number; r: number; code: string; icon: string }[] = [];
  /** The hex under the mouse. */
  private aim: { x: number; y: number } | null = null;
  /** Moves to play back at once, for screenshots and tests ("E SE . NW"). */
  constructor(private def: LevelDef, auto = "", private trial?: Trial) {
    this.tier = trial ? TIERS[trial.floor] ?? tierOf(def.id) : tierOf(def.id);
    this.s = buildState(def, this.floorLaw());
    // (who VYSE is comes from the room as it is built: in one taken up again the light may have made him something else)
    this.vyseId = this.s.ents.find((e) => e.kind === "vyse")?.id ?? -1;
    this.same = JSON.stringify([def.map, def.legend, def.carved, def.rail, def.every, this.floorLaw()]);
    if (!trial && !auto) this.takeUp();
    // ?alien=0.7 shows a chamber as it would look higher up the pyramid
    const q = isDevBuild() ? new URLSearchParams(location.search).get("alien") : null;
    const alien = q ? parseFloat(q) : this.tier.alien;
    // (what was already gone in a room taken up again is not seen to go once more)
    this.view = new RoomView({ ...this.s, ents: this.s.ents.filter((e) => !e.dead) }, def.id, alien);
    this.view.setState(this.s);
    audio.alien = alien;
    this.eggs = new RoomEggs(this.view, this.vyseId);
    // the ways out, in the pause menu and again at the foot of Settings
    const exits: MenuItem[] = trial ? [{ label: "Back to the designer", select: () => this.leave() }] : [
      { label: tk("Return to map"), select: () => { this.shut(); app.go(new MapScene(this.def.id)); } },
      // i18n: in the pause menu and Settings: leave the chamber for the title screen
      { label: tk("Main menu"), select: () => { this.shut(); import("./title").then((m) => app.go(new m.TitleScene())); } },
    ];
    this.pause = new Menu([
      { label: tk("Resume"), select: () => (this.menu = null) },
      { label: tk("Restart the chamber"), select: () => { this.menu = null; this.reset(); } },
      // i18n: in the pause menu: shows the room's one line of advice under its name straight away
      ...(def.hint && !trial ? [{ label: tk("A word of advice"), select: () => { this.menu = null; this.advised = true; this.hintAt = app.now; this.keep(); } }] : []),
      { label: tk("Settings"), select: () => (this.menu = settingsMenu(() => (this.menu = this.pause), exits)) },
      ...(isDevBuild() ? [{ label: "Developer", select: () => (this.menu = settingsMenu(() => (this.menu = this.pause), [], "developer")) }] : []),
      ...exits,
    ], tk("Paused"));
    this.view.placeCarvings();
    this.freshSign = !trial && meet([...this.s.ents.map((e) => e.word ?? ""), ...this.s.carved.map((r) => r.obj)]);
    this.view.blank = !save.used.includes("VYSE");
    this.note();
    this.saw(this.s, []);
    try {
      this.worker = new Worker(new URL("../core/dead.worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = (e) => { if (e.data.n === this.asked) { this.view.gutter = e.data.dead; this.nudge = e.data.next; } };
      this.worker.onerror = () => (this.worker = null);
    } catch { /* then the torch simply never gutters */ }
    for (const mv of auto.split(/[ ,]+/).filter(Boolean)) this.act(mv === "." ? "wait" : DIR_OF[mv], true);
    if (auto || (isDevBuild() && location.search.includes("t="))) this.view.settle();
    if (!trial) { save.last = def.id; storeSave(); }
    if (this.advised) this.hintAt = app.now;
    if (this.undo.length) this.ask();
  }
  /** Advice asked for in the pause menu shows even when the setting keeps it from coming by itself. */
  private advised = false;

  /** The half-done rooms of the progress this room is played in (which may be erased or changed under it as it is left). */
  private rooms = keptRooms();
  /** The puzzle a board belongs to: the room as written, and its floor's law. A board of any other is never taken up. */
  private same = "";
  /** Take a half-done room up where it was left. */
  private takeUp() {
    const k = this.rooms.get(this.def.id);
    if (!k || k.same !== this.same) return;
    // copies all through: a turn changes the board it is played on
    const copy = (l: Kept["undo"]) => l.map((p) => ({ s: clone(p.s), moves: p.moves }));
    this.s = clone(k.s); this.undo = copy(k.undo); this.redo = copy(k.redo);
    this.moves = k.moves; this.effort = k.effort; this.resets = k.resets; this.advised = k.asked; this.worked = new Set(k.worked);
  }
  /** Remember the room as it stands, or forget it once it is won or back as it was at first. */
  private keep() {
    if (this.trial) return;
    if (this.s.won || !(this.undo.length || this.redo.length)) this.rooms.delete(this.def.id);
    else this.rooms.set(this.def.id, { same: this.same, s: this.s, undo: this.undo, redo: this.redo, moves: this.moves, effort: this.effort, resets: this.resets, asked: this.advised, worked: this.worked });
  }

  /** White sentences left standing in a floor's map rooms hold in every room of it. */
  private floorLaw() { if (this.trial) return this.trial.law; return tierOf(this.def.id).rooms.flatMap((r) => (r.id === this.def.id ? [] : save.law[r.id] ?? [])); }
  /** Remember what has been said in this room, for the notebook. */
  private note() { for (const q of inForce(this.s)) { if (isSign(q.obj)) this.worked.add(q.obj); if (!q.carved) this.worked.add("verb:" + q.color); } }
  /** Remember what things have just been seen to do by their own nature; the notebook has something new to say of them. */
  private saw(before: State, ev: Happening[]) {
    if (this.trial) return;
    const known = (save.happened ??= []), add = [...happened(before, this.s, ev)].filter((k) => !known.includes(k));
    if (add.length) { known.push(...add); this.freshSign = true; storeSave(); }
  }
  /** Can the room still be solved from here? */
  private ask() {
    this.asked++; this.view.gutter = false; this.nudge = undefined;
    clearTimeout(this.askLater);
    this.askLater = window.setTimeout(() => this.worker?.postMessage({ n: this.asked, s: { ...this.s, segs: [], sentences: [] } }), 700);
  }
  private askLater = 0;

  focus(): [number, number] | null {
    const i = leader(this.s);
    return i && this.view.T > 1 ? [this.view.cx(i.x, i.y), this.view.cy(i.y)] : null;
  }
  enter() {
    this.startAt = this.bornAt = app.now; audio.setMood("room"); audio.sfx("enter");
    // ?examine=X,Y opens Examine on that hex at once: for screenshots and checks
    const q = isDevBuild() ? new URLSearchParams(location.search).get("examine") : null;
    if (q) { const [x, y] = q.split(",").map(Number); if (!Number.isNaN(x) && !Number.isNaN(y)) this.examineAt(x, y); }
    // ?book=<page> (or rules) opens the notebook there
    const page = bookParam();
    if (page !== undefined) this.openBook(page);
  }

  private doorKey() {
    return this.s.ents.filter((e) => e.kind === "door" || e.kind === "gate").map((e) => (e.closed ? "s" : "o")).join("");
  }

  private act(input: Input, quiet = false) {
    if (this.s.won) return;
    if (typeof input === "number") this.facing = input as Dir;
    const before = clone(this.s);
    const k0 = stateKey(this.s);
    const doors = this.doorKey();
    const ev = step(this.s, input);
    if (input !== "wait" && stateKey(this.s) === k0 && !this.s.won) {
      // nothing gave way: no turn passes
      const bumps = ev.filter((e) => e.t === "bump");
      this.s = before; this.view.setState(this.s);
      this.view.onEvents(bumps, app.now);
      this.view.strain(input);
      if (!quiet) { this.keep(); if (bumps.length) audio.sfx("bump"); this.eggs.acted(input, bumps, false, this.held, app.now); }
      return;
    }
    this.undo.push({ s: before, moves: this.moves }); this.redo = [];
    this.moves++; this.effort++;
    // the first room's one sentence is what lets him walk: it brightens with each of his first steps
    if (this.def.id === "1-1" && this.moves <= 8 && input !== "wait") this.view.told = app.now;
    this.note();
    this.saw(before, ev);
    if (!this.s.won && !quiet) this.ask();
    if (!quiet) this.keep();
    this.view.onEvents(ev, app.now);
    if (input !== "wait") this.view.strain(input);
    if (quiet) return;
    this.eggs.acted(input, ev, true, this.held, app.now);
    let pushed = false, stepped = "", died = "", melted = false, froze = false;
    for (const e of ev) {
      if (e.t === "move") { if (e.pushed) pushed = true; else stepped = this.s.ents.find((q) => q.id === e.id)?.kind ?? ""; }
      else if (e.t === "die") died = e.cause;
      else if (e.t === "change") { if (e.to === "floe") froze = true; else melted = true; }
    }
    if (ev.some((e) => e.t === "smash")) audio.sfx("smash");
    if (died) audio.sfx(died === "devour" ? "sink" : "die");
    if (melted) audio.sfx("melt");
    if (froze) audio.sfx("freeze");
    if (pushed) audio.sfx("push");
    else if (stepped) {
      const me = this.s.ents.find((q) => !q.dead && q.kind === "vyse" && ev.some((e) => e.t === "move" && e.id === q.id));
      const wet = me && this.s.ents.some((q) => !q.dead && q.kind === "water" && q.x === me.x && q.y === me.y);
      audio.sfx(stepped === "scarab" ? "skitter" : wet ? "wade" : "step");
    }
    else if (input === "wait") audio.sfx("wait");
    if (this.doorKey() !== doors) audio.sfx("door");
    if (this.s.won) {
      audio.sfx("win"); this.wonAt = app.now; this.finish();
    }
  }

  private finish() {
    if (this.trial) return;
    const best = save.solved[this.def.id];
    if (best === undefined || this.moves < best) save.solved[this.def.id] = this.moves;
    for (const w of [...this.worked, ...(this.def.id === "2-8" ? ["VYSE"] : [])]) if (!save.used.includes(w)) save.used.push(w);
    if (this.def.mapRoom) save.law[this.def.id] = this.s.sentences.filter((m) => m.formed && m.color === "white").flatMap((m) => m.subj.flatMap((a) => (a.noun ? m.obj.map((o) => `${a.noun} MUST ${o.sign}`) : [])));
    storeSave();
  }

  /** The notebook, open at a page asked for, or at its first page. */
  private openBook(page?: number) {
    const at = page ?? 0;
    this.freshSign = false;
    this.book = new Notebook(() => (this.book = null), { id: this.def.id, ents: this.s.ents, worked: this.worked }, this.view.alien, at);
  }

  private undoOne() { if (this.goTo(this.undo, this.redo)) { this.view.rewind = 1; audio.sfx("undo"); this.eggs.undid(app.now); } }
  private redoOne() { if (this.goTo(this.redo, this.undo)) audio.sfx("step"); }
  /** Take the last step off one pile and lay how things stand now on the other. */
  private goTo(from: { s: State; moves: number }[], to: { s: State; moves: number }[]): boolean {
    const p = this.s.won ? undefined : from.pop();
    if (!p) return false;
    to.push({ s: this.s, moves: this.moves });
    this.s = p.s; this.moves = p.moves; this.view.setState(p.s); this.ask(); this.keep();
    return true;
  }

  private reset() {
    this.resets++;
    if (this.s.won || !this.undo.length) return;
    this.undo.push({ s: this.s, moves: this.moves }); this.redo = [];
    const fresh = buildState(this.def, this.floorLaw());
    this.s = fresh; this.view.setState(fresh); this.ask();
    this.moves = 0; this.keep();
    this.view.rewind = 1;
    audio.sfx("reset");
  }

  typing(e: KeyboardEvent) { return this.book instanceof Notebook && this.book.typing(e); }
  /** Examine the hex he is facing. */
  private examineAhead() {
    const i = leader(this.s);
    if (!i) return;
    this.examineAt(stepX(i.x, i.y, this.facing), stepY(i.y, this.facing));
  }
  /** Bring what is on hex (x, y) close: the tallest thing there, else an inlay, else the hex itself. */
  private examineAt(x: number, y: number) {
    const here = this.s.ents.filter((e) => !e.dead && e.x === x && e.y === y);
    const e = here.find((o) => !isFlat(o)) ?? here[0];
    const inlay = this.view.inlays.find((k) => k.x === x && k.y === y);
    const target: ExamineTarget = e ? { kind: "ent", e } : inlay ? { kind: "inlay", q: inlay.q, x, y } : { kind: "tile", tile: tileAt(this.s, x, y), x, y };
    this.book = new Examine(target, { s: this.s, alien: this.view.alien, blank: this.view.blank, solved: !this.trial && this.def.id in save.solved }, () => (this.book = null));
  }
  /** A tablet or a crystal under the pointer: what can be read by a plain click on it (a crystal's light says its sentence). */
  private wordsAt(x: number, y: number) { const h = this.view.pick(x, y); return h ? this.s.ents.find((e) => !e.dead && (e.kind === "tablet" || e.kind === "crystal") && e.x === h.x && e.y === h.y) : undefined; }
  floorAt(x: number, y: number) {
    const h = this.view.pick(x, y);
    return !this.book && !this.menu && !!h && tileAt(this.s, h.x, h.y) === 1 && !this.s.ents.some((e) => !e.dead && e.x === h.x && e.y === h.y && !isFlat(e));
  }
  private get glassUp() { return app.input === "touch" && !this.menu && !this.book && !this.s.won; }
  press(x: number, y: number, id: number) {
    // the first touch after the keyboard or a controller can still land on a key prompt: they go as the pad on the glass comes
    if (!this.menu && !this.book && !this.s.won && this.hint(x, y)) return true;
    return this.glassUp && this.glass.press(x, y, id, (code, rep) => this.key(code, rep));
  }
  release(id: number) { this.glass.release(id, (code) => this.keyUp(code)); }
  update() {
    if (this.s.won && this.def.id.startsWith("F") && app.now - this.wonAt > LAUNCH.end) { this.leave(); return; }   // no button press: the Apex tears free and the ship simply goes
    if (this.glassUp) this.glass.repeat((code, rep) => this.key(code, rep), paceMs() + 30); else this.glass.clear();
    // the hex under the mouse is outlined only when a click on it would do something
    const m = this.menu || this.book || this.s.won ? null : this.aim;
    this.eggs.update(this.s, app.now, !this.menu && !this.book && !this.s.won);
    this.view.hover = m && clickInput(this.s, m.x, m.y) !== null ? m : null;
  }
  tap(x: number, y: number, held: boolean) {
    this.view.poke(app.now); this.eggs.stir(app.now);
    if (this.menu || this.book || this.s.won) { this.click(x, y); return; }
    for (const b of this.buttons) if (Math.hypot(x - b.x, y - b.y) < b.r * 1.4) { this.key(b.code, false); return; }
    const t = this.wordsAt(x, y), h = this.view.pick(x, y);
    if (h && !held && this.pointAt(h.x, h.y)) return;
    if (h && (t || held)) this.examineAt(h.x, h.y); else if (!held && !h) this.key("Space", false);
  }

  /** A click or tap on hex (x, y): one beat, exactly as the keys would take it (false: it asks for none, and the caller may bring close a tablet or a crystal there). */
  private pointAt(x: number, y: number): boolean {
    this.view.poke(app.now); this.eggs.stir(app.now); this.held = false;
    const input = clickInput(this.s, x, y);
    if (input === null) return false;
    this.lastAct = performance.now();
    this.act(input);
    return true;
  }

  key(code: string, repeat: boolean) {
    this.view.poke(app.now); this.eggs.stir(app.now); this.held = repeat; // VYSE snaps out of whatever he was idly doing
    if (this.book) { if (!repeat) this.book.key(code); return; }
    if (this.menu) {
      if ((code === "Escape" || code === "KeyU") && !this.menu.page) { audio.sfx("back"); this.menu = this.menu === this.pause ? null : this.pause; }
      else this.menu.key(code);
      return;
    }
    if (this.s.won) {
      if (!repeat && app.now - this.wonAt > 0.7 && (code === "Enter" || code === "Space" || code === "Escape" || code === "KeyY")) this.leave();
      return;
    }
    if (code === "Escape") { audio.sfx("select"); this.pause.index = 0; this.menu = this.pause; return; }
    const t = performance.now();
    if (repeat && t - this.lastAct < paceMs()) return;
    if (code in MOVE) { this.lastAct = t; this.act(MOVE[code]); }
    else if (code === "ArrowUp" || code === "KeyW" || code === "Numpad8") { this.lastAct = t; this.act(this.lean(5, 4)); }
    else if (code === "ArrowDown" || code === "KeyS" || code === "Numpad2") { this.lastAct = t; this.act(this.lean(1, 2)); }
    else if (code === "KeyN" && !repeat) this.openBook();
    else if (code === "Examine" && !repeat) this.examineAhead();
    else if (code === "Space" || code === "Numpad5") { this.lastAct = t; this.act("wait"); }
    else if (code === "KeyU" || code === "Backspace") { this.lastAct = t - 30; this.undoOne(); }
    else if (code === "KeyY") { this.lastAct = t - 30; this.redoOne(); }
    else if (code === "KeyR" && !repeat) this.reset();
  }
  /** No hex lies straight above another, so up and down zigzag: the slants alternate row by row and he keeps to one column.
   *  If the slant in turn is walled, he takes the other. */
  private lean(right: Dir, left: Dir): Dir {
    const i = leader(this.s), odd = !!i && (i.y & 1) === 1, a = odd ? left : right, b = odd ? right : left;
    const open = (d: Dir) => !!i && tileAt(this.s, stepX(i.x, i.y, d), stepY(i.y, d)) === 1;
    return !open(a) && open(b) ? b : a;
  }
  keyUp(_code: string) { /* nothing is held */ }

  /** The key prompt at a point on the screen, if any. */
  private hintAtPoint(x: number, y: number) { return this.hintBoxes.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); }
  /** Press the key prompt there, as if it were its key. */
  private hint(x: number, y: number): boolean {
    const b = this.hintAtPoint(x, y);
    if (b) this.key(b.code, false);
    return !!b;
  }

  click(x: number, y: number) {
    this.view.poke(app.now); this.eggs.stir(app.now);
    if (this.book) { this.book.click(x, y); return; }
    if (this.menu) { this.menu.click(x, y, app.w); return; }
    if (this.s.won) { if (app.now - this.wonAt > 0.7) this.leave(); return; }
    for (const b of this.buttons) if (Math.hypot(x - b.x, y - b.y) < b.r * 1.2) { this.key(b.code, false); return; }
    if (this.hint(x, y)) return;
    const h = this.view.pick(x, y);
    if (h && this.pointAt(h.x, h.y)) return;
    const t = this.wordsAt(x, y);
    if (t) this.examineAt(t.x, t.y);
  }
  /** A right click on a hex examines it. */
  examineClick(x: number, y: number) {
    this.view.poke(app.now); this.eggs.stir(app.now);
    if (this.book || this.menu || this.s.won) return;
    const h = this.view.pick(x, y);
    if (h) { this.examineAt(h.x, h.y); return; }
    // a carved stone under the room: brought close like an inlay
    const q = this.view.carvingAt(x, y);
    if (q) this.book = new Examine({ kind: "inlay", q, x: -1, y: -1 }, { s: this.s, alien: this.view.alien, blank: this.view.blank }, () => (this.book = null));
  }
  wheel(dy: number) { this.menu?.wheel(dy); }
  hover(x: number, y: number) { this.menu?.hover(x, y); this.over = this.hintAtPoint(x, y)?.code ?? ""; this.aim = this.over ? null : this.view.pick(x, y); }

  /** Let go of what the room holds, as it is left for good. */
  private shut() {
    this.book?.dispose(); this.book = null;
    this.worker?.terminate(); this.worker = null;
  }
  private leave() {
    this.shut();
    if (this.trial) { this.trial.back(this.s.won ? this.moves : null); return; }
    app.go(this.def.id.startsWith("F") ? new EndScene() : new MapScene(this.def.id, true));   // solving the Apex launches the ship
  }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    // on a small screen the words keep a size that can be read
    const touch = app.input === "touch", u = Math.max(app.u, app.dpr * 0.62), narrow = w < u * 900;
    const s = this.s;
    drawSky(c, w, h, now, 0.5);
    c.fillStyle = rgba(NIGHT, 0.55); c.fillRect(0, 0, w, h);

    if (touch) this.glass.layout(w, h);
    const below = touch ? this.glass.below : 0, beside = touch ? this.glass.beside : 0;
    const sf = app.safe, drop = sf.t + (narrow ? u * 40 : 0), top = u * 112 + drop, lawY = h - below - u * (touch ? 34 : 64), bottom = below + u * (touch ? 66 : 54);
    // on a wide screen the room's name stands in a column at the left and the room takes the whole height,
    // whenever that makes the room bigger than it is under the name
    let side = 0;
    if (!touch && !narrow) {
      const col = Math.min(w * 0.24, u * 380), up = sf.t + u * 30, down = u * 54;
      if (this.view.fitT(w - col * 2, h - up - down) > this.view.fitT(w - u * 48, h - top - bottom) * 1.04) side = col;
    }
    if (side) this.view.layout(side, sf.t + u * 30, w - side * 2, h - sf.t - u * 84, 0, dt);
    else this.view.layout(u * 24 + beside * 0.72, top, w - u * 48 - beside * 1.72, h - top - bottom, touch ? app.dpr * 30 : 0, dt);
    this.view.draw(c, now, dt);

    // ---- sound follows the light
    for (const f of this.view.formed) audio.sentence(f);
    if (this.view.lost && !this.view.formed.length) audio.ruleLost();
    this.view.formed = []; this.view.lost = 0;
    if (this.view.rumble > 0 && !this.rumbled) audio.sfx("rumble");
    this.rumbled = this.view.rumble > 0;
    const lv: Partial<Record<Color, number>> = {};
    for (const q of s.segs) if (q.half !== "plain") lv[q.color] = Math.max(lv[q.color] ?? 0, q.formed || q.half === "night" ? 1 : 0.35);
    const tone = JSON.stringify(lv) + (this.menu ? "p" : "");
    if (tone !== this.tone) { this.tone = tone; audio.beams(this.menu ? {} : lv); }
    const you = anyI(s);
    if (!you && this.hadYou && !s.won) { audio.sfx("dark"); this.darkAt = now; }
    else if (you && !this.hadYou && !s.won) audio.sfx("light");
    this.hadYou = you;
    audio.setMood(s.won ? "won" : you ? "room" : "tense");
    if (!!this.menu !== this.muffled) { this.muffled = !!this.menu; audio.muffle(this.muffled); }

    vignette(c, w, h, 0.6);

    // ---- the name of the chamber
    const intro = Math.min(1, (now - this.bornAt) / 0.9);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.globalAlpha = intro;
    if (this.enteredAt < 0) this.enteredAt = now;
    if (this.hintAt < 0 && (this.resets >= 2 || this.effort >= 60 || now - this.enteredAt > 240)) this.hintAt = now;
    const hinted = !!this.def.hint && (save.hints || this.advised) && this.hintAt >= 0;
    // the number over its door on the map; a room on trial in the designer has none
    const at = this.trial ? -1 : this.tier.rooms.findIndex((r) => r.id === this.def.id), room = at < 0 ? [] : [upper(t("Chamber {n}", { n: doorNo(at) }))];
    if (side) {
      // the column: the floor and the room's number in small lines, the name in gold over as many lines as it needs, an ornament, the hint
      const cx = sf.l + side / 2, max = side - u * 56;
      let y = sf.t + u * 120;
      c.font = `600 ${u * 12}px ${FONT_DISPLAY}`; c.fillStyle = rgba("#7fd9cc", 0.85);
      for (const line of [upper(t("Floor {n}", { n: floorNo(this.tier.n) })), upper(t(this.tier.name)), ...room]) { spaced(c, line, cx, y, u * 3.5 * fit(c, line, max, u * 3.5)); y += u * 22; }
      y += u * 26;
      const size = u * 30, tsp = u * 5;
      c.font = `600 ${size}px ${FONT_DISPLAY}`;
      const lines: string[] = [];
      for (const word of upper(t(this.def.name)).split(" ")) {
        const last = lines.length ? lines[lines.length - 1] + " " + word : "";
        if (last && spacedWidth(c, last, tsp) <= max) lines[lines.length - 1] = last; else lines.push(word);
      }
      c.fillStyle = GOLD; c.shadowColor = rgba(GOLD, 0.5); c.shadowBlur = u * 16;
      for (const line of lines) { spaced(c, line, cx, y + (1 - intro) * u * 6, tsp * fit(c, line, max, tsp)); y += size * 1.3; }
      c.shadowBlur = 0;
      ornament(c, cx, y + u * 2, Math.min(max / 2, u * 110), u, intro);
      if (hinted) {
        y += u * 40;
        body(c, u, 19, true);
        c.fillStyle = `rgba(226,212,184,${0.72 * Math.min(1, (now - this.hintAt) / 2)})`;
        for (const line of wrapLines(c, t(this.def.hint!), max)) { c.fillText(line, cx, y); y += u * 28; }
      }
    } else {
      c.font = `600 ${u * 12}px ${FONT_DISPLAY}`;
      c.fillStyle = rgba("#7fd9cc", 0.85);
      const where = upper(t("Floor {n}", { n: floorNo(this.tier.n) })) + "  ·  " + [upper(t(this.tier.name)), ...room].join("  ·  ");
      spaced(c, where, w / 2, u * 30 + drop, u * 3.5 * fit(c, where, w - u * 40, u * 3.5));
      c.font = `600 ${u * (narrow ? 23 : 32)}px ${FONT_DISPLAY}`;
      c.fillStyle = GOLD; c.shadowColor = rgba(GOLD, 0.5); c.shadowBlur = u * 16;
      const title = upper(t(this.def.name)), tsp = u * (narrow ? 3 : 7);
      spaced(c, title, w / 2, u * 60 + drop + (1 - intro) * u * 6, tsp * fit(c, title, w - u * 40, tsp));
      c.shadowBlur = 0;
      if (hinted) {
        body(c, u, 19, true);
        c.fillStyle = `rgba(226,212,184,${0.72 * Math.min(1, (now - this.hintAt) / 2)})`;
        fillFit(c, t(this.def.hint!), w / 2, u * 92 + drop, w - u * 30);
      }
    }
    c.globalAlpha = 1;

    // ---- corner notes
    c.font = `500 ${u * 12}px ${FONT_DISPLAY}`;
    c.fillStyle = "rgba(200,188,160,0.5)";
    c.textAlign = "left";
    // i18n: in the corner of a room, before the count of moves made
    c.fillText(`${upper(t("Moves"))}  ${this.moves}`, app.safe.l + u * 28, touch ? app.safe.t + u * 48 : h - u * 24);
    if (this.trial) {
      c.font = `600 ${u * 11}px ${FONT_DISPLAY}`; c.fillStyle = rgba("#7fd9cc", 0.75); c.textAlign = "left";
      c.fillText(`DESIGNER TEST PLAY  ·  ${app.input === "pad" ? label("b9") : "ESC"} FOR THE MENU`, app.safe.l + u * 28, app.safe.t + u * 26);
    }
    // (in the very first room the keys that walk come first, on their own; these follow when he has the way of it)
    if (this.moves >= 6 && this.learntAt < 0) this.learntAt = now;
    const learnt = this.def.id !== "1-1" || app.input !== "keys" || s.won ? 1 : this.learntAt < 0 ? 0 : Math.min(1, (now - this.learntAt) / 1.5);
    this.hintBoxes = [];
    if (save.prompts && learnt > 0) { c.globalAlpha = learnt; this.hintBoxes = keycaps(c, prompts(app.input), w - u * 28, h - u * 24, u, w - u * 200, app.input === "keys" && !this.menu && !this.book && !s.won ? this.over : ""); c.globalAlpha = 1; }

    // ---- buttons for mouse and touch
    const sa = app.safe, br = touch ? app.dpr * 19 : u * 20, bx = (i: number) => w - sa.r - u * 14 - br - i * br * 2.5;
    this.buttons = [{ x: bx(0), y: sa.t + u * 14 + br, r: br, code: "Escape", icon: "menu" }];
    // the pad on the glass has the rest
    if (!touch) for (const [i, [code, ic]] of ([["KeyR", "reset"], ["KeyU", "undo"], ["KeyN", "book"]] as const).entries()) this.buttons.push({ x: bx(i + 1), y: sa.t + u * 14 + br, r: br, code, icon: ic });
    for (const b of this.buttons) this.button(c, b, u);
    const fresh = this.freshSign || rulesFresh();
    if (this.glassUp) this.glass.draw(c, fresh ? "KeyN" : undefined, now);
    if (fresh && !touch) { const b = this.buttons[3]; c.fillStyle = "#ff8a5a"; c.beginPath(); c.arc(b.x + b.r * 0.75, b.y - b.r * 0.75, u * (5 + Math.sin(now * 4)), 0, 6.283); c.fill(); }
    // ---- the scribe, if he has been asked for: after ten minutes, a ring on the hex to try next
    const me = leader(s);
    if (save.scribe && !s.won && me && this.nudge !== undefined && this.nudge !== "wait" && now - this.startAt > 600) {
      c.strokeStyle = rgba(GOLD, 0.35 + 0.25 * Math.sin(now * 2)); c.lineWidth = u * 2.5; c.beginPath();
      c.arc(this.view.cx(stepX(me.x, me.y, this.nudge), stepY(me.y, this.nudge)), this.view.cy(stepY(me.y, this.nudge)), this.view.T * 0.36, 0, 6.283); c.stroke();
    }

    // ---- the very first room says how to move, and goes on saying it until you have the way of it
    const teach = app.input === "keys" ? 1 - learnt : this.moves === 0 ? 1 : 0;
    if (this.def.id === "1-1" && teach > 0 && !s.won) {
      c.textAlign = "center";
      c.globalAlpha = (this.moves ? 0.8 : 0.65 + 0.3 * Math.sin(now * 2.4)) * teach;
      c.font = `600 ${u * 13}px ${FONT_DISPLAY}`;
      c.fillStyle = "#fff1c4";
      const k = (id: string) => short("keys", id) || "·";
      const dpad = ["nw", "ne", "w", "e", "sw", "se"].some((id) => binds("pad", id).some((b) => /\bb1[2-5]\b/.test(b)));
      // i18n: the first room's prompt: WALK after the keys that walk; or, for a controller or touch screen, a short line on how to walk
      const how = { keys: `↖ ${k("nw")}   ↗ ${k("ne")}   ← ${k("w")}   → ${k("e")}   ↙ ${k("sw")}   ↘ ${k("se")}`, pad: upper(dpad ? t("Stick or d-pad walks") : t("The stick walks")), touch: upper(t("The pad walks six ways")) }[app.input];
      // under the room and its carved stones, never across them, and above the corner notes
      const v = this.view, foot = v.cy(s.h - 1 + (v.strip ? v.stripRows : 0)) + v.T * 0.75;
      const hy = Math.min(Math.max(lawY - u * (touch ? 32 : 44), foot + u * 12), h - below - u * (touch ? 20 : 46));
      const two = app.input === "keys", hy1 = two ? hy - u * 10 : hy;
      spaced(c, how, w / 2, hy1, u * (narrow ? 2 : 4) * fit(c, how, w - u * 40, u * (narrow ? 2 : 4)));
      // i18n: the first room's prompt, under a row of arrows with their keys: the other ways to walk. A tile is one hexagon of the floor; "him" is VYSE, the hero
      if (two) { body(c, u, 15, true); c.textAlign = "center"; c.fillStyle = "#fff1c4"; fillFit(c, t("or the arrow keys, or click the tile beside him"), w / 2, hy + u * 12, w - u * 40); }
      c.globalAlpha = 1;
    }

    // ---- no one is YOU
    if (!you && !s.won) {
      const a = Math.min(1, (now - this.darkAt) / 0.6);
      c.globalAlpha = a;
      c.textAlign = "center";
      // clear of him and of the pieces, as low down as it can be
      const room = Math.max(0, Math.min(u * 330, w / 2 - u * 280));
      if (!this.darkY) { let least = 1e9; for (const dx of [0, -0.5, 0.5, -1, 1]) for (let q = lawY - u * 33; q > top + u * 44; q -= u * 12) { const v = this.view.covers(w / 2 + dx * room, q, u * 520, u * 88) + 0.003 * (lawY - q) / u + 0.5 * Math.abs(dx); if (v < least) { least = v; this.darkY = q; this.darkX = dx * room; } } }
      const y = this.darkY || lawY - u * 88, mx = w / 2 + this.darkX;
      c.fillStyle = "rgba(8,8,14,0.86)";
      // say why: here only the light named him, so out of the beam he is no one
      // if the light made him into something else, say so plainly
      const was = s.ents.find((e) => e.id === this.vyseId), dead = !was || was.dead;
      const why = was && !dead && was.kind !== "vyse" ? (BECAME[was.kind] ? t(BECAME[was.kind]) : `He is ${/^[aeiou]/.test(was.kind) ? "an" : "a"} ${was.kind} now, and a ${was.kind} has no will.`)
        // i18n: why VYSE (the hero, "him") is no longer the player: nothing names him "I" any more
        : s.carved.some((r) => r.obj === "I") ? t("What made you is gone.") : t("Nothing cut in the stone names him here. Only the light did.");
      c.beginPath(); c.roundRect(mx - u * 260, y - u * 44, u * 520, u * 88, u * 10); c.fill();
      body(c, u, 24, true);
      c.fillStyle = "#e9dcc0";
      // i18n: VYSE is the hero's name: keep it as it is, in capitals
      fillFit(c, t("The light has left VYSE."), mx, y - u * 16, u * 500);
      body(c, u, 14, true);
      c.fillStyle = "rgba(233,220,192,0.75)";
      fillFit(c, why, mx, y + u * 8, u * 500);
      c.font = `500 ${u * 11}px ${FONT_DISPLAY}`;
      c.fillStyle = rgba(GOLD, 0.8);
      const again: [string, string][] = [["undo", t("Undo")], ["wait", t("Wait")], ["restart", t("Restart")]];
      // i18n: on touch screens, under the message that VYSE is no one
      const line = app.input === "touch" ? upper(t("Undo, or start again")) : said(app.input, again);
      spaced(c, line, mx, y + u * 30, u * 2 * fit(c, line, u * 500, u * 2));
      c.globalAlpha = 1;
    }

    if (you) this.darkY = this.darkX = 0;

    // ---- cleared
    // (not at the Apex: there the room itself tears free, and the launch is the reward)
    if (s.won && !this.def.id.startsWith("F")) {
      const t = now - this.wonAt;
      const a = Math.max(0, Math.min(1, (t - 0.5) / 0.6));
      if (a > 0) {
        c.globalAlpha = a;
        // across the middle, or just clear of whoever has won: that is his moment
        const wy = this.view.wonAt[1], room = u * 70 + this.view.T * 0.95, my = Math.abs(wy - h / 2) >= room ? h / 2 : wy > h / 2 ? Math.max(top + u * 70, wy - room) : Math.min(h - u * 90, wy + room);
        c.fillStyle = "rgba(6,6,12,0.55)"; c.fillRect(0, my - u * 70, w, u * 140);
        c.textAlign = "center";
        c.font = `600 ${u * 40}px ${FONT_DISPLAY}`;
        c.fillStyle = "#fff1c4"; c.shadowColor = GOLD; c.shadowBlur = u * 30;
        // i18n: the room is solved: large, in capitals
        const opens = upper(tl("The way opens"));
        spaced(c, opens, w / 2, my - u * 8, u * 12 * fit(c, opens, w - u * 40, u * 12));
        c.shadowBlur = 0;
        body(c, u, 20, true);
        c.fillStyle = "rgba(233,220,192,0.85)";
        const best = save.solved[this.def.id];
        // i18n: under "The way opens": the moves taken, and the best so far
        c.fillText(tl("{n} moves", { n: this.moves }) + (best < this.moves ? "   ·   " + tl("your best is {n}", { n: best }) : ""), w / 2, my + u * 32);
        c.globalAlpha = 1;
      }
      if (t > 3.2) this.leave();
    }

    this.book?.draw(c, w, h, now, dt);
    if (this.menu) {
      c.fillStyle = "rgba(5,6,12,0.82)"; c.fillRect(0, 0, w, h);
      const at = menuSpot(this.menu, h, u);
      this.menu.draw(c, w / 2, at.top, u, now, dt, at.step);
    }
  }

  private button(c: C, b: { x: number; y: number; r: number; icon: string }, u: number) {
    c.fillStyle = "rgba(20,18,26,0.6)"; c.strokeStyle = rgba(GOLD, 0.45); c.lineWidth = Math.max(1, u * 1.2);
    c.beginPath(); c.arc(b.x, b.y, b.r, 0, 6.283); c.fill(); c.stroke();
    c.strokeStyle = rgba(GOLD, 0.85); c.lineWidth = Math.max(1.5, u * 2); c.lineCap = "round"; c.lineJoin = "round";
    icon(c, b.icon, b.x, b.y, b.r * 0.45); c.lineCap = "butt";
  }
}

/** Key hints drawn as small key caps, right-aligned at x; the one with the code `over` is lit, the mouse being on it.
 *  Returns where each stands, so that it can be clicked. */
export function keycaps(c: C, items: [string, string, string?][], x: number, y: number, u: number, maxW = 0, over = "") {
  const boxes: { x: number; y: number; w: number; h: number; code: string }[] = [];
  c.textBaseline = "middle";
  if (maxW > 0) {
    // a long translation sets the row smaller rather than run it into the count of moves
    let total = 0;
    for (const [key, label] of items) {
      c.font = `500 ${u * 11}px ${FONT_DISPLAY}`; total += c.measureText(upper(label)).width + u * 7;
      c.font = `700 ${u * 10}px ${FONT_MONO}`; total += Math.max(u * 20, c.measureText(key).width + u * 12) + u * 18;
    }
    if (total > maxW) u *= maxW / total;
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const key = items[i][0], label = upper(items[i][1]), right = x, on = !!over && items[i][2] === over;
    c.font = `500 ${u * 11}px ${FONT_DISPLAY}`;
    c.textAlign = "right";
    c.fillStyle = on ? "rgba(240,222,170,0.95)" : "rgba(200,188,160,0.55)";
    c.fillText(label, x, y + u * 0.5);
    x -= c.measureText(label).width + u * 7;
    c.font = `700 ${u * 10}px ${FONT_MONO}`;
    const kw = Math.max(u * 20, c.measureText(key).width + u * 12);
    c.fillStyle = `rgba(240,212,138,${on ? 0.2 : 0.07})`; c.strokeStyle = `rgba(240,212,138,${on ? 0.85 : 0.4})`; c.lineWidth = Math.max(1, u);
    c.beginPath(); c.roundRect(x - kw, y - u * 10, kw, u * 20, u * 4); c.fill(); c.stroke();
    c.fillStyle = "rgba(240,212,138,0.18)"; c.fillRect(x - kw + u * 3, y + u * 7, kw - u * 6, Math.max(1, u * 1.2));
    c.textAlign = "center"; c.fillStyle = "rgba(240,222,170,0.9)";
    c.fillText(key, x - kw / 2, y - u * 0.5);
    boxes.push({ x: x - kw - u * 6, y: y - u * 16, w: right - (x - kw) + u * 12, h: u * 32, code: items[i][2] ?? "" });
    x -= kw + u * 18;
  }
  return boxes;
}

