// Pointing at the room with a mouse or a finger: the hex under the pointer, and the one step a click on it asks for.
import { Dir, ROW } from "../core/hex";
import { Input, State, has, isRooted, leader } from "../core/sim";
import { Q } from "../core/words";

export { leader };

/**
 * What a click or tap on hex (x, y) asks for: the same single beat a key or the stick would give, and like theirs it goes
 * to everything that is I. A hex beside VYSE is a step that way, and his own hex is a wait. A hex beside anything
 * else that is I is a step that way too, but he is asked first, so a hex beside both always means his way.
 * Anywhere further off asks for nothing.
 */
export function clickInput(s: State, x: number, y: number): Input | null {
  const me = leader(s);
  if (!me) return null;
  if (me.x === x && me.y === y) return "wait";
  for (const e of [me, ...s.ents]) {
    if (e.dead || (e !== me && (!has(e, Q.I) || isRooted(e)))) continue;
    const d = wayTo(e.x, e.y, x, y);
    if (d !== -1) return d;
  }
  return null;
}

/** The way from hex (ax, ay) to the hex beside it at (bx, by), or -1. */
export function wayTo(ax: number, ay: number, bx: number, by: number): Dir | -1 {
  const odd = ay & 1, dx = bx - ax, dy = by - ay;
  const EVEN = [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], ODD = [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]];
  const i = (odd ? ODD : EVEN).findIndex(([x, y]) => x === dx && y === dy);
  return i as Dir | -1;
}

/**
 * The hex under a point on the canvas, for a room laid out with its top-left corner at (ox, oy) and hexes T wide
 * (pointy-topped, odd rows shifted half a hex right: the renderer's cx and cy). Exact to the hex's own edges.
 */
export function hexAtPoint(px: number, py: number, ox: number, oy: number, T: number, w: number, h: number): { x: number; y: number } | null {
  const HH = 2 / Math.sqrt(3);
  const fy = (py - oy) / T - HH / 2, fx = (px - ox) / T - 0.5;
  const r0 = Math.round(fy / ROW);
  let best: { x: number; y: number } | null = null, bd = Infinity;
  for (let y = r0 - 1; y <= r0 + 1; y++) {
    const sh = y & 1 ? 0.5 : 0;
    for (let x = Math.round(fx - sh) - 1; x <= Math.round(fx - sh) + 1; x++) {
      const dx = fx - (x + sh), dy = fy - y * ROW, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = { x, y }; }
    }
  }
  if (!best || best.x < 0 || best.y < 0 || best.x >= w || best.y >= h) return null;
  // inside the hex itself: within half a hex of the centre across each pair of sides
  const dx = Math.abs(fx - (best.x + (best.y & 1 ? 0.5 : 0))), dy = Math.abs(fy - best.y * ROW);
  return dx <= 0.5 + 1e-9 && dx / 2 + dy * ROW <= 0.5 + 1e-9 ? best : null;
}
