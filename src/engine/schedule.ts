import { DRUM_IDS, STEPS, type PartId, type Project } from '../project/schema';
import { midiNote, midiToFrequency, type MusicalKey } from '../music/keys';
import { lowestSoundingPitch } from '../music/chords';
import { triggerBass, triggerDrum, triggerKeys, triggerLead } from './voices';
import { stepDuration, swingOffset } from './timing';
import { getStyle } from '../styles';
import { Mixer } from './mixer';
import { scheduleSampleStep } from './samples';

/** The bass plays a pitch class in the octave that lands between ~41 and ~82 Hz (MIDI 29-40). */
export function bassMidiForPc(pitchClass: number): number {
  const m = midiNote(pitchClass, 1);
  return midiToFrequency(m) < 41 ? m + 12 : m;
}

export function bassFrequencyForPc(pitchClass: number): number {
  return midiToFrequency(bassMidiForPc(pitchClass));
}

/** The key's root note, used when there are no chords. */
export function bassFrequency(key: MusicalKey): number {
  return bassFrequencyForPc(key.tonic);
}

/** Steps in one pass of the chord loop. */
export function loopSteps(project: Project): number {
  return project.harmonyBars * STEPS;
}

/**
 * The bass follows the chords: it plays the lowest note of whatever chord is sounding,
 * or the key's root when there are no chords (or the keys are muted).
 */
export function bassMidiAt(project: Project, globalStep: number): number {
  if (!project.mutes.keys && project.notes.length) {
    const low = lowestSoundingPitch(project.notes, globalStep % loopSteps(project));
    if (low !== null) return bassMidiForPc(low % 12);
  }
  return bassMidiForPc(project.key.tonic);
}

export function bassFrequencyAt(project: Project, globalStep: number): number {
  return midiToFrequency(bassMidiAt(project, globalStep));
}

/** How long a bass note lasts: until the next bass hit, at most `maxSteps` steps, minus a tiny gap. */
export function bassLength(row: number[], step: number, bpm: number, maxSteps = 2): number {
  return bassSteps(row, step, maxSteps) * stepDuration(bpm) * 0.92;
}

/** Bass note length in steps: until the next bass hit, at most `maxSteps`. */
export function bassSteps(row: number[], step: number, maxSteps = 2): number {
  let n = 1;
  while (n < maxSteps && row[(step + n) % row.length] === 0) n++;
  return n;
}

/**
 * Schedule one 16th-note step at `time`. `globalStep` counts from the start of the song, so the
 * one-bar drum pattern and the longer chord loop each wrap at their own length. Used by both the
 * live player and the offline renderer, so what you hear is exactly what you export.
 */
export function scheduleStep(
  ctx: BaseAudioContext,
  mixer: Mixer,
  project: Project,
  globalStep: number,
  time: number,
  allowed?: ReadonlySet<PartId>,
  /** Render only these parts (a stem). Everything else still drives the sidechain, so stems add up to the mix. */
  solo?: ReadonlySet<PartId>,
) {
  const step = globalStep % STEPS;
  const t = time + swingOffset(step, project.bpm, project.swing);
  const plays = (id: PartId) => !project.mutes[id] && (!allowed || allowed.has(id));
  const on = (id: PartId) => plays(id) && (!solo || solo.has(id));
  for (const id of DRUM_IDS) {
    const v = project.pattern[id][step];
    if (v > 0 && on(id)) triggerDrum(ctx, mixer.input(id), id, t, v, project.sound);
    // Sidechain: everything set to duck dips on the kick and swells back over about half a beat.
    if (v > 0 && id === 'kick' && plays('kick')) mixer.duckAt(t, stepDuration(project.bpm) * 2.2);
  }
  const bv = project.pattern.bass[step];
  if (bv > 0 && on('bass')) {
    const len = bassLength(project.pattern.bass, step, project.bpm, getStyle(project.styleId).bassMaxSteps);
    triggerBass(ctx, mixer.input('bass'), t, bv, bassFrequencyAt(project, globalStep), len, project.sound);
  }
  if (on('sample')) scheduleSampleStep(ctx, mixer.input('sample'), project, step, t);
  const ls = globalStep % loopSteps(project);
  const sd = stepDuration(project.bpm);
  if (on('keys')) {
    for (const n of project.notes) {
      if (n.step === ls) triggerKeys(ctx, mixer.input('keys'), t, midiToFrequency(n.pitch), n.velocity, n.length * sd * 0.98, project.sound);
    }
  }
  if (on('lead')) {
    for (const n of project.lead) {
      if (n.step === ls) triggerLead(ctx, mixer.input('lead'), t, midiToFrequency(n.pitch), n.velocity, n.length * sd * 0.9, project.sound);
    }
  }
}

/** Master chain plus the mixer in front of it. */
export function createMixer(ctx: BaseAudioContext, project: Project, compress = true): Mixer {
  return new Mixer(ctx, createMaster(ctx, compress).input, project.mix);
}

/** Gain into the master bus. */
export const MASTER_GAIN = 0.55;

/**
 * Master chain: gain staging into a gentle compressor so hits never clip the output.
 * Stems skip the compressor: it reacts to everything at once, so compressed stems would not add up to the mix.
 */
export function createMaster(ctx: BaseAudioContext, compress = true): { input: GainNode; output: AudioNode } {
  const input = ctx.createGain();
  input.gain.value = MASTER_GAIN;
  if (!compress) {
    input.connect(ctx.destination);
    return { input, output: input };
  }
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
