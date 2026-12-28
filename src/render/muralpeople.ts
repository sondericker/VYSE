// The painted people of the map's walls (mural.ts): one body in the old canon, its heads, its limbs, and what its hands hold.
import { TEAL, mixHex, rgba } from "./theme";
import { D, G, TAU, clamp01, curLW, dot, fill, frame, spare, glow, hashN, sm, tube } from "./muralkit";

// ------------------------------------------------------------------------------------------------ people
export type Legs = "walk" | "stand" | "seat" | "kneel" | "scribe";
export type Arms = "down" | "offer" | "tray" | "haul" | "adore" | "mourn" | "staff" | "throw" | "write" | "row" | "lift" | "hold" | "lip";
export type Head = "wig" | "jackal" | "ibis" | "falcon" | "ram" | "king" | "bald" | "feather" | "star" | "hathor";
export type Item = "loaves" | "jar" | "duck" | "lotus" | "papyrus" | "crystal" | "ankh" | "staff" | "mirror" | "basket" | "brush" | "stick" | "box" | "orb" | "oar" | "rope" | "none" | "sceptre" | "palette" | "fan" | "sistrum" | "fish" | "censer" | "goose";
export interface Who {
  legs?: Legs; arms?: Arms; head?: Head; female?: boolean; skin?: string; kilt?: string;
  /** what the front and the back hand hold */
  item?: Item; item2?: Item;
  /** strangeness, if not the floor's own */
  w?: number; seed?: number;
  /** height, when a boat sets it */
  s?: number;
}

/**
 * One painted person, about one unit tall (more when strange), facing +x. Shoulders seen from the front,
 * head and legs in profile, the eye drawn whole.
 */
