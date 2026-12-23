// The controls: every action, what it is bound to on the keyboard and on a controller, and the names printed for them.
// Scenes never see the keys themselves. Each action speaks with one fixed code ("KeyD" walks right, "Enter" chooses),
// and the bindings say which keys and buttons send it, so a scene keeps working whatever the player has rebound.
import { save, storeSave } from "./save";
import { t, tk } from "./i18n";

export type Device = "keys" | "pad";
/** Walking happens on the hexes of a chamber; menus are everything else. "both" holds everywhere. */
export type Ctx = "walk" | "menu" | "both";
export interface Action {
  id: string;
  label: string;
  ctx: Ctx;
  /** What the scenes are sent. */
  code: string;
  keys: string[];
  /** Button indices, as "b0"; two held together as "b12+b14". */
  pad: string[];
  group: string;
  /** One of the six ways (or the zigzag up and down): on a controller these settle like the d-pad. */
  way?: boolean;
  /** Fires once, however long it is held. */
  once?: boolean;
}

// i18n-all: a control in the Controls list (what the key does), and the heading of its group (Walking, In a chamber, Menus). Up-left etc. are the six hex directions; "Straight up" zigzags up a column
export const ACTIONS: Action[] = [
  { id: "nw", label: tk("Up-left"), ctx: "walk", code: "KeyQ", keys: ["KeyQ", "Numpad7"], pad: ["b12+b14"], group: tk("Walking"), way: true },
  { id: "ne", label: tk("Up-right"), ctx: "walk", code: "KeyE", keys: ["KeyE", "Numpad9"], pad: ["b12+b15"], group: tk("Walking"), way: true },
  { id: "w", label: tk("Left"), ctx: "walk", code: "KeyA", keys: ["KeyA", "ArrowLeft", "Numpad4"], pad: ["b14"], group: tk("Walking"), way: true },
  { id: "e", label: tk("Right"), ctx: "walk", code: "KeyD", keys: ["KeyD", "ArrowRight", "Numpad6"], pad: ["b15"], group: tk("Walking"), way: true },
  { id: "sw", label: tk("Down-left"), ctx: "walk", code: "KeyZ", keys: ["KeyZ", "Numpad1"], pad: ["b13+b14"], group: tk("Walking"), way: true },
  { id: "se", label: tk("Down-right"), ctx: "walk", code: "KeyX", keys: ["KeyX", "Numpad3"], pad: ["b13+b15"], group: tk("Walking"), way: true },
  { id: "up", label: tk("Straight up"), ctx: "walk", code: "ArrowUp", keys: ["KeyW", "ArrowUp", "Numpad8"], pad: [], group: tk("Walking"), way: true },
  { id: "down", label: tk("Straight down"), ctx: "walk", code: "ArrowDown", keys: ["KeyS", "ArrowDown", "Numpad2"], pad: [], group: tk("Walking"), way: true },

  { id: "wait", label: tk("Wait a turn"), ctx: "walk", code: "Space", keys: ["Space", "Numpad5"], pad: ["b2"], group: tk("In a chamber") },
  { id: "undo", label: tk("Undo"), ctx: "walk", code: "KeyU", keys: ["KeyU", "Backspace"], pad: ["b1"], group: tk("In a chamber") },
  { id: "redo", label: tk("Redo"), ctx: "walk", code: "KeyY", keys: ["KeyY"], pad: ["b0"], group: tk("In a chamber") },
  { id: "restart", label: tk("Restart"), ctx: "walk", code: "KeyR", keys: ["KeyR"], pad: ["b3"], group: tk("In a chamber"), once: true },
  { id: "examine", label: tk("Examine what he faces"), ctx: "walk", code: "Examine", keys: ["Tab"], pad: ["b5"], group: tk("In a chamber"), once: true },
  { id: "notebook", label: tk("Notebook (also on the map)"), ctx: "both", code: "KeyN", keys: ["KeyN"], pad: ["b4", "b8"], group: tk("In a chamber"), once: true },
  { id: "pause", label: tk("Menu"), ctx: "walk", code: "Escape", keys: ["Escape"], pad: ["b9"], group: tk("In a chamber"), once: true },

  { id: "mup", label: tk("Up"), ctx: "menu", code: "ArrowUp", keys: ["ArrowUp", "KeyW", "Numpad8"], pad: ["b12"], group: tk("Menus") },
  { id: "mdown", label: tk("Down"), ctx: "menu", code: "ArrowDown", keys: ["ArrowDown", "KeyS", "Numpad2"], pad: ["b13"], group: tk("Menus") },
  { id: "mleft", label: tk("Left"), ctx: "menu", code: "ArrowLeft", keys: ["ArrowLeft", "KeyA", "Numpad4"], pad: ["b14"], group: tk("Menus") },
  { id: "mright", label: tk("Right"), ctx: "menu", code: "ArrowRight", keys: ["ArrowRight", "KeyD", "Numpad6"], pad: ["b15"], group: tk("Menus") },
  { id: "confirm", label: tk("Choose"), ctx: "menu", code: "Enter", keys: ["Enter", "Space", "NumpadEnter", "Numpad5"], pad: ["b0", "b2"], group: tk("Menus"), once: true },
  { id: "back", label: tk("Back"), ctx: "menu", code: "Escape", keys: ["Escape"], pad: ["b1", "b9"], group: tk("Menus"), once: true },
  { id: "page", label: tk("Next notebook page"), ctx: "menu", code: "PageDown", keys: ["Tab", "PageDown"], pad: ["b5"], group: tk("Menus"), once: true },
  { id: "pageback", label: tk("Previous notebook page"), ctx: "menu", code: "PageUp", keys: ["PageUp"], pad: ["b4"], group: tk("Menus"), once: true },
  { id: "clear", label: tk("Clear a binding"), ctx: "menu", code: "Clear", keys: ["Delete", "Backspace"], pad: ["b3"], group: tk("Menus"), once: true },
  { id: "notes", label: tk("Notebook murals: notes on or off"), ctx: "menu", code: "Notes", keys: ["KeyH"], pad: ["b11"], group: tk("Menus"), once: true },
  { id: "zoomin", label: tk("Notebook murals: zoom in"), ctx: "menu", code: "ZoomIn", keys: ["Equal", "NumpadAdd"], pad: ["b7"], group: tk("Menus") },
  { id: "zoomout", label: tk("Notebook murals: zoom out"), ctx: "menu", code: "ZoomOut", keys: ["Minus", "NumpadSubtract"], pad: ["b6"], group: tk("Menus") },
  { id: "full", label: tk("Full screen"), ctx: "both", code: "Fullscreen", keys: ["KeyF"], pad: [], group: tk("Menus"), once: true },
];
export const ACTION: Record<string, Action> = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));
/** The most bindings one action can hold. */
export const MAX = 4;
/** Without these a controller could not get around the menus, or out of a chamber. */
const ESSENTIAL = ["confirm", "back", "pause"];
/** What is said when a key is about to be taken from one of them: whole lines, as each language words them its own way. */
// i18n-all: refusal in the Controls list: {key} (a key or button name) is the last key left for "choose", "back" or "menu"
const ONLY_WAY: Record<string, string> = {
  confirm: tk("{key} is the only way to choose: give it another first"),
  back: tk("{key} is the only way to back: give it another first"),
  pause: tk("{key} is the only way to menu: give it another first"),
};

