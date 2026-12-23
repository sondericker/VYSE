// VYSE's pen on his own copies of the temple paintings. He copied each mural faithfully; then, once he had worked the
// rule out, he went over the copy with his pen as a reader marks up a plate: a ring round the thing that decides it,
// an arrow for the path or the push, a brace, an underline, a
// dotted line from cause to effect, a cross where something is stopped, a tick where something wins, and a few words
// in his hand ("first", "gone!", "still STOP"). The longer notes stay in the quiet band at the panel's top
// (src/ui/journal-notes.ts); these marks sit on the painting itself and only point.
//
// MARKS[panelId] is (c, box, t): box the panel's pixel box, exactly as its painter got it ({x, y, w, h, s}, s pixels
// per book unit at the zoom in use); t the pen's progress over the panel's notes, 0 to 1 (1 done). The notes layer
// calls drawMarks after the painting and before the notes' words, only while the notes are on and the panel is filled.
// Each mark belongs to one of the panel's notes (n, from 0) and is drawn while that note is being written, stroke by
// stroke in order. Positions are the painters' named anchors (k.anchor, ANCHORS[id]) with a fallback as fractions of
// the panel, plus an offset in book units. Everything is drawn afresh from box.s, so it stays crisp at any zoom.
//
// Every mark is true to src/core/sim.ts: where things are numbered, the numbers are the engine's real order.
import { ANCHORS, type Box } from "./journal-kit";
import { hashText, rng } from "./theme";
import { t as tr, tk } from "../i18n";
import { NOTE, drawBlock, legible, setText } from "../ui/journal-notes";

export type Mark = (c: CanvasRenderingContext2D, box: Box, t: number) => void;
/** His pen's ink: the notes' own iron-gall brown. */
export const MARK_INK = "#3d2410";
/** The thin wash of paper laid under the ink where it crosses paint, so a line reads on dark colour. */
const HALO = "rgba(243,231,200,0.4)";
const HALO_TEXT_DISC = "rgba(246,236,210,0.93)";

// ------------------------------------------------------------------------------------------------- where
/** A place on the panel: [x, y] as fractions of it, or a painter's anchor with a fallback, plus an offset in book units. */
export type Where = [number, number] | { a: string; fb: [number, number]; o?: [number, number] };
/** A place measured on the painting (fx, fy, fractions of the panel), tied to a painter's anchor: if the painter moves
 *  the anchor, the mark moves with it. (dx, dy): where the mark stands from the anchor, in book units, for an anchor
 *  the painter has added since the measuring (MEASURED has no record of it). */
export const at = (a: string, fx: number, fy: number, dx = 0, dy = 0): Where => ({ a, fb: [fx, fy], o: [dx, dy] });

// ------------------------------------------------------------------------------------------------- the marks
type Base = { n: number };
export type Op = Base & (
  /** A hand-drawn oval round a thing: radii in book units, tilt in degrees. */
  | { k: "ring"; p: Where; rx: number; ry?: number; tilt?: number }
  /** An arrow, bowed by bend (a fraction of its length, + to its left); gaps keep it off both ends (book units). */
  | { k: "arrow"; from: Where; to: Where; bend?: number; gap?: [number, number]; dash?: boolean; head?: boolean }
  /** A dotted line tying a cause to its effect, bowed like an arrow, with a small head. */
  | { k: "dots"; from: Where; to: Where; bend?: number; gap?: [number, number]; head?: boolean }
  /** A small numbered circle: the order things happen in. */
  | { k: "num"; p: Where; v: number; r?: number }
  /** A few words in his hand. align: where p is on the block (l, c, r: its left, middle or right; top edge). */
  | { k: "word"; p: Where; text: string; align?: "l" | "c" | "r"; w?: number; size?: number }
  /** A line under something, w book units long, centred on p. */
  | { k: "under"; p: Where; w: number; double?: boolean }
  /** A cross: here it is stopped. */
  | { k: "cross"; p: Where; r?: number }
  /** A tick: here it wins. */
  | { k: "tick"; p: Where; r?: number }
  /** A brace from one point to another, its nib towards side (+1 to the left of from→to, -1 right), depth in book units. */
  | { k: "brace"; from: Where; to: Where; side?: 1 | -1; depth?: number }
);

