import type { Finding } from '../coach/analyze';
import type { Lesson, LessonStep } from '../lessons';
import type { PartId } from '../project/schema';

/**
 * The studio is split into stages, in the order a track gets made, plus the lesson catalogue and
 * ear training. One shows at a time; the lesson guide and coach stay beside it.
 */
export const STAGES = [
  { id: 'beat', label: 'Beat', short: 'Beat', icon: '▦', hint: 'Drums and bass' },
  { id: 'chords', label: 'Chords & melody', short: 'Chords', icon: '♫', hint: 'Keys and lead' },
  { id: 'sound', label: 'Sound', short: 'Sound', icon: '∿', hint: 'Shape each instrument' },
  { id: 'arrange', label: 'Arrange', short: 'Arrange', icon: '▤', hint: 'Turn the loop into a track' },
  { id: 'mix', label: 'Mix', short: 'Mix', icon: '⫼', hint: 'Levels, EQ, space' },
  { id: 'finish', label: 'Finish & export', short: 'Export', icon: '⤓', hint: 'Measure, master, export' },
] as const;
export const AREAS = [
  { id: 'lessons', label: 'Lessons', short: 'Learn', icon: '★', hint: 'Step-by-step' },
  { id: 'practice', label: 'Ear training', short: 'Ear', icon: '◉', hint: 'Listening quizzes' },
] as const;

export type StageId = (typeof STAGES)[number]['id'];
export type ViewId = StageId | (typeof AREAS)[number]['id'];
export const VIEW_IDS: ViewId[] = [...STAGES.map((s) => s.id), ...AREAS.map((a) => a.id)];
export const isViewId = (v: unknown): v is ViewId => typeof v === 'string' && (VIEW_IDS as string[]).includes(v);
export const viewLabel = (v: ViewId) => [...STAGES, ...AREAS].find((s) => s.id === v)!.label;

const MUSIC: PartId[] = ['keys', 'lead'];
const byTracks = (tracks: PartId[]): StageId => (tracks.length && tracks.every((t) => MUSIC.includes(t)) ? 'chords' : 'beat');

/** Where "Show me" on a coach tip takes you. */
export function stageForFinding(f: Finding): StageId {
  if (f.sound || f.id === 'sampleEmpty') return 'sound';
  if (f.mix || f.eq) return 'mix';
  if (f.sections) return 'arrange';
  if (f.highlight?.length) return byTracks(f.highlight.map((h) => h.track));
  if (f.finish) return 'finish';
  if (f.id.startsWith('arr')) return 'arrange';
  if (['outOfKey', 'chordTones', 'leadBusy', 'leadRange', 'noChords', 'plainTriads', 'oneChord'].includes(f.id)) return 'chords';
  return 'beat';
}

/** Each lesson skill's home stage, for steps that don't say otherwise. */
const SKILL_STAGE: Record<string, StageId> = {
  Beat: 'beat',
  Groove: 'beat',
  'Bass & harmony': 'chords',
  'Melody & hooks': 'chords',
  Arrangement: 'arrange',
  'Sound design': 'sound',
  Mixing: 'mix',
  Finishing: 'finish',
  Pro: 'finish',
};

/** Where a lesson step is done: its own `stage`, the cells it highlights, or the lesson's skill. */
export function stageForStep(lesson: Lesson, step: LessonStep): StageId {
  if (step.stage) return step.stage;
  if (step.highlight?.length) return byTracks(step.highlight.map((h) => h.track));
  return SKILL_STAGE[lesson.skill] ?? 'beat';
}