/** The back buttons, as the four slants they walk when that is turned on. */
// i18n-all: a controller's back buttons (grip paddles; a Steam Deck's L4 R4 L5 R5), each as: its full name; its short name in the list (a direction); its name inside a sentence, in lower case
export const PADDLES = [
  { id: "nw", label: tk("Back button up-left"), side: tk("Up-left"), low: tk("back button up-left"), way: "nw", deck: "L4" },
  { id: "ne", label: tk("Back button up-right"), side: tk("Up-right"), low: tk("back button up-right"), way: "ne", deck: "R4" },
  { id: "sw", label: tk("Back button down-left"), side: tk("Down-left"), low: tk("back button down-left"), way: "sw", deck: "L5" },
  { id: "se", label: tk("Back button down-right"), side: tk("Down-right"), low: tk("back button down-right"), way: "se", deck: "R5" },
] as const;
export type PaddleId = (typeof PADDLES)[number]["id"];

export function binds(dev: Device, id: string): string[] {
  const saved = (dev === "keys" ? save.keys : save.pad)?.[id];
  return Array.isArray(saved) ? saved : ACTION[id][dev];
}
function setBinds(dev: Device, id: string, list: string[]) {
  const all = (dev === "keys" ? (save.keys ??= {}) : (save.pad ??= {}));
  all[id] = list.slice(0, MAX);
}
export const paddle = (id: PaddleId) => save.paddles?.[id] ?? "";
function setPaddle(id: PaddleId, b: string) { (save.paddles ??= {})[id] = b; }
export const isPad = (b: string) => /^b\d+(\+b\d+)*$/.test(b);

