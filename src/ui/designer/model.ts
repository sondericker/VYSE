// The puzzle designer's own picture of a room: a grid of hexes, each a tile with a stack of pieces on it, plus the
// room's words. It reads any LevelDef and writes one back in the style of src/levels/floorN.ts.
import { renumber } from "../../ids";
import { LevelDef, buildState, parseCarving } from "../../core/level";
import { DIR_NAMES, DIR_OF } from "../../core/hex";
import { barNow, fromShut, fromUp, wordNow } from "../../core/oldrule";
import { State, has, isTall, isFlat } from "../../core/sim";
import { Q, isNoun, isSign } from "../../core/words";

export type Tile = "wall" | "floor" | "grille" | "lintel" | "void";
export interface Piece {
  kind: string;
  dir: number;
  color?: string;
  word?: string;
  socket?: boolean;
  pivot?: boolean;
  asleep?: boolean;
  burning?: boolean;
  /** An Eye of Ra that turns toward whatever is I. */
  watch?: boolean;
  /** A stair with a chain across it: no way out until something says it is OPEN. */
  chained?: boolean;
  /** A mirror on a rail: the way (0..5) it slides; the engine keeps only the axis. */
  rail?: number;
  /** The text it was read from, kept so that an untouched room writes back exactly as it was. */
  raw?: string;
}
export interface Cell {
  tile: Tile;
  items: Piece[];
  /** The map letter it was read from, kept while it still means the same. */
  ch?: string;
}
export type RoomType = NonNullable<LevelDef["type"]>;
export const ROOM_TYPES: RoomType[] = ["lesson", "development", "twist", "remix", "exam"];

export interface Draft {
  id: string;
  name: string;
  /** The floor whose stone and art the room is shown in while designing (0..9): a preview, not a placement. */
  floor: number;
  type?: RoomType;
  hint: string;
  discovery: string;
  first?: boolean;
  required?: boolean;
  exam?: boolean;
  mapRoom?: boolean;
  /** The map room's law has a place of its own under this room (Floor 9). */
  lawSlot?: boolean;
  /** The deeper-world rules it is built on, marked on the map in dev builds: carried along, not edited here. */
  newRules?: string[];
  mural: string[];
  carved: string[];
  rail: [number, number][];
  every?: number;
  /** White sentences from the floor's map room, in force while testing (floor 8). Never exported. */
  law: string[];
  w: number;
  h: number;
  cells: Cell[][];
  /** The legend of the room it was opened from (letter -> text), so that a re-export keeps its letters. */
  legendOrig?: Record<string, string>;
  /** The id of the built room this was opened from. */
  origin?: string;
  /** The designer's own notes: the trick, where it should go. Saved in the puzzle file, never in the game. */
  notes?: string;
  /** The last auto-solve, if it was run on the room as it now stands. */
  solve?: SolveRecord;
  created?: string;
  modified?: string;
}

export interface SolveRecord {
  solvable: boolean | null;   // null: the search gave up at its limit
  moves: number | null;
  moveList: string[];         // E SE SW W NW NE wait
  states: number;
  richness: number | null;    // how often the sentences in force change along the solution
  capped: boolean;
  at: string;                 // when it was run
}

export const PLAIN: Record<string, string> = {
  "@": "vyse", ">": "stair", o: "rock", s: "scarab", D: "door", "~": "water", _: "plate", G: "gate",
  k: "coal", w: "wood", i: "ice", f: "floe", "^": "steam", ":": "sand",
};
const PLAIN_CHAR: Record<string, string> = Object.fromEntries(Object.entries(PLAIN).map(([c, k]) => [k, c]));
const TILE_CHAR: Record<Tile, string> = { wall: "#", floor: ".", grille: "=", lintel: "-", void: " " };
export const FLAG_NAMES = ["socket", "pivot", "asleep", "burning", "watch", "chained"] as const;
export type FlagName = (typeof FLAG_NAMES)[number];
/** Kinds whose extra word is a name (a tablet's word, the name a plate shares with its gate). */
export const NAMED = new Set(["tablet", "well", "portal", "plate", "gate"]);
/** Kinds that are written with their facing even when it is east. */
const FACING = new Set(["crystal", "torch", "statue", "eye", "walker", "splitter", "combiner", "barque", "sand", "scarab", "sleeper", "shaft", "cat", "croc"]);

