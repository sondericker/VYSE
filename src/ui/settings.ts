// The settings: one menu whose lines change as you walk between its pages.
import { app } from "../app";
import { audio } from "../audio/audio";
import { resetSave, save, SaveData, storeSave } from "../save";
import { bar, Menu, MenuItem } from "./common";
import { gates } from "../levels";
import { PADDLES, first, paddle, restoreDefaults } from "../input";
import { BindPage } from "./controls";

/** Hands the saved choices to the sound engine. */
export function applyAudio() {
  audio.masterVol = save.master; audio.sfxVol = save.sfx; audio.musicVol = save.music;
  audio.ambVol = save.ambience; audio.bgMute = save.bgMute;
  audio.volumes();
}

type Vol = "master" | "sfx" | "music" | "ambience";
type Flag = "bgMute" | "shake" | "motes" | "hints" | "prompts" | "scribe" | "openAll";
const PACE = ["Unhurried", "Steady", "Swift"];
/** Milliseconds between steps while a key is held. */
export const paceMs = () => [150, 105, 72][save.pace] ?? 105;

export function settingsMenu(back: () => void): Menu {
  const menu = new Menu([], "Settings");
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
    value: () => (save[k] ? "On" : "Off"),
    adjust: () => { (save as SaveData)[k] = !save[k]; storeSave(); then?.(); audio.sfx(save[k] ? "on" : "off"); },
  });

  const top = (index = 0) => show("Settings", [
    { label: "Sound", select: sound },
    { label: "Picture", select: picture },
    { label: "Play", select: play },
    { label: "Controls", select: controls },
    { label: "Erase progress", select: erase },
    { label: "Back", select: back },
  ], index);
  const sound = () => show("Sound", [
    volume("Everything", "master"),
    volume("Music", "music"),
    volume("Effects", "sfx"),
    volume("Ambience", "ambience"),
    flag("Quiet when hidden", "bgMute", applyAudio),
    { label: "Back", select: () => top(0) },
  ]);
  const picture = () => show("Picture", [
    { label: "Full screen", value: () => first(app.input === "pad" ? "pad" : "keys", "full"), select: () => app.fullscreen() },
    flag("Shudder on impact", "shake"),
    flag("Dust and embers", "motes"),
    { label: "Back", select: () => top(1) },
  ]);
  const play = () => show("Play", [
    {
      label: "Walking pace", value: () => PACE[save.pace] ?? PACE[1],
      adjust: (d) => { save.pace = Math.max(0, Math.min(2, save.pace + d)); storeSave(); audio.tick(save.pace / 2); },
    },
    flag("Words of advice", "hints"),
    flag("Key prompts", "prompts"),
    flag("The scribe's nudges", "scribe"),
    flag("Every floor open", "openAll", () => { gates.open = !!save.openAll; }),
    { label: "Back", select: () => top(2) },
  ]);
  // every action can be rebound, on the keyboard and on a controller, on pages of their own (see controls.ts)
  const bindings = (dev: "keys" | "pad", at: number, paddles = false) => { menu.page = new BindPage(dev, () => { menu.page = null; controls(at); }, paddles); };
  const controls = (index = 0) => show("Controls", [
    { label: "Keyboard", select: () => bindings("keys", 0) },
    { label: "Controller", select: () => bindings("pad", 1) },
    {
      // the back buttons (a Steam Deck's L4 R4 L5 R5, an Elite pad's paddles) walking the four slants
      label: "Back buttons", value: () => (save.backDiag ? "Diagonal" : "Off"),
      adjust: () => {
        save.backDiag = !save.backDiag; storeSave(); audio.sfx(save.backDiag ? "on" : "off");
        // the first time, ask for each back button in turn
        if (save.backDiag && !PADDLES.some((p) => paddle(p.id))) bindings("pad", 2, true);
      },
    },
    { label: "Restore defaults", select: () => show("Restore the default controls?", [
      { label: "Keep mine", select: () => controls(3) },
      { label: "Restore", select: () => { restoreDefaults(); audio.sfx("erase"); controls(3); } },
    ]) },
    { label: "Back", select: () => top(3) },
  ], index);
  const erase = () => show("Erase all progress?", [
    { label: "Keep it", select: () => top(4) },
    {
      label: "Erase", select: () => {
        resetSave(); audio.sfx("erase");
        import("./title").then((m) => app.go(new m.TitleScene()));
      },
    },
  ]);
  top();
  // ?settings=3&controls=keys (or pad, or paddles) opens a Controls list directly: for screenshots and checks
  const q = new URLSearchParams(location.search).get("controls");
  if (q) { controls(); bindings(q === "keys" ? "keys" : "pad", q === "keys" ? 0 : 1, q === "paddles"); }
  return menu;
}
