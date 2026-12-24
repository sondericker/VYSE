// The newer kin, and what everybody does while they wait. Two halves:
//  - ACTS: each kind's few small doings (a scorpion grooming, a cobra tasting the air, a scarab losing its ball),
//    picked now and then while it rests, so that watching one for a minute shows something new;
//  - the new species themselves: their own ways (own()) and their drawings.
// Purely to look at: nothing here touches the game's State.
import { Act, Bug, C, K, Kind, Layer, SX, SY, Spine, TAU, actE, actP, blinkOf, frame, hair, legPairs, normal, shadow, step, tube, NX, NY } from "./kit";
import { SPOT } from "./life";
import type { Habitat } from "./life";
import { isDevBuild } from "../../devmode";
import { GK, GS, SCRAP, SLIP, front, underGap } from "./gap";

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const wrap = (a: number) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const ease = (u: number) => { u = clamp(u); return u * u * (3 - 2 * u); };
const enum M { Rest = 0, Walk = 1, Flee = 2, Hidden = 3 }

// ------------------------------------------------------------------ acts

type ActDef = [act: Act, weight: number, min: number, max: number];
interface Acts { cool: [number, number]; list: ActDef[] }
const ACTS: Partial<Record<Kind, Acts>> = {
  cobra: { cool: [6, 16], list: [[Act.Lift, 3, 2.5, 5], [Act.Taste, 3, 1.2, 2.2], [Act.Yawn, 0.6, 1.4, 1.8]] },
  viper: { cool: [6, 18], list: [[Act.Lure, 2, 3, 6], [Act.Taste, 2, 1, 2], [Act.Settle, 1, 1.2, 2]] },
  scarab: { cool: [5, 14], list: [[Act.Lost, 1, 7, 9], [Act.Groom, 2, 1.5, 3]] },
  centipede: { cool: [3, 10], list: [[Act.Feel, 3, 1.5, 3.5], [Act.Groom, 1.5, 1.5, 2.5], [Act.Ripple, 1, 1, 2]] },
  scorpion: { cool: [4, 12], list: [[Act.Groom, 3, 2, 4], [Act.Tail, 2, 2.5, 4], [Act.Dig, 1.5, 2.5, 4], [Act.Sway, 0.6, 1.5, 2.5]] },
  spider: { cool: [3, 10], list: [[Act.Groom, 2, 1.5, 3], [Act.Drum, 2, 0.8, 1.6], [Act.Crouch, 1, 3, 6]] },
  cricket: { cool: [3, 9], list: [[Act.Clean, 2, 1.5, 2.5], [Act.Kick, 1, 0.6, 0.9], [Act.Turn, 2, 0.8, 1.4]] },
  agama: { cool: [4, 12], list: [[Act.Lash, 2, 0.8, 1.5], [Act.Flatten, 1.5, 3, 6], [Act.Snap, 1, 0.5, 0.7]] },
  gecko: { cool: [4, 14], list: [[Act.Stalk, 2, 2, 4], [Act.Chirp, 1.2, 0.8, 1.4], [Act.Shed, 0.4, 6, 9]] },
  skitter: { cool: [3, 10], list: [[Act.Lamps, 2, 1.5, 3], [Act.Groom, 2, 1.5, 2.5], [Act.Pulse, 1, 1.5, 2.5]] },
  triskel: { cool: [4, 12], list: [[Act.Spin, 2, 1.5, 3], [Act.Squat, 1.5, 3, 6], [Act.Rise, 1.5, 1.2, 2]] },
  eelpede: { cool: [5, 14], list: [[Act.Rear, 2, 2, 4], [Act.Pulse, 2, 1.5, 3]] },
  hexlizard: { cool: [4, 12], list: [[Act.Frill, 1.5, 1.2, 2], [Act.Eyes, 2, 2, 4], [Act.Lash, 1.5, 1, 2]] },
  larva: { cool: [5, 14], list: [[Act.Rear, 2, 2, 4], [Act.Dim, 1.5, 2.5, 4]] },
  blinker: { cool: [3, 10], list: [[Act.Wink, 2, 1.2, 2], [Act.Stretch, 2, 1.5, 3], [Act.Squash, 1.5, 0.8, 1.4]] },
  drone: { cool: [4, 12], list: [[Act.Scan, 2, 2, 3.5], [Act.Calib, 1.5, 2.5, 4]] },
  mantis: { cool: [4, 12], list: [[Act.Groom, 2, 2, 4], [Act.Strike, 1, 0.5, 0.6], [Act.Peer, 2, 1.5, 3], [Act.Threat, 0.3, 1.5, 2.2]] },
  antlion: { cool: [3, 9], list: [[Act.Flick, 3, 1, 2], [Act.Jaws, 2, 2, 4], [Act.Settle, 1.5, 1.5, 3]] },
  solifuge: { cool: [2, 8], list: [[Act.Dig, 2, 1.5, 3], [Act.Palps, 2, 1, 2.5], [Act.Turn, 2, 0.25, 0.4]] },
  millipede: { cool: [4, 12], list: [[Act.Feel, 2, 2, 4], [Act.Lift, 1.5, 1.5, 3]] },
  bat: { cool: [4, 12], list: [[Act.Stretch, 2, 2, 3.5], [Act.Shiver, 1.5, 1, 2], [Act.Groom, 2, 2, 4], [Act.Peer, 2, 1.5, 3], [Act.Flit, 0.35, 0.1, 0.1]] },
  toad: { cool: [3, 10], list: [[Act.Throat, 2, 2, 4], [Act.Blink, 2, 0.5, 0.8], [Act.Snap, 1, 0.3, 0.35], [Act.Dig, 0.6, 2, 3]] },
  silverfish: { cool: [2, 6], list: [[Act.Feel, 2, 1, 2], [Act.Groom, 1, 1, 2]] },
  nutcrab: { cool: [4, 12], list: [[Act.Peek, 1.5, 2, 3.5], [Act.Tap, 2, 1, 2], [Act.Spin, 1, 2, 4], [Act.Polish, 1, 2, 3]] },
  prismite: { cool: [4, 12], list: [[Act.Ring, 2, 1, 2], [Act.Fold, 1.5, 2, 3], [Act.Turn, 1, 1, 2]] },
  reeler: { cool: [3, 9], list: [[Act.Reel, 2, 1.5, 2.5], [Act.Anchor, 1, 1, 1.5], [Act.Tap, 1.5, 0.8, 1.4]] },
};
/** The acts by name, in the order of the enum (for ?act=Lost in a dev build: everybody who can, does that, often). */
const NAMES = ["None", "Lift", "Taste", "Yawn", "Lure", "Settle", "Lost", "Groom", "Feel", "Ripple", "Tail", "Dig", "Sway", "Drum", "Crouch", "Clean", "Kick", "Turn",
  "Lash", "Flatten", "Snap", "Stalk", "Chirp", "Shed", "Lamps", "Spin", "Squat", "Rise", "Rear", "Pulse", "Frill", "Eyes", "Dim", "Wink", "Stretch", "Squash",
  "Scan", "Calib", "Strike", "Threat", "Peer", "Jaws", "Flick", "Palps", "Shiver", "Flit", "Throat", "Blink", "Peek", "Tap", "Polish", "Ring", "Fold", "Reel", "Anchor"];
let forced: number | null | undefined;
function devAct(): number | null {
  if (forced === undefined) {
    forced = null;
    if (typeof location !== "undefined" && isDevBuild()) { const q = new URLSearchParams(location.search).get("act"); if (q) { const i = NAMES.indexOf(q); forced = i > 0 ? i : null; } }
  }
  return forced;
}

/** Whether it can do this just now (a scarab needs room for its ball to get away; a reeler must be out on its line). */
function can(b: Bug, act: Act, h: Habitat, R: () => number): boolean {
  switch (act) {
    case Act.Lost: {
      if (isNaN(b.bx)) return false;                                   // it has no ball to lose
      const a = R() * TAU, d = 0.3 + R() * 0.15, tx = b.bx + Math.cos(a) * d, ty = b.by + Math.sin(a) * d;
      if (!h.free(tx, ty, Layer.Floor, false) || !h.free((b.bx + tx) / 2, (b.by + ty) / 2, Layer.Floor, false)) return false;
      b.gx = tx; b.gy = ty; return true;
    }
    case Act.Lure: return b.bury > 0.5;
    case Act.Reel: return Math.hypot(b.x - b.bx, b.y - b.by) > 0.45;
    case Act.Dig: return b.kind !== "toad" || b.bury < 0.1;
  }
  return true;
}

/**
 * Once a frame for each walker: while it rests, now and then it does one of its kind's acts. Anything but rest
 * cuts the act short (except a lost ball, which has to be fetched). It keeps `wait` up while it is busy, so it
 * doesn't wander off in the middle.
 */
export function acts(b: Bug, h: Habitat, dt: number, R: () => number, resting: boolean) {
  const tab = ACTS[b.kind]; if (!tab) return;
  const dev = devAct();
  if (!resting && b.act !== Act.Lost) { if (b.act) { stop(b); b.act = 0; b.actT = -tab.cool[0]; } return; }
  if (b.act) {
    b.actT -= dt; doing(b, h, dt);
    if (b.actT <= 0) { stop(b); b.act = 0; b.actT = dev ? -1 : -(tab.cool[0] + R() * (tab.cool[1] - tab.cool[0])); }
    else b.wait = Math.max(b.wait, 0.1);
    return;
  }
  b.actT += dt;
  if (b.actT < 0) return;
  let pick: ActDef | null = null;
  if (dev) pick = tab.list.find((d) => d[0] === dev) ?? null;
  if (!pick) {
    const tot = tab.list.reduce((s, d) => s + d[1], 0); let r = R() * tot;
    for (const d of tab.list) { r -= d[1]; if (r <= 0) { pick = d; break; } }
    pick = pick ?? tab.list[0];
  }
  if (!can(b, pick[0], h, R)) { b.actT = -1 - R() * 2; return; }
  b.act = pick[0]; b.actL = b.actT = pick[2] + R() * (pick[3] - pick[2]);
  start(b, R);
  b.wait = Math.max(b.wait, 0.1);
}

function start(b: Bug, R: () => number) {
  switch (b.act) {
    case Act.Lost: b.hx = b.bx; b.hy = b.by; break;                    // where the ball was
    case Act.Turn: b.bx = (R() < 0.5 ? -1 : 1) * (0.5 + R() * (b.kind === "solifuge" ? 1.8 : 1.1)); b.by = b.a; break;
    case Act.Anchor: b.hx = b.bx; b.hy = b.by; break;                  // the old anchor, to let go of
    case Act.Flit: b.dance = 1; break;                                 // a bat: off round the room
  }
}
function stop(b: Bug) {
  if (b.act === Act.Turn && b.kind !== "prismite") { b.a = b.by + b.bx; b.base = b.a; }
  if (b.act === Act.Lost) {
    // it has its ball again: behind it as it walks
    const br = b.sz * 0.42, a = Math.atan2(b.by - b.y, b.bx - b.x); b.a = a; b.base = a;
    b.bx = b.x + Math.cos(a) * (b.sz * 0.62 + br); b.by = b.y + Math.sin(a) * (b.sz * 0.62 + br);
  }
}