export function person(g: G, x: number, gy: number, S: number, dir: number, o: Who) {
  const w = clamp01(o.w ?? g.w), P = g.P, seed = o.seed ?? 0;
  const hs = hashN(seed);
  // how far each kind of wrongness has gone
  const long = sm(0.05, 0.6, w), joints = w < 0.3 ? 0 : 1 + Math.floor(sm(0.3, 0.9, w) * 1.4 + hs * 0.5);
  const eyes = w < 0.32 ? 1 : 1 + Math.round(sm(0.3, 1, w) * 3 + hs * 0.8), hock = w > 0.62, fourArms = w > 0.8;
  const blank = w > 0.88;   // no face at all: a tall almond of a head
  const legs = o.legs ?? "walk", arms = o.arms ?? "down", female = !!o.female;
  const skin = o.skin ?? (female ? P.skinF : P.skin);
  // the strange are taller than the register allows: they are painted smaller to fit it, as gods are not
  const tall = 1 + 0.45 * long + (blank ? 0.26 : 0);
  frame(g, x, gy, S / tall, dir, () => {
    const c = g.c;
    // squat, with big heads, so that faces and hands read on the map: the painters' canon, loosened
    const hipY = legs === "walk" || legs === "stand" ? -0.42 : legs === "scribe" ? -0.1 : -0.28;
    const T = 0.3 * (1 + 0.28 * long), waist = 0.05 * (1 - 0.45 * long);
    const sY = hipY - T, neck = 0.035 + 0.1 * long, nY = sY - neck;
    // shoulders, and where each hand goes
    const sB = [-0.085, sY + 0.025], sF = [0.085, sY + 0.025];
    const [hF, hB] = hands(arms, sY, hipY, legs);
    const limb = 0.042 * (1 - 0.3 * long);
    // ---- the far arm
    arm(g, sB, hB, limb, skin, joints, -1, w);
    if (fourArms) arm(g, [sB[0], sY + 0.13], [hB[0] + 0.06, hB[1] + 0.1], limb * 0.8, skin, 0, -1, 0);
    if (o.item2) item(g, o.item2, hB[0], hB[1], arms, false);
    // ---- legs
    legsOf(g, legs, hipY, skin, female, hock, o.kilt ?? P.white);
    // ---- the body
    if (legs !== "scribe" && !female) {
      // the kilt, its front panel stiff and starched
      const kb = legs === "walk" || legs === "stand" ? hipY + 0.2 : hipY + 0.06;
      const kc = o.kilt ?? (w > 0.6 ? [P.white, P.gold, P.white, P.red][Math.floor(hs * 4)] : P.white);
      if (legs === "seat" || legs === "kneel") fill(g, `M-.07 ${hipY - 0.06}L.06 ${hipY - 0.06}L.2 ${hipY - 0.03}L.2 ${hipY + 0.06}L-.08 ${hipY + 0.05}Z`, kc);
      else fill(g, `M-.072 ${hipY - 0.07}L.062 ${hipY - 0.07}L.15 ${kb}L-.1 ${kb - 0.01}Z`, kc);
      if (legs === "walk" || legs === "stand") fill(g, `M.02 ${hipY - 0.05}L.06 ${hipY - 0.05}L.15 ${kb}L.09 ${kb}Z`, o.kilt ? P.gold : mixHex(P.white, P.ochre, 0.3), 0.6);
      c.fillStyle = P.red; c.fillRect(-0.072, hipY - 0.085, 0.134, 0.022);
    }
    // the torso: shoulders square to us, a waist, the chest in profile
    const ts = `M-.115 ${sY}L.115 ${sY}L.095 ${sY + 0.05}Q.115 ${sY + 0.1} .07 ${sY + 0.13}L${waist} ${hipY - 0.06}L${-waist - 0.01} ${hipY - 0.06}L-.07 ${sY + 0.12}Z`;
    fill(g, ts, skin);
    if (female) {
      // a long linen gown from the shoulders to the ankles, close in the body, pleated in the skirt
      const long2 = legs === "walk" || legs === "stand", db = long2 ? -0.03 : hipY + 0.05, hem = mixHex(P.white, P.ochre, 0.35);
      fill(g, `M-.098 ${sY + 0.005}L.098 ${sY + 0.005}L.093 ${sY + 0.06}Q.124 ${sY + 0.12} .078 ${sY + 0.165}Q.062 ${hipY - 0.06} .07 ${hipY}Q.085 ${hipY + 0.1} ${long2 ? ".1" : ".2"} ${db}L${long2 ? "-.085" : "-.08"} ${db}Q-.095 ${hipY + 0.02} -.07 ${hipY - 0.06}L-.075 ${sY + 0.12}Z`, P.white, 0.9);
      c.strokeStyle = rgba(P.line, 0.3); c.lineWidth = curLW(g) * 0.7; c.beginPath();
      if (long2) for (let i = 0; i < 4; i++) { c.moveTo(-0.045 + i * 0.03, hipY - 0.03); c.lineTo(-0.055 + i * 0.038, db); }
      c.stroke();
      c.strokeStyle = hem; c.lineWidth = 0.014; c.beginPath(); c.moveTo(-0.066, hipY - 0.075); c.lineTo(0.064, hipY - 0.075); c.stroke();
    }
    if (legs === "scribe") fill(g, `M-.07 ${hipY - 0.04}L.07 ${hipY - 0.04}L.24 ${hipY + 0.05}L.24 ${hipY + 0.1}L-.12 ${hipY + 0.1}Z`, P.white);
    // too many ribs, high up
    if (w > 0.55) { c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g) * 0.8; c.beginPath(); for (let i = 0; i < 4; i++) { const yy = sY + 0.06 + i * 0.035; c.moveTo(-0.06, yy); c.quadraticCurveTo(0, yy + 0.018, 0.06, yy); } c.stroke(); }
    // the broad collar
    fill(g, `M-.11 ${sY + 0.004}Q0 ${sY + 0.1} .11 ${sY + 0.004}Q0 ${sY + 0.035} -.11 ${sY + 0.004}Z`, P.blue, 0.7);
    c.strokeStyle = P.green; c.lineWidth = curLW(g) * 1.1; c.beginPath(); c.moveTo(-0.1, sY + 0.012); c.quadraticCurveTo(0, sY + 0.075, 0.1, sY + 0.012); c.stroke();
    c.strokeStyle = P.red; c.beginPath(); c.moveTo(-0.105, sY + 0.008); c.quadraticCurveTo(0, sY + 0.09, 0.105, sY + 0.008); c.stroke();
    // ---- neck and head
    fill(g, `M-.025 ${sY + 0.01}L-.022 ${nY}L.035 ${nY}L.038 ${sY + 0.01}Z`, skin, 0.7);
    if (w > 0.5) { c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g) * 0.7; c.beginPath(); for (let yy = nY + 0.012; yy < sY; yy += 0.018) { c.moveTo(-0.02, yy); c.lineTo(0.035, yy); } c.stroke(); }
    c.save(); c.translate(0.005, nY); c.scale(HEAD, HEAD); c.translate(-0.005, -nY);
    spare(g, 0.03, nY - 0.07, 0.07);
    head(g, o.head ?? "wig", nY, skin, long, eyes, blank, female, w);
    c.restore();
    // ---- the near arm, and what it holds
    arm(g, sF, hF, limb, skin, joints, 1, w);
    if (fourArms) arm(g, [sF[0] - 0.01, sY + 0.13], [Math.max(0.12, hF[0] - 0.04), Math.max(hF[1] + 0.14, sY + 0.24)], limb * 0.8, skin, 0, 1, 0);
    if (o.item) item(g, o.item, hF[0], hF[1], arms, true);
  });
}
/** How much bigger than the canon the heads (and what the hands hold) are painted. */
export const HEAD = 1.55, HOLD = 1.35;

