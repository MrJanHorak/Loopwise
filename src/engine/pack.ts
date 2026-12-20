/**
 * The Loopwise sound pack: one-shots made entirely in code.
 *
 * Every sound is a recipe that renders with Web Audio. Its noise comes from a seeded generator, so a recipe
 * renders the same sound every time (to within float rounding) and nothing is stored as an audio file. These sounds are released under
 * CC0 1.0 (public domain): anyone may use them in anything, including commercial releases, with no credit
 * needed. See docs/sound-pack.md.
 *
 * Tonal sounds are pitched on C. The sampler tunes them to the project's key when they are loaded.
 */

export type PackGroup = 'Drums' | 'Percussion' | 'Tonal' | 'FX' | 'Texture';
export const PACK_GROUPS: PackGroup[] = ['Drums', 'Percussion', 'Tonal', 'FX', 'Texture'];

export interface PackSound {
  id: string;
  name: string;
  group: PackGroup;
  /** Length in seconds, tail included. */
  seconds: number;
  /** Pitched on C, so it can follow the key. */
  tonal?: boolean;
  build: (s: Synth) => void;
}

export const PACK_SAMPLE_RATE = 44100;
/** Sampler ids of pack sounds start with this; the rest of the id names the recipe. */
export const PACK_PREFIX = 'pack:';

const C1 = 32.703;
const C2 = 65.406;
const C3 = 130.81;
const C4 = 261.63;
const C5 = 523.25;
const semis = (f: number, st: number) => f * 2 ** (st / 12);

/** mulberry32: a tiny seeded generator, so noise is the same on every render. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Env = { at?: number; attack?: number; peak?: number; hold?: number; decay: number; curve?: 'exp' | 'lin' };

/** A small toolkit over an OfflineAudioContext, for writing recipes in a few lines. */
export class Synth {
  readonly out: GainNode;
  private seed: number;
  constructor(readonly ctx: OfflineAudioContext, seed: number) {
    this.seed = seed;
    this.out = ctx.createGain();
    this.out.connect(ctx.destination);
  }

  /** A gain with an attack/decay envelope, wired to `to` (the output by default). */
  env(e: Env, to: AudioNode = this.out): GainNode {
    const g = this.ctx.createGain();
    const at = e.at ?? 0;
    const peak = e.peak ?? 1;
    const top = at + (e.attack ?? 0.002);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, top);
    g.gain.setValueAtTime(peak, top + (e.hold ?? 0));
    if (e.curve === 'lin') g.gain.linearRampToValueAtTime(0, top + (e.hold ?? 0) + e.decay);
    else {
      g.gain.exponentialRampToValueAtTime(0.0001, top + (e.hold ?? 0) + e.decay);
      g.gain.setValueAtTime(0, top + (e.hold ?? 0) + e.decay);
    }
    g.connect(to);
    return g;
  }

  /** An oscillator, optionally gliding from `from` to `freq`. */
  osc(type: OscillatorType, freq: number, to: AudioNode, opts: { at?: number; from?: number; glide?: number; stop?: number; detune?: number } = {}) {
    const o = this.ctx.createOscillator();
    o.type = type;
    const at = opts.at ?? 0;
    o.detune.value = opts.detune ?? 0;
    if (opts.from) {
      o.frequency.setValueAtTime(opts.from, at);
      o.frequency.exponentialRampToValueAtTime(freq, at + (opts.glide ?? 0.05));
    } else o.frequency.setValueAtTime(freq, at);
    o.connect(to);
    o.start(at);
    o.stop(opts.stop ?? this.ctx.length / this.ctx.sampleRate);
    return o;
  }

  /** Seeded white noise, `seconds` long. Each call draws fresh (but repeatable) noise. */
  noise(to: AudioNode, opts: { at?: number; seconds?: number; color?: 'white' | 'pink' | 'crackle'; density?: number } = {}) {
    const len = Math.max(1, Math.round((opts.seconds ?? this.ctx.length / this.ctx.sampleRate) * this.ctx.sampleRate));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    const rnd = seeded(this.seed++ * 7919 + 17);
    if (opts.color === 'crackle') {
      // Sparse clicks of random size and polarity, like dust on a record.
      const density = opts.density ?? 30;
      for (let i = 0; i < len; i++) if (rnd() < density / this.ctx.sampleRate) d[i] = (rnd() * 2 - 1) * (0.3 + rnd() * 0.7);
    } else if (opts.color === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = rnd() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      }
    } else for (let i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(to);
    src.start(opts.at ?? 0);
    return src;
  }

  filter(type: BiquadFilterType, freq: number, to: AudioNode, q = 0.7, sweep?: { to: number; over: number; at?: number }) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, sweep?.at ?? 0);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep.to, (sweep.at ?? 0) + sweep.over);
    f.Q.value = q;
    f.connect(to);
    return f;
  }

  /** Soft clipping, for warmth and grit. */
  drive(amount: number, to: AudioNode) {
    const ws = this.ctx.createWaveShaper();
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
    }
    ws.curve = curve;
    ws.connect(to);
    return ws;
  }

  /** Stereo position, -1 left to 1 right. */
  pan(value: number, to: AudioNode) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = value;
    p.connect(to);
    return p;
  }

  /** A short feedback delay, for space and echo throws. */
  delay(time: number, feedback: number, to: AudioNode) {
    const input = this.ctx.createGain();
    const d = this.ctx.createDelay(2);
    const fb = this.ctx.createGain();
    d.delayTime.value = time;
    fb.gain.value = feedback;
    input.connect(to);
    input.connect(d);
    d.connect(fb);
    fb.connect(d);
    d.connect(to);
    return input;
  }

  /** Two detuned saws through one envelope: a fat synth voice. */
  supersaw(freq: number, to: AudioNode, at = 0) {
    for (const dt of [-12, 0, 12]) this.osc('sawtooth', freq, to, { at, detune: dt });
  }
}

