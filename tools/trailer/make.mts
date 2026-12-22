// The VYSE trailer, rendered from the game itself, frame by frame.
//
//   npx tsx tools/trailer/solve.mts 2-4 5-3 7-4 ...   (once: the solutions the rooms replay, in solutions.json)
//   npx tsx tools/trailer/make.mts                     (dev server on http://localhost:5199)
//
// Chrome runs the game at 4K on a clock this script owns: every frame is drawn, cropped with a slow push-in,
// letterboxed to 2.39:1, titled, and piped to ffmpeg at 60 fps. Every sound the game makes while a shot is
// filmed is logged with its frame, and the soundtrack is then mixed from the game's own rendered sounds
// (sound/) at those moments, under the game's music. Output: docs/trailer/VYSE-trailer.mp4.
//
// ffmpeg comes from the imageio-ffmpeg Python package (pip install imageio-ffmpeg), or FFMPEG=path.
import puppeteer from "puppeteer-core";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";

const FPS = 60, W = 1920, H = 1080, BAR = Math.round((H - W / 2.39) / 2);
const URL = "http://localhost:5199/";
const OUT = "docs/trailer", BUILD = "tools/trailer/build";
mkdirSync(OUT, { recursive: true }); mkdirSync(BUILD, { recursive: true });
const FFMPEG = process.env.FFMPEG || execFileSync("python", ["-c", "import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())"]).toString().trim();
const SOL: Record<string, (number | "wait")[]> = JSON.parse(readFileSync("tools/trailer/solutions.json", "utf8"));
const ONLY = process.env.FRAMES ? process.env.FRAMES.split(",").map(Number) : null;   // FRAMES=120,600 : stills only, for checking

// ------------------------------------------------------------------ the cut
// Each shot: what to put on screen (set up while the screen is dark), how long it runs, the camera, and a title.
type Shot = {
  name: string; dur: number;
  setup: string;                    // code run in the page: sets the scene up; may return a per-frame hook
  pre?: number;                     // seconds the game runs before filming (fades, the intro's own clock)
  cam?: "board" | "full" | [number, number, number, number]; // what the camera frames; a box is fractions of the canvas
  push?: number;                    // how much closer the camera is at the end (1.06 = 6%)
  title?: string; titleAt?: number; // a title over the shot, from titleAt seconds in
  titleFor?: number;                // and for this long (default: to the end of the shot)
  cut?: "dissolve" | "black" | "hard" | "dip";   // dip: up from black, quickly
};
const room = (id: string, from: number, count: number, every = 0.24, extra = "") => `
  const moves = ${JSON.stringify(SOL[id] ?? [])}, from = ${from}, count = ${count};
  const N = ["E","SE","SW","W","NW","NE"], K = ["KeyD","KeyX","KeyZ","KeyA","KeyQ","KeyE"];
  const pre = moves.slice(0, from).map((m) => m === "wait" ? "." : N[m]).join(" ");
  const def = M.levels.ALL_LEVELS.find((l) => l.id === "${id}");
  M.app.go(new M.play.PlayScene(def, pre));
  const live = moves.slice(from, from + count);
  ${extra}
  return (t) => { const k = Math.floor((t - 0.35) / ${every}); while (k >= 0 && W.done <= k && W.done < live.length) { const m = live[W.done++]; M.app.scene.key(m === "wait" ? "Space" : K[m], false); } };`;

