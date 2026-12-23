// VYSE's field notebook: every glyph he has met, what it was seen to do, and what it is called; and every
// thing he has met in the chambers, as it looked to him.
import { app } from "../app";
import { audio } from "../audio/audio";
import { buildState } from "../core/level";
import type { Ent, State } from "../core/sim";
import { Color, Kind, Q, SIGNS, Sign, VERB } from "../core/words";
import { ALL_LEVELS } from "../levels";
import { drawSign, face, hexPath } from "../render/pieces";
import { verbBar } from "../render/room";
import { drawScene } from "../render/scenes";
import { drawEnt } from "../render/sprites";
import { FONT_DISPLAY, FONT_TEXT, GOLD, rgba } from "../render/theme";
import { save, storeSave } from "../save";
import { C, clamp01, ease, fit, spaced, wrapLines } from "./common";
import { lower, t, tk, upper } from "../i18n";
import { short } from "../input";
import { Scrapbook } from "./scrapbook";
import { Examine } from "./examine";
import { Journal } from "./journal";
import { Chapter, SLOTS, SPREADS, chapterStart, debugOn, isFilled, overridden, refresh, setDebug } from "./journal-order";
import { drawAccount, drawFront, drawKey, finishWriting, notesOn, placePage, setNotes } from "./journal-notes";
import { Gestures, MuralView, PointerOwner, claimPointer, releasePointer } from "./mural-view";
import { PAINT } from "../render/journal";

/** His own reading, written only after the sign has helped him out of a room. */
// i18n-all: VYSE's notebook (1837; a Victorian gentleman explorer, dry and wry): his reading of an Egyptian hieroglyph once he has seen it work. "I" is the sign for the self (the player)
const READING: Record<Sign, string> = {
  I: tk("A seated man. Myself, I had supposed; yet it sits quite as well upon a beetle. Whoever wears it goes where I would go."),
  PUSH: tk("A hand. What it touches will be shoved, and no complaint from the masonry."),
  STOP: tk("A walled enclosure. Solid; one does not argue with it."),
  UP: tk("A stair. The way up, and I am all for up."),
  SHUT: tk("A door bolt. Say it and the door stands there. Unsay it, and one doubts there ever was a door."),
  TALL: tk("An obelisk. The thing is no larger to look at, and yet the light can no longer step over it."),
  CLEAR: tk("An empty window. Weighty as ever to the hand, and nothing at all to the light."),
  FLOAT: tk("A boat. I have watched a granite block ride the river like a duck. I shall not be believed."),
  DEVOURS: tk("The crocodile. It takes what enters, and is finished by the meal."),
  WALK: tk("A pair of legs. The statue walked. I record it without remark."),
  HOT: tk("A brazier. Hands off. Ice, water and timber all have their own opinion of it."),
  DEADLY: tk("The cobra. Let nothing that is I go near it. That includes myself."),
  GLOW: tk("The sun's disc. Sleeping crystals wake beside it."),
  COLD: tk("Not one of theirs. Six points, like frost on a window. The river stops to listen."),
  ECHO: tk("Not one of theirs. The word goes on being true a little after it is spoken."),
  TURN: tk("A coil of rope. Whatever its light passes through goes round a notch, with the sun. So does whatever it is shoved past."),
  UNTURN: tk("The same coil, wound the other way, and it does the same thing the other way."),
};
const COLORS: Color[] = ["red", "green", "blue", "magenta", "yellow", "cyan", "white"];
const INK = "#33210d", inkA = (a: number) => `rgba(60,38,14,${a})`;

/** The things of the chambers, in his words: only what a man sees on first looking. What they do, he finds out. */
// i18n-all: VYSE's notebook: a thing found in the chambers, as a short title, then what he made of it at first sight (Victorian, dry)
const ITEMS: [Kind, string, string][] = [
  ["stair", tk("The Stair"), tk("Steps going on into the dark. Where there is a stair, a gentleman climbs it.")],
  ["tablet", tk("Tablet"), tk("A slab of pale limestone, one figure cut in its face. Some bear pictures; some, their writing.")],
  ["crystal", tk("Crystal"), tk("A long cut gem in a gilt mount, coloured right through. There is a light in it, and it is not the sun's.")],
  ["rock", tk("Rock"), tk("A lump of fallen stone, rough and unremarkable. The masons were untidy.")],
  ["plate", tk("Plate"), tk("A gilded plate let flush into the floor, marked like a seal.")],
  ["gate", tk("Gate"), tk("A gate of gilded stakes, standing across the way.")],
  ["scarab", tk("Scarab"), tk("A beetle, green as a bottle and as big as my fist. I gave it room.")],
  ["door", tk("Door"), tk("A heavy door of timber, bound in bronze. No handle that I can find.")],
  ["mirror", tk("Mirror"), tk("A long glass of polished metal in a gilt frame. I straightened my collar in it.")],
  ["statue", tk("Statue"), tk("A king upon his throne, in stone. He looks one way only, and looks it hard.")],
  ["prism", tk("Prism"), tk("A wedge of clear glass, cut by a better glazier than any in London.")],
  ["combiner", tk("Glass"), tk("A clear glass of curious cut. I cannot say what the maker had in mind.")],
  ["splitter", tk("Glass"), tk("A clear glass of curious cut. I cannot say what the maker had in mind.")],
  ["filter", tk("Tinted Glass"), tk("A pane of tinted glass on a stand, like a piece of church window.")],
  ["water", tk("Water"), tk("Still water standing in the floor, dark and cold. How it came so high up I cannot think.")],
  ["coal", tk("Coal"), tk("A heap of coals, red at the heart. They give off a fair heat.")],
  ["wood", tk("Crate"), tk("A packing crate of good timber. Not ours: the joints are pegged, not nailed.")],
  ["steam", tk("Steam"), tk("A cloud of white vapour, hanging in the air.")],
  ["torch", tk("Lamp"), tk("A gilt lamp on a stone foot, burning steadily. I can find no oil in it.")],
  ["brazier", tk("Brazier"), tk("A bronze bowl of fire on three stout legs.")],
  ["eye", tk("The Eye"), tk("Their eye of Horus, cut in a stone. A well-drawn eye. I wish it would not look at me.")],
  ["barque", tk("Barque"), tk("A little gilded boat bearing the sun's disc, as in their paintings of the sun's voyage.")],
  ["well", tk("Well"), tk("A round black shaft in the floor, stars about its rim. I dropped a pebble and did not hear it land.")],
  ["walker", tk("Jackal"), tk("A jackal in black stone, ears pricked: their Anubis. A handsome piece.")],
  ["ice", tk("Ice"), tk("A block of ice. Ice! Here! I touched it to be sure.")],
  ["floe", tk("Floe"), tk("A raft of ice, floating.")],
  ["portal", tk("Portal"), tk("A ring of stone set in the floor, a green dark turning within it. I kept my hands to myself.")],
  ["sleeper", tk("Sleeper"), tk("One of their dead, bound in linen and standing upright. I raised my hat.")],
  ["sand", tk("Sand"), tk("A drift of fine sand blown in across the floor.")],
  ["stone", tk("Block"), tk("A dressed block of the pyramid's own stone, squared and smooth.")],
  ["apex", tk("Capstone"), tk("The very point of the pyramid, sheathed in gold, and cut with a mark I do not know.")],
];
const ORDER = ITEMS.map(([k]) => k);
/** Under the small pictures the names go without their article. */
// i18n: a thing's name under its small picture in the notebook, without "The"
const SHORT: Partial<Record<Kind, string>> = { stair: tk("Stair"), eye: tk("Eye") };
/** The verbs, as the notebook writes them under the colours (in lower case). */
// i18n: a verb of the light (the colour's meaning), in capitals; the notebook shows it in lower case beside its colour
const VERB_WORDS = [tk("IS"), tk("IS NOT"), tk("BECOMES"), tk("GIVES"), tk("PULSES"), tk("TAKES"), tk("MUST")];
const ICOLS = 6;
/** The pages before the order-of-things spreads: glyphs, things met with, and the scrapbook's two spreads. Then VYSE's
 *  front page, "How the world works" (FRONT), his key to the plates (KEY), then the murals, one spread to a page
 *  (MURALS on). */