type Pt = [number, number];
interface Ctx { c: CanvasRenderingContext2D; b: Box; id: string; R: () => number }
const pos = (x: Ctx, w: Where): Pt => {
  let f: [number, number], o: [number, number] = [0, 0];
  if (Array.isArray(w)) f = w;
  else {
    // measured on the painting as it was (MEASURED), and carried along by however far its anchor has since moved
    // or, for an anchor added after the measuring, the anchor itself and the offset (book units) from it
    const now = ANCHORS[x.id]?.[w.a], then = MEASURED[x.id]?.[w.a];
    if (now && then) f = [w.fb[0] + now[0] - then[0], w.fb[1] + now[1] - then[1]];
    else if (now) { f = now; o = w.o ?? [0, 0]; }
    else f = w.fb;
  }
  return [x.b.x + f[0] * x.b.w + o[0] * x.b.s, x.b.y + f[1] * x.b.h + o[1] * x.b.s];
};

/** A pen line through points (pixels), wobbled a little by the hand, drawn up to fraction k of its length. */
function pen(x: Ctx, pts: Pt[], k: number, o: { dash?: boolean; w?: number; wobble?: number } = {}) {
  if (k <= 0 || pts.length < 2) return;
  const { c, b } = x, s = b.s;
  // resample evenly, then nudge each point sideways by a slow seeded wave (the hand), never ruler-straight
  const seg: number[] = [0];
  for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = seg[seg.length - 1];
  if (L < 0.5) return;
  const step = Math.max(1.5, s * 1.6), n = Math.max(2, Math.ceil(L / step));
  const ph1 = x.R() * 6.28, ph2 = x.R() * 6.28, f1 = (0.6 + x.R() * 0.5) / (24 * s), f2 = (1.4 + x.R()) / (24 * s);
  const amp = (o.wobble ?? 0.32) * s;
  const out: Pt[] = [];
  let j = 1;
  for (let i = 0; i <= n; i++) {
    const d = (L * i) / n;
    while (j < seg.length - 1 && seg[j] < d) j++;
    const a = pts[j - 1], bb = pts[j], u = (d - seg[j - 1]) / Math.max(1e-6, seg[j] - seg[j - 1]);
    const px = a[0] + (bb[0] - a[0]) * u, py = a[1] + (bb[1] - a[1]) * u;
    const tl = Math.hypot(bb[0] - a[0], bb[1] - a[1]) || 1, nx = -(bb[1] - a[1]) / tl, ny = (bb[0] - a[0]) / tl;
    const w = amp * (0.65 * Math.sin(d * f1 * 6.28 + ph1) + 0.35 * Math.sin(d * f2 * 6.28 + ph2));
    out.push([px + nx * w, py + ny * w]);
  }
  const upto = Math.max(1, Math.round(n * Math.min(1, k)));
  const lw = Math.max(1.4, (o.w ?? 1.7) * s);
  const trace = () => { c.beginPath(); c.moveTo(out[0][0], out[0][1]); for (let i = 1; i <= upto; i++) c.lineTo(out[i][0], out[i][1]); };
  c.lineCap = c.lineJoin = "round";
  c.setLineDash(o.dash ? [3.2 * s, 2.6 * s] : []);
  trace(); c.strokeStyle = HALO; c.lineWidth = lw + Math.max(1.2, s * 1.2); c.stroke();
  trace(); c.strokeStyle = MARK_INK; c.lineWidth = lw; c.stroke();
  c.setLineDash([]);
}
/** A bowed path from a to b: a quadratic curve, sampled; gaps trimmed off its ends (pixels). */
function bow(a: Pt, b: Pt, bend: number, g0: number, g1: number): Pt[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  const cx = (a[0] + b[0]) / 2 + (dy / L) * bend * L, cy = (a[1] + b[1]) / 2 - (dx / L) * bend * L;
  const q = (u: number): Pt => [(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * cx + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * cy + u * u * b[1]];
  const N = 40, raw = Array.from({ length: N + 1 }, (_, i) => q(i / N));
  // trim by arc length
  const len: number[] = [0];
  for (let i = 1; i <= N; i++) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const T = len[N];
  return raw.filter((_, i) => len[i] >= g0 && len[i] <= T - g1);
}
function head(x: Ctx, pts: Pt[], k: number) {
  if (pts.length < 2 || k <= 0) return;
  const e = pts[pts.length - 1], p = pts[Math.max(0, pts.length - 4)], a = Math.atan2(e[1] - p[1], e[0] - p[0]), L = 5.5 * x.b.s;
  for (const sgn of [-1, 1]) {
    const ang = a + Math.PI + sgn * 0.42;
    pen(x, [e, [e[0] + Math.cos(ang) * L, e[1] + Math.sin(ang) * L]], k, { wobble: 0.08 });
  }
}

/** Draw one mark, fraction k of the way done. */
function draw(x: Ctx, op: Op, k: number) {
  const s = x.b.s, c = x.c;
  switch (op.k) {
    case "ring": {
      const [cx, cy] = pos(x, op.p), rx = op.rx * s, ry = (op.ry ?? op.rx) * s, tilt = ((op.tilt ?? -6) * Math.PI) / 180;
      // a quick oval, begun at the upper left and carried a little past where it began, as a hand does
      const a0 = -2.3 + x.R() * 0.3, sweep = Math.PI * 2 + 0.45, pts: Pt[] = [];
      for (let i = 0; i <= 48; i++) {
        const u = i / 48, a = a0 + sweep * u, grow = 0.96 + 0.09 * u;
        const ex = Math.cos(a) * rx * grow, ey = Math.sin(a) * ry * grow;
        pts.push([cx + ex * Math.cos(tilt) - ey * Math.sin(tilt), cy + ex * Math.sin(tilt) + ey * Math.cos(tilt)]);
      }
      pen(x, pts, k);
      break;
    }
    case "arrow": case "dots": {
      const a = pos(x, op.from), b = pos(x, op.to), g = op.gap ?? [3, 3];
      const pts = bow(a, b, op.bend ?? 0.12, g[0] * s, g[1] * s);
      if (op.k === "dots") {
        // a row of dots, put down one after another
        const all: Pt[] = [];
        const step = 3 * s;
        let acc = 0;
        for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc >= step) { all.push(pts[i]); acc = 0; } }
        const m = Math.floor(all.length * Math.min(1, k / 0.85));
        for (let i = 0; i < m; i++) {
          c.fillStyle = HALO; c.beginPath(); c.arc(all[i][0], all[i][1], Math.max(1.4, s * 1.25), 0, 6.283); c.fill();
          c.fillStyle = MARK_INK; c.beginPath(); c.arc(all[i][0], all[i][1], Math.max(0.8, s * 0.62), 0, 6.283); c.fill();
        }
        if (op.head !== false && k > 0.85) head(x, pts, (k - 0.85) / 0.15);
      } else {
        pen(x, pts, Math.min(1, k / 0.8), { dash: op.dash });
        if (op.head !== false && k > 0.8) head(x, pts, (k - 0.8) / 0.2);
      }
      break;
    }
    case "num": {
      const [cx, cy] = pos(x, op.p), R0 = op.r ?? 7.2, r = R0 * s, size = R0 >= 7 ? NOTE : R0 * 1.75;
      if (k > 0.05) { c.fillStyle = HALO_TEXT_DISC; c.beginPath(); c.arc(cx, cy, r, 0, 6.283); c.fill(); }
      const pts: Pt[] = [];
      for (let i = 0; i <= 36; i++) { const a = -1.9 + (6.283 + 0.35) * (i / 36); pts.push([cx + Math.cos(a) * r * (0.97 + 0.05 * i / 36), cy + Math.sin(a) * r]); }
      pen(x, pts, Math.min(1, k / 0.6), { w: 1.3 });
      if (k > 0.6) {
        const blk = setText(String(op.v), 40, size, 700);
        c.save(); c.globalAlpha = Math.min(1, (k - 0.6) / 0.25);
        drawBlock(c, blk, cx - (blk.w * s) / 2, cy - size * 0.6 * s, s, { halo: false, ink: MARK_INK });
        c.restore();
      }
      break;
    }
    case "word": {
      const size = op.size ?? NOTE;
      if (!legible(size, s)) break;
      const blk = setText(tr(op.text), op.w ?? 140, size, 600), [px, p0] = pos(x, op.p);
      let py = p0;
      // kept inside the panel, whatever the language's length
      const pad = 2.5 * s, want = op.align === "c" ? px - (blk.w * s) / 2 : op.align === "r" ? px - blk.w * s : px;
      const left = Math.max(x.b.x + pad, Math.min(want, x.b.x + x.b.w - blk.w * s - pad));
      py = Math.max(x.b.y + pad, Math.min(py, x.b.y + x.b.h - blk.h * s - pad));
      const chars = blk.lines.reduce((m, l) => m + l.reduce((q, a) => q + a.s.length + (a.colour?.length ?? 0) + 1, 0), 0);
      drawBlock(c, blk, left, py, s, { reveal: k >= 1 ? Infinity : Math.floor(chars * k) });
      break;
    }
    case "under": {
      const [cx, cy] = pos(x, op.p), h = (op.w / 2) * s;
      pen(x, [[cx - h, cy], [cx + h, cy + 0.6 * s]], op.double ? Math.min(1, k * 2) : k);
      if (op.double && k > 0.5) pen(x, [[cx - h * 0.9, cy + 2.4 * s], [cx + h * 0.95, cy + 2.8 * s]], (k - 0.5) * 2);
      break;
    }
    case "cross": {
      const [cx, cy] = pos(x, op.p), r = (op.r ?? 4.6) * s;
      pen(x, [[cx - r, cy - r], [cx + r, cy + r]], Math.min(1, k * 2), { w: 2, wobble: 0.15 });
      if (k > 0.5) pen(x, [[cx + r, cy - r * 1.05], [cx - r * 0.95, cy + r]], (k - 0.5) * 2, { w: 2, wobble: 0.15 });
      break;
    }
    case "tick": {
      const [cx, cy] = pos(x, op.p), r = (op.r ?? 5) * s;
      pen(x, [[cx - r, cy - r * 0.1], [cx - r * 0.35, cy + r * 0.6], [cx + r * 1.1, cy - r * 1.0]], k, { w: 2, wobble: 0.12 });
      break;
    }
    case "brace": {
      const a = pos(x, op.from), b = pos(x, op.to), side = op.side ?? 1, d = (op.depth ?? 4.5) * s;
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = (dy / L) * side, ny = (-dx / L) * side;
      const pts: Pt[] = [];
      for (let i = 0; i <= 60; i++) {
        const u = i / 60, m = Math.min(u, 1 - u) * 2; // 0 at the ends, 1 at the middle
        const off = d * (1 - Math.exp(-m * 9)) * 0.55 + d * 0.45 * Math.exp(-(((u - 0.5) / 0.035) ** 2));
        pts.push([a[0] + dx * u + nx * off, a[1] + dy * u + ny * off]);
      }
      pen(x, pts, k);
      break;
    }
  }
}

