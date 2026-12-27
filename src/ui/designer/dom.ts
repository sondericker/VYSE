// The designer's sheets for writing: the room's details, export, import, opening files, and small pickers. Writing
// wants real text fields, so these are HTML laid over the canvas, dressed in the game's panels, gold and type.
import { LevelDef } from "../../core/level";
import { NOUNS, SIGNS } from "../../core/words";
import { TIERS, floorNo } from "../../levels";
import { Draft, ROOM_TYPES, carvingError } from "./model";
import { save, setSolved } from "../../save";
import { isUpdated, restoreRoom } from "../../localrooms";
import { SHORTEST } from "../../../tests/shortest";
import { padName } from "./pad";

export interface Host {
  readonly draft: Draft;
  /** Change the room; edits with the same `merge` key in quick succession make one step of undo. */
  edit(fn: (d: Draft) => void, merge?: string): void;
  resizeRoom(left: number, top: number, right: number, bottom: number): void;
  /** Show the room in another floor's art: a preview only, not part of the room. */
  setArt(floor: number): void;
  sheetClosed(): void;
  /** Leave for the game's own room this one was opened from, asking first whether to update it. */
  toGame(): void;
  /** The game's room `id` was put back as it was: it counts as seen. */
  restored(id: string): void;
}

export const VERBS: [string, string][] = [["IS", "red"], ["IS NOT", "green"], ["BECOMES", "blue"], ["GIVES", "magenta"], ["PULSES", "yellow"], ["TAKES", "cyan"], ["MUST", "white"]];
const BEAM: Record<string, string> = { red: "#ff4a3d", green: "#4ee03e", blue: "#3f86ff", magenta: "#ff4fd8", yellow: "#ffd23f", cyan: "#3fe0f0", white: "#fff6e0" };

/** "WATER IS DEVOURS @4,6" as its parts, or null if it cannot be read. */
export function splitCarving(text: string): { noun: string; verb: string; obj: string; at?: string } | null {
  const [body, at] = text.split(" @");
  for (const [verb] of VERBS) {
    const k = body.indexOf(` ${verb} `);
    if (k <= 0) continue;
    return { noun: body.slice(0, k), verb, obj: body.slice(k + verb.length + 2), at };
  }
  return null;
}

