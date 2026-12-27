import { ALL_LEVELS, gates } from "./levels";
import { trimMap, type LevelDef } from "./core/level";
import { isDevBuild } from "./devmode";
import { IDS, rekey, renumber } from "./ids";
// Progress and settings, kept in the browser's (or the desktop shell's) local storage.
export interface SaveData {
  solved: Record<string, number>; // room id -> fewest moves
  last: string | null;
  master: number;
  sfx: number;
  music: number;
  ambience: number;
  bgMute: boolean;                // silent while the window is not in front
  shake: boolean;                 // the room shudders when you walk into something
  motes: boolean;                 // dust, embers and sparks in the air
  noBugs?: boolean;               // no insects, spiders, scorpions or alien crawlers among the critters (puzzle pieces stay)
  hints: boolean;                 // the line of advice under a chamber's name
  prompts: boolean;               // the key caps along the bottom
  pace: number;                   // 0 slow, 1 steady, 2 quick: how fast a held key walks
  stairs: number[];               // tiers whose stair opening has been shown
  ended: boolean;                 // the launch has been seen
  seen: string[];                 // signs met so far, in order
  used: string[];                 // signs that have done something in a solved room: VYSE writes his reading
  names: Record<string, string>;  // the player's own names for them
  rulesShown?: string[];          // the notebook's Rules rows already looked at (src/ui/rules.ts): the rest show a fresh dot
  law: Record<string, string[]>;  // room id -> white sentences left standing there, which hold on its whole floor
  scribe: boolean;                // wordless nudges when a room has gone on too long
  openAll?: boolean;              // every floor and room open, for testing (Developer menu; honoured in dev builds only)
  devNotebook?: boolean;          // the notebook shows every entry as if all were met (Developer menu; dev builds only; writes nothing)
  relocked?: boolean | number;    // the developer switches (openAll, devNotebook, devMarks) were put back to off, once for each RELOCK (true = the first)
  devMarks?: boolean;             // the map marks rooms that use the new rules (Developer menu; dev builds only; missing = off)
  marks?: Record<string, string>; // room id -> the shape of the room when it was last loaded: a rebuilt room is unsolved again
  keys?: Record<string, string[]>; // action id -> keyboard codes, where the player has changed them (see src/input.ts)
  pad?: Record<string, string[]>;  // action id -> controller buttons, as "b0" or "b12+b14"
  backDiag?: boolean;              // the back buttons walk the four slants
  colorAid?: number;               // 0 off, 1 symbols on every coloured light, 2 symbols and a colour-blind-safe palette
  lang?: string;                   // language code ("en", "es" ...); missing = follow the browser
  paddles?: Record<string, string>; // nw ne sw se -> the button ("b17") or key ("KeyQ") each back button sends
  slot?: number;                   // the save slot in use, 0..SLOTS-1
  time?: number;                   // seconds played in this slot
  savedAt?: number;                // when this slot's progress last changed (ms since 1970)
  ids?: number;                    // the room-code numbering this progress is kept in (src/ids.ts); missing = the old, from 0
}

/** How many save slots there are. */
export const SLOTS = 3;
/** The parts of a save that belong to one slot; everything else (sound, controls, language ...) is shared. */
const PROGRESS = ["solved", "last", "stairs", "ended", "seen", "used", "rulesShown", "names", "law", "marks", "time", "savedAt", "ids"] as const;
/** What says the slot has moved on: not the clock, nor the room marks a new build of the game rewrites. */
const MOVED = PROGRESS.filter((k) => k !== "time" && k !== "savedAt" && k !== "marks" && k !== "rulesShown" && k !== "ids");
const slotKey = (i: number) => `vyse.slot.${i}`;

/** Raise this to put every developer switch back to off once more, so each copy plays as a player's would. */
const RELOCK = 2;
const KEY = "vyse.save.v2"; // the square-floor game kept its progress under another name
const fresh = (): SaveData => ({
  solved: {}, ids: IDS, last: null, stairs: [], ended: false, seen: [], used: [], rulesShown: [], names: {}, law: {}, scribe: false, openAll: false,
  master: 0.8, sfx: 0.8, music: 0.6, ambience: 0.7, bgMute: true,
  shake: true, motes: true, hints: true, prompts: true, pace: 1, backDiag: false,
});

export let save: SaveData = fresh();

const pick = (o: any, keys: readonly string[]) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const freshProgress = () => ({ ...pick(fresh(), PROGRESS), time: 0, savedAt: undefined, marks: undefined, ids: IDS });
/** Progress kept with older room codes (src/ids.ts), moved to the codes of now; anything else as it is. */
function renumbered(p: any): any {
  if (!p || typeof p !== "object" || (p.ids ?? 1) >= IDS) return p;
  const q = { ...p, ids: IDS }, from = p.ids ?? 1;
  if (p.solved) q.solved = rekey(p.solved, from);
  if (p.law) q.law = rekey(p.law, from);
  if (p.marks) q.marks = rekey(p.marks, from);
  if (typeof p.last === "string") q.last = renumber(p.last, from);
  return q;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) save = { ...fresh(), ...renumbered(JSON.parse(raw)) };
    const i = save.slot = Math.max(0, Math.min(SLOTS - 1, save.slot ?? 0));
    const slot = localStorage.getItem(slotKey(i));
    // a save from before there were slots keeps its progress in the main record: it becomes the first slot
    if (slot) Object.assign(save, freshProgress(), renumbered(JSON.parse(slot)));
    else if (raw && started(save)) save.savedAt ??= Date.now();
  } catch { /* private mode: play without saving */ }
  if (Number(save.relocked ?? 0) < RELOCK) { save.openAll = save.devNotebook = save.devMarks = false; save.relocked = RELOCK; }
  gates.open = !!save.openAll && isDevBuild();
  forgetRebuilt();
}

