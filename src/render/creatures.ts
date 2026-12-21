// The tenants: small animals that live in the walls and the water, and mean nothing. They are drawn small,
// without the heavy outline the pieces have, so that none of them is ever taken for a piece. `tech` 0..1 is
// how far the ship has got into them: scales turn to metal, eyes to lamps.
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const PATHS = new Map<string, Path2D>();
const P = (d: string) => { let p = PATHS.get(d); if (!p) PATHS.set(d, (p = new Path2D(d))); return p; };
const mix = (a: number[], b: number[], t: number, al = 1) => `rgba(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()},${al})`;
const own = (c: C, x: number, y: number, T: number, a: number, f: () => void, sx = 1) => { c.save(); c.translate(x, y); if (a) c.rotate(a); c.scale(T * sx, T); f(); c.restore(); };

/** Seen from above, clinging to the top of a wall. Its head points along `a`. */
export function drawLizard(c: C, x: number, y: number, T: number, a: number, t: number, run: boolean, tech: number) {
  const w = run ? Math.sin(t * 26) : Math.sin(t * 1.3) * 0.12, bob = run ? 0 : Math.max(0, Math.sin(t * 5)) * (Math.sin(t * 0.7) > 0.6 ? 0.012 : 0);
  c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.ellipse(x + T * 0.012, y + T * 0.018, T * 0.1, T * 0.03, a, 0, TAU); c.fill();
  own(c, x, y, T, a, () => {
    const body = mix([138, 110, 62], [88, 112, 130], tech); c.strokeStyle = body; c.lineWidth = 0.016; c.beginPath();
    for (const [lx, s, k] of [[0.055, 1, 1], [0.055, -1, -1], [-0.045, 1, -1], [-0.045, -1, 1]]) { const r = w * k * 0.03; c.moveTo(lx, s * 0.015); c.lineTo(lx + 0.012 + r, s * 0.05); c.lineTo(lx + 0.034 + r, s * 0.062); }
    c.stroke();
    c.lineWidth = 0.022; c.beginPath(); c.moveTo(-0.06, 0); c.bezierCurveTo(-0.12, w * 0.05, -0.17, -w * 0.06, -0.225, w * 0.035 + 0.01); c.stroke();
    c.fillStyle = body; c.beginPath(); c.ellipse(0, 0, 0.085, 0.029, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0.108 + bob, 0, 0.036, 0.024, 0, 0, TAU); c.fill();
    c.fillStyle = tech > 0.5 ? "rgba(110,240,222,.85)" : "rgba(70,46,18,.7)"; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(0.055 - i * 0.03, 0, 0.0075, 0, TAU); c.fill(); }
    c.fillStyle = tech > 0.5 ? "#8ffbe9" : "#1a0f05"; for (const s of [-1, 1]) { c.beginPath(); c.arc(0.118 + bob, s * 0.017, 0.007, 0, TAU); c.fill(); }
  });
}

