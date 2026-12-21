import { LevelDef } from "../core/level";
import { TIER0 } from "./tier0";
import { TIER1 } from "./tier1";
import { TIER2 } from "./tier2";
import { TIER3 } from "./tier3";
import { TIER4 } from "./tier4";
import { TIER5 } from "./tier5";

export interface Tier {
  n: number;
  name: string;
  blurb: string;
  alien: number;         // how far the stone has given way to the ship, 0..1
  need: number;          // rooms to open the stair
  rooms: LevelDef[];
}

export const TIERS: Tier[] = [
  { n: 0, name: "The Causeway", blurb: "Dusk outside the pyramid, then the entrance passage", alien: 0, need: 6, rooms: TIER0 },
  { n: 1, name: "The Antechamber", blurb: "Painted halls, offering tables, statues", alien: 0.1, need: 5, rooms: TIER1 },
  { n: 2, name: "Hall of Bronze Mirrors", blurb: "Polished bronze, endless reflections", alien: 0.15, need: 5, rooms: TIER2 },
  { n: 3, name: "The Nile Galleries", blurb: "Indoor river channels, papyrus, reed boats", alien: 0.25, need: 5, rooms: TIER3 },
  { n: 4, name: "The Barque of Ra", blurb: "Night-sky ceilings, the sun's boat on a rail", alien: 0.4, need: 5, rooms: TIER4 },
  { n: 5, name: "The Crystal Sanctum", blurb: "Quartz pillars, hieroglyphs turning into circuit traces", alien: 0.55, need: 6, rooms: TIER5 },
  { n: 6, name: "Hall of the Sleepers", blurb: "Sarcophagi, linen, a cold blue haze", alien: 0.7, need: 10, rooms: [] },
  { n: 7, name: "The Shadow Engine", blurb: "Cracked veneer over machinery that is breathing", alien: 0.85, need: 9, rooms: [] },
  { n: 8, name: "The Benben Stair", blurb: "Control rooms, star charts, the capstone overhead", alien: 0.95, need: 8, rooms: [] },
];

export const ALL_LEVELS: LevelDef[] = TIERS.flatMap((t) => t.rooms);

export function tierOf(id: string): Tier {
  return TIERS.find((t) => t.rooms.some((r) => r.id === id))!;
}

/** A tier is open when the one below has enough lit chambers (and has rooms at all). */
export function tierOpen(n: number, solved: Record<string, number>): boolean {
  if (n === 0) return true;
  const below = TIERS[n - 1];
  if (!TIERS[n].rooms.length || !tierOpen(n - 1, solved)) return false;
  return below.rooms.filter((r) => r.id in solved).length >= Math.min(below.need, below.rooms.length);
}