/** Draw a panel's marks, the pen having got t of the way through its notes: note n of N writes in the span
 *  [(n+1)/(N+1), (n+2)/(N+1)] (the first share is the title slip), its marks one after another. */
function play(id: string, ops: Op[]): Mark {
  return (c, b, t) => {
    if (t <= 0 || !ops.length) return;
    const N = Math.max(...ops.map((o) => o.n)) + 1;
    c.save();
    c.beginPath(); c.rect(b.x, b.y, b.w, b.h); c.clip();
    for (let n = 0; n < N; n++) {
      const mine = ops.filter((o) => o.n === n);
      const t0 = (n + 1) / (N + 1), t1 = (n + 2) / (N + 1);
      const p = t >= 1 ? 1 : Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
      if (p <= 0) continue;
      mine.forEach((op, i) => {
        const k = t >= 1 ? 1 : Math.max(0, Math.min(1, p * mine.length - i));
        if (k <= 0) return;
        const x: Ctx = { c, b, id, R: rng(hashText(JSON.stringify(op)) + n * 31) };
        draw(x, op, k);
      });
    }
    c.restore();
  };
}


// ------------------------------------------------------------------------------------------------- shorthand
/** Words on the smallest panels (the stack's courses): set smaller, and shown once zoomed in far enough to read. */
const SMALL = 9;
const ring = (n: number, p: Where, rx: number, ry?: number, tilt?: number): Op => ({ n, k: "ring", p, rx, ry, tilt });
const arrow = (n: number, from: Where, to: Where, bend?: number, gap?: [number, number]): Op => ({ n, k: "arrow", from, to, bend, gap });
const dots = (n: number, from: Where, to: Where, bend?: number): Op => ({ n, k: "dots", from, to, bend });
const word = (n: number, p: Where, text: string, align?: "l" | "c" | "r", size?: number, w?: number): Op => ({ n, k: "word", p, text, align, size, w });
const cross = (n: number, p: Where, r?: number): Op => ({ n, k: "cross", p, r });
const tick = (n: number, p: Where, r?: number): Op => ({ n, k: "tick", p, r });
const brace = (n: number, from: Where, to: Where, side?: 1 | -1, depth?: number): Op => ({ n, k: "brace", from, to, side, depth });

