import { useEffect, useState } from 'react';
import { useStore } from '../project/store';
import { BASS_WAVES, DEFAULT_SOUND, KNOBS, LEAD_WAVES, PRESETS, type Instrument, type Knob, type Sound } from '../project/sound';
import { triggerBass, triggerDrum, triggerKeys, triggerLead } from '../engine/voices';
import { bassFrequency } from '../engine/schedule';
import { diatonicChord } from '../music/chords';
import { midiToFrequency, spell } from '../music/keys';
import { kickHzFor, pitchClassOf } from '../coach/analyze';
import { player } from './usePlayer';

const TABS: { id: Instrument; label: string; intro: string }[] = [
  { id: 'kick', label: 'Kick', intro: 'A sine wave whose pitch drops fast: the drop is the punch, the note it lands on is the boom.' },
  { id: 'snare', label: 'Snare', intro: 'A short pitched "body" plus a burst of filtered noise for the rattle.' },
  { id: 'hats', label: 'Hats', intro: 'High-passed noise with a very short envelope. Decay decides tight or loose.' },
  { id: 'bass', label: 'Bass', intro: 'One oscillator plus an octave-up layer through a low-pass filter.' },
  { id: 'keys', label: 'Chords', intro: 'Soft electric-piano tones through a filter that closes as each chord rings.' },
  { id: 'lead', label: 'Melody', intro: 'A bright oscillator through a filter that snaps shut after each note: an envelope shapes every note.' },
];

const show = (k: Knob, v: number) =>
  k.unit === 'Hz' ? `${Math.round(v)} Hz` : k.unit === 's' ? `${Math.round(v * 1000)} ms` : k.unit === '%' ? `${Math.round(v * 100)}%` : `${v.toFixed(2)}×`;

/** Play the instrument on its own so learners hear each change. */
function hear(inst: Instrument) {
  const { project } = useStore.getState();
  const s = project.sound;
  void player.audition((ctx, out, t) => {
    if (inst === 'kick' || inst === 'snare') triggerDrum(ctx, out, inst, t, 1, s);
    else if (inst === 'hats') {
      [0, 0.12, 0.24].forEach((d) => triggerDrum(ctx, out, 'closedHat', t + d, 0.9, s));
      triggerDrum(ctx, out, 'openHat', t + 0.36, 0.9, s);
    } else if (inst === 'bass') triggerBass(ctx, out, t, 1, bassFrequency(project.key), 0.45, s);
    else {
      const chord = diatonicChord(project.key, 0, 4).pitches;
      if (inst === 'keys') chord.forEach((p) => triggerKeys(ctx, out, t, midiToFrequency(p), 0.8, 0.6, s));
      else chord.forEach((p, i) => triggerLead(ctx, out, t + i * 0.15, midiToFrequency(p + 12), 0.9, 0.12, s));
    }
  });
}

export function SoundPanel() {
  const sound = useStore((s) => s.project.sound);
  const key = useStore((s) => s.project.key);
  const soundHighlight = useStore((s) => s.soundHighlight);
  const { setSound, resetSound } = useStore.getState();
  const [tab, setTab] = useState<Instrument>('kick');
  const tabInfo = TABS.find((t) => t.id === tab)!;
  const values = sound[tab] as unknown as Record<string, number | string>;

  // "Show me" from the coach opens the instrument it is about.
  useEffect(() => {
    if (soundHighlight?.length) setTab(soundHighlight[0]);
  }, [soundHighlight]);

  const set = (patch: Record<string, number | string>) => setSound(tab, patch as Partial<Sound[typeof tab]>);
  const kickNote = pitchClassOf(sound.kick.tune);
  const rootHz = kickHzFor(key.tonic);

  return (
    <section className="panel sound-panel">
      <div className="panel-head">
        <h2>Sound design</h2>
        <button className="ghost small" onClick={() => confirm('Set every instrument back to its default sound?') && resetSound()}>
          Reset all
        </button>
      </div>
      <div className="seg sound-tabs" role="tablist" aria-label="Instrument">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`${tab === t.id ? 'on' : ''}${soundHighlight?.includes(t.id) ? ' hl' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="muted small">{tabInfo.intro} Changes apply while the loop plays and to every export.</p>

      <div className="presets" role="group" aria-label={`${tabInfo.label} presets`}>
        {PRESETS[tab].map((p) => (
          <button
            key={p.name}
            className="chip"
            onClick={() => {
              setSound(tab, { ...DEFAULT_SOUND[tab], ...p.values } as Partial<Sound[typeof tab]>);
              hear(tab);
            }}
          >
            {p.name}
          </button>
        ))}
        <button className="small" onClick={() => hear(tab)}>
          ▶ Hear it
        </button>
      </div>

      <div className={`sound-knobs${soundHighlight?.includes(tab) ? ' hl' : ''}`}>
        {(tab === 'bass' || tab === 'lead') && (
          <label className="sound-knob">
            <span className="sk-label">Wave</span>
            <select value={String(values.wave)} onChange={(e) => (set({ wave: e.target.value }), hear(tab))}>
              {(tab === 'bass' ? BASS_WAVES : LEAD_WAVES).map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>
            <em>The raw tone before any filtering. Sine has no harmonics; saw has the most.</em>
          </label>
        )}
        {KNOBS[tab].map((k) => (
          <label key={k.key} className="sound-knob" title={k.help}>
            <span className="sk-label">
              {k.label} <b>{show(k, Number(values[k.key]))}</b>
              {tab === 'kick' && k.key === 'tune' && (
                <span className="muted">
                  {' '}
                  · {spell(kickNote.pc, key)}
                  {kickNote.cents ? ` ${kickNote.cents > 0 ? '+' : ''}${kickNote.cents}¢` : ''}
                </span>
              )}
            </span>
            <input
              type="range"
              min={k.min}
              max={k.max}
              step={k.step}
              value={Number(values[k.key])}
              aria-label={`${tabInfo.label} ${k.label}`}
              onChange={(e) => set({ [k.key]: Number(e.target.value) })}
              onPointerUp={() => hear(tab)}
              onKeyUp={() => hear(tab)}
              onDoubleClick={() => set({ [k.key]: (DEFAULT_SOUND[tab] as unknown as Record<string, number>)[k.key] })}
            />
            <em>{k.help}</em>
            {tab === 'kick' && k.key === 'tune' && (
              <button className="ghost small" onClick={() => (set({ tune: rootHz }), hear('kick'))}>
                Tune to {spell(key.tonic, key)} ({rootHz} Hz)
              </button>
            )}
          </label>
        ))}
      </div>
      <button className="ghost small" onClick={() => resetSound(tab)}>
        Reset {tabInfo.label.toLowerCase()}
      </button>
    </section>
  );
}