/** The acts that move something: a ball gets away, a cricket turns in three jerks, a reeler is wound in. */
function doing(b: Bug, h: Habitat, dt: number) {
  const p = actP(b);
  switch (b.act) {
    case Act.Lost: {
      const br = b.sz * 0.42;
      if (p < 0.3) {
        // it rolls off, slowing, down whatever slope there is
        const u = ease(p / 0.3), nx = b.hx + (b.gx - b.hx) * (1 - (1 - u) * (1 - u)), ny = b.hy + (b.gy - b.hy) * (1 - (1 - u) * (1 - u));
        b.ball += Math.hypot(nx - b.bx, ny - b.by) / br; b.bx = nx; b.by = ny;
      } else if (p < 0.4) {
        // it turns to face the ball, head first
        const want = Math.atan2(b.by - b.y, b.bx - b.x) + Math.PI; b.a += wrap(want - b.a) * Math.min(1, dt * 8);
      } else if (p < 0.88) {
        // and scurries after it
        const toB = Math.atan2(b.by - b.y, b.bx - b.x), reach = b.sz * 0.62 + br, tx = b.bx - Math.cos(toB) * reach, ty = b.by - Math.sin(toB) * reach;
        const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), s = Math.min(d, 0.07 * dt);
        if (d > 1e-4) { b.x += (dx / d) * s; b.y += (dy / d) * s; b.ph += (s * TAU) / 0.022; b.v = 0.1; }
        b.a = toB + Math.PI;
      } else {
        // round it goes, to push again
        const toB = Math.atan2(b.by - b.y, b.bx - b.x); b.a = toB + Math.PI * (1 - ease((p - 0.88) / 0.12)); b.v = 0;
      }
      break;
    }
    case Act.Turn:
      if (b.kind === "prismite") { b.a += Math.sin(p * Math.PI) * dt * 1.2; break; }
      b.a = b.by + b.bx * (b.kind === "solifuge" ? ease(p * 1.4) : ease(Math.floor(p * 3 + 0.0001) / 3 + ease((p * 3) % 1) / 3)); b.base = b.a;
      break;
    case Act.Reel: {
      // wound in on its line: it slides backward, legs up, the spool a blur
      const dx = b.bx - b.x, dy = b.by - b.y, d = Math.hypot(dx, dy), s = Math.min(d - 0.12, 0.5 * dt * Math.sin(Math.min(1, p * 1.5) * Math.PI * 0.5 + 0.2));
      if (s > 0 && d > 0.12) { b.x += (dx / d) * s; b.y += (dy / d) * s; b.ph -= (s * TAU) / 0.05; }
      break;
    }
    case Act.Anchor: if (p > 0.55 && b.hx === b.bx && b.hy === b.by) { b.bx = b.x - Math.cos(b.a) * b.sz * 0.3; b.by = b.y - Math.sin(b.a) * b.sz * 0.3; b.rear = K.now; } break;
    case Act.Spin: if (b.kind === "nutcrab") b.ball += dt * 0.9 * Math.sin(p * Math.PI); break;
    case Act.Dig: if (b.kind === "toad") b.bury = Math.min(0.65, b.bury + dt * 0.4); break;
  }
}

// ------------------------------------------------------------------ the new kin: their own ways

/** Set up a new one, as it is born (before its body is laid out). */
export function born(b: Bug, R: () => number) {
  b.act = 0; b.actT = -(1 + R() * 6); b.actL = 1;
  switch (b.kind) {
    case "millipede": b.spine = new Spine(22, b.sz / 20, b.x, b.y, b.a); break;
    case "silverfish":
      b.bx = R() * TAU; b.by = 0.9 + R() * 0.3; b.hk = GK.Under;
      if (R() < 0.6) { b.mode = M.Hidden; b.alpha = 0; b.wait = 2 + R() * 6; b.gap = underGap(b, GS.Hid, R() * TAU); }
      break;
    case "bat": b.bx = b.x; b.by = b.y; b.a = Math.PI / 2; break;
    case "nutcrab": b.ball = R() * TAU; break;
    case "reeler": b.bx = b.x - Math.cos(b.a) * 0.4; b.by = b.y - Math.sin(b.a) * 0.4; b.hx = b.bx; b.hy = b.by; b.rear = -9; break;
    case "antlion": b.bx = b.x; b.by = b.y; break;
  }
}

/**
 * The new kin's own ways, once a frame, before the common ones. True if it has done all it means to this frame.
 * `near`: something frightening is close (by its kind's measure); `quake`: the whole room just shook.
 */
export function own(b: Bug, h: Habitat, dt: number, R: () => number, near: boolean, quake: boolean): boolean {
  switch (b.kind) {
    case "antlion": {
      // it never leaves its pit; a fright only sends its jaws under
      b.v = 0; b.mode = M.Rest; b.x = b.bx; b.y = b.by;
      acts(b, h, dt, R, !near); return true;
    }
    case "millipede": case "nutcrab": {
      // it doesn't run: it rolls up, or pulls into its nut, and waits for the world to go away
      if (near || quake) { if (!b.rear) { b.rear = 1; b.act = 0; } b.wait = Math.max(b.wait, 3 + R() * 4); }
      if (b.rear) { b.v = 0; b.mode = M.Rest; if (!near && b.wait < 0) b.rear = 0; }
      const into = b.rear ? 1 : 0, slow = b.kind === "nutcrab" && b.dance > 0.45 && b.dance < 0.7 ? 0.12 : 1;
      b.dance += (into - b.dance) * Math.min(1, dt * (into ? 7 : 0.6 * slow)) + (into ? 0 : -dt * 0.02);
      if (b.dance < 0) b.dance = 0;
      if (b.rear || b.dance > 0.03) return true;
      return false;
    }
    case "silverfish": {
      // home is under its scrap of papyrus: there when frightened, and there now and then for no reason
      const home = Math.hypot(b.hx - b.x, b.hy - b.y), edge = b.sz * 1.6 * b.by * 0.62;
      // at the edge of its scrap: under it, the way it was going (gap.ts)
      if (b.rear && !b.gap && home < edge + front(b) + 0.01) { b.rear = 0; const g = b.gap = underGap(b, GS.In); g.h = b.a; b.mode = SLIP; return true; }
      if (near && b.mode !== M.Flee) { b.gx = b.hx; b.gy = b.hy; b.mode = M.Flee; b.rear = 1; }
      else if (b.mode === M.Rest && !b.act && R() < dt * 0.07) { b.gx = b.hx; b.gy = b.hy; b.mode = M.Walk; b.rear = 1; }
      return false;
    }
    case "mantis": {
      // the first fright gets the display, wings up and arms wide; then it goes
      if (near && !b.dance && b.mode !== M.Flee) { b.dance = 1; b.mode = M.Rest; b.act = Act.Threat; b.actL = b.actT = 1.4; b.v = 0; }
      if (!near && h.danger(b.x, b.y) > 2.2) b.dance = 0;
      if (b.act === Act.Threat) { b.actT -= dt; b.v = 0; if (b.actT <= 0) { b.act = 0; b.actT = -4; } return true; }
      return false;
    }
    case "prismite": {
      // it goes to the light, and sits in it with its plates open
      if (b.mode === M.Rest && b.glow > 0.6 && !near) { if (R() > dt * 0.03) b.wait = Math.max(b.wait, 0.3); }
      if (b.mode === M.Rest && b.wait < 0 && !b.act && h.lit && R() < 0.6 && h.lit(b.x, b.y)) { b.gx = SPOT.x; b.gy = SPOT.y; b.mode = M.Walk; return true; }
      return false;
    }
    case "reeler": {
      // it never goes further than its line lets it; frightened, it winds itself home
      if (near && b.act !== Act.Reel && Math.hypot(b.x - b.bx, b.y - b.by) > 0.2) { b.mode = M.Rest; b.act = Act.Reel; b.actL = b.actT = 1.1; }
      if (b.act === Act.Reel) { b.actT -= dt; b.v = 0; b.mode = M.Rest; doing(b, h, dt); if (b.actT <= 0) { b.act = 0; b.actT = -3; b.wait = 1; } return true; }
      if (b.mode === M.Walk) { const dx = b.gx - b.bx, dy = b.gy - b.by, d = Math.hypot(dx, dy); if (d > 1.25) { b.gx = b.bx + (dx / d) * 1.25; b.gy = b.by + (dy / d) * 1.25; } }
      return false;
    }
    case "bat": return batTime(b, h, dt, R, near || quake);
    case "toad": return toadTime(b, h, dt, R, near || quake);
  }
  return false;
}

/** A bat hangs at its roost. Startled (or because it likes), it flies a loop out over the room and comes back to the same place. */
function batTime(b: Bug, h: Habitat, dt: number, R: () => number, near: boolean): boolean {
  if (b.mode !== M.Walk) {
    b.x = b.bx; b.y = b.by; b.z = 0; b.v = 0; b.mode = M.Rest;
    acts(b, h, dt, R, !near);
    if (near || b.dance) {
      // off: a loop whose size and hand it picks now
      b.act = 0; b.actT = -3; b.dance = 0; b.mode = M.Walk; b.vz = 0;
      const s = R() < 0.5 ? -1 : 1; b.gx = s * (0.7 + R() * 0.8); b.gy = 0.6 + R() * 0.7; b.wait = 2.4 + R() * 1.6;
    }
    return true;
  }
  const th0 = b.vz; b.vz = Math.min(TAU, b.vz + (TAU / b.wait) * dt);
  const th = b.vz, wob = Math.sin(th * 5 + b.seed) * 0.08;
  const nx = b.bx + Math.sin(th) * b.gx + wob, ny = b.by + (1 - Math.cos(th)) * b.gy * 0.5;
  if (th > th0) b.a = Math.atan2(ny - b.y, nx - b.x);
  b.x = nx; b.y = ny; b.z = Math.sin(th * 0.5) * 0.55; b.v = 1;
  if (b.vz >= TAU) { b.mode = M.Rest; b.x = b.bx; b.y = b.by; b.z = 0; b.v = 0; b.a = Math.PI / 2; b.actT = -4; }
  return true;
}