export const clonePiece = (p: Piece): Piece => ({ ...p });
export const cloneDraft = (d: Draft): Draft => JSON.parse(JSON.stringify(d));

// ---------------------------------------------------------------- reading

/** One piece from its legend text: "crystal red W socket". The same reading as buildState's. */
export function parsePart(part: string): Piece {
  const text = part.trim();
  const [kind, ...args] = text.split(/\s+/);
  const p: Piece = { kind, dir: 0, raw: text };
  for (let a = 0; a < args.length; a++) {
    const v = args[a];
    if ((FLAG_NAMES as readonly string[]).includes(v)) p[v as FlagName] = true;
    else if (v === "rail") p.rail = DIR_OF[args[++a]] ?? 0;
    else if (kind === "mirror" && /^\d$/.test(v)) p.dir = +v;
    else if (NAMED.has(kind)) p.word = v;
    else if (v in DIR_OF) p.dir = DIR_OF[v];
    else p.color = v;
  }
  return p;
}

export function emptyDraft(floor: number, w: number, h: number): Draft {
  const cells: Cell[][] = [];
  for (let y = 0; y < h; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < w; x++) row.push({ tile: x === 0 || y === 0 || x === w - 1 || y === h - 1 ? "wall" : "floor", items: [] });
    cells.push(row);
  }
  return {
    id: "draft", name: "Untitled Room", floor, hint: "", discovery: "", mural: [], carved: ["VYSE IS I"],
    rail: [], law: [], w, h, cells,
  };
}

/** A built room, ready to edit. */
export function fromDef(def: LevelDef, floor: number, law: string[] = []): Draft {
  const h = def.map.length, w = Math.max(...def.map.map((r) => r.length));
  const cells: Cell[][] = [];
  for (let y = 0; y < h; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < w; x++) {
      const ch = def.map[y][x] ?? " ";
      const cell: Cell = { tile: ch === "#" ? "wall" : ch === " " ? "void" : ch === "=" ? "grille" : ch === "-" ? "lintel" : "floor", items: [] };
      if (!"# .=-".includes(ch)) {
        cell.ch = ch;
        const spec = def.legend?.[ch] ?? PLAIN[ch];
        if (!spec) throw new Error(`no legend for "${ch}"`);
        for (const part of spec.split("+")) {
          const kind = part.trim().split(/\s+/)[0];
          if (kind === "grille" || kind === "lintel" || kind === "wall") { cell.tile = kind; continue; }
          cell.items.push(parsePart(part));
        }
      }
      row.push(cell);
    }
    cells.push(row);
  }
  const rail = (def.rail ?? "").split(/\s+/).filter(Boolean).map((p) => p.split(",").map(Number) as [number, number]);
  return {
    id: def.id, name: def.name, floor, type: def.type, hint: def.hint ?? "", discovery: def.discovery ?? "",
    first: def.first, required: def.required, exam: def.exam, mapRoom: def.mapRoom, lawSlot: def.lawSlot, newRules: def.newRules && [...def.newRules],
    mural: [...(def.mural ?? [])], carved: [...(def.carved ?? [])], rail, every: def.every, law: [...law],
    w, h, cells, legendOrig: { ...(def.legend ?? {}) }, origin: def.id,
  };
}

// ---------------------------------------------------------------- writing

