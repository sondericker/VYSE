/**
 * The rules of VYSE (design document, sections 3 to 7), with no drawing in them.
 *
 * A crystal's light runs from its flat base to its tip. The base reads the object, the tip strikes the
 * subject, and the colour is the verb. The sentence holds everywhere while its light is whole.
 *
 * Turn: Act, Light, World, Light, Heat, Effects, Judgment.
 */
import { Dir, hexDist, hexX, hexY, stepX, stepY, turn } from "./hex";
import { RULES, fired } from "./rules";
import { BITS_COLOR, COLOR_BITS, Color, Kind, NOUN_KIND, Q, Sign, TAKES_SIGN, VERB, isNoun, isSign } from "./words";

export const WALL = 0, FLOOR = 1, GRILLE = 2, LINTEL = 3, VOID = 4;

export interface Ent {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  dir: Dir;               // facing; the way a crystal's flat base looks (its tip strikes the other way; a night crystal's beam); a torch's beam; a mirror's line in 30° steps
  word?: string;          // tablet: its word. portal, well, plate, gate: the name shared with its partner
  color?: Color;          // crystal: its verb. torch: the colour of its light. filter: its glass
  socket?: boolean;       // held in place
  sealed?: boolean;       // one of the room's own rules, built in an alcove under it: drawn muted and still
  rail?: number;          // a mirror on a rail slides along this axis (0..2) only
  pivot?: boolean;        // a mirror that turns 30° when pushed
  asleep?: boolean;       // a crystal that needs plain light to speak
  awake?: Color;          // the colour a sleeping or clear crystal speaks now, if any
  burning?: boolean;      // brazier
  step?: number;          // barque: where it is along the rail
  back?: boolean;         // barque: going back along an open rail
  closed?: boolean;       // gate, door: across the way now
  told?: boolean;         // a sentence says it is STOP: it cannot move (written by applyLaw)
  chained?: boolean;      // stair: not open by nature, a chain hangs across it until something says it IS OPEN
  echo?: number[];        // ECHO: turns left for each quality
  watch?: boolean;        // eye: drawn with a pupil, it turns toward whatever is I
  out?: boolean;          // coal: put out by water, a cinder you can push by hand
  bask?: number;          // crocodile: turns left basking after it has eaten
  dead?: boolean;
  props: number;          // qualities now
  neg: number;            // qualities taken away by green light
  given: number;          // the part of props that comes from sentences, lit or carved
}

/** One hex of one beam. din / dout -1: starts / ends in this hex. */
export interface Seg {
  x: number; y: number; din: number; dout: number;
  color: Color;
  half: "tip" | "base" | "plain" | "night" | "fire";
  src: number;            // id of the crystal or lamp
  formed: boolean;        // part of a sentence in force
  n: number;              // steps from the source
}
export interface Carving { noun: string; color: Color; obj: string; at?: [number, number]; law?: boolean }
export interface Ref { noun?: string; id?: number }
export interface Sentence { src: number; color: Color; subj: Ref[]; obj: (Ref & { sign?: Sign })[]; formed: boolean; cutBy?: number }

export interface State {
  w: number;
  h: number;
  tiles: Uint8Array;
  ents: Ent[];
  carved: Carving[];
  /** The room's rules as built in sealed alcoves under it (RULES.sealed): what they say, for the words on screen. */
  sealed?: Carving[];
  /** Where the floor's law stands among them, and whether one is in force (rooms with a lawSlot). Only drawn: no rule reads it. */
  law?: { x: number; y: number; on: boolean };
  rail: [number, number][];
  every: number;          // the barque moves once in this many turns
  turn: number;
  won: boolean;
  segs: Seg[];
  sentences: Sentence[];
  dark: Uint8Array;       // hexes crossed by a beam of darkness
  shade: Int16Array;      // hexes in shadow: the id of the thing that casts it, or 0
  shadeQ: number;         // what SHADOW is
  lit?: Uint8Array;       // hexes a beam crosses, when the room has the word LIGHT
  litBefore?: Uint8Array; // the same, as the light stood when the turn began: a light bridge holds only where it already stood
  litQ?: number;          // what LIGHT is
  lamp?: Uint8Array;      // hexes in plain lamp light
  sun?: Uint8Array;       // hexes in daylight: 1 + the way to the sun
  glowAt?: Uint8Array | null; // hexes beside something glowing, from the last reading
  start: number[];        // how things stood at the start of this turn, for paradoxes
  paradox: boolean;
  uses: { shadow: boolean; parity: boolean; walk?: boolean; light?: boolean };
  broken?: number[];      // grilles smashed by something that grew tall in them (the tiles are copied, never changed in place)
}

export type Input = Dir | "wait";
export type Cause = "devour" | "deadly" | "burn" | "quench" | "freeze" | "peel";
export type Event =
  | { t: "move"; id: number; fx: number; fy: number; tx: number; ty: number; pushed: boolean; warp?: boolean }
  | { t: "bump"; id: number; dir: Dir }
  | { t: "turn"; id: number }
  | { t: "die"; id: number; x: number; y: number; cause: Cause }
  | { t: "smash"; x: number; y: number }
  | { t: "change"; id: number; x: number; y: number; from: Kind; to: Kind }
  | { t: "win"; x: number; y: number };

const idx = (s: State, x: number, y: number) => y * s.w + x;
export const tileAt = (s: State, x: number, y: number) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? VOID : s.tiles[y * s.w + x]);

export function entsAt(s: State, x: number, y: number): Ent[] {
  const out: Ent[] = [];
  for (const e of s.ents) if (!e.dead && e.x === x && e.y === y) out.push(e);
  return out;
}
export const has = (e: Ent, q: number) => (e.props & q) !== 0;

// ---------------------------------------------------------------- what things are by nature

const TALL_KINDS = new Set<Kind>(["vyse", "rock", "statue", "wood", "steam", "brazier", "torch", "barque", "ice", "crystal", "tablet", "sleeper", "stone", "eye", "walker", "shaft"]);
const FLAT_KINDS = new Set<Kind>(["water", "stair", "floe", "plate", "gate", "door", "well", "portal", "apex", "steam", "sand", "glass"]);
/** Part of the floor rather than something standing on it. */
export const isFlat = (e: Ent) => FLAT_KINDS.has(e.kind) || (e.kind === "coal" && !!e.out);

export function natureOf(e: Ent): number {
  switch (e.kind) {
    case "rock": case "statue": case "mirror": case "torch": case "barque": case "sleeper": case "eye": case "prism":
    case "combiner": case "splitter": case "filter": case "walker": case "shaft":
      return e.kind === "walker" ? Q.STOP | Q.WALK | Q.DEADLY : Q.STOP;
    case "crystal": case "tablet": case "ice": return Q.STOP | Q.PUSH;
    case "wood": return Q.STOP | Q.PUSH | (RULES.float ? Q.FLOAT : 0);
    case "coal": return e.out ? Q.PUSH : Q.STOP | Q.PUSH | Q.HOT;   // a cinder lies low, like sand
    case "croc": return Q.DEVOURS;
    case "brazier": return Q.STOP | (e.burning ? Q.HOT | Q.GLOW : 0);
    case "sand": return Q.PUSH;
    case "stair": return e.chained ? 0 : Q.OPEN;   // the way out, unless it is chained
    default: return 0;
  }
}

/** Is the body itself tall? (A clear rock lets light through and still can't pass a grille.) */
export function bodyTall(e: Ent): boolean {
  if (e.neg & Q.TALL) return false;
  return TALL_KINDS.has(e.kind) || has(e, Q.TALL) || !!e.closed;
}
/** Does it stop light? */
export function isTall(e: Ent): boolean {
  return e.kind === "tablet" || e.kind === "stair" || (bodyTall(e) && !has(e, Q.CLEAR));   // stairs rise: they always stop light, though feet walk onto them
}
/** Is this the way out now? A stair is, while it is OPEN: by nature, or while something says so if it is chained; and nothing is while something says it is CLOSED. So is
 *  the capstone, which only words can open. OPEN does nothing to anything else. */
export const isWayOut = (e: Ent): boolean => (e.kind === "stair" || e.kind === "apex") && has(e, Q.OPEN) && !has(e, Q.CLOSED);
/** Told to STOP: it stands where it is, whoever pushes it and whoever's name it bears, until the sentence ends. */
export const isStopped = (e: Ent): boolean => !!e.told;
/** Built in or held fast: being I does not make it walk (nor, on screen, open its eyes). */
export const isRooted = (e: Ent) => !!e.socket || e.kind === "gate" || e.kind === "door" || e.kind === "eye" || e.kind === "apex";
/** Whom a click sends, the W and S keys lean by and the view follows: VYSE while he is I, else the first thing that is I and can walk. Everything else that is I
 *  takes the same steps along with him, as it does with the keys. */
