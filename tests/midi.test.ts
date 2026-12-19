import { describe, expect, it } from 'vitest';
import { encodeMidi, GM_DRUMS, keySignature, midiFileName, PPQ } from '../src/export/midi';
import { newProject, patternFrom } from '../src/project/schema';

function readTracks(bytes: Uint8Array) {
  const dv = new DataView(bytes.buffer);
  const tracks: Uint8Array[] = [];
  let o = 14;
  while (o < bytes.length) {
    expect(String.fromCharCode(...bytes.subarray(o, o + 4))).toBe('MTrk');
    const len = dv.getUint32(o + 4);
    tracks.push(bytes.subarray(o + 8, o + 8 + len));
    o += 8 + len;
  }
  return tracks;
}

/** Decode note-on events as [absoluteTick, channel, pitch, velocity]. */
function noteOns(track: Uint8Array): number[][] {
  const out: number[][] = [];
  let i = 0, tick = 0, status = 0;
  const vlq = () => { let v = 0, b; do { b = track[i++]; v = (v << 7) | (b & 0x7f); } while (b & 0x80); return v; };
  while (i < track.length) {
    tick += vlq();
    if (track[i] === 0xff) { i += 2; const len = vlq(); i += len; continue; }
    status = track[i++];
    const a = track[i++], b = track[i++];
    if ((status & 0xf0) === 0x90 && b > 0) out.push([tick, status & 0x0f, a, b]);
  }
  return out;
}

describe('MIDI export', () => {
  const p = newProject({
    title: 'Test Beat',
    bpm: 120,
    key: { tonic: 5, mode: 'minor' },
    pattern: patternFrom({ kick: [0, 8], snare: [4], bass: [0] }),
    notes: [{ step: 0, pitch: 53, length: 16, velocity: 0.8 }, { step: 0, pitch: 56, length: 16, velocity: 0.8 }],
    lead: [{ step: 2, pitch: 72, length: 2, velocity: 0.9 }],
  });
  const bytes = encodeMidi(p, 4);

  it('writes a format-1 header with 5 tracks', () => {
    expect(String.fromCharCode(...bytes.subarray(0, 4))).toBe('MThd');
    const dv = new DataView(bytes.buffer);
    expect(dv.getUint16(8)).toBe(1);
    expect(dv.getUint16(10)).toBe(5);
    expect(dv.getUint16(12)).toBe(PPQ);
    expect(readTracks(bytes)).toHaveLength(5);
  });

  it('stores the tempo', () => {
    const tempo = readTracks(bytes)[0];
    const i = tempo.findIndex((b, j) => b === 0xff && tempo[j + 1] === 0x51);
    expect((tempo[i + 3] << 16) | (tempo[i + 4] << 8) | tempo[i + 5]).toBe(500000); // 120 BPM
  });

  it('puts drums on channel 10 with the General MIDI map, repeating each bar', () => {
    const drums = noteOns(readTracks(bytes)[1]);
    expect(drums.every((e) => e[1] === 9)).toBe(true);
    const kicks = drums.filter((e) => e[2] === GM_DRUMS.kick).map((e) => e[0]);
    expect(kicks).toEqual([0, 192, 384, 576, 768, 960, 1152, 1344]);
  });

  it('writes bass following the chord root and the chord notes', () => {
    const [, , bass, keys] = readTracks(bytes);
    const b = noteOns(bass);
    expect(b).toHaveLength(4);
    expect(b[0][2] % 12).toBe(5);
    expect(noteOns(keys).map((e) => e[2])).toEqual([53, 56]);
  });

  it('writes the melody on its own track and channel', () => {
    const lead = noteOns(readTracks(bytes)[4]);
    expect(lead).toEqual([[48, 2, 72, 114]]);
  });

  it('applies swing to off-beat 16ths', () => {
    const swung = newProject({ bpm: 100, swing: 0.5, pattern: patternFrom({ closedHat: [0, 1] }) });
    const hats = noteOns(readTracks(encodeMidi(swung, 1))[1]).map((e) => e[0]);
    expect(hats).toEqual([0, 24 + 12]);
  });

  it('computes key signatures', () => {
    expect(keySignature({ tonic: 9, mode: 'minor' })).toEqual({ sf: 0, minor: true });
    expect(keySignature({ tonic: 5, mode: 'minor' })).toEqual({ sf: -4, minor: true });
    expect(keySignature({ tonic: 7, mode: 'major' })).toEqual({ sf: 1, minor: false });
    expect(midiFileName(p)).toBe('Test_Beat_120bpm_Fm_4A.mid');
  });
});
