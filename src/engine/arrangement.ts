import { PART_IDS, type PartId } from '../project/schema';
import { barDuration } from './timing';

/** A section of a DJ-friendly arrangement built from the loop. */
export interface Section {
  name: string;
  bars: number;
  /** Tracks that play in this section; others are silent. */
  tracks: PartId[];
  /** A build-up: adds a snare roll that speeds up and a rising noise sweep over the section. */
  build?: boolean;
  /** Why the section exists, shown to learners. Template sections have one; edited ones are described automatically. */
  purpose?: string;
}

const DRUMS_ONLY: PartId[] = ['kick', 'closedHat', 'openHat'];
// Spelled out rather than copied from PART_IDS: schema.ts imports this file, so PART_IDS isn't ready yet at load time.
const FULL: PartId[] = ['kick', 'snare', 'clap', 'closedHat', 'openHat', 'bass', 'keys', 'lead', 'sample'];
/**
 * Parts that carry pitch: two tracks with these playing at once can clash, so DJ intros and outros leave them out.
 * A sample counts: most are pitched, and a drum loop can go in a drums-only section by hand.
 */
export const MUSICAL_PARTS: PartId[] = ['bass', 'keys', 'lead', 'sample'];
export const SECTION_BAR_OPTIONS = [4, 8, 16, 32, 64] as const;
export const MAX_SECTIONS = 16;
export const MAX_BARS = 256;

/**
 * The "DJ tool" template: every section is a multiple of 8 bars, and it starts and ends with
 * drums only, so a DJ can blend it in and out over another track without clashing basslines or keys.
 */
export const DJ_TOOL: Section[] = [
  { name: 'Intro', bars: 16, tracks: DRUMS_ONLY, purpose: 'Drums only, so the DJ can beatmatch and blend in over the last track.' },
  { name: 'Groove', bars: 16, tracks: ['kick', 'clap', 'snare', 'closedHat', 'openHat'], purpose: 'Adds the backbeat. Tells the crowd the new track has arrived.' },
  { name: 'Main', bars: 32, tracks: FULL, purpose: 'Everything in: bass, chords and the hook arrive. This is where the energy peaks.' },
  { name: 'Break', bars: 8, tracks: ['clap', 'closedHat', 'openHat', 'bass', 'keys', 'sample'], purpose: 'Kick drops out for tension, chords carry the mood. The return of the kick feels huge.' },
  {
    name: 'Build',
    bars: 8,
    tracks: ['closedHat', 'openHat', 'keys', 'sample'],
    build: true,
    purpose: 'A snare roll that speeds up and a rising sweep: the crowd knows the drop is coming.',
  },
  { name: 'Main 2', bars: 16, tracks: FULL, purpose: 'The payoff after the build: kick, bass and hook all slam back in.' },
  { name: 'Outro', bars: 16, tracks: DRUMS_ONLY, purpose: 'Drums only again, so the DJ can mix the next track in cleanly.' },
];

export const cloneArrangement = (sections: Section[]): Section[] => sections.map((s) => ({ ...s, tracks: [...s.tracks] }));

export const isDrumsOnly = (s: Section) => !s.tracks.some((t) => MUSICAL_PARTS.includes(t));
export const hasKick = (s: Section) => s.tracks.includes('kick');
/** A section a build-up can land on: the kick plus something pitched. */
export const isDrop = (s: Section | undefined) => !!s && hasKick(s) && !isDrumsOnly(s);

/** What a section does, for sections the learner edited (template ones carry their own purpose). */
export function describeSection(s: Section): string {
  if (s.build) return 'Build-up: a snare roll speeds up and a sweep rises, so the crowd feels the drop coming.';
  if (s.tracks.length === 0) return 'Silence. Use it sparingly: a beat of nothing before a drop can hit hard, a whole section empties the floor.';
  if (!hasKick(s)) return 'No kick: the energy drops and tension builds. The kick coming back is the release.';
  if (isDrumsOnly(s)) return 'Drums only: nothing pitched, so a DJ can blend another track over it without clashing keys.';
  if (MUSICAL_PARTS.every((t) => s.tracks.includes(t))) return 'Everything in: the peak of the track.';
  return 'Part of the groove is playing. Adding or removing parts between sections is how a track tells a story.';
}

/** Colour family for the arrangement strip. */
export function sectionKind(s: Section): 'build' | 'break' | 'drums' | 'full' | 'groove' {
  if (s.build) return 'build';
  if (!hasKick(s)) return 'break';
  if (isDrumsOnly(s)) return 'drums';
  if (s.tracks.includes('bass') && (s.tracks.includes('keys') || s.tracks.includes('lead'))) return 'full';
  return 'groove';
}

/** Repair an arrangement loaded from storage. Anything unusable falls back to the DJ tool template. */
export function normalizeArrangement(raw: unknown): Section[] {
  if (!Array.isArray(raw)) return cloneArrangement(DJ_TOOL);
  const out: Section[] = [];
  for (const r of raw.slice(0, MAX_SECTIONS) as Partial<Section>[]) {
    if (!r || typeof r !== 'object') continue;
    const bars = Math.round(Number(r.bars));
    if (!Number.isFinite(bars) || bars < 1 || bars > 64) continue;
    const tracks = Array.isArray(r.tracks) ? PART_IDS.filter((id) => (r.tracks as string[]).includes(id)) : [];
    out.push({
      name: typeof r.name === 'string' && r.name.trim() ? r.name.slice(0, 24) : `Section ${out.length + 1}`,
      bars,
      tracks,
      ...(r.build ? { build: true } : {}),
      ...(typeof r.purpose === 'string' ? { purpose: r.purpose } : {}),
    });
  }
  return out.length ? out : cloneArrangement(DJ_TOOL);
}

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
