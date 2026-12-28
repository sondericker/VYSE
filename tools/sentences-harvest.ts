// Plays every room's shortest solution and lists the unique sentences in force, the clashes between verbs, and the
// things that happened (deaths, smashed grilles, changes, qualities gained and lost, rule ids seen at work, and the
// deeper-world rules of src/core/rules.ts that changed how a step came out, as "deeper.<rule>").
//
//   npx tsx tools/sentences-harvest.ts [shard/count]   writes tools/out/sentences.<shard>.json
//   npx tsx tools/sentences-harvest.ts merge           writes tools/out/sentences.json
//   ROOMS=2-n1,7-n3 npx tsx tools/sentences-harvest.ts 99/100   only those rooms, into tools/out/sentences.99.json (merge
//                                                      unions it with the rest)
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { ALL_LEVELS } from "../src/levels";
import { buildState } from "../src/core/level";
import { solve } from "../src/core/solver";
import { clone, step, has, isWayOut, buried, type State, type Ent, type Event, type Ref } from "../src/core/sim";
import { standing, witness } from "../src/core/witness";
import { Q, VERB, NOUN_KIND, SIGNS, isSign } from "../src/core/words";
import { LAW } from "../tests/shortest";
import { FIRED } from "../src/core/rules";

const OUT = "tools/out";
const arg = process.argv[2] ?? "0/1";
type Hit = { first: string; rooms: string[]; n: number; ex?: string };
type Book = Record<string, Record<string, Hit>>;   // section -> key -> hit

const KIND_NOUN: Record<string, string> = Object.fromEntries(Object.entries(NOUN_KIND).map(([n, k]) => [k, n]));
const kname = (k: string) => KIND_NOUN[k] ?? k.toUpperCase();
const byId = (s: State, id: number) => s.ents.find((e) => e.id === id);
const refName = (s: State, r: Ref & { sign?: string }) =>
  r.sign ?? r.noun ?? (r.id !== undefined ? `${kname(byId(s, r.id)?.kind ?? "?")}*` : "?");   // * = named by touch, this very thing
const signsOf = (q: number) => SIGNS.filter((g) => q & Q[g]);

function note(b: Book, sec: string, key: string, room: string, ex?: string) {
  const m = (b[sec] ??= {});
  const h = (m[key] ??= { first: room, rooms: [], n: 0, ex });
  if (!h.rooms.includes(room)) h.rooms.push(room);
  h.n++;
}

/** Who each clause hits: the subject ref resolved to live things. */
const hits = (s: State, r: Ref) => s.ents.filter((e) => !e.dead && (r.id !== undefined ? e.id === r.id : NOUN_KIND[r.noun!] === e.kind));

function look(b: Book, room: string, s: State) {
  const even = s.turn % 2 === 0;
  // sentences in force
  for (const c of s.carved) if (!buried(s, c)) note(b, c.law ? "law" : "carved", `${c.noun} ${VERB[c.color] ?? c.color} ${c.obj}`, room);
  const claims = new Map<number, Map<string, Set<string>>>();   // ent id -> sign -> verbs claiming it
  const claim = (e: Ent, sign: string, verb: string) => {
    const m = claims.get(e.id) ?? new Map(); claims.set(e.id, m);
    const v = m.get(sign) ?? new Set(); m.set(sign, v); v.add(verb);
  };
  for (const c of s.carved) if (isSign(c.obj) && !buried(s, c)) for (const e of hits(s, { noun: c.noun })) claim(e, c.obj, c.law ? `law ${VERB[c.color]}` : `carved ${VERB[c.color]}`);
  for (const m of s.sentences) {
    if (!m.formed) continue;
    // the room's own rules, built in sealed alcoves under it (RULES.sealed), count as cut in stone (or the floor's law)
    const sealed = byId(s, m.src)?.sealed;
    for (const a of m.subj) for (const o of m.obj) {
      const text = `${refName(s, a)} ${VERB[m.color] ?? m.color} ${refName(s, o)}`;
      const law = sealed && (LAW[room] ?? []).includes(text);
      note(b, sealed ? (law ? "law" : "carved") : "light", text, room);
      if (o.sign) {
        const verb = m.color === "yellow" ? `PULSES(${even ? "IS" : "IS NOT"})` : VERB[m.color];
        for (const e of hits(s, a)) claim(e, o.sign, sealed ? `${law ? "law" : "carved"} ${verb}` : verb);
      }
    }
  }
  // clashes: one thing, one sign, two or more verbs
  for (const [id, m] of claims) for (const [sign, verbs] of m) {
    if (verbs.size < 2) continue;
    const e = byId(s, id)!;
    note(b, "clash", `${kname(e.kind)} ${sign}: ${[...verbs].sort().join(" + ")} -> ${has(e, Q[sign as keyof typeof Q]) ? "is" : "is not"} ${sign}${s.paradox ? " (paradox: flips each step)" : ""}`, room);
  }
}

