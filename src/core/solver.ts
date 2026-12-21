/** Breadth-first search over whole turns: the shortest way through a room, or the proof there is none. */
import { DIR_NAMES, Dir } from "./hex";
import { Input, State, clone, stateKey, step } from "./sim";

export interface Solution { solved: boolean; moves: Input[]; states: number; capped: boolean }
export const INPUTS: Input[] = [0, 1, 2, 3, 4, 5, "wait"];

export function solve(start: State, maxStates = 400000): Solution {
  const seen = new Set<string>([stateKey(start)]);
  let layer: State[] = [start];
  let ids = [0];
  const parent: number[] = [-1], via: Input[] = ["wait"];
  const back = (id: number) => { const m: Input[] = []; for (let k = id; k > 0; k = parent[k]) m.push(via[k]); return m.reverse(); };
  while (layer.length) {
    const next: State[] = [], nids: number[] = [];
    for (let i = 0; i < layer.length; i++) {
      for (const input of INPUTS) {
        const s = clone(layer[i]);
        step(s, input);
        if (!s.won) {
          const k = stateKey(s);
          if (seen.has(k)) continue;
          seen.add(k);
          s.segs = []; s.sentences = [];
        }
        const id = parent.length;
        parent.push(ids[i]); via.push(input);
        if (s.won) return { solved: true, moves: back(id), states: seen.size, capped: false };
        next.push(s); nids.push(id);
      }
    }
    if (seen.size > maxStates) return { solved: false, moves: [], states: seen.size, capped: true };
    layer = next; ids = nids;
  }
  return { solved: false, moves: [], states: seen.size, capped: false };
}

export const movesText = (m: Input[]) => m.map((d) => (d === "wait" ? "." : DIR_NAMES[d])).join(" ");
export const parseMoves = (t: string): Input[] =>
  t.trim().split(/\s+/).filter(Boolean).map((k) => (k === "." ? "wait" : (DIR_NAMES.indexOf(k as (typeof DIR_NAMES)[number]) as Dir)));