export function hands(a: Arms, sY: number, hipY: number, legs: Legs): [number[], number[]] {
  const low = legs === "walk" || legs === "stand" ? hipY + 0.02 : hipY - 0.02;
  switch (a) {
    case "offer": return [[0.27, sY + 0.06], [-0.06, low]];
    case "tray": return [[0.15, sY - 0.08], [-0.07, low]];
    case "haul": return [[0.29, sY + 0.11], [0.22, sY + 0.13]];
    case "adore": return [[0.22, sY - 0.11], [0.26, sY - 0.04]];
    case "mourn": return [[0.08, sY - 0.2], [-0.03, sY - 0.17]];
    case "staff": return [[0.2, sY + 0.1], [-0.07, low]];
    case "throw": return [[0.26, sY + 0.03], [-0.15, sY - 0.17]];
    case "write": return [[0.22, sY + 0.2], [0.12, sY + 0.22]];
    case "row": return [[0.25, sY + 0.14], [0.19, sY + 0.16]];
    case "lift": return [[0.08, sY - 0.17], [-0.02, sY - 0.17]];
    case "hold": return [[0.24, sY + 0.08], [0.2, sY + 0.12]];
    case "lip": return [[0.115, sY - 0.075], [0.25, sY + 0.13]];
    default: return [[0.09, low], [-0.07, low]];
  }
}

/** An arm from shoulder to hand; strange arms bend more than once. */
export function arm(g: G, s: number[], h: number[], wid: number, skin: string, joints: number, side: number, w: number) {
  const pts: number[][] = [s];
  const n = 1 + joints, dx = h[0] - s[0], dy = h[1] - s[1], L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L;
  const amp = joints ? 0.028 : 0.025;
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    // a normal elbow bends down and back; extra joints zig-zag
    const sgn = joints ? (i % 2 ? 1 : -1) : 1;
    const bend = (py > 0 ? 1 : -1) * amp * sgn;
    pts.push([s[0] + dx * t + px * bend, s[1] + dy * t + py * bend]);
  }
  pts.push(h);
  tube(g, pts, wid, skin);
  if (joints) for (let i = 1; i <= n; i++) dot(g.c, pts[i][0], pts[i][1], wid * 0.3, g.P.line);
  // the hand; long fingers when strange
  dot(g.c, h[0], h[1], wid * 0.62, skin);
  if (w > 0.45 && side > 0) {
    g.c.strokeStyle = g.P.line; g.c.lineWidth = curLW(g) * 1.2; g.c.beginPath();
    const fl = 0.03 + 0.06 * w;
    for (const a of [-0.5, 0, 0.5]) { const ang = Math.atan2(dy, dx) + a; g.c.moveTo(h[0], h[1]); g.c.quadraticCurveTo(h[0] + Math.cos(ang) * fl * 0.6, h[1] + Math.sin(ang) * fl * 0.6 - 0.01 * side, h[0] + Math.cos(ang + 0.3) * fl, h[1] + Math.sin(ang + 0.3) * fl); }
    g.c.stroke();
  }
}

export function legsOf(g: G, legs: Legs, hipY: number, skin: string, female: boolean, hock: boolean, kilt: string) {
  const c = g.c, P = g.P, t = 0.05;
  const foot = (ax: number, ay = 0) => fill(g, `M${ax - 0.03} ${ay}L${ax - 0.028} ${ay - 0.04}L${ax + 0.02} ${ay - 0.042}L${ax + 0.105} ${ay - 0.004}L${ax + 0.1} ${ay}Z`, skin, 0.8);
  if (legs === "walk" || legs === "stand") {
    const sp = female ? 0.5 : legs === "stand" ? 0.35 : 1;
    for (const [hx, ax] of [[-0.02, -0.11 * sp], [0.03, 0.12 * sp]]) {
      if (hock) {
        // the knee goes forward and the hock back: it stands on its toes
        tube(g, [[hx, hipY], [ax + 0.08, hipY * 0.52], [ax - 0.04, -0.16], [ax + 0.02, -0.02]], t * 0.8, skin);
        c.strokeStyle = P.line; c.lineWidth = curLW(g) * 1.4; c.beginPath();
        for (const k of [0, 0.05, 0.1]) { c.moveTo(ax + 0.02, -0.02); c.lineTo(ax + 0.06 + k, 0); }
        c.stroke();
      } else {
        tube(g, [[hx, hipY], [ax * 0.62 + hx * 0.3, hipY * 0.52], [ax, -0.035]], t, skin);
        foot(ax);
      }
    }
  } else if (legs === "seat") {
    for (const d of [0, 0.03]) { tube(g, [[0, hipY], [0.18 + d, hipY - 0.01], [0.16 + d, -0.035]], t, skin); foot(0.16 + d); }
  } else if (legs === "kneel") {
    tube(g, [[0, hipY], [0.16, -0.06], [-0.04, -0.035]], t * 1.1, skin);
    tube(g, [[0, hipY], [0.13, hipY + 0.03], [0.14, -0.04]], t, skin); foot(0.14);
  } else {
    // cross-legged on the ground: a fold of kilt over the knees
    fill(g, `M-.12 0Q-.13 ${hipY - 0.02} 0 ${hipY - 0.04}Q.22 ${hipY - 0.04} .25 -.02L.24 0Z`, kilt);
    fill(g, "M.12 0L.16 -.04L.26 -.035L.26 0Z", skin, 0.7);
  }
}

