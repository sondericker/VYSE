// npx tsx tools/i18n-catalog.mts            write src/i18n/catalog.json: every line the player reads, with a note on where
// npx tsx tools/i18n-catalog.mts --check    also list, per language, the keys its table lacks and keys it has that no longer exist
//
// It collects the literal argument of every t("...") and tk("...") call in src/ (and tl("..."), the name t() goes by
// in files where t is the time), backquoted lines too as long as they have no ${}, and every room's name and hint,
// and every floor's name and blurb. A comment "// i18n: ..." on the line before a call (or at the end of its line)
// adds its words to the note, for lines whose place alone does not say what they are; "// i18n-all: ..." does the
// same for every call in the declaration below it.
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { ALL_LEVELS, TIERS } from "../src/levels/index";

const root = "src";
const files: string[] = [];
const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (f !== "i18n") walk(p); } else if (p.endsWith(".ts")) files.push(p); } };
files.push(join(root, "i18n", "index.ts"));
walk(root);

const cat: Record<string, string> = {};
const add = (k: string, note: string) => { if (!(k in cat)) cat[k] = note; else if (!cat[k].includes(note)) cat[k] += "; " + note; };
const unq = (q: string, s: string) => (q === "`" ? s : JSON.parse(q + s + q));
const re = /\bt[kl]?\(\s*(["'`])((?:\\.|(?!\1)[^])*?)\1/g;
for (const f of files) {
  const src = readFileSync(f, "utf8").replace(/\r\n/g, "\n"), all = src.split("\n");
  // "// i18n-all: ..." notes every call from there to the end of the declaration that follows it (the first line after
  // it that closes at the left margin: "];", "};" or ")")
  const region: (string | undefined)[] = [];
  all.forEach((l, i) => {
    const m = /^\s*\/\/\s*i18n-all:\s*(.*)$/.exec(l);
    if (!m) return;
    for (let j = i + 1; j < all.length; j++) { region[j + 1] = m[1].trim(); if (j > i + 1 && /^[\]})]/.test(all[j])) break; }
  });
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m[1] === "`" && m[2].includes("${")) { console.warn(`${f}: t() with \${} in a backquoted line, use {name} placeholders: ${m[2]}`); continue; }
    const q = m[1] === "'" ? '"' : m[1];
    const lines = src.slice(0, m.index).split("\n"), line = lines.length;
    // the examples in comments are not lines of the game
    if (/^\s*(\/\/|\*)/.test(all[line - 1] ?? "")) continue;
    // a note for translators: "// i18n: ..." on the line before, or at the end of the line itself
    const before = lines[line - 2] ?? "", here = all[line - 1] ?? "";
    // what a menu's own lines are can be read from the code around them
    const lead = src.slice(src.lastIndexOf("\n", m.index) + 1, m.index);
    const kind = /label:\s*$/.test(lead) ? "a line of a menu, shown in capitals" : /(volume|flag)\(\s*$/.test(lead) ? "a setting in a menu, shown in capitals; its value (On / Off, or a bar) sits beside it"
      : /(show\(|new Menu\(\[\],\s*|\],\s*)$/.test(lead) ? "the heading of a menu page, shown in capitals" : undefined;
    // a line's own note adds to its declaration's "i18n-all" note rather than replacing it
    const said = [/\/\/\s*i18n:\s*(.*)$/.exec(here)?.[1] ?? /^\s*\/\/\s*i18n:\s*(.*)$/.exec(before)?.[1], region[line], kind].filter(Boolean).join("; ") || undefined;
    add(unq(q, q === '"' ? m[2].replace(/\\'/g, "'") : m[2]), `${relative(".", f).replace(/\\/g, "/")}:${line}` + (said ? ` (${said.trim()})` : ""));
  }
}
for (const t of TIERS) { add(t.name, `floor ${t.n} name`); add(t.blurb, `floor ${t.n} description on the map`); }
for (const d of ALL_LEVELS) { add(d.name, `room ${d.id} name (a title)`); if (d.hint) add(d.hint, `room ${d.id} hint (a line of advice under the title; keep it short and as cryptic as the English)`); }

writeFileSync("src/i18n/catalog.json", JSON.stringify(cat, null, 1) + "\n");
console.log(`${Object.keys(cat).length} lines in src/i18n/catalog.json`);

if (process.argv.includes("--check")) {
  for (const code of ["de", "es", "fr", "it", "ja", "ko", "pt", "ru", "zh"]) {
    const table = (await import(`../src/i18n/${code}.ts`)).default as Record<string, string>;
    const missing = Object.keys(cat).filter((k) => !(k in table));
    const stale = Object.keys(table).filter((k) => !(k in cat));
    const holes = Object.entries(table).filter(([k, v]) => {
      // a placeholder may also stand as the number of a plural form: {n, plural, one {...} other {...}}
      const names = (s: string) => [...new Set([...s.matchAll(/\{(\w+)(?=\}|,\s*plural\b)/g)].map((m) => m[1]))].sort().join();
      const want = names(k), got = names(v);
      return want !== got;
    }).map(([k]) => k);
    console.log(`${code}: ${Object.keys(table).length - stale.length}/${Object.keys(cat).length}, missing ${missing.length}, stale ${stale.length}, placeholder mismatches ${holes.length}`);
    if (process.argv.includes("--verbose")) for (const k of [...missing.map((k) => "  missing: " + k), ...stale.map((k) => "  stale: " + k), ...holes.map((k) => "  placeholders: " + k)]) console.log(k);
  }
}
