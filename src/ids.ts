// Room codes count floors from 1, as the player sees them (1-1 is the first room, 9-x the Benben Stair, F-1 the
// Apex). Three things have moved them since the first release, and anything stored with older codes (saves, rooms updated
// from the designer, designer drafts, puzzle files) is moved over once, with renumber():
//   numbering 1 (until 24 December 2026) counted floors from 0;
//   numbering 2 (until 26 December 2026) had the first floor's rooms in another order;
//   numbering 3 (until later that day) had Star Wells, Bastet and The Natron Pool on other floors.
export const IDS = 4;   // the numbering stored data is in; missing = 1
/** The first floor in its new order: words make rules (1-2, 1-3), then light gives names (1-4 to 1-6). */
const ORDER: Record<string, string> = { "1-2": "1-4", "1-3": "1-2", "1-4": "1-3", "1-5": "1-6", "1-6": "1-5" };
/** Rooms that went to another floor: Star Wells, Bastet, The Natron Pool. */
const MOVED: Record<string, string> = { "5-6": "6-n2", "8-n3": "5-n2", "9-n8": "8-n1" };
/** A code from numbering `from` as it is now; anything that is not a room's code as it is. */
export const renumber = (id: string, from = 1): string => {
  if (from < 2) id = id.replace(/^([0-8])-(?=[a-z]*\d+$)/, (_, d: string) => `${+d + 1}-`);
  if (from < 3) id = ORDER[id] ?? id;
  if (from < 4) id = MOVED[id] ?? id;
  return id;
};
/** An object keyed by room code, rekeyed. */
export const rekey = <T>(o: Record<string, T> | undefined, from = 1): Record<string, T> | undefined =>
  o && Object.fromEntries(Object.entries(o).map(([k, v]) => [renumber(k, from), v]));