/** gait: 0 sitting up to sniff, 1 trotting, 2 running for its life. */
export function drawMouse(c: C, x: number, y: number, T: number, s: number, t: number, gait: number, tech: number) {
  const fur = mix([112, 88, 66], [120, 134, 150], tech), hop = gait ? Math.abs(Math.sin(t * (gait > 1 ? 30 : 17))) * 0.012 : 0, nose = gait ? 0 : Math.sin(t * 19) * 0.004;
  c.fillStyle = "rgba(30,16,4,0.3)"; c.beginPath(); c.ellipse(x, y + T * 0.003, T * 0.07, T * 0.018, 0, 0, TAU); c.fill();
  own(c, x, y - hop * T, T, 0, () => {
    c.strokeStyle = mix([186, 134, 112], [150, 164, 180], tech); c.lineWidth = 0.009; c.beginPath(); c.moveTo(-0.05, -0.012); c.bezierCurveTo(-0.1, 0.004, -0.12, -0.04 - hop, -0.16, -0.012 + Math.sin(t * 6) * 0.01); c.stroke();
    c.fillStyle = fur;
    if (gait) { c.beginPath(); c.ellipse(-0.008, -0.034, 0.058, 0.033, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(0.03, -0.06); c.quadraticCurveTo(0.09, -0.056, 0.1, -0.026); c.quadraticCurveTo(0.06, -0.006, 0.03, -0.012); c.fill(); }
    else { c.beginPath(); c.ellipse(-0.014, -0.042, 0.04, 0.044, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(0, -0.1); c.quadraticCurveTo(0.05, -0.105, 0.074, -0.074 + nose); c.quadraticCurveTo(0.04, -0.052, 0.004, -0.058); c.fill(); }
    const hy = gait ? 0 : -0.044, hx = gait ? 0 : -0.026;
    c.beginPath(); c.arc(0.038 + hx, -0.064 + hy, 0.02, 0, TAU); c.fill(); c.fillStyle = "rgba(226,160,140,.8)"; c.beginPath(); c.arc(0.04 + hx, -0.062 + hy, 0.011, 0, TAU); c.fill();
    c.fillStyle = tech > 0.5 ? "#7ff5e6" : "#140a04"; c.beginPath(); c.arc(0.069 + hx, -0.042 + hy, 0.0075, 0, TAU); c.fill();
  }, s);
}

/** A shadow under the surface, no more. */
export function drawFish(c: C, x: number, y: number, T: number, a: number, t: number, tech: number) {
  const w = Math.sin(t * 5.5) * 0.028;
  own(c, x, y, T, a, () => {
    c.fillStyle = `rgba(5,34,56,${0.42 - tech * 0.1})`; c.beginPath(); c.moveTo(0.12, 0); c.quadraticCurveTo(0.05, -0.052, -0.07, -0.008 + w * 0.5); c.lineTo(-0.145, -0.04 + w); c.lineTo(-0.12, w); c.lineTo(-0.145, 0.04 + w); c.lineTo(-0.07, 0.01 + w * 0.5); c.quadraticCurveTo(0.05, 0.052, 0.12, 0); c.fill();
    c.strokeStyle = tech > 0.5 ? "rgba(120,240,225,.5)" : "rgba(205,236,240,.28)"; c.lineWidth = 0.011; c.beginPath(); c.moveTo(0.075, -0.012); c.quadraticCurveTo(0.02, -0.028, -0.05, -0.006); c.stroke();
  });
}

export function drawMoth(c: C, x: number, y: number, T: number, t: number, a: number, sit: number, tech: number) {
  const f = sit > 0.5 ? 0.3 + 0.12 * Math.max(0, Math.sin(t * 1.7)) : 0.35 + 0.65 * Math.abs(Math.sin(t * 21));
  own(c, x, y, T, sit > 0.5 ? -Math.PI / 2 : a, () => {
    c.fillStyle = tech > 0.5 ? "rgba(150,250,236,.85)" : "rgba(244,228,190,.92)";
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.016, 0); c.quadraticCurveTo(0.03, s * 0.055 * f, -0.012, s * 0.05 * f); c.quadraticCurveTo(-0.034, s * 0.03 * f, -0.014, 0); c.fill(); }
    c.fillStyle = "#6b5134"; c.beginPath(); c.ellipse(0, 0, 0.02, 0.006, 0, 0, TAU); c.fill();
  });
}

export function drawDragonfly(c: C, x: number, y: number, T: number, a: number, t: number, dart: boolean) {
  const by = y + (dart ? 0 : Math.sin(t * 3.1) * T * 0.015); c.fillStyle = "rgba(4,26,44,0.25)"; c.beginPath(); c.ellipse(x, y + T * 0.2, T * 0.05, T * 0.012, 0, 0, TAU); c.fill();
  own(c, x, by, T, a, () => {
    const f = 0.7 + 0.3 * Math.sin(t * 70); c.fillStyle = "rgba(226,246,250,.5)";
    for (const s of [-1, 1]) for (const o of [0.018, -0.006]) { c.beginPath(); c.ellipse(o - 0.006, s * 0.038 * f, 0.012, 0.036 * f, s * (o > 0 ? -0.25 : 0.25), 0, TAU); c.fill(); }
    c.strokeStyle = "#2fa7a0"; c.lineWidth = 0.013; c.beginPath(); c.moveTo(0.03, 0); c.lineTo(-0.085, 0); c.stroke(); c.fillStyle = "#c8443a"; c.beginPath(); c.arc(0.034, 0, 0.011, 0, TAU); c.fill();
  });
}

