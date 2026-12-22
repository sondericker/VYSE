import { ALL_LEVELS, gates } from "./levels";
import type { LevelDef } from "./core/level";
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
  hints: boolean;                 // the line of advice under a chamber's name
  prompts: boolean;               // the key caps along the bottom
  pace: number;                   // 0 slow, 1 steady, 2 quick: how fast a held key walks
  stairs: number[];               // tiers whose stair opening has been shown
  ended: boolean;                 // the launch has been seen
  seen: string[];                 // signs met so far, in order
  used: string[];                 // signs that have done something in a solved room: VYSE writes his reading
  names: Record<string, string>;  // the player's own names for them
  law: Record<string, string[]>;  // room id -> white sentences left standing there, which hold on its whole floor
  scribe: boolean;                // wordless nudges when a room has gone on too long
  openAll?: boolean;              // every floor and room open, for testing
  marks?: Record<string, string>; // room id -> the shape of the room when it was last loaded: a rebuilt room is unsolved again
  keys?: Record<string, string[]>; // action id -> keyboard codes, where the player has changed them (see src/input.ts)
  pad?: Record<string, string[]>;  // action id -> controller buttons, as "b0" or "b12+b14"
  backDiag?: boolean;              // the back buttons walk the four slants
  paddles?: Record<string, string>; // nw ne sw se -> the button ("b17") or key ("KeyQ") each back button sends
}

const KEY = "vyse.save.v2"; // the square-floor game kept its progress under another name
const fresh = (): SaveData => ({
  solved: {}, last: null, stairs: [], ended: false, seen: [], used: [], names: {}, law: {}, scribe: false, openAll: true,
  master: 0.8, sfx: 0.8, music: 0.6, ambience: 0.7, bgMute: true,
  shake: true, motes: true, hints: true, prompts: true, pace: 1, backDiag: false,
});

export let save: SaveData = fresh();

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) save = { ...fresh(), ...JSON.parse(raw) };
  } catch { /* private mode: play without saving */ }
  gates.open = !!save.openAll;
  forgetRebuilt();
}

/** The parts of a room that make the puzzle: a new name or hint changes nothing, a new map or legend does. */
function shape(d: LevelDef): string {
  const t = JSON.stringify([d.map, d.legend ?? {}, d.carved ?? [], d.rail ?? "", d.every ?? 0, d.mapRoom ?? false]);
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
// Rooms rebuilt after the 2026-12-21 test build, for saves made before rooms carried a mark.
const REBUILT = ["0-7", "0-8", "1-4", "1-5", "1-6", "2-4", "2-5", "2-6", "2-7", "3-2", "3-6", "3-8", "3-9", "4-3", "4-5", "4-7", "4-8", "4-9", "4-10"];
/** A room whose puzzle has changed since this save last saw it counts as unsolved. */
function forgetRebuilt() {
  const old = save.marks;
  const marks: Record<string, string> = {};
  for (const d of ALL_LEVELS) {
    marks[d.id] = shape(d);
    const changed = old ? old[d.id] !== undefined && old[d.id] !== marks[d.id] : REBUILT.includes(d.id);
    if (changed) { delete save.solved[d.id]; delete save.law[d.id]; }
  }
  save.marks = marks;
  storeSave();
}
export function storeSave() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* ignore */ }
}
export function resetSave() {
  const { solved: _s, last: _l, stairs: _t, ended: _e, seen: _a, used: _u, names: _n, law: _w, ...settings } = save;
  save = { ...fresh(), ...settings };
  storeSave();
}