/** A toad sits a long time; then a hop or three somewhere near; frightened, two quick hops away. */
function toadTime(b: Bug, h: Habitat, dt: number, R: () => number, near: boolean): boolean {
  if (b.vz > 0) {
    // in the air: from (hx, hy) to (bx, by)
    b.vz = Math.min(1, b.vz + dt / 0.3);
    const u = b.vz; b.x = b.hx + (b.bx - b.hx) * u; b.y = b.hy + (b.by - b.hy) * u; b.z = Math.sin(u * Math.PI) * 0.07; b.v = 0.5;
    if (u >= 1) { b.vz = 0; b.z = 0; b.v = 0; b.dance = Math.max(0, b.dance - 1); b.wait = near ? 0.05 : 0.25 + R() * 0.5; }
    return true;
  }
  if (near && b.mode !== M.Flee) {
    h.dangerAt(b.x, b.y); const a = Math.atan2(b.y - SPOT.y, b.x - SPOT.x);
    b.gx = b.x + Math.cos(a) * 0.5; b.gy = b.y + Math.sin(a) * 0.5; b.mode = M.Flee; b.dance = 2; b.wait = 0; b.act = 0; b.actT = -3; b.bury = 0;
  }
  if (b.mode === M.Rest) {
    acts(b, h, dt, R, true);
    if (b.wait < 0 && !b.act) {
      if (h.spot(Layer.Floor, b.x, b.y, 0.9, false)) { b.gx = SPOT.x; b.gy = SPOT.y; b.mode = M.Walk; b.dance = 1 + Math.floor(R() * 3); b.bury = 0; }
      else b.wait = 2 + R() * 3;
    }
    return true;
  }
  // between hops: turn toward the goal, then go
  const dx = b.gx - b.x, dy = b.gy - b.y, d = Math.hypot(dx, dy), want = Math.atan2(dy, dx);
  b.a += wrap(want - b.a) * Math.min(1, dt * 10);
  if (b.wait > 0) return true;
  if (d < 0.05 || b.dance <= 0) { b.mode = M.Rest; b.wait = 4 + R() * 12; return true; }
  const L = Math.min(d, 0.2), tx = b.x + Math.cos(b.a) * L, ty = b.y + Math.sin(b.a) * L;
  if (!h.free(tx, ty, Layer.Floor, false)) { b.mode = M.Rest; b.wait = 1 + R() * 3; return true; }
  b.hx = b.x; b.hy = b.y; b.bx = tx; b.by = ty; b.vz = 0.0001;
  return true;
}

// ------------------------------------------------------------------ marks on the ground: the antlion's pit, the silverfish's scrap

export function kinMarks(c: C, b: Bug) {
  if (b.kind === "antlion") pit(c, b);
  else if (b.kind === "silverfish") scrap(c, b);
}

