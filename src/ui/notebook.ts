// VYSE's field notebook: every glyph he has met, what it was seen to do, and what it is called; and every
// thing he has met in the chambers, as it looked to him.
import { teaRing } from "../render/eggs";
import { teaStain } from "./eggs";
import { app } from "../app";
import { audio } from "../audio/audio";
import { buildState } from "../core/level";
import { GRILLE, type Ent, type State } from "../core/sim";
import { Color, Kind, Q, SIGNS, Sign, VERB } from "../core/words";
import { ALL_LEVELS } from "../levels";
import { drawSign, face, hexPath } from "../render/pieces";
import { verbBar } from "../render/room";
import { drawScene } from "../render/scenes";
import { drawEnt } from "../render/sprites";
import { grating } from "../render/stone";
import { FONT_DISPLAY, FONT_TEXT, GOLD, rgba } from "../render/theme";
import { save, storeSave } from "../save";
import { C, clamp01, ease, fit, spaced, wrapLines } from "./common";
import { lang, lower, t, tk, upper } from "../i18n";
import { short } from "../input";
import { Scrapbook } from "./scrapbook";
import { Examine } from "./examine";
import { Gestures, MuralView, PointerOwner, claimPointer, releasePointer } from "./mural-view";
import { drawRules, lettering, rulesFresh, rulesSpreads, drawPen, knowsTablet, knowsThing, LAMP_PEN, penLines } from "./rules";
import { devNotebook, isDevBuild } from "../devmode";

/** The signs the book shows: those met, or (Developer menu) every one. Read only: the save is never written for it. */
const seenSigns = (): readonly string[] => (devNotebook() ? everySign() : save.seen);
let allSigns: string[] | null = null;
/** Every sign the rooms show, in the order a player meets them climbing the pyramid. */
function everySign(): string[] {
  if (allSigns) return allSigns;
  const out: string[] = [];
  for (const d of ALL_LEVELS) {
    let words: string[] = [];
    try { const s = buildState(d); words = [...s.ents.map((e) => e.word ?? ""), ...s.carved.map((r) => r.obj)]; } catch { /* a room that will not build shows nothing */ }
    for (const w of words) if ((SIGNS as readonly string[]).includes(w) && !out.includes(w)) out.push(w);
  }
  return (allSigns = out);
}
const usedSign = (s: string) => devNotebook() || save.used.includes(s);

