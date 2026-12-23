// npx tsx tools/journal-notes-import.ts <ANNOTATIONS.md>    writes src/ui/journal-notes-data.ts
//
// VYSE's notes on the journal murals are written as a Markdown document (the comprehension specialist's
// ANNOTATIONS.md); this turns it into the data the game draws (src/ui/journal-notes.ts), every line through tk() with
// a note for translators. Re-run it whenever the document changes; never edit the output by hand. Where a note goes
// on its panel is worked out when it is drawn, so the document only says what it says and what it points at.
//
// What it reads (anything else is commentary and skipped):
//   ## Plate titles         a table: | <spread> (...) | **title** | subtitle |
//   ## Stage labels         a table: | IIII | **Stage four.** The rest. |   and a line: The light spread's ... heads get "a", "b", ...
//   ### Layer labels        a table: | 1 (bottom) | **label** |            (bottom to top)
//   ### <id>: <title> **[KEY]** | *[useful]*   a panel (its tier after the title); under it bullets:
//       - n1: "text" → `anchor` (0.55, 0.38)      an ink note with an arrow to that named point (or that fraction of the panel)
//       - n2: "text" margin                        a note with no arrow ("- n3 (margin): "text"" too)
//       - Later (when <id> fills): "text"          a later addition, written once that other panel is filled
//   | Id | Title | Caption | Anchor |   a jottings table: obvious panels, a title and one caption each, with `anchor` (x, y)
//   ### page: spread N (left), after <id>    a page note: VYSE's account, then `when: <id>` and the paragraph on "> " lines
//   ## Front page          "title: <title>" and a table | picture | truth |: the notebook's first page (picture: a
//                          panel id, shown as a small copy, or a Key page icon name)
//   ### Dormant             bullets "- <id>: "text"" (or a table | <id> | "text" |): a panel's note with no title
//   ## Page notes           bullets: - spread <n>, <where>[, when <id>][, slip]: "text"
//                           where: echo (the stack's empty half-courses: echo, nature), margin-left, margin-right,
//                           foot-left, foot-right, or x,y,w in book units
//   Inside the stack's section, "- **PULSES ribbon:** "..."" and "- **Left margin** ...: "..."" become page notes too.
import { readFileSync, writeFileSync } from "node:fs";

const src = process.argv[2];
if (!src) { console.error("usage: npx tsx tools/journal-notes-import.ts <ANNOTATIONS.md>"); process.exit(1); }
const md = readFileSync(src, "utf8").replace(/\r\n/g, "\n").split("\n");

const plates: { spread: number; title: string; sub?: string }[] = [];
const stages: Record<number, string> = {};
let lightSteps: string[] = [];
const layers: string[] = [];
/** The front page, "How the world works": its title, and a few short truths each with a picture (a panel id to show a
 *  small copy of, or one of the Key page's icons). */
let frontTitle = "How the world works";
const front: { pic: string; text: string }[] = [];
interface Note { text: string; at?: string | [number, number]; fb?: [number, number]; margin?: boolean; when?: string }
const panels = new Map<string, { title?: string; tier?: string; notes: Note[] }>();
const pageNotes: { spread: number; where: string | [number, number, number]; text: string; when?: string; slip?: boolean; after?: string }[] = [];
/** A page note being read: its heading has been seen, its paragraph comes on "> " lines. */
let account: { spread: number; side: string; after: string; when?: string; text: string } | null = null;
const endAccount = () => { if (account?.text) pageNotes.push({ spread: account.spread, where: "account", text: account.text.trim(), when: account.when ?? account.after, after: account.after }); account = null; };
const plain = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|[^*])\*([^*]+)\*/g, "$1$2");

const bold = (s: string) => s.replace(/\*\*/g, "").trim();
const cells = (l: string) => l.split("|").slice(1, -1).map((c) => c.trim());
const quoted = (s: string) => { const m = /"(.*)"/.exec(s); return m ? m[1] : undefined; };

