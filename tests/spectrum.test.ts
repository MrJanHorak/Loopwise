import { describe, expect, it } from 'vitest';
import { bandBalance, BANDS, loudestWindow, lowEndStereo, measureMix, truePeak } from '../src/coach/spectrum';
import type { PcmSource } from '../src/export/wav';

const FS = 44100;
const pcm = (chans: Float32Array[]): PcmSource => ({ numberOfChannels: chans.length, sampleRate: FS, length: chans[0].length, getChannelData: (c) => chans[c] });
const tone = (hz: number, seconds = 2, amp = 0.5, phase = 0) => Float32Array.from({ length: Math.round(seconds * FS) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / FS + phase));

describe('true peak', () => {
  it('finds the peak between samples of a quarter-sample-rate sine', () => {
    // Sampled at 45 degrees, every sample reads 0.707 while the wave really reaches 1.0 (+3 dB).
    const x = tone(FS / 4, 0.5, 1, Math.PI / 4);
    const r = truePeak(pcm([x]));
    expect(r.samplePeakDb).toBeCloseTo(-3.01, 1);
    expect(r.truePeakDb).toBeGreaterThan(-0.2);
    expect(r.truePeakDb).toBeLessThan(0.2);
  });
  it('matches the sample peak for a low tone', () => {
    const r = truePeak(pcm([tone(100, 0.5, 0.8)]));
    expect(r.truePeakDb - r.samplePeakDb).toBeLessThan(0.01);
  });
});

describe('tonal balance', () => {
  it('puts single tones in the right band', () => {
    for (const [hz, band] of [[40, 'sub'], [120, 'low'], [500, 'lowMid'], [1500, 'mid'], [4000, 'presence'], [10000, 'air']] as const) {
      const bands = bandBalance(pcm([tone(hz), tone(hz)]));
      const i = BANDS.findIndex((b) => b.id === band);
      expect(bands[i], `${hz} Hz`).toBeGreaterThan(-0.1);
    }
  });
  it('splits two equal tones 3 dB each', () => {
    const a = tone(100), b = tone(3000);
    const mix = a.map((v, i) => v + b[i]);
    const bands = bandBalance(pcm([mix]));
    expect(bands[1]).toBeCloseTo(-3.01, 1);
    expect(bands[4]).toBeCloseTo(-3.01, 1);
  });
});

describe('low end stereo', () => {
  it('reads a centred bass as mono and a panned one as wide', () => {
    const b = tone(60);
    expect(lowEndStereo(pcm([b, b])).sideDb).toBe(-Infinity);
    // Equal-power pan 0.6 to the right (what the mixer does): left 0.31, right 0.95.
    const panned = lowEndStereo(pcm([b.map((v) => v * 0.309), b.map((v) => v * 0.951)]));
    expect(panned.sideDb).toBeCloseTo(-5.9, 0);
    expect(panned.correlation).toBeCloseTo(1, 3);
    // Out of phase: falls apart in mono.
    expect(lowEndStereo(pcm([b, b.map((v) => -v)])).correlation).toBeCloseTo(-1, 3);
  });
  it('ignores wide highs over a centred bass', () => {
    const bass = tone(60, 2, 0.4), l = tone(5000, 2, 0.5), r = tone(5000, 2, 0.5, 1);
    expect(lowEndStereo(pcm([bass.map((v, i) => v + l[i]), bass.map((v, i) => v + r[i])])).sideDb).toBeLessThan(-40);
  });
});

describe('measureMix', () => {
  it('gives peak-to-loudness for a sine', () => {
    const m = measureMix(pcm([tone(1000, 3, 0.5), tone(1000, 3, 0.5)]));
    // A 1 kHz sine at -6 dBFS in both channels reads about -6 LUFS... and its PLR is about 0 dB.
    expect(m.plr).toBeGreaterThan(-1);
    expect(m.plr).toBeLessThan(1.5);
    expect(m.seconds).toBeCloseTo(3, 3);
  });
  it('picks the loudest stretch of a long file', () => {
    const quiet = tone(200, 10, 0.05), loud = tone(200, 5, 0.8);
    const all = new Float32Array(quiet.length + loud.length + quiet.length);
    all.set(quiet, 0); all.set(loud, quiet.length); all.set(quiet, quiet.length + loud.length);
    const w = loudestWindow(pcm([all]), 4);
    expect(w.length).toBe(4 * FS);
    expect(Math.max(...w.getChannelData(0).subarray(0, FS))).toBeGreaterThan(0.7);
  });
});
