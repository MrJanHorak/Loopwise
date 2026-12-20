import { diatonicChord } from '../music/chords';
import { MIX_PARTS, type ChannelMix, type MixPart } from '../project/mix';
import type { Project } from '../project/schema';
import { builtInReference } from '../engine/measure';

/**
 * Ear training: short A/B listening quizzes. Each question is two renders of the same loop, one with a
 * change, and the learner says which (or, for EQ, where). Amounts shrink as the learner gets better.
 * Everything here is pure, so it can be tested without audio.
 */

export type QuizId = 'louder' | 'sidechain' | 'swing' | 'reverb' | 'eq';
export const LEVELS = 5;

export interface Quiz {
  id: QuizId;
  title: string;
  /** What the quiz trains, shown before the first question. */
  blurb: string;
  /** What to listen for, shown with every question. */
  listenFor: string;
  /** The size of the change at each level (1-5), from obvious to subtle. */
  amounts: readonly number[];
  /** How to show an amount: "1.5 dB", "30%". */
  show: (amount: number) => string;
}

export const QUIZZES: Quiz[] = [
  {
    id: 'louder',
    title: 'Which is louder?',
    blurb: 'Hear small level changes. Mixing is mostly turning things up or down by a decibel or two, so this is the first skill to train.',
    listenFor: 'Switch back and forth and listen to the whole loop, not one sound. Louder often just sounds "better": that is why fair comparisons match levels.',
    amounts: [3, 2, 1.5, 1, 0.5],
    show: (a) => `${a} dB`,
  },
  {
    id: 'sidechain',
    title: 'Which one has sidechain?',
    blurb: 'Hear the bass and chords dip each time the kick hits: the "pumping" of dance music.',
    listenFor: 'Listen to the chords and bass right after each kick. With sidechain they duck and swell back, like breathing.',
    amounts: [0.85, 0.6, 0.45, 0.3, 0.2],
    show: (a) => `${Math.round(a * 100)}%`,
  },
  {
    id: 'swing',
    title: 'Which one swings?',
    blurb: 'Hear swing: every second 16th note played a little late, which turns a stiff groove into a bouncing one.',
    listenFor: 'Listen to the hats. Straight hats tick evenly; swung hats go long-short, long-short.',
    amounts: [0.45, 0.3, 0.2, 0.14, 0.08],
    show: (a) => `${Math.round(a * 100)}%`,
  },
  {
    id: 'reverb',
    title: 'Which one has more reverb?',
    blurb: 'Hear space: reverb puts sounds in a room. Too much washes a mix out, so learn to hear small amounts.',
    listenFor: 'Listen to the gaps after the claps and chords. Reverb fills them with a soft tail; dry sounds stop dead.',
    amounts: [0.7, 0.45, 0.3, 0.2, 0.12],
    show: (a) => `${Math.round(a * 100)}% send`,
  },
  {
    id: 'eq',
    title: 'Where is the EQ boost?',
    blurb: 'Hear frequencies. Knowing where mud, boxiness, bite and fizz live is how you know which EQ band to reach for.',
    listenFor: 'Flip between Flat and Boosted and ask what got louder: boom and warmth (low), a honky, boxy tone (low mids), bite and presence (high mids), or fizz and air (highs).',
    amounts: [9, 7, 5, 4, 3],
    show: (a) => `+${a} dB`,
  },
];

export const quizById = (id: QuizId) => QUIZZES.find((q) => q.id === id)!;

/** EQ answers: the bell's centre, and how the ear describes that range. */
export const EQ_CHOICES = [
  { freq: 200, label: '200 Hz · warmth, boom' },
  { freq: 500, label: '500 Hz · boxy, honky' },
  { freq: 1200, label: '1.2 kHz · nasal, telephone' },
  { freq: 3000, label: '3 kHz · bite, presence' },
  { freq: 6000, label: '6 kHz · fizz, air' },
] as const;

