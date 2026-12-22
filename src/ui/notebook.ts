// VYSE's field notebook: every glyph he has met, what it was seen to do, and what it is called; and every
// thing he has met in the chambers, as it looked to him.
import { app } from "../app";
import { audio } from "../audio/audio";
import { buildState } from "../core/level";
import type { Ent } from "../core/sim";
import { Color, Kind, Q, SIGNS, Sign, VERB } from "../core/words";
import { ALL_LEVELS } from "../levels";
import { drawSign, face, hexPath } from "../render/pieces";
import { verbBar } from "../render/room";
import { drawScene } from "../render/scenes";
import { drawEnt } from "../render/sprites";
import { FONT_DISPLAY, FONT_TEXT, GOLD, rgba } from "../render/theme";
import { save, storeSave } from "../save";
import { C, clamp01, ease, spaced } from "./common";
import { short } from "../input";

/** His own reading, written only after the sign has helped him out of a room. */
const READING: Record<Sign, string> = {
  I: "A seated man. Myself, I had supposed; yet it sits quite as well upon a beetle. Whoever wears it goes where I would go.",
  PUSH: "A hand. What it touches will be shoved, and no complaint from the masonry.",
  STOP: "A walled enclosure. Solid; one does not argue with it.",
  UP: "A stair. The way up, and I am all for up.",
  SHUT: "A door bolt. Say it and the door stands there. Unsay it, and one doubts there ever was a door.",
  TALL: "An obelisk. The thing is no larger to look at, and yet the light can no longer step over it.",
  CLEAR: "An empty window. Weighty as ever to the hand, and nothing at all to the light.",
  FLOAT: "A boat. I have watched a granite block ride the river like a duck. I shall not be believed.",
  DEVOURS: "The crocodile. It takes what enters, and is finished by the meal.",
  WALK: "A pair of legs. The statue walked. I record it without remark.",
  HOT: "A brazier. Hands off. Ice, water and timber all have their own opinion of it.",
  DEADLY: "The cobra. Let nothing that is I go near it. That includes myself.",
  GLOW: "The sun's disc. Sleeping crystals wake beside it.",
  COLD: "Not one of theirs. Six points, like frost on a window. The river stops to listen.",
  ECHO: "Not one of theirs. The word goes on being true a little after it is spoken.",
  TURN: "A coil of rope. Whatever its light passes through goes round a notch, with the sun. So does whatever it is shoved past.",
  UNTURN: "The same coil, wound the other way, and it does the same thing the other way.",
};
const COLORS: Color[] = ["red", "green", "blue", "magenta", "yellow", "cyan", "white"];
const INK = "#33210d", inkA = (a: number) => `rgba(60,38,14,${a})`;

