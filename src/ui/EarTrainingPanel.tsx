import { useEffect, useRef, useState } from 'react';
import { useStore } from '../project/store';
import { hitSteps } from '../project/schema';
import { renderLoop } from '../engine/render';
import { integratedLoudness } from '../coach/loudness';
import { dayBefore, earLoop, LEVELS, makeQuestion, normalizeStats, QUIZZES, quizById, record, type EarStats, type Question, type QuizId } from '../ear/quiz';
import { playAB, stopAB, switchAB } from './abPlayer';

const STATS_KEY = 'loopwise-ear';
const LOOP_BARS = 2;

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function loadStats(): EarStats {
  try {
    return normalizeStats(JSON.parse(localStorage.getItem(STATS_KEY) ?? 'null'));
  } catch {
    return normalizeStats(null);
  }
}

type Phase = { kind: 'idle' } | { kind: 'rendering' } | { kind: 'asking'; q: Question } | { kind: 'answered'; q: Question; picked: string } | { kind: 'error'; message: string };

/** A/B listening quizzes that get harder as you get them right. */
export function EarTrainingPanel() {
  const project = useStore((s) => s.project);
  const [stats, setStats] = useState<EarStats>(loadStats);
  const [quiz, setQuiz] = useState<QuizId>('louder');
  const [mine, setMine] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [playing, setPlaying] = useState(false);
  const [which, setWhich] = useState<0 | 1>(0);
  const audio = useRef<{ pcm: [AudioBuffer, AudioBuffer]; levels: [number, number] } | null>(null);

  useEffect(() => localStorage.setItem(STATS_KEY, JSON.stringify(stats)), [stats]);
  useEffect(() => () => stopAB(), []);

  // Your own project works once it has a beat and something musical to listen to.
  const usable = hitSteps(project.pattern.kick).length > 0 && (project.notes.length > 0 || hitSteps(project.pattern.bass).length > 0);
  const useMine = mine && usable;
  const q = quizById(quiz);
  const s = stats.quizzes[quiz];

  async function ask() {
    stopAB();
    setPhase({ kind: 'rendering' });
    try {
      const source = useMine ? project : earLoop(project.styleId);
      const question = makeQuestion(quiz, s.level, source);
      const pcm = (await Promise.all(question.versions.map((v) => renderLoop(v, LOOP_BARS)))) as [AudioBuffer, AudioBuffer];
      let levels = question.gains;
      if (question.matchLevels) {
        // Bring both to the quieter one's loudness, so the ear judges the effect and not the volume.
        const lufs = pcm.map((b) => integratedLoudness(b));
        const target = Math.min(...lufs);
        levels = levels.map((g, i) => g * Math.pow(10, (target - lufs[i]) / 20)) as [number, number];
      }
      audio.current = { pcm, levels };
      setWhich(0);
      setPhase({ kind: 'asking', q: question });
      await listen(0);
    } catch (e) {
      setPhase({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }

  async function listen(v: 0 | 1) {
    const a = audio.current;
    if (!a) return;
    setWhich(v);
    if (playing) {
      switchAB(v);
      return;
    }
    window.dispatchEvent(new Event('loopwise:stop-loop'));
    await playAB(a.pcm[0], a.pcm[1], a.levels, v, () => setPlaying(false));
    setPlaying(true);
  }

  function answer(id: string) {
    if (phase.kind !== 'asking') return;
    setStats((st) => record(st, quiz, id === phase.q.answer, today()));
    setPhase({ kind: 'answered', q: phase.q, picked: id });
  }

  function pickQuiz(id: QuizId) {
    stopAB();
    audio.current = null;
    setQuiz(id);
    setPhase({ kind: 'idle' });
  }

  const current = phase.kind === 'asking' || phase.kind === 'answered' ? phase.q : null;
  const accuracy = s.total ? Math.round((s.right / s.total) * 100) : null;
  // The streak only counts while it is alive: practised today or yesterday.
  const streak = stats.lastDay === today() || stats.lastDay === dayBefore(today()) ? stats.days : 0;

  return (
    <section className="panel ear">
      <div className="panel-head">
        <h2>Ear training</h2>
        {streak > 0 && (
          <span className="muted small" title="Days practised in a row">
            🔥 {streak} day{streak === 1 ? '' : 's'}
          </span>
        )}
      </div>
      <div className="ear-quizzes" role="tablist" aria-label="Quizzes">
        {QUIZZES.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === quiz} className={`chip${x.id === quiz ? ' on' : ''}`} onClick={() => pickQuiz(x.id)}>
            {x.title.replace(/\?$/, '')} <span className="ear-lv">Lv {stats.quizzes[x.id].level}</span>
          </button>
        ))}
      </div>
      <p className="small">{q.blurb}</p>
      <p className="muted small">
        Level {s.level} of {LEVELS}: changes of {q.show(q.amounts[s.level - 1])}. Two right in a row moves you up; a miss moves you down.
        {accuracy !== null && ` ${s.right} of ${s.total} right (${accuracy}%).`}
      </p>
      <label className="small ear-source">
        <input type="checkbox" checked={useMine} disabled={!usable} onChange={(e) => setMine(e.target.checked)} /> Use my project
        {!usable && <span className="muted"> (add a kick and some bass or chords first)</span>}
      </label>

      {phase.kind === 'idle' && (
        <button className="primary" onClick={() => void ask()}>
          Start listening
        </button>
      )}
      {phase.kind === 'rendering' && <p className="muted small">Rendering two versions…</p>}
      {phase.kind === 'error' && <p className="warn-text small">Couldn't render: {phase.message}</p>}

      {current && (
        <div className="ear-question">
          <p className="small">
            <b>{q.title}</b> {q.listenFor}
          </p>
          <div className="ear-ab">
            <div className="seg" role="group" aria-label="Which version you hear">
              {current.labels.map((label, i) => (
                <button key={label} className={playing && which === i ? 'on' : ''} aria-pressed={playing && which === i} onClick={() => void listen(i as 0 | 1)}>
                  ▶ {label}
                </button>
              ))}
            </div>
            <button className="ghost small" disabled={!playing} onClick={() => stopAB()}>
              ■ Stop
            </button>
          </div>
          <div className="ear-answers" role="group" aria-label="Your answer">
            <span className="muted small">{current.quiz === 'eq' ? 'Where was the boost?' : 'Your answer:'}</span>
            {current.options.map((o) => {
              const done = phase.kind === 'answered';
              const cls = done ? (o.id === current.answer ? ' right' : phase.picked === o.id ? ' wrong' : '') : '';
              return (
                <button key={o.id} className={`chip${cls}`} disabled={done} onClick={() => answer(o.id)}>
                  {o.label}
                </button>
              );
            })}
          </div>
          {phase.kind === 'answered' && (
            <div className={`ear-result ${phase.picked === current.answer ? 'good' : 'bad'}`} role="status">
              <b>{phase.picked === current.answer ? 'Right!' : 'Not this time.'}</b> {current.explain} Keep flipping between them to hear it.
              <div>
                <button className="primary small" onClick={() => void ask()}>
                  Next question
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