/** His own reading, written only after the sign has helped him out of a room. */
// i18n-all: VYSE's notebook (1837; a Victorian gentleman explorer, dry and wry): his reading of an Egyptian hieroglyph once he has seen it work. "I" is the sign for the self (the player)
const READING: Record<Sign, string> = {
  I: tk("A seated man. Myself, I had supposed; yet it sits quite as well upon a beetle. Whoever wears it goes where I would go."),
  PUSH: tk("A hand. What it touches will be shoved, and no complaint from the masonry."),
  STOP: tk("A raised hand. What is told to stop stays where it is, whoever pushes. I have been told it myself, and could not lift a boot."),
  OPEN: tk("A chain, parted in the middle. Where it is said, the stair drops its own, and up I go."),
  CLOSED: tk("A chain, hung across the way. Say it of a stair and there it hangs. Say it of a door and the door is shut. Unsay it, and one may pass."),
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
const COLORS: Color[] = ["red", "green", "blue", "yellow", "white"];
const INK = "#33210d", inkA = (a: number) => `rgba(60,38,14,${a})`;

/** The things of the chambers, in his words: only what a man sees on first looking. What they do, he finds out. */
// i18n-all: VYSE's notebook: a thing found in the chambers, as a short title, then what he made of it at first sight (Victorian, dry)
/** A thing as the notebook files it: by its kind, or by the kind of it that looks and behaves apart (a cinder is a coal
 *  gone out, a watching Eye is an Eye with a pupil). */
type ItemKey = Kind | "cinder" | "watcher" | "grating";
const keyOf = (e: Ent): ItemKey => (e.kind === "coal" && e.out ? "cinder" : e.kind === "eye" && e.watch ? "watcher" : e.kind);
const ITEMS: [ItemKey, string, string][] = [
  ["stair", tk("The Stair"), tk("Steps going on into the dark. Where there is a stair, a gentleman climbs it.")],
  ["tablet", tk("Tablet"), tk("A slab of pale limestone, one figure cut in its face. Some bear pictures; some, their writing.")],
  ["crystal", tk("Crystal"), tk("A long cut gem in a gilt mount, coloured right through. There is a light in it, and it is not the sun's.")],
  ["rock", tk("Rock"), tk("A lump of fallen stone, rough and unremarkable. The masons were untidy.")],
  ["plate", tk("Plate"), tk("A gilded plate let flush into the floor, marked like a seal.")],
  ["gate", tk("Gate"), tk("A gate of gilded stakes, standing across the way.")],
  ["grating", tk("Grating"), tk("Upright bars from floor to lintel. I put an arm through and could get no further.")],
  ["scarab", tk("Scarab"), tk("A beetle, green as a bottle and as big as my fist. I gave it room.")],
  ["door", tk("Door"), tk("A heavy door of timber, bound in bronze. No handle that I can find.")],
  ["mirror", tk("Mirror"), tk("A long glass of polished metal in a gilt frame. I straightened my collar in it.")],
  ["statue", tk("Statue"), tk("A king upon his throne, in stone. He looks one way only, and looks it hard.")],
  ["prism", tk("Prism"), tk("A wedge of clear glass, cut by a better glazier than any in London.")],
  ["combiner", tk("Joining Glass"), tk("A clear glass, also of a curious cut. I cannot say what the maker had in mind.")],
  ["splitter", tk("Splitting Glass"), tk("A clear glass of curious cut. I cannot say what the maker had in mind.")],
  ["filter", tk("Tinted Glass"), tk("A pane of tinted glass on a stand, like a piece of church window.")],
  ["water", tk("Water"), tk("Still water standing in the floor, dark and cold. How it came so high up I cannot think.")],
  ["coal", tk("Coal"), tk("A heap of coals, red at the heart. They give off a fair heat.")],
  ["cinder", tk("Cinder"), tk("A coal gone out in the wet: black, cold, and light as cork. There is a spark in it somewhere yet, sulking.")],
  ["wood", tk("Crate"), tk("A packing crate of good timber. Not ours: the joints are pegged, not nailed.")],
  ["steam", tk("Steam"), tk("A cloud of white vapour, hanging in the air.")],
  ["torch", tk("Lamp"), tk("A gilt lamp on a stone foot, burning steadily. I can find no oil in it.")],
  ["brazier", tk("Brazier"), tk("A bronze bowl of fire on three stout legs.")],
  ["eye", tk("The Eye"), tk("Their eye of Horus, cut in a stone. A well-drawn eye. I wish it would not look at me.")],
  ["watcher", tk("The Watching Eye"), tk("Another of their Eyes, but this one has a pupil, and the pupil follows me about the room. I have given up raising my hat to it.")],
  ["barque", tk("Barque"), tk("A little gilded boat bearing the sun's disc, as in their paintings of the sun's voyage.")],
  ["well", tk("Well"), tk("A round black shaft in the floor, stars about its rim. I dropped a pebble and did not hear it land.")],
  ["walker", tk("Jackal"), tk("A jackal in black stone, ears pricked: their Anubis. A handsome piece.")],
  ["ice", tk("Ice"), tk("A block of ice. Ice! Here! I touched it to be sure.")],
  ["floe", tk("Floe"), tk("A raft of ice, floating.")],
  ["portal", tk("Portal"), tk("A ring of stone set in the floor, a green dark turning within it. I kept my hands to myself.")],
  ["sleeper", tk("Sleeper"), tk("One of their dead, bound in linen and standing upright. I raised my hat.")],
  ["sand", tk("Sand"), tk("A drift of fine sand blown in across the floor.")],
  ["stone", tk("Block"), tk("A dressed block of the pyramid's own stone, squared and smooth.")],
  ["shaft", tk("Daylight"), tk("A shaft of honest daylight, let in through a hole in the masonry. The first sun I have seen in days. I stood in it a while.")],
  ["cat", tk("Cat"), tk("A black temple cat, with a gold ring in one ear. It has the run of the place and knows it.")],
  ["croc", tk("Crocodile"), tk("A crocodile, in a river, indoors. It regarded me as a grocer regards a ham.")],
  ["glass", tk("Fused Glass"), tk("Sand run together by the heat into a slab of greenish glass, smooth as a pond. One can read the floor through it.")],
  ["apex", tk("Capstone"), tk("The very point of the pyramid, sheathed in gold, and cut with a mark I do not know.")],
];
const ORDER = ITEMS.map(([k]) => k);
/** Under the small pictures the names go without their article. */
// i18n: a thing's name under its small picture in the notebook, without "The"
const SHORT: Partial<Record<ItemKey, string>> = { stair: tk("Stair"), eye: tk("Eye"), watcher: tk("Watching Eye") };
/** The verbs, as the notebook writes them under the colours (in lower case). */
// i18n: a verb of the light (the colour's meaning), in capitals; the notebook shows it in lower case beside its colour
const VERB_WORDS = [tk("IS"), tk("IS NOT"), tk("BECOMES"), tk("PULSES"), tk("MUST")];
const ICOLS = 6;
/** The pages: 0 the glyphs, 1 the things met with, then the Rules (RULES on, one spread to a page), then the
 *  scrapbook's two spreads. */
const RULES = 2;
/** How many spreads the Rules take: measured once on a canvas of its own. */
let rulesN = 0, rulesFaces = 0;
function rulesCount() {
  if (!rulesN || rulesFaces !== lettering()) { rulesFaces = lettering(); const m = document.createElement("canvas").getContext("2d"); rulesN = m ? rulesSpreads(m) : 3; }
  return rulesN;
}
/** What the Rules' zoom window sees: the book below its headings, down to its foot. */
const RULES_AREA = { x: 0, y: 56, w: 940, h: 554 };
/** ?book=<page> | rules opens the notebook at once at that page: for screenshots. */
export function bookParam(): number | undefined {
  const q = typeof location !== "undefined" && isDevBuild() ? new URLSearchParams(location.search).get("book") : null;
  if (q === null) return undefined;
  if (q === "rules") return RULES;
  if (q === "scrapbook") return RULES + rulesCount();
  return /^\d+$/.test(q) ? +q : 0;
}

/** The things he has met: everything standing in a room he has solved, or in the room he stands in now. */
const metCache = { key: "", lamp: false, kinds: new Map<ItemKey, { e: Ent; room: string }>() };
/** A grating is part of the floor and not a thing; the book still has a page for it. */
const GRATING = { id: 7, kind: "grating" as unknown as Kind, x: 0, y: 0, dir: 0, props: 0, neg: 0, given: 0 } as Ent;
function metItems(here?: { id: string; ents: Ent[] }): { kind: ItemKey; e: Ent; room: string }[] {
  const all = devNotebook();
  const key = (all ? "*" : Object.keys(save.solved).sort().join(",")) + "|" + (here?.id ?? "");
  if (metCache.key !== key) {
    const kinds = new Map<ItemKey, { e: Ent; room: string }>();
    metCache.lamp = false;
    for (const d of ALL_LEVELS) {
      if (!all && save.solved[d.id] === undefined && d.id !== here?.id) continue;
      try { const s = buildState(d); for (const e of s.ents) { if (!kinds.has(keyOf(e))) kinds.set(keyOf(e), { e, room: d.name }); if (e.kind === "torch" && e.color && e.color !== "white") metCache.lamp = true; } if (!kinds.has("grating") && s.tiles.includes(GRILLE)) kinds.set("grating", { e: GRATING, room: d.name }); } catch { /* a room that will not build adds nothing */ }
    }
    metCache.key = key; metCache.kinds = kinds;
  }
  knowsLamp = metCache.lamp;
  const kinds = new Map(metCache.kinds);
  // what the room has made since (steam off hot water, a floe) counts as met too
  for (const e of here?.ents ?? []) if (!e.dead && !kinds.has(keyOf(e))) kinds.set(keyOf(e), { e, room: ALL_LEVELS.find((d) => d.id === here!.id)?.name ?? "" });
  return ORDER.filter((k) => kinds.has(k)).map((kind) => ({ kind, ...kinds.get(kind)! }));
}

/** The thing as it stands in a room before anything has been said to it. */
function plain(e: Ent): Ent {
  const k = e.kind;
  return {
    id: 7, kind: k, x: 0, y: 0, dir: k === "mirror" ? 1 : 0, color: e.color, word: e.word, socket: e.socket, rail: e.rail, pivot: e.pivot, asleep: e.asleep, out: e.out, watch: e.watch,
    burning: k === "brazier", closed: k === "door" || k === "gate", props: k === "stair" ? Q.OPEN : k === "coal" && !e.out ? Q.HOT : 0, neg: 0, given: 0,
  };
}
/** Has he met a lamp with a coloured light? (worked out with the things met) */
let knowsLamp = false;
const saw = (k: string) => devNotebook() || !!save.happened?.includes(k);
// i18n: VYSE's notebook, a handwritten remark under a crate, a block of ice, a drift of sand, a prism or a pane of tinted glass: it can be pushed by hand with no sentence saying PUSH. The sentence has no subject so that it fits all of them
const BY_HAND = tk("Can always be pushed, no word needed.");
// i18n: VYSE's notebook, a handwritten remark under a crystal and a splitting glass; "it" is that thing
const UNPINNED = tk("Can always be pushed, no word needed, unless it is pinned to the floor.");
/** What he adds in pen under a thing: which rocks a sentence means, and what things do with no word said of them, each
 *  once he has seen it happen. */
// i18n-all: VYSE's notebook, handwritten remarks under a thing, each added once he has seen it happen. ROCK stays in capitals. Several may stand one after another
const REMARK: Partial<Record<ItemKey, [() => boolean, string][]>> = {
  rock: [[knowsThing, tk("The word ROCK in the light means every rock. A rock standing there itself means that one only.")]],
  torch: [[() => knowsLamp, LAMP_PEN]],
  tablet: [[() => saw("tablet.push") || knowsTablet(), tk("These can always be pushed, no word needed, unless they are pinned to the floor.")]],
  stair: [[() => saw("stair.light"), tk("The steps stop light as surely as a wall.")]],
  crystal: [[() => saw("crystal.push"), UNPINNED]],
  wood: [[() => saw("wood.push"), BY_HAND], [() => saw("wood.float"), tk("It floats, too: the crocodile water does not take it.")]],
  ice: [[() => saw("ice.push"), BY_HAND], [() => saw("ice.slide"), tk("Once moving, it slides on until something stops it.")]],
  sand: [[() => saw("sand.push"), BY_HAND], [() => saw("sand.bury"), tk("Over a carving in the floor, it silences the carving.")]],
  mirror: [[() => saw("mirror.bend"), tk("It turns light aside, a lamp's or a crystal's.")], [() => saw("mirror.rail"), tk("On a rail it can be pushed, but only along the rail.")]],
  prism: [[() => saw("prism.push"), BY_HAND], [() => saw("prism.split"), tk("It splits a beam in two, one to either side.")]],
  splitter: [[() => saw("splitter.push"), UNPINNED], [() => saw("splitter.part"), tk("It parts lamplight into the red, green and blue that are in it.")]],
  filter: [[() => saw("filter.push"), BY_HAND]],
  scarab: [[() => saw("scarab.under"), tk("Low enough to pass under a grating, where I cannot.")]],
  coal: [[() => saw("coal.light"), tk("It lies low, and light passes over it.")]],
  steam: [[() => saw("steam.walk"), tk("I can walk straight through it.")]],
  brazier: [[() => saw("brazier.catch"), tk("A cold one catches from anything hot beside it, and then burns for good.")]],
  barque: [[() => saw("barque.sail"), tk("It sails along its rail by itself.")]],
  well: [[() => saw("well.through"), tk("I step in, and come out just past the other well, still going the same way.")]],
  walker: [[() => saw("walker.walk"), tk("It walks by itself, and turns about when it can go no further.")], [() => saw("walker.deadly"), tk("Its touch is death.")]],
  cat: [[() => saw("cat.hunt"), tk("It hunts the nearest beetle it can see.")], [() => saw("cat.catch"), tk("Out in the open, it eats the beetle.")], [() => saw("cat.bat"), tk("A beetle that is PUSH it bats ahead.")], [() => saw("cat.pounce"), tk("A cornered one it pounces on.")], [() => saw("cat.sun"), tk("In daylight it only sleeps.")]],
};
/** Draw one of his things, as it looks in the world. */
function drawItem(c: C, e: Ent, x: number, y: number, T: number, now: number, icon: boolean) {
  if (e === GRATING) { grating(c, x, y, T, false); return; }
  c.save(); drawEnt(c, plain(e), x, y, T, { t: now, alpha: c.globalAlpha, open: e.kind === "stair" ? 1 : 0, still: 0, icon, dry: true, shore: e.kind === "water" ? 0 : undefined }); c.restore();
}

export class Notebook {
  private i: number;
  /** What has been seen at work in the room he is standing in, which counts before the room is finished. */
  private worked?: Set<string>;
  private used(s: string) { return usedSign(s) || !!this.worked?.has(s); }
  private at = -1;
  private edit = false;
  private hits: { x: number; y: number; w: number; h: number; f: () => void }[] = [];
  private field: HTMLInputElement | null = null;
  /** 0 the glyphs, 1 the things met with, then the Rules spreads, then the scrapbook's two. */
  private page = 0;
  private scrap = new Scrapbook();
  private j = 0;
  private items: { kind: ItemKey; e: Ent; room: string }[];

  /** A glyph or a thing taken out of the book and turned in the hands (A or Enter); B or Escape puts it back. */
  private viewer: Examine | null = null;
  private born = performance.now();
  private last = -1;
  /** The Rules' zoom and pan (src/ui/mural-view.ts), and the hand on them. */
  private view = new MuralView(RULES_AREA);
  private hand = new Gestures(this.view, { click: (x, y) => this.rulesClick(x, y), swipe: (dx) => this.turnTo(Math.max(0, Math.min(this.pages - 1, this.page + (dx < 0 ? 1 : -1)))) });
  /** The Rules rows on the spread open now that are filled in: marked as looked at when the page is turned. */
  private onSpread: string[] = [];
  /** Takes the pointer, the wheel and the sticks while a Rules spread is open (the app asks it first). */
  private owner: PointerOwner = {
    pointer: (kind, x, y, id, touch) => {
      if (kind !== "down") return this.hand.pointer(kind, x, y, id, touch);
      if (!this.rules || this.viewer) return false;
      const v = this.view.vp;
      if (x < v.x || x > v.x + v.w || y < v.y || y > v.y + v.h) return false;
      // a button over the Rules' window (the turned-up corner) keeps its click
      if (this.hits.some((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)) return false;
      return this.hand.pointer(kind, x, y, id, touch);
    },
    wheel: (dy, x, y) => { if (!this.rules || this.viewer) return false; this.hand.wheel(dy, x, y); return true; },
    stick: (lx, ly, rx, ry, dt) => (!this.rules || this.viewer ? { left: false, right: false } : this.hand.stick(lx, ly, rx, ry, dt)),
  };

  constructor(private close: () => void, here?: { id: string; ents: Ent[]; worked?: Set<string> }, private alien = 0, page = 0) {
    // (the Rules grow as the climb does, so they are measured again each time the book is opened)
    rulesN = 0; this.worked = here?.worked;
    this.i = Math.max(0, seenSigns().length - 1); audio.sfx("page");
    this.items = metItems(here); this.j = Math.max(0, this.items.length - 1);
    this.page = Math.max(0, Math.min(this.pages - 1, page));
  }
  /** How many pages (spreads) the book has. */
  private get pages() { return RULES + rulesCount() + 2; }
  /** The first of the scrapbook's two spreads. */
  private get scrap0() { return RULES + rulesCount(); }
  /** Is a Rules spread open? */
  private get rules() { return this.page >= RULES && this.page < this.scrap0; }
  private get sign(): Sign | undefined { return this.page === 0 ? (seenSigns()[this.i] as Sign | undefined) : undefined; }
  private turnTo(p: number) { if (p === this.page) return; this.done(); this.markSeen(); this.scrap.unzoom(); this.page = p; this.view.home(true); audio.sfx("page"); }
  /** The Rules rows on the spread being left have been looked at: their fresh dots go. */
  private markSeen() {
    if (devNotebook()) { this.onSpread = []; return; }
    if (!this.onSpread.length) return;
    const shown = (save.rulesShown ??= []);
    const add = this.onSpread.filter((id) => !shown.includes(id));
    if (add.length) { shown.push(...add); storeSave(); }
    this.onSpread = [];
  }

  private write() {
    if (!this.sign || devNotebook()) return;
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
    const room = { segs: [], ents: [], sentences: [] } as unknown as State;
    this.viewer = new Examine(it?.kind === "grating" ? { kind: "tile", tile: GRILLE, x: 0, y: 0 } : { kind: "ent", e: s ? plain({ kind: "tablet", word: s } as Ent) : plain(it!.e) }, { s: room, alien: this.alien, blank: !usedSign("VYSE") }, () => (this.viewer = null));
  }
  /** Put away without a sound: the scene is being left. */
  dispose() { this.viewer?.dispose(); this.viewer = null; this.markSeen(); this.done(); releasePointer(this.owner); }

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
    // LB and RB (and Tab) only ever turn the page, whatever lies open over it; on the map LB both opens the book and
    // turns back a page, so a turn that comes in the same moment as the opening is the opening press, and is let be
    const turn = code === "Tab" || code === "Examine" || code === "PageDown" ? 1 : code === "PageUp" ? -1 : 0;
    if (turn) {
      if (performance.now() - this.born < 150) return;
      if (this.viewer) { this.viewer.dispose(); this.viewer = null; }
      this.scrap.unzoom();
      this.turnTo((this.page + this.pages + turn) % this.pages);
      return;
    }
    if (this.viewer) { if (code !== "KeyN") this.viewer.key(code); return; }
    // a picture opened large from the scrapbook: any key puts it back
    if (this.scrap.zoomed) { this.scrap.unzoom(); return; }
    if (this.rules && this.zoomKey(code)) return;
    if (this.page >= 2) {
      // the Rules and the scrapbook's spreads: left and right step between them, and back into the things met with
      if (code === "ArrowLeft" || code === "KeyA") { if (this.page === 2) { this.turnTo(1); this.j = Math.max(0, this.items.length - 1); } else this.turnTo(this.page - 1); return; }
      if (code === "ArrowRight" || code === "KeyD") { if (this.page < this.pages - 1) this.turnTo(this.page + 1); return; }
    }
    const n = this.page === 0 ? seenSigns().length : this.items.length, row = this.page === 0 ? (n > 16 ? 5 : 4) : ICOLS;
    const go = (d: number) => {
      const at = this.page === 0 ? this.i : this.j, j = Math.round(clamp01((at + d) / Math.max(1, n - 1)) * Math.max(0, n - 1));
      if (j !== at) { if (this.page === 0) this.i = j; else this.j = j; audio.sfx("page"); }
      // stepping on past the last glyph opens the things met with, and back past the first thing returns to the glyphs
      else if (d === 1 && this.page === 0) { this.turnTo(1); this.j = 0; }
      else if (d === -1 && this.page === 1) { this.turnTo(0); this.i = Math.max(0, seenSigns().length - 1); }
      // and on past the last thing met with, the scrapbook
      else if (d === 1 && this.page === 1) this.turnTo(2);
    };
    // a controller's LB opens the book and then turns back through it, so only the keyboard's N shuts it again: B does
    if (code === "Escape" || code === "KeyU" || (code === "KeyN" && app.input !== "pad")) { this.markSeen(); this.done(); audio.sfx("back"); releasePointer(this.owner); this.close(); }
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
    if (this.page >= this.scrap0 && this.scrap.click(x, y)) return;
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
    // i18n: the notebook's Rules section heading, in capitals: what each colour of light does, and what he saw happen
    const rulesT = upper(t("Rules"));
    ([[upper(t("Glyphs")), x0 + W * 0.11, W * 0.15, 0], [upper(t("Items")), x0 + W * 0.32, W * 0.2, 1], [rulesT, x0 + W * 0.6, W * 0.14, RULES], [upper(t("Scrapbook")), x0 + W * 0.8, W * 0.16, this.scrap0]] as const).forEach(([title, tx, mw, p]) => {
      const on = p === RULES ? this.rules : p === this.scrap0 ? this.page >= this.scrap0 : this.page === p;
      c.textBaseline = "middle"; c.textAlign = "center"; c.font = `600 ${u * 17}px ${FONT_DISPLAY}`; c.fillStyle = on ? INK : inkA(0.5);
      const tw = spaced(c, title, tx, y0 + u * 38, u * 3 * fit(c, title, mw, u * 3));
      if (on) { c.strokeStyle = "rgba(184,69,47,0.75)"; c.lineWidth = u * 1.6; c.beginPath(); c.moveTo(tx - tw / 2, y0 + u * 52); c.lineTo(tx + tw / 2, y0 + u * 52); c.stroke(); }
      // something new in the Rules: a fresh dot by its heading
      if (p === RULES && rulesFresh()) { c.fillStyle = "#ff8a5a"; c.beginPath(); c.arc(tx + tw / 2 + u * 7, y0 + u * 29, u * (3 + 0.6 * Math.sin(now * 4)), 0, 6.283); c.fill(); }
      this.hits.push({ x: tx - tw / 2 - u * 12, y: y0 + u * 14, w: tw + u * 24, h: u * 48, f: () => this.turnTo(p) });
    });
    c.fillStyle = inkA(0.3);
    for (const dx of [0.205, 0.435, 0.7]) { c.beginPath(); c.arc(x0 + W * dx, y0 + u * 38, u * 2.4, 0, 6.283); c.fill(); }
    // where his cup has stood (eggs.ts), on the glyphs' page and under the writing
    if (this.page === 0 && teaStain()) { c.save(); c.beginPath(); c.rect(x0, y0, W, H); c.clip(); teaRing(c, x0 + W * 0.955, y0 + H * 0.2, u * 43); c.restore(); }
    if (this.rules) { this.drawRulesView(c, u, x0, y0, now); this.zoomHint(c, u, x0, y0, W, H); }
    else if (this.page >= this.scrap0) this.scrap.draw(c, u, x0, y0, W, H, now, this.page - this.scrap0);
    else if (this.page === 1) this.drawItems(c, u, x0, y0, W, H, now, text);
    else this.drawGlyphs(c, u, x0, y0, W, H, now, text);
    // zoomed in on the Rules, the writing has the whole window: no turned-up corner over it
    if (!(this.rules && this.view.zoomed)) this.corner(c, u, x0, y0, W, H, now);
    text("×", x0 + W - u * 26, y0 + u * 26, 32, INK);
    c.restore();
    this.scrap.overlay(c, w, h, now);
    const dt = this.last < 0 ? 0.016 : Math.min(0.05, Math.max(0, now - this.last)); this.last = now;
    this.viewer?.draw(c, w, h, now, dt);
  }

  /** One Rules spread through its window: zoomed and panned (src/ui/mural-view.ts), the writing drawn at the zoomed size. */
  private drawRulesView(c: C, u: number, x0: number, y0: number, now: number) {
    const dt = this.last < 0 ? 0.016 : Math.min(0.05, Math.max(0, now - this.last));
    this.view.setViewport({ x: x0 + RULES_AREA.x * u, y: y0 + RULES_AREA.y * u, w: RULES_AREA.w * u, h: RULES_AREA.h * u });
    this.view.update(dt);
    claimPointer(this.owner);
    const v = this.view.view(), vp = this.view.vp, S = v.s, X0 = vp.x - v.ox * S, Y0 = vp.y - (v.oy - RULES_AREA.y) * S - RULES_AREA.y * S;
    const zoomed = this.view.zoomed;
    c.save();
    if (zoomed) { c.beginPath(); c.rect(vp.x, vp.y, vp.w, vp.h); c.clip(); c.fillStyle = "#f1e4c4"; c.fillRect(vp.x, vp.y, vp.w, vp.h); }
    this.onSpread = drawRules(c, zoomed ? S : u, zoomed ? X0 : x0, zoomed ? Y0 : y0, this.page - RULES, now);
    c.restore();
    if (zoomed) { c.strokeStyle = "rgba(90,60,25,0.35)"; c.lineWidth = Math.max(1, u); c.strokeRect(vp.x, vp.y, vp.w, vp.h); }
  }
  /** A click (not a drag) on the Rules: in close to that spot, or back out to the whole spread. */
  private rulesClick(x: number, y: number) {
    if (this.view.zoomed) { this.view.home(); audio.sfx("back"); } else { this.view.zoomBy(2.2, x, y); audio.sfx("page"); }
  }
  /** The Rules' own keys: zoom in and out, and look round while zoomed. Escape (or B) comes back to the whole spread
   *  first; only from there does it shut the book. True if it was one. */
  private zoomKey(code: string): boolean {
    const vp = this.view.vp;
    if (code === "ZoomIn") { this.view.zoomBy(1.5); return true; }
    if (code === "ZoomOut") { this.view.zoomBy(1 / 1.5); return true; }
    if (!this.view.zoomed) { if (code === "Enter" || code === "Space") { this.view.zoomBy(2.2, vp.x + vp.w * 0.27, vp.y + vp.h * 0.3); return true; } return false; }
    if (code === "Escape" || code === "KeyU") { this.view.home(); audio.sfx("back"); return true; }
    const pan: Record<string, [number, number]> = { ArrowLeft: [1, 0], KeyA: [1, 0], ArrowRight: [-1, 0], KeyD: [-1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] };
    if (pan[code]) { this.view.panBy(pan[code][0] * vp.w * 0.22, pan[code][1] * vp.h * 0.22, true); return true; }
    return false;
  }
  /** Under the book on a Rules spread: how to bring the writing close, for the device in hand. A click on it zooms. */
  private zoomHint(c: C, u: number, x0: number, y0: number, W: number, H: number) {
    const dev = app.input === "touch" ? null : (app.input as "pad" | "keys");
    const key = (id: string) => (dev ? short(dev, id) : "");
    const z = this.view.zoomed, zk = dev ? `${key("zoomin")} ${key("zoomout")}` : "";
    // i18n: a hint under the notebook's Rules pages, after the keys that do it: zoom in and out; while zoomed, also look round with the stick or arrows
    const label = !dev ? upper(z ? t("Pinch to zoom  ·  drag to look round") : t("Pinch or tap to zoom"))
      : dev === "pad" ? `${zk}  ${upper(t("Zoom"))}${z ? `  ·  ${upper(t("LS look round"))}` : ""}`
      : `${zk}  ${upper(t("Zoom"))}  ·  ${upper(z ? t("Arrows look round") : t("Wheel or click"))}`;
    const y = y0 + H + u * 17.5, h = u * 15;
    c.save();
    c.textBaseline = "middle"; c.textAlign = "center"; c.font = `600 ${u * 10}px ${FONT_DISPLAY}`;
    const w = c.measureText(label).width + u * 22, x = x0 + W / 2 - w / 2;
    c.fillStyle = "#e9d8b0"; c.beginPath(); c.roundRect(x, y, w, h, u * 5); c.fill();
    c.strokeStyle = "rgba(120,85,30,0.6)"; c.lineWidth = Math.max(1, u * 0.8); c.stroke();
    c.fillStyle = INK; c.fillText(label, x + w / 2, y + h / 2);
    this.hits.push({ x, y: y - u * 2, w, h: h + u * 4, f: () => (z ? this.view.home() : this.view.zoomBy(2)) });
    c.restore();
  }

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
    const next = this.page === 0 ? t("Items") : this.page === 1 ? t("Rules") : this.page === this.scrap0 - 1 ? t("Scrapbook") : "";
    const label = fwd ? (next ? upper(next) + "  ▸" : "▸") : "◂  " + upper(t("Glyphs"));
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
    // the wordless way on is a larger arrowhead
    const size = label === "▸" ? 22 : 12;
    if (fwd) { if (kw) chip(); draw(label, size, 600, 1.6); }
    else { draw(label, 12, 600, 1.6); x += lw + gap; if (kw) chip(); }
  }

  private drawGlyphs(c: C, u: number, x0: number, y0: number, W: number, H: number, now: number, text: (s: string, x: number, y: number, size: number, col: string) => void) {
    // the colours he has used sit at the foot of the page: the glyph rows close up (and shrink a little) to stay clear of them
    const cols = COLORS.filter((q) => this.used("verb:" + q));
    // four to a row; past sixteen, five to a row in the same width (a little smaller), so the page never needs a fifth row
    const signs = seenSigns(), ncol = signs.length > 16 ? 5 : 4, dx = (3 * 104) / (ncol - 1), rows = Math.ceil(signs.length / ncol);
    // the colours are a section of their own: a rule, a heading, then a bar and its verb in each cell
    const crow = Math.ceil(cols.length / 4), cTop = y0 + H - u * 26 - crow * u * 34 - u * 40;
    const colTop = cols.length ? cTop : y0 + H - u * 12;
    const room = colTop - u * 10 - u * 50 - (y0 + u * 112);   // from the first row's middle to the last row's, its label kept above the colours
    const k = rows > 1 ? Math.min(1, room / ((rows - 1) * u * 104)) : 1, pitch = u * 104 * k, g = Math.max(0.8, k) * (ncol === 5 ? 0.85 : 1);
    signs.forEach((s, i) => {
      const cx = x0 + u * 78 + (i % ncol) * u * dx, cy = y0 + u * 112 + Math.floor(i / ncol) * pitch;
      this.hits.push({ x: cx - u * Math.min(48, dx / 2), y: cy - u * 48 * g, w: u * Math.min(96, dx), h: Math.min(u * 100, pitch), f: () => { this.done(); this.i = i; audio.sfx("page"); } });
      if (i === this.i) { c.fillStyle = "rgba(184,69,47,0.14)"; c.beginPath(); c.arc(cx, cy - u * 4 * g, u * 34 * g, 0, 6.283); c.fill(); c.strokeStyle = "rgba(184,69,47,0.6)"; c.lineWidth = u * 2; c.stroke(); }
      drawSign(c, s as Sign, cx, cy - u * 5 * g, u * 46 * g, INK);
      text(s, cx, cy + u * 38 * g, 17 * g, inkA(0.8));
    });
    // the colours he has used, each by its own mark
    if (cols.length) {
      const left = x0 + u * 30, right = x0 + u * 78 + 3 * u * 104 + u * 48, mid = (left + right) / 2;
      // i18n-reuse: the Rules pages' heading, over the crystals on the glyph page
      const head = upper(t("What a crystal's light says"));
      c.font = `600 ${u * 13}px ${FONT_DISPLAY}`; c.fillStyle = inkA(0.7); c.textAlign = "center"; c.textBaseline = "middle";
      const hw = spaced(c, head, mid, cTop + u * 10, u * 2.4 * fit(c, head, right - left - u * 80, u * 2.4));
      c.strokeStyle = inkA(0.3); c.lineWidth = u * 1.2;
      for (const [a, b] of [[left, mid - hw / 2 - u * 14], [mid + hw / 2 + u * 14, right]]) { c.beginPath(); c.moveTo(a, cTop + u * 10); c.lineTo(b, cTop + u * 10); c.stroke(); }
      const cw = (right - left) / 4;
      cols.forEach((q, i) => {
        const x = left + (i % 4) * cw + u * 4, y = cTop + u * 44 + Math.floor(i / 4) * u * 34;
        // (a crystal at the head of each beam: a lamp's light may have the colour, but it says nothing)
        c.fillStyle = "#1b1521"; c.fillRect(x, y - u * 9, u * 50, u * 18); verbBar(c, x + u * 20, y, u * 30, u * 12, q, now);
        drawEnt(c, { id: 7, kind: "crystal", color: q, x: 0, y: 0, dir: 0, props: 0, neg: 0, given: 0 } as Ent, x + u * 12, y, u * 24, { t: now, alpha: c.globalAlpha, open: 0, still: 0, icon: true });
        const verb = lower(t(VERB[q]));
        c.font = `italic 500 ${u * 16}px ${FONT_TEXT}`; c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = inkA(0.85);
        const room = cw - u * 66;
        c.font = `italic 500 ${u * 16 * fit(c, verb, room)}px ${FONT_TEXT}`;
        c.fillText(verb, x + u * 55, y);
      });
      c.textAlign = "center";
    }

    const s = this.sign, px = x0 + W * 0.75;
    if (s) {
      const used = this.used(s), by = y0 + u * 402;
      face(c, s, px, y0 + u * 146, u * 166, now, { flat: true });
      if (used) drawScene(c, s, px, y0 + u * 292, u * 360, u * 140, now);
      else {
        c.setLineDash([u * 5, u * 6]); c.strokeStyle = inkA(0.4); c.lineWidth = u * 1.4; c.strokeRect(px - u * 150, y0 + u * 232, u * 300, u * 120); c.setLineDash([]);
        // i18n: in the notebook, where a picture of what a glyph does will go once it has been seen to work
        text(t("Not yet seen at work"), px, y0 + u * 292, 20, inkA(0.55));
      }
      // its name, written in for the player (naming them all by hand was too much to ask)
      c.strokeStyle = inkA(0.3); c.lineWidth = u * 1.2; c.beginPath(); c.moveTo(px - u * 110, by + u * 20); c.lineTo(px + u * 110, by + u * 20); c.stroke();
      text(s, px, by, 28, "#5a1c08");
      if (used) { text("", px, 0, 21, INK); wrap(c, t(READING[s]), px, y0 + u * 462, W * 0.4, u * 26); }
    } else text(t("Nothing yet to record."), px, y0 + H / 2, 22, inkA(0.6));  // i18n: an empty page of the notebook
  }

  /** The things met with: a grid of small pictures, and the one chosen drawn large, with what he made of it. */
  private drawItems(c: C, u: number, x0: number, y0: number, W: number, H: number, now: number, text: (s: string, x: number, y: number, size: number, col: string) => void) {
    const NOTE = new Map(ITEMS.map(([k, n, d]) => [k, [n, d]]));
    // the rows close up a little once there are more things than the page holds at the full spacing
    const rows = Math.ceil(this.items.length / ICOLS), pitch = Math.min(92, rows > 1 ? (H / u - 158) / (rows - 1) : 92);
    this.items.forEach((it, i) => {
      const cx = x0 + W * 0.25 + ((i % ICOLS) - (ICOLS - 1) / 2) * u * 74, cy = y0 + u * 108 + Math.floor(i / ICOLS) * u * pitch;
      this.hits.push({ x: cx - u * 36, y: cy - u * 40, w: u * 72, h: u * Math.min(88, pitch), f: () => { this.j = i; audio.sfx("page"); } });
      if (i === this.j) { c.fillStyle = "rgba(184,69,47,0.14)"; c.beginPath(); c.arc(cx, cy - u * 6, u * 32, 0, 6.283); c.fill(); c.strokeStyle = "rgba(184,69,47,0.6)"; c.lineWidth = u * 2; c.stroke(); }
      drawItem(c, it.e, cx, cy - u * 2, u * 46, now, true);
      const small = t(SHORT[it.kind] ?? NOTE.get(it.kind)![0]);
      c.font = `italic 500 ${u * 15}px ${FONT_TEXT}`;
      text(small, cx, cy + u * 36, 15 * fit(c, small, u * 72), inkA(0.8));
    });
    const it = this.items[this.j], px = x0 + W * 0.75;
    if (!it) { text(t("Nothing yet to record."), px, y0 + H / 2, 22, inkA(0.6)); return; }
    const [name, note] = NOTE.get(it.kind)!;
    // the thing drawn large, as it stands in the chamber: a hex of floor stone pasted in like a print
    const py = y0 + u * 184, R = u * 108;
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
    const met = it.room ? t("first found in {room}", { room: t(it.room) }) : "";
    c.font = `italic 500 ${u * 17}px ${FONT_TEXT}`;
    text(met, px, y0 + u * 370, 17 * fit(c, met, W * 0.44), inkA(0.6));
    const more = (REMARK[it.kind] ?? []).filter(([met]) => met()).map(([, say]) => t(say)), said = more.join(/^(ja|zh)/.test(lang()) ? "" : " ");
    // (long remarks are written a little wider, and the page's own words move up to make room for them above its foot)
    let pen = more.length ? penLines(c, u, said, W * 0.36) : [];
    if (pen.length > 3) pen = penLines(c, u, said, W * 0.4);
    c.fillStyle = INK; c.font = `italic 500 ${u * 21}px ${FONT_TEXT}`;
    const n = wrapLines(c, t(note), W * 0.4).length, end = 430 + n * 26 - 4, y = 430 - Math.min(26, Math.max(0, end + pen.length * 20 - 556));
    wrap(c, t(note), px, y0 + u * y, W * 0.4, u * 26);
    if (pen.length) drawPen(c, u, pen, px, y0 + u * (y + n * 26 - 4), "center");
  }
}

function wrap(c: C, text: string, x: number, y: number, w: number, lh: number) {
  const lines = wrapLines(c, text, w);
  for (const line of lines) { c.fillText(line, x, y); y += lh; }
  return lines.length;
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