/** The antlion's funnel in the sand: a soft cone, shaded on its far side, grains forever slipping down it. */
function pit(c: C, b: Bug) {
  const P = b.pal, r = b.sz * 1.05, x = b.bx, y = b.by, t = K.now + b.seed, ink = P.ink;
  c.save();
  // the funnel: darkest at the bottom, a little below the middle (we see it from above and in front)
  c.save(); c.translate(x, y); c.scale(1, 0.72);
  const g = c.createRadialGradient(0, r * 0.14, 0, 0, r * 0.05, r);
  if (ink) { g.addColorStop(0, "rgba(0,0,0,0.3)"); g.addColorStop(1, "rgba(0,0,0,0)"); }
  else { g.addColorStop(0, "rgba(46,28,10,0.34)"); g.addColorStop(0.22, "rgba(66,42,18,0.22)"); g.addColorStop(0.65, "rgba(90,60,28,0.09)"); g.addColorStop(1, "rgba(90,60,28,0)"); }
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.restore();
  if (!ink) {
    // the far slope in shade under its lip, the near lip catching the light
    c.strokeStyle = "rgba(40,24,8,0.06)"; c.lineWidth = r * 0.14; c.beginPath(); c.ellipse(x, y + r * 0.02, r * 0.68, r * 0.46, 0, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    c.strokeStyle = "rgba(255,236,196,0.07)"; c.lineWidth = r * 0.08; c.beginPath(); c.ellipse(x, y, r * 0.84, r * 0.6, 0, 0.35, Math.PI - 0.35); c.stroke();
    // grains slipping down to the bottom, a few at a time; more in a little landslide
    const slide = actE(b, Act.Settle, 0.1);
    c.fillStyle = "rgba(228,200,146,0.7)";
    const n = 4 + Math.round(slide * 8);
    for (let k = 0; k < n; k++) {
      const per = 2.6 + (k % 3) * 0.9, q = ((t + k * 1.37) % per) / per, a = k * 2.39 + Math.floor((t + k * 1.37) / per) * 1.1;
      const from = slide > 0 && k >= 4 ? 0.98 : 0.95, rr = r * (from - q * (from - 0.18)), gx = x + Math.cos(a) * rr, gy = y + r * 0.1 * q + Math.sin(a) * rr * 0.7;
      c.globalAlpha = K.ga * (q < 0.1 ? q * 10 : q > 0.85 ? (1 - q) / 0.15 : 1); c.beginPath(); c.arc(gx, gy, b.sz * 0.015, 0, TAU); c.fill();
    }
    if (slide > 0) {
      // a tongue of loose sand pouring in from one side
      const a = b.seed * 3.1, sx = x + Math.cos(a) * r * 0.9, sy = y + Math.sin(a) * r * 0.65, ex = x + Math.cos(a) * r * (0.9 - 0.6 * slide), ey = y + r * 0.05 + Math.sin(a) * r * 0.65 * (1 - 0.6 * slide);
      c.globalAlpha = K.ga * 0.35 * slide; c.strokeStyle = "rgba(236,210,160,1)"; c.lineWidth = hair(r * 0.14); c.lineCap = "round"; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
    }
    c.globalAlpha = K.ga;
  }
  c.restore();
}

/** A scrap of papyrus, moth-eaten, a few strokes of ink on it; a draught lifts a corner now and then. */
function scrap(c: C, b: Bug) {
  const P = b.pal, t = K.now + b.seed, w = b.sz * 1.6 * b.by, ink = P.ink;
  // a corner lifts in the draught; it twitches when its tenant goes under
  const draught = Math.pow(Math.max(0, Math.sin(t * 0.31)), 12) * 0.9 + Math.pow(Math.max(0, Math.sin(t * 0.83 + 1)), 30) * 0.5;
  const under = b.mode === M.Hidden && b.alpha < 0.5 ? Math.max(0, Math.sin(t * 9)) * Math.pow(Math.max(0, Math.sin(t * 0.7)), 6) : 0;
  const lift = (draught + under * 0.5) * w * 0.22;
  frame(c, b.hx, b.hy, b.bx, w);
  const L = lift / w;
  // its shadow shows only where it lifts
  if (L > 0.01) { c.fillStyle = "rgba(0,0,0,0.18)"; c.beginPath(); c.moveTo(0.55, -0.82); c.lineTo(1.1, -0.5); c.lineTo(0.9, 0); c.closePath(); c.fill(); }
  c.fillStyle = ink ? P.a : "rgba(204,176,124,0.92)"; c.beginPath();
  for (let i = 0; i < SCRAP.length; i++) {
    let [px, py] = SCRAP[i];
    if (i === 4) { px -= L * 0.6; py -= L * 1.4; } else if (i === 3 || i === 5) { px -= L * 0.2; py -= L * 0.5; }
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fill();
  if (!ink) {
    // the weave: strips one way, strips across
    c.strokeStyle = "rgba(150,118,70,0.35)"; c.lineWidth = hair(0.035 / 1, 0.5); c.beginPath();
    for (let k = -3; k <= 3; k++) { c.moveTo(-0.85, k * 0.2); c.lineTo(0.88, k * 0.2 + 0.02); }
    c.stroke();
    c.strokeStyle = "rgba(244,224,180,0.25)"; c.beginPath(); for (let k = -4; k <= 4; k++) { c.moveTo(k * 0.2, -0.6); c.lineTo(k * 0.2 + 0.03, 0.55); } c.stroke();
    // a few faded strokes of a scribe's hand
    c.strokeStyle = "rgba(48,30,18,0.5)"; c.lineWidth = hair(0.05, 0.5); c.beginPath();
    c.moveTo(-0.6, -0.3); c.quadraticCurveTo(-0.5, -0.45, -0.4, -0.28); c.moveTo(-0.3, -0.38); c.lineTo(-0.28, -0.18);
    c.moveTo(-0.15, -0.32); c.quadraticCurveTo(0, -0.22, 0.1, -0.36); c.moveTo(-0.55, 0.12); c.lineTo(-0.2, 0.1); c.moveTo(0.05, 0.05); c.quadraticCurveTo(0.12, 0.25, 0.25, 0.08);
    c.stroke();
    // where the moths have been
    c.fillStyle = "rgba(46,28,12,0.55)";
    c.beginPath(); c.ellipse(0.42, 0.22, 0.13, 0.09, 0.4, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(0.62, 0.36, 0.06, 0.05, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(-0.7, 0.5, 0.08, 0.05, -0.3, 0, TAU); c.fill();
    // the lifted corner shows its paler underside
    if (L > 0.01) { c.fillStyle = "rgba(236,214,170,0.9)"; c.beginPath(); c.moveTo(0.55 - L * 0.2, -0.82 - L * 0.5); c.lineTo(1 - L * 0.6, -0.55 - L * 1.4); c.lineTo(0.86 - L * 0.2, -0.05 - L * 0.5); c.quadraticCurveTo(0.8, -0.4, 0.55 - L * 0.2, -0.82 - L * 0.5); c.fill(); }
  }
  c.restore();
}

// ------------------------------------------------------------------ drawings

export function drawKin(c: C, b: Bug) {
  switch (b.kind) {
    case "mantis": mantis(c, b); break;
    case "antlion": antlion(c, b); break;
    case "solifuge": solifuge(c, b); break;
    case "millipede": millipede(c, b); break;
    case "bat": bat(c, b); break;
    case "toad": toad(c, b); break;
    case "silverfish": silverfish(c, b); break;
    case "nutcrab": nutcrab(c, b); break;
    case "prismite": prismite(c, b); break;
    case "reeler": reeler(c, b); break;
  }
}

/** A dot of light, added to what is there. */
function spark(c: C, x: number, y: number, r: number, g: string, a: number, ink: boolean) {
  if (ink || a <= 0.01) return;
  const o = c.globalCompositeOperation, ga = c.globalAlpha; c.globalCompositeOperation = "lighter";
  c.globalAlpha = ga * Math.min(1, a) * 0.16; c.fillStyle = `rgb(${g})`; c.beginPath(); c.arc(x, y, r * 3.2, 0, TAU); c.fill();
  c.globalAlpha = ga * Math.min(1, a) * 0.35; c.beginPath(); c.arc(x, y, r * 1.7, 0, TAU); c.fill();
  c.globalAlpha = ga * Math.min(1, a) * 0.9; c.fillStyle = "rgb(240,255,250)"; c.beginPath(); c.arc(x, y, r * 0.7, 0, TAU); c.fill();
  c.globalCompositeOperation = o; c.globalAlpha = ga;
}

// ---- the mantis

const MA_HX = [0.0, -0.06], MA_FX = [0.16, -0.36], MA_R = [0.26, 0.3];
/**
 * A praying mantis, the colour of dry grass. It rocks as it goes, like a leaf in a draught, and turns its head
 * to watch you as nothing else here can. Its arms fold at rest; it grooms them, and once in a while strikes at nothing.
 */
function mantis(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, moving = clamp(b.v / 0.03);
  const threat = actE(b, Act.Threat, 0.12), groom = actE(b, Act.Groom), peer = actE(b, Act.Peer);
  const sp = b.act === Act.Strike ? actP(b) : 0, strike = sp > 0 ? Math.sin(Math.min(1, sp * 2.2) * Math.PI) : 0;
  // the rocking: slow at rest, a jerky to-and-fro as it walks
  const rock = Math.sin(t * 1.5) * 0.025 * (1 - threat) + Math.sin(b.ph * 0.5) * 0.06 * moving;
  shadow(c, b.x + sz * 0.04, b.y + sz * 0.07, sz * 0.5, sz * 0.09, 0.18);
  const ca = Math.cos(b.a), sa = Math.sin(b.a);
  frame(c, b.x - sa * rock * sz, b.y + ca * rock * sz, b.a, sz);
  c.lineCap = "round"; c.lineJoin = "round";
  // walking legs: long and fine, the hind pair far back
  c.strokeStyle = P.b; c.lineWidth = hair(0.022); c.beginPath(); legPairs(c, 2, MA_HX, 0.025, MA_FX, MA_R, 0.07, b.ph, moving, 0.08, 0, 0.04); c.stroke();
  // the wings, spread in display: a fan each side with a dark eye on it
  if (threat > 0.02) {
    for (let s = -1; s <= 1; s += 2) {
      c.fillStyle = P.c; c.globalAlpha = K.ga * 0.75 * threat; c.beginPath(); c.moveTo(-0.02, 0);
      c.quadraticCurveTo(-0.1, s * 0.42 * threat, -0.38, s * 0.36 * threat); c.quadraticCurveTo(-0.5, s * 0.12 * threat, -0.42, 0); c.closePath(); c.fill();
      if (!P.ink) { c.globalAlpha = K.ga * threat; c.fillStyle = P.d; c.beginPath(); c.ellipse(-0.24, s * 0.2 * threat, 0.06, 0.045 * threat + 0.005, 0, 0, TAU); c.fill(); c.fillStyle = P.c; c.beginPath(); c.arc(-0.23, s * 0.19 * threat, 0.015, 0, TAU); c.fill(); }
    }
    c.globalAlpha = K.ga;
  }
  // the long abdomen under its folded wings; in display it curls up
  const curl = threat * 0.06;
  c.fillStyle = P.a; c.beginPath(); c.moveTo(-0.02, -0.06); c.quadraticCurveTo(-0.28, -0.1, -0.52, -0.02 - curl); c.quadraticCurveTo(-0.55, 0.02 - curl, -0.5, 0.03 - curl); c.quadraticCurveTo(-0.28, 0.1, -0.02, 0.06); c.closePath(); c.fill();
  if (!P.ink) {
    c.fillStyle = P.c; c.globalAlpha = K.ga * 0.4 * (1 - threat); c.beginPath(); c.moveTo(-0.02, -0.03); c.quadraticCurveTo(-0.3, -0.07, -0.48, 0); c.quadraticCurveTo(-0.3, 0.02, -0.02, 0.01); c.fill(); c.globalAlpha = K.ga;
    c.strokeStyle = P.b; c.globalAlpha = K.ga * 0.5; c.lineWidth = hair(0.012); c.beginPath(); c.moveTo(-0.04, 0); c.lineTo(-0.46, -0.01 - curl * 0.5); c.stroke(); c.globalAlpha = K.ga;
  }
  // the thorax: a long stalk
  c.fillStyle = P.a; c.beginPath(); c.moveTo(0.0, -0.04); c.lineTo(0.3, -0.022); c.lineTo(0.3, 0.022); c.lineTo(0.0, 0.04); c.closePath(); c.fill();
  // the arms: folded under the chin; one up to the mouth to be cleaned; both shot out in a strike; wide in display
  c.strokeStyle = P.a; c.lineWidth = hair(0.032);
  for (let s = -1; s <= 1; s += 2) {
    const g = groom * clamp((s > 0 ? Math.sin(t * 0.9) : -Math.sin(t * 0.9)) * 3) * (0.8 + 0.2 * Math.sin(t * 11));
    const out = Math.max(strike, threat * 0.6);
    const kx = 0.4 + out * 0.18 + g * 0.06, ky = s * (0.07 + threat * 0.22 + g * 0.08), fx = 0.3 + out * 0.42 + g * 0.1, fy = s * (0.05 + threat * 0.3 - g * 0.05);
    c.beginPath(); c.moveTo(0.27, s * 0.02); c.lineTo(kx, ky); c.lineTo(fx, fy); c.stroke();
    if (!P.ink) { c.strokeStyle = P.b; c.lineWidth = hair(0.012); c.beginPath(); for (let k = 1; k < 4; k++) { const u = k / 4, px = kx + (fx - kx) * u, py = ky + (fy - ky) * u; c.moveTo(px, py); c.lineTo(px + 0.01, py - s * 0.025); } c.stroke(); c.strokeStyle = P.a; c.lineWidth = hair(0.032); }
  }
  // the head: a triangle that swivels to look at what moves, tilting side to side when it peers
  c.save(); c.translate(0.31, 0); c.rotate(b.look * 1.3 + peer * Math.sin(t * 5) * 0.35 + groom * clamp(Math.sin(t * 0.9) * 3) * 0.3 - groom * clamp(-Math.sin(t * 0.9) * 3) * 0.3);
  c.fillStyle = P.a; c.beginPath(); c.moveTo(0.07, 0); c.lineTo(-0.005, -0.06); c.lineTo(-0.02, 0); c.lineTo(-0.005, 0.06); c.closePath(); c.fill();
  c.fillStyle = P.ink ? P.e : P.c; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(0.0, s * 0.055, 0.022, 0.02, 0, 0, TAU); c.fill(); }
  if (!P.ink) { c.fillStyle = "#1c140a"; for (const s of [-1, 1]) { c.beginPath(); c.arc(0.006, s * 0.053, 0.007, 0, TAU); c.fill(); } }
  c.strokeStyle = P.b; c.lineWidth = hair(0.008); c.beginPath(); const aw = Math.sin(t * 3.1) * 0.04;
  for (const s of [-1, 1]) { c.moveTo(0.03, s * 0.02); c.quadraticCurveTo(0.16, s * (0.06 + aw), 0.3, s * (0.14 - aw)); }
  c.stroke();
  c.restore();
  c.restore();
}

// ---- the antlion: only its jaws, in the bottom of its pit

function antlion(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, x = b.bx, y = b.by + sz * 0.1;
  const jaws = actE(b, Act.Jaws, 0.2), flick = b.act === Act.Flick ? actP(b) : 0, show = clamp((0.25 + jaws * 0.75 + (flick > 0 ? 0.4 : 0)) * (1 - b.fear));
  // sand flung up and out of the pit, in little arcs
  if (flick > 0 && !P.ink) {
    c.fillStyle = "rgba(232,206,152,0.9)";
    for (let k = 0; k < 6; k++) {
      const q = (flick * 2.5 + k * 0.17) % 1, a = b.a + Math.PI + (k - 2.5) * 0.4, d = sz * (0.1 + q * 1.1);
      c.globalAlpha = K.ga * (1 - q); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 - Math.sin(q * Math.PI) * sz * 0.5 * K.up, sz * 0.022, 0, TAU); c.fill();
    }
    c.globalAlpha = K.ga;
  }
  if (show < 0.02) return;
  // two sickle jaws, toothed, opening and closing slowly
  const open = 0.35 + 0.3 * Math.sin(t * 0.9) + jaws * 0.25 * Math.sin(t * 6);
  frame(c, x, y, b.a, sz);
  c.globalAlpha = K.ga * show;
  c.fillStyle = P.b; c.beginPath(); c.ellipse(0, 0, 0.07, 0.06, 0, 0, TAU); c.fill();
  c.strokeStyle = P.a; c.lineWidth = hair(0.03); c.lineCap = "round"; c.beginPath();
  for (const s of [-1, 1]) {
    const a0 = s * (0.35 + open * 0.5), r = 0.2 * show + 0.05;
    c.moveTo(0.03, s * 0.03); c.quadraticCurveTo(0.03 + Math.cos(a0) * r, s * 0.03 + Math.sin(a0) * r, 0.05 + Math.cos(a0 * 0.3) * r * 1.2, s * 0.01 + Math.sin(a0 * 0.3) * r * 0.5);
  }
  c.stroke();
  if (!P.ink) { c.strokeStyle = P.b; c.lineWidth = hair(0.012); c.beginPath(); for (const s of [-1, 1]) { const a0 = s * (0.35 + open * 0.5), r = 0.2 * show + 0.05; for (let k = 1; k < 3; k++) { const u = k / 3, px = 0.03 + Math.cos(a0) * r * u * 1.1, py = s * 0.03 + Math.sin(a0) * r * u; c.moveTo(px, py); c.lineTo(px + 0.02, py - s * 0.02); } } c.stroke(); }
  c.globalAlpha = K.ga;
  c.restore();
}

// ---- the solifuge

const SO_HX = [0.06, 0.0, -0.06], SO_FX = [0.26, -0.06, -0.38], SO_R = [0.42, 0.46, 0.42];
/**
 * A camel spider: all jaws and legs, the colour of the sand. It runs flat out, stops dead, and stands there with its
 * long palps feeling the ground ahead; it digs with its jaws, flinging sand back between its legs.
 */
function solifuge(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, moving = clamp(b.v / 0.08), dig = actE(b, Act.Dig, 0.1), palps = actE(b, Act.Palps, 0.1);
  shadow(c, b.x + sz * 0.05, b.y + sz * 0.09, sz * 0.48, sz * 0.22, 0.2);
  if (dig > 0 && !P.ink) {
    // sand thrown back behind it
    const ca = Math.cos(b.a), sa = Math.sin(b.a); c.fillStyle = "rgba(232,206,152,0.85)";
    for (let k = 0; k < 5; k++) { const q = (t * 2.8 + k * 0.21) % 1, side = (k - 2) * 0.12, d = sz * (0.2 + q * 0.6); c.globalAlpha = K.ga * dig * (1 - q); c.beginPath(); c.arc(b.x - ca * d - sa * side * sz, b.y - sa * d + ca * side * sz - Math.sin(q * Math.PI) * sz * 0.2 * K.up, sz * 0.018, 0, TAU); c.fill(); }
    c.globalAlpha = K.ga;
  }
  frame(c, b.x, b.y, b.a, sz);
  c.lineCap = "round"; c.lineJoin = "round";
  // three pairs of running legs, and the first pair, thinner, held up and out like feelers
  c.strokeStyle = P.b; c.lineWidth = hair(0.03); c.beginPath(); legPairs(c, 3, SO_HX, 0.06, SO_FX, SO_R, 0.1, b.ph, moving + dig * 0.4, 0.09, 0, 0.06); c.stroke();
  c.lineWidth = hair(0.02); c.beginPath(); for (const s of [-1, 1]) { const w = Math.sin(t * 4 + s) * 0.04; c.moveTo(0.1, s * 0.06); c.lineTo(0.3, s * (0.26 + w)); c.lineTo(0.5, s * (0.3 + w)); } c.stroke();
  // the palps: thick, long, reaching ahead and tapping the ground in turn
  c.strokeStyle = P.a; c.lineWidth = hair(0.045);
  for (const s of [-1, 1]) {
    const tap = palps * Math.max(0, Math.sin(t * 9 + (s > 0 ? Math.PI : 0))), fx = 0.62 - tap * 0.08 + moving * Math.sin(b.ph + s) * 0.05, fy = s * (0.16 + tap * 0.02);
    c.beginPath(); c.moveTo(0.16, s * 0.07); c.lineTo(0.42, s * 0.2); c.lineTo(fx, fy); c.stroke();
    if (!P.ink) { c.fillStyle = P.c; c.beginPath(); c.arc(fx, fy, 0.03, 0, TAU); c.fill(); }
  }
  // the abdomen, soft and furred; the head, big and humped
  c.fillStyle = P.a; c.beginPath(); c.ellipse(-0.2, 0, 0.22, 0.13, 0, 0, TAU); c.fill();
  if (!P.ink) { c.strokeStyle = P.b; c.globalAlpha = K.ga * 0.5; c.lineWidth = hair(0.012); c.beginPath(); for (let k = 0; k < 5; k++) { const x = -0.06 - k * 0.07; c.moveTo(x, -0.12 + k * 0.012); c.quadraticCurveTo(x - 0.02, 0, x, 0.12 - k * 0.012); } c.stroke(); c.globalAlpha = K.ga; }
  if (!P.ink) { c.strokeStyle = P.c; c.globalAlpha = K.ga * 0.45; c.lineWidth = hair(0.008); c.beginPath(); for (let k = 0; k < 12; k++) { const th = (k / 12) * TAU, ex = -0.2 + Math.cos(th) * 0.22, ey = Math.sin(th) * 0.13; c.moveTo(ex, ey); c.lineTo(ex + Math.cos(th) * 0.04, ey + Math.sin(th) * 0.04); } c.stroke(); c.globalAlpha = K.ga; }
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0.1, 0, 0.12, 0.11, 0, 0, TAU); c.fill();
  // the jaws: two great pincers stacked ahead of the head, working when it digs
  for (const s of [-1, 1]) {
    const w = dig * Math.sin(t * 14 + (s > 0 ? Math.PI : 0)) * 0.05;
    c.fillStyle = P.c; c.beginPath(); c.moveTo(0.16, s * 0.07); c.quadraticCurveTo(0.3 + w, s * 0.08, 0.38 + w, s * 0.02); c.quadraticCurveTo(0.3 + w, s * 0.01, 0.17, s * 0.015); c.closePath(); c.fill();
    if (!P.ink) { c.strokeStyle = P.b; c.lineWidth = hair(0.012); c.beginPath(); c.moveTo(0.22 + w, s * 0.035); c.lineTo(0.36 + w, s * 0.025); c.stroke(); }
  }
  if (!P.ink) { c.fillStyle = "#1a1008"; c.beginPath(); c.arc(0.17, -0.015, 0.012, 0, TAU); c.arc(0.17, 0.015, 0.012, 0, TAU); c.fill(); }
  c.restore();
}

// ---- the millipede

const MIL_N = 20;
/** A millipede, dark and glossy and slow, its legs a ripple down both sides. Frightened, it rolls itself into a tight coil and waits. */
function millipede(c: C, b: Bug) {
  const N = MIL_N, P = b.pal, sz = b.sz, t = K.now + b.seed, moving = clamp(b.v / 0.02), curl = ease(b.dance), lift = actE(b, Act.Lift, 0.25), feel = actE(b, Act.Feel);
  b.spine!.sample(b.x, b.y, N);
  if (curl > 0.001) {
    // a spiral, head in the middle, wound around a point a third of the way down the body
    const cx = SX[6], cy = SY[6], seg = sz / (N - 1), r0 = sz * 0.035;
    let th = b.a + Math.PI, r = r0;
    for (let i = 0; i < N; i++) {
      const px = cx + Math.cos(th) * r, py = cy + Math.sin(th) * r * 0.9;
      SX[i] += (px - SX[i]) * curl; SY[i] += (py - SY[i]) * curl;
      th -= seg / Math.max(r, sz * 0.02); r = r0 + (i + 1) * sz * 0.0075;
    }
  }
  if (lift > 0) for (let i = 0; i < 5; i++) SY[i] -= sz * 0.06 * lift * (1 - i / 5) * K.up;
  c.fillStyle = "rgba(0,0,0,0.2)"; c.save(); c.translate(sz * 0.015, sz * 0.025); tube(c, N, sz * 0.075, () => 1); c.restore();
  // legs: two pairs to a segment, short and pale, rippling back to front in waves; tucked in when it coils
  const legL = sz * 0.05 * (1 - curl);
  if (legL > sz * 0.005) {
    c.strokeStyle = P.c; c.lineWidth = hair(sz * 0.006, 0.5); c.beginPath();
    for (let i = 2; i < N - 1; i++) for (let j = 0; j < 2; j++) {
      const ang = normal(i, N), ca = Math.cos(ang), sa = Math.sin(ang), wv = Math.sin(b.ph * 2.2 - (i * 2 + j) * 0.55 + (feel ? t * 3 : 0) * 0) * sz * 0.018 * (moving * 0.8 + 0.2);
      const ox = ca * j * sz * 0.022 - ca * sz * 0.011, oy = sa * j * sz * 0.022 - sa * sz * 0.011;
      for (let s = -1; s <= 1; s += 2) { const hx = SX[i] + ox + NX * s * sz * 0.03, hy = SY[i] + oy + NY * s * sz * 0.03; c.moveTo(hx, hy); c.lineTo(hx + NX * s * legL + ca * wv, hy + NY * s * legL + sa * wv); }
    }
    c.stroke();
  }
  c.fillStyle = P.a; tube(c, N, sz * 0.075, (u) => (u < 0.05 ? 0.85 : u > 0.92 ? 1 - (u - 0.92) * 6 : 1));
  if (!P.ink) {
    c.strokeStyle = P.b; c.lineWidth = hair(sz * 0.01); c.beginPath();
    for (let i = 1; i < N - 1; i++) { normal(i, N); const r = sz * 0.036, mx = (SX[i] + SX[i + 1]) / 2, my = (SY[i] + SY[i + 1]) / 2; c.moveTo(mx + NX * r, my + NY * r); c.lineTo(mx - NX * r, my - NY * r); }
    c.stroke();
    // the gloss along its back
    c.strokeStyle = P.c; c.globalAlpha = K.ga * 0.45; c.lineWidth = hair(sz * 0.012); c.beginPath();
    for (let i = 1; i < N - 2; i++) { normal(i, N); const px = SX[i] - NX * sz * 0.012 - sz * 0.006, py = SY[i] - NY * sz * 0.012 - sz * 0.01; i === 1 ? c.moveTo(px, py) : c.lineTo(px, py); }
    c.stroke(); c.globalAlpha = K.ga;
  }
  // the head and its short feelers, tapping the ground as it goes
  const ha = Math.atan2(SY[0] - SY[1], SX[0] - SX[1]);
  frame(c, SX[0], SY[0], ha, sz);
  c.fillStyle = P.b; c.beginPath(); c.ellipse(0.01, 0, 0.035, 0.036, 0, 0, TAU); c.fill();
  if (curl < 0.6) {
    c.strokeStyle = P.c; c.lineWidth = hair(0.008); c.beginPath();
    for (const s of [-1, 1]) { const tap = Math.max(0, Math.sin(t * (feel ? 9 : 4) + (s > 0 ? 1.6 : 0))) * (0.02 + feel * 0.03); c.moveTo(0.03, s * 0.02); c.quadraticCurveTo(0.07, s * 0.05, 0.1 - tap, s * (0.05 + tap)); }
    c.stroke();
  }
  c.restore();
}

// ---- the bat

/**
 * A tomb bat, hung by its feet from the edge of a wall: a small folded bundle of leather and fur. It stretches a wing
 * now and then, shivers, licks its fur, turns its head; startled, it drops and flies a loop over the room and comes back.
 */
function bat(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed;
  if (b.mode === M.Walk) { batFlying(c, b); return; }
  const stretch = actE(b, Act.Stretch, 0.25), shiver = actE(b, Act.Shiver, 0.1), groom = actE(b, Act.Groom, 0.2), peer = actE(b, Act.Peer, 0.2);
  const ws = Math.floor(b.seed * 7) % 2 ? 1 : -1;           // which wing it stretches
  const sway = Math.sin(t * 0.7) * 0.02 + shiver * Math.sin(t * 47) * 0.02;
  c.save(); c.translate(b.x, b.y + sz * 0.05); c.scale(sz, sz); c.rotate(sway);
  // its feet on the edge
  c.strokeStyle = P.b; c.lineWidth = hair(0.04); c.lineCap = "round"; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * 0.05, 0.12); c.lineTo(s * 0.06, 0.0); c.lineTo(s * 0.03, -0.03); } c.stroke();
  // a stretched wing: the arm out and the long fingers fanned, the skin between
  if (stretch > 0.02) {
    const e = stretch, wx = ws * (0.12 + 0.3 * e), wy = 0.22 - 0.06 * e, L = 0.08 + 0.4 * e;
    // three fingers from the wrist, fanned out and down; the skin scalloped between them, and back to the leg
    for (let k = 0; k < 3; k++) { const f = (1.9 - k * 0.65) * e + 0.15 * (1 - e); FX[k] = wx + ws * Math.sin(f) * L * (k === 0 ? 0.8 : 1); FY[k] = wy + Math.cos(f) * L * (k === 0 ? 0.8 : 1); }
    c.fillStyle = P.b; c.globalAlpha = K.ga * (P.ink ? 1 : 0.92); c.beginPath(); c.moveTo(ws * 0.1, 0.2); c.lineTo(wx, wy); c.lineTo(FX[0], FY[0]);
    for (let k = 1; k < 3; k++) c.quadraticCurveTo((FX[k - 1] + FX[k]) / 2 * 0.8 + wx * 0.2, (FY[k - 1] + FY[k]) / 2 * 0.8 + wy * 0.2, FX[k], FY[k]);
    c.quadraticCurveTo((FX[2] + ws * 0.08) / 2 + ws * 0.04, (FY[2] + 0.62) / 2 - 0.04, ws * 0.08, 0.62); c.closePath(); c.fill(); c.globalAlpha = K.ga;
    c.strokeStyle = P.a; c.lineWidth = hair(0.028); c.beginPath(); c.moveTo(ws * 0.1, 0.2); c.lineTo(wx, wy);
    for (let k = 0; k < 3; k++) { c.moveTo(wx, wy); c.lineTo(FX[k], FY[k]); }
    c.stroke();
  }
  // the folded wings wrapped round it, the thumbs' little hooks at the shoulders
  c.fillStyle = P.b; c.beginPath(); c.moveTo(0, 0.1); c.quadraticCurveTo(0.24, 0.24, 0.17, 0.62); c.quadraticCurveTo(0.06, 0.78, 0, 0.74); c.quadraticCurveTo(-0.06, 0.78, -0.17, 0.62); c.quadraticCurveTo(-0.24, 0.24, 0, 0.1); c.fill();
  // fur showing between them
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0, 0.42 - groom * 0.04, 0.09, 0.26, 0, 0, TAU); c.fill();
  if (!P.ink) {
    c.strokeStyle = P.c; c.globalAlpha = K.ga * 0.5; c.lineWidth = hair(0.015); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * 0.17, 0.26); c.quadraticCurveTo(s * 0.2, 0.42, s * 0.15, 0.6); } c.stroke(); c.globalAlpha = K.ga;
    c.strokeStyle = P.a; c.lineWidth = hair(0.025); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * 0.16, 0.2); c.lineTo(s * 0.2, 0.15); } c.stroke();
  }
  // the head, at the bottom, ears down; it turns, and tucks up to lick its fur
  const turn = peer * Math.sin(t * 2.2) * 0.12 + Math.sin(t * 0.4) * 0.03, hy = 0.76 - groom * (0.1 + Math.sin(t * 6) * 0.02);
  c.fillStyle = P.a; c.beginPath(); c.ellipse(turn, hy, 0.1, 0.09, 0, 0, TAU); c.fill();
  c.beginPath(); for (const s of [-1, 1]) { c.moveTo(turn + s * 0.03, hy + 0.04); c.lineTo(turn + s * 0.1 + turn * 0.3, hy + 0.2); c.lineTo(turn + s * 0.09, hy + 0.03); } c.fill();
  if (!P.ink) {
    c.fillStyle = "rgba(255,230,200,0.75)"; for (const s of [-1, 1]) { c.beginPath(); c.arc(turn * 1.4 + s * 0.04, hy - 0.01, 0.014 * blinkOf(t, b.seed, 5.1), 0, TAU); c.fill(); }
    if (groom > 0.3 && Math.sin(t * 6) > 0) { c.fillStyle = "#b85a62"; c.beginPath(); c.ellipse(turn, hy - 0.08, 0.02, 0.03, 0, 0, TAU); c.fill(); }
  }
  c.restore();
}
const FX = [0, 0, 0], FY = [0, 0, 0];
function batFlying(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, flap = Math.sin(t * 19), z = b.z;
  shadow(c, b.x, b.y + sz * 0.2, sz * 0.4 * (1 - z * 0.5), sz * 0.12, 0.12 * (1 - z));
  frame(c, b.x, b.y - z * K.up, b.a, sz);
  const span = 0.75 * (0.55 + 0.45 * flap), back = 0.1 * flap;
  c.fillStyle = P.b;
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(0.1, s * 0.05); c.lineTo(0.05 - back, s * span * 0.6); c.lineTo(-0.05 - back, s * span);
    c.quadraticCurveTo(-0.12, s * span * 0.75, -0.2, s * span * 0.7); c.quadraticCurveTo(-0.17, s * span * 0.45, -0.25, s * span * 0.35); c.quadraticCurveTo(-0.18, s * 0.2, -0.12, s * 0.05); c.closePath(); c.fill();
  }
  c.fillStyle = P.a; c.beginPath(); c.ellipse(-0.02, 0, 0.16, 0.08, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(0.15, 0, 0.06, 0, TAU); c.fill();
  c.beginPath(); for (const s of [-1, 1]) { c.moveTo(0.16, s * 0.02); c.lineTo(0.24, s * 0.07); c.lineTo(0.15, s * 0.055); } c.fill();
  c.restore();
}