const kick = (s: Synth, o: { from: number; to: number; glide: number; decay: number; click?: number; drive?: number }) => {
  const chain = o.drive ? s.drive(o.drive, s.out) : s.out;
  s.osc('sine', o.to, s.env({ decay: o.decay, peak: 0.95 }, chain), { from: o.from, glide: o.glide });
  if (o.click) s.noise(s.filter('highpass', 3000, s.env({ decay: 0.012, peak: o.click })), { seconds: 0.03 });
};

const hat = (s: Synth, decay: number, peak = 0.5, at = 0, tone = 7000) => {
  const env = s.env({ at, decay, peak });
  const hp = s.filter('highpass', tone, env);
  // Six square partials at inharmonic ratios, the classic metallic hat, plus a little noise.
  for (const r of [2, 3, 4.16, 5.43, 6.79, 8.21]) s.osc('square', 40 * r * 3.1, s.env({ at, decay, peak: 0.07 }, hp), { at });
  s.noise(s.filter('highpass', 9000, s.env({ at, decay: decay * 0.8, peak: peak * 0.6 })), { at, seconds: decay + 0.05 });
};

const clap = (s: Synth, spread: number, decay: number, width = 0) => {
  // A few quick bursts then a tail: several hands, slightly out of time.
  [0, 0.011, 0.023, 0.034].forEach((at, i) => {
    const p = s.pan(width ? (i % 2 ? width : -width) : 0, s.out);
    s.noise(s.filter('bandpass', 1200, s.env({ at: at * spread, decay: i < 3 ? 0.01 : decay, peak: 0.6 }, p), 1.2), { at: at * spread, seconds: decay + 0.05 });
  });
};

const tom = (s: Synth, f: number, decay: number) => {
  s.osc('sine', f, s.env({ decay, peak: 0.85 }), { from: f * 1.6, glide: 0.04 });
  s.osc('triangle', f * 1.5, s.env({ decay: decay * 0.4, peak: 0.15 }));
  s.noise(s.filter('bandpass', f * 4, s.env({ decay: 0.03, peak: 0.25 })), { seconds: 0.05 });
};

const conga = (s: Synth, f: number, slap = false) => {
  s.osc('sine', f, s.env({ decay: slap ? 0.12 : 0.28, peak: 0.8 }), { from: f * 1.25, glide: 0.015 });
  if (slap) s.noise(s.filter('bandpass', 2400, s.env({ decay: 0.04, peak: 0.45 }), 1.5), { seconds: 0.06 });
  else s.osc('sine', f * 2.4, s.env({ decay: 0.05, peak: 0.15 }));
};

