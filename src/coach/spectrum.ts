import type { PcmSource } from '../export/wav';
import { integratedLoudness } from './loudness';

/**
 * Measurements for finishing a track: tonal balance (how energy spreads from sub to air), whether the
 * low end is centred, true peak, and how squashed it is. Pure functions on PCM, so they run the same
 * on our own renders, on a reference track the learner loads, and in unit tests.
 */

export interface Band {
  id: 'sub' | 'low' | 'lowMid' | 'mid' | 'presence' | 'air';
  label: string;
  lo: number;
  hi: number;
  /** What this range does, in plain language. */
  what: string;
}

export const BANDS: Band[] = [
  { id: 'sub', label: 'Sub', lo: 20, hi: 60, what: 'felt more than heard: the club-system rumble of the kick and 808' },
  { id: 'low', label: 'Bass', lo: 60, hi: 250, what: 'the body of the kick and bassline' },
  { id: 'lowMid', label: 'Low mids', lo: 250, hi: 800, what: 'warmth, and the "mud" when too many parts pile up' },
  { id: 'mid', label: 'Mids', lo: 800, hi: 2500, what: 'chords, melody and the snare\'s body: where most of the music lives' },
  { id: 'presence', label: 'Presence', lo: 2500, hi: 6000, what: 'clarity and bite; the ear is most sensitive here, so too much sounds harsh' },
  { id: 'air', label: 'Air', lo: 6000, hi: 20000, what: 'hats, shimmer and sparkle' },
];

export interface MixMeasurement {
  /** Integrated loudness, LUFS. */
  lufs: number;
  /** Highest sample, dBFS. */
  samplePeakDb: number;
  /** Highest peak between samples too, dBTP: what a DAC or MP3 encoder will actually produce. */
  truePeakDb: number;
  /** Peak-to-loudness ratio, dB. Under about 7 dB sounds squashed; 9-12 is punchy club music. */
  plr: number;
  /** Share of the total energy in each band, dB (0 dB = all of it). Same order as BANDS. */
  bands: number[];
  /** Energy of the side (L-R) against the mid (L+R) below 150 Hz, dB. Very low = the low end is mono. */
  lowSideDb: number;
  /** Correlation of left and right below 150 Hz: 1 = in phase, near 0 or below = it falls apart in mono. */
  lowCorrelation: number;
  seconds: number;
}

const db = (x: number) => (x > 0 ? 10 * Math.log10(x) : -Infinity);

/** In-place radix-2 FFT. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

/** Average power spectrum of the mid signal, summed into BANDS. Returns each band's share in dB. */
export function bandBalance(src: PcmSource, size = 8192): number[] {
  const chans = Array.from({ length: Math.min(2, src.numberOfChannels) }, (_, c) => src.getChannelData(c));
  const fs = src.sampleRate;
  const win = new Float64Array(size).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const power = new Float64Array(size / 2);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let start = 0; start + size <= src.length; start += size / 2) {
    for (let i = 0; i < size; i++) {
      let m = 0;
      for (const ch of chans) m += ch[start + i];
      re[i] = (m / chans.length) * win[i];
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 1; k < size / 2; k++) power[k] += re[k] * re[k] + im[k] * im[k];
  }
  const sums = BANDS.map((b) => {
    let s = 0;
    for (let k = Math.ceil((b.lo * size) / fs); k < Math.min(size / 2, (b.hi * size) / fs); k++) s += power[k];
    return s;
  });
  const total = sums.reduce((a, b) => a + b, 0);
  return sums.map((s) => (total > 0 ? db(s / total) : -Infinity));
}

/** Second-order Butterworth low-pass, run twice (24 dB/octave). */
function lowpass(x: Float32Array, fc: number, fs: number): Float32Array {
  const w0 = (2 * Math.PI * fc) / fs;
  const alpha = Math.sin(w0) / Math.SQRT2;
  const cos = Math.cos(w0);
  const a0 = 1 + alpha;
  const b0 = (1 - cos) / 2 / a0;
  const b1 = (1 - cos) / a0;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  let y = x;
  for (let pass = 0; pass < 2; pass++) {
    const out = new Float32Array(y.length);
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    for (let i = 0; i < y.length; i++) {
      const v = b0 * y[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = y[i];
      y2 = y1;
      y1 = v;
      out[i] = v;
    }
    y = out;
  }
  return y;
}

/** How mono the low end is: side vs mid energy and L/R correlation, below `fc` Hz. */
export function lowEndStereo(src: PcmSource, fc = 150): { sideDb: number; correlation: number } {
  if (src.numberOfChannels < 2) return { sideDb: -Infinity, correlation: 1 };
  const l = lowpass(src.getChannelData(0), fc, src.sampleRate);
  const r = lowpass(src.getChannelData(1), fc, src.sampleRate);
  let ll = 0,
    rr = 0,
    lr = 0,
    side = 0,
    mid = 0;
  for (let i = 0; i < l.length; i++) {
    ll += l[i] * l[i];
    rr += r[i] * r[i];
    lr += l[i] * r[i];
    side += (l[i] - r[i]) ** 2;
    mid += (l[i] + r[i]) ** 2;
  }
  return {
    sideDb: mid > 0 ? db(side / mid) : -Infinity,
    correlation: ll > 0 && rr > 0 ? lr / Math.sqrt(ll * rr) : 1,
  };
}

// 4x oversampling filter for true peak: a windowed sinc with 12 taps per phase.
const TAPS = 12;
const PHASES = [0.25, 0.5, 0.75].map((frac) =>
  Float64Array.from({ length: TAPS * 2 }, (_, j) => {
    const t = j - TAPS + 1 - frac; // distance from the sample to the interpolated point
    const sinc = Math.abs(t) < 1e-9 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t);
    const w = 0.5 + 0.5 * Math.cos((Math.PI * t) / TAPS); // Hann over ±TAPS
    return sinc * w;
  }),
);

