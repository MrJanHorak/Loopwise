import { describe, expect, it } from 'vitest';
import { isPackId, PACK, PACK_GROUPS, PACK_PREFIX, packIdOf, packSound, tuneToKey } from '../src/engine/pack';
import { normalizeSampler } from '../src/project/sampler';

describe('the sound pack', () => {
  it('has around fifty sounds, with every group filled and unique ids and names', () => {
    expect(PACK.length).toBeGreaterThanOrEqual(45);
    for (const g of PACK_GROUPS) expect(PACK.filter((p) => p.group === g).length, g).toBeGreaterThanOrEqual(5);
    expect(new Set(PACK.map((p) => p.id)).size).toBe(PACK.length);
    expect(new Set(PACK.map((p) => p.name)).size).toBe(PACK.length);
  });

  it('keeps every sound short enough to load instantly and well inside the sampler limit', () => {
    for (const p of PACK) {
      expect(p.seconds, p.id).toBeGreaterThan(0.05);
      expect(p.seconds, p.id).toBeLessThanOrEqual(4);
    }
  });

  it('marks the pitched sounds, so they can follow the key', () => {
    expect(packSound('808')?.tonal).toBe(true);
    expect(packSound('log-drum')?.tonal).toBe(true);
    expect(packSound('kick-punch')?.tonal).toBeFalsy();
    expect(PACK.filter((p) => p.group === 'Tonal').every((p) => p.tonal)).toBe(true);
  });

  it('names pack sounds in the sampler by id, and a saved project keeps that id', () => {
    const id = PACK_PREFIX + '808';
    expect(isPackId(id)).toBe(true);
    expect(isPackId('3fa2c1')).toBe(false);
    expect(isPackId(null)).toBe(false);
    expect(packIdOf(id)).toBe('808');
    expect(normalizeSampler({ sampleId: id, name: '808 bass', duration: 2, start: 0, end: 2 }).sampleId).toBe(id);
  });
});

describe('tuning to the key', () => {
  it('moves a sound pitched on C the shortest way to the tonic', () => {
    expect(tuneToKey(0)).toBe(0); // C
    expect(tuneToKey(2)).toBe(2); // D: up 2
    expect(tuneToKey(6)).toBe(6); // F#: up 6
    expect(tuneToKey(7)).toBe(-5); // G: down 5
    expect(tuneToKey(9)).toBe(-3); // A: down 3, the house default of A minor
    expect(tuneToKey(11)).toBe(-1); // B
  });

  it('always lands on the tonic and stays inside the pitch range', () => {
    for (let t = 0; t < 12; t++) {
      const st = tuneToKey(t);
      expect(((st % 12) + 12) % 12).toBe(t);
      expect(Math.abs(st)).toBeLessThanOrEqual(6);
    }
  });
});
