/** Pitch classes, key names and the Camelot wheel DJs use for harmonic mixing. */

export type Mode = 'major' | 'minor';

export interface MusicalKey {
  /** Pitch class 0-11, where 0 = C. */
  tonic: number;
  mode: Mode;
}

/** Spelling used by most DJ software (Rekordbox, Serato, Traktor). */
export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Flat keys (F, Bb, Eb, Ab, Db major and their relative minors) spell notes with flats. */
export function usesFlats(key: MusicalKey): boolean {
  const majorTonic = key.mode === 'minor' ? (key.tonic + 3) % 12 : key.tonic;
  return [5, 10, 3, 8, 1].includes(majorTonic);
}

/** Spell a pitch class the way a musician would in this key: Db in F minor, C# in A major. */
export function spell(pitchClass: number, key?: MusicalKey): string {
  const p = ((pitchClass % 12) + 12) % 12;
  if (!key) return NOTE_NAMES[p];
  return (usesFlats(key) ? FLAT_NAMES : SHARP_NAMES)[p];
}

const CAMELOT_MINOR = [5, 12, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10];
const CAMELOT_MAJOR = [8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6, 1];

function pc(n: number): number {
  return ((n % 12) + 12) % 12;
}

/** Camelot code, e.g. A minor -> "8A", C major -> "8B". */
export function camelot(key: MusicalKey): string {
  const t = pc(key.tonic);
  return key.mode === 'minor' ? `${CAMELOT_MINOR[t]}A` : `${CAMELOT_MAJOR[t]}B`;
}

/** Short key name used in ID3 TKEY and DJ software, e.g. "Am", "F#", "Ebm". */
export function shortKeyName(key: MusicalKey): string {
  return NOTE_NAMES[pc(key.tonic)] + (key.mode === 'minor' ? 'm' : '');
}

/** Human-readable key name, e.g. "A minor". */
export function longKeyName(key: MusicalKey): string {
  return `${NOTE_NAMES[pc(key.tonic)]} ${key.mode}`;
}

/** MIDI note number for a pitch class in a given octave (C4 = 60). */
export function midiNote(pitchClass: number, octave: number): number {
  return 12 * (octave + 1) + pc(pitchClass);
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** All 24 keys, for selectors. */
export function allKeys(): MusicalKey[] {
  const keys: MusicalKey[] = [];
  for (const mode of ['minor', 'major'] as const) {
    for (let t = 0; t < 12; t++) keys.push({ tonic: t, mode });
  }
  return keys;
}

/** Keys that mix harmonically with this one: same, +/-1 on the wheel, and relative major/minor. */
export function compatibleCamelot(key: MusicalKey): string[] {
  const code = camelot(key);
  const num = parseInt(code, 10);
  const letter = code.slice(-1);
  const wrap = (n: number) => ((n - 1 + 12) % 12) + 1;
  return [code, `${wrap(num - 1)}${letter}`, `${wrap(num + 1)}${letter}`, `${num}${letter === 'A' ? 'B' : 'A'}`];
}