/** The things of the chambers, in his words: only what a man sees on first looking. What they do, he finds out. */
const ITEMS: [Kind, string, string][] = [
  ["stair", "The Stair", "Steps going on into the dark. Where there is a stair, a gentleman climbs it."],
  ["tablet", "Tablet", "A slab of pale limestone, one figure cut in its face. Some bear pictures; some, their writing."],
  ["crystal", "Crystal", "A long cut gem in a gilt mount, coloured right through. There is a light in it, and it is not the sun's."],
  ["rock", "Rock", "A lump of fallen stone, rough and unremarkable. The masons were untidy."],
  ["plate", "Plate", "A gilded plate let flush into the floor, marked like a seal."],
  ["gate", "Gate", "A gate of gilded stakes, standing across the way."],
  ["scarab", "Scarab", "A beetle, green as a bottle and as big as my fist. I gave it room."],
  ["door", "Door", "A heavy door of timber, bound in bronze. No handle that I can find."],
  ["mirror", "Mirror", "A long glass of polished metal in a gilt frame. I straightened my collar in it."],
  ["statue", "Statue", "A king upon his throne, in stone. He looks one way only, and looks it hard."],
  ["prism", "Prism", "A wedge of clear glass, cut by a better glazier than any in London."],
  ["combiner", "Glass", "A clear glass of curious cut. I cannot say what the maker had in mind."],
  ["splitter", "Glass", "A clear glass of curious cut. I cannot say what the maker had in mind."],
  ["filter", "Tinted Glass", "A pane of tinted glass on a stand, like a piece of church window."],
  ["water", "Water", "Still water standing in the floor, dark and cold. How it came so high up I cannot think."],
  ["coal", "Coal", "A heap of coals, red at the heart. They give off a fair heat."],
  ["wood", "Crate", "A packing crate of good timber. Not ours: the joints are pegged, not nailed."],
  ["steam", "Steam", "A cloud of white vapour, hanging in the air."],
  ["torch", "Lamp", "A gilt lamp on a stone foot, burning steadily. I can find no oil in it."],
  ["brazier", "Brazier", "A bronze bowl of fire on three stout legs."],
  ["eye", "The Eye", "Their eye of Horus, cut in a stone. A well-drawn eye. I wish it would not look at me."],
  ["barque", "Barque", "A little gilded boat bearing the sun's disc, as in their paintings of the sun's voyage."],
  ["well", "Well", "A round black shaft in the floor, stars about its rim. I dropped a pebble and did not hear it land."],
  ["walker", "Jackal", "A jackal in black stone, ears pricked: their Anubis. A handsome piece."],
  ["ice", "Ice", "A block of ice. Ice! Here! I touched it to be sure."],
  ["floe", "Floe", "A raft of ice, floating."],
  ["portal", "Portal", "A ring of stone set in the floor, a green dark turning within it. I kept my hands to myself."],
  ["sleeper", "Sleeper", "One of their dead, bound in linen and standing upright. I raised my hat."],
  ["sand", "Sand", "A drift of fine sand blown in across the floor."],
  ["stone", "Block", "A dressed block of the pyramid's own stone, squared and smooth."],
  ["apex", "Capstone", "The very point of the pyramid, sheathed in gold, and cut with a mark I do not know."],
];
const ORDER = ITEMS.map(([k]) => k);
const ICOLS = 6;

/** The things he has met: everything standing in a room he has solved, or in the room he stands in now. */
const metCache = { key: "", kinds: new Map<Kind, { e: Ent; room: string }>() };
function metItems(here?: { id: string; ents: Ent[] }): { kind: Kind; e: Ent; room: string }[] {
  const key = Object.keys(save.solved).sort().join(",") + "|" + (here?.id ?? "");
  if (metCache.key !== key) {
    const kinds = new Map<Kind, { e: Ent; room: string }>();
    for (const d of ALL_LEVELS) {
      if (save.solved[d.id] === undefined && d.id !== here?.id) continue;
      try { for (const e of buildState(d).ents) if (!kinds.has(e.kind)) kinds.set(e.kind, { e, room: d.name }); } catch { /* a room that will not build adds nothing */ }
    }
    metCache.key = key; metCache.kinds = kinds;
  }
  const kinds = new Map(metCache.kinds);
  // what the room has made since (steam off hot water, a floe) counts as met too
  for (const e of here?.ents ?? []) if (!e.dead && !kinds.has(e.kind)) kinds.set(e.kind, { e, room: ALL_LEVELS.find((d) => d.id === here!.id)?.name ?? "" });
  return ORDER.filter((k) => kinds.has(k)).map((kind) => ({ kind, ...kinds.get(kind)! }));
}

/** The thing as it stands in a room before anything has been said to it. */
function plain(e: Ent): Ent {
  const k = e.kind;
  return {
    id: 7, kind: k, x: 0, y: 0, dir: k === "mirror" ? 1 : 0, color: e.color, word: e.word, socket: e.socket, rail: e.rail, pivot: e.pivot, asleep: e.asleep,
    burning: k === "brazier", closed: k === "door" || k === "gate", props: k === "stair" ? Q.UP : k === "coal" ? Q.HOT : 0, neg: 0, given: 0,
  };
}
/** Draw one of his things, as it looks in the world. */
function drawItem(c: C, e: Ent, x: number, y: number, T: number, now: number, icon: boolean) {
  c.save(); drawEnt(c, plain(e), x, y, T, { t: now, alpha: c.globalAlpha, open: 0, still: 0, icon, shore: e.kind === "water" ? 0 : undefined }); c.restore();
}