const SHOTS: Shot[] = [
  { name: "ident", dur: 3.0, setup: `M.app.go(new M.splash.SplashScene());`, pre: 0.9, cam: "full", cut: "black" },
  { name: "giza", dur: 3.4, setup: `M.app.go(new M.intro.IntroScene());`, pre: 0.4, cam: [0, 0.02, 1, 0.98], push: 1.08, cut: "dissolve" },
  { name: "blast", dur: 3.0, setup: `M.app.go(new M.intro.IntroScene());`, pre: 8.5, cam: [0.18, 0.1, 0.82, 0.9], push: 1.05, cut: "hard" },
  { name: "tomb", dur: 3.2, setup: `M.app.go(new M.intro.IntroScene());`, pre: 21.0, cam: [0.25, 0.22, 0.75, 0.86], push: 1.08, title: "THE LIGHT SPEAKS", titleAt: 1.0, cut: "dip" },
  // the idea, slowly: a beam reads ROCK IS PUSH, so the rock moves and the way opens
  { name: "scribe", dur: 6.8, setup: room("0-3", 0, 14, 0.36), pre: 1.3, cam: "board", push: 1.05, title: "EVERY BEAM IS A SENTENCE", titleAt: 0.4, titleFor: 3.4, cut: "dip" },
  { name: "gallery", dur: 6.2, setup: room("1-1", 0, 12, 0.38), pre: 1.3, cam: "board", push: 1.05, title: "CHANGE WHAT IT SAYS", titleAt: 0.4, titleFor: 3.2, cut: "dip" },
  { name: "shore", dur: 5.8, setup: room("5-3", 24, 12, 0.36), pre: 1.3, cam: "board", push: 1.06, title: "AND THE WORLD OBEYS", titleAt: 0.4, titleFor: 3.0, cut: "dip" },
  { name: "verdigris", dur: 4.6, setup: room("2-4", 14, 10, 0.34), pre: 1.3, cam: "board", push: 1.05, cut: "hard" },
  { name: "examine", dur: 3.4, setup: `
    const def = M.levels.ALL_LEVELS.find((l) => l.id === "7-4"); M.app.go(new M.play.PlayScene(def, ""));
    let open = false;
    return (t) => {
      const sc = M.app.scene;
      if (!open && sc.s) { open = true; const c = sc.s.ents.find((e) => e.kind === "crystal" && e.color === "white") ?? sc.s.ents.find((e) => e.kind === "crystal"); sc.examineAt(c.x, c.y); }
      const b = sc.book; if (b && Math.floor(t / 0.7) > W.done) { W.done++; b.key("ArrowRight"); }
    };`, pre: 1.0, cam: [0.22, 0.12, 0.78, 0.88], push: 1.05, title: "LEARN THEIR LANGUAGE", titleAt: 0.5, cut: "dip" },
  // the climb in quick cuts, each floor its own light
  { name: "deep", dur: 2.0, setup: room("4-8", 13, 6, 0.26), pre: 1.3, cam: "board", push: 1.04, cut: "hard" },
  { name: "hull", dur: 2.0, setup: room("3-2", 30, 6, 0.26), pre: 1.3, cam: "board", push: 1.04, cut: "hard" },
  { name: "engine", dur: 2.0, setup: room("7-1", 10, 6, 0.26), pre: 1.3, cam: "board", push: 1.04, cut: "hard" },
  { name: "lantern", dur: 2.0, setup: room("7-4", 15, 8, 0.2), pre: 1.3, cam: "board", push: 1.05, cut: "hard" },
  { name: "climb", dur: 5.0, setup: room("6-2", 20, 10, 0.34), pre: 1.3, cam: "board", push: 1.06, title: "CLIMB TO THE APEX", titleAt: 0.3, titleFor: 3.0, cut: "hard" },
];
const MUSIC_SWITCH = "verdigris";   // the title theme until here, the deep floors' theme after
const SLATE = 5.0;   // the end card
const TOTAL = SHOTS.reduce((a, s) => a + s.dur, 0) + SLATE;
console.log(`trailer ${TOTAL.toFixed(2)} s, ${Math.round(TOTAL * FPS)} frames`);

// ------------------------------------------------------------------ the page
const browser = await puppeteer.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true,
  args: ["--autoplay-policy=no-user-gesture-required", "--force-device-scale-factor=2"],
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("page error:", e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text()); });
await page.setViewport({ width: W, height: H, deviceScaleFactor: 2 });
await page.evaluateOnNewDocument("window.__name = (f) => f;");   // esbuild's keepNames helper, for the functions sent to the page
await page.evaluateOnNewDocument(() => {
  localStorage.setItem("vyse.save.v2", JSON.stringify({ slot: 0, intro: true, splash: true, prompts: false, hints: false, scribe: false, openAll: true, lang: "en", colorAid: 0 }));
  localStorage.setItem("vyse.slot.0", JSON.stringify({ solved: {}, seen: [], used: ["VYSE"], names: {} }));
  // the clock is ours: time moves only when the trailer says so
  let vt = 0, q: FrameRequestCallback[] = [];
  performance.now = () => vt;
  window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  (window as any).__clock = { step(ms: number) { vt += ms; const r = q; q = []; for (const cb of r) cb(vt); }, get t() { return vt; } };
});
await page.goto(URL + "?title", { waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 1500));