// ------------------------------------------------------------------------------------------------- the panels
// i18n-all: VYSE's pen marks on his copies of the temple murals: a few words he wrote right on the painting, pointing at one thing (dry Victorian hand, 1837). Keep {…} and [colour VERB] tokens exactly. Keep it as short as the English: it sits in a small space on the picture
const OPS: Record<string, Op[]> = {
  // ---- Plate I: stage one, then stage two
  "turn.front": [
    arrow(0, at("backFigure", 0.456, 0.5), at("backFigure", 0.576, 0.5), 0.22),
    word(0, at("frontFigure", 0.779, 0.603), tk("1st"), "l"),
    word(0, at("backFigure", 0.256, 0.4), tk("2nd"), "c"),
  ],
  "turn.deadlyAhead": [
    cross(0, at("contact", 0.442, 0.649)),
  ],
  "turn.shadowI": [
    ring(0, at("shadow", 0.559, 0.944), 14, 4),
    dots(1, at("shadow", 0.509, 0.884), at("statue", 0.361, 0.713), 0.2),
  ],
  "turn.sleeper": [
    word(0, at("sun1", 0.26, 0.5), tk("odd: still"), "r"),
    word(0, at("sun2", 0.78, 0.5), tk("even: moved"), "l", undefined, 45),
  ],
  "turn.light1": [
    word(0, at("foot1", 0.39, 0.7), tk("foot"), "c"),
    word(0, at("point1", 0.5, 0.7), tk("point"), "c"),
    ring(1, at("feet2", 0.605, 0.92), 15, 9),
    ring(2, at("lostRing", 0.74, 0.783), 12, 15),
    word(2, at("lostRing", 0.74, 0.613), tk("gone!"), "c"),
  ],
  // ---- Plate II: stages three to six
  "turn.wheel": [
    word(0, at("turnArc", 0.62, 0.5), tk("one notch"), "c"),
  ],
  "turn.walk": [
    arrow(1, at("ghost", 0.54, 0.485), at("cartouche", 0.688, 0.463), 0.25),
  ],
  "turn.light2": [
    ring(1, at("jackal", 0.742, 0.839), 17, 8),
  ],
  "turn.heat": [
    word(0, at("steam", 0.335, 0.468), tk("first"), "c"),
    word(1, at("together", 0.65, 0.329), tk("then, all at once"), "c"),
  ],
  "turn.fireLight": [
    word(1, at("scarab", 0.791, 0.707), tk("low"), "l"),
    tick(1, at("scarab", 0.861, 0.907), 4),
  ],
  // ---- Plate III: the end of the step
  "turn.float": [
    tick(0, at("floaterFeet", 0.471, 0.831)),
    arrow(1, at("floater", 0.579, 0.672), at("sinkingRock", 0.566, 0.82), 0, [0, 1]),
  ],
  "turn.light3": [
    ring(1, at("meltedIce", 0.47, 0.84), 11, 9),
    arrow(2, at("statue", 0.453, 0.685), at("statue", 0.569, 0.6), 0.04),
    word(2, at("cartouche", 0.489, 0.366), tk("runs on"), "c"),
    tick(2, at("cartouche", 0.749, 0.266)),
  ],
  "turn.judgment": [
    ring(1, at("manI", 0.758, 0.618), 6, 7),
    ring(1, at("stair", 0.698, 0.894), 9, 11),
    tick(1, at("manI", 0.848, 0.658), 4),
  ],
  "turn.judgmentAny": [
    word(0, at("stair", 0.03, 0.62), tk("any {I}"), "l"),
    ring(0, at("scarabI", 0.617, 0.623), 9, 11),
    word(1, at("stair", 0.03, 0.72), tk("any {UP}"), "l"),
    ring(1, at("stair", 0.391, 0.871), 9, 11),
    tick(1, at("scarab", 0.837, 0.8), 4),
  ],
  // ---- Plate IV: how the light is read
  "light.night": [
    ring(0, at("cutBeam", 0.499, 0.858), 6, 5),
    word(0, at("cutBeam", 0.399, 0.703), tk("stops dead"), "c"),
    arrow(1, at("lampBeam", 0.472, 0.531), at("cutBeam", 0.299, 0.563), 0.05),
  ],
  "light.wake": [
    ring(0, at("wokenCrystal", 0.45, 0.823), 10, 7),
  ],
  "light.fire": [
    ring(0, at("eye", 0.213, 0.576), 24, 15),
  ],
  "light.speak": [
    word(0, at("nounTablet", 0.171, 0.753), tk("who"), "c"),
    word(0, at("signTablet", 0.451, 0.753), tk("the sign"), "c"),
    brace(1, at("signTablet", 0.58, 0.5), at("rocks", 0.92, 0.5), 1, 4),
    word(1, at("rocks", 0.75, 0.34), tk("every rock"), "c"),
  ],
  "light.touch": [
    word(0, at("namedRock", 0.316, 0.716), tk("this one"), "c"),
    dots(1, at("namedRock", 0.605, 0.866), at("nextRock", 0.725, 0.846), 0.35),
  ],
  "light.touchMe": [
    word(0, at("point", 0.252, 0.689), tk("point"), "c"),
    tick(0, at("cartouche", 0.816, 0.38), 4),
  ],
  "light.cut": [
    cross(0, at("blocker", 0.353, 0.897), 5),
    word(0, at("blocker", 0.353, 0.757), tk("cut"), "c"),
    ring(0, at("emptyCartouche", 0.702, 0.57), 9, 13),
  ],
  // ---- Plate V: which word wins
  "light.shade": [
    arrow(0, at("shadowTop", 0.492, 0.484), at("shadowTop", 0.782, 0.444), 0.04),
  ],
  "grammar.nature": [
    ring(1, at("emptyOval", 0.16, 0.41), 8, 10),
  ],
  "grammar.echo": [
    ring(1, at("lastBeat", 0.84, 0.409), 5, 7),
  ],
  "grammar.isnot.is": [
    word(0, at("redStroke", 0.075, 0.776), tk("1st"), "r", SMALL),
    word(0, at("greenStroke", 0.075, 0.396), tk("2nd"), "r", SMALL),
    ring(0, at("scar", 0.58, 0.353), 7, 9),
    tick(0, at("scar", 0.65, 0.293), 3.5),
  ],
  "grammar.isnot.nature": [
    ring(0, at("scar", 0.621, 0.419), 7, 9),
  ],
  "grammar.gives": [
    ring(0, at("coalOvals", 0.246, 0.329), 6, 7),
    word(1, at("point", 0.44, 0.588), tk("point"), "c", SMALL),
    word(1, at("foot", 0.53, 0.598), tk("foot"), "c", SMALL),
    dots(2, at("coalOvals", 0.331, 0.268), at("rockCartouche", 0.659, 0.297), 0.1),
  ],
  "grammar.takes": [
    dots(1, at("jackalCartouche", 0.6, 0.319), at("rockCartouche", 0.799, 0.339), 0.12),
    word(1, at("point", 0.6, 0.751), tk("foot"), "c", SMALL),
    word(1, at("point", 0.71, 0.531), tk("point"), "c", SMALL),
  ],
  "grammar.must": [
    ring(0, at("goldCartouche", 0.13, 0.35), 6, 8),
    tick(0, at("goldCartouche", 0.2, 0.31), 3.5),
  ],
  // ---- Plate VI: outside the pyramid
  "grammar.law": [
    ring(0, at("chartCrystal", 0.221, 0.833), 14, 5),
  ],
  "grammar.becomes": [
    ring(0, at("sunset", 0.625, 0.95), 10, 7),
    word(0, at("fadedTablet", 0.66, 0.74), tk("sunset"), "l"),
    ring(1, at("fadedTablet", 0.72, 0.61), 12, 11),
  ],
  "grammar.paradox": [
    word(0, at("beamEnd1", 0.11, 0.66), tk("stopped"), "c"),
    arrow(0, at("beamEnd1", 0.14, 0.72), at("beamEnd1", 0.21, 0.81), -0.15),
    word(1, at("building2Left", 0.42, 0.68), tk("passes"), "c"),
  ],
  // ---- Plate VII: matter
  "grammar.held": [
    ring(0, at("hangingDoor", 0.293, 0.596), 22, 7, 0),
  ],
  "matter.hotHands": [
    word(0, at("recoil", 0.418, 0.757), tk("too {HOT}"), "l"),
    arrow(1, at("rock", 0.635, 0.788), at("rockAndCoal", 0.721, 0.788), 0.1),
  ],
  "matter.steamHides": [
    cross(0, at("beamStop", 0.42, 0.799), 4),
    ring(0, at("figure", 0.64, 0.819), 14, 22, 0),
  ],
  "matter.boilFirst": [
    cross(1, at("jaws", 0.8, 0.92), 5),
  ],
  "matter.char": [
    dots(0, at("coal", 0.45, 0.78), at("crates", 0.55, 0.78), 0.5),
    dots(0, at("crates", 0.6, 0.78), at("crate3", 0.67, 0.78), 0.5),
    word(0, at("crate3", 0.85, 0.72), tk("one a step"), "c"),
  ],
  "matter.freeze": [
    ring(0, at("floe", 0.47, 0.89), 60, 7, 0),
  ],
};

