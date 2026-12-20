import { patternFrom, type Note } from '../project/schema';
import { diatonicChord, type ChordSize } from '../music/chords';
import type { MusicalKey } from '../music/keys';
import type { StyleGuide } from './types';
import { PRESETS, type Instrument, type Sound } from '../project/sound';

export type { Signature, StyleGuide } from './types';

/** Chords on scale degrees, one per `stepsEach` steps, for example progressions. */
function progression(key: MusicalKey, degrees: number[], size: ChordSize, stepsEach = 16, length = stepsEach): Note[] {
  return degrees.flatMap((d, i) =>
    diatonicChord(key, d, size).pitches.map((pitch) => ({ step: i * stepsEach, pitch, length, velocity: 0.8 })),
  );
}

export const HOUSE: StyleGuide = {
  id: 'house',
  name: 'House',
  family: 'Dance / EDM',
  available: true,
  tagline: 'Four-on-the-floor kick, off-beat hats and a bass that dodges the kick.',
  tempo: { min: 118, max: 128, typical: 124 },
  swing: { min: 0, max: 0.2 },
  defaultKey: { tonic: 9, mode: 'minor' },
  kickSteps: [0, 4, 8, 12],
  backbeatSteps: [4, 12],
  hatSteps: [2, 6, 10, 14],
  bassSteps: [2, 6, 10, 14],
  kickBass: 'separate',
  bassMaxSteps: 2,
  harmony: { wantsChords: false, extended: true, progression: 'i – VI – VII – i as short 1/8 stabs, or one 7th chord held for 4 bars' },
  recipe: [
    {
      label: 'Tempo',
      what: '118–128 BPM, most often 122–126.',
      why: 'Fast enough to dance to, slow enough to groove. Staying in the range means DJs can mix your track with other house records without big tempo changes.',
    },
    {
      label: 'Kick',
      what: 'One kick on every beat: steps 1, 5, 9 and 13. This is "four-on-the-floor".',
      why: 'A steady kick is what DJs beatmatch to and what dancers step to. It is the engine of the track.',
    },
    {
      label: 'Clap / snare',
      what: 'On beats 2 and 4: steps 5 and 13, layered with the kick.',
      why: 'The backbeat gives the groove a "1-2, 1-2" feel and something to clap along to.',
    },
    {
      label: 'Hats',
      what: 'Open or closed hats on the off-beats: steps 3, 7, 11 and 15.',
      why: 'The "tss" between kicks creates the classic "oonts-tss" bounce and pushes the groove forward.',
    },
    {
      label: 'Bass',
      what: 'Short bass notes on the off-beats, between the kicks.',
      why: 'Kick and bass both live in the low end. If they hit together they blur into mud. Taking turns keeps both punchy.',
    },
    {
      label: 'Arrangement',
      what: 'Sections in multiples of 8 bars, with drum-only intro and outro of 16–32 bars.',
      why: 'DJs count in phrases of 8, 16 and 32 bars. Clean phrases and drums-only ends make your track easy to mix.',
    },
  ],
  example: patternFrom({
    kick: [0, 4, 8, 12],
    clap: [4, 12],
    closedHat: { 0: 0.45, 2: 1, 4: 0.45, 6: 1, 8: 0.45, 10: 1, 12: 0.45, 14: 1 },
    openHat: [],
    bass: { 2: 1, 3: 0.7, 6: 1, 10: 1, 11: 0.7, 14: 1 },
  }),
  listenFor: [
    'Count the kicks: one per beat, never stopping in the main sections.',
    'Listen for the hat between each kick: "boom-tss-boom-tss".',
    'Notice how long the intro is before the bassline appears. That space is for the DJ.',
  ],
};

