/**
 * The hex floor: pointy-topped hexes in rows, odd rows shifted half a hex to the right.
 * Directions run clockwise from east: E, SE, SW, W, NW, NE.
 */
export type Dir = 0 | 1 | 2 | 3 | 4 | 5;
export const DIR_NAMES = ["E", "SE", "SW", "W", "NW", "NE"] as const;
export const DIR_OF: Record<string, Dir> = { E: 0, SE: 1, SW: 2, W: 3, NW: 4, NE: 5 };

const EVEN = [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]];
const ODD = [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]];
export const stepX = (x: number, y: number, d: number) => x + (y & 1 ? ODD : EVEN)[d][0];
export const stepY = (y: number, d: number) => y + EVEN[d][1];

export const turn = (d: number, by: number) => ((((d + by) % 6) + 6) % 6) as Dir;

/** Centre of a hex when the distance between neighbours in a row is 1. */
export const ROW = Math.sqrt(3) / 2;
export const hexX = (x: number, y: number) => x + (y & 1 ? 0.5 : 0);
export const hexY = (y: number) => y * ROW;
/** Unit vector of a direction, on screen. */
export const VX = [1, 0.5, -0.5, -1, -0.5, 0.5];
export const VY = [0, ROW, ROW, 0, -ROW, -ROW];

export function hexDist(ax: number, ay: number, bx: number, by: number): number {
  const aq = ax - ((ay - (ay & 1)) >> 1), bq = bx - ((by - (by & 1)) >> 1);
  const dq = aq - bq, dr = ay - by;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}
