import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { cloneArrangement, DJ_TOOL, normalizeArrangement, type Section } from '../src/engine/arrangement';
import { buildRollSteps } from '../src/engine/voices';
import { djComment } from '../src/export/djExport';
import { ARRANGE_LESSON_5, progress } from '../src/lessons';
import { newProject, normalizeProject } from '../src/project/schema';
import { HOUSE } from '../src/styles';
import { useStore } from '../src/project/store';

const ALL: Section['tracks'] = ['kick', 'snare', 'clap', 'closedHat', 'openHat', 'bass', 'keys', 'lead'];
const DRUMS: Section['tracks'] = ['kick', 'closedHat'];
const sec = (name: string, bars: number, tracks: Section['tracks'], build = false): Section => ({ name, bars, tracks, ...(build ? { build } : {}) });
const ids = (arrangement: Section[]) =>
  analyze(newProject({ pattern: HOUSE.example, arrangement }), HOUSE).findings.map((f) => f.id).filter((id) => id.startsWith('arr'));

describe('arrangement coach', () => {
  it('is happy with the DJ tool template', () => {
    expect(ids(cloneArrangement(DJ_TOOL))).toEqual([]);
  });

  it('flags off-phrase sections and points at them', () => {
    const f = analyze(newProject({ pattern: HOUSE.example, arrangement: [sec('Intro', 16, DRUMS), sec('Main', 12, ALL), sec('Outro', 16, DRUMS)] }), HOUSE)
      .findings.find((x) => x.id === 'arrPhrase')!;
    expect(f.sections).toEqual([1]);
  });

  it('flags intros and outros a DJ cannot mix over', () => {
    expect(ids([sec('A', 16, ALL), sec('B', 32, ALL), sec('C', 16, DRUMS)])).toContain('arrIntro');
    expect(ids([sec('A', 8, DRUMS), sec('B', 32, ALL), sec('C', 16, DRUMS)])).toContain('arrIntro'); // too short
    expect(ids([sec('A', 16, DRUMS), sec('B', 32, ALL), sec('C', 16, ['bass', 'kick'])])).toContain('arrOutro');
  });

  it('wants a break in long tracks and a drop after a build-up', () => {
    expect(ids([sec('A', 16, DRUMS), sec('B', 64, ALL), sec('C', 16, DRUMS)])).toContain('arrNoBreak');
    expect(ids([sec('A', 16, DRUMS), sec('B', 32, ALL), sec('Bu', 8, ['keys'], true), sec('C', 16, DRUMS)])).toContain('arrBuild');
    expect(ids([sec('A', 16, DRUMS), sec('B', 32, ALL), sec('Bu', 8, ['keys'], true), sec('D', 16, ALL), sec('C', 16, DRUMS)])).toEqual([]);
  });
});

describe('arrangement data', () => {
  it('puts the project arrangement in the export comment', () => {
    const p = newProject({ arrangement: [sec('Intro', 16, DRUMS), sec('Drop', 32, ALL), sec('Outro', 16, DRUMS)] });
    expect(djComment(p)).toBe('8A - Intro 0:00 (bar 1) | Drop 0:30 (bar 17) | Outro 1:32 (bar 49)');
  });

  it('repairs bad saved arrangements and fills in old projects', () => {
    expect(normalizeProject({}).arrangement).toEqual(cloneArrangement(DJ_TOOL));
    expect(normalizeArrangement([{ name: '', bars: 8, tracks: ['kick', 'nope'] }, { bars: 0 }, 'x'])).toEqual([
      { name: 'Section 1', bars: 8, tracks: ['kick'] },
    ]);
    expect(normalizeArrangement([])).toEqual(cloneArrangement(DJ_TOOL));
  });

  it('build-up roll speeds up and gets louder', () => {
    expect(buildRollSteps(0, 0.125).map((h) => h.step)).toEqual([0, 4, 8, 12]);
    expect(buildRollSteps(0.5, 0.625).map((h) => h.step)).toEqual([0, 2, 4, 6, 8, 10, 12, 14]);
    expect(buildRollSteps(0.875, 1)).toHaveLength(16);
    expect(buildRollSteps(0.875, 1)[0].velocity).toBeGreaterThan(buildRollSteps(0, 0.125)[0].velocity);
  });
});

describe('arrangement store actions', () => {
  it('edits, duplicates, moves and removes sections within limits', () => {
    const s = useStore.getState();
    useStore.setState({ project: newProject({ arrangement: [sec('Loop', 64, ALL)] }) });
    expect(s.duplicateSection(0)).toBe(true);
    s.updateSection(0, { name: 'Intro', bars: 16, tracks: DRUMS });
    s.duplicateSection(0);
    s.moveSection(1, 1);
    expect(useStore.getState().project.arrangement.map((x) => x.name)).toEqual(['Intro', 'Loop', 'Intro']);
    expect(s.updateSection(1, { bars: 64 * 5 })).toBe(false); // over 256 bars
    s.removeSection(2);
    expect(useStore.getState().project.arrangement).toHaveLength(2);
    // Template sections lose their purpose text once their parts change.
    s.resetArrangement();
    s.updateSection(0, { tracks: ['kick'] });
    expect(useStore.getState().project.arrangement[0].purpose).toBeUndefined();
    expect(useStore.getState().project.arrangement[1].purpose).toBeDefined();
  });
});

describe('arrangement lesson', () => {
  it('walks from one long loop to a DJ tool', () => {
    const L = ARRANGE_LESSON_5;
    const p = L.start();
    expect(progress(L, p)).toBe(0);
    const intro = sec('Intro', 16, DRUMS);
    p.arrangement = [intro, sec('Loop', 64, ALL)];
    expect(progress(L, p)).toBe(1);
    p.arrangement = [intro, sec('Loop', 64, ALL), intro];
    expect(progress(L, p)).toBe(2);
    p.arrangement = [intro, sec('Loop', 32, ALL), sec('Break', 8, ['keys', 'clap']), intro];
    expect(progress(L, p)).toBe(3);
    p.arrangement = [intro, sec('Loop', 32, ALL), sec('Break', 8, ['keys', 'clap'], true), intro];
    expect(progress(L, p)).toBe(3); // build-up into the outro is no drop
    p.arrangement = [intro, sec('Loop', 32, ALL), sec('Break', 12, ['keys', 'clap'], true), sec('Drop', 16, ALL), intro];
    expect(progress(L, p)).toBe(4); // 12 bars is off-phrase
    p.arrangement[2] = sec('Break', 16, ['keys', 'clap'], true);
    expect(progress(L, p)).toBe(L.steps.length);
  });
});
