import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { AFROBEATS_LESSON_2, AMAPIANO_LESSON_2, DNB_LESSON_2, LESSONS, progress, TECHNO_LESSON_1, UKG_LESSON_2, type Lesson } from '../src/lessons';
import { getStyle, STYLES } from '../src/styles';
import type { Project, TrackId } from '../src/project/schema';
import { PRESETS, type Instrument, type Sound } from '../src/project/sound';

/** What picking a preset in Sound design does. */
const preset = (sound: Sound, inst: Instrument, name: string): Sound => ({
  ...sound,
  [inst]: { ...sound[inst], ...PRESETS[inst].find((x) => x.name === name)!.values },
});

/** Set steps on a row: a number is a velocity, 0 clears. */
const put = (p: Project, track: TrackId, steps: Record<number, number>): Project => {
  const row = [...p.pattern[track]];
  for (const [s, v] of Object.entries(steps)) row[Number(s)] = v;
  return { ...p, pattern: { ...p.pattern, [track]: row } };
};
const all = (steps: number[], v = 1) => Object.fromEntries(steps.map((s) => [s, v]));

/** Apply each move and check that one more step unlocks, in order (the closing coach check may already pass). */
function walk(lesson: Lesson, moves: ((p: Project) => Project)[]): Project {
  let p = lesson.start();
  expect(progress(lesson, p), `${lesson.id} start`).toBe(0);
  moves.forEach((move, i) => {
    p = move(p);
    const at = progress(lesson, p);
    if (at !== i + 1 && !(at === lesson.steps.length && at === i + 2)) {
      const a = analyze(p, getStyle(p.styleId));
      throw new Error(`${lesson.id}: after move ${i + 1} progress is ${at}; score ${a.score}: ${a.findings.map((f) => f.id).join(', ')}`);
    }
  });
  expect(progress(lesson, p)).toBe(lesson.steps.length);
  return p;
}

describe('genre lessons', () => {
  it('techno: rolling drive', () => {
    walk(TECHNO_LESSON_1, [
      (p) => put(p, 'kick', all([0, 4, 8, 12])),
      (p) => ({ ...p, bpm: 130 }),
      (p) => put(p, 'openHat', all([2, 6, 10, 14], 0.7)),
      (p) => put(p, 'bass', { 2: 1, 3: 0.7, 6: 1, 7: 0.7, 10: 1, 11: 0.7, 14: 1, 15: 0.7 }),
      (p) => put(p, 'closedHat', { 0: 0.45, 1: 0.45, 3: 0.7, 4: 0.45, 5: 0.45, 7: 0.7, 8: 0.45, 9: 0.45, 11: 0.7, 12: 0.45, 13: 0.45, 15: 0.7 }),
      (p) => ({ ...p, sound: preset(p.sound, 'kick', 'Punchy techno') }),
      (p) => put(p, 'clap', all([4, 12], 0.7)),
    ]);
  });

  it('UK garage: 2-step', () => {
    walk(UKG_LESSON_2, [
      (p) => put(p, 'kick', { 4: 0, 12: 0 }),
      (p) => put(p, 'kick', { 10: 0.7 }),
      (p) => put(p, 'closedHat', { 0: 0.45, 2: 1, 4: 0.45, 6: 1, 8: 0.45, 10: 1, 12: 0.45, 14: 1 }),
      (p) => ({ ...p, swing: 0.35 }),
      (p) => put(p, 'bass', { 2: 1, 7: 0.7, 13: 1 }),
      (p) => put(p, 'openHat', { 15: 0.7 }),
    ]);
  });

  it('drum & bass: breakbeat', () => {
    walk(DNB_LESSON_2, [
      (p) => ({ ...p, bpm: 174 }),
      (p) => put(p, 'snare', all([4, 12])),
      (p) => put(p, 'kick', all([0, 10])),
      (p) => put(p, 'snare', { 7: 0.45, 15: 0.45 }),
      (p) => put(p, 'closedHat', { 0: 0.7, 2: 0.45, 4: 0.7, 6: 0.45, 8: 0.7, 10: 0.45, 12: 0.7, 14: 0.45 }),
      (p) => put(p, 'bass', all([0, 10])),
      (p) => p,
    ]);
  });

  it('amapiano: log drum', () => {
    walk(AMAPIANO_LESSON_2, [
      (p) => ({ ...p, bpm: 113 }),
      (p) => put(p, 'closedHat', all([...Array(16).keys()])),
      (p) => put(p, 'closedHat', all([0, 1, 4, 5, 8, 9, 12, 13, 3, 11], 0.45)),
      (p) => put(put(p, 'kick', all([0, 8], 0.7)), 'clap', all([4, 12], 0.7)),
      (p) => ({ ...p, sound: preset(p.sound, 'bass', 'Log drum') }),
      (p) => put(p, 'bass', { 2: 1, 5: 0.7, 7: 1, 11: 1, 14: 0.7 }),
      (p) => ({ ...p, swing: 0.15 }),
    ]);
  });

  it('afrobeats: 3-3-2', () => {
    walk(AFROBEATS_LESSON_2, [
      (p) => ({ ...p, bpm: 104 }),
      (p) => put(p, 'snare', all([0, 3, 6, 10], 0.45)),
      (p) => put(p, 'kick', { 0: 1, 7: 0.7, 8: 0.9 }),
      (p) => put(p, 'clap', all([4, 12], 0.7)),
      (p) => put(p, 'closedHat', { ...all([0, 1, 4, 5, 8, 9, 12, 13], 0.45), ...all([2, 6, 10, 14]) }),
      (p) => put(p, 'bass', { 0: 1, 3: 0.7, 6: 1, 10: 0.7 }),
      (p) => ({ ...p, swing: 0.2 }),
    ]);
  });

  it('lists the genre lessons with their levels', () => {
    expect(LESSONS.slice(0, 8).map((l) => [l.styleId, l.level])).toEqual([
      ['house', 1],
      ['trap', 1],
      ['techno', 1],
      ['boombap', 2],
      ['ukg', 2],
      ['dnb', 2],
      ['amapiano', 2],
      ['afrobeats', 2],
    ]);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    // Every style has at least one lesson.
    expect(STYLES.filter((s) => !LESSONS.some((l) => l.styleId === s.id)).map((s) => s.id)).toEqual([]);
  });
});
