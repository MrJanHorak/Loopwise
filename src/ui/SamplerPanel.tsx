import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isPackId, PACK, PACK_GROUPS, packIdOf, packSound, tuneToKey, type PackGroup } from '../engine/pack';
import { getSample, onSamplesChanged, triggerSample } from '../engine/samples';
import { inOrder, PITCH_RANGE, sliceBounds, SLICE_OPTIONS, type Sampler } from '../project/sampler';
import { hitSteps, STEPS } from '../project/schema';
import { useStore } from '../project/store';
import { NOTE_NAMES } from '../music/keys';
import { ensureSample, loadPackSound, loadSampleFile, resampleMusic } from './sampleLoader';
import { player } from './usePlayer';

const fmt = (s: number) => `${s.toFixed(2)} s`;

function hearSlice(buffer: AudioBuffer, s: Sampler, index: number | null) {
  const { offset, length } = index === null ? { offset: s.start, length: s.end - s.start } : sliceBounds(s, index);
  void player.audition((ctx, out, t) => triggerSample(ctx, out, buffer, t, 1, offset, length, s.pitch));
}

/** The built-in pack, by group. Picking a sound loads it and plays it. */
function PackPicker({ busy, pick }: { busy: string | null; pick: (id: string) => void }) {
  const [group, setGroup] = useState<PackGroup>('Drums');
  const current = useStore((st) => st.project.sampler.sampleId);
  return (
    <details className="pack" open={!current}>
      <summary>
        <b>Loopwise sound pack</b> <span className="muted small">· {PACK.length} sounds made in code, free to use in your releases (CC0)</span>
      </summary>
      <div className="seg pack-groups" role="group" aria-label="Sound groups">
        {PACK_GROUPS.map((g) => (
          <button key={g} className={g === group ? 'on' : ''} aria-pressed={g === group} onClick={() => setGroup(g)}>
            {g}
          </button>
        ))}
      </div>
      <div className="pack-sounds">
        {PACK.filter((p) => p.group === group).map((p) => (
          <button
            key={p.id}
            className={`pack-sound${current === `pack:${p.id}` ? ' on' : ''}`}
            disabled={!!busy}
            onClick={() => pick(p.id)}
            title={p.tonal ? 'Tuned to your key when loaded' : undefined}
          >
            {p.name}
            {p.tonal && <span className="pack-tonal" aria-label="(follows the key)"> ♪</span>}
          </button>
        ))}
      </div>
      {group === 'Tonal' && <p className="muted small">♪ Pitched sounds load tuned to your key. Put them on the Sample row and set Pitch to play other notes.</p>}
    </details>
  );
}

/** The whole sample, the region that plays, and where it is chopped. */
function Waveform({ buffer, s }: { buffer: AudioBuffer; s: Sampler }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const w = (c.width = c.clientWidth * devicePixelRatio);
    const h = (c.height = c.clientHeight * devicePixelRatio);
    const g = c.getContext('2d')!;
    const css = getComputedStyle(c);
    g.clearRect(0, 0, w, h);
    const x = (sec: number) => (sec / buffer.duration) * w;
    g.fillStyle = css.getPropertyValue('--region') || 'rgba(255,209,102,0.12)';
    g.fillRect(x(s.start), 0, x(s.end) - x(s.start), h);
    // Peaks: the loudest sample in each pixel column, both channels together.
    const chans = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
    const per = Math.max(1, Math.floor(buffer.length / w));
    g.fillStyle = css.getPropertyValue('--wave') || '#9aa3b2';
    for (let px = 0; px < w; px++) {
      let peak = 0;
      const from = px * per;
      for (let i = from; i < from + per && i < buffer.length; i += 4) for (const ch of chans) peak = Math.max(peak, Math.abs(ch[i]));
      const bar = Math.max(1, peak * h * 0.95);
      g.fillRect(px, (h - bar) / 2, 1, bar);
    }
    g.fillStyle = css.getPropertyValue('--slice') || '#ffd166';
    for (let i = 0; i <= s.slices; i++) g.fillRect(Math.round(x(s.start + ((s.end - s.start) * i) / s.slices)) - 1, 0, 2, h);
  }, [buffer, s.start, s.end, s.slices]);
  return <canvas ref={canvas} className="waveform" aria-label={`Waveform of ${s.name}`} role="img" />;
}