/** Every binding back as it came; or only the keyboard's, or only the controller's (with its back buttons). */
export function restoreDefaults(dev?: Device) {
  if (dev !== "pad") save.keys = undefined;
  if (dev !== "keys") { save.pad = undefined; save.paddles = undefined; save.backDiag = false; }
  storeSave();
}

/** Two actions clash when one key would mean both at the same moment. */
const overlap = (a: Ctx, b: Ctx) => a === b || a === "both" || b === "both";
const inCtx = (a: Action, walk: boolean) => a.ctx === "both" || a.ctx === (walk ? "walk" : "menu");

// ---------------------------------------------------------------- what the keyboard sends

/** Every key that means something somewhere: when it means nothing here it must not leak through as itself. */
function reserved(code: string) {
  for (const a of ACTIONS) if (a.code === code || a.keys.includes(code) || binds("keys", a.id).includes(code)) return true;
  return PADDLES.some((p) => paddle(p.id) === code);
}
/** The code a scene should be sent for a key, in a chamber (walk) or a menu. Keys that mean nothing here are sent
 *  as "Other:" + code, which no scene acts on but "any key" still notices; keys no action has ever used pass as they are. */
export function keyCode(code: string, walk: boolean): string {
  for (const a of ACTIONS) if (inCtx(a, walk) && binds("keys", a.id).includes(code)) return a.code;
  if (walk) {
    if (save.backDiag) for (const p of PADDLES) if (paddle(p.id) === code) return ACTION[p.way].code;
    // in a chamber the notebook and the end of a room still take the menus' "choose"
    if (binds("keys", "confirm").includes(code)) return "Enter";
  }
  return reserved(code) ? "Other:" + code : code;
}

// ---------------------------------------------------------------- what a controller sends

export interface PadRead {
  /** Codes held down now, apart from the ways. */
  held: Set<string>;
  /** The way the bindings point to, if any (a code like "KeyQ"). */
  way: string;
}
/** Reads which bindings a controller is holding. A pair of buttons beats either one alone, so the d-pad's up and left
 *  together make up-left and not left. */
export function readPad(on: (i: number) => boolean, walk: boolean): PadRead {
  const hit: { code: string; n: number; btns: number[]; way: boolean }[] = [];
  const test = (b: string, code: string, way: boolean) => {
    if (!isPad(b)) return;
    const btns = b.split("+").map((s) => +s.slice(1));
    if (btns.every(on)) hit.push({ code, n: btns.length, btns, way });
  };
  for (const a of ACTIONS) if (inCtx(a, walk)) for (const b of binds("pad", a.id)) test(b, a.code, walk && !!a.way);
  if (walk && save.backDiag) for (const p of PADDLES) test(paddle(p.id), ACTION[p.way].code, true);
  // a binding whose buttons are all part of a larger held binding gives way to it
  const live = hit.filter((h) => !hit.some((o) => o.n > h.n && h.btns.every((x) => o.btns.includes(x))));
  const held = new Set(live.filter((h) => !h.way).map((h) => h.code));
  const ways = live.filter((h) => h.way).sort((a, b) => b.n - a.n);
  return { held, way: ways[0]?.code ?? "" };
}

