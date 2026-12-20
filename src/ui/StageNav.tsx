import { LESSONS } from '../lessons';
import { useStore } from '../project/store';
import { AREAS, STAGES, stageForFinding, type ViewId } from './stages';
import { useCoachReport } from './useCoach';

/** The list of stages (in the order a track gets made), then lessons and ear training. */
export function StageNav() {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const report = useCoachReport();
  const lessonsDone = useStore((s) => LESSONS.filter((l) => s.lessonsDone[l.id]).length);
  // How many coach tips point at each stage, so you can see where the work is.
  const tips = new Map<ViewId, number>();
  for (const f of report.findings) if (f.id !== 'empty') tips.set(stageForFinding(f), (tips.get(stageForFinding(f)) ?? 0) + 1);

  const item = (id: ViewId, label: string, hint: string, n?: number) => (
    <button key={id} className={`stage${view === id ? ' on' : ''}`} aria-current={view === id ? 'page' : undefined} onClick={() => setView(id)}>
      <span className="stage-label">
        {n !== undefined && <span className="stage-num">{n}</span>}
        {label}
        {!!tips.get(id) && (
          <span className="stage-tips" title={`${tips.get(id)} coach tip${tips.get(id) === 1 ? '' : 's'} here`}>
            {tips.get(id)}
          </span>
        )}
      </span>
      <span className="stage-hint">{hint}</span>
    </button>
  );

  return (
    <nav className="stages" aria-label="Stages">
      <div className="stage-group">
        <span className="stage-heading">Make a track</span>
        {STAGES.map((s, i) => item(s.id, s.label, s.hint, i + 1))}
      </div>
      <div className="stage-group">
        <span className="stage-heading">Learn</span>
        {AREAS.map((a) => item(a.id, a.label, a.id === 'lessons' ? `${lessonsDone} of ${LESSONS.length} done` : a.hint))}
      </div>
    </nav>
  );
}
