/**
 * Minimal ID3v2.3 writer. v2.3 is the version every major DJ app (Rekordbox, Serato, Traktor,
 * Engine DJ, Mixxx) reads reliably. Text frames use UTF-16 with BOM so any title works.
 */

export interface TrackTags {
  title: string;
  artist: string;
  genre?: string;
  bpm?: number;
  /** Musical key as DJ software expects it, e.g. "Am", "F#m", "C". */
  key?: string;
  comment?: string;
}

function utf16WithBom(text: string): number[] {
  const out = [0xff, 0xfe];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    out.push(c & 0xff, c >> 8);
  }
  return out;
}

function frame(id: string, body: number[]): number[] {
  const size = body.length;
  return [
    ...Array.from(id, (c) => c.charCodeAt(0)),
    (size >>> 24) & 0xff,
    (size >>> 16) & 0xff,
    (size >>> 8) & 0xff,
    size & 0xff,
    0,
    0,
    ...body,
  ];
}

function textFrame(id: string, text: string): number[] {
  return frame(id, [1, ...utf16WithBom(text)]);
}

function commentFrame(text: string): number[] {
  // encoding, language, empty short description (BOM + 2-byte terminator), then the text.
  return frame('COMM', [1, ...Array.from('eng', (c) => c.charCodeAt(0)), 0xff, 0xfe, 0, 0, ...utf16WithBom(text)]);
}

function syncsafe(n: number): number[] {
  return [(n >>> 21) & 0x7f, (n >>> 14) & 0x7f, (n >>> 7) & 0x7f, n & 0x7f];
}

export function buildId3(tags: TrackTags): Uint8Array {
  const frames: number[] = [];
  frames.push(...textFrame('TIT2', tags.title));
  frames.push(...textFrame('TPE1', tags.artist));
  if (tags.genre) frames.push(...textFrame('TCON', tags.genre));
  if (tags.bpm) frames.push(...textFrame('TBPM', String(Math.round(tags.bpm))));
  if (tags.key) frames.push(...textFrame('TKEY', tags.key));
  if (tags.comment) frames.push(...commentFrame(tags.comment));
  frames.push(...textFrame('TSSE', 'Loopwise'));
  const header = [0x49, 0x44, 0x33, 3, 0, 0, ...syncsafe(frames.length)];
  return Uint8Array.from([...header, ...frames]);
}
