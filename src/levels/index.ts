// The climb, floor by floor (design document, section 9), and what opens what.
import { LevelDef } from "../core/level";
import { FLOOR0 } from "./floor0";
import { FLOOR1 } from "./floor1";
import { FLOOR2 } from "./floor2";
import { FLOOR3 } from "./floor3";
import { FLOOR4 } from "./floor4";
import { FLOOR5 } from "./floor5";
import { FLOOR6 } from "./floor6";
import { FLOOR7 } from "./floor7";
import { FLOOR8 } from "./floor8";
import { FLOORF } from "./floorF";

export interface Tier {
  n: number;
  name: string;
  blurb: string;
  alien: number;         // how far the stone has given way to the ship, 0..1
  need: number;          // rooms to open the stair
  rooms: LevelDef[];
}

export const TIERS: Tier[] = [
  { n: 0, name: "The Causeway", blurb: "Dusk through the breach, rubble, the first crystals", alien: 0, need: 6, rooms: FLOOR0 },
  { n: 1, name: "The Antechamber", blurb: "Painted halls, offering tables, statues", alien: 0.1, need: 6, rooms: FLOOR1 },
  { n: 2, name: "Hall of Bronze Mirrors", blurb: "Polished bronze, endless reflections", alien: 0.15, need: 7, rooms: FLOOR2 },
  { n: 3, name: "The Nile Galleries", blurb: "Indoor river channels, papyrus, reed boats", alien: 0.25, need: 7, rooms: FLOOR3 },
  { n: 4, name: "The Barque of Ra", blurb: "Night-sky ceilings, the sun's boat on a rail", alien: 0.4, need: 7, rooms: FLOOR4 },
  { n: 5, name: "The Crystal Sanctum", blurb: "Quartz pillars, hieroglyphs turning into circuit traces", alien: 0.55, need: 5, rooms: FLOOR5 },
  { n: 6, name: "Hall of the Sleepers", blurb: "Sarcophagi, linen, a cold blue haze", alien: 0.7, need: 5, rooms: FLOOR6 },
  { n: 7, name: "The Shadow Engine", blurb: "Cracked veneer over machinery that is breathing", alien: 0.85, need: 6, rooms: FLOOR7 },
  { n: 8, name: "The Benben Stair", blurb: "Control rooms, star charts, the capstone overhead", alien: 0.95, need: 5, rooms: FLOOR8 },
  { n: 9, name: "The Apex", blurb: "The capstone, which is a cockpit", alien: 1, need: 1, rooms: FLOORF },
];

export const ALL_LEVELS: LevelDef[] = TIERS.flatMap((t) => t.rooms);
type Solved = Record<string, number>;

/** The floor number a player sees (TIERS index 0 is Floor 1, and its rooms are 1-1, 1-2 ...). */
export const floorNo = (n: number): number => n + 1;
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
/** The number over the door of a floor's room i (from 0), on the map and in the room. */
export const doorNo = (i: number): string => ROMAN[i] ?? String(i + 1);
export const tierOf = (id: string): Tier => TIERS.find((t) => t.rooms.some((r) => r.id === id)) ?? TIERS[0];

/** A floor is open when enough of the one below is solved, and any room it insists on. */
/** Every floor and room open at once (a setting, for testing). */
export const gates = { open: false };
export function tierOpen(n: number, solved: Solved): boolean {
  if (gates.open && TIERS[n]?.rooms.length) return true;
  if (n === 0) return true;
  const below = TIERS[n - 1];
  if (!TIERS[n].rooms.length || !tierOpen(n - 1, solved)) return false;
  return below.rooms.filter((r) => r.id in solved).length >= Math.min(below.need, below.rooms.length)
    && below.rooms.every((r) => !r.required || r.id in solved);
}

/**
 * Rooms that wait for particular others, so ideas arrive in order and a few doors are open at a time. Everything else
 * waits only for its floor's first room. Floor 1 is two lines side by side: words make rules (1-2, 1-n1, 1-3) and
 * light gives names (1-4, 1-5, 1-n2, 1-6), and a player stuck on one can go on with the other. The stair that walks (1-7,
 * 1-n3) comes last, before the exam.
 */
const AFTER: Record<string, string[]> = {
  "1-n1": ["1-2"], "1-3": ["1-n1"], "1-4": ["1-2"], "1-5": ["1-4"], "1-n2": ["1-5"], "1-6": ["1-n2"], "1-7": ["1-5"], "1-n3": ["1-7"], "1-8": ["1-n3"],
  "2-2": ["2-1"], "2-3": ["2-1"], "2-4": ["2-2"], "2-5": ["2-3"], "2-6": ["2-5"], "2-7": ["2-2"],
  "3-5": ["3-4"], "3-6": ["3-4"], "3-8": ["3-4"],
};
/** Exams that wait for a number of their floor's rooms. */
const EXAM_AFTER: Record<string, number> = { "1-8": 5, "2-8": 5 };
/** From Floor 4 up a hall opens in the order its doors stand in, which is the order its ideas are met in: this many unsolved doors at a time. */
const DOORS = 3, IN_ORDER = (n: number) => n >= 3;
export function roomOpen(id: string, solved: Solved): boolean {
  if (id in solved || gates.open) return true;
  const t = tierOf(id);
  if (!tierOpen(t.n, solved)) return false;
  const first = t.rooms.find((r) => r.first);
  // (a floor already begun stays begun: 2-n1 was put in front of 2-1 later, and must not shut a player out)
  if (first && first.id !== id && !t.rooms.some((r) => r.id in solved)) return false;
  if (IN_ORDER(t.n)) return t.rooms.filter((r) => !(r.id in solved)).slice(0, DOORS).some((r) => r.id === id);
  if (t.rooms.filter((r) => r.id in solved).length < (EXAM_AFTER[id] ?? 0)) return false;
  // (1-n3 was put in front of 1-8 later: who has gone on to a floor above is not made to go back for it)
  if (id === "1-8" && TIERS[1].rooms.some((r) => r.id in solved)) return true;
  return (AFTER[id] ?? []).every((q) => q in solved);
}
