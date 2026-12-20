import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CoachPanel } from './CoachPanel';
import { ExportPanel } from './ExportPanel';
import { LessonCatalog, LessonGuide } from './LessonPanel';
import { EarTrainingPanel } from './EarTrainingPanel';
import { PianoRoll } from './PianoRoll';
import { MixerPanel } from './MixerPanel';
import { SoundPanel } from './SoundPanel';
import { FinishPanel } from './FinishPanel';
import { StepGrid } from './StepGrid';
import { StyleCard } from './StyleCard';
import { Transport } from './Transport';
import { ArrangementEditor } from './ArrangementEditor';
import { StageNav } from './StageNav';
import { SamplerPanel } from './SamplerPanel';
import { usePlayer } from './usePlayer';
import { useStore } from '../project/store';
import { useCoachReport } from './useCoach';
import type { ViewId } from './stages';
import { usePhone } from './usePhone';
import { GuidePeek } from './GuidePeek';

/** The coach score. It also shows and hides the guide (lesson step, coach, recipe): the side column, or the sheet on phones. */
function ScoreChip({ phone }: { phone: boolean }) {
  const { score } = useCoachReport();
  const open = useStore((s) => (phone ? s.sheetOpen : s.guideOpen));
  const grade = score >= 90 ? 'great' : score >= 70 ? 'good' : 'work';
  return (
    <button
      className={`score-chip ${grade}${open || phone ? '' : ' closed'}`}
      title={open ? 'Coach score. Click to hide the guide and give the studio more room.' : 'Coach score. Click to show the coach and lesson guide.'}
      aria-label={`Coach score ${score} out of 100. ${open ? 'Hide' : 'Show'} the guide`}
      aria-expanded={open}
      onClick={() => (phone ? useStore.getState().setSheetOpen(!open) : useStore.getState().setGuideOpen(!open))}
    >
      {score}
    </button>
  );
}

function BeatStage({ playStep }: { playStep: number }) {
  const { loadExample, clearPattern } = useStore.getState();
  return (
    <section className="panel studio">
      <div className="panel-head">
        <h2>Beat</h2>
        <div className="transport-actions">
          <button className="ghost small" onClick={loadExample}>
            Load example
          </button>
          <button className="ghost small" onClick={() => confirm('Clear every step?') && clearPattern()}>
            Clear
          </button>
        </div>
      </div>
      <StepGrid playStep={playStep} />
    </section>
  );
}

function ArrangeStage() {
  return (
    <section className="panel arrange">
      <h2>Arrange</h2>
      <p className="muted">
        Your loop becomes a DJ tool made of sections, each switching parts on or off. Keep sections to 8, 16 or 32 bars and the intro and outro
        drums-only, so a DJ can blend it with any track.
      </p>
      <ArrangementEditor />
    </section>
  );
}

export function App() {
  const { playing, step, toggle } = usePlayer();
  const view = useStore((s) => s.view);
  const guideOpen = useStore((s) => s.guideOpen);
  const sheetOpen = useStore((s) => s.sheetOpen);
  const phone = usePhone();
  // Phones show only play, tempo and the score up top; the rest of the track settings fold out.
  const [trackOpen, setTrackOpen] = useState(false);
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && useStore.getState().setSheetOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetOpen]);
  // The sticky stage list and guide sit just under the top bar, whose height changes as it wraps.
  const topbar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = topbar.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--topbar-h', `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // A new stage starts at its top.
  useEffect(() => {
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
  }, [view]);
  // Every view stays mounted and only the current one shows, so switching never loses work in progress
  // (a running export, a measurement, an A/B comparison).
  const views: [ViewId, ReactNode][] = [
    ['beat', <BeatStage playStep={step} />],
    ['chords', <PianoRoll playStep={step} />],
    [
      'sound',
      <>
        <SoundPanel />
        <SamplerPanel />
      </>,
    ],
    ['arrange', <ArrangeStage />],
    ['mix', <MixerPanel />],
    [
      'finish',
      <>
        <FinishPanel />
        <ExportPanel />
      </>,
    ],
    ['lessons', <LessonCatalog />],
    ['practice', <EarTrainingPanel />],
  ];
  return (
    <div className="app">
      <header className={`topbar${trackOpen ? ' more' : ''}`} ref={topbar}>
        <div className="brand">
          <span className="logo" aria-hidden>
            ◎
          </span>
          Loopwise
        </div>
        <Transport playing={playing} onToggle={() => void toggle()} />
        <button className="ghost small track-toggle" aria-expanded={trackOpen} onClick={() => setTrackOpen(!trackOpen)}>
          Track {trackOpen ? '▴' : '▾'}
        </button>
        <ScoreChip phone={phone} />
      </header>
      <div className={`shell${guideOpen ? '' : ' guide-closed'}`}>
        <StageNav />
        <main className="workspace">
          {views.map(([id, node]) => (
            <div key={id} className="view" hidden={view !== id}>
              {node}
            </div>
          ))}
        </main>
        {phone && sheetOpen && <div className="sheet-backdrop" onClick={() => useStore.getState().setSheetOpen(false)} />}
        <aside className={`rail${sheetOpen ? ' open' : ''}`} aria-label="Guide" hidden={!guideOpen && !phone}>
          {phone && <GuidePeek />}
          <button className="link small rail-hide" onClick={() => useStore.getState().setGuideOpen(false)} title="The coach score at the top brings it back">
            Hide guide ›
          </button>
          <LessonGuide />
          <div id="coach">
            <CoachPanel />
          </div>
          <StyleCard />
        </aside>
      </div>
    </div>
  );
}