export const BOOM_BAP: StyleGuide = {
  id: 'boombap',
  name: 'Boom bap',
  family: 'Hip-hop',
  available: true,
  tagline: 'Swung, head-nodding drums: a hard snare on 2 and 4 and a kick that dances around it.',
  tempo: { min: 84, max: 96, typical: 90 },
  swing: { min: 0.1, max: 0.4 },
  defaultKey: { tonic: 2, mode: 'minor' },
  backbeatSteps: [4, 12],
  hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  kickBass: 'layer',
  bassMaxSteps: 4,
  harmony: { wantsChords: false, extended: true, progression: 'i – iv with 7ths, like a dusty jazz sample' },
  recipe: [
    {
      label: 'Tempo',
      what: '84–96 BPM, often around 90.',
      why: 'Slow enough for a head nod and for rappers to fit lots of words in. DJs often mix boom bap with other hip-hop in this range.',
    },
    {
      label: 'Snare',
      what: 'A big snare on beats 2 and 4: steps 5 and 13.',
      why: 'The "bap" in boom bap. It is the loudest, most reliable thing in the beat, so the head nod lands on it.',
    },
    {
      label: 'Kick',
      what: 'On beat 1, then off the grid: try steps 1, 8 and 11 instead of every beat.',
      why: 'A kick that skips around the snare is what makes hip-hop bounce instead of march. Leaving gaps also leaves room for the vocal.',
    },
    {
      label: 'Hats and swing',
      what: '8th-note hats (every other step) with swing between 10% and 40%.',
      why: 'Swing delays every second 16th, the "lazy" feel of classic drum machines like the MPC. Straight hats sound stiff in this style.',
    },
    {
      label: 'Ghost notes',
      what: 'A quiet extra snare just before or after the main ones, e.g. step 16 at low volume.',
      why: 'Drummers play soft "ghost" notes between the main hits. They add movement you feel more than hear.',
    },
    {
      label: 'Bass',
      what: 'Bass notes that follow the kick.',
      why: 'In hip-hop the bass usually locks to the kick so they hit as one big low note. Taking turns is a house habit, not a rule here.',
    },
  ],
  example: patternFrom({
    kick: { 0: 1, 7: 0.7, 10: 1 },
    snare: { 4: 1, 12: 1, 15: 0.45 },
    closedHat: { 0: 1, 2: 0.6, 4: 1, 6: 0.6, 8: 1, 10: 0.6, 12: 1, 14: 0.6 },
    bass: { 0: 1, 10: 1 },
  }),
  listenFor: [
    'Nod your head: it should land on the snare every time.',
    'Listen for the hats "limping" slightly. That is swing.',
    'Count how few kicks there are. The space is deliberate.',
  ],
};

export const TRAP: StyleGuide = {
  id: 'trap',
  name: 'Trap',
  family: 'Hip-hop',
  available: true,
  tagline: 'Half-time clap on beat 3, busy hi-hats and long 808 bass notes that hit with the kick.',
  tempo: { min: 130, max: 150, typical: 140 },
  swing: { min: 0, max: 0.15 },
  defaultKey: { tonic: 4, mode: 'minor' },
  backbeatSteps: [8],
  kickBass: 'layer',
  bassMaxSteps: 8,
  harmony: { wantsChords: false, extended: false, progression: 'a dark two-chord loop: i – VI' },
  recipe: [
    {
      label: 'Tempo and half-time',
      what: '130–150 BPM, but the clap lands only once per bar, on beat 3 (step 9).',
      why: 'This is "half-time": the tempo is fast, but the backbeat feels like 65–75 BPM. Hats move at the fast tempo, so the beat feels slow and urgent at once.',
    },
    {
      label: 'Clap / snare',
      what: 'One clap or snare on step 9 of each bar.',
      why: 'A single, big backbeat leaves loads of room for the 808 and the vocal.',
    },
    {
      label: 'Hi-hats',
      what: 'Hats on most or all 16th steps, at mixed volumes.',
      why: 'Busy hats give trap its energy. Varying their volume stops them sounding like a machine gun. (Hat rolls arrive with finer steps later.)',
    },
    {
      label: 'Kick and 808',
      what: 'A kick on step 1 and a few syncopated kicks, with the 808 bass on the same steps.',
      why: 'In trap the 808 is the kick\'s long, pitched tail. They hit together on purpose, and the 808 rings until the next note.',
    },
    {
      label: 'Key',
      what: 'The 808 plays the root note of your key. Pick a key so it sits around 40–60 Hz.',
      why: 'The 808 is a melody instrument too. A clashing 808 key is the most common trap mistake.',
    },
  ],
  example: patternFrom({
    kick: { 0: 1, 10: 0.9, 11: 0.8 },
    clap: [8],
    closedHat: { 0: 1, 1: 0.45, 2: 0.7, 3: 0.45, 4: 1, 5: 0.45, 6: 0.7, 7: 0.45, 8: 1, 9: 0.45, 10: 0.7, 11: 0.45, 12: 1, 13: 0.45, 14: 0.7, 15: 1 },
    bass: { 0: 1, 10: 1 },
  }),
  listenFor: [
    'Clap along: you should clap only once per bar, on the 3.',
    'Notice how long the 808 rings after each kick.',
    'Listen for which hats are loud and which are soft.',
  ],
};