/** Heads. The human head is a wig, a face in profile and a frontal eye; strange ones grow long skulls and eyes. */
export function head(g: G, kind: Head, nY: number, skin: string, long: number, eyes: number, blank: boolean, female: boolean, w: number) {
  const c = g.c, P = g.P;
  c.save(); c.translate(0.005, nY);
  const eye = (x: number, y: number, s = 1, lit = w > 0.45) => {
    fill(g, `M${x - 0.024 * s} ${y}Q${x} ${y - 0.017 * s} ${x + 0.022 * s} ${y + 0.001}Q${x} ${y + 0.012 * s} ${x - 0.024 * s} ${y}Z`, P.white, 0.6);
    dot(c, x + 0.002 * s, y - 0.001, 0.008 * s, lit ? mixHex(TEAL, "#ffffff", 0.2) : P.black);
    c.strokeStyle = P.black; c.lineWidth = curLW(g) * 1.1; c.beginPath(); c.moveTo(x - 0.024 * s, y); c.lineTo(x - 0.045 * s, y + 0.004 * s); c.stroke();
    if (lit) glow(g, x, y, 0.035 * s, 0.6 + 0.4 * w);
  };
  if (blank) {
    // a tall almond tipped back, still in a striped nemes, a line of eyes down its front
    const H = 0.28 + 0.06 * w;
    const p = `M-.03 .01Q-.09 ${-H * 0.5} -.04 ${-H}Q.02 ${-H * 1.05} .07 ${-H * 0.8}Q.1 ${-H * 0.45} .05 0Z`;
    fill(g, p, skin);
    c.save(); c.clip(D(p));
    c.strokeStyle = P.blue; c.lineWidth = 0.022; c.beginPath();
    for (let i = 0; i < 6; i++) { const yy = -H * 0.35 - i * 0.03; c.moveTo(-0.12, yy + 0.06); c.lineTo(0.03, yy); }
    c.stroke(); c.restore();
    fill(g, `M-.035 ${-H * 0.32}L-.08 .02L-.02 .02Z`, P.gold, 0.6);
    for (let i = 0; i < eyes + 1; i++) eye(0.05 - i * 0.008, -H * 0.72 + i * 0.045, 0.75, true);
    c.restore();
    return;
  }
  // the skull runs back and up, as Akhenaten's daughters' did, then further than that
  if (long > 0.02 && kind !== "jackal" && kind !== "ibis" && kind !== "falcon") {
    const L = 0.05 + 0.17 * long;
    c.save(); c.translate(-0.01, -0.1); c.rotate(0.75);
    // a king's long skull is his crown, painted blue and studded
    const crown = kind === "king";
    fill(g, new Path2D(`M0 .05Q${-L * 1.15} .07 ${-L * 1.2} 0Q${-L * 1.15} -.065 0 -.055Z`), crown ? P.blue : skin);
    if (crown) for (let i = 1; i < 5; i++) dot(c, -L * 0.24 * i, (i % 2 ? 0.02 : -0.02), 0.007, P.gold);
    c.restore();
  }
  if (kind === "jackal") {
    fill(g, "M-.08 .03L-.075 -.08L-.03 -.08L-.01 .03Z", P.blue, 0.6);
    fill(g, "M-.045 .012L.025 .0L.05 -.045L.15 -.052L.152 -.068L.06 -.095L.035 -.11L.045 -.2L.005 -.13L-.015 -.19L-.035 -.12Q-.07 -.07 -.045 .012Z", P.black, 0.6);
    dot(c, 0.04, -0.085, 0.009, P.gold);
    if (eyes > 1) for (let i = 1; i < eyes; i++) { dot(c, 0.02 - i * 0.016, -0.1 - i * 0.01, 0.008, mixHex(TEAL, "#fff", 0.2)); glow(g, 0.02 - i * 0.016, -0.1 - i * 0.01, 0.03, 0.8); }
  } else if (kind === "ibis") {
    fill(g, "M-.08 .03L-.075 -.08L-.02 -.08L-.0 .03Z", P.blue, 0.6);
    fill(g, "M-.03 .01Q-.06 -.08 -.01 -.11Q.04 -.12 .045 -.075Q.05 -.04 .02 .01Z", P.black, 0.6);
    c.strokeStyle = P.black; c.lineWidth = 0.022; c.lineCap = "round"; c.beginPath(); c.moveTo(0.035, -0.08); c.quadraticCurveTo(0.14, -0.07, 0.17, 0.02); c.stroke();
    dot(c, 0.012, -0.085, 0.008, P.white);
  } else if (kind === "falcon") {
    fill(g, "M-.08 .03L-.075 -.07L-.02 -.07L-.0 .03Z", P.blue, 0.6);
    fill(g, "M-.035 .01Q-.07 -.08 -.01 -.12Q.06 -.13 .07 -.08L.09 -.055L.06 -.05L.04 -.03Q.03 0 .02 .01Z", P.green, 0.6);
    fill(g, "M.0 -.085L.04 -.08L.03 -.04Z", P.white, 0.4); dot(c, 0.025, -0.085, 0.009, P.black);
    // the sun on his head, with its cobra
    fill(g, "M-.06 -.14A.075 .075 0 1 1 .06 -.14Z", P.red);
    fill(g, "M.055 -.15Q.08 -.2 .06 -.23Q.04 -.2 .045 -.15Z", P.gold, 0.5);
  } else {
    // a face, in profile
    fill(g, "M-.02 .012L.03 .012Q.056 .004 .056 -.02L.064 -.035L.058 -.043L.08 -.062L.061 -.085L.056 -.112Q.03 -.148 -.01 -.146Q-.066 -.14 -.07 -.08Q-.07 -.03 -.02 .012Z", skin);
    if (kind === "bald") { /* a priest's shaved head */ }
    else if (kind === "king" && long < 0.3) {
      // the blue war crown, with a cobra at the brow
      fill(g, "M.055 -.09L.06 -.13Q.05 -.2 -.03 -.22Q-.1 -.19 -.085 -.1L-.06 -.02L-.02 -.05L.0 -.09Z", P.blue, 0.7);
      c.fillStyle = P.gold; for (let i = 0; i < 5; i++) dot(c, -0.04 + i * 0.018, -0.17 + (i % 2) * 0.03, 0.006, P.gold);
      fill(g, "M.055 -.11Q.085 -.13 .07 -.15Q.055 -.13 .05 -.1Z", P.gold, 0.5);
    } else {
      // a wig; up the pyramid it shrinks to a cap on the long skull
      const cap = long > 0.3;
      if (kind === "king") {
        // the cobra still rears at the brow
        fill(g, "M.05 -.1Q.085 -.125 .07 -.15Q.05 -.13 .045 -.095Z", P.gold, 0.5);
      } else if (!cap) {
        fill(g, female || kind === "hathor" ? "M.05 -.128Q0 -.165 -.05 -.15Q-.095 -.12 -.09 -.06L-.085 .07L-.03 .07L-.008 -.03L.012 -.052L.022 -.1L.054 -.112Z"
          : "M.05 -.128Q0 -.165 -.05 -.15Q-.095 -.12 -.09 -.06L-.08 .03L-.02 .03L-.008 -.03L.012 -.052L.022 -.1L.054 -.112Z", P.black, 0.6);
        c.fillStyle = P.blue; c.fillRect(-0.06, -0.15, 0.1, 0.012);
      } else {
        // shaven, as the Amarna princesses were, with the side-lock of youth and a band at the brow
        c.strokeStyle = P.line; c.lineWidth = 0.034; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.035, -0.1); c.quadraticCurveTo(-0.085, -0.03, -0.05, 0.05); c.quadraticCurveTo(-0.03, 0.08, -0.06, 0.09); c.stroke();
        c.strokeStyle = P.black; c.lineWidth = 0.022; c.stroke();
        c.strokeStyle = P.gold; c.lineWidth = 0.014; c.beginPath(); c.moveTo(0.056, -0.112); c.quadraticCurveTo(0.0, -0.13, -0.05, -0.12); c.stroke();
      }
      if (kind === "feather" || kind === "star" || kind === "hathor") {
        const top = -0.15 - (cap ? 0.12 * long : 0);
        if (kind === "feather") { fill(g, `M-.02 ${top}Q-.05 ${top - 0.1} .0 ${top - 0.17}Q.03 ${top - 0.1} .0 ${top}Z`, P.white, 0.7); c.strokeStyle = P.blue; c.lineWidth = curLW(g); c.beginPath(); c.moveTo(-0.008, top); c.lineTo(0.0, top - 0.16); c.stroke(); }
        else if (kind === "star") { c.fillStyle = w > 0.3 ? mixHex(P.yellow, TEAL, w) : P.yellow; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.018 : 0.045, a = (i / 10) * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * r, top - 0.05 + Math.sin(a) * r); } c.closePath(); c.fill(); if (w > 0.3) glow(g, 0, top - 0.05, 0.08, w); }
        else { fill(g, `M-.07 ${top - 0.01}Q-.09 ${top - 0.1} -.02 ${top - 0.12}M.04 ${top - 0.01}Q.07 ${top - 0.1} .0 ${top - 0.12}`, "rgba(0,0,0,0)", 1.4); fill(g, `M-.035 ${top - 0.06}A.035 .035 0 1 1 .035 ${top - 0.06}A.035 .035 0 1 1 -.035 ${top - 0.06}Z`, P.red); }
      }
      if (kind === "ram") {
        c.strokeStyle = P.ochre; c.lineWidth = 0.026; c.lineCap = "round"; c.beginPath(); c.arc(-0.02, -0.09, 0.04, -2.6, 1.9); c.stroke();
        c.strokeStyle = P.line; c.lineWidth = curLW(g); c.stroke();
      }
    }
    // eyes: the painted one, and more, climbing the long skull
    eye(0.034, -0.078, 1, w > 0.75);
    for (let i = 1; i < eyes; i++) {
      const t = i / Math.max(1, eyes - 1);
      const ex = 0.02 - t * (0.05 + 0.12 * long), ey = -0.12 - t * (0.05 + 0.13 * long);
      eye(ex, ey, 0.8, true);
    }
    // a mouth closes up, high on the pyramid
    if (w < 0.6) { c.strokeStyle = P.line; c.lineWidth = curLW(g) * 0.8; c.beginPath(); c.moveTo(0.06, -0.03); c.lineTo(0.045, -0.03); c.stroke(); }
    if (kind !== "king" && kind !== "bald" && !female && w < 0.2) {
      // the false beard of a man of rank
    }
  }
  c.restore();
}