// ---- the toad

const WARTS: [number, number, number][] = [[-0.12, -0.14, 0.03], [0.02, 0.16, 0.025], [-0.2, 0.08, 0.035], [0.08, -0.1, 0.02], [-0.05, 0.02, 0.03], [-0.25, -0.05, 0.025], [0.12, 0.12, 0.02], [-0.15, 0.18, 0.02], [0.0, -0.2, 0.022]];
/**
 * A desert toad: squat, lumpy, the colour of dried mud, with heavy gold eyes. It sits for a long while, its throat
 * going; blinks by pulling its eyes down into its head; snaps at something too small to see; shuffles itself backward
 * into the sand. Then a hop or three.
 */
function toad(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, z = b.z, air = b.vz > 0, bury = b.bury;
  const throat = actE(b, Act.Throat, 0.1), blink = Math.max(actE(b, Act.Blink, 0.3), 1 - blinkOf(t, b.seed, 6.3));
  const sn = b.act === Act.Snap ? actP(b) : 0, tongueL = sn > 0 ? Math.sin(sn * Math.PI) : 0;
  shadow(c, b.x + sz * 0.03, b.y + sz * 0.05, sz * 0.38 / (1 + z * 5), sz * 0.2 / (1 + z * 5), 0.18);
  if (bury > 0.02 && !P.ink) { c.fillStyle = `rgba(96,66,32,${0.2 * bury})`; c.beginPath(); c.ellipse(b.x, b.y, sz * 0.48, sz * 0.32, b.a, 0, TAU); c.fill(); }
  frame(c, b.x, b.y - z * K.up, b.a, sz);
  c.globalAlpha = K.ga * (1 - bury * 0.35);
  // the hind legs: great thighs folded along its sides, the feet forward by its middle; kicked out straight as it hops
  const kick = air ? Math.sin(b.vz * Math.PI) : 0;
  c.fillStyle = P.a; c.strokeStyle = P.a;
  for (const s of [-1, 1]) {
    const fx = -0.02 - kick * 0.62, fy = s * (0.31 - kick * 0.14);
    c.beginPath(); c.moveTo(-0.24, s * 0.1);
    c.quadraticCurveTo(-0.34 - kick * 0.2, s * (0.3 - kick * 0.1), -0.2 - kick * 0.35, s * (0.3 - kick * 0.1));
    c.quadraticCurveTo(-0.1 - kick * 0.4, s * (0.32 - kick * 0.13), fx, fy);
    c.quadraticCurveTo(-0.08, s * 0.2, -0.04, s * 0.14); c.closePath(); c.fill();
    c.lineWidth = hair(0.026); c.beginPath(); for (let k = -1; k <= 1; k++) { const a = (kick > 0.3 ? Math.PI : 0.2 * s) + k * 0.45 * s; c.moveTo(fx, fy); c.lineTo(fx + Math.cos(a) * 0.08, fy + Math.sin(a) * 0.08 + s * 0.015); } c.stroke();
    // the forelegs, braced, toes spread
    const hx = 0.24 + kick * 0.1, hy = s * 0.25;
    c.lineWidth = hair(0.05); c.beginPath(); c.moveTo(0.13, s * 0.12); c.lineTo(hx, hy); c.stroke();
    c.lineWidth = hair(0.02); c.beginPath(); for (let k = -1; k <= 1; k++) { const a = s * (0.9 + k * 0.5); c.moveTo(hx, hy); c.lineTo(hx + Math.cos(a) * 0.05, hy + Math.sin(a) * 0.05); } c.stroke();
  }
  // the body: a heap of a thing, broad behind
  c.beginPath(); c.ellipse(-0.04, 0, 0.3, 0.25, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(0.2, 0, 0.16, 0.19, 0, 0, TAU); c.fill();
  // the throat, pumping: pale under the chin
  const pump = (0.5 + 0.5 * Math.sin(t * (throat ? 11 : 4.5))) * (0.3 + throat * 0.7);
  if (!P.ink) { c.fillStyle = P.c; c.globalAlpha = K.ga * (1 - bury * 0.35) * 0.5; c.beginPath(); c.ellipse(0.32, 0, 0.05 + pump * 0.03, 0.09 + pump * 0.02, 0, 0, TAU); c.fill(); c.globalAlpha = K.ga * (1 - bury * 0.35); }
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0.27, 0, 0.09, 0.13, 0, 0, TAU); c.fill();
  if (!P.ink) {
    // warts, and the two long glands behind the eyes
    for (const [wx, wy, wr] of WARTS) { c.fillStyle = P.b; c.beginPath(); c.arc(wx, wy, wr, 0, TAU); c.fill(); c.fillStyle = P.c; c.beginPath(); c.arc(wx - wr * 0.3, wy - wr * 0.3, wr * 0.4, 0, TAU); c.fill(); }
    c.fillStyle = P.b; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(0.08, s * 0.12, 0.08, 0.035, s * 0.25, 0, TAU); c.fill(); }
    c.strokeStyle = P.b; c.lineWidth = hair(0.012); c.beginPath(); c.moveTo(0.33, -0.09); c.quadraticCurveTo(0.375, 0, 0.33, 0.09); c.stroke();
  }
  // the eyes: heavy-lidded gold; a blink sinks them into the head
  for (const s of [-1, 1]) {
    const r = 0.055 * (1 - blink * 0.5);
    c.fillStyle = P.a; c.beginPath(); c.arc(0.22, s * 0.11, 0.065, 0, TAU); c.fill();
    if (blink < 0.85) {
      c.fillStyle = P.ink ? P.e : P.d; c.beginPath(); c.arc(0.23, s * 0.11, r, 0, TAU); c.fill();
      if (!P.ink) { c.fillStyle = "#140c04"; c.beginPath(); c.ellipse(0.23, s * 0.11, r * 0.75, r * 0.3, Math.PI / 2, 0, TAU); c.fill(); c.fillStyle = "rgba(255,248,220,0.8)"; c.beginPath(); c.arc(0.21, s * 0.1 - 0.02, r * 0.22, 0, TAU); c.fill(); }
      c.fillStyle = P.b; c.beginPath(); c.ellipse(0.22, s * 0.11, 0.066, 0.03, Math.PI / 2, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2); c.fill();
    }
  }
  c.globalAlpha = K.ga;
  // sand on its back where it has dug in
  if (bury > 0.05 && !P.ink) { c.fillStyle = "rgba(226,198,142,0.85)"; for (let k = 0; k < 9; k++) { c.globalAlpha = K.ga * clamp(bury * 2 - k * 0.12); c.beginPath(); c.arc(-0.25 + ((k * 37) % 9) * 0.05, ((k * 53) % 7 - 3) * 0.06, 0.025, 0, TAU); c.fill(); } c.globalAlpha = K.ga; }
  // the tongue: there and gone
  if (tongueL > 0) { c.strokeStyle = P.ink ? P.a : "#c25a5a"; c.lineWidth = hair(0.04); c.beginPath(); c.moveTo(0.36, 0); c.lineTo(0.36 + tongueL * 0.55, Math.sin(b.seed) * 0.08 * tongueL); c.stroke(); c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(0.36 + tongueL * 0.55, Math.sin(b.seed) * 0.08 * tongueL, 0.035, 0, TAU); c.fill(); }
  c.restore();
}

