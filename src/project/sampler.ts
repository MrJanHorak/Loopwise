/** Steps in a bar, as in schema.ts (repeated so this file has no imports: schema.ts imports it). */
const STEPS = 16;

/**
 * The sampler plays a piece of audio from the Sample row of the step grid: your own file, or a resample of your
 * own chords and melody. The audio lives in the browser (IndexedDB, see sampleStore.ts); the project only keeps
 * its id and these settings, so projects stay small plain JSON.
 */
export interface Sampler {
  /** Content hash of the stored audio, or null when no sample is loaded. */
  sampleId: string | null;
  /** File name, or a description of what was resampled. */
  name: string;
  /** Length of the whole sample in seconds, so settings can be checked without the audio. */
  duration: number;
  /** The region that plays, in seconds into the sample. */
  start: number;
  end: number;
  /** 1 plays the region as one hit; more chops it into equal slices, one per step as chosen in `stepSlices`. */
  slices: number;
  /** Which slice each of the 16 steps plays (0-based), when chopped. */
  stepSlices: number[];
  /** Transpose in semitones; like a turntable, it also changes the speed. */
  pitch: number;
}

export const SLICE_OPTIONS = [1, 2, 4, 8, 16] as const;
export const PITCH_RANGE = { min: -12, max: 12 } as const;
/** Longer files are refused: a sampler is for hits, loops and phrases, and the audio is kept in the browser. */
export const MAX_SAMPLE_SECONDS = 60;
export const MAX_SAMPLE_BYTES = 25 * 1024 * 1024;

/** Steps play the slices in order by default (step 1 → slice 1 …), so an unchanged chop plays the region through. */
export const inOrder = (slices: number) => Array.from({ length: STEPS }, (_, i) => i % slices);

export function defaultSampler(): Sampler {
  return { sampleId: null, name: '', duration: 0, start: 0, end: 0, slices: 1, stepSlices: inOrder(1), pitch: 0 };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Repair settings loaded from storage. */
export function normalizeSampler(raw: unknown): Sampler {
  const base = defaultSampler();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Sampler>;
  const duration = clamp(Number(r.duration) || 0, 0, MAX_SAMPLE_SECONDS);
  const slices = SLICE_OPTIONS.includes(Number(r.slices) as 1) ? Number(r.slices) : 1;
  const start = clamp(Number(r.start) || 0, 0, duration);
  const end = clamp(Number.isFinite(Number(r.end)) ? Number(r.end) : duration, start, duration);
  const steps = Array.isArray(r.stepSlices) ? r.stepSlices : [];
  return {
    sampleId: typeof r.sampleId === 'string' && r.sampleId ? r.sampleId : null,
    name: typeof r.name === 'string' ? r.name.slice(0, 120) : '',
    duration,
    start,
    end,
    slices,
    stepSlices: Array.from({ length: STEPS }, (_, i) => {
      const v = Math.round(Number(steps[i]));
      return Number.isFinite(v) && v >= 0 && v < slices ? v : i % slices;
    }),
    pitch: clamp(Math.round(Number(r.pitch) || 0), PITCH_RANGE.min, PITCH_RANGE.max),
  };
}

/** Where slice `index` starts and how long it is, in seconds of the sample. */
export function sliceBounds(s: Sampler, index: number): { offset: number; length: number } {
  const length = Math.max(0, s.end - s.start) / s.slices;
  return { offset: s.start + clamp(index, 0, s.slices - 1) * length, length };
}

/** What step `step` plays: its slice, or the whole region when the sample isn't chopped. */
export function stepRegion(s: Sampler, step: number): { offset: number; length: number } {
  return sliceBounds(s, s.slices > 1 ? s.stepSlices[step % STEPS] : 0);
}

/** Playback rate for a transpose: +12 semitones plays twice as fast. */
export const pitchRate = (semitones: number) => 2 ** (semitones / 12);

/** How many steps a hit may ring: until the next hit on the row (a choke, as on hardware samplers), up to a bar. */
export function sampleSteps(row: number[], step: number): number {
  let n = 1;
  while (n < STEPS && row[(step + n) % STEPS] === 0) n++;
  return n;
}