let styled = false;
function style() {
  if (styled) return;
  styled = true;
  const s = document.createElement("style");
  s.textContent = `
.vd-root { position: fixed; z-index: 20; color: #e9dcc0; font: 500 17px "Cormorant Garamond", Georgia, serif; }
.vd-root * { box-sizing: border-box; }
.vd-panel { background: linear-gradient(rgba(14,16,30,0.95), rgba(6,7,14,0.97)); border: 1px solid rgba(240,212,138,0.34);
  border-radius: 4px; box-shadow: 0 0 0 4px rgba(6,7,14,0.6), inset 0 0 0 4px rgba(240,212,138,0.06), 0 20px 60px rgba(0,0,0,0.6); }
.vd-h { font: 600 15px "Cinzel", serif; letter-spacing: 0.22em; color: #f0d48a; text-transform: uppercase; margin: 0 0 4px; padding-right: 90px; }
.vd-sub { font: 600 11px "Cinzel", serif; letter-spacing: 0.18em; color: #7fd9cc; text-transform: uppercase; margin: 16px 0 6px; }
.vd-note { font-style: italic; color: rgba(226,212,184,0.7); font-size: 15px; }
.vd-root input[type=text], .vd-root input[type=number], .vd-root input[type=search], .vd-root textarea, .vd-root select {
  width: 100%; background: rgba(255,248,230,0.05); color: #f2e8d5; border: 1px solid rgba(240,212,138,0.25); border-radius: 3px;
  padding: 5px 8px; font: 500 17px "Cormorant Garamond", Georgia, serif; outline: none; }
.vd-root select { padding: 4px 4px; }
.vd-root option, .vd-root optgroup { background: #0d0f1c; color: #f2e8d5; }
.vd-root textarea { resize: vertical; line-height: 1.3; }
.vd-root textarea.mono { font: 500 13px "JetBrains Mono", Consolas, monospace; white-space: pre; }
.vd-root input:focus, .vd-root textarea:focus, .vd-root select:focus { border-color: rgba(240,212,138,0.7); box-shadow: 0 0 10px rgba(240,212,138,0.15); }
.vd-root .bad { border-color: #ff6a50 !important; }
.vd-btn { font: 600 12px "Cinzel", serif; letter-spacing: 0.16em; text-transform: uppercase; color: #f0d48a; background: rgba(240,212,138,0.07);
  border: 1px solid rgba(240,212,138,0.42); border-radius: 3px; padding: 7px 14px; cursor: pointer; }
.vd-btn:hover { background: rgba(240,212,138,0.18); color: #fff3cf; }
.vd-btn.main { background: rgba(240,212,138,0.22); color: #fff3cf; }
.vd-btn.small { padding: 3px 8px; font-size: 11px; }
.vd-x { position: absolute; right: 12px; top: 10px; }
.vd-row { display: flex; gap: 8px; align-items: center; margin: 5px 0; }
.vd-row > label { flex: 0 0 92px; font: 600 11px "Cinzel", serif; letter-spacing: 0.12em; text-transform: uppercase; color: rgba(206,194,166,0.8); }
.vd-check { display: flex; gap: 8px; align-items: center; margin: 4px 0; cursor: pointer; }
.vd-check input { accent-color: #f0d48a; width: 16px; height: 16px; }
.vd-carve { display: grid; grid-template-columns: 1fr 0.9fr 1fr 64px 26px; gap: 4px; margin: 4px 0; align-items: center; }
.vd-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.vd-chip { font: 600 11px "Cinzel", serif; letter-spacing: 0.08em; padding: 3px 7px; border-radius: 3px; cursor: pointer;
  border: 1px solid rgba(240,212,138,0.25); color: rgba(206,194,166,0.8); background: transparent; }
.vd-chip.on { background: rgba(63,214,196,0.18); color: #bff5ee; border-color: rgba(63,214,196,0.6); }
.vd-err { color: #ff8a70; font-size: 15px; min-height: 20px; margin-top: 6px; }
.vd-scroll { overflow-y: auto; }
.vd-scroll::-webkit-scrollbar { width: 8px; } .vd-scroll::-webkit-scrollbar-thumb { background: rgba(240,212,138,0.25); border-radius: 4px; }
.vd-list > div { padding: 5px 10px; cursor: pointer; border-radius: 3px; font: 600 13px "Cinzel", serif; letter-spacing: 0.08em; display: flex; gap: 12px; }
.vd-list > div:hover, .vd-list > div.on { background: rgba(240,212,138,0.14); color: #fff3cf; }
.vd-list .when { margin-left: auto; font: italic 500 14px "Cormorant Garamond", serif; letter-spacing: 0; color: rgba(226,212,184,0.6); }
.vd-dim { position: fixed; inset: 0; background: rgba(4,5,10,0.55); z-index: 19; }
.vd-size { display: grid; grid-template-columns: auto auto auto; gap: 4px 10px; align-items: center; justify-content: start; }
.vd-search { position: fixed; z-index: 18; }
.vd-root input[type=range] { width: 100%; accent-color: #f0d48a; cursor: pointer; }
.vd-ends { display: flex; justify-content: space-between; font-style: italic; font-size: 14px; color: rgba(226,212,184,0.6); }
.vd-root .vd-pf { outline: 2px solid #f0d48a !important; outline-offset: 2px; box-shadow: 0 0 14px rgba(240,212,138,0.55) !important; scroll-margin: 16px 0 64px; }
.vd-padhint { position: sticky; bottom: -24px; margin: 14px -20px -24px; padding: 8px 16px; background: rgba(6,7,14,0.97);
  border-top: 1px solid rgba(240,212,138,0.25); font: 600 11px "Cinzel", serif; letter-spacing: 0.12em; color: rgba(206,194,166,0.85); }
.vd-padhint.flat { position: static; margin: 14px -22px -20px; }
.vd-padhint b { color: #f0d48a; border: 1px solid rgba(240,212,138,0.45); border-radius: 3px; padding: 1px 5px; margin: 0 4px 0 10px; font-weight: 600; }
.vd-padhint b:first-child { margin-left: 0; }
.vd-osk { position: fixed; z-index: 22; left: 50%; bottom: 16px; transform: translateX(-50%); width: min(720px, 96vw); padding: 14px 16px; }
.vd-osk .line { font: 500 19px "Cormorant Garamond", Georgia, serif; color: #f2e8d5; background: rgba(255,248,230,0.05); border: 1px solid rgba(240,212,138,0.3);
  border-radius: 3px; padding: 4px 10px; min-height: 32px; margin-bottom: 10px; white-space: pre-wrap; word-break: break-all; max-height: 30vh; overflow-y: auto; }
.vd-osk .line::after { content: "▏"; color: #f0d48a; }
.vd-osk .keys { display: grid; grid-template-columns: repeat(10, 1fr); gap: 5px; }
.vd-osk .k { font: 600 14px "Cinzel", serif; color: #f0d48a; text-align: center; padding: 7px 0; border: 1px solid rgba(240,212,138,0.3); border-radius: 3px; background: rgba(240,212,138,0.05); cursor: pointer; }
.vd-osk .keys.wide { margin-top: 5px; }
.vd-osk .k.wide { font-size: 11px; letter-spacing: 0.1em; }
.vd-osk .say { margin-top: 10px; font: 600 11px "Cinzel", serif; letter-spacing: 0.12em; color: rgba(206,194,166,0.85); }
.vd-osk .say b { color: #f0d48a; border: 1px solid rgba(240,212,138,0.45); border-radius: 3px; padding: 1px 5px; margin: 0 4px 0 10px; font-weight: 600; }
.vd-osk .say b:first-child { margin-left: 0; }
.vd-osk .k.on { background: rgba(240,212,138,0.3); color: #fff3cf; border-color: #f0d48a; box-shadow: 0 0 10px rgba(240,212,138,0.4); }
.vd-osk .k.lit { color: #bff5ee; border-color: rgba(63,214,196,0.6); }
.vd-pick { position: fixed; z-index: 22; padding: 6px; max-height: 50vh; min-width: 160px; }
`;
  document.head.appendChild(s);
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, any> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) (n as any)[k] = v;
    else if (k === "style") n.setAttribute("style", v);
    else if (v !== undefined && v !== false) (n as any)[k] = v;
  }
  for (const k of kids) n.append(k);
  return n;
};
const button = (label: string, on: () => void, cls = "") => el("button", { class: "vd-btn " + cls, type: "button", onclick: on }, label);

/** Keys typed into a sheet belong to it, never to the game behind. Escape closes it. */
export function guard(root: HTMLElement, close?: () => void) {
  root.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape" && close) { e.preventDefault(); close(); }
  });
  root.addEventListener("keyup", (e) => e.stopPropagation());
  root.addEventListener("wheel", (e) => e.stopPropagation());
}

/** A sheet open over the canvas, if any. `pad` lets a sheet take controller presses itself (the picker's list). */
let current: { root: HTMLElement; close: () => void; pad?: (b: string) => boolean } | null = null;
export const sheetOpen = () => !!current;
/** The open sheet `root` takes controller presses itself. */
function sheetTakesPad(root: HTMLElement, pad: (b: string) => boolean) { if (current?.root === root) current.pad = pad; }
export function closeSheet() { padSub?.close(); current?.close(); }

function mount(root: HTMLElement, close: () => void, dim = true): () => void {
  style();
  closeSheet();
  const d = dim ? el("div", { class: "vd-dim", onclick: () => shut() }) : undefined;
  if (d) document.body.appendChild(d);
  document.body.appendChild(root);
  const shut = () => {
    if (!root.isConnected) return;
    if (padSub?.owner === root) padSub.close();
    if (padEl && root.contains(padEl)) padEl = null;
    root.remove(); d?.remove();
    if (current?.root === root) current = null;
    close();
  };
  guard(root, shut);
  current = { root, close: shut };
  return shut;
}

function centred(width: number): HTMLDivElement {
  return el("div", { class: "vd-root vd-panel", style: `left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(${width}px, 94vw); max-height: 90vh; padding: 20px 22px; display: flex; flex-direction: column;` });
}

// ---------------------------------------------------------------- the palette's search box

