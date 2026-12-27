// npx tsx tools/editor-roundtrip.ts
// Every built room through the puzzle designer and back: read into its model, written out as a LevelDef and as
// TypeScript, read back from that text, and rebuilt. The rebuilt room must be the same room: the same state key, tiles,
// carvings, rail and flags. Also builds every room again from scratch with the designer's own palette and property
// panel (src/ui/designer/palette.ts), piece by piece, to show each one can be made by hand.
import { buildState, LevelDef } from "../src/core/level";
import { stateKey } from "../src/core/sim";
import { ALL_LEVELS, tierOf } from "../src/levels/index";
import { LAW } from "../tests/shortest";
import { fromDef, parseRooms, toDef, toTS, emptyDraft, Piece, toFile, fileText, fromFile } from "../src/ui/designer/model";
import { PALETTE, applyField, fieldsFor } from "../src/ui/designer/palette";

const same = (a: LevelDef, b: LevelDef, law: string[]): string | null => {
  const sa = buildState(a, law), sb = buildState(b, law);
  if (stateKey(sa) !== stateKey(sb)) return "state key differs";
  if (sa.w !== sb.w || sa.h !== sb.h || sa.tiles.join() !== sb.tiles.join()) return "tiles differ";
  if (JSON.stringify(sa.carved) !== JSON.stringify(sb.carved)) return "carvings differ";
  if (JSON.stringify(sa.rail) !== JSON.stringify(sb.rail) || sa.every !== sb.every) return "rail differs";
  // the things themselves, with everything stateKey leaves out (rail axis, pivot, socket, asleep)
  const ents = (s: typeof sa) => s.ents.map((e) => JSON.stringify([e.kind, e.x, e.y, e.dir, e.word, e.color, !!e.socket, e.rail, !!e.pivot, !!e.asleep, !!e.burning, e.step])).sort().join("|");
  if (ents(sa) !== ents(sb)) return "pieces differ";
  for (const k of ["id", "name", "type", "first", "required", "exam", "mapRoom", "lawSlot", "hint", "discovery", "every"] as const) if ((a[k] ?? "") !== (b[k] ?? "")) return `${k} differs`;
  if (JSON.stringify(a.newRules ?? []) !== JSON.stringify(b.newRules ?? [])) return "newRules differs";
  if (JSON.stringify(a.mural ?? []) !== JSON.stringify(b.mural ?? [])) return "mural differs";
  return null;
};

/** Build the room again from nothing, the way a designer would: tiles, then each piece from the palette, set up with
 *  the property panel's fields only. */
function byHand(def: LevelDef): LevelDef {
  const orig = fromDef(def, tierOf(def.id).n);
  const d = emptyDraft(orig.floor, orig.w, orig.h);
  d.id = def.id; d.name = def.name; d.type = def.type; d.hint = def.hint ?? ""; d.discovery = def.discovery ?? "";
  d.first = def.first; d.required = def.required; d.exam = def.exam; d.mapRoom = def.mapRoom; d.lawSlot = def.lawSlot; d.newRules = def.newRules;
  d.carved = [...(def.carved ?? [])]; d.mural = [...(def.mural ?? [])]; d.rail = orig.rail.map((p) => [...p] as [number, number]); d.every = def.every;
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const want = orig.cells[y][x], cell = d.cells[y][x];
    cell.tile = want.tile; cell.items = [];
    for (const p of want.items) {
      const entry = PALETTE.find((e) => e.piece && e.piece().kind === p.kind);
      if (!entry) throw new Error(`no palette entry for ${p.kind}`);
      const made: Piece = { ...entry.piece!(), raw: undefined };
      for (const f of fieldsFor(made.kind)) applyField(made, f, p);
      cell.items.push(made);
    }
  }
  return toDef(d);
}

let bad = 0;
for (const def of ALL_LEVELS) {
  const law = LAW[def.id] ?? [];
  const errs: string[] = [];
  try {
    const d = fromDef(def, tierOf(def.id).n, law);
    const out = toDef(d);
    const e1 = same(def, out, law); if (e1) errs.push("export: " + e1);
    const back = parseRooms(toTS(out))[0];
    const e2 = same(def, back, law); if (e2) errs.push("text: " + e2);
    if (JSON.stringify(out.map) !== JSON.stringify(def.map) || JSON.stringify(out.legend ?? {}) !== JSON.stringify(Object.fromEntries(Object.entries(def.legend ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))))) errs.push("(note: map or legend text differs, same room)");
    const e3 = same(def, byHand(def), law); if (e3) errs.push("by hand: " + e3);
    // as a puzzle file: saved, read back, saved again; the room, the floor law, the notes and the solve all come back
    d.notes = "notes for " + def.id; d.solve = { solvable: true, moves: 3, moveList: ["E", "SE", "wait"], states: 99, richness: 1, capped: false, at: "2026-01-01T00:00:00.000Z" };
    const text1 = fileText(toFile(d)), d2 = fromFile(JSON.parse(text1));
    const e4 = same(def, toDef(d2), law); if (e4) errs.push("file: " + e4);
    const text2 = fileText(toFile(d2));
    if (text1 !== text2) errs.push("file: saving it again changes the file");
    if (d2.floor !== d.floor || JSON.stringify(d2.law) !== JSON.stringify(law) || d2.notes !== d.notes || JSON.stringify(d2.solve) !== JSON.stringify(d.solve)) errs.push("file: art preview, law, notes or solve lost");
  } catch (e) { errs.push("threw: " + (e as Error).message); }
  const real = errs.filter((e) => !e.startsWith("(note"));
  if (real.length) bad++;
  console.log(`${real.length ? "FAIL" : "ok  "} ${def.id.padEnd(5)} ${def.name.padEnd(28)} ${errs.join("; ")}`);
}
console.log(`\n${ALL_LEVELS.length - bad} of ${ALL_LEVELS.length} rooms round-trip (export, TypeScript text, by hand, and as a puzzle file).`);
process.exit(bad ? 1 : 0);
