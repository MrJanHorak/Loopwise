import type { MusicalKey } from '../music/keys';
import type { Note, Pattern } from '../project/schema';

/** A genre "recipe card": what defines the style, and the targets the coach checks against. */
export interface StyleGuide {
  id: string;
  name: string;
  family: string;
  available: boolean;
  tagline: string;
  tempo: { min: number; max: number; typical: number };
  swing: { min: number; max: number };
  defaultKey: MusicalKey;
  /** Steps (0-15) where the kick is expected, if the style has a fixed kick pattern. */
  kickSteps?: number[];
  /** Steps where the snare or clap backbeat belongs. */
  backbeatSteps?: number[];
  /** Where hats usually sit. */
  hatSteps?: number[];
  /** Where the bass usually sits. */
  bassSteps?: number[];
  /**
   * 'separate': kick and bass take turns (house, techno), so clashes are flagged.
   * 'layer': the bass or 808 is meant to hit with the kick (trap, boom bap).
   */
  kickBass: 'separate' | 'layer';
  /** Longest a bass note may ring, in 16th steps (house: short plucks, trap: long 808s). */
  bassMaxSteps: number;
  /** The recipe, in plain language: each item is "what" plus "why". */
  recipe: { label: string; what: string; why: string }[];
  /** Classic example loop to load and study. */
  example: Pattern;
  /** Example chords for the 4-bar harmony loop (built from the style's default key). */
  exampleNotes?: () => Note[];
  /** What the coach expects from the chords. */
  harmony?: {
    /** The style is built on chords: warn when there are none. */
    wantsChords: boolean;
    /** Extended chords (7ths, 9ths) are the sound of the style. */
    extended: boolean;
    /** A progression to try, as Roman numerals. */
    progression: string;
  };
  /** Free listening homework. */
  listenFor: string[];
}