export const RNB: StyleGuide = {
  id: 'rnb',
  name: 'R&B',
  family: 'R&B',
  available: true,
  tagline: 'A laid-back, swung groove with soft drums that leave room for the voice and the chords.',
  tempo: { min: 64, max: 100, typical: 90 },
  swing: { min: 0.05, max: 0.35 },
  defaultKey: { tonic: 5, mode: 'minor' },
  backbeatSteps: [4, 12],
  kickBass: 'layer',
  bassMaxSteps: 6,
  harmony: { wantsChords: true, extended: true, progression: 'i – VI – III – VII with 7ths (in F minor: Fm7 – Dbmaj7 – Abmaj7 – Eb7)' },
  recipe: [
    {
      label: 'Tempo',
      what: '64–100 BPM. Club-friendly R&B usually sits at 88–100.',
      why: 'R&B is about feel and vocals. A relaxed tempo gives the singer room to stretch notes.',
    },
    {
      label: 'Backbeat',
      what: 'A soft snare or clap on beats 2 and 4 (steps 5 and 13).',
      why: 'The backbeat is there but polite. It supports the vocal instead of fighting it.',
    },
    {
      label: 'Kick',
      what: 'Beat 1 plus a pickup, e.g. steps 1, 4 and 11.',
      why: 'A kick just before a beat ("pickup") creates a smooth, rolling feel.',
    },
    {
      label: 'Hats and swing',
      what: 'Quiet 8th-note hats with some swing.',
      why: 'Swing and soft hats give that relaxed, behind-the-beat pocket.',
    },
    {
      label: 'Harmony',
      what: 'Rich chords: 7ths and 9ths, about one chord per bar. Try i – VI – III – VII.',
      why: 'R&B lives in its chords. Extended chords sound warm and emotional, and the bass following each chord root makes the whole loop move.',
    },
  ],
  example: patternFrom({
    kick: { 0: 1, 3: 0.6, 10: 0.9 },
    clap: { 4: 0.8, 12: 0.8 },
    closedHat: { 0: 0.6, 2: 0.45, 4: 0.6, 6: 0.45, 8: 0.6, 10: 0.45, 12: 0.6 },
    openHat: { 14: 0.45 },
    bass: { 0: 1, 3: 0.7, 10: 1 },
  }),
  exampleNotes: () => progression({ tonic: 5, mode: 'minor' }, [0, 5, 2, 6], 4),
  listenFor: [
    'Listen for how quiet the drums are next to the vocal.',
    'Hear the kick just before beat 2? That is a pickup.',
    'Notice the chords: they hold most of the emotion.',
  ],
};