const JOURNAL = 4, FRONT = JOURNAL, KEY = JOURNAL + 1, MURALS = JOURNAL + 2;
/** ?book=<n> numbers the spreads as they were before the front page came in (5 the first), so old links still work. */
const OLD_MURALS = 5;
/** The pages from MURALS on: each spread, and after a spread with an account, the leaf VYSE wrote it up on. */
// (only a spread whose account does not all fit on it has a leaf: what is painted decides, so the pages are counted afresh)
const leaves = () => SPREADS.flatMap((_, spread) => (placePage(spread).leaf.length ? [{ spread, leaf: false }, { spread, leaf: true }] : [{ spread, leaf: false }]));
/** The notebook page that shows a spread. */
const pageOf = (spread: number) => MURALS + leaves().findIndex((l) => l.spread === spread && !l.leaf);
/** The Apex: once it is cleared, the switch that shows the whole wall painted is there to use. */
const APEX = "F-1";
/** The order-of-things spreads keep their pictures between openings of the book. */
const journal = new Journal();
/** The switch that shows the whole wall painted, or this save's own progress: for a player who has climbed to the
 *  top, and for testing (every floor open). */
const showAllOffered = () => save.solved[APEX] !== undefined || !!save.openAll;
/** What the murals' window sees: the book below its headings, down to its foot (the switches hang below the book). */
const MURAL_AREA = { x: 0, y: 56, w: 940, h: 554 };
/** ?book=<page> | leaf<spread> | journal | turn | grammar | matter opens the notebook at once at that page: for screenshots. */
export function bookParam(): number | undefined {
  const q = typeof location !== "undefined" ? new URLSearchParams(location.search).get("book") : null;
  if (q === null) return undefined;
  // a number past the key is a spread (5 the first), as before the account leaves came in; leaf<n> is spread n's leaf
  if (/^\d+$/.test(q)) return +q >= OLD_MURALS ? pageOf(+q - OLD_MURALS) : +q;
  if (/^leaf\d+$/.test(q)) return pageOf(+q.slice(4)) + 1;
  if (q === "journal" || q === "front") return FRONT;
  if (q === "key") return KEY;
  const ch = chapterStart(q as Chapter);
  return ch >= 0 ? pageOf(ch) : 0;
}
/** The first spread holding fresh paint not yet looked at, as a page of the notebook, if there is one. */
export function freshPage(): number | undefined {
  const s = overridden() ? undefined : SLOTS.find((q) => isFilled(q.id) && !save.orderShown.includes(q.id));
  return s ? pageOf(s.spread) : undefined;
}

/** The things he has met: everything standing in a room he has solved, or in the room he stands in now. */
const metCache = { key: "", kinds: new Map<Kind, { e: Ent; room: string }>() };
function metItems(here?: { id: string; ents: Ent[] }): { kind: Kind; e: Ent; room: string }[] {
  const key = Object.keys(save.solved).sort().join(",") + "|" + (here?.id ?? "");
  if (metCache.key !== key) {
    const kinds = new Map<Kind, { e: Ent; room: string }>();
    for (const d of ALL_LEVELS) {
      if (save.solved[d.id] === undefined && d.id !== here?.id) continue;
      try { for (const e of buildState(d).ents) if (!kinds.has(e.kind)) kinds.set(e.kind, { e, room: d.name }); } catch { /* a room that will not build adds nothing */ }
    }
    metCache.key = key; metCache.kinds = kinds;
  }
  const kinds = new Map(metCache.kinds);
  // what the room has made since (steam off hot water, a floe) counts as met too
  for (const e of here?.ents ?? []) if (!e.dead && !kinds.has(e.kind)) kinds.set(e.kind, { e, room: ALL_LEVELS.find((d) => d.id === here!.id)?.name ?? "" });
  return ORDER.filter((k) => kinds.has(k)).map((kind) => ({ kind, ...kinds.get(kind)! }));
}

/** The thing as it stands in a room before anything has been said to it. */
function plain(e: Ent): Ent {
  const k = e.kind;
  return {
    id: 7, kind: k, x: 0, y: 0, dir: k === "mirror" ? 1 : 0, color: e.color, word: e.word, socket: e.socket, rail: e.rail, pivot: e.pivot, asleep: e.asleep,
    burning: k === "brazier", closed: k === "door" || k === "gate", props: k === "stair" ? Q.UP : k === "coal" ? Q.HOT : 0, neg: 0, given: 0,
  };
}
/** Draw one of his things, as it looks in the world. */
function drawItem(c: C, e: Ent, x: number, y: number, T: number, now: number, icon: boolean) {
  c.save(); drawEnt(c, plain(e), x, y, T, { t: now, alpha: c.globalAlpha, open: 0, still: 0, icon, shore: e.kind === "water" ? 0 : undefined }); c.restore();
}

export class Notebook {
  private i: number;
  private at = -1;
  private edit = false;
  private hits: { x: number; y: number; w: number; h: number; f: () => void }[] = [];
  private field: HTMLInputElement | null = null;
  /** 0 the glyphs, 1 the things met with, 2 and 3 the two spreads of the scrapbook, then the order of things. */
  private page = 0;
  private scrap = new Scrapbook();
  private j = 0;
  private items: { kind: Kind; e: Ent; room: string }[];

