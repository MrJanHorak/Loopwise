import { DRUM_IDS, type Project, type TrackId } from '../project/schema';
import { midiNote, midiToFrequency, type MusicalKey } from '../music/keys';
import { triggerBass, triggerDrum } from './voices';
import { stepDuration, swingOffset } from './timing';
import { getStyle } from '../styles';

/** The bass plays the key's root note, in the octave that lands between ~41 and ~82 Hz. */
export function bassFrequency(key: MusicalKey): number {
  let f = midiToFrequency(midiNote(key.tonic, 1));
  if (f < 41) f *= 2;
  return f;
}

/** How long a bass note lasts: until the next bass hit, at most `maxSteps` steps, minus a tiny gap. */
export function bassLength(row: number[], step: number, bpm: number, maxSteps = 2): number {
  let n = 1;
  while (n < maxSteps && row[(step + n) % row.length] === 0) n++;
  return n * stepDuration(bpm) * 0.92;
}

/**
 * Schedule one 16th-note step of the pattern at `time`. Used by both the live player
 * and the offline renderer, so what you hear is exactly what you export.
 */
export function scheduleStep(
  ctx: BaseAudioContext,
  out: AudioNode,
  project: Project,
  step: number,
  time: number,
  allowed?: ReadonlySet<TrackId>,
) {
  const t = time + swingOffset(step, project.bpm, project.swing);
  const on = (id: TrackId) => !project.mutes[id] && (!allowed || allowed.has(id));
  for (const id of DRUM_IDS) {
    const v = project.pattern[id][step];
    if (v > 0 && on(id)) triggerDrum(ctx, out, id, t, v);
  }
  const bv = project.pattern.bass[step];
  if (bv > 0 && on('bass')) {
    triggerBass(ctx, out, t, bv, bassFrequency(project.key), bassLength(project.pattern.bass, step, project.bpm, getStyle(project.styleId).bassMaxSteps));
  }
}

/** Master chain: gain staging into a gentle compressor so hits never clip the output. */
export function createMaster(ctx: BaseAudioContext): { input: GainNode; output: AudioNode } {
  const input = ctx.createGain();
  input.gain.value = 0.55;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 6;
  comp.ratio.value = 4;
  comp.attack.value = 0.003;
  comp.release.value = 0.15;
  input.connect(comp);
  comp.connect(ctx.destination);
  return { input, output: comp };
}
