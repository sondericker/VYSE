// The frame loop, the canvas, the fade between screens and all input.
import { audio } from "./audio/audio";
import { C, Scene } from "./ui/common";

/** Keys for the six ways, clockwise from east. */
const SIX = ["KeyD", "KeyX", "KeyZ", "KeyA", "KeyQ", "KeyE"];
const sixth = (dx: number, dy: number) => SIX[((Math.round(Math.atan2(dy, dx) / (Math.PI / 3)) % 6) + 6) % 6];
/** A push as one of eight: the six ways, and straight up or down when it is within 20 degrees of that. */
const eighth = (dx: number, dy: number) => Math.abs(dx) < Math.abs(dy) * 0.364 ? (dy < 0 ? "ArrowUp" : "ArrowDown") : sixth(dx, dy);

/** Off the hexes the number pad works as arrows. */
const PLAIN: Record<string, string> = { Numpad8: "ArrowUp", Numpad2: "ArrowDown", Numpad4: "ArrowLeft", Numpad6: "ArrowRight", Numpad5: "Enter" };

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
  input: "keys" | "pad" | "touch" = window.matchMedia?.("(pointer: coarse)").matches ? "touch" : "keys";
  private taken = new Set<number>();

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

    window.addEventListener("keydown", (e) => {
      audio.init();
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab", "Backspace"].includes(e.code)) e.preventDefault();
      this.input = "keys";
      if (this.scene?.typing?.(e)) { e.preventDefault(); return; }
      if (e.code === "KeyF" && !e.repeat) { this.fullscreen(); return; }
      if (this.fade < 0.6 || this.fadeDir < 0) this.scene?.key?.(e.code === "NumpadEnter" ? "Enter" : (!this.scene.hex && PLAIN[e.code]) || e.code, e.repeat);
    });
    window.addEventListener("keyup", (e) => this.scene?.keyUp?.(e.code));
    canvas.addEventListener("pointermove", (e) => this.scene?.hover?.(e.clientX * this.dpr, e.clientY * this.dpr));
    canvas.addEventListener("pointerdown", (e) => {
      audio.init();
      if (e.pointerType === "touch") {
        this.input = "touch";
        if (this.scene?.press?.(e.clientX * this.dpr, e.clientY * this.dpr, e.pointerId)) { this.taken.add(e.pointerId); return; }
        const t = (this.touch = { x: e.clientX, y: e.clientY, t: performance.now(), n: (this.touch?.n ?? 0) + 1 });
        // a long press on the empty floor reads the light for as long as it lasts
        setTimeout(() => { if (this.touch === t && this.scene?.floorAt?.(t.x * this.dpr, t.y * this.dpr)) { this.reading = true; this.scene.key?.("Tab", false); } }, 450);
        return;
      }
      this.scene?.click?.(e.clientX * this.dpr, e.clientY * this.dpr);
    });
    canvas.addEventListener("pointerup", (e) => {
      audio.init(); // a touch only counts as permission to make sound once the finger lifts
      if (this.taken.delete(e.pointerId)) { this.scene?.release?.(e.pointerId); return; }
      if (e.pointerType !== "touch" || !this.touch) return;
      const dx = e.clientX - this.touch.x, dy = e.clientY - this.touch.y;
      const two = this.touch.n >= 2, held = performance.now() - this.touch.t > 450;
      const px = e.clientX * this.dpr, py = e.clientY * this.dpr;
      this.touch = null;
      if (this.reading) { this.reading = false; this.scene?.keyUp?.("Tab"); return; }
      if (two) { this.scene?.key?.("KeyU", false); return; }
      if (Math.hypot(dx, dy) < 24) { this.scene?.tap ? this.scene.tap(px, py, held) : this.scene?.click?.(px, py); return; }
      this.scene?.key?.(this.scene.hex ? eighth(dx, dy) : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : dy > 0 ? "ArrowDown" : "ArrowUp", false);
    });
    canvas.addEventListener("pointercancel", (e) => { this.touch = null; if (this.taken.delete(e.pointerId)) this.scene?.release?.(e.pointerId); });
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

  private gamepad() {
    const gp = navigator.getGamepads?.().find((g) => g);
    if (!gp) return;
    const ax = gp.axes, on = (k: number) => !!gp.buttons[k]?.pressed;
    const map: Record<string, boolean> = {
      KeyY: on(0), KeyU: on(1), KeyR: on(3), Space: on(2), Enter: false, Tab: on(4), TurnTablet: on(5), KeyN: on(7) || on(8), Escape: on(9),
    };
    // either stick will do: the one pushed further leads
    const second = Math.hypot(ax[2] ?? 0, ax[3] ?? 0) > Math.hypot(ax[0] ?? 0, ax[1] ?? 0), sx = ax[second ? 2 : 0] ?? 0, sy = ax[second ? 3 : 1] ?? 0;
    const push = Math.hypot(sx, sy) > 0.55;
    // in menus the A button chooses and B goes back; walking, they redo and undo
    if (!this.scene?.hex) { map.Enter = on(0) || on(2); map.Space = map.KeyY = map.KeyU = map.KeyR = false; map.Escape = on(9) || on(1); }
    if (this.scene?.hex) {
      for (const k of [...SIX, "ArrowUp", "ArrowDown"]) map[k] = false;
      const dx = (on(15) ? 1 : 0) - (on(14) ? 1 : 0), dy = (on(13) ? 1 : 0) - (on(12) ? 1 : 0);
      // straight up or down zigzags along a column
      const way = push ? eighth(sx, sy) : dx && dy ? sixth(dx, dy * 1.7) : dx ? (dx > 0 ? "KeyD" : "KeyA") : dy ? (dy < 0 ? "ArrowUp" : "ArrowDown") : "";
      // a push must settle before it counts, and longer when it rolls from one way to another
      if (way !== this.cross.way) this.cross = { way, at: performance.now(), settle: !push ? 55 : this.cross.way ? 90 : 25 };
      if (way && performance.now() - this.cross.at > this.cross.settle) map[way] = true;
    } else Object.assign(map, { ArrowUp: on(12) || sy < -0.55, ArrowDown: on(13) || sy > 0.55, ArrowLeft: on(14) || sx < -0.55, ArrowRight: on(15) || sx > 0.55 });
    const t = performance.now();
    for (const code of Object.keys(map)) {
      const down = !!map[code];
      if (down && !this.pad[code]) { audio.init(); this.input = "pad"; this.scene?.key?.(code, false); this.padAt[code] = t + 260; }
      else if (down && t > this.padAt[code] && !["Escape", "Enter", "KeyN", "TurnTablet", "KeyR"].includes(code)) { this.scene?.key?.(code, true); this.padAt[code] = t + 110; }
      else if (!down && this.pad[code]) this.scene?.keyUp?.(code);
      this.pad[code] = down;
    }
  }

  private frame(t: number) {
    const dt = this.frozen ? 0 : Math.min(0.05, (t - this.last) / 1000 || 0.016);
    this.last = t;
    this.now += dt;
    this.gamepad();
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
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