  /** A glyph or a thing taken out of the book and turned in the hands (A or Enter); B or Escape puts it back. */
  private viewer: Examine | null = null;
  private last = -1;
  /** The murals' zoom and pan (src/ui/mural-view.ts), and the hand on them. */
  private view = new MuralView(MURAL_AREA);
  private hand = new Gestures(this.view, { click: (x, y) => this.muralClick(x, y), swipe: (dx) => this.turnTo(Math.max(0, Math.min(this.pages - 1, this.page + (dx < 0 ? 1 : -1)))) });
  /** Takes the pointer, the wheel and the sticks while a mural is open (the app asks it first). */
  private owner: PointerOwner = {
    pointer: (kind, x, y, id, touch) => {
      if (kind !== "down") return this.hand.pointer(kind, x, y, id, touch);
      if (!this.mural || this.viewer) return false;
      const v = this.view.vp;
      if (x < v.x || x > v.x + v.w || y < v.y || y > v.y + v.h) return false;
      // a button over the murals' window (the turned-up corner) keeps its click
      if (this.hits.some((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)) return false;
      return this.hand.pointer(kind, x, y, id, touch);
    },
    wheel: (dy, x, y) => { if (!this.mural || this.viewer) return false; this.hand.wheel(dy, x, y); return true; },
    stick: (lx, ly, rx, ry, dt) => (!this.mural || this.viewer ? { left: false, right: false } : this.hand.stick(lx, ly, rx, ry, dt)),
  };

  constructor(private close: () => void, here?: { id: string; ents: Ent[] }, private alien = 0, page = 0) {
    this.i = Math.max(0, save.seen.length - 1); audio.sfx("page");
    this.items = metItems(here); this.j = Math.max(0, this.items.length - 1);
    this.page = Math.max(0, Math.min(this.pages - 1, page));
    refresh(); journal.opened();
  }
  /** How many pages (spreads) the book has. */
  private get pages() { return MURALS + leaves().length; }
  /** The spread a mural page shows, or whose account leaf it is. */
  private get sheet() { return this.page >= MURALS ? leaves()[this.page - MURALS] : undefined; }
  /** Is a zoomable mural open (not the key, not an account leaf)? */
  private get mural() { const l = this.sheet; return !!l && !l.leaf; }
  private get sign(): Sign | undefined { return this.page === 0 ? (save.seen[this.i] as Sign | undefined) : undefined; }
  private turnTo(p: number) { if (p === this.page) return; this.done(); this.scrap.unzoom(); this.page = p; this.view.home(true); this.stop = -1; finishWriting(); audio.sfx("page"); }

  private write() {
    if (!this.sign) return;
    this.edit = true;
    // on a touch screen the letters have to come from the system's own keyboard
    if (app.input !== "touch") return;
    const f = (this.field = document.createElement("input"));
    f.maxLength = 16; f.value = save.names[this.sign] ?? "";
    f.style.cssText = "position:fixed;left:10%;top:0;width:80%;opacity:0.01;font-size:16px";
    f.oninput = () => { if (this.sign) save.names[this.sign] = f.value; };
    f.onblur = () => this.done();
    f.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") f.blur(); };
    document.body.append(f); f.focus();
  }
  /** The chosen glyph (cut on a tablet) or thing met with, brought close in the viewer, as it stands before anything is said to it. */
  private examine() {
    const s = this.sign, it = this.page === 1 ? this.items[this.j] : undefined;
    if (!s && !it) return;
    this.done();
    const e = s ? plain({ kind: "tablet", word: s } as Ent) : plain(it!.e);
    const room = { segs: [], ents: [], sentences: [] } as unknown as State;
    this.viewer = new Examine({ kind: "ent", e }, { s: room, alien: this.alien, blank: !save.used.includes("VYSE") }, () => (this.viewer = null));
  }
  /** Put away without a sound: the scene is being left. */
  dispose() { this.viewer?.dispose(); this.viewer = null; this.done(); releasePointer(this.owner); }

  private done() { this.edit = false; storeSave(); const f = this.field; this.field = null; f?.remove(); }

  /** Letters go to the name being written, not to the game. */
  typing(e: KeyboardEvent): boolean {
    if (!this.edit || !this.sign) return false;
    const n = save.names[this.sign] ?? "";
    if (e.key === "Enter" || e.key === "Escape" || e.key === "Tab") { this.done(); audio.sfx("on"); }
    else if (e.key === "Backspace") save.names[this.sign] = n.slice(0, -1);
    else if (e.key.length === 1 && n.length < 16) save.names[this.sign] = n + e.key;
    return true;
  }
  key(code: string) {
    if (this.viewer) { if (code !== "KeyN") this.viewer.key(code); return; }
    // a picture opened large from the scrapbook: any key puts it back
    if (this.scrap.zoomed) { this.scrap.unzoom(); return; }
    if (this.page >= FRONT && this.muralKey(code)) return;
    if (this.page >= 2) {
      // the scrapbook's spreads and the order of things: left and right step between them, and back into the things met with
      if (code === "ArrowLeft" || code === "KeyA") { if (this.page === 2) { this.turnTo(1); this.j = Math.max(0, this.items.length - 1); } else this.turnTo(this.page - 1); return; }
      if (code === "ArrowRight" || code === "KeyD") { if (this.page < this.pages - 1) this.turnTo(this.page + 1); return; }
    }
    const n = this.page === 0 ? save.seen.length : this.items.length, row = this.page === 0 ? 4 : ICOLS;
    const go = (d: number) => {
      const at = this.page === 0 ? this.i : this.j, j = Math.round(clamp01((at + d) / Math.max(1, n - 1)) * Math.max(0, n - 1));
      if (j !== at) { if (this.page === 0) this.i = j; else this.j = j; audio.sfx("page"); }
      // stepping on past the last glyph opens the things met with, and back past the first thing returns to the glyphs
      else if (d === 1 && this.page === 0) { this.turnTo(1); this.j = 0; }
      else if (d === -1 && this.page === 1) { this.turnTo(0); this.i = Math.max(0, save.seen.length - 1); }
      // and on past the last thing met with, the scrapbook
      else if (d === 1 && this.page === 1) this.turnTo(2);
    };
    // a controller's LB opens the book and then turns back through it, so only the keyboard's N shuts it again: B does
    if (code === "Escape" || code === "KeyU" || (code === "KeyN" && app.input !== "pad")) { this.done(); audio.sfx("back"); releasePointer(this.owner); this.close(); }
    else if (code === "Tab" || code === "Examine" || code === "PageDown") this.turnTo((this.page + 1) % this.pages);
    else if (code === "PageUp") this.turnTo((this.page + this.pages - 1) % this.pages);
    else if (this.page >= 2) return;
    else if (code === "ArrowLeft" || code === "KeyA") go(-1);
    else if (code === "ArrowRight" || code === "KeyD") go(1);
    else if (code === "ArrowUp" || code === "KeyQ" || code === "KeyE" || code === "KeyW") go(-row);
    else if (code === "ArrowDown" || code === "KeyX" || code === "KeyZ") go(row);
    else if (code === "Enter" || code === "Space") this.examine();
  }
  click(x: number, y: number) {
    if (this.viewer) { this.viewer.click(x, y); return; }
    if (this.scrap.zoomed) { this.scrap.unzoom(); return; }
    for (const h of this.hits) if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { h.f(); return; }
    if (this.page >= 2 && this.page < JOURNAL && this.scrap.click(x, y)) return;
    if (this.page >= MURALS && finishWriting()) return;
    if (this.edit) this.done();
  }

  draw(c: C, w: number, h: number, now: number) {
    if (this.at < 0) this.at = now;
    // the book always fits: on a tall screen it simply gets smaller
    const u = Math.min(w / 1010, h / 680), k = ease((now - this.at) / 0.35);
    const W = u * 940, H = u * 610, x0 = w / 2 - W / 2, y0 = h / 2 - H / 2 + (1 - k) * u * 60;
    this.hits = [{ x: x0 + W - u * 52, y: y0, w: u * 52, h: u * 52, f: () => this.key("Escape") }];
    c.save();
    c.fillStyle = `rgba(5,5,10,${0.72 * k})`; c.fillRect(0, 0, w, h); c.globalAlpha = k;
    c.fillStyle = "#3a2013"; c.beginPath(); c.roundRect(x0 - u * 14, y0 - u * 14, W + u * 28, H + u * 28, u * 16); c.fill();
    c.strokeStyle = rgba(GOLD, 0.4); c.lineWidth = u * 1.5; c.stroke();
    const g = c.createLinearGradient(x0, 0, x0 + W, 0);
    for (const [p, q] of [[0, "#efe0bd"], [0.47, "#f5e9cc"], [0.5, "#c9b488"], [0.53, "#f5e9cc"], [1, "#e9d8b0"]] as const) g.addColorStop(p, q);
    c.fillStyle = g; c.fillRect(x0, y0, W, H);
    c.strokeStyle = "rgba(90,60,25,0.13)"; c.lineWidth = 1;
    for (let y = y0 + u * 74; y < y0 + H - u * 20; y += u * 26) { c.beginPath(); c.moveTo(x0 + u * 24, y); c.lineTo(x0 + W - u * 24, y); c.stroke(); }
    const text = (s: string, x: number, y: number, size: number, col: string) => { c.font = `italic 500 ${u * size}px ${FONT_TEXT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = col; c.fillText(s, x, y); };
    // the three parts of the book, each headed in capitals: the one open is inked and ruled under, the others faint
    // i18n: the notebook's three sections, as headings in capitals: the hieroglyphs met, the things met, and the scrapbook kept at the back
    ([[upper(t("Glyphs")), x0 + W * 0.08, W * 0.12, 0], [upper(t("Items met with")), x0 + W * 0.255, W * 0.15, 1], [upper(t("Scrapbook")), x0 + W * 0.43, W * 0.12, 2]] as const).forEach(([title, tx, mw, p]) => {
      const on = this.page < JOURNAL && p === Math.min(2, this.page);
      c.textBaseline = "middle"; c.textAlign = "center"; c.font = `600 ${u * 17}px ${FONT_DISPLAY}`; c.fillStyle = on ? INK : inkA(0.5);
      const tw = spaced(c, title, tx, y0 + u * 38, u * 3 * fit(c, title, mw, u * 3));
      if (on) { c.strokeStyle = "rgba(184,69,47,0.75)"; c.lineWidth = u * 1.6; c.beginPath(); c.moveTo(tx - tw / 2, y0 + u * 52); c.lineTo(tx + tw / 2, y0 + u * 52); c.stroke(); }
      this.hits.push({ x: tx - tw / 2 - u * 12, y: y0 + u * 14, w: tw + u * 24, h: u * 48, f: () => this.turnTo(p) });
    });
    c.fillStyle = inkA(0.3);
    for (const dx of [0.163, 0.347, 0.527]) { c.beginPath(); c.arc(x0 + W * dx, y0 + u * 38, u * 2.4, 0, 6.283); c.fill(); }
    this.tabs(c, u, x0, y0, W, now);
    if (this.mural) this.drawMural(c, u, x0, y0, now);
    else if (this.sheet) drawAccount(c, u, x0, y0, this.sheet.spread, now, debugOn() || overridden());
    else if (this.page === KEY) drawKey(c, u, x0, y0, debugOn() || overridden());
    else if (this.page === FRONT) drawFront(c, u, x0, y0);
    if (this.page >= FRONT) this.switches(c, u, x0, y0, W, H);
    else if (this.page >= 2 && this.page < JOURNAL) this.scrap.draw(c, u, x0, y0, W, H, now, this.page - 2);
    else if (this.page === 1) this.drawItems(c, u, x0, y0, W, H, now, text);
    else this.drawGlyphs(c, u, x0, y0, W, H, now, text);
    this.corner(c, u, x0, y0, W, H, now);
    text("×", x0 + W - u * 26, y0 + u * 26, 32, INK);
    c.restore();
    this.scrap.overlay(c, w, h, now);
    const dt = this.last < 0 ? 0.016 : Math.min(0.05, Math.max(0, now - this.last)); this.last = now;
    this.viewer?.draw(c, w, h, now, dt);
  }

  /** One mural spread through its window: zoomed and panned (src/ui/mural-view.ts), drawn at the zoomed size. */
  private drawMural(c: C, u: number, x0: number, y0: number, now: number) {
    const spread = this.sheet!.spread, dt = this.last < 0 ? 0.016 : Math.min(0.05, Math.max(0, now - this.last));
    this.view.setViewport({ x: x0 + MURAL_AREA.x * u, y: y0 + MURAL_AREA.y * u, w: MURAL_AREA.w * u, h: MURAL_AREA.h * u });
    this.view.update(dt);
    claimPointer(this.owner);
    const v = this.view.view(), vp = this.view.vp, S = v.s, X0 = vp.x - v.ox * S, Y0 = vp.y - v.oy * S;
    const zoomed = this.view.zoomed;
    c.save();
    if (zoomed) { c.beginPath(); c.rect(vp.x, vp.y, vp.w, vp.h); c.clip(); c.fillStyle = "#e9dcbc"; c.fillRect(vp.x, vp.y, vp.w, vp.h); }
    journal.draw(c, zoomed ? S : u, zoomed ? X0 : x0, zoomed ? Y0 : y0, now, spread, { base: u, clip: vp, settled: !this.view.moving });
    c.restore();
    if (zoomed) { c.strokeStyle = "rgba(90,60,25,0.35)"; c.lineWidth = Math.max(1, u); c.strokeRect(vp.x, vp.y, vp.w, vp.h); }
  }
  /** Which stop of the spread is framed (journal.frames), or -1 at the whole spread. Stepping counts from it, so it
   *  goes through every panel in reading order whatever is nearest the middle. */
  private stop = -1;
  private frame(i: number) {
    const fs = journal.frames(this.sheet!.spread);
    if (i < 0 || i >= fs.length) { this.stop = -1; this.view.home(); audio.sfx("back"); return; }
    this.stop = i; this.view.frameRect(fs[i].rect, this.view.vp.h * 0.04); audio.sfx("page");
  }
  /** A click (not a drag) on the murals: on a panel or on its notes, frame it; on the one already framed, or on
   *  nothing, back to the whole spread. */
  private muralClick(x: number, y: number) {
    if (finishWriting()) return;
    const [bx, by] = this.view.toContent(x, y), i = journal.frameAt(this.sheet!.spread, bx, by);
    this.frame(i < 0 || (this.view.zoomed && i === this.stop) ? -1 : i);
  }
  /** The murals' own keys: zoom, pan, step from panel to panel, the notes and show-all switches. True if it was one.
   *  Escape (or B) comes back to the whole spread first; only from there does it shut the book. */
  private muralKey(code: string): boolean {
    const mural = this.mural, zoomed = mural && this.view.zoomed, vp = this.view.vp;
    if (mural && finishWriting() && !["Escape", "Tab", "PageDown", "PageUp", "KeyN", "Examine"].includes(code)) return true;
    if (code === "Notes") { setNotes(!notesOn()); journal.reset(); storeSave(); audio.sfx(notesOn() ? "on" : "off"); return true; }
    if (code === "Clear") { if (showAllOffered()) this.toggleDebug(); return true; }
    if (!mural) return false;
    if (code === "ZoomIn") { this.view.zoomBy(1.5); return true; }
    if (code === "ZoomOut") { this.view.zoomBy(1 / 1.5); if (!this.view.zoomed) this.stop = -1; return true; }
    // A or Enter at the whole spread: in to its first panel
    if (!zoomed) { this.stop = -1; if (code === "Enter" || code === "Space") { this.frame(0); return true; } return false; }
    if (code === "Escape" || code === "KeyU") { this.frame(-1); return true; }
    if (code === "Tab" || code === "PageDown" || code === "Examine" || code === "Enter" || code === "Space") { this.frame(this.stop + 1); return true; }
    if (code === "PageUp") { this.frame(this.stop - 1); return true; }
    const pan: Record<string, [number, number]> = { ArrowLeft: [1, 0], KeyA: [1, 0], ArrowRight: [-1, 0], KeyD: [-1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] };
    if (pan[code]) { this.view.panBy(pan[code][0] * vp.w * 0.22, pan[code][1] * vp.h * 0.22, true); return true; }
    return false;
  }

  /** The switches, in a row below the book so the pages' feet stay free for VYSE's writing, each with its key:
   *  show all (once the Apex is cleared, or with every floor open), his notes on or off, how to zoom and pan the
   *  murals, and the way on to the next page. All in one size: none is shrunk to fit. */
  private switches(c: C, u: number, x0: number, y0: number, W: number, H: number) {
    const dev = app.input === "touch" ? null : (app.input as "pad" | "keys");
    const key = (id: string) => (dev ? short(dev, id) : "");
    const lead = (id: string) => (key(id) ? key(id) + "  " : "");
    const chips: { label: string; on: boolean; f: () => void }[] = [];
    // i18n: a switch under the notebook's murals: show every mural painted, whatever has been seen; and, while on, the way back
    if (showAllOffered()) chips.push({ label: lead("clear") + (debugOn() ? upper(t("Showing all  ·  back to my progress")) : upper(t("Show all"))), on: debugOn(), f: () => this.toggleDebug() });
    // i18n: a switch under the notebook's murals: VYSE's handwritten notes shown on them, or the bare paintings
    chips.push({ label: lead("notes") + upper(notesOn() ? t("Notes on") : t("Notes off")), on: notesOn(), f: () => this.muralKey("Notes") });
    if (this.mural) {
      // how to zoom and pan, for the device in hand: a hint, and itself a way in or back out
      const zk = dev ? `${key("zoomin")} ${key("zoomout")}` : "";
      const z = this.view.zoomed;
      // i18n: a hint under the notebook's murals, after the keys that do it: zoom in and out; while zoomed, also pan with the stick or arrows, step to the next panel, and go back
      const hint = !dev ? upper(t(z ? "Pinch to zoom  ·  drag to look round" : "Pinch or tap a panel to zoom"))
        : dev === "pad" ? (z ? `${zk}  ${upper(t("Zoom"))}  ·  ${upper(t("LS look round"))}  ·  ${key("page")}  ${upper(t("Next panel"))}` : `${zk}  ${upper(t("Zoom"))}  ·  ${key("confirm")}  ${upper(t("Look closer"))}`)
        : (z ? `${zk}  ${upper(t("Zoom"))}  ·  ${upper(t("Arrows look round"))}  ·  ${key("page")}  ${upper(t("Next panel"))}` : `${zk}  ${upper(t("Zoom"))}  ·  ${upper(t("Wheel or click a panel"))}`);
      chips.push({ label: hint, on: false, f: () => this.frame(z ? -1 : 0) });
    }
    // the way on, which the turned-up corner says on the other pages (here the page's foot is VYSE's)
    if (this.page < this.pages - 1) chips.push({ label: (dev ? key("page") + "  " : "") + "▸", on: false, f: () => this.turnTo(this.page + 1) });
    // in a clean row under the book, clear of its cover (which runs 14 units past the page)
    const y = y0 + H + u * 17.5, h = u * 15, gap = u * 8;
    c.save();
    c.textBaseline = "middle"; c.textAlign = "center"; c.font = `600 ${u * 10}px ${FONT_DISPLAY}`;
    const ws = chips.map((q) => c.measureText(q.label).width + u * 22);
    let x = x0 + W / 2 - (ws.reduce((a, b) => a + b, 0) + gap * (chips.length - 1)) / 2;
    chips.forEach((q, i) => {
      c.fillStyle = q.on ? "#e7cf8e" : "#e9d8b0"; c.beginPath(); c.roundRect(x, y, ws[i], h, u * 5); c.fill();
      c.strokeStyle = "rgba(120,85,30,0.6)"; c.lineWidth = Math.max(1, u * 0.8); c.stroke();
      c.fillStyle = INK; c.fillText(q.label, x + ws[i] / 2, y + h / 2);
      this.hits.push({ x, y: y - u * 2, w: ws[i], h: h + u * 4, f: q.f });
      x += ws[i] + gap;
    });
    c.restore();
  }
  private toggleDebug() { setDebug(!debugOn()); journal.reset(); audio.sfx(debugOn() ? "on" : "off"); }

  /** A turned-up corner says the book goes on: on the right while there are pages to come, on the left at the back of the book.
   *  It can be clicked, and the key that turns the page is written beside it. */
  private corner(c: C, u: number, x0: number, y0: number, W: number, H: number, now: number) {
    const fwd = this.page < this.pages - 1, sx = fwd ? -1 : 1, cx = fwd ? x0 + W : x0, cy = y0 + H;
    const cs = u * (40 + 4 * Math.sin(now * 2.4));
    // the corner folded back: the cover shows where it was, the back of the paper lies over the page
    c.fillStyle = "#3a2013"; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + sx * cs, cy); c.lineTo(cx, cy - cs); c.closePath(); c.fill();
    c.save(); c.shadowColor = "rgba(40,20,5,0.35)"; c.shadowBlur = u * 8; c.shadowOffsetX = sx * u * 2; c.shadowOffsetY = -u * 2;
    const g = c.createLinearGradient(cx, cy, cx + sx * cs, cy - cs); g.addColorStop(0, "#c9b07e"); g.addColorStop(1, "#ead9b0");
    c.fillStyle = g; c.beginPath(); c.moveTo(cx + sx * cs, cy); c.lineTo(cx, cy - cs); c.lineTo(cx + sx * cs, cy - cs); c.closePath(); c.fill(); c.restore();
    c.strokeStyle = "rgba(90,60,25,0.45)"; c.lineWidth = Math.max(1, u * 0.9); c.beginPath(); c.moveTo(cx + sx * cs, cy); c.lineTo(cx, cy - cs); c.stroke();
    // beside it: where it leads, and the key for it on this device
    // the menus' own page key (RB on a controller), in a chamber as on the map
    const ids = ["page"];
    const key = app.input === "touch" ? "" : ids.map((id) => short(app.input as "pad" | "keys", id)).filter(Boolean).join(" / ") || (app.input === "keys" ? t("PG DN") : "");
    // past the scrapbook the book has no words: only the way on
    const label = fwd ? (this.page < 3 ? upper(t(this.page === 0 ? "Items met with" : "Scrapbook")) + "  ▸" : "▸") : "◂  " + upper(t("Glyphs"));
    c.textBaseline = "middle"; c.font = `600 ${u * 12}px ${FONT_DISPLAY}`;
    const lw = c.measureText(label).width + label.length * u * 1.6;
    c.font = `700 ${u * 11}px ${FONT_DISPLAY}`;
    const kw = key ? c.measureText(key).width + key.length * u * 1.2 + u * 14 : 0;
    const y = cy - u * 22, gap = u * 10, total = lw + (kw ? kw + gap : 0);
    let x = fwd ? cx - u * 58 - total : cx + u * 58;
    this.hits.push({ x: Math.min(x, cx) - u * 6, y: cy - u * 58, w: total + u * 64, h: u * 58, f: () => this.turnTo((this.page + 1) % this.pages) });
    const draw = (s: string, size: number, weight: number, sp: number) => { c.font = `${weight} ${u * size}px ${FONT_DISPLAY}`; c.textAlign = "left"; c.fillStyle = inkA(0.78); spaced(c, s, x + (c.measureText(s).width + s.length * u * sp) / 2, y + u * 0.5, u * sp); };
    const chip = () => {
      c.strokeStyle = inkA(0.5); c.lineWidth = Math.max(1, u * 1); c.beginPath(); c.roundRect(x, y - u * 10, kw, u * 20, u * 3.5); c.stroke();
      c.save(); x += u * 7; draw(key, 11, 700, 1.2); c.restore(); x += kw - u * 7 + gap;
    };
    // on the plates the foot of the page is VYSE's: the way on is a tab below the book (switches())
    if (this.page >= FRONT) return;
    // the wordless way on is a larger arrowhead
    const size = label === "▸" ? 22 : 12;
    if (fwd) { if (kw) chip(); draw(label, size, 600, 1.6); }
    else { draw(label, 12, 600, 1.6); x += lw + gap; if (kw) chip(); }
  }

  /** The order of things in the headings: no word, three small painted signs, one for each part (the turn, the
   *  grammar, matter); the one open is ruled under in red, and a dot of fresh paint shows on a part not yet looked at. */
  private tabs(c: C, u: number, x0: number, y0: number, W: number, now: number) {
    // the murals at the back, each by name, set like the book's other headings
    // i18n: the notebook's mural chapters, as headings in capitals: the order of a turn, who wins among the coloured sentences, and how things react to heat and cold
    const parts: [Chapter, string][] = [["turn", upper(t("The turn"))], ["grammar", upper(t("The grammar"))], ["matter", upper(t("Matter"))]];
    const open = this.sheet ? SPREADS[this.sheet.spread].chapter : this.page === KEY || this.page === FRONT ? "turn" : null;
    // one size for all three, as large as fits between the scrapbook's heading and the close button
    const x1 = x0 + W - u * 56, xs = x0 + W * 0.535, gapW = u * 26, cy = y0 + u * 38;
    const width = (k: number) => { c.font = `600 ${u * 15 * k}px ${FONT_DISPLAY}`; return parts.map(([, s]) => c.measureText(s).width + [...s].length * u * 2.4 * k); };
    const k = Math.min(1, (x1 - xs - gapW * (parts.length - 1)) / width(1).reduce((a, b) => a + b, 0));
    const ws = width(k);
    let at = xs + (x1 - xs - ws.reduce((a, b) => a + b, 0) - gapW * (parts.length - 1)) / 2;
    parts.forEach(([ch, title], i) => {
      const start = chapterStart(ch);
      const cx = at + ws[i] / 2, span = ws[i] + gapW;
      at += ws[i] + gapW;
      if (start < 0) return;
      const on = open === ch;
      c.textBaseline = "middle"; c.textAlign = "center"; c.font = `600 ${u * 15 * k}px ${FONT_DISPLAY}`; c.fillStyle = on ? INK : inkA(0.5);
      const tw = spaced(c, title, cx, cy, u * 2.4 * k);
      if (on) { c.strokeStyle = "rgba(184,69,47,0.75)"; c.lineWidth = u * 1.6; c.beginPath(); c.moveTo(cx - tw / 2, y0 + u * 52); c.lineTo(cx + tw / 2, y0 + u * 52); c.stroke(); }
      if (!overridden() && SLOTS.some((s) => s.chapter === ch && isFilled(s.id) && !save.orderShown.includes(s.id))) {
        c.fillStyle = "#ff8a5a"; c.beginPath(); c.arc(cx + tw / 2 + u * 6, cy - u * 9, u * (3 + 0.6 * Math.sin(now * 4)), 0, 6.283); c.fill();
      }
      if (i) { c.fillStyle = inkA(0.3); c.beginPath(); c.arc(cx - ws[i] / 2 - gapW / 2, cy, u * 2.4, 0, 6.283); c.fill(); }
      this.hits.push({ x: cx - span / 2, y: y0 + u * 14, w: span, h: u * 48, f: () => this.turnTo(pageOf(start)) });
    });
  }

  private drawGlyphs(c: C, u: number, x0: number, y0: number, W: number, H: number, now: number, text: (s: string, x: number, y: number, size: number, col: string) => void) {
    save.seen.forEach((s, i) => {
      const cx = x0 + u * 78 + (i % 4) * u * 104, cy = y0 + u * 112 + Math.floor(i / 4) * u * 104;
      this.hits.push({ x: cx - u * 48, y: cy - u * 48, w: u * 96, h: u * 100, f: () => { this.done(); this.i = i; audio.sfx("page"); } });
      if (i === this.i) { c.fillStyle = "rgba(184,69,47,0.14)"; c.beginPath(); c.arc(cx, cy, u * 46, 0, 6.283); c.fill(); c.strokeStyle = "rgba(184,69,47,0.6)"; c.lineWidth = u * 2; c.stroke(); }
      drawSign(c, s as Sign, cx, cy - u * 5, u * 46, INK);
      text(save.names[s] || "?", cx, cy + u * 38, 17, inkA(0.8));
    });
    // the colours he has used, each by its own mark
    const cols = COLORS.filter((q) => save.used.includes("verb:" + q));
    cols.forEach((q, i) => {
      const x = x0 + u * 36 + (i % 4) * u * 106, y = y0 + H - u * (cols.length > 4 ? 66 : 36) + Math.floor(i / 4) * u * 32;
      c.fillStyle = "#1b1521"; c.fillRect(x, y - u * 9, u * 36, u * 18); verbBar(c, x, y, u * 36, u * 12, q, now);
      const verb = lower(t(VERB[q]));
      c.font = `italic 500 ${u * 15}px ${FONT_TEXT}`;
      text(verb, x + u * 70, y, 15 * fit(c, verb, u * 66), inkA(0.85));
    });

    const s = this.sign, px = x0 + W * 0.75;
    if (s) {
      const used = save.used.includes(s), n = save.names[s] ?? "", by = y0 + u * 402;
      face(c, s, px, y0 + u * 120, u * 190, now, { flat: true });
      if (used) drawScene(c, s, px, y0 + u * 292, u * 360, u * 140, now);
      else {
        c.setLineDash([u * 5, u * 6]); c.strokeStyle = inkA(0.4); c.lineWidth = u * 1.4; c.strokeRect(px - u * 150, y0 + u * 232, u * 300, u * 120); c.setLineDash([]);
        // i18n: in the notebook, where a picture of what a glyph does will go once it has been seen to work
        text(t("Not yet seen at work"), px, y0 + u * 292, 20, inkA(0.55));
      }
      this.hits.push({ x: px - u * 160, y: by - u * 30, w: u * 320, h: u * 60, f: () => this.write() });
      c.strokeStyle = this.edit ? "#b8452f" : inkA(0.45); c.lineWidth = u * 1.6; c.beginPath(); c.moveTo(px - u * 150, by + u * 20); c.lineTo(px + u * 150, by + u * 20); c.stroke();
      // i18n: where the player writes their own name for a glyph (VYSE speaking)
      text(n + (this.edit && now % 1 < 0.55 ? "|" : "") || (this.edit ? "" : t("I call it…")), px, by, 28, n || this.edit ? "#5a1c08" : inkA(0.45));
      if (used) { text("", px, 0, 21, INK); wrap(c, t(READING[s]), px, y0 + u * 462, W * 0.4, u * 26); }
    } else text(t("Nothing yet to record."), px, y0 + H / 2, 22, inkA(0.6));  // i18n: an empty page of the notebook
  }

  /** The things met with: a grid of small pictures, and the one chosen drawn large, with what he made of it. */
  private drawItems(c: C, u: number, x0: number, y0: number, W: number, H: number, now: number, text: (s: string, x: number, y: number, size: number, col: string) => void) {
    const NOTE = new Map(ITEMS.map(([k, n, d]) => [k, [n, d]]));
    this.items.forEach((it, i) => {
      const cx = x0 + W * 0.25 + ((i % ICOLS) - (ICOLS - 1) / 2) * u * 74, cy = y0 + u * 108 + Math.floor(i / ICOLS) * u * 92;
      this.hits.push({ x: cx - u * 36, y: cy - u * 40, w: u * 72, h: u * 88, f: () => { this.j = i; audio.sfx("page"); } });
      if (i === this.j) { c.fillStyle = "rgba(184,69,47,0.14)"; c.beginPath(); c.arc(cx, cy, u * 35, 0, 6.283); c.fill(); c.strokeStyle = "rgba(184,69,47,0.6)"; c.lineWidth = u * 2; c.stroke(); }
      drawItem(c, it.e, cx, cy - u * 2, u * 46, now, true);
      const small = t(SHORT[it.kind] ?? NOTE.get(it.kind)![0]);
      c.font = `italic 500 ${u * 15}px ${FONT_TEXT}`;
      text(small, cx, cy + u * 36, 15 * fit(c, small, u * 72), inkA(0.8));
    });
    const it = this.items[this.j], px = x0 + W * 0.75;
    if (!it) { text(t("Nothing yet to record."), px, y0 + H / 2, 22, inkA(0.6)); return; }
    const [name, note] = NOTE.get(it.kind)!;
    // the thing drawn large, as it stands in the chamber: a hex of floor stone pasted in like a print
    const py = y0 + u * 168, R = u * 118;
    c.save();
    c.shadowColor = "rgba(40,24,8,0.35)"; c.shadowBlur = u * 14; c.shadowOffsetY = u * 4;
    c.beginPath(); hexPath(c, px, py, R * Math.sqrt(3)); c.fillStyle = "#16121c"; c.fill();
    c.restore();
    c.save(); c.beginPath(); hexPath(c, px, py, R * Math.sqrt(3)); c.clip();
    const fl = c.createRadialGradient(px - R * 0.2, py - R * 0.35, R * 0.1, px, py, R * 1.1);
    fl.addColorStop(0, "#4a3d36"); fl.addColorStop(0.6, "#2b2229"); fl.addColorStop(1, "#141018");
    c.fillStyle = fl; c.fillRect(px - R, py - R, R * 2, R * 2);
    // the joints of the floor
    c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = u * 1.2;
    for (const [ax, ay] of [[-1, -0.5], [1, -0.5], [0, 1]]) { c.beginPath(); c.moveTo(px, py + R * 0.08); c.lineTo(px + ax * R * 0.87, py + R * 0.08 + ay * R); c.stroke(); }
    drawItem(c, it.e, px, py + R * 0.04, R * 1.02, now, false);
    c.restore();
    c.beginPath(); hexPath(c, px, py, R * Math.sqrt(3)); c.strokeStyle = rgba(GOLD, 0.55); c.lineWidth = u * 2; c.stroke();
    c.beginPath(); hexPath(c, px, py, (R + u * 7) * Math.sqrt(3)); c.strokeStyle = inkA(0.35); c.lineWidth = u * 1; c.stroke();
    c.textBaseline = "middle"; c.textAlign = "center"; c.fillStyle = INK; c.font = `600 ${u * 24}px ${FONT_DISPLAY}`;
    const title = upper(t(name));
    spaced(c, title, px, y0 + u * 338, u * 3 * fit(c, title, W * 0.44, u * 3));
    // i18n: under a thing's name in the notebook: {room} is a room name
    const met = it.room ? t("first met with in {room}", { room: t(it.room) }) : "";
    c.font = `italic 500 ${u * 17}px ${FONT_TEXT}`;
    text(met, px, y0 + u * 370, 17 * fit(c, met, W * 0.44), inkA(0.6));
    c.fillStyle = INK; c.font = `italic 500 ${u * 21}px ${FONT_TEXT}`; wrap(c, t(note), px, y0 + u * 430, W * 0.4, u * 26);
  }
}

/** The small painted sign for each part of the order of things: a procession of three striding toward an
 *  arrowhead (the turn), a stack of courses with a white one on top (the grammar), a flame over water (matter). */
function emblem(c: C, ch: Chapter, x: number, y: number, u: number) {
  c.save(); c.lineWidth = Math.max(1, u * 1.1); c.strokeStyle = PAINT.black; c.lineJoin = "round";
  if (ch === "turn") {
    for (let i = 0; i < 3; i++) { c.fillStyle = [PAINT.red, PAINT.ochre, PAINT.blue][i]; c.fillRect(x - u * 15 + i * u * 8, y - u * 7, u * 5, u * 14); c.strokeRect(x - u * 15 + i * u * 8, y - u * 7, u * 5, u * 14); }
    c.fillStyle = PAINT.red; c.beginPath(); c.moveTo(x + u * 9, y - u * 7); c.lineTo(x + u * 17, y); c.lineTo(x + u * 9, y + u * 7); c.closePath(); c.fill(); c.stroke();
  } else if (ch === "grammar") {
    const cols = [PAINT.ochre, "#d84a3a", "#4caa48", "#f4ecd8"];
    cols.forEach((col, i) => { const w = u * (30 - i * 5), yy = y + u * 8 - (i + 1) * u * 4.6; c.fillStyle = col; c.fillRect(x - w / 2, yy, w, u * 4.6); c.strokeRect(x - w / 2, yy, w, u * 4.6); });
  } else {
    c.fillStyle = PAINT.blue; c.beginPath(); c.moveTo(x - u * 14, y + u * 3); for (let i = 0; i <= 4; i++) c.quadraticCurveTo(x - u * 14 + (i + 0.5) * u * 7, y + u * (i % 2 ? 6 : 0), x - u * 14 + (i + 1) * u * 7, y + u * 3); c.lineTo(x + u * 21, y + u * 9); c.lineTo(x - u * 14, y + u * 9); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#e8742a"; c.beginPath(); c.moveTo(x, y - u * 12); c.quadraticCurveTo(x + u * 8, y - u * 3, x, y + u * 1); c.quadraticCurveTo(x - u * 8, y - u * 3, x, y - u * 12); c.fill(); c.stroke();
  }
  c.restore();
}

function wrap(c: C, text: string, x: number, y: number, w: number, lh: number) {
  for (const line of wrapLines(c, text, w)) { c.fillText(line, x, y); y += lh; }
}

/** Every new sign in a room goes in the book the first time he sees it. */
export function meet(words: string[]): boolean {
  let fresh = false;
  for (const s of SIGNS) if (words.includes(s) && !save.seen.includes(s)) { save.seen.push(s); fresh = true; }
  if (fresh) storeSave();
  return fresh;
}

/** A tablet lifted off the floor and turned in the hand. The back stays blank until the sign has been seen to work. */
export class Turned {
  private at = -1;
  private flip = 0;
  private to = 0;
  constructor(private word: string, private close: () => void) { audio.sfx("page"); }
  key(code: string) { if (code === "Escape" || code === "KeyU") { audio.sfx("back"); this.close(); } else this.turn(); }
  click(_x: number, _y: number) { this.turn(); }
  private turn() { if (this.to) { audio.sfx("back"); this.close(); } else { this.to = 1; audio.sfx("page"); } }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    if (this.at < 0) this.at = now;
    const k = ease((now - this.at) / 0.3), T = Math.min(w, h) * 0.62 * (0.6 + 0.4 * k);
    this.flip += (this.to - this.flip) * Math.min(1, dt * 7);
    const a = this.flip * Math.PI, s = this.word as Sign;
    c.save();
    c.fillStyle = `rgba(5,5,10,${0.75 * k})`; c.fillRect(0, 0, w, h); c.globalAlpha = clamp01(k);
    c.translate(w / 2, h / 2 + Math.sin(now * 1.3) * T * 0.01); c.scale(Math.max(0.02, Math.abs(Math.cos(a))), 1);
    if (Math.cos(a) > 0) face(c, this.word, 0, 0, T, now, { blank: !save.used.includes("VYSE") });
    else {
      c.fillStyle = "#24170b"; c.beginPath(); c.roundRect(-T * 0.36, -T * 0.38, T * 0.72, T * 0.8, T * 0.09); c.fill();
      c.fillStyle = "#d9c08d"; c.beginPath(); c.roundRect(-T * 0.35, -T * 0.37, T * 0.7, T * 0.74, T * 0.08); c.fill();
      if (SIGNS.includes(s) && save.used.includes(s)) drawScene(c, s, 0, 0, T * 0.62, T * 0.5, now);
      else { c.strokeStyle = "rgba(80,50,20,0.25)"; c.lineWidth = T * 0.005; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-T * 0.28 + i * T * 0.065, -T * 0.3); c.lineTo(-T * 0.31 + i * T * 0.07, T * 0.3); c.stroke(); } }
    }
    c.restore();
  }
}
