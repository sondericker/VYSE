/**
 * Rooms are drawn as text, one character for each hex. Odd rows sit half a hex to the right.
 *
 *   #  wall      .  floor     =  grille     -  fallen lintel     (space)  outside
 *   @  VYSE      >  stair     o  rock       s  scarab    D  door    ~  water
 *   (a stair is the way out; "stair chained" is not, until something says it IS OPEN)
 *   _  plate     G  gate      k  coal       w  crate     i  ice     f  floe    ^  steam   :  sand
 *
 * Any other character is explained in the legend: "crystal red W socket", "tablet ROCK",
 * "mirror 3 rail E", "statue SE", "torch E white", "portal A". "+" puts several things on one hex,
 * and an entry may start with "grille+" or "lintel+".
 */
import { DIR_OF, Dir } from "./hex";
import { RULES } from "./rules";
import { Color, Kind, isNoun, isSign } from "./words";
import { Carving, Ent, FLOOR, GRILLE, LINTEL, State, VOID, WALL, linger, settle, warmUp } from "./sim";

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
  lawSlot?: boolean;      // the map room's law has a place of its own under this room, empty while no law stands
  discovery?: string;     // what the player finds out; for designers
  newRules?: string[];    // the deeper-world rules this room is built on (src/core/rules.ts): marked on the map in dev builds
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

const FLAGS = new Set(["socket", "pivot", "asleep", "burning", "watch", "sealed", "chained"]);
const NAMED = new Set(["tablet", "well", "portal", "plate", "gate"]);

/**
 * The room's rules, built (RULES.sealed): each sentence a noun tablet, a crystal of the verb's colour and a sign tablet
 * in a walled alcove under the room, read left to right. A stone between alcoves, a row of stone all round. The rooms
 * keep their rules in `carved`; inlays (cut into the floor, "@x,y") stay where they lie.
 */
/**
 * The room without its spare stone: solid wall beyond a one-hex border is cut away on every side. Rows come off the
 * top only two at a time, since every other row of hexes is set half a hex over. dx, dy: how far everything moved.
 */