/** The cat. It sits on a wall and watches: the mouse, if there is one; otherwise him. */
export function drawCat(c: C, x: number, y: number, T: number, s: number, to: [number, number], t: number, ph: number, alarm: number, tech: number, close: boolean) {
  const q = (t * 0.035 + ph * 0.13) % 1, wash = !alarm && q > 0.72 && q < 0.86, sleep = !alarm && !close && q > 0.3 && q < 0.6, d = Math.hypot(to[0], to[1]) || 1, gx = (to[0] / d) * s, gy = to[1] / d;
  const fur = mix([170, 140, 98], [86, 98, 118], tech), dark = mix([70, 48, 30], [48, 58, 76], tech), pale = mix([222, 200, 160], [150, 170, 190], tech), eye = tech > 0.4 ? "#7ff5e6" : "#c9dc58";
  c.fillStyle = "rgba(0,0,0,0.32)"; c.beginPath(); c.ellipse(x, y + T * 0.128, T * 0.15, T * 0.04, 0, 0, TAU); c.fill();
  own(c, x, y, T, 0, () => {
    c.lineCap = c.lineJoin = "round"; const tail = Math.sin(t * (close || alarm ? 3.2 : 1.1)), br = Math.sin(t * 1.5) * 0.004;
    if (sleep) {
      c.fillStyle = fur; c.beginPath(); c.ellipse(-0.01, 0.085 - br, 0.13, 0.048 + br, 0, 0, TAU); c.fill();
      c.strokeStyle = dark; c.lineWidth = 0.013; c.stroke(P("M-.05 .008Q-.035 .03 -.045 .055M-.09 .022Q-.075 .04 -.082 .062M-.01 .004Q.004 .022 0 .046"));
      c.strokeStyle = fur; c.lineWidth = 0.036; c.beginPath(); c.moveTo(-0.13, 0.09); c.quadraticCurveTo(-0.04, 0.16, 0.08, 0.125 + tail * 0.004); c.stroke();
      c.strokeStyle = dark; c.lineWidth = 0.03; c.beginPath(); c.moveTo(0.05, 0.13); c.lineTo(0.08, 0.125 + tail * 0.004); c.stroke();
      c.fillStyle = fur; c.fill(P("M.05 .05L.045 -.005L.08 .02L.115 .018L.145 0L.148 .052Q.15 .1 .1 .1Q.05 .1 .05 .05Z")); c.strokeStyle = dark; c.lineWidth = 0.009; c.stroke(P("M.07 .056Q.08 .064 .09 .056M.112 .056Q.122 .064 .132 .056"));
      return;
    }
    // a temple cat, after Bastet: long neck, long legs, tall ears, a gold collar, the tail curled round its feet
    const gold = tech > 0.5 ? "#9ff3e6" : "#e0b14a";
    c.strokeStyle = fur; c.lineWidth = alarm ? 0.034 : 0.02; c.beginPath(); c.moveTo(-0.07, 0.11); c.bezierCurveTo(-0.1, 0.15, 0.0, 0.142, 0.06 + tail * 0.012, 0.128 - Math.abs(tail) * 0.01); c.stroke();
    c.strokeStyle = dark; c.beginPath(); c.moveTo(0.045 + tail * 0.01, 0.133); c.lineTo(0.06 + tail * 0.012, 0.128 - Math.abs(tail) * 0.01); c.stroke();
    c.fillStyle = fur; c.beginPath(); c.ellipse(-0.04, 0.085, 0.045, 0.042, 0, 0, TAU); c.fill();
    c.fill(P("M-.07 .118Q-.082 .02 -.03 -.075Q-.008 -.112 .016 -.105Q.036 -.06 .034 .118Z"));
    c.fillStyle = pale; c.fill(P("M.012 -.085Q.034 -.04 .03 .09L.01 .09Q.0 0 .012 -.085Z"));
    // long front legs, straight down
    c.strokeStyle = pale; c.lineWidth = 0.014; c.beginPath(); c.moveTo(0.026, 0.0); c.lineTo(0.028, 0.124); c.moveTo(0.006, 0.01); c.lineTo(0.007, 0.124); c.stroke();
    c.fillStyle = dark; for (const [px, py] of [[-0.055, 0.06], [-0.035, 0.09], [-0.05, 0.02], [-0.03, -0.02], [-0.06, 0.1], [-0.015, 0.05]]) { c.beginPath(); c.arc(px, py, 0.0055, 0, TAU); c.fill(); }
    c.strokeStyle = gold; c.lineWidth = 0.011; c.stroke(P("M-.022 -.086Q.0 -.07 .024 -.09")); c.fillStyle = gold; c.beginPath(); c.arc(0.002, -0.072, 0.007, 0, TAU); c.fill();
    const hx = 0.004 + gx * 0.014, hy = -0.14 + gy * 0.01 + (wash ? 0.02 + Math.sin(t * 9) * 0.01 : 0), ear = alarm > 0.1 ? 0.55 : 1;
    c.save(); c.translate(hx, hy); c.rotate(gx * 0.05 + (wash ? 0.25 : 0));
    c.fillStyle = fur; c.beginPath(); c.ellipse(0, 0, 0.044, 0.04, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-0.026, 0.012); c.lineTo(gx * 0.01, 0.05); c.lineTo(0.026, 0.012); c.fill();
    c.beginPath(); for (const k of [-1, 1]) { c.moveTo(k * 0.042, -0.006); c.lineTo(k * (0.05 + (1 - ear) * 0.04), -0.1 * ear); c.lineTo(k * 0.008, -0.036); } c.fill();
    c.fillStyle = mix([200, 120, 100], [120, 140, 160], tech, 0.7); for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 0.036, -0.012); c.lineTo(k * (0.045 + (1 - ear) * 0.035), -0.08 * ear); c.lineTo(k * 0.016, -0.032); c.fill(); }
    c.strokeStyle = dark; c.lineWidth = 0.007; c.stroke(P("M0 -.038V-.022M-.014 -.036L-.011 -.022M.014 -.036L.011 -.022"));
    c.fillStyle = pale; c.beginPath(); c.ellipse(gx * 0.01, 0.026, 0.02, 0.016, 0, 0, TAU); c.fill();
    const blink = wash || Math.sin(t * 0.83 + ph) > 0.985;
    for (const k of [-0.019, 0.019]) {
      const ex = k + gx * 0.01, ey = -0.002 + gy * 0.004;
      if (blink) { c.strokeStyle = dark; c.lineWidth = 0.007; c.beginPath(); c.moveTo(ex - 0.01, ey); c.lineTo(ex + 0.01, ey); c.stroke(); continue; }
      // kohl lines run back from the eyes, as on the temple cats
      c.strokeStyle = dark; c.lineWidth = 0.005; c.beginPath(); c.moveTo(ex + Math.sign(k) * 0.01, ey + 0.002); c.lineTo(ex + Math.sign(k) * 0.022, ey + 0.012); c.stroke();
      c.fillStyle = eye; c.beginPath(); c.ellipse(ex, ey, 0.0115, alarm > 0.1 ? 0.013 : 0.009, Math.sign(k) * 0.25, 0, TAU); c.fill();
      c.fillStyle = "#120a04"; c.beginPath(); c.ellipse(ex + gx * 0.004, ey, alarm > 0.1 || close ? 0.006 : 0.003, 0.0085, 0, 0, TAU); c.fill();
    }
    c.fillStyle = "#8a4636"; c.beginPath(); c.arc(gx * 0.012, 0.02, 0.005, 0, TAU); c.fill(); c.restore();
    if (wash) { c.strokeStyle = pale; c.lineWidth = 0.016; c.beginPath(); c.moveTo(0.03, 0.0); c.quadraticCurveTo(0.08, -0.06, 0.04 + Math.sin(t * 9) * 0.01, -0.12); c.stroke(); }
  }, s);
}
