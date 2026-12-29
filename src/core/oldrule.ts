/**
 * Until 27 December 2026 a stair led nowhere until something said it was UP, and most rooms carved STAIR IS UP. Now a
 * stair is the way out by nature, unless it starts chained, and the sign is OPEN. Rooms, drafts and saves kept from
 * before are put into the new words here, once, as they are opened.
 *
 * Until 28 December 2026 the sign CLOSED was SHUT and did nothing to a stair, and it was STOP that barred one. Now a
 * stair that is CLOSED has its chain across it, and what is told to STOP cannot move.
 */
import type { LevelDef } from "./level";

/** "ROCK IS UP" -> "ROCK IS OPEN", "DOOR IS SHUT" -> "DOOR IS CLOSED"; anything else as it is. */
export const wordNow = (t: string) => shutNow(t.replace(/ UP(?=$| @)/, " OPEN"));
const shutNow = (t: string) => t.replace(/ SHUT(?=$| @)/, " CLOSED");
const isStairUp = (t: string) => t.trim() === "STAIR IS UP";
const chain = (part: string) => (/^\s*stair\b(?!.*\bchained\b)/.test(part) ? part.trimEnd() + " chained" : part);
const tablet = (part: string) => part.replace(/^(\s*tablet )UP\b/, "$1OPEN");

/** Does this room speak of UP? */
export const speaksUp = (d: LevelDef) =>
  (d.carved ?? []).some((t) => / UP(?=$| @)/.test(t))
  || Object.values(d.legend ?? {}).some((spec) => spec.split("+").some((p) => tablet(p) !== p));

/** A room written for the old rule, as it is written now. `law`: its floor's standing sentences, if it has any. */
export function fromUp(d: LevelDef, law: string[] = []): LevelDef {
  const open = (d.carved ?? []).some(isStairUp) || law.some(isStairUp), legend: Record<string, string> = {};
  for (const [c, spec] of Object.entries(d.legend ?? {})) legend[c] = spec.split("+").map((p) => (open ? tablet(p) : chain(tablet(p)))).join("+");
  if (!open && !legend[">"] && d.map.some((r) => r.includes(">"))) legend[">"] = "stair chained";
  const out: LevelDef = { ...d };
  if (d.legend || Object.keys(legend).length) out.legend = legend;
  if (d.carved) out.carved = d.carved.filter((t) => !isStairUp(t)).map(wordNow);
  return out;
}

const shutTablet = (part: string) => part.replace(/^(\s*tablet )SHUT\b/, "$1CLOSED");
/** "STAIR IS STOP" barred the stair: now that is "STAIR IS CLOSED". */
export const barNow = (t: string) => shutNow(t).replace(/^(\s*STAIR (?:IS|MUST)(?: NOT)?) STOP\b/, "$1 CLOSED");
/** Does this room speak of SHUT? */
export const speaksShut = (d: LevelDef) =>
  (d.carved ?? []).some((t) => shutNow(t) !== t)
  || Object.values(d.legend ?? {}).some((spec) => spec.split("+").some((p) => shutTablet(p) !== p));
/** A room from when the sign CLOSED was SHUT, as it is written now. */
export function fromShut(d: LevelDef): LevelDef {
  const out: LevelDef = { ...d };
  if (d.legend) out.legend = Object.fromEntries(Object.entries(d.legend).map(([c, spec]) => [c, spec.split("+").map(shutTablet).join("+")]));
  if (d.carved) out.carved = d.carved.map(barNow);
  return out;
}
/** GIVES and TAKES are no longer words (29 December 2026): what was carved with them is left out. */
export const lostWord = (t: string) => / (GIVES|TAKES) /.test(t);
/** A room of unknown age, by the words it uses. */
export function roomNow(d0: LevelDef): LevelDef {
  const d = d0.carved?.some(lostWord) ? { ...d0, carved: d0.carved.filter((t) => !lostWord(t)) } : d0;
  const e = speaksUp(d) ? fromUp(d) : d;
  return e !== d || speaksShut(d) ? fromShut(e) : d;
}
