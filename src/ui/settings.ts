// The settings: one menu whose lines change as you walk between its pages.
import { app } from "../app";
import { audio } from "../audio/audio";
import { resetSave, save, SaveData, storeSave } from "../save";
import { bar, Menu, MenuItem } from "./common";

/** Hands the saved choices to the sound engine. */
export function applyAudio() {
  audio.masterVol = save.master; audio.sfxVol = save.sfx; audio.musicVol = save.music;
  audio.ambVol = save.ambience; audio.bgMute = save.bgMute;
  audio.volumes();
}

type Vol = "master" | "sfx" | "music" | "ambience";
type Flag = "bgMute" | "shake" | "motes" | "hints" | "prompts" | "scribe";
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
  const info = (label: string, keys: string): MenuItem => ({ label, value: () => keys });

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
    { label: "Full screen", value: () => "F", select: () => app.fullscreen() },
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
    { label: "Back", select: () => top(2) },
  ]);
  const controls = () => show("Controls", [
    info("Up-left  ·  Up-right", "Q  ·  E   or   7  ·  9"),
    info("Left  ·  Right", "A  ·  D   or   4  ·  6"),
    info("Down-left  ·  Down-right", "Z  ·  X   or   1  ·  3"),
    info("Straight up, down", "W  ·  S   or   8  ·  2"),
    info("Wait a turn", "Space   or   5"),
    info("Undo  ·  Redo  ·  Restart", "U  ·  Y  ·  R"),
    info("Notebook  ·  Turn a tablet", "N  ·  Click it"),
    info("Read the light", "Hold Tab"),
    info("Menu", "Esc"),
    { label: "Back", select: () => top(3) },
  ], 9);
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
  return menu;
}