/** Easier EQ levels offer fewer, further-apart choices. */
export const eqChoicesAt = (level: number) => (level <= 2 ? [EQ_CHOICES[0], EQ_CHOICES[2], EQ_CHOICES[4]] : [...EQ_CHOICES]);

export interface Question {
  quiz: QuizId;
  level: number;
  amount: number;
  /** The two versions to render. For A/B quizzes one is changed; for EQ, [flat, boosted]. */
  versions: [Project, Project];
  /** Linear gains for the two versions before any level matching (only "louder" uses this). */
  gains: [number, number];
  /** Match the two versions' loudness, so the learner hears the effect, not the volume. */
  matchLevels: boolean;
  /** Button labels for the two versions. */
  labels: [string, string];
  /** Possible answers. */
  options: { id: string; label: string }[];
  answer: string;
  /** Said after answering, right or wrong. */
  explain: string;
}

const MUSIC_PARTS: MixPart[] = ['snare', 'clap', 'closedHat', 'openHat', 'keys', 'lead'];

const withMix = (p: Project, parts: readonly MixPart[], patch: Partial<ChannelMix>): Project => ({
  ...p,
  mix: { ...p.mix, ...Object.fromEntries(parts.map((id) => [id, { ...p.mix[id], ...patch }])) },
});

/**
 * The loop the quizzes play: the style's clean example, with sustained chords added if the style has
 * none (sidechain and reverb are hard to hear without them). Kept to the flat mix and default sounds.
 */
export function earLoop(styleId: string): Project {
  const p = builtInReference(styleId);
  if (p.notes.length) return p;
  const notes = [0, 5, 2, 6].flatMap((degree, bar) =>
    diatonicChord(p.key, degree, 4).pitches.map((pitch) => ({ step: bar * 16, pitch, length: 16, velocity: 0.7 })),
  );
  return { ...p, notes, harmonyBars: 4 };
}

/**
 * Swing only moves every second 16th note. Hats on 8ths alone don't change at all, so give the loop
 * soft 16th-note hats in between if it has none.
 */
export function withSixteenths(p: Project): Project {
  const odd = (row: number[]) => row.some((v, i) => i % 2 === 1 && v > 0);
  if (odd(p.pattern.closedHat) || odd(p.pattern.openHat)) return p;
  const closedHat = p.pattern.closedHat.map((v, i) => (i % 2 === 1 ? 0.45 : v));
  return { ...p, pattern: { ...p.pattern, closedHat }, mutes: { ...p.mutes, closedHat: false } };
}

/** Undo whatever the quiz changes, so a learner's own project starts from neutral for that quiz. */
export function neutral(quiz: QuizId, p: Project): Project {
  switch (quiz) {
    case 'sidechain':
      return withMix(p, MIX_PARTS, { duck: 0 });
    case 'swing':
      return withSixteenths({ ...p, swing: 0 });
    case 'reverb':
      return withMix(p, MIX_PARTS, { reverb: 0 });
    case 'eq':
      return withMix(p, MIX_PARTS, { eqMid: 0 });
    default:
      return p;
  }
}

/** The changed version. */
export function apply(quiz: QuizId, p: Project, amount: number, eqFreq = 1000): Project {
  switch (quiz) {
    case 'sidechain':
      return withMix(p, ['bass', 'keys', 'lead', 'openHat'], { duck: amount });
    case 'swing':
      return { ...p, swing: amount };
    case 'reverb':
      return withMix(p, MUSIC_PARTS, { reverb: amount });
    case 'eq':
      // The same bell on every channel is a bell on the whole mix.
      return withMix(p, MIX_PARTS, { eqMid: amount, eqMidFreq: eqFreq });
    default:
      return p;
  }
}

/** A random source: Math.random in the app, a seeded one in tests. */
export type Rng = () => number;

