// Click or tap a hex to walk there: the route is found by playing the room forward on copies, one real beat at a time,
// so doors that open and shut, walkers, crocodiles and the barque are all where the engine says they will be.
import { Dir, ROW, hexDist } from "../core/hex";
import { Ent, Event, Input, State, clone, has, leader, stateKey, step } from "../core/sim";
import { Q } from "../core/words";

/** One beat of a walk: what to press, and how the room must stand after it. */
export interface WalkStep { input: Input; key: string }
export interface WalkPlan { steps: WalkStep[]; reached: boolean }

export { leader };

/** The sentences in force, as one string: if it changes, the law changed. */
export function lawSig(s: State): string {
  const ref = (r: { noun?: string; id?: number; sign?: string }) => r.sign ?? r.noun ?? "#" + r.id;
  return s.sentences.filter((m) => m.formed).map((m) => `${m.color}:${m.subj.map(ref).join("+")}>${m.obj.map(ref).join("+")}`).sort().join("|");
}

/** Did this beat push anything? */
const pushed = (ev: Event[]) => ev.some((e) => e.t === "move" && e.pushed);

/** Is the step from `s` with `input` a quiet walking beat for the thing `id`? Returns the new state, or null.
 *  It must not push, must not kill or unname him, must not kill anything else that is I and walks along, and must not change the law or win, unless `last` (the step onto
 *  the hex asked for), where a change of law or a win is allowed. A move that bumps (no turn passes) is null too. */
export function walkBeat(s: State, input: Input, id: number, tx: number, ty: number, sig: string): { s: State; at: boolean } | null {
  const c = clone(s), k0 = input === "wait" ? "" : stateKey(s);
  const ev = step(c, input);
  if (input !== "wait" && stateKey(c) === k0 && !c.won) return null;
  const m = c.ents.find((e) => e.id === id), was = s.ents.find((e) => e.id === id);
  if (!m || m.dead || !has(m, Q.I) || pushed(ev)) return null;
  if (s.ents.some((e, i) => !e.dead && has(e, Q.I) && c.ents[i]?.id === e.id && c.ents[i].dead)) return null;
  // a step into something shut that only passes a turn is a wait, and is planned as one
  if (input !== "wait" && was && m.x === was.x && m.y === was.y) return null;
  const at = m.x === tx && m.y === ty;
  if (!at && (c.won || lawSig(c) !== sig)) return null;
  return { s: c, at };
}

const INPUTS: Input[] = [0, 1, 2, 3, 4, 5, "wait"];

/**
 * Breadth first over real beats (six steps and a wait) from `s0` to VYSE standing on (tx, ty). Never a push, never a
 * death, never a change of law on the way. If the hex can't be reached quietly, the plan goes as near as it safely can
 * (a place where a wait would not kill him), or is null when nowhere nearer is safe.
 */
export function planWalk(s0: State, tx: number, ty: number, opt: { nodes?: number; ms?: number; depth?: number } = {}): WalkPlan | null {
  const me = leader(s0);
  if (!me || s0.won || (me.x === tx && me.y === ty) || tx < 0 || ty < 0 || tx >= s0.w || ty >= s0.h) return null;
  const maxNodes = opt.nodes ?? 6000, until = (opt.ms ?? 120) + now(), maxDepth = opt.depth ?? 64;
  const sig = lawSig(s0);
  type Node = { s: State; key: string; up: number; input: Input; depth: number };
  const nodes: Node[] = [{ s: s0, key: stateKey(s0), up: -1, input: "wait", depth: 0 }];
  const seen = new Set([nodes[0].key]);
  const path = (i: number): WalkStep[] => { const out: WalkStep[] = []; for (; i > 0; i = nodes[i].up) out.push({ input: nodes[i].input, key: nodes[i].key }); return out.reverse(); };
  const far = (s: State) => { const m = s.ents.find((e) => e.id === me.id)!; return hexDist(m.x, m.y, tx, ty); };
  let best = 0, bestD = far(s0);
  for (let head = 0; head < nodes.length && head < maxNodes; head++) {
    if ((head & 63) === 63 && now() > until) break;
    const n = nodes[head];
    if (n.depth >= maxDepth) continue;
    for (const input of INPUTS) {
      const r = walkBeat(n.s, input, me.id, tx, ty, sig);
      if (!r) continue;
      const key = stateKey(r.s);
      if (r.at) { nodes.push({ s: r.s, key, up: head, input, depth: n.depth + 1 }); return { steps: path(nodes.length - 1), reached: true }; }
      if (seen.has(key)) continue;
      seen.add(key);
      nodes.push({ s: r.s, key, up: head, input, depth: n.depth + 1 });
      const d = far(r.s);
      if (d < bestD && input !== "wait" && walkBeat(r.s, "wait", me.id, -1, -1, sig)) { best = nodes.length - 1; bestD = d; }
    }
  }
  return best ? { steps: path(best), reached: false } : null;
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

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
