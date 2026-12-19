import { integratedLoudness } from '../coach/loudness';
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
}

export interface MasterResult {
  pcm: PcmSource;
  lufs: number;
  /** The most the limiter turned down any moment, in dB. Over ~6 dB starts to sound squashed. */
  maxReductionDb: number;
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

/** Apply gain then limit. Returns new channel arrays and the largest gain reduction. */
function limit(src: PcmSource, gain: number, ceiling: number, lookahead: number, releaseCoef: number) {
  const n = src.length;
  const chans = Array.from({ length: src.numberOfChannels }, (_, c) => src.getChannelData(c));
  // 1. Gain each sample needs so the loudest channel stays at the ceiling.
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let peak = 0;
    for (const ch of chans) peak = Math.max(peak, Math.abs(ch[i] * gain));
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
    return { pcm: wrap(silent, src.sampleRate), lufs: before, maxReductionDb: 0 };
  }
  // Limiting removes some loudness, so measure and correct a couple of times.
  let gainDb = opts.targetLufs - before;
  let result = limit(src, Math.pow(10, gainDb / 20), ceiling, lookahead, releaseCoef);
  let lufs = integratedLoudness(wrap(result.out, src.sampleRate));
  for (let pass = 0; pass < 3 && Math.abs(opts.targetLufs - lufs) > 0.2; pass++) {
    gainDb += opts.targetLufs - lufs;
    result = limit(src, Math.pow(10, gainDb / 20), ceiling, lookahead, releaseCoef);
    lufs = integratedLoudness(wrap(result.out, src.sampleRate));
  }
  return { pcm: wrap(result.out, src.sampleRate), lufs, maxReductionDb: result.maxReductionDb };
}
