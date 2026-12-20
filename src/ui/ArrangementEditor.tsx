import { useState } from 'react';
import { useStore } from '../project/store';
import { PART_IDS, type PartId } from '../project/schema';
import {
  cuePoints,
  describeSection,
  formatTime,
  MAX_BARS,
  MAX_SECTIONS,
  SECTION_BAR_OPTIONS,
  sectionKind,
  totalBars,
} from '../engine/arrangement';
import { barDuration } from '../engine/timing';
import { renderArrangement } from '../engine/render';
import { player } from './usePlayer';

const PART_LABELS: Record<PartId, string> = {
  kick: 'Kick',
  clap: 'Clap',
  snare: 'Snare',
  closedHat: 'Closed hat',
  openHat: 'Open hat',
  bass: 'Bass',
  keys: 'Chords',
  lead: 'Melody',
};

/** The DJ tool's sections: a clickable strip plus an editor for the selected section. */
export function ArrangementEditor() {
  const project = useStore((s) => s.project);
  const sectionHighlight = useStore((s) => s.sectionHighlight);
  const { updateSection, toggleSectionPart, duplicateSection, removeSection, moveSection, resetArrangement } = useStore.getState();
  const [selected, setSelected] = useState(0);
  const [previewing, setPreviewing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const arr = project.arrangement;
  const sel = Math.min(selected, arr.length - 1);
  const section = arr[sel];
  const cues = cuePoints(arr, project.bpm);
  const bars = totalBars(arr);

  const refuse = (ok: boolean, msg: string) => setNote(ok ? null : msg);

  async function previewInto() {
    // The last 4 bars before this section, then its first 4: the transition is what you need to hear.
    // A build-up before it is rendered whole so its sweep is at the right height, then mostly skipped.
    const prev = arr[sel - 1];
    const before = prev ? (prev.build ? prev : { ...prev, bars: Math.min(4, prev.bars) }) : null;
    const skip = prev?.build ? Math.max(0, prev.bars - 4) * barDuration(project.bpm) : 0;
    setPreviewing(true);
    try {
      const buffer = await renderArrangement(project, [...(before ? [before] : []), { ...section, bars: Math.min(4, section.bars) }]);
      await player.audition((ctx, _out, t) => {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        // The render already went through the master chain.
        src.connect(ctx.destination);
        src.start(t, skip);
      });
    } finally {
      setPreviewing(false);
    }
  }

  return (
    <div className="arr-editor">
      <div className="arrangement" role="listbox" aria-label="Arrangement sections">
        {arr.map((s, i) => (
          <button
            key={i}
            role="option"
            aria-selected={i === sel}
            className={`section kind-${sectionKind(s)}${i === sel ? ' selected' : ''}${sectionHighlight?.includes(i) ? ' hl' : ''}`}
            style={{ flexGrow: s.bars }}
            title={`${s.name}: ${s.bars} bars. ${s.purpose ?? describeSection(s)}`}
            onClick={() => {
              setSelected(i);
              setNote(null);
            }}
          >
            <span className="sec-name">{s.name}</span>
            <span className="sec-meta">
              {s.bars} bars · {formatTime(cues[i].seconds)}
            </span>
          </button>
        ))}
      </div>
      <p className="muted small">
        {arr.length} sections · {bars} bars · {formatTime(bars * barDuration(project.bpm))}. Click a section to edit it.
      </p>

      {section && (
        <div className="sec-edit">
          <div className="sec-row">
            <label className="field">
              <span>Name</span>
              <input value={section.name} maxLength={24} onChange={(e) => updateSection(sel, { name: e.target.value })} />
            </label>
            <label className="field">
              <span>Length</span>
              <select
                value={section.bars}
                onChange={(e) => refuse(updateSection(sel, { bars: Number(e.target.value) }), `A DJ tool can be at most ${MAX_BARS} bars.`)}
              >
                {[...new Set([...SECTION_BAR_OPTIONS, section.bars])].sort((a, b) => a - b).map((b) => (
                  <option key={b} value={b}>
                    {b} bars
                  </option>
                ))}
              </select>
            </label>
            <label className="check">
              <input type="checkbox" checked={!!section.build} onChange={(e) => updateSection(sel, { build: e.target.checked })} />
              Build-up (snare roll + riser)
            </label>
          </div>
          <div className="part-chips" role="group" aria-label={`Parts playing in ${section.name}`}>
            {PART_IDS.map((id) => {
              const on = section.tracks.includes(id);
              return (
                <button
                  key={id}
                  className={`chip${on ? ' on' : ''}`}
                  aria-pressed={on}
                  onClick={() => toggleSectionPart(sel, id)}
                >
                  {PART_LABELS[id]}
                </button>
              );
            })}
          </div>
          <p className="sec-purpose">{section.purpose ?? describeSection(section)}</p>
          <div className="sec-actions">
            <button className="ghost small" disabled={sel === 0} onClick={() => (moveSection(sel, -1), setSelected(sel - 1))} aria-label="Move section earlier">
              ← Move
            </button>
            <button
              className="ghost small"
              disabled={sel === arr.length - 1}
              onClick={() => (moveSection(sel, 1), setSelected(sel + 1))}
              aria-label="Move section later"
            >
              Move →
            </button>
            <button
              className="ghost small"
              onClick={() => {
                const ok = duplicateSection(sel);
                refuse(ok, `There is room for at most ${MAX_SECTIONS} sections and ${MAX_BARS} bars.`);
                if (ok) setSelected(sel + 1);
              }}
            >
              Duplicate
            </button>
            <button className="ghost small" disabled={arr.length <= 1} onClick={() => removeSection(sel)}>
              Delete
            </button>
            <button className="small" disabled={previewing || player.playing} onClick={() => void previewInto()}>
              {previewing ? 'Rendering…' : sel === 0 ? 'Hear this section' : 'Hear the way in'}
            </button>
            <button
              className="ghost small"
              onClick={() => confirm('Replace your arrangement with the DJ tool template?') && (resetArrangement(), setSelected(0))}
            >
              Reset to template
            </button>
          </div>
          {note && <p className="small warn-text">{note}</p>}
        </div>
      )}
    </div>
  );
}
