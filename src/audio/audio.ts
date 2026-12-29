// All sound is made here with the Web Audio API: no audio files.
//
// Three buses: effects, the score, and the air of the place (wind, drips, the torch).
// The score is ambient and generated as it goes. It has layers that fade with the mood:
//   pad    a slow chord of warm strings that drifts between four shapes
//   ney    a breathy flute that says a few notes and then waits
//   oud    sparse low plucks, and a far-off frame drum inside the chambers
//   tense  a heartbeat, a close cluster and a low growl, when no one is YOU
//   alien  glass bells, telemetry pips and a breathing machine; more of it the deeper the tier
// Each beam color has a tone (red a low drone, blue a middle tone, green a high shimmer);
// when a rule forms the tones resolve into a chord.

const SCALE = [0, 1, 4, 5, 7, 8, 10]; // D hijaz (Phrygian dominant)
const ROOT = 146.83;                  // D3
const note = (deg: number, oct = 0) => {
  const n = SCALE.length;
  const o = Math.floor(deg / n);
  return ROOT * Math.pow(2, (SCALE[((deg % n) + n) % n] + 12 * (o + oct)) / 12);
};
const semi = (s: number, oct = 0) => ROOT * Math.pow(2, (s + 12 * oct) / 12);
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export type Mood = "menu" | "room" | "tense" | "won";

// The pad's four shapes (semitones above D2) and the cluster it closes into when the light is lost.
const CHORDS = [
  [0, 7, 12, 16],
  [0, 7, 13, 17],
  [0, 5, 12, 20],
  [0, 7, 10, 17],
];
const DARK = [0, 6, 13, 14];

interface Layer { gain: GainNode; level: Record<Mood, number> }

export class AudioEngine {
  ctx: BaseAudioContext | null = null;
  private live = true;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private ambBus!: GainNode;
  private musicLP!: BiquadFilterNode;
  private reverb!: ConvolverNode;
  private noise!: AudioBuffer;
  private drones: Record<string, { gain: GainNode }> = {};
  private layers: Record<string, Layer> = {};
  private padOsc: OscillatorNode[][] = [];
  private padLP!: BiquadFilterNode;
  private machine!: GainNode;
  private crickets!: GainNode;
  private windG!: GainNode;
  private timer: number | null = null;
  private nextBeat = 0;
  private beat = 0;
  private chord = 0;
  private walk = 4;
  private neyRest = 6;
  private neyLeft = 0;
  private foot = 0;
  private hidden = false;
  /** The music and the air held back, for the company's splash before the title. */
  private hushed = false;
  mood: Mood = "menu";
  masterVol = 0.8;
  sfxVol = 0.8;
  musicVol = 0.6;
  ambVol = 0.7;
  /** Fall silent when the window is not in front. */
  bgMute = true;
  alien = 0;

  /** Browsers only allow sound after a key or a click, so this is called from the first one. */
  init() {
    if (this.ctx) { if (this.live && this.ctx.state !== "running" && this.ctx.state !== "closed") // Safari also says "interrupted", after a call or an alarm
      (this.ctx as AudioContext).resume(); return; }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    this.boot(new AC(), true);
    document.addEventListener("visibilitychange", () => this.focus(!document.hidden));
    window.addEventListener("blur", () => this.focus(false));
    window.addEventListener("focus", () => this.focus(true));
    this.timer = window.setInterval(() => this.schedule(), 200);
  }

