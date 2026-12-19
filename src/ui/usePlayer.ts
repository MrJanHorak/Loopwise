import { useCallback, useEffect, useState } from 'react';
import { Player } from '../engine/player';
import { useStore } from '../project/store';

/** One player for the whole app; it always reads the latest project, so edits are heard immediately. */
export const player = new Player(() => useStore.getState().project);

export function usePlayer() {
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(-1);

  const toggle = useCallback(async () => {
    if (player.playing) {
      player.stop();
      setPlaying(false);
      setStep(-1);
    } else {
      await player.start();
      setPlaying(true);
    }
  }, []);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = -2;
    const loop = () => {
      const s = player.currentStep();
      if (s !== last) {
        last = s;
        setStep(s);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.code !== 'Space' || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(t.tagName)) return;
      e.preventDefault();
      void toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  useEffect(() => () => player.stop(), []);

  return { playing, step, toggle };
}
