import "@fontsource/cinzel/500.css";
import "@fontsource/cinzel/600.css";
import "@fontsource/cinzel/700.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "@fontsource/cormorant-garamond/600-italic.css";
import "@fontsource/cormorant-garamond/700-italic.css";
import "@fontsource/cormorant-garamond/700.css";
import "@fontsource/jetbrains-mono/700.css";
import "@fontsource/jetbrains-mono/800.css";
import "@fontsource/space-grotesk/300.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "./style.css";
import { app } from "./app";
import { AudioEngine, Mood, audio } from "./audio/audio";
import { ALL_LEVELS } from "./levels";
import { loadSave, save } from "./save";
import { applyLocalRooms } from "./localrooms";
import { EndScene } from "./ui/end";
import { IntroScene } from "./ui/intro";
import { MapScene } from "./ui/map";
import { PlayScene } from "./ui/play";
import { applyAudio } from "./ui/settings";
import { SplashScene } from "./ui/splash";
import { TitleScene } from "./ui/title";
import { isDevBuild } from "./devmode";

applyLocalRooms();   // before the save looks at the rooms: an updated room is not a rebuilt one
loadSave();
applyAudio();

const fonts = [
  '700 20px "Cinzel"', '600 20px "Cinzel"', '500 20px "Cinzel"',
  '500 20px "Cormorant Garamond"', 'italic 500 20px "Cormorant Garamond"',
  'italic 600 20px "Cormorant Garamond"', 'italic 700 20px "Cormorant Garamond"', '700 20px "Cormorant Garamond"',
  '800 20px "JetBrains Mono"', '700 20px "JetBrains Mono"',
  '300 20px "Space Grotesk"', '500 20px "Space Grotesk"', '600 20px "Space Grotesk"',
];

async function boot() {
  try { await Promise.all(fonts.map((f) => document.fonts.load(f))); } catch { /* fall back to system fonts */ }
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  // ?room=1-3&moves=EEN opens a chamber directly, ?map opens the map: for screenshots and checks
  const q = new URLSearchParams(isDevBuild() ? location.search : "");
  // ?json={...} plays a room given in the address itself (a LevelDef), for trying pieces out
  const def = q.has("json") ? { id: "1-1", name: "Trial", ...JSON.parse(q.get("json")!) } : ALL_LEVELS.find((l) => l.id === q.get("room"));
  if (q.has("solved")) for (const id of q.get("solved")!.split(",")) save.solved[id] = 9;
  const first = q.has("intro") ? new IntroScene() : q.has("end") ? new EndScene() : def ? new PlayScene(def, q.get("moves") ?? "") : q.has("map") ? new MapScene(q.get("map") || null) : q.has("title") ? new TitleScene() : new SplashScene();
  if (q.has("inspect")) first.key?.("Tab", false);
  app.start(canvas, first);
  // a room file Windows opened VYSE with (or hands over while it runs) opens in the puzzle designer (dev copies)
  const rooms = isDevBuild() ? (window as any).vyse?.rooms : null;
  if (rooms?.opened) {
    const openRoom = (f: { path: string; text: string }) => import("./ui/designer/designer").then((m) => {
      const here = app.scene;
      if (here instanceof m.DesignerScene) { here.openExternal(f.path, f.text); return; }
      const d = new m.DesignerScene();
      app.go(d);
      d.openExternal(f.path, f.text);
    });
    rooms.opened().then((f: { path: string; text: string } | null) => { if (f) openRoom(f); });
    rooms.onOpen?.(openRoom);
  }
  // start the sound now: the desktop app may play at once; a browser holds it until the first key, click or touch
  audio.init();
  if (q.has("t")) app.skip(parseFloat(q.get("t")!));
  document.getElementById("boot")?.remove();
}
boot();

// For measuring the mix without ears (dev builds): renders some seconds of the score offline and returns 16-bit mono PCM.
if (isDevBuild()) (window as any).__render = async (mood: Mood, alien: number, secs: number, sfx: string[] = []) => {
  const sr = 32000;
  const ctx = new OfflineAudioContext(2, sr * secs, sr);
  const e = new AudioEngine();
  const only = (mood as string) === "sfxonly";
  e.alien = alien;
  if (only) { e.musicVol = 0; e.ambVol = 0; }
  e.boot(ctx, false);
  if (!only) { e.setMood(mood); e.schedule(secs); }
  for (const n of sfx) e.sfx(n);
  const buf = await ctx.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  const out = new Int16Array(L.length);
  let peak = 0;
  for (let i = 0; i < L.length; i++) { const v = (L[i] + R[i]) / 2; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); out[i] = Math.max(-1, Math.min(1, v)) * 32767; }
  let bin = ""; const u8 = new Uint8Array(out.buffer);
  for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
  return { sr, peak, pcm: btoa(bin) };
};

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
