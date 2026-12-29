// The puzzle designer (dev builds only, from Settings → Developer): build a room hex by hex with the game's own pieces,
// see its light and sentences as you go, play it in the real play scene, have the solver find the shortest way through
// and step through it, and save it as a puzzle file. It only ever reads the game's rooms: nothing here writes into
// src/levels or the player's save.
import { app } from "../../app";
import { audio } from "../../audio/audio";
import { DIR_NAMES, ROW } from "../../core/hex";
import { LevelDef, buildState, sealMap, trimMap } from "../../core/level";
import { RULES } from "../../core/rules";
import { Event, Input, State, clone, step } from "../../core/sim";
import { NOUNS, SIGNS, VERB } from "../../core/words";
import { TIERS, tierOf, floorNo } from "../../levels";
import { RoomView, drawClause, clauseWidth, inForce } from "../../render/room";
import { hexPath } from "../../render/pieces";
import { BEAM, FONT_DISPLAY, FONT_MONO, FONT_TEXT, GOLD, NIGHT, TEAL, rgba } from "../../render/theme";
import { LAW } from "../../../tests/shortest";
import { C, Scene, body, diamond, drawSky, fit, goldFill, keyHints, ornament, panel, spaced, vignette, wrapLines } from "../common";
import { PlayScene } from "../play";
import { behaviorFor } from "./behaviors";
import { ALL_LEVELS } from "../../levels";
import { markRoom, setSolved } from "../../save";
import { isUpdated, updateRoom } from "../../localrooms";
import { Host, closeSheet, downloadText, openAbout, openChoice, openDetails, openExport, openFileList, openImport, openInlay, openPicker, openPopulate, openPrompt, PopulateChoice, pickFile, searchBox, sheetOpen, sheetPad, sheetPadSync } from "./dom";
import { drawPiece, drawTile, iconOf } from "./icons";
import {
  Cell, Draft, Piece, Problem, SolveRecord, Tile, carvingError, cloneDraft, draftFromShut, draftFromUp, emptyDraft, fileStem, fileText, fromDef, fromFile, isPuzzleFile,
  parseRooms, problems, resize, roomOf, toDef, toFile, toTS, tryBuild,
} from "./model";
import { Entry, FieldId, GROUPS, PALETTE, colorsFor, fieldsFor, kindLabel } from "./palette";
import type { PopulateSays } from "./populate.worker";
import type { SolveSays } from "./solve.worker";
import { PadBtn, PadReader, padName } from "./pad";

import { lostWord, roomNow } from "../../core/oldrule";
import { IDS, renumber } from "../../ids";

/** A room pasted as text carries no date: it is put into the words of now by the words it uses. */
const pasted = roomNow;
const STORE = "vyse.designer.v1";
interface Saved { d: Draft; at: number; file?: string | null }
interface Store { drafts: Record<string, Saved>; last?: string; ids?: number; open?: boolean; closed?: boolean }
const loadStore = (): Store => {
  try {
    const s: Store = { drafts: {}, ...JSON.parse(localStorage.getItem(STORE) ?? "{}") };
    // drafts kept with older room codes (src/ids.ts) take the codes of now
    const from = s.ids ?? 1;
    if (from < IDS) for (const v of Object.values(s.drafts)) { v.d.id = renumber(v.d.id, from); if (v.d.origin) v.d.origin = renumber(v.d.origin, from); }
    // and those from when a stair had to be told it was UP take the words of now
    if (!s.open) { for (const v of Object.values(s.drafts)) draftFromUp(v.d); s.open = true; }
    // and from when CLOSED was SHUT
    if (!s.closed) { for (const v of Object.values(s.drafts)) draftFromShut(v.d); s.closed = true; }
    // GIVES and TAKES are no longer words
    for (const { d } of Object.values(s.drafts)) { d.carved = d.carved.filter((t) => !lostWord(t)); d.law = d.law.filter((t) => !lostWord(t)); }
    return s;
  } catch { return { drafts: {} }; }
};
const putStore = (s: Store) => { try { localStorage.setItem(STORE, JSON.stringify({ ...s, ids: IDS, open: true, closed: true })); } catch { /* full or private: drafts live only in memory */ } };

interface RoomsApi { folder(): Promise<string>; list(): Promise<{ name: string; path: string; modified: number }[]>; read(p: string): Promise<string>; write(name: string, text: string, replace: boolean): Promise<string>; saveAs?(name: string, text: string): Promise<string | null>; openAny?(): Promise<{ path: string; text: string } | null>; opened?(): Promise<{ path: string; text: string } | null>; onOpen?(fn: (f: { path: string; text: string }) => void): void }
const roomsApi = (): RoomsApi | null => (window as any).vyse?.rooms ?? null;

/** `area`: drawn inside the palette's list or the inspector, which scroll: there only the part in view can be clicked
 *  (the d-pad may go on to the rest, and it is scrolled into view). */
interface Hit { x: number; y: number; w: number; h: number; on?: () => void; right?: () => void; tip?: string; title?: string; area?: "pal" | "ins" }
type Box = { x: number; y: number; w: number; h: number };
const inBox = (b: Box, x: number, y: number) => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;

const RAIL_NAMES = ["none", "E – W", "SE – NW", "SW – NE"];
const NAMES = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", ..."abcdefghijklmnopqrstuvwxyz"];
const WORDS = [...NOUNS, ...SIGNS];
const fmt = (n: number) => n.toLocaleString("en-US");
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const moveName = (m: Input) => (m === "wait" ? "wait" : DIR_NAMES[m]);
const SPEEDS = [0.25, 0.5, 1, 2, 4];
const readable = (c: string) => !carvingError(c);
const artName = (n: number) => { const t = TIERS[n]; return `${t.n === 9 ? "The Apex" : `Floor ${floorNo(t.n)} · ${t.name}`}`; };

interface Replay {
  states: State[];
  events: Event[][];
  moves: Input[];
  at: number;
  playing: boolean;
  speed: number;
  next: number;
  view: RoomView;
  keys: string[];
}
interface Solving { worker: Worker; states: number; depth: number; frontier: number; t0: number; max: number }
/** A line of the controller's menu. */
interface MenuItem { label: string; on: () => void; dim?: boolean; gap?: boolean; note?: string }
/** A row a controller can stop on (the inspector's properties, the new-room panel): ◀ ▶ change it, A uses it. */
interface PadRow { x: number; y: number; w: number; h: number; prev?: () => void; next?: () => void; click?: () => void; del?: () => void }

export class DesignerScene implements Scene, Host {
  readonly hex = false;
  private mode: "setup" | "edit" = "setup";
  private d: Draft = emptyDraft(0, 13, 10);
  get draft() { return this.d; }
  private dkey = "";
  /** The puzzle file this room was last saved to or opened from: a full path on the desktop, a name in a browser. */
  private file: string | null = null;
  private dirty = false;
  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private lastMerge = ""; private lastMergeAt = -9;

  private s: State | null = null;
  private view: RoomView | null = null;
  /** The played room is trimmed of spare stone (trimMap): built hex (x, y) is draft hex (x + dx, y + dy). The sealed
   * rule alcoves sit under it, outside the draft. bw, bh: the built room's size. */
  offset = { dx: 0, dy: 0 };
  private bw = 0; private bh = 0;
  /** Solid stone beyond a one-hex border that the game trims away (left, top, right, bottom), or null. */
  private spare: { l: number; t: number; r: number; b: number } | null = null;
  private probs: Problem[] = [];

  private brush: Entry = PALETTE.find((e) => e.id === "tile:wall")!;
  private brushPiece: Piece | null = null;
  private tool: "paint" | "select" = "paint";
  private fhex: { x: number; y: number } | null = null;
  private focusItem = -1;
  private hoverHex: { x: number; y: number } | null = null;
  private hoverAlcove = false;
  private kbCursor = false;
  private sel: { x0: number; y0: number; x1: number; y1: number } | null = null;
  private selDrag = false;
  /** A piece picked up by the mouse: dropped on another hex it moves there; let go where it was, the click paints. */
  private grab: { x: number; y: number; to: { x: number; y: number } | null; moved?: boolean } | null = null;
  /** The mouse went down on the palette: let go over the room, and the chosen piece is put down there. */
  private palDrag = false;
  private clip: { w: number; h: number; y0: number; cells: Cell[][] } | null = null;
  private pasting = false;
  private stroke: { before: string; erase: boolean; seen: Set<string>; skipped?: boolean } | null = null;

  private search = "";
  private palScroll = 0; private palMax = 0;
  /** A palette entry to scroll into view at the next draw (chosen by search, [ ], or the eyedropper). */
  private palWant: Entry | null = null;
  private insScroll = 0; private insMax = 0;
  private help = false;
  private toastMsg: { text: string; at: number; long?: boolean } | null = null;
  private savedPath = "";
  private solving: Solving | null = null;
  /** `found`: a way Populate came upon, not known to be the shortest. */
  private result: (SolveRecord & { moveInputs: Input[]; found?: boolean }) | null = null;
  private populating: Worker | null = null;
  private popChoice: PopulateChoice | null = null;
  private replay: Replay | null = null;
  /** The last solution's replay, kept while the room is unchanged so it can be opened again. */
  private kept: Replay | null = null;
  private details: { refresh: () => void } | null = null;
  private searchUi: ReturnType<typeof searchBox> | null = null;

  private hits: Hit[] = [];
  /** The on-screen button the d-pad has moved to (its middle and name), pressed with A: the pointer, for a controller. */
  private bf: { x: number; y: number; title: string } | null = null;
  /** The palette entry the ring goes to when the palette is next drawn (LB RB LT RT pick it). */
  private bfWant: Entry | null = null;
  /** A palette entry the ring rests on: it becomes the brush once the ring has stayed a moment (passing over picks nothing). */
  private bfRest: { title: string; at: number } | null = null;
  private px = -1; private py = -1;
  private hoverAt = 0; private hoverTip: Hit | null = null;
  private boxes = { room: { x: 0, y: 0, w: 0, h: 0 }, pal: { x: 0, y: 0, w: 0, h: 0 }, ins: { x: 0, y: 0, w: 0, h: 0 }, list: { x: 0, y: 0, w: 0, h: 0 } };

  // the setup page
  private newFloor = 0; private newW = 13; private newH = 10;
  private listScroll = 0; private listMax = 0; private listAt = 0;
  private listRows: { label: string; sub?: string; open: () => void; del?: () => void; head?: boolean }[] = [];
  private lastPx = 0; private lastPy = 0;

  private listening = false;

  // the controller (see pad.ts and the help's controller page)
  private pad = new PadReader();
  /** A or X held down on the room: what it started (a stroke, a carry, a box) ends when it is let go. */
  private padHold: PadBtn | null = null;
  /** The controller's menu, open over the editor. */
  private padMenu: { at: number; items: MenuItem[] } | null = null;
  /** The inspector taken over by the controller (RS): the d-pad walks its rows. */
  private props = false;
  private insRows: PadRow[] = []; private insAt = 0;
  /** On the setup page: the room list, or the new-room panel on its left. */
  private setupCol: "list" | "left" = "list";
  private setupRows: PadRow[] = []; private setupAt = 0;
  /** The last thing chosen in each palette group, so LT and RT come back to it. */
  private groupLast = new Map<string, Entry>();
  private get padOn() { return app.input === "pad"; }

  /** `back`: where leaving the designer goes (the title, by default). `open`: a game room to open at once, as a copy. */
  constructor(private back?: () => Scene, open?: LevelDef) {
    (window as unknown as { __designer?: DesignerScene }).__designer = this;   // for the designer's own checks (dev builds only)
    const st = loadStore();
    const last = st.last && st.drafts[st.last];
    if (last) { this.dkey = st.last!; this.load(last.d, last.file ?? null, false); this.mode = "setup"; }
    if (open) this.openBuilt(open);
  }

  // ------------------------------------------------------------ scene life

  enter() {
    audio.setMood("menu");
    // a button still held from the screen before (the play-test's menu) must be let go before it counts here
    this.pad.spend(); this.padHold = null;
    if (!this.listening) {
      this.listening = true;
      window.addEventListener("keydown", this.onKeyDown, true);
      app.canvas.addEventListener("pointerdown", this.onDown);
      window.addEventListener("pointermove", this.onMove);
      window.addEventListener("pointerup", this.onUp);
      app.canvas.addEventListener("wheel", this.onWheel, { passive: false });
      window.addEventListener("dragover", this.onDragOver);
      window.addEventListener("drop", this.onDrop);
      window.addEventListener("pagehide", this.onHide);
    }
    // Enter in the search box takes the first thing found as the brush
    // Enter takes the first thing found and clears the search, so the whole palette is back with the brush in view
    this.searchUi ??= searchBox((v) => { this.search = v; this.palScroll = 0; }, (enter) => {
      const first = this.search ? this.shownPalette()[0] : undefined;
      if (first) { this.pick(first); this.toast(`Brush: ${first.label}`); }
      if (enter && first && this.searchUi) { this.searchUi.input.value = ""; this.search = ""; this.palWant = first; }
      app.canvas.focus();
    });
  }
  private get active(): boolean { return (app.scene as unknown) === this; }
  /** Leave for another screen: the HTML bits go, and the listeners stand down until we are back. */
  private leaveTo(scene: Scene) {
    closeSheet();
    this.searchUi?.remove(); this.searchUi = null;
    this.stopSolve(false);
    window.removeEventListener("keydown", this.onKeyDown, true);
    app.canvas.removeEventListener("pointerdown", this.onDown);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    app.canvas.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("dragover", this.onDragOver);
    window.removeEventListener("drop", this.onDrop);
    window.removeEventListener("pagehide", this.onHide);
    this.listening = false;
    app.go(scene);
  }
  /**
   * Leaving work not saved to a file asks first (Stay is the choice already lit, so a second Esc or B only closes the
   * question). The room is kept as a draft in the list either way.
   */
  private confirmLeave(what: string, go: () => void) {
    if (!this.dirty) { go(); return; }
    openChoice(`Leave ${what}?`, `"${this.d.name || "Untitled"}" has changes not saved to a puzzle file. It stays under Your drafts in the room list, but only Save keeps it as a file.`,
      [["Leave", go], ["Save…", () => this.save(false)], ["Stay", () => {}, "main"]], () => this.sheetClosed());
  }
  private backToRooms() {
    this.confirmLeave("this room", () => { audio.sfx("back"); this.persist(); this.dirty = false; this.closeReplay(); this.mode = "setup"; this.setupCol = "list"; this.buildList(); });
  }
  private quit() {
    if (this.dirty) { this.confirmLeave("the designer", () => { this.dirty = false; this.quit(); }); return; }
    this.persist();
    if (this.back) { this.leaveTo(this.back()); return; }
    import("../title").then((m) => this.leaveTo(new m.TitleScene()));
  }

  // ------------------------------------------------------------ the room

  /** Start editing a room. */
  private load(d: Draft, file: string | null, fresh = true) {
    this.d = d;
    this.file = file;
    this.undoStack = []; this.redoStack = [];
    this.fhex = null; this.focusItem = -1; this.sel = null; this.pasting = false;
    this.result = null; this.replay = null; this.kept = null; this.dirty = false;
    if (fresh) this.dkey = Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    this.mode = "edit";
    this.rebuild();
    if (fresh) this.persist();
  }
  private openBuilt(def: LevelDef) {
    const d = fromDef(def, tierOf(def.id).n, LAW[def.id] ?? []);
    // a draft of this room still as the game has it is opened again, rather than piling up copies in the list
    const plain = (x: Draft) => JSON.stringify({ ...x, solve: undefined, floor: undefined });
    const same = Object.entries(loadStore().drafts).find(([, v]) => !v.file && plain(v.d) === plain(d));
    if (same) { this.dkey = same[0]; this.load(same[1].d, null, false); }
    else this.load(d, null);
    this.toast(`Opened room ${def.id}, ${def.name}. Save makes a puzzle file; Update room in game (Details) changes the game's own.`);
  }
  private floorOf(id: string) { return Math.max(0, TIERS.findIndex((t) => t.rooms.some((r) => r.id === id))); }
  /** A room file Windows opened VYSE with (double-clicked): it opens here, and Save puts it back where it lies. */
  openExternal(path: string, text: string) {
    if (this.mode === "edit") this.persist();
    this.openText(path.split(/[\\/]/).pop() ?? path, text, path);
  }
  private openText(name: string, text: string, path: string | null) {
    try {
      let json: any = null;
      try { json = JSON.parse(text); } catch { /* not JSON: TypeScript, perhaps */ }
      if (isPuzzleFile(json)) {
        // a file picked from anywhere on the desktop has no known folder: its first Save asks for a name (never overwriting)
        this.load(fromFile(json), path ?? (roomsApi() ? null : name));
        this.toast(`Opened ${path ?? name}`);
        return;
      }
      const defs = parseRooms(text).map(pasted);
      const def = defs[0];
      this.load(fromDef(def, this.floorOf(def.id), LAW[def.id] ?? []), null);
      this.toast(`Imported ${def.id}, ${def.name}${defs.length > 1 ? ` (the first of ${defs.length} rooms)` : ""}.`);
    } catch (e) { this.toast(`Could not open ${name}: ${(e as Error).message}`); }
  }

  private shapeKey(d: Draft) { try { const x = toDef(d); return JSON.stringify([x.map, x.legend, x.carved, x.rail, x.every, d.law]); } catch { return Math.random().toString(); } }

  edit(fn: (d: Draft) => void, merge?: string) {
    const before = JSON.stringify(this.d);
    fn(this.d);
    if (JSON.stringify(this.d) === before) return;
    if (!(merge && merge === this.lastMerge && app.now - this.lastMergeAt < 2)) { this.undoStack.push(before); this.redoStack = []; }
    this.lastMerge = merge ?? ""; this.lastMergeAt = app.now;
    this.changed(before);
  }
  /** After any change: the solve goes stale if the puzzle changed, the picture is rebuilt, the draft is kept. */
  private changed(before: string) {
    const was = JSON.parse(before) as Draft;
    if (this.shapeKey(was) !== this.shapeKey(this.d)) { this.d.solve = undefined; this.result = null; this.replay = null; this.kept = null; }
    this.dirty = true;
    this.rebuild();
    this.persistSoon();
    this.details?.refresh();
  }
  resizeRoom(left: number, top: number, right: number, bottom: number) {
    const n = resize(this.d, left, top, right, bottom);
    if (n === this.d) { this.toast("A room is between 3 and 40 hexes wide and 3 and 30 high."); return; }
    const before = JSON.stringify(this.d);
    this.undoStack.push(before); this.redoStack = [];
    this.d = n;
    if (this.fhex) this.fhex = { x: this.fhex.x + left, y: this.fhex.y + top };
    this.sel = null;
    this.changed(before);
  }
  /** Another floor's art: a preview, so no step of undo and the solve stands. */
  setArt(floor: number) {
    this.d.floor = Math.max(0, Math.min(TIERS.length - 1, floor));
    this.dirty = true;
    this.rebuild();
    if (this.replay) { const r = this.replay; const v = this.makeView(r.states[r.at]); r.view = v; }
    this.persistSoon();
    this.details?.refresh();
  }
  sheetClosed() { this.details = null; app.canvas.focus(); }

  private undo() { this.swap(this.undoStack, this.redoStack, "undo"); }
  private redo() { this.swap(this.redoStack, this.undoStack, "redo"); }
  private swap(from: string[], to: string[], what: string) {
    const p = from.pop();
    if (!p) { this.toast("Nothing to " + what + "."); return; }
    const before = JSON.stringify(this.d);
    to.push(before);
    this.d = JSON.parse(p);
    this.lastMerge = "";
    this.changed(before);
  }

  private rebuild() {
    const r = tryBuild(this.d);
    this.s = r.s;
    try { const o = sealMap(r.def, []); this.offset = { dx: o.dx, dy: o.dy }; } catch { this.offset = { dx: 0, dy: 0 }; }
    this.probs = problems(this.d, r.s, r.error, this.offset);
    this.spare = null;
    if (RULES.sealed) try {
      const tm = trimMap(r.def.map), tw = Math.max(...tm.map.map((row) => row.length)), th = tm.map.length;
      const sp = { l: tm.dx, t: tm.dy, r: Math.max(0, this.d.w - tm.dx - tw), b: Math.max(0, this.d.h - tm.dy - th) };
      if (sp.l || sp.t || sp.r || sp.b) this.spare = sp;
    } catch { /* it will not build: nothing to trim */ }
    let s = r.s;
    if (!s) {
      // it will not build: show the bare stone, so the room can still be mended
      const bare = cloneDraft(this.d);
      for (const row of bare.cells) for (const c of row) c.items = [];
      bare.carved = []; bare.law = [];
      s = tryBuild(bare).s;
    }
    if (!s) { this.view = null; return; }
    this.bw = s.w; this.bh = s.h;
    // the new view keeps the old one's layout until it is next drawn: a drag's later pointer moves in the same frame
    // must not be picked against a view that was never laid out
    const old = this.view;
    this.view = this.makeView(s);
    if (old) { this.view.T = old.T; this.view.ox = old.ox; this.view.oy = old.oy; }
  }