export class Notebook {
  private i: number;
  private at = -1;
  private edit = false;
  private hits: { x: number; y: number; w: number; h: number; f: () => void }[] = [];
  private field: HTMLInputElement | null = null;
  /** 0 the glyphs, 1 the things met with. */
  private page = 0;
  private j = 0;
  private items: { kind: Kind; e: Ent; room: string }[];

  constructor(private close: () => void, here?: { id: string; ents: Ent[] }) {
    this.i = Math.max(0, save.seen.length - 1); audio.sfx("page");
    this.items = metItems(here); this.j = Math.max(0, this.items.length - 1);
  }
  private get sign(): Sign | undefined { return this.page === 0 ? (save.seen[this.i] as Sign | undefined) : undefined; }
  private turnTo(p: number) { if (p === this.page) return; this.done(); this.page = p; audio.sfx("page"); }

  private write() {
    if (!this.sign) return;
    this.edit = true;
    // on a touch screen the letters have to come from the system's own keyboard
    if (app.input !== "touch") return;
    const f = (this.field = document.createElement("input"));
    f.maxLength = 16; f.value = save.names[this.sign] ?? "";
    f.style.cssText = "position:fixed;left:10%;top:0;width:80%;opacity:0.01;font-size:16px";
    f.oninput = () => { if (this.sign) save.names[this.sign] = f.value; };
    f.onblur = () => this.done();
    f.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") f.blur(); };
    document.body.append(f); f.focus();
  }
  private done() { this.edit = false; storeSave(); const f = this.field; this.field = null; f?.remove(); }

  /** Letters go to the name being written, not to the game. */
  typing(e: KeyboardEvent): boolean {
    if (!this.edit || !this.sign) return false;
    const n = save.names[this.sign] ?? "";
    if (e.key === "Enter" || e.key === "Escape" || e.key === "Tab") { this.done(); audio.sfx("on"); }
    else if (e.key === "Backspace") save.names[this.sign] = n.slice(0, -1);
    else if (e.key.length === 1 && n.length < 16) save.names[this.sign] = n + e.key;
    return true;
  }
  key(code: string) {
    const n = this.page === 0 ? save.seen.length : this.items.length, row = this.page === 0 ? 4 : ICOLS;
    const go = (d: number) => {
      const at = this.page === 0 ? this.i : this.j, j = Math.round(clamp01((at + d) / Math.max(1, n - 1)) * Math.max(0, n - 1));
      if (j !== at) { if (this.page === 0) this.i = j; else this.j = j; audio.sfx("page"); }
      // stepping on past the last glyph opens the things met with, and back past the first thing returns to the glyphs
      else if (d === 1 && this.page === 0) { this.turnTo(1); this.j = 0; }
      else if (d === -1 && this.page === 1) { this.turnTo(0); this.i = Math.max(0, save.seen.length - 1); }
    };
    if (code === "Escape" || code === "KeyN" || code === "KeyU") { this.done(); audio.sfx("back"); this.close(); }
    else if (code === "Tab" || code === "TurnTablet" || code === "PageDown" || code === "PageUp") this.turnTo(1 - this.page);
    else if (code === "ArrowLeft" || code === "KeyA") go(-1);
    else if (code === "ArrowRight" || code === "KeyD") go(1);
    else if (code === "ArrowUp" || code === "KeyQ" || code === "KeyE" || code === "KeyW") go(-row);
    else if (code === "ArrowDown" || code === "KeyX" || code === "KeyZ") go(row);
    else if ((code === "Enter" || code === "Space") && app.input === "keys") this.write();
  }
  click(x: number, y: number) {
    for (const h of this.hits) if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { h.f(); return; }
    if (this.edit) this.done();
  }