/** The search field over the palette: placed by the scene each frame, in canvas pixels. */
export function searchBox(onInput: (v: string) => void, onDone: (enter: boolean) => void): { place: (x: number, y: number, w: number, h: number, dpr: number, show: boolean) => void; input: HTMLInputElement; remove: () => void } {
  style();
  const input = el("input", { type: "search", placeholder: "Search the palette   ( / )", spellcheck: false });
  const root = el("div", { class: "vd-root vd-search" }, input);
  input.style.cssText = "font-size: 15px; padding: 2px 8px; background: rgba(255,248,230,0.06);";
  input.oninput = () => onInput(input.value);
  // focused (by / or a click), what was typed before is chosen, so typing starts a new search
  input.onfocus = () => input.select();
  root.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape" || e.key === "Enter") { e.preventDefault(); if (e.key === "Escape") { input.value = ""; onInput(""); } input.blur(); onDone(e.key === "Enter"); }
  });
  root.addEventListener("keyup", (e) => e.stopPropagation());
  document.body.appendChild(root);
  let last = "";
  return {
    input,
    place: (x, y, w, h, dpr, show) => {
      const k = `${x}|${y}|${w}|${h}|${show}`;
      if (k === last) return;
      last = k;
      root.style.display = show ? "" : "none";
      root.style.left = `${x / dpr}px`; root.style.top = `${y / dpr}px`; root.style.width = `${w / dpr}px`;
      input.style.height = `${h / dpr}px`;
    },
    remove: () => root.remove(),
  };
}

// ---------------------------------------------------------------- the room's details

/** A drawer on the right with everything about the room that is not on the map. */
export function openDetails(host: Host): { refresh: () => void } {
  const root = el("div", { class: "vd-root vd-panel vd-scroll", style: "right: 10px; top: 10px; bottom: 10px; width: min(460px, 46vw); padding: 18px 20px 24px;" });
  const close = mount(root, () => host.sheetClosed(), false);
  const body = el("div");
  root.append(el("div", { class: "vd-h" }, "Room details"), button("Close", () => close(), "small vd-x"), body);
  const d = () => host.draft;

  const text = (label: string, get: () => string, set: (v: string) => void, merge: string, area = 0) => {
    const f = area ? el("textarea", { rows: area }) : el("input", { type: "text" });
    f.value = get();
    f.oninput = () => host.edit(() => set(f.value), merge);
    return el("div", { class: "vd-row", style: area ? "align-items: start" : "" }, el("label", {}, label), f);
  };
  const check = (label: string, get: () => boolean, set: (v: boolean) => void) => {
    const box = el("input", { type: "checkbox", checked: get() });
    box.onchange = () => host.edit(() => set(box.checked));
    return el("label", { class: "vd-check" }, box, label);
  };

  const render = () => {
    const keep = root.scrollTop;
    body.replaceChildren();
    const r = d();
    body.append(
      el("div", { class: "vd-note" }, r.origin ? `Opened from room ${r.origin}. The game's own room changes only when you update it (In the game, below).` : "A new room, saved as a puzzle file of its own."),
      el("div", { class: "vd-sub" }, "Name"),
      text("Id", () => r.id, (v) => (d().id = v.trim() || "draft"), "id"),
      text("Name", () => r.name, (v) => (d().name = v), "name"),
    );
    // the floor sets the stone and the art
    const floor = el("select", {}, ...TIERS.map((t) => el("option", { value: String(t.n), selected: t.n === r.floor }, `${t.n === 9 ? "Apex" : "Floor " + floorNo(t.n)} · ${t.name} (preview)`)));
    floor.onchange = () => host.setArt(+floor.value);
    const type = el("select", {}, el("option", { value: "" }, "(none)"), ...ROOM_TYPES.map((t) => el("option", { value: t, selected: t === r.type }, t)));
    type.onchange = () => host.edit((x) => (x.type = (type.value || undefined) as Draft["type"]));
    body.append(el("div", { class: "vd-row" }, el("label", {}, "Art preview"), floor), el("div", { class: "vd-row" }, el("label", {}, "Type"), type));
    body.append(
      check("First room of its floor (opens the others)", () => !!r.first, (v) => (d().first = v || undefined)),
      check("Required to open the stair", () => !!r.required, (v) => (d().required = v || undefined)),
      check("Exam", () => !!r.exam, (v) => (d().exam = v || undefined)),
      check("Map room (white sentences left standing hold on the whole floor)", () => !!r.mapRoom, (v) => (d().mapRoom = v || undefined)),
      check("Place for the floor's law (under the room, empty while no law stands)", () => !!r.lawSlot, (v) => (d().lawSlot = v || undefined)),
    );
    body.append(el("div", { class: "vd-sub" }, "Words for the player"),
      text("Hint", () => r.hint, (v) => (d().hint = v), "hint", 2));
    body.append(el("div", { class: "vd-sub" }, "For designers"),
      text("Discovery", () => r.discovery, (v) => (d().discovery = v), "discovery", 4),
      text("Notes", () => r.notes ?? "", (v) => (d().notes = v), "notes", 4),
      el("div", { class: "vd-note" }, "Notes stay in the puzzle file: what the trick is, where you would like the room placed."));

    // carvings
    body.append(el("div", { class: "vd-sub" }, "Carved in stone"), el("div", { class: "vd-note" }, "Sentences that always hold. Give a hex (x,y) to cut one into the floor instead, where sand can bury it."));
    r.carved.forEach((c, i) => body.append(carvingRow(c, (v) => host.edit((x) => { if (v === null) x.carved.splice(i, 1); else x.carved[i] = v; }, v === null ? undefined : "carve" + i), r)));
    body.append(el("div", { class: "vd-row" }, button("+ Add carving", () => host.edit((x) => x.carved.push("VYSE IS I")), "small")));

    // murals
    body.append(el("div", { class: "vd-sub" }, "Signs painted on the wall"), el("div", { class: "vd-note" }, "A mural shows signs before the player can use them."));
    const chips = el("div", { class: "vd-chips" });
    for (const s of SIGNS) {
      // the panel is not redrawn while it holds the focus (so typing is never lost), so a chip shows its own state
      const chip: HTMLElement = el("button", { type: "button", class: "vd-chip" + (r.mural.includes(s) ? " on" : ""), onclick: () => {
        const on = d().mural.includes(s);
        host.edit((x) => { x.mural = on ? x.mural.filter((m) => m !== s) : [...x.mural, s]; });
        chip.classList.toggle("on", d().mural.includes(s));
      } }, s);
      chips.append(chip);
    }
    body.append(chips);

    // the sun boat
    body.append(el("div", { class: "vd-sub" }, "Sun boat"));
    const every = el("input", { type: "number", min: 1, max: 12, value: r.every ?? "", placeholder: "1" });
    every.oninput = () => host.edit((x) => { const n = parseInt(every.value); x.every = n > 0 ? n : undefined; }, "every");
    body.append(el("div", { class: "vd-row" }, el("label", {}, "Pace"), every, el("span", { class: "vd-note", style: "flex: 0 0 auto" }, "moves once in this many turns")));
    body.append(el("div", { class: "vd-note" }, r.rail.length ? `Rail: ${r.rail.length} hexes. Lay it with the Sun-boat rail tool.` : "No rail. Lay one with the Sun-boat rail tool in the palette."));

    // size
    body.append(el("div", { class: "vd-sub" }, `Size  ·  ${r.w} × ${r.h}`));
    const grow = (label: string, l: number, t: number, rr: number, b: number) =>
      [el("span", { class: "vd-note" }, label), button("−", () => host.resizeRoom(-l, -t, -rr, -b), "small"), button("+", () => host.resizeRoom(l, t, rr, b), "small")];
    body.append(el("div", { class: "vd-size" }, ...grow("Left edge", 1, 0, 0, 0), ...grow("Right edge", 0, 0, 1, 0), ...grow("Top edge (two rows)", 0, 2, 0, 0), ...grow("Bottom edge", 0, 0, 0, 1)));

    // the game's own room
    const game = r.origin;
    if (game && SHORTEST[game] !== undefined) {
      body.append(el("div", { class: "vd-sub" }, `In the game  ·  room ${game}`));
      const box = el("input", { type: "checkbox", checked: game in save.solved });
      box.onchange = () => { setSolved(game, box.checked ? (save.solved[game] ?? SHORTEST[game]) : null); };
      body.append(el("label", { class: "vd-check" }, box, game in save.solved ? `Solved (best ${save.solved[game]} moves)` : "Solved"));
      body.append(el("div", { class: "vd-note" }, isUpdated(game) ? "The game plays your updated version of this room." : "The game plays its own version of this room."));
      const row = el("div", { class: "vd-row" }, button("Update room in game…", () => host.toGame(), "small"));
      if (isUpdated(game)) row.append(button("Put back the game's own room", () => { restoreRoom(game); host.restored(game); render(); }, "small"));
      body.append(row);
    }

    // floor law
    body.append(el("div", { class: "vd-sub" }, "Floor law"), el("div", { class: "vd-note" }, "White sentences a map room leaves standing (floor 8) that this room needs, one per line, e.g. SAND MUST WALK. In force when you play or solve here, and saved in the puzzle file."));
    const law = el("textarea", { rows: 2 });
    law.value = r.law.join("\n");
    const lawBad = () => law.classList.toggle("bad", law.value.split("\n").map((l) => l.trim()).filter(Boolean).some((l) => !!carvingError(l)));
    lawBad();
    law.oninput = () => { lawBad(); host.edit((x) => (x.law = law.value.split("\n").map((l) => l.trim()).filter(Boolean)), "law"); };
    body.append(law);
    root.scrollTop = keep;
  };
  render();
  return { refresh: () => { if (root.isConnected && !root.contains(document.activeElement)) render(); } };
}