const samePiece = (a: Piece, b: Piece) =>
  a.kind === b.kind && (a.dir | 0) === (b.dir | 0) && (a.color ?? "") === (b.color ?? "") && (a.word ?? "") === (b.word ?? "")
  && !!a.socket === !!b.socket && !!a.pivot === !!b.pivot && !!a.asleep === !!b.asleep && !!a.burning === !!b.burning && !!a.watch === !!b.watch && !!a.chained === !!b.chained
  && (a.rail === undefined ? -1 : a.rail % 3) === (b.rail === undefined ? -1 : b.rail % 3);

/** The piece as legend text, in the order the built rooms use: kind, colour, facing, flags, rail. */
export function canonical(p: Piece): string {
  const a = [p.kind];
  if (p.kind === "mirror") a.push(String(p.dir));
  if (NAMED.has(p.kind)) { if (p.word) a.push(p.word); }
  else {
    if (p.color) a.push(p.color);
    if (p.kind !== "mirror" && (p.dir !== 0 || FACING.has(p.kind))) a.push(DIR_NAMES[p.dir]);
  }
  for (const f of FLAG_NAMES) if (p[f]) a.push(f);
  if (p.rail !== undefined) a.push("rail", DIR_NAMES[p.rail]);
  return a.join(" ");
}
/** The original text while it still says the same thing, else the canonical text. */
export function serialize(p: Piece): string {
  return p.raw && samePiece(parsePart(p.raw), p) ? p.raw : canonical(p);
}
const isPlainPiece = (p: Piece) =>
  p.kind in PLAIN_CHAR && !p.dir && !p.color && !p.word && !p.socket && !p.pivot && !p.asleep && !p.burning && !p.watch && !p.chained && p.rail === undefined;

export function cellSpec(c: Cell): string | null {
  if (!c.items.length) return null;
  const pre = c.tile === "grille" ? "grille+" : c.tile === "lintel" ? "lintel+" : c.tile === "wall" ? "wall+" : "";
  return pre + c.items.map(serialize).join("+");
}

const POOL = "ABCDEFHIJKLMNOPQRSTUVWXYZabcdeghjlmnpqrtuvxyz0123456789!$%&*?|/<;'\"`,";
const RESERVED = new Set([..."# .=-", ...Object.keys(PLAIN)]);

