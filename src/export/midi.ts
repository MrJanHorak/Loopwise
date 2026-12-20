import { DRUM_IDS, STEPS, type DrumVoice, type Project } from '../project/schema';
import { bassMidiAt, bassSteps, loopSteps } from '../engine/schedule';
import { getStyle } from '../styles';
import { camelot, shortKeyName, type MusicalKey } from '../music/keys';
import { sampleSteps } from '../project/sampler';

/**
 * Standard MIDI File (format 1) export: tempo/key track, drums on channel 10 (General MIDI
 * drum map, so any DAW drum kit plays the right sounds), bass, keys and lead on their own tracks.
 * This is how a learner takes a Loopwise idea into FL Studio, Ableton, Logic or Reaper.
 */

export const PPQ = 96; // ticks per quarter note
const TICKS_PER_STEP = PPQ / 4;

export const GM_DRUMS: Record<DrumVoice, number> = {
  kick: 36,
  snare: 38,
  clap: 39,
  closedHat: 42,
  openHat: 46,
};

interface MidiEvent {
  tick: number;
  /** Note-offs sort before note-ons at the same tick. */
  order: number;
  bytes: number[];
}

function vlq(n: number): number[] {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
}

function text(type: number, s: string): number[] {
  const b = Array.from(s, (c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : 63));
  return [0xff, type, ...vlq(b.length), ...b];
}

function trackChunk(name: string, events: MidiEvent[], endTick: number): number[] {
  const all = [{ tick: 0, order: -1, bytes: text(0x03, name) }, ...events].sort((a, b) => a.tick - b.tick || a.order - b.order);
  const body: number[] = [];
  let last = 0;
  for (const e of all) {
    body.push(...vlq(Math.max(0, e.tick - last)), ...e.bytes);
    last = Math.max(last, e.tick);
  }
  body.push(...vlq(Math.max(0, endTick - last)), 0xff, 0x2f, 0x00);
  return [0x4d, 0x54, 0x72, 0x6b, (body.length >>> 24) & 0xff, (body.length >>> 16) & 0xff, (body.length >>> 8) & 0xff, body.length & 0xff, ...body];
}

function note(events: MidiEvent[], channel: number, pitch: number, velocity: number, start: number, length: number) {
  const vel = Math.max(1, Math.min(127, Math.round(velocity * 127)));
  events.push({ tick: start, order: 1, bytes: [0x90 | channel, pitch, vel] });
  events.push({ tick: start + Math.max(1, length), order: 0, bytes: [0x80 | channel, pitch, 0] });
}

/** Key signature: number of sharps (+) or flats (-), as MIDI's key-signature event wants it. */
export function keySignature(key: MusicalKey): { sf: number; minor: boolean } {
  const SF = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5]; // major keys by tonic pitch class
  const majorTonic = key.mode === 'minor' ? (key.tonic + 3) % 12 : key.tonic;
  return { sf: SF[majorTonic], minor: key.mode === 'minor' };
}

/** The note that plays the first slice (C1); slice n plays this plus n. */
export const SAMPLE_BASE_NOTE = 36;

export function encodeMidi(p: Project, bars = 4): Uint8Array {
  const swingTicks = (step: number) => (step % 2 === 1 ? Math.round(p.swing * TICKS_PER_STEP) : 0);
  const endTick = bars * STEPS * TICKS_PER_STEP;
  const maxBass = getStyle(p.styleId).bassMaxSteps;

  const usPerQuarter = Math.round(60_000_000 / p.bpm);
  const ks = keySignature(p.key);
  const tempo: MidiEvent[] = [
    { tick: 0, order: 0, bytes: [0xff, 0x51, 0x03, (usPerQuarter >> 16) & 0xff, (usPerQuarter >> 8) & 0xff, usPerQuarter & 0xff] },
    { tick: 0, order: 0, bytes: [0xff, 0x58, 0x04, 4, 2, 24, 8] },
    { tick: 0, order: 0, bytes: [0xff, 0x59, 0x02, ks.sf & 0xff, ks.minor ? 1 : 0] },
    { tick: 0, order: 0, bytes: text(0x01, `${p.title} - ${p.bpm} BPM - ${shortKeyName(p.key)} (${camelot(p.key)}) - made with Loopwise`) },
  ];

  const drums: MidiEvent[] = [];
  const bass: MidiEvent[] = [];
  const keys: MidiEvent[] = [];
  const lead: MidiEvent[] = [];
  const sample: MidiEvent[] = [];
  const withSample = !!p.sampler.sampleId && !p.mutes.sample;
  for (let g = 0; g < bars * STEPS; g++) {
    const step = g % STEPS;
    const t = g * TICKS_PER_STEP + swingTicks(step);
    for (const id of DRUM_IDS) {
      const v = p.pattern[id][step];
      if (v > 0 && !p.mutes[id]) note(drums, 9, GM_DRUMS[id], v, t, TICKS_PER_STEP - 2);
    }
    const bv = p.pattern.bass[step];
    if (bv > 0 && !p.mutes.bass) note(bass, 0, bassMidiAt(p, g), bv, t, bassSteps(p.pattern.bass, step, maxBass) * TICKS_PER_STEP - 2);
    // Sample hits as slice triggers from C1 up, the layout DAW samplers use when they slice a sample to MIDI.
    const sv = p.pattern.sample[step];
    if (sv > 0 && withSample) {
      const slice = p.sampler.slices > 1 ? p.sampler.stepSlices[step] : 0;
      note(sample, 3, SAMPLE_BASE_NOTE + slice, sv, t, sampleSteps(p.pattern.sample, step) * TICKS_PER_STEP - 2);
    }
  }
  const ls = loopSteps(p);
  for (const [part, events, channel] of [
    ['keys', keys, 1],
    ['lead', lead, 2],
  ] as const) {
    if (p.mutes[part]) continue;
    for (let start = 0; start < bars * STEPS; start += ls) {
      for (const n of part === 'keys' ? p.notes : p.lead) {
        const g = start + n.step;
        if (g >= bars * STEPS) continue;
        const len = Math.min(n.length, bars * STEPS - g) * TICKS_PER_STEP - 1;
        note(events, channel, n.pitch, n.velocity, g * TICKS_PER_STEP + swingTicks(n.step % STEPS), len);
      }
    }
  }

  const tracks = withSample ? 6 : 5;
  const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, tracks, (PPQ >> 8) & 0xff, PPQ & 0xff];
  return Uint8Array.from([
    ...header,
    ...trackChunk('Tempo', tempo, endTick),
    ...trackChunk('Drums', drums, endTick),
    ...trackChunk('Bass', bass, endTick),
    ...trackChunk('Keys', keys, endTick),
    ...trackChunk('Lead', lead, endTick),
    ...(withSample ? trackChunk(`Sample: ${p.sampler.name}`.slice(0, 60), sample, endTick) : []),
  ]);
}

export function midiFileName(p: Project): string {
  const safe = (p.title.trim() || 'Loopwise').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return `${safe}_${p.bpm}bpm_${shortKeyName(p.key)}_${camelot(p.key)}.mid`;
}
