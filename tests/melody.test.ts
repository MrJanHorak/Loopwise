import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { diatonicChord } from '../src/music/chords';
import { newProject, normalizeProject, type Note } from '../src/project/schema';
import { HOUSE } from '../src/styles';
import { HOOK_LESSON_4, progress } from '../src/lessons';

const Am = { tonic: 9, mode: 'minor' as const };
const chords: Note[] = [0, 5, 6, 0].flatMap((d, bar) =>
  diatonicChord(Am, d, 4).pitches.map((pitch) => ({ step: bar * 16, pitch, length: 16, velocity: 0.7 })),
);
const n = (step: number, pitch: number, length = 2): Note => ({ step, pitch, length, velocity: 0.9 });
const base = { bpm: 124, key: Am, pattern: HOUSE.example, notes: chords };
const ids = (lead: Note[]) => analyze(newProject({ ...base, lead }), HOUSE).findings.map((f) => f.id);

describe('melody coach', () => {
  it('is happy with a hook on chord notes', () => {
    // A (Am7) on the 1, C (Am7) on beat 2, then F and A over Fmaj7
    expect(ids([n(0, 69), n(4, 72), n(6, 71), n(16, 65), n(20, 69)])).toEqual([]);
  });

  it('flags on-beat melody notes that miss the chord', () => {
    const f = analyze(newProject({ ...base, lead: [n(0, 71), n(4, 74), n(16, 71)] }), HOUSE).findings.find((x) => x.id === 'chordTones')!;
    expect(f.highlight).toEqual([{ track: 'lead', steps: [0, 4, 16] }]);
  });

  it('flags a melody that never stops', () => {
    const wall = Array.from({ length: 32 }, (_, i) => n(i * 2, 69));
    expect(ids(wall)).toContain('leadBusy');
  });

  it('flags a very wide range and out-of-key melody notes', () => {
    expect(ids([n(0, 57), n(8, 81), n(16, 60)])).toContain('leadRange');
    const out = analyze(newProject({ ...base, lead: [n(2, 70)] }), HOUSE).findings.find((x) => x.id === 'outOfKey')!;
    expect(out.highlight).toEqual([{ track: 'lead', steps: [2] }]);
  });

  it('loads projects saved before melodies existed', () => {
    const p = normalizeProject({ notes: chords });
    expect(p.lead).toEqual([]);
    expect(p.masterTarget).toBe(-11);
    expect(normalizeProject({ masterTarget: null }).masterTarget).toBeNull();
    expect(normalizeProject({ masterTarget: -3 }).masterTarget).toBe(-6);
  });
});

describe('hook lesson', () => {
  it('walks from motif to a repeated hook with a twist', () => {
    const L = HOOK_LESSON_4;
    const p = L.start();
    expect(p.notes.length).toBe(16);
    expect(progress(L, p)).toBe(0);
    p.lead = [n(2, 72), n(6, 71), n(10, 69)];
    expect(progress(L, p)).toBe(1); // no note on step 1 yet
    p.lead = [n(0, 69), n(4, 72), n(10, 71), n(16, 65)];
    expect(progress(L, p)).toBe(2);
    p.lead = [...p.lead, n(32, 69), n(36, 72), n(42, 71), n(48, 65)];
    expect(progress(L, p)).toBe(2); // identical repeat: no twist yet
    p.lead = p.lead.map((x) => (x.step === 48 ? { ...x, pitch: 67 } : x));
    expect(progress(L, p)).toBe(L.steps.length);
  });
});
