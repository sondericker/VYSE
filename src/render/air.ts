// The air of the room: a draught that the open stairs draw. Only to look at: it bends flames and smoke, and stirs
// cobwebs. A stair with no chain across it is open to the floor above and pulls the room's air toward it; a stair told STOP has
// its lid on, and the air is still. Positions are in units of T from the room's origin (a hex's centre is
// hexX + 0.5, hexY + 0.577).

/** Open stairs this frame, as [x, y]; set by the room view before anything is drawn. */
export const air = { stairs: [] as [number, number][], now: 0, beamed: new Set<number>() };
/** The key of hex (x, y) in air.beamed: the hexes any beam crosses this frame, where nothing may waver the light. */
export const cellKey = (x: number, y: number) => y * 1024 + x;
/** Can the air over hex (x, y) waver without bending a beam? Not if a beam crosses it or the hexes just above it. */
export function stillAbove(x: number, y: number): boolean {
  const b = air.beamed, up = y - 1, ox = y & 1 ? 0 : -1;
  return !(b.has(cellKey(x, y)) || b.has(cellKey(x + ox, up)) || b.has(cellKey(x + ox + 1, up)) || b.has(cellKey(x, y - 2)));
}

/** The room's slow breathing: 0.35..1, a long swell with a quicker gust riding on it now and then. */
export function gust(now: number): number {
  const swell = 0.5 + 0.5 * Math.sin(now * 0.23) * Math.sin(now * 0.071 + 1.3);
  const puff = Math.pow(Math.max(0, Math.sin(now * 0.53 + Math.sin(now * 0.19) * 2)), 6);
  return 0.35 + 0.45 * swell + 0.2 * puff;
}

/** How far a flame at (x, y) leans, -1 (left) .. 1 (right): toward the nearest open stair, less the further away
 *  it is, and not at all with no stair open. The lean is sideways on screen only (flames still burn upward). */
export function leanAt(x: number, y: number, now: number = air.now): number {
  let best = 1e9, dx = 0;
  for (const [sx, sy] of air.stairs) { const d = Math.hypot(sx - x, sy - y); if (d < best) { best = d; dx = sx - x; } }
  if (best > 1e8 || best < 0.3) return 0;
  // a draught is strongest a few hexes from the opening and dies off across a big room
  const k = Math.min(1, best / 2) * Math.max(0.15, 1 - best / 14);
  return Math.sign(dx) * Math.min(1, Math.abs(dx) / best + 0.25) * k * gust(now);
}
