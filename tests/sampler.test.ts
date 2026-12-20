import { describe, expect, it } from 'vitest';
import { analyze } from '../src/coach/analyze';
import { DJ_TOOL } from '../src/engine/arrangement';
import { encodeMidi, SAMPLE_BASE_NOTE } from '../src/export/midi';
import { stemsFor } from '../src/export/stems';
import { CHOP_LESSON_6, NO_CONTEXT, progress } from '../src/lessons';
import { inOrder, normalizeSampler, sampleSteps, sliceBounds, stepRegion, type Sampler } from '../src/project/sampler';
import { newProject, normalizeProject, patternFrom, type Project } from '../src/project/schema';
import { getStyle } from '../src/styles';
import { stageForFinding, stageForStep } from '../src/ui/stages';

const loaded = (patch: Partial<Sampler> = {}): Sampler => ({
  ...normalizeSampler(null),
  sampleId: 'abc',
  name: 'chords.wav',
  duration: 8,
  start: 0,
  end: 8,
  ...patch,
});

describe('sampler settings', () => {
  it('slices the region evenly and maps steps to slices', () => {
    const s = loaded({ start: 1, end: 5, slices: 4, stepSlices: inOrder(4) });
    expect(sliceBounds(s, 0)).toEqual({ offset: 1, length: 1 });
    expect(sliceBounds(s, 3)).toEqual({ offset: 4, length: 1 });
    expect(stepRegion(s, 5)).toEqual({ offset: 2, length: 1 }); // step 6 plays slice 2 in order
    expect(stepRegion({ ...s, slices: 1 }, 5)).toEqual({ offset: 1, length: 4 }); // unchopped: the whole region
  });

  it('repairs bad saved settings', () => {
    const s = normalizeSampler({ sampleId: 'x', duration: 4, start: 3, end: 99, slices: 3, stepSlices: [7, -1, 'a'], pitch: 40 });
    expect(s.end).toBe(4);
    expect(s.slices).toBe(1); // 3 isn't an option
    expect(s.stepSlices).toEqual(inOrder(1));
    expect(s.pitch).toBe(12);
    expect(normalizeSampler({ duration: 2, slices: 4, stepSlices: [3, 9] }).stepSlices.slice(0, 3)).toEqual([3, 1, 2]);
  });

  it('lets each hit ring until the next one, up to a bar', () => {
    const row = patternFrom({ sample: [0, 3, 10] }).sample;
    expect(sampleSteps(row, 0)).toBe(3);
    expect(sampleSteps(row, 10)).toBe(6); // wraps round to step 1
    expect(sampleSteps(patternFrom({ sample: [4] }).sample, 4)).toBe(16);
  });
});

describe('the Sample part', () => {
  it('plays wherever the chords play in the template, and old saves gain it the same way', () => {
    const main = DJ_TOOL.find((s) => s.name === 'Main')!;
    expect(main.tracks).toContain('sample');
    expect(DJ_TOOL.find((s) => s.name === 'Intro')!.tracks).not.toContain('sample');
    const old = JSON.parse(JSON.stringify(newProject())) as Record<string, unknown>;
    delete old.sampler;
    old.arrangement = [
      { name: 'Intro', bars: 16, tracks: ['kick'] },
      { name: 'Main', bars: 32, tracks: ['kick', 'keys'] },
    ];
    const p = normalizeProject(old);
    expect(p.arrangement.map((s) => s.tracks.includes('sample'))).toEqual([false, true]);
    expect(p.pattern.sample).toHaveLength(16);
    expect(p.mix.sample.level).toBe(0);
    // A project that already has a sampler keeps its sections exactly as saved.
    const now = normalizeProject({ ...old, sampler: loaded() });
    expect(now.arrangement[1].tracks).not.toContain('sample');
  });

  it('gets a stem only when a sample is loaded', () => {
    const p: Project = { ...newProject(), pattern: patternFrom({ kick: [0], sample: [0, 8] }) };
    expect(stemsFor(p, null).map((g) => g.id)).not.toContain('Sample');
    expect(stemsFor({ ...p, sampler: loaded() }, null).map((g) => g.id)).toContain('Sample');
  });

  it('exports its hits to MIDI as slice notes from C1', () => {
    const base: Project = { ...newProject(), pattern: patternFrom({ kick: [0], sample: [0, 4] }) };
    const tracks = (b: Uint8Array) => b[11];
    expect(tracks(encodeMidi(base))).toBe(5);
    const chopped = { ...base, sampler: loaded({ slices: 4, stepSlices: [2, 0, 0, 0, 3, ...inOrder(4).slice(5)] }) };
    const bytes = encodeMidi(chopped);
    expect(tracks(bytes)).toBe(6);
    // Note-ons on channel 4 (0x93) for slices 3 and 4.
    const ons = [];
    for (let i = 0; i < bytes.length - 2; i++) if (bytes[i] === 0x93) ons.push(bytes[i + 1]);
    expect(new Set(ons)).toEqual(new Set([SAMPLE_BASE_NOTE + 2, SAMPLE_BASE_NOTE + 3]));
  });

  it('the coach flags hits with nothing loaded, and sends you to Sound', () => {
    const p: Project = { ...newProject(), pattern: patternFrom({ kick: [0, 4, 8, 12], sample: [2] }) };
    const f = analyze(p, getStyle('house')).findings.find((x) => x.id === 'sampleEmpty');
    expect(f?.highlight).toEqual([{ track: 'sample', steps: [2] }]);
    expect(stageForFinding(f!)).toBe('sound');
    expect(analyze({ ...p, sampler: loaded() }, getStyle('house')).findings.some((x) => x.id === 'sampleEmpty')).toBe(false);
  });
});

describe('Level 6: chop your own sample', () => {
  it('walks through one move per step and ends on a coach-approved groove', () => {
    const L = CHOP_LESSON_6;
    let p = L.start();
    expect(p.notes.length, 'chords to resample').toBeGreaterThanOrEqual(12);
    const at = () => progress(L, p, NO_CONTEXT);
    expect(at()).toBe(0);
    p = { ...p, sampler: loaded({ duration: 7.742, end: 7.742 }) };
    expect(at()).toBe(1);
    p = { ...p, sampler: { ...p.sampler, slices: 8, stepSlices: inOrder(8) } };
    expect(at()).toBe(2);
    p = { ...p, pattern: { ...p.pattern, sample: patternFrom({ sample: [0, 3, 6, 10] }).sample } };
    expect(at()).toBe(3);
    const stepSlices = [...p.sampler.stepSlices];
    stepSlices[3] = 5;
    stepSlices[6] = 1;
    p = { ...p, sampler: { ...p.sampler, stepSlices } };
    expect(at(), 'three different slices, out of order').toBe(4);
    p = { ...p, mutes: { ...p.mutes, keys: true } };
    expect(at()).toBe(L.steps.length);
  });

  it('only in-order slices are not a flip', () => {
    const L = CHOP_LESSON_6;
    const p = {
      ...L.start(),
      sampler: loaded({ slices: 8, stepSlices: inOrder(8) }),
      pattern: { ...L.start().pattern, sample: patternFrom({ sample: [0, 3, 6, 10] }).sample },
    };
    expect(progress(L, p, NO_CONTEXT)).toBe(3);
  });

  it('sends each step to the stage it is done in', () => {
    expect(CHOP_LESSON_6.steps.map((s) => stageForStep(CHOP_LESSON_6, s))).toEqual(['sound', 'sound', 'beat', 'sound', 'chords', 'sound']);
  });
});
