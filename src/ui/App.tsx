import { CoachPanel } from './CoachPanel';
import { ExportPanel } from './ExportPanel';
import { LessonPanel } from './LessonPanel';
import { EarTrainingPanel } from './EarTrainingPanel';
import { PianoRoll } from './PianoRoll';
import { MixerPanel } from './MixerPanel';
import { SoundPanel } from './SoundPanel';
import { FinishPanel } from './FinishPanel';
import { StepGrid } from './StepGrid';
import { StyleCard } from './StyleCard';
import { Transport } from './Transport';
import { usePlayer } from './usePlayer';

export function App() {
  const { playing, step, toggle } = usePlayer();
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>
            ◎
          </span>
          Loopwise
          <span className="tag">learn · build · get coached · DJ-ready</span>
        </div>
      </header>
      <main className="layout">
        <aside className="col left">
          <LessonPanel />
          <EarTrainingPanel />
        </aside>
        <div className="col center">
          <section className="panel studio">
            <Transport playing={playing} onToggle={() => void toggle()} />
            <StepGrid playStep={step} />
          </section>
          <PianoRoll playStep={step} />
          <SoundPanel />
          <MixerPanel />
          <FinishPanel />
          <ExportPanel />
        </div>
        <aside className="col right">
          <CoachPanel />
          <StyleCard />
        </aside>
      </main>
    </div>
  );
}
