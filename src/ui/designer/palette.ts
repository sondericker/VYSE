// Everything the puzzle designer can place, in one table. A new kind of thing needs one line in KINDS (and, if it
// comes in several useful forms, a few variants): the palette, the property panel and the export all read it from here.
import { NOUNS, SIGNS, VERB } from "../../core/words";
import { FlagName, Piece, Tile } from "./model";

export type FieldId = "dir" | "angle" | "color" | "word" | "name" | "rail" | FlagName;

export interface KindInfo {
  label: string;
  group: string;
  tip: string;
  /** What the property panel lets you set, in order. */
  fields: FieldId[];
  /** The colours it can be; "" stands for none given. */
  colors?: string[];
  /** How a new one starts. */
  base?: Partial<Piece>;
  /** The forms it is offered in on the palette (the first is the plain one). */
  variants?: { label: string; tip?: string; set: Partial<Piece> }[];
}

const VERB_COLORS = ["red", "green", "blue", "yellow", "white"];
/** Lamps and glass come in every colour; magenta and cyan are no word, and strike a clear crystal dumb. */
const LAMP_COLORS = ["red", "green", "blue", "yellow", "magenta", "cyan", "white"];
const verbName = (c: string) => (VERB[c] ? `${c} · ${VERB[c]}` : c);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const GROUPS = ["Tiles", "Figures", "Crystals", "Light", "Glass", "Mechanisms", "Elements", "Nouns", "Signs", "Tools"];

