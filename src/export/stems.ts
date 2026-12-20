import { hitSteps, type PartId, type Project } from '../project/schema';
import type { Section } from '../engine/arrangement';
import { exportFileName } from './djExport';

/** The usual stem groups: kick and the rest of the drums apart, so DJs and producers can swap kicks. */
export interface StemGroup {
  id: string;
  label: string;
  parts: PartId[];
  /** The FX stem carries build-up rolls and risers instead of parts. */
  buildFx?: boolean;
}

export const STEM_GROUPS: StemGroup[] = [
  { id: 'Kick', label: 'Kick', parts: ['kick'] },
  { id: 'Drums', label: 'Drums (no kick)', parts: ['snare', 'clap', 'closedHat', 'openHat'] },
  { id: 'Bass', label: 'Bass', parts: ['bass'] },
  { id: 'Chords', label: 'Chords', parts: ['keys'] },
  { id: 'Melody', label: 'Melody', parts: ['lead'] },
  { id: 'Sample', label: 'Sample', parts: ['sample'] },
  { id: 'FX', label: 'FX (build-ups)', parts: [], buildFx: true },
];

const partSounds = (p: Project, id: PartId) =>
  !p.mutes[id] &&
  (id === 'keys' ? p.notes.length > 0 : id === 'lead' ? p.lead.length > 0 : hitSteps(p.pattern[id]).length > 0 && (id !== 'sample' || !!p.sampler.sampleId));

/** Stem groups that would not be silent for this project and these sections. */
export function stemsFor(p: Project, sections: Section[] | null): StemGroup[] {
  return STEM_GROUPS.filter((g) =>
    g.buildFx
      ? !!sections?.some((s) => s.build)
      : g.parts.some((id) => partSounds(p, id) && (!sections || sections.some((s) => s.tracks.includes(id)))),
  );
}

/**
 * Every stem gets the same fixed headroom instead of being normalized on its own: they keep their
 * balance and still add up to the mix, and a part with its fader pushed up can't clip its WAV.
 */
export const STEM_GAIN_DB = -6;

export const stemFileName = (p: Project, kind: 'djTool' | 'loop', group: StemGroup) =>
  exportFileName(p, kind).replace(/\.wav$/, `_Stem-${group.id}.wav`);

export const stemsZipName = (p: Project, kind: 'djTool' | 'loop') => exportFileName(p, kind).replace(/\.wav$/, '_Stems.zip');
