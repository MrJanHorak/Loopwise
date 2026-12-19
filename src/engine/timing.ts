import { STEPS, STEPS_PER_BEAT, BEATS_PER_BAR } from '../project/schema';

/** Pure timing maths, shared by live playback, offline export and tests. */

export function stepDuration(bpm: number): number {
  return 60 / bpm / STEPS_PER_BEAT;
}

export function barDuration(bpm: number): number {
  return (60 / bpm) * BEATS_PER_BAR;
}

/** Swing pushes every second 16th (the "e" and "a") late by a fraction of a 16th. */
export function swingOffset(step: number, bpm: number, swing: number): number {
  return step % 2 === 1 ? swing * stepDuration(bpm) : 0;
}

/** Bars of the pattern in a section. The pattern is 1 bar (16 steps) long. */
export function stepsInBars(bars: number): number {
  return bars * STEPS;
}