/** Chord stabs: short chords at the given offsets inside each bar, one degree per bar. */
function stabs(key: MusicalKey, degrees: number[], size: ChordSize, offsets: number[], length: number): Note[] {
  return degrees.flatMap((d, bar) =>
    offsets.flatMap((o) => diatonicChord(key, d, size).pitches.map((pitch) => ({ step: bar * 16 + o, pitch, length, velocity: 0.75 }))),
  );
}

const PRESET = <I extends Instrument>(inst: I, name: string) => PRESETS[inst].find((p) => p.name === name)!.values as Partial<Sound[I]>;
const hits = (row: number[]) => row.flatMap((v, i) => (v > 0 ? [i] : []));

export const TECHNO: StyleGuide = {
  id: 'techno',
  name: 'Techno',
  family: 'Dance / EDM',
  available: true,
  tagline: 'A relentless kick, a rolling bassline and hypnotic loops that change slowly.',
  tempo: { min: 125, max: 140, typical: 130 },
  swing: { min: 0, max: 0.1 },
  defaultKey: { tonic: 7, mode: 'minor' },
  kickSteps: [0, 4, 8, 12],
  hatSteps: [2, 6, 10, 14],
  bassSteps: [2, 3, 6, 7, 10, 11, 14, 15],
  kickBass: 'separate',
  bassMaxSteps: 1,
  maxHits: { bass: 12 },
  airAllowance: 4,
  harmony: { wantsChords: false, extended: false, staticOk: true, progression: 'one minor chord or stab, repeated, with the filter moving slowly' },
  recipe: [
    {
      label: 'Tempo',
      what: '125–140 BPM. Most club techno sits at 128–135.',
      why: 'Slightly faster than house, so it feels driving rather than bouncy. DJs play long, blended mixes, so staying in range matters.',
    },
    {
      label: 'Kick',
      what: 'Four-on-the-floor: steps 1, 5, 9 and 13, punchy and short.',
      why: 'Techno is built around the kick. It is usually the loudest thing in the track and never stops in the main sections.',
    },
    {
      label: 'Rolling bass',
      what: 'Two short bass notes after each kick: on the off-beat and the 16th after it (steps 3, 4, 7, 8, 11, 12, 15, 16).',
      why: 'The bass fills the gaps the kick leaves, so the low end keeps moving: the "rolling" techno drive. Starting on the off-beat leaves the kick a moment to itself, so the two never blur.',
    },
    {
      label: 'Hats',
      what: 'An open hat on every off-beat (steps 3, 7, 11, 15) and quiet closed hats on the 16ths around it.',
      why: 'The off-beat open hat is the "tss" that pushes against the kick. The 16ths add a hypnotic shimmer.',
    },
    {
      label: 'Harmony',
      what: 'Often one chord or stab for the whole track. Change the sound (filter, length) instead of the notes.',
      why: 'Techno hypnotises through repetition. Slow changes in sound keep it alive without breaking the trance.',
    },
    {
      label: 'Arrangement',
      what: 'Long 16- and 32-bar phrases, drums-only for 32 bars at each end.',
      why: 'Techno DJs blend for minutes at a time. Long, simple ends give them room to layer your track with the next one.',
    },
  ],
  example: patternFrom({
    kick: [0, 4, 8, 12],
    clap: { 4: 0.8, 12: 0.8 },
    closedHat: { 0: 0.35, 1: 0.2, 3: 0.3, 4: 0.35, 5: 0.2, 7: 0.3, 8: 0.35, 9: 0.2, 11: 0.3, 12: 0.35, 13: 0.2, 15: 0.3 },
    openHat: { 2: 0.6, 6: 0.55, 10: 0.6, 14: 0.55 },
    bass: { 2: 1, 3: 0.75, 6: 1, 7: 0.75, 10: 1, 11: 0.75, 14: 1, 15: 0.75 },
  }),
  exampleNotes: () => stabs({ tonic: 7, mode: 'minor' }, [0, 0, 0, 0], 3, [2, 10], 2),
  exampleSound: { kick: PRESET('kick', 'Punchy techno') },
  signatures: [
    {
      id: 'offbeatHat',
      severity: 1,
      track: 'openHat',
      broken: (p) => {
        const missing = [2, 6, 10, 14].filter((x) => p.openHat[x] === 0 && p.closedHat[x] === 0);
        return missing.length >= 2 ? missing : null;
      },
      title: 'Put a hat on every off-beat',
      why: 'The off-beat hat between each kick is the push-and-pull that makes techno drive. Without it the kick just marches.',
      fix: 'Add open hats on steps 3, 7, 11 and 15.',
    },
  ],
  listenFor: [
    'Notice how little changes over 32 bars, and how the small changes feel huge.',
    'Listen under the kick: the bass never stops moving.',
    'Hear the open hat between every kick? That is the drive.',
  ],
};

