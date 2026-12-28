// Rooms updated from the designer (dev builds): kept on this machine and played in place of the game's own, until put back.
// The game's room objects are changed in place, so every list of rooms (floors, map, notebook) sees the new one.
import { ALL_LEVELS } from "./levels";
import type { LevelDef } from "./core/level";
import { isDevBuild } from "./devmode";
import { fromUp, speaksUp } from "./core/oldrule";
import { renumber } from "./ids";

const KEY = "vyse.rooms.v3";   // v1 and v2 kept older room codes (src/ids.ts): moved over once, on first read
const own = new Map<string, LevelDef>();   // the game's own rooms, as they were before an update

const words = (d: LevelDef) => (speaksUp(d) ? fromUp(d) : d);
function read(): Record<string, LevelDef> {
  try {
    const now = localStorage.getItem(KEY);
    // a room kept from when a stair had to be told it was UP is put into the words of now
    if (now !== null) return Object.fromEntries(Object.entries(JSON.parse(now) as Record<string, LevelDef>).map(([k, d]) => [k, words(d)]));
    const from = localStorage.getItem("vyse.rooms.v2") !== null ? 2 : 1, old = localStorage.getItem(`vyse.rooms.v${from}`);
    if (old === null) return {};
    const all = Object.fromEntries(Object.entries(JSON.parse(old) as Record<string, LevelDef>).map(([k, d]) => [renumber(k, from), words({ ...d, id: renumber(k, from) })]));
    write(all);
    localStorage.removeItem(`vyse.rooms.v${from}`);
    return all;
  } catch { return {}; }
}
function write(all: Record<string, LevelDef>) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode: for this run only */ }
}
function put(id: string, def: LevelDef) {
  const room = ALL_LEVELS.find((l) => l.id === id) as Record<string, unknown> | undefined;
  if (!room) return;
  if (!own.has(id)) own.set(id, { ...(room as unknown as LevelDef) });
  for (const k of Object.keys(room)) delete room[k];
  Object.assign(room, def, { id });
}

/** At start: the rooms updated before take their place. */
export function applyLocalRooms() {
  if (!isDevBuild()) return;
  for (const [id, def] of Object.entries(read())) put(id, def);
}

/** Play this version of room `id` in the game from now on. */
export function updateRoom(id: string, def: LevelDef) {
  put(id, { ...def, id });
  const all = read(); all[id] = { ...def, id }; write(all);
}

/** Has room `id` been updated from the designer? */
export const isUpdated = (id: string) => id in read();

/** Back to the game's own room `id`. */
export function restoreRoom(id: string) {
  const all = read(); delete all[id]; write(all);
  const was = own.get(id);
  if (was) { put(id, was); own.delete(id); }
}
