import type { DrumVoice } from '../project/schema';
import { DEFAULT_SOUND, type Sound } from '../project/sound';

/**
 * Every sound in v1 is synthesized here with plain Web Audio, so Loopwise owns it outright
 * (no sample licences) and the same code runs live and in offline export rendering.
 */

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ctx);
  if (!buf) {
    buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Deterministic noise so exports are identical every time.
    let seed = 22222;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    noiseCache.set(ctx, buf);
  }
  return buf;
}

function envGain(ctx: BaseAudioContext, out: AudioNode, time: number, peak: number, decay: number, attack = 0.001) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(peak, time + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
  g.connect(out);
  return g;
}

function noise(ctx: BaseAudioContext, time: number, dur: number) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  // Offset into the noise varies per hit (so repeats don't sound identical) but stays deterministic.
  src.start(time, (time * 7.31) % 1);
  src.stop(time + dur);
  return src;
}

export function triggerDrum(
  ctx: BaseAudioContext,
  out: AudioNode,
  voice: DrumVoice,
  time: number,
  velocity: number,
  sound: Sound = DEFAULT_SOUND,
) {
  const v = Math.max(0, Math.min(1, velocity));
  switch (voice) {
    case 'kick': {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const k = sound.kick;
      // A fast pitch drop from "punch" down to "tune" is what makes a synth kick sound like a kick.
      osc.frequency.setValueAtTime(k.punch, time);
      osc.frequency.exponentialRampToValueAtTime(k.tune, time + 0.09);
      osc.frequency.exponentialRampToValueAtTime(k.tune * 0.875, time + 0.4);
      const g = envGain(ctx, out, time, 1.0 * v, k.decay, 0.002);
      osc.connect(g);
      osc.start(time);
      osc.stop(time + k.decay + 0.08);
      // Click transient so the kick cuts through on small speakers.
      const click = noise(ctx, time, 0.01);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2500;
      if (k.click > 0) click.connect(hp).connect(envGain(ctx, out, time, k.click * v, 0.008));
      break;
    }
    case 'snare': {
      const body = ctx.createOscillator();
      body.type = 'triangle';
      const sn = sound.snare;
      body.frequency.setValueAtTime(sn.tone, time);
      // Multiply before dividing so the default lands on exactly 170 Hz, as before.
      body.frequency.exponentialRampToValueAtTime((sn.tone * 170) / 220, time + 0.08);
      body.connect(envGain(ctx, out, time, 0.6 * v, 0.12));
      body.start(time);
      body.stop(time + 0.2);
      const n = noise(ctx, time, Math.max(0.25, sn.decay + 0.07));
      const bp = ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.value = 1800;
      if (sn.snap > 0) n.connect(bp).connect(envGain(ctx, out, time, sn.snap * v, sn.decay));
      break;
    }
    case 'clap': {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400;
      bp.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, time);
      // Three quick bursts then a tail: the "many hands" sound of a clap.
      const bursts = [0, 0.011, 0.022];
      for (const b of bursts) {
        g.gain.setValueAtTime(3.2 * v, time + b);
        g.gain.exponentialRampToValueAtTime(0.35 * v, time + b + 0.009);
      }
      g.gain.setValueAtTime(2.2 * v, time + 0.031);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
      const n = noise(ctx, time, 0.25);
      n.connect(bp).connect(g).connect(out);
      break;
    }
    case 'closedHat':
    case 'openHat': {
      const open = voice === 'openHat';
      const h = sound.hats;
      const decay = open ? h.openDecay : h.closedDecay;
      const n = noise(ctx, time, decay + (open ? 0.07 : 0.035));
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = open ? h.brightness - 1000 : h.brightness;
      const peak = ctx.createBiquadFilter();
      peak.type = 'peaking';
      peak.frequency.value = 10000;
      peak.gain.value = 6;
      n.connect(hp).connect(peak).connect(envGain(ctx, out, time, (open ? 0.26 : 0.34) * v, decay));
      break;
    }
  }
}

/** A round sub bass: sine plus a little saturation-like triangle for audibility on laptop speakers. */
export function triggerBass(
  ctx: BaseAudioContext,
  out: AudioNode,
  time: number,
  velocity: number,
  frequency: number,
  duration: number,
  sound: Sound = DEFAULT_SOUND,
) {
  const v = Math.max(0, Math.min(1, velocity));
  const b = sound.bass;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = b.cutoff;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(0.42 * v, time + 0.006);
  // Long notes (808s) decay a little as they ring, like the classic drum machine.
  g.gain.linearRampToValueAtTime((duration > 0.3 ? 0.25 : 0.42) * v, time + Math.max(0.01, duration - 0.03));
  g.gain.linearRampToValueAtTime(0, time + duration);
  lp.connect(g).connect(out);
  const sine = ctx.createOscillator();
  sine.type = b.wave;
  sine.frequency.value = frequency;
  const tri = ctx.createOscillator();
  tri.type = 'triangle';
  tri.frequency.value = frequency * 2;
  const triGain = ctx.createGain();
  triGain.gain.value = b.harmonics;
  sine.connect(lp);
  tri.connect(triGain).connect(lp);
  for (const o of [sine, tri]) {
    o.start(time);
    o.stop(time + duration + 0.01);
  }
}

