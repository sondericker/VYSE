import { LevelDef } from "../core/level";
import { TIER0 } from "./tier0";

export interface Tier {
  n: number;
  name: string;
  blurb: string;
  need: number;          // rooms to open the stair
  rooms: LevelDef[];
}

export const TIERS: Tier[] = [
  { n: 0, name: "The Causeway", blurb: "Dusk outside the pyramid, then the entrance passage", need: 6, rooms: TIER0 },
];

export const ALL_LEVELS: LevelDef[] = TIERS.flatMap((t) => t.rooms);