/** What a hand holds: (x, y) is the hand. */
export function item(g: G, it: Item, x: number, y: number, a: Arms, front: boolean) {
  const c = g.c, P = g.P, w = g.w;
  c.save(); c.translate(x, y); c.scale(HOLD, HOLD);
  switch (it) {
    case "loaves": {
      // a tray held up, heaped: loaves, a haunch, a lettuce, a lotus over all
      fill(g, "M-.1 .0L.1 .0L.08 .018L-.08 .018Z", P.ochre, 0.7);
      fill(g, "M-.085 0Q-.08 -.06 -.04 -.06Q-.01 -.06 -.01 0Z", P.yellow, 0.7);
      fill(g, "M-.02 0Q0 -.09 .04 -.08Q.07 -.06 .085 0Z", P.red, 0.7);
      fill(g, "M-.05 -.05Q-.03 -.12 .0 -.13Q.03 -.1 .02 -.06Z", P.green, 0.7);
      fill(g, "M.03 -.08Q.03 -.14 .06 -.15Q.09 -.12 .07 -.08Z", P.blue, 0.6);
      break;
    }
    case "jar": fill(g, "M-.025 .0L.025 .0L.04 .04Q.045 .1 .0 .12Q-.045 .1 -.04 .04Z", P.red); c.fillStyle = P.white; c.fillRect(-0.028, -0.008, 0.056, 0.014); break;
    case "duck": fill(g, "M0 .0Q.03 .02 .04 .07Q.05 .13 .0 .14Q-.05 .12 -.04 .06Q-.035 .02 0 0Z", P.white); fill(g, "M.0 .14L.02 .19L.045 .18L.02 .13Z", P.green, 0.6); break;
    case "lotus": {
      c.strokeStyle = P.green; c.lineWidth = 0.012; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.03, -0.06, 0.02, -0.14); c.moveTo(0, 0); c.quadraticCurveTo(0.06, 0.03, 0.09, -0.06); c.stroke();
      fill(g, "M.0 -.14L-.025 -.2L.005 -.165L.02 -.21L.035 -.165L.065 -.2L.04 -.14Z", P.blue, 0.6);
      fill(g, "M.07 -.06L.075 -.1L.09 -.07L.11 -.1L.11 -.06Z", P.white, 0.5);
      break;
    }
    case "papyrus": c.strokeStyle = P.green; c.lineWidth = 0.014; c.beginPath(); for (const k of [-0.02, 0, 0.02]) { c.moveTo(0, 0.04); c.lineTo(k, -0.15); } c.stroke(); for (const k of [-0.02, 0, 0.02]) fill(g, `M${k} -.15L${k - 0.03} -.2L${k + 0.03} -.2Z`, P.green, 0.6); break;
    case "crystal": case "orb": {
      // a lit stone, carried as the old bearers carried bread
      const s = 0.85 + 0.4 * w;
      if (it === "crystal") {
        const p = `M0 ${-0.02 * s}L${0.035 * s} ${-0.06 * s}L${0.02 * s} ${-0.16 * s}L0 ${-0.19 * s}L${-0.02 * s} ${-0.16 * s}L${-0.035 * s} ${-0.06 * s}Z`;
        fill(g, "M-.06 .0L.06 .0L.05 .018L-.05 .018Z", P.ochre, 0.7);
        fill(g, p, mixHex(P.white, TEAL, 0.45));
        c.strokeStyle = rgba("#ffffff", 0.8); c.lineWidth = curLW(g); c.beginPath(); c.moveTo(-0.006 * s, -0.04 * s); c.lineTo(-0.008 * s, -0.16 * s); c.stroke();
        if (g.gl) { g.gl.setTransform(c.getTransform()); g.gl.fillStyle = rgba(TEAL, 0.9); g.gl.fill(D(p)); }
        glow(g, 0, -0.1 * s, 0.16 * s, 0.9);
      } else {
        fill(g, `M${-0.05 * s} -.05A${0.05 * s} ${0.05 * s} 0 1 1 ${0.05 * s} -.05A${0.05 * s} ${0.05 * s} 0 1 1 ${-0.05 * s} -.05Z`, mixHex(P.white, TEAL, 0.6));
        glow(g, 0, -0.05, 0.14 * s, 1);
      }
      break;
    }
    case "ankh": c.strokeStyle = P.line; c.lineWidth = 0.018; c.beginPath(); c.ellipse(0, -0.035, 0.016, 0.024, 0, 0, TAU); c.moveTo(-0.028, -0.008); c.lineTo(0.028, -0.008); c.moveTo(0, -0.012); c.lineTo(0, 0.06); c.stroke(); c.strokeStyle = P.gold; c.lineWidth = 0.01; c.stroke(); break;
    case "staff": case "sceptre": {
      c.strokeStyle = P.line; c.lineWidth = 0.022; c.beginPath(); c.moveTo(0, -0.3); c.lineTo(0, -y / HOLD); c.stroke();
      c.strokeStyle = it === "sceptre" ? P.gold : P.ochre; c.lineWidth = 0.012; c.stroke();
      if (it === "sceptre") fill(g, "M0 -.3L.04 -.33L.03 -.3Z", P.gold, 0.6);
      break;
    }
    case "mirror": c.strokeStyle = P.line; c.lineWidth = 0.014; c.beginPath(); c.moveTo(0, 0.02); c.lineTo(0, -0.06); c.stroke(); fill(g, "M-.05 -.1A.05 .06 0 1 1 .05 -.1A.05 .06 0 1 1 -.05 -.1Z", P.gold); c.fillStyle = rgba("#fff3c8", 0.6); c.beginPath(); c.ellipse(-0.012, -0.118, 0.016, 0.028, 0.3, 0, TAU); c.fill(); break;
    case "basket": fill(g, "M-.1 .0Q-.1 -.08 .0 -.08Q.1 -.08 .1 0Z", P.ochre); c.strokeStyle = P.red; c.lineWidth = curLW(g); c.beginPath(); c.moveTo(-0.09, -0.03); c.lineTo(0.09, -0.03); c.stroke(); break;
    case "box": fill(g, "M-.09 .0L.09 .0L.09 -.1L-.09 -.1Z", P.white); c.fillStyle = P.blue; c.fillRect(-0.09, -0.06, 0.18, 0.015); c.fillStyle = P.red; c.fillRect(-0.03, -0.1, 0.06, 0.1); break;
    case "brush": c.strokeStyle = P.black; c.lineWidth = 0.012; c.beginPath(); c.moveTo(0, 0); c.lineTo(0.06, 0.04); c.stroke(); break;
    case "palette": fill(g, "M-.06 -.01L.06 -.01L.06 .01L-.06 .01Z", P.white, 0.7); break;
    case "stick": c.strokeStyle = P.red; c.lineWidth = 0.02; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.03, -0.12, 0.1, -0.16); c.stroke(); break;
    case "fan": {
      c.strokeStyle = P.line; c.lineWidth = 0.02; c.beginPath(); c.moveTo(0, 0.06); c.lineTo(0, -0.26); c.stroke(); c.strokeStyle = P.ochre; c.lineWidth = 0.01; c.stroke();
      fill(g, "M-.1 -.26Q-.12 -.42 0 -.44Q.12 -.42 .1 -.26Q0 -.3 -.1 -.26Z", P.white, 0.8);
      c.strokeStyle = rgba(P.line, 0.6); c.lineWidth = curLW(g) * 0.7; c.beginPath(); for (let i = -2; i <= 2; i++) { c.moveTo(0, -0.27); c.lineTo(i * 0.04, -0.42 + Math.abs(i) * 0.02); } c.stroke();
      c.fillStyle = P.red; c.fillRect(-0.02, -0.29, 0.04, 0.03);
      break;
    }
    case "sistrum": {
      c.strokeStyle = P.gold; c.lineWidth = 0.02; c.beginPath(); c.moveTo(0, 0.04); c.lineTo(0, -0.06); c.stroke();
      fill(g, "M-.02 -.06L.02 -.06L.025 -.09L-.025 -.09Z", P.blue, 0.6);
      c.strokeStyle = P.line; c.lineWidth = 0.018; c.beginPath(); c.moveTo(-0.035, -0.09); c.quadraticCurveTo(-0.045, -0.2, 0, -0.21); c.quadraticCurveTo(0.045, -0.2, 0.035, -0.09); c.stroke();
      c.strokeStyle = P.gold; c.lineWidth = 0.009; c.stroke();
      c.strokeStyle = P.gold; c.lineWidth = 0.007; c.beginPath(); for (const yy of [-0.12, -0.15, -0.18]) { c.moveTo(-0.05, yy); c.lineTo(0.05, yy); } c.stroke();
      break;
    }
    case "fish": {
      c.strokeStyle = P.line; c.lineWidth = 0.008; c.beginPath(); c.moveTo(0, 0); c.lineTo(-0.02, 0.04); c.moveTo(0, 0); c.lineTo(0.02, 0.04); c.stroke();
      for (const fx of [-0.02, 0.02]) fill(g, `M${fx} .04Q${fx - 0.03} .1 ${fx} .17Q${fx + 0.03} .1 ${fx} .04ZM${fx} .17L${fx - 0.025} .21L${fx + 0.025} .21Z`, P.grey, 0.7);
      break;
    }
    case "censer": {
      c.strokeStyle = P.line; c.lineWidth = 0.022; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.04, 0.01); c.lineTo(0.2, -0.02); c.stroke(); c.strokeStyle = P.gold; c.lineWidth = 0.011; c.stroke();
      fill(g, "M.17 -.02Q.18 -.07 .22 -.07Q.26 -.07 .26 -.02Z", P.gold, 0.7);
      dot(c, 0.215, -0.075, 0.014, P.red);
      c.strokeStyle = rgba(P.grey, 0.8); c.lineWidth = 0.008; c.beginPath(); c.moveTo(0.215, -0.09); c.bezierCurveTo(0.19, -0.13, 0.25, -0.16, 0.22, -0.21); c.stroke();
      break;
    }
    case "goose": {
      c.strokeStyle = P.white; c.lineWidth = 0.022; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.02, 0.05, 0.0, 0.08); c.stroke();
      fill(g, "M-.05 .08Q-.06 .2 .0 .23Q.07 .2 .05 .08Q0 .06 -.05 .08Z", P.white, 0.8);
      fill(g, "M-.04 .12Q0 .18 .04 .12L.03 .17Q0 .2 -.03 .17Z", P.grey, 0.5);
      fill(g, "M-.006 .0L.006 .0L.004 -.03L-.004 -.03Z", P.ochre, 0.4);
      break;
    }
    case "oar": c.strokeStyle = P.ochre; c.lineWidth = 0.016; c.beginPath(); c.moveTo(0.05, -0.08); c.lineTo(-0.2, 0.32); c.stroke(); fill(g, "M-.2 .3L-.25 .42L-.18 .4L-.16 .3Z", P.ochre, 0.6); break;
    default: break;
  }
  c.restore();
}
