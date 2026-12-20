import { describe, expect, it } from 'vitest';
import { apply, earLoop, EQ_CHOICES, eqChoicesAt, LEVELS, makeQuestion, newStats, normalizeStats, QUIZZES, record, type QuizId } from '../src/ear/quiz';
import { isFlatMix } from '../src/project/mix';
import { STYLES } from '../src/styles';

/** A seeded random source, so questions are repeatable. */
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

describe('ear training questions', () => {
  it('has a source loop with chords for every style', () => {
    for (const s of STYLES) {
      const p = earLoop(s.id);
      expect(p.styleId).toBe(s.id);
      expect(p.notes.length, s.id).toBeGreaterThan(0);
      expect(isFlatMix(p.mix)).toBe(true);
    }
  });

  it('gets more subtle at every level', () => {
    for (const q of QUIZZES) {
      expect(q.amounts).toHaveLength(LEVELS);
      for (let i = 1; i < LEVELS; i++) expect(q.amounts[i], q.id).toBeLessThan(q.amounts[i - 1]);
    }
  });

  it('puts the change on A or B at random, and the answer follows it', () => {
    const src = earLoop('house');
    const a = makeQuestion('sidechain', 1, src, seq(0.9));
    expect(a.answer).toBe('A');
    expect(a.versions[0].mix.bass.duck).toBe(0.85);
    expect(a.versions[1].mix.bass.duck).toBe(0);
    const b = makeQuestion('sidechain', 1, src, seq(0.1));
    expect(b.answer).toBe('B');
    expect(b.versions[1].mix.bass.duck).toBe(0.85);
    expect(a.matchLevels).toBe(true);
  });

  it('starts a learner\'s own project from neutral', () => {
    const swung = { ...earLoop('house'), swing: 0.3 };
    const q = makeQuestion('swing', 3, swung, seq(0.1));
    expect(q.versions[0].swing).toBe(0);
    expect(q.versions[1].swing).toBe(0.2);
    const wet = apply('reverb', earLoop('house'), 0.5);
    const rq = makeQuestion('reverb', 5, wet, seq(0.9));
    expect(rq.versions[1].mix.keys.reverb).toBe(0);
    expect(rq.versions[0].mix.keys.reverb).toBe(0.12);
  });

  it('adds 16th-note hats for the swing quiz when the loop has none', () => {
    const house = earLoop('house');
    const odd = (row: number[]) => row.filter((v, i) => i % 2 === 1 && v > 0).length;
    expect(odd(house.pattern.closedHat) + odd(house.pattern.openHat)).toBe(0); // 8th-note hats: swing would change nothing
    const q = makeQuestion('swing', 1, house, seq(0.1));
    for (const v of q.versions) expect(odd(v.pattern.closedHat)).toBeGreaterThanOrEqual(6);
    // A loop that already has 16ths is left alone.
    const amapiano = earLoop('amapiano');
    expect(makeQuestion('swing', 1, amapiano, seq(0.1)).versions[0].pattern).toEqual(amapiano.pattern);
  });

  it('makes "louder" with gain alone, never level-matched', () => {
    const q = makeQuestion('louder', 4, earLoop('house'), seq(0.1));
    expect(q.matchLevels).toBe(false);
    expect(q.versions[0]).toBe(q.versions[1]);
    expect(q.answer).toBe('B');
    expect(20 * Math.log10(q.gains[1] / q.gains[0])).toBeCloseTo(1, 5);
  });

  it('asks where an EQ boost is, with fewer choices at the easy levels', () => {
    expect(eqChoicesAt(1).map((c) => c.freq)).toEqual([200, 1200, 6000]);
    expect(eqChoicesAt(3)).toHaveLength(EQ_CHOICES.length);
    const q = makeQuestion('eq', 3, earLoop('techno'), seq(0.5, 0.7));
    const boosted = q.versions[1].mix;
    expect(q.labels).toEqual(['Flat', 'Boosted']);
    expect(Object.values(boosted).every((c) => c.eqMid === 5 && String(c.eqMidFreq) === q.answer)).toBe(true);
    expect(isFlatMix(q.versions[0].mix)).toBe(true);
    expect(q.options.map((o) => o.id)).toContain(q.answer);
  });
});

describe('ear training progress', () => {
  const run = (answers: boolean[], quiz: QuizId = 'louder') => answers.reduce((s, ok) => record(s, quiz, ok, '2026-12-20'), newStats());

  it('moves up after two right in a row and down after a miss', () => {
    expect(run([true]).quizzes.louder.level).toBe(1);
    expect(run([true, true]).quizzes.louder.level).toBe(2);
    expect(run([true, true, true, true]).quizzes.louder.level).toBe(3);
    expect(run([true, true, false]).quizzes.louder.level).toBe(1);
    expect(run(Array(20).fill(true)).quizzes.louder.level).toBe(LEVELS);
    expect(run([false, false]).quizzes.louder.level).toBe(1);
    const s = run([true, false, true]).quizzes.louder;
    expect([s.right, s.total]).toEqual([2, 3]);
  });

  it('counts practice days in a row', () => {
    let s = record(newStats(), 'swing', true, '2026-12-30');
    s = record(s, 'swing', true, '2026-12-30');
    expect(s.days).toBe(1);
    s = record(s, 'eq', false, '2026-12-31');
    s = record(s, 'eq', false, '2027-01-01');
    expect(s.days).toBe(3);
    s = record(s, 'eq', true, '2027-01-03');
    expect(s.days).toBe(1);
  });

  it('repairs saved stats', () => {
    expect(normalizeStats('junk')).toEqual(newStats());
    const s = normalizeStats({ quizzes: { louder: { level: 99, inARow: -3, right: 4, total: 'x' } }, days: 2, lastDay: 'yesterday' });
    expect(s.quizzes.louder).toEqual({ level: LEVELS, inARow: 0, right: 4, total: 0 });
    expect(s.quizzes.eq.level).toBe(1);
    expect([s.days, s.lastDay]).toEqual([2, null]);
  });
});
