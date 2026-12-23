// The marked words in VYSE's notes (src/ui/journal-notes.ts): {SIGN} a sign, drawn with its name; [colour VERB] or
// [VERB] a verb in its light's ink; <SHADOW> a noun with no picture; ~~struck~~ a word he crossed out. Every language
// must keep them exactly (tests/journal.test.ts).
import { isSign, type Sign } from "../core/words";

export type Token =
  | { k: "text"; s: string }
  | { k: "sign"; sign: Sign }
  | { k: "verb"; verb: string; colour?: string }
  | { k: "noun"; noun: string }
  | { k: "struck"; s: string };
const TOKEN = /\{([A-Z]+)\}|\[(?:(red|green|blue|magenta|yellow|cyan|white) )?(IS NOT|IS|BECOMES|GIVES|PULSES|TAKES|MUST)\]|<([A-Z]+)>|~~(.+?)~~/g;
/** A note's text as runs: plain words, signs, coloured verbs, noun words, struck words. Unknown {X} stay as text. */
export function parse(text: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index! > at) out.push({ k: "text", s: text.slice(at, m.index) });
    if (m[1] !== undefined) out.push(isSign(m[1]) ? { k: "sign", sign: m[1] } : { k: "text", s: m[0] });
    else if (m[3] !== undefined) out.push({ k: "verb", verb: m[3], colour: m[2] });
    else if (m[4] !== undefined) out.push({ k: "noun", noun: m[4] });
    else out.push({ k: "struck", s: m[5] });
    at = m.index! + m[0].length;
  }
  if (at < text.length) out.push({ k: "text", s: text.slice(at) });
  return out;
}
/** The marked tokens of a text, sorted: what every language must keep. */
export const tokenSet = (text: string) => [...text.matchAll(TOKEN)].map((m) => m[0].replace(/^~~.*~~$/, "~~")).sort();

