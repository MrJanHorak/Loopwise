/**
 * Sound design settings: the knobs of each synthesized instrument. The defaults are exactly the
 * values the instruments had before they were editable, so untouched projects sound the same.
 * No audio code here, so the project schema can use it.
 */

export type BassWave = 'sine' | 'triangle' | 'sawtooth' | 'square';
export type LeadWave = 'sawtooth' | 'square' | 'triangle';

export interface Sound {
  kick: { punch: number; tune: number; decay: number; click: number };
  snare: { tone: number; snap: number; decay: number };
  hats: { closedDecay: number; openDecay: number; brightness: number };
  bass: { wave: BassWave; harmonics: number; cutoff: number };
  keys: { brightness: number; release: number };
  lead: { wave: LeadWave; attack: number; decay: number; brightness: number; release: number };
}
export type Instrument = keyof Sound;

export const DEFAULT_SOUND: Sound = {
  kick: { punch: 160, tune: 48, decay: 0.42, click: 0.25 },
  snare: { tone: 220, snap: 0.75, decay: 0.18 },
  hats: { closedDecay: 0.045, openDecay: 0.38, brightness: 8000 },
  bass: { wave: 'sine', harmonics: 0.18, cutoff: 400 },
  keys: { brightness: 1, release: 0.25 },
  lead: { wave: 'sawtooth', attack: 0.004, decay: 0.25, brightness: 5000, release: 0.12 },
};

export interface Knob {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: 'Hz' | 's' | '%' | 'x';
  /** What the knob does to the sound, shown as a tooltip and in the panel. */
  help: string;
}

/** Every numeric knob per instrument, with its range. Drives the UI and the repair of saved data. */
export const KNOBS: Record<Instrument, Knob[]> = {
  kick: [
    { key: 'punch', label: 'Punch', min: 80, max: 320, step: 5, unit: 'Hz', help: 'Where the pitch starts. Higher = a harder, clickier hit as it drops.' },
    { key: 'tune', label: 'Tune', min: 35, max: 70, step: 1, unit: 'Hz', help: 'The pitch the kick settles on. Tune it to your key so it sits with the bass.' },
    { key: 'decay', label: 'Decay', min: 0.1, max: 1.2, step: 0.01, unit: 's', help: 'How long the boom rings. Long kicks sound big but crowd the bass.' },
    { key: 'click', label: 'Click', min: 0, max: 1, step: 0.05, unit: '%', help: 'A tiny noise burst at the start, so the kick cuts through on small speakers.' },
  ],
  snare: [
    { key: 'tone', label: 'Tone', min: 140, max: 360, step: 5, unit: 'Hz', help: 'Pitch of the drum body. Low = fat, high = tight and poppy.' },
    { key: 'snap', label: 'Snap', min: 0, max: 1.2, step: 0.05, unit: 'x', help: 'Level of the noise "rattle" against the body.' },
    { key: 'decay', label: 'Decay', min: 0.05, max: 0.45, step: 0.01, unit: 's', help: 'How long the rattle rings.' },
  ],
  hats: [
    { key: 'closedDecay', label: 'Closed decay', min: 0.015, max: 0.15, step: 0.005, unit: 's', help: 'Short = tight ticks, longer = loose and washy.' },
    { key: 'openDecay', label: 'Open decay', min: 0.12, max: 0.9, step: 0.01, unit: 's', help: 'How long the open hat rings before it closes.' },
    { key: 'brightness', label: 'Brightness', min: 4000, max: 12000, step: 100, unit: 'Hz', help: 'The lowest frequency the hats keep. Higher = thinner and sharper.' },
  ],
  bass: [
    { key: 'harmonics', label: 'Harmonics', min: 0, max: 0.6, step: 0.02, unit: '%', help: 'An octave-up layer that makes the bass audible on phones and laptops.' },
    { key: 'cutoff', label: 'Cutoff', min: 100, max: 3000, step: 10, unit: 'Hz', help: 'Low-pass filter. Open it up for growl, close it for a pure sub.' },
  ],
  keys: [
    { key: 'brightness', label: 'Brightness', min: 0.3, max: 2, step: 0.05, unit: 'x', help: 'How open the filter is when a chord starts. Darker chords sit behind a vocal.' },
    { key: 'release', label: 'Release', min: 0.05, max: 1.2, step: 0.01, unit: 's', help: 'How long chords ring after they end. Longer = smoother, shorter = choppy stabs.' },
  ],
  lead: [
    { key: 'attack', label: 'Attack', min: 0.002, max: 0.3, step: 0.002, unit: 's', help: 'How fast a note fades in. Fast = pluck, slow = swell like a string section.' },
    { key: 'decay', label: 'Pluck', min: 0.03, max: 1, step: 0.01, unit: 's', help: 'How fast the filter closes after each note starts. Short = plucky, long = sustained.' },
    { key: 'brightness', label: 'Brightness', min: 800, max: 10000, step: 100, unit: 'Hz', help: 'Where the filter opens to. Higher = brighter and more cutting.' },
    { key: 'release', label: 'Release', min: 0.03, max: 0.8, step: 0.01, unit: 's', help: 'How long notes ring after you let go.' },
  ],
};

