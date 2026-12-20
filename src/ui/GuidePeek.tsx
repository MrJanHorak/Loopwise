import { useStore } from '../project/store';
import { useLessonProgress } from './LessonPanel';
import { useCoachReport } from './useCoach';

/**
 * Phones only: the strip at the top of the guide sheet. Collapsed, it still shows what to do next (the lesson step,
 * or the coach's top tip); tapping it pulls the whole guide up.
 */
export function GuidePeek() {
  const open = useStore((s) => s.sheetOpen);
  const setSheetOpen = useStore((s) => s.setSheetOpen);
  const { lesson, done, finished, current } = useLessonProgress();
  const report = useCoachReport();
  const tip = report.top[0];

  let label: string;
  let detail: string;
  if (lesson && current) {
    label = `Step ${done + 1} of ${lesson.steps.length} · ${current.title}`;
    detail = current.instruction;
  } else if (lesson && finished) {
    label = `🎉 ${lesson.title}: done`;
    detail = 'Tap for what to do next.';
  } else {
    label = `Coach · ${report.score}`;
    detail = tip ? tip.title : 'No issues found.';
  }

  return (
    <button className="peek" aria-expanded={open} onClick={() => setSheetOpen(!open)}>
      <span className="peek-grip" aria-hidden />
      <span className="peek-text">
        <b>{label}</b>
        <span>{detail}</span>
      </span>
      <span className="peek-chevron" aria-hidden>
        {open ? '▾' : '▴'}
      </span>
    </button>
  );
}
