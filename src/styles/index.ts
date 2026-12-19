import { emptyPattern, patternFrom, type Note } from '../project/schema';
import { diatonicChord, type ChordSize } from '../music/chords';
import type { MusicalKey } from '../music/keys';
import type { StyleGuide } from './types';

export type { StyleGuide } from './types';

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

const comingSoon = (id: string, name: string, family: string, min: number, max: number, tagline: string): StyleGuide => ({
  id,
  name,
  family,
  available: false,
  tagline,
  tempo: { min, max, typical: Math.round((min + max) / 2) },
  swing: { min: 0, max: 0.3 },
  defaultKey: { tonic: 9, mode: 'minor' },
  kickBass: 'separate',
  bassMaxSteps: 2,
  recipe: [],
  example: emptyPattern(),
  listenFor: [],
});

export const STYLES: StyleGuide[] = [
  HOUSE,
  BOOM_BAP,
  TRAP,
  RNB,
  comingSoon('techno', 'Techno', 'Dance / EDM', 125, 140, 'Driving kick, hypnotic loops, slow changes.'),
  comingSoon('ukg', 'UK garage', 'Dance / EDM', 128, 136, 'Shuffled 2-step drums with skipping kicks.'),
  comingSoon('dnb', 'Drum & bass', 'Dance / EDM', 170, 176, 'Fast breakbeats over deep sub bass.'),
  comingSoon('afro', 'Afrobeats / Amapiano', 'Afro', 105, 115, 'Syncopated percussion and log-drum bass.'),
];

export function getStyle(id: string): StyleGuide {
  return STYLES.find((s) => s.id === id) ?? HOUSE;
}