// ---------------------------------------------------------------- names

// i18n-all: the name printed on a keyboard key, in capitals and short (key caps are small): use the usual abbreviation in your language, or keep the English one
const KEY_NAMES: Record<string, string> = {
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Space: tk("SPACE"), Escape: "ESC", Enter: tk("ENTER"), Tab: "TAB",
  Backspace: tk("BKSP"), Delete: tk("DEL"), Insert: tk("INS"), Home: tk("HOME"), End: tk("END"), PageUp: tk("PG UP"), PageDown: tk("PG DN"),
  ShiftLeft: "L SHIFT", ShiftRight: "R SHIFT", ControlLeft: "L CTRL", ControlRight: "R CTRL", AltLeft: "L ALT", AltRight: "R ALT",
  MetaLeft: "L META", MetaRight: "R META", CapsLock: tk("CAPS"), NumpadEnter: "NUM ENTER", NumpadAdd: "NUM +", NumpadSubtract: "NUM -",
  NumpadMultiply: "NUM *", NumpadDivide: "NUM /", NumpadDecimal: "NUM .", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]",
  Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backquote: "`", ContextMenu: tk("MENU"), IntlBackslash: "\\",
};
const PAD_NAMES = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "VIEW", "MENU", "LS", "RS", "D-PAD ↑", "D-PAD ↓", "D-PAD ←", "D-PAD →", "HOME"];
const PAD_DIAG: Record<string, string> = { "12+14": "D-PAD ↖", "12+15": "D-PAD ↗", "13+14": "D-PAD ↙", "13+15": "D-PAD ↘" };
/** Whether the controller lays its buttons out in the standard way, so that they can be called by name. */
export const padInfo = { standard: true };

/** What is printed on the key cap for a binding. */
export function label(b: string): string {
  if (!b) return "";
  if (isPad(b)) {
    const n = b.split("+").map((s) => +s.slice(1)).sort((x, y) => x - y);
    // i18n: a controller button known only by its number, on a small key cap
    const name = (i: number) => (padInfo.standard && PAD_NAMES[i]) || t("BUTTON {n}", { n: i });
    if (n.length === 2 && padInfo.standard && PAD_DIAG[n.join("+")]) return PAD_DIAG[n.join("+")];
    return n.map(name).join(" + ");
  }
  if (KEY_NAMES[b]) return t(KEY_NAMES[b]);
  let m = /^Key([A-Z])$/.exec(b); if (m) return m[1];
  m = /^Digit(\d)$/.exec(b); if (m) return m[1];
  m = /^Numpad(\d)$/.exec(b); if (m) return "NUM " + m[1];
  return b.replace(/([a-z])([A-Z0-9])/g, "$1 $2").toUpperCase();
}
/** The first binding's name, for the prompts on screen; "" when there is none. */
export function first(dev: Device, id: string): string { return label(binds(dev, id)[0] ?? ""); }
/** The first binding's name, but shortened for a prompt: "D-PAD ↖" becomes "↖". */
export function short(dev: Device, id: string): string { return first(dev, id).replace(/^D-PAD /, ""); }
/** The four ways a menu moves, as one prompt: the arrows, or the four keys the player chose. */
export function arrows(): string {
  const k = ["mup", "mdown", "mleft", "mright"].map((id) => first("keys", id));
  // i18n: key cap: the four arrow keys together
  return k.join("") === "↑↓←→" ? t("ARROWS") : k.filter(Boolean).join(" ");
}

// ---------------------------------------------------------------- changing a binding

export interface Result { ok: boolean; note: string }

/** Puts binding b in slot `slot` of an action (or a back button), moving it off whatever else had it in the same
 *  place; that action gets this slot's old binding in exchange, so nothing is lost by a slip. */