export function leader(s: State): Ent | undefined {
  const all = s.ents.filter((e) => !e.dead && has(e, Q.I));
  return all.find((e) => e.kind === "vyse") ?? all.find((e) => !isRooted(e)) ?? all[0];
}
export function isSolid(e: Ent): boolean {
  return (has(e, Q.STOP) && e.kind !== "stair") || !!e.closed;   // feet always find the steps of a stair
}
/** Loose glass can be pushed by hand, like the crystals. A mirror needs a rail or a pivot. */
const isOptic = (e: Ent) => e.kind === "prism" || e.kind === "combiner" || e.kind === "splitter" || e.kind === "filter" || (e.kind === "mirror" && (e.rail !== undefined || !!e.pivot));
export function isPush(e: Ent): boolean {
  if (e.socket || (!has(e, Q.PUSH) && !isOptic(e))) return false;
  return true;
}

// ---------------------------------------------------------------- light

interface Tip { ent?: Ent; x: number; y: number; color: Color }

/** Everything light can meet, hex by hex, worked out once for each reading of the light. */
interface Field { tall: (Ent | undefined)[]; glass: (Ent | undefined)[]; low: (Ent | undefined)[] }

/** A cloud hides what stands in it; what stands in a doorway hides the door, and what stands on the stairs hides the stairs. */
const rank = (e: Ent) => (e.kind === "steam" ? 3 : e.kind === "door" || e.kind === "gate" || e.kind === "stair" ? 1 : 2);

function field(s: State): Field {
  const n = s.w * s.h;
  const f: Field = { tall: new Array(n), glass: new Array(n), low: new Array(n) };
  for (const e of s.ents) {
    if (e.dead) continue;
    const i = e.y * s.w + e.x;
    switch (e.kind) {
      case "mirror": case "prism": case "combiner": case "splitter": case "filter": f.glass[i] = e; break;
      case "well": case "portal": case "apex": f.low[i] = e; break;
    }
    if (isTall(e)) {
      const o = f.tall[i];
      if (!o || rank(e) > rank(o)) f.tall[i] = e;
    }
  }
  return f;
}

/** The other well or portal with the same name. */
export function twin(s: State, p: Ent): Ent | undefined {
  return s.ents.find((o) => !o.dead && o.kind === p.kind && o !== p && o.word === p.word);
}

/** Follow one beam through mirrors, prisms, wells and portals, and say what its branches meet. */
function trace(s: State, f: Field, src: Ent, dir: number, color: Color, half: Seg["half"], segs: Seg[], tips: Tip[]): void {
  const seen = new Set<number>();
  const rays = [{ x: src.x, y: src.y, d: dir, c: color, n: 0 }];
  segs.push({ x: src.x, y: src.y, din: -1, dout: dir, color, half, src: src.id, formed: false, n: 0 });
  const plain = half === "plain", word = half === "tip" || half === "base";
  while (rays.length) {
    let { x, y, d, c, n } = rays.pop()!;
    for (;;) {
      const nx = stepX(x, y, d), ny = stepY(y, d);
      const t = tileAt(s, nx, ny);
      if (t === WALL || t === VOID) { tips.push({ x, y, color: c }); break; }
      x = nx; y = ny; n++;
      const i = y * s.w + x, key = i * 6 + d;
      const seg = (din: number, dout: number) => { segs.push({ x, y, din, dout, color: c, half, src: src.id, formed: false, n }); };
      if (seen.has(key)) break;
      seen.add(key);
      const top = f.tall[i];
      if (word && s.dark[i]) { seg(d, -1); tips.push({ x, y, color: c }); break; }
      const g = f.glass[i];
      if (g && !top) {
        if (g.kind === "mirror") {
          // the line lies at 30° x dir, so a beam at 60° x d leaves at 60° x (dir - d)
          const out = turn(g.dir, -d);
          if (out === d) seg(d, d); else { seg(d, -1); seg(-1, out); }
          d = out;
          continue;
        }
        if (g.kind === "prism") {
          seg(d, -1);
          for (const b of [1, -1]) { const o = turn(d, b); seg(-1, o); rays.push({ x, y, d: o, c, n }); }
          break;
        }
        if ((plain || (word && RULES.filter)) && g.kind === "filter") {
          // coloured glass lets through only the colours it is made of; in a sentence beam, that changes the verb
          const left = (COLOR_BITS[c] ?? 7) & (COLOR_BITS[g.color!] ?? 7);
          if (word && BITS_COLOR[left] !== c) fired("filter");
          seg(d, -1);
          if (!left) { tips.push({ x, y, color: c }); break; }
          c = BITS_COLOR[left]!;
          seg(-1, d);
          continue;
        }
        if (plain && g.kind !== "filter") { seg(d, -1); tips.push({ ent: g, x, y, color: c }); break; }
        seg(d, d);
        continue;
      }
      if (top) { seg(d, -1); tips.push({ ent: top, x, y, color: c }); break; }
      const l = f.low[i];
      if (l && l.kind === "apex") {
        if (half === "tip") { seg(d, -1); tips.push({ ent: l, x, y, color: c }); break; }
      } else if (l) {
        const q = twin(s, l);
        if (q) {
          seg(d, -1);
          x = q.x; y = q.y;
          const j = y * s.w + x;
          if (f.tall[j]) { seg(-1, -1); tips.push({ ent: f.tall[j], x, y, color: c }); break; }
          seg(-1, d);
          continue;
        }
      }
      seg(d, d);
    }
  }
}

/** The six hexes round a hex, and the hex itself. */
function around(s: State, x: number, y: number): number[] {
  const out = [idx(s, x, y)];
  for (let d = 0; d < 6; d++) {
    const nx = stepX(x, y, d), ny = stepY(y, d);
    if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h) out.push(idx(s, nx, ny));
  }
  return out;
}

const DAY = 7;

