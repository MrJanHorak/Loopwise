import { useEffect, useState } from 'react';
import { useFreshFinish, useStore } from '../project/store';
import { MASTER_PRESETS, SQUASH_DB } from '../export/master';
import { describeLoudness } from '../coach/loudness';
import { BANDS, loudestWindow, measureMix, type MixMeasurement } from '../coach/spectrum';
import { finishKey } from '../coach/finish';
import { measureProject, measureReference } from '../engine/measure';
import { getStyle } from '../styles';
import type { PcmSource } from '../export/wav';
import { abContext, abPlaying, playAB, stopAB, switchAB } from './abPlayer';

// The audio itself stays here (not in the saved project): only measurements go in the store.
let mine: PcmSource | null = null;
let ref: PcmSource | null = null;

/** Bars run from -40 dB (empty) to 0 dB (all the energy). */
const width = (db: number) => `${Math.max(0, Math.min(100, ((db + 40) / 40) * 100))}%`;
const fmt = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '–');

function lowEnd(m: MixMeasurement) {
  if (m.lowCorrelation < 0.5) return { text: 'Phase problem', warn: true };
  if (m.lowSideDb > -15) return { text: 'Wide (should be mono)', warn: true };
  return { text: 'Mono', warn: false };
}

function Readout({ m, title }: { m: MixMeasurement; title: string }) {
  const low = lowEnd(m);
  return (
    <div className="readout">
      <h3>{title}</h3>
      <dl>
        <dt title="How loud it feels, as streaming services and DJ software measure it">Loudness</dt>
        <dd>{fmt(m.lufs)} LUFS</dd>
        <dt title="The highest peak including between samples. Over -1 dBTP can distort after MP3 conversion">True peak</dt>
        <dd className={m.truePeakDb > -0.95 ? 'warn-text' : ''}>{fmt(m.truePeakDb)} dBTP</dd>
        <dt title="Peak-to-loudness ratio. Under about 7 dB sounds squashed; 9-12 is punchy club music">Punch (PLR)</dt>
        <dd className={m.plr < 7 ? 'warn-text' : ''}>{fmt(m.plr)} dB</dd>
        <dt title="Below 150 Hz everything should be in the centre, so it hits equally on every club speaker">Low end</dt>
        <dd className={low.warn ? 'warn-text' : ''}>{low.text}</dd>
      </dl>
    </div>
  );
}

