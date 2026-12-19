import { emptyPattern, patternFrom } from '../project/schema';
import type { StyleGuide } from './types';

export type { StyleGuide } from './types';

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

const comingSoon = (id: string, name: string, family: string, min: number, max: number, tagline: string): StyleGuide => ({
  id,
  name,
  family,
  available: false,
  tagline,
  tempo: { min, max, typical: Math.round((min + max) / 2) },
  swing: { min: 0, max: 0.3 },
  defaultKey: { tonic: 9, mode: 'minor' },
  recipe: [],
  example: emptyPattern(),
  listenFor: [],
});

export const STYLES: StyleGuide[] = [
  HOUSE,
  comingSoon('boombap', 'Boom bap', 'Hip-hop', 84, 96, 'Swung drums, a heavy snare on 2 and 4, chopped samples.'),
  comingSoon('trap', 'Trap', 'Hip-hop', 130, 150, 'Half-time snare, rolling hi-hats and long 808s.'),
  comingSoon('rnb', 'R&B', 'R&B', 60, 100, 'Laid-back groove, rich 7th and 9th chords.'),
  comingSoon('techno', 'Techno', 'Dance / EDM', 125, 140, 'Driving kick, hypnotic loops, slow changes.'),
  comingSoon('ukg', 'UK garage', 'Dance / EDM', 128, 136, 'Shuffled 2-step drums with skipping kicks.'),
  comingSoon('dnb', 'Drum & bass', 'Dance / EDM', 170, 176, 'Fast breakbeats over deep sub bass.'),
  comingSoon('afro', 'Afrobeats / Amapiano', 'Afro', 105, 115, 'Syncopated percussion and log-drum bass.'),
];

export function getStyle(id: string): StyleGuide {
  return STYLES.find((s) => s.id === id) ?? HOUSE;
}
