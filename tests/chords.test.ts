import { describe, expect, it } from 'vitest';
import { chordGroups, diatonicChord, diatonicChords, inKey, lowestSoundingPitch, nameChord, scalePitchClasses } from '../src/music/chords';

const Am = { tonic: 9, mode: 'minor' as const };
const C = { tonic: 0, mode: 'major' as const };
const Fm = { tonic: 5, mode: 'minor' as const };

describe('chords', () => {
  it('builds scales', () => {
    expect(scalePitchClasses(C)).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(scalePitchClasses(Am)).toEqual([9, 11, 0, 2, 4, 5, 7]);
    expect(inKey(61, C)).toBe(false);
    expect(inKey(60, Am)).toBe(true);
  });

  it('names diatonic triads with Roman numerals', () => {
    expect(diatonicChords(C).map((c) => `${c.numeral} ${c.name}`)).toEqual([
      'I C', 'ii Dm', 'iii Em', 'IV F', 'V G', 'vi Am', 'vii° Bdim',
    ]);
    expect(diatonicChords(Am).map((c) => c.name)).toEqual(['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G']);
  });

  it('names 7th and 9th chords', () => {
    expect(diatonicChords(C, 4).map((c) => c.name)).toEqual(['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7b5']);
    expect(diatonicChord(Fm, 0, 5).name).toBe('Fm9');
    // Flat keys are spelled with flats.
    expect(diatonicChords(Fm, 4).map((c) => c.name)).toEqual(['Fm7', 'Gm7b5', 'Abmaj7', 'Bbm7', 'Cm7', 'Dbmaj7', 'Eb7']);
    expect(diatonicChord({ tonic: 4, mode: 'major' }, 0).name).toBe('E');
    expect(diatonicChord({ tonic: 4, mode: 'major' }, 2).name).toBe('G#m');
    expect(diatonicChord(C, 0, 5).name).toBe('Cmaj9');
    expect(diatonicChord(C, 4, 5).numeral).toBe('V9');
  });

  it('voices chords with the root in octave 3, ascending and in key', () => {
    for (const key of [C, Am, Fm, { tonic: 11, mode: 'minor' as const }]) {
      for (const c of diatonicChords(key, 5)) {
        expect(c.pitches[0]).toBeGreaterThanOrEqual(48);
        expect(c.pitches[0]).toBeLessThanOrEqual(59);
        for (let i = 1; i < c.pitches.length; i++) expect(c.pitches[i]).toBeGreaterThan(c.pitches[i - 1]);
        for (const p of c.pitches) expect(inKey(p, key)).toBe(true);
      }
    }
  });

  it('groups notes into chords and finds the sounding root', () => {
    const notes = [
      { step: 0, pitch: 57, length: 16, velocity: 1 },
      { step: 0, pitch: 60, length: 16, velocity: 1 },
      { step: 0, pitch: 64, length: 16, velocity: 1 },
      { step: 16, pitch: 53, length: 16, velocity: 1 },
    ];
    expect(chordGroups(notes)).toEqual([
      { step: 0, pitches: [57, 60, 64] },
      { step: 16, pitches: [53] },
    ]);
    expect(lowestSoundingPitch(notes, 5)).toBe(57);
    expect(lowestSoundingPitch(notes, 20)).toBe(53);
    expect(lowestSoundingPitch(notes, 40)).toBeNull();
    expect(nameChord([57, 60, 64, 67])).toBe('Am7');
  });
});
