// Breadth-first solver: proves a room can be finished, finds the shortest way, counts positions.
import { Input, State, cloneState, stateKey, step } from "./sim";

export interface Solution {
  solved: boolean;
  moves: Input[];
  states: number;
}

const INPUTS: Input[] = [0, 1, 2, 3, "wait"];
export const NAMES = ["E", "S", "W", "N"];
export const movesText = (m: Input[]) => m.map((i) => (i === "wait" ? "." : NAMES[i])).join("");

export function solve(start: State, maxStates = 400000): Solution {
  const seen = new Map<string, { prev: string | null; input: Input | null }>();
  const k0 = stateKey(start);
  seen.set(k0, { prev: null, input: null });
  let frontier: State[] = [start];
  while (frontier.length && seen.size < maxStates) {
    const next: State[] = [];
    for (const s of frontier) {
      const ks = stateKey(s);
      for (const input of INPUTS) {
        const n = cloneState(s);
        step(n, input);
        const k = stateKey(n);
        if (n.won) {
          const moves: Input[] = [input];
          let at = ks;
          for (;;) {
            const rec = seen.get(at)!;
            if (rec.input === null) break;
            moves.push(rec.input);
            at = rec.prev!;
          }
          return { solved: true, moves: moves.reverse(), states: seen.size };
        }
        if (seen.has(k)) continue;
        seen.set(k, { prev: ks, input });
        next.push(n);
      }
    }
    frontier = next;
  }
  return { solved: false, moves: [], states: seen.size };
}

/** Play a list of moves ("EESW.N") and say whether the room is won. */
export function play(start: State, moves: string): State {
  const s = cloneState(start);
  for (const c of moves) step(s, c === "." ? "wait" : (NAMES.indexOf(c) as 0 | 1 | 2 | 3));
  return s;
}