  /** Builds the whole graph on a context. With an offline context this is how the mix is measured. */
  boot(ctx: BaseAudioContext, live: boolean) {
    this.ctx = ctx; this.live = live;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.01; comp.release.value = 0.3;
    this.master.connect(comp); comp.connect(ctx.destination);

    // a stone chamber: seconds of decaying noise as the room's echo, darker as it dies
    const len = Math.floor(ctx.sampleRate * 3.6);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len;
        const w = (Math.random() * 2 - 1) * Math.pow(1 - k, 2.8) * (i < 600 ? i / 600 : 1);
        lp += (w - lp) * (0.9 - 0.7 * k);
        d[i] = lp;
      }
    }
    this.reverb = ctx.createConvolver(); this.reverb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.9;
    // the echo is kept out of the bass, or the room turns to mud
    const wetHP = ctx.createBiquadFilter(); wetHP.type = "highpass"; wetHP.frequency.value = 220; wetHP.Q.value = 0.5;
    this.reverb.connect(wetHP); wetHP.connect(wet); wet.connect(this.master);

    const bus = (send: number, into: AudioNode = this.master) => {
      const g = ctx.createGain();
      g.connect(into);
      const s = ctx.createGain(); s.gain.value = send;
      g.connect(s); s.connect(this.reverb);
      return g;
    };
    this.sfxBus = bus(0.3);
    this.ambBus = bus(0.45);
    this.musicLP = ctx.createBiquadFilter(); this.musicLP.type = "lowpass"; this.musicLP.frequency.value = 16000; this.musicLP.Q.value = 0.3;
    this.musicLP.connect(this.master);
    this.musicBus = bus(0.55, this.musicLP);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    const layer = (name: string, level: Record<Mood, number>) => {
      const gain = ctx.createGain(); gain.gain.value = level[this.mood];
      gain.connect(this.musicBus);
      this.layers[name] = { gain, level };
      return gain;
    };
    layer("pad", { menu: 1, room: 0.8, tense: 0.55, won: 0.9 });
    layer("ney", { menu: 1, room: 0.75, tense: 0, won: 0.8 });
    layer("oud", { menu: 0.45, room: 1, tense: 0, won: 0.6 });
    layer("tense", { menu: 0, room: 0, tense: 1, won: 0 });
    layer("alien", { menu: 0.8, room: 1, tense: 1, won: 0.6 });

    this.makePad();
    this.makeAir();
    this.makeDrones();
    this.master.gain.value = this.masterVol * 2.1;
    this.sfxBus.gain.value = this.sfxVol; this.musicBus.gain.value = this.hushed ? 0 : this.musicVol; this.ambBus.gain.value = this.hushed ? 0 : this.ambVol;
    this.nextBeat = ctx.currentTime + 0.6;
  }

  volumes() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.master.gain.setTargetAtTime(this.hidden && this.bgMute ? 0 : this.masterVol * 2.1, t, 0.08);
    this.sfxBus.gain.setTargetAtTime(this.sfxVol, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.hushed ? 0 : this.musicVol, t, this.hushed ? 0.05 : 0.6);
    this.ambBus.gain.setTargetAtTime(this.hushed ? 0 : this.ambVol, t, this.hushed ? 0.05 : 0.6);
  }

  /** Holds the music and the air back (the splash), or lets them in again, slowly. */
  hush(on: boolean) { this.hushed = on; this.volumes(); }

  private focus(on: boolean) {
    this.hidden = !on;
    this.volumes();
  }

  /** The score follows the game: quiet in the menus, fuller in a chamber, tight when the light is lost. */
  setMood(m: Mood) {
    if (m === this.mood) return;
    this.mood = m;
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const k of Object.keys(this.layers)) {
      const L = this.layers[k];
      L.gain.gain.setTargetAtTime(L.level[m], t, k === "tense" ? (m === "tense" ? 0.5 : 0.25) : 0.7);
    }
    this.padLP.frequency.setTargetAtTime(m === "tense" ? 300 : m === "menu" ? 620 : 540, t, 0.8);
    this.padTo(m === "tense" ? DARK : CHORDS[this.chord], m === "tense" ? 0.5 : 1.2);
    const out = m === "menu";
    this.crickets.gain.setTargetAtTime(out ? 1 : 0, t, 0.6);
    this.windG.gain.setTargetAtTime(out ? 1 : 0.5, t, 0.8);
  }

  /** Behind a menu the score sounds as if through a wall. */
  muffle(on: boolean) {
    if (!this.ctx) return;
    this.musicLP.frequency.setTargetAtTime(on ? 700 : 16000, this.ctx.currentTime, on ? 0.08 : 0.2);
  }

  private ready(): BaseAudioContext | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    if (this.live && ctx.state !== "running") return null;
    return ctx;
  }

  // ------------------------------------------------------------ voices

  private pluck(freq: number, when: number, vol: number, bus: AudioNode, decay = 1.4, bright = 2200, type: OscillatorType = "triangle") {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = "sine"; o2.frequency.value = freq * 2.003;
    const g = ctx.createGain(); const g2 = ctx.createGain(); g2.gain.value = 0.25;
    const f = ctx.createBiquadFilter(); f.type = "lowpass";
    f.frequency.setValueAtTime(bright * 2.5, when);
    f.frequency.exponentialRampToValueAtTime(Math.max(200, bright * 0.35), when + decay * 0.6);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, when + decay);
    o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g);
    g.connect(bus);
    o.start(when); o2.start(when); o.stop(when + decay + 0.05); o2.stop(when + decay + 0.05);
  }

  private burst(when: number, dur: number, vol: number, f0: number, f1: number, q = 1, type: BiquadFilterType = "bandpass", bus: AudioNode = this.sfxBus, attack = 0.012) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, when); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + Math.min(attack, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0006, when + dur);
    src.connect(f); f.connect(g); g.connect(bus);
    src.start(when, Math.random() * 2); src.stop(when + dur + 0.05);
  }

  private thump(when: number, f0: number, f1: number, dur: number, vol: number, bus: AudioNode) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(f1, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    o.connect(g); g.connect(bus);
    o.start(when); o.stop(when + dur + 0.05);
  }

  /** A reed flute: a sine with a little second harmonic, breath on the attack, vibrato that comes in late. */
  private ney(freq: number, when: number, dur: number, vol: number, bus: AudioNode) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(freq * 0.972, when);
    o.frequency.exponentialRampToValueAtTime(freq, when + 0.11);
    const o2 = ctx.createOscillator(); o2.type = "triangle"; o2.frequency.value = freq * 2;
    const g2 = ctx.createGain(); g2.gain.value = 0.12;
    const vib = ctx.createOscillator(); vib.frequency.value = 4.6 + Math.random() * 0.8;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, when); vg.gain.linearRampToValueAtTime(freq * 0.007, when + Math.min(dur, 0.9));
    vib.connect(vg); vg.connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.13);
    g.gain.setTargetAtTime(vol * 0.7, when + 0.2, 0.5);
    g.gain.setTargetAtTime(0, when + dur, 0.22);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(bus);
    const end = when + dur + 1.4;
    o.start(when); o2.start(when); vib.start(when); o.stop(end); o2.stop(end); vib.stop(end);
    // the breath
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq * 2.2; f.Q.value = 1.4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0, when);
    ng.gain.linearRampToValueAtTime(vol * 0.5, when + 0.05);
    ng.gain.setTargetAtTime(vol * 0.09, when + 0.09, 0.12);
    ng.gain.setTargetAtTime(0, when + dur, 0.15);
    src.connect(f); f.connect(ng); ng.connect(bus);
    src.start(when, Math.random() * 2); src.stop(end);
  }

  /** A glass bell with partials that are not quite in tune: the ship under the stone. */
  private bell(freq: number, when: number, vol: number, bus: AudioNode, decay = 4, ratio = 2.76) {
    const ctx = this.ctx!;
    const car = ctx.createOscillator(); car.type = "sine"; car.frequency.value = freq;
    const mod = ctx.createOscillator(); mod.type = "sine"; mod.frequency.value = freq * ratio;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(freq * 1.6, when); mg.gain.exponentialRampToValueAtTime(freq * 0.05, when + decay * 0.5);
    mod.connect(mg); mg.connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, when + decay);
    car.connect(g); g.connect(bus);
    car.start(when); mod.start(when); car.stop(when + decay + 0.1); mod.stop(when + decay + 0.1);
  }

  /** A swell with no attack that grows and is cut off: a sound played backwards. */
  private swell(freq: number, when: number, dur: number, vol: number, bus: AudioNode) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + dur);
    g.gain.setTargetAtTime(0, when + dur, 0.03);
    const f = ctx.createBiquadFilter(); f.type = "lowpass";
    f.frequency.setValueAtTime(300, when); f.frequency.exponentialRampToValueAtTime(2600, when + dur);
    for (const d of [1, 1.006, 1.498]) {
      const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = freq * d;
      o.connect(f); o.start(when); o.stop(when + dur + 0.4);
    }
    f.connect(g); g.connect(bus);
  }

  // ------------------------------------------------------------ effects

  sfx(name: string) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    const S = this.sfxBus;
    const r = Math.random;
    switch (name) {
      case "sonder-rise": {
        // the splash: air rising through a filter, and a low chord swelling under it
        this.burst(t, 1.5, 0.16, 260, 5200, 0.6, "bandpass", S, 1.25);
        for (const f of [73.42, 110, 146.83]) this.swell(f, t + 0.1, 1.5, 0.05, S);
        break;
      }
      case "sonder": {
        // the name lands: a soft low hit and a bright, glassy chord that rings out
        this.thump(t, 70, 38, 0.9, 0.34, S);
        [587.33, 880, 1108.73, 1318.51, 1760].forEach((f, i) => this.bell(f, t + i * 0.045, 0.07 - i * 0.008, S, 3.6, 3.01));
        this.burst(t, 0.5, 0.08, 6000, 9000, 0.8, "highpass", S, 0.005);
        break;
      }
      case "step": {
        // sandal on sandy stone: a soft heel, then grit; left and right feet differ a little
        this.foot ^= 1;
        const p = (this.foot ? 1 : 0.86) * (0.94 + r() * 0.12);
        this.thump(t, 150 * p, 70, 0.07, 0.2, S);
        this.burst(t, 0.07, 0.3, 1300 * p, 500, 0.9);
        this.burst(t + 0.035, 0.09, 0.12, 4200, 2600, 0.7);
        break;
      }
      case "wade": {
        // a foot into shallow water: a low slosh, the drip after it, and a bubble or two
        this.foot ^= 1;
        const p = (this.foot ? 1 : 0.88) * (0.94 + r() * 0.12);
        this.burst(t, 0.22, 0.3, 700 * p, 260, 1.3, "bandpass", S, 0.02);
        this.burst(t + 0.03, 0.16, 0.12, 2600 * p, 1500, 1.6, "bandpass", S, 0.01);
        this.bell(900 * p + r() * 200, t + 0.11, 0.025, S, 9, 1.5);
        this.bell(1300 * p + r() * 300, t + 0.19, 0.016, S, 11, 1.5);
        break;
      }
      case "skitter": for (let i = 0; i < 4; i++) this.burst(t + i * 0.028 + r() * 0.008, 0.03, 0.3, 3400 + r() * 900, 2200, 2.5); break;
      case "push": {
        // stone dragged over stone, and where it comes to rest
        this.burst(t, 0.3, 0.42, 380 + r() * 80, 170, 1.4, "bandpass", S, 0.05);
        this.burst(t, 0.26, 0.16, 2400, 1300, 0.8, "bandpass", S, 0.06);
        this.thump(t + 0.02, 80, 48, 0.2, 0.16, S);
        this.thump(t + 0.24, 110, 60, 0.09, 0.14, S);
        break;
      }
      case "smash": // iron bars burst: a clang, a ring, and the pieces skittering
        this.thump(t, 150, 50, 0.25, 0.45, S); this.burst(t, 0.09, 0.5, 2600, 900, 1.5);
        for (let i = 0; i < 3; i++) this.pluck(note([5, 9, 12][i], 2), t + 0.01 + i * 0.015, 0.09, S, 1.1, 5200, "triangle");
        for (let i = 0; i < 6; i++) this.burst(t + 0.12 + i * 0.05 + r() * 0.03, 0.05, 0.18, 4200 + r() * 1500, 2600, 2.5);
        break;
      case "bump": this.thump(t, 125, 58, 0.13, 0.28, S); this.burst(t, 0.05, 0.25, 600, 220, 1); this.burst(t + 0.02, 0.12, 0.08, 3000, 1800, 0.8); break;
      case "wait": this.burst(t, 0.5, 0.09, 500, 1300, 0.7, "bandpass", S, 0.22); this.pluck(note(0, 1), t + 0.05, 0.07, S, 0.7, 900, "sine"); break;
      case "undo": this.burst(t, 0.2, 0.06, 900, 3200, 1.2, "bandpass", S, 0.14); this.pluck(note(4, 1), t, 0.06, S, 0.22, 1400, "sine"); this.pluck(note(2, 1), t + 0.05, 0.06, S, 0.25, 1400, "sine"); break;
      case "reset":
        this.burst(t, 0.5, 0.09, 600, 4200, 1, "bandpass", S, 0.35);
        for (let i = 0; i < 5; i++) this.pluck(note(8 - i * 2, 1), t + i * 0.045, 0.06, S, 0.3, 1500, "sine");
        this.thump(t + 0.3, 90, 50, 0.22, 0.14, S);
        break;
      case "sink":
        this.burst(t, 0.09, 0.26, 900, 2600, 0.8);
        this.burst(t + 0.04, 0.6, 0.2, 1800, 260, 0.7, "lowpass");
        this.thump(t, 210, 55, 0.34, 0.2, S);
        for (let i = 0; i < 4; i++) { const f = 500 + r() * 900; this.thump(t + 0.25 + i * 0.09 + r() * 0.04, f, f * 1.7, 0.05, 0.05, S); }
        break;
      case "die":
        this.burst(t, 0.7, 0.26, 300, 2600, 3);
        this.pluck(note(1, -1), t, 0.18, S, 1.8, 700, "sawtooth");
        this.pluck(note(4, -1), t + 0.02, 0.1, S, 1.6, 600, "sawtooth");
        this.thump(t, 140, 38, 0.5, 0.22, S);
        break;
      case "dark": // the torch gutters
        this.burst(t, 0.9, 0.14, 2600, 240, 0.6, "lowpass");
        this.pluck(note(4, 0), t, 0.11, S, 1.8, 900); this.pluck(note(1, 0), t + 0.2, 0.11, S, 2.6, 700);
        this.thump(t + 0.1, 70, 34, 0.9, 0.2, S);
        break;
      case "light": // someone is YOU again
        this.burst(t, 0.35, 0.07, 700, 3600, 0.8, "bandpass", S, 0.2);
        this.pluck(note(0, 1), t + 0.04, 0.08, S, 1.2, 2200); this.pluck(note(4, 1), t + 0.13, 0.08, S, 1.5, 2200);
        break;
      case "door":
        this.burst(t, 0.55, 0.2, 200, 95, 2.2, "bandpass", S, 0.1);
        this.burst(t, 0.5, 0.05, 1500, 700, 1, "bandpass", S, 0.1);
        this.thump(t + 0.46, 78, 40, 0.3, 0.26, S);
        this.burst(t + 0.47, 0.25, 0.05, 2600, 900, 0.7);
        break;
      case "page": this.burst(t, 0.16, 0.12, 1800, 5200, 0.7, "bandpass", S, 0.06); this.burst(t + 0.1, 0.09, 0.07, 4200, 2200, 0.9); break;
      case "rumble": this.thump(t, 46, 30, 1.9, 0.2, S); this.burst(t, 1.8, 0.09, 160, 70, 0.8); this.burst(t + 0.5, 1.1, 0.03, 1900, 900, 1.2); break; // the weight above shifts
      case "freeze": // a plop into the water, then the ice ticking as it runs outward
        this.thump(t + 0.3, 190, 70, 0.12, 0.12, S); this.burst(t + 0.3, 0.16, 0.12, 1500, 500, 1, "bandpass", S, 0.01);
        this.burst(t + 0.48, 0.5, 0.07, 3200, 6200, 1.4, "bandpass", S, 0.12);
        for (let i = 0; i < 7; i++) this.burst(t + 0.5 + i * 0.06 + r() * 0.03, 0.018, 0.1 - i * 0.008, 5200 + r() * 2200, 4200, 6);
        break;
      case "melt": this.burst(t, 0.45, 0.16, 3800, 1500, 0.6, "bandpass", S, 0.1); break;
      case "select": this.pluck(note(4, 1), t, 0.14, S, 0.55, 1800); this.pluck(note(7, 1), t + 0.05, 0.08, S, 0.6, 2200, "sine"); break;
      case "move": this.pluck(note(0, 2), t, 0.13, S, 0.16, 2400, "sine"); this.burst(t, 0.03, 0.02, 3000, 2000, 2); break;
      case "on": this.pluck(note(2, 1), t, 0.1, S, 0.3, 2000, "sine"); this.pluck(note(4, 1), t + 0.06, 0.11, S, 0.45, 2200, "sine"); break;
      case "off": this.pluck(note(4, 1), t, 0.1, S, 0.3, 1600, "sine"); this.pluck(note(1, 1), t + 0.06, 0.1, S, 0.45, 1300, "sine"); break;
      case "enter": {
        // the slab behind you, then the lamps take
        this.burst(t, 0.6, 0.12, 170, 80, 1.6, "bandpass", S, 0.2);
        this.thump(t + 0.5, 72, 38, 0.35, 0.2, S);
        this.burst(t + 0.55, 0.9, 0.05, 500, 2800, 0.7, "bandpass", S, 0.5);
        [0, 2, 4, 7].forEach((d, i) => this.pluck(note(d, 0), t + 0.6 + i * 0.1, 0.085, S, 2, 1700));
        break;
      }
      case "back": this.pluck(note(2, 0), t, 0.09, S, 0.7, 1200); this.pluck(note(0, 0), t + 0.09, 0.09, S, 0.9, 1200); break;
      case "locked": this.thump(t, 110, 68, 0.15, 0.22, S); this.burst(t, 0.08, 0.06, 900, 500, 3); this.burst(t + 0.09, 0.08, 0.05, 800, 450, 3); break;
      case "erase":
        this.burst(t, 1.3, 0.2, 2600, 160, 0.6, "lowpass", S, 0.05);
        this.thump(t, 95, 32, 0.9, 0.24, S);
        [7, 4, 1, 0].forEach((d, i) => this.pluck(note(d, -1), t + i * 0.16, 0.09, S, 1.6, 800));
        break;
      case "win": {
        [0, 2, 4, 7, 9, 11, 14].forEach((d, i) => this.pluck(note(d, 0), t + i * 0.085, 0.14, S, 2.8, 2600));
        this.pluck(note(0, -1), t, 0.18, S, 3.6, 600);
        this.thump(t, 73, 36, 1.2, 0.16, S);
        this.burst(t + 0.4, 2.2, 0.04, 5000, 9500, 0.5, "highpass", S, 0.8);
        [14, 16, 18].forEach((d, i) => this.bell(note(d, 0), t + 0.75 + i * 0.16, 0.035, S, 3, 2));
        break;
      }
      case "fuse": {
        // a lit fuse: a hiss that crackles for two seconds
        this.burst(t, 2.3, 0.07, 5200, 3600, 0.9, "highpass", S, 0.05);
        for (let i = 0; i < 26; i++) this.burst(t + i * 0.085 + r() * 0.05, 0.03, 0.12 + r() * 0.1, 2500 + r() * 3000, 1800, 3);
        break;
      }
      case "blast": {
        // gunpowder against stone: a crack, a long low roar, and the stone coming down
        this.burst(t, 0.12, 0.9, 3000, 600, 0.6, "lowpass", S, 0.002);
        this.thump(t, 90, 24, 1.8, 0.9, S);
        this.thump(t + 0.02, 160, 40, 0.6, 0.5, S);
        this.burst(t, 2.8, 0.55, 900, 90, 0.7, "lowpass", S, 0.01);
        for (let i = 0; i < 14; i++) { const w = t + 0.25 + i * 0.09 + r() * 0.12; this.thump(w, 140 + r() * 120, 60, 0.12, 0.1, S); this.burst(w, 0.08, 0.12, 1200 + r() * 900, 400, 1.2); }
        break;
      }
      // ---- the small things for whoever lingers (src/ui/eggs.ts): all of them quiet
      case "felt": this.thump(t, 190, 95, 0.07, 0.13, S); this.burst(t, 0.05, 0.08, 900, 420, 1.1); break;   // something small on a felt hat
      case "pebble": this.burst(t, 0.025, 0.16, 3600 + r() * 700, 2600, 4); this.thump(t, 520, 300, 0.03, 0.05, S); break;
      case "whirl": for (let i = 0; i < 4; i++) this.burst(t + i * 0.17, 0.15, 0.045, 700 + i * 90, 1500, 1.2, "bandpass", S, 0.07); break;
      case "ratchet": for (let i = 0; i < 3; i++) this.burst(t + i * 0.05, 0.016, 0.11, 5200 + i * 300, 4200, 6); break;
      case "clasp": this.burst(t, 0.02, 0.14, 3000, 2200, 5); this.pluck(2350, t + 0.01, 0.018, S, 0.16, 5000, "sine"); break;
      case "china": this.bell(2380 + r() * 90, t, 0.02, S, 0.55, 1.71); this.bell(3310, t + 0.055, 0.009, S, 0.4, 1.4); break;
      case "faroff": this.thump(t, 84, 40, 0.5, 0.1, S); this.burst(t, 0.7, 0.05, 700, 160, 0.6, "lowpass"); for (let i = 0; i < 7; i++) this.burst(t + 0.35 + i * 0.09 + r() * 0.06, 0.03, 0.012, 3200, 2000, 2); break;
      case "rubble":
        for (let i = 0; i < 3; i++) { const w = t + i * 0.07 + r() * 0.05; this.thump(w, 180 + r() * 140, 70, 0.08, 0.12, S); this.burst(w, 0.06, 0.12, 1800 + r() * 1200, 600, 1.4); }
        break;
      case "stair":
        [0, 4, 7, 11, 14, 18].forEach((d, i) => this.pluck(note(d, 0), t + i * 0.16, 0.14, S, 3.4, 2400));
        this.burst(t, 1.6, 0.1, 150, 70, 1.4, "bandpass", S, 0.6);
        this.swell(note(0, 0), t, 1.0, 0.05, S);
        break;
    }
  }

  /** A small tick whose pitch follows the value being set (0..1). */
  tick(v: number) {
    const ctx = this.ready();
    if (!ctx) return;
    this.pluck(note(Math.round(v * 10), 1), ctx.currentTime + 0.005, 0.075, this.sfxBus, 0.3, 2400, "sine");
  }

  /** A rule clicks into place: the three tones resolve. Negated: the same chord, left hanging. */
  /** A sentence forms: its colour's own tone, then the chord it settles into. */
  sentence(color: string) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    const degs = { red: [0, 2, 4], green: [0, 3, 4], blue: [1, 3, 5], magenta: [0, 2, 5], yellow: [1, 4, 6], cyan: [2, 4, 6], white: [0, 4, 7] }[color] ?? [0, 2, 4];
    degs.forEach((d, i) => this.pluck(note(d, i === 0 ? 0 : 1), t + i * 0.035, 0.11, this.sfxBus, 1.5, 2400));
    this.pluck(note(degs[2] + 5, 1), t + 0.12, 0.05, this.sfxBus, 1.2, 4000, "sine");
    this.burst(t, 0.05, 0.05, 5000, 3000, 2);
  }

  ruleLost() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    this.pluck(note(4, 0), t, 0.06, this.sfxBus, 0.5, 800, "sine");
    this.pluck(note(3, 0), t + 0.07, 0.05, this.sfxBus, 0.7, 700, "sine");
  }

  // ------------------------------------------------------------ beam tones

  private makeDrones() {
    const ctx = this.ctx!;
    const mk = (name: string, freqs: number[], type: OscillatorType, cutoff: number, trem: number) => {
      const gain = ctx.createGain(); gain.gain.value = 0;
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cutoff;
      for (const fr of freqs) {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = fr;
        o.detune.value = (Math.random() - 0.5) * 8;
        o.connect(f); o.start();
      }
      if (trem) {
        const l = ctx.createOscillator(); l.frequency.value = trem;
        const lg = ctx.createGain(); lg.gain.value = 0.5;
        const tg = ctx.createGain(); tg.gain.value = 0.6;
        l.connect(lg); lg.connect(tg.gain); l.start();
        f.connect(tg); tg.connect(gain);
      } else f.connect(gain);
      gain.connect(this.sfxBus);
      this.drones[name] = { gain };
    };
    mk("red", [note(0, -1), note(0, -1) * 1.005, note(4, -1)], "sawtooth", 260, 0);
    mk("blue", [note(4, 0), note(4, 0) * 1.004], "triangle", 900, 0.23);
    mk("magenta", [note(0, 0), note(5, 0) * 1.003], "triangle", 700, 0.4);
    mk("yellow", [note(4, 1), note(4, 1) * 1.006], "sine", 2600, 2);
    mk("cyan", [note(6, 0), note(2, 1) * 1.004], "sine", 1800, 0.7);
    mk("white", [note(0, 1), note(4, 1), note(7, 1)], "sine", 5000, 3.3);
    mk("night", [note(0, -2), note(1, -2)], "sawtooth", 150, 0.13);
    mk("green", [note(2, 2), note(2, 2) * 1.01, note(4, 2)], "sine", 4000, 5.5);
  }

  /** Which colors of light are in the room right now (0 = none, 1 = carrying a word). */
  beams(levels: Record<string, number>) {
    if (!this.ctx) return;
    const vol: Record<string, number> = { red: 0.026, blue: 0.02, green: 0.007, magenta: 0.016, yellow: 0.009, cyan: 0.011, white: 0.007, night: 0.03 };
    for (const k of Object.keys(this.drones)) {
      this.drones[k].gain.gain.setTargetAtTime((levels[k] ?? 0) * (vol[k] ?? 0), this.ctx.currentTime, 0.5);
    }
  }

  // ------------------------------------------------------------ the pad and the air

  private makePad() {
    const ctx = this.ctx!;
    const out = this.layers.pad.gain;
    this.padLP = ctx.createBiquadFilter(); this.padLP.type = "lowpass"; this.padLP.frequency.value = 620; this.padLP.Q.value = 0.6;
    // the filter breathes
    const l = ctx.createOscillator(); l.frequency.value = 0.045;
    const lg = ctx.createGain(); lg.gain.value = 150;
    l.connect(lg); lg.connect(this.padLP.frequency); l.start();
    const vols = [0.03, 0.04, 0.036, 0.03];
    CHORDS[0].forEach((s, i) => {
      const vg = ctx.createGain(); vg.gain.value = vols[i];
      // each voice swells on its own slow clock, so the chord never sits still
      const sw = ctx.createOscillator(); sw.frequency.value = 0.031 + i * 0.013;
      const sg = ctx.createGain(); sg.gain.value = vols[i] * 0.45;
      sw.connect(sg); sg.connect(vg.gain); sw.start();
      const pair: OscillatorNode[] = [];
      for (const cents of [-6, 7]) {
        const o = ctx.createOscillator(); o.type = i === 0 ? "sine" : "sawtooth";
        o.frequency.value = semi(s, -1); o.detune.value = cents;
        o.connect(vg); o.start(); pair.push(o);
      }
      this.padOsc.push(pair);
      vg.connect(this.padLP);
    });
    const body = ctx.createGain(); body.gain.value = 0.95;
    this.padLP.connect(body); body.connect(out);
    // the ground under it all
    const sub = ctx.createOscillator(); sub.type = "sine"; sub.frequency.value = semi(0, -2);
    const subG = ctx.createGain(); subG.gain.value = 0.02;
    sub.connect(subG); subG.connect(out); sub.start();
  }

  private padTo(chord: number[], glide: number) {
    const ctx = this.ctx;
    if (!ctx || !this.padOsc.length) return;
    chord.forEach((s, i) => { for (const o of this.padOsc[i]) o.frequency.setTargetAtTime(semi(s, -1), ctx.currentTime, glide); });
  }

  private makeAir() {
    const ctx = this.ctx!;
    const loop = () => { const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start(0, Math.random() * 2); return s; };
    const lfo = (hz: number, depth: number, to: AudioParam) => {
      const l = ctx.createOscillator(); l.frequency.value = hz;
      const g = ctx.createGain(); g.gain.value = depth;
      l.connect(g); g.connect(to); l.start();
    };
    // wind over the sand outside, and what of it finds its way down the passages
    this.windG = ctx.createGain(); this.windG.gain.value = 1;
    const wf = ctx.createBiquadFilter(); wf.type = "bandpass"; wf.frequency.value = 420; wf.Q.value = 0.9;
    const wg = ctx.createGain(); wg.gain.value = 0.09;
    lfo(0.071, 170, wf.frequency); lfo(0.113, 90, wf.frequency); lfo(0.053, 0.05, wg.gain);
    loop().connect(wf); wf.connect(wg); wg.connect(this.windG);
    const hf = ctx.createBiquadFilter(); hf.type = "bandpass"; hf.frequency.value = 2100; hf.Q.value = 1.6;
    const hg = ctx.createGain(); hg.gain.value = 0.014;
    lfo(0.09, 500, hf.frequency); lfo(0.061, 0.011, hg.gain);
    loop().connect(hf); hf.connect(hg); hg.connect(this.windG);
    this.windG.connect(this.ambBus);

    // crickets at dusk: a high tone chopped by two clocks, only heard outside
    this.crickets = ctx.createGain(); this.crickets.gain.value = 1;
    for (const [f, rate, vol] of [[4350, 13.5, 0.0045], [4720, 11.2, 0.003]] as const) {
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f;
      const chop = ctx.createGain(); chop.gain.value = 0.5;
      lfo(rate, 0.5, chop.gain);
      const phrase = ctx.createGain(); phrase.gain.value = 0.5;
      lfo(0.31 + Math.random() * 0.2, 0.5, phrase.gain);
      const g = ctx.createGain(); g.gain.value = vol;
      o.connect(chop); chop.connect(phrase); phrase.connect(g); g.connect(this.crickets); o.start();
    }
    this.crickets.connect(this.ambBus);

    // the machine that is breathing, under the stone: only where the tiers turn strange
    this.machine = ctx.createGain(); this.machine.gain.value = 0;
    const mf = ctx.createBiquadFilter(); mf.type = "bandpass"; mf.frequency.value = 160; mf.Q.value = 5;
    lfo(0.12, 70, mf.frequency);
    const mg = ctx.createGain(); mg.gain.value = 0.5;
    lfo(0.12, 0.45, mg.gain);
    loop().connect(mf); mf.connect(mg); mg.connect(this.machine);
    const hum = ctx.createOscillator(); hum.type = "sine"; hum.frequency.value = semi(1, -2);
    const humG = ctx.createGain(); humG.gain.value = 0.12;
    hum.connect(humG); humG.connect(this.machine); hum.start();
    this.machine.connect(this.layers.alien.gain);
  }

  // ------------------------------------------------------------ the score, beat by beat

  /** Writes the score up to a time. Called on a timer when live; called once with the whole length offline. */
  schedule(until?: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (until === undefined) {
      if (ctx.state !== "running") return;
      if (this.nextBeat < ctx.currentTime - 1) this.nextBeat = ctx.currentTime + 0.1; // the tab was asleep
      until = ctx.currentTime + 0.5;
    }
    const beat = 60 / 52;
    while (this.nextBeat < until) {
      this.onBeat(this.nextBeat, beat);
      this.nextBeat += beat;
      this.beat++;
    }
  }

  private onBeat(t: number, beat: number) {
    const ctx = this.ctx!;
    const m = this.mood;
    const b = this.beat % 16;              // four bars to a phrase
    const bar = Math.floor(this.beat / 4);
    const a = Math.min(1, 0.1 + this.alien * 1.1); // a trace of the ship is there from the first room
    const L = this.layers;
    const r = Math.random;

    // ---- the pad moves on at the top of each phrase
    if (b === 0 && m !== "tense") {
      if (bar > 0) this.chord = (this.chord + (r() < 0.75 ? 1 : 2)) % CHORDS.length;
      this.padTo(CHORDS[this.chord], 1.6);
    }
    this.machine.gain.setTargetAtTime(Math.max(0, this.alien - 0.02) * 0.12, t, 2);

    // ---- ney: a few long notes, then a long breath
    if (m !== "tense") {
      if (this.neyRest > 0) this.neyRest--;
      else {
        if (this.neyLeft === 0) this.neyLeft = 2 + Math.floor(r() * 4);
        const len = pick([1, 1, 2, 2, 3]);
        this.walk += pick([-2, -1, -1, 1, 1, 2]);
        this.walk = Math.max(2, Math.min(11, this.walk));
        const last = this.neyLeft === 1;
        if (last) this.walk = pick([4, 7, 7, 11].filter((d) => Math.abs(d - this.walk) < 5).concat([7]));
        const dur = beat * (last ? len + 1.5 : len) * 0.92;
        const f = note(this.walk, 0) * (r() < a * 0.25 ? Math.pow(2, 0.5 / 12) : 1); // now and then a quarter tone off
        this.ney(f, t + (r() < 0.3 ? beat * 0.5 : 0), dur, 0.085, L.ney.gain);
        // a grace note from above
        if (r() < 0.3) this.ney(note(this.walk + 1, 0), t - 0.09, 0.07, 0.04, L.ney.gain);
        this.neyLeft--;
        this.neyRest = len - 1 + (this.neyLeft === 0 ? 5 + Math.floor(r() * 9) : 0);
      }
    }

    // ---- oud: one or two low plucks in a bar, and a bare fifth where the phrase turns
    if (m !== "tense") {
      if (b % 4 === 0 && r() < 0.55) {
        const root = pick([0, 0, 4, 3]);
        this.pluck(note(root, -1), t, 0.13, L.oud.gain, 2.4, 1100, "sawtooth");
        if (r() < 0.5) this.pluck(note(root + pick([2, 4, 7]), -1), t + beat * pick([1.5, 2, 2.5]), 0.1, L.oud.gain, 1.8, 1000, "sawtooth");
      }
      if (b === 14 && r() < 0.6) [7, 4, 2, 0].forEach((d, i) => this.pluck(note(d, 0), t + i * beat * 0.25, 0.075 - i * 0.008, L.oud.gain, 1.6, 1500, "sawtooth"));
      // a frame drum, far down a corridor: only in the chambers, and it sits out one phrase in three
      if ((m === "room" || m === "won") && Math.floor(this.beat / 16) % 3 !== 2) {
        if (b % 8 === 0) this.thump(t, 96, 46, 0.4, 0.085, L.oud.gain);
        if (b % 8 === 3 && r() < 0.7) this.burst(t, 0.07, 0.018, 2400, 1800, 1.5, "bandpass", L.oud.gain, 0.003);
        if (b % 8 === 5 && r() < 0.5) this.thump(t + beat * 0.5, 90, 50, 0.3, 0.05, L.oud.gain);
      }
      // harp harmonics at the top of every other phrase
      if (this.beat % 32 === 0) [0, 4, 7, 9].forEach((d, i) => this.pluck(note(d, 1), t + i * 0.16, 0.05, L.oud.gain, 3.2, 3000, "sine"));
    }

    // ---- tense: a heart, a cluster that leans in, a growl under the floor
    if (m === "tense") {
      const T = L.tense.gain;
      this.thump(t, 62, 36, 0.24, 0.2, T);
      this.thump(t + 0.24, 56, 34, 0.3, 0.13, T);
      if (b % 8 === 0) {
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.012, t + beat * 4);
        g.gain.linearRampToValueAtTime(0, t + beat * 8);
        const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1700; f.Q.value = 0.8;
        const trem = ctx.createOscillator(); trem.frequency.value = 7.5;
        const tg = ctx.createGain(); tg.gain.value = 0.005;
        trem.connect(tg); tg.connect(g.gain); trem.start(t); trem.stop(t + beat * 8 + 0.1);
        for (const s of [19, 20, 25.5]) {
          const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = semi(s, 1);
          o.connect(f); o.start(t); o.stop(t + beat * 8 + 0.1);
        }
        f.connect(g); g.connect(T);
      }
      if (b % 8 === 4) this.pluck(semi(pick([1, 6]), -2), t, 0.12, T, 3.5, 420, "sawtooth");
      if (r() < 0.12) this.burst(t + r() * beat, 1.4, 0.02, 6000, 1500, 4, "bandpass", T, 0.9);
    }

    // ---- alien: more of it, and more often, the deeper the tier
    {
      const A = L.alien.gain;
      if (r() < 0.035 + a * 0.16) {
        const f = semi(pick([0, 2, 6, 8, 10, 14, 18]), pick([1, 2]));
        this.bell(f, t + r() * beat, 0.02 + a * 0.02, A, 3 + r() * 3, pick([2.76, 1.41, 3.5]));
      }
      if (r() < 0.012 + a * 0.07) {
        // telemetry: a short run of pips climbing in equal steps
        const f0 = 1400 + r() * 1800, n = 3 + Math.floor(r() * 4), up = r() < 0.7 ? 1.122 : 0.891;
        for (let i = 0; i < n; i++) this.pluck(f0 * Math.pow(up, i), t + i * 0.085, 0.012 + a * 0.012, A, 0.12, 5000, "sine");
      }
      if (b === 12 && r() < 0.06 + a * 0.3) this.swell(semi(pick([0, 1, 7]), 0), t, beat * 3.6, 0.022 + a * 0.02, A);
    }

    // ---- the air of the place
    {
      const B = this.ambBus;
      if (m === "menu") {
        // outside: gusts, sand running off a ledge
        if (r() < 0.07) this.burst(t + r() * beat, 2.6, 0.018, 900, 2600, 0.6, "bandpass", B, 1.3);
        if (r() < 0.04) this.burst(t + r() * beat, 1.2, 0.01, 6500, 4000, 1.2, "highpass", B, 0.5);
      } else {
        // inside: water somewhere, the torch, the weight of the stone
        if (r() < 0.11) {
          const f = 900 + r() * 1300, at = t + r() * beat;
          this.thump(at, f, f * 0.62, 0.05, 0.03, B);
          if (r() < 0.4) this.thump(at + 0.13 + r() * 0.1, f * 1.2, f * 0.8, 0.04, 0.016, B);
        }
        const n = Math.floor(r() * 4);
        for (let i = 0; i < n; i++) this.burst(t + r() * beat, 0.012 + r() * 0.02, 0.012 + r() * 0.016, 2500 + r() * 3500, 1800, 1.5, "bandpass", B, 0.001);
        if (r() < 0.025) this.thump(t + r() * beat, 58, 34, 0.9, 0.05, B);
        if (r() < 0.03) this.burst(t + r() * beat, 0.9, 0.008, 5200, 3000, 1, "highpass", B, 0.3);
      }
    }
  }
}

export const audio = new AudioEngine();