export const UK_GARAGE: StyleGuide = {
  id: 'ukg',
  name: 'UK garage',
  family: 'Dance / EDM',
  available: true,
  tagline: 'Shuffled "2-step" drums: a kick that skips beats 2 and 4, a swung groove and soulful chord stabs.',
  tempo: { min: 128, max: 136, typical: 132 },
  swing: { min: 0.2, max: 0.5 },
  defaultKey: { tonic: 0, mode: 'minor' },
  backbeatSteps: [4, 12],
  kickBass: 'separate',
  bassMaxSteps: 3,
  harmony: { wantsChords: true, extended: true, progression: 'i7 – iv7 as short organ or piano stabs, off the beat' },
  recipe: [
    {
      label: 'Tempo',
      what: '128–136 BPM, usually around 130–134.',
      why: 'Faster than house, but the skipping kick makes it feel lighter and bouncier rather than harder.',
    },
    {
      label: '2-step kick',
      what: 'A kick on step 1 and step 11, and none on beats 2 and 4.',
      why: 'Skipping the kick on 2 and 4 is the "2-step". It leaves the snare alone on the backbeat and gives garage its stop-start bounce. Four kicks instead is "4x4" or speed garage, a different groove.',
    },
    {
      label: 'Snare / clap',
      what: 'On beats 2 and 4: steps 5 and 13.',
      why: 'With no kick under it, the backbeat snare stands out and carries the groove.',
    },
    {
      label: 'Swing',
      what: 'Heavy swing: 20–50%. The hats should shuffle.',
      why: 'Garage grew out of shuffled US garage and R&B. The swing is the style: straight garage hats sound like house.',
    },
    {
      label: 'Bass',
      what: 'Syncopated bass notes between the kicks, e.g. steps 3, 8 and 14.',
      why: 'The bass dances around the kick instead of following it, adding to the bounce.',
    },
    {
      label: 'Chords',
      what: 'Short 7th chord stabs on off-beats, not long pads.',
      why: 'Stabs leave gaps for the vocal and the swing. Their 7ths come from the soul and R&B garage samples.',
    },
  ],
  example: patternFrom({
    kick: { 0: 1, 10: 0.9 },
    clap: { 4: 1, 12: 1 },
    closedHat: { 0: 0.5, 2: 0.9, 4: 0.5, 6: 0.9, 8: 0.5, 9: 0.35, 10: 0.9, 12: 0.5, 14: 0.9 },
    openHat: { 15: 0.6 },
    bass: { 2: 1, 7: 0.8, 13: 1 },
  }),
  exampleNotes: () => stabs({ tonic: 0, mode: 'minor' }, [0, 3, 0, 4], 4, [3, 11], 2),
  signatures: [
    {
      id: 'twoStep',
      severity: 1,
      track: 'kick',
      broken: (p) => (p.kick[4] > 0 && p.kick[12] > 0 ? [4, 12] : null),
      title: 'Try a 2-step kick',
      why: 'Kicks on every beat make this "4x4" garage. Classic UK garage skips the kick on beats 2 and 4, which is what gives it its skippy, stop-start feel.',
      fix: 'Remove the kicks on steps 5 and 13, and try one on step 11.',
    },
  ],
  listenFor: [
    'Count the kicks: there are only two per bar, and neither is on 2 or 4.',
    'Listen to the hats "shuffle": every second one is late.',
    'Hear how short the chords are. The gaps are part of the groove.',
  ],
};

