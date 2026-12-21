// The vocabulary. A word's part of speech is its color: nouns red, properties blue, modifiers green.

export type Color = "red" | "blue" | "green" | "white" | "fire";

export const NOUNS = [
  "SEEKER", "WALL", "ROCK", "ANKH", "STATUE", "SCARAB", "DOOR", "STAR", "RATS",
  "WATER", "SAND", "LAMP", "MIRROR", "GLASS", "GLYPH", "SLEEPER", "SHADOW",
  "CRYSTAL", "PLATE", "GATE", "WELL",
  "ICE", "COAL", "WOOD", "STEAM", "FLOE", "BRAZIER", "PORTAL",
] as const;

export const PROPS = [
  "VYSE", "WIN", "STOP", "PUSH", "OPEN", "SHUT", "LIVE", "EVIL", "TON",
  "SINK", "FLOAT", "GLOW", "TALL", "LOW", "CLEAR", "HOT", "MELT",
] as const;

export const MODS = ["NOT", "ECHO", "BURN"] as const;

export type Prop = (typeof PROPS)[number];

// The explorer is called Vyse, and VYSE is also the word for "the one you walk as": whatever the
// light names VYSE is him for as long as the rule holds. In the code that property is P.YOU.
export const P = Object.fromEntries(
  PROPS.map((p, i) => [p, 1 << i]),
) as Record<Prop | "YOU", number>;
P.YOU = P.VYSE;

const COLOR_OF = new Map<string, Color>();
for (const w of NOUNS) COLOR_OF.set(w, "red");
for (const w of PROPS) COLOR_OF.set(w, "blue");
for (const w of MODS) COLOR_OF.set(w, "green");

/** The color (part of speech) of a real word, or null for mirror-writing. */
export function wordColor(text: string): Color | null {
  return COLOR_OF.get(text) ?? null;
}

export function reverseWord(text: string): string {
  return text.split("").reverse().join("");
}

export type Kind =
  | "seeker" | "rock" | "ankh" | "statue" | "scarab" | "door" | "star" | "rats"
  | "water" | "sand" | "lamp" | "mirror" | "glass" | "glyph" | "sleeper"
  | "crystal" | "plate" | "gate"
  // materials: things that react with things (see "Materials" in docs/PUZZLE_BRIEF.md)
  | "ice" | "coal" | "wood" | "steam" | "floe" | "brazier"
  // the ship: a ring that is the same place as its twin
  | "portal" | "well";

/** The noun that names each kind of object. */
export const NOUN_OF: Record<Kind, string> = {
  seeker: "SEEKER", rock: "ROCK", ankh: "ANKH", statue: "STATUE", scarab: "SCARAB",
  door: "DOOR", star: "STAR", rats: "RATS", water: "WATER", sand: "SAND", lamp: "LAMP",
  mirror: "MIRROR", glass: "GLASS", glyph: "GLYPH", sleeper: "SLEEPER",
  crystal: "CRYSTAL", plate: "PLATE", gate: "GATE", well: "WELL",
  ice: "ICE", coal: "COAL", wood: "WOOD", steam: "STEAM", floe: "FLOE", brazier: "BRAZIER",
  portal: "PORTAL",
};

/** Tall things stop light and cast shadows (rule 7). */
export const TALL_KINDS = new Set<Kind>(["seeker", "rock", "statue", "lamp", "sleeper", "ice", "wood", "steam", "brazier"]);
/** Things you cannot walk into without a rule saying so. */
export const SOLID_KINDS = new Set<Kind>(["seeker", "rock", "statue", "lamp", "sleeper", "glass", "mirror", "crystal", "ice", "coal", "wood", "brazier"]);

/** Materials: the kinds whose nature can change in play (ice melts, water freezes, wood burns...). */
export const MATERIAL_KINDS = new Set<Kind>(["water", "ice", "coal", "wood", "steam", "floe", "brazier"]);
