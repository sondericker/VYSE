// Folds the harvest's sentence sections into one list for tools/sentences-doc.mjs, and writes the room names.
//   npx tsx tools/sentences-merge.mjs     (after `npx tsx tools/sentences-harvest.ts merge`)
// tools/out/merged.json: [{ k: "SUBJ VERB OBJ", src: ["light"|"carved"|"law"], touch, rooms, wander }]
//   touch: some thing was named by the beam touching it ("ROCK*" in the harvest); wander: seen only in random play.
// tools/out/room-names.json: { id: name } in the game's order.
import { readFileSync, writeFileSync } from "node:fs";
import { ALL_LEVELS } from "../src/levels";

const H = JSON.parse(readFileSync("tools/out/sentences.json", "utf8"));
const out = new Map();
for (const sec of ["light", "carved", "law"]) for (const [key, h] of Object.entries(H[sec] ?? {})) {
  const wander = key.endsWith(" ~");
  const raw = wander ? key.slice(0, -2) : key;
  const k = raw.replace(/\*/g, "");
  const m = out.get(k) ?? { k, src: [], touch: false, rooms: [], wander: true };
  if (!m.src.includes(sec)) m.src.push(sec);
  m.touch ||= raw.includes("*");
  for (const r of h.rooms) if (!m.rooms.includes(r)) m.rooms.push(r);
  m.wander &&= wander;
  out.set(k, m);
}
writeFileSync("tools/out/merged.json", JSON.stringify([...out.values()]));
writeFileSync("tools/out/room-names.json", JSON.stringify(Object.fromEntries(ALL_LEVELS.map((l) => [l.id, l.name]))));
console.log(`tools/out/merged.json: ${out.size} sentences; tools/out/room-names.json: ${ALL_LEVELS.length} rooms`);
