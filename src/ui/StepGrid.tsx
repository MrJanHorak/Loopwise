import type { MouseEvent } from 'react';
import { STEPS, TRACKS, type TrackId } from '../project/schema';
import { useStore } from '../project/store';
import { triggerDrum } from '../engine/voices';
import { bassFrequency } from '../engine/schedule';
import { triggerBass } from '../engine/voices';
import { player } from './usePlayer';
import { scheduleSampleStep } from '../engine/samples';

function audition(track: TrackId, step: number, velocity: number) {
  if (velocity <= 0 || player.playing) return;
  const { project } = useStore.getState();
  void player.audition((ctx, out, t) => {
    if (track === 'bass') triggerBass(ctx, out, t, velocity, bassFrequency(project.key), 0.25, project.sound);
    else if (track === 'sample') scheduleSampleStep(ctx, out, project, step, t);
    else triggerDrum(ctx, out, track, t, velocity, project.sound);
  });
}

export function StepGrid({ playStep: loopStep }: { playStep: number }) {
  const playStep = loopStep < 0 ? -1 : loopStep % STEPS;
  const pattern = useStore((s) => s.project.pattern);
  const mutes = useStore((s) => s.project.mutes);
  const highlight = useStore((s) => s.highlight);
  const toggleStep = useStore((s) => s.toggleStep);
  const cycleVelocity = useStore((s) => s.cycleVelocity);
  const toggleMute = useStore((s) => s.toggleMute);
  const sampler = useStore((s) => s.project.sampler);

  const isHighlighted = (track: TrackId, step: number) =>
    !!highlight?.some((h) => h.track === track && h.steps.includes(step));

  const onCell = (e: MouseEvent, track: TrackId, step: number) => {
    e.preventDefault();
    const v = e.type === 'contextmenu' || e.shiftKey ? cycleVelocity(track, step) : toggleStep(track, step);
    audition(track, step, v);
  };

  return (
    <div className="grid" role="grid" aria-label="Step sequencer">
      <div className="grid-row grid-head" role="row">
        <div className="track-label" />
        {Array.from({ length: STEPS }, (_, i) => (
          <div key={i} className={`step-num${i % 4 === 0 ? ' beat' : ''}${i === playStep ? ' now' : ''}`}>
            {i % 4 === 0 ? `${i / 4 + 1}` : '·'}
            <span className="sr-only">step {i + 1}</span>
          </div>
        ))}
      </div>
      {TRACKS.map((t) => (
        <div key={t.id} className={`grid-row${mutes[t.id] ? ' muted' : ''}`} role="row">
          <button
            className={`track-label ${t.kind}`}
            onClick={() => toggleMute(t.id)}
            title={t.id === 'sample' && !sampler.sampleId ? 'Nothing loaded yet: load a sample in Sound' : mutes[t.id] ? 'Unmute' : 'Mute'}
            aria-pressed={mutes[t.id]}
          >
            <span>
              {t.label}
              {t.id === 'sample' && !sampler.sampleId && <em className="track-empty"> · empty</em>}
            </span>
            <span className="mute-dot">{mutes[t.id] ? 'M' : ''}</span>
          </button>
          {pattern[t.id].map((v, i) => (
            <button
              key={i}
              role="gridcell"
              aria-label={`${t.label} step ${i + 1}${v > 0 ? `, velocity ${Math.round(v * 100)}%` : ', off'}${t.id === 'sample' && v > 0 && sampler.slices > 1 ? `, slice ${sampler.stepSlices[i] + 1}` : ''}`}
              aria-pressed={v > 0}
              className={[
                'cell',
                t.kind,
                v > 0 ? 'on' : '',
                Math.floor(i / 4) % 2 === 1 ? 'alt' : '',
                i === playStep ? 'now' : '',
                isHighlighted(t.id, i) ? 'hl' : '',
              ].join(' ')}
              style={v > 0 ? { opacity: 0.35 + 0.65 * v } : undefined}
              onClick={(e) => onCell(e, t.id, i)}
              onContextMenu={(e) => onCell(e, t.id, i)}
            >
              {t.id === 'sample' && v > 0 && sampler.slices > 1 && <span className="cell-slice">{sampler.stepSlices[i] + 1}</span>}
            </button>
          ))}
        </div>
      ))}
      <p className="grid-help">
        Click a cell to add or remove a hit. Right-click (or Shift-click) to change its volume. Click a track name to mute it. Space plays and stops.
      </p>
    </div>
  );
}
