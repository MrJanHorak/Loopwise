import { allKeys, camelot, longKeyName } from '../music/keys';
import { useStore } from '../project/store';
import { getStyle, STYLES } from '../styles';

export function Transport({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
  const p = useStore((s) => s.project);
  const { setBpm, nudgeBpm, setSwing, setKey, setStyle, setTitle, clearPattern, loadExample } = useStore.getState();
  const style = getStyle(p.styleId);
  const inRange = p.bpm >= style.tempo.min && p.bpm <= style.tempo.max;

  return (
    <div className="transport">
      <button className={`play${playing ? ' on' : ''}`} onClick={onToggle} aria-label={playing ? 'Stop' : 'Play'}>
        {playing ? '■' : '▶'}
      </button>

      <label className="field title-field">
        <span>Track title</span>
        <input value={p.title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
      </label>

      <label className="field">
        <span>Style</span>
        <select value={p.styleId} onChange={(e) => setStyle(e.target.value)}>
          {STYLES.map((s) => (
            <option key={s.id} value={s.id} disabled={!s.available}>
              {s.name}
              {s.available ? '' : ' (soon)'}
            </option>
          ))}
        </select>
      </label>

      <label className="field bpm">
        <span>
          BPM <em className={inRange ? 'ok' : 'warn'}>{inRange ? 'in range' : `${style.name}: ${style.tempo.min}–${style.tempo.max}`}</em>
        </span>
        <div className="stepper">
          <button onClick={() => nudgeBpm(-1)} aria-label="Slower">−</button>
          <input
            type="number"
            min={60}
            max={200}
            value={p.bpm}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n) && n >= 60) setBpm(n);
            }}
          />
          <button onClick={() => nudgeBpm(1)} aria-label="Faster">+</button>
        </div>
      </label>

      <label className="field">
        <span>Swing {Math.round(p.swing * 100)}%</span>
        <input type="range" min={0} max={0.5} step={0.01} value={p.swing} onChange={(e) => setSwing(Number(e.target.value))} />
      </label>

      <label className="field">
        <span>Key (Camelot {camelot(p.key)})</span>
        <select
          value={`${p.key.tonic}-${p.key.mode}`}
          onChange={(e) => {
            const [t, m] = e.target.value.split('-');
            setKey({ tonic: Number(t), mode: m as 'major' | 'minor' });
          }}
        >
          {allKeys().map((k) => (
            <option key={`${k.tonic}-${k.mode}`} value={`${k.tonic}-${k.mode}`}>
              {longKeyName(k)} · {camelot(k)}
            </option>
          ))}
        </select>
      </label>

      <div className="transport-actions">
        <button className="ghost" onClick={loadExample}>Load example</button>
        <button className="ghost" onClick={() => confirm('Clear every step?') && clearPattern()}>Clear</button>
      </div>
    </div>
  );
}
