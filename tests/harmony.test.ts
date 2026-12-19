import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { diatonicChord } from '../src/music/chords';
import { newProject, normalizeProject, type Note } from '../src/project/schema';
import { HOUSE, RNB } from '../src/styles';
import { bassMidiAt } from '../src/engine/schedule';
import { RNB_LESSON_3, progress } from '../src/lessons';

const Fm = { tonic: 5, mode: 'minor' as const };
const chord = (degree: number, size: 3 | 4 | 5, step: number): Note[] =>
  diatonicChord(Fm, degree, size).pitches.map((pitch) => ({ step, pitch, length: 16, velocity: 0.8 }));
const ids = (p: ReturnType<typeof newProject>, style = RNB) => analyze(p, style).findings.map((f) => f.id);
const rnbDrums = { styleId: 'rnb', bpm: 90, swing: 0.2, key: Fm, pattern: RNB.example };

describe('harmony coach', () => {
  it('asks R&B for chords, but not house', () => {
    expect(ids(newProject(rnbDrums))).toContain('noChords');
    expect(ids(newProject({ bpm: 124, pattern: HOUSE.example }), HOUSE)).not.toContain('noChords');
  });

  it('suggests 7ths when every R&B chord is a plain triad', () => {
    const triads = newProject({ ...rnbDrums, notes: [...chord(0, 3, 0), ...chord(5, 3, 16)] });
    expect(ids(triads)).toContain('plainTriads');
    const sevenths = newProject({ ...rnbDrums, notes: [...chord(0, 4, 0), ...chord(5, 3, 16)] });
    expect(ids(sevenths)).not.toContain('plainTriads');
  });

  it('flags notes outside the key and points at their steps', () => {
    const p = newProject({ ...rnbDrums, notes: [...chord(0, 4, 0), { step: 20, pitch: 66, length: 4, velocity: 1 }] }); // F#
    const f = analyze(p, RNB).findings.find((x) => x.id === 'outOfKey')!;
    expect(f.title).toContain('Gb'); // spelled with flats in F minor
    expect(f.highlight).toEqual([{ track: 'keys', steps: [20] }]);
  });

  it('notices a loop that never changes chord', () => {
    const same = newProject({ ...rnbDrums, notes: [...chord(0, 4, 0), ...chord(0, 4, 16), ...chord(0, 4, 32)] });
    expect(ids(same)).toContain('oneChord');
  });
});

describe('bass follows the chords', () => {
  it('plays the lowest chord note, or the key root without chords', () => {
    const p = newProject({ key: Fm, notes: [...chord(0, 4, 0), ...chord(5, 4, 16)] });
    expect(bassMidiAt(p, 0) % 12).toBe(5); // F
    expect(bassMidiAt(p, 16) % 12).toBe(1); // Db
    expect(bassMidiAt(p, 16 + 64) % 12).toBe(1); // wraps with the 4-bar loop
    expect(bassMidiAt(p, 40) % 12).toBe(5); // no chord in bar 3 -> key root
    p.mutes.keys = true;
    expect(bassMidiAt(p, 16) % 12).toBe(5);
  });

  it('keeps the bass between MIDI 28 and 39 (~41-78 Hz)', () => {
    for (let pc = 0; pc < 12; pc++) {
      const p = newProject({ key: { tonic: pc, mode: 'minor' } });
      const m = bassMidiAt(p, 0);
      expect(m).toBeGreaterThanOrEqual(28);
      expect(m).toBeLessThanOrEqual(39);
    }
  });
});

describe('project migration', () => {
  it('loads a version 1 project (no notes) and drops broken notes', () => {
    const v1 = { version: 1, title: 'Old', bpm: 120, pattern: { kick: [1, 0, 0, 0] }, mutes: { kick: true } };
    const p = normalizeProject(v1);
    expect(p.version).toBe(2);
    expect(p.notes).toEqual([]);
    expect(p.harmonyBars).toBe(4);
    expect(p.mutes.kick).toBe(true);
    expect(p.mutes.keys).toBe(false);
    const bad = normalizeProject({ harmonyBars: 2, notes: [{ step: 0, pitch: 60, length: 4, velocity: 1 }, { step: 40, pitch: 60, length: 4, velocity: 1 }, { step: 'x' }] });
    expect(bad.notes).toEqual([{ step: 0, pitch: 60, length: 4, velocity: 1 }]);
  });
});

describe('R&B chords lesson', () => {
  it('walks from a home chord to a coached 7th/9th progression', () => {
    const L = RNB_LESSON_3;
    const p = L.start();
    expect(p.pattern.bass.every((v) => v === 0)).toBe(true);
    expect(progress(L, p)).toBe(0);
    p.notes = chord(0, 3, 0);
    expect(progress(L, p)).toBe(1);
    p.notes = [...chord(0, 3, 0), ...chord(5, 3, 16), ...chord(2, 3, 32), ...chord(6, 3, 48)];
    expect(progress(L, p)).toBe(2);
    p.notes = [...chord(0, 4, 0), ...chord(5, 4, 16), ...chord(2, 4, 32), ...chord(6, 4, 48)];
    expect(progress(L, p)).toBe(3);
    p.pattern.bass[0] = 1;
    p.pattern.bass[10] = 1;
    expect(progress(L, p)).toBe(4);
    p.notes = [...chord(0, 4, 0), ...chord(5, 4, 16), ...chord(2, 4, 32), ...chord(6, 5, 48)];
    expect(progress(L, p)).toBe(L.steps.length);
  });
});
