import { midiNote, spell, type MusicalKey } from './keys';

/** Scales, diatonic chords and chord naming: the harmony behind the chord palette and the coach. */

export const SCALE_STEPS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10], // natural minor
} as const;

/** A note in the piano roll. `step` counts 16ths from the start of the harmony loop. */
export interface Note {
  step: number;
  /** MIDI note number (60 = middle C). */
  pitch: number;
  /** Length in 16th steps. */
  length: number;
  velocity: number;
}

/** 3 = triad, 4 = 7th chord, 5 = 9th chord. */
export type ChordSize = 3 | 4 | 5;

export interface DiatonicChord {
  degree: number;
  numeral: string;
  name: string;
  pitches: number[];
}

const pc = (n: number) => ((n % 12) + 12) % 12;

export function scalePitchClasses(key: MusicalKey): number[] {
  return SCALE_STEPS[key.mode].map((s) => pc(key.tonic + s));
}

export function inKey(pitch: number, key: MusicalKey): boolean {
  return scalePitchClasses(key).includes(pc(pitch));
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Name a chord from its root pitch class and the intervals above the root. */
export function chordName(
  rootPc: number,
  intervals: number[],
  key?: MusicalKey,
): { name: string; quality: 'maj' | 'min' | 'dim' | 'aug' | 'other' } {
  const has = (i: number) => intervals.includes(i);
  const root = spell(rootPc, key);
  let quality: 'maj' | 'min' | 'dim' | 'aug' | 'other' = 'other';
  if (has(4) && has(7)) quality = 'maj';
  else if (has(3) && has(7)) quality = 'min';
  else if (has(3) && has(6)) quality = 'dim';
  else if (has(4) && has(8)) quality = 'aug';

  const seventh = has(11) ? 'maj7' : has(10) ? '7' : null;
  const ninth = has(14) ? '9' : has(13) ? 'b9' : null;

  let name: string;
  if (!seventh) {
    name = root + ({ maj: '', min: 'm', dim: 'dim', aug: 'aug', other: '' } as const)[quality];
  } else if (quality === 'dim') {
    name = root + (seventh === '7' ? 'm7b5' : 'm(maj7)b5');
  } else {
    const base = quality === 'min' ? 'm' : '';
    let ext = seventh === 'maj7' ? 'maj7' : '7';
    if (ninth === '9') ext = ext.replace('7', '9');
    name = root + base + ext;
    if (ninth === 'b9') name += '(b9)';
    return { name, quality };
  }
  if (ninth === 'b9' && seventh) name += '(b9)';
  return { name, quality };
}

/**
 * The chord built on a scale degree (0-6) by stacking scale thirds.
 * Voiced with the root around C3-B3 so chords sit above the bass and below a melody.
 */
export function diatonicChord(key: MusicalKey, degree: number, size: ChordSize = 3): DiatonicChord {
  const steps = SCALE_STEPS[key.mode];
  const tonicMidi = midiNote(key.tonic, 3);
  degree = ((degree % 7) + 7) % 7;
  // Stack every other scale note: degree, +2, +4, +6, +8 (root, 3rd, 5th, 7th, 9th).
  let pitches = Array.from({ length: size }, (_, i) => {
    const d = degree + i * 2;
    return tonicMidi + steps[d % 7] + 12 * Math.floor(d / 7);
  });
  // Keep the root in octave 3 (C3-B3).
  if (pitches[0] > 59) pitches = pitches.map((p) => p - 12);
  const intervals = pitches.map((p) => p - pitches[0]);
  const { name, quality } = chordName(pitches[0], intervals, key);
  let numeral = NUMERALS[degree];
  if (quality === 'min') numeral = numeral.toLowerCase();
  if (quality === 'dim') numeral = numeral.toLowerCase() + '°';
  if (size >= 4) numeral += size === 5 ? '9' : '7';
  return { degree, numeral, name, pitches };
}

export function diatonicChords(key: MusicalKey, size: ChordSize = 3): DiatonicChord[] {
  return Array.from({ length: 7 }, (_, d) => diatonicChord(key, d, size));
}

/** Notes that start together form a chord (or a single note). */
export function chordGroups(notes: Note[]): { step: number; pitches: number[] }[] {
  const byStep = new Map<number, number[]>();
  for (const n of notes) byStep.set(n.step, [...(byStep.get(n.step) ?? []), n.pitch]);
  return [...byStep.entries()].sort((a, b) => a[0] - b[0]).map(([step, pitches]) => ({ step, pitches: pitches.sort((a, b) => a - b) }));
}

/** The lowest note sounding at a step: the bass follows it as the chord root. */
export function lowestSoundingPitch(notes: Note[], step: number): number | null {
  let low: number | null = null;
  for (const n of notes) {
    if (step >= n.step && step < n.step + n.length && (low === null || n.pitch < low)) low = n.pitch;
  }
  return low;
}

/** Pitch classes of every keys note sounding at a step (the current chord). */
export function soundingPitchClasses(notes: Note[], step: number): Set<number> {
  return new Set(notes.filter((n) => step >= n.step && step < n.step + n.length).map((n) => n.pitch % 12));
}

/** Human-readable name of the chord starting at a step, e.g. "Fm7". */
export function nameChord(pitches: number[], key?: MusicalKey): string {
  if (pitches.length === 0) return '';
  const sorted = [...pitches].sort((a, b) => a - b);
  if (sorted.length === 1) return spell(sorted[0], key);
  return chordName(sorted[0], sorted.map((p) => p - sorted[0]), key).name;
}
