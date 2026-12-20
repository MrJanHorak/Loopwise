import { describe, expect, it } from 'vitest';
import { analyze, kickHzFor, pitchClassOf } from '../src/coach/analyze';
import { cloneSound, DEFAULT_SOUND, isDefaultSound, normalizeSound, PRESETS, KNOBS, type Sound } from '../src/project/sound';
import { newProject, normalizeProject } from '../src/project/schema';
import { SOUND_LESSON_6, progress } from '../src/lessons';
import { HOUSE, TRAP } from '../src/styles';
import { useStore } from '../src/project/store';
import { crc32, zipStore } from '../src/export/zip';
import { STEM_GROUPS, stemFileName, stemsFor, stemsZipName } from '../src/export/stems';

const lesson = () => SOUND_LESSON_6.start();
const withSound = (edit: (s: Sound) => void, style = HOUSE) => {
  const p = lesson();
  const sound = cloneSound();
  edit(sound);
  return analyze({ ...p, styleId: style.id, sound }, style).findings.map((f) => f.id).filter((id) => id.startsWith('sound'));
};

describe('sound data', () => {
  it('defaults to the original instruments and repairs saved values', () => {
    expect(isDefaultSound(newProject().sound)).toBe(true);
    expect(normalizeProject({}).sound).toEqual(DEFAULT_SOUND);
    const s = normalizeSound({ kick: { punch: 9999, decay: 'x' }, bass: { wave: 'noise' }, lead: { wave: 'square' } });
    expect(s.kick.punch).toBe(320);
    expect(s.kick.decay).toBe(DEFAULT_SOUND.kick.decay);
    expect(s.bass.wave).toBe('sine');
    expect(s.lead.wave).toBe('square');
  });

  it('keeps every default and preset inside the knob ranges', () => {
    for (const inst of Object.keys(KNOBS) as (keyof Sound)[]) {
      for (const preset of PRESETS[inst]) {
        const merged = { ...DEFAULT_SOUND[inst], ...preset.values } as Record<string, unknown>;
        for (const k of KNOBS[inst]) {
          expect(merged[k.key] as number, `${inst} ${preset.name} ${k.key}`).toBeGreaterThanOrEqual(k.min);
          expect(merged[k.key] as number, `${inst} ${preset.name} ${k.key}`).toBeLessThanOrEqual(k.max);
        }
      }
    }
  });

  it('store clamps values and resets one instrument or all', () => {
    useStore.setState({ project: newProject() });
    const s = useStore.getState();
    s.setSound('kick', { decay: 5 });
    s.setSound('lead', { attack: 0.1 });
    expect(useStore.getState().project.sound.kick.decay).toBe(1.2);
    s.resetSound('kick');
    expect(useStore.getState().project.sound.kick).toEqual(DEFAULT_SOUND.kick);
    expect(useStore.getState().project.sound.lead.attack).toBe(0.1);
    s.resetSound();
    expect(isDefaultSound(useStore.getState().project.sound)).toBe(true);
  });

  it('finds the kick pitch and the key root in kick range', () => {
    expect(pitchClassOf(55)).toEqual({ pc: 9, cents: 0 });
    expect(pitchClassOf(62).pc).toBe(11); // close to B
    expect(kickHzFor(9)).toBe(55);
    expect(kickHzFor(0)).toBeCloseTo(65.4, 1); // C1 is below 35 Hz, so up an octave
    for (let pc = 0; pc < 12; pc++) expect(kickHzFor(pc)).toBeGreaterThanOrEqual(35);
  });
});

