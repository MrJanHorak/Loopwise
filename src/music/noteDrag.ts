import type { Note } from './chords';

/** Where a dragged note ends up. Horizontal moves and resizes apply to the whole group; pitch only to the grabbed note. */
export function dragResult(d: { grab: Note; group: Note[]; dStep: number; dPitch: number; dLen: number }, cols: number, low: number, high: number): Note[] {
  const first = Math.min(...d.group.map((n) => n.step));
  const last = Math.max(...d.group.map((n) => n.step + n.length));
  const dStep = Math.max(-first, Math.min(cols - last, d.dStep));
  return d.group.map((n) => {
    const grabbed = n.step === d.grab.step && n.pitch === d.grab.pitch;
    const step = n.step + dStep;
    return {
      ...n,
      step,
      pitch: grabbed ? Math.max(low, Math.min(high, n.pitch + d.dPitch)) : n.pitch,
      length: Math.max(1, Math.min(cols - step, n.length + d.dLen)),
    };
  });
}
