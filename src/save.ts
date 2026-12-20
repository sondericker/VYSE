// Progress and settings, kept in the browser's (or the desktop shell's) local storage.
export interface SaveData {
  solved: Record<string, number>; // room id -> fewest moves
  last: string | null;
  sfx: number;
  music: number;
  stairs: number[];               // tiers whose stair opening has been shown
  ended: boolean;                 // the ending card has been shown
}

const KEY = "penumra.save.v1";
const fresh = (): SaveData => ({ solved: {}, last: null, sfx: 0.8, music: 0.6, stairs: [], ended: false });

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
  const { sfx, music } = save;
  save = { ...fresh(), sfx, music };
  storeSave();
}
