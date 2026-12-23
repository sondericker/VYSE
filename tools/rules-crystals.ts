// The rooms holding each special crystal (night, sleeping, clear), for the notebook's Rules page: writes tools/out/crystals.json.
//   npx tsx tools/rules-crystals.ts
import { writeFileSync } from "node:fs";
import { ALL_LEVELS } from "../src/levels";
import { buildState } from "../src/core/level";
const out: Record<string, string[]> = { night: [], sleeping: [], clear: [] };
for (const l of ALL_LEVELS) {
  const s = buildState(l, []);
  const cr = s.ents.filter((e) => e.kind === "crystal");
  if (cr.some((e) => e.color === "night")) out.night.push(l.id);
  if (cr.some((e) => e.asleep)) out.sleeping.push(l.id);
  if (cr.some((e) => e.color === "clear")) out.clear.push(l.id);
}
writeFileSync("tools/out/crystals.json", JSON.stringify(out));
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.length} rooms, first ${v[0]}`).join("\n"));