export function trimMap(map0: string[]): { map: string[]; dx: number; dy: number } {
  const w = Math.max(...map0.map((r) => r.length)), rows = map0.map((r) => r.padEnd(w, " "));
  let x0 = w, x1 = -1, y0 = rows.length, y1 = -1;
  rows.forEach((r, y) => { for (let x = 0; x < w; x++) if (r[x] !== "#" && r[x] !== " ") { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  if (x1 < 0) return { map: map0, dx: 0, dy: 0 };
  x0 = Math.max(0, x0 - 1); x1 = Math.min(w - 1, x1 + 1); y1 = Math.min(rows.length - 1, y1 + 1);
  y0 = Math.max(0, y0 - 1); y0 -= y0 % 2;
  return { map: rows.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1)), dx: x0, dy: y0 };
}

export function sealMap(def: LevelDef, law: Carving[]): { map: string[]; legend: Record<string, string>; sealed: Carving[]; dx: number; dy: number; law?: { x: number; y: number; on: boolean } } {
  const sealed = [...(def.carved ?? []).map(parseCarving).filter((c) => !c.at), ...law.filter((c) => !c.at)];
  const on = law.length > 0, empty = !!def.lawSlot && !on, places: (Carving | null)[] = empty ? [...sealed, null] : sealed;
  if (!RULES.sealed) return { map: def.map, legend: def.legend ?? {}, sealed: [], dx: 0, dy: 0 };
  const { map: room, dx, dy } = trimMap(def.map);
  if (!places.length) return { map: room, legend: def.legend ?? {}, sealed: [], dx, dy };
  const w0 = Math.max(...room.map((r) => r.length));
  // as many to a row as the room is wide (each takes four hexes, with one more for the last wall); one column more
  // is worth adding when it saves a row
  const fit = (w: number) => Math.max(1, Math.floor((w - 1) / 4));
  const nrows = (w: number) => Math.ceil(places.length / fit(w));
  const wide = nrows(w0 + 1) < nrows(w0) ? w0 + 1 : w0;
  const per = Math.ceil(places.length / nrows(wide));
  const rows: (Carving | null)[][] = [];
  for (let i = 0; i < places.length; i += per) rows.push(places.slice(i, i + per));
  const bandW = Math.max(...rows.map((r) => r.length)) * 4 + 1;
  const w = Math.max(wide, bandW);
  // a room widened for its rules is widened in stone: its outer wall grows one hex thicker
  const map = room.map((r) => r.padEnd(w0, " ").padEnd(w, r.padEnd(w0, " ").endsWith("#") ? "#" : " "));
  const legend: Record<string, string> = { ...(def.legend ?? {}) };
  const used = new Set([...map.join(""), ...Object.keys(legend)]);
  const pool = [..."\u00c0\u00c1\u00c2\u00c3\u00c4\u00c5\u00c6\u00c7\u00c8\u00c9\u00ca\u00cb\u00cc\u00cd\u00ce\u00cf\u00d0\u00d1\u00d2\u00d3\u00d4\u00d5\u00d6\u00d8\u00d9\u00da\u00db\u00dc\u00dd\u00de\u00df\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5\u00e6\u00e7\u00e8\u00e9\u00ea\u00eb\u00ec\u00ed\u00ee\u00ef"].filter((c) => !used.has(c));
  const charOf = new Map<string, string>();
  const ch = (spec: string) => { let c = charOf.get(spec); if (!c) { c = pool.shift()!; charOf.set(spec, c); legend[c] = spec; } return c; };
  const wallRow = () => "#".repeat(w);
  const last = map[map.length - 1];
  // the room's own bottom wall is the stone between it and the alcoves, if it runs the whole way along them
  if (![...last].every((c) => c === "#" || c === " ")) map.push(wallRow());
  let lawAt: { x: number; y: number; on: boolean } | undefined;
  rows.forEach((row) => {
    // (an empty place is wall like the rest: only its picture differs)
    const cells = row.map((c) => !c ? "###" : ch(`tablet ${c.noun} socket sealed`) + ch(`crystal ${c.color} E socket sealed`) + ch(`tablet ${c.obj} socket sealed`));
    const band = "#" + cells.join("#") + "#", at = Math.floor((w - band.length) / 2);
    if (def.lawSlot && row === rows[rows.length - 1]) lawAt = { x: at + 1 + (row.length - 1) * 4, y: map.length, on };
    map.push("#".repeat(at) + band + "#".repeat(w - at - band.length));
  });
  map.push(wallRow());
  return { map, legend, sealed, dx, dy, law: lawAt };
}

export function buildState(def0: LevelDef, floorLaw: string[] = []): State {
  const law = floorLaw.map((t) => ({ ...parseCarving(t), law: true }));
  const built = sealMap(def0, law);
  const def: LevelDef = { ...def0, map: built.map, legend: built.legend };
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
  const moved = (c: Carving): Carving => (c.at ? { ...c, at: [c.at[0] - built.dx, c.at[1] - built.dy] } : c);
  const carved = (RULES.sealed ? [...(def.carved ?? []).map(parseCarving), ...law].filter((c) => c.at) : [...(def.carved ?? []).map(parseCarving), ...law]).map(moved);
  const rail = (def.rail ?? "").split(/\s+/).filter(Boolean).map((p) => p.split(",").map(Number)).map(([x, y]) => [x - built.dx, y - built.dy] as [number, number]);
  for (const e of ents) if (e.kind === "barque") e.step = Math.max(0, rail.findIndex(([x, y]) => x === e.x && y === e.y));
  const words = [...ents.map((e) => e.word), ...carved.map((c) => c.noun)];
  const s: State = {
    w, h, tiles, ents, carved, sealed: built.sealed, law: built.law, rail, every: def.every ?? 1, turn: 0, won: false, segs: [], sentences: [],
    dark: new Uint8Array(w * h), shade: new Int16Array(w * h), shadeQ: 0, start: [], paradox: false,
    uses: {
      shadow: words.includes("SHADOW"),
      light: words.includes("LIGHT"),
      walk: [...ents.map((e) => e.word), ...carved.map((c) => c.obj)].includes("WALK"),
      parity: ents.some((e) => e.kind === "barque" || e.kind === "sleeper" || e.color === "yellow" || e.color === "clear") || carved.some((c) => c.color === "yellow"),
    },
  };
  settle(s);
  warmUp(s);   // what touches fire is already melted, boiled or lit
  linger(s);   // what the light says at the start already echoes
  return s;
}
