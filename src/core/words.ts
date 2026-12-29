/**
 * The lexicon (design document, section 16): nouns are pictures, signs are hieroglyphs, verbs are
 * colours of light.
 */

/** Verb colours are the corners of the colour cube: red 1, green 2, blue 4. */
export type Color = "red" | "green" | "blue" | "yellow" | "magenta" | "cyan" | "white" | "night" | "clear" | "fire";
export const COLOR_BITS: Partial<Record<Color, number>> = { red: 1, green: 2, yellow: 3, blue: 4, magenta: 5, cyan: 6, white: 7 };
export const BITS_COLOR: (Color | undefined)[] = [undefined, "red", "green", "yellow", "blue", "magenta", "cyan", "white"];
/** Magenta and cyan are colours and no words: a crystal lit in one of them is struck dumb, and throws no beam. */
export const VERB: Record<string, string> = {
  red: "IS", green: "IS NOT", blue: "BECOMES", yellow: "PULSES", white: "MUST",
};
/** The verbs that take a sign at the base; BECOMES takes a noun. */
export const TAKES_SIGN = new Set<Color>(["red", "green", "yellow", "white"]);

export const Q = {
  I: 1, PUSH: 2, STOP: 4, OPEN: 8, CLOSED: 16, TALL: 32, CLEAR: 64, FLOAT: 128, DEVOURS: 256,
  WALK: 512, HOT: 1024, DEADLY: 2048, GLOW: 4096, COLD: 8192, ECHO: 16384, TURN: 32768, UNTURN: 65536,
} as const;
export type Sign = keyof typeof Q;
export const SIGNS = Object.keys(Q) as Sign[];

/** The hieroglyph of each sign (simplified Gardiner). OPEN (a parted chain), CLOSED (a whole one) and the ship's own signs have none: they are drawn. */
export const GLYPH: Partial<Record<Sign, string>> = {
  I: "\u{13000}", PUSH: "\u{130a7}", STOP: "\u{13285}", TALL: "\u{13276}",
  FLOAT: "\u{1329b}", DEVOURS: "\u{1318a}", WALK: "\u{130bb}", HOT: "\u{132ae}",
  DEADLY: "\u{13197}", GLOW: "\u{131f3}",
};

export type Kind =
  | "vyse" | "rock" | "stair" | "scarab" | "door" | "statue" | "mirror" | "water" | "coal" | "wood" | "steam"
  | "brazier" | "torch" | "barque" | "ice" | "floe" | "crystal" | "tablet" | "sleeper" | "sand" | "apex" | "stone"
  | "plate" | "gate" | "prism" | "combiner" | "splitter" | "filter" | "eye" | "well" | "portal" | "walker"
  // the deeper world (src/core/rules.ts): a shaft of daylight, the temple cat, the crocodile, fused sand
  | "shaft" | "cat" | "croc" | "glass";

export const NOUN_KIND: Record<string, Kind> = {
  VYSE: "vyse", ROCK: "rock", STAIR: "stair", SCARAB: "scarab", DOOR: "door", STATUE: "statue", MIRROR: "mirror",
  WATER: "water", COAL: "coal", WOOD: "wood", STEAM: "steam", BRAZIER: "brazier", TORCH: "torch", BARQUE: "barque",
  ICE: "ice", CRYSTAL: "crystal", TABLET: "tablet", SLEEPER: "sleeper", SAND: "sand", APEX: "apex", STONE: "stone",
  CAT: "cat", CROCODILE: "croc", GLASS: "glass",
};
/** Nouns that name no thing but a field: every shadow, every lit hex. */
export const FIELD_NOUNS = ["SHADOW", "LIGHT"];
export const NOUNS = [...Object.keys(NOUN_KIND), ...FIELD_NOUNS];
export const isNoun = (w: string) => FIELD_NOUNS.includes(w) || w in NOUN_KIND;
export const isSign = (w: string): w is Sign => w in Q;