export const KINDS: Record<string, KindInfo> = {
  vyse: { label: "VYSE", group: "Figures", tip: "Colonel Howard Vyse. Whatever is I moves with your keys; carve VYSE IS I to make it him.", fields: ["dir"] },
  stair: {
    label: "Stair", group: "Figures", tip: "The way out. Whatever is I wins by standing on it. It stops light.", fields: ["chained"],
    variants: [{ label: "Stair", set: {} }, { label: "Chained stair", tip: "Closed by a chain. It is a way out only while something says STAIR IS OPEN.", set: { chained: true } }],
  },
  apex: { label: "Apex", group: "Figures", tip: "The capstone: low, so light passes over it, but a sentence's tip reads it as the noun APEX. Standing on it wins only while something says APEX IS OPEN.", fields: [] },
  statue: { label: "Statue", group: "Figures", tip: "A tall stone figure: it stops you and blocks light, until a sentence says otherwise.", fields: ["dir", "socket"] },
  walker: { label: "Walker", group: "Figures", tip: "Walks the way it faces each turn, pushing what it can, and turns about when blocked. Deadly to walk into.", fields: ["dir", "socket"] },
  scarab: { label: "Scarab", group: "Figures", tip: "A small beetle: low, so light passes over it and you can step on its hex. Still, unless daylight shines on it: then it walks toward the sun.", fields: ["dir", "socket"] },
  sleeper: { label: "Sleeper", group: "Figures", tip: "A tall sarcophagus figure, still by itself. Made to walk (or made I) it moves every other turn, every turn in lamp light or by a glow, never when cold.", fields: ["dir", "socket"] },
  eye: {
    label: "Eye of Ra", group: "Figures", tip: "Shoots fire the way it faces: it burns whatever is I standing in it, turns crates to coal, melts ice and lights braziers.", fields: ["dir", "watch"],
    variants: [{ label: "Eye of Ra", set: {} }, { label: "Watching Eye", tip: "Has a pupil: turns one notch (60 degrees) a turn toward the nearest thing that is I.", set: { watch: true } }],
  },
  cat: { label: "Cat", group: "Figures", tip: "Low, not solid. Each turn it looks along its six lines as light travels and steps toward the nearest scarab it sees, catching it. Sleeps in daylight.", fields: ["dir", "socket"] },
  croc: { label: "Crocodile", group: "Figures", tip: "Lives in water (place water under it): swims one water hex a turn, turning about where the water ends. On dry land it cannot move and turns about every turn. Devours what shares its hex, then basks three turns as a stepping stone.", fields: ["dir"] },
  crystal: {
    label: "Crystal", group: "Crystals", fields: ["color", "dir", "socket", "asleep"],
    tip: "Speaks a sentence. Its flat base reads the word behind it, its tip names what lies ahead, and its colour is the verb.",
    colors: [...VERB_COLORS, "night", "clear"], base: { color: "red", socket: true },
    variants: [
      ...VERB_COLORS.map((c) => ({ label: `${cap(c)} crystal`, tip: `Says ${VERB[c]}.`, set: { color: c } })),
      { label: "Sleeping crystal", tip: "Asleep: speaks, in its own colour, only while plain light reaches it or something glowing (a burning brazier, the sun boat) stands beside it.", set: { color: "red", asleep: true } },
      { label: "Night crystal", tip: "Casts darkness: every sentence it crosses is cut.", set: { color: "night" } },
      { label: "Clear crystal", tip: "Speaks in the colour of whatever plain light falls on it, and is silent in the dark. Red and blue together strike it dumb, and so do green and blue.", set: { color: "clear" } },
    ],
  },
  torch: {
    label: "Torch", group: "Light", fields: ["dir", "color", "socket"], colors: ["", ...LAMP_COLORS],
    tip: "Plain light: it carries no words, but wakes sleeping crystals and makes clear crystals speak in its colour.",
    variants: [
      { label: "Torch", tip: "Plain white light (no colour given).", set: {} },
      ...["red", "green", "blue"].map((c) => ({ label: `${cap(c)} torch`, set: { color: c } })),
    ],
  },
  shaft: { label: "Daylight shaft", group: "Light", fields: ["dir"], tip: "Daylight through a hole in the wall: tall and fixed. Scarabs walk toward daylight; cats sleep in it; it wakes sleepers and crystals like any lamp." },
  barque: { label: "Sun boat", group: "Light", fields: ["dir", "color"], colors: ["", ...LAMP_COLORS], tip: "The barque of Ra: moves along its rail (lay it with the rail tool; start the boat on it) once every few turns. Glows, or with a colour shines a beam of daylight.", base: {} },
  brazier: {
    label: "Brazier", group: "Light", fields: ["burning"], tip: "Lit by heat; once burning it is hot and glows, waking the crystals beside it and burning crates beside it to coal.",
    variants: [{ label: "Cold brazier", set: {} }, { label: "Burning brazier", set: { burning: true } }],
  },
  mirror: {
    label: "Mirror", group: "Glass", fields: ["angle", "rail", "pivot", "socket"], base: { dir: 1 },
    tip: "Bronze: bends light. Set in place unless it rides a rail or turns on a pivot.",
    variants: [
      { label: "Mirror", set: { dir: 1 } },
      { label: "Mirror on a rail", tip: "Slides along one line when pushed.", set: { dir: 1, rail: 0 } },
      { label: "Pivot mirror", tip: "Turns 30 degrees when pushed.", set: { dir: 1, pivot: true } },
    ],
  },
  prism: { label: "Prism", group: "Glass", fields: ["dir", "socket"], tip: "Splits every beam in two, 60 degrees either side. Its facing does nothing.", base: {} },
  combiner: { label: "Combiner", group: "Glass", fields: ["dir", "socket"], tip: "Mixes the plain light that reaches it and sends it out the way it faces. Sentences pass straight through.", base: {} },
  splitter: { label: "Splitter", group: "Glass", fields: ["dir", "socket"], tip: "Breaks plain light into red, green and blue, each sent its own way. Sentences pass straight through.", base: {} },
  filter: {
    label: "Filter", group: "Glass", fields: ["color", "dir", "socket"], colors: ["red", "green", "blue", "yellow", "magenta", "cyan"], base: { color: "red" },
    tip: "Coloured glass: lets through only the colours it is made of, so a sentence through it can change its verb.",
    variants: ["red", "green", "blue"].map((c) => ({ label: `${cap(c)} filter`, set: { color: c } })),
  },
  plate: { label: "Plate", group: "Mechanisms", fields: ["name"], base: { word: "A" }, tip: "A pressure plate: gates of its name open while every plate of that name has something resting on it." },
  gate: { label: "Gate", group: "Mechanisms", fields: ["name"], base: { word: "A" }, tip: "Shut across the way (blocking light too) until every plate of its name is pressed. With no such plate it never opens." },
  door: { label: "Door", group: "Mechanisms", fields: [], tip: "Open by itself: shut only while a sentence says DOOR IS CLOSED, and then it blocks walking and light." },
  portal: { label: "Portal", group: "Mechanisms", fields: ["name"], base: { word: "A" }, tip: "What comes onto it stands on its twin (same name) if the twin is clear. Light passes through too." },
  well: { label: "Well", group: "Mechanisms", fields: ["name"], base: { word: "A" }, tip: "A hole: you come out beyond its twin (same name). Light falls through. With no twin it blocks the way." },
  water: { label: "Water", group: "Elements", fields: [], tip: "Low and harmless by itself: you can walk in. It drowns only when WATER IS DEVOURS. A hot thing in it boils it; cold or sliding ice freezes it." },
  ice: { label: "Ice", group: "Elements", fields: ["socket"], tip: "Pushed, it slides until something stops it. Slid into water it freezes it to a floe. Heat melts it." },
  floe: { label: "Floe", group: "Elements", fields: [], tip: "Frozen water, safe to stand on: whatever moves onto it slides on across it. Heat melts it." },
  steam: { label: "Steam", group: "Elements", fields: [], tip: "A cloud: blocks light and hides what is in it, but you can walk through it. Cold turns it back to water." },
  sand: { label: "Sand", group: "Elements", fields: ["dir"], tip: "Low and pushable; buries floor inlays it lies on, fills devouring water, stops sliding things. Heat fuses it to glass." },
  coal: { label: "Coal", group: "Elements", fields: ["socket"], tip: "Hot and low: too hot to push by hand. Burns crates beside it, lights braziers, boils water it stands in (and goes out)." },
  glass: { label: "Glass", group: "Elements", fields: [], tip: "Sand fused by heat: low, flat, fixed and clear. An inlay the sand had buried shows through again." },
  wood: { label: "Crate", group: "Elements", fields: ["socket"], tip: "A wooden crate: tall and pushable. It floats on water, and heat burns it to coal." },
  rock: { label: "Rock", group: "Elements", fields: ["socket"], tip: "Stops you; can be told to move." },
  stone: { label: "Stone", group: "Elements", fields: ["socket"], tip: "A casing block of the ship's stone. It stays only while STONE IS STOP holds; without that it cracks away on the first turn." },
  tablet: { label: "Tablet", group: "Nouns", fields: ["word", "socket"], base: { word: "ROCK" }, tip: "A word in stone, for crystals to read and name. Pushable unless socketed." },
};

