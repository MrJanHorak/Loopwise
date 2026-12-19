import { describe, expect, it } from 'vitest';
import { buildId3 } from '../src/export/id3';
import { encodeWav, listChunks, type PcmSource } from '../src/export/wav';
import { djComment, exportFileName } from '../src/export/djExport';
import { cuePoints, DJ_TOOL, totalBars } from '../src/engine/arrangement';
import { newProject } from '../src/project/schema';

function sine(frames: number, channels = 2, amp = 0.5): PcmSource {
  const data = Array.from({ length: channels }, () => {
    const d = new Float32Array(frames);
    for (let i = 0; i < frames; i++) d[i] = amp * Math.sin((2 * Math.PI * 440 * i) / 44100);
    return d;
  });
  return { numberOfChannels: channels, sampleRate: 44100, length: frames, getChannelData: (c) => data[c] };
}

function readId3Text(tag: Uint8Array, id: string): string | null {
  let o = 10;
  while (o + 10 <= tag.length) {
    const fid = String.fromCharCode(...tag.subarray(o, o + 4));
    const size = (tag[o + 4] << 24) | (tag[o + 5] << 16) | (tag[o + 6] << 8) | tag[o + 7];
    if (fid === id) {
      const body = tag.subarray(o + 10 + 3, o + 10 + size); // skip encoding byte + BOM
      let s = '';
      for (let i = 0; i + 1 < body.length; i += 2) s += String.fromCharCode(body[i] | (body[i + 1] << 8));
      return s;
    }
    o += 10 + size;
  }
  return null;
}

describe('WAV encoder', () => {
  it('writes a valid 16-bit header and data', () => {
    const wav = encodeWav(sine(1000), { bitDepth: 16 });
    const dv = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe('RIFF');
    expect(dv.getUint32(4, true)).toBe(wav.length - 8);
    expect(String.fromCharCode(...wav.subarray(8, 12))).toBe('WAVE');
    const chunks = listChunks(wav);
    expect(chunks.map((c) => c.id)).toEqual(['fmt ', 'data']);
    const fmt = chunks[0].offset;
    expect(dv.getUint16(fmt + 2, true)).toBe(2);
    expect(dv.getUint32(fmt + 4, true)).toBe(44100);
    expect(dv.getUint16(fmt + 14, true)).toBe(16);
    expect(chunks[1].size).toBe(1000 * 2 * 2);
  });

  it('round-trips 24-bit samples', () => {
    const src = sine(500);
    const wav = encodeWav(src, { bitDepth: 24 });
    const data = listChunks(wav).find((c) => c.id === 'data')!;
    for (const i of [1, 37, 123, 499]) {
      const o = data.offset + i * 2 * 3;
      let v = wav[o] | (wav[o + 1] << 8) | (wav[o + 2] << 16);
      if (v & 0x800000) v -= 0x1000000;
      expect(v / 8388607).toBeCloseTo(src.getChannelData(0)[i], 5);
    }
  });

  it('normalizes the peak to the requested level', () => {
    const wav = encodeWav(sine(44100, 1, 0.25), { bitDepth: 16, normalizeTo: -1 });
    const data = listChunks(wav).find((c) => c.id === 'data')!;
    const dv = new DataView(wav.buffer);
    let peak = 0;
    for (let i = 0; i < 44100; i++) peak = Math.max(peak, Math.abs(dv.getInt16(data.offset + i * 2, true)));
    expect(20 * Math.log10(peak / 32767)).toBeCloseTo(-1, 1);
  });

  it('embeds INFO and ID3 chunks with BPM and key', () => {
    const id3 = buildId3({ title: 'Test Groove', artist: 'Me', bpm: 124, key: 'Am', comment: '8A' });
    const wav = encodeWav(sine(100), { info: { INAM: 'Test Groove' }, id3 });
    const chunks = listChunks(wav);
    expect(chunks.map((c) => c.id)).toEqual(['fmt ', 'data', 'LIST', 'id3 ']);
    const tagChunk = chunks[3];
    const tag = wav.subarray(tagChunk.offset, tagChunk.offset + tagChunk.size);
    expect(String.fromCharCode(...tag.subarray(0, 3))).toBe('ID3');
    expect(tag[3]).toBe(3);
    expect(readId3Text(tag, 'TBPM')).toBe('124');
    expect(readId3Text(tag, 'TKEY')).toBe('Am');
    expect(readId3Text(tag, 'TIT2')).toBe('Test Groove');
  });

  it('writes the ID3 size as a syncsafe integer', () => {
    const tag = buildId3({ title: 'x'.repeat(300), artist: 'a' });
    const size = (tag[6] << 21) | (tag[7] << 14) | (tag[8] << 7) | tag[9];
    expect(size).toBe(tag.length - 10);
    expect([tag[6], tag[7], tag[8], tag[9]].every((b) => b < 128)).toBe(true);
  });
});

describe('DJ arrangement', () => {
  it('uses only phrase-length sections (multiples of 8 bars) with drum-only ends', () => {
    for (const s of DJ_TOOL) expect(s.bars % 8).toBe(0);
    expect(DJ_TOOL[0].tracks).not.toContain('bass');
    expect(DJ_TOOL[DJ_TOOL.length - 1].tracks).not.toContain('bass');
    expect(totalBars(DJ_TOOL)).toBe(104);
  });

  it('places cue points on section starts', () => {
    const cues = cuePoints(DJ_TOOL, 120);
    expect(cues[0]).toEqual({ name: 'Intro', bar: 0, seconds: 0 });
    expect(cues[1].bar).toBe(16);
    expect(cues[1].seconds).toBeCloseTo(32); // 16 bars * 2 s at 120 BPM
  });

  it('names files with BPM, key and Camelot code', () => {
    const p = newProject({ title: 'My first house groove!', bpm: 124 });
    expect(exportFileName(p, 'djTool')).toBe('My_first_house_groove_124bpm_Am_8A_DJ-Tool.wav');
    expect(djComment(p)).toMatch(/^8A - Intro 0:00 \(bar 1\) \| Groove 0:30 \(bar 17\)/);
  });
});