/** The room as a LevelDef. */
export function toDef(d: Draft): LevelDef {
  const orig = d.legendOrig ?? {};
  const legend: Record<string, string> = {};
  const charOf = new Map<string, string>();
  const keep = (ch: string, spec: string) => { legend[ch] = spec; if (!charOf.has(spec)) charOf.set(spec, ch); };
  // first pass: what each hex is, keeping the letters it was read from while they still mean the same
  type Plan = { tile: string } | { plain: string; spec: string } | { spec: string; ch?: string };
  const plan: Plan[][] = [];
  for (let y = 0; y < d.h; y++) {
    const row: Plan[] = [];
    for (let x = 0; x < d.w; x++) {
      const c = d.cells[y][x], spec = cellSpec(c);
      if (spec === null) { row.push({ tile: TILE_CHAR[c.tile] }); continue; }
      if (c.ch && orig[c.ch] === spec) keep(c.ch, spec);
      if (c.tile === "floor" && c.items.length === 1 && isPlainPiece(c.items[0]) && !(c.ch && orig[c.ch] === spec)) row.push({ plain: PLAIN_CHAR[c.items[0].kind], spec });
      else row.push({ spec, ch: c.ch && orig[c.ch] === spec ? c.ch : undefined });
    }
    plan.push(row);
  }
  // a plain letter the legend has taken for something else must be spelled out
  const isPlain = (p: Plan): p is { plain: string; spec: string } => "plain" in p;
  const want = (spec: string): string => {
    let ch = charOf.get(spec);
    if (ch) return ch;
    // a letter of the old legend that said this, if it is still free
    ch = Object.keys(orig).find((k) => orig[k] === spec && !(k in legend));
    if (!ch) {
      const oldLetters = new Set(Object.keys(orig));
      const free = (c: string) => !(c in legend) && !RESERVED.has(c) && !oldLetters.has(c);
      // a letter that says what it is, where one is free: the first letter of the first piece
      const first = spec.replace(/^(grille|lintel|wall)\+/, "")[0]?.toUpperCase();
      ch = first && free(first) ? first : [...POOL].find(free) ?? [...POOL].find((c) => !(c in legend) && !RESERVED.has(c));
      if (!ch) throw new Error("too many different hexes for one legend");
    }
    keep(ch, spec);
    return ch;
  };
  const rows: string[] = plan.map((row) => row.map((p) => ("tile" in p ? p.tile : isPlain(p) ? (p.plain in legend ? want(p.spec) : p.plain) : (p as { ch?: string }).ch ?? want(p.spec))).join(""));
  // rows end where their last hex does; one row keeps the full width, which sets the room's
  const map = rows.map((r) => r.replace(/ +$/, ""));
  if (Math.max(...map.map((r) => r.length)) < d.w) map[0] = map[0].padEnd(d.w, " ");
  const def: LevelDef = { id: d.id, name: d.name, map };
  if (d.type) def.type = d.type;
  if (d.first) def.first = true;
  if (d.required) def.required = true;
  if (d.exam) def.exam = true;
  if (d.hint.trim()) def.hint = d.hint.trim();
  if (d.discovery.trim()) def.discovery = d.discovery.trim();
  if (d.carved.length) def.carved = [...d.carved];
  if (d.mural.length) def.mural = [...d.mural];
  if (Object.keys(legend).length) def.legend = Object.fromEntries(Object.entries(legend).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  if (d.rail.length) def.rail = d.rail.map(([x, y]) => `${x},${y}`).join(" ");
  if (d.every !== undefined) def.every = d.every;
  if (d.mapRoom) def.mapRoom = true;
  if (d.lawSlot) def.lawSlot = true;
  if (d.newRules?.length) def.newRules = [...d.newRules];
  return def;
}

const q = (s: string) => JSON.stringify(s);
const key = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : q(k));

/** The room as TypeScript, in the style of src/levels/floorN.ts (one element of a FLOORn array). */
export function toTS(def: LevelDef, indent = "  "): string {
  const i1 = indent, i2 = indent + "  ", i3 = indent + "    ";
  const head = [`id: ${q(def.id)}`, `name: ${q(def.name)}`];
  if (def.type) head.push(`type: ${q(def.type)}`);
  if (def.first) head.push("first: true");
  if (def.required) head.push("required: true");
  if (def.exam) head.push("exam: true");
  const out = [`${i1}{`, `${i2}${head.join(", ")},`];
  if (def.hint) out.push(`${i2}hint: ${q(def.hint)},`);
  if (def.discovery) out.push(`${i2}discovery: ${q(def.discovery)},`);
  if (def.carved?.length) out.push(`${i2}carved: [${def.carved.map(q).join(", ")}],`);
  if (def.mural?.length) out.push(`${i2}mural: [${def.mural.map(q).join(", ")}],`);
  out.push(`${i2}map: [`, ...def.map.map((r) => `${i3}${q(r)},`), `${i2}],`);
  if (def.legend && Object.keys(def.legend).length) out.push(`${i2}legend: {`, ...Object.entries(def.legend).map(([k, v]) => `${i3}${key(k)}: ${q(v)},`), `${i2}},`);
  const tail: string[] = [];
  if (def.rail) tail.push(`rail: ${q(def.rail)}`);
  if (def.every !== undefined) tail.push(`every: ${def.every}`);
  if (tail.length) out.push(`${i2}${tail.join(", ")},`);
  if (def.mapRoom) out.push(`${i2}mapRoom: true,`);
  if (def.lawSlot) out.push(`${i2}lawSlot: true,`);
  if (def.newRules?.length) out.push(`${i2}newRules: [${def.newRules.map(q).join(", ")}],`);
  out.push(`${i1}},`);
  return out.join("\n");
}

