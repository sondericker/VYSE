// The frame loop, the canvas, the fade between screens and all input.
import { audio } from "./audio/audio";
import { keyCode, padInfo, readPad } from "./input";
import { C, Scene } from "./ui/common";
import { save, storeSave } from "./save";
import { pointerOwner } from "./ui/mural-view";
import pointer1x from "./images/cursor.png";
import pointer2x from "./images/cursor@2x.png";

/** The VYSE pointer, a gilded pyramidion (drawn by scratch/agents/cursor/make.mjs); its tip is at (2, 2). A sharp
 *  copy for high-density screens where the browser takes image-set(), the plain one where it doesn't. */
const POINTER = (() => {
  const plain = `url("${pointer1x}") 2 2, auto`;
  for (const fn of ["image-set", "-webkit-image-set"]) {
    const v = `${fn}(url("${pointer1x}") 1x, url("${pointer2x}") 2x) 2 2, auto`;
    if (typeof CSS !== "undefined" && CSS.supports?.("cursor", v)) return v;
  }
  return plain;
})();

/** Keys for the six ways, clockwise from east. */
const SIX = ["KeyD", "KeyX", "KeyZ", "KeyA", "KeyQ", "KeyE"];
const sixth = (dx: number, dy: number) => SIX[((Math.round(Math.atan2(dy, dx) / (Math.PI / 3)) % 6) + 6) % 6];
/** A push as one of eight: the six ways, and straight up or down when it is within 20 degrees of that. */
const eighth = (dx: number, dy: number) => Math.abs(dx) < Math.abs(dy) * 0.364 ? (dy < 0 ? "ArrowUp" : "ArrowDown") : sixth(dx, dy);
/** A stick push as one of the six, with no straight up or down: east and west within 25 degrees of level, and the
 *  four slants share everything else, so a stick pushed roughly up always lands on a slant. */
const slant = (dx: number, dy: number) =>
  Math.abs(dy) < Math.abs(dx) * 0.466 ? (dx > 0 ? "KeyD" : "KeyA") : dy < 0 ? (dx >= 0 ? "KeyE" : "KeyQ") : (dx >= 0 ? "KeyX" : "KeyZ");

/** Steam Deck mode, for playing in a browser on the Deck: open the game once with ?deck in its address and it stays
 *  on (?deck=0 turns it off). Prompts start as the controller's, the mouse pointer hides while the pad is in use, and
 *  the first touch or key goes full screen, since a browser will not go full screen from a controller button. */
const DECK = (() => {
  const q = new URLSearchParams(location.search).get("deck");
  try { if (q !== null) localStorage.setItem("vyse.deck", q === "0" ? "0" : "1"); return localStorage.getItem("vyse.deck") === "1"; } catch { return q !== null && q !== "0"; }
})();

/** Waiting for the player to press what an action should be bound to (see the Controls page). */
export interface Capture {
  keys: boolean;
  pad: boolean;
  /** performance.now() at which it gives up. */
  until: number;
  /** A key code or "b5" / "b12+b14"; null when cancelled or timed out. */
  done: (b: string | null, why?: "cancel" | "time") => void;
}

class App {
  canvas!: HTMLCanvasElement;
  c!: C;
  w = 0; h = 0; dpr = 1;
  /** One design unit in device pixels: the screens are laid out for 1280 x 800. */
  u = 1;
  now = 0;
  scene: Scene | null = null;
  private next: Scene | null = null;
  private fade = 1;      // 1 = black
  private fadeDir = -1;
  private last = 0;
  private touch: { x: number; y: number; t: number; n: number } | null = null;
  private pad: Record<string, boolean> = {};
  private padAt: Record<string, number> = {};
  /** The d-pad's way, and since when: two buttons make a slant, and they never land in the same instant. */
  private cross = { way: "", at: 0, settle: 0 };
  frozen = false;
  private reading = false;
  /** Notches, rounded corners and the home bar, in canvas pixels. */
  safe = { t: 0, r: 0, b: 0, l: 0 };
  /** What the player last used, so that the prompts and controls on screen match it. */
  input: "keys" | "pad" | "touch" = DECK ? "pad" : window.matchMedia?.("(pointer: coarse)").matches ? "touch" : "keys";
  private taken = new Set<number>();
  /** What each held key was sent as, so that letting go sends the same even if the screen has changed. */
  private sentAs = new Map<string, string>();
  /** Set while the Controls page listens for a new binding: everything pressed goes to it and nowhere else. */
  capture: Capture | null = null;
  /** The buttons held when listening began must be let go first; then the most held at once is the binding. */
  private grab = { armed: false, peak: [] as number[] };

