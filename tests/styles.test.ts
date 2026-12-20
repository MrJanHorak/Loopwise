import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { newProject, patternFrom } from '../src/project/schema';
import { defaultSwing } from '../src/project/store';
import { BOOM_BAP, HOUSE, RNB, STYLES, TRAP } from '../src/styles';
import { bassLength } from '../src/engine/schedule';

describe('style guides', () => {
  const available = STYLES.filter((s) => s.available);

  it('has eight styles ready and Afrobeats coming', () => {
    expect(available.map((s) => s.id)).toEqual(['house', 'boombap', 'trap', 'rnb', 'techno', 'ukg', 'dnb', 'amapiano']);
    expect(STYLES.filter((s) => !s.available).map((s) => s.id)).toEqual(['afrobeats']);
  });

  it.each(available.map((s) => [s.name, s] as const))('%s example loop scores 100 against its own recipe', (_, style) => {
    const p = newProject({
      styleId: style.id,
      bpm: style.tempo.typical,
      swing: defaultSwing(style.swing),
      key: style.defaultKey,
      pattern: style.example,
      notes: style.exampleNotes ? style.exampleNotes() : [],
    });
    const r = analyze(p, style);
    expect(r.findings).toEqual([]);
    expect(r.score).toBe(100);
  });

  it('every recipe item explains why', () => {
    for (const s of available) {
      expect(s.recipe.length).toBeGreaterThan(3);
      for (const r of s.recipe) expect(r.why.length).toBeGreaterThan(20);
    }
  });

  it('judges the same pattern differently per style', () => {
    const pattern = patternFrom({ kick: [0, 4, 8, 12], clap: [4, 12], closedHat: [2, 6, 10, 14], bass: [0, 8] });
    const house = analyze(newProject({ styleId: 'house', bpm: 124, pattern }), HOUSE);
    const boombap = analyze(newProject({ styleId: 'boombap', bpm: 90, swing: 0.25, pattern }), BOOM_BAP);
    expect(house.findings.map((f) => f.id)).toContain('kickBassClash');
    expect(boombap.findings.map((f) => f.id)).not.toContain('kickBassClash');
  });

  it('expects the trap clap on beat 3 (half-time)', () => {
    const p = newProject({ styleId: 'trap', bpm: 140, pattern: patternFrom({ kick: [0, 10], clap: [4, 12], closedHat: [0, 2, 4, 6] }) });
    const f = analyze(p, TRAP).findings.find((x) => x.id === 'backbeat')!;
    expect(f.title).toBe('No backbeat on beat 3');
    expect(f.highlight?.[0].steps).toEqual([8]);
  });

  it('flags missing swing for boom bap and too much for house', () => {
    const groove = patternFrom({ kick: [0, 10], snare: [4, 12], closedHat: [0, 2, 4, 6, 8, 10, 12, 14] });
    expect(analyze(newProject({ styleId: 'boombap', bpm: 90, swing: 0, pattern: groove }), BOOM_BAP).findings.map((f) => f.id)).toContain('swing');
    expect(analyze(newProject({ styleId: 'house', bpm: 124, swing: 0.4, pattern: HOUSE.example }), HOUSE).findings.map((f) => f.id)).toEqual(['swing']);
    expect(analyze(newProject({ styleId: 'rnb', bpm: 90, swing: 0.2, key: RNB.defaultKey, pattern: RNB.example, notes: RNB.exampleNotes!() }), RNB).score).toBe(100);
  });

  it('lets trap 808s ring longer than house bass', () => {
    const row = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0];
    expect(bassLength(row, 0, 140, TRAP.bassMaxSteps)).toBeGreaterThan(bassLength(row, 0, 140, HOUSE.bassMaxSteps) * 3);
  });
});
