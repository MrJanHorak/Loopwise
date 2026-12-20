import type { Project } from '../project/schema';
import { newProject } from '../project/schema';
import { getStyle } from '../styles';
import type { Section } from './arrangement';
import { renderArrangement } from './render';
import { finishAudio } from '../export/djExport';
import { measureMix } from '../coach/spectrum';
import type { FinishReport } from '../coach/finish';
import type { PcmSource } from '../export/wav';

/** 8 bars of the busiest non-build section: what a DJ hears at the drop, and enough for a stable loudness reading. */
export function loudestSection(arr: Section[]): Section {
  const pick = [...arr].filter((s) => !s.build).sort((a, b) => b.tracks.length - a.tracks.length)[0] ?? arr[0];
  return { ...pick, bars: 8, build: false };
}

/** Let the page repaint between the heavy steps. */
const breathe = () => new Promise((r) => setTimeout(r, 0));

async function measureBuffer(buffer: PcmSource, p: Project) {
  const audio = finishAudio(buffer, p);
  await breathe();
  const m = measureMix(audio.pcm);
  const report: FinishReport = { ...m, maxReductionDb: audio.maxReductionDb, masterTarget: p.masterTarget, targetReached: audio.targetReached };
  return { report, audio: audio.pcm };
}

/** Render the drop as it would be exported (mastered) and measure it. */
export async function measureProject(p: Project): Promise<{ report: FinishReport; audio: PcmSource }> {
  const buffer = await renderArrangement(p, [loudestSection(p.arrangement)]);
  await breathe();
  return measureBuffer(buffer, p);
}

/**
 * The built-in reference, mastered as a careful engineer would: the loudest common target that needs
 * no more than 6 dB of limiting, so learners compare against something punchy, not squashed.
 */
export async function measureReference(styleId: string): Promise<{ report: FinishReport; audio: PcmSource }> {
  const p = builtInReference(styleId);
  const buffer = await renderArrangement(p, [loudestSection(p.arrangement)]);
  let last: { report: FinishReport; audio: PcmSource } | null = null;
  for (const target of [-9, -10, -11, -12, -13, -14]) {
    await breathe();
    last = await measureBuffer(buffer, { ...p, masterTarget: target });
    if (last.report.targetReached && last.report.maxReductionDb <= 6) break;
  }
  return last!;
}

/** A clean, finished take on the current style's example: a built-in reference for learners without one. */
export function builtInReference(styleId: string): Project {
  const style = getStyle(styleId);
  return newProject({
    title: `${style.name} reference`,
    styleId: style.id,
    bpm: style.tempo.typical,
    key: style.defaultKey,
    pattern: structuredClone(style.example),
    notes: style.exampleNotes ? style.exampleNotes() : [],
  });
}
