import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { flatMix, isFlatMix, normalizeMix, type Mix } from '../src/project/mix';
import { newProject, normalizeProject } from '../src/project/schema';
import { MIX_LESSON_7, progress } from '../src/lessons';
import { HOUSE, TRAP } from '../src/styles';
import { useStore } from '../src/project/store';

const withMix = (edit: (m: Mix) => void, style = HOUSE) => {
  const p = MIX_LESSON_7.start();
  const mix = flatMix();
  edit(mix);
  return analyze({ ...p, styleId: style.id, mix }, style);
};
const ids = (edit: (m: Mix) => void, style = HOUSE) => withMix(edit, style).findings.map((f) => f.id).filter((id) => id.startsWith('mix'));

describe('mix data', () => {
  it('starts flat and repairs bad saved values', () => {
    expect(isFlatMix(newProject().mix)).toBe(true);
    expect(normalizeProject({}).mix).toEqual(flatMix());
    const m = normalizeMix({ bass: { level: 99, pan: -5, lowCut: 'x', reverb: 0.5, duck: 2 }, kick: { duck: 1 } });
    // Projects saved before the EQ existed get a flat EQ.
    expect(m.bass).toEqual({ level: 6, pan: -1, lowCut: 0, reverb: 0.5, duck: 1, eqLow: 0, eqMid: 0, eqMidFreq: 1000, eqHigh: 0 });
    const eq = normalizeMix({ keys: { eqLow: 40, eqMid: -99, eqMidFreq: 20, eqHigh: 'x' } }).keys;
    expect(eq).toMatchObject({ eqLow: 6, eqMid: -12, eqMidFreq: 150, eqHigh: 0 });
    expect(isFlatMix(normalizeMix({ keys: { eqMid: -3 } }))).toBe(false);
    expect(m.kick.duck).toBe(0); // the kick triggers the sidechain, it can't duck itself
  });

  it('store keeps values in range and clears the highlight', () => {
    useStore.setState({ project: newProject(), mixHighlight: ['bass'] });
    useStore.getState().setChannel('keys', { level: -40, lowCut: 120 });
    const s = useStore.getState();
    expect(s.project.mix.keys).toMatchObject({ level: -24, lowCut: 120 });
    expect(s.mixHighlight).toBeNull();
    s.resetMix();
    expect(isFlatMix(useStore.getState().project.mix)).toBe(true);
  });
});

describe('mix coach', () => {
  it('stays quiet until the learner starts mixing', () => {
    expect(analyze(MIX_LESSON_7.start(), HOUSE).findings.some((f) => f.id === 'mixMud')).toBe(true);
    const flat = { ...MIX_LESSON_7.start(), mix: flatMix() };
    expect(analyze(flat, HOUSE).findings.filter((f) => f.id.startsWith('mix'))).toEqual([]);
  });

  it('flags a panned or wet low end and points at the channel', () => {
    const f = withMix((m) => (m.bass.pan = 0.5)).findings.find((x) => x.id === 'mixLowCentre')!;
    expect(f.mix).toEqual(['bass']);
    expect(ids((m) => (m.kick.reverb = 0.4))).toContain('mixLowReverb');
  });

  it('asks for a low cut on chords and melody', () => {
    const f = withMix((m) => (m.keys.lowCut = 120)).findings.find((x) => x.id === 'mixMud')!;
    expect(f.mix).toEqual(['lead']);
    expect(ids((m) => ((m.keys.lowCut = 120), (m.lead.lowCut = 200)))).not.toContain('mixMud');
  });

  it('suggests sidechain for four-on-the-floor styles only', () => {
    expect(ids((m) => (m.keys.lowCut = 120))).toContain('mixSidechain');
    expect(ids((m) => ((m.keys.lowCut = 120), (m.bass.duck = 0.5)))).not.toContain('mixSidechain');
    expect(ids((m) => (m.keys.lowCut = 120), TRAP)).not.toContain('mixSidechain');
  });

  it('checks balance and reverb amount', () => {
    expect(ids((m) => (m.closedHat.level = 4))).toContain('mixHarsh');
    expect(ids((m) => (m.lead.level = -12))).toContain('mixBuried');
    expect(ids((m) => ((m.keys.reverb = 0.8), (m.clap.reverb = 0.8)))).toContain('mixWash');
  });

  it('names good habits as strengths', () => {
    const r = withMix((m) => {
      m.keys.lowCut = 120;
      m.lead.lowCut = 200;
      m.bass.duck = 0.5;
      m.closedHat.pan = -0.3;
    });
    expect(r.strengths.map((s) => s.id)).toEqual(expect.arrayContaining(['mixWidth', 'mixClean']));
  });
});

describe('mixing lesson', () => {
  it('walks from a muddy mix to a clean one', () => {
    const L = MIX_LESSON_7;
    const p = L.start();
    expect(progress(L, p)).toBe(0);
    p.mix = { ...p.mix, bass: { ...p.mix.bass, pan: 0 } };
    expect(progress(L, p)).toBe(1);
    p.mix = { ...p.mix, bass: { ...p.mix.bass, reverb: 0 }, kick: { ...p.mix.kick, reverb: 0 } };
    expect(progress(L, p)).toBe(2);
    p.mix = { ...p.mix, keys: { ...p.mix.keys, lowCut: 120 }, lead: { ...p.mix.lead, lowCut: 200 } };
    expect(progress(L, p)).toBe(3);
    p.mix = { ...p.mix, bass: { ...p.mix.bass, duck: 0.5 }, keys: { ...p.mix.keys, duck: 0.4 } };
    expect(progress(L, p)).toBe(4);
    p.mix = { ...p.mix, closedHat: { ...p.mix.closedHat, level: -1 }, lead: { ...p.mix.lead, level: -3 } };
    expect(progress(L, p)).toBe(5);
    p.mix = { ...p.mix, clap: { ...p.mix.clap, reverb: 0.25 }, closedHat: { ...p.mix.closedHat, pan: 0.3 } };
    expect(progress(L, p)).toBe(L.steps.length);
    expect(analyze(p, HOUSE).score).toBeGreaterThanOrEqual(90);
  });
});
