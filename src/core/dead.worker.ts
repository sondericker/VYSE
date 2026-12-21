/** Away from the drawing: can this room still be solved? Answers only when it is sure. */
import { State } from "./sim";
import { solve } from "./solver";

self.onmessage = (e: MessageEvent<{ n: number; s: State }>) => {
  const r = solve(e.data.s, 60000);
  (self as unknown as Worker).postMessage({ n: e.data.n, dead: !r.solved && !r.capped, next: r.solved ? r.moves[0] : undefined });
};
