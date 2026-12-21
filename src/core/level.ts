// Rooms are drawn as text. One character per tile, plus a legend for lamps, stencils and stacks.
import { Dir, Ent, FLOOR, Rule, State, VOID, WALL, solveLight } from "./sim";
import { Color, Kind } from "./words";

export interface LevelDef {
  id: string;
  name: string;
  /** One line shown under the name: a nudge, never the answer. */
  hint?: string;
  map: string[];
  /** e.g. { A: "lamp red E", B: "glyph SEEKER", C: "water+scarab" } */
  legend?: Record<string, string>;
  /** Cartouches: "SEEKER IS YOU" */
  carved?: string[];
  exam?: boolean;
}

const DIRS: Record<string, Dir> = { E: 0, S: 1, W: 2, N: 3 };

const PLAIN: Record<string, string> = {
  "@": "seeker", a: "ankh", o: "rock", s: "scarab", T: "statue", D: "door", "~": "water",
  "/": "mirror /", "%": "mirror \\", g: "glass", "*": "star", r: "rats", ":": "sand",
  c: "crystal", _: "plate", G: "gate",
  i: "ice", k: "coal", w: "wood", f: "floe", "^": "steam",
  h: "well h",   // a star-well; "well A" and "well A" in a legend are twins, plain h pairs with h
};

export function parseRule(text: string): Rule {
  const [noun, , prop] = text.split(" ");
  return { noun, prop };
}

export function buildState(def: LevelDef): State {
  const h = def.map.length;
  const w = Math.max(...def.map.map((r) => r.length));
  const tiles = new Uint8Array(w * h);
  const ents: Ent[] = [];
  let id = 1;
  const add = (spec: string, x: number, y: number) => {
    for (const part of spec.split("+")) {
      const [kind, a, b] = part.trim().split(/\s+/);
      const e: Ent = { id: id++, kind: kind as Kind, x, y, dir: 1, props: 0, lit: 0, neg: 0 };
      if (kind === "lamp" || kind === "brazier") { e.color = a as Color; e.dir = DIRS[b]; }
      else if (kind === "glyph" || kind === "portal" || kind === "well") e.word = a ?? "h";
      else if (kind === "mirror") e.shape = a as "/" | "\\";
      else if (a && a in DIRS) e.dir = DIRS[a];
      ents.push(e);
    }
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = def.map[y][x] ?? " ";
      const i = y * w + x;
      if (c === " ") tiles[i] = VOID;
      else if (c === "#") tiles[i] = WALL;
      else {
        tiles[i] = FLOOR;
        if (c === ".") continue;
        const spec = def.legend?.[c] ?? PLAIN[c];
        if (!spec) throw new Error(`${def.id}: no meaning for '${c}'`);
        add(spec, x, y);
      }
    }
  }
  // draw order and the light do not depend on the order; movement does not either
  const s: State = {
    w, h, tiles, ents, carved: (def.carved ?? []).map(parseRule),
    turn: 0, won: false, segs: [], flicker: false,
  };
  solveLight(s);
  return s;
}
