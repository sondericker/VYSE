// Room codes count floors from 1, as the player sees them (1-1 is the first room, 9-x the Benben Stair, F-1 the
// Apex). Until 24 December 2026 they counted from 0; anything stored with the old codes (saves, rooms updated from the
// designer, designer drafts, puzzle files) is moved over once, with renumber().
export const IDS = 2;   // the numbering stored data is in: missing or 1 = from 0
/** An old code ("0-5", "6-n10") as it is now ("1-5", "7-n10"); anything else as it is. */
export const renumber = (id: string): string => id.replace(/^([0-8])-(?=[a-z]*\d+$)/, (_, d: string) => `${+d + 1}-`);
/** An object keyed by room code, rekeyed. */
export const rekey = <T>(o: Record<string, T> | undefined): Record<string, T> | undefined =>
  o && Object.fromEntries(Object.entries(o).map(([k, v]) => [renumber(k), v]));
