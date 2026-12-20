import { describe, expect, it } from 'vitest';
import { isAbsoluteFolder, rekordboxFileName, rekordboxLocation, rekordboxXml } from '../src/export/rekordbox';
import { dragResult } from '../src/music/noteDrag';
import { newProject, type Note } from '../src/project/schema';
import { useStore } from '../src/project/store';

describe('rekordbox xml', () => {
  const p = newProject({ title: 'Night & Day <dub>', artist: 'DJ "Q"', bpm: 124 });
  const xml = rekordboxXml(p, 'C:\\Users\\me\\Music\\Loop wise');

  it('points at the WAV by its full file URL', () => {
    expect(rekordboxLocation('C:\\Users\\me\\Music\\Loop wise', 'A_B.wav')).toBe('file://localhost/C:/Users/me/Music/Loop%20wise/A_B.wav');
    expect(rekordboxLocation('/Users/me/Music/', 'x#1.wav')).toBe('file://localhost/Users/me/Music/x%231.wav');
    expect(isAbsoluteFolder('C:\\Music')).toBe(true);
    expect(isAbsoluteFolder('/Users/me')).toBe(true);
    expect(isAbsoluteFolder('Music')).toBe(false);
    expect(xml).toContain('Location="file://localhost/C:/Users/me/Music/Loop%20wise/Night_Day_dub_124bpm_Am_8A_DJ-Tool.wav"');
  });

  it('escapes text and carries tempo, key and a grid from 0', () => {
    expect(xml).toContain('Name="Night &amp; Day &lt;dub&gt;" Artist="DJ &quot;Q&quot;"');
    expect(xml).toContain('AverageBpm="124.00" Tonality="Am"');
    expect(xml).toContain('<TEMPO Inizio="0.000" Bpm="124.00" Metro="4/4" Battito="1"/>');
    expect(xml).toContain(`TotalTime="${Math.round(112 * (60 / 124) * 4)}"`);
    expect(rekordboxFileName(p)).toBe('Night_Day_dub_124bpm_Am_8A_DJ-Tool_rekordbox.xml');
  });

  it('adds a memory cue per section and hot cues A-H for the first eight', () => {
    const memory = [...xml.matchAll(/Num="-1"/g)].length;
    expect(memory).toBe(p.arrangement.length);
    expect(xml).toMatch(/<POSITION_MARK Name="Groove" Type="0" Start="30.968" Num="1" Red="\d+" Green="\d+" Blue="\d+"\/>/);
    const many = newProject({ arrangement: Array.from({ length: 10 }, (_, i) => ({ name: `S${i}`, bars: 8, tracks: ['kick' as const] })) });
    const hot = [...rekordboxXml(many, '/m').matchAll(/Num="(\d)"/g)].map((m) => Number(m[1]));
    expect(hot).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('is well-formed: every tag closes', () => {
    const open = [...xml.matchAll(/<([A-Z_]+)[\s>]/g)].length;
    const selfClosed = [...xml.matchAll(/\/>/g)].length;
    const closed = [...xml.matchAll(/<\/[A-Z_]+>/g)].length;
    expect(open).toBe(selfClosed + closed);
  });
});

describe('note dragging', () => {
  const n = (step: number, pitch: number, length = 16): Note => ({ step, pitch, length, velocity: 0.8 });
  const chord = [n(0, 57), n(0, 60), n(0, 64)];

  it('moves a whole chord in time but only the grabbed note in pitch', () => {
    const r = dragResult({ grab: chord[1], group: chord, dStep: 16, dPitch: 2, dLen: 0 }, 64, 48, 84);
    expect(r.map((x) => [x.step, x.pitch])).toEqual([[16, 57], [16, 62], [16, 64]]);
  });

  it('keeps notes inside the loop and the pitch range', () => {
    expect(dragResult({ grab: chord[0], group: chord, dStep: 60, dPitch: 0, dLen: 0 }, 64, 48, 84)[0].step).toBe(48);
    expect(dragResult({ grab: chord[0], group: chord, dStep: -5, dPitch: -30, dLen: 0 }, 64, 48, 84)[0]).toMatchObject({ step: 0, pitch: 48 });
    const r = dragResult({ grab: n(60, 70, 2), group: [n(60, 70, 2)], dStep: 0, dPitch: 0, dLen: 10 }, 64, 48, 84);
    expect(r[0].length).toBe(4);
    expect(dragResult({ grab: n(0, 70, 2), group: [n(0, 70, 2)], dStep: 0, dPitch: 0, dLen: -5 }, 64, 48, 84)[0].length).toBe(1);
  });

  it('replaces notes in the store, overwriting what is under the drop', () => {
    useStore.setState({ project: newProject({ lead: [n(0, 69, 2), n(4, 72, 2)] }) });
    useStore.getState().replaceNotes('lead', [n(0, 69, 2)], [n(4, 72, 4)]);
    expect(useStore.getState().project.lead).toEqual([n(4, 72, 4)]);
  });
});