export const DNB: StyleGuide = {
  id: 'dnb',
  name: 'Drum & bass',
  family: 'Dance / EDM',
  available: true,
  tagline: 'Fast breakbeats at around 174 BPM over a deep, slow-moving sub bass.',
  tempo: { min: 170, max: 176, typical: 174 },
  swing: { min: 0, max: 0.1 },
  defaultKey: { tonic: 9, mode: 'minor' },
  backbeatSteps: [4, 12],
  kickBass: 'layer',
  bassMaxSteps: 8,
  airAllowance: 8,
  harmony: { wantsChords: false, extended: true, progression: 'i9 – VI9 pads, one chord per bar (liquid style), or no chords at all' },
  recipe: [
    {
      label: 'Tempo',
      what: '170–176 BPM, almost always 172–174.',
      why: 'Twice as fast as hip-hop. The drums race while the bass and pads move at half the speed, so it feels fast and relaxed at once.',
    },
    {
      label: 'Two-step break',
      what: 'Kick on step 1 and step 11, snare on steps 5 and 13.',
      why: 'This is the basic DnB beat. Kick and snare take turns: the kick never lands on the snare, so each hit punches through at high speed.',
    },
    {
      label: 'Hats',
      what: '8th-note hats (every other step) at mixed volumes, plus ghost snares.',
      why: 'At 174 BPM, 8ths already feel busy. Ghost notes give the break the rolling feel of a sampled drummer.',
    },
    {
      label: 'Sub bass',
      what: 'Long, deep notes with the kick, ringing up to half a bar.',
      why: 'The sub moves at half the drum speed. It locks to the kick and fills the low end that the busy drums leave empty.',
    },
    {
      label: 'Arrangement',
      what: 'A 32-bar intro and outro, a drop at bar 33, phrases in 16s and 32s.',
      why: 'At this speed 8 bars pass in 11 seconds. DnB DJs mix fast and often drop on bar 33, so they need long, clean intros.',
    },
  ],
  example: patternFrom({
    kick: { 0: 1, 10: 1 },
    snare: { 4: 1, 7: 0.35, 12: 1, 15: 0.4 },
    closedHat: { 0: 0.5, 2: 0.3, 4: 0.45, 6: 0.3, 8: 0.5, 10: 0.3, 12: 0.45, 14: 0.35 },
    bass: { 0: 1, 10: 1 },
  }),
  exampleNotes: () => progression({ tonic: 9, mode: 'minor' }, [0, 5, 0, 5], 4),
  signatures: [
    {
      id: 'kickOnSnare',
      severity: 1,
      track: 'kick',
      broken: (p) => {
        const both = [4, 12].filter((x) => p.kick[x] > 0 && p.snare[x] + p.clap[x] > 0);
        return both.length ? both : null;
      },
      title: 'Kick and snare hit together',
      why: 'In drum & bass the kick and snare take turns. A kick under the snare blurs the break, and at 174 BPM the groove loses its snap.',
      fix: 'Move that kick off the snare, for example to step 11.',
    },
  ],
  listenFor: [
    'Tap the snare: it lands on 2 and 4, while the hats race twice as fast.',
    'Listen for the sub: it barely moves compared with the drums.',
    'Notice how long the intro is. At 174 BPM, 32 bars go by quickly.',
  ],
};

