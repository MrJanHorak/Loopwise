import { useStore } from '../project/store';
import { PART_IDS, PART_LABELS, type PartId } from '../project/schema';
import { isFlatMix, LEVEL_RANGE, LOW_CUT_OPTIONS, type ChannelMix } from '../project/mix';

const panLabel = (p: number) => (Math.abs(p) < 0.025 ? 'C' : `${p < 0 ? 'L' : 'R'}${Math.round(Math.abs(p) * 100)}`);
const pct = (v: number) => `${Math.round(v * 100)}%`;
const db = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`;

/** A slider that snaps back to its default on double-click, like a mixing desk. */
function Knob(props: {
  part: PartId;
  field: keyof ChannelMix;
  label: string;
  min: number;
  max: number;
  step: number;
  dflt: number;
  show: (v: number) => string;
  disabled?: boolean;
}) {
  const value = useStore((s) => s.project.mix[props.part][props.field]);
  const setChannel = useStore((s) => s.setChannel);
  return (
    <label className="knob" title={`${props.label}. Double-click to reset.`}>
      <input
        type="range"
        aria-label={`${PART_LABELS[props.part]} ${props.label}`}
        min={props.min}
        max={props.max}
        step={props.step}
        value={value}
        disabled={props.disabled}
        onChange={(e) => setChannel(props.part, { [props.field]: Number(e.target.value) })}
        onDoubleClick={() => setChannel(props.part, { [props.field]: props.dflt })}
      />
      <span className="knob-val">{props.disabled ? '–' : props.show(value)}</span>
    </label>
  );
}

export function MixerPanel() {
  const mix = useStore((s) => s.project.mix);
  const mutes = useStore((s) => s.project.mutes);
  const mixHighlight = useStore((s) => s.mixHighlight);
  const { setChannel, resetMix } = useStore.getState();
  const flat = isFlatMix(mix);

  return (
    <section className="panel mixer">
      <div className="panel-head">
        <h2>Mixer</h2>
        <button className="ghost small" disabled={flat} onClick={() => confirm('Set every channel back to flat?') && resetMix()}>
          Reset mix
        </button>
      </div>
      <p className="muted small">
        Balance the parts so each has its own space. <b>Low cut</b> removes rumble a part doesn't need. <b>Sidechain</b> dips a part each time
        the kick hits. <b>Reverb</b> adds room. Changes apply while the loop plays and to every export. Double-click a slider to reset it.
        {flat && ' The coach starts checking your mix once you change something here.'}
      </p>
      <div className="mix-table" role="table" aria-label="Mixer">
        <div className="mix-row mix-head" role="row">
          <span role="columnheader">Part</span>
          <span role="columnheader">Level</span>
          <span role="columnheader">Pan</span>
          <span role="columnheader">Low cut</span>
          <span role="columnheader">Reverb</span>
          <span role="columnheader">Sidechain</span>
        </div>
        {PART_IDS.map((id) => (
          <div key={id} role="row" className={`mix-row${mixHighlight?.includes(id) ? ' hl' : ''}${mutes[id] ? ' muted' : ''}`}>
            <span className="mix-name" role="rowheader">
              {PART_LABELS[id]}
            </span>
            <Knob part={id} field="level" label="Level" min={LEVEL_RANGE.min} max={LEVEL_RANGE.max} step={0.5} dflt={0} show={db} />
            <Knob part={id} field="pan" label="Pan" min={-1} max={1} step={0.05} dflt={0} show={panLabel} />
            <select
              aria-label={`${PART_LABELS[id]} Low cut`}
              value={mix[id].lowCut}
              onChange={(e) => setChannel(id, { lowCut: Number(e.target.value) })}
            >
              {[...new Set([...LOW_CUT_OPTIONS, mix[id].lowCut])].sort((a, b) => a - b).map((f) => (
                <option key={f} value={f}>
                  {f === 0 ? 'Off' : `${f} Hz`}
                </option>
              ))}
            </select>
            <Knob part={id} field="reverb" label="Reverb" min={0} max={1} step={0.05} dflt={0} show={pct} />
            <Knob part={id} field="duck" label="Sidechain" min={0} max={1} step={0.05} dflt={0} show={pct} disabled={id === 'kick'} />
          </div>
        ))}
      </div>
    </section>
  );
}