// ---------------------------------------------------------------- reading pasted text

/**
 * A room pasted as text: a LevelDef object literal as written in src/levels (unquoted keys, trailing commas,
 * comments), JSON, or a whole `export const FLOORn: LevelDef[] = [...]`. Read by a small parser, never run.
 */
export function parseRooms(text: string): LevelDef[] {
  const src = text;
  let i = 0;
  const fail = (msg: string): never => {
    const line = src.slice(0, i).split("\n").length;
    throw new Error(`${msg} (line ${line})`);
  };
  const space = () => {
    for (;;) {
      while (i < src.length && /\s/.test(src[i])) i++;
      if (src.startsWith("//", i)) { while (i < src.length && src[i] !== "\n") i++; continue; }
      if (src.startsWith("/*", i)) { const e = src.indexOf("*/", i + 2); i = e < 0 ? src.length : e + 2; continue; }
      break;
    }
  };
  const str = (): string => {
    const quote = src[i++];
    let out = "";
    while (i < src.length && src[i] !== quote) {
      if (src[i] === "\\") {
        const n = src[i + 1];
        const esc: Record<string, string> = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', "`": "`", "0": "\0" };
        if (n === "u") { out += String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16)); i += 6; continue; }
        out += esc[n] ?? n; i += 2; continue;
      }
      if (quote === "`" && src.startsWith("${", i)) fail("a ${...} in a backquoted string cannot be read");
      out += src[i++];
    }
    if (src[i] !== quote) fail("a string is not closed");
    i++;
    return out;
  };
  const value = (): any => {
    space();
    const ch = src[i];
    if (ch === "{") {
      i++;
      const o: Record<string, any> = {};
      for (;;) {
        space();
        if (src[i] === "}") { i++; return o; }
        let k: string;
        if (src[i] === '"' || src[i] === "'" || src[i] === "`") k = str();
        else { const m = /^[A-Za-z_$0-9][\w$]*/.exec(src.slice(i)); if (!m) fail("expected a key"); k = m![0]; i += k.length; }
        space();
        if (src[i] !== ":") fail(`expected ":" after ${k}`);
        i++;
        o[k] = value();
        space();
        if (src[i] === ",") i++;
        else if (src[i] !== "}") fail("expected , or }");
      }
    }
    if (ch === "[") {
      i++;
      const a: any[] = [];
      for (;;) {
        space();
        if (src[i] === "]") { i++; return a; }
        a.push(value());
        space();
        if (src[i] === ",") i++;
        else if (src[i] !== "]") fail("expected , or ]");
      }
    }
    if (ch === '"' || ch === "'" || ch === "`") return str();
    const m = /^(-?\d+(\.\d+)?|true|false|null|undefined)/.exec(src.slice(i));
    if (m) { i += m[0].length; return m[0] === "true" ? true : m[0] === "false" ? false : m[0] === "null" || m[0] === "undefined" ? undefined : +m[0]; }
    return fail("cannot read this: " + src.slice(i, i + 20).split("\n")[0]);
  };
  // skip "export const FLOOR4: LevelDef[] =" and the like
  space();
  const eq = /^[^{[]*?=\s*/.exec(src.slice(i));
  if (eq && /^(export\s+)?(const|let|var)\b/.test(src.slice(i))) i += eq[0].length;
  else { const at = src.slice(i).search(/[{[]/); if (at < 0) fail("no room found"); i += at; }
  const v = value();
  const list = (Array.isArray(v) ? v : [v]).filter((r) => r && typeof r === "object");
  for (const r of list) {
    if (!Array.isArray(r.map) || !r.map.every((s: unknown) => typeof s === "string")) throw new Error("a room needs a map: a list of strings");
    r.id = String(r.id ?? "draft"); r.name = String(r.name ?? "Untitled Room");
  }
  if (!list.length) throw new Error("no room found");
  return list as LevelDef[];
}

// ---------------------------------------------------------------- shape

/** Grow or shrink the room by whole rows and columns on each side; negative numbers cut. Rows added or cut at the top
 *  come in pairs, or every row would slide half a hex and the room would change shape. */
export function resize(d: Draft, left: number, top: number, right: number, bottom: number, fill: Tile = "wall"): Draft {
  if (top % 2) throw new Error("rows at the top come in pairs");
  const w = d.w + left + right, h = d.h + top + bottom;
  if (w < 3 || h < 3 || w > 40 || h > 30) return d;
  const n = cloneDraft(d);
  const cells: Cell[][] = [];
  for (let y = 0; y < h; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < w; x++) {
      const ox = x - left, oy = y - top;
      row.push(ox >= 0 && oy >= 0 && ox < d.w && oy < d.h ? n.cells[oy][ox] : { tile: fill, items: [] });
    }
    cells.push(row);
  }
  n.cells = cells; n.w = w; n.h = h;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  n.rail = n.rail.map(([x, y]) => [x + left, y + top] as [number, number]).filter(([x, y]) => inside(x, y));
  n.carved = n.carved.flatMap((c) => {
    const [body, at] = c.split(" @");
    if (!at) return [c];
    const [x, y] = at.split(",").map(Number);
    return inside(x + left, y + top) ? [`${body} @${x + left},${y + top}`] : [];
  });
  return n;
}

// ---------------------------------------------------------------- checking

export interface Problem { level: "error" | "warn"; text: string; at?: [number, number] }

/** Try a carving: null when it reads, else why not. */
export function carvingError(text: string, d?: Draft): string | null {
  try {
    const c = parseCarving(text);
    if (c.at && d && (c.at[0] < 0 || c.at[1] < 0 || c.at[0] >= d.w || c.at[1] >= d.h)) return "its place is outside the room";
    return null;
  } catch (e) { return (e as Error).message.replace(/^unknown word in carving: .*/, "a word in it is unknown").replace(/^cannot read carving: .*/, "it needs a noun, a verb and a sign or noun"); }
}

/** What is wrong with the room, or worth a second look. */
/** `off`: built hex (x, y) is draft hex (x + dx, y + dy): the built room is trimmed of spare stone. */
export function problems(d: Draft, s: State | null, buildError: string | null, off = { dx: 0, dy: 0 }): Problem[] {
  const out: Problem[] = [];
  const all: { p: Piece; x: number; y: number }[] = [];
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) for (const p of d.cells[y][x].items) all.push({ p, x, y });
  const count = (k: string) => all.filter((a) => a.p.kind === k).length;
  if (!count("vyse")) out.push({ level: "error", text: "There is no VYSE in the room." });
  if (!count("stair") && !count("apex")) out.push({ level: "error", text: "There is no stair: nothing can win." });
  // a way out that nothing in the room could ever open
  const says = all.some((a) => a.p.word === "OPEN") || [...d.carved, ...d.law].some((t) => / OPEN(?=$| @)/.test(t)), exits = all.filter((a) => a.p.kind === "stair" || a.p.kind === "apex");
  if (!says && exits.length && exits.every((a) => a.p.kind === "apex" || a.p.chained)) out.push({ level: "warn", text: exits.some((a) => a.p.kind === "stair") ? "The stair is chained and nothing in the room says OPEN." : "Nothing in the room says OPEN: the Apex is no way out." });
  if (count("vyse") > 1) out.push({ level: "warn", text: `There are ${count("vyse")} VYSEs.` });
  for (const c of d.carved) { const e = carvingError(c, d); if (e) out.push({ level: "error", text: `Carving "${c}": ${e}.` }); }
  for (const c of d.law) { const e = carvingError(c); if (e) out.push({ level: "error", text: `Floor law "${c}": ${e}.` }); }
  for (const m of d.mural) if (!isSign(m)) out.push({ level: "error", text: `Mural "${m}" is not a sign.` });
  for (const { p, x, y } of all) {
    if (p.kind === "tablet" && (!p.word || (!isNoun(p.word) && !isSign(p.word)))) out.push({ level: "error", text: `A tablet says "${p.word ?? ""}", which is not a word.`, at: [x, y] });
    if (NAMED.has(p.kind) && p.word && !/^[A-Za-z0-9]+$/.test(p.word)) out.push({ level: "error", text: `The name "${p.word}" must be letters and digits only.`, at: [x, y] });
  }
  // partners
  const named = (k: string, w?: string) => all.filter((a) => a.p.kind === k && (a.p.word ?? "") === (w ?? ""));
  for (const { p, x, y } of all) {
    if (p.kind === "plate" && !named("gate", p.word).length) out.push({ level: "warn", text: `Plate ${p.word ?? "(no name)"} opens no gate: give a gate the same name.`, at: [x, y] });
    if (p.kind === "gate" && !named("plate", p.word).length) out.push({ level: "warn", text: `Gate ${p.word ?? "(no name)"} has no plate of the same name.`, at: [x, y] });
    if ((p.kind === "portal" || p.kind === "well") && named(p.kind, p.word).length !== 2) out.push({ level: "warn", text: `A ${p.kind} needs exactly one twin of the same name (${p.word ?? "no name"}).`, at: [x, y] });
    if (p.kind === "barque") {
      if (!d.rail.length) out.push({ level: "error", text: "The sun boat has no rail: draw one with the Sun-boat rail tool.", at: [x, y] });
      else if (!d.rail.some(([rx, ry]) => rx === x && ry === y)) out.push({ level: "warn", text: "The sun boat is not on its rail: it starts at the rail's first hex.", at: [x, y] });
    }
  }
  if (d.rail.length && !count("barque")) out.push({ level: "warn", text: "There is a rail but no sun boat." });
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const c = d.cells[y][x];
    if (c.tile === "void" && c.items.length) out.push({ level: "error", text: "Something stands outside the room.", at: [x, y] });
  }
  if (buildError) out.push({ level: "error", text: buildError });
  if (s) {
    // two bodies in one hex
    const seen = new Map<string, number>();
    for (const e of s.ents) if (!isFlat(e) && e.kind !== "mirror" && isTall(e)) { const k = e.x + "," + e.y; seen.set(k, (seen.get(k) ?? 0) + 1); }
    for (const [k, n] of seen) if (n > 1) { const [x, y] = k.split(",").map(Number); out.push({ level: "warn", text: "Two tall things share one hex.", at: [x + off.dx, y + off.dy] }); }
    if (!s.ents.some((e) => !e.dead && has(e, Q.I)) && !(s.shadeQ & Q.I)) out.push({ level: "warn", text: "Nothing is I when the room starts: carve VYSE IS I, or name him in light." });
    if (s.won) out.push({ level: "warn", text: "The room is already won as it stands." });
  }
  return out;
}