  start(canvas: HTMLCanvasElement, first: Scene) {
    this.canvas = canvas;
    this.c = canvas.getContext("2d")!;
    this.scene = first;
    const resize = () => {
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.w = canvas.width = Math.round(window.innerWidth * this.dpr);
      this.h = canvas.height = Math.round(window.innerHeight * this.dpr);
      // on a phone the pages are laid out narrower, so that the words stay large enough to read
      this.u = this.h > this.w * 1.05 ? Math.min(this.w / 660, this.h / 1000) : Math.max(Math.min(this.w / 1280, this.h / 800), Math.min(this.h / 600, this.w / 1100, this.dpr * 0.62));
      const st = getComputedStyle(document.documentElement), px = (k: string) => (parseFloat(st.getPropertyValue(k)) || 0) * this.dpr;
      this.safe = { t: px("--st"), r: px("--sr"), b: px("--sb"), l: px("--sl") };
    };
    window.addEventListener("resize", resize);
    // iOS reports the new size a moment after the turn
    window.addEventListener("orientationchange", () => { setTimeout(resize, 120); setTimeout(resize, 500); });
    resize();

    // on the Deck, the first touch or key also goes full screen
    const deckFull = () => { if (DECK && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); };
    window.addEventListener("pointerdown", deckFull);
    window.addEventListener("keydown", deckFull);
    window.addEventListener("keydown", (e) => {
      audio.init();
      if (this.capture) {
        e.preventDefault();
        if (e.repeat) return;
        const cap = this.capture;
        if (e.code === "Escape") { this.endCapture(null, "cancel"); return; }
        if (cap.keys) this.endCapture(e.code);
        return;
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab", "Backspace"].includes(e.code)) e.preventDefault();
      this.input = "keys"; this.stirred = this.now;
      if (this.scene?.typing?.(e)) { e.preventDefault(); return; }
      const code = keyCode(e.code, !!this.scene?.hex);
      // a key the player bound to something should not also do the browser's thing (but leave Ctrl and the like alone)
      if (!code.startsWith("Other:") && code !== e.code && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      if (code === "Fullscreen") { if (!e.repeat) this.fullscreen(); return; }
      this.sentAs.set(e.code, code);
      if (this.fade < 0.6 || this.fadeDir < 0) this.scene?.key?.(code, e.repeat);
    });
    window.addEventListener("keyup", (e) => {
      const code = this.sentAs.get(e.code) ?? keyCode(e.code, !!this.scene?.hex);
      this.sentAs.delete(e.code);
      this.scene?.keyUp?.(code);
    });
    // keep the time played when the window closes
    window.addEventListener("pagehide", () => storeSave());
    window.addEventListener("wheel", (e) => { if (!pointerOwner()?.wheel(e.deltaY, e.clientX * this.dpr, e.clientY * this.dpr)) this.scene?.wheel?.(e.deltaY); }, { passive: true });
    // a right click examines the hex under it
    canvas.addEventListener("contextmenu", (e) => { e.preventDefault(); this.scene?.examineClick?.(e.clientX * this.dpr, e.clientY * this.dpr); });
    // a mural on show (src/ui/mural-view.ts) takes the pointer first: drag pans it, pinch and wheel zoom it
    const owned = new Set<number>();
    const own = (kind: "down" | "move" | "up" | "cancel", e: PointerEvent) => {
      const o = pointerOwner();
      if (kind !== "down" && !owned.has(e.pointerId)) return false;
      if (kind === "up" || kind === "cancel") owned.delete(e.pointerId);
      if (!o) return kind !== "down";
      const took = o.pointer(kind, e.clientX * this.dpr, e.clientY * this.dpr, e.pointerId, e.pointerType === "touch");
      if (kind === "down" && took) { owned.add(e.pointerId); canvas.setPointerCapture?.(e.pointerId); }
      return took || kind !== "down";
    };
    // a mouse that really moves brings the pointer back after a controller hid it (a few pixels of jitter do not)
    let mx = NaN, my = NaN;
    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse" && this.input === "pad") { if (Number.isNaN(mx)) { mx = e.clientX; my = e.clientY; } else if (Math.hypot(e.clientX - mx, e.clientY - my) > 12) { this.input = "keys"; this.stirred = this.now; mx = NaN; } }
      else mx = NaN;
      if (!own("move", e)) this.scene?.hover?.(e.clientX * this.dpr, e.clientY * this.dpr);
    });
    canvas.addEventListener("pointerdown", (e) => {
      audio.init(); this.stirred = this.now;
      if (e.pointerType === "touch") this.input = "touch";
      if (e.button !== 2 && own("down", e)) return;
      if (e.pointerType === "touch") {
        this.input = "touch";
        if (this.scene?.press?.(e.clientX * this.dpr, e.clientY * this.dpr, e.pointerId)) { this.taken.add(e.pointerId); return; }
        const t = (this.touch = { x: e.clientX, y: e.clientY, t: performance.now(), n: (this.touch?.n ?? 0) + 1 });
        // a long press on a hex examines it
        setTimeout(() => { if (this.touch === t && this.scene?.examineClick) { this.reading = true; this.scene.examineClick(t.x * this.dpr, t.y * this.dpr); } }, 450);
        return;
      }
      if (e.button === 2) return;   // the right button examines (contextmenu)
      this.scene?.click?.(e.clientX * this.dpr, e.clientY * this.dpr);
    });
    canvas.addEventListener("pointerup", (e) => {
      audio.init(); // a touch only counts as permission to make sound once the finger lifts
      if (own("up", e)) return;
      if (this.taken.delete(e.pointerId)) { this.scene?.release?.(e.pointerId); return; }
      if (e.pointerType !== "touch" || !this.touch) return;
      const dx = e.clientX - this.touch.x, dy = e.clientY - this.touch.y;
      const two = this.touch.n >= 2, held = performance.now() - this.touch.t > 450;
      const px = e.clientX * this.dpr, py = e.clientY * this.dpr;
      this.touch = null;
      if (this.reading) { this.reading = false; return; }
      if (two) { this.scene?.key?.("KeyU", false); return; }
      if (Math.hypot(dx, dy) < 24) { this.scene?.tap ? this.scene.tap(px, py, held) : this.scene?.click?.(px, py); return; }
      this.scene?.key?.(this.scene.hex ? eighth(dx, dy) : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : dy > 0 ? "ArrowDown" : "ArrowUp", false);
    });
    canvas.addEventListener("pointercancel", (e) => { if (own("cancel", e)) return; this.touch = null; if (this.taken.delete(e.pointerId)) this.scene?.release?.(e.pointerId); });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    this.scene.enter?.();
    requestAnimationFrame((t) => this.frame(t));
  }

