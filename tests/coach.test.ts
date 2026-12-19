import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { newProject, patternFrom } from '../src/project/schema';
import { HOUSE } from '../src/styles';

const ids = (p: ReturnType<typeof newProject>) => analyze(p, HOUSE).findings.map((f) => f.id);

describe('coach', () => {
  it('scores the house example loop as clean', () => {
    const r = analyze(newProject({ pattern: HOUSE.example }), HOUSE);
    expect(r.findings).toEqual([]);
    expect(r.score).toBe(100);
    expect(r.strengths.length).toBeGreaterThan(0);
  });

  it('tells a blank project to start with a kick, and nothing else', () => {
    expect(ids(newProject())).toEqual(['empty']);
  });

  it('flags kick and bass hitting together, pointing at the exact steps', () => {
    const p = newProject({ pattern: patternFrom({ kick: [0, 4, 8, 12], clap: [4, 12], closedHat: [2, 6, 10, 14], bass: [0, 4, 6] }) });
    const f = analyze(p, HOUSE).findings.find((x) => x.id === 'kickBassClash')!;
    expect(f.severity).toBe(3);
    expect(f.title).toContain('1, 5');
    expect(f.highlight?.[0]).toEqual({ track: 'bass', steps: [0, 4] });
  });

  it('flags tempo outside the genre range', () => {
    const p = newProject({ bpm: 100, pattern: HOUSE.example });
    expect(ids(p)).toEqual(['tempo']);
  });

  it('flags a missing downbeat and missing four-on-the-floor kicks separately', () => {
    expect(ids(newProject({ pattern: patternFrom({ kick: [4, 8, 12], clap: [4, 12], closedHat: [2, 6, 10, 14] }) }))).toContain('downbeat');
    const f = ids(newProject({ pattern: patternFrom({ kick: [0, 8], clap: [4, 12], closedHat: [2, 6, 10, 14] }) }));
    expect(f).toContain('fourOnTheFloor');
    expect(f).not.toContain('downbeat');
  });

  it('flags robotic hats only when there are enough of them', () => {
    const flat = newProject({ pattern: patternFrom({ kick: [0, 4, 8, 12], clap: [4, 12], closedHat: [0, 2, 4, 6, 8, 10, 12, 14] }) });
    expect(ids(flat)).toContain('robotic-closedHat');
    const few = newProject({ pattern: patternFrom({ kick: [0, 4, 8, 12], clap: [4, 12], closedHat: [2, 6, 10, 14] }) });
    expect(ids(few)).not.toContain('robotic-closedHat');
  });

  it('ignores muted tracks', () => {
    const p = newProject({ pattern: patternFrom({ kick: [0, 4, 8, 12], clap: [4, 12], closedHat: [2, 6, 10, 14], bass: [0, 4] }) });
    p.mutes.bass = true;
    expect(ids(p)).not.toContain('kickBassClash');
  });

  it('shows at most three tips, most severe first', () => {
    const p = newProject({ bpm: 90, pattern: patternFrom({ kick: [4, 8], bass: [4, 8, 9, 10, 11, 12, 13, 14, 15, 0, 1, 2], openHat: [3], closedHat: [3] }) });
    const r = analyze(p, HOUSE);
    expect(r.top.length).toBe(3);
    expect(r.top.map((f) => f.severity)).toEqual([...r.top.map((f) => f.severity)].sort((a, b) => b - a));
    expect(r.score).toBeLessThan(50);
  });
});