// ---- the silverfish

const SF_N = 9;
/** A silverfish: a quick grey teardrop of scales, three bristles behind and two long feelers ahead, wriggling as it runs. */
function silverfish(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, moving = clamp(b.v / 0.08), feel = actE(b, Act.Feel), groom = actE(b, Act.Groom);
  const ca = Math.cos(b.a), sa = Math.sin(b.a);
  for (let i = 0; i < SF_N; i++) {
    const u = i / (SF_N - 1), w = Math.sin(b.ph * 0.8 - u * 4) * sz * 0.07 * moving * u + Math.sin(t * 2 - u * 3) * sz * 0.01;
    SX[i] = b.x - ca * u * sz * 0.9 - sa * w; SY[i] = b.y - sa * u * sz * 0.9 + ca * w;
  }
  shadow(c, b.x - ca * sz * 0.4 + sz * 0.05, b.y - sa * sz * 0.4 + sz * 0.08, sz * 0.5, sz * 0.18, 0.18);
  // short legs
  c.strokeStyle = P.b; c.lineWidth = hair(sz * 0.018, 0.5); c.lineCap = "round"; c.beginPath();
  for (let i = 1; i < 4; i++) { const ang = normal(i, SF_N), f = step(b.ph + i * 2, 0.5) * sz * 0.06 * moving; for (let s = -1; s <= 1; s += 2) { c.moveTo(SX[i], SY[i]); c.lineTo(SX[i] + NX * s * sz * 0.13 + Math.cos(ang) * f * s, SY[i] + NY * s * sz * 0.13 + Math.sin(ang) * f * s); } }
  c.stroke();
  // the three tail bristles
  const last = SF_N - 1, ta = Math.atan2(SY[last] - SY[last - 1], SX[last] - SX[last - 1]);
  c.beginPath(); for (let k = -1; k <= 1; k++) { const a = ta + k * 0.45 + Math.sin(t * 3 + k) * 0.08; c.moveTo(SX[last], SY[last]); c.lineTo(SX[last] + Math.cos(a) * sz * 0.32, SY[last] + Math.sin(a) * sz * 0.32); } c.lineWidth = hair(sz * 0.012, 0.5); c.stroke();
  c.fillStyle = P.a; tube(c, SF_N, sz * 0.28, (u) => (u < 0.12 ? 0.75 + u * 2 : 1 - Math.pow((u - 0.12) / 0.88, 1.2) * 0.85));
  if (!P.ink) {
    c.strokeStyle = P.b; c.lineWidth = hair(sz * 0.012, 0.5); c.beginPath(); for (let i = 1; i < SF_N - 1; i++) { normal(i, SF_N); const r = sz * 0.12 * (1 - i / SF_N); c.moveTo(SX[i] + NX * r, SY[i] + NY * r); c.lineTo(SX[i] - NX * r, SY[i] - NY * r); } c.stroke();
    c.strokeStyle = P.c; c.globalAlpha = K.ga * 0.6; c.lineWidth = hair(sz * 0.04, 0.5); c.beginPath(); c.moveTo(SX[1] - sz * 0.01, SY[1] - sz * 0.02); for (let i = 2; i < SF_N - 2; i++) c.lineTo(SX[i] - sz * 0.01, SY[i] - sz * 0.02); c.stroke(); c.globalAlpha = K.ga;
  }
  // the feelers: long, always moving; drawn through the jaws to be cleaned
  c.strokeStyle = P.b; c.lineWidth = hair(sz * 0.02, 0.5); c.beginPath();
  for (const s of [-1, 1]) {
    const sw = Math.sin(t * (feel ? 7 : 3) + s) * (0.2 + feel * 0.35), g = groom * (s > 0 ? 1 : 0), a = b.a + s * (0.35 + sw * 0.5) + g * s * 1.6, L = sz * (0.7 - g * 0.4);
    c.moveTo(b.x + ca * sz * 0.05, b.y + sa * sz * 0.05); c.quadraticCurveTo(b.x + Math.cos(b.a + s * 0.2) * L * 0.5, b.y + Math.sin(b.a + s * 0.2) * L * 0.5, b.x + Math.cos(a) * L, b.y + Math.sin(a) * L);
  }
  c.stroke();
}

