/**
 * Until 27 December 2026 a stair led nowhere until something said it was UP, and most rooms carved STAIR IS UP. Now a
 * stair is the way out by nature, unless it starts chained, and the sign is OPEN. Rooms, drafts and saves kept from
 * before are put into the new words here, once, as they are opened.
 */
import type { LevelDef } from "./level";

/** "ROCK IS UP" -> "ROCK IS OPEN"; anything else as it is. */
export const wordNow = (t: string) => t.replace(/ UP(?=$| @)/, " OPEN");
const isStairUp = (t: string) => t.trim() === "STAIR IS UP";
const chain = (part: string) => (/^\s*stair\b(?!.*\bchained\b)/.test(part) ? part.trimEnd() + " chained" : part);
const tablet = (part: string) => part.replace(/^(\s*tablet )UP\b/, "$1OPEN");

/** Does this room speak of UP? */
export const speaksUp = (d: LevelDef) =>
  (d.carved ?? []).some((t) => wordNow(t) !== t) || (d.mural ?? []).includes("UP")
  || Object.values(d.legend ?? {}).some((spec) => spec.split("+").some((p) => tablet(p) !== p));

/** A room written for the old rule, as it is written now. `law`: its floor's standing sentences, if it has any. */
export function fromUp(d: LevelDef, law: string[] = []): LevelDef {
  const open = (d.carved ?? []).some(isStairUp) || law.some(isStairUp), legend: Record<string, string> = {};
  for (const [c, spec] of Object.entries(d.legend ?? {})) legend[c] = spec.split("+").map((p) => (open ? tablet(p) : chain(tablet(p)))).join("+");
  if (!open && !legend[">"] && d.map.some((r) => r.includes(">"))) legend[">"] = "stair chained";
  const out: LevelDef = { ...d };
  if (d.legend || Object.keys(legend).length) out.legend = legend;
  if (d.carved) out.carved = d.carved.filter((t) => !isStairUp(t)).map(wordNow);
  if (d.mural) out.mural = d.mural.map((m) => (m === "UP" ? "OPEN" : m));
  return out;
}
