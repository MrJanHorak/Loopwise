import { integratedLoudness } from '../coach/loudness';
import { interSamplePeak, truePeak } from '../coach/spectrum';
import type { PcmSource } from './wav';

/**
 * A simple mastering stage: gain up to a loudness target (LUFS), then a look-ahead brick-wall
 * limiter so no sample goes over the ceiling. Runs on the finished render, so it is identical
 * in every browser and unit-testable without Web Audio.
 */

export interface MasterOptions {
  /** Integrated loudness to aim for, in LUFS. */
  targetLufs: number;
  /** Highest allowed sample peak, in dBFS. */
  ceilingDb?: number;
  lookaheadMs?: number;
  releaseMs?: number;
  /** The most the limiter may turn any moment down, in dB. Past this it gives up on the target instead. */
  maxReductionDb?: number;
}

/**
 * Past about 9 dB of limiting, kicks and snares lose their attack. Sparse beats (drums only, lots of
 * silence) would need far more to reach club loudness, so the mastering stops short and says so.
 */
export const MAX_REDUCTION_DB = 9;

/**
 * Limiting past this starts to take the snap off the drums, so the coach warns. Drum-led styles (trap,
 * boom bap, techno) need 6-7 dB to reach -11 LUFS, which is normal; Club (-9) on a full mix needs 8+.
 */
export const SQUASH_DB = 8;

export interface MasterResult {
  pcm: PcmSource;
  lufs: number;
  /** The most the limiter turned down any moment, in dB. Over SQUASH_DB starts to sound squashed. */
  maxReductionDb: number;
  /** Highest peak including between samples, dBTP. Never above the ceiling. */
  truePeakDb: number;
  /** False when the target would have needed more than MAX_REDUCTION_DB of limiting. */
  targetReached: boolean;
}

/** Scale so the true peak (not just the sample peak) sits at the ceiling. MP3 encoders and DACs clip on true peaks. */
export function truePeakNormalize(src: PcmSource, ceilingDb: number): { pcm: PcmSource; gainDb: number; truePeakDb: number } {
  const tp = truePeak(src).truePeakDb;
  if (!Number.isFinite(tp)) return { pcm: src, gainDb: 0, truePeakDb: tp };
  const gainDb = ceilingDb - tp;
  const g = Math.pow(10, gainDb / 20);
  const out = Array.from({ length: src.numberOfChannels }, (_, c) => src.getChannelData(c).map((v) => v * g));
  return { pcm: wrap(out, src.sampleRate), gainDb, truePeakDb: ceilingDb };
}

export const MASTER_PRESETS = [
  { target: null, label: 'Off', hint: 'No limiter: peak-normalized only.' },
  { target: -14, label: 'Streaming (−14 LUFS)', hint: 'The level Spotify and YouTube play at. Most dynamic.' },
  { target: -11, label: 'Balanced (−11 LUFS)', hint: 'Loud but still punchy.' },
  { target: -9, label: 'Club (−9 LUFS)', hint: 'Matches most dance and hip-hop releases in a DJ set.' },
] as const;

function wrap(channels: Float32Array[], sampleRate: number): PcmSource {
  return { numberOfChannels: channels.length, sampleRate, length: channels[0]?.length ?? 0, getChannelData: (c) => channels[c] };
}

/**
 * Peak level at each sample including the peak on the way to the next one (true peak), before gain.
 * Interpolating is slow, so it only runs near samples loud enough to matter at this gain, and is cached
 * across the passes of one mastering run.
 */
function truePeakReader(src: PcmSource) {
  const chans = Array.from({ length: src.numberOfChannels }, (_, c) => src.getChannelData(c));
  const cache = new Float32Array(src.length).fill(-1);
  return (i: number, floor: number) => {
    let sp = 0;
    for (const ch of chans) sp = Math.max(sp, Math.abs(ch[i]), Math.abs(ch[i + 1] ?? 0));
    if (sp < floor * 0.5) return sp; // can't reach the ceiling even between samples
    if (cache[i] < 0) {
      let tp = sp;
      for (const ch of chans) tp = Math.max(tp, interSamplePeak(ch, i));
      cache[i] = tp;
    }
    return cache[i];
  };
}