// ---- the nut-crab

const NC_HX = [0.1, 0.03, -0.04], NC_FX = [0.3, 0.12, -0.12], NC_R = [0.36, 0.42, 0.38];
/**
 * A hermit of the ship: some small soft thing living in a lost hex nut, carrying it about. Frightened, it pulls in and
 * the nut lies there like a nut; then the eyes come first, and then the rest. It taps the deck with its big claw, polishes
 * its house, turns it round to sit better.
 */
function nutcrab(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, moving = clamp(b.v / 0.03), inn = ease(b.dance), out = 1 - inn;
  const tap = actE(b, Act.Tap, 0.1), polish = actE(b, Act.Polish), peek = actE(b, Act.Peek, 0.25), eyesOut = Math.max(0, 1 - inn * 1.6) * (1 - peek * 0.7) + (inn > 0.4 && inn < 0.75 ? 0.6 : 0);
  const reach = Math.max(0, out - peek * 0.6);
  shadow(c, b.x + sz * 0.05, b.y + sz * 0.1, sz * 0.42, sz * 0.24, 0.24);
  // legs and claws, out from under the nut toward the way it faces
  if (reach > 0.02) {
    frame(c, b.x, b.y, b.a, sz);
    c.strokeStyle = P.b; c.lineWidth = hair(0.03); c.lineCap = "round"; c.lineJoin = "round"; c.beginPath();
    const fx = [NC_FX[0] * reach, NC_FX[1] * reach, NC_FX[2] * reach], rr = [NC_R[0] * reach, NC_R[1] * reach, NC_R[2] * reach];
    legPairs(c, 3, NC_HX, 0.08, fx, rr, 0.06, b.ph, moving, 0.07, 0, 0.05); c.stroke();
    // the claws: a big one and a small one
    for (const s of [-1, 1]) {
      const big = s > 0, L = (big ? 0.36 : 0.27) * reach, tp = big ? tap * Math.max(0, Math.sin(t * 16)) * 0.06 : 0, pol = big ? polish * Math.sin(t * 5) * 0.1 : 0;
      const px = 0.2 + L, py = s * (0.12 + pol) - tp * 0;
      c.strokeStyle = P.a; c.lineWidth = hair(big ? 0.06 : 0.045); c.beginPath(); c.moveTo(0.18, s * 0.08); c.lineTo(px - 0.04, py); c.stroke();
      c.fillStyle = P.a; c.beginPath(); c.ellipse(px, py - tp, big ? 0.07 : 0.05, big ? 0.05 : 0.035, s * 0.3, 0, TAU); c.fill();
      if (!P.ink) { c.fillStyle = P.c; c.beginPath(); c.arc(px + 0.02, py - tp - 0.015, 0.015, 0, TAU); c.fill(); }
    }
    c.restore();
    if (tap > 0 && Math.sin(t * 16) < -0.85) { const px = b.x + Math.cos(b.a) * sz * 0.55 - Math.sin(b.a) * sz * 0.12, py = b.y + Math.sin(b.a) * sz * 0.55 + Math.cos(b.a) * sz * 0.12; spark(c, px, py, sz * 0.02, P.g, 0.8, P.ink); }
  }
  // the nut: six flats, a threaded hole, a bevel catching the light; seen a little from above, so it has a side
  const rot = b.ball, R = 0.3, H = 0.09;
  c.save(); c.translate(b.x, b.y - sz * 0.04); c.scale(sz, sz);
  c.fillStyle = P.ink ? P.a : "#5a4c32"; c.beginPath();
  for (let k = 0; k < 6; k++) { const th = rot + (k * TAU) / 6; const px = Math.cos(th) * R, py = Math.sin(th) * R * 0.8; k ? c.lineTo(px, py + H) : c.moveTo(px, py + H); }
  c.closePath(); c.fill();
  c.beginPath(); for (let k = 0; k < 6; k++) { const th = rot + (k * TAU) / 6; const px = Math.cos(th) * R, py = Math.sin(th) * R * 0.8; if (py > -0.05) { c.moveTo(px, py); c.lineTo(px, py + H); } } c.strokeStyle = P.ink ? P.a : "#3a301e"; c.lineWidth = hair(0.012); c.stroke();
  c.fillStyle = P.ink ? P.a : "#9a8456"; c.beginPath();
  for (let k = 0; k < 6; k++) { const th = rot + (k * TAU) / 6; const px = Math.cos(th) * R, py = Math.sin(th) * R * 0.8; k ? c.lineTo(px, py) : c.moveTo(px, py); }
  c.closePath(); c.fill();
  if (!P.ink) {
    c.strokeStyle = "rgba(255,240,200,0.35)"; c.lineWidth = hair(0.02); c.beginPath(); c.ellipse(0, 0, R * 0.86, R * 0.69, 0, Math.PI * 1.05, Math.PI * 1.7); c.stroke();
    // a glint that runs round the rim as it polishes
    if (polish > 0) { const g = t * 2.5; c.strokeStyle = `rgba(255,250,230,${0.7 * polish})`; c.lineWidth = hair(0.03); c.beginPath(); c.ellipse(0, 0, R * 0.9, R * 0.72, 0, g, g + 0.5); c.stroke(); }
  }
  // the hole, and the thread inside it
  c.fillStyle = P.ink ? P.a : "#1a140c"; c.beginPath(); c.ellipse(0, 0, 0.13, 0.1, 0, 0, TAU); c.fill();
  if (!P.ink) { c.strokeStyle = "rgba(200,170,110,0.4)"; c.lineWidth = hair(0.01); c.beginPath(); for (const r of [0.115, 0.1]) { c.moveTo(r, 0.01); c.ellipse(0, 0.01, r, r * 0.77, 0, 0, Math.PI); } c.stroke(); }
  // its soft body showing in the hole, and its eyes on stalks
  if (out > 0.05) { c.fillStyle = P.a; c.globalAlpha = K.ga * out; c.beginPath(); c.ellipse(Math.cos(b.a) * 0.03, Math.sin(b.a) * 0.03, 0.09, 0.07, 0, 0, TAU); c.fill(); c.globalAlpha = K.ga; }
  c.restore();
  if (eyesOut > 0.05) {
    for (const s of [-1, 1]) {
      const ca = Math.cos(b.a), sa = Math.sin(b.a), L = 0.16 * Math.min(1, eyesOut), sw = Math.sin(t * (1.1 + s * 0.3) + s) * 0.3 + b.look * 0.5;
      const bx = b.x + (ca * 0.05 - sa * s * 0.03) * sz, by = b.y + (sa * 0.05 + ca * s * 0.03) * sz - sz * 0.04;
      const ex = bx + Math.cos(b.a + s * 0.4 + sw) * L * sz, ey = by + Math.sin(b.a + s * 0.4 + sw) * L * sz - L * sz * 0.8 * K.up;
      c.strokeStyle = P.a; c.lineWidth = hair(sz * 0.02); c.beginPath(); c.moveTo(bx, by); c.lineTo(ex, ey); c.stroke();
      c.fillStyle = P.ink ? P.e : P.b; c.beginPath(); c.arc(ex, ey, sz * 0.025, 0, TAU); c.fill();
      spark(c, ex, ey, sz * 0.012 * blinkOf(t, b.seed + s, 3.3), P.g, 0.9, P.ink);
    }
  }
}