  // ------------------------------------------------------------ draft and built hexes
  // Everything the designer edits is in draft hexes; the view draws built ones. These are the only crossings.

  /** Canvas position of draft hex (x, y), spare stone included. */
  private sx(v: RoomView, x: number, y: number) { return v.cx(x - this.offset.dx, y - this.offset.dy); }
  private sy(v: RoomView, y: number) { return v.cy(y - this.offset.dy); }
  /** The draft hex at a point on the canvas, or null. */
  private pickHex(v: RoomView, px: number, py: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null, bd = v.T * 0.55;
    for (let y = 0; y < this.d.h; y++) for (let x = 0; x < this.d.w; x++) { const d = Math.hypot(px - this.sx(v, x, y), py - this.sy(v, y)); if (d < bd) { bd = d; best = { x, y }; } }
    return best;
  }
  /** Over the sealed rule alcoves under the room (built hexes below the draft)? */
  private overAlcoves(v: RoomView, px: number, py: number) {
    const b = v.pick(px, py);
    return !!b && b.y + this.offset.dy >= this.d.h;
  }
  /** Lay the room out so the whole draft fits, spare stone too: the view alone would fit only the built room. */
  private fitDraft(v: RoomView, x: number, y: number, w: number, h: number) {
    const o = this.offset, x0 = Math.min(0, -o.dx), y0 = Math.min(0, -o.dy), x1 = Math.max(this.bw, this.d.w - o.dx), y1 = Math.max(this.bh, this.d.h - o.dy);
    if (x0 === 0 && y0 === 0 && x1 === this.bw && y1 === this.bh) return;
    const cols = x1 - x0 + 0.5, rows = (y1 - y0 - 1) * ROW + 2 / Math.sqrt(3);
    const T = Math.max(12, Math.floor(Math.min(w / (cols + 0.4), h / (rows + 0.4), h / 6)));
    v.T = T;
    v.ox = Math.round(x + (w - cols * T) / 2) - x0 * T;
    v.oy = Math.round(y + (h - rows * T) / 2) - y0 * ROW * T;
  }
  private makeView(s: State) {
    const v = new RoomView(s, this.d.id || "draft", TIERS[this.d.floor]?.alien ?? 0);
    v.placeCarvings();
    v.blank = false;
    v.settle();
    return v;
  }

  private persistAt = 0;
  private persistSoon() { clearTimeout(this.persistAt); this.persistAt = window.setTimeout(() => this.persist(), 400); }
  private persist() {
    if (!this.dkey) return;
    const st = loadStore();
    st.drafts[this.dkey] = { d: this.d, at: Date.now(), file: this.file };
    st.last = this.dkey;
    // keep the thirty most recent
    const keys = Object.keys(st.drafts).sort((a, b) => st.drafts[b].at - st.drafts[a].at);
    for (const k of keys.slice(30)) delete st.drafts[k];
    putStore(st);
  }

  // ------------------------------------------------------------ the brush

  private pick(e: Entry) {
    this.brush = e;
    this.groupLast.set(e.group, e);
    this.brushPiece = e.piece ? e.piece() : null;
    if (this.tool === "select") this.tool = "paint";
  }
  private cyclePalette(by: number) {
    const list = this.shownPalette();
    if (!list.length) return;
    const i = list.indexOf(this.brush);
    this.pick(list[(((i < 0 ? 0 : i + by) % list.length) + list.length) % list.length]);
    this.palWant = this.brush;
    if (this.padOn) this.bfWant = this.brush;   // the one box goes with it
    this.toast(this.brush.label);
  }
  private shownPalette(): Entry[] {
    const words = this.search.toLowerCase().split(/\s+/).filter(Boolean);
    return PALETTE.filter((e) => words.every((w) => e.find.includes(w) || e.label.toLowerCase().includes(w)));
  }
  private entryFor(p: Piece): Entry | undefined {
    return PALETTE.find((q) => q.piece && q.piece().kind === p.kind && (p.kind !== "tablet" || q.piece().word === p.word)) ?? PALETTE.find((q) => q.piece && q.piece().kind === p.kind);
  }
  /** Take what is on a hex as the brush, with its settings. */
  private eyedrop(x: number, y: number) {
    const c = this.cell(x, y);
    if (!c) return;
    const top = c.items[c.items.length - 1];
    if (top) {
      const e = this.entryFor(top);
      if (e) { this.brush = e; this.brushPiece = { ...top, raw: undefined }; }
    } else { this.brush = PALETTE.find((p) => p.tile === c.tile)!; this.brushPiece = null; }
    this.tool = "paint";
    this.palWant = this.brush;
    this.toast(`Brush: ${this.brushName()}`);
  }
  private brushName() { return this.brushPiece ? this.describe(this.brushPiece) : this.brush.label; }
  private describe(p: Piece) {
    const bits = [kindLabel(p.kind)];
    if (p.word) bits.push(p.kind === "tablet" ? p.word : `"${p.word}"`);
    if (p.color) bits.push(p.color);
    if (fieldsFor(p.kind).includes("dir")) bits.push(DIR_NAMES[p.dir]);
    if (p.kind === "mirror") bits.push(`${(p.dir % 6) * 30}°`);
    for (const f of ["socket", "pivot", "asleep", "burning", "watch", "chained"] as const) if (p[f]) bits.push(f);
    if (p.rail !== undefined) bits.push("rail");
    return bits.join(" · ");
  }
  private rotateBrush(by: number) {
    if (!this.brushPiece) return;
    this.brushPiece.dir = (((this.brushPiece.dir + by) % 6) + 6) % 6;
  }
  private cycleBrushColor(by: number) {
    if (!this.brushPiece || !fieldsFor(this.brushPiece.kind).includes("color")) return;
    const cs = colorsFor(this.brushPiece.kind), i = Math.max(0, cs.indexOf(this.brushPiece.color ?? ""));
    this.brushPiece.color = cs[(((i + by) % cs.length) + cs.length) % cs.length] || undefined;
  }

  private cell(x: number, y: number): Cell | null { return x >= 0 && y >= 0 && x < this.d.w && y < this.d.h ? this.d.cells[y][x] : null; }

  /** Put the brush down on a hex (inside a stroke: no undo step of its own). */
  private paintAt(x: number, y: number) {
    const c = this.cell(x, y);
    if (!c) return;
    const b = this.brush;
    if (b.tile) {
      // wall is painted round pieces, never under them (VYSE in solid stone is never wanted): erase first to wall a hex
      if (b.tile === "wall" && c.items.length) { if (this.stroke) this.stroke.skipped = true; return; }
      c.tile = b.tile; if (b.tile === "void") c.items = []; return;
    }
    if (!this.brushPiece) return;
    if (c.tile === "void" || c.tile === "wall") c.tile = "floor";
    const p: Piece = { ...this.brushPiece, raw: undefined };
    const i = c.items.findIndex((q) => q.kind === p.kind);
    if (i >= 0) c.items[i] = p; else c.items.push(p);
    this.fhex = { x, y }; this.focusItem = i >= 0 ? i : c.items.length - 1;
  }
  private eraseAt(x: number, y: number) {
    const c = this.cell(x, y);
    if (!c) return;
    if (c.items.length) c.items.pop();
    else if (c.tile !== "wall" && c.tile !== "void") c.tile = "wall";
  }
  /** Pressed on a hex. */
  private pressHex(x: number, y: number, button: number, alt: boolean) {
    if (button === 1 || (button === 0 && alt)) { this.eyedrop(x, y); return; }
    if (this.pasting && button === 0) { this.pasteAt(x, y); return; }
    if (this.pasting) { this.pasting = false; return; }
    if (this.tool === "select" && button === 0) { this.selDrag = true; this.sel = { x0: x, y0: y, x1: x, y1: y }; this.fhex = { x, y }; this.focusItem = (this.cell(x, y)?.items.length ?? 0) - 1; return; }
    if (this.brush.tool === "rail") { this.railAt(x, y, button === 2); return; }
    if (this.brush.tool === "inlay") { if (button === 0) this.inlayAt(x, y); else this.edit((d) => (d.carved = d.carved.filter((c) => !c.endsWith(` @${x},${y}`)))); return; }
    if (button === 0 && this.cell(x, y)?.items.length) { this.grab = { x, y, to: null }; return; }
    this.stroke = { before: JSON.stringify(this.d), erase: button === 2, seen: new Set() };
    this.strokeAt(x, y);
  }
  /** Let go of a picked-up piece: move it to the hex it was carried to, or (not carried) paint the click. */
  private dropGrab() {
    const g = this.grab!; this.grab = null;
    const t = g.to;
    if (!t || (t.x === g.x && t.y === g.y)) {
      if (g.moved || this.brush.tile === "wall") return;   // a click on a piece with the wall brush only shows it in the inspector
      this.stroke = { before: JSON.stringify(this.d), erase: false, seen: new Set() };
      this.strokeAt(g.x, g.y); this.endStroke();
      return;
    }
    const i = this.cell(g.x, g.y)!.items.length - 1;
    this.edit((d) => {
      const p = d.cells[g.y][g.x].items.splice(i, 1)[0];
      const c = d.cells[t.y][t.x];
      if (c.tile === "wall" || c.tile === "void") c.tile = "floor";
      c.items.push(p);
    });
    this.fhex = t; this.focusItem = this.cell(t.x, t.y)!.items.length - 1;
    audio.sfx("move");
  }
  private strokeAt(x: number, y: number) {
    const st = this.stroke!;
    const k = x + "," + y;
    if (st.seen.has(k)) return;
    st.seen.add(k);
    if (st.erase) this.eraseAt(x, y); else this.paintAt(x, y);
    this.rebuild();
  }
  private endStroke() {
    const st = this.stroke;
    this.stroke = null;
    if (st?.skipped) this.toast(`Wall goes round pieces, not under them: remove a piece (${this.padOn ? padName("X") : "right button"}) to wall its hex.`);
    if (!st || JSON.stringify(this.d) === st.before) return;
    this.undoStack.push(st.before); this.redoStack = []; this.lastMerge = "";
    this.changed(st.before);
  }