export function assign(dev: Device, target: { id: string } | { paddle: PaddleId }, slot: number, b: string): Result {
  const isPaddle = "paddle" in target;
  const tctx: Ctx = isPaddle ? "walk" : ACTION[target.id].ctx;
  const own = isPaddle ? [paddle(target.paddle)].filter(Boolean) : binds(dev, target.id).slice();
  const old = own[slot] ?? "";
  if (old === b) return { ok: true, note: "" };
  const bdev: Device = isPad(b) ? "pad" : "keys";
  const name = t(isPaddle ? PADDLES.find((p) => p.id === target.paddle)!.label : ACTION[target.id].label);
  const plans: (() => void)[] = [];
  let note = "", swapped = false;
  // who else has it, where it would clash
  for (const a of ACTIONS) {
    if (!isPaddle && a.id === target.id) continue;
    if (!overlap(a.ctx, tctx)) continue;
    const list = binds(bdev, a.id);
    const i = list.indexOf(b);
    if (i < 0) continue;
    // a back button that sends the very key its slant already has is no clash: it is the same thing
    if (isPaddle && a.id === PADDLES.find((p) => p.id === target.paddle)!.way) continue;
    const next = list.slice();
    const swap = !swapped && !!old && bdev === (isPad(old) ? "pad" : "keys") && !next.includes(old);
    if (swap) { next[i] = old; swapped = true; } else next.splice(i, 1);
    if (!next.length && ESSENTIAL.includes(a.id)) return { ok: false, note: t(ONLY_WAY[a.id], { key: label(b) }) };
    plans.push(() => setBinds(bdev, a.id, next));
    // i18n: note at the foot of the Controls list after rebinding: {key} is a key or button name, {action} a control's name as in the list
    note = swap ? t("{key} swapped with {action}", { key: label(b), action: t(a.label) }) : t("{key} taken from {action}", { key: label(b), action: t(a.label) });
  }
  for (const p of PADDLES) {
    if (isPaddle && p.id === target.paddle) continue;
    if (paddle(p.id) !== b || !overlap("walk", tctx)) continue;
    const swap = !swapped && !!old;
    if (swap) swapped = true;
    plans.push(() => setPaddle(p.id, swap ? old : ""));
    // i18n: note after rebinding: {key} is a key or button name, {button} a back button's name inside a sentence
    note = swap ? t("{key} swapped with {button}", { key: label(b), button: t(p.low) }) : t("{key} taken from {button}", { key: label(b), button: t(p.low) });
  }
  plans.forEach((f) => f());
  if (isPaddle) setPaddle(target.paddle, b);
  else {
    const dup = own.indexOf(b);
    if (dup >= 0) {
      // already one of this action's own: trade places with the slot asked for
      if (!old) return { ok: true, note: "" };
      own[dup] = old; own[slot] = b;
    } else if (slot >= own.length) own.push(b);
    else own[slot] = b;
    setBinds(dev, target.id, own);
  }
  storeSave();
  // i18n: note after rebinding: the control's name, then its new key
  return { ok: true, note: note || t("{action}: {key}", { action: name, key: label(b) }) };
}

/** Takes a binding off; refused when it is the last way to do something the menus need. */
export function unbind(dev: Device, target: { id: string } | { paddle: PaddleId }, slot: number): Result {
  if ("paddle" in target) { setPaddle(target.paddle, ""); storeSave(); return { ok: true, note: "" }; }
  const list = binds(dev, target.id).slice();
  if (slot >= list.length) return { ok: true, note: "" };
  // i18n: refusal: a control must keep at least one key
  if (list.length === 1 && ESSENTIAL.includes(target.id)) return { ok: false, note: t("{action} needs at least one", { action: t(ACTION[target.id].label) }) };
  const [gone] = list.splice(slot, 1);
  setBinds(dev, target.id, list); storeSave();
  // i18n: note: a key was taken off a control
  return { ok: true, note: t("{key} cleared", { key: label(gone) }) };
}
