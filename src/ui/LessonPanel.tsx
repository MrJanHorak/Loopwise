import { useEffect, useMemo } from 'react';
import { COMING_SOON, LESSONS, progress, type Lesson, type LessonContext, type LessonMark } from '../lessons';
import { finishKey } from '../coach/finish';
import { useStore } from '../project/store';
import { hitSteps, TRACK_IDS } from '../project/schema';
import { stageForStep, viewLabel } from './stages';

/** The next lesson to suggest: the first one, in order, not yet done or marked as known. */
export function nextLesson(marks: Record<string, LessonMark>, except?: string | null): Lesson | undefined {
  return LESSONS.find((l) => !marks[l.id] && l.id !== except);
}

function useBegin() {
  const project = useStore((s) => s.project);
  return (id: string) => {
    const hasWork = TRACK_IDS.some((t) => hitSteps(project.pattern[t]).length > 0) || project.notes.length > 0;
    if (hasWork && !confirm('Starting the lesson replaces your current project. Continue?')) return;
    useStore.getState().startLesson(id);
  };
}

/** All lessons, as a path by level. Nothing is locked: lessons guide, they don't gate the studio. A workspace view. */
export function LessonCatalog() {
  const lessonId = useStore((s) => s.lessonId);
  const marks = useStore((s) => s.lessonsDone);
  const welcomed = useStore((s) => s.welcomed);
  const guideOpen = useStore((s) => s.guideOpen);
  const { markLesson, setWelcomed, setView, setGuideOpen } = useStore.getState();
  const begin = useBegin();
  const count = LESSONS.filter((l) => marks[l.id]).length;
  const next = nextLesson(marks, lessonId);
  const allDone = count === LESSONS.length;
  const markAll = () => {
    for (const l of LESSONS) if (!marks[l.id]) markLesson(l.id, 'known');
    setWelcomed(true);
  };
  const levels = [...new Set([...LESSONS.map((l) => l.level), ...COMING_SOON.map((c) => c.level)])].sort((a, b) => a - b);

  return (
    <section className="panel lessons">
      <div className="panel-head">
        <h2>Lessons</h2>
        <span className="muted small" aria-label={`${count} of ${LESSONS.length} lessons done`}>
          {count} of {LESSONS.length} done
        </span>
      </div>
      <div className="progress">
        <div style={{ width: `${(count / LESSONS.length) * 100}%` }} />
      </div>

      {!welcomed && count === 0 && (
        <div className="welcome">
          <h3>Welcome to Loopwise</h3>
          <p>Short, hands-on lessons teach you to make tracks DJs can play. Every step says <em>why</em>, and ticks off by itself as you work. They are optional: the whole studio is open from the start.</p>
          <div className="welcome-choices">
            <button className="primary" onClick={() => begin(LESSONS[0].id)}>
              <b>I'm new</b>
              <span>Start with Lesson 1: {LESSONS[0].title}</span>
            </button>
            <button
              onClick={() => {
                setWelcomed(true);
                setView('beat');
              }}
            >
              <b>I make music already</b>
              <span>Go straight to the studio. The lessons stay here.</span>
            </button>
          </div>
          <button className="link" onClick={markAll}>
            I did these lessons before, on another device: mark them all as known
          </button>
        </div>
      )}

      {allDone ? (
        <div className="all-done">
          <h3>🎉 Every lesson done</h3>
          <p>The studio is yours. Pick a stage on the left and make something; the coach keeps checking your work. Come back here to redo a lesson any time.</p>
          {guideOpen && (
            <button className="ghost small" onClick={() => setGuideOpen(false)}>
              Hide the guide for more room
            </button>
          )}
        </div>
      ) : (
        next &&
        welcomed && (
          <div className="next-up">
            <div>
              <div className="lesson-meta">
                Next up · Level {next.level} · {next.skill}
              </div>
              <h3>{next.title}</h3>
              <p>{next.summary}</p>
            </div>
            <button className="primary" onClick={() => begin(next.id)}>
              Start
            </button>
          </div>
        )
      )}

      {levels.map((level) => {
        const lessons = LESSONS.filter((l) => l.level === level);
        const soon = COMING_SOON.filter((c) => c.level === level);
        return (
          <div key={level} className="level">
            <h3 className="level-head">
              Level {level} · {[...new Set([...lessons, ...soon].map((l) => l.skill))].join(' & ')}
            </h3>
            <div className="lesson-grid">
              {lessons.map((l) => {
                const mark = marks[l.id];
                const active = l.id === lessonId;
                return (
                  <div key={l.id} className={`lesson-card${active ? ' active' : ''}${mark ? ' marked' : ''}`}>
                    <div className="lesson-meta">
                      {l.skill}
                      {active ? <span className="badge now">In progress</span> : mark && <span className="badge ok">{mark === 'done' ? '✓ Done' : '✓ Known'}</span>}
                    </div>
                    <h4>{l.title}</h4>
                    <p>{l.summary}</p>
                    <div className="card-actions">
                      {active ? (
                        <span className="muted small">See the guide on the right.</span>
                      ) : (
                        <button className={mark ? 'ghost small' : 'primary small'} onClick={() => begin(l.id)}>
                          {mark ? 'Do it again' : 'Start'}
                        </button>
                      )}
                      {mark === 'known' ? (
                        <button className="link small" onClick={() => markLesson(l.id, null)}>
                          Unmark
                        </button>
                      ) : (
                        !mark && (
                          <button className="link small" title="Skip it: you already know this" onClick={() => markLesson(l.id, 'known')}>
                            I know this
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
              {soon.map((c) => (
                <div key={c.title} className="lesson-card locked">
                  <div className="lesson-meta">{c.skill}</div>
                  <h4>{c.title}</h4>
                  <p>{c.summary} Coming soon.</p>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {count > 0 && (
        <p className="catalog-foot">
          <button
            className="link small"
            onClick={() => {
              if (confirm('Clear your lesson progress? Your project is not touched.')) for (const l of LESSONS) markLesson(l.id, null);
            }}
          >
            Reset lesson progress
          </button>
        </p>
      )}
    </section>
  );
}

/** The lesson you are in: its steps, the current instruction and a way to the right stage. Lives in the guide rail. */
/** The lesson you are in, how many of its steps pass, and the step you are on. */
export function useLessonProgress() {
  const project = useStore((s) => s.project);
  const lessonId = useStore((s) => s.lessonId);
  const finish = useStore((s) => s.finish);
  const hasReference = useStore((s) => s.reference !== null);
  const exported = useStore((s) => s.exported);
  const lesson = LESSONS.find((l) => l.id === lessonId);
  const done = useMemo(() => {
    if (!lesson) return 0;
    const ctx: LessonContext = { finish: finish?.report ?? null, fresh: !!finish && finish.key === finishKey(project), reference: hasReference, exported };
    return progress(lesson, project, ctx);
  }, [lesson, project, finish, hasReference, exported]);
  return { lesson, done, finished: !!lesson && done >= lesson.steps.length, current: lesson?.steps[done] };
}

export function LessonGuide() {
  const view = useStore((s) => s.view);
  const { exitLesson, setHighlight, setView } = useStore.getState();
  const marks = useStore((s) => s.lessonsDone);
  const begin = useBegin();
  const { lesson, done, finished, current } = useLessonProgress();

  // A finished lesson stays done, even after you change the project or leave it.
  useEffect(() => {
    if (lesson && finished && marks[lesson.id] !== 'done') useStore.getState().markLesson(lesson.id, 'done');
  }, [lesson, finished, marks]);

  // Point at the cells the current step is about.
  useEffect(() => {
    if (lesson) setHighlight(current?.highlight ?? null);
  }, [lesson, current, setHighlight]);

  if (!lesson) return null;
  const next = finished ? nextLesson(marks, lesson.id) : undefined;
  const where = current ? stageForStep(lesson, current) : null;

  return (
    <section className="panel guide" aria-label="Lesson guide">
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
                {where && where !== view && (
                  <button className="primary small go-there" onClick={() => setView(where)}>
                    Go to {viewLabel(where)} →
                  </button>
                )}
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
          <div className="card-actions">
            {next && (
              <button className="primary small" onClick={() => begin(next.id)}>
                Next: {next.title}
              </button>
            )}
            <button className="ghost small" onClick={exitLesson}>
              Keep working on this
            </button>
            <button className="link small" onClick={() => setView('lessons')}>
              All lessons
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