export function SamplerPanel() {
  const s = useStore((st) => st.project.sampler);
  const row = useStore((st) => st.project.pattern.sample);
  const muted = useStore((st) => st.project.mutes.sample);
  const { setSampler, cycleSlice, setView } = useStore.getState();
  const buffer = useSyncExternalStore(onSamplesChanged, () => getSample(s.sampleId));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  // A saved project only names its sample: fetch it from this browser's store.
  useEffect(() => {
    let live = true;
    setMissing(false);
    void ensureSample(s.sampleId).then((ok) => live && setMissing(!ok));
    return () => {
      live = false;
    };
  }, [s.sampleId]);

  const act = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  const hits = hitSteps(row);
  const tonic = useStore((st) => st.project.key.tonic);
  const pack = isPackId(s.sampleId) ? packSound(packIdOf(s.sampleId)) : undefined;
  const inKey = tuneToKey(tonic);
  const pickPack = (id: string) =>
    void act('pack', async () => {
      await loadPackSound(id);
      const st = useStore.getState().project.sampler;
      const b = getSample(st.sampleId);
      if (b) hearSlice(b, st, null);
    });

  const sources = (
    <div className="sampler-sources">
      <button className={s.sampleId ? 'small' : 'primary'} disabled={!!busy} onClick={() => file.current?.click()}>
        {busy === 'file' ? 'Loading…' : s.sampleId ? 'Load another file…' : 'Load a sample…'}
      </button>
      <button className="small" disabled={!!busy} onClick={() => void act('resample', resampleMusic)} title="Render your chords and melody and chop them up">
        {busy === 'resample' ? 'Rendering…' : 'Resample my chords & melody'}
      </button>
      <input
        ref={file}
        type="file"
        accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aif,.aiff"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void act('file', () => loadSampleFile(f));
        }}
      />
    </div>
  );

  return (
    <section className="panel sampler">
      <div className="panel-head">
        <h2>Sampler</h2>
        {s.sampleId && (
          <button className="ghost small" onClick={() => setSampler({ sampleId: null, name: '', duration: 0, start: 0, end: 0, slices: 1, stepSlices: inOrder(1), pitch: 0 })}>
            Remove
          </button>
        )}
      </div>
      <p className="muted small">
        Plays a sample from the <b>Sample</b> row in Beat. Pick a sound from the pack, load a file (it stays in this browser and is never uploaded),
        or resample your own chords and melody. <b>Chop</b> it into slices and choose which slice each step plays: the same notes in a new order become a new idea.
      </p>
      {sources}
      <PackPicker busy={busy} pick={pickPack} />
      {error && <p className="warn-text">{error}</p>}

      {s.sampleId && !buffer && (
        <p className="warn-text">
          {missing ? `This project's sample (${s.name}) isn't in this browser. Load the file again to hear it.` : 'Loading the sample…'}
        </p>
      )}

      {s.sampleId && buffer && (
        <>
          <div className="sampler-name">
            <b>{s.name}</b> <span className="muted">· {fmt(s.duration)}</span>
          </div>
          <Waveform buffer={buffer} s={s} />
          <div className="sampler-controls">
            <label className="field">
              <span>Start {fmt(s.start)}</span>
              <input type="range" min={0} max={s.duration} step={0.005} value={s.start} onChange={(e) => setSampler({ start: Math.min(Number(e.target.value), s.end - 0.02) })} />
            </label>
            <label className="field">
              <span>End {fmt(s.end)}</span>
              <input type="range" min={0} max={s.duration} step={0.005} value={s.end} onChange={(e) => setSampler({ end: Math.max(Number(e.target.value), s.start + 0.02) })} />
            </label>
            <label className="field">
              <span>
                Pitch {s.pitch > 0 ? '+' : ''}
                {s.pitch} st
              </span>
              <input
                type="range"
                min={PITCH_RANGE.min}
                max={PITCH_RANGE.max}
                step={1}
                value={s.pitch}
                onChange={(e) => setSampler({ pitch: Number(e.target.value) })}
                onDoubleClick={() => setSampler({ pitch: 0 })}
              />
            </label>
            <div className="field">
              <span>Chop</span>
              <div className="seg" role="group" aria-label="Slices">
                {SLICE_OPTIONS.map((n) => (
                  <button key={n} className={s.slices === n ? 'on' : ''} aria-pressed={s.slices === n} onClick={() => setSampler({ slices: n, stepSlices: inOrder(n) })}>
                    {n === 1 ? 'Off' : n}
                  </button>
                ))}
              </div>
            </div>
            <button className="small" onClick={() => hearSlice(buffer, s, null)}>
              ▶ Hear it
            </button>
            {pack?.tonal && s.pitch !== inKey && (
              <button className="small" onClick={() => setSampler({ pitch: inKey })} title="Move it to the key's root note">
                Tune to {NOTE_NAMES[tonic]}
              </button>
            )}
          </div>

          {s.slices > 1 && (
            <>
              <h3 className="sampler-sub">Slices</h3>
              <div className="slice-pads" role="group" aria-label="Hear a slice">
                {Array.from({ length: s.slices }, (_, i) => (
                  <button key={i} className="slice-pad" onClick={() => hearSlice(buffer, s, i)} aria-label={`Hear slice ${i + 1}`}>
                    {i + 1}
                  </button>
                ))}
              </div>
              <h3 className="sampler-sub">Which slice each step plays</h3>
              <div className="step-slices" role="group" aria-label="Slice per step">
                {Array.from({ length: STEPS }, (_, i) => (
                  <button
                    key={i}
                    className={`step-slice${row[i] > 0 ? ' hit' : ''}${i % 4 === 0 ? ' beat' : ''}`}
                    aria-label={`Step ${i + 1} plays slice ${s.stepSlices[i] + 1}${row[i] > 0 ? '' : ' (no hit)'}`}
                    title="Click for the next slice, right-click for the previous one"
                    onClick={() => {
                      cycleSlice(i, 1);
                      hearSlice(buffer, useStore.getState().project.sampler, useStore.getState().project.sampler.stepSlices[i]);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      cycleSlice(i, -1);
                    }}
                  >
                    <span className="step-slice-n">{i + 1}</span>
                    {s.stepSlices[i] + 1}
                  </button>
                ))}
              </div>
              <p className="muted small">
                Bright steps have a hit on the Sample row. Each hit plays until the next one, so a slice can ring on into empty steps.{' '}
                <button className="link small" onClick={() => setSampler({ stepSlices: inOrder(s.slices) })}>
                  Back in order
                </button>
              </p>
            </>
          )}

          {!pack && (
            <p className="muted small clearance">
              {s.name.startsWith('Resampled')
                ? 'This is your own music, so it is yours to release.'
                : "Sampling someone else's record? You need the rights holder's permission (a sample clearance) before you release a track that uses it. Your own recordings, resamples and the Loopwise pack are free to use."}
            </p>
          )}

          {(hits.length === 0 || muted) && (
            <p className="hint">
              {muted ? 'The Sample row is muted.' : 'Nothing plays it yet: add hits on the Sample row.'}{' '}
              <button className="link small" onClick={() => setView('beat')}>
                Go to Beat →
              </button>
            </p>
          )}
        </>
      )}
    </section>
  );
}