// the film set: the game's modules, a canvas to compose on, a log of every sound
await page.evaluate(async (W, H, BAR) => {
  const g: any = window;
  // the very modules the game is running (Vite stamps edited files with ?t=, and a bare import would load a second copy)
  const loaded = performance.getEntriesByType("resource").map((e) => e.name);
  const mod = (p: string) => import(/* @vite-ignore */ loaded.find((n) => new URL(n).pathname === p) ?? p);
  const M: any = g.M = {
    app: (await mod("/src/app.ts")).app, play: await mod("/src/ui/play.ts"), intro: await mod("/src/ui/intro.ts"),
    splash: await mod("/src/ui/splash.ts"), levels: await mod("/src/levels/index.ts"), audio: (await mod("/src/audio/audio.ts")).audio,
    theme: await mod("/src/render/theme.ts"), words: await mod("/src/core/words.ts"), save: (await mod("/src/save.ts")).save,
  };
  M.save.seen = [...M.words.SIGNS]; M.save.prompts = false; M.save.hints = false; M.save.scribe = false;
  g.LOG = []; g.FILM = false; g.T = 0;
  const sfx = M.audio.sfx.bind(M.audio), sentence = M.audio.sentence.bind(M.audio);
  M.audio.sfx = (n: string) => { if (g.FILM) g.LOG.push([g.T, n]); return sfx(n); };
  M.audio.sentence = (c: string) => { if (g.FILM) g.LOG.push([g.T, "sentence-" + c]); return sentence(c); };
  const comp = g.COMP = document.createElement("canvas"); comp.width = W; comp.height = H;
  g.CTX = comp.getContext("2d");
  g.PREV = document.createElement("canvas"); g.PREV.width = W; g.PREV.height = H;
  await document.fonts.load(`600 80px Cinzel`); await document.fonts.load(`italic 500 40px "Cormorant Garamond"`);
  g.BAR = BAR;
}, W, H, BAR);

const step = (ms: number) => page.evaluate((ms) => (window as any).__clock.step(ms), ms);
async function run(seconds: number, dt = 50) { for (let t = 0; t < seconds * 1000; t += dt) await step(dt); }

