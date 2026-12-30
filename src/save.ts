import { ALL_LEVELS, TIERS, gates, tierOpen } from "./levels";
import { trimMap, type LevelDef } from "./core/level";
import { wordNow } from "./core/oldrule";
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
  happened?: string[];            // what things have been seen to do by their own nature (src/core/happened.ts): the notebook writes it on their pages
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
const PROGRESS = ["solved", "last", "stairs", "ended", "seen", "used", "happened", "rulesShown", "names", "law", "marks", "time", "savedAt", "ids"] as const;
/** What says the slot has moved on: not the clock, nor the room marks a new build of the game rewrites. */
const MOVED = PROGRESS.filter((k) => k !== "time" && k !== "savedAt" && k !== "marks" && k !== "rulesShown" && k !== "ids");
const slotKey = (i: number) => `vyse.slot.${i}`;

/** Raise this to put every developer switch back to off once more, so each copy plays as a player's would. */
const RELOCK = 2;
const KEY = "vyse.save.v2"; // the square-floor game kept its progress under another name
const fresh = (): SaveData => ({
  solved: {}, ids: IDS, last: null, stairs: [], ended: false, seen: [], used: [], happened: [], rulesShown: [], names: {}, law: {}, scribe: false, openAll: false,
  master: 0.8, sfx: 0.8, music: 0.6, ambience: 0.7, bgMute: true,
  shake: true, motes: true, hints: true, prompts: true, pace: 1, backDiag: false,
});

export let save: SaveData = fresh();

