// What a thing can do by its own nature, with no word said of it, seen to happen: "wood.push", "ice.slide". The notebook
// writes each on the thing's page once the player has watched it happen (src/ui/notebook.ts). Pure: no drawing, no saving.
import type { Ent, Event, State } from "./sim";
import { bodyTall, buried, entsAt, has, isPush, tileAt, GRILLE } from "./sim";
import { hexDist } from "./hex";
import { Kind, Q } from "./words";

/** Things that can be pushed by hand as they are. */
const PUSHED: Partial<Record<Kind, string>> = {
  tablet: "tablet.push", crystal: "crystal.push", wood: "wood.push", ice: "ice.push", sand: "sand.push",
  prism: "prism.push", splitter: "splitter.push", filter: "filter.push",
};
const all = (s: State) => s.ents.filter((e) => !e.dead);
/** By nature, not because a sentence says so. */
const own = (e: Ent, q: number) => has(e, q) && !(e.given & q);

/** The facts seen in one step: the board before it, the board after it, and what step() returned. A board on its own (the
 *  same twice, no events) gives what is plain to see as it stands. */
export function happened(before: State, after: State, ev: Event[]): Set<string> {
  const f = new Set<string>(), was = new Map(before.ents.map((e) => [e.id, e]));
  const moves = ev.filter((x): x is Extract<Event, { t: "move" }> => x.t === "move" && !x.warp);
  // ---- pushed by whoever is I: what is pushed moves first, then the one behind it, up to the hand
  moves.forEach((m, i) => {
    if (m.pushed || !has(was.get(m.id)!, Q.I)) return;
    for (let k = i - 1, to = m; k >= 0 && moves[k].pushed && moves[k].fx === to.tx && moves[k].fy === to.ty; to = moves[k--]) {
      const e = was.get(moves[k].id)!;
      if (e.given & Q.PUSH || !isPush(e)) continue;
      if (e.kind === "mirror") { if (e.rail !== undefined) f.add("mirror.rail"); }
      else if (PUSHED[e.kind]) f.add(PUSHED[e.kind]!);
    }
    const n = hexDist(m.fx, m.fy, m.tx, m.ty);
    if (n > 1 && before.ents.some((o) => !o.dead && o.kind === "well" && hexDist(m.fx, m.fy, o.x, o.y) === 1)) f.add("well.through");
  });
  // ---- things that go by themselves
  for (const m of moves) {
    const e = was.get(m.id)!;
    if (m.pushed) continue;
    if (e.kind === "barque") f.add("barque.sail");
    else if (e.kind === "walker" && own(e, Q.WALK) && !has(e, Q.I)) f.add("walker.walk");
  }
  for (const e of before.ents) if (e.kind === "ice" && moves.filter((m) => m.id === e.id).length > 1) f.add("ice.slide");
  // ---- the cat: what it does of itself, each thing known only once it has been done (the pounce is a room's whole secret)
  for (const e of before.ents) {
    if (e.kind !== "cat" || e.dead || has(e, Q.I) || has(e, Q.WALK)) continue;
    const c = after.ents.find((o) => o.id === e.id);
    if (!c || c.dead || c.kind !== "cat") continue;
    const k = moves.findIndex((m) => m.id === e.id && !m.pushed), go = moves[k];
    if (go) f.add("cat.hunt");
    // what it pushes moves just before it does, out of the hex it steps into
    const b = k > 0 ? moves[k - 1] : undefined;
    if (go && b?.pushed && b.fx === go.tx && b.fy === go.ty && was.get(b.id)!.kind === "scarab") f.add("cat.bat");
    for (const x of ev) {
      if (x.t !== "die" || x.cause !== "deadly" || x.x !== c.x || x.y !== c.y) continue;
      const o = was.get(x.id);
      if (o?.kind !== "scarab" || has(o, Q.I) || has(c, Q.DEADLY)) continue;
      f.add(go && isPush(o) && o.x === x.x && o.y === x.y ? "cat.pounce" : "cat.catch");
    }
    const i = e.y * before.w + e.x;
    if (before !== after && !go && c.x === e.x && c.y === e.y && before.sun?.[i] && after.sun?.[i]) f.add("cat.sun");
  }
  // ---- a jackal's touch: he died of something deadly, nothing said of light or shade, with a jackal against him
  const deadlyLight = [before, after].some((s) => (s.shadeQ | (s.litQ ?? 0)) & Q.DEADLY);
  for (const x of ev) if (x.t === "die" && x.cause === "deadly" && !deadlyLight && has(was.get(x.id)!, Q.I)
    && after.ents.some((o) => !o.dead && o.kind === "walker" && own(o, Q.DEADLY) && hexDist(o.x, o.y, x.x, x.y) <= 1)
    && !after.ents.some((o) => !o.dead && o.kind !== "walker" && has(o, Q.DEADLY) && hexDist(o.x, o.y, x.x, x.y) <= 1)) f.add("walker.deadly");
  // ---- where things have come to stand
  for (const e of all(after)) {
    const here = entsAt(after, e.x, e.y), old = was.get(e.id);
    if (e.kind === "wood" && own(e, Q.FLOAT) && here.some((o) => o.kind === "water" && has(o, Q.DEVOURS))) f.add("wood.float");
    if (e.kind === "scarab" && !bodyTall(e) && tileAt(after, e.x, e.y) === GRILLE) f.add("scarab.under");
    if (e.kind === "vyse" && has(e, Q.I) && here.some((o) => o.kind === "steam") && moves.some((m) => m.id === e.id)) f.add("steam.walk");
    if (e.kind === "brazier" && e.burning && old && old.kind === "brazier" && !old.burning) f.add("brazier.catch");
  }
  if (after.carved.some((r) => buried(after, r) && !buried(before, r))) f.add("sand.bury");
  // ---- what light does at them
  for (const g of after.segs) {
    if (g.n === 0) continue;
    for (const o of entsAt(after, g.x, g.y)) {
      if (o.kind === "mirror" && g.din < 0 && g.dout >= 0) f.add("mirror.bend");
      else if (o.kind === "prism" && g.din < 0 && g.dout >= 0) f.add("prism.split");
      else if (o.kind === "splitter" && g.half === "plain" && g.dout < 0) f.add("splitter.part");
      else if (o.kind === "coal" && !o.out && g.din >= 0 && g.din === g.dout) f.add("coal.light");
      else if (o.kind === "stair" && g.din >= 0 && g.dout < 0 && !entsAt(after, g.x, g.y).some((q) => q !== o && bodyTall(q))) f.add("stair.light");
    }
  }
  return f;
}
