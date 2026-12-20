import { EQ_HIGH_HZ, EQ_LOW_HZ, EQ_MID_Q, MIX_PARTS, type Mix, type MixPart } from '../project/mix';

/** Reverb tail length in seconds (the render keeps at least this much tail after each chunk). */
export const REVERB_SECONDS = 1.6;
/** How far a full sidechain pulls a part down (0.85 = about -16 dB at the moment the kick hits). */
const MAX_DUCK = 0.85;
/** How fast the dip happens: quick enough to clear the kick's attack without clicking. */
const DIP_SECONDS = 0.004;
/** Energy of each impulse channel: sets how loud a 100% reverb send is. */
const IMPULSE_ENERGY = 0.35;

const impulseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

/** A plate-like impulse: decaying stereo noise, generated deterministically so exports never change. */
function impulse(ctx: BaseAudioContext): AudioBuffer {
  let buf = impulseCache.get(ctx);
  if (buf) return buf;
  const len = Math.floor(ctx.sampleRate * REVERB_SECONDS);
  buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let seed = c === 0 ? 1234567 : 7654321;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      const white = (seed / 2147483647) * 2 - 1;
      const t = i / len;
      // Darken the tail as it decays, like a real room.
      const k = 0.65 - 0.5 * t;
      lp += k * (white - lp);
      d[i] = lp * Math.pow(1 - t, 2.2);
    }
  }
  // Scale so a 100% send gives a tail with about a third of the dry sound's energy, whatever the length.
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let e = 0;
    for (let i = 0; i < len; i++) e += d[i] * d[i];
    const k = Math.sqrt(IMPULSE_ENERGY / e);
    for (let i = 0; i < len; i++) d[i] *= k;
  }
  impulseCache.set(ctx, buf);
  return buf;
}

interface Strip {
  input: GainNode;
  hp: BiquadFilterNode;
  eq: [BiquadFilterNode, BiquadFilterNode, BiquadFilterNode];
  pan: StereoPannerNode;
  duck: GainNode;
  send: GainNode;
}

const dbToGain = (db: number) => Math.pow(10, db / 20);

/**
 * One channel strip per part (fader, low cut, pan, sidechain duck, reverb send) feeding the master.
 * The same mixer code runs live and in exports, so what you hear is what you export.
 */
export class Mixer {
  readonly out: AudioNode;
  private readonly strips: Record<MixPart, Strip>;
  private mix: Mix;
  /** The last dip per part, to know the gain at any later moment. */
  private readonly lastDip = new Map<MixPart, { time: number; depth: number; release: number }>();

  private readonly nyquist: number;

  constructor(ctx: BaseAudioContext, out: AudioNode, mix: Mix) {
    this.out = out;
    this.nyquist = ctx.sampleRate / 2;
    this.mix = mix;
    // Reverb return: low frequencies are cut before the reverb, so it never muddies the bass.
    const revHp = ctx.createBiquadFilter();
    revHp.type = 'highpass';
    revHp.frequency.value = 250;
    const conv = ctx.createConvolver();
    conv.normalize = false;
    conv.buffer = impulse(ctx);
    revHp.connect(conv).connect(out);
    this.strips = {} as Record<MixPart, Strip>;
    for (const id of MIX_PARTS) {
      const input = ctx.createGain();
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      // Web Audio's high/low-pass Q is in dB: -3.01 dB is a Butterworth curve, flat with no bump at the cutoff.
      hp.Q.value = -3.01;
      const eq = [ctx.createBiquadFilter(), ctx.createBiquadFilter(), ctx.createBiquadFilter()] as Strip['eq'];
      const pan = ctx.createStereoPanner();
      const duck = ctx.createGain();
      const send = ctx.createGain();
      input.connect(hp).connect(eq[0]).connect(eq[1]).connect(eq[2]).connect(pan).connect(duck).connect(out);
      duck.connect(send).connect(revHp);
      this.strips[id] = { input, hp, eq, pan, duck, send };
    }
    this.apply(mix);
  }

  /** Update every strip to new settings (cheap: called on every scheduler tick while playing). */
  apply(mix: Mix) {
    this.mix = mix;
    for (const id of MIX_PARTS) {
      const s = this.strips[id];
      const c = mix[id];
      // Every voice is mono and a centred equal-power panner sends it at -3 dB to each side: make that up,
      // so a flat mix is exactly as loud as the voices were before they went through the mixer.
      s.input.gain.value = dbToGain(c.level) * Math.SQRT2;
      // "Off" is a low-pass at the Nyquist frequency, which Web Audio defines as an exact pass-through:
      // the flat mix stays bit-for-bit the sound of the instruments, and the graph never has to change.
      if (c.lowCut > 0) {
        s.hp.type = 'highpass';
        s.hp.frequency.value = c.lowCut;
      } else {
        s.hp.type = 'lowpass';
        s.hp.frequency.value = this.nyquist;
      }
      this.band(s.eq[0], 'lowshelf', EQ_LOW_HZ, c.eqLow);
      this.band(s.eq[1], 'peaking', c.eqMidFreq, c.eqMid);
      this.band(s.eq[2], 'highshelf', EQ_HIGH_HZ, c.eqHigh);
      s.pan.pan.value = c.pan;
      s.send.gain.value = c.reverb;
    }
  }

  /** One EQ band. At 0 dB it becomes the exact pass-through (low-pass at Nyquist), like the low cut's "Off". */
  private band(f: BiquadFilterNode, type: 'lowshelf' | 'peaking' | 'highshelf', freq: number, gainDb: number) {
    if (gainDb === 0) {
      f.type = 'lowpass';
      f.frequency.value = this.nyquist;
      f.Q.value = -3.01;
      f.gain.value = 0;
      return;
    }
    f.type = type;
    f.frequency.value = freq;
    f.gain.value = gainDb;
    // Shelves ignore Q; the bell uses it for its width.
    f.Q.value = EQ_MID_Q;
  }

  /** The sidechain gain the last dip leaves at `time`. */
  private gainAt(id: MixPart, time: number): number {
    const d = this.lastDip.get(id);
    if (!d || time >= d.time + d.release) return 1;
    if (time <= d.time) return 1;
    if (time < d.time + DIP_SECONDS) return 1 - d.depth * ((time - d.time) / DIP_SECONDS);
    return 1 - d.depth + d.depth * ((time - d.time - DIP_SECONDS) / (d.release - DIP_SECONDS));
  }

  input(part: MixPart): AudioNode {
    return this.strips[part].input;
  }

  /** The kick just hit at `time`: dip every part with sidechain set, then let it swell back over `release` seconds. */
  duckAt(time: number, release: number) {
    for (const id of MIX_PARTS) {
      const depth = this.mix[id].duck * MAX_DUCK;
      if (depth <= 0) continue;
      const g = this.strips[id].duck.gain;
      // Anchor the gain it has right now, then dip and swell back. Browsers disagree on what
      // cancelAndHoldAtTime does between ramps, so the anchor is computed here instead.
      g.cancelScheduledValues(time);
      // Ramping (rather than jumping) to the anchor continues a swell that the new kick interrupts exactly.
      if (this.lastDip.has(id)) g.linearRampToValueAtTime(this.gainAt(id, time), time);
      else g.setValueAtTime(1, time);
      g.linearRampToValueAtTime(1 - depth, time + DIP_SECONDS);
      g.linearRampToValueAtTime(1, time + release);
      this.lastDip.set(id, { time, depth, release });
    }
  }
}