describe('sound coach', () => {
  it('stays quiet until the learner starts shaping sounds', () => {
    const p = { ...lesson(), sound: cloneSound() };
    expect(analyze(p, HOUSE).findings.filter((f) => f.id.startsWith('sound'))).toEqual([]);
  });

  it('flags a kick tail that runs into the bass, for styles where they take turns', () => {
    expect(withSound((s) => (s.kick.decay = 0.9))).toContain('soundKickTail');
    expect(withSound((s) => (s.kick.decay = 0.4))).not.toContain('soundKickTail');
    expect(withSound((s) => (s.kick.decay = 0.9), TRAP)).not.toContain('soundKickTail');
  });

  it('flags a dull kick, a pure sub, a fizzy bass and a slow lead', () => {
    expect(withSound((s) => (s.kick.punch = 100))).toContain('soundKickDull');
    expect(withSound((s) => (s.bass.harmonics = 0))).toContain('soundSubOnly');
    expect(withSound((s) => ((s.bass.wave = 'sawtooth'), (s.bass.cutoff = 2500)))).toContain('soundBassFizz');
    expect(withSound((s) => (s.lead.attack = 0.15))).toContain('soundLeadSlow');
  });

  it('praises a kick tuned to the key root', () => {
    const p = { ...lesson(), sound: { ...cloneSound(), kick: { ...DEFAULT_SOUND.kick, tune: 55 } } };
    expect(analyze(p, HOUSE).strengths.map((s) => s.id)).toContain('kickTuned');
  });
});

describe('sound design lesson', () => {
  it('walks from weak sounds to designed ones', () => {
    const L = SOUND_LESSON_6;
    const p = L.start();
    expect(progress(L, p)).toBe(0);
    const set = (inst: keyof Sound, v: object) => (p.sound = { ...p.sound, [inst]: { ...p.sound[inst], ...v } });
    set('kick', { punch: 220 });
    expect(progress(L, p)).toBe(1);
    set('kick', { decay: 0.4 });
    expect(progress(L, p)).toBe(2);
    set('kick', { tune: 55 });
    expect(progress(L, p)).toBe(3);
    set('bass', { harmonics: 0.2 });
    expect(progress(L, p)).toBe(4);
    set('lead', { attack: 0.004, decay: 0.1 });
    expect(progress(L, p)).toBe(L.steps.length);
  });
});

describe('stems', () => {
  it('picks stems that make sound in the arrangement', () => {
    const p = lesson();
    expect(stemsFor(p, p.arrangement).map((g) => g.id)).toEqual(['Kick', 'Drums', 'Bass', 'Chords', 'Melody', 'FX']);
    expect(stemsFor(p, null).map((g) => g.id)).toEqual(['Kick', 'Drums', 'Bass', 'Chords', 'Melody']); // loops have no build-ups
    expect(stemsFor({ ...p, lead: [] }, null).map((g) => g.id)).not.toContain('Melody');
    expect(stemFileName(p, 'djTool', STEM_GROUPS[0])).toBe('Weak_sounds_124bpm_Am_8A_DJ-Tool_Stem-Kick.wav');
    expect(stemsZipName(p, 'loop')).toBe('Weak_sounds_124bpm_Am_8A_Loop_Stems.zip');
  });

  it('writes a valid stored ZIP', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const parts = zipStore(
      [
        { name: 'a.txt', data: new TextEncoder().encode('hello') },
        { name: 'b.wav', data: new Uint8Array([1, 2, 3]) },
      ],
      new Date(2026, 11, 19, 12, 30, 10),
    );
    const zip = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) (zip.set(p, o), (o += p.length));
    const dv = new DataView(zip.buffer);
    expect(dv.getUint32(0, true)).toBe(0x04034b50);
    const end = zip.length - 22;
    expect(dv.getUint32(end, true)).toBe(0x06054b50);
    expect(dv.getUint16(end + 10, true)).toBe(2);
    const cdOffset = dv.getUint32(end + 16, true);
    expect(dv.getUint32(cdOffset, true)).toBe(0x02014b50);
    // Second entry's local header sits where the central directory says.
    const second = dv.getUint32(cdOffset + 46 + 5 + 42, true);
    expect(new TextDecoder().decode(zip.slice(second + 30, second + 35))).toBe('b.wav');
  });
});

describe('stem headroom', () => {
  it('applies a fixed gain instead of normalizing', async () => {
    const { encodeWav } = await import('../src/export/wav');
    const d = new Float32Array([0.5, -0.5]);
    const src = { numberOfChannels: 1, sampleRate: 44100, length: 2, getChannelData: () => d };
    const bytes = encodeWav(src, { bitDepth: 16, gainDb: -6 });
    const dv = new DataView(bytes.buffer);
    // data chunk follows the 12-byte RIFF header and the 24-byte fmt chunk
    expect(dv.getInt16(44, true)).toBe(Math.round(0.5 * Math.pow(10, -6 / 20) * 32767));
  });
});
