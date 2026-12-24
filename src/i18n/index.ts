// Languages. Every line the player reads goes through t(): the English text is its own key, and each language is
// a table from English to its own words (src/i18n/<code>.ts). A line a table lacks stays in English.
//
//   t("Return to map")
//   t("{n} more open the stair", { n: 3 })      placeholders in braces keep their names in every language
//
// A translation may vary with a number, in ICU's plural form; the categories are those of Intl.PluralRules for
// the language (one, few, many, other ...), "=0" style exact matches come first, and # stands for the number:
//
//   "lit in {n} moves"  ->  "пройдено за {n, plural, one {# ход} few {# хода} many {# ходов} other {# хода}}"
//
// The list of every key, with notes for translators, is src/i18n/catalog.json (made by tools/i18n-catalog.mts).
// ?lang=xx (in development only) shows every catalogued line in a stretched pseudo-language, to find lines that
// were missed: anything still in plain English is not going through t(), or is missing from the catalogue.
import { save } from "../save";
import { setFontFallback } from "../render/theme";
import de from "./de";
import es from "./es";
import fr from "./fr";
import it from "./it";
import ja from "./ja";
import ko from "./ko";
import pt from "./pt";
import ru from "./ru";
import zh from "./zh";

export type Table = Record<string, string>;

/** The languages, each named in itself. */
export const LANGS: { code: string; name: string }[] = [
  { code: "en", name: "English" },
  { code: "es", name: "Español" },
  { code: "fr", name: "Français" },
  { code: "de", name: "Deutsch" },
  { code: "it", name: "Italiano" },
  { code: "pt", name: "Português (Brasil)" },
  { code: "ru", name: "Русский" },
  { code: "ja", name: "日本語" },
  { code: "ko", name: "한국어" },
  { code: "zh", name: "简体中文" },
];

const TABLES: Record<string, Table> = { de, es, fr, it, ja, ko, pt, ru, zh };

/** The browser's own language, if the game speaks it. */
function detect(): string {
  const want = typeof navigator === "undefined" ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const w of want) {
    const code = (w ?? "").toLowerCase().split("-")[0];
    if (LANGS.some((l) => l.code === code)) return code;
  }
  return "en";
}

// ---------------------------------------------------------------- the pseudo-language (development only)

// xx: accented Latin; xxr: Cyrillic letters (for the Russian fonts); xxj: katakana without spaces (for Chinese,
// Japanese and Korean: fonts, no letter-spacing, line breaks without spaces)
const PSEUDO_AS = !!import.meta.env?.DEV && typeof location !== "undefined" ? new URLSearchParams(location.search).get("lang") ?? "" : "";
const PSEUDO = ["xx", "xxr", "xxj"].includes(PSEUDO_AS) ? PSEUDO_AS : "";
let catalogue: Record<string, string> | null = null;
if (PSEUDO) import("./catalog.json").then((m) => (catalogue = m.default as Record<string, string>));
const ACCENT: Record<string, string> = {
  a: "à", b: "ƀ", c: "ç", d: "đ", e: "é", f: "ƒ", g: "ĝ", h: "ħ", i: "î", j: "ĵ", k: "ķ", l: "ŀ", m: "ɱ", n: "ñ", o: "ö", p: "þ", q: "ʠ",
  r: "ŕ", s: "š", t: "ŧ", u: "ü", v: "ṽ", w: "ŵ", x: "ẋ", y: "ý", z: "ž",
  A: "À", B: "Ɓ", C: "Ç", D: "Đ", E: "É", F: "Ƒ", G: "Ĝ", H: "Ħ", I: "Î", J: "Ĵ", K: "Ķ", L: "Ŀ", M: "Ṁ", N: "Ñ", O: "Ö", P: "Þ", Q: "Ǫ",
  R: "Ŕ", S: "Š", T: "Ŧ", U: "Ü", V: "Ṽ", W: "Ŵ", X: "Ẋ", Y: "Ý", Z: "Ž",
};
const CYR = "абцдефгхийклмнопярстуввхыз", KANA = "アビシデエフギハイジカルマナオピクロスタウヴワザヤズ";
const letter = (ch: string) => {
  const lo = ch.toLowerCase(), i = lo.charCodeAt(0) - 97;
  if (i < 0 || i > 25 || lo === ch.toUpperCase()) return ch;
  if (PSEUDO === "xxr") return ch === lo ? CYR[i] : CYR[i].toUpperCase();
  if (PSEUDO === "xxj") return KANA[i];
  return ACCENT[ch] ?? ch;
};
/** A line made strange but readable, about a third longer, with its placeholders left alone. */
function pseudo(en: string): string {
  const out = en.split(/(\{[^{}]*\})/).map((p, i) => (i % 2 ? p : [...p].map(letter).join(""))).join("");
  const pad = Math.max(1, Math.round(en.length * 0.35));
  const filler = PSEUDO === "xxr" ? "лорем ипсум долор сит амет " : PSEUDO === "xxj" ? "ロレムイプスムドロルシタメト" : "ŀöŕéɱ îþšüɱ đöŀöŕ šîŧ àɱéŧ ";
  const said = "⟦" + out + " " + filler.repeat(Math.ceil(pad / filler.length)).slice(0, pad).trim() + "⟧";
  // Japanese and Chinese have no spaces between words
  return PSEUDO === "xxj" ? said.replace(/ (?![^{]*\})/g, "") : said;
}