/** Build the room for play, or say why it will not build. */
export function tryBuild(d: Draft): { s: State | null; def: LevelDef; error: string | null } {
  let def: LevelDef;
  try { def = toDef(d); } catch (e) { return { s: null, def: { id: d.id, name: d.name, map: ["#"] }, error: (e as Error).message }; }
  // a carving or law that cannot be read is left out of the picture (and listed as a problem)
  const ok = { ...def, carved: def.carved?.filter((c) => !carvingError(c, d)) };
  try { return { s: buildState(ok, d.law.filter((c) => !carvingError(c))), def, error: null }; }
  catch (e) { return { s: null, def, error: (e as Error).message }; }
}

// ---------------------------------------------------------------- the puzzle file

export const FILE_FORMAT = "vyse-room";
export const FILE_VERSION = 5;   // the room-code numbering (src/ids.ts) the file is in: an older file's codes are moved over. Before 4, stairs went by UP; before 5, CLOSED was SHUT (src/core/oldrule.ts)

/** A room as a self-contained puzzle file (.vyse; .vyse.json before): see docs/puzzle-file-format.md. */
export interface PuzzleFile {
  format: typeof FILE_FORMAT;
  version: number;
  room: LevelDef;
  /** The floor whose art the room was shown in while designing (0..9). Only a preview: placement is decided later. */
  artPreview: number;
  floorLaw: string[];
  source: string | null;
  notes: string;
  solve: SolveRecord | null;
  created: string;
  modified: string;
}

