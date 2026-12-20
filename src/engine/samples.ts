import { pitchRate, sampleSteps, stepRegion, type Sampler } from '../project/sampler';
import type { Project } from '../project/schema';
import { stepDuration } from './timing';

/**
 * Decoded samples by id. Filled from the browser's sample store when a project needs one (see ui/sampleLoader.ts);
 * the engine only reads it, so live playback and offline exports play the same buffer.
 */
const bank = new Map<string, AudioBuffer>();
const listeners = new Set<() => void>();

export const getSample = (id: string | null) => (id ? (bank.get(id) ?? null) : null);
export function putSample(id: string, buffer: AudioBuffer) {
  bank.set(id, buffer);
  for (const l of listeners) l();
}
/** Called whenever a sample is added, so views waiting for one can redraw. */
export function onSamplesChanged(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

/** Short fades in and out, so cutting audio mid-waveform doesn't click. */
const FADE = 0.004;

/** Play `length` seconds of `buffer` from `offset`, transposed by `pitch` semitones, cut off after `maxTime` seconds. */
export function triggerSample(
  ctx: BaseAudioContext,
  out: AudioNode,
  buffer: AudioBuffer,
  time: number,
  velocity: number,
  offset: number,
  length: number,
  pitch: number,
  maxTime = Infinity,
) {
  const rate = pitchRate(pitch);
  const dur = Math.min(length / rate, maxTime);
  if (dur <= FADE * 2 || offset >= buffer.duration) return;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  const v = Math.max(0, Math.min(1, velocity));
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(v, time + FADE);
  g.gain.setValueAtTime(v, time + dur - FADE);
  g.gain.linearRampToValueAtTime(0, time + dur);
  src.connect(g);
  g.connect(out);
  src.start(time, offset, length);
  src.stop(time + dur);
}

/** One step of the Sample row: its slice (or the whole region), choked by the next hit on the row. */
export function scheduleSampleStep(ctx: BaseAudioContext, out: AudioNode, project: Project, step: number, time: number) {
  const v = project.pattern.sample[step];
  const s: Sampler = project.sampler;
  const buffer = getSample(s.sampleId);
  if (v <= 0 || !buffer) return;
  const { offset, length } = stepRegion(s, step);
  triggerSample(ctx, out, buffer, time, v, offset, length, s.pitch, sampleSteps(project.pattern.sample, step) * stepDuration(project.bpm));
}