/** What Populate was last asked for: the sliders in hundredths. */
export interface PopulateChoice { level: number; space: number; density: number }
/** A drawer on the right that fills the room with a simple puzzle; it stays open, so that another can be tried at once. */
export function openPopulate(start: PopulateChoice, on: { go: (c: PopulateChoice) => void; stop: () => void; undo: () => void; done: () => void }): { say: (text: string, busy: boolean) => void } {
  const root = el("div", { class: "vd-root vd-panel vd-scroll", style: "right: 10px; top: 10px; width: min(340px, 46vw); max-height: calc(100vh - 20px); padding: 18px 18px 20px;" });
  const close = mount(root, () => { on.stop(); on.done(); }, false);
  const level = el("select", {}, ...TIERS.map((t) => el("option", { value: String(t.n), selected: t.n === start.level }, `${t.n === 9 ? "Apex" : "Floor " + floorNo(t.n)} · ${t.name}`)));
  const slider = (value: number) => el("input", { type: "range", min: 0, max: 100, step: 5, value });
  const space = slider(start.space), density = slider(start.density);
  const row = (label: string, f: HTMLElement) => el("div", {}, el("div", { class: "vd-sub", style: "margin: 12px 0 4px" }, label), f);
  const ends = (a: string, b: string) => el("div", { class: "vd-ends" }, el("span", {}, a), el("span", {}, b));
  const says = el("div", { class: "vd-note", style: "min-height: 44px; margin-top: 12px" });
  let busy = false;
  const run = button("Populate", () => { if (busy) on.stop(); else on.go({ level: +level.value, space: +space.value, density: +density.value }); }, "main");
  const undo = button("Undo", () => on.undo());
  root.append(el("div", { class: "vd-h" }, "Populate the room"), button("Close", () => close(), "small vd-x"),
    el("div", { class: "vd-note", style: "margin: 6px 0 12px" }, "Fills the room with a simple puzzle that can be finished: a start to work from, not a finished design. It replaces everything in the room; Undo puts it back."),
    row("Level", level),
    row("Empty space", space), ends("more stone", "open floor"),
    row("Density", density), ends("bare", "full of things"),
    says, el("div", { class: "vd-row", style: "justify-content: flex-end" }, undo, run));
  run.focus();
  return { say: (text, b) => { busy = b; says.textContent = text; run.textContent = b ? "Stop" : "Populate again"; undo.disabled = b; } };
}

