// The frame loop, the canvas, the fade between screens and all input.
import { audio } from "./audio/audio";
import { C, Scene } from "./ui/common";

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
  frozen = false;

  start(canvas: HTMLCanvasElement, first: Scene) {
    this.canvas = canvas;
    this.c = canvas.getContext("2d")!;
    this.scene = first;
    const resize = () => {
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.w = canvas.width = Math.round(window.innerWidth * this.dpr);
      this.h = canvas.height = Math.round(window.innerHeight * this.dpr);
      this.u = Math.min(this.w / 1280, this.h / 800);
    };
    window.addEventListener("resize", resize);
    resize();

    window.addEventListener("keydown", (e) => {
      audio.init();
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) e.preventDefault();
      if (e.code === "KeyF" && !e.repeat) { this.fullscreen(); return; }
      if (this.fade < 0.6 || this.fadeDir < 0) this.scene?.key?.(e.code, e.repeat);
    });
    window.addEventListener("keyup", (e) => this.scene?.keyUp?.(e.code));
    canvas.addEventListener("pointermove", (e) => this.scene?.hover?.(e.clientX * this.dpr, e.clientY * this.dpr));
    canvas.addEventListener("pointerdown", (e) => {
      audio.init();
      if (e.pointerType === "touch") {
        this.touch = { x: e.clientX, y: e.clientY, t: performance.now(), n: (this.touch?.n ?? 0) + 1 };
        return;
      }
      this.scene?.click?.(e.clientX * this.dpr, e.clientY * this.dpr);
    });
    canvas.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "touch" || !this.touch) return;
      const dx = e.clientX - this.touch.x, dy = e.clientY - this.touch.y;
      const two = this.touch.n >= 2;
      this.touch = null;
      if (two) { this.scene?.key?.("KeyZ", false); return; }
      if (Math.hypot(dx, dy) < 24) { this.scene?.click?.(e.clientX * this.dpr, e.clientY * this.dpr); return; }
      const code = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : dy > 0 ? "ArrowDown" : "ArrowUp";
      this.scene?.key?.(code, false);
    });
    canvas.addEventListener("pointercancel", () => (this.touch = null));
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    this.scene.enter?.();
    requestAnimationFrame((t) => this.frame(t));
  }

  fullscreen() {
    const api = (window as any).penumra;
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
    const ax = gp.axes;
    const map: Record<string, boolean> = {
      ArrowUp: gp.buttons[12]?.pressed || ax[1] < -0.55, ArrowDown: gp.buttons[13]?.pressed || ax[1] > 0.55,
      ArrowLeft: gp.buttons[14]?.pressed || ax[0] < -0.55, ArrowRight: gp.buttons[15]?.pressed || ax[0] > 0.55,
      Space: gp.buttons[0]?.pressed, KeyZ: gp.buttons[1]?.pressed, KeyR: gp.buttons[3]?.pressed,
      Tab: gp.buttons[6]?.pressed, Escape: gp.buttons[9]?.pressed, Enter: gp.buttons[2]?.pressed,
    };
    const t = performance.now();
    for (const code of Object.keys(map)) {
      const down = !!map[code];
      if (down && !this.pad[code]) { audio.init(); this.scene?.key?.(code, false); this.padAt[code] = t + 260; }
      else if (down && t > this.padAt[code] && code !== "Escape" && code !== "Enter") { this.scene?.key?.(code, true); this.padAt[code] = t + 110; }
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
      // an iris of darkness closing on the middle of the screen, like a lamp being shuttered
      const e = this.fade * this.fade * (3 - 2 * this.fade);
      const R = Math.hypot(this.w, this.h) * 0.56, r = (1 - e) * R;
      if (r < 2) c.fillStyle = "#04050a";
      else {
        const g = c.createRadialGradient(this.w / 2, this.h / 2, r * 0.72, this.w / 2, this.h / 2, r);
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