export function makeQuestion(quiz: QuizId, level: number, source: Project, rng: Rng = Math.random): Question {
  const q = quizById(quiz);
  const lv = Math.min(LEVELS, Math.max(1, Math.round(level)));
  const amount = q.amounts[lv - 1];
  const base = neutral(quiz, source);
  const changedIsB = rng() < 0.5;
  const ab = (changed: Project): [Project, Project] => (changedIsB ? [base, changed] : [changed, base]);
  const options = [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
  ];
  const answer = changedIsB ? 'B' : 'A';
  switch (quiz) {
    case 'louder': {
      const up = Math.pow(10, amount / 20);
      return {
        quiz, level: lv, amount, versions: [base, base], gains: changedIsB ? [1, up] : [up, 1], matchLevels: false,
        labels: ['A', 'B'], options, answer,
        explain: `${answer} was ${amount} dB louder. ${amount <= 1 ? 'About 1 dB is the smallest change most people can hear, so this was hard.' : 'Hold on to that feeling: it is the size of a typical fader move.'}`,
      };
    }
    case 'eq': {
      const choices = eqChoicesAt(lv);
      const pick = choices[Math.floor(rng() * choices.length)];
      return {
        quiz, level: lv, amount, versions: [base, apply('eq', base, amount, pick.freq)], gains: [1, 1], matchLevels: true,
        labels: ['Flat', 'Boosted'], options: choices.map((c) => ({ id: String(c.freq), label: c.label })), answer: String(pick.freq),
        explain: `The boost was +${amount} dB at ${pick.label}.`,
      };
    }
    default: {
      const explain = {
        sidechain: `${answer} had ${q.show(amount)} sidechain on the bass, chords and melody: they dipped on every kick.`,
        swing: `${answer} had ${q.show(amount)} swing: every second 16th note was late.`,
        reverb: `${answer} had a ${q.show(amount)} of reverb on the drums and music.`,
      }[quiz];
      return {
        quiz, level: lv, amount, versions: ab(apply(quiz, base, amount)), gains: [1, 1], matchLevels: true,
        labels: ['A', 'B'], options, answer, explain,
      };
    }
  }
}

/** Progress per quiz, and the daily practice streak. */
export interface EarStats {
  quizzes: Record<QuizId, { level: number; inARow: number; right: number; total: number }>;
  /** Days practised in a row, ending on `lastDay` (YYYY-MM-DD). */
  days: number;
  lastDay: string | null;
}

export const newStats = (): EarStats => ({
  quizzes: Object.fromEntries(QUIZZES.map((q) => [q.id, { level: 1, inARow: 0, right: 0, total: 0 }])) as EarStats['quizzes'],
  days: 0,
  lastDay: null,
});

/** Two right in a row moves up a level; a wrong answer moves down one. */
export const RIGHT_TO_LEVEL_UP = 2;

export const dayBefore = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

export function record(stats: EarStats, quiz: QuizId, correct: boolean, today: string): EarStats {
  const s = { ...stats.quizzes[quiz] };
  s.total++;
  if (correct) {
    s.right++;
    s.inARow++;
    if (s.inARow >= RIGHT_TO_LEVEL_UP && s.level < LEVELS) {
      s.level++;
      s.inARow = 0;
    }
  } else {
    s.inARow = 0;
    s.level = Math.max(1, s.level - 1);
  }
  const days = stats.lastDay === today ? stats.days : stats.lastDay === dayBefore(today) ? stats.days + 1 : 1;
  return { quizzes: { ...stats.quizzes, [quiz]: s }, days, lastDay: today };
}

/** Repair saved stats (missing quizzes, bad numbers). */
export function normalizeStats(raw: unknown): EarStats {
  const out = newStats();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<EarStats>;
  for (const q of QUIZZES) {
    const s = r.quizzes?.[q.id];
    if (!s) continue;
    const n = (v: unknown, lo: number, hi: number, d: number) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : d);
    out.quizzes[q.id] = { level: n(s.level, 1, LEVELS, 1), inARow: n(s.inARow, 0, 99, 0), right: n(s.right, 0, 1e6, 0), total: n(s.total, 0, 1e6, 0) };
  }
  out.days = typeof r.days === 'number' && r.days >= 0 ? Math.floor(r.days) : 0;
  out.lastDay = typeof r.lastDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.lastDay) ? r.lastDay : null;
  return out;
}
