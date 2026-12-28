// The settings: one menu whose lines change as you walk between its pages.
import { app } from "../app";
import { audio } from "../audio/audio";
import { resetSave, save, SaveData, setSolved, storeSave } from "../save";
import { SHORTEST } from "../../tests/shortest";
import { bar, Menu, MenuItem } from "./common";
import { TIERS, gates, floorNo } from "../levels";
import { PADDLES, first, paddle, restoreDefaults } from "../input";
import { BindPage } from "./controls";
import { LANGS, everyLang, lang, t, tk } from "../i18n";
/** Every value the language line can show, in every language: worked out once. */
let allValues: string[] | undefined;
import { isDevBuild } from "../devmode";
import type { LevelDef } from "../core/level";

/** Hands the saved choices to the sound engine. */
export function applyAudio() {
  audio.masterVol = save.master; audio.sfxVol = save.sfx; audio.musicVol = save.music;
  audio.ambVol = save.ambience; audio.bgMute = save.bgMute;
  audio.volumes();
}

type Vol = "master" | "sfx" | "music" | "ambience";
type Flag = "bgMute" | "shake" | "motes" | "hints" | "prompts" | "scribe" | "openAll" | "devNotebook";
// i18n: Settings, Play: how fast VYSE walks while a key is held
const PACE = [tk("Unhurried"), tk("Steady"), tk("Swift")];
/** Milliseconds between steps while a key is held. */
export const paceMs = () => [150, 105, 72][save.pace] ?? 105;

// i18n: Settings, Picture: the colour-blind aid: off, symbols on every coloured light, or symbols and a colour-blind-safe palette
const AID = [tk("Off"), tk("Symbols"), tk("Symbols and safe colours")];

/** `exits`: ways out of the game shown at the foot of the top page (from a chamber: to the map, to the main menu). */
/** `open: "developer"` opens the Developer page on its own (from the main menu or the pause menu), its Back going to `back`.
 *  `at`: opened over the map, the room whose door VYSE stands at. */