/**
 * A soft electric-piano style keys voice: two slightly detuned oscillators through a warm
 * low-pass filter, with a quick attack and a gentle decay. Good for R&B chords and house stabs.
 */
export function triggerKeys(
  ctx: BaseAudioContext,
  out: AudioNode,
  time: number,
  frequency: number,
  velocity: number,
  duration: number,
  sound: Sound = DEFAULT_SOUND,
) {
  const v = Math.max(0, Math.min(1, velocity)) * 0.16;
  const { brightness, release } = sound.keys;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime((900 + 2600 * velocity) * brightness, time);
  lp.frequency.exponentialRampToValueAtTime(700 * brightness, time + Math.min(1.2, duration + release));
  lp.Q.value = 0.7;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(v, time + 0.008);
  g.gain.exponentialRampToValueAtTime(v * 0.55, time + 0.35);
  g.gain.setValueAtTime(v * 0.55, time + Math.max(0.36, duration));
  g.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.36, duration) + release);
  lp.connect(g).connect(out);
  const end = time + Math.max(0.36, duration) + release + 0.02;
  for (const [type, detune, level] of [
    ['triangle', -6, 1],
    ['sine', 7, 0.8],
    ['sine', 1200, 0.12], // a touch of the octave for shimmer
  ] as const) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = frequency;
    o.detune.value = detune;
    const og = ctx.createGain();
    og.gain.value = level;
    o.connect(og).connect(lp);
    o.start(time);
    o.stop(end);
  }
}

/**
 * A bright, plucky lead for melodies and hooks: a sawtooth and a square an octave apart through
 * a filter that opens on each note and closes quickly, so fast lines stay clear over the chords.
 */
export function triggerLead(
  ctx: BaseAudioContext,
  out: AudioNode,
  time: number,
  frequency: number,
  velocity: number,
  duration: number,
  sound: Sound = DEFAULT_SOUND,
) {
  const L = sound.lead;
  const v = Math.max(0, Math.min(1, velocity)) * 0.12;
  const hold = Math.max(0.06, duration, L.attack + 0.02);
  const release = L.release;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 4;
  lp.frequency.setValueAtTime(L.brightness * (0.6 + 0.4 * velocity), time);
  lp.frequency.exponentialRampToValueAtTime(Math.min(1400, L.brightness * 0.6), time + Math.min(L.decay, hold));
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(v, time + L.attack);
  g.gain.exponentialRampToValueAtTime(v * 0.6, time + Math.max(0.12, L.attack + 0.02));
  g.gain.setValueAtTime(v * 0.6, time + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, time + hold + release);
  lp.connect(g).connect(out);
  for (const [type, mult, level] of [
    [L.wave, 1, 1],
    ['square', 0.5, 0.35], // octave below for body
  ] as const) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = frequency * mult;
    const og = ctx.createGain();
    og.gain.value = level;
    o.connect(og).connect(lp);
    o.start(time);
    o.stop(time + hold + release + 0.02);
  }
}

/**
 * One bar of a build-up riser: noise through a band-pass filter that sweeps upward while it gets louder.
 * `from` and `to` are how far through the build-up (0-1) this bar starts and ends, so bars rendered
 * separately join into one smooth sweep.
 */
export function triggerRiser(ctx: BaseAudioContext, out: AudioNode, time: number, duration: number, from: number, to: number) {
  const freq = (p: number) => 250 * Math.pow(2, p * 5.5); // about 250 Hz up to 11 kHz
  const level = (p: number) => 0.02 + 0.5 * p * p;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(freq(from), time);
  bp.frequency.exponentialRampToValueAtTime(freq(to), time + duration);
  const g = ctx.createGain();
  g.gain.setValueAtTime(level(from), time);
  g.gain.linearRampToValueAtTime(level(to), time + duration);
  src.connect(bp).connect(g).connect(out);
  src.start(time, (time * 7.31) % 1);
  src.stop(time + duration);
}

/** Snare-roll hits for one bar of a build-up: quarter notes, then 8ths, then 16ths, getting louder. */
export function buildRollSteps(from: number, to: number, steps = 16): { step: number; velocity: number }[] {
  const hits: { step: number; velocity: number }[] = [];
  for (let i = 0; i < steps; i++) {
    const p = from + ((to - from) * i) / steps;
    const every = p < 0.5 ? 4 : p < 0.75 ? 2 : 1;
    if (i % every === 0) hits.push({ step: i, velocity: Math.min(1, 0.3 + 0.7 * p) });
  }
  return hits;
}