// ------------------------------------------------------------------ filming
const ff = ONLY ? null : spawn(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
  "-vf", "scale=in_range=full:out_range=tv,format=yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
  "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-movflags", "+faststart", `${BUILD}/picture.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
let frame = 0;
async function emit() {
  const b64: string = await page.evaluate(() => (window as any).COMP.toDataURL("image/jpeg", 0.93).slice(23));
  if (ONLY) { if (ONLY.includes(frame)) writeFileSync(`${BUILD}/still-${frame}.jpg`, Buffer.from(b64, "base64")); }
  else if (!ff!.stdin.write(Buffer.from(b64, "base64"))) await new Promise((r) => ff!.stdin.once("drain", r));
  frame++;
}

let clock = 0;
for (const [i, s] of SHOTS.entries()) {
  const start = clock;
  // set the shot up in the dark: the scene, then let the game run its fades (and the intro its clock)
  await page.evaluate((code) => {
    const g: any = window, app = g.M.app;
    // scenes are put on directly: whatever the last shot left queued (a splash or an intro ending) is dropped
    g.M.go = (sc: any) => { app.next = null; app.fade = 0; app.fadeDir = -1; g.M.drop?.(); app.scene = sc; sc.enter?.(); g.M.drop = () => sc.book?.dispose?.(); };
    g.W = { done: 0 }; g.HOOK = new Function("M", "W", code.replaceAll("M.app.go(", "M.go("))(g.M, g.W) ?? null;
  }, s.setup);
  await run((s.pre ?? 1) - 0.0, 50);
  await run(0.2, 1000 / FPS);
  // the board's place on the canvas, for a camera that frames the room
  const box: [number, number, number, number] = await page.evaluate((cam) => {
    const g: any = window, cv = document.querySelector("canvas") as HTMLCanvasElement, sc = g.M.app.scene;
    if (Array.isArray(cam)) return [cam[0] * cv.width, cam[1] * cv.height, cam[2] * cv.width, cam[3] * cv.height];
    if (cam === "board" && sc.view) {
      const v = sc.view, s = sc.s, T = v.T, rows = s.h + (v.stripRows ?? 1) + 1;
      return [v.ox - T * 0.3, v.oy - T * 0.3, v.ox + (s.w + 0.8) * T, v.oy + (rows * 0.866 + 0.6) * T];
    }
    return [0, 0, cv.width, cv.height];
  }, s.cam ?? "full");
  const frames = Math.round(s.dur * FPS);
  for (let f = 0; f < frames; f++) {
    const t = f / FPS, T = start + t;
    await page.evaluate(([t, T, box, push, shot, title, titleAt, cut, dur, i, titleFor, outro]) => {
      const g: any = window, M = g.M, c: CanvasRenderingContext2D = g.CTX, W = c.canvas.width, H = c.canvas.height, BAR = g.BAR;
      g.FILM = true; g.T = T;
      g.HOOK?.(t);
      g.__clock.step(1000 / 60);
      const cv = document.querySelector("canvas") as HTMLCanvasElement;
      // the camera: the box fitted to the picture between the bars, then eased closer
      const e = t / dur, ease = e * e * (3 - 2 * e), z = 1 + ((push as number) - 1) * ease;
      const [x0, y0, x1, y1] = box as number[], bw = x1 - x0, bh = y1 - y0, inner = W / (H - 2 * BAR);
      let cw = Math.max(bw, bh * inner), ch = cw / inner; cw /= z; ch /= z;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, fullH = ch * (H / (H - 2 * BAR));
      c.globalAlpha = 1; c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      c.imageSmoothingQuality = "high";
      c.drawImage(cv, cx - cw / 2, cy - fullH / 2, cw, fullH, 0, 0, W, H);
      // grade: a little lift in the blacks, a warm-cool split, a vignette
      c.globalCompositeOperation = "soft-light"; c.fillStyle = "rgba(40,60,110,0.18)"; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = "source-over";
      const vg = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.45)");
      c.fillStyle = vg; c.fillRect(0, 0, W, H);
      // into the shot: from black, through the last shot, or a cut with a flash of light
      if (cut === "black") { c.fillStyle = `rgba(0,0,0,${Math.max(0, 1 - t / 0.6)})`; c.fillRect(0, 0, W, H); }
      if (cut === "dissolve" && t < 0.7) { c.globalAlpha = 1 - t / 0.7; c.drawImage(g.PREV, 0, 0); c.globalAlpha = 1; }
      if (cut === "dip") { c.fillStyle = `rgba(0,0,0,${Math.max(0, 1 - t / 0.35)})`; c.fillRect(0, 0, W, H); }
      if (outro) { const k = Math.max(0, 1 - ((dur as number) - t) / 0.3); c.fillStyle = `rgba(0,0,0,${k})`; c.fillRect(0, 0, W, H); }
      if (cut === "hard" && t < 0.08) { c.fillStyle = `rgba(255,236,200,${0.07 * (1 - t / 0.08)})`; c.fillRect(0, 0, W, H); }
      // the title: the picture dims a little, the words come up with their letters drawing together
      if (title) {
        const tt = t - (titleAt as number), life = (titleFor as number) || (dur as number) - (titleAt as number);
        if (tt > 0 && tt < life) {
          const a = Math.min(1, tt / 0.3) * Math.min(1, Math.max(0, (life - tt) / 0.3));
          // a band of shadow for the words to stand in, soft at its edges
          const Y = H * 0.7;
          const band = c.createLinearGradient(0, Y - 150, 0, Y + 150);
          band.addColorStop(0, "rgba(0,0,0,0)"); band.addColorStop(0.3, `rgba(0,0,0,${0.62 * a})`); band.addColorStop(0.7, `rgba(0,0,0,${0.62 * a})`); band.addColorStop(1, "rgba(0,0,0,0)");
          c.fillStyle = `rgba(0,0,0,${0.18 * a})`; c.fillRect(0, 0, W, H); c.fillStyle = band; c.fillRect(0, Y - 150, W, 300);
          const sp = 26 - 10 * Math.min(1, tt / life), size = 74;
          c.font = `600 ${size}px Cinzel`; c.textBaseline = "middle";
          const chars = [...(title as string)], widths = chars.map((ch) => c.measureText(ch).width), tw = widths.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
          let x = W / 2 - tw / 2;
          const gr = c.createLinearGradient(0, Y - size / 2, 0, Y + size / 2); gr.addColorStop(0, "#fff3cf"); gr.addColorStop(0.55, "#e9c46a"); gr.addColorStop(1, "#b07d2a");
          c.globalAlpha = a; c.shadowColor = "rgba(255,190,90,0.55)"; c.shadowBlur = 30; c.fillStyle = gr;
          chars.forEach((ch, k) => { c.fillText(ch, x, Y); x += widths[k] + sp; });
          c.shadowBlur = 0; c.globalAlpha = 1;
        }
      }
      c.fillStyle = "#000"; c.fillRect(0, 0, W, BAR); c.fillRect(0, H - BAR, W, BAR);
      if (t >= dur - 1 / 60 - 1e-6) g.PREV.getContext("2d").drawImage(c.canvas, 0, 0);
    }, [t, T, box, s.push ?? 1, s.name, s.title ?? "", s.titleAt ?? 0, s.cut ?? "hard", s.dur, i, s.titleFor ?? 0, SHOTS[i + 1]?.cut === "dip"] as any);
    await emit();
  }
  await page.evaluate(() => { (window as any).FILM = false; });
  clock += s.dur;
  console.log(`${s.name}: ${frames} frames`);
}

// the end card: the name in gold, a line of light drawn under it, what it is and where to play
const slateFrames = Math.round(SLATE * FPS);
for (let f = 0; f < slateFrames; f++) {
  const t = f / FPS;
  await page.evaluate((t, total) => {
    const g: any = window, c: CanvasRenderingContext2D = g.CTX, W = c.canvas.width, H = c.canvas.height;
    const sm = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    c.globalAlpha = 1; c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
    // the last shot sinks away
    const out = 1 - sm(0, 0.45, t); if (out > 0) { c.globalAlpha = out; c.drawImage(g.PREV, 0, 0); c.globalAlpha = 1; }
    // a faint dawn behind
    const dawn = sm(0.5, 2.2, t) * (1 - sm(total - 0.6, total, t));
    const sky = c.createRadialGradient(W / 2, H * 0.62, 0, W / 2, H * 0.62, W * 0.55); sky.addColorStop(0, `rgba(120,60,40,${0.35 * dawn})`); sky.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    const fadeOut = 1 - sm(total - 0.5, total, t);
    // the beam: drawn from the right, as the crystal speaks
    const bx = W / 2, by = H * 0.585, reach = sm(0.35, 1.0, t), half = 560;
    if (reach > 0) {
      const x0 = bx + half - reach * half * 2;
      c.globalCompositeOperation = "lighter";
      const bg = c.createLinearGradient(x0, 0, bx + half, 0); bg.addColorStop(0, "rgba(255,80,60,0)"); bg.addColorStop(0.15, "rgba(255,90,70,0.9)"); bg.addColorStop(1, "rgba(255,110,80,0.35)");
      for (const [hh, a] of [[18, 0.12], [8, 0.3], [2.5, 1]] as const) { c.globalAlpha = a * fadeOut; c.fillStyle = bg; c.fillRect(x0, by - hh / 2, bx + half - x0, hh); }
      // the head of the light, bright while it travels, settling to an ember at the left end
      const hot = 1 - 0.6 * sm(1.0, 1.6, t), R = 90 * hot + 30;
      c.globalAlpha = fadeOut; const fl = c.createRadialGradient(x0, by, 0, x0, by, R); fl.addColorStop(0, `rgba(255,236,210,${0.95 * hot})`); fl.addColorStop(0.3, `rgba(255,140,90,${0.5 * hot})`); fl.addColorStop(1, "rgba(255,120,80,0)");
      c.fillStyle = fl; c.fillRect(x0 - R, by - R, R * 2, R * 2);
      c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
    }
    // the name, lit by it
    const a = sm(0.75, 1.6, t) * fadeOut, size = 210, sp = 70 - 18 * sm(0.75, 3.5, t);
    c.font = `600 ${size}px Cinzel`; c.textBaseline = "alphabetic";
    const word = "VYSE", ws = [...word].map((ch) => c.measureText(ch).width), tw = ws.reduce((p, q) => p + q, 0) + sp * 3;
    let x = W / 2 - tw / 2;
    const gr = c.createLinearGradient(0, by - size, 0, by); gr.addColorStop(0, "#fff6d8"); gr.addColorStop(0.5, "#ecc66d"); gr.addColorStop(1, "#a8741f");
    c.globalAlpha = a; c.shadowColor = "rgba(255,170,80,0.6)"; c.shadowBlur = 50; c.fillStyle = gr;
    [...word].forEach((ch, k) => { c.fillText(ch, x, by - 40); x += ws[k] + sp; });
    c.shadowBlur = 0;
    // what it is, and where
    const b = sm(1.5, 2.2, t) * fadeOut;
    c.globalAlpha = b; c.fillStyle = "#e8dcc0"; c.textAlign = "center";
    c.font = `italic 500 44px "Cormorant Garamond"`; c.fillText("A puzzle game where light writes the law", W / 2, by + 86);
    const d = sm(2.0, 2.7, t) * fadeOut;
    c.globalAlpha = d; c.fillStyle = "#c9b48a"; c.font = `600 24px Cinzel`;
    const line = "PC  ·  LINUX  ·  RASPBERRY PI  ·  BROWSER";
    c.fillText(line.split("").join(String.fromCharCode(8202)), W / 2, by + 160);
    c.fillStyle = "#8fd6cc"; c.font = `500 26px Cinzel`; c.fillText("SONDERICKER.GITHUB.IO/VYSE", W / 2, by + 214);
    c.textAlign = "left"; c.globalAlpha = 1;
    c.fillStyle = "#000"; c.fillRect(0, 0, W, g.BAR); c.fillRect(0, H - g.BAR, W, g.BAR);
  }, t, SLATE);
  await emit();
}
console.log(`slate: ${slateFrames} frames; ${frame} in all`);

// ------------------------------------------------------------------ sound
const log: [number, string][] = await page.evaluate(() => (window as any).LOG);
// the studio's two sounds are not among the rendered effects: render them with the game's engine
for (const n of ["sonder-rise", "sonder"]) {
  const f = `${BUILD}/${n}.wav`;
  if (existsSync(f)) continue;
  const b64: string = await page.evaluate(async (n) => {
    const { AudioEngine } = await import("/src/audio/audio.ts");
    const sr = 44100, ctx = new OfflineAudioContext(2, sr * 5, sr), e: any = new AudioEngine();
    e.musicVol = 0; e.ambVol = 0; e.boot(ctx, false); e.sfx(n);
    const buf = await ctx.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length;
    const dv = new DataView(new ArrayBuffer(44 + N * 4)), s = (o: number, t: string) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
    s(0, "RIFF"); dv.setUint32(4, 36 + N * 4, true); s(8, "WAVE"); s(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); s(36, "data"); dv.setUint32(40, N * 4, true);
    for (let i = 0; i < N; i++) { dv.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); dv.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
    let bin = ""; const u8 = new Uint8Array(dv.buffer); for (let i = 0; i < u8.length; i += 32768) bin += String.fromCharCode(...u8.subarray(i, i + 32768));
    return btoa(bin);
  }, n);
  writeFileSync(f, Buffer.from(b64, "base64"));
}
await browser.close();
if (ONLY) { console.log("stills written to", BUILD); process.exit(0); }
await new Promise<void>((r) => { ff!.stdin.end(); ff!.on("close", () => r()); });

// the mix: the music under it all, the studio's sounds over the ident, every logged effect at its frame, and the
// end card's chord; quiet steps, loud blasts
const start = (n: string) => SHOTS.slice(0, SHOTS.findIndex((s) => s.name === n)).reduce((a, s) => a + s.dur, 0);
const slateAt = TOTAL - SLATE;
const cues: { file: string; at: number; gain: number }[] = [
  { file: `${BUILD}/sonder-rise.wav`, at: 0, gain: 1.0 },
  { file: "sound/effects/light.wav", at: slateAt + 0.35, gain: 1.1 },
  { file: "sound/effects/sentence-red.wav", at: slateAt + 0.5, gain: 1.0 },
  { file: "sound/effects/win.wav", at: slateAt + 0.8, gain: 0.9 },
];
const GAIN: Record<string, number> = { step: 0.45, skitter: 0.45, push: 0.8, blast: 1.4, rubble: 0.9, fuse: 1.0, page: 0.5, select: 0.5, move: 0.3 };
// a sound the game makes several times in one frame (a flickering paradox, a door per sentence) is heard once
const heard = new Map<string, number>();
for (const [at, n] of log) {
  if (Math.abs((heard.get(n) ?? -9) - at) < 0.06) continue;
  heard.set(n, at);
  const file = existsSync(`sound/effects/${n}.wav`) ? `sound/effects/${n}.wav` : existsSync(`${BUILD}/${n}.wav`) ? `${BUILD}/${n}.wav` : null;
  if (file) cues.push({ file, at, gain: GAIN[n] ?? 0.8 });
}
// the music: the title theme under Egypt, the deep floors' theme under the climb, both cut to the picture
const intro = start(MUSIC_SWITCH);
const inputs: string[] = [], filters: string[] = [];
let nIn = 0;
const add = (file: string, loop = false) => { if (loop) inputs.push("-stream_loop", "-1"); inputs.push("-i", file); return nIn++; };
const m1 = add("sound/music/menu-title-and-map.wav"), m2 = add("sound/music/room-deep-floors.wav"), air = add("sound/music/ambience-inside.wav", true);
filters.push(`[${m1}]atrim=0:${intro + 1},afade=t=in:st=0:d=2.5,afade=t=out:st=${intro - 0.4}:d=1.2,adelay=${Math.round(1200)}|${Math.round(1200)},volume=1.1[a0]`);
filters.push(`[${m2}]atrim=8:${8 + (slateAt - intro) + 5},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.6,afade=t=out:st=${slateAt - intro + 1.2}:d=3.2,adelay=${Math.round((intro - 0.3) * 1000)}|${Math.round((intro - 0.3) * 1000)},volume=1.15[a1]`);
filters.push(`[${air}]atrim=0:${TOTAL},afade=t=in:st=2:d=2,afade=t=out:st=${TOTAL - 2}:d=2,volume=0.5[a2]`);
const parts = ["[a0]", "[a1]", "[a2]"];
cues.forEach((q, k) => {
  const i = add(q.file), d = Math.max(0, Math.round(q.at * 1000));
  filters.push(`[${i}]adelay=${d}|${d},volume=${q.gain}[c${k}]`); parts.push(`[c${k}]`);
});
filters.push(`${parts.join("")}amix=inputs=${parts.length}:normalize=0:dropout_transition=0,atrim=0:${TOTAL},afade=t=out:st=${TOTAL - 0.6}:d=0.6,alimiter=limit=0.89:level=false[mix]`);
writeFileSync(`${BUILD}/cues.json`, JSON.stringify({ log, cues }, null, 1));
execFileSync(FFMPEG, ["-y", "-loglevel", "error", ...inputs, "-filter_complex", filters.join(";"), "-map", "[mix]", "-ar", "48000", `${BUILD}/sound.wav`], { stdio: "inherit" });
execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-i", `${BUILD}/picture.mp4`, "-i", `${BUILD}/sound.wav`, "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", "-shortest", "-movflags", "+faststart", `${OUT}/VYSE-trailer.mp4`], { stdio: "inherit" });
console.log(`written ${OUT}/VYSE-trailer.mp4`);
