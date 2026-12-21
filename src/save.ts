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
  used: string[];                 // signs that have done something in a solved room: Vyse writes his reading
  names: Record<string, string>;  // the player's own names for them
  law: Record<string, string[]>;  // room id -> white sentences left standing there, which hold on its whole floor
  scribe: boolean;                // wordless nudges when a room has gone on too long
}

const KEY = "vyse.save.v2"; // the square-floor game kept its progress under another name
const fresh = (): SaveData => ({
  solved: {}, last: null, stairs: [], ended: false, seen: [], used: [], names: {}, law: {}, scribe: false,
  master: 0.8, sfx: 0.8, music: 0.6, ambience: 0.7, bgMute: true,
  shake: true, motes: true, hints: true, prompts: true, pace: 1,
});

export let save: SaveData = fresh();

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) save = { ...fresh(), ...JSON.parse(raw) };
  } catch { /* private mode: play without saving */ }
}
export function storeSave() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* ignore */ }
}
export function resetSave() {
  const { solved: _s, last: _l, stairs: _t, ended: _e, seen: _a, used: _u, names: _n, law: _w, ...settings } = save;
  save = { ...fresh(), ...settings };
  storeSave();
}
