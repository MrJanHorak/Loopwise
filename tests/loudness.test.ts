import { describe, expect, it } from 'vitest';
import { describeLoudness, integratedLoudness } from '../src/coach/loudness';
import type { PcmSource } from '../src/export/wav';

const FS = 48000;

function tone(seconds: number, amp: number, channels: number, silenceAfter = 0): PcmSource {
  const n = Math.round(seconds * FS);
  const total = n + Math.round(silenceAfter * FS);
  const data = Array.from({ length: channels }, () => {
    const d = new Float32Array(total);
    for (let i = 0; i < n; i++) d[i] = amp * Math.sin((2 * Math.PI * 997 * i) / FS);
    return d;
  });
  return { numberOfChannels: channels, sampleRate: FS, length: total, getChannelData: (c) => data[c] };
}

describe('integrated loudness (BS.1770)', () => {
  it('reads -3.01 LUFS for a full-scale 1 kHz sine in one channel', () => {
    expect(integratedLoudness(tone(5, 1, 1))).toBeCloseTo(-3.01, 1);
  });

  it('reads about 0 LUFS when the same sine is in both channels', () => {
    expect(integratedLoudness(tone(5, 1, 2))).toBeCloseTo(0, 1);
  });

  it('tracks level changes dB for dB', () => {
    const amp = Math.pow(10, -20 / 20);
    expect(integratedLoudness(tone(5, amp, 1))).toBeCloseTo(-23.01, 1);
  });

  it('gates out silence', () => {
    const withSilence = integratedLoudness(tone(5, 0.5, 2, 10));
    const without = integratedLoudness(tone(5, 0.5, 2));
    // Without gating, 10 s of silence would pull the reading down by ~4.8 dB.
    // Gated, only the few blocks straddling the tone/silence edge count, so it moves by a fraction of a dB.
    expect(Math.abs(withSilence - without)).toBeLessThan(0.3);
  });

  it('returns -Infinity for silence and very short audio', () => {
    expect(integratedLoudness(tone(0, 1, 2, 2))).toBe(-Infinity);
    expect(integratedLoudness(tone(0.2, 1, 2))).toBe(-Infinity);
  });

  it('works at 44.1 kHz too', () => {
    const n = 44100 * 4;
    const d = new Float32Array(n);
    for (let i = 0; i < n; i++) d[i] = Math.sin((2 * Math.PI * 997 * i) / 44100);
    expect(integratedLoudness({ numberOfChannels: 1, sampleRate: 44100, length: n, getChannelData: () => d })).toBeCloseTo(-3.01, 1);
  });

  it('describes readings for DJs', () => {
    expect(describeLoudness(-8).label).toBe('Club loud');
    expect(describeLoudness(-11).label).toBe('Club loud');
    expect(describeLoudness(-13).label).toBe('Moderate');
    expect(describeLoudness(-20).label).toBe('Quiet');
    expect(describeLoudness(-5).label).toBe('Very loud');
  });
});