export const AMAPIANO: StyleGuide = {
  id: 'amapiano',
  name: 'Amapiano',
  family: 'Afro',
  available: true,
  tagline: 'Laid-back grooves from South Africa: shakers, jazzy chords and a syncopated "log drum" bass.',
  tempo: { min: 108, max: 118, typical: 113 },
  swing: { min: 0.05, max: 0.25 },
  defaultKey: { tonic: 5, mode: 'minor' },
  backbeatSteps: [4, 12],
  kickBass: 'layer',
  bassMaxSteps: 2,
  harmony: { wantsChords: true, extended: true, progression: 'i7 – iv9 – VI7 – v7, long and soft like a jazz pianist' },
  recipe: [
    {
      label: 'Tempo',
      what: '108–118 BPM, usually 110–115.',
      why: 'Slower than house, which gives the groove space to breathe and the dancers time to move.',
    },
    {
      label: 'Log drum',
      what: 'The bass is a short, pitched, percussive "log drum" that plays syncopated rhythms, off the beat.',
      why: 'The log drum is the sound of amapiano. It is both bassline and percussion, so its rhythm matters as much as its notes. Pick the Log drum bass preset in Sound design.',
    },
    {
      label: 'Shakers',
      what: 'Soft 16th-note shakers (use the closed hat) with an accent pattern, plus light swing.',
      why: 'Constant shakers glue the sparse drums together and give the groove its relaxed lilt.',
    },
    {
      label: 'Kick and clap',
      what: 'A soft kick on beats 1 and 3 and a clap or rim on 2 and 4.',
      why: 'The drums stay gentle so the log drum and chords can lead.',
    },
    {
      label: 'Chords',
      what: 'Long, jazzy 7th and 9th chords, one per bar.',
      why: 'Amapiano grew out of deep house and jazz. Rich, slow chords give it warmth under the busy percussion.',
    },
  ],
  example: patternFrom({
    kick: { 0: 0.9, 8: 0.85 },
    clap: { 4: 0.7, 12: 0.7 },
    closedHat: { 0: 0.5, 1: 0.3, 2: 0.7, 3: 0.3, 4: 0.5, 5: 0.3, 6: 0.7, 7: 0.35, 8: 0.5, 9: 0.3, 10: 0.7, 11: 0.3, 12: 0.5, 13: 0.3, 14: 0.7, 15: 0.4 },
    bass: { 2: 1, 5: 0.8, 7: 0.9, 11: 1, 14: 0.8 },
  }),
  exampleNotes: () => progression({ tonic: 5, mode: 'minor' }, [0, 3, 5, 4], 4),
  exampleSound: { bass: PRESET('bass', 'Log drum') },
  signatures: [
    {
      id: 'logDrumOnBeat',
      severity: 1,
      track: 'bass',
      broken: (p) => {
        const notes = hits(p.bass);
        return notes.length >= 2 && notes.every((x) => x % 4 === 0) ? notes : null;
      },
      title: 'Syncopate the log drum',
      why: 'Every bass note lands on a beat. In amapiano the log drum plays off the beat: it bounces against the kick and acts as percussion as well as bass.',
      fix: 'Move some bass notes between the beats, for example to steps 3, 6, 8 and 12.',
    },
  ],
  listenFor: [
    'Find the log drum: a short, woody, pitched bass sound that bounces off the beat.',
    'Listen for the shakers underneath everything.',
    'Notice how soft the kick is compared with house.',
  ],
};

