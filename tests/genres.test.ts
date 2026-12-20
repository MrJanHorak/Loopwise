import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { newProject, patternFrom, type Pattern } from '../src/project/schema';
import { AFROBEATS, AMAPIANO, DNB, HOUSE, TECHNO, UK_GARAGE, type StyleGuide } from '../src/styles';
import { useStore } from '../src/project/store';
import { DEFAULT_SOUND, isDefaultSound } from '../src/project/sound';
import { defaultSwing } from '../src/project/store';

const project = (style: StyleGuide, pattern: Pattern = style.example, extra = {}) =>
  newProject({ styleId: style.id, bpm: style.tempo.typical, swing: defaultSwing(style.swing), key: style.defaultKey, pattern, notes: style.exampleNotes?.() ?? [], ...extra });
const ids = (style: StyleGuide, pattern?: Pattern, extra = {}) => analyze(project(style, pattern, extra), style).findings.map((f) => f.id);
/** The style's example with some rows replaced. */
const edit = (style: StyleGuide, patch: Parameters<typeof patternFrom>[0]): Pattern => {
  const rows = patternFrom(patch);
  return { ...structuredClone(style.example), ...Object.fromEntries(Object.keys(patch).map((k) => [k, rows[k as keyof Pattern]])) };
};

describe('techno', () => {
  it('lets the bassline roll on 12 steps, and hold one chord', () => {
    expect(ids(TECHNO)).toEqual([]);
    const roll = edit(TECHNO, { bass: [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15] });
    expect(ids(TECHNO, roll)).not.toContain('busy-bass');
    expect(ids(HOUSE, roll, { bpm: 124 })).toContain('busy-bass'); // house would call it busy
  });
  it('wants a hat on the off-beats', () => {
    expect(ids(TECHNO, edit(TECHNO, { openHat: [] }))).toContain('sig-offbeatHat');
  });
});

describe('afrobeats', () => {
  it('wants the 3-3-2 somewhere, on rims, bass or kick', () => {
    expect(ids(AFROBEATS)).toEqual([]);
    const straight = edit(AFROBEATS, { snare: [], bass: [0, 8], kick: [0, 8] });
    expect(ids(AFROBEATS, straight)).toContain('sig-tresillo');
    // The bass alone carrying the 3-3-2 is enough.
    expect(ids(AFROBEATS, edit(AFROBEATS, { snare: [], bass: [0, 3, 6], kick: [0, 8] }))).not.toContain('sig-tresillo');
  });
  it('lets the bass hit with the kick and swing up to 30%', () => {
    expect(ids(AFROBEATS, undefined, { swing: 0.3 })).not.toContain('swing');
    expect(ids(AFROBEATS, undefined, { swing: 0 })).toContain('swing');
    expect(ids(AFROBEATS)).not.toContain('kickBassClash');
  });
});

describe('UK garage', () => {
  it('suggests 2-step when the kick plays every beat, and expects swing', () => {
    expect(ids(UK_GARAGE, edit(UK_GARAGE, { kick: [0, 4, 8, 12] }))).toContain('sig-twoStep');
    expect(ids(UK_GARAGE, undefined, { swing: 0 })).toContain('swing');
  });
  it('wants chords', () => {
    expect(ids(UK_GARAGE, undefined, { notes: [] })).toContain('noChords');
  });
});

describe('drum & bass', () => {
  it('keeps kick and snare apart', () => {
    const f = analyze(project(DNB, edit(DNB, { kick: [0, 4, 10] })), DNB).findings.find((x) => x.id === 'sig-kickOnSnare');
    expect(f?.highlight?.[0].steps).toEqual([4]);
  });
  it('lets the sub ring with the kick', () => {
    expect(ids(DNB)).not.toContain('kickBassClash');
  });
});

describe('amapiano', () => {
  it('wants a syncopated log drum', () => {
    expect(ids(AMAPIANO, edit(AMAPIANO, { bass: [0, 4, 8, 12] }))).toContain('sig-logDrumOnBeat');
    expect(ids(AMAPIANO)).toEqual([]);
  });
  it('ignores muted parts in signature checks', () => {
    const p = project(AMAPIANO, edit(AMAPIANO, { bass: [0, 4, 8, 12] }));
    expect(analyze({ ...p, mutes: { ...p.mutes, bass: true } }, AMAPIANO).findings.map((f) => f.id)).not.toContain('sig-logDrumOnBeat');
  });
});

describe('loading an example', () => {
  it('brings the style sound when it has one, and keeps yours otherwise', () => {
    useStore.setState({ project: newProject({ styleId: 'amapiano' }) });
    useStore.getState().loadExample();
    const s = useStore.getState().project.sound;
    expect(s.bass.wave).toBe('square');
    expect(s.kick).toEqual(DEFAULT_SOUND.kick);
    useStore.setState({ project: newProject({ styleId: 'techno' }) });
    useStore.getState().loadExample();
    expect(useStore.getState().project.sound.kick.punch).toBe(260);
    const custom = { ...newProject({ styleId: 'house' }) };
    custom.sound = { ...custom.sound, lead: { ...custom.sound.lead, attack: 0.1 } };
    useStore.setState({ project: custom });
    useStore.getState().loadExample();
    expect(useStore.getState().project.sound.lead.attack).toBe(0.1);
    expect(isDefaultSound(useStore.getState().project.sound)).toBe(false);
  });
});

describe('style-aware finishing checks', () => {
  it('lets hat-heavy styles sit brighter, but still catches loud hats', async () => {
    const { finishFindings } = await import('../src/coach/finish');
    const report = (bands: number[]) => ({ lufs: -11, samplePeakDb: -1.2, truePeakDb: -1, plr: 10, bands, lowSideDb: -Infinity, lowCorrelation: 1, seconds: 15, maxReductionDb: 4, masterTarget: -11, targetReached: true });
    const p = project(TECHNO);
    // Measured techno example: air 2.5 dB over the mids. With the hats 6 dB up: about 6.7 dB over.
    const example = report([-1.8, -6, -12.6, -20.7, -24.7, -18.2]);
    const loudHats = report([-1.8, -6, -12.6, -20.7, -24.7, -14]);
    expect(finishFindings(example, p, [], TECHNO).map((f) => f.id)).toEqual([]);
    expect(finishFindings(loudHats, p, [], TECHNO).map((f) => f.id)).toEqual(['finishBright']);
    expect(finishFindings(example, p, [], HOUSE).map((f) => f.id)).toEqual(['finishBright']);
  });
});
