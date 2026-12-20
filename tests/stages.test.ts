import { describe, expect, it } from 'vitest';
import { analyze, type Finding } from '../src/coach/analyze';
import { LESSONS, MIX_LESSON_7, EQ_LESSON_7, FINISH_LESSON_8, TECHNO_LESSON_1 } from '../src/lessons';
import { useStore } from '../src/project/store';
import { getStyle } from '../src/styles';
import { AREAS, isViewId, STAGES, stageForFinding, stageForStep, VIEW_IDS } from '../src/ui/stages';

const f = (patch: Partial<Finding>): Finding => ({ id: 'x', severity: 1, title: '', why: '', fix: '', ...patch });

describe('stages', () => {
  it('sends each kind of coach tip to the stage that fixes it', () => {
    expect(stageForFinding(f({ sound: ['kick'] }))).toBe('sound');
    expect(stageForFinding(f({ mix: ['bass'] }))).toBe('mix');
    expect(stageForFinding(f({ eq: 'keys', finish: true }))).toBe('mix');
    expect(stageForFinding(f({ sections: [0] }))).toBe('arrange');
    expect(stageForFinding(f({ highlight: [{ track: 'kick', steps: [0] }] }))).toBe('beat');
    expect(stageForFinding(f({ highlight: [{ track: 'keys', steps: [0] }] }))).toBe('chords');
    expect(stageForFinding(f({ finish: true, id: 'finishQuiet' }))).toBe('finish');
    expect(stageForFinding(f({ id: 'outOfKey' }))).toBe('chords');
    expect(stageForFinding(f({ id: 'tempo' }))).toBe('beat');
  });

  it('maps every lesson step to a real stage, and the ones that say otherwise', () => {
    const stages = STAGES.map((s) => s.id) as string[];
    for (const l of LESSONS) for (const st of l.steps) expect(stages, `${l.id}: ${st.title}`).toContain(stageForStep(l, st));
    const at = (l: (typeof LESSONS)[number], title: string) => stageForStep(l, l.steps.find((s) => s.title === title)!);
    expect(at(TECHNO_LESSON_1, 'A kick that punches')).toBe('sound');
    expect(at(TECHNO_LESSON_1, 'A rolling bassline')).toBe('beat');
    expect(at(MIX_LESSON_7, 'Cut the mud')).toBe('mix');
    expect(at(EQ_LESSON_7, 'Coach check')).toBe('finish');
    expect(at(FINISH_LESSON_8, 'Fill out the low end')).toBe('mix');
    expect(at(FINISH_LESSON_8, 'Measure the track')).toBe('finish');
  });

  it('steps that send you to Sound design are done in the Sound stage', () => {
    for (const l of LESSONS)
      for (const st of l.steps) if (/^In Sound design/.test(st.instruction)) expect(stageForStep(l, st), `${l.id}: ${st.title}`).toBe('sound');
  });

  it('gives every tip of every style example a stage', () => {
    for (const id of VIEW_IDS) expect(isViewId(id)).toBe(true);
    expect(isViewId('nope')).toBe(false);
    const p = useStore.getState().project;
    for (const x of analyze(p, getStyle(p.styleId)).findings) expect(isViewId(stageForFinding(x))).toBe(true);
  });
});

describe('view state', () => {
  it('opens the first step\'s stage when a lesson starts, and lets you move', () => {
    useStore.getState().startLesson(TECHNO_LESSON_1.id);
    expect(useStore.getState().view).toBe('beat');
    useStore.getState().startLesson(MIX_LESSON_7.id);
    expect(useStore.getState().view).toBe('mix');
    useStore.getState().setView('practice');
    expect(useStore.getState().view).toBe('practice');
    useStore.getState().exitLesson();
  });
});

describe('phone guide sheet', () => {
  it('closes whenever the stage changes, so "Show me" and "Go to" land on the stage itself', () => {
    useStore.getState().setSheetOpen(true);
    expect(useStore.getState().sheetOpen).toBe(true);
    useStore.getState().setView('mix');
    expect(useStore.getState().sheetOpen).toBe(false);
  });

  it('gives every stage a short tab name', () => {
    for (const s of [...STAGES, ...AREAS]) expect(s.short.length, s.id).toBeLessThanOrEqual(7);
  });
});
