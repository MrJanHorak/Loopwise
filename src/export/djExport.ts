import { camelot, shortKeyName } from '../music/keys';
import type { Project } from '../project/schema';
import { getStyle } from '../styles';
import { cuePoints, formatTime, type Section } from '../engine/arrangement';
import { buildId3 } from './id3';
import { encodeWav, type PcmSource } from './wav';
import { integratedLoudness } from '../coach/loudness';
import { masterAudio, truePeakNormalize } from './master';

export type ExportKind = 'djTool' | 'loop';

/** e.g. "My_Groove_124bpm_Am_8A_DJ-Tool.wav": BPM and key in the name help when browsing crates. */
export function exportFileName(p: Project, kind: ExportKind): string {
  const safe = (p.title.trim() || 'Loopwise').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const suffix = kind === 'djTool' ? 'DJ-Tool' : 'Loop';
  return `${safe}_${p.bpm}bpm_${shortKeyName(p.key)}_${camelot(p.key)}_${suffix}.wav`;
}

/** The comment DJs see in their library: Camelot key plus where each section starts. */
export function djComment(p: Project, sections: Section[] = p.arrangement): string {
  const cues = cuePoints(sections, p.bpm)
    .map((c) => `${c.name} ${formatTime(c.seconds)} (bar ${c.bar + 1})`)
    .join(' | ');
  return `${camelot(p.key)} - ${cues}`;
}

/** True-peak level exports never exceed, in dBTP. Leaves headroom for the DJ mixer and MP3 conversion. */
export const EXPORT_PEAK_DB = -1;

/** Rendered audio after the final stage: mastered to the project's target, or just normalized to the peak ceiling. */
export interface FinishedAudio {
  pcm: PcmSource;
  lufs: number;
  maxReductionDb: number;
  truePeakDb: number;
  mastered: boolean;
  /** False when mastering stopped short of its target to avoid crushing the drums. */
  targetReached: boolean;
}

export function finishAudio(buffer: PcmSource, p: Project): FinishedAudio {
  if (p.masterTarget === null) {
    const n = truePeakNormalize(buffer, EXPORT_PEAK_DB);
    return { pcm: n.pcm, lufs: integratedLoudness(n.pcm), maxReductionDb: 0, truePeakDb: n.truePeakDb, mastered: false, targetReached: true };
  }
  return { ...masterAudio(buffer, { targetLufs: p.masterTarget, ceilingDb: EXPORT_PEAK_DB }), mastered: true };
}

export function encodeExport(audio: FinishedAudio, p: Project, kind: ExportKind): Uint8Array {
  const style = getStyle(p.styleId);
  const comment = kind === 'djTool' ? djComment(p) : `${camelot(p.key)} - seamless ${p.bpm} BPM loop`;
  return encodeWav(audio.pcm, {
    bitDepth: 24,
    info: { INAM: p.title, IART: p.artist, IGNR: style.name, ICMT: comment, ISFT: 'Loopwise' },
    id3: buildId3({
      title: p.title,
      artist: p.artist,
      genre: style.name,
      bpm: p.bpm,
      key: shortKeyName(p.key),
      comment,
    }),
  });
}