export function FinishPanel() {
  const project = useStore((s) => s.project);
  const finish = useStore((s) => s.finish);
  const reference = useStore((s) => s.reference);
  const { setFinish, setReference, setMasterTarget } = useStore.getState();
  const fresh = useFreshFinish();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ab, setAb] = useState<{ playing: boolean; which: 0 | 1; match: boolean }>({ playing: false, which: 0, match: true });
  const report = finish?.report ?? null;
  const loud = report && Number.isFinite(report.lufs) ? describeLoudness(report.lufs) : null;
  const style = getStyle(project.styleId);

  // A new lesson or a cleared reference drops the audio we kept for A/B.
  useEffect(() => {
    if (!reference) ref = null;
    if (!finish) mine = null;
    if ((!reference || !finish) && abPlaying()) stopAB();
  }, [reference, finish]);
  useEffect(() => () => stopAB(), []);

  const measure = async () => {
    setBusy('measure');
    setError(null);
    try {
      const p = useStore.getState().project;
      const r = await measureProject(p);
      mine = r.audio;
      setFinish({ key: finishKey(p), report: r.report });
      if (abPlaying()) stopAB();
    } catch (e) {
      setError(`Measuring failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const loadFile = async (file: File) => {
    setBusy('reference');
    setError(null);
    try {
      // Decoded in this browser tab; the file never leaves your computer.
      const decoded = await abContext().decodeAudioData(await file.arrayBuffer());
      await new Promise((r) => setTimeout(r, 0));
      const win = loudestWindow(decoded, 30);
      ref = win;
      setReference({ name: file.name, report: measureMix(win) });
    } catch {
      setError(`Could not read "${file.name}". Try a WAV, MP3, AAC or FLAC file.`);
    } finally {
      setBusy(null);
    }
  };

  const loadBuiltIn = async () => {
    setBusy('reference');
    setError(null);
    try {
      const r = await measureReference(project.styleId);
      ref = r.audio;
      setReference({ name: `Loopwise ${style.name} reference`, report: r.report });
    } finally {
      setBusy(null);
    }
  };

  const levels = (match: boolean): [number, number] => {
    if (!match || !report || !reference) return [1, 1];
    const quieter = Math.min(report.lufs, reference.report.lufs);
    return [Math.pow(10, (quieter - report.lufs) / 20), Math.pow(10, (quieter - reference.report.lufs) / 20)];
  };

  const toggleAB = async () => {
    if (ab.playing) return stopAB();
    if (!mine || !ref) return;
    window.dispatchEvent(new Event('loopwise:stop-loop'));
    await playAB(mine, ref, levels(ab.match), ab.which, () => setAb((s) => ({ ...s, playing: false })));
    setAb((s) => ({ ...s, playing: true }));
  };

  const flip = (which: 0 | 1) => {
    setAb((s) => ({ ...s, which }));
    switchAB(which);
  };

  const setMatch = (match: boolean) => {
    setAb((s) => ({ ...s, match }));
    switchAB(ab.which, levels(match));
  };

  return (
    <section className="panel finish-panel">
      <div className="panel-head">
        <h2>Finish &amp; compare</h2>
      </div>
      <p className="muted small">
        Measure the drop as it will be exported: loudness, peaks, low end and how the energy spreads from sub to air. Then compare it with a
        track you trust.
      </p>
      <div className="finish-controls">
        <label className="field master-field">
          <span>Mastering (applies to exports)</span>
          <select
            value={project.masterTarget === null ? 'off' : String(project.masterTarget)}
            onChange={(e) => setMasterTarget(e.target.value === 'off' ? null : Number(e.target.value))}
          >
            {MASTER_PRESETS.map((m) => (
              <option key={m.label} value={m.target === null ? 'off' : String(m.target)}>
                {m.label}
              </option>
            ))}
          </select>
          <em className="muted">{MASTER_PRESETS.find((m) => m.target === project.masterTarget)?.hint ?? ''}</em>
        </label>
        <button className="primary" disabled={!!busy} onClick={() => void measure()}>
          {busy === 'measure' ? 'Measuring…' : report ? 'Measure again' : 'Measure'}
        </button>
        {report && !fresh && <span className="stale">Changed since the last measurement</span>}
      </div>
      {error && <p className="warn-text small">{error}</p>}

      {report && (
        <>
          <div className="loudness">
            <div className="lufs">
              <b>{loud ? `${report.lufs.toFixed(1)} LUFS` : 'Silent'}</b>
              {loud && <span>{loud.label}</span>}
            </div>
            <p className="muted small">{loud ? loud.advice : 'Nothing to measure yet. Add some hits first.'}</p>
            {report.masterTarget !== null && loud && (
              <p className={`small ${report.maxReductionDb > SQUASH_DB || !report.targetReached ? 'warn-text' : 'muted'}`}>
                {report.targetReached
                  ? `The limiter turned the loudest moments down by up to ${report.maxReductionDb.toFixed(1)} dB. `
                  : `Mastering stopped at ${report.lufs.toFixed(1)} LUFS, short of ${report.masterTarget}: getting there needed more than 9 dB of limiting. `}
                {report.maxReductionDb > SQUASH_DB || !report.targetReached
                  ? `The drums lose punch past about ${SQUASH_DB} dB.`
                  : 'That is gentle, so your drums keep their punch.'}
              </p>
            )}
          </div>

          <div className="readouts">
            <Readout m={report} title="Your track" />
            {reference && <Readout m={reference.report} title={reference.name} />}
          </div>

          <div className="bands" role="table" aria-label="Tonal balance">
            {BANDS.map((b, i) => {
              const yours = report.bands[i];
              const theirs = reference?.report.bands[i];
              const diff = theirs !== undefined && Number.isFinite(yours) && Number.isFinite(theirs) ? yours - theirs : null;
              return (
                <div className="band" role="row" key={b.id} title={`${b.lo}–${b.hi} Hz: ${b.what}`}>
                  <span className="band-label" role="rowheader">
                    {b.label}
                    <em>
                      {b.lo >= 1000 ? `${b.lo / 1000}k` : b.lo}–{b.hi >= 1000 ? `${b.hi / 1000}k` : b.hi}
                    </em>
                  </span>
                  <span className="band-bars" role="cell">
                    <span className="bar mine" style={{ width: width(yours) }} />
                    {theirs !== undefined && <span className="bar ref" style={{ width: width(theirs) }} />}
                  </span>
                  <span className="band-val" role="cell">
                    {fmt(yours)} dB
                    {diff !== null && Math.abs(diff) >= 3 && (
                      <b className="warn-text">
                        {' '}
                        {diff > 0 ? '+' : ''}
                        {diff.toFixed(0)}
                      </b>
                    )}
                  </span>
                </div>
              );
            })}
            <p className="muted small">
              Each bar is that range's share of the energy. Dance music is bottom-heavy: sub and bass usually carry most of it.
              {reference && ' Orange is yours, blue the reference; a number shows where they differ by 3 dB or more.'}
            </p>
          </div>
        </>
      )}

      <div className="reference">
        <h3>Reference track</h3>
        <p className="muted small">
          Pick a finished track in the same style. It is analysed here in your browser and never uploaded. Loopwise looks at its loudest 30
          seconds.
        </p>
        <div className="export-actions">
          <label className={`button-like${busy ? ' disabled' : ''}`}>
            {busy === 'reference' ? 'Analysing…' : 'Load a track…'}
            <input
              type="file"
              accept="audio/*"
              disabled={!!busy}
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void loadFile(f);
              }}
            />
          </label>
          <button className="ghost" disabled={!!busy} onClick={() => void loadBuiltIn()}>
            Use the built-in {style.name} reference
          </button>
          {reference && (
            <button className="ghost small" onClick={() => setReference(null)}>
              Remove
            </button>
          )}
        </div>
        {reference && (
          <div className="ab">
            <button disabled={!report || !mine || !ref} onClick={() => void toggleAB()}>
              {ab.playing ? '■ Stop A/B' : '▶ Play A/B'}
            </button>
            <div className="seg" role="group" aria-label="Which one you hear">
              <button className={ab.which === 0 ? 'on' : ''} onClick={() => flip(0)}>
                A: yours
              </button>
              <button className={ab.which === 1 ? 'on' : ''} onClick={() => flip(1)}>
                B: reference
              </button>
            </div>
            <label className="check-label">
              <input type="checkbox" checked={ab.match} onChange={(e) => setMatch(e.target.checked)} /> Match levels
            </label>
            <p className="muted small">
              {!report
                ? 'Measure your track first.'
                : ab.match
                ? `The louder one is turned down to match (${fmt(Math.abs(report.lufs - reference.report.lufs))} dB apart). Louder always sounds better for a moment, so compare at the same level.`
                : 'Levels not matched: the louder one will sound "better" whether it is or not.'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
