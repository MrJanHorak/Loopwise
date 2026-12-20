import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { finishFindings, type FinishReport } from '../src/coach/finish';
import { EQ_LESSON_7, LESSONS, progress } from '../src/lessons';
import { HOUSE } from '../src/styles';
import type { Project } from '../src/project/schema';
import type { ChannelMix } from '../src/project/mix';
import { useStore } from '../src/project/store';

const ids = (p: Project) => analyze(p, HOUSE).findings.map((f) => f.id);
const ch = (p: Project, part: keyof Project['mix'], patch: Partial<ChannelMix>): Project => ({ ...p, mix: { ...p.mix, [part]: { ...p.mix[part], ...patch } } });

describe('EQ coach', () => {
  it('flags a low boost on the chords and points at their EQ', () => {
    const p = EQ_LESSON_7.start();
    const f = analyze(p, HOUSE).findings.find((x) => x.id === 'mixEqLowBoost');
    expect(f?.eq).toBe('keys');
    expect(ids(ch(p, 'keys', { eqLow: 0 }))).not.toContain('mixEqLowBoost');
  });

  it('says "cut before you boost" only when nothing is cut', () => {
    let p = EQ_LESSON_7.start();
    p = ch(ch(ch(p, 'keys', { eqLow: 0 }), 'lead', { eqMid: 3 }), 'kick', { eqMid: 3, eqMidFreq: 4000 });
    expect(ids(p)).toContain('mixEqBoostOnly');
    expect(ids(ch(p, 'keys', { eqMid: -3, eqMidFreq: 300 }))).not.toContain('mixEqBoostOnly');
  });

  it('sends measured mud and brightness tips to the EQ', () => {
    const r: FinishReport = { lufs: -11, samplePeakDb: -1.2, truePeakDb: -1, plr: 10, bands: [-4.3, -5.2, -5.1, -20, -25.1, -18], lowSideDb: -Infinity, lowCorrelation: 1, seconds: 15, maxReductionDb: 4, masterTarget: -11, targetReached: true };
    const f = finishFindings(r, EQ_LESSON_7.start(), [], HOUSE);
    expect(f.find((x) => x.id === 'finishMud')?.eq).toBe('keys');
    expect(f.find((x) => x.id === 'finishBright')?.eq).toBe('closedHat');
  });

  it('opens the same EQ again on a second "Show me"', () => {
    useStore.getState().setEqHighlight('keys');
    const first = useStore.getState().eqHighlight;
    useStore.getState().setEqHighlight('keys');
    expect(useStore.getState().eqHighlight).not.toBe(first);
    expect(useStore.getState().eqHighlight?.part).toBe('keys');
  });
});

describe('EQ lesson', () => {
  it('walks through carving the mix', () => {
    const L = EQ_LESSON_7;
    let p = L.start();
    expect(progress(L, p)).toBe(0);
    p = ch(p, 'keys', { eqLow: 0 });
    expect(progress(L, p)).toBe(1);
    p = ch(p, 'keys', { eqMid: -4, eqMidFreq: 300 });
    expect(progress(L, p)).toBe(2);
    p = ch(p, 'lead', { eqMid: 3, eqMidFreq: 2500 });
    expect(progress(L, p)).toBe(3);
    p = ch(ch(p, 'closedHat', { eqHigh: 0 }), 'openHat', { eqHigh: 0 });
    expect(progress(L, p)).toBe(4);
    p = ch(p, 'kick', { eqMid: 2, eqMidFreq: 4000 });
    expect(progress(L, p)).toBe(5);
    // The coach then asks for low cuts on chords and melody (an EQ cut at 300 Hz leaves the lows below 100 Hz).
    expect(ids(p)).toContain('mixMud');
    p = ch(ch(p, 'keys', { lowCut: 120 }), 'lead', { eqLow: -6 }); // either a low cut or a deep low shelf
    expect(ids(p).filter((id) => id.startsWith('mix'))).toEqual([]);
  });

  it('sits with the mixing lessons at level 7', () => {
    expect(LESSONS.filter((l) => l.level === 7).map((l) => l.id)).toEqual(['mix-7-muddy', EQ_LESSON_7.id]);
  });
});