/** One carving as three choices and a place; null deletes it. */
function carvingRow(text: string, set: (v: string | null) => void, d: Draft): HTMLElement {
  const parts = splitCarving(text);
  const del = button("×", () => set(null), "small");
  if (!parts) {
    const raw = el("input", { type: "text", value: text, class: "bad" });
    raw.oninput = () => set(raw.value);
    return el("div", { class: "vd-row" }, raw, del);
  }
  // in alphabetical order, to be found quickly
  const abc = (xs: readonly string[]) => [...xs].sort((a, b) => a.localeCompare(b));
  const noun = el("select", {}, ...abc(NOUNS).map((n) => el("option", { selected: n === parts.noun }, n)));
  const verb = el("select", {}, ...[...VERBS].sort(([a], [b]) => a.localeCompare(b)).map(([v, c]) => el("option", { selected: v === parts.verb, style: `color: ${BEAM[c]}` }, v)));
  const obj = el("select", {},
    el("optgroup", { label: "Signs" }, ...abc(SIGNS).map((n) => el("option", { selected: n === parts.obj }, n))),
    el("optgroup", { label: "Nouns" }, ...abc(NOUNS).map((n) => el("option", { selected: n === parts.obj }, n))));
  const at = el("input", { type: "text", value: parts.at ?? "", placeholder: "x,y", title: "A hex to cut it into the floor (x,y), or empty" });
  const paint = () => { verb.style.color = BEAM[VERBS.find(([v]) => v === verb.value)![1]]; };
  paint();
  const send = () => {
    paint();
    const t = `${noun.value} ${verb.value} ${obj.value}${at.value.trim() ? " @" + at.value.trim().replace(/\s+/g, "") : ""}`;
    at.classList.toggle("bad", !!carvingError(t, d));
    set(t);
  };
  at.classList.toggle("bad", !!carvingError(text, d));
  noun.onchange = verb.onchange = obj.onchange = send;
  at.oninput = send;
  return el("div", { class: "vd-carve" }, noun, verb, obj, at, del);
}

// ---------------------------------------------------------------- export and import

export function openExport(ts: string, note: string, done: () => void) {
  const box = centred(860);
  const close = mount(box, done);
  const area = el("textarea", { class: "mono", rows: 22, readOnly: true, spellcheck: false });
  area.value = ts;
  const said = el("div", { class: "vd-note", style: "margin: 6px 0 10px" }, note);
  const copy = async () => {
    try { await navigator.clipboard.writeText(ts); said.textContent = "Copied to the clipboard. " + note; }
    catch { area.select(); document.execCommand?.("copy"); said.textContent = "Copied. " + note; }
  };
  box.append(el("div", { class: "vd-h" }, "Copy as TypeScript"), button("Close", () => close(), "small vd-x"), said, area,
    el("div", { class: "vd-row", style: "justify-content: flex-end; margin-top: 12px" }, button("Copy", copy, "main")));
  copy();
  area.focus(); area.setSelectionRange(0, 0); area.scrollTop = 0;
}