  draw(c: C, w: number, h: number, now: number) {
    if (this.at < 0) this.at = now;
    // the book always fits: on a tall screen it simply gets smaller
    const u = Math.min(w / 1010, h / 680), k = ease((now - this.at) / 0.35);
    const W = u * 940, H = u * 610, x0 = w / 2 - W / 2, y0 = h / 2 - H / 2 + (1 - k) * u * 60;
    this.hits = [{ x: x0 + W - u * 52, y: y0, w: u * 52, h: u * 52, f: () => this.key("Escape") }];
    c.save();
    c.fillStyle = `rgba(5,5,10,${0.72 * k})`; c.fillRect(0, 0, w, h); c.globalAlpha = k;
    c.fillStyle = "#3a2013"; c.beginPath(); c.roundRect(x0 - u * 14, y0 - u * 14, W + u * 28, H + u * 28, u * 16); c.fill();
    c.strokeStyle = rgba(GOLD, 0.4); c.lineWidth = u * 1.5; c.stroke();
    const g = c.createLinearGradient(x0, 0, x0 + W, 0);
    for (const [p, q] of [[0, "#efe0bd"], [0.47, "#f5e9cc"], [0.5, "#c9b488"], [0.53, "#f5e9cc"], [1, "#e9d8b0"]] as const) g.addColorStop(p, q);
    c.fillStyle = g; c.fillRect(x0, y0, W, H);
    c.strokeStyle = "rgba(90,60,25,0.13)"; c.lineWidth = 1;
    for (let y = y0 + u * 74; y < y0 + H - u * 20; y += u * 26) { c.beginPath(); c.moveTo(x0 + u * 24, y); c.lineTo(x0 + W - u * 24, y); c.stroke(); }
    const text = (s: string, x: number, y: number, size: number, col: string) => { c.font = `italic 500 ${u * size}px ${FONT_TEXT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = col; c.fillText(s, x, y); };
    // the two parts of the book, each headed in capitals: the one open is inked and ruled under, the other faint
    ([["GLYPHS", x0 + W * 0.115], ["ITEMS MET WITH", x0 + W * 0.335]] as const).forEach(([title, tx], p) => {
      const on = p === this.page;
      c.textBaseline = "middle"; c.textAlign = "center"; c.font = `600 ${u * 17}px ${FONT_DISPLAY}`; c.fillStyle = on ? INK : inkA(0.5);
      const tw = spaced(c, title, tx, y0 + u * 38, u * 3);
      if (on) { c.strokeStyle = "rgba(184,69,47,0.75)"; c.lineWidth = u * 1.6; c.beginPath(); c.moveTo(tx - tw / 2, y0 + u * 52); c.lineTo(tx + tw / 2, y0 + u * 52); c.stroke(); }
      this.hits.push({ x: tx - tw / 2 - u * 12, y: y0 + u * 14, w: tw + u * 24, h: u * 48, f: () => this.turnTo(p) });
    });
    c.fillStyle = inkA(0.3); c.beginPath(); c.arc(x0 + W * 0.212, y0 + u * 38, u * 2.4, 0, 6.283); c.fill();
    if (this.page === 1) this.drawItems(c, u, x0, y0, W, H, now, text);
    else this.drawGlyphs(c, u, x0, y0, W, H, now, text);
    this.corner(c, u, x0, y0, W, H, now);
    text("×", x0 + W - u * 26, y0 + u * 26, 32, INK);
    c.restore();
  }

  /** A turned-up corner says the book goes on: on the right while the glyphs are open, on the left for the way back.
   *  It can be clicked, and the key that turns the page is written beside it. */
  private corner(c: C, u: number, x0: number, y0: number, W: number, H: number, now: number) {
    const fwd = this.page === 0, sx = fwd ? -1 : 1, cx = fwd ? x0 + W : x0, cy = y0 + H;
    const cs = u * (40 + 4 * Math.sin(now * 2.4));
    // the corner folded back: the cover shows where it was, the back of the paper lies over the page
    c.fillStyle = "#3a2013"; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + sx * cs, cy); c.lineTo(cx, cy - cs); c.closePath(); c.fill();
    c.save(); c.shadowColor = "rgba(40,20,5,0.35)"; c.shadowBlur = u * 8; c.shadowOffsetX = sx * u * 2; c.shadowOffsetY = -u * 2;
    const g = c.createLinearGradient(cx, cy, cx + sx * cs, cy - cs); g.addColorStop(0, "#c9b07e"); g.addColorStop(1, "#ead9b0");
    c.fillStyle = g; c.beginPath(); c.moveTo(cx + sx * cs, cy); c.lineTo(cx, cy - cs); c.lineTo(cx + sx * cs, cy - cs); c.closePath(); c.fill(); c.restore();
    c.strokeStyle = "rgba(90,60,25,0.45)"; c.lineWidth = Math.max(1, u * 0.9); c.beginPath(); c.moveTo(cx + sx * cs, cy); c.lineTo(cx, cy - cs); c.stroke();
    // beside it: where it leads, and the key for it on this device
    // in a chamber the page turns with READ (and TURN on a controller); on the map, with the menus' own page key
    const room = !!app.scene?.hex, ids = room ? (app.input === "pad" ? ["read", "turn"] : ["read"]) : ["page"];
    const key = app.input === "touch" ? "" : ids.map((id) => short(app.input as "pad" | "keys", id)).filter(Boolean).join(" / ") || (app.input === "keys" ? "PG DN" : "");
    const label = fwd ? "ITEMS MET WITH  ▸" : "◂  GLYPHS";
    c.textBaseline = "middle"; c.font = `600 ${u * 12}px ${FONT_DISPLAY}`;
    const lw = c.measureText(label).width + label.length * u * 1.6;
    c.font = `700 ${u * 11}px ${FONT_DISPLAY}`;
    const kw = key ? c.measureText(key).width + key.length * u * 1.2 + u * 14 : 0;
    const y = cy - u * 22, gap = u * 10, total = lw + (kw ? kw + gap : 0);
    let x = fwd ? cx - u * 58 - total : cx + u * 58;
    this.hits.push({ x: Math.min(x, cx) - u * 6, y: cy - u * 58, w: total + u * 64, h: u * 58, f: () => this.turnTo(1 - this.page) });
    const draw = (s: string, size: number, weight: number, sp: number) => { c.font = `${weight} ${u * size}px ${FONT_DISPLAY}`; c.textAlign = "left"; c.fillStyle = inkA(0.78); spaced(c, s, x + (c.measureText(s).width + s.length * u * sp) / 2, y + u * 0.5, u * sp); };
    const chip = () => {
      c.strokeStyle = inkA(0.5); c.lineWidth = Math.max(1, u * 1); c.beginPath(); c.roundRect(x, y - u * 10, kw, u * 20, u * 3.5); c.stroke();
      c.save(); x += u * 7; draw(key, 11, 700, 1.2); c.restore(); x += kw - u * 7 + gap;
    };
    if (fwd) { if (kw) chip(); draw(label, 12, 600, 1.6); }
    else { draw(label, 12, 600, 1.6); x += lw + gap; if (kw) chip(); }
  }

  private drawGlyphs(c: C, u: number, x0: number, y0: number, W: number, H: number, now: number, text: (s: string, x: number, y: number, size: number, col: string) => void) {
    save.seen.forEach((s, i) => {
      const cx = x0 + u * 78 + (i % 4) * u * 104, cy = y0 + u * 112 + Math.floor(i / 4) * u * 104;
      this.hits.push({ x: cx - u * 48, y: cy - u * 48, w: u * 96, h: u * 100, f: () => { this.done(); this.i = i; audio.sfx("page"); } });
      if (i === this.i) { c.fillStyle = "rgba(184,69,47,0.14)"; c.beginPath(); c.arc(cx, cy, u * 46, 0, 6.283); c.fill(); c.strokeStyle = "rgba(184,69,47,0.6)"; c.lineWidth = u * 2; c.stroke(); }
      drawSign(c, s as Sign, cx, cy - u * 5, u * 46, INK);
      text(save.names[s] || "?", cx, cy + u * 38, 17, inkA(0.8));
    });
    // the colours he has used, each by its own mark
    const cols = COLORS.filter((q) => save.used.includes("verb:" + q));
    cols.forEach((q, i) => {
      const x = x0 + u * 36 + (i % 4) * u * 106, y = y0 + H - u * (cols.length > 4 ? 66 : 36) + Math.floor(i / 4) * u * 32;
      c.fillStyle = "#1b1521"; c.fillRect(x, y - u * 9, u * 36, u * 18); verbBar(c, x, y, u * 36, u * 12, q, now);
      text(VERB[q].toLowerCase(), x + u * 70, y, 15, inkA(0.85));
    });

    const s = this.sign, px = x0 + W * 0.75;
    if (s) {
      const used = save.used.includes(s), n = save.names[s] ?? "", by = y0 + u * 402;
      face(c, s, px, y0 + u * 120, u * 190, now, { flat: true });
      if (used) drawScene(c, s, px, y0 + u * 292, u * 360, u * 140, now);
      else {
        c.setLineDash([u * 5, u * 6]); c.strokeStyle = inkA(0.4); c.lineWidth = u * 1.4; c.strokeRect(px - u * 150, y0 + u * 232, u * 300, u * 120); c.setLineDash([]);
        text("Not yet seen at work", px, y0 + u * 292, 20, inkA(0.55));
      }
      this.hits.push({ x: px - u * 160, y: by - u * 30, w: u * 320, h: u * 60, f: () => this.write() });
      c.strokeStyle = this.edit ? "#b8452f" : inkA(0.45); c.lineWidth = u * 1.6; c.beginPath(); c.moveTo(px - u * 150, by + u * 20); c.lineTo(px + u * 150, by + u * 20); c.stroke();
      text(n + (this.edit && now % 1 < 0.55 ? "|" : "") || (this.edit ? "" : "I call it…"), px, by, 28, n || this.edit ? "#5a1c08" : inkA(0.45));
      if (used) { text("", px, 0, 21, INK); wrap(c, READING[s], px, y0 + u * 462, W * 0.4, u * 26); }
    } else text("Nothing yet to record.", px, y0 + H / 2, 22, inkA(0.6));
  }

  /** The things met with: a grid of small pictures, and the one chosen drawn large, with what he made of it. */
  private drawItems(c: C, u: number, x0: number, y0: number, W: number, H: number, now: number, text: (s: string, x: number, y: number, size: number, col: string) => void) {
    const NOTE = new Map(ITEMS.map(([k, n, d]) => [k, [n, d]]));
    this.items.forEach((it, i) => {
      const cx = x0 + W * 0.25 + ((i % ICOLS) - (ICOLS - 1) / 2) * u * 74, cy = y0 + u * 108 + Math.floor(i / ICOLS) * u * 92;
      this.hits.push({ x: cx - u * 36, y: cy - u * 40, w: u * 72, h: u * 88, f: () => { this.j = i; audio.sfx("page"); } });
      if (i === this.j) { c.fillStyle = "rgba(184,69,47,0.14)"; c.beginPath(); c.arc(cx, cy, u * 35, 0, 6.283); c.fill(); c.strokeStyle = "rgba(184,69,47,0.6)"; c.lineWidth = u * 2; c.stroke(); }
      drawItem(c, it.e, cx, cy - u * 2, u * 46, now, true);
      text(NOTE.get(it.kind)![0].replace(/^The /, ""), cx, cy + u * 36, 15, inkA(0.8));
    });
    const it = this.items[this.j], px = x0 + W * 0.75;
    if (!it) { text("Nothing yet to record.", px, y0 + H / 2, 22, inkA(0.6)); return; }
    const [name, note] = NOTE.get(it.kind)!;
    // the thing drawn large, as it stands in the chamber: a hex of floor stone pasted in like a print
    const py = y0 + u * 168, R = u * 118;
    c.save();
    c.shadowColor = "rgba(40,24,8,0.35)"; c.shadowBlur = u * 14; c.shadowOffsetY = u * 4;
    c.beginPath(); hexPath(c, px, py, R * Math.sqrt(3)); c.fillStyle = "#16121c"; c.fill();
    c.restore();
    c.save(); c.beginPath(); hexPath(c, px, py, R * Math.sqrt(3)); c.clip();
    const fl = c.createRadialGradient(px - R * 0.2, py - R * 0.35, R * 0.1, px, py, R * 1.1);
    fl.addColorStop(0, "#4a3d36"); fl.addColorStop(0.6, "#2b2229"); fl.addColorStop(1, "#141018");
    c.fillStyle = fl; c.fillRect(px - R, py - R, R * 2, R * 2);
    // the joints of the floor
    c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = u * 1.2;
    for (const [ax, ay] of [[-1, -0.5], [1, -0.5], [0, 1]]) { c.beginPath(); c.moveTo(px, py + R * 0.08); c.lineTo(px + ax * R * 0.87, py + R * 0.08 + ay * R); c.stroke(); }
    drawItem(c, it.e, px, py + R * 0.04, R * 1.02, now, false);
    c.restore();
    c.beginPath(); hexPath(c, px, py, R * Math.sqrt(3)); c.strokeStyle = rgba(GOLD, 0.55); c.lineWidth = u * 2; c.stroke();
    c.beginPath(); hexPath(c, px, py, (R + u * 7) * Math.sqrt(3)); c.strokeStyle = inkA(0.35); c.lineWidth = u * 1; c.stroke();
    c.textBaseline = "middle"; c.textAlign = "center"; c.fillStyle = INK; c.font = `600 ${u * 24}px ${FONT_DISPLAY}`;
    spaced(c, name.toUpperCase(), px, y0 + u * 338, u * 3);
    text(it.room ? `first met with in ${it.room}` : "", px, y0 + u * 370, 17, inkA(0.6));
    c.fillStyle = INK; c.font = `italic 500 ${u * 21}px ${FONT_TEXT}`; wrap(c, note, px, y0 + u * 430, W * 0.4, u * 26);
  }
}

function wrap(c: C, text: string, x: number, y: number, w: number, lh: number) {
  let line = "";
  for (const q of text.split(" ")) {
    if (line && c.measureText(line + " " + q).width > w) { c.fillText(line, x, y); y += lh; line = q; } else line = line ? line + " " + q : q;
  }
  c.fillText(line, x, y);
}

/** Every new sign in a room goes in the book the first time he sees it. */
export function meet(words: string[]): boolean {
  let fresh = false;
  for (const s of SIGNS) if (words.includes(s) && !save.seen.includes(s)) { save.seen.push(s); fresh = true; }
  if (fresh) storeSave();
  return fresh;
}

/** A tablet lifted off the floor and turned in the hand. The back stays blank until the sign has been seen to work. */
export class Turned {
  private at = -1;
  private flip = 0;
  private to = 0;
  constructor(private word: string, private close: () => void) { audio.sfx("page"); }
  key(code: string) { if (code === "Escape" || code === "KeyU") { audio.sfx("back"); this.close(); } else this.turn(); }
  click(_x: number, _y: number) { this.turn(); }
  private turn() { if (this.to) { audio.sfx("back"); this.close(); } else { this.to = 1; audio.sfx("page"); } }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    if (this.at < 0) this.at = now;
    const k = ease((now - this.at) / 0.3), T = Math.min(w, h) * 0.62 * (0.6 + 0.4 * k);
    this.flip += (this.to - this.flip) * Math.min(1, dt * 7);
    const a = this.flip * Math.PI, s = this.word as Sign;
    c.save();
    c.fillStyle = `rgba(5,5,10,${0.75 * k})`; c.fillRect(0, 0, w, h); c.globalAlpha = clamp01(k);
    c.translate(w / 2, h / 2 + Math.sin(now * 1.3) * T * 0.01); c.scale(Math.max(0.02, Math.abs(Math.cos(a))), 1);
    if (Math.cos(a) > 0) face(c, this.word, 0, 0, T, now, { blank: !save.used.includes("VYSE") });
    else {
      c.fillStyle = "#24170b"; c.beginPath(); c.roundRect(-T * 0.36, -T * 0.38, T * 0.72, T * 0.8, T * 0.09); c.fill();
      c.fillStyle = "#d9c08d"; c.beginPath(); c.roundRect(-T * 0.35, -T * 0.37, T * 0.7, T * 0.74, T * 0.08); c.fill();
      if (SIGNS.includes(s) && save.used.includes(s)) drawScene(c, s, 0, 0, T * 0.62, T * 0.5, now);
      else { c.strokeStyle = "rgba(80,50,20,0.25)"; c.lineWidth = T * 0.005; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-T * 0.28 + i * T * 0.065, -T * 0.3); c.lineTo(-T * 0.31 + i * T * 0.07, T * 0.3); c.stroke(); } }
    }
    c.restore();
  }
}