// ---- the prismite

const SPECTRUM = ["255,70,70", "255,170,60", "250,240,90", "90,240,120", "80,170,255", "170,100,255"];
const PR_HX = [0.08, 0, -0.08], PR_FX = [0.22, 0.02, -0.2], PR_R = [0.32, 0.36, 0.32];
/**
 * A tick of glass. It goes to wherever a beam is falling and sits in it with its plates open, throwing a sliver of
 * colours on the deck beside it. Now and then a ring of light runs over its facets.
 */
function prismite(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, moving = clamp(b.v / 0.03), glow = b.glow, ring = actE(b, Act.Ring, 0.2);
  const fold = b.act === Act.Fold ? Math.sin(actP(b) * Math.PI) : 0, open = clamp(glow * 0.9 + fold * 0.8 - b.fear * 0.8);
  shadow(c, b.x + sz * 0.04, b.y + sz * 0.08, sz * 0.4, sz * 0.2, 0.2);
  // the colours it throws, on the deck to one side
  if (!P.ink && open > 0.05 && glow > 0.1) {
    c.save(); c.globalCompositeOperation = "lighter";
    const a0 = b.a + Math.PI * 0.5 + Math.sin(t * 0.3) * 0.1, L = sz * (0.55 + open * 0.35);
    for (let k = 0; k < 6; k++) {
      const a = a0 + (k - 2.5) * 0.06; c.fillStyle = `rgba(${SPECTRUM[k]},${0.16 * open * glow})`;
      c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + Math.cos(a - 0.03) * L, b.y + Math.sin(a - 0.03) * L * 0.8); c.lineTo(b.x + Math.cos(a + 0.03) * L, b.y + Math.sin(a + 0.03) * L * 0.8); c.closePath(); c.fill();
    }
    c.restore();
  }
  frame(c, b.x, b.y, b.a, sz);
  c.strokeStyle = P.b; c.lineWidth = hair(0.022); c.lineCap = "round"; c.beginPath(); legPairs(c, 3, PR_HX, 0.05, PR_FX, PR_R, 0.06, b.ph, moving, 0.08, 0, 0.04); c.stroke();
  // the plates on its back: four thin panes that open like a book
  for (let k = 0; k < 4; k++) {
    const s = k < 2 ? -1 : 1, fwd = k % 2 ? -0.1 : 0.06, o = open * 0.8;
    c.fillStyle = P.c; c.globalAlpha = K.ga * (P.ink ? 1 : 0.3 + 0.15 * open);
    c.beginPath(); c.moveTo(fwd + 0.08, 0); c.lineTo(fwd + 0.05, s * (0.07 + o * 0.16)); c.lineTo(fwd - 0.05, s * (0.06 + o * 0.15)); c.lineTo(fwd - 0.06, 0); c.closePath(); c.fill();
  }
  c.globalAlpha = K.ga;
  // the body: a long hexagon cut into facets
  const V: [number, number][] = [[0.24, 0], [0.1, -0.1], [-0.14, -0.1], [-0.24, 0], [-0.14, 0.1], [0.1, 0.1]];
  for (let k = 0; k < 6; k++) {
    const [ax, ay] = V[k], [bx2, by2] = V[(k + 1) % 6], light = 0.5 + 0.5 * Math.cos(k * 1.1 + t * 0.4), band = ring * Math.pow(Math.max(0, Math.cos(k - actP(b) * 12)), 4);
    c.fillStyle = P.ink ? P.a : k % 2 ? P.a : P.b; c.beginPath(); c.moveTo(0, 0); c.lineTo(ax, ay); c.lineTo(bx2, by2); c.closePath(); c.fill();
    if (!P.ink) { c.fillStyle = `rgba(240,252,255,${0.15 * light + 0.6 * band + 0.25 * glow})`; c.fill(); }
  }
  c.restore();
  const ca = Math.cos(b.a), sa = Math.sin(b.a);
  spark(c, b.x + ca * sz * 0.2, b.y + sa * sz * 0.2, sz * 0.02, P.g, 0.5 + 0.5 * glow, P.ink);
}

// ---- the reeler

const RE_HX = [0.08, 0, -0.08], RE_FX = [0.3, 0.02, -0.3], RE_R = [0.4, 0.46, 0.4];
/**
 * A spool on six legs that pays out a line behind it wherever it goes, the far end pinned to the deck. It never goes
 * further than its line; frightened, or bored, it winds itself home, legs in the air. Sometimes it pins a new end
 * and lets the old one go.
 */
function reeler(c: C, b: Bug) {
  const P = b.pal, sz = b.sz, t = K.now + b.seed, moving = clamp(b.v / 0.04), reel = b.act === Act.Reel ? 1 : 0, tap = actE(b, Act.Tap, 0.1);
  const ca = Math.cos(b.a), sa = Math.sin(b.a), rx = b.x - ca * sz * 0.2, ry = b.y - sa * sz * 0.2;
  // the line: slack, sagging, a bead of light running along it; taut when it winds in
  const d = Math.hypot(rx - b.bx, ry - b.by), sag = reel ? 0 : Math.min(0.12, d * 0.12) * (0.8 + 0.2 * Math.sin(t * 0.7)), mx = (rx + b.bx) / 2, my = (ry + b.by) / 2 + sag;
  c.strokeStyle = P.ink ? P.a : `rgba(${P.g},0.4)`; c.lineWidth = hair(sz * 0.012, 0.6); c.beginPath(); c.moveTo(b.bx, b.by); c.quadraticCurveTo(mx, my, rx, ry); c.stroke();
  const u = (t * (reel ? -1.5 : 0.35)) % 1, uu = u < 0 ? u + 1 : u, q = 1 - uu;
  spark(c, q * q * b.bx + 2 * q * uu * mx + uu * uu * rx, q * q * b.by + 2 * q * uu * my + uu * uu * ry, sz * 0.02, P.g, 0.7, P.ink);
  // its pin in the deck
  c.fillStyle = P.ink ? P.a : P.b; c.beginPath(); c.arc(b.bx, b.by, sz * 0.05, 0, TAU); c.fill();
  spark(c, b.bx, b.by, sz * 0.02, P.g, 0.5 + 0.3 * Math.sin(t * 2), P.ink);
  // an old line it let go, curling up and fading
  const gone = K.now - b.rear;
  if (gone < 1.6 && !P.ink) {
    const f = gone / 1.6, ex = b.hx + (rx - b.hx) * (0.6 * f), ey = b.hy + (ry - b.hy) * (0.6 * f);
    c.strokeStyle = `rgba(${P.g},${0.4 * (1 - f)})`; c.beginPath(); c.moveTo(b.hx, b.hy); c.quadraticCurveTo((b.hx + ex) / 2 + sz * 0.3 * f, (b.hy + ey) / 2 - sz * 0.3 * f, ex, ey); c.stroke();
  }
  shadow(c, b.x + sz * 0.05, b.y + sz * 0.1, sz * 0.4, sz * 0.22, 0.22);
  frame(c, b.x, b.y, b.a, sz);
  // legs: high-kneed; flailing in the air while it is wound in
  c.strokeStyle = P.b; c.lineWidth = hair(0.026); c.lineCap = "round"; c.lineJoin = "round"; c.beginPath();
  if (reel) for (let i = 0; i < 3; i++) for (let s = -1; s <= 1; s += 2) { const w = Math.sin(t * 22 + i * 2 + s) * 0.06; c.moveTo(RE_HX[i], s * 0.1); c.lineTo(RE_HX[i] + w, s * 0.3); c.lineTo(RE_FX[i] * 0.6 + w, s * 0.36); }
  else legPairs(c, 3, RE_HX, 0.1, RE_FX, RE_R, 0.08, b.ph, moving + tap * 0.3, 0.12, 0, 0.06);
  c.stroke();
  c.restore();
  // the spool: a disc with its thread wound on it, turning as it walks (a blur when it winds in)
  c.save(); c.translate(b.x, b.y - sz * 0.06 * K.up); c.scale(sz, sz);
  c.fillStyle = P.a; c.beginPath(); c.ellipse(0, 0, 0.22, 0.18, 0, 0, TAU); c.fill();
  if (!P.ink) {
    c.fillStyle = P.b; c.beginPath(); c.ellipse(0, 0.02, 0.22, 0.16, 0, 0, Math.PI); c.fill();
    c.fillStyle = P.a; c.beginPath(); c.ellipse(0, -0.01, 0.2, 0.15, 0, 0, TAU); c.fill();
    const rot = reel ? t * 20 : -b.ph * 0.4;
    c.strokeStyle = `rgba(${P.g},0.45)`; c.lineWidth = hair(0.012); c.beginPath();
    for (let k = 0; k < 3; k++) { const r = 0.07 + k * 0.035, a = rot + k * 1.3; c.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.75 - 0.01); c.ellipse(0, -0.01, r, r * 0.75, 0, a, a + 4.2); }
    c.stroke();
    c.fillStyle = P.c; c.beginPath(); c.ellipse(0, -0.01, 0.04, 0.03, 0, 0, TAU); c.fill();
  }
  c.restore();
  for (const s of [-1, 1]) spark(c, b.x + (ca * 0.2 - sa * s * 0.07) * sz, b.y + (sa * 0.2 + ca * s * 0.07) * sz - sz * 0.06 * K.up, sz * 0.015, P.g, 0.9 * blinkOf(t, b.seed + s, 3.7), P.ink);
}