  fullscreen() {
    const api = (window as any).vyse;
    if (api?.toggleFullscreen) api.toggleFullscreen();
    else if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  /** For screenshots: no fade, and the clock moved on by some seconds. */
  skip(seconds: number) { this.fade = 0; this.now += seconds; }

  /** Fade to black, change screen, fade back. */
  go(scene: Scene) {
    if (this.next) return;
    this.next = scene;
    this.fadeDir = 1;
  }

  /** Ends listening for a binding, and hands over what was pressed. */
  endCapture(b: string | null, why?: "cancel" | "time") {
    const cap = this.capture;
    this.capture = null;
    cap?.done(b, why);
  }
  /** Starts listening for a binding. */
  listen(cap: Capture) {
    const gp = [...(navigator.getGamepads?.() ?? [])].find((g) => g && g.index === this.padIndex) ?? navigator.getGamepads?.().find((g) => g);
    // whatever is held right now (the button that chose the line) must be let go before anything counts
    this.grab = { armed: !gp || !gp.buttons.some((b) => b.pressed), peak: [] };
    this.capture = cap;
  }

  private captureFrom(gp: Gamepad | undefined) {
    const cap = this.capture!;
    if (performance.now() > cap.until) { this.endCapture(null, "time"); return; }
    if (!gp) return;
    const held = gp.buttons.map((b, i) => (b.pressed ? i : -1)).filter((i) => i >= 0);
    if (!this.grab.armed) { if (!held.length) this.grab.armed = true; return; }
    if (held.length) {
      // keep the first two pressed, in the order they came
      for (const i of held) if (!this.grab.peak.includes(i) && this.grab.peak.length < 2) this.grab.peak.push(i);
      return;
    }
    if (!this.grab.peak.length) return;
    const got = this.grab.peak.slice().sort((a, b) => a - b).map((i) => "b" + i).join("+");
    this.grab.peak = [];
    this.input = "pad";
    if (cap.pad) this.endCapture(got);
    // listening for a key, a controller's own "back" lets a player with no keyboard out
    else if (readPad((i) => got.split("+").includes("b" + i), false).held.has("Escape")) this.endCapture(null, "cancel");
  }

  /** The controller last touched. Steam (and some drivers) show one pad twice, the real one and a mapped copy that
   *  alone carries the back buttons, so follow whichever one the player is using rather than the first. */
  private padIndex = -1;
  private padWalk = false;
  private stickAt = 0;
  private gamepad() {
    const pads = [...(navigator.getGamepads?.() ?? [])].filter((g): g is Gamepad => !!g);
    const used = pads.find((p) => p.buttons.some((b) => b.pressed) || p.axes.some((a) => Math.abs(a) > 0.5));
    if (used) this.padIndex = used.index;
    const gp = pads.find((p) => p.index === this.padIndex) ?? pads[0];
    if (gp) padInfo.standard = gp.mapping === "standard";
    if (this.capture) { this.captureFrom(gp); return; }
    if (!gp) return;
    const ax = [...gp.axes], on = (k: number) => !!gp.buttons[k]?.pressed;
    // a mural on show takes the sticks it uses (pan, zoom), so they do not also turn its pages
    const o = pointerOwner();
    if (o) {
      const used = o.stick(ax[0] ?? 0, ax[1] ?? 0, ax[2] ?? 0, ax[3] ?? 0, Math.min(0.05, Math.max(0, this.now - this.stickAt)));
      if (used.left) ax[0] = ax[1] = 0;
      if (used.right) ax[2] = ax[3] = 0;
    }
    this.stickAt = this.now;
    const walk = !!this.scene?.hex;
    // what the player's bindings say is held (see src/input.ts)
    const read = readPad(on, walk);
    const map: Record<string, boolean> = {};
    for (const code of read.held) map[code] = true;
    // either stick will do: the one pushed further leads
    const second = Math.hypot(ax[2] ?? 0, ax[3] ?? 0) > Math.hypot(ax[0] ?? 0, ax[1] ?? 0), sx = ax[second ? 2 : 0] ?? 0, sy = ax[second ? 3 : 1] ?? 0;
    const push = Math.hypot(sx, sy) > 0.55;
    if (walk) {
      // no straight up or down on the stick: it always picks a slant. The d-pad (or a back button) sends whatever way it
      // is bound to, and its up or down alone does nothing unless the player has bound them
      const way = push ? slant(sx, sy) : read.way;
      // a push must settle before it counts, and longer when it rolls from one way to another
      if (way !== this.cross.way) this.cross = { way, at: performance.now(), settle: !push ? 55 : this.cross.way ? 90 : 25 };
      if (way && performance.now() - this.cross.at > this.cross.settle) map[way] = true;
    } else {
      if (sy < -0.55) map.ArrowUp = true;
      if (sy > 0.55) map.ArrowDown = true;
      if (sx < -0.55) map.ArrowLeft = true;
      if (sx > 0.55) map.ArrowRight = true;
    }
    const t = performance.now();
    // when the controls change under a held button (LB opens the notebook, where LB turns back a page), that press is
    // spent: it must be let go before it means anything in the new place
    if (walk !== this.padWalk) { this.padWalk = walk; for (const code of Object.keys(map)) if (!this.pad[code]) { this.pad[code] = true; this.padAt[code] = Infinity; } }
    for (const code of new Set([...Object.keys(map), ...Object.keys(this.pad)])) {
      const down = !!map[code];
      if (down && !this.pad[code]) {
        audio.init(); this.input = "pad"; this.padAt[code] = t + 260; this.stirred = this.now;
        if (code === "Fullscreen") this.fullscreen(); else this.scene?.key?.(code, false);
      }
      else if (down && t > this.padAt[code] && !["Escape", "Enter", "KeyN", "Examine", "KeyR", "Clear", "Fullscreen"].includes(code)) { this.scene?.key?.(code, true); this.padAt[code] = t + 110; }
      else if (!down && this.pad[code]) this.scene?.keyUp?.(code);
      this.pad[code] = down;
    }
  }

  /** When the player last touched a key, the pointer or the controller. */
  private stirred = 0;
  private unstored = 0;
  /** The canvas cursor last set (the browser rewrites the style string, so it can't be compared directly). */
  private cursorSet: string | null = null;
  /** Time played: in a room or on the map, with the window in front, and not left alone for two minutes. */
  private played(dt: number) {
    if (!this.scene?.counts || this.now - this.stirred > 120 || !document.hasFocus()) return;
    save.time = (save.time ?? 0) + dt;
    if ((this.unstored += dt) > 15) { this.unstored = 0; storeSave(); }
  }

  private frame(t: number) {
    const dt = this.frozen ? 0 : Math.min(0.05, (t - this.last) / 1000 || 0.016);
    this.last = t;
    this.now += dt;
    this.gamepad();
    const cur = this.input === "pad" ? "none" : POINTER;
    if (this.cursorSet !== cur) { this.cursorSet = cur; this.canvas.style.cursor = cur; }
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    this.played(dt);
    this.scene?.update?.(dt);
    this.scene?.draw(c, this.w, this.h, this.now, dt);
    this.fade = Math.max(0, Math.min(1, this.fade + this.fadeDir * dt * 3.2));
    if (this.fade >= 1 && this.next) {
      this.scene = this.next; this.next = null; this.fadeDir = -1;
      audio.setMood("menu"); audio.muffle(false); audio.beams({});
      this.scene.enter?.();
    }
    if (this.fade > 0) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
      // an iris of darkness closing on what matters (him, in a room), like a lamp being shuttered
      const e = this.fade * this.fade * (3 - 2 * this.fade);
      const [ix, iy] = this.scene?.focus?.() ?? [this.w / 2, this.h / 2];
      const R = Math.hypot(Math.max(ix, this.w - ix), Math.max(iy, this.h - iy)) * 1.4, r = (1 - e) * R;
      if (r < 2) c.fillStyle = "#04050a";
      else {
        const g = c.createRadialGradient(ix, iy, r * 0.72, ix, iy, r);
        g.addColorStop(0, "rgba(4,5,10,0)"); g.addColorStop(1, "rgba(4,5,10,1)");
        c.fillStyle = g;
      }
      c.fillRect(0, 0, this.w, this.h);
      c.fillStyle = `rgba(4,5,10,${e * 0.5})`;
      c.fillRect(0, 0, this.w, this.h);
    }
    requestAnimationFrame((tt) => this.frame(tt));
  }
}

export const app = new App();
