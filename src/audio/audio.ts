// All sound is made here with the Web Audio API: no audio files.
// Each beam color has a tone (red a low drone, blue a middle tone, green a high shimmer);
// when a rule forms the tones resolve into a chord. The score is a slow, generated oud-and-drum piece.

const SCALE = [0, 1, 4, 5, 7, 8, 10]; // D Phrygian dominant
const ROOT = 146.83;                  // D3
const note = (deg: number, oct = 0) => {
  const n = SCALE.length;
  const o = Math.floor(deg / n);
  return ROOT * Math.pow(2, (SCALE[((deg % n) + n) % n] + 12 * (o + oct)) / 12);
};

class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private reverb!: ConvolverNode;
  private noise!: AudioBuffer;
  private drones: Record<string, { gain: GainNode }> = {};
  private timer: number | null = null;
  private nextBar = 0;
  private bar = 0;
  private walk = 4;
  sfxVol = 0.8;
  musicVol = 0.6;
  alien = 0;

  /** Browsers only allow sound after a key or a click, so this is called from the first one. */
  init() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.connect(this.master);
    // a stone chamber: three seconds of decaying noise as the room's echo
    const len = ctx.sampleRate * 3.2;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) * (i < 400 ? i / 400 : 1);
    }
    this.reverb = ctx.createConvolver(); this.reverb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    this.reverb.connect(wet); wet.connect(this.master);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.volumes();
    this.makeDrones();
    this.startMusic();
  }

  volumes() {
    if (!this.ctx) return;
    this.sfxBus.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.05);
    this.musicBus.gain.setTargetAtTime(this.musicVol * 0.8, this.ctx.currentTime, 0.05);
  }

  // ------------------------------------------------------------ voices

  private pluck(freq: number, when: number, vol: number, bus: GainNode, decay = 1.4, bright = 2200, type: OscillatorType = "triangle") {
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
    g.connect(bus); g.connect(this.reverb);
    o.start(when); o2.start(when); o.stop(when + decay + 0.05); o2.stop(when + decay + 0.05);
  }

  private burst(when: number, dur: number, vol: number, f0: number, f1: number, q = 1, type: BiquadFilterType = "bandpass", wet = true) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, when); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0006, when + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    if (wet) g.connect(this.reverb);
    src.start(when, Math.random() * 1.5); src.stop(when + dur + 0.05);
  }

  private thump(when: number, f0: number, f1: number, dur: number, vol: number, bus: GainNode) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(f1, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    o.connect(g); g.connect(bus); g.connect(this.reverb);
    o.start(when); o.stop(when + dur + 0.05);
  }

  // ------------------------------------------------------------ effects

  sfx(name: string) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime + 0.005;
    const S = this.sfxBus;
    switch (name) {
      case "step": this.burst(t, 0.09, 0.16, 900 + Math.random() * 300, 300, 0.8); break;
      case "skitter": this.burst(t, 0.05, 0.12, 3200, 1800, 2); this.burst(t + 0.05, 0.05, 0.1, 3600, 2000, 2); break;
      case "push": this.burst(t, 0.26, 0.26, 420, 180, 1.2); this.thump(t, 90, 55, 0.18, 0.2, S); break;
      case "bump": this.thump(t, 120, 60, 0.12, 0.3, S); this.burst(t, 0.05, 0.1, 500, 200, 1); break;
      case "wait": this.pluck(note(0, 1), t, 0.05, S, 0.5, 900, "sine"); break;
      case "undo": this.pluck(note(4, 1), t, 0.07, S, 0.22, 1400, "sine"); this.pluck(note(2, 1), t + 0.05, 0.07, S, 0.25, 1400, "sine"); break;
      case "reset": for (let i = 0; i < 4; i++) this.pluck(note(6 - i * 2, 1), t + i * 0.05, 0.07, S, 0.3, 1500, "sine"); break;
      case "sink": this.burst(t, 0.5, 0.3, 1800, 300, 0.7, "lowpass"); this.thump(t, 200, 60, 0.3, 0.2, S); break;
      case "die": this.burst(t, 0.6, 0.3, 300, 2400, 3); this.pluck(note(1, -1), t, 0.2, S, 1.6, 700, "sawtooth"); break;
      case "dark": // the torch gutters
        this.pluck(note(4, 0), t, 0.12, S, 1.6, 900); this.pluck(note(1, 0), t + 0.18, 0.12, S, 2.2, 700);
        this.burst(t, 0.7, 0.12, 2400, 300, 0.6, "lowpass");
        break;
      case "door": this.burst(t, 0.4, 0.22, 240, 110, 2); this.thump(t + 0.3, 80, 45, 0.2, 0.25, S); break;
      case "select": this.pluck(note(4, 1), t, 0.1, S, 0.5, 1800); break;
      case "move": this.pluck(note(0, 2), t, 0.045, S, 0.18, 2400, "sine"); break;
      case "enter": [0, 2, 4, 7].forEach((d, i) => this.pluck(note(d, 0), t + i * 0.09, 0.13, S, 1.8, 1800)); break;
      case "back": this.pluck(note(2, 0), t, 0.1, S, 0.7, 1200); this.pluck(note(0, 0), t + 0.09, 0.1, S, 0.9, 1200); break;
      case "locked": this.thump(t, 110, 70, 0.15, 0.25, S); break;
      case "win": {
        [0, 2, 4, 7, 9, 11, 14].forEach((d, i) => this.pluck(note(d, 0), t + i * 0.085, 0.16, S, 2.6, 2600));
        this.pluck(note(0, -1), t, 0.2, S, 3.5, 600);
        this.burst(t + 0.5, 1.6, 0.05, 6000, 9000, 0.5, "highpass");
        break;
      }
      case "stair": [0, 4, 7, 11, 14, 18].forEach((d, i) => this.pluck(note(d, 0), t + i * 0.16, 0.16, S, 3.2, 2400)); break;
    }
  }

  /** A rule clicks into place: the three tones resolve. Negated: the same chord, left hanging. */
  rule(neg: boolean) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime + 0.01;
    const degs = neg ? [0, 3, 4] : [0, 2, 4];
    degs.forEach((d, i) => this.pluck(note(d, i === 0 ? 0 : 1), t + i * 0.035, 0.11, this.sfxBus, 1.5, 2400));
    this.pluck(note(neg ? 10 : 9, 1), t + 0.12, 0.05, this.sfxBus, 1.2, 4000, "sine");
  }

  ruleLost() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    this.pluck(note(4, 0), ctx.currentTime + 0.01, 0.06, this.sfxBus, 0.5, 800, "sine");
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
      gain.connect(this.sfxBus); gain.connect(this.reverb);
      this.drones[name] = { gain };
    };
    mk("red", [note(0, -1), note(0, -1) * 1.005, note(4, -1)], "sawtooth", 260, 0);
    mk("blue", [note(4, 0), note(4, 0) * 1.004], "triangle", 900, 0.23);
    mk("green", [note(2, 2), note(2, 2) * 1.01, note(4, 2)], "sine", 4000, 5.5);
  }

  /** Which colors of light are in the room right now (0 = none, 1 = carrying a word). */
  beams(levels: Record<string, number>) {
    if (!this.ctx) return;
    const vol: Record<string, number> = { red: 0.028, blue: 0.022, green: 0.008 };
    for (const k of Object.keys(this.drones)) {
      this.drones[k].gain.gain.setTargetAtTime((levels[k] ?? 0) * vol[k], this.ctx.currentTime, 0.5);
    }
  }

  // ------------------------------------------------------------ score

  private startMusic() {
    const ctx = this.ctx!;
    // a deep bed under everything
    const bed = ctx.createGain(); bed.gain.value = 0.05;
    const bf = ctx.createBiquadFilter(); bf.type = "lowpass"; bf.frequency.value = 180;
    for (const fr of [note(0, -2), note(0, -2) * 1.006, note(4, -2)]) {
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = fr; o.connect(bf); o.start();
    }
    bf.connect(bed); bed.connect(this.musicBus); bed.connect(this.reverb);
    this.nextBar = ctx.currentTime + 1.5;
    this.timer = window.setInterval(() => this.schedule(), 250);
  }

  private schedule() {
    const ctx = this.ctx!;
    if (ctx.state !== "running") return;
    const beat = 60 / 58;
    while (this.nextBar < ctx.currentTime + 1.2) {
      const t0 = this.nextBar;
      const M = this.musicBus;
      const phrase = this.bar % 8;
      // frame drum: dum . . tek . dum tek .
      if (phrase !== 7) {
        const pat = [1, 0, 0, 2, 0, 1, 2, 0];
        pat.forEach((p, i) => {
          const t = t0 + i * beat * 0.5;
          if (p === 1) this.thump(t, 105, 52, 0.32, 0.16, M);
          else if (p === 2 && Math.random() < 0.8) this.burstTo(M, t, 0.06, 0.035, 2600);
        });
      }
      // oud: a wandering line with rests; answers itself every other bar
      const rest = phrase === 3 || phrase === 7 || Math.random() < 0.18;
      if (!rest) {
        const n = 2 + Math.floor(Math.random() * 4);
        let t = t0 + (Math.random() < 0.5 ? 0 : beat * 0.5);
        for (let i = 0; i < n; i++) {
          this.walk += [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)];
          this.walk = Math.max(0, Math.min(11, this.walk));
          if (phrase % 4 === 2 && i === n - 1) this.walk = [0, 4, 7][Math.floor(Math.random() * 3)];
          const a = this.alien;
          this.pluck(note(this.walk, 0), t, 0.085, M, 1.3 + a * 1.5, 1700 - a * 600, a > 0.6 ? "sine" : a > 0.3 ? "triangle" : "sawtooth");
          if (Math.random() < 0.25) this.pluck(note(this.walk + 4, 0), t + 0.02, 0.03, M, 1.2, 1500, "triangle");
          t += beat * [0.5, 0.5, 1, 0.25, 1.5][Math.floor(Math.random() * 5)];
          if (t > t0 + beat * 4) break;
        }
      }
      // harp: one slow arpeggio at the turn of each long phrase
      if (phrase === 0) [0, 4, 7, 9].forEach((d, i) => this.pluck(note(d, 1), t0 + i * 0.14, 0.04, M, 3, 3000, "sine"));
      this.nextBar += beat * 4;
      this.bar++;
    }
  }

  private burstTo(bus: GainNode, when: number, dur: number, vol: number, freq: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 1.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.0005, when + dur);
    src.connect(f); f.connect(g); g.connect(bus); g.connect(this.reverb);
    src.start(when, Math.random()); src.stop(when + dur + 0.02);
  }
}

export const audio = new AudioEngine();
