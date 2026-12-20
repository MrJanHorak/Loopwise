import { describe, expect, it } from 'vitest';
import { masterAudio, MAX_REDUCTION_DB } from '../src/export/master';
import { truePeak } from '../src/coach/spectrum';
import { integratedLoudness } from '../src/coach/loudness';
import type { PcmSource } from '../src/export/wav';
import { finishAudio } from '../src/export/djExport';
import { newProject } from '../src/project/schema';

const FS = 44100;

/** A quiet "beat": a sine bed plus sharp clicks every half second, like kicks. */
function beat(seconds: number, bed = 0.05, hit = 0.6): PcmSource {
  const n = seconds * FS;
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    d[i] = bed * Math.sin((2 * Math.PI * 220 * i) / FS);
    const t = i % (FS / 2);
    if (t < 2000) d[i] += hit * Math.exp(-t / 300) * Math.sin((2 * Math.PI * 60 * t) / FS);
  }
  const r = Float32Array.from(d);
  return { numberOfChannels: 2, sampleRate: FS, length: n, getChannelData: (c) => (c === 0 ? d : r) };
}

const peakDb = (pcm: PcmSource) => {
  let p = 0;
  for (let c = 0; c < pcm.numberOfChannels; c++) for (const v of pcm.getChannelData(c)) p = Math.max(p, Math.abs(v));
  return 20 * Math.log10(p);
};

describe('mastering limiter', () => {
  it('reaches the loudness target without going over the ceiling', () => {
    const src = beat(6);
    expect(integratedLoudness(src)).toBeLessThan(-14);
    for (const target of [-14, -11, -9]) {
      const r = masterAudio(src, { targetLufs: target, ceilingDb: -1, maxReductionDb: 12 });
      expect(r.lufs).toBeGreaterThan(target - 0.5);
      expect(r.lufs).toBeLessThan(target + 0.5);
      expect(peakDb(r.pcm)).toBeLessThanOrEqual(-1 + 1e-4);
      expect(truePeak(r.pcm).truePeakDb).toBeLessThanOrEqual(-1 + 1e-3);
      expect(r.targetReached).toBe(true);
    }
  });

  it('stops short of the target rather than crush a sparse beat', () => {
    // This beat needs about 10 dB of limiting to reach -9 LUFS.
    const r = masterAudio(beat(6), { targetLufs: -9, ceilingDb: -1 });
    expect(r.targetReached).toBe(false);
    expect(r.maxReductionDb).toBeLessThanOrEqual(MAX_REDUCTION_DB + 0.1);
    expect(r.lufs).toBeLessThan(-9.5);
    expect(r.lufs).toBeGreaterThan(-11);
  });

  it('keeps true peaks under the ceiling, not just samples', () => {
    // A quarter-sample-rate tone sampled at 45 degrees: samples read 3 dB under the real peak.
    const n = FS;
    const d = Float32Array.from({ length: n }, (_, i) => 0.9 * Math.sin((Math.PI / 2) * i + Math.PI / 4));
    const src: PcmSource = { numberOfChannels: 1, sampleRate: FS, length: n, getChannelData: () => d };
    const off = finishAudio(src, newProject({ masterTarget: null }));
    expect(off.truePeakDb).toBeCloseTo(-1, 2);
    expect(truePeak(off.pcm).truePeakDb).toBeLessThanOrEqual(-1 + 1e-3);
    expect(peakDb(off.pcm)).toBeCloseTo(-4, 0);
  });

  it('reports how hard it had to work', () => {
    const gentle = masterAudio(beat(6), { targetLufs: -14 });
    const hard = masterAudio(beat(6), { targetLufs: -7 });
    expect(hard.maxReductionDb).toBeGreaterThan(gentle.maxReductionDb);
  });

  it('does not touch the input and leaves silence silent', () => {
    const src = beat(3);
    const before = src.getChannelData(0)[100];
    masterAudio(src, { targetLufs: -9 });
    expect(src.getChannelData(0)[100]).toBe(before);
    const silent: PcmSource = { numberOfChannels: 2, sampleRate: FS, length: FS, getChannelData: () => new Float32Array(FS) };
    const r = masterAudio(silent, { targetLufs: -9 });
    expect(r.lufs).toBe(-Infinity);
    expect(peakDb(r.pcm)).toBe(-Infinity);
  });

  it('is used by exports unless mastering is off', () => {
    expect(newProject().masterTarget).toBe(-11);
    const on = finishAudio(beat(4), newProject({ masterTarget: -11 }));
    expect(on.mastered).toBe(true);
    expect(on.lufs).toBeCloseTo(-11, 0);
    const off = finishAudio(beat(4), newProject({ masterTarget: null }));
    expect(off.mastered).toBe(false);
    expect(off.maxReductionDb).toBe(0);
  });
});
