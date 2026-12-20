/** The parts of an AudioBuffer the encoder needs, so it can be unit-tested without a browser. */
export interface PcmSource {
  numberOfChannels: number;
  sampleRate: number;
  length: number;
  getChannelData(channel: number): Float32Array;
}

export interface WavOptions {
  bitDepth?: 16 | 24;
  /** RIFF LIST/INFO fields, e.g. { INAM: title, IART: artist }. */
  info?: Record<string, string>;
  /** An ID3v2 tag stored in an "id3 " chunk, which DJ software reads for BPM and key. */
  id3?: Uint8Array;
  /** Scale so the loudest sample peaks here (dBFS). Leaves headroom for the DJ mixer. */
  normalizeTo?: number;
  /** A fixed gain in dB, used instead of normalizeTo when several files must keep the same level (stems). */
  gainDb?: number;
}

export function peak(src: PcmSource): number {
  let p = 0;
  for (let c = 0; c < src.numberOfChannels; c++) {
    const d = src.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]);
      if (a > p) p = a;
    }
  }
  return p;
}

export function encodeWav(src: PcmSource, opts: WavOptions = {}): Uint8Array {
  const bitDepth = opts.bitDepth ?? 16;
  const bytesPerSample = bitDepth / 8;
  const channels = src.numberOfChannels;
  const frames = src.length;
  const dataSize = frames * channels * bytesPerSample;

  let gain = opts.gainDb !== undefined ? Math.pow(10, opts.gainDb / 20) : 1;
  if (opts.normalizeTo !== undefined) {
    const p = peak(src);
    if (p > 0) gain = Math.pow(10, opts.normalizeTo / 20) / p;
  }

  const chunks: Uint8Array[] = [];

  const fmt = new DataView(new ArrayBuffer(16));
  fmt.setUint16(0, 1, true); // PCM
  fmt.setUint16(2, channels, true);
  fmt.setUint32(4, src.sampleRate, true);
  fmt.setUint32(8, src.sampleRate * channels * bytesPerSample, true);
  fmt.setUint16(12, channels * bytesPerSample, true);
  fmt.setUint16(14, bitDepth, true);
  chunks.push(chunk('fmt ', new Uint8Array(fmt.buffer)));

  const data = new DataView(new ArrayBuffer(dataSize));
  const chData = Array.from({ length: channels }, (_, c) => src.getChannelData(c));
  const max = bitDepth === 16 ? 32767 : 8388607;
  let o = 0;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const s = Math.max(-1, Math.min(1, chData[c][i] * gain));
      const v = Math.round(s * max);
      if (bitDepth === 16) {
        data.setInt16(o, v, true);
        o += 2;
      } else {
        data.setUint8(o, v & 0xff);
        data.setUint8(o + 1, (v >> 8) & 0xff);
        data.setUint8(o + 2, (v >> 16) & 0xff);
        o += 3;
      }
    }
  }
  chunks.push(chunk('data', new Uint8Array(data.buffer)));

  if (opts.info && Object.keys(opts.info).length) {
    const parts: Uint8Array[] = [ascii('INFO')];
    for (const [k, v] of Object.entries(opts.info)) parts.push(chunk(k, ascii(v + '\0')));
    chunks.push(chunk('LIST', concat(parts)));
  }
  if (opts.id3) chunks.push(chunk('id3 ', opts.id3));

  const body = concat(chunks);
  const header = new DataView(new ArrayBuffer(12));
  writeAscii(header, 0, 'RIFF');
  header.setUint32(4, 4 + body.length, true);
  writeAscii(header, 8, 'WAVE');
  return concat([new Uint8Array(header.buffer), body]);
}

function chunk(id: string, payload: Uint8Array): Uint8Array {
  const pad = payload.length % 2;
  const out = new Uint8Array(8 + payload.length + pad);
  const dv = new DataView(out.buffer);
  writeAscii(dv, 0, id);
  dv.setUint32(4, payload.length, true);
  out.set(payload, 8);
  return out;
}

function ascii(s: string): Uint8Array {
  // INFO fields are plain bytes; replace anything outside Latin-1.
  return Uint8Array.from(Array.from(s, (c) => (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63)));
}

function writeAscii(dv: DataView, offset: number, s: string) {
  for (let i = 0; i < s.length; i++) dv.setUint8(offset + i, s.charCodeAt(i));
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Read the chunk ids and sizes of a WAV, for tests and debugging. */
export function listChunks(bytes: Uint8Array): { id: string; size: number; offset: number }[] {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: { id: string; size: number; offset: number }[] = [];
  let o = 12;
  while (o + 8 <= bytes.length) {
    const id = String.fromCharCode(...bytes.subarray(o, o + 4));
    const size = dv.getUint32(o + 4, true);
    out.push({ id, size, offset: o + 8 });
    o += 8 + size + (size % 2);
  }
  return out;
}