export const AFROBEATS: StyleGuide = {
  id: 'afrobeats',
  name: 'Afrobeats',
  family: 'Afro',
  available: true,
  tagline: 'West African pop grooves: a bouncing 3-3-2 rhythm, rolling shakers, a melodic bass and bright, happy chords.',
  tempo: { min: 95, max: 115, typical: 104 },
  swing: { min: 0.1, max: 0.3 },
  defaultKey: { tonic: 7, mode: 'major' },
  kickBass: 'layer',
  bassMaxSteps: 4,
  // Shakers run all the way through, so the top end sits a little higher than in house.
  airAllowance: 3,
  harmony: { wantsChords: true, extended: false, progression: 'I – V – vi – IV, played as short, guitar-like plucks off the beat' },
  recipe: [
    {
      label: 'Tempo',
      what: '95–115 BPM. Most Afrobeats sits around 100–108.',
      why: 'Slower than house and laid back. The groove comes from where the hits land, not from speed, so there is room for the percussion to bounce.',
    },
    {
      label: 'The 3-3-2',
      what: 'Count 16ths in groups of 3, 3 and 2: hits on steps 1, 4 and 7, then a rest. A quiet rim or snare plays it, and the bass often follows it.',
      why: 'This rhythm, the "tresillo", runs under most Afro and Latin music. It pulls against the straight beat, which is what makes the groove bounce instead of march.',
    },
    {
      label: 'Kick',
      what: 'Not four-on-the-floor: a kick on 1, one on 9, and a pickup just before it on step 8.',
      why: 'The kick leaves gaps for the percussion and the bass. The pickup on step 8 gives the second half of the bar its push.',
    },
    {
      label: 'Shakers and claps',
      what: 'A 16th-note shaker with loud off-beats, and claps on beats 2 and 4 (steps 5 and 13).',
      why: 'The shaker is the motor; the claps give dancers something to move on. Mixed shaker volumes make it sound hand-played.',
    },
    {
      label: 'Swing',
      what: '10–30%.',
      why: 'Afrobeats is never fully straight. A little swing makes the shakers and rims feel human and relaxed.',
    },
    {
      label: 'Harmony',
      what: 'Simple, bright major chords (I – V – vi – IV), played as short plucks between the beats, like a highlife guitar.',
      why: 'Afrobeats grew out of highlife and Afro-pop: happy, singable chords that leave space for the vocal hook.',
    },
  ],
  example: patternFrom({
    kick: { 0: 1, 7: 0.7, 8: 0.9 },
    snare: { 3: 0.45, 6: 0.45, 10: 0.45 },
    clap: { 4: 0.8, 12: 0.8 },
    closedHat: { 0: 0.3, 1: 0.2, 2: 0.6, 3: 0.2, 4: 0.3, 5: 0.2, 6: 0.6, 7: 0.2, 8: 0.3, 9: 0.2, 10: 0.6, 11: 0.2, 12: 0.3, 13: 0.2, 14: 0.6 },
    openHat: { 15: 0.4 },
    bass: { 0: 1, 3: 0.8, 6: 0.9, 10: 0.8 },
  }),
  exampleNotes: () => stabs({ tonic: 7, mode: 'major' }, [0, 4, 5, 3], 3, [2, 6, 10, 14], 2),
  exampleSound: { snare: PRESET('snare', 'Tight trap') },
  signatures: [
    {
      id: 'tresillo',
      severity: 1,
      track: 'snare',
      broken: (p) => {
        // The 3-3-2 "tresillo" (steps 1, 4, 7: gaps of 3, 3 and 2) can live on any part: rim, bass or kick.
        const on = (x: number) => p.snare[x] + p.bass[x] + p.kick[x] > 0;
        return [3, 6].some(on) ? null : [3, 6, 10];
      },
      title: 'Add the 3-3-2 bounce',
      why: 'Afrobeats bounces on the 3-3-2 "tresillo": hits on steps 1, 4 and 7. Without anything on steps 4 or 7, the groove sits straight on the beat and loses its lilt.',
      fix: 'Put quiet snares (rims) on steps 4, 7 and 11, or move some bass notes there.',
    },
  ],
  listenFor: [
    'Count along "1-2-3, 1-2-3, 1-2": the rim and bass hit on the ones.',
    'Notice the kick is not on every beat. Where does it leave room?',
    'Listen to how short and bright the chords are, like a guitar.',
  ],
};

export const STYLES: StyleGuide[] = [
  HOUSE,
  BOOM_BAP,
  TRAP,
  RNB,
  TECHNO,
  UK_GARAGE,
  DNB,
  AMAPIANO,
  AFROBEATS,
];

export function getStyle(id: string): StyleGuide {
  return STYLES.find((s) => s.id === id) ?? HOUSE;
}
