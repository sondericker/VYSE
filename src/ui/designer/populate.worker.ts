// "Populate", away from the drawing: see populate.ts. The designer cancels it by ending the worker.
import { PopulateAsk, Populated, populate } from "./populate";

export type PopulateSays =
  | { t: "progress"; tried: number; found: number }
  | ({ t: "done" } & Populated)
  | { t: "error"; message: string };

self.onmessage = (e: MessageEvent<PopulateAsk>) => {
  const post = (m: PopulateSays) => (self as unknown as Worker).postMessage(m);
  try { post({ t: "done", ...populate(e.data, (tried, found) => post({ t: "progress", tried, found })) }); }
  catch (err) { post({ t: "error", message: (err as Error).message }); }
};
