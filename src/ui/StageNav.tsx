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

  // On phones the list is a tab bar along the bottom: an icon and a short name.
  const item = (s: { id: ViewId; label: string; short: string; icon: string }, hint: string, n?: number) => (
    <button
      key={s.id}
      className={`stage${view === s.id ? ' on' : ''}`}
      aria-current={view === s.id ? 'page' : undefined}
      aria-label={s.label}
      onClick={() => setView(s.id)}
    >
      <span className="stage-icon" aria-hidden>
        {s.icon}
        {!!tips.get(s.id) && <span className="stage-dot" />}
      </span>
      <span className="stage-short" aria-hidden>
        {s.short}
      </span>
      <span className="stage-label">
        {n !== undefined && <span className="stage-num">{n}</span>}
        {s.label}
        {!!tips.get(s.id) && (
          <span className="stage-tips" title={`${tips.get(s.id)} coach tip${tips.get(s.id) === 1 ? '' : 's'} here`}>
            {tips.get(s.id)}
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
        {STAGES.map((s, i) => item(s, s.hint, i + 1))}
      </div>
      <div className="stage-group">
        <span className="stage-heading">Learn</span>
        {AREAS.map((a) => item(a, a.id === 'lessons' ? `${lessonsDone} of ${LESSONS.length} done` : a.hint))}
      </div>
    </nav>
  );
}