export function downloadText(name: string, text: string, type = "application/json") {
  const blob = new Blob([text], { type });
  const a = el("a", { href: URL.createObjectURL(blob), download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function openImport(read: (text: string) => LevelDef[], take: (def: LevelDef) => void, done: () => void) {
  const box = centred(760);
  const close = mount(box, done);
  const area = el("textarea", { class: "mono", rows: 18, spellcheck: false, placeholder: "Paste a room here: a { id, name, map, legend, ... } object as written in src/levels, a puzzle file, or JSON." });
  const err = el("div", { class: "vd-err" });
  const pick = el("select", { style: "display: none; flex: 1" });
  let found: LevelDef[] = [];
  const go = () => {
    err.textContent = "";
    try {
      found = read(area.value);
      if (found.length > 1 && pick.style.display === "none") {
        pick.replaceChildren(...found.map((r, i) => el("option", { value: String(i) }, `${r.id}  ${r.name}`)));
        pick.style.display = "";
        err.textContent = `${found.length} rooms found: choose one, then Import again.`;
        return;
      }
      const def = found[found.length > 1 ? +pick.value : 0];
      close(); take(def);
    } catch (e) { err.textContent = (e as Error).message; }
  };
  area.oninput = () => { pick.style.display = "none"; };
  box.append(el("div", { class: "vd-h" }, "Import from text"), button("Close", () => close(), "small vd-x"),
    el("div", { class: "vd-note", style: "margin-bottom: 8px" }, "The text is read, never run. Comments and trailing commas are fine."), area, err,
    el("div", { class: "vd-row", style: "justify-content: flex-end; margin-top: 8px" }, pick, button("Import", go, "main")));
  area.focus();
}

/** The puzzle files in the rooms folder (desktop), to open one. */
export function openFileList(folder: string, files: { name: string; path: string; modified: number }[], open: (path: string) => void, browse: () => void, done: () => void) {
  const box = centred(640);
  const close = mount(box, done);
  const list = el("div", { class: "vd-list vd-scroll", style: "max-height: 56vh; margin-top: 8px" });
  if (!files.length) list.append(el("div", { class: "vd-note", style: "cursor: default" }, "No puzzle files yet. Save a room and it appears here."));
  for (const f of [...files].sort((a, b) => b.modified - a.modified)) {
    const row = el("div", { onclick: () => { close(); open(f.path); } }, f.name.replace(/\.vyse(\.json)?$/i, ""), el("span", { class: "when" }, new Date(f.modified).toLocaleString()));
    row.dataset.pad = "1";
    list.append(row);
  }
  box.append(el("div", { class: "vd-h" }, "Open a puzzle file"), button("Close", () => close(), "small vd-x"),
    el("div", { class: "vd-note" }, folder), list,
    el("div", { class: "vd-row", style: "justify-content: flex-end; margin-top: 12px" }, button("Other file…", () => { close(); browse(); })));
}

/** The browser's file picker, for a .vyse (or .vyse.json, or any JSON) file. */
export function pickFile(take: (name: string, text: string) => void) {
  const input = el("input", { type: "file", accept: ".vyse,.json,application/json" });
  input.onchange = async () => { const f = input.files?.[0]; if (f) take(f.name, await f.text()); };
  input.click();
}

// ---------------------------------------------------------------- small pickers

/** Choose one of many (a tablet's word), with a filter. */
export function openPicker(title: string, options: string[], current: string, take: (v: string) => void, done: () => void) {
  const box = centred(420);
  const close = mount(box, done);
  const filter = el("input", { type: "text", placeholder: "Type to filter" });
  const list = el("div", { class: "vd-list vd-scroll", style: "max-height: 50vh; margin-top: 8px" });
  let shown: string[] = [], at = 0;
  const draw = () => {
    const f = filter.value.trim().toUpperCase();
    shown = options.filter((o) => o.toUpperCase().includes(f));
    at = Math.max(0, Math.min(at, shown.length - 1));
    list.replaceChildren(...shown.map((o, i) => el("div", { class: i === at ? "on" : "", onclick: () => { close(); take(o); } }, o)));
    (list.children[at] as HTMLElement | undefined)?.scrollIntoView({ block: "nearest" });
  };
  at = Math.max(0, options.indexOf(current));
  filter.oninput = () => { at = 0; draw(); };
  filter.onkeydown = (e) => {
    if (e.key === "ArrowDown") { at++; draw(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { at--; draw(); e.preventDefault(); }
    else if (e.key === "Enter" && shown[at]) { close(); take(shown[at]); }
  };
  box.append(el("div", { class: "vd-h" }, title), filter, list);
  draw();
  filter.focus();
  // a controller moves through the list itself (LB RB a page at a time); the filter is for a keyboard
  sheetTakesPad(box, (b) => {
    const by = ({ up: -1, down: 1, LB: -8, RB: 8 } as Record<string, number>)[b];
    if (by) { at = Math.max(0, Math.min(shown.length - 1, at + by)); draw(); return true; }
    if (b === "A" && shown[at]) { close(); take(shown[at]); return true; }
    return b === "left" || b === "right" || b === "X" || b === "Y";
  });
}

/** A line of text (a plate's name, a file name). `ok` answers an error, or null when it took the value. */
/** What pieces do: a drawer of notes (the brush and the hex in focus, or every piece by group). */
export function openAbout(title: string, sections: { group?: string; name: string; tip: string; b?: { what: string; does: string; reacts: string; tips?: string } }[], done: () => void) {
  const root = el("div", { class: "vd-root vd-panel vd-scroll", style: "right: 10px; top: 10px; bottom: 10px; width: min(520px, 50vw); padding: 18px 20px 24px;" });
  const close = mount(root, done, false);
  root.append(el("div", { class: "vd-h" }, title), button("Close", () => close(), "small vd-x"));
  let group = "";
  for (const s of sections) {
    if (s.group && s.group !== group) { group = s.group; root.append(el("div", { class: "vd-sub", style: "margin-top: 14px" }, group)); }
    const box = el("div", { style: "margin: 8px 0 12px" }, el("div", { style: "font-weight: 700; color: #fff3cf" }, s.name));
    const line = (label: string, text?: string) => { if (text) box.append(el("div", { class: "vd-note", style: "margin-top: 3px" }, el("b", {}, label + " "), text)); };
    if (s.b) { line("What it is.", s.b.what); line("By itself.", s.b.does); line("Reacts.", s.b.reacts); line("Watch for.", s.b.tips); }
    else line("", s.tip);
    root.append(box);
  }
  root.append(el("div", { class: "vd-note", style: "margin-top: 10px; opacity: 0.7" }, "Sentences change all of this: a red IS gives a thing a sign, green IS NOT takes it away."));
}

/** A question with a few answers, each a button. */
export function openChoice(title: string, note: string, answers: [string, () => void, string?][], done: () => void) {
  const box = centred(500);
  const close = mount(box, done);
  box.append(el("div", { class: "vd-h" }, title), el("div", { class: "vd-note", style: "margin-bottom: 10px" }, note),
    el("div", { class: "vd-row", style: "justify-content: flex-end; flex-wrap: wrap" }, ...answers.map(([label, go, cls]) => button(label, () => { close(); go(); }, cls ?? ""))));
  (box.querySelector(".main") as HTMLElement | null)?.focus();
}

export function openPrompt(title: string, note: string, value: string, ok: (v: string) => string | null, done: () => void) {
  const box = centred(460);
  const close = mount(box, done);
  const f = el("input", { type: "text", value });
  const err = el("div", { class: "vd-err" });
  const go = () => { const e = ok(f.value.trim()); if (e) err.textContent = e; else close(); };
  f.onkeydown = (e) => { if (e.key === "Enter") go(); };
  box.append(el("div", { class: "vd-h" }, title), el("div", { class: "vd-note", style: "margin-bottom: 8px" }, note), f, err,
    el("div", { class: "vd-row", style: "justify-content: flex-end" }, button("Cancel", () => close()), button("OK", go, "main")));
  f.focus(); f.select();
}

/** A sentence for one hex of floor. */
export function openInlay(x: number, y: number, existing: string | null, d: Draft, take: (text: string | null) => void, done: () => void) {
  const box = centred(560);
  const close = mount(box, done);
  let value = existing ?? `VYSE IS I @${x},${y}`;
  const row = carvingRow(value, (v) => { if (v === null) { close(); take(null); } else value = v; }, d);
  // the place is this hex: hide its box
  (row.querySelector("input[type=text]") as HTMLElement | null)?.setAttribute("style", "display: none");
  box.append(el("div", { class: "vd-h" }, `Floor inlay at ${x},${y}`),
    el("div", { class: "vd-note", style: "margin-bottom: 8px" }, "Cut into the floor of this hex: it holds while it can be read, until sand buries it."), row,
    el("div", { class: "vd-row", style: "justify-content: flex-end; margin-top: 12px" },
      ...(existing ? [button("Remove", () => { close(); take(null); })] : []),
      button("Cancel", () => close()), button(existing ? "Change" : "Carve", () => { close(); take(value.replace(/ @.*$/, "") + ` @${x},${y}`); }, "main")));
}

// ---------------------------------------------------------------- a controller in the sheets
// With a controller the sheets are walked like a menu: the d-pad moves a gold ring from field to field (to the nearest
// one that way), A uses it, B closes. A choice list opens as a list to scroll; a text field opens a keyboard on screen.
// None of this shows, or changes anything, for the mouse and the keyboard.

/** The field the ring is on. */
let padEl: HTMLElement | null = null;
/** A list or the on-screen keyboard, open over a sheet. */
let padSub: { owner: HTMLElement; pad: (b: string) => void; close: () => void } | null = null;
let padHint: HTMLElement | null = null;

const FOCUSABLE = "button, input, select, textarea, .vd-list > div[data-pad]";
const ringOf = (e: HTMLElement) => (e.closest("label.vd-check") as HTMLElement | null) ?? e;
function candidates(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => {
    if ((e as HTMLButtonElement).disabled || (e as HTMLTextAreaElement).readOnly || e.closest(".vd-padhint")) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
  });
}
/** Where the ring was, as a place in the sheet's list of fields: a sheet drawn afresh (Details after an edit) keeps it. */
let padIdx = -1;
function ring(e: HTMLElement | null) {
  for (const o of document.querySelectorAll(".vd-pf")) o.classList.remove("vd-pf");
  padEl = e;
  if (!e) return;
  ringOf(e).classList.add("vd-pf");
  // (a field drawn afresh while the keyboard wrote in it is gone from the sheet: its place is kept from before)
  if (current && e.isConnected) padIdx = candidates(current.root).indexOf(e);
  // the ring is not the browser's focus: nothing is typed into, and Details redraws after each change as it does for
  // the mouse (it holds still while one of its fields has the focus)
  const f = document.activeElement as HTMLElement | null;
  if (f && current?.root.contains(f)) f.blur();
  ringOf(e).scrollIntoView({ block: "nearest" });
}
/** The nearest field from the ring in a direction: rows first going up and down, the same row going sideways. */
function nearest(from: HTMLElement, list: HTMLElement[], dir: string, loose = false): HTMLElement | null {
  const a = ringOf(from).getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | null = null, bd = Infinity;
  for (const e of list) {
    if (e === from || ringOf(e) === ringOf(from)) continue;
    const b = ringOf(e).getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
    let d: number;
    if (dir === "down" || dir === "up") {
      const ahead = dir === "down" ? b.top - a.bottom : a.top - b.bottom;
      if (ahead < -Math.min(a.height, b.height) * 0.5) continue;
      const dx = b.right < a.left ? a.left - b.right : b.left > a.right ? b.left - a.right : 0;
      d = Math.max(0, ahead) * 1 + dx * 0.4 + Math.abs(by - ay) * 0.2;
    } else {
      // (loose: another line, so only its middle need lie that way)
      const ahead = loose ? (dir === "right" ? bx - ax : ax - bx) - 4 : dir === "right" ? b.left - a.right : a.left - b.right;
      if (ahead < -4 || (loose && ahead <= 0)) continue;
      const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (!loose && overlap < Math.min(a.height, b.height) * 0.3) continue;
      if (loose && Math.abs(by - ay) > Math.max(a.height, b.height) * 2.5) continue;
      d = ahead + Math.abs(by - ay) * 2 + Math.abs(bx - ax) * 0.01;
    }
    if (d < bd) { bd = d; best = e; }
  }
  // nothing that way on the same line (buttons wrapped onto two lines): the nearest that way on another line
  if (!best && !loose && (dir === "left" || dir === "right")) return nearest(from, list, dir, true);
  return best;
}

/** Called every frame by the designer: with the controller in use, a sheet shows its ring and what the buttons do. */
export function sheetPadSync(pad: boolean, hint: string) {
  const root = current?.root;
  if (!pad || !root) {
    if (padEl || padHint) { for (const o of document.querySelectorAll(".vd-pf")) o.classList.remove("vd-pf"); padEl = null; padHint?.remove(); padHint = null; }
    if (!root) padSub?.close();
    return;
  }
  if (!padHint || padHint.parentElement !== root || padHint.dataset.text !== hint) {
    padHint?.remove();
    // stuck to the foot of a sheet that scrolls (Details); at the foot of one that does not (a centred box)
    padHint = el("div", { class: "vd-padhint" + (/(auto|scroll)/.test(getComputedStyle(root).overflowY) ? "" : " flat") });
    padHint.dataset.text = hint;
    // "A|choose  B|close" → key caps and words
    for (const part of hint.split("  ")) { const [k, v] = part.split("|"); padHint.append(el("b", {}, k), v ?? ""); }
    root.append(padHint);
  }
  if (current?.pad) return;
  if (!padEl || !root.contains(padEl) || !padEl.isConnected) {
    const list = candidates(root);
    // start on what has the focus, else the sheet's main button, else its first field
    const f = document.activeElement as HTMLElement | null;
    const start = (padEl && padIdx >= 0 ? list[Math.min(padIdx, list.length - 1)] : null) ?? (f && root.contains(f) && list.includes(f) ? f : null) ?? list.find((e) => e.classList.contains("main")) ?? list.find((e) => !e.classList.contains("vd-x")) ?? list[0] ?? null;
    ring(start);
  }
}

/** A controller press while a sheet is open: up down left right, A B X Y, LB RB, MENU. True if it was used. */
export function sheetPad(b: string): boolean {
  const root = current?.root;
  if (!root) return false;
  if (padSub) { padSub.pad(b); return true; }
  if (current?.pad?.(b)) return true;
  if (b === "B") { closeSheet(); return true; }
  const list = candidates(root);
  if (!padEl || !list.includes(padEl)) { ring(list[0] ?? null); if (b !== "A") return true; }
  const e = padEl;
  if (!e) return true;
  const tag = e.tagName, type = (e as HTMLInputElement).type;
  if (b === "MENU") {
    // the sheet's main button (OK, Save, Import), else close
    const main = [...root.querySelectorAll<HTMLButtonElement>(".vd-btn.main")].find((x) => x.offsetParent);
    if (main) main.click(); else closeSheet();
    return true;
  }
  if (b === "LB" || b === "RB") {
    // a text only to read (Copy as TypeScript) scrolls itself; else the sheet does
    const ta = root.querySelector<HTMLTextAreaElement>("textarea[readonly]"), s = ta && ta.scrollHeight > ta.clientHeight ? ta : root;
    s.scrollBy({ top: (b === "RB" ? 1 : -1) * s.clientHeight * 0.7 });
    return true;
  }
  if ((b === "left" || b === "right") && tag === "INPUT" && (type === "number" || type === "range")) {
    const n = e as HTMLInputElement, v = (parseInt(n.value) || 0) + (b === "right" ? 1 : -1) * (type === "range" ? parseInt(n.step) || 1 : 1);
    const lo = n.min !== "" ? +n.min : -Infinity, hi = n.max !== "" ? +n.max : Infinity;
    n.value = String(Math.max(lo, Math.min(hi, v)));
    n.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }
  if (b === "up" || b === "down" || b === "left" || b === "right") {
    const n = nearest(e, list, b);
    if (n) ring(n);
    else if (b === "down" || b === "up") root.scrollBy({ top: (b === "down" ? 1 : -1) * 120 });
    return true;
  }
  if (b === "A") {
    if (tag === "SELECT") openChoiceList(e as HTMLSelectElement, root);
    else if (tag === "TEXTAREA" || (tag === "INPUT" && /^(text|search|number)$/.test(type))) openKeyboard(e as HTMLInputElement | HTMLTextAreaElement, root);
    else e.click();
    return true;
  }
  return true;
}

/** A choice list (a select) as a list on screen: up and down, A takes, B leaves it as it was. */
function openChoiceList(sel: HTMLSelectElement, owner: HTMLElement) {
  const opts = [...sel.options];
  let at = Math.max(0, sel.selectedIndex);
  const r = sel.getBoundingClientRect();
  const box = el("div", { class: "vd-root vd-panel vd-pick vd-list vd-scroll" });
  box.style.left = `${Math.min(r.left, innerWidth - 240)}px`;
  box.style.top = `${Math.max(8, Math.min(r.bottom + 4, innerHeight * 0.5))}px`;
  box.style.width = `${Math.max(r.width, 200)}px`;
  const rows = opts.map((o) => { const d = el("div", {}, o.textContent ?? ""); if (o.style.color) d.style.color = o.style.color; return d; });
  box.append(...rows);
  const draw = () => { rows.forEach((d, i) => d.classList.toggle("on", i === at)); rows[at]?.scrollIntoView({ block: "nearest" }); };
  document.body.appendChild(box);
  draw();
  const close = () => { box.remove(); if (padSub?.owner === owner && padSub.close === close) padSub = null; };
  padSub = {
    owner, close,
    pad: (b) => {
      const by = ({ up: -1, down: 1, LB: -8, RB: 8 } as Record<string, number>)[b];
      if (by) { at = Math.max(0, Math.min(opts.length - 1, at + by)); draw(); }
      else if (b === "A") { close(); if (sel.selectedIndex !== at) { sel.selectedIndex = at; sel.dispatchEvent(new Event("change", { bubbles: true })); } }
      else if (b === "B" || b === "MENU") close();
    },
  };
}

const OSK_ROWS = ["1234567890", "qwertyuiop", "asdfghjkl,", "zxcvbnm.-_"];
/** A keyboard on screen for a text field: the d-pad picks a key, A types it, X rubs out, Y is a space, B or MENU done.
 *  It writes straight into the field, as typing would. */
function openKeyboard(f: HTMLInputElement | HTMLTextAreaElement, owner: HTMLElement) {
  const num = f.tagName === "INPUT" && (f as HTMLInputElement).type === "number";
  const multi = f.tagName === "TEXTAREA";
  let caps = !num && (f.value === "" || f.value === f.value.toUpperCase());
  // PASTE: what was copied elsewhere (a room to import, say), which no one would spell out a key at a time
  const specials = [{ id: "caps", label: "CAPS" }, { id: "space", label: "SPACE" }, { id: "back", label: "⌫ RUB OUT" }, ...(multi ? [{ id: "nl", label: "NEW LINE" }] : []), ...(num ? [] : [{ id: "paste", label: "PASTE" }]), { id: "done", label: "DONE" }];
  const box = el("div", { class: "vd-root vd-panel vd-osk" });
  const line = el("div", { class: "line" });
  const keys = el("div", { class: "keys" });
  const wide = el("div", { class: "keys wide", style: `grid-template-columns: repeat(${specials.length}, 1fr)` });
  const say = el("div", { class: "say" });
  for (const [k, v] of [[padName("A"), "type"], [padName("X"), "rub out"], [padName("Y"), "space"], [padName("LT"), "caps"], [padName("B"), "done"]]) say.append(el("b", {}, k), v);
  box.append(line, keys, wide, say);
  const cells: { id: string; node: HTMLElement; row: number; col: number }[] = [];
  OSK_ROWS.forEach((row, ri) => [...row].forEach((ch, ci) => {
    const node = el("div", { class: "k" }, ch);
    keys.append(node); cells.push({ id: ch, node, row: ri, col: ci });
  }));
  let col = 0;
  for (const s of specials) {
    const node = el("div", { class: "k wide" }, s.label);
    wide.append(node); cells.push({ id: s.id, node, row: OSK_ROWS.length, col }); col += 2;
  }
  let at = { row: 1, col: 0 };
  const cell = () => cells.find((c) => c.row === at.row && c.col <= at.col && (c.id.length === 1 ? c.col === at.col : at.col < c.col + 2)) ?? cells[0];
  const draw = () => {
    line.textContent = f.value;
    line.scrollTop = line.scrollHeight;
    for (const c of cells) {
      if (c.id.length === 1) c.node.textContent = caps ? c.id.toUpperCase() : c.id;
      c.node.classList.toggle("on", c === cell());
    }
    cells.find((c) => c.id === "caps")!.node.classList.toggle("lit", caps);
  };
  const put = (v: string) => { f.value = v; f.dispatchEvent(new Event("input", { bubbles: true })); draw(); };
  const press = (id: string) => {
    if (id === "caps") { caps = !caps; draw(); }
    else if (id === "space") put(f.value + " ");
    else if (id === "back") put(f.value.slice(0, -1));
    else if (id === "nl") put(f.value + "\n");
    else if (id === "done") close();
    else if (id === "paste") {
      navigator.clipboard?.readText().then((t) => { if (t) put(f.value + (multi ? t : t.replace(/\s*\n\s*/g, " "))); }, () => { line.textContent = f.value + "   (nothing could be pasted)"; });
    }
    else if (num && !/\d/.test(id)) return;
    else put(f.value + (caps ? id.toUpperCase() : id));
  };
  const lastRowCols = col;
  const close = () => { box.remove(); if (padSub?.close === close) padSub = null; ring(f); };
  document.body.appendChild(box);
  draw();
  padSub = {
    owner, close,
    pad: (b) => {
      const rows = OSK_ROWS.length + 1, width = (r: number) => (r === OSK_ROWS.length ? lastRowCols : 10);
      if (b === "up" || b === "down") { at.row = (at.row + (b === "down" ? 1 : -1) + rows) % rows; at.col = Math.min(at.col, width(at.row) - 1); }
      else if (b === "left" || b === "right") {
        const c = cell(), w = width(at.row);
        const step = at.row === OSK_ROWS.length ? 2 : 1;
        at.col = (((b === "right" ? c.col + step : c.col - step) % w) + w) % w;
      }
      else if (b === "A") press(cell().id);
      else if (b === "X") press("back");
      else if (b === "Y") press("space");
      else if (b === "LT" || b === "LS") press("caps");
      else if (b === "B" || b === "MENU") close();
      draw();
    },
  };
}