export function toFile(d: Draft): PuzzleFile {
  const now = new Date().toISOString();
  return {
    format: FILE_FORMAT, version: FILE_VERSION, room: toDef(d), artPreview: d.floor, floorLaw: [...d.law],
    source: d.origin ?? null, notes: d.notes ?? "", solve: d.solve ?? null, created: d.created ?? now, modified: d.modified ?? now,
  };
}
export const fileText = (f: PuzzleFile) => JSON.stringify(f, null, 2) + "\n";

/** Is this text a puzzle file? */
export const isPuzzleFile = (v: any): v is PuzzleFile => !!v && typeof v === "object" && v.format === FILE_FORMAT && v.room && Array.isArray(v.room.map);

/** The file's room in the codes and the words of now. */
export function roomOf(f: PuzzleFile): LevelDef {
  const from = f.version ?? 1;
  if (from >= FILE_VERSION) return f.room;
  return fromShut(from < 4 ? fromUp({ ...f.room, id: renumber(f.room.id ?? "", from) }, f.floorLaw) : f.room);
}

/** A draft kept from before stairs were open by nature: put into the words of now, in place. */
export function draftFromUp(d: Draft) {
  const open = [...d.carved, ...d.law].includes("STAIR IS UP"), words = (l: string[]) => l.filter((t) => t !== "STAIR IS UP").map(wordNow);
  d.carved = words(d.carved); d.law = words(d.law); d.mural = d.mural.map((m) => (m === "UP" ? "OPEN" : m));
  for (const row of d.cells) for (const c of row) for (const p of c.items) {
    if (p.kind === "tablet" && p.word === "UP") { p.word = "OPEN"; p.raw = c.ch = undefined; }
    if (p.kind === "stair" && !open) { p.chained = true; p.raw = c.ch = undefined; }
  }
}

