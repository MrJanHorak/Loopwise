import { useEffect, useMemo } from 'react';
import { COMING_SOON, LESSONS, progress, type LessonContext } from '../lessons';
import { finishKey } from '../coach/finish';
import { useStore } from '../project/store';
import { hitSteps, TRACK_IDS } from '../project/schema';

export function LessonPanel() {
  const project = useStore((s) => s.project);
  const lessonId = useStore((s) => s.lessonId);
  const { startLesson, exitLesson, setHighlight } = useStore.getState();
  const lesson = LESSONS.find((l) => l.id === lessonId);
  const finish = useStore((s) => s.finish);
  const hasReference = useStore((s) => s.reference !== null);
  const done = useMemo(() => {
    if (!lesson) return 0;
    const ctx: LessonContext = { finish: finish?.report ?? null, fresh: !!finish && finish.key === finishKey(project), reference: hasReference };
    return progress(lesson, project, ctx);
  }, [lesson, project, finish, hasReference]);
  const current = lesson?.steps[done];

  // Point at the cells the current step is about.
  useEffect(() => {
    if (lesson) setHighlight(current?.highlight ?? null);
  }, [lesson, current, setHighlight]);

  const begin = (id: string) => {
    const hasWork = TRACK_IDS.some((t) => hitSteps(project.pattern[t]).length > 0);
    if (hasWork && !confirm('Starting the lesson replaces your current pattern. Continue?')) return;
    startLesson(id);
  };

  if (!lesson) {
    return (
      <section className="panel lessons">
        <h2>Learn</h2>
        <p className="muted">Short, hands-on lessons. Every step explains <em>why</em>, not just what to click.</p>
        {[...LESSONS.map((l) => ({ ...l, soon: false })), ...COMING_SOON.map((c) => ({ ...c, id: `soon-${c.level}`, soon: true }))]
          .sort((a, b) => a.level - b.level)
          .map((l) =>
            l.soon ? (
              <div key={l.id} className="lesson-card locked">
                <div className="lesson-meta">
                  Level {l.level} · {l.skill}
                </div>
                <h3>{l.title}</h3>
                <p>{l.summary} Coming soon.</p>
              </div>
            ) : (
          <div key={l.id} className="lesson-card">
            <div className="lesson-meta">
              Level {l.level} · {l.skill}
            </div>
            <h3>{l.title}</h3>
            <p>{l.summary}</p>
            <button className="primary" onClick={() => begin(l.id)}>
              Start lesson
            </button>
          </div>
            ),
          )}
      </section>
    );
  }

  const finished = done >= lesson.steps.length;

  return (
    <section className="panel lessons">
      <div className="panel-head">
        <h2>{lesson.title}</h2>
        <button className="ghost small" onClick={exitLesson}>
          Exit
        </button>
      </div>
      <div className="progress" aria-label={`${done} of ${lesson.steps.length} steps done`}>
        <div style={{ width: `${(done / lesson.steps.length) * 100}%` }} />
      </div>
      <ol className="lesson-steps">
        {lesson.steps.map((st, i) => (
          <li key={i} className={i < done ? 'done' : i === done ? 'current' : 'todo'}>
            <div className="step-title">
              <span className="check">{i < done ? '✓' : i + 1}</span>
              {st.title}
            </div>
            {i === done && (
              <div className="step-body">
                <p className="instruction">{st.instruction}</p>
                <details open>
                  <summary>Why?</summary>
                  <p>{st.why}</p>
                </details>
                <p className="hint">Hint: {st.hint}</p>
              </div>
            )}
          </li>
        ))}
      </ol>
      {finished && (
        <div className="lesson-done">
          <h3>🎉 Lesson complete</h3>
          <p>{lesson.outro}</p>
        </div>
      )}
    </section>
  );
}