  private railAt(x: number, y: number, cut: boolean) {
    const r = this.d.rail, i = r.findIndex(([a, b]) => a === x && b === y);
    if (cut) { if (i >= 0) this.edit((d) => (d.rail = d.rail.slice(0, i))); return; }
    if (i === r.length - 1 && i >= 0) { this.edit((d) => d.rail.pop()); return; }
    if (i >= 0) { this.toast("That hex is on the rail already: right-click it to cut the rail there."); return; }
    const last = r[r.length - 1];
    if (last && !this.adjacent(last[0], last[1], x, y)) this.toast("The rail jumps there: a rail usually runs hex to hex.");
    this.edit((d) => { d.rail.push([x, y]); const c = d.cells[y][x]; if (c.tile === "wall" || c.tile === "void") c.tile = "floor"; });
  }
  private adjacent(ax: number, ay: number, bx: number, by: number) {
    const ns = ay & 1 ? [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]] : [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]];
    return ns.some(([dx, dy]) => ax + dx === bx && ay + dy === by);
  }
  private inlayAt(x: number, y: number) {
    const i = this.d.carved.findIndex((c) => c.endsWith(` @${x},${y}`));
    openInlay(x, y, i >= 0 ? this.d.carved[i] : null, this.d, (text) => {
      this.edit((d) => {
        const j = d.carved.findIndex((c) => c.endsWith(` @${x},${y}`));
        if (text === null) { if (j >= 0) d.carved.splice(j, 1); }
        else if (j >= 0) d.carved[j] = text; else d.carved.push(text);
        const c = d.cells[y][x]; if (c.tile === "wall" || c.tile === "void") c.tile = "floor";
      });
    }, () => app.canvas.focus());
  }

  // ------------------------------------------------------------ selection, copy and paste

  private selRect() { const s = this.sel!; return { x0: Math.min(s.x0, s.x1), y0: Math.min(s.y0, s.y1), x1: Math.max(s.x0, s.x1), y1: Math.max(s.y0, s.y1) }; }
  private inSel(x: number, y: number) { if (!this.sel) return false; const r = this.selRect(); return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1; }
  private copy(cut = false) {
    if (!this.sel) { this.toast(this.padOn ? `Choose hexes first: the select tool (${padName("LS")}), then hold ${padName("A")} and move.` : "Choose hexes first: the select tool (V), then drag."); return; }
    const r = this.selRect();
    const cells: Cell[][] = [];
    for (let y = r.y0; y <= r.y1; y++) cells.push(this.d.cells[y].slice(r.x0, r.x1 + 1).map((c) => JSON.parse(JSON.stringify(c))));
    this.clip = { w: r.x1 - r.x0 + 1, h: r.y1 - r.y0 + 1, y0: r.y0, cells };
    if (cut) this.edit((d) => { for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) d.cells[y][x] = { tile: "floor", items: [] }; });
    this.toast(`${cut ? "Cut" : "Copied"} ${this.clip.w} × ${this.clip.h} hexes. ${this.padOn ? `${padName("MENU")} → Paste` : "Ctrl+V"} to paste.`);
  }
  /** Where a paste lands: rows keep their parity, so the shape does not shear. */
  private pasteOrigin(x: number, y: number) { const c = this.clip!; return { x, y: y + ((((y - c.y0) % 2) + 2) % 2) }; }
  private pasteAt(x: number, y: number) {
    const c = this.clip!;
    const o = this.pasteOrigin(x, y);
    this.edit((d) => {
      for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) {
        const tx = o.x + i, ty = o.y + j;
        if (tx >= 0 && ty >= 0 && tx < d.w && ty < d.h) d.cells[ty][tx] = JSON.parse(JSON.stringify(c.cells[j][i]));
      }
    });
    this.sel = { x0: o.x, y0: o.y, x1: Math.min(this.d.w - 1, o.x + c.w - 1), y1: Math.min(this.d.h - 1, o.y + c.h - 1) };
    this.pasting = false;
  }
  private deleteSel() {
    if (!this.sel) return;
    const r = this.selRect();
    this.edit((d) => { for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) d.cells[y][x].items = []; });
  }
  private fillSel() {
    if (!this.sel) { this.toast(this.padOn ? `Choose hexes first: the select tool (${padName("LS")}), then hold ${padName("A")} and move.` : "Choose hexes first: the select tool (V), then drag."); return; }
    const r = this.selRect();
    const before = JSON.stringify(this.d);
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) this.paintAt(x, y);
    if (JSON.stringify(this.d) !== before) { this.undoStack.push(before); this.redoStack = []; this.changed(before); }
  }

  // ------------------------------------------------------------ play, solve, save

  /** The room as it will be played: carvings that cannot be read are left out (and listed as problems). */
  private playDef(): LevelDef { const def = toDef(this.d); return { ...def, carved: def.carved?.filter((c) => !carvingError(c, this.d)) }; }
  private play() {
    if (!this.s) { this.toast("The room will not build yet: see the problems above it."); return; }
    if (!this.s.ents.some((e) => e.kind === "vyse")) { this.toast("Put VYSE in the room first."); return; }
    this.persist();
    this.leaveTo(new PlayScene(this.playDef(), "", {
      floor: this.d.floor, law: this.d.law.filter(readable),
      back: (won) => {
        this.leaveTo(this);
        // a room opened from the game counts as solved there too
        const game = this.gameRoom();
        if (won !== null && game) setSolved(game, won);
        this.toast(won !== null ? `Solved in ${won} moves.${game ? ` Room ${game} is marked solved in the game.` : ""}` : "Back from the test.");
      },
    }));
  }

  /** The game's room this one was opened from, if it is one. */
  private gameRoom(): string | null { const o = this.d.origin; return o && ALL_LEVELS.some((l) => l.id === o) ? o : null; }
  /** The palette entry a piece on the map stands for (a tablet by its word). */
  private entryOf(p: Piece): Entry | undefined {
    return PALETTE.find((e) => e.id === (p.kind === "tablet" && p.word ? "tablet:" + p.word : p.kind)) ?? PALETTE.find((e) => e.id.split(":")[0] === p.kind);
  }
  private aboutEntry(e: Entry) { return { group: e.group, name: e.label, tip: e.tip, b: behaviorFor(e.id) }; }
  /** What the brush does, and each thing on the hex in focus. */
  private aboutHere() {
    const list = [this.aboutEntry(this.brush)];
    const f = this.fhex, cell = f ? this.cell(f.x, f.y) : null;
    if (cell) {
      const tile = PALETTE.find((e) => e.tile === cell.tile);
      for (const e of [tile, ...cell.items.map((p) => this.entryOf(p))]) if (e && !list.some((l) => l.name === e.label)) list.push(this.aboutEntry(e));
    }
    openAbout("What it does", list.map((l, i) => ({ ...l, group: i === 0 ? "The brush" : `On hex ${f!.x},${f!.y}` })), () => this.sheetClosed());
  }
  private aboutAll() { openAbout("What every piece does", PALETTE.map((e) => this.aboutEntry(e)), () => this.sheetClosed()); }
  restored(id: string) { markRoom(id); this.toast(`Room ${id} is the game's own again.`); }
  /** Leave for the game's room, updating it with this version first if asked. */
  toGame() {
    const game = this.gameRoom();
    if (!game) { this.toast("This room was not opened from the game."); return; }
    const go = (update: boolean) => {
      if (update) {
        if (!this.s) { this.toast("The room will not build yet: see the problems above it."); return; }
        if (!this.s.ents.some((e) => e.kind === "vyse")) { this.toast("Put VYSE in the room first."); return; }
        updateRoom(game, { ...this.playDef(), id: game });
        markRoom(game);   // updating a room keeps its solve: Solved in Details says otherwise
      }
      this.persist();
      const def = ALL_LEVELS.find((l) => l.id === game)!;
      this.leaveTo(new PlayScene(def));
    };
    openChoice(`Update room ${game} in the game`, isUpdated(game)
      ? "The game already plays an updated version of this room. Update it again with what is here now, or play it as it is?"
      : "Update the game's room with what is here now, or play the game's own room as it is? You can put the game's own room back later in Details.",
      [["Cancel", () => {}], ["Play it as it is", () => go(false)], ["Update the room and go", () => go(true), "main"]],
      () => this.sheetClosed());
  }

  private solve(max = 3_000_000) {
    if (!this.s) { this.toast("The room will not build yet: see the problems above it."); return; }
    this.stopSolve(false);
    this.replay = null; this.result = null; this.kept = null;
    let worker: Worker;
    try { worker = new Worker(new URL("./solve.worker.ts", import.meta.url), { type: "module" }); }
    catch (e) { this.toast("The solver could not start: " + (e as Error).message); return; }
    const def = this.playDef(), law = this.d.law.filter(readable);
    this.solving = { worker, states: 1, depth: 0, frontier: 1, t0: app.now, max };
    worker.onmessage = (e: MessageEvent<SolveSays>) => {
      const m = e.data;
      if (!this.solving || this.solving.worker !== worker) return;
      if (m.t === "progress") { this.solving.states = m.states; this.solving.depth = m.depth; this.solving.frontier = m.frontier; return; }
      worker.terminate(); this.solving = null;
      if (m.t === "error") { this.toast("The solver stopped: " + m.message); return; }
      this.finishSolve(def, law, m.solved, m.moves, m.states, m.capped);
    };
    worker.onerror = (e) => { if (this.solving?.worker === worker) { this.solving = null; this.toast("The solver failed: " + e.message); } };
    worker.postMessage({ def, law, max });
  }
  /** Fill the room with a simple puzzle that can be finished (populate.ts), in one step of undo. */
  private openPopulateSheet() {
    if (this.replay) this.closeReplay();
    this.stopSolve(false);
    const stop = () => { if (!this.populating) return; this.populating.terminate(); this.populating = null; ui.say("Stopped. The room is as it was.", false); };
    const go = (choice: PopulateChoice) => {
      this.popChoice = choice;
      let worker: Worker;
      try { worker = new Worker(new URL("./populate.worker.ts", import.meta.url), { type: "module" }); }
      catch (e) { ui.say("It could not start: " + (e as Error).message, false); return; }
      this.populating = worker;
      const end = (text: string) => { worker.terminate(); if (this.populating === worker) this.populating = null; ui.say(text, false); };
      const { w, h } = this.d;
      this.toastMsg = null;
      ui.say("Building…", true);
      worker.onmessage = (e: MessageEvent<PopulateSays>) => {
        const m = e.data;
        if (this.populating !== worker) return;
        if (m.t === "progress") { ui.say(`Building… ${m.tried} tried${m.found ? `, ${m.found} can be finished` : ""}`, true); return; }
        if (m.t === "error") { end("It stopped: " + m.message); return; }
        if (this.d.w !== w || this.d.h !== h) { end("The room's size changed meanwhile. Populate it again."); return; }
        this.fhex = null; this.focusItem = -1; this.sel = null;
        this.edit((d) => { d.cells = m.draft.cells; d.carved = m.draft.carved; d.rail = []; d.law = []; d.every = undefined; d.legendOrig = undefined; });
        const def = this.playDef();
        this.finishSolve(def, [], true, m.moves, 0, false, !m.shortest);
        this.closeReplay();   // the answer is kept, not shown: Step through it opens it
        end(m.shortest ? `Done. It can be finished in ${m.moves.length} moves.` : `Done. It can be finished: a way in ${m.moves.length} moves was found, perhaps not the shortest.`);
      };
      worker.onerror = (e) => { if (this.populating === worker) end("It failed: " + e.message); };
      worker.postMessage({ w, h, level: choice.level, space: choice.space / 100, density: choice.density / 100, seed: Math.floor(Math.random() * 2 ** 32) });
    };
    const ui = openPopulate(this.popChoice ?? { level: this.d.floor, space: 70, density: 40 }, { go, stop, undo: () => this.undo(), done: () => this.sheetClosed() });
  }
  private stopSolve(say = true) {
    if (!this.solving) return;
    this.solving.worker.terminate();
    this.solving = null;
    if (say) this.toast("Search cancelled.");
  }
  private finishSolve(def: LevelDef, law: string[], solved: boolean, moves: Input[], states: number, capped: boolean, found = false) {
    let richness: number | null = null;
    if (solved) {
      // every step's state, kept: stepping back shows exactly what was, light and all
      const ss: State[] = [buildState(def, law)], evs: Event[][] = [];
      for (const m of moves) { const n = clone(ss[ss.length - 1]); evs.push(step(n, m)); ss.push(n); }
      const keys = ss.map((s) => inForce(s).map((q) => `${q.noun} ${q.color} ${q.obj}`).sort().join("|"));
      richness = keys.reduce((n, k, i) => n + (i && k !== keys[i - 1] ? 1 : 0), 0);
      this.replay = { states: ss, events: evs, moves, at: 0, playing: false, speed: 2, next: 0, view: this.makeView(ss[0]), keys };
    }
    this.result = {
      solvable: solved ? true : capped ? null : false, moves: solved ? moves.length : null, moveList: moves.map(moveName),
      states, richness, capped, at: new Date().toISOString(), moveInputs: moves, found,
    };
    const { moveInputs: _drop, found: _way, ...rec } = this.result;
    if (!found) this.d.solve = rec;   // the file keeps only a shortest way
    this.dirty = true;
    this.persistSoon();
    audio.sfx(solved ? "win" : "back");
  }
  private replayTo(i: number, animate = false) {
    const r = this.replay!;
    i = Math.max(0, Math.min(r.states.length - 1, i));
    if (animate && i === r.at + 1) { r.view.setState(r.states[i]); r.view.onEvents(r.events[r.at], app.now); }
    else r.view.setState(r.states[i]);
    r.at = i;
  }

  private async save(as: boolean) {
    const api = roomsApi();
    const write = async (name: string, replace: boolean) => {
      const now = new Date().toISOString();
      this.d.created ??= now;
      this.d.modified = now;
      const text = fileText(toFile(this.d));
      try {
        if (api) { this.file = await api.write(name, text, replace); this.savedPath = this.file; this.toast(`Saved to ${this.file}`, true); }
        else {
          const file = /\.vyse(\.json)?$/i.test(name) ? name : name + ".vyse";
          downloadText(file, text);
          this.file = file; this.savedPath = file + " (your browser's downloads folder)";
          this.toast(`Saved as ${file}, in your browser's downloads folder.`, true);
        }
        this.dirty = false; this.persist();
      } catch (e) { this.toast("Could not save: " + (e as Error).message); }
    };
    const base = (p: string) => p.split(/[\\/]/).pop()!;
    // the file already saved or opened is saved again where it lies (the desktop app knows which it may write)
    if (!as && this.file) {
      if (!api) { await write(base(this.file), true); return; }
      // Save writes over the file that was opened, once asked
      const file = this.file;
      openChoice("Save over the file?", `This replaces ${file} with the room as it is now.`,
        [["Save as…", () => this.save(true)], ["Cancel", () => {}], ["Save over it", () => { void write(file, true); }, "main"]], () => this.sheetClosed());
      return;
    }
    // the desktop app asks Windows where to put it, in any folder
    if (api?.saveAs) {
      const now = new Date().toISOString();
      const was = this.d.modified;
      this.d.created ??= now;
      this.d.modified = now;
      try {
        const file = await api.saveAs(this.file ? base(this.file) : fileStem(this.d), fileText(toFile(this.d)));
        if (!file) { this.d.modified = was; app.canvas.focus(); return; }
        this.file = file; this.savedPath = file; this.dirty = false; this.persist();
        this.toast(`Saved to ${file}`, true);
      } catch (e) { this.toast("Could not save: " + (e as Error).message); }
      app.canvas.focus();
      return;
    }
    const folder = api ? await api.folder() : "your browser's downloads folder";
    openPrompt(as ? "Save as" : "Save", `A puzzle file in ${folder}. A name already in use gets a number added, so nothing is overwritten.`, fileStem(this.d), (v) => {
      if (!v.trim()) return "Give the file a name.";
      write(v.trim().replace(/\.vyse(\.json)?$/i, ""), false);
      return null;
    }, () => app.canvas.focus());
  }
  private async openFile() {
    const api = roomsApi();
    const browse = api?.openAny
      ? async () => { try { const f = await api.openAny!(); if (f) this.openText(f.path, f.text, f.path); } catch (e) { this.toast("Could not open it: " + (e as Error).message); } app.canvas.focus(); }
      : () => pickFile((name, text) => this.openText(name, text, null));
    if (!api) { browse(); return; }
    try {
      const [folder, files] = await Promise.all([api.folder(), api.list()]);
      openFileList(folder, files, async (p) => { try { this.openText(p, await api.read(p), p); } catch (e) { this.toast("Could not open it: " + (e as Error).message); } }, browse, () => app.canvas.focus());
    } catch { browse(); }
  }
  private exportTS() {
    openExport(toTS(toDef(this.d)), this.d.origin ? `Room ${this.d.origin} as changed here: a copy for reference only. The game is never changed from the designer.` : "For reference only: the puzzle file is how a room goes into the game.", () => app.canvas.focus());
  }
  private importText() {
    openImport((t) => {
      try { const j = JSON.parse(t); if (isPuzzleFile(j)) return [roomOf(j)]; } catch { /* not JSON */ }
      return parseRooms(t).map(pasted);
    }, (def) => {
      this.load(fromDef(def, this.floorOf(def.id), LAW[def.id] ?? []), null);
      this.toast(`Imported ${def.id}, ${def.name}.`);
    }, () => app.canvas.focus());
  }
  private openDetailsSheet() { this.details = openDetails(this); }

  toast(text: string, long = false) { this.toastMsg = { text, at: app.now, long }; }

  // ------------------------------------------------------------ input

  /** The window closing: keep the draft now, not in 400 ms. */
  private onHide = () => { if (this.mode === "edit" || this.dkey) this.persist(); };
  private onDragOver = (e: DragEvent) => { if (this.active) e.preventDefault(); };
  private onDrop = async (e: DragEvent) => {
    if (!this.active) return;
    e.preventDefault();
    const f = e.dataTransfer?.files?.[0];
    if (f) this.openText(f.name, await f.text(), null);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.active) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) { app.input = "keys"; return; }
    app.input = "keys";
    this.padMenu = null; this.props = false;
    if (sheetOpen()) { e.stopImmediatePropagation(); if (e.key === "Escape") { e.preventDefault(); closeSheet(); } return; }
    e.stopImmediatePropagation();
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab", "Backspace", "Slash", "F1", "Home", "End"].includes(e.code) || e.ctrlKey || e.metaKey) e.preventDefault();
    audio.init();
    app.input = "keys";
    this.handle(e.code, e.repeat, e.ctrlKey || e.metaKey, e.shiftKey, false);
  };
  /** From the app: a controller (read here by padTick instead, so ignored) or a swipe on a touch screen. The keyboard
   *  comes through onKeyDown. */
  key(code: string, repeat: boolean) { if (!sheetOpen() && app.input !== "pad") this.handle(code, repeat, false, false, true); }

  private handle(code: string, repeat: boolean, ctrl: boolean, shift: boolean, pad: boolean) {
    if (this.help) { if (!repeat) this.help = false; return; }
    if (this.mode === "setup") { this.setupKey(code, repeat); return; }
    if (!ctrl && (code === "KeyQ" || code === "KeyE") && !repeat) { this.setArt(this.d.floor + (code === "KeyE" ? 1 : -1)); this.toast(`Art preview: ${artName(this.d.floor)}`); return; }
    const r = this.replay;
    if (r) {
      if (code === "ArrowRight" || code === "PageDown") { r.playing = false; this.replayTo(r.at + 1, true); return; }
      if (code === "ArrowLeft" || code === "PageUp") { r.playing = false; this.replayTo(r.at - 1); return; }
      if (code === "Home") { this.replayTo(0); return; }
      if (code === "End") { this.replayTo(r.states.length - 1); return; }
      if ((code === "Space" || code === "Enter") && !repeat) { this.togglePlay(); return; }
      if (code === "Equal" || code === "NumpadAdd" || code === "ZoomIn" || code === "ArrowUp") { if (!repeat) this.speed(1); return; }
      if (code === "Minus" || code === "NumpadSubtract" || code === "ZoomOut" || code === "ArrowDown") { if (!repeat) this.speed(-1); return; }
      if (code === "Escape") { if (!repeat) this.closeReplay(); return; }
    }
    if (code === "Escape") {
      if (repeat) return;
      if (this.solving) { this.stopSolve(); return; }
      if (this.result) { this.result = null; return; }
      if (this.pasting) { this.pasting = false; return; }
      if (this.sel) { this.sel = null; return; }
      this.backToRooms(); return;
    }
    if (ctrl) {
      if (code === "KeyZ") shift ? this.redo() : this.undo();
      else if (code === "KeyY") this.redo();
      else if (code === "KeyS" && !repeat) this.save(shift);
      else if (code === "KeyO" && !repeat) this.openFile();
      else if (code === "KeyC") this.copy();
      else if (code === "KeyX") this.copy(true);
      else if (code === "KeyV") { if (this.clip) { this.pasting = true; this.toast("Click where the top-left corner goes. Esc cancels."); } else this.toast("Nothing copied yet."); }
      else if (code === "KeyA") { this.tool = "select"; this.sel = { x0: 0, y0: 0, x1: this.d.w - 1, y1: this.d.h - 1 }; }
      else if (code === "KeyE" && !repeat) this.exportTS();
      else if (code === "Enter" && !repeat) this.solve();
      return;
    }
    if (repeat && !code.startsWith("Arrow")) return;
    const cur = this.fhex ?? { x: Math.floor(this.d.w / 2), y: Math.floor(this.d.h / 2) };
    const move = (dx: number, dy: number) => {
      this.kbCursor = true;
      const n = { x: Math.max(0, Math.min(this.d.w - 1, cur.x + dx)), y: Math.max(0, Math.min(this.d.h - 1, cur.y + dy)) };
      this.fhex = n; this.focusItem = (this.cell(n.x, n.y)?.items.length ?? 0) - 1;
      if (shift && this.tool === "select") this.sel = this.sel ? { ...this.sel, x1: n.x, y1: n.y } : { x0: cur.x, y0: cur.y, x1: n.x, y1: n.y };
    };
    switch (code) {
      case "ArrowLeft": move(-1, 0); break;
      case "ArrowRight": move(1, 0); break;
      case "ArrowUp": move(0, -1); break;
      case "ArrowDown": move(0, 1); break;
      case "Enter": case "Space": this.kbCursor = true; this.fhex = cur; this.pressHex(cur.x, cur.y, 0, false); this.endStroke(); break;
      case "Delete": case "Backspace": case "Clear":
        if (this.sel) this.deleteSel();
        else {
          this.fhex = cur;
          const k = this.focusItem;
          this.edit((d) => { const c = d.cells[cur.y][cur.x]; if (c.items.length) c.items.splice(k >= 0 && k < c.items.length ? k : c.items.length - 1, 1); else if (c.tile !== "wall" && c.tile !== "void") c.tile = "wall"; });
          this.focusItem = (this.cell(cur.x, cur.y)?.items.length ?? 0) - 1;
        }
        break;
      case "KeyB": this.tool = "paint"; break;
      case "KeyV": this.tool = "select"; break;
      case "KeyI": { const h = this.hoverHex ?? cur; this.eyedrop(h.x, h.y); break; }
      case "KeyR": this.rotateBrush(shift ? -1 : 1); break;
      case "ZoomIn": this.rotateBrush(1); break;
      case "ZoomOut": this.rotateBrush(-1); break;
      case "KeyC": this.cycleBrushColor(shift ? -1 : 1); break;
      case "KeyF": this.fillSel(); break;
      case "KeyP": case "KeyN": this.play(); break;
      case "KeyS": case "Examine": this.solve(); break;
      case "KeyD": if (!pad) this.openDetailsSheet(); break;
      case "KeyG": if (!pad) this.openPopulateSheet(); break;
      case "KeyH": case "F1": this.help = true; break;
      case "Slash": if (shift) this.help = true; else this.searchUi?.input.focus(); break;
      case "BracketLeft": case "PageUp": this.cyclePalette(-1); break;
      case "BracketRight": case "PageDown": this.cyclePalette(1); break;
    }
  }
  private closeReplay() { if (this.replay) { this.replay.playing = false; this.kept = this.replay; } this.replay = null; }
  private openReplay() { if (this.kept) { this.replay = this.kept; this.replay.view = this.makeView(this.replay.states[this.replay.at]); } }
  private togglePlay() {
    const r = this.replay!;
    if (r.at >= r.states.length - 1) this.replayTo(0);
    r.playing = !r.playing; r.next = app.now + 0.15;
  }
  private speed(by: number) { const r = this.replay!; r.speed = Math.max(0, Math.min(SPEEDS.length - 1, r.speed + by)); this.toast(`Replay speed ${SPEEDS[r.speed]}×`); }

  private onDown = (e: PointerEvent) => {
    if (!this.active || sheetOpen()) return;
    audio.init();
    const x = e.clientX * app.dpr, y = e.clientY * app.dpr;
    this.px = x; this.py = y; this.kbCursor = false;
    if (e.pointerType === "mouse") app.input = "keys";
    this.props = false;
    if (this.padMenu) { this.padMenu = null; return; }
    if (this.help) { this.help = false; return; }
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (this.hitAt(h, x, y)) {
        if (e.button === 2) h.right?.(); else if (e.button === 0 && h.on) { audio.sfx("move"); h.on(); this.palDrag = this.mode === "edit" && inBox(this.boxes.pal, x, y); }
        return;
      }
    }
    if (this.mode !== "edit" || this.replay || !this.view || !inBox(this.boxes.room, x, y)) return;
    const hx = this.pickHex(this.view, x, y);
    if (!hx) {
      // the sealed alcoves under the room hold its rules: they are edited in Details
      if (e.button === 0 && this.overAlcoves(this.view, x, y)) { this.openDetailsSheet(); return; }
      if (e.button === 0 && this.tool === "select") this.sel = null;
      return;
    }
    if (e.button === 0 && this.tool !== "select") { this.fhex = hx; this.focusItem = (this.cell(hx.x, hx.y)?.items.length ?? 0) - 1; }
    this.pressHex(hx.x, hx.y, e.button, e.altKey);
  };
  private onMove = (e: PointerEvent) => {
    if (!this.active) return;
    // with the controller in use the pointer is hidden, and a nudged mouse must not move the hover (it comes back
    // when the mouse really moves: see app.ts)
    if (app.input === "pad") return;
    const x = e.clientX * app.dpr, y = e.clientY * app.dpr;
    this.px = x; this.py = y;
    this.hoverHex = this.mode === "edit" && !this.replay && this.view && inBox(this.boxes.room, x, y) && !sheetOpen() ? this.pickHex(this.view, x, y) : null;
    this.hoverAlcove = !this.hoverHex && this.mode === "edit" && !this.replay && !!this.view && inBox(this.boxes.room, x, y) && !sheetOpen() && this.overAlcoves(this.view, x, y);
    if (this.hoverHex) this.kbCursor = false;
    const h = this.hoverHex;
    if (this.stroke && h) this.strokeAt(h.x, h.y);
    if (this.selDrag && h && this.sel) { this.sel.x1 = h.x; this.sel.y1 = h.y; }
    if (this.grab) {
      // carried off the room, the piece goes back where it was
      this.grab.to = h;
      if (h && (h.x !== this.grab.x || h.y !== this.grab.y)) this.grab.moved = true;
    }
  };
  private onUp = () => {
    if (!this.active) return;
    if (this.grab) this.dropGrab();
    if (this.palDrag) {
      this.palDrag = false;
      const h = this.hoverHex;
      if (h && !this.brush.tool) { this.stroke = { before: JSON.stringify(this.d), erase: false, seen: new Set() }; this.strokeAt(h.x, h.y); this.endStroke(); }
    }
    this.endStroke();
    this.selDrag = false;
  };
  private onWheel = (e: WheelEvent) => {
    if (!this.active || sheetOpen()) return;
    e.preventDefault();
    const x = e.clientX * app.dpr, y = e.clientY * app.dpr, dy = Math.sign(e.deltaY) * Math.min(80, Math.abs(e.deltaY)) * app.dpr;
    if (this.mode === "setup") { this.listScroll = Math.max(0, Math.min(this.listMax, this.listScroll + dy * 1.2)); return; }
    if (inBox(this.boxes.pal, x, y)) { this.palScroll = Math.max(0, Math.min(this.palMax, this.palScroll + dy * 1.2)); return; }
    if (inBox(this.boxes.ins, x, y)) { this.insScroll = Math.max(0, Math.min(this.insMax, this.insScroll + dy * 1.2)); return; }
    if (this.replay) { this.replay.playing = false; this.replayTo(this.replay.at + (e.deltaY > 0 ? 1 : -1), e.deltaY > 0); return; }
    // over the room: turn what stands on the hex under the pointer, or else the brush
    const h = this.view && inBox(this.boxes.room, x, y) ? this.pickHex(this.view, x, y) : null;
    const by = e.deltaY > 0 ? 1 : -1;
    if (h) {
      const c = this.cell(h.x, h.y)!;
      const i = [...c.items.keys()].reverse().find((k) => { const f = fieldsFor(c.items[k].kind); return f.includes("dir") || f.includes("angle"); });
      if (i !== undefined) {
        this.edit((d) => { const p = d.cells[h.y][h.x].items[i]; p.dir = (((p.dir + by) % 6) + 6) % 6; p.raw = undefined; }, `wheel${h.x},${h.y}`);
        this.fhex = h; this.focusItem = i;
        return;
      }
    }
    this.rotateBrush(by);
  };

  // ------------------------------------------------------------ the setup page

  private buildList() {
    const rows: typeof this.listRows = [];
    const st = loadStore();
    const drafts = Object.entries(st.drafts).sort(([, a], [, b]) => b.at - a.at);
    if (drafts.length) {
      rows.push({ label: "Your drafts", head: true, open: () => {} });
      for (const [k, v] of drafts) rows.push({
        label: `${v.d.name || "Untitled"}`, sub: `${v.d.origin ? "from " + v.d.origin + " · " : ""}${v.file ? v.file.split(/[\\/]/).pop() + " · " : ""}${new Date(v.at).toLocaleString()}`,
        open: () => { this.dkey = k; this.load(v.d, v.file ?? null, false); },
        del: () => { const s = loadStore(); delete s.drafts[k]; if (s.last === k) s.last = undefined; putStore(s); if (this.dkey === k) this.dkey = ""; this.buildList(); },
      });
    }
    for (const t of TIERS) {
      if (!t.rooms.length) continue;
      rows.push({ label: `Floor ${t.n === 9 ? "F" : floorNo(t.n)} · ${t.name}`, head: true, open: () => {} });
      for (const r of t.rooms) rows.push({ label: `${r.id}   ${r.name}`, sub: r.type ?? "", open: () => this.openBuilt(r) });
    }
    this.listRows = rows;
    this.listAt = Math.max(0, Math.min(this.listAt, rows.length - 1));
    if (rows[this.listAt]?.head) this.listAt = rows.findIndex((r) => !r.head);
  }
  private setupKey(code: string, repeat: boolean) {
    if (!this.listRows.length) this.buildList();
    const n = this.listRows.length;
    const go = (by: number) => { let i = this.listAt; do { i = (i + by + n) % n; } while (this.listRows[i].head); this.listAt = i; this.scrollListTo(i); audio.sfx("move"); };
    if (code === "ArrowDown") go(1);
    else if (code === "ArrowUp") go(-1);
    else if (code === "PageDown") for (let k = 0; k < 8; k++) go(1);
    else if (code === "PageUp") for (let k = 0; k < 8; k++) go(-1);
    else if ((code === "Enter" || code === "Space") && !repeat) { audio.sfx("select"); this.listRows[this.listAt]?.open(); }
    else if (code === "ArrowLeft" || code === "KeyQ") this.newFloor = Math.max(0, this.newFloor - 1);
    else if (code === "ArrowRight" || code === "KeyE") this.newFloor = Math.min(TIERS.length - 1, this.newFloor + 1);
    else if (code === "KeyN" && !repeat) this.create();
    else if (/^Digit\d$/.test(code)) {
      // a digit jumps to that floor's rooms (9: the Apex)
      const t = TIERS.find((q) => q.n === +code.slice(5));
      const i = t ? this.listRows.findIndex((r) => !r.head && t.rooms.some((q) => r.label.startsWith(q.id + " "))) : -1;
      if (i >= 0) { this.listAt = i; this.scrollListTo(Math.max(0, i - 1)); this.scrollListTo(i); audio.sfx("move"); }
    }
    else if (code === "KeyH" || code === "F1") this.help = true;
    else if (code === "Escape" && !repeat) { audio.sfx("back"); this.quit(); }
  }
  private listRowH() { return app.u * 30; }
  private scrollListTo(i: number) {
    const y = i * this.listRowH(), b = this.boxes.list;
    if (y < this.listScroll) this.listScroll = y;
    if (y + this.listRowH() > this.listScroll + b.h) this.listScroll = y + this.listRowH() - b.h;
  }
  private create() {
    const d = emptyDraft(this.newFloor, this.newW, this.newH);
    // VYSE and a stair to start with, so the room plays at once
    d.cells[this.newH - 2][2].items.push({ kind: "vyse", dir: 0 });
    d.cells[1][this.newW - 3].items.push({ kind: "stair", dir: 0 });
    this.load(d, null);
    this.toast(this.padOn ? `A new room. ${padName("MENU")} → Populate fills it for you. ${padName("A")} paints, ${padName("X")} erases, ${padName("LB")} ${padName("RB")} choose the brush; ${padName("MENU")} → Help shows every button.` : "A new room. Paint with the left button, erase with the right, or press G to have it populated. H shows every key.");
  }

  // ------------------------------------------------------------ drawing helpers

  /** The scrolling area being drawn, if any: its hits are marked with it. */
  private hitArea: "pal" | "ins" | undefined;
  private hit(h: Hit) { h.area ??= this.hitArea; this.hits.push(h); return h; }
  /** Can a hit be clicked where the pointer is: not in a scrolling area, or inside the part of it in view. */
  private hitAt(h: Hit, x: number, y: number) { return x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h && (!h.area || inBox(this.boxes[h.area], x, y)); }
  private btn(c: C, label: string, x: number, y: number, on: () => void, o: { w?: number; tip?: string; title?: string; on?: boolean; dim?: boolean; main?: boolean; size?: number } = {}): number {
    const u = app.u, size = o.size ?? 11;
    c.font = `600 ${u * size}px ${FONT_DISPLAY}`;
    const tw = c.measureText(label).width + label.length * u * 1.6;
    const w = o.w ?? tw + u * 22, h = u * (size + 17);
    const hov = this.px >= x && this.py >= y && this.px < x + w && this.py < y + h && !sheetOpen();
    c.fillStyle = o.on ? rgba(TEAL, 0.2) : o.main ? rgba(GOLD, hov ? 0.3 : 0.2) : rgba(GOLD, hov ? 0.16 : 0.06);
    c.strokeStyle = o.on ? rgba(TEAL, 0.7) : rgba(GOLD, o.dim ? 0.2 : hov ? 0.7 : 0.4); c.lineWidth = Math.max(1, u);
    c.beginPath(); c.roundRect(x, y, w, h, u * 3); c.fill(); c.stroke();
    c.fillStyle = o.dim ? rgba("#bfae8a", 0.4) : o.on ? "#bff5ee" : hov || o.main ? "#fff3cf" : GOLD;
    c.textAlign = "center"; c.textBaseline = "middle";
    const k = fit(c, label, w - u * 8, u * 1.6);
    spaced(c, label, x + w / 2, y + h / 2 + u * 0.5, u * 1.6 * k);
    this.hit({ x, y, w, h, on: o.dim ? undefined : on, tip: o.tip, title: o.title ?? label });
    return w;
  }
  private label(c: C, text: string, x: number, y: number, color = rgba("#7fd9cc", 0.85), size = 10.5, align: CanvasTextAlign = "left") {
    const u = app.u;
    c.font = `600 ${u * size}px ${FONT_DISPLAY}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle";
    if (align === "left") { let cx = x; for (const ch of text) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + u * 2.2; } return cx - x; }
    spaced(c, text, x, y, u * 2.2);
    return 0;
  }
  private text(c: C, s: string, x: number, y: number, size = 15, color = "rgba(233,220,192,0.86)", italic = true, align: CanvasTextAlign = "left") {
    body(c, app.u, size, italic); c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle"; c.fillText(s, x, y);
  }

  // ------------------------------------------------------------ drawing

  // ------------------------------------------------------------ the controller
  // Read here, not through the game's bindings: a console editor's fixed layout (the help has a page for it).
  //   stick  the hex cursor   d-pad  the on-screen buttons (A presses)          A  paint (hold and move: paint a line; on a piece: carry it)
  //   X  erase (hold and move)               Y  take what is on the hex as the brush
  //   B  cancel, back out                    LB RB  the palette, one by one   LT RT  the palette, group by group
  //   RS ← →  turn, RS ↑ ↓  colour (what stands on the hex, else the brush)    RS click  the inspector
  //   LS click  paint / select tool          VIEW  undo                       MENU  everything else

  private padTick() {
    for (const e of this.pad.poll()) {
      if (e.kind !== "up") {
        if (app.input !== "pad") { app.input = "pad"; }
        audio.init();
        // the mouse pointer is hidden now: nothing should stay lit under where it was
        this.px = this.py = -1e5; this.hoverHex = null; this.hoverAlcove = false; this.hoverTip = null;
        if (this.bf) { this.px = this.bf.x; this.py = this.bf.y; }
      }
      this.padEvent(e.b, e.kind, e.dpad);
    }
    const sheetHint = `${padName("A")}|choose  ${padName("B")}|close  ✚|move  ${padName("MENU")}|ok`;
    sheetPadSync(this.active && this.padOn, sheetHint);
  }

  private padEvent(b: PadBtn, kind: "down" | "repeat" | "up", dpad = false) {
    // letting go of A or X ends what it started, whatever opened meanwhile
    if (kind === "up") { if (b === this.padHold) this.padRelease(); return; }
    const down = kind === "down";
    if (this.help) { if (down) this.help = false; return; }
    if (sheetOpen()) { sheetPad(b); return; }
    if (this.padMenu) { this.menuPad(b, down); return; }
    if (this.mode === "setup") { this.setupPad(b, down); return; }
    if (this.replay) { this.replayPad(b, down); return; }
    if (this.props) { this.propsPad(b, down); return; }
    if (this.buttonPad(b, down, dpad)) return;
    this.editPad(b, down);
  }

  /** Clickable things on screen now, for the d-pad: the buttons, the palette, the art arrows. */
  private padTargets() { return this.hits.filter((h) => h.on && h.w > 0 && h.h > 0); }
  /** Is a hit's middle in view (a hit in the palette or the inspector can be scrolled away)? */
  private hitShown(h: Hit) { return !h.area || inBox(this.boxes[h.area], h.x + h.w / 2, h.y + h.h / 2); }
  /** The hit the lit ring is on. */
  private bfHit(): Hit | undefined {
    const f = this.bf;
    if (!f) return undefined;
    const all = this.padTargets();
    return all.find((k) => f.x >= k.x && f.y >= k.y && f.x < k.x + k.w && f.y < k.y + k.h && (k.title ?? "") === f.title)
      ?? all.filter((k) => (k.title ?? "") === f.title).sort((a, b) => Math.hypot(a.x + a.w / 2 - f.x, a.y + a.h / 2 - f.y) - Math.hypot(b.x + b.w / 2 - f.x, b.y + b.h / 2 - f.y))[0];
  }
  /** Scroll the palette or the inspector so a hit in it is wholly in view: how far it moved up the screen. */
  private reveal(h: Hit): number {
    if (!h.area) return 0;
    const box = this.boxes[h.area], u = app.u;
    const pal = h.area === "pal", was = pal ? this.palScroll : this.insScroll, max = pal ? this.palMax : this.insMax;
    let to = was;
    // (going up the palette, its group's name above the row shows too)
    const above = pal ? u * 30 : u * 4;
    if (h.y < box.y + above) to = was - (box.y + above - h.y);
    else if (h.y + h.h > box.y + box.h - u * 4) to = was + (h.y + h.h - (box.y + box.h - u * 4));
    to = Math.max(0, Math.min(max, to));
    if (pal) this.palScroll = to; else this.insScroll = to;
    return to - was;
  }
  /** The d-pad goes from button to button, A presses the one lit, B or the stick goes back to the room. */
  private buttonPad(b: PadBtn, down: boolean, dpad: boolean): boolean {
    const dir = this.dirOf(b);
    // while A or X is held (a line, a box, a piece carried) or a paste is placed, the d-pad moves the cursor as ever
    if (!this.bf && (this.padHold || this.pasting || this.grab)) return false;
    if (dir && dpad) {
      const cur = this.bfHit();
      // what is scrolled out of view counts only from inside its own area: the d-pad scrolls the palette (or the
      // inspector) on, and never jumps from the top bar into a part of it out of sight
      const all = this.padTargets().filter((h) => h !== cur && (this.hitShown(h) || (cur?.area && h.area === cur.area)));
      if (!all.length) return true;
      const mid = (h: Hit) => ({ x: h.x + h.w / 2, y: h.y + h.h / 2 });
      let next: Hit | undefined;
      if (!this.bf) next = all.find((h) => h.title === "ROOMS") ?? all[0];
      else {
        const f = this.bf;
        const nearestOf = (list: Hit[]) => {
          const side = (lo: number, len: number, at: number) => Math.max(0, lo - at, at - (lo + len));
          const ways = list.map((h) => {
            // along: how far on that way; across: how far to the side of the ring the button's edge is (none if it
            // spans the ring: a wide box)
            const m = mid(h);
            return { h, along: (m.x - f.x) * dir[0] + (m.y - f.y) * dir[1], across: dir[0] ? side(h.y, h.h, f.y) : side(h.x, h.w, f.x) };
          }).filter((k) => k.along > app.u * 4
            // at an edge of the screen's parts, nothing far off to the side (down from the inspector is not the
            // palette); up always finds the top bar
            && !(dir[1] >= 0 && k.across > k.along * 3));
          if (!ways.length) return undefined;
          if (dir[1]) {
            // up and down go to the nearest row first, then to what in it is nearest the ring
            const row = Math.min(...ways.map((k) => k.along)) + app.u * 14;
            return ways.filter((k) => k.along <= row).sort((p, q) => p.across - q.across || p.along - q.along)[0].h;
          }
          return ways.sort((p, q) => p.along + p.across * 2.5 - (q.along + q.across * 2.5))[0].h;
        };
        // inside the palette or the inspector, the next thing in it that way comes first: it scrolls on to its end
        next = (cur?.area ? nearestOf(all.filter((h) => h.area === cur.area)) : undefined) ?? nearestOf(all);
      }
      if (next) {
        const m = mid(next);
        m.y -= this.reveal(next);
        this.bf = { x: m.x, y: m.y, title: next.title ?? "" }; this.px = m.x; this.py = m.y; audio.sfx("move");
        // in the palette the ring is the brush: what it rests on is picked (not what it passes over on its way)
        this.bfRest = next.area === "pal" ? { title: next.title ?? "", at: performance.now() + 330 } : null;
      }
      return true;
    }
    if (!this.bf) return false;
    if (dir) { this.bf = null; this.px = this.py = -1e5; return false; }   // the stick: back to the hex cursor
    if (!down) return true;
    if (b === "B") { this.bf = null; this.px = this.py = -1e5; return true; }
    if (b === "A") {
      const h = this.bfHit();
      if (h?.on) { audio.sfx("move"); h.on(); }
      return true;
    }
    return false;
  }
  /** After drawing: the lit button follows its button if the screen moved, and wears a ring. */
  private padButtonRing(c: C) {
    const f = this.bf;
    if (!f) return;
    if (!this.padOn || this.mode !== "edit" || this.replay || this.props || this.padMenu) { if (!this.padOn || this.mode !== "edit") this.bf = null; return; }
    const h = this.bfHit();
    if (!h) { this.bf = null; return; }
    f.x = h.x + h.w / 2; f.y = h.y + h.h / 2; this.px = f.x; this.py = f.y;
    if (this.bfRest && this.bfRest.title === f.title && performance.now() >= this.bfRest.at) { this.bfRest = null; h.on?.(); }
    const u = app.u;
    c.save(); c.strokeStyle = rgba(GOLD, 0.95); c.lineWidth = Math.max(2, u * 2); c.shadowColor = GOLD; c.shadowBlur = u * 8;
    c.beginPath(); c.roundRect(h.x - u * 3, h.y - u * 3, h.w + u * 6, h.h + u * 6, u * 5); c.stroke(); c.restore();
  }

  /** Where the cursor is: the hex in focus, or the middle of the room. */
  private padCur() {
    const f = this.fhex && this.cell(this.fhex.x, this.fhex.y) ? this.fhex : { x: Math.floor(this.d.w / 2), y: Math.floor(this.d.h / 2) };
    return f;
  }
  private dirOf(b: PadBtn): [number, number] | null {
    return b === "up" ? [0, -1] : b === "down" ? [0, 1] : b === "left" ? [-1, 0] : b === "right" ? [1, 0] : null;
  }

  private editPad(b: PadBtn, down: boolean) {
    const dir = this.dirOf(b);
    if (dir) { this.padCursor(dir[0], dir[1]); return; }
    // these repeat while held; the rest act once
    switch (b) {
      case "LB": this.cyclePalette(-1); return;
      case "RB": this.cyclePalette(1); return;
      case "LT": this.cycleGroup(-1); return;
      case "RT": this.cycleGroup(1); return;
      case "rleft": this.padTurn(-1); return;
      case "rright": this.padTurn(1); return;
      case "rup": this.padColour(1); return;
      case "rdown": this.padColour(-1); return;
    }
    if (!down) return;
    const cur = this.padCur();
    switch (b) {
      case "A": this.padPress("A"); break;
      case "X": this.padPress("X"); break;
      case "Y": this.kbCursor = true; this.fhex = cur; this.eyedrop(cur.x, cur.y); break;
      case "B": this.padBack(); break;
      case "VIEW": this.undo(); break;
      case "MENU": this.openPadMenu(); break;
      case "LS": this.setTool(this.tool === "paint" ? "select" : "paint"); break;
      case "RS": this.props = true; this.insAt = 0; audio.sfx("move"); break;
    }
  }
  private setTool(t: "paint" | "select") {
    this.tool = t;
    if (t === "select") this.toast(`Select: hold ${padName("A")} and move to choose a box of hexes. ${padName("MENU")} copies, cuts, fills or clears it.`);
    else this.toast(`Paint: ${this.brushName()}`);
  }
  private padCursor(dx: number, dy: number) {
    const cur = this.padCur();
    const n = { x: Math.max(0, Math.min(this.d.w - 1, cur.x + dx)), y: Math.max(0, Math.min(this.d.h - 1, cur.y + dy)) };
    this.kbCursor = true;
    this.fhex = n; this.focusItem = (this.cell(n.x, n.y)?.items.length ?? 0) - 1;
    if (this.padHold) this.padDrag(n);
  }
  /** A (paint) or X (erase) goes down on the cursor's hex: as the left or right mouse button would. */
  private padPress(b: "A" | "X") {
    if (this.padHold) return;
    const cur = this.padCur();
    this.kbCursor = true; this.fhex = cur; this.focusItem = (this.cell(cur.x, cur.y)?.items.length ?? 0) - 1;
    this.padHold = b;
    this.pressHex(cur.x, cur.y, b === "A" ? 0 : 2, false);
  }
  /** The cursor moved with A or X held: the stroke, the box or the carried piece follows it. */
  private padDrag(h: { x: number; y: number }) {
    if (this.stroke) this.strokeAt(h.x, h.y);
    if (this.selDrag && this.sel) { this.sel.x1 = h.x; this.sel.y1 = h.y; }
    if (this.grab) { this.grab.to = h; if (h.x !== this.grab.x || h.y !== this.grab.y) this.grab.moved = true; }
  }
  private padRelease() {
    this.padHold = null;
    if (this.grab) this.dropGrab();
    this.endStroke();
    this.selDrag = false;
  }
  /** B: undo the last thing begun, one at a time; it never leaves the editor (MENU → Back to the rooms does). */
  private padBack() {
    if (this.grab) { const g = this.grab; this.grab = null; this.fhex = { x: g.x, y: g.y }; this.toast("Put back where it was."); return; }
    if (this.solving) { this.stopSolve(); return; }
    if (this.result) { this.result = null; return; }
    if (this.pasting) { this.pasting = false; return; }
    if (this.sel) { this.sel = null; return; }
    if (this.tool === "select") { this.setTool("paint"); return; }
    if (this.search) { this.clearSearch(); this.toast("The whole palette again."); return; }
    this.toast(`Nothing to cancel. ${padName("MENU")} opens the menu: play, solve, save, details, the rooms.`);
  }
  /** RS ← →: turn what stands on the cursor's hex (as the wheel does over it), else the brush. */
  private padTurn(by: number) {
    const h = this.padCur(), c = this.cell(h.x, h.y);
    const i = c ? [...c.items.keys()].reverse().find((k) => { const f = fieldsFor(c.items[k].kind); return f.includes("dir") || f.includes("angle"); }) : undefined;
    if (i !== undefined) {
      this.edit((d) => { const p = d.cells[h.y][h.x].items[i]; p.dir = (((p.dir + by) % 6) + 6) % 6; p.raw = undefined; }, `wheel${h.x},${h.y}`);
      this.fhex = h; this.focusItem = i;
      return;
    }
    this.rotateBrush(by);
  }
  /** RS ↑ ↓: the next colour of what stands on the cursor's hex, else of the brush. */
  private padColour(by: number) {
    const h = this.padCur(), c = this.cell(h.x, h.y);
    const i = c ? [...c.items.keys()].reverse().find((k) => fieldsFor(c.items[k].kind).includes("color")) : undefined;
    if (i !== undefined && c) {
      const cs = colorsFor(c.items[i].kind), j = Math.max(0, cs.indexOf(c.items[i].color ?? ""));
      this.edit((d) => { const p = d.cells[h.y][h.x].items[i]; p.color = cs[(((j + by) % cs.length) + cs.length) % cs.length] || undefined; p.raw = undefined; }, `color${h.x},${h.y}`);
      this.fhex = h; this.focusItem = i;
      return;
    }
    if (!this.brushPiece || !fieldsFor(this.brushPiece.kind).includes("color")) { this.toast(`${this.brush.label} has no colour.`); return; }
    this.cycleBrushColor(by);
  }
  /** LT RT: the palette a group at a time (tiles, figures, crystals ...), back to what was last chosen in each. */
  private cycleGroup(by: number) {
    const list = this.shownPalette();
    const groups = GROUPS.filter((g) => list.some((e) => e.group === g));
    if (!groups.length) return;
    const gi = groups.indexOf(this.brush.group);
    const g = groups[(((gi < 0 ? 0 : gi + by) % groups.length) + groups.length) % groups.length];
    const last = this.groupLast.get(g);
    const e = last && list.includes(last) ? last : list.find((q) => q.group === g)!;
    this.pick(e);
    this.palWant = e;
    if (this.padOn) this.bfWant = e;
    this.toast(`${g}: ${e.label}`);
  }
  /** MENU → Go to the next problem: the cursor jumps to the hex it concerns. */
  private nextProblem() {
    const at = this.probs.filter((p) => p.at);
    if (!at.length) { this.toast(this.probs.length ? this.probs[0].text : "No problems."); return; }
    const cur = this.padCur();
    const k = at.findIndex((p) => p.at![1] > cur.y || (p.at![1] === cur.y && p.at![0] > cur.x));
    const p = at[k < 0 ? 0 : k];
    this.fhex = { x: p.at![0], y: p.at![1] }; this.kbCursor = true; this.focusItem = (this.cell(p.at![0], p.at![1])?.items.length ?? 0) - 1;
    this.toast(p.text);
  }

  // the controller's menu: everything the top bar's buttons and the keyboard's shortcuts do
  private openPadMenu() {
    const items: MenuItem[] = [];
    const add = (label: string, on: () => void, o: { dim?: boolean; gap?: boolean; note?: string } = {}) => items.push({ label, on, ...o });
    if (this.replay) add("Back to editing", () => this.closeReplay(), { note: padName("B") });
    add("Play the room", () => this.play(), { note: "the game itself" });
    if (this.gameRoom()) add("Update room in game…", () => this.toGame(), { note: `room ${this.d.origin}: update it, or play it as it is` });
    add("Solve", () => this.solve(), { note: "the shortest way" });
    if (this.kept && !this.replay) add("Step through the solution", () => this.openReplay());
    if (this.result && this.result.solvable === null) { const st = this.result.states; add("Search 4× deeper", () => this.solve(Math.min(40_000_000, st * 4))); }
    add("Save", () => this.save(false), { gap: true, note: this.file ? this.file.split(/[\\/]/).pop() : "a new puzzle file" });
    add("Save as…", () => this.save(true));
    add("Details…", () => this.openDetailsSheet(), { note: "name, hint, carvings, size" });
    add("Populate…", () => this.openPopulateSheet(), { note: "fill the room with a simple puzzle" });
    add("What it does…", () => this.aboutHere(), { note: "the brush and the hex in focus" });
    add("What every piece does…", () => this.aboutAll(), { note: "every piece, tile, sign and tool" });
    add("Undo", () => this.undo(), { gap: true, dim: !this.undoStack.length, note: padName("VIEW") });
    add("Redo", () => this.redo(), { dim: !this.redoStack.length });
    add(this.tool === "select" ? "Paint tool" : "Select tool", () => this.setTool(this.tool === "select" ? "paint" : "select"), { gap: true, note: padName("LS") });
    add("Copy the box", () => this.copy(), { dim: !this.sel });
    add("Cut the box", () => this.copy(true), { dim: !this.sel });
    add("Paste", () => { this.pasting = true; this.toast(`Move to where the top-left corner goes: ${padName("A")} pastes, ${padName("B")} cancels.`); }, { dim: !this.clip });
    add("Fill the box with the brush", () => this.fillSel(), { dim: !this.sel });
    add("Clear the box", () => this.deleteSel(), { dim: !this.sel });
    add("Choose the whole room", () => { this.tool = "select"; this.sel = { x0: 0, y0: 0, x1: this.d.w - 1, y1: this.d.h - 1 }; });
    add("Properties of the brush and the hex", () => { this.props = true; this.insAt = 0; }, { gap: true, note: padName("RS") });
    add("Search the palette…", () => this.padSearch(), { note: this.search ? `now: ${this.search}` : "type a name" });
    if (this.search) add("Show the whole palette", () => this.clearSearch());
    add("Go to the next problem", () => this.nextProblem(), { dim: !this.probs.length });
    if (this.spare) add("Trim spare stone", () => { const q = this.spare; if (q) { this.resizeRoom(-q.l, -q.t, -q.r, -q.b); this.toast(`Spare stone trimmed. Undo (${padName("VIEW")}) puts it back.`); } });
    add("Open a puzzle file…", () => this.openFile(), { gap: true });
    add("Copy as TypeScript…", () => this.exportTS());
    add("Back to the rooms", () => this.backToRooms(), { gap: true });
    add("Help", () => (this.help = true));
    add("Leave the designer", () => this.quit());
    this.padMenu = { at: 0, items };
    audio.sfx("select");
  }
  private menuPad(b: PadBtn, down: boolean) {
    const m = this.padMenu!;
    const n = m.items.length;
    if (b === "up" || b === "down" || b === "LB" || b === "RB") {
      const by = b === "up" ? -1 : b === "down" ? 1 : b === "LB" ? -6 : 6;
      m.at = Math.abs(by) > 1 ? Math.max(0, Math.min(n - 1, m.at + by)) : (m.at + by + n) % n;
      audio.sfx("move");
      return;
    }
    if (!down) return;
    if (b === "B" || b === "MENU") { this.padMenu = null; audio.sfx("back"); return; }
    if (b === "A") {
      const it = m.items[m.at];
      if (it.dim) { audio.sfx("back"); return; }
      this.padMenu = null;
      audio.sfx("select");
      it.on();
    }
  }

  private replayPad(b: PadBtn, down: boolean) {
    const r = this.replay!;
    if (b === "left" || b === "LB") { r.playing = false; this.replayTo(r.at - 1); return; }
    if (b === "right" || b === "RB") { r.playing = false; this.replayTo(r.at + 1, true); return; }
    if (!down) return;
    if (b === "A") this.togglePlay();
    else if (b === "up") this.speed(1);
    else if (b === "down") this.speed(-1);
    else if (b === "LT") { r.playing = false; this.replayTo(0); }
    else if (b === "RT") { r.playing = false; this.replayTo(r.states.length - 1); }
    else if (b === "B") this.closeReplay();
    else if (b === "MENU") this.openPadMenu();
  }

  /** The inspector under the controller: ↑ ↓ a row, ← → change it, A use it, X remove (a piece), B done. */
  private propsPad(b: PadBtn, down: boolean) {
    const rows = this.insRows, n = rows.length;
    this.insAt = Math.max(0, Math.min(n - 1, this.insAt));
    const row = rows[this.insAt];
    if (b === "up" || b === "down") { if (n) this.insAt = (this.insAt + (b === "down" ? 1 : -1) + n) % n; return; }
    if (b === "left") { row?.prev?.(); return; }
    if (b === "right") { row?.next?.(); return; }
    if (!down) return;
    if (b === "A") (row?.click ?? row?.next)?.();
    else if (b === "X") row?.del?.();
    else if (b === "B" || b === "RS") { this.props = false; audio.sfx("back"); }
    else if (b === "VIEW") this.undo();
    else if (b === "MENU") this.openPadMenu();
  }

  private setupPad(b: PadBtn, down: boolean) {
    if (!this.listRows.length) this.buildList();
    if (this.setupCol === "left") {
      const rows = this.setupRows, n = rows.length;
      this.setupAt = Math.max(0, Math.min(n - 1, this.setupAt));
      const row = rows[this.setupAt];
      if (b === "up" || b === "down") { if (n) { this.setupAt = (this.setupAt + (b === "down" ? 1 : -1) + n) % n; audio.sfx("move"); } return; }
      if (b === "left") { if (row?.prev) row.prev(); return; }
      if (b === "right") { if (row?.next) row.next(); else { this.setupCol = "list"; audio.sfx("move"); } return; }
      if (!down) return;
      if (b === "A") { audio.sfx("select"); (row?.click ?? row?.next)?.(); }
      else if (b === "B") { audio.sfx("back"); this.quit(); }
      else if (b === "MENU" || b === "VIEW") this.help = true;
      return;
    }
    // the room list
    if (b === "left") { this.setupCol = "left"; audio.sfx("move"); return; }
    if (b === "up") { this.setupKey("ArrowUp", !down); return; }
    if (b === "down") { this.setupKey("ArrowDown", !down); return; }
    if (b === "LB") { this.setupKey("PageUp", !down); return; }
    if (b === "RB") { this.setupKey("PageDown", !down); return; }
    if (b === "LT" || b === "RT") {
      // to the previous or next heading's first room (a floor, or your drafts)
      // (first rooms: the row after each heading; back from the middle of a floor goes to its first room)
      const firsts = this.listRows.map((r, k) => (k > 0 && this.listRows[k - 1].head && !r.head ? k : -1)).filter((k) => k >= 0);
      const i = b === "RT" ? firsts.find((k) => k > this.listAt) ?? -1 : [...firsts].reverse().find((k) => k < this.listAt) ?? -1;
      if (i >= 0) { this.listAt = i; this.scrollListTo(Math.max(0, i - 1)); this.scrollListTo(i); audio.sfx("move"); }
      return;
    }
    if (!down) return;
    if (b === "A") this.setupKey("Enter", false);
    else if (b === "B") this.setupKey("Escape", false);
    else if (b === "X") { const r = this.listRows[this.listAt]; if (r?.del) { audio.sfx("back"); r.del(); } }
    else if (b === "MENU" || b === "VIEW") this.help = true;
  }

  update() {
    this.padTick();
    const r = this.replay;
    if (r?.playing && app.now >= r.next) {
      if (r.at >= r.states.length - 1) r.playing = false;
      else { this.replayTo(r.at + 1, true); r.next = app.now + 0.55 / SPEEDS[r.speed]; }
    }
  }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    this.hits = [];
    drawSky(c, w, h, now, 0.5);
    c.fillStyle = rgba(NIGHT, 0.6); c.fillRect(0, 0, w, h);
    if (this.mode === "setup") { this.searchUi?.place(0, 0, 0, 0, app.dpr, false); this.drawSetup(c, w, h); }
    else this.drawEdit(c, w, h, now, dt);
    this.padButtonRing(c);
    this.drawToast(c, w, h, now);
    this.drawTip(c, w, h, now);
    if (this.help) this.drawHelp(c, w, h);
  }

  private drawSetup(c: C, w: number, h: number) {
    const u = app.u;
    if (!this.listRows.length) this.buildList();
    vignette(c, w, h, 0.5);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `600 ${u * 34}px ${FONT_DISPLAY}`; c.fillStyle = goldFill(c, u * 64, u * 34); c.shadowColor = rgba(GOLD, 0.45); c.shadowBlur = u * 18;
    spaced(c, "PUZZLE DESIGNER", w / 2, u * 62, u * 10);
    c.shadowBlur = 0;
    ornament(c, w / 2, u * 98, u * 220, u);
    this.text(c, "Make a new room, or start from one of the game's. The game's own rooms are never changed: your rooms are saved as puzzle files.", w / 2, u * 124, 17, "rgba(226,212,184,0.75)", true, "center");

    // left: a new room
    const lw = u * 420, rw0 = u * 640, lx = Math.max(u * 30, (w - lw - rw0 - u * 30) / 2), top = u * 160, ph = h - top - u * 80;
    panel(c, lx, top, lw, ph, u);
    let y = top + u * 34;
    this.label(c, "NEW ROOM", lx + lw / 2, y, rgba(GOLD, 0.95), 13, "center");
    y += u * 40;
    // what the controller can stop on in this panel
    const rows: PadRow[] = [];
    const stepper = (name: string, value: string, dec: () => void, inc: () => void, tip: string) => {
      rows.push({ x: lx + u * 16, y: y - u * 19, w: lw - u * 32, h: u * 38, prev: dec, next: inc });
      this.label(c, name, lx + u * 28, y, rgba("#cfc2a6", 0.85), 11);
      this.btn(c, "◀", lx + lw - u * 270, y - u * 14, dec, { w: u * 34, tip });
      c.font = `600 ${u * 13}px ${FONT_DISPLAY}`; c.fillStyle = "#f2e8d5"; c.textAlign = "center"; c.textBaseline = "middle";
      fit(c, value, u * 160); c.fillText(value, lx + lw - u * 151, y + u);
      this.btn(c, "▶", lx + lw - u * 62, y - u * 14, inc, { w: u * 34, tip });
      y += u * 46;
    };
    const t = TIERS[this.newFloor];
    stepper("ART (PREVIEW)", artName(this.newFloor), () => (this.newFloor = Math.max(0, this.newFloor - 1)), () => (this.newFloor = Math.min(TIERS.length - 1, this.newFloor + 1)), "The floor whose stone and art the room is shown in while you work: a preview only, switch it any time (Q, E). Where the room goes is decided later.");
    // a glimpse of the floor's stone
    const sw = u * 30;
    for (let i = 0; i < 7; i++) drawTile(c, i === 0 || i === 6 ? "wall" : i === 3 ? "grille" : "floor", lx + lw / 2 + (i - 3) * sw * 0.98, y - u * 10, sw, t.alien);
    y += u * 34;
    stepper("WIDTH", String(this.newW), () => (this.newW = Math.max(5, this.newW - 1)), () => (this.newW = Math.min(30, this.newW + 1)), "Hexes across, walls included.");
    stepper("HEIGHT", String(this.newH), () => (this.newH = Math.max(5, this.newH - 1)), () => (this.newH = Math.min(24, this.newH + 1)), "Rows, walls included.");
    y += u * 6;
    const button = (label: string, on: () => void, o: Parameters<typeof this.btn>[5], size = 11) => { this.btn(c, label, lx + u * 28, y, on, { ...o, w: lw - u * 56 }); rows.push({ x: lx + u * 28, y, w: lw - u * 56, h: u * (size + 17), click: on }); };
    button("CREATE THE ROOM", () => this.create(), { main: true, size: 12, tip: "A walled room of this size, with VYSE and a stair to start (N)." }, 12);
    y += u * 64;
    button("OPEN A PUZZLE FILE", () => this.openFile(), { tip: roomsApi() ? "From Documents/VYSE rooms, or any file. You can also drop a file on the window." : "Choose a .vyse file, or drop one on the window." });
    y += u * 44;
    button("IMPORT FROM TEXT", () => this.importText(), { tip: "Paste a room written as in src/levels." });
    y += u * 44;
    if (this.dkey && this.view) button(`BACK TO ${this.d.name.toUpperCase()}`, () => { this.mode = "edit"; }, { tip: "Carry on with the room you were making." });

    // right: the rooms
    const rx = lx + lw + u * 30, rw = Math.min(rw0, w - rx - u * 30);
    panel(c, rx, top, rw, ph, u);
    this.label(c, "START FROM A ROOM", rx + rw / 2, top + u * 34, rgba(GOLD, 0.95), 13, "center");
    const list = (this.boxes.list = { x: rx + u * 16, y: top + u * 62, w: rw - u * 32, h: ph - u * 80 });
    const rh = this.listRowH();
    this.listMax = Math.max(0, this.listRows.length * rh - list.h);
    this.listScroll = Math.min(this.listScroll, this.listMax);
    const moved = Math.abs(this.px - this.lastPx) + Math.abs(this.py - this.lastPy) > 0;
    c.save(); c.beginPath(); c.rect(list.x, list.y, list.w, list.h); c.clip();
    this.listRows.forEach((r, i) => {
      const ry = list.y + i * rh - this.listScroll;
      if (ry + rh < list.y || ry > list.y + list.h) return;
      if (r.head) { this.label(c, r.label.toUpperCase(), list.x + u * 8, ry + rh / 2 + u * 3, rgba("#7fd9cc", 0.9), 10.5); return; }
      const hov = this.px >= list.x && this.px < list.x + list.w && this.py >= Math.max(list.y, ry) && this.py < Math.min(list.y + list.h, ry + rh);
      if (hov && moved) this.listAt = i;
      const on = i === this.listAt;
      if (on) { c.fillStyle = rgba(GOLD, 0.12); c.fillRect(list.x, ry + u * 2, list.w, rh - u * 4); c.fillStyle = GOLD; diamond(c, list.x + u * 10, ry + rh / 2, u * 3.5); c.fill(); }
      c.font = `${on ? 600 : 500} ${u * 13}px ${FONT_DISPLAY}`; c.fillStyle = on ? "#fff3cf" : "rgba(220,206,176,0.85)"; c.textAlign = "left"; c.textBaseline = "middle";
      c.fillText(r.label, list.x + u * 24, ry + rh / 2);
      if (r.sub) this.text(c, r.sub, list.x + list.w - (r.del ? u * 40 : u * 10), ry + rh / 2, 14, "rgba(226,212,184,0.55)", true, "right");
      if (ry >= list.y && ry + rh <= list.y + list.h) {
        this.hit({ x: list.x, y: ry, w: list.w - (r.del ? u * 40 : 0), h: rh, on: () => { this.listAt = i; r.open(); } });
        if (r.del) this.btn(c, "×", list.x + list.w - u * 32, ry + u * 2, r.del, { w: u * 26, size: 9, tip: "Forget this draft (a saved puzzle file is kept)." });
      }
    });
    c.restore();
    this.lastPx = this.px; this.lastPy = this.py;
    const P = padName;
    keyHints(c, u, w - u * 30, h - u * 36, !this.padOn ? [["↑ ↓", "Choose"], ["0 – 9", "Floor"], ["ENTER", "Open"], ["Q E", "Art"], ["N", "New room"], ["H", "Help"], ["ESC", "Leave"]]
      : this.setupCol === "left" ? [["↑ ↓", "Choose"], ["← →", "Change"], [P("A"), "Use"], ["→", "Rooms"], [P("MENU"), "Help"], [P("B"), "Leave"]]
      : [["↑ ↓", "Choose"], [`${P("LT")} ${P("RT")}`, "Floor"], [P("A"), "Open"], ["←", "New room"], ...(this.listRows[this.listAt]?.del ? [[P("X"), "Forget"]] as [string, string][] : []), [P("MENU"), "Help"], [P("B"), "Leave"]], 1, w * 0.6);
    const leaveW = this.btn(c, "LEAVE THE DESIGNER", u * 30, h - u * 52, () => this.quit(), { tip: "Your drafts are kept." });
    rows.push({ x: u * 30, y: h - u * 52, w: leaveW, h: u * 28, click: () => this.quit() });
    this.setupRows = rows;
    if (this.padOn && this.setupCol === "left") this.padRing(c, rows[Math.max(0, Math.min(rows.length - 1, this.setupAt))]);
  }
  /** The controller's ring round a row. */
  private padRing(c: C, r: PadRow | undefined) {
    if (!r) return;
    const u = app.u, pulse = 0.7 + 0.3 * Math.sin(app.now * 6);
    c.save();
    c.strokeStyle = rgba(GOLD, pulse); c.lineWidth = Math.max(2, u * 2); c.shadowColor = rgba(GOLD, 0.6); c.shadowBlur = u * 10;
    c.beginPath(); c.roundRect(r.x - u * 4, r.y - u * 3, r.w + u * 8, r.h + u * 6, u * 5); c.stroke();
    c.restore();
  }

  private drawEdit(c: C, w: number, h: number, now: number, dt: number) {
    const u = app.u;
    const topH = u * 58, botH = u * 34, palW = Math.min(u * 300, w * 0.24), insW = Math.min(u * 320, w * 0.25);
    const room = (this.boxes.room = { x: palW + u * 12, y: topH + u * 8, w: w - palW - insW - u * 24, h: h - topH - botH - u * 16 });
    const r = this.replay;
    // the room itself: the real renderer
    const view = r ? r.view : this.view;
    if (view) {
      const probH = this.probs.length && !r ? Math.min(5, this.probs.length) * u * 20 + u * 14 : 0;
      const panelH = r ? u * 170 : this.solving || this.result ? u * 104 : 0;
      view.hover = null;
      const lx = room.x + u * 10, ly = room.y + probH + u * 6, lw = room.w - u * 20, lh = room.h - probH - panelH - u * 12;
      view.layout(lx, ly, lw, lh, 0, dt);
      this.fitDraft(view, lx, ly, lw, lh);
      view.draw(c, now, dt);
      if (!r) this.drawOverlay(c, view, now);
    } else this.text(c, "The room cannot be drawn.", room.x + room.w / 2, room.y + room.h / 2, 20, "#ff8a70", true, "center");
    if (!r) this.drawProblems(c, room);
    if (!r && !this.solving && !this.result && this.spare && view) {
      const sp = this.spare, bits = [[sp.l, "left"], [sp.t, "top"], [sp.r, "right"], [sp.b, "bottom"]].filter(([n]) => n).map(([n, k]) => `${n} on the ${k}`).join(", ");
      this.btn(c, "TRIM SPARE STONE", room.x + u * 10, room.y + room.h - u * 34, () => { const q = this.spare; if (q) { this.resizeRoom(-q.l, -q.t, -q.r, -q.b); this.toast("Spare stone trimmed. Ctrl+Z puts it back."); } },
        { size: 9, tip: `The game cuts away solid stone beyond a one-hex border, so these faint hexes are never played (${bits}). Trim them from the draft too, and the room is drawn larger.` });
    }
    if (this.solving) this.drawSolving(c, room, now);
    else if (r) this.drawReplay(c, room);
    else if (this.result) this.drawResult(c, room);

    this.drawTop(c, w, topH);
    this.drawPalette(c, { x: 0, y: topH, w: palW, h: h - topH - botH });
    this.drawInspector(c, { x: w - insW, y: topH, w: insW, h: h - topH - botH }, now);
    this.drawBottom(c, w, h, botH);
    this.drawPadMenu(c, w, h);
    // the search box sits over the palette's head
    this.searchUi?.place(u * 14, topH + u * 50, palW - u * 28, u * 28, app.dpr, !this.help);
    // a controller cannot click into the search box: the d-pad stops on it, and A asks for a name with the keyboard on screen
    if (this.padOn) this.hit({ x: u * 14, y: topH + u * 50, w: palW - u * 28, h: u * 28, on: () => this.padSearch(), title: "SEARCH" });
  }
  /** The palette's search, from a controller: a name typed on the keyboard on screen; the first match is the brush. */
  private padSearch() {
    openPrompt("Search the palette", "Part of a piece's name. The palette shows only what matches, and the first match becomes the brush. Leave it empty to see the whole palette again.", this.search, (v) => {
      const was = this.search;
      this.search = v; this.palScroll = 0;
      const first = v ? this.shownPalette()[0] : undefined;
      if (v && !first) { this.search = was; return "Nothing by that name."; }
      if (this.searchUi) this.searchUi.input.value = v;
      if (first) { this.pick(first); this.palWant = first; this.toast(`Brush: ${first.label}. ${padName("B")}, back in the room, shows the whole palette again.`); }
      return null;
    }, () => app.canvas.focus());
  }
  private clearSearch() { this.search = ""; if (this.searchUi) this.searchUi.input.value = ""; this.palWant = this.brush; }

  /** Grid lines, the rail, the selection, the cursor and what the brush would put down. */
  private drawOverlay(c: C, v: RoomView, now: number) {
    const T = v.T, u = app.u, alien = TIERS[this.d.floor]?.alien ?? 0;
    c.save();
    c.lineWidth = Math.max(1, u * 0.8);
    for (let y = 0; y < this.d.h; y++) for (let x = 0; x < this.d.w; x++) {
      const t = this.d.cells[y][x].tile;
      const bx = x - this.offset.dx, by = y - this.offset.dy, spare = bx < 0 || by < 0 || bx >= this.bw || by >= this.bh;
      // spare stone: kept in the draft, trimmed away in play (the view never draws it)
      if (spare && t !== "void") { c.globalAlpha = 0.28; drawTile(c, t, this.sx(v, x, y), this.sy(v, y), T, alien); c.globalAlpha = 1; }
      c.beginPath(); hexPath(c, this.sx(v, x, y), this.sy(v, y), T * 0.98);
      c.strokeStyle = t === "void" ? rgba(GOLD, 0.16) : spare ? rgba(GOLD, 0.1) : "rgba(255,255,255,0.05)";
      c.stroke();
      if (this.inSel(x, y)) { c.fillStyle = rgba(TEAL, 0.18); c.fill(); c.strokeStyle = rgba(TEAL, 0.6); c.stroke(); }
    }
    // the sun boat's rail
    const rail = this.d.rail;
    if (rail.length) {
      c.strokeStyle = rgba(GOLD, 0.75); c.lineWidth = Math.max(1.5, T * 0.05); c.setLineDash([T * 0.1, T * 0.08]);
      c.beginPath(); rail.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](this.sx(v, x, y), this.sy(v, y))); c.stroke(); c.setLineDash([]);
      rail.forEach(([x, y], i) => { c.fillStyle = i === 0 ? "#fff3cf" : rgba(GOLD, 0.9); c.beginPath(); c.arc(this.sx(v, x, y), this.sy(v, y), T * (i === 0 ? 0.1 : 0.06), 0, 6.283); c.fill(); });
    }
    // problems in place
    for (const p of this.probs) if (p.at) {
      const [x, y] = p.at;
      c.beginPath(); hexPath(c, this.sx(v, x, y), this.sy(v, y), T * 0.92);
      c.strokeStyle = p.level === "error" ? `rgba(255,90,60,${0.55 + 0.35 * Math.sin(now * 5)})` : `rgba(255,190,80,${0.45 + 0.25 * Math.sin(now * 4)})`;
      c.lineWidth = Math.max(2, T * 0.06); c.stroke();
    }
    // the hex in focus (the inspector shows it)
    if (this.fhex && this.cell(this.fhex.x, this.fhex.y)) {
      c.beginPath(); hexPath(c, this.sx(v, this.fhex.x, this.fhex.y), this.sy(v, this.fhex.y), T * 0.94);
      c.strokeStyle = rgba(GOLD, this.kbCursor ? 0.6 + 0.35 * Math.sin(now * 6) : 0.55); c.lineWidth = Math.max(2, T * (this.kbCursor ? 0.07 : 0.045)); c.stroke();
    }
    const at = this.kbCursor ? this.fhex : this.hoverHex;
    const g = this.grab, carried = g && g.to && (g.to.x !== g.x || g.to.y !== g.y) ? this.cell(g.x, g.y)?.items[this.cell(g.x, g.y)!.items.length - 1] : null;
    if (g && carried && g.to) {
      // a piece being carried: its hex marked, the piece shown where it would land
      c.beginPath(); hexPath(c, this.sx(v, g.x, g.y), this.sy(v, g.y), T * 0.94); c.setLineDash([T * 0.12, T * 0.08]); c.strokeStyle = rgba(GOLD, 0.7); c.lineWidth = Math.max(1.5, T * 0.035); c.stroke(); c.setLineDash([]);
      const x = this.sx(v, g.to.x, g.to.y), y = this.sy(v, g.to.y);
      c.globalAlpha = 0.8; drawPiece(c, carried, x, y, T, now, 0.85); c.globalAlpha = 1;
      c.beginPath(); hexPath(c, x, y, T * 0.98); c.strokeStyle = rgba("#fff3cf", 0.85); c.lineWidth = Math.max(1.5, T * 0.04); c.stroke();
    } else if (this.pasting && this.clip && at) {
      const o = this.pasteOrigin(at.x, at.y);
      c.globalAlpha = 0.6;
      for (let j = 0; j < this.clip.h; j++) for (let i = 0; i < this.clip.w; i++) {
        const x = o.x + i, y = o.y + j;
        if (!this.cell(x, y)) continue;
        const cell = this.clip.cells[j][i];
        drawTile(c, cell.tile, this.sx(v, x, y), this.sy(v, y), T, alien);
        for (const p of cell.items) drawPiece(c, p, this.sx(v, x, y), this.sy(v, y), T, now, 0.8);
      }
      c.globalAlpha = 1;
    } else if (at && this.tool === "paint" && !this.stroke && !this.brush.tool) {
      // what the brush would put down
      const x = this.sx(v, at.x, at.y), y = this.sy(v, at.y);
      c.globalAlpha = 0.5 + 0.15 * Math.sin(now * 4);
      if (this.brush.tile) drawTile(c, this.brush.tile, x, y, T, alien);
      else if (this.brushPiece) drawPiece(c, this.brushPiece, x, y, T, now, 0.75);
      c.globalAlpha = 1;
      c.beginPath(); hexPath(c, x, y, T * 0.98); c.strokeStyle = rgba("#fff3cf", 0.8); c.lineWidth = Math.max(1.5, T * 0.035); c.stroke();
    } else if (at) {
      c.beginPath(); hexPath(c, this.sx(v, at.x, at.y), this.sy(v, at.y), T * 0.98); c.strokeStyle = rgba(TEAL, 0.85); c.lineWidth = Math.max(1.5, T * 0.035); c.stroke();
    }
    c.restore();
  }

  private drawProblems(c: C, room: Box) {
    if (!this.probs.length) return;
    const u = app.u, shown = this.probs.slice(0, 5);
    const bw = Math.min(room.w - u * 20, u * 720), x = room.x + (room.w - bw) / 2, y = room.y;
    c.fillStyle = "rgba(10,8,14,0.78)"; c.beginPath(); c.roundRect(x, y, bw, shown.length * u * 20 + u * 10, u * 4); c.fill();
    shown.forEach((p, i) => {
      const ly = y + u * 15 + i * u * 20;
      c.fillStyle = p.level === "error" ? "#ff6a50" : "#ffc060"; diamond(c, x + u * 14, ly, u * 4); c.fill();
      body(c, u, 15, false); c.fillStyle = p.level === "error" ? "#ffb4a0" : "#f6dca8"; c.textAlign = "left"; c.textBaseline = "middle";
      let s = p.text + (p.at ? `  (hex ${p.at[0]},${p.at[1]})` : "");
      while (c.measureText(s).width > bw - u * 40 && s.length > 10) s = s.slice(0, -2);
      c.fillText(s, x + u * 26, ly);
      if (p.at) this.hit({ x, y: ly - u * 10, w: bw, h: u * 20, on: () => { this.fhex = { x: p.at![0], y: p.at![1] }; this.focusItem = -1; }, tip: "Show this hex in the inspector." });
    });
    if (this.probs.length > 5) this.text(c, `and ${this.probs.length - 5} more`, x + bw - u * 10, y + u * 15, 13, "rgba(226,212,184,0.6)", true, "right");
  }

  private drawSolving(c: C, room: Box, now: number) {
    const u = app.u, s = this.solving!, bw = Math.min(room.w - u * 20, u * 600), bh = u * 96, x = room.x + (room.w - bw) / 2, y = room.y + room.h - bh - u * 6;
    panel(c, x, y, bw, bh, u);
    // a turning sun: it is working
    const cx = x + u * 48, cy = y + bh / 2;
    c.lineCap = "round";
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6, f = (((k / 12 - now * 0.9) % 1) + 1) % 1;
      c.strokeStyle = rgba(GOLD, 0.15 + 0.85 * f); c.lineWidth = Math.max(1.5, u * 2.4);
      c.beginPath(); c.moveTo(cx + Math.cos(a) * u * 13, cy + Math.sin(a) * u * 13); c.lineTo(cx + Math.cos(a) * u * 23, cy + Math.sin(a) * u * 23); c.stroke();
    }
    c.lineCap = "butt";
    c.fillStyle = GOLD; c.beginPath(); c.arc(cx, cy, u * 6 + Math.sin(now * 4) * u, 0, 6.283); c.fill();
    this.label(c, "SEARCHING FOR THE SHORTEST WAY" + ".".repeat(1 + (Math.floor(now * 2) % 3)), x + u * 90, y + u * 26, rgba(GOLD, 0.95), 12);
    this.text(c, `${s.depth} moves deep  ·  ${fmt(s.states)} positions  ·  ${clock(app.now - s.t0)}`, x + u * 90, y + u * 52, 17, "#f2e8d5", false);
    const fr = Math.min(1, s.states / s.max), bar = bw - u * 226;
    c.fillStyle = rgba(GOLD, 0.12); c.fillRect(x + u * 90, y + u * 72, bar, u * 5);
    c.fillStyle = rgba(TEAL, 0.8); c.fillRect(x + u * 90, y + u * 72, bar * fr, u * 5);
    this.text(c, `of ${fmt(s.max)}`, x + u * 90 + bar, y + u * 84, 12, "rgba(226,212,184,0.6)", true, "right");
    this.btn(c, "CANCEL", x + bw - u * 112, y + bh / 2 - u * 14, () => this.stopSolve(), { w: u * 92, tip: "Stop searching (Esc)." });
  }

  private drawResult(c: C, room: Box) {
    const u = app.u, r = this.result!, bw = Math.min(room.w - u * 20, u * 640), bh = u * 92, x = room.x + (room.w - bw) / 2, y = room.y + room.h - bh - u * 6;
    panel(c, x, y, bw, bh, u);
    if (r.solvable) {
      this.label(c, r.found ? `A WAY THROUGH IN ${r.moves} MOVES` : `SOLVED IN ${r.moves} MOVES`, x + u * 24, y + u * 28, rgba(GOLD, 0.98), 13);
      this.text(c, `${r.found ? "Perhaps not the shortest: Solve looks for that" : r.states ? `${fmt(r.states)} positions searched` : "The shortest way"}  ·  richness ${r.richness}${(r.moves ?? 0) < 12 ? "  ·  under 12 moves: likely too easy" : ""}`, x + u * 24, y + u * 60, 16, (r.moves ?? 0) < 12 ? "#f6dca8" : undefined);
      if (this.kept) this.btn(c, "STEP THROUGH IT", x + bw - u * 300, y + u * 14, () => this.openReplay(), { tip: "Back to the solution, move by move" });
    } else if (r.solvable === false) {
      this.label(c, "NO SOLUTION EXISTS", x + u * 24, y + u * 28, "#ff9a80", 13);
      this.text(c, `The whole room was searched: ${fmt(r.states)} positions, and no way leads up.`, x + u * 24, y + u * 60, 16);
    } else {
      this.label(c, "THE SEARCH GAVE UP", x + u * 24, y + u * 28, "#ffc060", 13);
      this.text(c, `Gave up after ${fmt(r.states)} positions without finding a way. That is not proof there is none.`, x + u * 24, y + u * 60, 16);
      this.btn(c, "SEARCH 4× DEEPER", x + bw - u * 300, y + u * 14, () => this.solve(Math.min(40_000_000, r.states * 4)), { tip: "Takes more memory and time; Cancel stops it." });
    }
    this.btn(c, "DISMISS", x + bw - u * 112, y + u * 14, () => (this.result = null), { w: u * 92 });
  }

  private drawReplay(c: C, room: Box) {
    const u = app.u, r = this.replay!, res = this.result!;
    const bw = Math.min(room.w - u * 10, u * 780), bh = u * 164, x = room.x + (room.w - bw) / 2, y = room.y + room.h - bh;
    panel(c, x, y, bw, bh, u);
    const n = r.moves.length;
    this.label(c, `SOLVED IN ${n} MOVES`, x + u * 22, y + u * 22, rgba(GOLD, 0.98), 13);
    this.text(c, `${fmt(res.states)} positions searched  ·  richness ${res.richness}: the sentences in force change ${res.richness} times${n < 12 ? "  ·  under 12 moves: likely too easy" : ""}`, x + u * 22, y + u * 46, 15, n < 12 ? "#f6dca8" : undefined);
    this.btn(c, "BACK TO EDITING", x + bw - u * 170, y + u * 12, () => this.closeReplay(), { w: u * 150, tip: "Esc" });
    // the transport
    let bx = x + u * 22;
    const by = y + u * 62;
    bx += this.btn(c, "|◀", bx, by, () => { r.playing = false; this.replayTo(0); }, { w: u * 38, tip: "To the start (Home)" }) + u * 6;
    bx += this.btn(c, "◀", bx, by, () => { r.playing = false; this.replayTo(r.at - 1); }, { w: u * 38, tip: "One move back (Left arrow; LB on a controller)" }) + u * 6;
    bx += this.btn(c, r.playing ? "❚❚" : "PLAY", bx, by, () => this.togglePlay(), { w: u * 62, main: true, tip: "Play or pause (Space; A on a controller)" }) + u * 6;
    bx += this.btn(c, "▶", bx, by, () => { r.playing = false; this.replayTo(r.at + 1, true); }, { w: u * 38, tip: "One move on (Right arrow; RB on a controller)" }) + u * 6;
    bx += this.btn(c, "▶|", bx, by, () => { r.playing = false; this.replayTo(r.states.length - 1); }, { w: u * 38, tip: "To the end (End)" }) + u * 16;
    c.font = `600 ${u * 18}px ${FONT_DISPLAY}`; c.fillStyle = goldFill(c, by + u * 14, u * 18); c.textAlign = "left"; c.textBaseline = "middle";
    const counter = `${r.at} / ${n}`;
    c.fillText(counter, bx, by + u * 14);
    bx += Math.max(u * 70, c.measureText(counter).width + u * 20);
    this.label(c, "SPEED", bx, by + u * 14, rgba("#cfc2a6", 0.8), 10);
    bx += u * 56;
    bx += this.btn(c, "−", bx, by, () => this.speed(-1), { w: u * 28, tip: "Slower (−)" }) + u * 2;
    c.font = `600 ${u * 13}px ${FONT_DISPLAY}`; c.fillStyle = "#f2e8d5"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${SPEEDS[r.speed]}×`, bx + u * 22, by + u * 14);
    bx += u * 44;
    this.btn(c, "+", bx, by, () => this.speed(1), { w: u * 28, tip: "Faster (+)" });
    // the moves, the current one lit; a teal dot where the sentences in force change
    let mx = x + u * 22, my = y + u * 110;
    r.moves.forEach((m, i) => {
      c.font = `700 ${u * 11}px ${FONT_MONO}`;
      const t = moveName(m), cw = c.measureText(t).width + u * 12;
      if (mx + cw > x + bw - u * 20) { mx = x + u * 22; my += u * 24; }
      if (my > y + bh - u * 8) return;
      const cur = i === r.at - 1, done = i < r.at;
      c.fillStyle = cur ? rgba(GOLD, 0.55) : done ? rgba(GOLD, 0.14) : "rgba(255,255,255,0.04)";
      c.strokeStyle = rgba(GOLD, cur ? 0.95 : 0.3); c.lineWidth = Math.max(1, u * 0.8);
      c.beginPath(); c.roundRect(mx, my - u * 9, cw, u * 19, u * 3); c.fill(); c.stroke();
      c.fillStyle = cur ? "#1a1408" : done ? GOLD : "rgba(226,212,184,0.7)"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(t, mx + cw / 2, my + u * 0.5);
      const shift = r.keys[i + 1] !== r.keys[i];
      if (shift) { c.fillStyle = TEAL; c.beginPath(); c.arc(mx + cw - u * 2, my - u * 8, u * 2.6, 0, 6.283); c.fill(); }
      this.hit({ x: mx, y: my - u * 9, w: cw, h: u * 19, on: () => { r.playing = false; this.replayTo(i + 1); }, title: `Move ${i + 1}`, tip: `${t}${shift ? ": the sentences in force change here" : ""}` });
      mx += cw + u * 4;
    });
  }

  private drawTop(c: C, w: number, topH: number) {
    const u = app.u;
    const g = c.createLinearGradient(0, 0, 0, topH);
    g.addColorStop(0, "rgba(14,16,30,0.95)"); g.addColorStop(1, "rgba(6,7,14,0.92)");
    c.fillStyle = g; c.fillRect(0, 0, w, topH);
    c.fillStyle = rgba(GOLD, 0.34); c.fillRect(0, topH - 1, w, Math.max(1, u));
    c.font = `600 ${u * 16}px ${FONT_DISPLAY}`; c.fillStyle = goldFill(c, u * 21, u * 16); c.textAlign = "left"; c.textBaseline = "middle";
    let tx = u * 18;
    for (const ch of "PUZZLE DESIGNER") { c.fillText(ch, tx, u * 21); tx += c.measureText(ch).width + u * 3.2; }
    const where = `${this.d.id}  ·  ${this.d.name}  ·  ${this.d.w} × ${this.d.h}${this.dirty ? "  ·  unsaved" : this.file ? "  ·  saved" : ""}`;
    // the buttons, right to left
    let x = w - u * 14;
    const right = (label: string, on: () => void, o: { tip?: string; main?: boolean; dim?: boolean; w?: number } = {}) => {
      c.font = `600 ${u * 11}px ${FONT_DISPLAY}`;
      const bw = o.w ?? c.measureText(label).width + label.length * u * 1.6 + u * 22;
      x -= bw;
      this.btn(c, label, x, u * 14, on, { ...o, w: bw });
      x -= u * 6;
    };
    right("?", () => (this.help = true), { tip: "Every key and what it does (H)", w: u * 30 });
    right("SOLVE", () => this.solve(), { main: true, tip: "Find the shortest way through, then step through it (S)" });
    right("PLAY", () => this.play(), { main: true, tip: "Play the room in the game itself. Esc, then Back to the designer, to return (P)" });
    x -= u * 8;
    right("REDO", () => this.redo(), { dim: !this.redoStack.length, tip: "Ctrl+Y" });
    right("UNDO", () => this.undo(), { dim: !this.undoStack.length, tip: "Ctrl+Z" });
    x -= u * 8;
    right("COPY TS", () => this.exportTS(), { tip: "The room as TypeScript, for reference (Ctrl+E)" });
    right("SAVE AS", () => this.save(true), { tip: "Save to a new puzzle file (Ctrl+Shift+S)" });
    right("SAVE", () => this.save(false), { tip: (this.file ? `Save to ${this.file}` : "Save as a new puzzle file") + " (Ctrl+S)" });
    right("OPEN", () => this.openFile(), { tip: "Open a puzzle file (Ctrl+O)" });
    right("POPULATE", () => this.openPopulateSheet(), { tip: "Fill the room with a simple puzzle for a floor you choose (G)" });
    right("DETAILS", () => this.openDetailsSheet(), { tip: "Name, hint, notes, carvings, flags, size, the sun boat's pace (D)" });
    right("ROOMS", () => this.backToRooms(), { tip: "New room, open a room, your drafts (Esc)" });
    c.font = `italic 500 ${u * 15}px ${FONT_TEXT}`; c.fillStyle = "rgba(127,217,204,0.9)"; c.textAlign = "left"; c.textBaseline = "middle";
    let s = where;
    while (c.measureText(s).width > x - u * 30 && s.length > 8) s = s.slice(0, -2);
    c.fillText(s === where ? s : s + "…", u * 18, u * 42);
  }

  private drawPalette(c: C, b: Box) {
    const u = app.u;
    c.fillStyle = "rgba(8,9,18,0.86)"; c.fillRect(b.x, b.y, b.w, b.h);
    c.fillStyle = rgba(GOLD, 0.25); c.fillRect(b.x + b.w - 1, b.y, Math.max(1, u), b.h);
    let x = b.x + u * 14;
    x += this.btn(c, "PAINT", x, b.y + u * 10, () => (this.tool = "paint"), { on: this.tool === "paint", tip: "Paint with the brush: left button paints, right button erases (B)" }) + u * 6;
    x += this.btn(c, "SELECT", x, b.y + u * 10, () => (this.tool = "select"), { on: this.tool === "select", tip: "Drag a box of hexes, then Ctrl+C, Ctrl+X, Delete, or F to fill (V)" }) + u * 6;
    if (this.sel) this.btn(c, "FILL", x, b.y + u * 10, () => this.fillSel(), { tip: "Paint the brush over every chosen hex (F)" });
    const list = (this.boxes.pal = { x: b.x, y: b.y + u * 86, w: b.w, h: b.h - u * 86 });
    const shown = this.shownPalette();
    const cs = u * 54, capH = u * 13, cols = Math.max(1, Math.floor((b.w - u * 24) / cs)), gap = cols > 1 ? (b.w - u * 24 - cols * cs) / (cols - 1) : 0;
    c.save(); c.beginPath(); c.rect(list.x, list.y, list.w, list.h); c.clip();
    let y = list.y + u * 4 - this.palScroll;
    let want: number | null = null;
    const alien = TIERS[this.d.floor]?.alien ?? 0;
    this.hitArea = "pal";
    for (const g of GROUPS) {
      const items = shown.filter((e) => e.group === g);
      if (!items.length) continue;
      this.label(c, g.toUpperCase(), b.x + u * 14, y + u * 10, rgba("#7fd9cc", 0.85), 10);
      y += u * 24;
      items.forEach((e, i) => {
        const cx = b.x + u * 12 + (i % cols) * (cs + gap), cy = y + Math.floor(i / cols) * (cs + capH + u * 4);
        if (this.palWant === e) {
          this.palWant = null;
          if (cy < list.y) want = this.palScroll - (list.y - cy) - u * 30;
          else if (cy + cs + capH > list.y + list.h) want = this.palScroll + (cy + cs + capH - list.y - list.h) + u * 10;
        }
        // every entry is a hit, those out of view too, so the d-pad can go on to them (a click only lands in view)
        this.hit({ x: cx, y: cy, w: cs, h: cs + capH, on: () => this.pick(e), title: e.label, tip: e.tip });
        if (this.bfWant === e) { this.bfWant = null; this.bf = { x: cx + cs / 2, y: cy + (cs + capH) / 2, title: e.label }; }
        if (cy + cs + capH < list.y || cy > list.y + list.h) return;
        const on = this.brush === e, hov = inBox({ x: cx, y: cy, w: cs, h: cs + capH }, this.px, this.py) && inBox(list, this.px, this.py);
        // the brush wears the same box as the controller's ring (one box, not two); with the ring away on a button
        // it keeps only a faint one
        const ringAway = this.padOn && !!this.bf && !(this.bf.x >= cx && this.bf.x < cx + cs && this.bf.y >= cy && this.bf.y < cy + cs + capH);
        c.fillStyle = on ? rgba(GOLD, ringAway ? 0.08 : 0.22) : hov ? rgba(GOLD, 0.1) : "rgba(255,255,255,0.025)";
        c.strokeStyle = on ? rgba(GOLD, ringAway ? 0.35 : 0.95) : rgba(GOLD, hov ? 0.5 : 0.12); c.lineWidth = Math.max(1, u * (on ? 2 : 0.8));
        c.beginPath(); c.roundRect(cx, cy, cs, cs + capH, u * 4); c.fill(); c.stroke();
        c.drawImage(iconOf(e, Math.round(cs - u * 6), alien), cx + u * 3, cy + u * 1);
        c.font = `600 ${u * 8}px ${FONT_DISPLAY}`; c.fillStyle = on ? "#fff3cf" : "rgba(214,200,170,0.8)"; c.textAlign = "center"; c.textBaseline = "middle";
        const cap = e.label.replace(/ crystal$| torch$| filter$/i, "").toUpperCase();
        fit(c, cap, cs - u * 4);
        c.fillText(cap, cx + cs / 2, cy + cs + capH / 2 - u * 2);
      });
      y += Math.ceil(items.length / cols) * (cs + capH + u * 4) + u * 8;
    }
    this.hitArea = undefined;
    if (!shown.length) this.text(c, "Nothing by that name.", b.x + b.w / 2, list.y + u * 40, 16, "rgba(226,212,184,0.6)", true, "center");
    c.restore();
    this.palMax = Math.max(0, y + this.palScroll - list.y - list.h + u * 10);
    if (want !== null) this.palScroll = Math.max(0, want);
    this.palScroll = Math.min(this.palScroll, this.palMax);
  }

  /** Rows for a piece's properties; `set` applies a change (to the brush, or to the room with undo). */
  private fieldRows(c: C, p: Piece, x: number, y: number, w: number, set: (fn: (q: Piece) => void, merge?: string) => void): number {
    const u = app.u, rh = u * 30;
    const row = (name: string, value: string, prev: () => void, next: () => void, click?: () => void, tip?: string, swatch?: string) => {
      this.label(c, name, x, y + rh / 2, rgba("#cfc2a6", 0.8), 9.5);
      const vx = x + w * 0.36, vw = w * 0.64;
      this.btn(c, "◀", vx, y + u * 2, prev, { w: u * 26, size: 9, tip });
      this.btn(c, "▶", vx + vw - u * 26, y + u * 2, next, { w: u * 26, size: 9, tip });
      const mid = vx + vw / 2;
      if (swatch) { c.fillStyle = swatch; c.strokeStyle = "rgba(0,0,0,0.5)"; c.beginPath(); c.arc(vx + u * 40, y + rh / 2, u * 5.5, 0, 6.283); c.fill(); c.stroke(); }
      c.font = `600 ${u * 12}px ${FONT_DISPLAY}`; c.fillStyle = click ? "#bff5ee" : "#f2e8d5"; c.textAlign = "center"; c.textBaseline = "middle";
      fit(c, value, vw - u * (swatch ? 84 : 64));
      c.fillText(value, mid + (swatch ? u * 8 : 0), y + rh / 2);
      if (click) this.hit({ x: vx + u * 28, y, w: vw - u * 56, h: rh, on: click, tip: tip ?? "Click to choose" });
      this.rowsNext.push({ x, y, w, h: rh, prev, next, click });
      y += rh;
    };
    const turn = (by: number) => () => set((q) => { q.dir = (((q.dir + by) % 6) + 6) % 6; }, "dir");
    for (const f of fieldsFor(p.kind) as FieldId[]) {
      if (f === "dir") row("FACING", `${DIR_NAMES[p.dir] ?? p.dir}  ${"→↘↙←↖↗"[p.dir] ?? ""}`, turn(-1), turn(1), undefined, "Which way it faces (R; or the wheel over it in the room)");
      else if (f === "angle") row("ANGLE", `${(p.dir % 6) * 30}°`, turn(-1), turn(1), undefined, "The mirror's line, in 30° steps (R; or the wheel over it in the room)");
      else if (f === "color") {
        const cs = colorsFor(p.kind), i = Math.max(0, cs.indexOf(p.color ?? ""));
        const to = (by: number) => () => set((q) => { q.color = cs[(((i + by) % cs.length) + cs.length) % cs.length] || undefined; }, "color");
        const v = p.color ?? "";
        row("COLOUR", v ? (p.kind === "crystal" && VERB[v] ? `${v} · ${VERB[v]}` : v) : "none", to(-1), to(1), undefined, "Its colour (C)", v ? BEAM[v] ?? "#999" : undefined);
      } else if (f === "word") {
        const i = Math.max(0, WORDS.indexOf(p.word ?? ""));
        const to = (by: number) => () => set((q) => { q.word = WORDS[(((i + by) % WORDS.length) + WORDS.length) % WORDS.length]; }, "word");
        row("WORD", p.word ?? "?", to(-1), to(1), () => openPicker("Tablet word", WORDS, p.word ?? "", (v) => set((q) => { q.word = v; }), () => app.canvas.focus()), "Click to choose from every word");
      } else if (f === "name") {
        const i = NAMES.indexOf(p.word ?? "");
        const to = (by: number) => () => set((q) => { q.word = NAMES[((((i < 0 ? 0 : i) + by) % NAMES.length) + NAMES.length) % NAMES.length]; }, "name");
        const partner = p.kind === "plate" ? "gate" : p.kind === "gate" ? "plate" : p.kind;
        row("NAME", p.word ?? "(none)", to(-1), to(1), () => openPrompt("Name", `A ${kindLabel(p.kind).toLowerCase()} works with the ${partner} of the same name. Letters and digits.`, p.word ?? "", (v) => {
          if (v && !/^[A-Za-z0-9]+$/.test(v)) return "Letters and digits only.";
          set((q) => { q.word = v || undefined; });
          return null;
        }, () => app.canvas.focus()), "Click to type any name");
      } else if (f === "rail") {
        const i = p.rail === undefined ? 0 : (p.rail % 3) + 1;
        const to = (by: number) => () => set((q) => { const n = (((i + by) % 4) + 4) % 4; q.rail = n === 0 ? undefined : n - 1; }, "rail");
        row("RAIL", RAIL_NAMES[i], to(-1), to(1), undefined, "A mirror on a rail slides along this line when pushed");
      } else {
        const on = !!p[f];
        this.label(c, f.toUpperCase(), x, y + rh / 2, rgba("#cfc2a6", 0.8), 9.5);
        const tips: Record<string, string> = { socket: "Held fast in a socket: it cannot be pushed", pivot: "Turns 30° when pushed", asleep: "Speaks only while plain light falls on it", burning: "Lit: hot, and it glows", watch: "Turns one notch a turn toward whatever is I", chained: "Closed by a chain: no way out until something says STAIR IS OPEN" };
        const flip = () => set((q) => { q[f] = !on || undefined; });
        this.btn(c, on ? "ON" : "OFF", x + w * 0.36, y + u * 2, flip, { w: w * 0.64, on, size: 10, tip: tips[f] });
        this.rowsNext.push({ x, y, w, h: rh, prev: flip, next: flip, click: flip });
        y += rh;
      }
    }
    return y;
  }

  /** The inspector's rows as this frame draws them, for the controller (see propsPad). */
  private rowsNext: PadRow[] = [];
  private drawInspector(c: C, b: Box, now: number) {
    const u = app.u;
    this.rowsNext = [];
    c.fillStyle = "rgba(8,9,18,0.86)"; c.fillRect(b.x, b.y, b.w, b.h);
    c.fillStyle = rgba(GOLD, 0.25); c.fillRect(b.x, b.y, Math.max(1, u), b.h);
    this.boxes.ins = b;
    this.hitArea = "ins";
    c.save(); c.beginPath(); c.rect(b.x, b.y, b.w, b.h); c.clip();
    const x = b.x + u * 16, w = b.w - u * 32;
    let y = b.y + u * 14 - this.insScroll;
    const alien = TIERS[this.d.floor]?.alien ?? 0;
    const ch = u * 24;
    const key = (q: { noun: string; color: string; obj: string }) => `${q.noun} ${q.color} ${q.obj}`;
    const clauseRow = (q: ReturnType<typeof inForce>[number], alpha = 1, mark = "") => {
      drawClause(c, q, x + clauseWidth(ch) / 2 + u * 2, y + ch / 2, ch, now, { carved: q.carved, blank: false, alpha });
      this.text(c, mark || `${q.noun} ${VERB[q.color] ?? q.color} ${q.obj}`, x + clauseWidth(ch) + u * 10, y + ch / 2, 13, mark ? TEAL : "rgba(226,212,184,0.7)", !mark);
      y += ch + u * 6;
    };

    // the art preview: any floor's stone, at any time
    this.label(c, "ART (PREVIEW)", x, y + u * 14, rgba("#cfc2a6", 0.8), 9.5);
    const ax = x + w * 0.36, aw = w * 0.64;
    this.btn(c, "◀", ax, y, () => this.setArt(this.d.floor - 1), { w: u * 26, size: 9, tip: "Show the room in the floor below's art (Q). A preview only: placement is decided later." });
    this.btn(c, "▶", ax + aw - u * 26, y, () => this.setArt(this.d.floor + 1), { w: u * 26, size: 9, tip: "Show the room in the floor above's art (E). A preview only: placement is decided later." });
    c.font = `600 ${u * 11}px ${FONT_DISPLAY}`; c.fillStyle = "#f2e8d5"; c.textAlign = "center"; c.textBaseline = "middle";
    const an = artName(this.d.floor).toUpperCase(); fit(c, an, aw - u * 60); c.fillText(an, ax + aw / 2, y + u * 14);
    this.rowsNext.push({ x, y, w, h: u * 28, prev: () => this.setArt(this.d.floor - 1), next: () => this.setArt(this.d.floor + 1) });
    y += u * 40;

    if (this.replay) {
      // the sentences at this step: what came, what went
      const r = this.replay, s = r.states[r.at], prev = r.at ? r.states[r.at - 1] : null;
      this.label(c, r.at ? `IN FORCE AFTER MOVE ${r.at}` : "IN FORCE AT THE START", x, y, rgba(GOLD, 0.95), 11);
      y += u * 24;
      const was = new Set(prev ? inForce(prev).map(key) : []), here = inForce(s);
      if (!here.length) { this.text(c, "No sentence holds.", x, y, 15, "rgba(226,212,184,0.6)"); y += u * 24; }
      for (const q of here) clauseRow(q, 1, prev && !was.has(key(q)) ? `NEW: ${q.noun} ${VERB[q.color] ?? q.color} ${q.obj}` : "");
      const gone = prev ? inForce(prev).filter((q) => !here.some((n) => key(n) === key(q))) : [];
      if (gone.length) {
        y += u * 6; this.label(c, "BROKEN BY THIS MOVE", x, y, "#ff9a80", 9.5); y += u * 20;
        for (const q of gone) clauseRow(q, 0.45);
      }
      if (r.at > 0) { y += u * 8; this.text(c, `Move ${r.at}: ${moveName(r.moves[r.at - 1])}`, x, y, 16); y += u * 22; }
      if (s.won) { this.label(c, "THE WAY OPENS", x, y + u * 6, GOLD, 11); y += u * 26; }
    } else {
      // the brush
      this.label(c, "BRUSH", x, y, rgba(GOLD, 0.95), 11);
      y += u * 16;
      const big = u * 62;
      c.fillStyle = "rgba(255,255,255,0.03)"; c.beginPath(); c.roundRect(x, y, big, big, u * 4); c.fill();
      c.drawImage(iconOf(this.brush, Math.round(big - u * 4), alien, this.brushPiece ?? undefined), x + u * 2, y + u * 2);
      c.font = `600 ${u * 13}px ${FONT_DISPLAY}`; c.fillStyle = "#fff3cf"; c.textAlign = "left"; c.textBaseline = "middle";
      const nm = this.brush.label.toUpperCase(); fit(c, nm, w - big - u * 12); c.fillText(nm, x + big + u * 12, y + u * 10);
      body(c, u, 14, true); c.fillStyle = "rgba(226,212,184,0.72)";
      wrapLines(c, this.brush.tip, w - big - u * 12).slice(0, 3).forEach((l, i) => c.fillText(l, x + big + u * 12, y + u * 30 + i * u * 16));
      y += big + u * 10;
      // the whole of what it does, and of what stands on the hex in focus
      this.btn(c, "WHAT IT DOES", x, y, () => this.aboutHere(), { size: 9.5, tip: "What the brush, and what stands on the hex in focus, does by itself and how it reacts" });
      y += u * 34;
      if (this.brushPiece) y = this.fieldRows(c, this.brushPiece, x, y, w, (fn) => fn(this.brushPiece!)) + u * 6;

      // the hex in focus
      c.fillStyle = rgba(GOLD, 0.2); c.fillRect(x, y + u * 4, w, Math.max(1, u * 0.8)); y += u * 20;
      const f = this.fhex && this.cell(this.fhex.x, this.fhex.y) ? this.fhex : null;
      if (!f) { this.label(c, "HEX", x, y, rgba(GOLD, 0.95), 11); y += u * 22; this.text(c, "Click a hex to see what stands on it.", x, y, 15, "rgba(226,212,184,0.6)"); y += u * 26; }
      else {
        const cell = this.cell(f.x, f.y)!;
        this.label(c, `HEX ${f.x},${f.y}`, x, y, rgba(GOLD, 0.95), 11);
        y += u * 18;
        const tiles: Tile[] = ["wall", "floor", "grille", "lintel", "void"], ti = tiles.indexOf(cell.tile);
        const setTile = (by: number) => () => this.edit((d) => { const c2 = d.cells[f.y][f.x]; c2.tile = tiles[(ti + by + 5) % 5]; if (c2.tile === "void") c2.items = []; });
        this.label(c, "TILE", x, y + u * 15, rgba("#cfc2a6", 0.8), 9.5);
        this.btn(c, "◀", x + w * 0.36, y + u * 2, setTile(-1), { w: u * 26, size: 9 });
        this.btn(c, "▶", x + w - u * 26, y + u * 2, setTile(1), { w: u * 26, size: 9 });
        c.font = `600 ${u * 12}px ${FONT_DISPLAY}`; c.fillStyle = "#f2e8d5"; c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText(PALETTE.find((e) => e.tile === cell.tile)!.label.toUpperCase(), x + w * 0.68, y + u * 15);
        this.rowsNext.push({ x, y, w, h: u * 30, prev: setTile(-1), next: setTile(1) });
        y += u * 34;
        const inl = this.d.carved.find((s) => s.endsWith(` @${f.x},${f.y}`));
        if (inl) { this.text(c, `Inlay: ${inl.replace(/ @.*/, "")}`, x, y, 15, "#f6dca8"); this.hit({ x, y: y - u * 10, w, h: u * 20, on: () => this.inlayAt(f.x, f.y), tip: "Change or remove this inlay" }); this.rowsNext.push({ x, y: y - u * 10, w, h: u * 20, click: () => this.inlayAt(f.x, f.y) }); y += u * 22; }
        const ri = this.d.rail.findIndex(([a, bb]) => a === f.x && bb === f.y);
        if (ri >= 0) { this.text(c, `On the sun boat's rail: hex ${ri + 1} of ${this.d.rail.length}`, x, y, 15, "#f6dca8"); y += u * 22; }
        if (!cell.items.length) { this.text(c, "Nothing stands here.", x, y + u * 4, 15, "rgba(226,212,184,0.6)"); y += u * 26; }
        // the stack, top first
        for (let k = cell.items.length - 1; k >= 0; k--) {
          const p = cell.items[k], on = k === this.focusItem, rh = u * 38;
          c.fillStyle = on ? rgba(GOLD, 0.14) : "rgba(255,255,255,0.03)"; c.strokeStyle = rgba(GOLD, on ? 0.7 : 0.15); c.lineWidth = Math.max(1, u * 0.8);
          c.beginPath(); c.roundRect(x, y, w, rh, u * 3); c.fill(); c.stroke();
          const e = this.entryFor(p) ?? this.brush;
          c.drawImage(iconOf(e, Math.round(rh - u * 4), alien, p), x + u * 2, y + u * 2);
          c.font = `600 ${u * 10.5}px ${FONT_DISPLAY}`; c.fillStyle = on ? "#fff3cf" : "#e3d6b8"; c.textAlign = "left"; c.textBaseline = "middle";
          const desc = this.describe(p).toUpperCase(); fit(c, desc, w - rh - u * 96); c.fillText(desc, x + rh + u * 4, y + rh / 2);
          this.hit({ x, y, w: w - u * 92, h: rh, on: () => (this.focusItem = k), tip: "Show its properties" });
          const bx = x + w - u * 88;
          const upStack = () => this.edit((d) => { const it = d.cells[f.y][f.x].items; if (k < it.length - 1) { [it[k], it[k + 1]] = [it[k + 1], it[k]]; this.focusItem = k + 1; } });
          const downStack = () => this.edit((d) => { const it = d.cells[f.y][f.x].items; if (k > 0) { [it[k], it[k - 1]] = [it[k - 1], it[k]]; this.focusItem = k - 1; } });
          const remove = () => this.edit((d) => { d.cells[f.y][f.x].items.splice(k, 1); this.focusItem = d.cells[f.y][f.x].items.length - 1; });
          this.btn(c, "▲", bx, y + u * 7, upStack, { w: u * 26, size: 8, dim: k === cell.items.length - 1, tip: "Up the stack" });
          this.btn(c, "▼", bx + u * 29, y + u * 7, downStack, { w: u * 26, size: 8, dim: k === 0, tip: "Down the stack" });
          this.btn(c, "×", bx + u * 58, y + u * 7, remove, { w: u * 26, size: 9, tip: "Remove (Delete)" });
          this.rowsNext.push({ x, y, w, h: rh, click: () => (this.focusItem = k), prev: downStack, next: upStack, del: remove });
          y += rh + u * 4;
        }
        const sel = cell.items[this.focusItem];
        if (sel) {
          y += u * 4;
          const k = this.focusItem;
          y = this.fieldRows(c, sel, x, y, w, (fn, merge) => this.edit((d) => { const p = d.cells[f.y][f.x].items[k]; fn(p); p.raw = undefined; }, merge ? `${merge}${f.x},${f.y},${k}` : undefined));
        }
      }
      // the sentences in force as the room stands
      y += u * 10;
      c.fillStyle = rgba(GOLD, 0.2); c.fillRect(x, y, w, Math.max(1, u * 0.8)); y += u * 18;
      this.label(c, "IN FORCE", x, y, rgba(GOLD, 0.95), 11); y += u * 22;
      const list = this.s ? inForce(this.s) : [];
      if (!list.length) { this.text(c, "No sentence holds.", x, y, 15, "rgba(226,212,184,0.6)"); y += u * 24; }
      for (const q of list) clauseRow(q);
    }
    this.hitArea = undefined;
    this.insRows = this.rowsNext;
    if (this.props && this.padOn && !this.replay) {
      this.insAt = Math.max(0, Math.min(this.insRows.length - 1, this.insAt));
      const r = this.insRows[this.insAt];
      this.padRing(c, r);
      // keep the ring in view
      if (r && r.y < b.y + u * 8) this.insScroll = Math.max(0, this.insScroll - (b.y + u * 8 - r.y));
      else if (r && r.y + r.h > b.y + b.h - u * 8) this.insScroll += r.y + r.h - (b.y + b.h - u * 8);
    }
    c.restore();
    this.insMax = Math.max(0, y + this.insScroll - b.y - b.h + u * 20);
    this.insScroll = Math.min(this.insScroll, this.insMax);
  }

  private drawBottom(c: C, w: number, h: number, botH: number) {
    const u = app.u, y = h - botH;
    c.fillStyle = "rgba(6,7,14,0.92)"; c.fillRect(0, y, w, botH);
    c.fillStyle = rgba(GOLD, 0.25); c.fillRect(0, y, w, Math.max(1, u));
    const at = this.replay ? null : this.hoverHex ?? (this.kbCursor ? this.fhex : null);
    let s: string;
    const cell = at ? this.cell(at.x, at.y) : null;
    if (at && cell) s = `Hex ${at.x},${at.y}  ·  ${PALETTE.find((e) => e.tile === cell.tile)!.label}${cell.items.length ? "  ·  " + cell.items.map((p) => kindLabel(p.kind) + (p.word ? " " + p.word : "")).join(" + ") : ""}`;
    else if (this.hoverAlcove) s = "The room's rules, built under it: click to edit the carvings";
    else s = this.savedPath ? `Saved: ${this.savedPath}` : this.tool === "select" ? "Select: drag a box of hexes." : `Brush: ${this.brushName()}`;
    body(c, u, 15, true);
    // the controller's prompts are longer: they take more of the bar
    const pad = this.padOn, statusW = pad ? w * 0.22 : w * 0.36, mid = pad ? w * 0.3 : w * 0.47;
    while (c.measureText(s).width > statusW && s.length > 8) s = s.slice(0, -2);
    this.text(c, s, u * 16, y + botH / 2, 15, "rgba(226,212,184,0.8)");
    const errs = this.probs.filter((p) => p.level === "error").length, warns = this.probs.length - errs;
    if (this.d.solve?.moves) this.text(c, pad ? `Solved: ${this.d.solve.moves} moves` : `Solved: ${this.d.solve.moves} moves, richness ${this.d.solve.richness}`, mid, y + botH / 2, 15, "#bff5ee", true, "center");
    else if (errs || warns) this.text(c, `${errs ? errs + " problem" + (errs > 1 ? "s" : "") : ""}${errs && warns ? "  ·  " : ""}${warns ? warns + " to check" : ""}`, mid, y + botH / 2, 15, errs ? "#ff9a80" : "#ffc060", true, "center");
    keyHints(c, u, w - u * 16, y + botH / 2, pad ? this.padHints() : this.replay ? [["◀ ▶", "Step"], ["SPACE", "Play"], ["ESC", "Edit"]] : [["R", "Turn"], ["Q E", "Art"], ["CTRL Z", "Undo"], ["P", "Play"], ["S", "Solve"], ["H", "Help"]], 1, pad ? w * 0.6 : w * 0.36);
  }
  /** The controller's prompts for the bottom bar: what the buttons do just now. */
  private padHints(): [string, string][] {
    const P = padName;
    if (this.padMenu) return [["↑ ↓", "Choose"], [P("A"), "Do it"], [P("B"), "Close"]];
    if (this.bf && !this.replay && !this.props) return [["D-PAD", "Buttons"], [P("A"), "Press"], [P("B"), "Back to the room"], ["STICK", "Cursor"]];
    if (this.replay) return [["← →", "Step"], [P("A"), this.replay.playing ? "Pause" : "Play"], ["↑ ↓", "Speed"], [`${P("LT")} ${P("RT")}`, "Start · end"], [P("B"), "Edit"], [P("MENU"), "Menu"]];
    if (this.props) return [["↑ ↓", "Row"], ["← →", "Change"], [P("A"), "Use"], [P("X"), "Remove"], [P("B"), "Done"]];
    if (this.solving) return [[P("B"), "Stop the search"], [P("MENU"), "Menu"]];
    const g = this.grab;
    if (g && g.moved) return [["✚", "Carry"], [`LET GO ${P("A")}`, "Put down"], [P("B"), "Put back"]];
    if (this.pasting) return [["✚", "Move"], [P("A"), "Paste"], [P("B"), "Cancel"]];
    if (this.tool === "select") return [[`HOLD ${P("A")}`, "Box"], [P("X"), "Erase"], [P("MENU"), "Copy · cut · fill"], [P("LS"), "Paint tool"], [P("B"), this.sel ? "Clear box" : "Paint tool"]];
    const all: [string, string][] = [["D-PAD", "Buttons"], [P("A"), "Paint"], [P("X"), "Erase"], [P("Y"), "Eyedrop"], [`${P("LB")} ${P("RB")}`, "Brush"], [`${P("LT")} ${P("RT")}`, "Group"], ["RS", "Turn · colour"], [P("VIEW"), "Undo"], [P("MENU"), "Menu"]];
    // a solve's result on show: B puts it away
    if (this.result) all.splice(6, 1, [P("B"), "Dismiss"]);
    return all;
  }

  /** The controller's menu, over the room. */
  private drawPadMenu(c: C, w: number, h: number) {
    const m = this.padMenu;
    if (!m) return;
    const u = app.u, rh = u * 25, gapH = u * 8;
    const room = this.boxes.room;
    const bw = Math.min(u * 440, room.w - u * 20);
    const listH = m.items.reduce((n, it, i) => n + rh + (it.gap && i ? gapH : 0), 0);
    const bh = Math.min(h - u * 40, listH + u * 70);
    const x = room.x + (room.w - bw) / 2, y = Math.max(u * 20, (h - bh) / 2);
    c.fillStyle = "rgba(4,5,10,0.55)"; c.fillRect(0, 0, w, h);
    panel(c, x, y, bw, bh, u);
    this.label(c, "THE DESIGNER", x + bw / 2, y + u * 24, rgba(GOLD, 0.95), 12, "center");
    // scroll so the chosen line shows
    let at = 0;
    const tops = m.items.map((it, i) => { if (it.gap && i) at += gapH; const t = at; at += rh; return t; });
    const viewH = bh - u * 56;
    const sel = tops[m.at], off = Math.max(0, Math.min(listH - viewH, sel - viewH / 2));
    c.save(); c.beginPath(); c.rect(x, y + u * 44, bw, viewH); c.clip();
    m.items.forEach((it, i) => {
      const ly = y + u * 44 + tops[i] - off;
      const on = i === m.at;
      if (on) {
        c.fillStyle = rgba(GOLD, 0.14); c.fillRect(x + u * 14, ly, bw - u * 28, rh);
        c.fillStyle = GOLD; diamond(c, x + u * 26, ly + rh / 2, u * 3.5); c.fill();
      }
      c.font = `${on ? 600 : 500} ${u * 13}px ${FONT_DISPLAY}`; c.textAlign = "left"; c.textBaseline = "middle";
      c.fillStyle = it.dim ? "rgba(190,176,150,0.35)" : on ? "#fff3cf" : "rgba(220,206,176,0.88)";
      c.fillText(it.label, x + u * 40, ly + rh / 2);
      if (it.note) this.text(c, it.note, x + bw - u * 24, ly + rh / 2, 13, it.dim ? "rgba(226,212,184,0.3)" : "rgba(226,212,184,0.55)", true, "right");
    });
    c.restore();
  }

  private drawToast(c: C, w: number, h: number, now: number) {
    const t = this.toastMsg;
    if (!t) return;
    const life = t.long ? 8 : 3.6, age = now - t.at;
    if (age > life) { this.toastMsg = null; return; }
    const u = app.u, a = Math.min(1, age * 6, (life - age) * 2);
    body(c, u, 17, true);
    // in the editor the note stays over the room, clear of the palette and the inspector
    const lines = wrapLines(c, t.text, Math.min(w * 0.6, u * 760, this.mode === "edit" && this.boxes.room.w ? this.boxes.room.w - u * 60 : Infinity));
    const bw = Math.max(...lines.map((l) => c.measureText(l).width)) + u * 44, bh = lines.length * u * 22 + u * 20, x = this.mode === "edit" && this.boxes.room.w ? this.boxes.room.x + (this.boxes.room.w - bw) / 2 : (w - bw) / 2, y = this.mode === "edit" ? u * 78 : h - u * 110 - bh;
    c.globalAlpha = a;
    panel(c, x, y, bw, bh, u);
    body(c, u, 17, true);
    c.fillStyle = "#f2e8d5"; c.textAlign = "center"; c.textBaseline = "middle";
    lines.forEach((l, i) => c.fillText(l, x + bw / 2, y + u * 21 + i * u * 22));
    c.globalAlpha = 1;
  }

  private drawTip(c: C, w: number, h: number, now: number) {
    if (this.help || sheetOpen() || this.padOn) return;
    const hit = [...this.hits].reverse().find((k) => this.hitAt(k, this.px, this.py));
    if (hit !== this.hoverTip) { this.hoverTip = hit ?? null; this.hoverAt = now; }
    if (!hit?.tip || now - this.hoverAt < 0.45) return;
    const u = app.u, maxW = u * 300;
    body(c, u, 15, true);
    const lines = wrapLines(c, hit.tip, maxW);
    const title = hit.title && hit.title.length > 2 ? hit.title.toUpperCase() : "";
    c.font = `600 ${u * 10.5}px ${FONT_DISPLAY}`;
    const tw = title ? c.measureText(title).width + title.length * u * 2.2 : 0;
    body(c, u, 15, true);
    const bw = Math.max(tw, ...lines.map((l) => c.measureText(l).width)) + u * 26, bh = lines.length * u * 19 + u * (title ? 38 : 18);
    let x = this.px + u * 16, y = this.py + u * 20;
    if (x + bw > w - u * 8) x = this.px - bw - u * 10;
    if (y + bh > h - u * 8) y = this.py - bh - u * 10;
    panel(c, x, y, bw, bh, u, 0.97);
    let ly = y + u * 18;
    if (title) { this.label(c, title, x + u * 13, ly, rgba(GOLD, 0.95), 10.5); ly += u * 21; }
    body(c, u, 15, true); c.fillStyle = "#e9dcc0"; c.textAlign = "left"; c.textBaseline = "middle";
    lines.forEach((l, i) => c.fillText(l, x + u * 13, ly + i * u * 19));
  }

  private drawHelp(c: C, w: number, h: number) {
    const u = app.u;
    c.fillStyle = "rgba(4,5,10,0.8)"; c.fillRect(0, 0, w, h);
    const bw = Math.min(w - u * 60, u * 1000), bh = Math.min(h - u * 40, u * 680), x = (w - bw) / 2, y = (h - bh) / 2;
    panel(c, x, y, bw, bh, u);
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = `600 ${u * 22}px ${FONT_DISPLAY}`; c.fillStyle = goldFill(c, y + u * 40, u * 22);
    const pad = this.padOn, P = padName;
    spaced(c, pad ? "THE DESIGNER'S CONTROLLER" : "THE DESIGNER'S KEYS", x + bw / 2, y + u * 40, u * 6);
    ornament(c, x + bw / 2, y + u * 66, u * 160, u);
    const padCols: [string, [string, string][]][][] = [[
      ["In the room", [["Stick", "Move the hex cursor (hold to run)"], ["D-pad", `From button to button: ${P("A")} presses, ${P("B")} goes back`], ["D-pad in the palette", "Scrolls it; the search box opens a keyboard"], [P("A"), "Paint the brush; hold and move to paint a line"], [`Hold ${P("A")} on a piece`, "Move to carry it, let go to put it down"], [P("X"), "Erase (hold and move to erase a line)"], [P("Y"), "Eyedrop: take what is on the hex as the brush"], [P("B"), "Cancel: put back, stop, clear the box (never leaves)"], [P("VIEW"), "Undo (redo is in the menu)"]]],
      ["The brush", [[`${P("LB")}  ·  ${P("RB")}`, "Previous / next thing in the palette"], [`${P("LT")}  ·  ${P("RT")}`, "Previous / next group: tiles, figures, crystals …"], ["RS ←  ·  →", "Turn what is on the hex, else the brush"], ["RS ↑  ·  ↓", "Its next colour, else the brush's"]]],
      ["Tools", [[P("LS"), "Paint tool  ·  select tool (hold A for a box)"], [P("RS"), "Properties: ↑ ↓ a row, ← → change it"], [P("MENU"), "Menu: play, solve, save, details, copy, paste …"]]],
    ], [
      ["Testing", [["MENU → Solve", "Find the shortest way; the replay opens"], ["← →  ·  LB RB", "Step back and on through the solution"], [P("A"), "Play / pause it"], ["↑ ↓  ·  LT RT", "Speed  ·  start / end"], [P("B"), "Back to editing"], ["MENU → Play", "Play it in the game (its menu: Back to the designer)"]]],
      ["Sheets and lists", [["D-pad", "Move the gold ring from field to field"], [P("A"), "Use it: a list opens, a field opens a keyboard"], [P("B"), "Close  ·  " + P("MENU") + " the sheet's main button"], ["Keyboard on screen", "A types, X rubs out, Y space, B done"]]],
      ["The list of rooms", [["↑ ↓  ·  LB RB", "Choose  ·  a page at a time"], [`${P("LT")}  ·  ${P("RT")}`, "Previous / next floor"], ["←  ·  →", "The new-room panel  ·  back to the list"], [`${P("A")}  ·  ${P("X")}`, "Open  ·  forget a draft"]]],
    ]];
    const cols: [string, [string, string][]][][] = pad ? padCols : [[
      ["Painting", [["Left button", "Paint the brush (drag to paint many)"], ["Right button", "Remove the top piece; a bare hex turns to wall"], ["Alt+click, middle, I", "Pick up what is on a hex as the brush"], ["Wheel over a piece", "Turn it"], ["R  ·  Shift+R", "Turn the brush"], ["C  ·  Shift+C", "The brush's next colour"], ["[  ·  ]", "Previous / next thing in the palette"], ["/", "Search the palette"]]],
      ["Choosing hexes", [["B  ·  V", "Paint tool  ·  select tool (drag a box)"], ["Ctrl+C  ·  Ctrl+X", "Copy  ·  cut the box"], ["Ctrl+V", "Paste: click where its corner goes"], ["F", "Fill the box with the brush"], ["Delete", "Clear the box, or the chosen piece"], ["Ctrl+A", "Choose the whole room"]]],
      ["Moving things", [["Drag a piece", "Carry it to another hex"], ["Drag from the palette", "Put it down where you let go"], ["Rules under the room", "Click them to edit the carvings (D)"], ["Faint hexes", "Spare stone the game trims away"]]],
    ], [
      ["The room", [["Arrows, Enter", "Move the cursor, paint there"], ["Q  ·  E", "Art preview: the floor below / above"], ["D", "Details: name, hint, notes, carvings, size"], ["G", "Populate: fill it with a simple puzzle"], ["Ctrl+Z  ·  Ctrl+Y", "Undo  ·  redo"], ["Ctrl+S", "Save the puzzle file (Shift: save as)"], ["Ctrl+O", "Open a puzzle file (or drop one on the window)"], ["Ctrl+E", "Copy as TypeScript"], ["Esc", "Back to the list of rooms"]]],
      ["Testing", [["P", "Play the room (Esc there, then Back to the designer)"], ["S  ·  Ctrl+Enter", "Solve: find the shortest way"], ["◀ ▶  ·  LB RB", "Step back and on through the solution"], ["Space  ·  A", "Play / pause the solution"], ["Home  ·  End", "Start / end of the solution"], ["Controller", "Open this help from a controller for its page"]]],
    ]];
    cols.forEach((col, ci) => {
      let ly = y + u * 100;
      const cx = x + u * 34 + ci * (bw / 2);
      for (const [head, rows] of col) {
        this.label(c, head.toUpperCase(), cx, ly, rgba("#7fd9cc", 0.9), 11);
        ly += u * 26;
        for (const [k, v] of rows) {
          c.font = `700 ${u * 11}px ${FONT_MONO}`; c.fillStyle = GOLD; c.textAlign = "left"; c.textBaseline = "middle";
          c.fillText(k, cx, ly);
          body(c, u, 15, false); c.fillStyle = "#e9dcc0"; fit(c, v, bw / 2 - u * 230); c.fillText(v, cx + u * 180, ly);
          ly += u * 21;
        }
        ly += u * 14;
      }
    });
    this.text(c, pad ? "Press any button to close. With a keyboard, H shows the keys." : "Click or press any key to close.", x + bw / 2, y + bh - u * 24, 15, "rgba(226,212,184,0.6)", true, "center");
  }
}