/** Cast all the light in the room as things now stand, and read the sentences in it. */
function castLight(s: State): void {
  const f = field(s);
  const segs: Seg[] = [];
  s.segs = segs;
  s.sentences = [];
  const crystals: Ent[] = [], lamps: Ent[] = [], mixers: Ent[] = [], night: Ent[] = [], eyes: Ent[] = [];
  let glow: Uint8Array | null = null;
  for (const e of s.ents) {
    if (e.dead) continue;
    if (e.kind === "crystal") (e.color === "night" ? night : crystals).push(e);
    else if (e.kind === "torch" || e.kind === "shaft" || (e.kind === "barque" && e.color)) lamps.push(e);
    else if (e.kind === "combiner" || e.kind === "splitter") mixers.push(e);
    else if (e.kind === "eye") eyes.push(e);
    if (has(e, Q.GLOW) || (e.kind === "barque" && !e.color)) {
      glow ??= new Uint8Array(s.w * s.h);
      for (const i of around(s, e.x, e.y)) glow[i] = DAY;
    }
  }
  if (s.shadeQ & Q.GLOW) {
    glow ??= new Uint8Array(s.w * s.h);
    for (let i = 0; i < s.shade.length; i++) if (s.shade[i]) glow[i] = DAY;
  }
  // LIGHT IS GLOW: every lit hex, as the light last stood, glows
  if (RULES.light && s.lit && (s.litQ ?? 0) & Q.GLOW) {
    glow ??= new Uint8Array(s.w * s.h);
    for (let i = 0; i < s.lit.length; i++) if (s.lit[i]) { glow[i] = DAY; fired("light"); }
  }
  s.glowAt = glow;
  // darkness first: it cuts every sentence it crosses
  if (night.length) {
    s.dark = new Uint8Array(s.w * s.h);
    const dark = new Uint8Array(s.w * s.h);
    for (const e of night) {
      const from = segs.length;
      trace(s, f, e, e.dir, "night", "night", segs, []);
      for (let k = from; k < segs.length; k++) if (segs[k].n > 0) dark[idx(s, segs[k].x, segs[k].y)] = 1;
    }
    s.dark = dark;
  }
  // plain light carries nothing: it only wakes crystals
  const wake = new Map<Ent, number>();
  let caught: Uint8Array | null = null;
  if (lamps.length) {
    const into = new Map<Ent, number>();
    const shine = (from: Ent, dir: number, c: Color) => {
      const tips: Tip[] = [];
      trace(s, f, from, dir, c, "plain", segs, tips);
      for (const t of tips) {
        if (!t.ent) continue;
        const bits = COLOR_BITS[t.color] ?? DAY;
        // lamp light caught in ice or a cloud: the block or cloud glows in the lamp's colour
        if (RULES.caught && (t.ent.kind === "ice" || t.ent.kind === "steam")) {
          caught ??= new Uint8Array(s.w * s.h);
          for (const i of around(s, t.ent.x, t.ent.y)) caught[i] |= bits;
        }
        const m = t.ent.kind === "crystal" ? wake : t.ent.kind === "combiner" || t.ent.kind === "splitter" ? into : null;
        if (m) m.set(t.ent, (m.get(t.ent) ?? 0) | bits);
      }
    };
    for (const e of lamps) shine(e, e.dir, e.color ?? "white");
    // mixing glass passes on what it was given; a few rounds let one piece feed another
    const done = new Map<Ent, number>();
    for (let k = 0, fed = true; fed && k < 5; k++) {
      fed = false;
      for (const m of mixers) {
        const got = into.get(m) ?? 0;
        if (!got || done.get(m) === got) continue;
        done.set(m, got);
        fed = true;
        for (let j = segs.length - 1; j >= 0; j--) if (segs[j].src === m.id) segs.splice(j, 1);
        if (m.kind === "combiner") shine(m, m.dir, BITS_COLOR[got]!);
        else for (const [bit, by] of [[1, -1], [2, 0], [4, 1]]) if (got & bit) shine(m, turn(m.dir, by), BITS_COLOR[bit]!);
      }
    }
  }
  // what lamps light: sleepers wake in it; daylight (a shaft, the sun boat) leads the scarabs
  if (RULES.sleeperLight || RULES.sun) {
    s.lamp = new Uint8Array(s.w * s.h);
    s.sun = new Uint8Array(s.w * s.h);
    const sunny = new Set(lamps.filter((e) => e.kind === "shaft" || e.kind === "barque").map((e) => e.id));
    for (const g of segs) {
      if (g.half !== "plain") continue;
      const i = idx(s, g.x, g.y);
      s.lamp[i] = 1;
      if (g.n > 0 && g.din >= 0 && sunny.has(g.src)) s.sun[i] = turn(g.din, 3) + 1;
    }
  }
  for (const e of eyes) trace(s, f, e, e.dir, "fire", "fire", segs, []);
  // and the crystals speak
  const colourOf = (e: Ent, extra: number) => {
    const bits = (wake.get(e) ?? 0) | (glow ? glow[idx(s, e.x, e.y)] : 0) | extra;
    return !bits ? undefined : e.color === "clear" ? BITS_COLOR[bits] : e.color;
  };
  for (const e of crystals) {
    let c = e.color;
    if (e.asleep || c === "clear") {
      const more = caught ? caught[idx(s, e.x, e.y)] : 0;
      c = colourOf(e, more);
      if (more && c !== colourOf(e, 0)) fired("caught");
      e.awake = c;
      if (!c) continue;
    }
    speak(s, f, e, c!, segs);
  }
  // a voice wakes its own kind: a beam that strikes a sleeping crystal of its colour wakes it, and that can chain
  if (RULES.resonance) for (let more = true, k = 0; more && k < 12; k++) {
    more = false;
    for (const e of crystals) {
      if (!e.asleep || e.awake || e.color === "clear") continue;
      if (!segs.some((g) => g.half === "tip" && g.dout === -1 && g.src !== e.id && g.x === e.x && g.y === e.y && g.color === e.color)) continue;
      e.awake = e.color;
      speak(s, f, e, e.color!, segs);
      fired("resonance");
      more = true;
    }
  }
  if (s.uses.shadow) castShade(s, f);
  if (s.uses.light) {
    s.lit = new Uint8Array(s.w * s.h);
    for (const g of segs) if (g.n > 0 && g.half !== "night") s.lit[idx(s, g.x, g.y)] = 1;
  }
}

/** Shadows: past every tall thing a beam stops at, the hexes it would have lit. */
function castShade(s: State, f: Field): void {
  s.shade = new Int16Array(s.w * s.h);
  for (const g of s.segs) {
    if (g.din < 0 || g.dout >= 0 || g.half === "night") continue;
    const top = f.tall[idx(s, g.x, g.y)];
    if (!top) continue;
    let x = g.x, y = g.y;
    for (;;) {
      const nx = stepX(x, y, g.din), ny = stepY(y, g.din);
      const t = tileAt(s, nx, ny);
      if (t === WALL || t === VOID) break;
      x = nx; y = ny;
      const i = idx(s, x, y);
      if (!s.shade[i]) s.shade[i] = top.id;   // the dark runs on to the wall: tall things standing in it are shaded too
    }
  }
}

/** One crystal's sentence: the tip finds the subject, the flat base finds the object. */
function speak(s: State, f: Field, e: Ent, color: Color, segs: Seg[]): void {
  const at = segs.length;
  const tip: Tip[] = [], base: Tip[] = [];
  trace(s, f, e, turn(e.dir, 3), color, "tip", segs, tip);
  trace(s, f, e, e.dir, color, "base", segs, base);
  // coloured glass on the way: each pair of halves says the colour both still carry
  if (RULES.filter && [...tip, ...base].some((t) => t.ent && t.color !== color)) { speakFiltered(s, e, tip, base, segs, at); return; }
  const subj: Ref[] = [], obj: Sentence["obj"] = [];
  let cutBy: number | undefined;
  for (const t of tip) {
    if (!t.ent) continue;
    if (t.ent.kind === "tablet") { if (isNoun(t.ent.word!)) subj.push({ noun: t.ent.word }); }
    else if (t.ent.kind === "apex") subj.push({ noun: "APEX" });
    else subj.push({ id: t.ent.id });
  }
  const signs = TAKES_SIGN.has(color);
  for (const t of base) {
    if (!t.ent) continue;
    if (t.ent.kind === "tablet") {
      const w = t.ent.word!;
      if (signs) { if (isSign(w)) obj.push({ sign: w }); } else if (isNoun(w)) obj.push({ noun: w });
    } else if (color === "magenta" || color === "cyan") obj.push({ id: t.ent.id });
    else cutBy = t.ent.id;
  }
  const formed = subj.length > 0 && obj.length > 0;
  s.sentences.push({ src: e.id, color, subj, obj, formed, cutBy });
  if (formed) for (let k = at; k < segs.length; k++) segs[k].formed = true;
}

/** A sentence whose halves passed coloured glass: the verb is the colour the two halves share. */
function speakFiltered(s: State, e: Ent, tip: Tip[], base: Tip[], segs: Seg[], at: number): void {
  const by = new Map<Color, Sentence>();
  const get = (c: Color) => { let m = by.get(c); if (!m) by.set(c, (m = { src: e.id, color: c, subj: [], obj: [], formed: false })); return m; };
  for (const t of tip) {
    if (!t.ent) continue;
    const a: Ref | null = t.ent.kind === "tablet" ? (isNoun(t.ent.word!) ? { noun: t.ent.word } : null) : t.ent.kind === "apex" ? { noun: "APEX" } : { id: t.ent.id };
    if (!a) continue;
    for (const b of base) {
      if (!b.ent) continue;
      const v = BITS_COLOR[(COLOR_BITS[t.color] ?? 0) & (COLOR_BITS[b.color] ?? 0)];
      if (!v) continue;
      const m = get(v);
      if (!m.subj.some((r) => r.noun === a.noun && r.id === a.id)) m.subj.push(a);
      if (b.ent.kind === "tablet") {
        const w = b.ent.word!;
        if (TAKES_SIGN.has(v)) { if (isSign(w) && !m.obj.some((o) => o.sign === w)) m.obj.push({ sign: w }); }
        else if (isNoun(w) && !m.obj.some((o) => o.noun === w)) m.obj.push({ noun: w });
      } else if (v === "magenta" || v === "cyan") { if (!m.obj.some((o) => o.id === b.ent!.id)) m.obj.push({ id: b.ent.id }); }
      else m.cutBy = b.ent.id;
    }
  }
  let any = false;
  for (const m of by.values()) { m.formed = m.subj.length > 0 && m.obj.length > 0; any ||= m.formed; s.sentences.push(m); }
  if (!by.size) s.sentences.push({ src: e.id, color: e.awake ?? e.color!, subj: [], obj: [], formed: false });
  if (any) for (let k = at; k < segs.length; k++) segs[k].formed = true;
}

// ---------------------------------------------------------------- law

const refHits = (e: Ent, r: Ref) => (r.id !== undefined ? e.id === r.id : NOUN_KIND[r.noun!] === e.kind);

/** Does somebody stand in this door or gate? Nothing closes on what stands in it. */
function held(s: State, d: Ent): boolean {
  // a cat in a grating sits up on the bars, off the floor: only what lies under them holds a plate there
  for (const o of s.ents) if (!o.dead && o !== d && o.x === d.x && o.y === d.y && !isFlat(o) && !(o.kind === "cat" && tileAt(s, o.x, o.y) === GRILLE)) return true;
  return false;
}