/** A chord stab on C: root, fifth, octave (and a tenth on top if `third`). Fifths fit any key, major or minor. */
const stabNotes = (root: number) => [root, semis(root, 7), root * 2];

export const PACK: PackSound[] = [
  // ---- Drums
  { id: 'kick-punch', name: 'Kick: punchy', group: 'Drums', seconds: 0.5, build: (s) => kick(s, { from: 220, to: 52, glide: 0.035, decay: 0.38, click: 0.35, drive: 2 }) },
  { id: 'kick-deep', name: 'Kick: deep', group: 'Drums', seconds: 0.9, build: (s) => kick(s, { from: 150, to: 44, glide: 0.06, decay: 0.8 }) },
  { id: 'kick-tight', name: 'Kick: tight', group: 'Drums', seconds: 0.3, build: (s) => kick(s, { from: 300, to: 62, glide: 0.02, decay: 0.18, click: 0.5, drive: 3 }) },
  { id: 'kick-dusty', name: 'Kick: dusty', group: 'Drums', seconds: 0.5, build: (s) => {
    kick(s, { from: 180, to: 55, glide: 0.04, decay: 0.32, drive: 5 });
    s.noise(s.filter('lowpass', 1500, s.env({ decay: 0.2, peak: 0.1 })), { seconds: 0.25 });
  } },
  { id: 'snare-crack', name: 'Snare: crack', group: 'Drums', seconds: 0.4, build: (s) => {
    s.osc('triangle', 190, s.env({ decay: 0.1, peak: 0.5 }), { from: 260, glide: 0.02 });
    s.noise(s.filter('highpass', 1800, s.env({ decay: 0.2, peak: 0.6 })), { seconds: 0.3 });
  } },
  { id: 'snare-lofi', name: 'Snare: lo-fi', group: 'Drums', seconds: 0.4, build: (s) => {
    const chain = s.filter('lowpass', 4000, s.drive(4, s.out));
    s.osc('triangle', 170, s.env({ decay: 0.12, peak: 0.45 }, chain));
    s.noise(s.filter('bandpass', 1800, s.env({ decay: 0.22, peak: 0.6 }, chain), 0.8), { seconds: 0.3 });
  } },
  { id: 'clap-wide', name: 'Clap: wide', group: 'Drums', seconds: 0.5, build: (s) => clap(s, 1.4, 0.3, 0.5) },
  { id: 'clap-tight', name: 'Clap: tight', group: 'Drums', seconds: 0.3, build: (s) => clap(s, 0.7, 0.12) },
  { id: 'hat-closed', name: 'Hat: closed', group: 'Drums', seconds: 0.12, build: (s) => hat(s, 0.05) },
  { id: 'hat-open', name: 'Hat: open', group: 'Drums', seconds: 0.6, build: (s) => hat(s, 0.45, 0.4) },
  { id: 'ride', name: 'Ride', group: 'Drums', seconds: 1.5, build: (s) => {
    hat(s, 1.3, 0.25, 0, 5000);
    s.osc('sine', 3150, s.env({ decay: 0.8, peak: 0.06 }));
  } },
  { id: 'crash', name: 'Crash', group: 'Drums', seconds: 2.5, build: (s) => {
    s.noise(s.filter('highpass', 3500, s.env({ attack: 0.005, decay: 2.2, peak: 0.55 })), { seconds: 2.5 });
    hat(s, 1.6, 0.2, 0, 4000);
  } },

  // ---- Percussion
  { id: 'rim', name: 'Rimshot', group: 'Percussion', seconds: 0.15, build: (s) => {
    s.osc('square', 1700, s.filter('bandpass', 1700, s.env({ decay: 0.03, peak: 0.5 }), 4));
    s.osc('triangle', 480, s.env({ decay: 0.04, peak: 0.4 }));
  } },
  { id: 'snap', name: 'Finger snap', group: 'Percussion', seconds: 0.2, build: (s) => {
    s.noise(s.filter('bandpass', 2600, s.env({ decay: 0.06, peak: 0.9 }), 3), { seconds: 0.1 });
  } },
  { id: 'shaker', name: 'Shaker', group: 'Percussion', seconds: 0.2, build: (s) => {
    s.noise(s.filter('highpass', 5000, s.env({ attack: 0.03, decay: 0.09, peak: 0.45, curve: 'lin' })), { seconds: 0.2 });
  } },
  { id: 'tambourine', name: 'Tambourine', group: 'Percussion', seconds: 0.4, build: (s) => {
    s.noise(s.filter('highpass', 6000, s.env({ decay: 0.3, peak: 0.4 })), { seconds: 0.4 });
    for (const f of [5200, 6800, 8400]) s.osc('sine', f, s.env({ decay: 0.25, peak: 0.05 }));
  } },
  { id: 'conga-high', name: 'Conga: high', group: 'Percussion', seconds: 0.4, build: (s) => conga(s, 330) },
  { id: 'conga-low', name: 'Conga: low', group: 'Percussion', seconds: 0.45, build: (s) => conga(s, 220) },
  { id: 'conga-slap', name: 'Conga: slap', group: 'Percussion', seconds: 0.3, build: (s) => conga(s, 300, true) },
  { id: 'bongo', name: 'Bongo', group: 'Percussion', seconds: 0.25, build: (s) => conga(s, 480) },
  { id: 'cowbell', name: 'Cowbell', group: 'Percussion', seconds: 0.4, build: (s) => {
    const bp = s.filter('bandpass', 800, s.env({ decay: 0.3, peak: 0.6 }), 1.2);
    s.osc('square', 540, bp);
    s.osc('square', 800, bp);
  } },
  { id: 'clave', name: 'Clave', group: 'Percussion', seconds: 0.15, build: (s) => s.osc('sine', 2500, s.env({ decay: 0.06, peak: 0.7 })) },
  { id: 'woodblock', name: 'Woodblock', group: 'Percussion', seconds: 0.15, build: (s) => {
    s.osc('sine', 1050, s.env({ decay: 0.05, peak: 0.7 }), { from: 1400, glide: 0.005 });
    s.osc('sine', 2900, s.env({ decay: 0.02, peak: 0.2 }));
  } },
  { id: 'tom-low', name: 'Tom: low', group: 'Percussion', seconds: 0.6, build: (s) => tom(s, 95, 0.5) },
  { id: 'tom-high', name: 'Tom: high', group: 'Percussion', seconds: 0.4, build: (s) => tom(s, 180, 0.32) },
  { id: 'triangle', name: 'Triangle', group: 'Percussion', seconds: 1.5, build: (s) => {
    for (const [f, p] of [[4100, 0.25], [6150, 0.1], [9500, 0.05]] as const) s.osc('sine', f, s.env({ decay: 1.3, peak: p }));
  } },
  { id: 'log-drum', name: 'Log drum', group: 'Percussion', seconds: 0.8, tonal: true, build: (s) => {
    // The amapiano log drum: a pitched, rubbery thump with a short hollow knock.
    const chain = s.drive(2.5, s.out);
    s.osc('sine', C2, s.env({ decay: 0.65, peak: 0.8 }, chain), { from: C2 * 1.5, glide: 0.03 });
    s.osc('triangle', C3, s.filter('lowpass', 900, s.env({ decay: 0.15, peak: 0.35 }, chain)));
  } },

  // ---- Tonal (pitched on C; the sampler moves them to your key)
  { id: '808', name: '808 bass', group: 'Tonal', seconds: 2, tonal: true, build: (s) => {
    s.osc('sine', C2, s.env({ decay: 1.8, peak: 0.9 }, s.drive(1.8, s.out)), { from: C2 * 2.2, glide: 0.04 });
  } },
  { id: 'sub-hit', name: 'Sub hit', group: 'Tonal', seconds: 1, tonal: true, build: (s) => s.osc('sine', C2, s.env({ attack: 0.005, decay: 0.9, peak: 0.85 })) },
  { id: 'reese', name: 'Reese bass', group: 'Tonal', seconds: 1.5, tonal: true, build: (s) => {
    const lp = s.filter('lowpass', 700, s.env({ attack: 0.01, hold: 0.9, decay: 0.4, peak: 0.45, curve: 'lin' }));
    s.osc('sawtooth', C2, lp, { detune: -14 });
    s.osc('sawtooth', C2, lp, { detune: 14 });
    s.osc('sine', C1 * 2, lp);
  } },
  { id: 'stab-fifths', name: 'Stab: fifths', group: 'Tonal', seconds: 0.6, tonal: true, build: (s) => {
    const lp = s.filter('lowpass', 3500, s.env({ decay: 0.4, peak: 0.25 }), 1, { to: 900, over: 0.3 });
    for (const f of stabNotes(C4)) s.supersaw(f, lp);
  } },
  { id: 'stab-organ', name: 'Stab: house organ', group: 'Tonal', seconds: 0.7, tonal: true, build: (s) => {
    // Sine "drawbars" at octaves and fifths: the 90s house organ stab.
    const g = s.env({ decay: 0.5, peak: 0.16 }, s.drive(1.5, s.out));
    for (const f of stabNotes(C4)) for (const [m, a] of [[0.5, 0.8], [1, 1], [2, 0.6], [3, 0.4], [4, 0.25]] as const) s.osc('sine', f * m, s.env({ decay: 0.55, peak: a }, g));
  } },
  { id: 'stab-brass', name: 'Stab: brass', group: 'Tonal', seconds: 0.6, tonal: true, build: (s) => {
    const lp = s.filter('lowpass', 600, s.env({ attack: 0.02, decay: 0.45, peak: 0.3 }), 2, { to: 4000, over: 0.06 });
    for (const f of [C3, C4]) s.supersaw(f, lp);
  } },
  { id: 'pluck', name: 'Pluck', group: 'Tonal', seconds: 0.6, tonal: true, build: (s) => {
    s.osc('sawtooth', C4, s.filter('lowpass', 5000, s.env({ decay: 0.35, peak: 0.4 }), 3, { to: 300, over: 0.25 }));
  } },
  { id: 'bell', name: 'Bell', group: 'Tonal', seconds: 2, tonal: true, build: (s) => {
    // Inharmonic partials, the way a struck bell rings.
    for (const [r, a, d] of [[1, 0.4, 1.8], [2.76, 0.18, 1.1], [5.4, 0.1, 0.6], [8.9, 0.05, 0.3]] as const) s.osc('sine', C5 * r, s.env({ decay: d, peak: a }));
  } },
  { id: 'keys-ep', name: 'Electric piano', group: 'Tonal', seconds: 1.5, tonal: true, build: (s) => {
    // A two-operator FM tine, the soft electric-piano sound of R&B.
    const carrier = s.ctx.createOscillator();
    const mod = s.ctx.createOscillator();
    const depth = s.ctx.createGain();
    carrier.frequency.value = C4;
    mod.frequency.value = C4;
    depth.gain.setValueAtTime(C4 * 2.5, 0);
    depth.gain.exponentialRampToValueAtTime(C4 * 0.2, 0.4);
    mod.connect(depth).connect(carrier.frequency);
    carrier.connect(s.env({ decay: 1.4, peak: 0.45 }));
    s.osc('sine', C4 * 14, s.env({ decay: 0.03, peak: 0.04 }));
    for (const o of [carrier, mod]) {
      o.start(0);
      o.stop(1.5);
    }
  } },
  { id: 'vox-ah', name: 'Synth voice: "ah"', group: 'Tonal', seconds: 1.2, tonal: true, build: (s) => {
    // A synthesized vowel (no recording of anyone): a buzzy source through three formant filters.
    const out = s.env({ attack: 0.06, hold: 0.7, decay: 0.35, peak: 0.6, curve: 'lin' });
    const formants = [[800, 1], [1150, 0.5], [2900, 0.25]].map(([f, a]) => s.filter('bandpass', f, s.env({ attack: 0.001, hold: 1.2, decay: 0.01, peak: a * 3 }, out), 6));
    const vib = s.ctx.createOscillator();
    const vibDepth = s.ctx.createGain();
    vib.frequency.value = 5.2;
    vibDepth.gain.value = 12;
    vib.connect(vibDepth);
    const src = s.osc('sawtooth', C4, s.ctx.createGain());
    vibDepth.connect(src.detune);
    vib.start(0.2);
    for (const f of formants) src.connect(f);
  } },
  { id: 'pad-air', name: 'Pad: air', group: 'Tonal', seconds: 4, tonal: true, build: (s) => {
    const g = s.env({ attack: 1.2, hold: 1.6, decay: 1.2, peak: 0.12, curve: 'lin' }, s.filter('lowpass', 2500, s.out));
    for (const f of [C3, semis(C3, 7), C4, semis(C4, 7)]) {
      s.supersaw(f, s.pan(f > C4 ? 0.4 : -0.4, g));
    }
  } },

  // ---- FX
  { id: 'riser-noise', name: 'Riser: noise', group: 'FX', seconds: 4, build: (s) => {
    s.noise(s.filter('bandpass', 300, s.env({ attack: 3.9, decay: 0.08, peak: 0.6, curve: 'lin' }), 2, { to: 9000, over: 3.9 }), { seconds: 4 });
  } },
  { id: 'riser-tone', name: 'Riser: tone', group: 'FX', seconds: 4, build: (s) => {
    const g = s.env({ attack: 3.9, decay: 0.08, peak: 0.18, curve: 'lin' });
    for (const dt of [-20, 0, 20]) s.osc('sawtooth', 2000, g, { from: 100, glide: 3.9, detune: dt });
  } },
  { id: 'downlifter', name: 'Downlifter', group: 'FX', seconds: 2, build: (s) => {
    s.noise(s.filter('bandpass', 8000, s.env({ decay: 1.9, peak: 0.6, curve: 'lin' }), 2, { to: 200, over: 1.9 }), { seconds: 2 });
  } },
  { id: 'impact', name: 'Impact', group: 'FX', seconds: 3, build: (s) => {
    s.osc('sine', 38, s.env({ decay: 2.6, peak: 0.95 }, s.drive(2, s.out)), { from: 120, glide: 0.25 });
    s.noise(s.filter('lowpass', 6000, s.env({ decay: 1.2, peak: 0.4 }), 0.7, { to: 200, over: 1 }), { seconds: 1.5 });
  } },
  { id: 'reverse-cymbal', name: 'Reverse cymbal', group: 'FX', seconds: 2, build: (s) => {
    s.noise(s.filter('highpass', 4000, s.env({ attack: 1.95, decay: 0.03, peak: 0.5 })), { seconds: 2 });
  } },
  { id: 'sweep-down', name: 'Sweep down', group: 'FX', seconds: 1, build: (s) => {
    s.noise(s.filter('lowpass', 12000, s.env({ decay: 0.95, peak: 0.5, curve: 'lin' }), 6, { to: 150, over: 0.9 }), { seconds: 1 });
  } },
  { id: 'zap', name: 'Zap', group: 'FX', seconds: 0.4, build: (s) => s.osc('square', 80, s.env({ decay: 0.3, peak: 0.3 }), { from: 3000, glide: 0.25 }) },
  { id: 'siren', name: 'Dub siren', group: 'FX', seconds: 2.5, build: (s) => {
    const o = s.osc('square', 700, s.filter('lowpass', 3000, s.delay(0.3, 0.45, s.env({ hold: 0.9, decay: 0.3, peak: 0.18, curve: 'lin' }))));
    const lfo = s.ctx.createOscillator();
    const amt = s.ctx.createGain();
    lfo.type = 'triangle';
    lfo.frequency.value = 6;
    amt.gain.value = 1200;
    lfo.connect(amt).connect(o.detune);
    lfo.start(0);
    lfo.stop(2.5);
  } },
  { id: 'tape-stop', name: 'Tape stop', group: 'FX', seconds: 1, tonal: true, build: (s) => {
    for (const f of stabNotes(C3)) s.osc('sawtooth', f / 8, s.filter('lowpass', 2500, s.env({ hold: 0.6, decay: 0.3, peak: 0.12, curve: 'lin' }), 0.7, { to: 200, over: 0.8 }), { from: f, glide: 0.85 });
  } },
  { id: 'laser', name: 'Laser', group: 'FX', seconds: 0.6, build: (s) => s.osc('sine', 300, s.delay(0.12, 0.4, s.env({ decay: 0.15, peak: 0.4 })), { from: 4000, glide: 0.12 }) },
  { id: 'echo-stab', name: 'Echo stab', group: 'FX', seconds: 2.5, tonal: true, build: (s) => {
    const d = s.delay(0.375, 0.55, s.filter('lowpass', 2500, s.out));
    for (const f of stabNotes(C4)) s.osc('square', f, s.env({ decay: 0.12, peak: 0.12 }, d));
  } },

  // ---- Texture
  { id: 'vinyl', name: 'Vinyl crackle', group: 'Texture', seconds: 4, build: (s) => {
    s.noise(s.filter('bandpass', 2500, s.env({ attack: 0.05, hold: 3.8, decay: 0.1, peak: 0.9, curve: 'lin' }), 0.5), { color: 'crackle', density: 40 });
    s.noise(s.filter('lowpass', 1200, s.env({ attack: 0.05, hold: 3.8, decay: 0.1, peak: 0.04, curve: 'lin' })));
  } },
  { id: 'tape-hiss', name: 'Tape hiss', group: 'Texture', seconds: 4, build: (s) => {
    s.noise(s.filter('highpass', 3000, s.env({ attack: 0.2, hold: 3.5, decay: 0.2, peak: 0.12, curve: 'lin' })), { color: 'pink' });
  } },
  { id: 'rain', name: 'Rain', group: 'Texture', seconds: 4, build: (s) => {
    const g = s.env({ attack: 0.4, hold: 3.2, decay: 0.3, peak: 0.5, curve: 'lin' });
    s.noise(s.pan(-0.4, s.filter('bandpass', 5000, g, 0.4)), { color: 'crackle', density: 900 });
    s.noise(s.pan(0.4, s.filter('bandpass', 4000, g, 0.4)), { color: 'crackle', density: 900 });
    s.noise(s.filter('lowpass', 800, s.env({ attack: 0.4, hold: 3.2, decay: 0.3, peak: 0.08, curve: 'lin' })), { color: 'pink' });
  } },
  { id: 'wind', name: 'Wind', group: 'Texture', seconds: 4, build: (s) => {
    const bp = s.filter('bandpass', 400, s.env({ attack: 1, hold: 2, decay: 0.9, peak: 0.5, curve: 'lin' }), 3, { to: 1400, over: 2 });
    s.noise(bp, { color: 'pink' });
  } },
  { id: 'radio', name: 'Radio static', group: 'Texture', seconds: 3, build: (s) => {
    const g = s.env({ attack: 0.05, hold: 2.8, decay: 0.1, peak: 0.25, curve: 'lin' }, s.drive(3, s.out));
    s.noise(s.filter('bandpass', 1800, g, 1.5));
    s.osc('sine', 1450, s.env({ attack: 0.3, hold: 1, decay: 1, peak: 0.03 }, g));
  } },
  { id: 'room', name: 'Room tone', group: 'Texture', seconds: 4, build: (s) => {
    s.noise(s.filter('lowpass', 500, s.env({ attack: 0.3, hold: 3.4, decay: 0.3, peak: 0.25, curve: 'lin' })), { color: 'pink' });
    s.osc('sine', 60, s.env({ attack: 0.3, hold: 3.4, decay: 0.3, peak: 0.01, curve: 'lin' }));
  } },
];