/** A draft kept from when the sign CLOSED was SHUT: the same. */
export function draftFromShut(d: Draft) {
  d.carved = d.carved.map(barNow); d.law = d.law.map(barNow); d.mural = d.mural.map((m) => (m === "SHUT" ? "CLOSED" : m));
  for (const row of d.cells) for (const c of row) for (const p of c.items) if (p.kind === "tablet" && p.word === "SHUT") { p.word = "CLOSED"; p.raw = c.ch = undefined; }
}

export function fromFile(f: PuzzleFile): Draft {
  if (!isPuzzleFile(f)) throw new Error("not a VYSE room file");
  if (f.version > FILE_VERSION) throw new Error(`made by a newer designer (version ${f.version})`);
  const from = f.version ?? 1, old = from < FILE_VERSION;
  const law = f.floorLaw ?? [], d = fromDef(roomOf(f), Math.max(0, Math.min(9, Math.round(+f.artPreview) || 0)), old ? law.filter((t) => t !== "STAIR IS UP").map(wordNow).map(barNow) : law);
  d.origin = (from < 4 && f.source ? renumber(f.source, from) : f.source) ?? undefined;
  d.notes = f.notes ?? "";
  d.solve = f.solve ?? undefined;
  d.created = f.created; d.modified = f.modified;
  return d;
}

/** A file name from the room's name: letters, digits and dashes. */
export const fileStem = (d: Draft) => (d.name || "room").normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase().slice(0, 60) || "room";