/** Is there something on every plate of this name? */
function platesDown(s: State, name: string | undefined): boolean {
  let any = false;
  for (const p of s.ents) {
    if (p.dead || p.kind !== "plate" || p.word !== name) continue;
    any = true;
    if (!held(s, p)) return false;
  }
  return any;
}

interface Clause { a: Ref; q: number }

/** Is this carving in force? Sand can bury the ones inlaid in the floor. */
export const buried = (s: State, r: Carving) => !!r.at && s.ents.some((o) => !o.dead && o.kind === "sand" && o.x === r.at![0] && o.y === r.at![1]);

/** Read every sentence and write what each thing is. */
function applyLaw(s: State): void {
  const even = s.turn % 2 === 0;
  for (const e of s.ents) { e.props = natureOf(e); e.neg = 0; e.given = 0; e.told = undefined; }
  s.shadeQ = 0;
  s.litQ = 0;
  const must: Clause[] = [], minus: Clause[] = [];
  const give = (r: Ref, q: number) => {
    if (r.noun === "SHADOW") { s.shadeQ |= q; return; }
    if (r.noun === "LIGHT") { if (RULES.light) s.litQ! |= q & ~Q.I; return; }   // LIGHT IS I would make every crystal walk with you
    for (const e of s.ents) if (!e.dead && refHits(e, r)) { e.props |= q; e.given |= q; }
  };
  const say = (color: Color, a: Ref, q: number) => {
    const c = color === "yellow" ? (even ? "red" : "green") : color;
    if (c === "green") { minus.push({ a, q }); return; }
    if (c === "white") must.push({ a, q });
    give(a, q);
  };
  for (const r of s.carved) if (isSign(r.obj) && !buried(s, r)) say(r.color, { noun: r.noun }, Q[r.obj]);
  for (const m of s.sentences) if (m.formed && TAKES_SIGN.has(m.color)) for (const a of m.subj) for (const b of m.obj) say(m.color, a, Q[b.sign!]);
  // what lingers
  for (const e of s.ents) if (e.echo) for (let b = 0; b < e.echo.length; b++) if (e.echo[b] > 0) { e.props |= 1 << b; e.given |= 1 << b; }
  // green takes away, whatever gave it: a sentence, the wall or nature
  for (const { a, q } of minus) {
    if (a.noun === "SHADOW") { s.shadeQ &= ~q; continue; }
    if (a.noun === "LIGHT") { s.litQ! &= ~q; continue; }
    for (const e of s.ents) if (!e.dead && refHits(e, a)) { e.props &= ~q; e.given &= ~q; e.neg |= q; }
  }
  // told to stand still, in so many words (being solid, passed on by GIVES or TAKES, does not hold anything down)
  for (const e of s.ents) if (e.given & Q.STOP) e.told = true;
  // GIVES and TAKES pass on what things are by now
  const pass = s.sentences.filter((m) => m.formed && (m.color === "magenta" || m.color === "cyan"));
  if (pass.length) {
    const was = new Map(s.ents.map((e) => [e, e.props]));
    for (const m of pass) for (const a of m.subj) for (const b of m.obj) {
      const from = m.color === "magenta" ? a : b, to = m.color === "magenta" ? b : a;
      let q = from.noun === "SHADOW" ? s.shadeQ : from.noun === "LIGHT" ? s.litQ! : 0;
      for (const e of s.ents) if (!e.dead && refHits(e, from)) q |= was.get(e)!;
      give(to, q);
      if (m.color === "cyan") for (const e of s.ents) if (!e.dead && refHits(e, from) && !refHits(e, to)) { e.props &= ~q; e.given &= ~q; e.neg |= q; }
    }
  }
  // cold puts out heat, but the ship's command overrules everything, cold included
  for (const e of s.ents) if (has(e, Q.COLD)) e.props &= ~Q.HOT;
  for (const { a, q } of must) {
    give(a, q);
    for (const e of s.ents) if (!e.dead && refHits(e, a)) e.neg &= ~q;
  }
  for (const e of s.ents) {
    if (e.kind === "gate") e.closed = !platesDown(s, e.word) && !held(s, e);
    else e.closed = e.kind !== "stair" && has(e, Q.CLOSED) && !held(s, e);   // (a stair that is CLOSED has its chain up: isWayOut)
  }
}

