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

import { BOOMBAP_LESSON_2, TRAP_LESSON_1 } from '../src/lessons';

describe('trap lesson', () => {
  it('walks through half-time, hats and the 808', () => {
    const L = TRAP_LESSON_1;
    const p = L.start();
    expect(p.styleId).toBe('trap');
    p.pattern = patternFrom({ kick: [0, 10] });
    expect(progress(L, p)).toBe(1);
    p.pattern.clap[4] = 1;
    p.pattern.clap[8] = 1;
    expect(progress(L, p)).toBe(1); // a clap on beat 2 is not half-time
    p.pattern.clap[4] = 0;
    expect(progress(L, p)).toBe(2);
    p.pattern.closedHat = new Array(16).fill(1);
    expect(progress(L, p)).toBe(3);
    p.pattern.closedHat = p.pattern.closedHat.map((_, i) => (i % 4 === 0 ? 1 : 0.45));
    expect(progress(L, p)).toBe(4);
    p.pattern.bass[0] = 1;
    p.pattern.bass[10] = 1;
    expect(progress(L, p)).toBe(L.steps.length);
  });
});

describe('boom bap groove lesson', () => {
  it('starts robotic and walks through swing, accents and ghost notes', () => {
    const L = BOOMBAP_LESSON_2;
    const p = L.start();
    expect(progress(L, p)).toBe(0);
    p.pattern.kick = [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0];
    expect(progress(L, p)).toBe(1);
    p.swing = 0.25;
    expect(progress(L, p)).toBe(2);
    for (const s of [2, 6, 10, 14]) p.pattern.closedHat[s] = 0.45;
    expect(progress(L, p)).toBe(3);
    p.pattern.snare[15] = 0.45;
    expect(progress(L, p)).toBe(4);
    p.pattern.bass[0] = 1;
    p.pattern.bass[10] = 1;
    expect(progress(L, p)).toBe(L.steps.length);
  });
});
