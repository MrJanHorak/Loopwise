import { describe, expect, it } from 'vitest';
import { HOUSE_LESSON_1, progress } from '../src/lessons';
import { patternFrom } from '../src/project/schema';

describe('house lesson 1', () => {
  it('walks through every step in order', () => {
    const L = HOUSE_LESSON_1;
    const p = L.start();
    expect(progress(L, p)).toBe(0);
    p.pattern = patternFrom({ kick: [0, 4, 8, 12] });
    expect(progress(L, p)).toBe(1);
    p.pattern = patternFrom({ kick: [0, 4, 8, 12], clap: [4, 12] });
    expect(progress(L, p)).toBe(2);
    p.pattern = patternFrom({ kick: [0, 4, 8, 12], clap: [4, 12], openHat: [2, 6, 10, 14] });
    expect(progress(L, p)).toBe(3);
    p.bpm = 124;
    expect(progress(L, p)).toBe(4);
    p.pattern.bass = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0];
    expect(progress(L, p)).toBe(5);
    p.pattern.closedHat = [0.45, 0, 0, 0, 0.45, 0, 0, 0, 0.45, 0, 0, 0, 0.45, 0, 0, 0];
    expect(progress(L, p)).toBe(L.steps.length);
  });

  it('does not accept a bass that sits on the kick', () => {
    const L = HOUSE_LESSON_1;
    const p = L.start();
    p.bpm = 124;
    p.pattern = patternFrom({ kick: [0, 4, 8, 12], clap: [4, 12], openHat: [2, 6, 10, 14], bass: [0, 2, 6] });
    expect(progress(L, p)).toBe(4);
  });
});