/** Apply gain then limit. Returns new channel arrays and the largest gain reduction. */
function limit(src: PcmSource, gain: number, ceiling: number, lookahead: number, releaseCoef: number, peakAt: ReturnType<typeof truePeakReader>) {
  const n = src.length;
  const chans = Array.from({ length: src.numberOfChannels }, (_, c) => src.getChannelData(c));
  // 1. Gain each sample needs so the loudest channel, between samples too, stays at the ceiling.
  const need = new Float32Array(n);
  const floor = ceiling / gain;
  for (let i = 0; i < n; i++) {
    const peak = peakAt(i, floor) * gain;
    need[i] = peak > ceiling ? ceiling / peak : 1;
  }
  // 2. Look-ahead minimum: start turning down `lookahead` samples before a peak (monotonic deque).
  const minAhead = new Float32Array(n);
  const dq: number[] = [];
  let head = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (dq.length > head && need[dq[dq.length - 1]] >= need[i]) dq.pop();
    dq.push(i);
    while (dq[head] > i + lookahead - 1) head++;
    minAhead[i] = need[dq[head]];
  }
  // 3. Average over the same window: a smooth ramp down that still reaches the needed gain at the peak.
  const env = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += minAhead[i];
    if (i >= lookahead) sum -= minAhead[i - lookahead];
    env[i] = sum / Math.min(i + 1, lookahead);
  }
  // 4. Release: recover slowly, never faster than the envelope allows.
  let g = 1;
  let maxRed = 1;
  const out = chans.map(() => new Float32Array(n));
  for (let i = 0; i < n; i++) {
    g = env[i] < g ? env[i] : g + (env[i] - g) * releaseCoef;
    if (g < maxRed) maxRed = g;
    for (let c = 0; c < chans.length; c++) out[c][i] = chans[c][i] * gain * g;
  }
  return { out, maxReductionDb: -20 * Math.log10(maxRed) };
}

export function masterAudio(src: PcmSource, opts: MasterOptions): MasterResult {
  const ceiling = Math.pow(10, (opts.ceilingDb ?? -1) / 20);
  const lookahead = Math.max(1, Math.round(((opts.lookaheadMs ?? 5) / 1000) * src.sampleRate));
  const releaseCoef = 1 - Math.exp(-1 / (((opts.releaseMs ?? 80) / 1000) * src.sampleRate));
  const before = integratedLoudness(src);
  if (!Number.isFinite(before)) {
    const silent = Array.from({ length: src.numberOfChannels }, (_, c) => Float32Array.from(src.getChannelData(c)));
    return { pcm: wrap(silent, src.sampleRate), lufs: before, maxReductionDb: 0, truePeakDb: -Infinity, targetReached: true };
  }
  const cap = opts.maxReductionDb ?? MAX_REDUCTION_DB;
  const ceilingDb = opts.ceilingDb ?? -1;
  /** Gain, then limit on true peaks. A final trim catches the last fraction of a dB the smoothing can let through. */
  const peakAt = truePeakReader(src);
  const attempt = (gainDb: number) => {
    const r = limit(src, Math.pow(10, gainDb / 20), ceiling, lookahead, releaseCoef, peakAt);
    let pcm = wrap(r.out, src.sampleRate);
    let tp = truePeak(pcm).truePeakDb;
    if (tp > ceilingDb) {
      pcm = truePeakNormalize(pcm, ceilingDb).pcm;
      tp = ceilingDb;
    }
    return { pcm, tp, red: r.maxReductionDb, lufs: integratedLoudness(pcm) };
  };
  // Limiting and the true-peak trim both remove some loudness, so measure and correct a few times.
  let gainDb = opts.targetLufs - before;
  let a = attempt(gainDb);
  for (let pass = 0; pass < 4 && Math.abs(opts.targetLufs - a.lufs) > 0.2 && a.red <= cap; pass++) {
    gainDb += opts.targetLufs - a.lufs;
    a = attempt(gainDb);
  }
  // Too much limiting: back the gain off. Reduction falls about dB for dB with gain, so two passes settle it.
  let targetReached = true;
  for (let pass = 0; pass < 3 && a.red > cap + 0.1; pass++) {
    targetReached = false;
    gainDb -= a.red - cap;
    a = attempt(gainDb);
  }
  return { pcm: a.pcm, lufs: a.lufs, maxReductionDb: a.red, truePeakDb: a.tp, targetReached };
}
