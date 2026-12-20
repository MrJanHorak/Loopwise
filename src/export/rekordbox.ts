import { shortKeyName } from '../music/keys';
import type { Project } from '../project/schema';
import { getStyle } from '../styles';
import { cuePoints, sectionKind, totalBars, type Section } from '../engine/arrangement';
import { barDuration } from '../engine/timing';
import { djComment, exportFileName } from './djExport';

/**
 * Rekordbox collection XML for the exported DJ tool: tempo, key, a beat grid starting at 0:00, and a
 * memory cue plus a hot cue at the start of every section. Import it in Rekordbox (File > Import >
 * rekordbox xml, or the "rekordbox xml" tree in the sidebar) and the cues arrive with the track.
 */

/** Rekordbox has 8 hot cues, A to H. */
const MAX_HOT_CUES = 8;

const CUE_COLORS: Record<ReturnType<typeof sectionKind>, [number, number, number]> = {
  drums: [40, 226, 20], // green: safe to mix
  groove: [255, 160, 0],
  full: [230, 40, 40], // red: peak
  break: [48, 90, 255],
  build: [180, 50, 255],
};

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

/**
 * Turn a folder the user typed plus a file name into the file URL Rekordbox stores, e.g.
 * "C:\Music\Loopwise" -> "file://localhost/C:/Music/Loopwise/My_Track.wav".
 */
export function rekordboxLocation(folder: string, fileName: string): string {
  const parts = folder
    .trim()
    .replace(/\\/g, '/')
    .split('/')
    .filter((p) => p.length > 0);
  const segments = [...parts, fileName].map((p, i) => (i === 0 && /^[A-Za-z]:$/.test(p) ? p.toUpperCase() : encodeURIComponent(p)));
  return `file://localhost/${segments.join('/')}`;
}

/** A folder path that is absolute on Windows ("C:\...") or macOS/Linux ("/Users/..."). */
export function isAbsoluteFolder(folder: string): boolean {
  const f = folder.trim();
  return /^[A-Za-z]:[\\/]/.test(f) || f.startsWith('/');
}

export function rekordboxXml(p: Project, folder: string, sections: Section[] = p.arrangement): string {
  const name = exportFileName(p, 'djTool');
  const seconds = totalBars(sections) * barDuration(p.bpm);
  const bpm = p.bpm.toFixed(2);
  const cues = cuePoints(sections, p.bpm);
  const marks: string[] = [];
  cues.forEach((c, i) => {
    const start = c.seconds.toFixed(3);
    marks.push(`      <POSITION_MARK Name="${esc(c.name)}" Type="0" Start="${start}" Num="-1"/>`);
    if (i < MAX_HOT_CUES) {
      const [r, g, b] = CUE_COLORS[sectionKind(sections[i])];
      marks.push(`      <POSITION_MARK Name="${esc(c.name)}" Type="0" Start="${start}" Num="${i}" Red="${r}" Green="${g}" Blue="${b}"/>`);
    }
  });
  const track = [
    `    <TRACK TrackID="1" Name="${esc(p.title || 'Loopwise')}" Artist="${esc(p.artist)}" Genre="${esc(getStyle(p.styleId).name)}"`,
    `      Kind="WAV File" TotalTime="${Math.round(seconds)}" AverageBpm="${bpm}" Tonality="${esc(shortKeyName(p.key))}"`,
    `      SampleRate="44100" Comments="${esc(djComment(p, sections))}" Location="${esc(rekordboxLocation(folder, name))}">`,
    // The export starts exactly on beat 1 of bar 1, so the grid starts at 0.
    `      <TEMPO Inizio="0.000" Bpm="${bpm}" Metro="4/4" Battito="1"/>`,
    ...marks,
    '    </TRACK>',
  ];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<DJ_PLAYLISTS Version="1.0.0">',
    '  <PRODUCT Name="Loopwise" Version="0.6" Company="Loopwise"/>',
    '  <COLLECTION Entries="1">',
    ...track,
    '  </COLLECTION>',
    '  <PLAYLISTS>',
    '    <NODE Type="0" Name="ROOT" Count="1">',
    '      <NODE Name="Loopwise" Type="1" KeyType="0" Entries="1">',
    '        <TRACK Key="1"/>',
    '      </NODE>',
    '    </NODE>',
    '  </PLAYLISTS>',
    '</DJ_PLAYLISTS>',
    '',
  ].join('\n');
}

export const rekordboxFileName = (p: Project) => exportFileName(p, 'djTool').replace(/\.wav$/, '_rekordbox.xml');
