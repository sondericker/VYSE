// What the player has just watched the world do: the rules of the order of things seen at work in one turn, for
// the murals at the back of the notebook (src/ui/journal-order.ts). Pure: no drawing, no saving. The triggers are
// those of scratch/agents/journal/SPEC.md section 3 (its detect.mts is the reference this was copied from).
import type { State, Ent, Event, Input, Ref, Sentence } from "./sim";
import { natureOf, isPush, isSolid, isTall, bodyTall, isFlat, landing, buried, entsAt, has, tileAt, GRILLE, LINTEL } from "./sim";
import { Q, NOUN_KIND, isSign } from "./words";
import { hexDist, turn } from "./hex";

/** The rules a step that changed nothing (and so is taken back: no turn passes) can still teach, by its bump. */
export const BUMP_IDS: ReadonlySet<string> = new Set(["turn.grille", "matter.hotHands", "grammar.socket", "grammar.standStill", "turn.shadowWall", "turn.fixed"]);
/** The rules that hold standing, seen on entering a room before anything is done there. */
const STANDING = /^(grammar\.nature|grammar\.carved|grammar\.law|light\..*|grammar\.isnot\..*|grammar\.must.*|grammar\.held|grammar\.shut|grammar\.socket|grammar\.shadow)$/;

/**
 * The rule ids seen at work in one step(): before is a clone taken just before it, after the state after it, ev
 * what step() returned. reverted: the step changed nothing and is being taken back, so only what its bump showed.
 */
export function witness(before: State, after: State, ev: Event[], input: Input, reverted = false): string[] {
  const out = [...detect(before, after, ev, input)];
  return reverted ? out.filter((id) => BUMP_IDS.has(id)) : out;
}
/** What a room shows standing, as the player enters it (s as buildState left it: settled). */
export function standing(s: State): string[] {
  return [...detect(s, s, [], "wait")].filter((id) => STANDING.test(id));
}

const refHits = (e: Ent, r: Ref) => (r.id !== undefined ? e.id === r.id : NOUN_KIND[r.noun!] === e.kind);
const byId = (s: State, id: number) => s.ents.find((e) => e.id === id);
const idx = (s: State, x: number, y: number) => y * s.w + x;
const live = (s: State) => s.ents.filter((e) => !e.dead);
const formedKey = (m: Sentence) => `${m.src}:${m.color}:${m.subj.map((r) => r.noun ?? "#" + r.id).join(",")}>${m.obj.map((o) => o.sign ?? o.noun ?? "#" + o.id).join(",")}`;
const formedSet = (s: State) => new Set(s.sentences.filter((m) => m.formed).map(formedKey));
const bits = (q: number) => { const out: number[] = []; for (let b = 0; b < 17; b++) if (q & (1 << b)) out.push(1 << b); return out; };

/** Every clause in force this reading, with its effective verb (PULSES resolved by the turn's parity). */
function clauses(s: State) {
  const even = s.turn % 2 === 0;
  const out: { verb: "red" | "green" | "white"; a: Ref; q: number; carved: boolean; pulse: boolean }[] = [];
  const add = (color: string, a: Ref, q: number, carved: boolean) => {
    const pulse = color === "yellow";
    const verb = (pulse ? (even ? "red" : "green") : color) as "red" | "green" | "white";
    if (verb === "red" || verb === "green" || verb === "white") out.push({ verb, a, q, carved, pulse });
  };
  for (const r of s.carved) if (isSign(r.obj) && !buried(s, r)) add(r.color, { noun: r.noun }, Q[r.obj], true);
  for (const m of s.sentences) if (m.formed && (m.color === "red" || m.color === "green" || m.color === "yellow" || m.color === "white"))
    for (const a of m.subj) for (const b of m.obj) if (b.sign) add(m.color, a, Q[b.sign], false);
  return out;
}