let h2 = "", panel = "", stack = false;
for (const raw of md) {
  const l = raw.trimEnd();
  let m: RegExpExecArray | null;
  if ((m = /^#{2,3} /.exec(l))) endAccount();
  if ((m = /^### page: spread (\d+) \(([^)]*)\),\s*after ([a-z]+\.[A-Za-z0-9.]+)/.exec(l))) { account = { spread: +m[1], side: m[2], after: m[3], text: "" }; panel = ""; continue; }
  if (account) {
    if ((m = /^`when:\s*([a-z]+\.[A-Za-z0-9.]+)`/.exec(l))) account.when = m[1];
    else if (l.startsWith(">")) account.text += " " + plain(l.replace(/^>\s?/, ""));
    continue;
  }
  if ((m = /^## (.*)$/.exec(l))) { h2 = m[1]; panel = ""; stack = /which word wins|stack/i.test(h2); continue; }
  if ((m = /^### (.*)$/.exec(l))) {
    const head = m[1];
    const pm = /^([a-z]+\.[A-Za-z0-9.]+):\s*(.*)$/.exec(head);
    if (pm) {
      // the tier rides after the title: **[KEY]**, *[useful]* or *[obvious: why]* (an authoring note: never shown)
      const tier = /\[KEY\]/.test(pm[2]) ? "key" : /\[useful\]/i.test(pm[2]) ? "useful" : /\[obvious\b/i.test(pm[2]) ? "obvious" : undefined;
      const title = pm[2].replace(/\s*\*{1,2}\[(KEY|useful|obvious)\b[^\]]*\]\*{1,2}\s*$/i, "").replace(/\.\s*$/, "").trim();
      panel = pm[1]; panels.set(panel, { title: title || undefined, tier, notes: panels.get(panel)?.notes ?? [] });
    }
    else panel = /^dormant/i.test(head) ? "#dormant" : /^layer labels/i.test(head) ? "#layers" : "";
    continue;
  }
  // ---- the front page: "title: ..." and a table | picture | truth | (a header row naming "Picture" is skipped)
  if (/^front page/i.test(h2)) {
    if ((m = /^title:\s*(.+)$/i.exec(l))) frontTitle = bold(m[1]);
    else if (l.startsWith("|") && !/^\|[\s|:-]+\|$/.test(l)) { const c = cells(l); if (c.length >= 2 && !/^picture$/i.test(c[0])) front.push({ pic: c[0].replace(/`/g, "").trim(), text: plain(c[1]) }); }
    continue;
  }
  // ---- tables
  if (l.startsWith("|") && !/^\|[\s|:-]+\|$/.test(l)) {
    const c = cells(l);
    if (/^plate titles/i.test(h2) && /^\d+/.test(c[0])) plates.push({ spread: parseInt(c[0]), title: bold(c[1]), sub: c[2] ? bold(c[2]) : undefined });
    else if (/^stage labels/i.test(h2) && /^I+$/.test(c[0])) stages[c[0].length] = bold(c[1]);
    else if (panel === "#layers" && /^\d+/.test(c[0])) layers[parseInt(c[0]) - 1] = bold(c[1]);
    // a jottings table: | id | title | "caption" | `anchor` (x, y) |
    else if (/^[a-z]+\.[A-Za-z0-9.]+$/.test(c[0]) && c.length >= 3 && quoted(c[2]) !== undefined) {
      const n: Note = { text: quoted(c[2])! }, am = /`([^`]+)`\s*\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/.exec(c[3] ?? "");
      if (am) { n.at = am[1]; n.fb = [+am[2], +am[3]]; } else n.margin = true;
      panels.set(c[0], { title: bold(c[1]) || undefined, tier: "obvious", notes: [n] });
    }
    else if ((panel === "#dormant" || /dormant/i.test(h2)) && /^[a-z]+\.[A-Za-z0-9.]+$/.test(c[0]) && quoted(c[1])) panels.set(c[0], { notes: [{ text: quoted(c[1])!, margin: true }] });
    continue;
  }
  if (/^stage labels/i.test(h2) && /heads get/.test(l)) { lightSteps = [...l.matchAll(/"([^"]+)"/g)].map((q) => q[1]); continue; }
  if (/^page notes/i.test(h2) && (m = /^- spread (\d+),\s*([^:"]+?):\s*"(.*)"\s*$/.exec(l))) {
    const opts = m[2].split(",").map((s) => s.trim());
    const xyw = opts.slice(0, 3).every((s) => /^-?\d+(\.\d+)?$/.test(s)) ? (opts.splice(0, 3).map(Number) as [number, number, number]) : opts.shift()!;
    const when = opts.find((o) => o.startsWith("when "))?.slice(5).trim();
    pageNotes.push({ spread: +m[1], where: xyw, text: m[3], when, slip: opts.includes("slip") || undefined });
    continue;
  }
  if (stack && (m = /^- \*\*PULSES ribbon:\*\*\s*"(.*)"/.exec(l))) { pageNotes.push({ spread: 3, where: "echo", text: m[1], when: "grammar.pulseIs" }); continue; }
  if (stack && /^- \*\*Left margin\*\*/.test(l) && quoted(l)) { pageNotes.push({ spread: 3, where: "margin-left", text: bold(quoted(l)!), when: "grammar.nature" }); continue; }
  if (!panel || panel === "#layers") continue;
  // ---- a panel's notes
  if (panel === "#dormant" && (m = /^- ([a-z]+\.[A-Za-z0-9.]+):\s*"(.*)"\s*$/.exec(l))) { panels.set(m[1], { notes: [{ text: m[2], margin: true }] }); continue; }
  const p = panels.get(panel);
  if (!p) continue;
  if ((m = /^- Later \(when ([a-z]+\.[A-Za-z0-9.]+) fills\):\s*"(.*)"\s*$/.exec(l))) { p.notes.push({ text: m[2], margin: true, when: m[1] }); continue; }
  if ((m = /^- n\d+(?: \((margin)\))?:\s*"(.*)"\s*(.*)$/.exec(l))) {
    const [, marg, text, rest] = m;
    const n: Note = { text };
    const am = /→\s*`([^`]+)`\s*\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/.exec(rest), fm = /→\s*\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/.exec(rest);
    if (am) { n.at = am[1]; n.fb = [+am[2], +am[3]]; }
    else if (fm) n.at = [+fm[1], +fm[2]];
    if (marg || /\bmargin\b/.test(rest) || !n.at) n.margin = true;
    p.notes.push(n);
  }
}

endAccount();
// ---------------------------------------------------------------------------------------------------- write
const J = (s: string) => JSON.stringify(s);
const out: string[] = [];
out.push(`// GENERATED by tools/journal-notes-import.ts from ${src.replace(/\\/g, "/").split("/").pop()}: do not edit by hand; edit the document and run the tool again.`);
out.push(`// VYSE's notes on his copies of the temple murals (src/ui/journal-notes.ts draws them).`);
out.push(`import { tk } from "../i18n";`);
out.push(`import type { PanelNotes, PageNote } from "./journal-notes";`);
out.push(``);
out.push(`/** Each spread's plate: a title on a slip over the left page's frieze, and a line under it. */`);
out.push(`// i18n-all: VYSE's notebook (1837): the title he gave his copy of one temple mural (a "plate", as in a book of engravings), and a line under it; dry Victorian voice. Keep {…} [colour VERB] and <…> tokens exactly`);
out.push(`export const PLATES: Record<number, { title: string; sub?: string }> = {`);
for (const p of plates) out.push(`  ${p.spread}: { title: tk(${J(p.title)})${p.sub ? `, sub: tk(${J(p.sub)})` : ""} },`);
out.push(`};`);
out.push(``);
out.push(`/** Beside each stage's stroke-stela, up the page's outer margin: the stage of the turn (1 to 7). */`);
out.push(`// i18n-all: VYSE's notebook: the label beside one of the seven stages of a turn in the temple murals ("Stage two." then what happens at it). Keep {…} tokens exactly; the first sentence is shown alone where space is short`);
out.push(`export const STAGES: Record<number, string> = {`);
for (const [k, v] of Object.entries(stages)) out.push(`  ${k}: tk(${J(v)}),`);
out.push(`};`);
out.push(``);
out.push(`/** The light spread's heads, in the order the light is read. */`);
out.push(`// i18n-all: VYSE's notebook: a short label beside one step of how the light is read, in order (first darkness, then lamps, then the burning Eye, then the crystals, last the shadows); lower case, a few words`);
out.push(`export const LIGHT_STEPS: string[] = [`);
for (const v of lightSteps) out.push(`  tk(${J(v)}),`);
out.push(`];`);
out.push(``);
out.push(`/** The stack's layers, bottom to top, on slips beside each course. */`);
out.push(`// i18n-all: VYSE's notebook: the label of one layer of the "pyramid of words" (later layers win), on a small slip; keep [colour VERB] and {…} tokens exactly`);
out.push(`export const LAYERS: string[] = [`);
for (const v of layers) out.push(`  tk(${J(v ?? "")}),`);
out.push(`];`);
out.push(``);
out.push(`/** Each panel: its title slip and his notes, in writing order. */`);
out.push(`// i18n-all: VYSE's notes beside his copies of the temple murals: a plain explanation of one rule of the world, in the voice of a dry Victorian gentleman (1837). Keep {…}, […] and <…> tokens exactly (you may move them within the sentence); they become a hieroglyph with its name, a coloured verb, or a noun word. ~~…~~ is a word he crossed out: keep it, with a correction after it. Keep it about as short as the English: it is written in a small space`);
out.push(`export const NOTES: Record<string, PanelNotes> = {`);
for (const [id, p] of panels) {
  const ctx = `journal panel ${id}` + (p.title ? `, titled "${p.title}"` : "");
  out.push(`  ${J(id)}: {`);
  if (p.title) out.push(`    title: tk(${J(p.title)}), // i18n: the short title slip of ${ctx.replace(/,.*/, "")}`);
  if (p.tier) out.push(`    tier: ${J(p.tier)},`);
  out.push(`    notes: [`);
  for (const n of p.notes) {
    const f = [`text: tk(${J(n.text)})`];
    if (n.at) f.push(`at: ${typeof n.at === "string" ? J(n.at) : JSON.stringify(n.at)}`);
    if (n.fb) f.push(`fb: ${JSON.stringify(n.fb)}`);
    if (n.margin) f.push(`margin: true`);
    if (n.when) f.push(`when: ${J(n.when)}`);
    out.push(`      { ${f.join(", ")} }, // i18n: ${ctx}${n.when ? `; added later, once ${n.when} is seen` : ""}`);
  }
  out.push(`    ],`);
  out.push(`  },`);
}
out.push(`};`);
out.push(``);
out.push(`/** His longer plain paragraphs: his account of each plate, written once its panel is filled. after: the panel it follows. */`);
out.push(`// i18n-all: VYSE's notebook: a longer plain paragraph he wrote on the page beside the temple murals, explaining how the world works (dry Victorian voice, 1837). Keep {…}, […] and <…> tokens exactly; no line breaks, it is wrapped to fit`);
out.push(`/** The front page, before the Key: the few truths a player needs first, each with its picture (a panel id or a Key icon). */`);
out.push(`// i18n-all: VYSE's notebook, its front page "How the world works": a few short plain truths about how the game's rooms behave, each beside a small picture. Keep {…} [colour VERB] and <…> tokens exactly`);
out.push(`export const FRONT_TITLE = tk(${J(frontTitle)});`);
out.push(`export const FRONT: { pic: string; text: string }[] = [`);
for (const f of front) out.push(`  { pic: ${J(f.pic)}, text: tk(${J(f.text)}) },`);
out.push(`];`);
out.push(``);
out.push(`export const IMPORTED_PAGE_NOTES: PageNote[] = [`);
for (const p of pageNotes) out.push(`  { spread: ${p.spread}, where: ${JSON.stringify(p.where)}, text: tk(${J(p.text)})${p.when ? `, when: ${J(p.when)}` : ""}${p.slip ? ", slip: true" : ""}${p.after ? `, after: ${J(p.after)}` : ""} },`);
out.push(`];`);
writeFileSync("src/ui/journal-notes-data.ts", out.join("\n") + "\n");
const nNotes = [...panels.values()].reduce((a, p) => a + p.notes.length, 0);
console.log(`src/ui/journal-notes-data.ts: front page ${front.length} truths, ${plates.length} plates, ${Object.keys(stages).length} stages, ${lightSteps.length} light steps, ${layers.length} layers, ${panels.size} panels with ${nNotes} notes, ${pageNotes.length} page notes`);
