import { analyze } from '../coach/analyze';
import { hitSteps, newProject, type Project, type TrackId } from '../project/schema';
import { getStyle } from '../styles';

export interface LessonStep {
  title: string;
  instruction: string;
  /** The reason behind the step. Loopwise always teaches why, not just which button to press. */
  why: string;
  hint: string;
  highlight?: { track: TrackId; steps: number[] }[];
  check: (p: Project) => boolean;
}

export interface Lesson {
  id: string;
  level: number;
  skill: string;
  title: string;
  styleId: string;
  summary: string;
  start: () => Project;
  steps: LessonStep[];
  /** Shown when every step is done. */
  outro: string;
}

const has = (p: Project, id: TrackId, steps: number[]) => {
  const on = hitSteps(p.pattern[id]);
  return steps.every((s) => on.includes(s));
};

const OFFBEATS = [2, 6, 10, 14];

export const HOUSE_LESSON_1: Lesson = {
  id: 'house-1-four-on-the-floor',
  level: 1,
  skill: 'Beat',
  title: 'Your first house groove',
  styleId: 'house',
  summary: 'Build the classic house beat one sound at a time, then export it as a track a DJ can play.',
  start: () => newProject({ title: 'My first house groove', bpm: 100, styleId: 'house' }),
  steps: [
    {
      title: 'Four on the floor',
      instruction: 'Click steps 1, 5, 9 and 13 on the Kick row, then press Play.',
      why: 'Each numbered column is a 16th note, and every 4 columns make one beat. A kick on every beat is called "four-on-the-floor". It is the heartbeat of house, and the sound DJs lock on to when they beatmatch.',
      hint: 'The highlighted cells on the Kick row are steps 1, 5, 9 and 13.',
      highlight: [{ track: 'kick', steps: [0, 4, 8, 12] }],
      check: (p) => has(p, 'kick', [0, 4, 8, 12]),
    },
    {
      title: 'Add the backbeat',
      instruction: 'Add claps on steps 5 and 13: beats 2 and 4.',
      why: 'Layering a clap on beats 2 and 4 creates the "backbeat". It turns a pulse into a groove and gives people something to clap along to.',
      hint: 'Clap row, steps 5 and 13, right on top of the kicks.',
      highlight: [{ track: 'clap', steps: [4, 12] }],
      check: (p) => [4, 12].every((s) => p.pattern.clap[s] > 0 || p.pattern.snare[s] > 0),
    },
    {
      title: 'Off-beat hats',
      instruction: 'Put hats on steps 3, 7, 11 and 15. Use the Closed hat or Open hat row.',
      why: 'These steps sit exactly halfway between kicks (the "and" of each beat). A hat there makes the famous "boom-tss, boom-tss" bounce that pushes the groove forward.',
      hint: 'Try the Open hat row for a classic disco-house sound.',
      highlight: [{ track: 'openHat', steps: OFFBEATS }],
      check: (p) => OFFBEATS.every((s) => p.pattern.closedHat[s] > 0 || p.pattern.openHat[s] > 0),
    },
    {
      title: 'Set a house tempo',
      instruction: 'The tempo is 100 BPM, which is too slow for house. Set it between 118 and 128 BPM. 124 is a classic.',
      why: 'DJs mix records at similar tempos. Staying in the genre range means your track blends with other house records without the DJ stretching it.',
      hint: 'Use the BPM box at the top.',
      check: (p) => p.bpm >= 118 && p.bpm <= 128,
    },
    {
      title: 'A bass that dodges the kick',
      instruction: 'Add Sub bass notes on the off-beats (steps 3, 7, 11, 15). Keep them off the kick steps.',
      why: 'Kick and bass both live in the low end. If they hit together they blur into mud on a club system. Taking turns ("kick, bass, kick, bass") is the classic house bounce and keeps both punchy.',
      hint: 'Same columns as your off-beat hats. The bass plays the root note of the key at the top (A minor by default).',
      highlight: [{ track: 'bass', steps: OFFBEATS }],
      check: (p) => {
        const bass = hitSteps(p.pattern.bass);
        const kicks = new Set(hitSteps(p.pattern.kick));
        return bass.length >= 2 && bass.every((s) => !kicks.has(s));
      },
    },
    {
      title: 'Make it human',
      instruction:
        'Add closed hats on the other even steps (1, 5, 9, 13) and make them quieter, so you have at least 6 hats at mixed volumes. Then check the Coach: aim for 80 or more.',
      why: 'Real drummers never hit every note at the same volume. Loud off-beats with soft notes in between ("dynamics") are what separate a robotic loop from a groove.',
      hint: 'Right-click (or Shift-click) a step to cycle its volume: loud, medium, soft. Fainter cells are quieter.',
      highlight: [{ track: 'closedHat', steps: [0, 4, 8, 12] }],
      check: (p) => {
        const vels = [...hitSteps(p.pattern.closedHat).map((s) => p.pattern.closedHat[s]), ...hitSteps(p.pattern.openHat).map((s) => p.pattern.openHat[s])];
        const varied = vels.length >= 6 && new Set(vels).size > 1;
        return varied && analyze(p, getStyle(p.styleId)).score >= 80;
      },
    },
  ],
  outro:
    'You built a real house groove. Export it as a DJ tool: Loopwise turns your one-bar loop into a 104-bar track with drum-only intro and outro and the BPM and key tagged, ready for Rekordbox, Serato or Mixxx.',
};

export const LESSONS: Lesson[] = [HOUSE_LESSON_1];

/** Index of the first step not yet completed (steps must be done in order). */
export function progress(lesson: Lesson, p: Project): number {
  let i = 0;
  while (i < lesson.steps.length && lesson.steps[i].check(p)) i++;
  return i;
}