const snap = (s: State): number[] => {
  const out: number[] = [];
  for (const e of s.ents) out.push(e.props * 2 + (e.closed ? 1 : 0), e.neg);
  out.push(s.shadeQ, s.litQ ?? 0);
  return out;
};
function same(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
function put(s: State, p: number[]): void {
  s.ents.forEach((e, i) => { e.props = p[i * 2] >> 1; e.closed = (p[i * 2] & 1) === 1; e.neg = p[i * 2 + 1]; });
  s.shadeQ = p[p.length - 2];
  s.litQ = p[p.length - 1];
}

/**
 * Light and law, until they agree. The light is read starting from how things stand now, so a door
 * shut by touch holds itself shut. When they can never agree it is a paradox: the state that differs
 * from last turn shows, so it switches every turn.
 */
export function settle(s: State): void {
  s.paradox = false;
  const past = [snap(s)];
  for (let i = 0; i < 40; i++) {
    castLight(s);
    applyLaw(s);
    const now = snap(s);
    if (same(now, past[past.length - 1])) return;
    const k = past.findIndex((p) => same(p, now));
    if (k >= 0) {
      s.paradox = true;
      const loop = past.slice(k);
      const at = loop.findIndex((p) => same(p, s.start));
      put(s, loop[(at + 1) % loop.length]);
      castLight(s);
      return;
    }
    past.push(now);
  }
}

// ---------------------------------------------------------------- moving

/** Where a step from (x, y) lands: the next hex, or the one beyond the twin of a star-well. */
export function landing(s: State, x: number, y: number, dir: number): { x: number; y: number } | null {
  let nx = stepX(x, y, dir), ny = stepY(y, dir);
  for (let k = 0; k < 4; k++) {
    let w: Ent | undefined;
    for (const e of s.ents) if (e.kind === "well" && !e.dead && e.x === nx && e.y === ny) { w = e; break; }
    if (!w) return { x: nx, y: ny };
    const q = twin(s, w);
    if (!q) return null;
    nx = stepX(q.x, q.y, dir); ny = stepY(q.y, dir);
  }
  return null;
}

const wet = (s: State, x: number, y: number) => s.ents.some((o) => !o.dead && o.kind === "water" && o.x === x && o.y === y);

/** Can this thing step that way? hands: it is I, so what it pushes it pushes with bare hands. */
function canMove(s: State, e: Ent, dir: number, hands: boolean, depth = 0): boolean {
  if (depth > 30 || isStopped(e)) return false;
  const to = landing(s, e.x, e.y, dir);
  if (!to) return false;
  const t = tileAt(s, to.x, to.y);
  if (t === WALL || t === VOID) return false;
  const tall = bodyTall(e);
  if (tall && (t === GRILLE || t === LINTEL)) return false;
  if (depth > 0 && e.kind === "mirror" && e.rail !== undefined && !has(e, Q.PUSH) && dir % 3 !== e.rail) return false;
  // a shadow told to be solid is a wall on the floor and a bridge on the water
  if (s.shadeQ & Q.STOP) {
    const c = s.shade[idx(s, to.x, to.y)];
    if (c && c !== e.id && !wet(s, to.x, to.y)) return false;
  }
  // and light told to be solid is a wall on the floor and a bridge on the water
  if (RULES.light && (s.litQ ?? 0) & Q.STOP && s.lit?.[idx(s, to.x, to.y)] && !wet(s, to.x, to.y)) { fired("light"); return false; }
  for (const o of entsAt(s, to.x, to.y)) {
    if (isPush(o)) {
      if (o.kind === "mirror" && o.pivot && !has(o, Q.PUSH)) return false;
      if (hands && has(o, Q.HOT)) return false;
      if (cinder(o) && !canMove(s, o, dir, false, depth + 1)) continue;   // a cinder that cannot roll on is stepped over
      if (!canMove(s, o, dir, false, depth + 1)) return false;
    } else if (isSolid(o)) return false;
    // something tall and solid does not walk over somebody
    else if (tall && isSolid(e) && bodyTall(o) && !isFlat(o)) return false;
    // nor does one tall I walk into another: VYSE bumps into his double as he bumps into a rock
    else if (tall && has(e, Q.I) && (has(o, Q.I) || o.kind === "vyse") && bodyTall(o) && !isFlat(o)) return false;
  }
  return true;
}

/** A coal put out by water: low, pushed along when it can go, stepped over when it can't. */
const cinder = (o: Ent) => o.kind === "coal" && !!o.out;

function doMove(s: State, e: Ent, dir: Dir, ev: Event[], pushed: boolean, moved: Map<Ent, Dir>): void {
  const to = landing(s, e.x, e.y, dir)!;
  for (const o of entsAt(s, to.x, to.y)) if (isPush(o) && !(cinder(o) && !canMove(s, o, dir, false, 1))) doMove(s, o, dir, ev, true, moved);
  ev.push({ t: "move", id: e.id, fx: e.x, fy: e.y, tx: to.x, ty: to.y, pushed });
  const fx = e.x, fy = e.y;
  e.x = to.x; e.y = to.y;
  moved.set(e, dir);
  if (e.kind === "tablet" && (e.word === "TURN" || e.word === "UNTURN")) brush(s, e, fx, fy, dir, ev);
}

/** What a turning sign can turn: things with a way they face, unless a socket holds them fast. */
const TURNS = new Set<Kind>(["mirror", "crystal", "statue", "walker", "torch", "eye", "combiner", "splitter"]);
const canTurn = (e: Ent) => TURNS.has(e.kind) && !e.socket;
function spin(e: Ent, by: number, ev: Event[]): void {
  e.dir = turn(e.dir, by);
  ev.push({ t: "turn", id: e.id });
}
/** A turning sign rolls past things like a cog: the two hexes that flank its step go round one notch. */
function brush(s: State, e: Ent, x: number, y: number, dir: Dir, ev: Event[]): void {
  const by = e.word === "TURN" ? 1 : -1;
  for (const side of [1, -1]) {
    const d = turn(dir, side);
    for (const o of entsAt(s, stepX(x, y, d), stepY(y, d))) if (canTurn(o)) spin(o, by, ev);
  }
}
/**
 * Turning light. A thing that IS TURN goes round one notch a turn: 30° for a mirror, 60° for the rest.
 * Light cannot name glass, so a crystal whose base reads the sign turns every mirror its tip's
 * beam meets on the way, whether or not it finds a subject. All turn at once; opposite signs cancel.
 */
function wheel(s: State, ev: Event[]): void {
  const by = new Map<Ent, [boolean, boolean]>();
  const mark = (e: Ent, on: boolean, back: boolean) => { const w = by.get(e) ?? [false, false]; by.set(e, [w[0] || on, w[1] || back]); };
  for (const e of s.ents) if (!e.dead && canTurn(e) && e.props & (Q.TURN | Q.UNTURN)) mark(e, has(e, Q.TURN), has(e, Q.UNTURN));
  for (const m of s.sentences) {
    if (m.color !== "red" && m.color !== "white") continue;
    const on = m.obj.some((o) => o.sign === "TURN"), back = m.obj.some((o) => o.sign === "UNTURN");
    if (!on && !back) continue;
    for (const g of s.segs) if (g.src === m.src && g.half === "tip" && g.n > 0) for (const o of entsAt(s, g.x, g.y)) if (o.kind === "mirror" && !isTall(o)) mark(o, on, back);
  }
  for (const [e, [on, back]] of by) if (on !== back) spin(e, on ? 1 : -1, ev);
}

/** Only bodies turn to face the way they go. */
const faces = (e: Ent) => e.kind === "vyse" || e.kind === "scarab" || e.kind === "statue" || e.kind === "sleeper" || e.kind === "walker";

function kill(e: Ent, cause: Cause, ev: Event[]): void {
  if (e.dead) return;
  e.dead = true;
  ev.push({ t: "die", id: e.id, x: e.x, y: e.y, cause });
}

function change(e: Ent, to: Kind, ev: Event[]): void {
  if (e.kind === to) return;
  ev.push({ t: "change", id: e.id, x: e.x, y: e.y, from: e.kind, to });
  e.kind = to;
  e.props = natureOf(e); e.given = e.neg = 0;
  e.socket = e.pivot = e.asleep = e.burning = undefined;
  e.rail = e.awake = e.echo = e.color = e.word = e.chained = undefined;
}

// ---------------------------------------------------------------- the turn

export function step(s: State, input: Input): Event[] {
  const ev: Event[] = [];
  if (s.won) return ev;
  s.turn++;
  s.start = snap(s);
  s.litBefore = s.lit;
  // the ways out that stand open as the key is pressed, as the player sees them, and who is on them already
  const opened = s.ents.filter((b) => !b.dead && isWayOut(b)).map((b) => ({ b, on: s.ents.filter((a) => a !== b && !a.dead && a.x === b.x && a.y === b.y) }));
  const moved = new Map<Ent, Dir>();

  // 1. Act: everything that is I moves, the front ones first
  if (input !== "wait") act(s, input, ev, moved);

  // 2. Light and law
  settle(s);

  // 3. World: turning things turn, walking things step, the barque follows its rail, ice slides, portals carry
  const acted = ev.length;
  wheel(s, ev);
  watchEyes(s, ev);
  const ms = intents(s, ev, moved);
  if (RULES.fair && ms.length > 1) {
    const alt = clone(s);
    walkInTurn(alt, ms.map((m) => ({ ...m, e: alt.ents[s.ents.indexOf(m.e)] })), [], new Map());
    walkTogether(s, ms, ev, moved);
    if (s.ents.some((e, i) => e.x !== alt.ents[i].x || e.y !== alt.ents[i].y || e.dir !== alt.ents[i].dir)) fired("fair");
  } else walkInTurn(s, ms, ev, moved);
  if (s.rail.length > 1 && s.turn % s.every === 0) for (const e of s.ents) if (!e.dead && e.kind === "barque") sail(s, e, ev);
  for (const [e, dir] of moved) if (!e.dead) { carry(s, e, ev); slide(s, e, dir, ev); }

  // 4. Light and law again
  if (ev.length > acted || s.uses.parity) settle(s);

  // 5. Heat, and 6. Effects
  const before = ev.length;
  heat(s, ev);
  effects(s, ev);
  if (ev.length > before) settle(s);
  linger(s);

  // 7. Judgment: something that is I and a stair share a hex, whichever of them walked, and the stair is open, or was open
  // as this step began and they have met in it: a stair he saw open does not shut under his foot. (A stair that is I still
  // needs somebody else who is I to climb it.)
  const wayOut = (a: Ent, b: Ent) => isWayOut(b) || ((b.kind === "stair" || b.kind === "apex") && opened.some((o) => o.b === b && !o.on.includes(a)));
  for (const a of s.ents) {
    if (a.dead || !has(a, Q.I)) continue;
    const b = s.ents.find((b) => !b.dead && b !== a && b.x === a.x && b.y === a.y && wayOut(a, b));
    if (b) {
      s.won = true;
      b.props |= Q.OPEN;   // (it stays open while he climbs it)
      ev.push({ t: "win", x: a.x, y: a.y });
      break;
    }
  }
  return ev;
}

function act(s: State, input: Dir, ev: Event[], moved: Map<Ent, Dir>): void {
  let movers = s.ents.filter((e) => !e.dead && has(e, Q.I));
  // a shadow that is I carries along whatever casts it
  if (s.shadeQ & Q.I) {
    const ids = new Set(s.shade);
    movers = movers.concat(s.ents.filter((e) => !e.dead && !has(e, Q.I) && ids.has(e.id)));
  }
  const px = [1, 0.5, -0.5, -1, -0.5, 0.5][input], py = [0, 0.87, 0.87, 0, -0.87, -0.87][input];
  const along = (e: Ent) => (e.x + (e.y & 1 ? 0.5 : 0)) * px + e.y * 0.87 * py;
  if (movers.length > 1) movers.sort((a, b) => along(b) - along(a));
  for (const e of movers) {
    if (e.dead) continue;
    if (e.kind === "sleeper" && !sleeperMoves(s, e)) continue;   // the sleepers are slow
    if (isRooted(e)) continue;   // a name cannot walk it out
    // standing in turning light, he comes out of it one notch round from the way he meant to go
    const dir = turn(input, (has(e, Q.TURN) ? 1 : 0) - (has(e, Q.UNTURN) ? 1 : 0));
    if (faces(e)) e.dir = dir;
    const to = landing(s, e.x, e.y, dir);
    const ahead = to ? entsAt(s, to.x, to.y) : [];
    if (ahead.some((o) => has(o, Q.DEADLY) && isSolid(o) && !isPush(o))) { kill(e, "deadly", ev); continue; }
    const piv = ahead.find((o) => o.kind === "mirror" && o.pivot && !has(o, Q.PUSH));
    if (piv) {
      piv.dir = turn(piv.dir, dir < 3 ? 1 : -1);
      ev.push({ t: "turn", id: piv.id });
      continue;
    }
    if (canMove(s, e, dir, true)) doMove(s, e, dir, ev, false, moved);
    else ev.push({ t: "bump", id: e.id, dir });
  }
}

// ---------------------------------------------------------------- things that move by themselves

/** Does a sleeper move this turn? Slow in the dark (even turns); every turn in lamp light or beside a glow; never when cold. */
function sleeperMoves(s: State, e: Ent): boolean {
  const old = s.turn % 2 === 0;
  if (!RULES.sleeperLight) return old;
  const i = idx(s, e.x, e.y);
  let now = old;
  if (has(e, Q.COLD) || s.ents.some((o) => !o.dead && o !== e && has(o, Q.COLD) && hexDist(o.x, o.y, e.x, e.y) <= 1)) now = false;
  else if (s.lamp?.[i] || s.glowAt?.[i]) now = true;
  if (now !== old) fired("sleeperLight");
  return now;
}

/** An Eye drawn with a pupil turns one notch a turn toward the nearest thing that is I; torn between two, it holds. */
function watchEyes(s: State, ev: Event[]): void {
  if (!RULES.watch) return;
  for (const e of s.ents) {
    if (e.dead || e.kind !== "eye" || !e.watch || e.socket) continue;
    let best = Infinity, who: Ent[] = [];
    for (const o of s.ents) {
      if (o.dead || o === e || !has(o, Q.I) || o.sealed) continue;   // the room's own built rules are not looked at
      const d = hexDist(e.x, e.y, o.x, o.y);
      if (d < best) { best = d; who = [o]; } else if (d === best) who.push(o);
    }
    if (who.length !== 1) continue;
    const o = who[0];
    // the angle from where it looks to where the I stands: within half a notch it holds, dead behind it is torn
    let a = Math.atan2(hexY(o.y) - hexY(e.y), hexX(o.x, o.y) - hexX(e.x, e.y)) * 180 / Math.PI - e.dir * 60;
    a = ((a % 360) + 540) % 360 - 180;
    if (Math.abs(a) <= 30 || Math.abs(Math.abs(a) - 180) < 1e-6) continue;
    spin(e, a > 0 ? 1 : -1, ev);
    fired("watch");
  }
}

/** The way to the nearest scarab the cat can see, looking as light travels; none if two are as near. */
function prey(s: State, f: Field, c: Ent): Dir | undefined {
  let best = Infinity, dirs: Dir[] = [];
  for (let d = 0; d < 6; d++) {
    const segs: Seg[] = [];
    trace(s, f, c, d, "white", "plain", segs, []);
    for (const g of segs) {
      if (g.n === 0 || !s.ents.some((o) => !o.dead && o.kind === "scarab" && o.x === g.x && o.y === g.y)) continue;
      if (g.n < best) { best = g.n; dirs = [d as Dir]; } else if (g.n === best && !dirs.includes(d as Dir)) dirs.push(d as Dir);
      break;
    }
  }
  return dirs.length === 1 ? dirs[0] : undefined;
}

/** One thing that means to move in station |||: turns, it turns about at a wall; swim, it keeps to the water. */
interface Mover { e: Ent; dir: Dir; turns: boolean; swim?: boolean; go?: boolean; turned?: boolean; chain?: [Ent, number, number][] }

function intents(s: State, ev: Event[], moved: Map<Ent, Dir>): Mover[] {
  const out: Mover[] = [];
  let f: Field | null = null;
  for (const e of s.ents) {
    if (e.dead || has(e, Q.I)) continue;
    const i = idx(s, e.x, e.y);
    if (has(e, Q.WALK)) {
      if (e.kind === "sleeper" && !sleeperMoves(s, e)) continue;   // a sleeper is slow, walking or carried
      out.push({ e, dir: e.dir, turns: true });
    } else if (RULES.croc && e.kind === "croc") {
      if (e.bask) continue;
      // a hungry crocodile snaps up what lies in the water ahead of it (it shoves only floating things): it swims in,
      // eats, and basks there
      // (where the water ends it turns about first, as it does when it swims)
      const ahead = landing(s, e.x, e.y, e.dir), d = (ahead && wet(s, ahead.x, ahead.y) ? e.dir : turn(e.dir, 3)) as Dir;
      const to = has(e, Q.DEVOURS) ? landing(s, e.x, e.y, d) : undefined;
      const food = to && wet(s, to.x, to.y) ? s.ents.filter((o) => !o.dead && o !== e && o.x === to.x && o.y === to.y && o.kind !== "croc"
        && !(isFlat(o) && o.kind !== "sand") && !has(o, Q.FLOAT) && !has(o, Q.HOT)) : [];
      if (food.length) {
        for (const o of food) o.dead = true;
        const room = canMove(s, e, d, false);
        for (const o of food) o.dead = false;
        if (room) { for (const o of food) kill(o, "devour", ev); e.dir = d; doMove(s, e, d, ev, false, moved); e.bask = 4; fired("croc"); continue; }
      }
      out.push({ e, dir: e.dir, turns: true, swim: true });
    } else if (RULES.sun && e.kind === "scarab" && s.sun?.[i]) {
      out.push({ e, dir: (s.sun[i] - 1) as Dir, turns: false });
      fired("sun");
    } else if (RULES.cat && e.kind === "cat" && !s.sun?.[i]) {
      f ??= field(s);
      const d = prey(s, f, e);
      if (d === undefined) continue;
      // a beetle it would bat along but that has nowhere to go is cornered: the cat pounces on it, eats it, and sits
      // where it was
      const to = landing(s, e.x, e.y, d), b = to && s.ents.find((o) => !o.dead && o.kind === "scarab" && o.x === to.x && o.y === to.y);
      if (b && isPush(b) && tileAt(s, b.x, b.y) !== GRILLE && !canMove(s, e, d, false)) {
        b.dead = true; const room = canMove(s, e, d, false); b.dead = false;
        if (room) { e.dir = d; kill(b, "deadly", ev); doMove(s, e, d, ev, false, moved); fired("cat"); continue; }
      }
      out.push({ e, dir: d, turns: false });
    }
  }
  return out;
}

function canGo(s: State, m: Mover): boolean {
  if (!m.swim) return canMove(s, m.e, m.dir, false);
  const to = landing(s, m.e.x, m.e.y, m.dir);
  return !!to && wet(s, to.x, to.y) && canMove(s, m.e, m.dir, false);
}

/** The engine before the fair meeting: each in the engine's list order, seeing the board as the ones before left it. */
function walkInTurn(s: State, ms: Mover[], ev: Event[], moved: Map<Ent, Dir>): void {
  for (const m of ms) {
    const e = m.e;
    if (e.dead) continue;
    if (!m.turns) e.dir = m.dir;
    m.dir = e.dir;
    if (!canGo(s, m)) {
      if (!m.turns) continue;
      e.dir = m.dir = turn(e.dir, 3);
      ev.push({ t: "turn", id: e.id });
    }
    if (canGo(s, m)) doMove(s, e, m.dir, ev, false, moved);
  }
}

/** Where a step takes a thing and everything it pushes: pushed things first, as doMove goes. */
function chainOf(s: State, e: Ent, dir: Dir, out: [Ent, number, number][] = []): [Ent, number, number][] {
  const to = landing(s, e.x, e.y, dir)!;
  for (const o of entsAt(s, to.x, to.y)) if (isPush(o) && !(cinder(o) && !canMove(s, o, dir, false, 1))) chainOf(s, o, dir, out);
  out.push([e, to.x, to.y]);
  return out;
}

/**
 * The fair meeting: everything that moves looks at the board at once, then all step at once. Two that want
 * one hex, or want to swap, or push one block, both meet a wall and turn about. One may step where another
 * is leaving, so a procession moves as one.
 */
function walkTogether(s: State, ms: Mover[], ev: Event[], moved: Map<Ent, Dir>): void {
  const lift = (who: Mover[], keep: Mover | null, on: boolean) => { for (const m of who) if (m !== keep) m.e.dead = on; };
  const wall = (m: Mover) => {
    m.go = false;
    if (m.turns && !m.turned) { m.e.dir = m.dir = turn(m.dir, 3); m.turned = true; ev.push({ t: "turn", id: m.e.id }); }
  };
  // look, with every mover lifted off the board: walls turn them about as before
  for (const m of ms) {
    if (!m.turns) m.e.dir = m.dir;
    m.dir = m.e.dir;
    lift(ms, m, true);
    let ok = canGo(s, m);
    if (!ok && m.turns) { m.e.dir = m.dir = turn(m.dir, 3); m.turned = true; ev.push({ t: "turn", id: m.e.id }); ok = canGo(s, m); }
    lift(ms, m, false);
    m.go = ok;
  }
  // then settle who may step: the ones staying are in the way; two claims on one hex or one block cancel
  for (let changed = true, k = 0; changed && k < 20; k++) {
    changed = false;
    const going = ms.filter((m) => m.go);
    for (const m of going) {
      lift(going, m, true);
      m.chain = canGo(s, m) ? chainOf(s, m.e, m.dir) : undefined;
      lift(going, m, false);
    }
    const hexes = new Map<number, Mover[]>(), things = new Map<Ent, Mover[]>();
    for (const m of going) for (const [o, x, y] of m.chain ?? []) {
      const i = idx(s, x, y);
      hexes.set(i, [...(hexes.get(i) ?? []), m]);
      things.set(o, [...(things.get(o) ?? []), m]);
    }
    const stop = new Set<Mover>(going.filter((m) => !m.chain));
    for (const l of [...hexes.values(), ...things.values()]) if (new Set(l).size > 1) for (const m of l) stop.add(m);
    for (const a of going) for (const b of going) {
      if (a === b || !a.chain || !b.chain) continue;
      const [, ax, ay] = a.chain[a.chain.length - 1], [, bx, by] = b.chain[b.chain.length - 1];
      if (ax === b.e.x && ay === b.e.y && bx === a.e.x && by === a.e.y) { stop.add(a); stop.add(b); }
    }
    for (const m of stop) { wall(m); changed = true; }
  }
  // and all step at once
  const steps: [Mover, Ent, number, number][] = [];
  for (const m of ms) if (m.go && m.chain) for (const [o, x, y] of m.chain) steps.push([m, o, x, y]);
  for (const [m, o, x, y] of steps) {
    ev.push({ t: "move", id: o.id, fx: o.x, fy: o.y, tx: x, ty: y, pushed: o !== m.e });
    const fx = o.x, fy = o.y;
    o.x = x; o.y = y;
    moved.set(o, m.dir);
    if (o.kind === "tablet" && (o.word === "TURN" || o.word === "UNTURN")) brush(s, o, fx, fy, m.dir, ev);
  }
}

/** Is this rail a ring? Then the barque goes round; otherwise it goes to the end and back. */
export function railLoops(r: [number, number][]): boolean {
  const n = r.length;
  if (n < 4) return false;
  for (let d = 0; d < 6; d++) if (stepX(r[n - 1][0], r[n - 1][1], d) === r[0][0] && stepY(r[n - 1][1], d) === r[0][1]) return true;
  return false;
}

function sail(s: State, e: Ent, ev: Event[]): void {
  const r = s.rail, n = r.length;
  let at = e.step ?? 0, back = e.back;
  if (railLoops(r)) at = (at + 1) % n;
  else {
    if (at === n - 1) back = true; else if (at === 0) back = undefined;
    at += back ? -1 : 1;
  }
  const [x, y] = r[at];
  if (entsAt(s, x, y).some((o) => isSolid(o) || (bodyTall(o) && !isFlat(o)))) return;
  ev.push({ t: "move", id: e.id, fx: e.x, fy: e.y, tx: x, ty: y, pushed: false });
  e.x = x; e.y = y; e.step = at; e.back = back;
}

/** What has just come onto a portal stands on its twin, if the twin is clear. */
function carry(s: State, e: Ent, ev: Event[]): void {
  let p: Ent | undefined;
  for (const o of s.ents) if (o.kind === "portal" && !o.dead && o !== e && o.x === e.x && o.y === e.y) p = o;
  const q = p && twin(s, p);
  if (!q || entsAt(s, q.x, q.y).some((o) => o !== e && (isSolid(o) || (bodyTall(e) && bodyTall(o) && !isFlat(o))))) return;   // two tall bodies never share a hex
  ev.push({ t: "move", id: e.id, fx: e.x, fy: e.y, tx: q.x, ty: q.y, pushed: true, warp: true });
  e.x = q.x; e.y = q.y;
}

/** Pushed ice keeps going; so does anything that moves onto a floe. */
function slide(s: State, e: Ent, dir: Dir, ev: Event[]): void {
  for (let n = 0; n < 60 && !e.dead; n++) {
    const under = entsAt(s, e.x, e.y);
    const water = under.find((o) => o.kind === "water");
    if (e.kind === "ice" && water) {
      change(water, "floe", ev); kill(e, "freeze", ev);
      if (RULES.croc) for (const c of under) if (c.kind === "croc" && !c.dead) kill(c, "freeze", ev);   // and a crocodile in it is frozen in
      return;
    }
    const cloud = RULES.condense && e.kind === "ice" ? under.find((o) => o.kind === "steam") : undefined;
    if (cloud) { change(cloud, "water", ev); kill(e, "freeze", ev); fired("condense"); return; }
    if (water || under.some((o) => o.kind === "sand")) return;
    if (e.kind !== "ice" && !under.some((o) => o.kind === "floe")) return;
    const to = landing(s, e.x, e.y, dir);
    if (!to) return;
    const t = tileAt(s, to.x, to.y);
    if (t === WALL || t === VOID || (t !== FLOOR && bodyTall(e))) return;
    if (entsAt(s, to.x, to.y).some((o) => isSolid(o) || (bodyTall(o) && !isFlat(o)))) return;
    ev.push({ t: "move", id: e.id, fx: e.x, fy: e.y, tx: to.x, ty: to.y, pushed: true });
    e.x = to.x; e.y = to.y;
    carry(s, e, ev);
  }
}

/** A room as it opens has already felt its fires (RULES.warmStart): one round of heat, before the first move. */
export function warmUp(s: State): void {
  if (!RULES.warmStart) return;
  const ev: Event[] = [];
  heat(s, ev, false);   // heat only: cold things freeze nothing until the first turn
  if (ev.length) { effects(s, ev); settle(s); }
}

/** Hot things boil the water they stand in, melt ice, light braziers and set fire to wood. */
function heat(s: State, ev: Event[], coldToo = true): void {
  const hot = s.ents.filter((e) => !e.dead && has(e, Q.HOT));
  const cold = coldToo ? s.ents.filter((e) => !e.dead && has(e, Q.COLD)) : [];
  const fire = s.segs.filter((g) => g.half === "fire" && g.n > 0);
  const shade = (s.shadeQ & Q.HOT) !== 0, shadeCold = coldToo && RULES.shadowCold && (s.shadeQ & Q.COLD) !== 0;
  const lq = (RULES.light && s.lit ? s.litQ ?? 0 : 0) & (coldToo ? ~0 : ~Q.COLD);
  if (!hot.length && !cold.length && !fire.length && !shade && !shadeCold && !(lq & (Q.HOT | Q.COLD))) return;
  const warm = new Uint8Array(s.w * s.h), chill = new Uint8Array(s.w * s.h);
  for (const h of hot) for (const i of around(s, h.x, h.y)) warm[i] = 1;
  for (const h of cold) for (const i of around(s, h.x, h.y)) chill[i] = 1;
  for (const g of fire) warm[idx(s, g.x, g.y)] = 1;
  if (shade) for (let i = 0; i < s.shade.length; i++) if (s.shade[i]) warm[i] = 1;
  if (shadeCold) for (let i = 0; i < s.shade.length; i++) if (s.shade[i]) { chill[i] = 1; fired("shadowCold"); }
  if (lq & Q.HOT) for (let i = 0; i < s.lit!.length; i++) if (s.lit![i]) { warm[i] = 1; fired("light"); }
  if (lq & Q.COLD) for (let i = 0; i < s.lit!.length; i++) if (s.lit![i]) { chill[i] = 1; fired("light"); }
  // boiling comes before devouring
  const quenched = new Set<Ent>();
  for (const h of hot) {
    if (h.dead || has(h, Q.FLOAT)) continue;
    const w = entsAt(s, h.x, h.y).find((o) => o.kind === "water");
    if (!w) continue;
    change(w, "steam", ev);
    if (h.kind !== "coal") continue;
    if (RULES.cinder) { h.out = true; quenched.add(h); h.props &= ~Q.HOT; ev.push({ t: "change", id: h.id, x: h.x, y: h.y, from: "coal", to: "coal" }); fired("cinder"); }
    else kill(h, "quench", ev);
  }
  for (const o of s.ents) {
    if (o.dead) continue;
    const i = idx(s, o.x, o.y);
    if (warm[i]) {
      if (o.kind === "ice" || o.kind === "floe") change(o, "water", ev);
      else if (o.kind === "wood") change(o, "coal", ev);
      else if (o.kind === "brazier" && !o.burning) { o.burning = true; ev.push({ t: "change", id: o.id, x: o.x, y: o.y, from: "brazier", to: "brazier" }); }
      else if (o.kind === "coal" && o.out && !quenched.has(o)) {
        // a cinder warmed where it lies in water flares, hisses the water to steam and goes out again
        const w = entsAt(s, o.x, o.y).find((q) => q.kind === "water");
        if (w) { change(w, "steam", ev); ev.push({ t: "change", id: o.id, x: o.x, y: o.y, from: "coal", to: "coal" }); fired("cinder"); continue; }
        o.out = undefined; ev.push({ t: "change", id: o.id, x: o.x, y: o.y, from: "coal", to: "coal" }); fired("cinder");
      }
      else if (RULES.glass && o.kind === "sand") { change(o, "glass", ev); fired("glass"); }
    } else if (chill[i] && o.kind === "water") change(o, "floe", ev);
    else if (RULES.condense && chill[i] && o.kind === "steam") { change(o, "water", ev); fired("condense"); }
  }
}

function effects(s: State, ev: Event[]): void {
  // a thing that grows tall inside a grille bursts it: the bars are gone for good
  for (const e of s.ents) {
    if (e.dead || !bodyTall(e) || !isTall(e) || tileAt(s, e.x, e.y) !== GRILLE) continue;
    const i = idx(s, e.x, e.y);
    s.tiles = s.tiles.slice(); s.tiles[i] = FLOOR;
    s.broken = [...(s.broken ?? []), i];
    ev.push({ t: "smash", x: e.x, y: e.y });
  }
  // killing light burns whoever stands up in it
  for (const g of s.segs) {
    if (g.half !== "fire" || g.n === 0) continue;
    const here = entsAt(s, g.x, g.y);
    if (here.some((o) => o.kind === "steam")) continue;
    for (const e of here) if (has(e, Q.I) && isTall(e)) kill(e, "burn", ev);
  }
  const lid = (s.shadeQ & Q.STOP) !== 0;
  const bridge = s.litBefore ?? s.lit;
  const litLid = RULES.light && ((s.litQ ?? 0) & Q.STOP) !== 0 && !!bridge && !!s.lit;
  // who stands where, gathered once: a river is many waters, and each looks only at its own hex
  const at = new Map<number, Ent[]>();
  for (const e of s.ents) if (!e.dead) { const i = idx(s, e.x, e.y), l = at.get(i); if (l) l.push(e); else at.set(i, [e]); }
  // a fed crocodile basks; when it sinks it takes whoever is still on its back
  if (RULES.croc) for (const c of s.ents) {
    if (c.dead || c.kind !== "croc" || !c.bask) continue;
    if (--c.bask === 0) for (const b of at.get(idx(s, c.x, c.y)) ?? []) if (b !== c && !b.dead && !isFlat(b)) kill(b, "devour", ev);
  }
  // the cat catches the scarab it reaches, out in the open
  if (RULES.cat) for (const c of s.ents) {
    if (c.dead || c.kind !== "cat") continue;
    // a grating shelters the beetle: the cat's paw cannot reach between the bars
    if (tileAt(s, c.x, c.y) === GRILLE) continue;
    for (const b of at.get(idx(s, c.x, c.y)) ?? []) if (!b.dead && b.kind === "scarab") kill(b, "deadly", ev);
  }
  for (const a of s.ents) {
    if (a.dead) continue;
    const i = idx(s, a.x, a.y);
    const here = at.get(i)!;
    if (here.length === 1 && a.kind !== "stone") continue;
    const back = RULES.croc && here.some((c) => c.kind === "croc" && !c.dead && c.bask);   // a basking back is a stepping stone
    // a hungry crocodile eats first, whichever way it swam in: the river leaves its hex to it
    const crocEats = RULES.croc && a.kind !== "croc" && here.some((c) => c.kind === "croc" && !c.dead && has(c, Q.DEVOURS));
    if (has(a, Q.DEVOURS) && !(lid && s.shade[i]) && !(litLid && bridge![i] && s.lit![i]) && !back && !crocEats) {
      let fed = false;
      for (const b of here) {
        if (b.dead || b === a || (isFlat(b) && b.kind !== "sand" && b.kind !== "stair")) continue;
        if (b.kind === "croc") continue;   // the river does not eat its crocodile, nor one crocodile another
        if (a.kind === "croc" && has(b, Q.HOT)) continue;   // and no crocodile takes a burning coal
        if (has(b, Q.FLOAT)) { if (b.kind === "wood" && !(b.given & Q.FLOAT)) fired("float"); continue; }
        kill(b, "devour", ev);
        fed = true;
      }
      if (fed) { if (a.kind === "croc") a.bask = 3; else kill(a, "devour", ev); }
    }
    if (has(a, Q.DEADLY)) for (const b of here) if (!b.dead && b !== a && has(b, Q.I)) kill(b, "deadly", ev);
    // the casing cracks when the wall sign is taken from it
    if (a.kind === "stone" && !has(a, Q.STOP)) kill(a, "peel", ev);
  }
  if (s.shadeQ & Q.DEADLY) for (const e of s.ents) if (!e.dead && has(e, Q.I) && s.shade[idx(s, e.x, e.y)]) kill(e, "deadly", ev);
  if (RULES.light && s.lit && (s.litQ ?? 0) & Q.DEADLY) for (const e of s.ents) if (!e.dead && has(e, Q.I) && s.lit[idx(s, e.x, e.y)]) { kill(e, "deadly", ev); fired("light"); }
  // BECOMES: for good
  for (const m of s.sentences) {
    if (!m.formed || m.color !== "blue") continue;
    const to = NOUN_KIND[m.obj[0].noun!];
    if (!to || to === "crystal" || to === "tablet" || to === "barque") continue;
    for (const a of m.subj) for (const e of s.ents) if (!e.dead && refHits(e, a) && e.kind !== to) {
      change(e, to, ev);
      // a torch made by light burns on the way the light was going: the beam goes in blue and comes out fire
      if (to === "torch") {
        const g = s.segs.find((q) => q.src === m.src && q.half === "tip" && q.x === e.x && q.y === e.y && q.din >= 0);
        const c = s.ents.find((q) => q.id === m.src);
        e.dir = (g ? g.din : c ? (c.dir + 3) % 6 : e.dir) as Dir;
      }
    }
  }
}

/** ECHO: remember what the light has said of a thing, and let it run down. */
export function linger(s: State): void {
  for (const e of s.ents) {
    if (e.dead || (!has(e, Q.ECHO) && !e.echo)) continue;
    let lit = 0;
    if (has(e, Q.ECHO)) for (const m of s.sentences) {
      if (m.formed && (m.color === "red" || m.color === "white") && m.subj.some((a) => refHits(e, a))) for (const b of m.obj) lit |= Q[b.sign!];
    }
    const m: number[] = [];
    for (let b = 0; b < 15; b++) m.push(lit & (1 << b) ? 3 : Math.max(0, (e.echo?.[b] ?? 0) - 1));
    e.echo = m.some((v) => v > 0) ? m : undefined;
  }
}

// ---------------------------------------------------------------- states

export function clone(s: State): State {
  return { ...s, ents: s.ents.map((e) => ({ ...e })) };
}

const CODE = new Map<Kind, string>();
function code(k: Kind): string {
  let c = CODE.get(k);
  if (!c) CODE.set(k, (c = String.fromCharCode(65 + CODE.size)));
  return c;
}
const FACELESS = new Set<Kind>(["rock", "water", "steam", "vyse", "scarab", "wood", "ice", "coal", "door", "tablet", "sleeper"]);

/** Two states with the same key play the same from here on. */
export function stateKey(s: State): string {
  const parts: string[] = [];
  for (const e of s.ents) {
    if (e.dead) continue;
    let k = code(e.kind) + String.fromCharCode(200 + e.y * s.w + e.x);
    if (!FACELESS.has(e.kind) || has(e, Q.WALK) || s.uses.walk) k += e.dir;   // a walker that has lost WALK for a turn still remembers its way
    if (e.word) k += e.word;
    if (e.color) k += e.color.slice(0, 2);
    k += e.props.toString(36);
    if (e.closed) k += "c";
    if (e.chained) k += "h";
    if (e.told) k += "t";
    if (e.burning) k += "!";
    if (e.out) k += "x";
    if (e.bask) k += "b" + e.bask;
    if (e.step !== undefined) k += (e.back ? "<" : ">") + e.step;
    if (e.echo) k += "e" + e.echo.join("");
    parts.push(k);
  }
  parts.sort();
  return parts.join("|") + (s.uses.parity ? "%" + (s.turn % (2 * s.every)) : "") + (s.broken ? "#" + s.broken.join(",") : "");
}

/** How a sentence reads, for the tools and the tests: "ROCK IS PUSH". */
export function sentenceText(s: State, m: Sentence): string[] {
  const name = (r: Ref) => r.noun ?? "this " + (s.ents.find((e) => e.id === r.id)?.kind.toUpperCase() ?? "?");
  return m.subj.flatMap((a) => m.obj.map((b) => `${name(a)} ${VERB[m.color]} ${b.sign ?? name(b)}`));
}
