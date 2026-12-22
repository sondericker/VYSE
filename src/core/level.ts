/**
 * Rooms are drawn as text, one character for each hex. Odd rows sit half a hex to the right.
 *
 *   #  wall      .  floor     =  grille     -  fallen lintel     (space)  outside
 *   @  VYSE      >  stair     o  rock       s  scarab    D  door    ~  water
 *   _  plate     G  gate      k  coal       w  crate     i  ice     f  floe    ^  steam   :  sand
 *
 * Any other character is explained in the legend: "crystal red W socket", "tablet ROCK",
 * "mirror 3 rail E", "statue SE", "torch E white", "portal A". "+" puts several things on one hex,
 * and an entry may start with "grille+" or "lintel+".
 */
import { DIR_OF, Dir } from "./hex";
import { Color, Kind, isNoun, isSign } from "./words";
import { Carving, Ent, FLOOR, GRILLE, LINTEL, State, VOID, WALL, linger, settle } from "./sim";

export interface LevelDef {
  id: string;
  name: string;
  hint?: string;
  type?: "lesson" | "development" | "twist" | "remix" | "exam";
  map: string[];
  legend?: Record<string, string>;
  carved?: string[];
  rail?: string;          // the barque's rail: "3,2 4,2 5,2"
  every?: number;         // the barque moves once in this many turns
  required?: boolean;     // must be solved to open the stair
  first?: boolean;        // must be solved before the floor's other rooms open
  mural?: string[];       // signs painted on this room's wall before they can be used
  mapRoom?: boolean;      // white sentences left standing here hold on the whole floor
  exam?: boolean;
  discovery?: string;     // what the player finds out; for designers
}

const PLAIN: Record<string, string> = {
  "@": "vyse", ">": "stair", o: "rock", s: "scarab", D: "door", "~": "water", _: "plate", G: "gate",
  k: "coal", w: "wood", i: "ice", f: "floe", "^": "steam", ":": "sand",
};
const VERBS: [string, Color][] = [["IS NOT", "green"], ["IS", "red"], ["BECOMES", "blue"], ["GIVES", "magenta"], ["PULSES", "yellow"], ["TAKES", "cyan"], ["MUST", "white"]];

/** "ROCK IS PUSH", or "VYSE IS I @4,5" for a carving in the floor that sand can bury. */
export function parseCarving(text: string): Carving {
  const [body, at] = text.split(" @");
  for (const [verb, color] of VERBS) {
    const k = body.indexOf(` ${verb} `);
    if (k <= 0) continue;
    const noun = body.slice(0, k), obj = body.slice(k + verb.length + 2);
    if (!isNoun(noun) || !(isSign(obj) || isNoun(obj))) throw new Error("unknown word in carving: " + text);
    return { noun, color, obj, at: at ? (at.split(",").map(Number) as [number, number]) : undefined };
  }
  throw new Error("cannot read carving: " + text);
}

const FLAGS = new Set(["socket", "pivot", "asleep", "burning"]);
const NAMED = new Set(["tablet", "well", "portal", "plate", "gate"]);

export function buildState(def: LevelDef, floorLaw: string[] = []): State {
  const h = def.map.length, w = Math.max(...def.map.map((r) => r.length));
  const tiles = new Uint8Array(w * h);
  const ents: Ent[] = [];
  let id = 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = def.map[y][x] ?? " ";
    const i = y * w + x;
    tiles[i] = ch === "#" ? WALL : ch === " " ? VOID : ch === "=" ? GRILLE : ch === "-" ? LINTEL : FLOOR;
    if ("# .=-".includes(ch)) continue;
    const spec = def.legend?.[ch] ?? PLAIN[ch];
    if (!spec) throw new Error(`${def.id}: no legend for "${ch}"`);
    for (const part of spec.split("+")) {
      const [kind, ...args] = part.trim().split(/\s+/);
      if (kind === "grille" || kind === "lintel" || kind === "wall") { tiles[i] = kind === "grille" ? GRILLE : kind === "lintel" ? LINTEL : WALL; continue; }
      const e: Ent = { id: id++, kind: kind as Kind, x, y, dir: 0, props: 0, neg: 0, given: 0 };
      for (let a = 0; a < args.length; a++) {
        const v = args[a];
        if (FLAGS.has(v)) (e as any)[v] = true;
        else if (v === "rail") e.rail = DIR_OF[args[++a]] % 3;
        else if (kind === "mirror" && /^\d$/.test(v)) e.dir = +v as Dir;
        else if (NAMED.has(kind)) e.word = v;
        else if (v in DIR_OF) e.dir = DIR_OF[v];
        else e.color = v as Color;
      }
      if (kind === "tablet" && !isNoun(e.word!) && !isSign(e.word!)) throw new Error(`${def.id}: unknown word ${e.word}`);
      if (kind === "crystal" && !e.color) e.color = "red";
      ents.push(e);
    }
  }
  const carved = [...(def.carved ?? []).map(parseCarving), ...floorLaw.map((t) => ({ ...parseCarving(t), law: true }))];
  const rail = (def.rail ?? "").split(/\s+/).filter(Boolean).map((p) => p.split(",").map(Number) as [number, number]);
  for (const e of ents) if (e.kind === "barque") e.step = Math.max(0, rail.findIndex(([x, y]) => x === e.x && y === e.y));
  const words = [...ents.map((e) => e.word), ...carved.map((c) => c.noun)];
  const s: State = {
    w, h, tiles, ents, carved, rail, every: def.every ?? 1, turn: 0, won: false, segs: [], sentences: [],
    dark: new Uint8Array(w * h), shade: new Int16Array(w * h), shadeQ: 0, start: [], paradox: false,
    uses: {
      shadow: words.includes("SHADOW"),
      walk: [...ents.map((e) => e.word), ...carved.map((c) => c.obj)].includes("WALK"),
      parity: ents.some((e) => e.kind === "barque" || e.kind === "sleeper" || e.color === "yellow" || e.color === "clear") || carved.some((c) => c.color === "yellow"),
    },
  };
  settle(s);
  linger(s);   // what the light says at the start already echoes
  return s;
}
