import { useState } from 'react';
import { camelot, compatibleCamelot, shortKeyName } from '../music/keys';
import { useStore } from '../project/store';
import { formatTime, totalBars } from '../engine/arrangement';
import { barDuration } from '../engine/timing';
import { renderArrangement, renderLoop } from '../engine/render';
import { encodeExport, exportFileName, finishAudio, type ExportKind } from '../export/djExport';
import { MASTER_PRESETS, SQUASH_DB } from '../export/master';
import { isAbsoluteFolder, rekordboxFileName, rekordboxXml } from '../export/rekordbox';
import { STEM_GAIN_DB, stemFileName, stemsFor, stemsZipName } from '../export/stems';
import { zipStore } from '../export/zip';
import { encodeWav } from '../export/wav';
import { describeLoudness } from '../coach/loudness';
import { encodeMidi, midiFileName } from '../export/midi';

function download(bytes: Uint8Array | Uint8Array[], name: string, type = 'audio/wav') {
  const url = URL.createObjectURL(new Blob((Array.isArray(bytes) ? bytes : [bytes]) as BlobPart[], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function ExportPanel() {
  const project = useStore((s) => s.project);
  const [busy, setBusy] = useState<ExportKind | 'stems' | 'loopStems' | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pct, setPct] = useState(0);
  const [lufs, setLufs] = useState<number | null>(null);
  const [reduction, setReduction] = useState(0);
  const trackFolder = useStore((s) => s.trackFolder);
  const setTrackFolder = useStore((s) => s.setTrackFolder);
  const folderOk = isAbsoluteFolder(trackFolder);
  const { noteExport, setArtist } = useStore.getState();
  const bars = totalBars(project.arrangement);

  const run = async (kind: ExportKind) => {
    setBusy(kind);
    setDone(null);
    setPct(0);
    try {
      const buffer = kind === 'djTool' ? await renderArrangement(project, project.arrangement, (f) => setPct(Math.round(f * 100))) : await renderLoop(project, 4);
      const name = exportFileName(project, kind);
      const audio = finishAudio(buffer, project);
      download(encodeExport(audio, project, kind), name);
      noteExport(kind);
      setDone(name);
      setLufs(audio.lufs);
      setReduction(audio.maxReductionDb);
    } catch (e) {
      alert(`Export failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  /** One WAV per stem group, zipped. Stems are unmastered and skip the master compressor, so they add up to the mix. */
  const exportStems = async (kind: ExportKind) => {
    setBusy(kind === 'djTool' ? 'stems' : 'loopStems');
    setDone(null);
    setPct(0);
    try {
      const sections = kind === 'djTool' ? project.arrangement : null;
      const groups = stemsFor(project, sections);
      if (!groups.length) {
        alert('Nothing to export yet: add some hits or notes first.');
        return;
      }
      const seconds = (kind === 'djTool' ? bars : 4) * barDuration(project.bpm);
      // Very long arrangements switch to 16-bit so the ZIP stays a size browsers handle comfortably.
      const bitDepth = seconds * 44100 * 2 * 3 * groups.length > 600e6 ? 16 : 24;
      const entries = [];
      for (const [i, g] of groups.entries()) {
        const opts = { solo: new Set(g.parts), buildFx: !!g.buildFx, compress: false };
        const buffer =
          kind === 'djTool'
            ? await renderArrangement(project, project.arrangement, (f) => setPct(Math.round(((i + f) / groups.length) * 100)), opts)
            : await renderLoop(project, 4, opts);
        setPct(Math.round(((i + 1) / groups.length) * 100));
        entries.push({
          name: stemFileName(project, kind, g),
          data: encodeWav(buffer, {
            bitDepth,
            gainDb: STEM_GAIN_DB,
            info: { INAM: `${project.title} (${g.label})`, IART: project.artist, ICMT: `${camelot(project.key)} - ${project.bpm} BPM stem`, ISFT: 'Loopwise' },
          }),
        });
      }
      const name = stemsZipName(project, kind);
      download(zipStore(entries), name, 'application/zip');
      noteExport(kind === 'djTool' ? 'stems' : 'loopStems');
      setDone(name);
    } catch (e) {
      alert(`Stem export failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const loud = lufs !== null && Number.isFinite(lufs) ? describeLoudness(lufs) : null;

  return (
    <section className="panel export">
      <h2>Export</h2>
      <p className="muted">
        The DJ tool is your arrangement: {bars} bars ({formatTime(bars * barDuration(project.bpm))}). Change it in Arrange.
      </p>
      <label className="field artist-field">
        <span>Artist (written into every file, with the title, BPM and key)</span>
        <input value={project.artist} placeholder="Your artist name" maxLength={80} onChange={(e) => setArtist(e.target.value)} />
      </label>
      <ul className="tags">
        <li>
          <b>BPM</b> {project.bpm}
        </li>
        <li>
          <b>Key</b> {shortKeyName(project.key)} ({camelot(project.key)})
        </li>
        <li title="Keys that mix harmonically with yours">
          <b>Mixes with</b> {compatibleCamelot(project.key).join(', ')}
        </li>
        <li>
          <b>Format</b> WAV 24-bit / 44.1 kHz, true peak ≤ −1 dBTP
        </li>
        <li title="Change it in Finish & compare">
          <b>Mastering</b> {MASTER_PRESETS.find((m) => m.target === project.masterTarget)?.label ?? 'Off'}
        </li>
      </ul>
      <div className="export-actions">
        <button className="primary" disabled={!!busy} onClick={() => run('djTool')}>
          {busy === 'djTool' ? `Rendering… ${pct}%` : 'Export DJ tool (WAV)'}
        </button>
        <button disabled={!!busy} onClick={() => run('loop')}>
          {busy === 'loop' ? 'Rendering…' : 'Export 4-bar loop (WAV)'}
        </button>
        <button
          disabled={!!busy}
          title="Drums, bass and chords as MIDI, to finish the track in FL Studio, Ableton, Logic or Reaper"
          onClick={() => {
            const name = midiFileName(project);
            download(encodeMidi(project), name, 'audio/midi');
            noteExport('midi');
            setDone(name);
          }}
        >
          Export MIDI (4 bars)
        </button>
        <button
          disabled={!!busy}
          title="One WAV per part group (kick, drums, bass, chords, melody, FX), full length, in a ZIP"
          onClick={() => void exportStems('djTool')}
        >
          {busy === 'stems' ? `Rendering stems… ${pct}%` : 'Export stems (ZIP)'}
        </button>
        <button disabled={!!busy} title="Stems of the 4-bar loop, for sampling and live remixing" onClick={() => void exportStems('loop')}>
          {busy === 'loopStems' ? 'Rendering…' : 'Loop stems (ZIP)'}
        </button>
        <button
          disabled={!!busy || !folderOk}
          title={folderOk ? 'Tempo, key, beat grid and a cue at every section, for Rekordbox' : 'Fill in the folder below first'}
          onClick={() => {
            const name = rekordboxFileName(project);
            download(new TextEncoder().encode(rekordboxXml(project, trackFolder)), name, 'application/xml');
            noteExport('rekordbox');
            setDone(name);
          }}
        >
          Export Rekordbox cues (XML)
        </button>
      </div>
      <label className="field folder-field">
        <span>Folder you keep the DJ tool WAV in (for the Rekordbox XML)</span>
        <input
          value={trackFolder}
          placeholder="e.g. C:\Users\you\Music\Loopwise or /Users/you/Music/Loopwise"
          spellCheck={false}
          onChange={(e) => setTrackFolder(e.target.value)}
        />
        <em className="muted">
          {trackFolder && !folderOk
            ? 'Use the full path, starting with a drive letter (C:\) or a slash (/).'
            : 'Rekordbox finds tracks by their full path. Move the WAV there after exporting, and export the XML again whenever you change BPM, key or the arrangement.'}
        </em>
      </label>
      {lufs !== null && (
        <div className="loudness">
          <div className="lufs">
            <b>{loud ? `${lufs!.toFixed(1)} LUFS` : 'Silent'}</b>
            {loud && <span>{loud.label}</span>}
          </div>
          <p className="muted small">
            {loud
              ? loud.advice
              : 'Nothing to measure yet. Add some hits first.'}{' '}
            LUFS measures how loud a track <em>feels</em>, not just its peaks. It is how streaming services and DJs compare tracks.
          </p>
          {project.masterTarget !== null && loud && (
            <p className={`small ${reduction > SQUASH_DB ? 'warn-text' : 'muted'}`}>
              The limiter turned the loudest moments down by up to {reduction.toFixed(1)} dB.{' '}
              {reduction > SQUASH_DB
                ? 'That is a lot: the kick may lose punch. Try a lower target, or make the loudest parts quieter in the mix.'
                : 'That is gentle, so your drums keep their punch.'}
            </p>
          )}
        </div>
      )}
      {done && (
        <p className="export-done">
          Saved <code>{done}</code>.{' '}
          {done.endsWith('.zip')
            ? 'Unzip it and drag the WAVs into your DAW at bar 1: they line up and add up to your mix before mastering, 6 dB quieter so no stem can clip. Stems skip the master compressor and limiter, so finish them in the DAW.'
            : done.endsWith('.xml')
            ? 'In Rekordbox Preferences, set "Imported Library" to this file (under Advanced > Database, or Bridge in older versions), and tick "rekordbox xml" under View > Layout. Then right-click the track in the "rekordbox xml" tree and choose Import to Collection: the beat grid and a cue at every section come with it. If the track is already in your collection, remove it first, or Rekordbox keeps its old cues.'
            : done.endsWith('.mid')
            ? 'Drag it into your DAW: drums use the standard General MIDI drum map, and bass, chords and melody get their own tracks.'
            : 'BPM, key and section times are in its tags. Load it into Rekordbox, Serato or Mixxx and they should read the BPM and key straight away.'}
        </p>
      )}
    </section>
  );

}
