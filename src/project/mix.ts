/** Mixer settings for one part. Kept free of audio code so the project schema can use it. */
export interface ChannelMix {
  /** Fader in dB: 0 is the part's built-in level. */
  level: number;
  /** -1 (left) to 1 (right). */
  pan: number;
  /** High-pass (low cut) frequency in Hz, 0 for off. */
  lowCut: number;
  /** Reverb send, 0 to 1. */
  reverb: number;
  /** Sidechain: how far the part dips each time the kick hits, 0 to 1. */
  duck: number;
  /** EQ low shelf at EQ_LOW_HZ, dB. */
  eqLow: number;
  /** EQ bell at eqMidFreq, dB. */
  eqMid: number;
  /** Centre of the EQ bell, Hz. */
  eqMidFreq: number;
  /** EQ high shelf at EQ_HIGH_HZ, dB. */
  eqHigh: number;
}

/** Same ids as PartId in schema.ts (repeated here so this file has no imports). */
export const MIX_PARTS = ['kick', 'snare', 'clap', 'closedHat', 'openHat', 'bass', 'keys', 'lead', 'sample'] as const;
export type MixPart = (typeof MIX_PARTS)[number];
export type Mix = Record<MixPart, ChannelMix>;

export const LEVEL_RANGE = { min: -24, max: 6 } as const;
export const LOW_CUT_OPTIONS = [0, 40, 80, 120, 200, 400] as const;

/** EQ: more room to cut than to boost, because cutting what is in the way usually sounds better. */
export const EQ_RANGE = { min: -12, max: 6 } as const;
export const EQ_LOW_HZ = 120;
export const EQ_HIGH_HZ = 6000;
export const EQ_MID_RANGE = { min: 150, max: 6000 } as const;
/** Width of the bell: about an octave and a half, broad enough to sound musical. */
export const EQ_MID_Q = 1;

export const flatChannel = (): ChannelMix => ({ level: 0, pan: 0, lowCut: 0, reverb: 0, duck: 0, eqLow: 0, eqMid: 0, eqMidFreq: 1000, eqHigh: 0 });

export const isFlatEq = (c: ChannelMix) => c.eqLow === 0 && c.eqMid === 0 && c.eqHigh === 0;

/** A flat mix: every part as the instruments make it, so projects sound the same as before the mixer existed. */
export function flatMix(): Mix {
  const m = {} as Mix;
  for (const id of MIX_PARTS) m[id] = flatChannel();
  return m;
}

/** True until the learner changes anything in the mixer. */
export function isFlatMix(m: Mix): boolean {
  return MIX_PARTS.every((id) => {
    const c = m[id];
    return c.level === 0 && c.pan === 0 && c.lowCut === 0 && c.reverb === 0 && c.duck === 0 && isFlatEq(c);
  });
}

const clamp = (v: unknown, lo: number, hi: number, dflt: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

export function normalizeMix(raw: unknown): Mix {
  const m = flatMix();
  if (!raw || typeof raw !== 'object') return m;
  for (const id of MIX_PARTS) {
    const c = (raw as Record<string, Partial<ChannelMix> | undefined>)[id];
    if (!c || typeof c !== 'object') continue;
    m[id] = {
      level: clamp(c.level, LEVEL_RANGE.min, LEVEL_RANGE.max, 0),
      pan: clamp(c.pan, -1, 1, 0),
      lowCut: clamp(c.lowCut, 0, 1000, 0),
      reverb: clamp(c.reverb, 0, 1, 0),
      // The kick is the sidechain trigger, so it never ducks itself.
      duck: id === 'kick' ? 0 : clamp(c.duck, 0, 1, 0),
      eqLow: clamp(c.eqLow, EQ_RANGE.min, EQ_RANGE.max, 0),
      eqMid: clamp(c.eqMid, EQ_RANGE.min, EQ_RANGE.max, 0),
      eqMidFreq: clamp(c.eqMidFreq, EQ_MID_RANGE.min, EQ_MID_RANGE.max, 1000),
      eqHigh: clamp(c.eqHigh, EQ_RANGE.min, EQ_RANGE.max, 0),
    };
  }
  return m;
}
