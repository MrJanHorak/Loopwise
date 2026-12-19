import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MusicalKey } from '../music/keys';
import { getStyle } from '../styles';
import { LESSONS } from '../lessons';
import {
  clampBpm,
  emptyPattern,
  newProject,
  normalizeProject,
  STEPS,
  VELOCITY_LEVELS,
  type Note,
  type NotePart,
  type PartId,
  type Project,
  type TrackId,
} from './schema';

/** Straight for styles that allow it, otherwise the middle of the style's swing range. */
export function defaultSwing(range: { min: number; max: number }): number {
  return range.min === 0 ? 0 : Math.round(((range.min + range.max) / 2) * 100) / 100;
}

/** Drop notes past the loop end and trim ones that overhang it. */
function trimNotes(notes: Note[], loopSteps: number): Note[] {
  return notes.filter((n) => n.step < loopSteps).map((n) => ({ ...n, length: Math.min(n.length, loopSteps - n.step) }));
}

export type Highlight = { track: PartId; steps: number[] }[] | null;

interface State {
  project: Project;
  lessonId: string | null;
  highlight: Highlight;
  setCell: (track: TrackId, step: number, value: number) => void;
  /** Click: off -> loud, on -> off. Returns the new velocity. */
  toggleStep: (track: TrackId, step: number) => number;
  /** Right-click: cycle loud -> medium -> soft. Returns the new velocity. */
  cycleVelocity: (track: TrackId, step: number) => number;
  setBpm: (bpm: number) => void;
  nudgeBpm: (delta: number) => void;
  setSwing: (swing: number) => void;
  setKey: (key: MusicalKey) => void;
  /** Switch genre. Keeps the pattern; the coach then judges it against the new style. */
  setStyle: (styleId: string) => void;
  setTitle: (title: string) => void;
  setArtist: (artist: string) => void;
  toggleMute: (track: PartId) => void;
  /** Add one piano-roll note (replacing any note that starts at the same step and pitch). */
  addNote: (note: Note, part?: NotePart) => void;
  removeNote: (step: number, pitch: number, part?: NotePart) => void;
  /** Put a chord at a step, replacing whatever started there. */
  stampChord: (step: number, pitches: number[], length: number) => void;
  setHarmonyBars: (bars: number) => void;
  setMasterTarget: (target: number | null) => void;
  clearNotes: (part?: NotePart) => void;
  clearPattern: () => void;
  loadExample: () => void;
  startLesson: (id: string) => void;
  exitLesson: () => void;
  setHighlight: (h: Highlight) => void;
}

const update = (s: State, patch: Partial<Project>): Partial<State> => ({ project: { ...s.project, ...patch } });

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      project: newProject(),
      lessonId: null,
      highlight: null,

      setCell: (track, step, value) =>
        set((s) => {
          const row = [...s.project.pattern[track]];
          row[step] = value;
          return update(s, { pattern: { ...s.project.pattern, [track]: row } });
        }),

      toggleStep: (track, step) => {
        const v = get().project.pattern[track][step] > 0 ? 0 : 1;
        get().setCell(track, step, v);
        return v;
      },

      cycleVelocity: (track, step) => {
        const cur = get().project.pattern[track][step];
        const i = VELOCITY_LEVELS.findIndex((l) => Math.abs(l - cur) < 0.01);
        const v = cur === 0 ? 1 : VELOCITY_LEVELS[(i + 1) % VELOCITY_LEVELS.length];
        get().setCell(track, step, v);
        return v;
      },

      setBpm: (bpm) => set((s) => update(s, { bpm: clampBpm(bpm) })),
      nudgeBpm: (delta) => set((s) => update(s, { bpm: clampBpm(s.project.bpm + delta) })),
      setSwing: (swing) => set((s) => update(s, { swing: Math.min(0.5, Math.max(0, swing)) })),
      setKey: (key) => set((s) => update(s, { key })),
      setStyle: (styleId) => set((s) => (getStyle(styleId).id === styleId ? update(s, { styleId }) : {})),
      setTitle: (title) => set((s) => update(s, { title })),
      setArtist: (artist) => set((s) => update(s, { artist })),
      toggleMute: (track) => set((s) => update(s, { mutes: { ...s.project.mutes, [track]: !s.project.mutes[track] } })),
      addNote: (note, part = 'keys') =>
        set((s) => {
          const field = part === 'keys' ? 'notes' : 'lead';
          return update(s, { [field]: [...s.project[field].filter((n) => !(n.step === note.step && n.pitch === note.pitch)), note] });
        }),
      removeNote: (step, pitch, part = 'keys') =>
        set((s) => {
          const field = part === 'keys' ? 'notes' : 'lead';
          return update(s, { [field]: s.project[field].filter((n) => !(n.step === step && n.pitch === pitch)) });
        }),
      stampChord: (step, pitches, length) =>
        set((s) =>
          update(s, {
            notes: [
              ...s.project.notes.filter((n) => n.step !== step),
              ...pitches.map((pitch) => ({ step, pitch, length, velocity: 0.8 })),
            ],
          }),
        ),
      setHarmonyBars: (bars) =>
        set((s) =>
          update(s, {
            harmonyBars: bars,
            // Drop notes past the new loop end and trim ones that overhang it.
            notes: trimNotes(s.project.notes, bars * STEPS),
            lead: trimNotes(s.project.lead, bars * STEPS),
          }),
        ),
      setMasterTarget: (masterTarget) => set((s) => update(s, { masterTarget })),
      clearNotes: (part = 'keys') => set((s) => update(s, part === 'keys' ? { notes: [] } : { lead: [] })),
      clearPattern: () => set((s) => ({ ...update(s, { pattern: emptyPattern() }), highlight: null })),

      loadExample: () =>
        set((s) => {
          const style = getStyle(s.project.styleId);
          return {
            ...update(s, {
              pattern: structuredClone(style.example),
              notes: style.exampleNotes ? style.exampleNotes() : [],
              lead: [],
              harmonyBars: 4,
              bpm: style.tempo.typical,
              swing: defaultSwing(style.swing),
              key: style.defaultKey,
              title: `${style.name} example`,
            }),
            highlight: null,
          };
        }),

      startLesson: (id) => {
        const lesson = LESSONS.find((l) => l.id === id);
        if (!lesson) return;
        set({ project: lesson.start(), lessonId: id, highlight: null });
      },

      exitLesson: () => set({ lessonId: null, highlight: null }),
      setHighlight: (highlight) => set({ highlight }),
    }),
    {
      name: 'loopwise-project',
      version: 2,
      partialize: (s) => ({ project: s.project, lessonId: s.lessonId }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return {
          ...current,
          project: normalizeProject(p.project),
          lessonId: typeof p.lessonId === 'string' && LESSONS.some((l) => l.id === p.lessonId) ? p.lessonId : null,
        };
      },
    },
  ),
);
