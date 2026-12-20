import { useState } from 'react';
import { camelot, compatibleCamelot, shortKeyName } from '../music/keys';
import { useStore } from '../project/store';
import { cuePoints, DJ_TOOL, formatTime, totalBars } from '../engine/arrangement';
import { barDuration } from '../engine/timing';
import { renderArrangement, renderLoop } from '../engine/render';
import { encodeExport, exportFileName, finishAudio, type ExportKind } from '../export/djExport';
import { MASTER_PRESETS } from '../export/master';
import { describeLoudness } from '../coach/loudness';
import { encodeMidi, midiFileName } from '../export/midi';
import { player } from './usePlayer';

function download(bytes: Uint8Array, name: string, type = 'audio/wav') {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const COLORS: Record<string, string> = {
  Intro: 'var(--drums)',
  Groove: 'var(--drums2)',
  Main: 'var(--full)',
  Break: 'var(--break)',
  'Main 2': 'var(--full)',
  Outro: 'var(--drums)',
};

export function ExportPanel() {
  const project = useStore((s) => s.project);
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pct, setPct] = useState(0);
  const [lufs, setLufs] = useState<number | null>(null);
  const [reduction, setReduction] = useState(0);
  const setMasterTarget = useStore((s) => s.setMasterTarget);
  const [measuring, setMeasuring] = useState(false);
  const bars = totalBars(DJ_TOOL);
  const cues = cuePoints(DJ_TOOL, project.bpm);

  const run = async (kind: ExportKind) => {
    setBusy(kind);
    setDone(null);
    setPct(0);
    try {
      const buffer = kind === 'djTool' ? await renderArrangement(project, DJ_TOOL, (f) => setPct(Math.round(f * 100))) : await renderLoop(project, 4);
      const name = exportFileName(project, kind);
      const audio = finishAudio(buffer, project);
      download(encodeExport(audio, project, kind), name);
      setDone(name);
      setLufs(audio.lufs);
      setReduction(audio.maxReductionDb);
    } catch (e) {
      alert(`Export failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const measure = async () => {
    setMeasuring(true);
    try {
      // 8 bars of the full Main section is enough for a stable integrated reading.
      const audio = finishAudio(await renderArrangement(project, [{ ...DJ_TOOL[2], bars: 8 }]), project);
      setLufs(audio.lufs);
      setReduction(audio.maxReductionDb);
    } finally {
      setMeasuring(false);
    }
  };
  const loud = lufs !== null && Number.isFinite(lufs) ? describeLoudness(lufs) : null;

  return (
    <section className="panel export">
      <h2>Make it DJ-ready</h2>
      <p className="muted">
        Your one-bar loop becomes a {bars}-bar DJ tool ({formatTime(bars * barDuration(project.bpm))}). Every section is a clean phrase of 8, 16 or 32
        bars. Intro and outro are drums only, so a DJ can blend it with any track.
      </p>
      <div className="arrangement" aria-label="Arrangement">
        {DJ_TOOL.map((s, i) => (
          <div
            key={s.name}
            className="section"
            style={{ flexGrow: s.bars, background: COLORS[s.name] }}
            title={`${s.name}: ${s.bars} bars. ${s.purpose}`}
          >
            <span className="sec-name">{s.name}</span>
            <span className="sec-meta">
              {s.bars} bars · {formatTime(cues[i].seconds)}
            </span>
          </div>
        ))}
      </div>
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
          <b>Format</b> WAV 24-bit / 44.1 kHz, peak −1 dBFS
        </li>
      </ul>
      <label className="field master-field">
        <span>Mastering (applies to exports)</span>
        <select
          value={project.masterTarget === null ? 'off' : String(project.masterTarget)}
          onChange={(e) => {
            setMasterTarget(e.target.value === 'off' ? null : Number(e.target.value));
            setLufs(null);
          }}
        >
          {MASTER_PRESETS.map((m) => (
            <option key={m.label} value={m.target === null ? 'off' : String(m.target)}>
              {m.label}
            </option>
          ))}
        </select>
        <em className="muted">{MASTER_PRESETS.find((m) => m.target === project.masterTarget)?.hint ?? ''}</em>
      </label>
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
            setDone(name);
          }}
        >
          Export MIDI (4 bars)
        </button>
        <button className="ghost" disabled={!!busy || measuring} onClick={() => void measure()}>
          {measuring ? 'Measuring…' : 'Check loudness'}
        </button>
        <button className="ghost" disabled={!!busy || player.playing} onClick={() => void previewBreak()}>
          Hear the break → drop
        </button>
      </div>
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
            <p className={`small ${reduction > 6 ? 'warn-text' : 'muted'}`}>
              The limiter turned the loudest moments down by up to {reduction.toFixed(1)} dB.{' '}
              {reduction > 6
                ? 'That is a lot: the kick may lose punch. Try a lower target, or make the loudest parts quieter in the mix.'
                : 'That is gentle, so your drums keep their punch.'}
            </p>
          )}
        </div>
      )}
      {done && (
        <p className="export-done">
          Saved <code>{done}</code>.{' '}
          {done.endsWith('.mid')
            ? 'Drag it into your DAW: drums use the standard General MIDI drum map, and bass and keys get their own tracks.'
            : 'BPM, key and section times are in its tags. Load it into Rekordbox, Serato or Mixxx and they should read the BPM and key straight away.'}
        </p>
      )}
    </section>
  );

  async function previewBreak() {
    // Render just the end of the Break into Main 2 so learners hear why the kick dropping out matters.
    const sections = [
      { ...DJ_TOOL[3], bars: 4 },
      { ...DJ_TOOL[4], bars: 4 },
    ];
    const buffer = await renderArrangement(project, sections);
    await player.audition((ctx, _out, t) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      // Already mastered in the render, so skip the live master chain.
      src.connect(ctx.destination);
      src.start(t);
    });
  }
}