// ---------------------------------------------------------------- the language in use

/** The language in use: the player's choice, or else the browser's. */
export function lang(): string {
  if (PSEUDO) return PSEUDO === "xxr" ? "ru" : PSEUDO === "xxj" ? "ja" : "en";
  return save.lang && LANGS.some((l) => l.code === save.lang) ? save.lang : detect();
}

/** Scripts without capital letters or wide letter-spacing: Chinese, Japanese, Korean. */
export const wide = () => ["ja", "ko", "zh"].includes(lang());

/** Letters of the scripts that are set without letter-spacing: kana, CJK ideographs, Hangul, full-width forms. */
export const CJK = /[\u1100-\u11ff\u3000-\u30ff\u3130-\u318f\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;

let fontsFor = "";
/** Points the font stacks at faces that have the language's letters (Cinzel has Latin only). */
function fonts() {
  const l = lang();
  if (l === fontsFor) return;
  fontsFor = l;
  // the serif faces each script reads best in, where the system has them; the sans faces only as a last resort
  const FB: Record<string, string> = {
    ja: '"Noto Serif JP", "Yu Mincho", "YuMincho", "Hiragino Mincho ProN", "MS Mincho", "Meiryo", ',
    ko: '"Noto Serif KR", "Batang", "AppleMyungjo", "Nanum Myeongjo", "Malgun Gothic", ',
    zh: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "SimSun", "Microsoft YaHei", ',
  };
  // Cormorant Garamond (loaded with the game) carries Cyrillic, so Russian falls back to it ahead of anything else
  setFontFallback('"Cormorant Garamond", "Noto Serif", ' + (FB[l] ?? '"Noto Serif SC", "Yu Mincho", "Batang", "SimSun", "Microsoft YaHei", "Malgun Gothic", "Meiryo", '));
  if (typeof document !== "undefined") document.documentElement.lang = l === "zh" ? "zh-Hans" : l === "pt" ? "pt-BR" : l;
}

/** The ICU plural form "{n, plural, one {# move} other {# moves}}", chosen for the number in vars. */
function plurals(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+),\s*plural,\s*((?:[^{}]|\{[^{}]*\})*)\}/g, (m, k, body: string) => {
    const n = Number(vars[k]);
    if (!(k in vars) || Number.isNaN(n)) return m;
    const cases = new Map<string, string>();
    for (const c of body.matchAll(/(=\d+|\w+)\s*\{([^{}]*)\}/g)) cases.set(c[1], c[2]);
    let cat = "other";
    try { cat = new Intl.PluralRules(lang()).select(n); } catch { /* "other" */ }
    const pick = cases.get("=" + n) ?? cases.get(cat) ?? cases.get("other") ?? "";
    return pick.replace(/#/g, String(n));
  });
}

/** A line in the player's language. */
export function t(en: string, vars?: Record<string, string | number>): string {
  fonts();
  let out: string;
  if (PSEUDO) out = catalogue && en in catalogue ? pseudo(en) : en;
  else {
    const table = TABLES[lang()];
    out = (table && table[en]) || en;
  }
  if (vars) {
    if (out.includes("plural")) out = plurals(out, vars);
    out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  }
  return out;
}

/** A line in every language the game has (for keeping a menu line one width whatever the language). */
export function everyLang(en: string, vars?: Record<string, string | number>): string[] {
  return [en, ...LANGS.map((l) => (TABLES[l.code] && TABLES[l.code][en]) || en)].map((s) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s));
}

/** Marks a line for the catalogue without translating it yet: for lists made before the language is known.
 *  Pass the value through t() where it is drawn. */
export const tk = (en: string) => en;

/** Upper case, in the player's language. */
export const upper = (s: string) => s.toLocaleUpperCase(lang());
/** Lower case, in the player's language. */
export const lower = (s: string) => s.toLocaleLowerCase(lang());

/** Names joined as a list: "A", "A and B", "A, B and C" (each name already translated). */
export function andList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  let out = names[names.length - 1];
  // i18n: two room names joined; longer lists are made of it again: A and (B and C)
  for (let i = names.length - 2; i >= 0; i--) out = t("{a} and {b}", { a: names[i], b: out });
  return out;
}