const pick = (o: any, keys: readonly string[]) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const freshProgress = () => ({ ...pick(fresh(), PROGRESS), time: 0, savedAt: undefined, marks: undefined, ids: IDS });
/** Rooms where the sign OPEN stands. */
const opens = () => ALL_LEVELS.filter((d) => Object.values(d.legend ?? {}).some((t) => t.includes("tablet OPEN"))).map((d) => d.id);
/** A save from when the sign CLOSED was SHUT: the same sign, with a new picture. */
function unshut(p: any): any {
  if (!p || typeof p !== "object") return p;
  const q = { ...p }, word = (l: string[]) => [...new Set(l.map((s) => (s === "SHUT" ? "CLOSED" : s)))];
  if (p.seen) q.seen = word(p.seen);
  if (p.used) q.used = word(p.used);
  if (p.names && "SHUT" in p.names) { q.names = { ...p.names }; delete q.names.SHUT; }   // a name for the old picture would not fit the new one
  return q;
}
/** A save from when the sign OPEN was UP: the sign is known if it would have been met by now, and is unknown again if not. */
function reworded(p: any): any {
  if (!p || typeof p !== "object") return p;
  const met = [...(p.seen ?? []), ...(p.used ?? [])].includes("UP"), named = p.names && "UP" in p.names, law = Object.values(p.law ?? {}).flat().some((t) => wordNow(t as string) !== t);
  if (!met && !named && !law) return p;
  const q = { ...p }, know = opens().some((id) => id in (p.solved ?? {}));
  const words = (l?: string[]) => l?.flatMap((s) => (s !== "UP" ? [s] : know && !l.includes("OPEN") ? ["OPEN"] : []));
  if (p.seen) q.seen = words(p.seen);
  if (p.used) q.used = words(p.used);
  // the player's own name for the old picture would not fit the new one
  if (named) { q.names = { ...p.names }; delete q.names.UP; }
  if (law) q.law = Object.fromEntries(Object.entries(p.law as Record<string, string[]>).map(([k, l]) => [k, l.map(wordNow)]));
  return q;
}
/** Progress kept with older room codes (src/ids.ts) or the older sign, moved to those of now; anything else as it is. */
const renumbered = (p: any): any => unshut(reworded(recoded(p)));
function recoded(p: any): any {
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
/**
 * On 27 December 2026 the stair became the way out by nature and the sign UP became OPEN: nearly every room is written
 * otherwise, and only 1-7 and 6-6 play otherwise. (9-6 has one
 * mirror turned, and keeps its solve: it opens the last stair.) On 28 December SHUT became CLOSED, on stairs as on
 * doors: the last lines. For the rest: the room, its mark from before, its mark
 * now. A solve under the first counts as long as the room still has the second (a room rebuilt later is unsolved again).
 */
const SAME = new Set(`
  1-1 eo2cey gm5h7u, 1-2 srqwob opcd47, 1-n1 fegimp 1rcq9hh, 1-3 m89wpn 14v1hwr, 1-4 hfge6n f0rk2z, 1-5 m1nq4q 1ec5m56,
  1-n2 16bwmtf 1o8zkzj, 1-6 1w19g1r ymrjyp, 1-8 7l060m 1gq87pa, 2-n1 1i4fc87 ylr857, 2-1 wo2mew 1qin3c4, 2-2 tz8ku0 1id91si,
  2-3 1hkyvs5 r49b1d, 2-4 iu5u3o 6nslm0, 2-5 ljgntu 3xzgde, 2-6 11inyci w33s4q, 2-7 acqpm3 q3tu4d, 2-8 1x8o544 jplrfs,
  3-1 1k4ae2x 3nhrt, 3-2 175sxrg tn76sg, 3-3 1uu5hds 12v4j2k, 3-4 1qjclkr 1c8xy7q, 3-5 13ub1z4 1h9615e, 3-n1 pe1c4o 1s8o7r8,
  3-6 186mut2 1ts3ldq, 3-7 1eir1ae 1arodsu, 3-8 1mojxb0 inb5x4, 3-9 1rs2cbc u8tfck, 4-1 137738g crrju0, 4-4 gtgbdo 1abvwdi,
  4-2 zv7wcd oa1uzf, 4-5 vzzito o458uk, 4-7 1fuza21 amwz4f, 4-6 6cnpz7 1cfnc3n, 4-n1 1osbs6g q1bl6o, 4-3 5z946l 19qyihx,
  4-8 14xn5bh 1jfgxd3, 4-9 v4hrk9 1jcthq3, 5-1 6h6t3n 197nz6r, 5-2 1wp5tpb zegi2r, 5-4 1ss7959 1s2k075, 5-7 1ii37n0 1rmm0hw,
  5-3 19og1y pkj82o, 5-8 1ayzsvn 9fssod, 5-5 18dddi6 5ro4mu, 5-9 119pc9k 17s0714, 5-n2 1anej9n 16grcg7,
  5-n1 yjicu0 167bqws, 5-10 1geghkk 1kutmmk, 6-n4 17uamjx 1vycfbl, 6-4 1010vk7 1ajvhsn, 6-1 oypof5 rwjfgx,
  6-2 1avdcd4 1y6o680, 6-n2 eo92hf 1dfi8fj, 6-3 1lenwtb 1x56v4f, 6-n3 185f7p6 1goc7rq, 6-5 gl5wy iv9yes,
  6-n5 1aum616 1f7ch5q, 6-n1 1mfdt51 cl132r, 6-7 145pok4 1hecfhw, 7-1 1duc5r 13yksiz, 7-2 zz1fve 1fehz56,
  7-n10 16iog9a 15mqb8m, 7-4 139b931 ooao0t, 7-n1 1cz0kf0 1gjpljy, 7-3 vi61zi e0s94p, 7-n2 139vb8o cfk2y4,
  7-5 cnb9a7 1ccz1vv, 7-n5 1ko5o5y 1qndw9q, 7-n4 ngr53k 16oqgtu, 7-6 1p9rto1 1qx29u1, 8-1 1x3qsbo 129ru2m, 8-2 xgvhq1 o4qi9l,
  8-5 anmem0 ak8068, 8-3 149tgxk 1e6zg7o, 8-n1 2t4zmh 1bufxh9, 8-4 nnaxik 8og0rk, 8-n2 1szoour 1itaffr,
  8-n4 1mpdnvg 1x9d3pg, 8-6 hwrk71 1phypx, 8-n5 9gs1z2 34k9oa, 8-7 h6xz5f 1qa99lj, 9-1 11qqtjn pxk8ej, 9-2 swzfzf 105yjqs,
  9-4 zjxwqa 1l1io6y, 9-n1 wp1h47 n48n06, 9-3 1ppn4jf 1v75ggb, 9-n4 e144rz 1tnvoqx, 9-6 rsrucs x2l6ag, 9-5 a10ize 81vfs9,
  F-1 599xi4 1kw2qeh,
  1-3 svznx3 14v1hwr, 1-n2 18mzmpb 1o8zkzj, 1-6 18n9nry 17dvt4u, 2-2 mtn1p0 1id91si, 2-7 wczns7 q3tu4d, 3-4 1lp2idc 1c8xy7q, 3-5 alvy3w 1h9615e,
  3-7 hg4c0e 1arodsu, 4-4 k61fbw 1abvwdi, 4-2 17mm9ad oa1uzf, 4-9 8kiful 1jcthq3, 5-7 1wuzstc 1rmm0hw, 6-n4 10qmgpp 1vycfbl, 7-n5 7pvvvg 1qndw9q,
  7-n4 1y4byns 16oqgtu, 8-1 dz02f8 129ru2m, 8-n2 1ongr7b 1itaffr, 9-n4 1oh47op 1tnvoqx,
`.split(",").map((t) => t.trim()));
// Rooms rebuilt after the 2026-12-21 test build, for saves made before rooms carried a mark.
const REBUILT = ["1-7", "1-8", "2-4", "2-5", "2-6", "3-4", "3-5", "3-6", "3-7", "4-2", "4-6", "4-8", "4-9", "5-3", "5-5", "5-7", "5-8", "5-9", "5-10"];
/**
 * A room whose puzzle has changed since this save last saw it counts as unsolved, and its best score goes. A floor that
 * was open stays open: where it would shut for want of such rooms, as many of them as it needs keep their solve.
 */
function forgetRebuilt() {
  const old = save.marks, all = gates.open, before = { ...save.solved }, gone: string[] = [];
  const marks: Record<string, string> = {};
  for (const d of ALL_LEVELS) {
    marks[d.id] = shape(d);
    // a mark from before marks were made this way cannot be compared: the room is taken as unchanged
    const was = old?.[d.id], changed = old ? was !== undefined && was.startsWith("v2:") && was !== marks[d.id] && !SAME.has(`${d.id} ${was.slice(3)} ${marks[d.id].slice(3)}`) : REBUILT.includes(d.id);
    if (changed) { if (d.id in save.solved) gone.push(d.id); delete save.solved[d.id]; delete save.law[d.id]; }
  }
  gates.open = false;   // (floors opened by the setting are not floors reached)
  if (gone.length) TIERS.forEach((t, n) => {
    if (!tierOpen(n, before)) return;
    for (const id of gone) if (!tierOpen(n, save.solved) && TIERS[n - 1].rooms.some((r) => r.id === id)) save.solved[id] = before[id];
  });
  gates.open = all;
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