function events(b: Book, room: string, before: State, after: State, ev: Event[]) {
  const k = (s: State, id: number) => kname(byId(s, id)?.kind ?? "?");
  if (after.ents.some((e) => e.kind === "stair" && !e.dead && isWayOut(e) && byId(before, e.id)?.kind === "stair" && !isWayOut(byId(before, e.id)!))) note(b, "event", `STAIR opens`, room);
  for (const e of ev) {
    if (e.t === "die") note(b, "event", `${k(before, e.id)} dies (${e.cause})`, room);
    else if (e.t === "smash") {
      const tall = after.ents.filter((x) => !x.dead && x.x === e.x && x.y === e.y).map((x) => kname(x.kind));
      note(b, "event", `grille smashed under ${tall.join("+") || "?"}`, room);
    } else if (e.t === "change") note(b, "event", `${kname(e.from)} becomes ${kname(e.to)}`, room);
    else if (e.t === "move" && e.warp) note(b, "event", `${k(before, e.id)} passes through to its twin`, room);
    else if (e.t === "move" && e.pushed) note(b, "event", `${k(before, e.id)} is pushed`, room);
    else if (e.t === "turn") note(b, "event", `${k(before, e.id)} turns`, room);
    else if (e.t === "win") note(b, "event", `won: I reached an open stair`, room);
    else if (e.t === "move" && !e.pushed) {
      // the creatures of the deeper world going about their own business
      const m = byId(before, e.id);
      if (m && !has(m, Q.I) && (m.kind === "cat" || m.kind === "croc" || m.kind === "scarab")) note(b, "event", `${kname(m.kind)} moves by itself`, room);
    }
  }
  // a cat that has stepped into daylight lies down in it
  for (const c of after.ents) if (!c.dead && c.kind === "cat" && after.sun?.[c.y * after.w + c.x]) note(b, "event", "CAT lies in the sun", room);
  // qualities gained and lost by each thing (excluding I moving to another thing)
  for (const a of after.ents) {
    const p = before.ents.find((x) => x.id === a.id);
    if (!p || a.dead || p.kind !== a.kind) continue;
    for (const g of signsOf(a.props & ~p.props)) note(b, "gain", `${kname(a.kind)} gains ${g}`, room);
    for (const g of signsOf(p.props & ~a.props)) note(b, "lose", `${kname(a.kind)} loses ${g}`, room);
    if (p.closed !== a.closed && a.closed !== undefined) note(b, "event", `${kname(a.kind)} ${a.closed ? "closes" : "opens"}`, room);
    if (p.burning !== a.burning) note(b, "event", `${kname(a.kind)} ${a.burning ? "lights" : "goes out"}`, room);
    if (p.awake !== a.awake && a.awake) note(b, "event", `${kname(a.kind)} wakes (${a.awake})`, room);
    if (!!p.out !== !!a.out) note(b, "event", `${kname(a.kind)} ${a.out ? "goes out to a cinder" : "lights again"}`, room);
  }
}

if (arg === "merge") {
  const all: Book = {};
  for (const f of readdirSync(OUT).filter((f) => /^sentences\.\d+\.json$/.test(f))) {
    const part: Book = JSON.parse(readFileSync(`${OUT}/${f}`, "utf8"));
    for (const [sec, m] of Object.entries(part)) for (const [key, h] of Object.entries(m)) {
      const t = ((all[sec] ??= {})[key] ??= { first: h.first, rooms: [], n: 0 });
      for (const r of h.rooms) if (!t.rooms.includes(r)) t.rooms.push(r);
      t.n += h.n;
    }
  }
  for (const m of Object.values(all)) for (const key of Object.keys(m)) if (key.endsWith(" ~") && m[key.slice(0, -2)]) delete m[key];
  const order = ALL_LEVELS.map((l) => l.id);
  for (const m of Object.values(all)) for (const h of Object.values(m)) { h.rooms.sort((a, b) => order.indexOf(a) - order.indexOf(b)); h.first = h.rooms[0]; }
  writeFileSync(`${OUT}/sentences.json`, JSON.stringify(all, null, 1));
  for (const [sec, m] of Object.entries(all)) console.log(sec, Object.keys(m).length);
} else {
  const [k, n] = arg.split("/").map(Number);
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  const book: Book = {};
  const only = process.env.ROOMS?.split(",");
  ALL_LEVELS.forEach((l, i) => {
    if (only ? !only.includes(l.id) : i % n !== k) return;
    const t0 = Date.now();
    FIRED.clear();
    const start = buildState(l, LAW[l.id] ?? []);
    look(book, l.id, start);
    const deeper = (b: Book) => { for (const id of FIRED.keys()) note(b, "rule", `deeper.${id}`, l.id); FIRED.clear(); };
    deeper(book);
    for (const id of standing(start)) note(book, "rule", id, l.id);
    const r = solve(clone(start), 3e6);
    if (!r.solved) { console.warn(`${l.id}: no solution found`); return; }
    let s = clone(start);
    for (const input of r.moves) {
      const before = clone(s);
      FIRED.clear();
      const ev = step(s, input);
      deeper(book);
      for (const id of witness(before, s, ev, input, false)) note(book, "rule", id, l.id);
      events(book, l.id, before, s, ev);
      look(book, l.id, s);
    }
    // wander: random play from the start, mistakes included, so deaths and failures are seen too
    let seed = 1 + i * 7919;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const ins = ["wait", 0, 1, 2, 3, 4, 5] as const;
    const w: Book = {};
    for (let walk = 0; walk < 40; walk++) {
      let t = clone(start);
      for (let n = 0; n < 120 && !t.won; n++) {
        const before = clone(t);
        const input = ins[Math.floor(rnd() * ins.length)] as any;
        FIRED.clear();
        const ev = step(t, input);
        deeper(w);
        for (const id of witness(before, t, ev, input, false)) note(w, "rule", id, l.id);
        events(w, l.id, before, t, ev);
        look(w, l.id, t);
        if (ev.some((x) => x.t === "die" && before.ents.find((e) => e.id === x.id && has(e, Q.I)))) break;
      }
    }
    for (const [sec, m] of Object.entries(w)) for (const key of Object.keys(m)) if (!book[sec]?.[key]) note(book, sec, key + " ~", l.id);
    console.log(`${l.id}: ${r.moves.length} moves (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    writeFileSync(`${OUT}/sentences.${k}.json`, JSON.stringify(book));
  });
  writeFileSync(`${OUT}/sentences.${k}.json`, JSON.stringify(book));
}