const byId = new Map(PACK.map((p) => [p.id, p]));
export const packSound = (id: string) => byId.get(id);
export const isPackId = (sampleId: string | null): sampleId is string => !!sampleId && sampleId.startsWith(PACK_PREFIX);
export const packIdOf = (sampleId: string) => sampleId.slice(PACK_PREFIX.length);

/**
 * How far to shift a sound pitched on C to reach the key's tonic, in semitones: the nearest way,
 * up to 6 up or 5 down, so the sound stays close to its natural range.
 */
export function tuneToKey(tonic: number): number {
  const t = ((tonic % 12) + 12) % 12;
  return t > 6 ? t - 12 : t;
}

/** Render one pack sound to an AudioBuffer (stereo, 44.1 kHz), peak-normalized to -1 dBFS. */
export async function renderPackSound(sound: PackSound, make = (len: number) => new OfflineAudioContext(2, len, PACK_SAMPLE_RATE)): Promise<AudioBuffer> {
  const ctx = make(Math.round(sound.seconds * PACK_SAMPLE_RATE));
  // Seed from the id, so each sound has its own repeatable noise.
  let seed = 0;
  for (const ch of sound.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  sound.build(new Synth(ctx, seed));
  const buf = await ctx.startRendering();
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) for (const v of buf.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) {
    const k = 0.891 / peak;
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] *= k;
    }
  }
  return buf;
}
