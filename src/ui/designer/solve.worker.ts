// The puzzle designer's solver, away from the drawing: the same breadth-first search as src/core/solver.ts, turn by
// turn, but it says how far it has got as it goes. The designer cancels it by ending the worker.
import { LevelDef, buildState } from "../../core/level";
import { Input, State, clone, stateKey, step } from "../../core/sim";
import { INPUTS } from "../../core/solver";

export interface SolveAsk { def: LevelDef; law: string[]; max: number }
export type SolveSays =
  | { t: "progress"; states: number; depth: number; frontier: number }
  | { t: "done"; solved: boolean; moves: Input[]; states: number; depth: number; capped: boolean; ms: number }
  | { t: "error"; message: string };

self.onmessage = (e: MessageEvent<SolveAsk>) => {
  const post = (m: SolveSays) => (self as unknown as Worker).postMessage(m);
  const t0 = performance.now();
  let start: State;
  try { start = buildState(e.data.def, e.data.law); } catch (err) { post({ t: "error", message: (err as Error).message }); return; }
  const max = e.data.max;
  const seen = new Set<string>([stateKey(start)]);
  let layer: State[] = [start];
  let ids = [0];
  const parent: number[] = [-1], via: Input[] = ["wait"];
  const back = (id: number) => { const m: Input[] = []; for (let k = id; k > 0; k = parent[k]) m.push(via[k]); return m.reverse(); };
  let depth = 0, told = performance.now();
  const done = (solved: boolean, moves: Input[], capped: boolean) => post({ t: "done", solved, moves, states: seen.size, depth, capped, ms: performance.now() - t0 });
  if (start.won) { done(true, [], false); return; }
  while (layer.length) {
    depth++;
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
        if (s.won) { done(true, back(id), false); return; }
        next.push(s); nids.push(id);
      }
      const now = performance.now();
      if (now - told > 150) { told = now; post({ t: "progress", states: seen.size, depth, frontier: next.length }); }
      if (seen.size > max) { done(false, [], true); return; }
    }
    post({ t: "progress", states: seen.size, depth, frontier: next.length });
    layer = next; ids = nids;
  }
  done(false, [], false);
};