export function settingsMenu(back: () => void, exits: MenuItem[] = [], open?: "developer", at?: () => LevelDef | null): Menu {
  const menu = new Menu([], tk("Settings"));
  const show = (title: string, items: MenuItem[], index = 0) => { menu.title = title; menu.items = items; menu.index = index; };

  const volume = (label: string, k: Vol): MenuItem => ({
    label,
    value: () => bar(save[k]),
    adjust: (d) => {
      save[k] = Math.max(0, Math.min(1, Math.round((save[k] + d * 0.1) * 10) / 10));
      applyAudio(); storeSave();
      // each slider answers with the kind of sound it sets
      if (k === "sfx") audio.sfx("step"); else audio.tick(save[k]);
    },
  });
  const flag = (label: string, k: Flag, then?: () => void): MenuItem => ({
    label,
    value: () => (save[k] ? t("On") : t("Off")),  // i18n: the value of a setting that is switched on or off, shown in capitals
    adjust: () => { (save as SaveData)[k] = !save[k]; storeSave(); then?.(); audio.sfx(save[k] ? "on" : "off"); },
  });

  const top = (index = 0) => show(tk("Settings"), [
    { label: tk("Sound"), select: sound },
    { label: tk("Picture"), select: picture },
    { label: tk("Play"), select: play },
    { label: tk("Controls"), select: controls },
    language,
    { label: tk("Erase progress"), select: erase },
    ...exits,
    { label: tk("Back"), select: back },
  ], index);
  // the language, each named in itself; "Automatic" follows the browser. The menu reads its words afresh every frame,
  // so the whole page changes language at once
  const language: MenuItem = {
    // i18n: Settings: the language of the game; the value beside it is each language's own name
    label: tk("Language"),
    value: () => {
      const named = (code: string) => LANGS.find((l) => l.code === code)?.name ?? code;
      // i18n: Settings, Language: follow the browser's language; {language} is that language's own name
      return save.lang ? named(save.lang) : t("Automatic ({language})", { language: named(lang()) });
    },
    // the widest it can be in any language, so the page keeps one size as the languages go by
    values: () => (allValues ??= [...LANGS.flatMap((l) => everyLang("Automatic ({language})", { language: l.name })), ...LANGS.map((l) => l.name)]),
    adjust: (d) => {
      const codes = [undefined, ...LANGS.map((l) => l.code)];
      const i = Math.max(0, codes.indexOf(save.lang));
      save.lang = codes[(i + d + codes.length) % codes.length];
      storeSave();
    },
  };
  const sound = () => show(tk("Sound"), [
    // i18n: Settings, Sound: the master volume
    volume(tk("Everything"), "master"),
    volume(tk("Music"), "music"),
    volume(tk("Effects"), "sfx"),
    volume(tk("Ambience"), "ambience"),
    // i18n: Settings, Sound: silent while the game's window is not in front
    flag(tk("Quiet when hidden"), "bgMute", applyAudio),
    { label: tk("Back"), select: () => top(0) },
  ]);
  const picture = () => show(tk("Picture"), [
    { label: tk("Full screen"), value: () => first(app.input === "pad" ? "pad" : "keys", "full"), select: () => app.fullscreen() },
    // i18n: Settings, Picture: the screen shakes when you walk into something
    flag(tk("Shudder on impact"), "shake"),
    // i18n: Settings, Picture: drifting dust and sparks in the air
    flag(tk("Dust and embers"), "motes"),
    // i18n: Settings, Picture: switched off, no insects, spiders or other crawling creatures wander the rooms and the map, for players who can't bear them
    {
      label: tk("Insects and spiders"), value: () => (save.noBugs ? t("Off") : t("On")),
      adjust: () => { save.noBugs = !save.noBugs; storeSave(); audio.sfx(save.noBugs ? "off" : "on"); },
    },
    {
      label: tk("Colour-blind aid"), value: () => t(AID[save.colorAid ?? 0]),
      adjust: (d) => { save.colorAid = ((save.colorAid ?? 0) + d + AID.length) % AID.length; storeSave(); audio.sfx("move"); },
    },
    { label: tk("Back"), select: () => top(1) },
  ]);
  const play = () => show(tk("Play"), [
    {
      label: tk("Walking pace"), value: () => t(PACE[save.pace] ?? PACE[1]),
      adjust: (d) => { save.pace = Math.max(0, Math.min(2, save.pace + d)); storeSave(); audio.tick(save.pace / 2); },
    },
    // i18n: Settings, Play: the line of advice under a room's name
    flag(tk("Words of advice"), "hints"),
    // i18n: Settings, Play: the keys shown along the bottom of a room
    flag(tk("Key prompts"), "prompts"),
    // i18n: Settings, Play: after ten minutes in a room, a wordless mark shows a good next step
    { ...flag(tk("The scribe's nudges"), "scribe"), note: tk("After ten minutes in a room, a ring shows the next step") },
    { label: tk("Back"), select: () => top(2) },
  ]);
  // The Developer page: only in a dev build (src/devmode.ts), and the one home of everything for testing. Its words
  // are plain English, kept out of the translations on purpose.
  const devTop = () => (open === "developer" ? back() : top());
  /** The room being played, if the settings were opened from inside one; on the map, the one he stands at the door of. */
  const roomHere = (): LevelDef | null => { if (at) return at(); const sc = app.scene as unknown as { def?: LevelDef; vyseId?: number } | null; return sc && sc.def && sc.vyseId !== undefined ? sc.def : null; };
  const visit = (kind: "anubis" | "mecha", tribute = false) => {
    const d = roomHere();
    Promise.all([import("../render/critters/anubis"), import("./map")]).then(([a, m]) => { a.summonAnubis(kind, tribute); app.go(new m.MapScene(d?.id ?? null)); });
  };
  // the small rare things of the rooms, on demand: in a room with the floor for them
  const drama = (what: string) => {
    const def = TIERS.flatMap((f) => f.rooms).find((r) => r.id === "2-4")!;
    Promise.all([import("../render/critters/roomlife"), import("./play")]).then(([r, m]) => { r.askDrama(what); app.go(new m.PlayScene(def)); });
  };
  const developer = (index = 0) => show("Developer", [
    // this room, opened as a copy in the designer: its solver shows the way through
    {
      label: "Edit current room",
      value: () => { const d = roomHere(); return d ? d.id : "Not in a room"; },
      select: () => {
        const from = app.scene, d = roomHere();
        if (!d) { audio.sfx("off"); return; }
        import("./designer/designer").then((m) => app.go(new m.DesignerScene(() => from!, d)));
      },
    },
    { label: "Puzzle designer", select: () => {
      const from = app.scene;
      import("./designer/designer").then((m) => app.go(new m.DesignerScene(from ? () => from : undefined)));
    } },
    { label: "Play the opening", select: () => {
      const from = app.scene;
      import("./intro").then((m) => app.go(new m.IntroScene(() => (from ? app.go(from) : import("./title").then((t) => app.go(new t.TitleScene()))))));
    } },
    { label: "Play the ending", select: () => {
      const from = app.scene;
      import("./end").then((m) => app.go(new m.EndScene(() => (from ? app.go(from) : import("./title").then((t) => app.go(new t.TitleScene()))))));
    } },
    // the rare visit, on demand: to the map, and he comes out of a door there
    { label: "See Anubis animation", select: () => visit("anubis") },
    { label: "See mecha Anubis animation", select: () => visit("mecha") },
    { label: "See Anubis tribute", select: () => visit("anubis", true) },
    { label: "See mecha Anubis tribute", select: () => visit("mecha", true) },
    { label: "See mongoose beat cobra", select: () => drama("mongoose") },
    { label: "See cobra beat mongoose", select: () => drama("mongoose-loses") },
    { label: "See mongoose chase cobra", select: () => drama("mongoose-start") },
    { label: "See cobra hunt mouse", select: () => drama("hunt") },
    { label: "Go to room", select: () => goFloor() },
    flag("Unlock every room", "openAll", () => { gates.open = !!save.openAll; }),
    flag("Show every notebook entry", "devNotebook"),
    // the room being played, solved or not in the save (a fresh mark takes the room's shortest)
    {
      label: "Current room solved",
      value: () => { const d = roomHere(); return !d ? "Not in a room" : d.id in save.solved ? t("On") : t("Off"); },
      adjust: () => {
        const d = roomHere();
        if (!d) { audio.sfx("off"); return; }
        const on = !(d.id in save.solved);
        setSolved(d.id, on ? SHORTEST[d.id] ?? 0 : null);
        audio.sfx(on ? "on" : "off");
      },
    },
    {
      label: "Mark new-rule rooms on the map", value: () => (save.devMarks ? t("On") : t("Off")),
      adjust: () => { save.devMarks = !save.devMarks; storeSave(); audio.sfx(save.devMarks ? "on" : "off"); },
    },
    { label: tk("Back"), select: devTop },
  ], index);
  // any room, played at once (as ?room= does on the dev server)
  const goFloor = (index = 0) => show("Go to room", [
    ...TIERS.filter((f) => f.rooms.length).map((f, i) => ({ label: f.n === 9 ? f.name : `Floor ${floorNo(f.n)} · ${f.name}`, select: () => goRoom(f, i) })),
    { label: tk("Back"), select: () => developer(12) },
  ], index);
  const goRoom = (f: (typeof TIERS)[number], at: number) => show(`${f.n === 9 ? "The Apex" : "Floor " + floorNo(f.n)}`, [
    ...f.rooms.map((r) => ({ label: `${r.id}  ${r.name}`, select: () => { import("./play").then((m) => app.go(new m.PlayScene(r))); } })),
    { label: tk("Back"), select: () => goFloor(at) },
  ]);
  // every action can be rebound, on the keyboard and on a controller, on pages of their own (see controls.ts)
  const bindings = (dev: "keys" | "pad", at: number, paddles = false) => { menu.page = new BindPage(dev, () => { menu.page = null; controls(at); }, paddles); };
  const controls = (index = 0) => show(tk("Controls"), [
    { label: tk("Keyboard"), select: () => bindings("keys", 0) },
    { label: tk("Controller"), select: () => bindings("pad", 1) },
    {
      // the back buttons (a Steam Deck's L4 R4 L5 R5, an Elite pad's paddles) walking the four slants
      // i18n: Settings, Controls: the controller's back buttons (grip paddles); the value is "Diagonal" when they walk the four diagonals
      label: tk("Controller back buttons"), value: () => (save.backDiag ? t("Diagonal") : t("Off")),
      adjust: () => {
        save.backDiag = !save.backDiag; storeSave(); audio.sfx(save.backDiag ? "on" : "off");
        // the first time, ask for each back button in turn
        if (save.backDiag && !PADDLES.some((p) => paddle(p.id))) bindings("pad", 2, true);
      },
    },
    { label: tk("Restore defaults"), select: () => show(tk("Restore the default controls?"), [
      { label: tk("Keep mine"), select: () => controls(3) },
      { label: tk("Restore"), select: () => { restoreDefaults(); audio.sfx("erase"); controls(3); } },
    ]) },
    { label: tk("Back"), select: () => top(3) },
  ], index);
  const erase = () => show(tk("Erase all progress?"), [
    { label: tk("Keep it"), select: () => top(5) },
    {
      label: tk("Erase"), select: () => {
        resetSave(); audio.sfx("erase");
        import("./title").then((m) => app.go(new m.TitleScene()));
      },
    },
  ]);
  if (open === "developer" && isDevBuild()) developer(); else top();
  // ?settings=3&controls=keys (or pad, or paddles) opens a Controls list directly: for screenshots and checks
  const q = isDevBuild() ? new URLSearchParams(location.search).get("controls") : null;
  if (q) { controls(); bindings(q === "keys" ? "keys" : "pad", q === "keys" ? 0 : 1, q === "paddles"); }
  return menu;
}