/** Each marked panel's pen work, by panel id. */
export const MARKS: Record<string, Mark> = Object.fromEntries(Object.entries(OPS).map(([id, ops]) => [id, play(id, ops)]));

/** Draw a panel's pen marks over its painting (the notes layer calls this; nothing for a panel without marks). */
export function drawMarks(c: CanvasRenderingContext2D, id: string, box: Box, t = 1): void {
  const m = MARKS[id];
  if (m && t > 0) m(c, box, t);
}

// ------------------------------------------------------------------------------------------------- measured
// Where each anchor the marks use stood when the marks were measured (panel fractions), so a mark follows its anchor
// when a painter refits a panel. GENERATED from the paintings by the sketch artist: keep it in step with OPS.
const MEASURED: Record<string, Record<string, [number, number]>> = {
  "turn.front": { backFigure: [0.4132, 0.4274], frontFigure: [0.6815, 0.7498] },
  "turn.deadlyAhead": { contact: [0.5089, 0.733] },
  "turn.shadowI": { shadow: [0.5627, 0.9442], statue: [0.3641, 0.7403] },
  "turn.sleeper": { sun1: [0.3497, 0.3859], sun2: [0.636, 0.3859] },
  "turn.light1": { foot1: [0.4178, 0.6226], point1: [0.4701, 0.6226], feet2: [0.5927, 0.959], lostRing: [0.7392, 0.785] },
  "turn.wheel": { turnArc: [0.8003, 0.6564] },
  "turn.walk": { ghost: [0.5484, 0.6761], cartouche: [0.7177, 0.3384] },
  "turn.light2": { jackal: [0.7224, 0.8206] },
  "turn.heat": { steam: [0.1844, 0.5834], together: [0.6491, 0.4622] },
  "turn.fireLight": { scarab: [0.7037, 0.8586] },
  "turn.float": { floaterFeet: [0.3856, 0.869], floater: [0.3856, 0.678], sinkingRock: [0.5636, 0.8769] },
  "turn.light3": { meltedIce: [0.4694, 0.9025], statue: [0.6607, 0.7062], cartouche: [0.6607, 0.2277] },
  "turn.judgment": { manI: [0.7639, 0.6176], stair: [0.7086, 0.9033] },
  "turn.judgmentAny": { stair: [0.5469, 0.8693], scarabI: [0.6173, 0.619], scarab: [0.6173, 0.7046] },
  "light.night": { cutBeam: [0.481, 0.8552], lampBeam: [0.703, 0.6185] },
  "light.wake": { wokenCrystal: [0.453, 0.8209] },
  "light.fire": { eye: [0.2145, 0.583] },
  "light.speak": { nounTablet: [0.1701, 0.8929], signTablet: [0.4573, 0.8929], rocks: [0.7329, 0.8978] },
  "light.touch": { namedRock: [0.5165, 0.8901], nextRock: [0.6892, 0.9073] },
  "light.touchMe": { point: [0.4265, 0.765], cartouche: [0.7121, 0.3803] },
  "light.cut": { blocker: [0.3567, 0.9053], emptyCartouche: [0.7115, 0.5444] },
  "light.shade": { shadowTop: [0.6366, 0.4762] },
  "grammar.nature": { emptyOval: [0.1589, 0.4168] },
  "grammar.echo": { lastBeat: [0.8368, 0.4059] },
  "grammar.isnot.is": { redStroke: [0.099, 0.8392], greenStroke: [0.099, 0.4397], scar: [0.5879, 0.3664] },
  "grammar.isnot.nature": { scar: [0.6219, 0.4508] },
  "grammar.gives": { coalOvals: [0.2369, 0.3399], point: [0.429, 0.4998], foot: [0.536, 0.4998], rockCartouche: [0.7105, 0.3079] },
  "grammar.takes": { jackalCartouche: [0.5688, 0.4039], rockCartouche: [0.8333, 0.4358], point: [0.7035, 0.6149] },
  "grammar.must": { goldCartouche: [0.1263, 0.3489] },
  "grammar.law": { chartCrystal: [0.224, 0.8329] },
  "grammar.becomes": { sunset: [0.6247, 0.9534], fadedTablet: [0.72, 0.611] },
  "grammar.paradox": { beamEnd1: [0.2281, 0.8271], building2Left: [0.4686, 0.8138] },
  "grammar.held": { hangingDoor: [0.2972, 0.5916] },
  "matter.hotHands": { recoil: [0.2911, 0.6379], rock: [0.6779, 0.8947], rockAndCoal: [0.7166, 0.8749] },
  "matter.steamHides": { beamStop: [0.416, 0.8025], figure: [0.64, 0.8172] },
  "matter.boilFirst": { jaws: [0.776, 0.9225] },
  "matter.char": { coal: [0.4513, 0.905], crates: [0.573, 0.905], crate3: [0.6826, 0.905] },
  "matter.freeze": { floe: [0.4685, 0.887] },
};
