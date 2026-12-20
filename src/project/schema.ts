import type { MusicalKey } from '../music/keys';
import type { Note } from '../music/chords';
import { flatMix, normalizeMix, type Mix } from './mix';
import { cloneSound, normalizeSound, type Sound } from './sound';
import { cloneArrangement, DJ_TOOL, normalizeArrangement, type Section } from '../engine/arrangement';
import { defaultSampler, normalizeSampler, type Sampler } from './sampler';

export type { Note } from '../music/chords';

/** A versioned, plain-JSON project document. Bump `version` and add a migration when the shape changes. */

export const STEPS = 16;
export const STEPS_PER_BEAT = 4;
export const BEATS_PER_BAR = 4;

export type DrumVoice = 'kick' | 'snare' | 'clap' | 'closedHat' | 'openHat';
export type TrackId = DrumVoice | 'bass' | 'sample';
/** Everything that can be muted or switched on per arrangement section: step tracks plus the piano-roll keys. */
export type PartId = TrackId | 'keys' | 'lead';
export const PART_IDS: PartId[] = ['kick', 'snare', 'clap', 'closedHat', 'openHat', 'bass', 'keys', 'lead', 'sample'];
/** Display names, the same everywhere a part is named (mixer, arrangement). */
export const PART_LABELS: Record<PartId, string> = {
  kick: 'Kick',
  clap: 'Clap',
  snare: 'Snare',
  closedHat: 'Closed hat',
  openHat: 'Open hat',
  bass: 'Bass',
  keys: 'Chords',
  lead: 'Melody',
  sample: 'Sample',
};
/** The two piano-roll parts: chords (keys) and melody (lead). */
export type NotePart = 'keys' | 'lead';

/** How many bars the chord (keys) loop can be. Drums always loop every bar. */
export const HARMONY_BAR_OPTIONS = [1, 2, 4] as const;

export const TRACKS: { id: TrackId; label: string; kind: 'drum' | 'bass' | 'sample' }[] = [
  { id: 'kick', label: 'Kick', kind: 'drum' },
  { id: 'clap', label: 'Clap', kind: 'drum' },
  { id: 'snare', label: 'Snare', kind: 'drum' },
  { id: 'closedHat', label: 'Closed hat', kind: 'drum' },
  { id: 'openHat', label: 'Open hat', kind: 'drum' },
  { id: 'bass', label: 'Sub bass', kind: 'bass' },
  { id: 'sample', label: 'Sample', kind: 'sample' },
];

export const TRACK_IDS: TrackId[] = TRACKS.map((t) => t.id);
export const DRUM_IDS: DrumVoice[] = ['kick', 'snare', 'clap', 'closedHat', 'openHat'];

/** One row per track, one velocity (0 = off, up to 1) per 16th-note step. */
export type Pattern = Record<TrackId, number[]>;

export interface Project {
  version: 2;
  title: string;
  artist: string;
  styleId: string;
  bpm: number;
  /** 0-0.5: how far every second 16th is pushed late, as a fraction of a 16th. */
  swing: number;
  key: MusicalKey;
  pattern: Pattern;
  /** Piano-roll notes (keys / chords), looping every `harmonyBars` bars. */
  notes: Note[];
  /** Piano-roll melody notes (the lead / hook), on the same loop as the chords. */
  lead: Note[];
  harmonyBars: number;
  mutes: Record<PartId, boolean>;
  /** Loudness the mastering limiter aims for on export (LUFS), or null for no limiter. */
  masterTarget: number | null;
  /** Sections of the exported DJ tool, in order. */
  arrangement: Section[];
  /** Mixer settings per part. */
  mix: Mix;
  /** Sound design: the knobs of each instrument. */
  sound: Sound;
  /** The sampler behind the Sample row. */
  sampler: Sampler;
}

export const VELOCITY_LEVELS = [1, 0.7, 0.45] as const;

export function emptyPattern(): Pattern {
  const p = {} as Pattern;
  for (const id of TRACK_IDS) p[id] = new Array(STEPS).fill(0);
  return p;
}

export function noMutes(): Record<PartId, boolean> {
  const m = {} as Record<PartId, boolean>;
  for (const id of PART_IDS) m[id] = false;
  return m;
}

