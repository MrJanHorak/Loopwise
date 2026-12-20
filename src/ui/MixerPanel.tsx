import { Fragment, useEffect, useState } from 'react';
import { useStore } from '../project/store';
import { PART_IDS, PART_LABELS, type PartId } from '../project/schema';
import { EQ_HIGH_HZ, EQ_LOW_HZ, EQ_MID_RANGE, EQ_RANGE, isFlatEq, isFlatMix, LEVEL_RANGE, LOW_CUT_OPTIONS, type ChannelMix } from '../project/mix';

const panLabel = (p: number) => (Math.abs(p) < 0.025 ? 'C' : `${p < 0 ? 'L' : 'R'}${Math.round(Math.abs(p) * 100)}`);
const pct = (v: number) => `${Math.round(v * 100)}%`;
const db = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`;
const hz = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 0 : 1)} kHz` : `${Math.round(f)} Hz`);
/** The mid frequency slider is logarithmic: each octave gets the same room, as the ear hears it. */
const toSlider = (f: number) => (Math.log(f / EQ_MID_RANGE.min) / Math.log(EQ_MID_RANGE.max / EQ_MID_RANGE.min)) * 100;
const fromSlider = (x: number) => Math.round(EQ_MID_RANGE.min * Math.pow(EQ_MID_RANGE.max / EQ_MID_RANGE.min, x / 100));

/** "−4 dB @ 300 Hz" style summary for the EQ button. */
function eqSummary(c: ChannelMix): string {
  if (isFlatEq(c)) return 'Flat';
  const parts = [
    c.eqLow ? `L${c.eqLow > 0 ? '+' : ''}${c.eqLow}` : '',
    c.eqMid ? `${c.eqMid > 0 ? '+' : ''}${c.eqMid}@${hz(c.eqMidFreq).replace(' ', '')}` : '',
    c.eqHigh ? `H${c.eqHigh > 0 ? '+' : ''}${c.eqHigh}` : '',
  ];
  return parts.filter(Boolean).join(' ');
}

/** Where common sounds live, so learners know where to reach. */
const MID_SPOTS = [
  { f: 300, label: 'Mud 300' },
  { f: 800, label: 'Boxy 800' },
  { f: 2500, label: 'Bite 2.5k' },
  { f: 4000, label: 'Click 4k' },
];

function EqRow({ part }: { part: PartId }) {
  const c = useStore((s) => s.project.mix[part]);
  const setChannel = useStore((s) => s.setChannel);
  return (
    <div className="eq-row" role="row" aria-label={`${PART_LABELS[part]} EQ`}>
      <div className="eq-band">
        <span className="eq-cap">Low · below {EQ_LOW_HZ} Hz</span>
        <Knob part={part} field="eqLow" label="Low EQ" min={EQ_RANGE.min} max={EQ_RANGE.max} step={0.5} dflt={0} show={db} />
      </div>
      <div className="eq-mid">
        <div className="eq-band">
          <span className="eq-cap">Mid · amount</span>
          <Knob part={part} field="eqMid" label="Mid EQ" min={EQ_RANGE.min} max={EQ_RANGE.max} step={0.5} dflt={0} show={db} />
        </div>
        <div className="eq-band">
        <span className="eq-cap">Mid · where</span>
        <label className="knob" title="Mid frequency. Double-click to reset.">
          <input
            type="range"
            aria-label={`${PART_LABELS[part]} Mid frequency`}
            min={0}
            max={100}
            step={0.5}
            value={toSlider(c.eqMidFreq)}
            onChange={(e) => setChannel(part, { eqMidFreq: fromSlider(Number(e.target.value)) })}
            onDoubleClick={() => setChannel(part, { eqMidFreq: 1000 })}
          />
          <span className="knob-val">{hz(c.eqMidFreq)}</span>
        </label>
        </div>
        <span className="eq-spots">
          {MID_SPOTS.map((m) => (
            <button key={m.f} className="chip" onClick={() => setChannel(part, { eqMidFreq: m.f })}>
              {m.label}
            </button>
          ))}
        </span>
      </div>
      <div className="eq-band">
        <span className="eq-cap">High · above {hz(EQ_HIGH_HZ)}</span>
        <Knob part={part} field="eqHigh" label="High EQ" min={EQ_RANGE.min} max={EQ_RANGE.max} step={0.5} dflt={0} show={db} />
      </div>
      <button className="ghost small" disabled={isFlatEq(c)} onClick={() => setChannel(part, { eqLow: 0, eqMid: 0, eqHigh: 0, eqMidFreq: 1000 })}>
        Flat
      </button>
    </div>
  );
}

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
  const [open, setOpen] = useState<PartId | null>(null);
  // "Show me" on an EQ tip opens that channel's EQ.
  const eqHighlight = useStore((s) => s.eqHighlight);
  useEffect(() => {
    if (eqHighlight) setOpen(eqHighlight.part);
  }, [eqHighlight]);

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
        the kick hits. <b>Reverb</b> adds room. <b>EQ</b> turns ranges of frequencies up or down: cut what is in the way before you boost.
        Changes apply while the loop plays and to every export. Double-click a slider to reset it.
        {flat && ' The coach starts checking your mix once you change something here.'}
      </p>
      <div className="mix-table" role="table" aria-label="Mixer">
        <div className="mix-row mix-head" role="row">
          <span role="columnheader" title="Click a part's name to open its EQ">Part · EQ</span>
          <span role="columnheader">Level</span>
          <span role="columnheader">Pan</span>
          <span role="columnheader">Low cut</span>
          <span role="columnheader">Reverb</span>
          <span role="columnheader">Sidechain</span>
        </div>
        {PART_IDS.map((id) => (
          <Fragment key={id}>
          <div role="row" className={`mix-row${mixHighlight?.includes(id) ? ' hl' : ''}${mutes[id] ? ' muted' : ''}`}>
            <span role="rowheader">
              <button
                className={`mix-name eq-btn${open === id ? ' on' : ''}${isFlatEq(mix[id]) ? '' : ' set'}`}
                aria-expanded={open === id}
                aria-label={`${PART_LABELS[id]}: EQ ${eqSummary(mix[id])}`}
                title={`EQ: ${eqSummary(mix[id])}. Click to ${open === id ? 'close' : 'open'}.`}
                onClick={() => setOpen(open === id ? null : id)}
              >
                {PART_LABELS[id]}
                <span className="eq-caret" aria-hidden>
                  {open === id ? '▴' : '▾'}
                </span>
              </button>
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
          {open === id && <EqRow part={id} />}
          </Fragment>
        ))}
      </div>
    </section>
  );
}
