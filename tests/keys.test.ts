import { describe, expect, it } from 'vitest';
import { camelot, compatibleCamelot, midiNote, midiToFrequency, shortKeyName } from '../src/music/keys';

describe('keys', () => {
  it('maps keys to the Camelot wheel', () => {
    expect(camelot({ tonic: 9, mode: 'minor' })).toBe('8A'); // A minor
    expect(camelot({ tonic: 0, mode: 'major' })).toBe('8B'); // C major
    expect(camelot({ tonic: 8, mode: 'minor' })).toBe('1A'); // Ab minor
    expect(camelot({ tonic: 11, mode: 'major' })).toBe('1B'); // B major
    expect(camelot({ tonic: 6, mode: 'minor' })).toBe('11A'); // F# minor
    expect(camelot({ tonic: 4, mode: 'major' })).toBe('12B'); // E major
  });

  it('gives relative major/minor the same number', () => {
    for (let t = 0; t < 12; t++) {
      const minor = camelot({ tonic: t, mode: 'minor' });
      const relMajor = camelot({ tonic: (t + 3) % 12, mode: 'major' });
      expect(parseInt(minor, 10)).toBe(parseInt(relMajor, 10));
    }
  });

  it('lists harmonically compatible keys, wrapping 12 -> 1', () => {
    expect(compatibleCamelot({ tonic: 9, mode: 'minor' })).toEqual(['8A', '7A', '9A', '8B']);
    expect(compatibleCamelot({ tonic: 1, mode: 'minor' })).toEqual(['12A', '11A', '1A', '12B']);
  });

  it('names keys the way DJ software does', () => {
    expect(shortKeyName({ tonic: 9, mode: 'minor' })).toBe('Am');
    expect(shortKeyName({ tonic: 3, mode: 'minor' })).toBe('Ebm');
    expect(shortKeyName({ tonic: 6, mode: 'major' })).toBe('F#');
  });

  it('converts notes to frequencies', () => {
    expect(midiNote(9, 4)).toBe(69);
    expect(midiToFrequency(69)).toBeCloseTo(440);
    expect(midiToFrequency(midiNote(9, 1))).toBeCloseTo(55);
  });
});