export function newProject(partial: Partial<Project> = {}): Project {
  return {
    version: 2,
    title: 'Untitled groove',
    artist: 'Loopwise producer',
    styleId: 'house',
    bpm: 124,
    swing: 0,
    key: { tonic: 9, mode: 'minor' },
    pattern: emptyPattern(),
    notes: [],
    lead: [],
    harmonyBars: 4,
    mutes: noMutes(),
    masterTarget: -11,
    arrangement: cloneArrangement(DJ_TOOL),
    mix: flatMix(),
    sound: cloneSound(),
    sampler: defaultSampler(),
    ...partial,
  };
}

/** Build a pattern from step lists, e.g. { kick: [0, 4, 8, 12] }. Steps are 0-based. */
export function patternFrom(hits: Partial<Record<TrackId, number[] | Record<number, number>>>): Pattern {
  const p = emptyPattern();
  for (const id of TRACK_IDS) {
    const h = hits[id];
    if (!h) continue;
    if (Array.isArray(h)) for (const s of h) p[id][s] = 1;
    else for (const [s, v] of Object.entries(h)) p[id][Number(s)] = v;
  }
  return p;
}

export function hitSteps(row: number[]): number[] {
  const out: number[] = [];
  row.forEach((v, i) => {
    if (v > 0) out.push(i);
  });
  return out;
}

/** Repair anything loaded from storage so old or partial data can't crash the app. */
export function normalizeProject(raw: unknown): Project {
  const base = newProject();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Project>;
  const pattern = emptyPattern();
  for (const id of TRACK_IDS) {
    const row = r.pattern?.[id];
    if (Array.isArray(row)) {
      for (let i = 0; i < STEPS; i++) {
        const v = Number(row[i]);
        pattern[id][i] = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
      }
    }
  }
  const mutes = noMutes();
  for (const id of PART_IDS) mutes[id] = Boolean((r.mutes as Record<string, unknown> | undefined)?.[id]);
  // Version 1 projects had no notes; anything malformed is dropped.
  const harmonyBars = HARMONY_BAR_OPTIONS.includes(Number(r.harmonyBars) as 1) ? Number(r.harmonyBars) : base.harmonyBars;
  const loopSteps = harmonyBars * STEPS;
  const cleanNotes = (raw: unknown): Note[] =>
    Array.isArray(raw)
      ? (raw as Partial<Note>[])
          .filter((n) => n && [n.step, n.pitch, n.length, n.velocity].every((x) => Number.isFinite(Number(x))))
          .map((n) => ({
            step: Math.round(Number(n.step)),
            pitch: Math.round(Number(n.pitch)),
            length: Math.max(1, Math.round(Number(n.length))),
            velocity: Math.min(1, Math.max(0.05, Number(n.velocity))),
          }))
          .filter((n) => n.step >= 0 && n.step < loopSteps && n.pitch >= 24 && n.pitch <= 96)
      : [];
  // Fields added after version 1 (notes, lead) default to empty.
  const notes = cleanNotes(r.notes);
  const lead = cleanNotes(r.lead);
  // Projects saved before the sampler: let the Sample row play wherever the chords do, as a new project's sections would.
  const arrangement = normalizeArrangement(r.arrangement);
  if (r.sampler === undefined) for (const s of arrangement) if (s.tracks.includes('keys') && !s.tracks.includes('sample')) s.tracks.push('sample');
  return {
    ...base,
    title: typeof r.title === 'string' ? r.title : base.title,
    artist: typeof r.artist === 'string' ? r.artist : base.artist,
    styleId: typeof r.styleId === 'string' ? r.styleId : base.styleId,
    bpm: clampBpm(Number(r.bpm) || base.bpm),
    swing: Math.min(0.5, Math.max(0, Number(r.swing) || 0)),
    key:
      r.key && typeof r.key.tonic === 'number' && (r.key.mode === 'major' || r.key.mode === 'minor')
        ? { tonic: ((r.key.tonic % 12) + 12) % 12, mode: r.key.mode }
        : base.key,
    pattern,
    notes,
    lead,
    harmonyBars,
    mutes,
    masterTarget:
      r.masterTarget === null ? null : Number.isFinite(Number(r.masterTarget)) && r.masterTarget !== undefined ? Math.min(-6, Math.max(-20, Number(r.masterTarget))) : base.masterTarget,
    arrangement,
    mix: normalizeMix(r.mix),
    sound: normalizeSound(r.sound),
    sampler: normalizeSampler(r.sampler),
  };
}

export function clampBpm(bpm: number): number {
  return Math.min(200, Math.max(60, Math.round(bpm)));
}
