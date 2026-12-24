// The puzzle designer's controller. The designer reads the pad itself, with a fixed layout like a console level editor
// (the game's own bindings are for walking and menus, and A and X both mean "choose" there). This turns the pad into
// presses, repeats while held, and lets go: the designer decides what each one means where it is.
import { label } from "../../input";

export type PadBtn =
  | "A" | "B" | "X" | "Y" | "LB" | "RB" | "LT" | "RT" | "VIEW" | "MENU" | "LS" | "RS"
  | "up" | "down" | "left" | "right" | "rup" | "rdown" | "rleft" | "rright";
export interface PadEvent { b: PadBtn; kind: "down" | "repeat" | "up"; /** a way pressed on the d-pad, not the stick */ dpad?: boolean }

const BUTTONS: PadBtn[] = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "VIEW", "MENU", "LS", "RS"];
const MOVE: PadBtn[] = ["up", "down", "left", "right"];
const TURN: PadBtn[] = ["rup", "rdown", "rleft", "rright"];
/** How long a held button waits before it repeats, then how often it repeats (ms); none for those not listed. */
const REPEAT: Partial<Record<PadBtn, [number, number]>> = {
  up: [280, 95], down: [280, 95], left: [280, 95], right: [280, 95],
  rup: [320, 200], rdown: [320, 200], rleft: [320, 200], rright: [320, 200],
  LB: [380, 140], RB: [380, 140], LT: [380, 180], RT: [380, 180],
};

/** The name printed on a prompt for a designer button: the game's own names (A, LB, VIEW ...), or BUTTON n. */
export function padName(b: PadBtn): string {
  const i = BUTTONS.indexOf(b);
  if (i >= 0) return label("b" + i);
  return { up: "↑", down: "↓", left: "←", right: "→", rup: "RS ↑", rdown: "RS ↓", rleft: "RS ←", rright: "RS →" }[b as string] ?? b;
}

export class PadReader {
  private index = -1;
  private held = new Map<PadBtn, number>();
  /** Held when the designer came back (from a play-test, say): they must be let go before they count. */
  private spent = new Set<PadBtn>();
  /** How far the left stick is pushed, 0..1: pushed all the way, the cursor runs faster. */
  push = 0;
  /** The ways held on the d-pad itself (the stick gives the same four ways). */
  private dpad = new Set<PadBtn>();

  private read(): Set<PadBtn> | null {
    const pads = [...(navigator.getGamepads?.() ?? [])].filter((g): g is Gamepad => !!g);
    if (!pads.length) return null;
    // Steam can show one pad twice: follow whichever is being used
    const used = pads.find((p) => p.buttons.some((b) => b.pressed) || p.axes.some((a) => Math.abs(a) > 0.5));
    if (used) this.index = used.index;
    const gp = pads.find((p) => p.index === this.index) ?? pads[0];
    const on = new Set<PadBtn>();
    BUTTONS.forEach((b, i) => { if (gp.buttons[i]?.pressed) on.add(b); });
    this.dpad.clear();
    ([[12, "up"], [13, "down"], [14, "left"], [15, "right"]] as [number, PadBtn][]).forEach(([i, b]) => { if (gp.buttons[i]?.pressed) { on.add(b); this.dpad.add(b); } });
    // the left stick: eight ways, so a slant moves both ways at once
    const lx = gp.axes[0] ?? 0, ly = gp.axes[1] ?? 0, lm = Math.hypot(lx, ly);
    this.push = lm;
    if (lm > 0.5) {
      const s = ((Math.round(Math.atan2(ly, lx) / (Math.PI / 4)) % 8) + 8) % 8;
      if (s === 7 || s === 0 || s === 1) on.add("right");
      if (s === 1 || s === 2 || s === 3) on.add("down");
      if (s === 3 || s === 4 || s === 5) on.add("left");
      if (s === 5 || s === 6 || s === 7) on.add("up");
    }
    // the right stick: four ways, the stronger axis wins
    const rx = gp.axes[2] ?? 0, ry = gp.axes[3] ?? 0;
    if (Math.hypot(rx, ry) > 0.6) on.add(Math.abs(rx) > Math.abs(ry) ? (rx > 0 ? "rright" : "rleft") : ry > 0 ? "rdown" : "rup");
    return on;
  }

  /** Everything held now must be let go before it counts. */
  spend() { for (const b of this.read() ?? []) this.spent.add(b); }

  /** What happened since the last poll. */
  poll(): PadEvent[] {
    const on = this.read();
    const out: PadEvent[] = [];
    const t = performance.now();
    if (!on) { for (const b of this.held.keys()) out.push({ b, kind: "up" }); this.held.clear(); this.spent.clear(); return out; }
    for (const b of [...this.spent]) if (!on.has(b)) this.spent.delete(b);
    for (const b of [...BUTTONS, ...MOVE, ...TURN]) {
      if (this.spent.has(b)) continue;
      const was = this.held.get(b);
      if (on.has(b)) {
        const rep = REPEAT[b];
        if (was === undefined) { out.push({ b, kind: "down", dpad: this.dpad.has(b) }); this.held.set(b, rep ? t + rep[0] : Infinity); }
        else if (rep && t >= was) {
          out.push({ b, kind: "repeat", dpad: this.dpad.has(b) });
          // pushed all the way, the stick runs the cursor faster
          const fast = MOVE.includes(b) && this.push > 0.92 ? 0.6 : 1;
          this.held.set(b, t + rep[1] * fast);
        }
      } else if (was !== undefined) { this.held.delete(b); out.push({ b, kind: "up" }); }
    }
    return out;
  }
  isHeld(b: PadBtn) { return this.held.has(b); }
}
