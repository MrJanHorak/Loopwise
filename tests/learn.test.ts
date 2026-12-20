import { beforeEach, describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { DAW_LESSON_9, HOUSE_LESSON_1, LESSONS, NO_CONTEXT, progress, type LessonContext } from '../src/lessons';
import { useStore } from '../src/project/store';
import { getStyle } from '../src/styles';
import { nextLesson } from '../src/ui/LessonPanel';
import { stageForStep } from '../src/ui/stages';

const ctx = (exported: string[]): LessonContext => ({ ...NO_CONTEXT, exported });

describe('Level 9: take it to a DAW', () => {
  it('starts on a finished house loop the coach is happy with', () => {
    const p = DAW_LESSON_9.start();
    expect(analyze(p, getStyle(p.styleId)).score).toBeGreaterThanOrEqual(85);
    expect(progress(DAW_LESSON_9, p, NO_CONTEXT)).toBe(0);
  });

  it('walks through naming, then a bounce, stems and MIDI, one move per step', () => {
    let p = DAW_LESSON_9.start();
    p = { ...p, title: 'Night bus' };
    expect(progress(DAW_LESSON_9, p, NO_CONTEXT), 'a title alone is not enough').toBe(0);
    p = { ...p, artist: 'Me' };
    expect(progress(DAW_LESSON_9, p, NO_CONTEXT)).toBe(1);
    expect(progress(DAW_LESSON_9, p, ctx(['stems', 'midi'])), 'in order: the bounce comes first').toBe(1);
    expect(progress(DAW_LESSON_9, p, ctx(['djTool']))).toBe(2);
    expect(progress(DAW_LESSON_9, p, ctx(['djTool', 'loopStems'])), 'loop stems are not the full stems').toBe(2);
    expect(progress(DAW_LESSON_9, p, ctx(['djTool', 'stems']))).toBe(3);
    expect(progress(DAW_LESSON_9, p, ctx(['djTool', 'stems', 'midi']))).toBe(4);
    expect(DAW_LESSON_9.steps).toHaveLength(4);
  });

  it('is done in the Finish & export stage', () => {
    for (const st of DAW_LESSON_9.steps) expect(stageForStep(DAW_LESSON_9, st)).toBe('finish');
  });
});

describe('lesson progress and skipping', () => {
  beforeEach(() => useStore.setState({ lessonsDone: {}, welcomed: false, exported: [], lessonId: null }));

  it('suggests the first lesson not done or known', () => {
    expect(nextLesson({})?.id).toBe(LESSONS[0].id);
    expect(nextLesson({ [LESSONS[0].id]: 'known' })?.id).toBe(LESSONS[1].id);
    expect(nextLesson({}, LESSONS[0].id)?.id, 'not the one you are in').toBe(LESSONS[1].id);
    expect(nextLesson(Object.fromEntries(LESSONS.map((l) => [l.id, 'done'])))).toBeUndefined();
  });

  it('marks, unmarks, and records exports once each', () => {
    const s = useStore.getState();
    s.markLesson(HOUSE_LESSON_1.id, 'known');
    expect(useStore.getState().lessonsDone).toEqual({ [HOUSE_LESSON_1.id]: 'known' });
    s.markLesson(HOUSE_LESSON_1.id, null);
    expect(useStore.getState().lessonsDone).toEqual({});
    s.noteExport('midi');
    s.noteExport('midi');
    expect(useStore.getState().exported).toEqual(['midi']);
  });

  it('starting a lesson counts as having chosen, opens the guide and forgets old exports', () => {
    useStore.setState({ guideOpen: false, exported: ['stems'] });
    useStore.getState().startLesson(DAW_LESSON_9.id);
    const s = useStore.getState();
    expect([s.welcomed, s.guideOpen, s.exported, s.view]).toEqual([true, true, [], 'finish']);
    s.exitLesson();
  });
});
