import { analyze, type CoachReport } from '../coach/analyze';
import { useFreshFinish, useStore } from '../project/store';
import type { FinishReport } from '../coach/finish';
import type { Project } from '../project/schema';
import { getStyle } from '../styles';

let last: { project: Project; measured: FinishReport | null; report: CoachReport } | null = null;

/** The coach's report for the current project. Shared, so the top bar, stage list and coach panel analyse once per change. */
export function useCoachReport(): CoachReport {
  const project = useStore((s) => s.project);
  const measured = useFreshFinish();
  if (!last || last.project !== project || last.measured !== measured) {
    last = { project, measured, report: analyze(project, getStyle(project.styleId), measured) };
  }
  return last.report;
}
