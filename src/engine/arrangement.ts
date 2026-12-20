import type { PartId } from '../project/schema';
import { barDuration } from './timing';

/** A section of a DJ-friendly arrangement built from the one-bar loop. */
export interface Section {
  name: string;
  bars: number;
  /** Tracks that play in this section; others are silent. */
  tracks: PartId[];
  /** Why the section exists, shown to learners. */
  purpose: string;
}

const DRUMS_ONLY: PartId[] = ['kick', 'closedHat', 'openHat'];
const FULL: PartId[] = ['kick', 'snare', 'clap', 'closedHat', 'openHat', 'bass', 'keys', 'lead'];

/**
 * The "DJ tool" template: every section is a multiple of 8 bars, and it starts and ends with
 * drums only, so a DJ can blend it in and out over another track without clashing basslines or keys.
 */
export const DJ_TOOL: Section[] = [
  { name: 'Intro', bars: 16, tracks: DRUMS_ONLY, purpose: 'Drums only, so the DJ can beatmatch and blend in over the last track.' },
  { name: 'Groove', bars: 16, tracks: ['kick', 'clap', 'snare', 'closedHat', 'openHat'], purpose: 'Adds the backbeat. Tells the crowd the new track has arrived.' },
  { name: 'Main', bars: 32, tracks: FULL, purpose: 'Everything in: bass, chords and the hook arrive. This is where the energy peaks.' },
  { name: 'Break', bars: 8, tracks: ['clap', 'closedHat', 'openHat', 'bass', 'keys'], purpose: 'Kick drops out for tension, chords carry the mood. The return of the kick feels huge.' },
  { name: 'Main 2', bars: 16, tracks: FULL, purpose: 'The payoff after the break: the hook comes back.' },
  { name: 'Outro', bars: 16, tracks: DRUMS_ONLY, purpose: 'Drums only again, so the DJ can mix the next track in cleanly.' },
];

export interface CuePoint {
  name: string;
  bar: number;
  seconds: number;
}

export function totalBars(sections: Section[]): number {
  return sections.reduce((n, s) => n + s.bars, 0);
}

/** A cue at the first beat of every section (what DJs set as memory cues). */
export function cuePoints(sections: Section[], bpm: number): CuePoint[] {
  const cues: CuePoint[] = [];
  let bar = 0;
  for (const s of sections) {
    cues.push({ name: s.name, bar, seconds: bar * barDuration(bpm) });
    bar += s.bars;
  }
  return cues;
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