function detect(before: State, after: State, ev: Event[], input: Input): Set<string> {
  const f = new Set<string>();
  const s = after;
  f.add("grammar.nature");   // the first turn played in any room: things are what they are
  const cl = clauses(s);

  // ---------------- 1. Act
  const iBefore = new Set(before.ents.filter((e) => !e.dead && has(e, Q.I)).map((e) => e.id));
  const actMoves = ev.filter((e): e is Extract<Event, { t: "move" }> => e.t === "move" && !e.pushed && iBefore.has(e.id));
  if (actMoves.length) f.add("turn.act");
  if (new Set(actMoves.map((m) => m.id)).size >= 2) f.add("turn.front");
  // pushes: a pushed move followed at once by a move into the hex it left (doMove emits the pushed first)
  let chain = 0;
  const pushIdx = new Set<number>();
  for (let i = 0; i + 1 < ev.length; i++) {
    const a = ev[i], b = ev[i + 1];
    if (a.t === "move" && a.pushed && !a.warp && b.t === "move" && !b.warp && b.tx === a.fx && b.ty === a.fy) {
      f.add("turn.push"); pushIdx.add(i); chain = b.pushed ? chain + 1 : 0;
      if (chain >= 1) f.add("turn.chain");
      const pusher = byId(before, b.id), pushed = byId(before, a.id);
      if (pushed?.kind === "mirror" && pushed.rail !== undefined) f.add("turn.rail");
      if (pusher && !b.pushed && has(pusher, Q.WALK) && !has(pusher, Q.I) && pushed && has(pushed, Q.HOT)) f.add("matter.hotHands");
    } else chain = 0;
  }
  if (typeof input === "number") {
    for (const id of iBefore) {
      const e = byId(before, id)!;
      if ((e.kind === "sleeper" && s.turn % 2) || e.socket || ["gate", "door", "eye", "apex"].includes(e.kind)) {
        if (e.kind === "sleeper") f.add("turn.sleeper"); else if (!e.dead) f.add("turn.fixed");
        continue;
      }
      const dir = turn(input, (has(e, Q.TURN) ? 1 : 0) - (has(e, Q.UNTURN) ? 1 : 0));
      const acted = ev.some((x) => (x.t === "move" || x.t === "bump") && x.id === id);
      if (dir !== input && acted) f.add("turn.bend");
      const to = landing(before, e.x, e.y, dir);
      if (to && hexDist(e.x, e.y, to.x, to.y) > 1 && actMoves.some((m) => m.id === id)) f.add("turn.well");
      const ahead = to ? entsAt(before, to.x, to.y) : [];
      if (ev.some((x) => x.t === "die" && x.id === id && x.cause === "deadly") && ahead.some((o) => has(o, Q.DEADLY) && isSolid(o) && !isPush(o))) f.add("turn.deadlyAhead");
      if (ev.some((x) => x.t === "turn" && ahead.some((o) => o.id === x.id && o.kind === "mirror" && o.pivot))) f.add("turn.pivot");
      if (ev.some((x) => x.t === "bump" && x.id === id)) {
        if (to && bodyTall(e) && (tileAt(before, to.x, to.y) === GRILLE || tileAt(before, to.x, to.y) === LINTEL)) f.add("turn.grille");
        const first = ahead.find((o) => isPush(o));
        if (first && has(first, Q.HOT)) f.add("matter.hotHands");
        if (ahead.some((o) => o.socket && has(o, Q.PUSH))) f.add("grammar.socket");
        if (ahead.some((o) => has(o, Q.PUSH) && !(o.given & Q.PUSH) && o.given & Q.STOP && !o.socket)) f.add("grammar.standStill");
        if (to && before.shadeQ & Q.STOP && before.shade[idx(before, to.x, to.y)] && !ahead.some((o) => isSolid(o))) f.add("turn.shadowWall");
      }
      // a low thing walking onto a grille
      if (to && !bodyTall(e) && tileAt(before, to.x, to.y) === GRILLE && actMoves.some((m) => m.id === id)) f.add("turn.grille");
    }
  }
  if (before.shadeQ & Q.I && ev.some((x) => x.t === "move" && !x.pushed && !iBefore.has(x.id) && before.shade.includes(x.id))) f.add("turn.shadowI");
  // the cog: turn events straight after a TURN/UNTURN tablet's move
  for (let i = 1; i < ev.length; i++) {
    const x = ev[i]; if (x.t !== "turn") continue;
    let j = i - 1; while (j >= 0 && ev[j].t === "turn") j--;
    const m = ev[j];
    if (m && m.t === "move") { const tb = byId(before, m.id); if (tb?.kind === "tablet" && (tb.word === "TURN" || tb.word === "UNTURN")) f.add("turn.cog"); }
  }

  // ---------------- 2. Light and law (any change in what is said)
  const fb = formedSet(before), fa = formedSet(after);
  const changed = fb.size !== fa.size || [...fa].some((k) => !fb.has(k));
  if (changed && actMoves.length) f.add("turn.light1");

  // ---------------- 3. World
  for (const x of ev) {
    if (x.t === "turn") {
      const a = byId(after, x.id), b = byId(before, x.id);
      if (!a || !b) continue;
      if (has(a, Q.WALK) && Math.abs(a.dir - b.dir) === 3) f.add("turn.walkTurn");
      else if (a.props & (Q.TURN | Q.UNTURN) && !has(a, Q.WALK)) f.add("turn.wheel");
      else if (a.kind === "mirror" && after.sentences.some((m) => (m.color === "red" || m.color === "white") && m.obj.some((o) => o.sign === "TURN" || o.sign === "UNTURN") && after.segs.some((g) => g.src === m.src && g.half === "tip" && g.n > 0 && g.x === a.x && g.y === a.y))) f.add("turn.wheelBeam");
    }
    if (x.t === "move") {
      const b = byId(before, x.id); if (!b) continue;
      if (b.kind === "barque") f.add("turn.barque");
      else if (!x.pushed && !iBefore.has(x.id)) f.add("turn.walk");
      if (x.warp) f.add("turn.portal");
    }
  }
  const moves = ev.filter((x): x is Extract<Event, { t: "move" }> => x.t === "move" && !x.warp);
  for (const e of before.ents) {
    const mine = moves.filter((m) => m.id === e.id);
    if (mine.length >= 2 && e.kind === "ice") f.add("turn.slideIce");
    if (mine.length >= 2 && e.kind !== "ice" && mine.slice(1).some((m) => entsAt(after, m.fx, m.fy).some((o) => o.kind === "floe"))) f.add("turn.slideFloe");
    const last = mine[mine.length - 1];
    if (mine.length >= 2 && last && entsAt(after, last.tx, last.ty).some((o) => o.kind === "sand")) f.add("matter.sandStops");
  }
  // world-step events: walkers, barque, portals, slides (a pushed move that is not part of a shove), turning
  const world = ev.some((x, i) => (x.t === "move" && (x.warp || (!x.pushed && !iBefore.has(x.id)) || (x.pushed && !pushIdx.has(i)))) || x.t === "turn");
  if (changed && world) f.add("turn.light2");

  // ---------------- 5, 6. Heat and effects
  // was there a HOT thing (other than what this turn's heat made) within one hex? Things changed this turn don't count.
  const madeNow = new Set(ev.filter((x) => x.t === "change").map((x) => (x as { id: number }).id));
  const hotNow = (x: number, y: number) => [before, after].some((st) => st.ents.some((h) => !h.dead && !madeNow.has(h.id) && has(h, Q.HOT) && hexDist(h.x, h.y, x, y) <= 1));
  const fireAt = (x: number, y: number) => after.segs.some((g) => g.half === "fire" && g.n > 0 && g.x === x && g.y === y);
  const blueTo = (k: string) => [...before.sentences, ...after.sentences].some((m) => m.formed && m.color === "blue" && NOUN_KIND[m.obj[0]?.noun ?? ""] === k);
  let matter = false;
  for (const x of ev) {
    if (x.t === "smash") f.add("turn.grilleBurst");
    if (x.t === "die") {
      const v = byId(before, x.id);
      if (x.cause === "burn") f.add("turn.fireLight");
      if (x.cause === "devour") {
        f.add("turn.devour");
        if (v && has(v, Q.DEVOURS)) f.add("turn.devourSpent");
      }
      if (x.cause === "deadly") {
        const here = entsAt(after, x.x, x.y).filter((o) => o.id !== x.id && has(o, Q.DEADLY));
        if (here.length) f.add("turn.deadly");
        else if (after.shadeQ & Q.DEADLY && after.shade[idx(after, x.x, x.y)]) f.add("turn.shadowDeadly");
      }
      if (x.cause === "peel") f.add("turn.peel");
      if (x.cause === "quench") {
        f.add("matter.quench"); matter = true;
        const w = before.ents.find((o) => o.kind === "water" && o.x === x.x && o.y === x.y);
        if (w && has(w, Q.DEVOURS)) f.add("matter.boilFirst");
      }
      if (x.cause === "freeze") { f.add("matter.iceFloe"); matter = true; }
    }
    if (x.t === "change") {
      if (blueTo(x.to) && !(x.from === "brazier" && x.to === "brazier")) {
        f.add("turn.becomes"); f.add("grammar.becomes");
        if (x.to === "torch") f.add("turn.becomesTorch");
        continue;
      }
      matter = true;
      const k = `${x.from}>${x.to}`;
      if (k === "water>steam") {
        f.add("matter.boil");
        const w = before.ents.find((o) => o.id === x.id);
        if (w && has(w, Q.DEVOURS)) f.add("matter.boilFirst");
      }
      if (k === "ice>water" || k === "floe>water" || k === "wood>coal" || k === "brazier>brazier") {
        f.add(k === "wood>coal" ? "matter.char" : k === "brazier>brazier" ? "matter.kindle" : "matter.melt");
        if (!hotNow(x.x, x.y)) {
          if (fireAt(x.x, x.y)) f.add("matter.fireWarms");
          else if (after.shadeQ & Q.HOT) f.add("matter.shadowHot");
        }
        if (k !== "brazier>brazier" && before.ents.some((c) => !c.dead && has(c, Q.COLD) && hexDist(c.x, c.y, x.x, x.y) <= 1)) f.add("matter.warmBeatsCold");
      }
      if (k === "water>floe" && !ev.some((y) => y.t === "die" && y.cause === "freeze" && y.x === x.x && y.y === x.y)) f.add("matter.freeze");
    }
  }
  if (["matter.boil", "matter.quench", "matter.melt", "matter.char", "matter.kindle", "matter.freeze"].some((k) => f.has(k))) f.add("turn.heat");
  for (const e of live(after)) {
    // fire-light held off by steam
    if (has(e, Q.I) && isTall(e) && fireAt(e.x, e.y) && entsAt(after, e.x, e.y).some((o) => o.kind === "steam")) f.add("turn.steamShield");
    // FLOAT on devouring water, alive
    const here = entsAt(after, e.x, e.y);
    if (has(e, Q.FLOAT) && here.some((o) => o !== e && has(o, Q.DEVOURS))) f.add("turn.float");
    if (here.some((o) => o !== e && has(o, Q.DEVOURS)) && after.shadeQ & Q.STOP && after.shade[idx(after, e.x, e.y)] && !isFlat(e)) f.add("turn.shadowLid");
  }
  // steam hides what stands in it: a beam ends on a cloud
  if (after.segs.some((g) => g.din >= 0 && g.dout < 0 && after.ents.some((o) => !o.dead && o.kind === "steam" && o.x === g.x && o.y === g.y))) f.add("matter.steamHides");
  // wading
  for (const m of actMoves) { const w = entsAt(after, m.tx, m.ty).find((o) => o.kind === "water"); if (w && !has(w, Q.DEVOURS)) f.add("matter.wade"); }
  if (changed && ev.some((x) => x.t === "change" || x.t === "die" || x.t === "smash")) f.add("turn.light3");

  // echo countdown
  for (const b of before.ents) { const a = byId(after, b.id); if (b.echo && a && !a.dead && (!a.echo || a.echo.some((v, i) => v > 0 && v < (b.echo![i] ?? 0)))) f.add("turn.echoTick"); }

  // ---------------- 7. Judgment
  const win = ev.find((x) => x.t === "win");
  if (win && win.t === "win") {
    f.add("turn.judgment");
    const here = entsAt(after, win.x, win.y);
    const me = here.find((e) => has(e, Q.I)), up = here.find((e) => e !== me && has(e, Q.UP));
    if ((me && me.kind !== "vyse") || (up && up.kind !== "stair") || (up && ev.some((x) => x.t === "move" && x.id === up.id))) f.add("turn.judgmentAny");
  }

  // ---------------- Light (read in this order by castLight)
  if (after.segs.some((g) => (g.half === "tip" || g.half === "base") && g.dout < 0 && g.n > 0 && after.dark[idx(after, g.x, g.y)])) f.add("light.night");
  for (const e of live(after)) {
    if (e.kind !== "crystal" || !e.awake) continue;
    const lit = after.segs.some((g) => g.half === "plain" && g.dout < 0 && g.x === e.x && g.y === e.y);
    if (e.color === "clear") f.add("light.clear");
    else if (e.asleep) f.add(lit ? "light.wake" : "light.glow");
  }
  if (after.segs.some((g) => g.half === "plain" && after.ents.some((m) => m.id === g.src && (m.kind === "splitter" || m.kind === "combiner")))) f.add("light.mix");
  if (after.segs.some((g) => g.half === "fire")) f.add("light.fire");
  for (const m of after.sentences) {
    if (m.formed) {
      f.add("light.speak");
      if (m.subj.some((r) => r.id !== undefined)) f.add("light.touch");
      if (m.subj.some((r) => r.id !== undefined && has(byId(after, r.id!)!, Q.I))) f.add("light.touchMe");
      if (m.subj.some((r) => r.noun === "APEX")) f.add("light.apex");
    }
    if (m.cutBy !== undefined) f.add("light.cut");
  }
  if (after.segs.some((g) => (g.half === "tip" || g.half === "base") && g.din >= 0 && g.dout < 0 && after.ents.some((m) => m.kind === "mirror" && !m.dead && m.x === g.x && m.y === g.y))) f.add("light.mirror");
  if (after.segs.some((g) => g.din >= 0 && g.dout < 0 && after.segs.some((h) => h !== g && h.src === g.src && h.x === g.x && h.y === g.y && h.din < 0 && h.dout >= 0 && after.ents.some((p) => p.kind === "prism" && p.x === g.x && p.y === g.y)))) f.add("light.prism");
  if (after.segs.some((g) => g.din < 0 && g.dout >= 0 && g.n > 0 && after.ents.some((p) => (p.kind === "portal" || p.kind === "well") && !p.dead && p.x === g.x && p.y === g.y))) f.add("light.through");
  if (after.shadeQ) f.add("light.shade");

  // ---------------- Grammar rungs, exact precedence moments
  for (const c of cl) {
    if (c.verb === "red" && !c.carved) f.add("grammar.is");
    if (c.carved) f.add("grammar.carved");
    if (c.pulse) f.add(c.verb === "red" ? "grammar.pulseIs" : "grammar.pulseIsNot");
  }
  if (after.carved.some((r) => r.at && buried(after, r))) f.add("grammar.buried");
  if (after.carved.some((r) => r.law)) f.add("grammar.law");
  for (const e of live(after)) {
    const nat = natureOf(e);
    for (const q of bits(e.neg)) {
      // IS NOT has taken q: what would have given it?
      if (cl.some((c) => c.verb === "green" && refHits(e, c.a) && c.q === q)) {
        if (nat & q || (q === Q.TALL && ["vyse", "rock", "statue", "wood", "steam", "brazier", "torch", "barque", "ice", "crystal", "tablet", "sleeper", "stone", "eye", "walker"].includes(e.kind))) f.add("grammar.isnot.nature");
        if (cl.some((c) => c.verb === "red" && !c.carved && refHits(e, c.a) && c.q === q)) f.add("grammar.isnot.is");
        if (cl.some((c) => c.verb === "red" && c.carved && refHits(e, c.a) && c.q === q)) f.add("grammar.isnot.carved");
        if (e.echo && e.echo[Math.log2(q)] > 0) f.add("grammar.isnot.echo");
      }
      // GIVES (or TAKES) handed back what was taken: has it and is marked taken, with no MUST on it
      if (e.props & q && !cl.some((c) => c.verb === "white" && refHits(e, c.a) && c.q === q)) f.add("grammar.givesBack");
    }
    // ECHO: a quality held only by the echo
    if (e.echo) for (let b = 0; b < e.echo.length; b++) if (e.echo[b] > 0 && e.echo[b] < 3 && has(e, 1 << b)) f.add("grammar.echo");
    // COLD put out heat it would otherwise have
    if (has(e, Q.COLD) && !has(e, Q.HOT) && (nat & Q.HOT || e.given & Q.HOT)) f.add("grammar.cold");
    // MUST beat something that would have taken it
    for (const c of cl) if (c.verb === "white" && refHits(e, c.a)) {
      f.add("grammar.must");
      if (cl.some((d) => d.verb === "green" && refHits(e, d.a) && d.q === c.q)) f.add("grammar.mustBeatsNot");
      if (c.q === Q.HOT && has(e, Q.COLD)) f.add("grammar.mustBeatsCold");
    }
    // a socket holding against PUSH, a word told to stand still
    if (e.socket && has(e, Q.PUSH)) f.add("grammar.socket");
    // doors and gates, decided after everything
    if (e.kind === "door" && has(e, Q.SHUT)) f.add(e.closed ? "grammar.shut" : "grammar.held");
    if (e.kind === "gate") { const b = byId(before, e.id); if (b && b.closed !== e.closed) f.add("grammar.plates"); }
  }
  for (const m of after.sentences) if (m.formed) {
    if (m.color === "magenta") f.add("grammar.gives");
    if (m.color === "cyan") f.add("grammar.takes");
  }
  if (after.shadeQ) f.add("grammar.shadow");
  if (after.paradox) f.add("grammar.paradox");
  // dormant rules with no trigger in the reference: TURN and UNTURN on one thing cancel; tinted glass colours lamp
  // light; a glowing shadow wakes the sleeping crystals in it
  if (ev.length && live(after).some((e) => has(e, Q.TURN) && has(e, Q.UNTURN) && !has(e, Q.WALK))) f.add("turn.cancel");
  if (after.segs.some((g) => g.half === "plain" && after.ents.some((o) => o.kind === "filter" && !o.dead && o.x === g.x && o.y === g.y))) f.add("light.filter");
  if (after.shadeQ & Q.GLOW && live(after).some((e) => e.kind === "crystal" && e.asleep && e.awake && after.shade[idx(after, e.x, e.y)])) f.add("light.shadowGlow");
  return f;
}

// ---------------------------------------------------------------- harness