/** Has this progress gone anywhere yet? */
const started = (p: Partial<SaveData>) => Object.keys(p.solved ?? {}).length > 0 || !!p.last || !!p.ended;

export interface SlotInfo { slot: number; started: boolean; rooms: number; floor: number; ended: boolean; time: number; savedAt: number }
/** What each slot holds, for the list of saves. */
export function slots(): SlotInfo[] {
  return Array.from({ length: SLOTS }, (_, i) => {
    let p: Partial<SaveData> = {};
    if (i === save.slot) p = save;
    else try { p = renumbered(JSON.parse(localStorage.getItem(slotKey(i)) ?? "{}")); } catch { /* unreadable: empty */ }
    // a room code's first number is its floor as shown (from 1); the slot keeps the floor's index (from 0)
    const ids = Object.keys(p.solved ?? {}), floors = [...ids, p.last ?? ""].map((id) => parseInt(id) - 1).filter((n) => !Number.isNaN(n));
    return { slot: i, started: started(p), rooms: ids.length, floor: floors.length ? Math.max(...floors) : 0, ended: !!p.ended, time: p.time ?? 0, savedAt: p.savedAt ?? 0 };
  });
}
/** Play in slot i from now on. */
export function useSlot(i: number) {
  storeSave();
  save.slot = i;
  let p = {};
  try { p = renumbered(JSON.parse(localStorage.getItem(slotKey(i)) ?? "{}")); } catch { /* empty */ }
  Object.assign(save, freshProgress(), p);
  forgetRebuilt();
}
/** Empty slot i. */
export function eraseSlot(i: number) {
  if (i === save.slot) { resetSave(); return; }
  try { localStorage.removeItem(slotKey(i)); } catch { /* ignore */ }
}

/**
 * The parts of a room that make the puzzle: a new name or hint changes nothing, a new map or legend does. Stone that
 * nothing can reach is not the puzzle: the map is taken as it is built (spare stone trimmed), with blank as stone, so
 * a room's outer stone can be cut back or thickened without its solvers losing it.
 */
function shape(d: LevelDef): string {
  const { map } = trimMap(d.map), w = Math.max(...map.map((r) => r.length));
  const t = JSON.stringify([map.map((r) => r.padEnd(w, " ").replaceAll(" ", "#")), d.legend ?? {}, d.carved ?? [], d.rail ?? "", d.every ?? 0, d.mapRoom ?? false]);
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return "v2:" + (h >>> 0).toString(36);   // "v2:": marks made the way above, not from the map as written
}
// Rooms rebuilt after the 2026-12-21 test build, for saves made before rooms carried a mark.
const REBUILT = ["1-7", "1-8", "2-4", "2-5", "2-6", "3-4", "3-5", "3-6", "3-7", "4-2", "4-6", "4-8", "4-9", "5-3", "5-5", "5-7", "5-8", "5-9", "5-10"];
/** A room whose puzzle has changed since this save last saw it counts as unsolved. */
function forgetRebuilt() {
  const old = save.marks;
  const marks: Record<string, string> = {};
  for (const d of ALL_LEVELS) {
    marks[d.id] = shape(d);
    // a mark from before marks were made this way cannot be compared: the room is taken as unchanged
    const was = old?.[d.id], changed = old ? was !== undefined && was.startsWith("v2:") && was !== marks[d.id] : REBUILT.includes(d.id);
    if (changed) { delete save.solved[d.id]; delete save.law[d.id]; }
  }
  save.marks = marks;
  storeSave();
}
/** Room `id` as it is now is the one this save has seen (a room updated from the designer keeps its solve). */
export function markRoom(id: string) {
  const d = ALL_LEVELS.find((l) => l.id === id);
  if (d) { save.marks = { ...(save.marks ?? {}), [id]: shape(d) }; storeSave(); }
}
/** Mark room `id` solved (in `moves`), or not solved. */
export function setSolved(id: string, moves: number | null) {
  if (moves === null) delete save.solved[id];
  else save.solved[id] = Math.min(save.solved[id] ?? Infinity, moves);
  storeSave();
}
export function storeSave() {
  try {
    const i = save.slot ?? 0, key = slotKey(i), prev = localStorage.getItem(key);
    const moved = JSON.stringify(pick(save, MOVED));
    if (started(save) && (!prev || JSON.stringify(pick(JSON.parse(prev), MOVED)) !== moved)) save.savedAt = Date.now();
    const settings: any = { ...save };
    for (const k of PROGRESS) delete settings[k];
    localStorage.setItem(KEY, JSON.stringify(settings));
    localStorage.setItem(key, JSON.stringify(pick(save, PROGRESS)));
  } catch { /* ignore */ }
}
/** Start this slot over; the settings stay. */
export function resetSave() {
  Object.assign(save, freshProgress());
  forgetRebuilt();
}