/** What the property panel shows for a kind: the table's fields, or a guess for a kind it does not know yet. */
export const fieldsFor = (kind: string): FieldId[] => KINDS[kind]?.fields ?? ["dir", "color", "socket"];
export const colorsFor = (kind: string): string[] => KINDS[kind]?.colors ?? ["", ...LAMP_COLORS, "night", "clear"];
export const kindLabel = (kind: string) => KINDS[kind]?.label ?? cap(kind);
export { verbName };

/** Copy one property from `src` onto `p`. */
export function applyField(p: Piece, f: FieldId, src: Partial<Piece>) {
  switch (f) {
    case "dir": case "angle": p.dir = src.dir ?? 0; break;
    case "color": p.color = src.color || undefined; break;
    case "word": case "name": p.word = src.word; break;
    case "rail": p.rail = src.rail; break;
    default: p[f] = src[f] || undefined;
  }
  p.raw = undefined;
}

export interface Entry {
  id: string;
  group: string;
  label: string;
  tip: string;
  tile?: Tile;
  piece?: () => Piece;
  tool?: "rail" | "inlay";
  /** Lower-case words to search by. */
  find: string;
}

const TILES: [Tile, string, string][] = [
  ["wall", "Wall", "Solid stone. Stops everything, light too."],
  ["floor", "Floor", "Open floor."],
  ["grille", "Grille", "Bars: light and low things pass, tall things (VYSE too) do not."],
  ["lintel", "Fallen lintel", "A beam across the floor: like a grille, light and low things pass but tall things (VYSE too) do not."],
  ["void", "Outside", "Not part of the room at all."],
];

function build(): Entry[] {
  const out: Entry[] = [];
  for (const [tile, label, tip] of TILES) out.push({ id: "tile:" + tile, group: "Tiles", label, tip, tile, find: `${label} ${tile} tile`.toLowerCase() });
  for (const [kind, k] of Object.entries(KINDS)) {
    if (kind === "tablet") continue;
    const vs = k.variants ?? [{ label: k.label, set: {} }];
    vs.forEach((v, i) => {
      const make = (): Piece => ({ kind, dir: 0, ...k.base, ...v.set });
      out.push({ id: `${kind}:${i}`, group: k.group, label: v.label, tip: v.tip ? `${v.tip} ${k.tip}` : k.tip, piece: make, find: `${v.label} ${k.label} ${kind} ${v.set.color ?? ""} ${v.set.color ? VERB[v.set.color] ?? "" : ""}`.toLowerCase() });
    });
  }
  for (const w of NOUNS) out.push({ id: "tablet:" + w, group: "Nouns", label: w, tip: `A tablet with the noun ${w}. ${KINDS.tablet.tip}`, piece: () => ({ kind: "tablet", dir: 0, word: w }), find: `${w} tablet noun word`.toLowerCase() });
  for (const w of SIGNS) out.push({ id: "tablet:" + w, group: "Signs", label: w, tip: `A tablet with the sign ${w}. ${KINDS.tablet.tip}`, piece: () => ({ kind: "tablet", dir: 0, word: w }), find: `${w} tablet sign word`.toLowerCase() });
  out.push({ id: "tool:inlay", group: "Tools", label: "Floor inlay", tip: "A sentence cut into the floor of one hex: it holds until sand buries it. Click a hex to carve one there.", tool: "inlay", find: "inlay carving carved sentence floor" });
  out.push({ id: "tool:rail", group: "Tools", label: "Sun-boat rail", tip: "Click hexes in order to lay the sun boat's rail; click the last hex again to take it back. Right-click a rail hex to cut the rail there.", tool: "rail", find: "rail barque sun boat track path" });
  return out.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
}

export const PALETTE: Entry[] = build();