export const BASS_WAVES: { value: BassWave; label: string }[] = [
  { value: 'sine', label: 'Sine (pure sub)' },
  { value: 'triangle', label: 'Triangle (warm)' },
  { value: 'sawtooth', label: 'Saw (growl)' },
  { value: 'square', label: 'Square (hollow)' },
];
export const LEAD_WAVES: { value: LeadWave; label: string }[] = [
  { value: 'sawtooth', label: 'Saw (bright)' },
  { value: 'square', label: 'Square (hollow)' },
  { value: 'triangle', label: 'Triangle (soft)' },
];

/** Starting points per instrument, each named for where you hear it. */
export const PRESETS: Record<Instrument, { name: string; values: Partial<Sound[Instrument]> }[]> = {
  kick: [
    { name: 'Default', values: DEFAULT_SOUND.kick },
    { name: 'Punchy techno', values: { punch: 260, tune: 50, decay: 0.3, click: 0.5 } },
    { name: 'Deep house', values: { punch: 140, tune: 45, decay: 0.5, click: 0.15 } },
    { name: '808 boom', values: { punch: 120, tune: 40, decay: 1.0, click: 0.05 } },
  ],
  snare: [
    { name: 'Default', values: DEFAULT_SOUND.snare },
    { name: 'Fat boom bap', values: { tone: 170, snap: 0.6, decay: 0.24 } },
    { name: 'Tight trap', values: { tone: 300, snap: 1, decay: 0.12 } },
  ],
  hats: [
    { name: 'Default', values: DEFAULT_SOUND.hats },
    { name: 'Crisp', values: { closedDecay: 0.025, openDecay: 0.3, brightness: 10000 } },
    { name: 'Loose', values: { closedDecay: 0.09, openDecay: 0.6, brightness: 6500 } },
  ],
  bass: [
    { name: 'Default', values: DEFAULT_SOUND.bass },
    { name: 'Pure sub', values: { wave: 'sine', harmonics: 0, cutoff: 200 } },
    { name: 'Warm 808', values: { wave: 'triangle', harmonics: 0.25, cutoff: 500 } },
    { name: 'Growl', values: { wave: 'sawtooth', harmonics: 0.1, cutoff: 900 } },
    { name: 'Log drum', values: { wave: 'square', harmonics: 0.35, cutoff: 650 } },
  ],
  keys: [
    { name: 'Default', values: DEFAULT_SOUND.keys },
    { name: 'Dark pad', values: { brightness: 0.45, release: 0.9 } },
    { name: 'Bright stab', values: { brightness: 1.8, release: 0.08 } },
  ],
  lead: [
    { name: 'Default', values: DEFAULT_SOUND.lead },
    { name: 'Short pluck', values: { wave: 'sawtooth', attack: 0.002, decay: 0.08, brightness: 7000, release: 0.06 } },
    { name: 'Soft swell', values: { wave: 'triangle', attack: 0.12, decay: 0.8, brightness: 2500, release: 0.4 } },
    { name: 'Hollow square', values: { wave: 'square', attack: 0.004, decay: 0.3, brightness: 4000, release: 0.15 } },
  ],
};

export const cloneSound = (s: Sound = DEFAULT_SOUND): Sound => JSON.parse(JSON.stringify(s)) as Sound;

export function isDefaultSound(s: Sound): boolean {
  return JSON.stringify(s) === JSON.stringify(DEFAULT_SOUND);
}

/** Repair sound settings loaded from storage: anything missing or out of range falls back or is clamped. */
export function normalizeSound(raw: unknown): Sound {
  const out = cloneSound();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, Record<string, unknown> | undefined>;
  for (const inst of Object.keys(KNOBS) as Instrument[]) {
    const src = r[inst];
    if (!src || typeof src !== 'object') continue;
    const dst = out[inst] as unknown as Record<string, unknown>;
    for (const k of KNOBS[inst]) {
      const n = Number(src[k.key]);
      if (Number.isFinite(n)) dst[k.key] = Math.min(k.max, Math.max(k.min, n));
    }
  }
  if (BASS_WAVES.some((w) => w.value === r.bass?.wave)) out.bass.wave = r.bass!.wave as BassWave;
  if (LEAD_WAVES.some((w) => w.value === r.lead?.wave)) out.lead.wave = r.lead!.wave as LeadWave;
  return out;
}
