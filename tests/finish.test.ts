import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { finishFindings, finishKey, type FinishReport } from '../src/coach/finish';
import { FINISH_LESSON_8, ARRANGE_LESSON_5, COMING_SOON, LESSONS, progress, type LessonContext } from '../src/lessons';
import { HOUSE } from '../src/styles';
import { useStore } from '../src/project/store';
import { flatMix } from '../src/project/mix';

// Band shares measured from the Level 5 house track, mastered at -11 LUFS (see the PR for the calibration runs).
const CLEAN = [-2.2, -6.1, -8.8, -19.7, -24.5, -22.1];
const report = (over: Partial<FinishReport> = {}): FinishReport => ({
  lufs: -11.1, samplePeakDb: -1.2, truePeakDb: -1, plr: 10.1, bands: CLEAN, lowSideDb: -Infinity, lowCorrelation: 1, seconds: 15.5,
  maxReductionDb: 3.8, masterTarget: -11, targetReached: true, ...over,
});
const ids = (r: FinishReport, p = ARRANGE_LESSON_5.start()) => finishFindings(r, p, []).map((f) => f.id);

describe('finishing checks', () => {
  it('stay quiet on a clean, mastered track', () => {
    expect(ids(report())).toEqual([]);
    const a = analyze(ARRANGE_LESSON_5.start(), HOUSE, report());
    expect(a.strengths.map((s) => s.id)).toContain('finished');
  });

  it('flag the faults they were calibrated on', () => {
    // Kick -12 dB, bass -18 dB:
    expect(ids(report({ bands: [-13.8, -4.6, -2.7, -14, -18.9, -16.7] }))).toEqual(['finishThin', 'finishMud']);
    // Chords +6 dB:
    expect(ids(report({ bands: [-4.3, -5.2, -5.1, -20, -25.1, -23.9] }))).toEqual(['finishMud']);
    // Hats +6 dB:
    expect(ids(report({ bands: [-2.3, -6.2, -8.6, -19.6, -24.2, -18.2] }))).toEqual(['finishBright']);
    // Club target on the finished house mix: 8.3 dB of limiting. Trap at -11 needs 7.3, which is fine.
    expect(ids(report({ masterTarget: -9, lufs: -9.2, maxReductionDb: 8.3 }))).toEqual(['finishSquashed']);
    expect(ids(report({ maxReductionDb: 7.3 }))).toEqual([]);
    // Mastering off:
    expect(ids(report({ masterTarget: null, lufs: -13.7, maxReductionDb: 0 }))).toEqual(['finishQuiet']);
  });

  it('explains when mastering gave up on the target', () => {
    const f = finishFindings(report({ masterTarget: -9, lufs: -10.2, maxReductionDb: 9, targetReached: false }), ARRANGE_LESSON_5.start(), []);
    expect(f[0].id).toBe('finishSquashed');
    expect(f[0].title).toContain('Too peaky');
    expect(f[0].why).toContain('-10.2');
  });

  it('only judge mud and brightness when there is music to judge', () => {
    const drumsOnly = { ...ARRANGE_LESSON_5.start(), notes: [], lead: [] };
    expect(ids(report({ bands: [-3.4, -3.2, -25.3, -30.2, -24.9, -12.5] }), drumsOnly)).toEqual([]);
  });

  it('ignore silence', () => {
    expect(ids(report({ lufs: -Infinity }))).toEqual([]);
  });

  it('key measurements to everything that changes the sound', () => {
    const p = ARRANGE_LESSON_5.start();
    expect(finishKey({ ...p, title: 'Other' })).toBe(finishKey(p));
    expect(finishKey({ ...p, bpm: p.bpm + 1 })).not.toBe(finishKey(p));
  });
});

describe('finishing lesson', () => {
  it('walks from a thin, muddy, hissy, quiet track to a finished one', () => {
    const L = FINISH_LESSON_8;
    const p = L.start();
    const ctx = (r: FinishReport | null, extra: Partial<LessonContext> = {}): LessonContext => ({ finish: r, fresh: true, reference: false, ...extra });
    expect(progress(L, p, ctx(null))).toBe(0);
    const start = report({ bands: [-13.8, -4.6, -2.7, -14, -16, -12], masterTarget: null, lufs: -14, maxReductionDb: 0 });
    expect(ids(start, p)).toEqual(['finishThin', 'finishMud', 'finishBright', 'finishQuiet']);
    expect(progress(L, p, ctx(start))).toBe(1);
    expect(progress(L, p, ctx(report({ bands: [-4, -5, -5, -18, -22, -17], masterTarget: null, lufs: -14 })))).toBe(2);
    expect(progress(L, p, ctx(report({ bands: [-3, -6, -9, -18, -22, -17], masterTarget: null, lufs: -14 })))).toBe(3);
    const balanced = report({ masterTarget: null, lufs: -14, maxReductionDb: 0 });
    expect(progress(L, p, ctx(balanced))).toBe(4);
    // What a learner ends with: faders back, a low cut on chords and melody, the bass ducking under the kick.
    const mix = flatMix();
    mix.keys = { ...mix.keys, lowCut: 200 };
    mix.lead = { ...mix.lead, lowCut: 200 };
    mix.bass = { ...mix.bass, duck: 0.5 };
    const mastered = { ...p, masterTarget: -11, mix };
    expect(analyze(mastered, HOUSE).findings.map((f) => f.id)).toEqual([]);
    expect(progress(L, mastered, ctx(report()))).toBe(5);
    expect(progress(L, mastered, ctx(report(), { reference: true, fresh: false }))).toBe(6);
    expect(progress(L, mastered, ctx(report(), { reference: true }))).toBe(L.steps.length);
  });

  it('does not count squashed loudness', () => {
    const p = { ...FINISH_LESSON_8.start(), masterTarget: -9 };
    const c = (r: FinishReport): LessonContext => ({ finish: r, fresh: true, reference: true });
    expect(progress(FINISH_LESSON_8, p, c(report({ masterTarget: -9, lufs: -9.2, maxReductionDb: 8.3 })))).toBe(4);
  });

  it('completes the level list: every level 1-8 has a lesson', () => {
    const levels = new Set(LESSONS.map((l) => l.level));
    for (let lv = 1; lv <= 8; lv++) expect(levels.has(lv), `level ${lv}`).toBe(true);
    expect(COMING_SOON.map((c) => c.level)).toEqual([9]);
  });

  it('starting a lesson clears old measurements', () => {
    useStore.setState({ finish: { key: 'x', report: report() }, reference: { name: 'r', report: report() } });
    useStore.getState().startLesson(FINISH_LESSON_8.id);
    expect(useStore.getState().finish).toBeNull();
    expect(useStore.getState().reference).toBeNull();
  });
});

describe('thin low end needs a bassline', () => {
  it('does not call a drums-only beat thin', () => {
    const drums = { ...ARRANGE_LESSON_5.start(), notes: [], lead: [] };
    drums.pattern = { ...drums.pattern, bass: drums.pattern.bass.map(() => 0) };
    expect(ids(report({ bands: [-17.5, -0.2, -27.7, -30.3, -25.7, -17.4] }), drums)).toEqual([]);
  });
});