/** The highest absolute value between samples i and i+1 (at 1/4, 1/2 and 3/4), by 4x interpolation. */
export function interSamplePeak(x: Float32Array, i: number): number {
  if (i < TAPS - 1 || i + TAPS >= x.length) return Math.max(Math.abs(x[i] ?? 0), Math.abs(x[i + 1] ?? 0));
  let m = 0;
  for (const h of PHASES) {
    let v = 0;
    for (let j = 0; j < h.length; j++) v += h[j] * x[i - TAPS + 1 + j];
    if (Math.abs(v) > m) m = Math.abs(v);
  }
  return m;
}

/**
 * True peak in dBTP (as ITU-R BS.1770 Annex 2, 4x oversampling). Only stretches near the sample peak are
 * oversampled: a peak between two samples can't reach far above both neighbours, so quiet parts can be skipped.
 */
export function truePeak(src: PcmSource): { samplePeakDb: number; truePeakDb: number } {
  let sp = 0;
  const chans = Array.from({ length: src.numberOfChannels }, (_, c) => src.getChannelData(c));
  for (const ch of chans) for (let i = 0; i < ch.length; i++) sp = Math.max(sp, Math.abs(ch[i]));
  if (sp === 0) return { samplePeakDb: -Infinity, truePeakDb: -Infinity };
  let tp = sp;
  const near = sp * 0.5;
  for (const x of chans) {
    for (let i = TAPS - 1; i + TAPS < x.length; i++) {
      if (Math.abs(x[i]) < near && Math.abs(x[i + 1]) < near) continue;
      const v = interSamplePeak(x, i);
      if (v > tp) tp = v;
    }
  }
  return { samplePeakDb: 20 * Math.log10(sp), truePeakDb: 20 * Math.log10(tp) };
}

/** The loudest `seconds` of a long track (by RMS), so a 6-minute reference is judged on its drop, not its intro. */
export function loudestWindow(src: PcmSource, seconds: number): PcmSource {
  const len = Math.round(seconds * src.sampleRate);
  if (src.length <= len) return src;
  const hop = Math.round(src.sampleRate / 2);
  const chans = Array.from({ length: Math.min(2, src.numberOfChannels) }, (_, c) => src.getChannelData(c));
  const blocks: number[] = [];
  for (let s = 0; s < src.length; s += hop) {
    let e = 0;
    for (const ch of chans) for (let i = s; i < Math.min(src.length, s + hop); i++) e += ch[i] * ch[i];
    blocks.push(e);
  }
  const per = Math.floor(len / hop);
  let best = 0,
    bestAt = 0,
    run = 0;
  for (let b = 0; b < blocks.length; b++) {
    run += blocks[b];
    if (b >= per) run -= blocks[b - per];
    if (b >= per - 1 && run > best) {
      best = run;
      bestAt = b - per + 1;
    }
  }
  const start = Math.min(bestAt * hop, src.length - len);
  const cut = Array.from({ length: src.numberOfChannels }, (_, c) => src.getChannelData(c).subarray(start, start + len));
  return { numberOfChannels: cut.length, sampleRate: src.sampleRate, length: len, getChannelData: (c) => cut[c] };
}

export function measureMix(src: PcmSource): MixMeasurement {
  const lufs = integratedLoudness(src);
  const peaks = truePeak(src);
  const low = lowEndStereo(src);
  return {
    lufs,
    ...peaks,
    plr: peaks.truePeakDb - lufs,
    bands: bandBalance(src),
    lowSideDb: low.sideDb,
    lowCorrelation: low.correlation,
    seconds: src.length / src.sampleRate,
  };
}
