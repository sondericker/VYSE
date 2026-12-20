import "@fontsource/cinzel/500.css";
import "@fontsource/cinzel/600.css";
import "@fontsource/cinzel/700.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "@fontsource/jetbrains-mono/700.css";
import "@fontsource/jetbrains-mono/800.css";
import "./style.css";
import { app } from "./app";
import { audio } from "./audio/audio";
import { ALL_LEVELS } from "./levels";
import { loadSave, save } from "./save";
import { EndScene } from "./ui/end";
import { MapScene } from "./ui/map";
import { PlayScene } from "./ui/play";
import { TitleScene } from "./ui/title";

loadSave();
audio.sfxVol = save.sfx; audio.musicVol = save.music;

const fonts = [
  '700 20px "Cinzel"', '600 20px "Cinzel"', '500 20px "Cinzel"',
  '500 20px "Cormorant Garamond"', 'italic 500 20px "Cormorant Garamond"',
  '800 20px "JetBrains Mono"', '700 20px "JetBrains Mono"',
];

async function boot() {
  try { await Promise.all(fonts.map((f) => document.fonts.load(f))); } catch { /* fall back to system fonts */ }
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  // ?room=0-3&moves=EEN opens a chamber directly, ?map opens the map: for screenshots and checks
  const q = new URLSearchParams(location.search);
  const def = ALL_LEVELS.find((l) => l.id === q.get("room"));
  if (q.has("solved")) for (const id of q.get("solved")!.split(",")) save.solved[id] = 9;
  const first = q.has("end") ? new EndScene() : def ? new PlayScene(def, q.get("moves") ?? "") : q.has("map") ? new MapScene(q.get("map") || null) : new TitleScene();
  if (q.has("inspect")) first.key?.("Tab", false);
  app.start(canvas, first);
  if (q.has("t")) app.skip(parseFloat(q.get("t")!));
  document.getElementById("boot")?.remove();
}
boot();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
