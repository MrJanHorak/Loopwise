import { useMemo, useState } from 'react';
import { analyze, type Finding } from '../coach/analyze';
import { useFreshFinish, useStore } from '../project/store';
import { getStyle } from '../styles';

const SEVERITY = { 3: 'Fix first', 2: 'Important', 1: 'Polish' } as const;

function Tip({ f }: { f: Finding }) {
  const setHighlight = useStore((s) => s.setHighlight);
  const setSectionHighlight = useStore((s) => s.setSectionHighlight);
  const setMixHighlight = useStore((s) => s.setMixHighlight);
  const setSoundHighlight = useStore((s) => s.setSoundHighlight);
  const setEqHighlight = useStore((s) => s.setEqHighlight);
  return (
    <li className={`tip sev-${f.severity}`}>
      <div className="tip-head">
        <span className="sev">{SEVERITY[f.severity]}</span>
        <strong>{f.title}</strong>
      </div>
      <p>
        <b>Why: </b>
        {f.why}
      </p>
      <p>
        <b>Try: </b>
        {f.fix}
      </p>
      {(f.highlight || f.sections || f.mix || f.sound || f.finish) && (
        <button
          className="ghost small"
          onClick={() => {
            setHighlight(f.highlight ?? null);
            setSectionHighlight(f.sections ?? null);
            setMixHighlight(f.mix ?? null);
            setSoundHighlight(f.sound ?? null);
            setEqHighlight(f.eq ?? null);
            if (f.sound) document.querySelector('.sound-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            if (f.mix) document.querySelector('.mixer')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            if (f.finish && !f.mix && !f.sound) document.querySelector('.finish-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            if (f.sections) document.querySelector('.arr-editor')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }}
        >
          Show me
        </button>
      )}
    </li>
  );
}

export function CoachPanel() {
  const project = useStore((s) => s.project);
  const style = getStyle(project.styleId);
  const measured = useFreshFinish();
  const report = useMemo(() => analyze(project, style, measured), [project, style, measured]);
  const [showAll, setShowAll] = useState(false);
  const tips = showAll ? report.findings : report.top;
  const grade = report.score >= 90 ? 'great' : report.score >= 70 ? 'good' : 'work';

  return (
    <section className="panel coach">
      <div className="panel-head">
        <h2>Coach</h2>
        <div className={`score ${grade}`} aria-label={`Score ${report.score} out of 100`}>
          {report.score}
        </div>
      </div>
      <p className="muted">
        Checks your groove against the {style.name} recipe as you work. It shows the 3 most useful fixes at a time.
      </p>
      {report.strengths.length > 0 && (
        <ul className="strengths">
          {report.strengths.map((s) => (
            <li key={s.id}>✓ {s.text}</li>
          ))}
        </ul>
      )}
      {tips.length === 0 ? (
        <p className="all-good">No issues found. This groove is ready to export.</p>
      ) : (
        <ul className="tips">
          {tips.map((f) => (
            <Tip key={f.id} f={f} />
          ))}
        </ul>
      )}
      {report.findings.length > 3 && (
        <button className="ghost small" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show top 3 only' : `Show all ${report.findings.length} tips`}
        </button>
      )}
    </section>
  );
}
