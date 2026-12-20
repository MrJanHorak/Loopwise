import { useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { chordGroups, diatonicChords, inKey, nameChord, type ChordSize, type DiatonicChord } from '../music/chords';
import { midiToFrequency, spell } from '../music/keys';
import { HARMONY_BAR_OPTIONS, STEPS, type Note, type NotePart } from '../project/schema';
import { useStore } from '../project/store';
import { getStyle } from '../styles';
import { triggerKeys, triggerLead } from '../engine/voices';
import { player } from './usePlayer';
import { dragResult } from '../music/noteDrag';

const LOW = 48; // C3
const HIGH = 84; // C6: room for 9th chords and for melodies an octave above them
const PITCHES = Array.from({ length: HIGH - LOW + 1 }, (_, i) => HIGH - i);
const LENGTHS = [
  { steps: 1, label: '1/16' },
  { steps: 2, label: '1/8' },
  { steps: 4, label: '1 beat' },
  { steps: 8, label: '½ bar' },
  { steps: 16, label: '1 bar' },
];
const SIZES: { size: ChordSize; label: string }[] = [
  { size: 3, label: 'Triads' },
  { size: 4, label: '7ths' },
  { size: 5, label: '9ths' },
];

function audition(pitches: number[], part: NotePart = 'keys') {
  if (player.playing) return;
  void player.audition((ctx, out, t) => {
    const sound = useStore.getState().project.sound;
    for (const p of pitches) (part === 'keys' ? triggerKeys : triggerLead)(ctx, out, t, midiToFrequency(p), 0.8, part === 'keys' ? 0.6 : 0.25, sound);
  });
}

/** A note being dragged: which notes move, and by how much so far. */
interface Drag {
  mode: 'move' | 'resize';
  /** The note under the pointer. */
  grab: Note;
  /** Notes that move or resize together (a whole chord, or just the grabbed note). */
  group: Note[];
  x: number;
  y: number;
  dStep: number;
  dPitch: number;
  dLen: number;
  moved: boolean;
}

const noteName = (p: number, key?: Parameters<typeof spell>[1]) => `${spell(p % 12, key)}${Math.floor(p / 12) - 1}`;

export function PianoRoll({ playStep }: { playStep: number }) {
  const project = useStore((s) => s.project);
  const highlight = useStore((s) => s.highlight);
  const { addNote, removeNote, replaceNotes, stampChord, setHarmonyBars, clearNotes, toggleMute } = useStore.getState();
  const [drag, setDrag] = useState<Drag | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<ChordSize>(4);
  const [armed, setArmed] = useState<number | null>(0); // palette degree, or null for single notes
  const [length, setLength] = useState(16);
  const [part, setPart] = useState<NotePart>('keys');
  const melody = part === 'lead';
  const editNotes = melody ? project.lead : project.notes;
  const ghostNotes = melody ? project.notes : project.lead;
  const style = getStyle(project.styleId);

  const cols = project.harmonyBars * STEPS;
  const chords = useMemo(() => diatonicChords(project.key, size), [project.key, size]);
  const groups = useMemo(() => chordGroups(project.notes), [project.notes]);
  const keyHl = new Set(highlight?.filter((h) => h.track === part).flatMap((h) => h.steps) ?? []);
  // Melodies are written one note at a time, so the chord palette only applies to the Chords part.
  const armedChord: DiatonicChord | null = melody || armed === null ? null : chords[armed];

  const place = (step: number, pitch: number) => {
    const len = Math.min(length, cols - step);
    if (armedChord) {
      stampChord(step, armedChord.pitches, len);
      audition(armedChord.pitches);
    } else {
      addNote({ step, pitch, length: len, velocity: melody ? 0.9 : 0.8 }, part);
      audition([pitch], part);
    }
  };

  const hlKey = [...keyHl].join(',');
  // The grid is ~1,800 cells: rebuild it only when something it shows changes, not on every playhead tick.
  const grid = useMemo(
    () =>
      PITCHES.map((p) => (
        <div key={p} className={`roll-row${inKey(p, project.key) ? '' : ' out'}`}>
          {Array.from({ length: cols }, (_, i) => (
            <button
              key={i}
              tabIndex={-1}
              aria-label={`${noteName(p)} at step ${i + 1}`}
              className={['roll-cell', i % STEPS === 0 ? 'bar' : i % 4 === 0 ? 'beat' : '', keyHl.has(i) ? 'hl' : ''].join(' ')}
              onClick={() => place(i, p)}
            />
          ))}
        </div>
      )),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cols, project.key, hlKey, armedChord, length, part],
  );

  const onNote = (e: MouseEvent, step: number, pitch: number) => {
    e.stopPropagation();
    e.preventDefault();
    removeNote(step, pitch, part);
  };

  // Drag a note to move it, drag its right edge to resize it, or click it to delete it.
  const onNoteDown = (e: PointerEvent<HTMLButtonElement>, n: Note) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.getBoundingClientRect();
    const resize = e.clientX > box.right - Math.min(6, box.width * 0.4);
    // In Chords, timing and length belong to the whole chord: every note that starts with this one.
    const group = part === 'keys' ? editNotes.filter((x) => x.step === n.step && x.length === n.length) : [n];
    setDrag({ mode: resize ? 'resize' : 'move', grab: n, group, x: e.clientX, y: e.clientY, dStep: 0, dPitch: 0, dLen: 0, moved: false });
  };
  const onNoteMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag || !gridRef.current) return;
    const box = gridRef.current.getBoundingClientRect();
    const dCols = Math.round((e.clientX - drag.x) / (box.width / cols));
    const dRows = Math.round((e.clientY - drag.y) / (box.height / PITCHES.length));
    const moved = drag.moved || Math.abs(e.clientX - drag.x) > 3 || Math.abs(e.clientY - drag.y) > 3;
    const next =
      drag.mode === 'resize' ? { ...drag, dLen: dCols, moved } : { ...drag, dStep: dCols, dPitch: -dRows, moved };
    if (next.dPitch !== drag.dPitch) {
      audition([Math.max(LOW, Math.min(HIGH, drag.grab.pitch + next.dPitch))], part);
    }
    if (next.dStep !== drag.dStep || next.dPitch !== drag.dPitch || next.dLen !== drag.dLen || next.moved !== drag.moved) setDrag(next);
  };
  const onNoteUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    e.stopPropagation();
    if (!drag.moved) removeNote(drag.grab.step, drag.grab.pitch, part);
    else if (drag.dStep || drag.dPitch || drag.dLen) replaceNotes(part, drag.group, dragResult(drag, cols, LOW, HIGH));
    setDrag(null);
  };
  // While dragging, show the group where it would land.
  const dragKeys = new Set(drag?.group.map((n) => `${n.step}-${n.pitch}`) ?? []);
  const shown = drag ? [...editNotes.filter((n) => !dragKeys.has(`${n.step}-${n.pitch}`)), ...dragResult(drag, cols, LOW, HIGH)] : editNotes;

  return (
    <section className="panel piano">
      <div className="panel-head">
        <div className="seg part-switch" role="group" aria-label="Part to edit">
          {(['keys', 'lead'] as const).map((pt) => (
            <button
              key={pt}
              className={part === pt ? 'on' : ''}
              aria-pressed={part === pt}
              onClick={() => {
                setPart(pt);
                setLength(pt === 'lead' ? 2 : 16);
              }}
            >
              {pt === 'keys' ? 'Chords' : 'Melody'}
            </button>
          ))}
        </div>
        <div className="piano-actions">
          <label className="field inline">
            <span>Loop</span>
            <select value={project.harmonyBars} onChange={(e) => setHarmonyBars(Number(e.target.value))}>
              {HARMONY_BAR_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b} bar{b > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field inline">
            <span>Length</span>
            <select value={length} onChange={(e) => setLength(Number(e.target.value))}>
              {LENGTHS.map((l) => (
                <option key={l.steps} value={l.steps}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <button className="ghost small" aria-pressed={project.mutes[part]} onClick={() => toggleMute(part)}>
            {project.mutes[part] ? 'Unmute' : 'Mute'} {melody ? 'melody' : 'chords'}
          </button>
          <button
            className="ghost small"
            onClick={() => editNotes.length && confirm(`Remove every ${melody ? 'melody note' : 'chord'}?`) && clearNotes(part)}
          >
            Clear
          </button>
        </div>
      </div>

      {!melody && (
      <div className="palette" role="toolbar" aria-label="Chord palette">
        <div className="seg" role="group" aria-label="Chord size">
          {SIZES.map((s) => (
            <button key={s.size} className={size === s.size ? 'on' : ''} aria-pressed={size === s.size} onClick={() => setSize(s.size)}>
              {s.label}
            </button>
          ))}
        </div>
        {chords.map((c, i) => (
          <button
            key={c.degree}
            className={`chord-btn${armed === i ? ' on' : ''}`}
            aria-pressed={armed === i}
            title={`Click, then click the grid to place ${c.name}`}
            onClick={() => {
              setArmed(i);
              audition(c.pitches);
            }}
          >
            <span className="numeral">{c.numeral}</span>
            <span>{c.name}</span>
          </button>
        ))}
        <button className={`chord-btn single${armed === null ? ' on' : ''}`} aria-pressed={armed === null} onClick={() => setArmed(null)}>
          <span className="numeral">♪</span>
          <span>Single notes</span>
        </button>
      </div>
      )}
      <p className="muted small piano-help">
        {melody ? (
          <>
            Click to place melody notes. Chords show faintly behind, so you can aim for their notes. Darker rows are outside the key. Short notes
            (1/8) with gaps make the catchiest hooks.
          </>
        ) : armedChord ? (
          <>
            Click a column to place <b>{armedChord.name}</b>. Every chord on the palette is built from your key, so they all fit together.
          </>
        ) : (
          <>Click a row to place a single note. Darker rows are outside the key.</>
        )}{' '}
        Drag a note to move it, drag its right edge to change its length, click it to delete it.{!melody && ' Moving a chord left or right moves all its notes. The sub bass follows the lowest note of each chord.'}
        {!melody && style.harmony && (
          <>
            {' '}
            <b>{style.name} tip:</b> try {style.harmony.progression}.
          </>
        )}
      </p>

      <div className="roll-scroll">
        <div className="roll" style={{ ['--cols' as string]: cols }}>
          <div className="roll-labels">
            <div className="chord-names-spacer" />
            {PITCHES.map((p) => (
              <div key={p} className={`pitch-label${inKey(p, project.key) ? '' : ' out'}${p % 12 === project.key.tonic ? ' root' : ''}`}>
                {p % 12 === 0 || p % 12 === project.key.tonic ? noteName(p, project.key) : ''}
              </div>
            ))}
          </div>
          <div className="roll-body">
            <div className="chord-names">
              {groups.map((g) => (
                <span key={g.step} style={{ left: `${(g.step / cols) * 100}%` }}>
                  {nameChord(g.pitches, project.key)}
                </span>
              ))}
            </div>
            <div className="roll-grid" ref={gridRef}>
              {grid}
              {playStep >= 0 && <div className="roll-playhead" style={{ left: `${(playStep / cols) * 100}%`, width: `${100 / cols}%` }} />}
              {ghostNotes
                .filter((n) => n.pitch >= LOW && n.pitch <= HIGH)
                .map((n) => (
                  <div
                    key={`ghost-${n.step}-${n.pitch}`}
                    className={`roll-note ghost ${melody ? 'keys' : 'lead'}`}
                    aria-hidden
                    style={{
                      left: `${(n.step / cols) * 100}%`,
                      width: `${(n.length / cols) * 100}%`,
                      top: `${((HIGH - n.pitch) * 100) / PITCHES.length}%`,
                      height: `${100 / PITCHES.length}%`,
                    }}
                  />
                ))}
              {shown
                .filter((n) => n.pitch >= LOW && n.pitch <= HIGH)
                .map((n) => (
                  <button
                    key={`${n.step}-${n.pitch}`}
                    className={`roll-note ${part}${inKey(n.pitch, project.key) ? '' : ' out'}${project.mutes[part] ? ' muted' : ''}${
                      drag?.moved ? ' dragging' : ''
                    }`}
                    style={{
                      left: `${(n.step / cols) * 100}%`,
                      width: `${(n.length / cols) * 100}%`,
                      top: `${(HIGH - n.pitch) * 100 / PITCHES.length}%`,
                      height: `${100 / PITCHES.length}%`,
                    }}
                    aria-label={`${noteName(n.pitch)} at step ${n.step + 1}, ${n.length} steps. Drag to move, drag the right edge to resize, click to delete.`}
                    onPointerDown={(e) => onNoteDown(e, n)}
                    onPointerMove={onNoteMove}
                    onPointerUp={onNoteUp}
                    onPointerCancel={() => setDrag(null)}
                    onClick={(e) => e.stopPropagation()}
                    onContextMenu={(e) => onNote(e, n.step, n.pitch)}
                  />
                ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
