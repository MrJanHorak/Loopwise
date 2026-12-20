import { finishKey, type FinishReport } from '../coach/finish';
import type { MixMeasurement } from '../coach/spectrum';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MusicalKey } from '../music/keys';
import { getStyle } from '../styles';
import { LESSONS, type LessonMark } from '../lessons';
import { normalizeSampler, type Sampler } from './sampler';
import { isViewId, stageForStep, type ViewId } from '../ui/stages';
import { flatMix, normalizeMix, type ChannelMix } from './mix';
import { cloneSound, normalizeSound, type Instrument, type Sound } from './sound';
import { cloneArrangement, DJ_TOOL, MAX_BARS, MAX_SECTIONS, totalBars, type Section } from '../engine/arrangement';
import {
  clampBpm,
  PART_IDS,
  emptyPattern,
  newProject,
  normalizeProject,
  STEPS,
  TRACK_IDS,
  VELOCITY_LEVELS,
  type Note,
  type NotePart,
  type PartId,
  type Project,
  type TrackId,
} from './schema';

/** Straight for styles that allow it, otherwise the middle of the style's swing range. */
/** Default sound with a style's changes laid over each instrument. */
function mergeSound(patch: NonNullable<ReturnType<typeof getStyle>['exampleSound']>): Sound {
  const base = cloneSound() as unknown as Record<string, Record<string, unknown>>;
  for (const [inst, values] of Object.entries(patch)) base[inst] = { ...base[inst], ...values };
  return base as unknown as Sound;
}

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
  /** The stage or area on screen (Beat, Mix, Lessons…). */
  view: ViewId;
  setView: (view: ViewId) => void;
  /** Phones only: whether the guide sheet is pulled up. Switching stage closes it. Not saved. */
  sheetOpen: boolean;
  setSheetOpen: (open: boolean) => void;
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
  /** Take some notes out and put others in, in one undoable change (used for drag-moves and resizes). */
  replaceNotes: (part: NotePart, remove: { step: number; pitch: number }[], add: Note[]) => void;
  /** Put a chord at a step, replacing whatever started there. */
  stampChord: (step: number, pitches: number[], length: number) => void;
  setHarmonyBars: (bars: number) => void;
  setMasterTarget: (target: number | null) => void;
  clearNotes: (part?: NotePart) => void;
  clearPattern: () => void;
  loadExample: () => void;
  startLesson: (id: string) => void;
  exitLesson: () => void;
  /** Lessons finished here ('done') or marked as already known ('known'). Nothing is locked: this only guides. */
  lessonsDone: Record<string, LessonMark>;
  markLesson: (id: string, mark: LessonMark | null) => void;
  /** The first-visit choice (start learning, or go straight to the studio) has been made. */
  welcomed: boolean;
  setWelcomed: (welcomed: boolean) => void;
  /** Whether the guide rail (lesson step, coach, recipe) is showing. */
  guideOpen: boolean;
  setGuideOpen: (open: boolean) => void;
  /** Kinds of file exported since the lesson started (djTool, loop, midi, stems, loopStems, rekordbox). Not saved. */
  exported: string[];
  noteExport: (kind: string) => void;
  setSampler: (patch: Partial<Sampler>) => void;
  /** Step to the next (or previous) slice on one step of a chopped sample. */
  cycleSlice: (step: number, dir: 1 | -1) => void;
  setHighlight: (h: Highlight) => void;
  /** Sections the coach points at ("Show me" on an arrangement tip). */
  sectionHighlight: number[] | null;
  /** Instruments the coach points at in the sound design panel. */
  soundHighlight: Instrument[] | null;
  setSoundHighlight: (i: Instrument[] | null) => void;
  /** Change one instrument's settings (values are clamped to their ranges). */
  setSound: <I extends Instrument>(inst: I, patch: Partial<Sound[I]>) => void;
  resetSound: (inst?: Instrument) => void;
  /** The last audio measurement and the project it was taken from (finishKey). Not saved. */
  finish: { key: string; report: FinishReport } | null;
  setFinish: (f: { key: string; report: FinishReport } | null) => void;
  /** A reference track the learner loaded, measured. The audio itself stays in the Finish panel. Not saved. */
  reference: { name: string; report: MixMeasurement } | null;
  setReference: (r: { name: string; report: MixMeasurement } | null) => void;
  /** A channel whose EQ the coach opens ("Show me" on an EQ tip). A new object each time, so pressing twice reopens it. */
  eqHighlight: { part: PartId } | null;
  /** Mixer channels the coach points at. */
  mixHighlight: PartId[] | null;
  setMixHighlight: (parts: PartId[] | null) => void;
  setEqHighlight: (part: PartId | null) => void;
  setChannel: (part: PartId, patch: Partial<ChannelMix>) => void;
  resetMix: () => void;
  /** Folder the learner keeps exported WAVs in, for the Rekordbox XML. A setting, not part of the project. */
  trackFolder: string;
  setTrackFolder: (folder: string) => void;
  setSectionHighlight: (sections: number[] | null) => void;
  /** Change one section. Returns false if it would make the track longer than MAX_BARS. */
  updateSection: (index: number, patch: Partial<Section>) => boolean;
  /** Switch one part on or off in a section. */
  toggleSectionPart: (index: number, part: PartId) => void;
  /** Insert a copy of a section right after it. */
  duplicateSection: (index: number) => boolean;
  removeSection: (index: number) => void;
  moveSection: (index: number, delta: -1 | 1) => void;
  resetArrangement: () => void;
}

const update = (s: State, patch: Partial<Project>): Partial<State> => ({ project: { ...s.project, ...patch } });

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      project: newProject(),
      lessonId: null,
      view: 'lessons',
      setView: (view) => set({ view, sheetOpen: false }),
      sheetOpen: false,
      setSheetOpen: (sheetOpen) => set({ sheetOpen }),
      highlight: null,
      sectionHighlight: null,
      trackFolder: '',
      lessonsDone: {},
      markLesson: (id, mark) =>
        set((s) => {
          const lessonsDone = { ...s.lessonsDone };
          if (mark) lessonsDone[id] = mark;
          else delete lessonsDone[id];
          return { lessonsDone };
        }),
      welcomed: false,
      setWelcomed: (welcomed) => set({ welcomed }),
      guideOpen: true,
      setGuideOpen: (guideOpen) => set({ guideOpen }),
      exported: [],
      noteExport: (kind) => set((s) => (s.exported.includes(kind) ? {} : { exported: [...s.exported, kind] })),
      setSampler: (patch) => set((s) => update(s, { sampler: normalizeSampler({ ...s.project.sampler, ...patch }) })),
      cycleSlice: (step, dir) =>
        set((s) => {
          const sm = s.project.sampler;
          const stepSlices = [...sm.stepSlices];
          stepSlices[step] = (stepSlices[step] + dir + sm.slices) % sm.slices;
          return update(s, { sampler: { ...sm, stepSlices } });
        }),
      mixHighlight: null,
      eqHighlight: null,
      soundHighlight: null,
      finish: null,
      reference: null,
      setFinish: (finish) => set({ finish }),
      setReference: (reference) => set({ reference }),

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
      replaceNotes: (part, remove, add) =>
        set((s) => {
          const field = part === 'keys' ? 'notes' : 'lead';
          const loop = s.project.harmonyBars * STEPS;
          const gone = new Set([...remove, ...add].map((n) => `${n.step}:${n.pitch}`));
          const kept = s.project[field].filter((n) => !gone.has(`${n.step}:${n.pitch}`));
          const added = add
            .filter((n) => n.step >= 0 && n.step < loop && n.pitch >= 24 && n.pitch <= 96)
            .map((n) => ({ ...n, length: Math.max(1, Math.min(n.length, loop - n.step)) }));
          return update(s, { [field]: [...kept, ...added] });
        }),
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
              // Styles with a signature sound (a log drum, a techno kick) bring it along; others keep yours.
              ...(style.exampleSound ? { sound: normalizeSound(mergeSound(style.exampleSound)) } : {}),
            }),
            highlight: null,
          };
        }),

      startLesson: (id) => {
        const lesson = LESSONS.find((l) => l.id === id);
        if (!lesson) return;
        set({
          project: lesson.start(),
          lessonId: id,
          welcomed: true,
          guideOpen: true,
          exported: [],
          // Open the stage the first step is done in.
          view: stageForStep(lesson, lesson.steps[0]),
          highlight: null,
          sectionHighlight: null,
          mixHighlight: null,
          soundHighlight: null,
          finish: null,
          reference: null,
        });
      },

      exitLesson: () => set({ lessonId: null, highlight: null, sectionHighlight: null, mixHighlight: null, soundHighlight: null }),
      setHighlight: (highlight) => set({ highlight }),
      setSectionHighlight: (sectionHighlight) => set({ sectionHighlight }),
      setMixHighlight: (mixHighlight) => set({ mixHighlight }),
      setEqHighlight: (part) => set({ eqHighlight: part ? { part } : null }),
      setSoundHighlight: (soundHighlight) => set({ soundHighlight }),
      setSound: (inst, patch) =>
        set((s) => ({
          ...update(s, { sound: normalizeSound({ ...s.project.sound, [inst]: { ...s.project.sound[inst], ...patch } }) }),
          soundHighlight: null,
        })),
      resetSound: (inst) =>
        set((s) => {
          const fresh = cloneSound();
          const sound = inst ? { ...s.project.sound, [inst]: fresh[inst] } : fresh;
          return { ...update(s, { sound }), soundHighlight: null };
        }),
      setChannel: (part, patch) =>
        set((s) => {
          // normalizeMix keeps every value in range (and stops the kick ducking itself).
          const mix = normalizeMix({ ...s.project.mix, [part]: { ...s.project.mix[part], ...patch } });
          return { ...update(s, { mix }), mixHighlight: null };
        }),
      resetMix: () => set((s) => ({ ...update(s, { mix: flatMix() }), mixHighlight: null })),
      setTrackFolder: (trackFolder) => set({ trackFolder: trackFolder.slice(0, 500) }),

      updateSection: (index, patch) => {
        const arr = get().project.arrangement;
        if (!arr[index]) return false;
        const next = { ...arr[index], ...patch };
        // A template's purpose no longer fits once the parts change; the editor then describes it automatically.
        if (patch.tracks || patch.build !== undefined) delete next.purpose;
        if (!next.build) delete next.build;
        const arrangement = arr.map((s, i) => (i === index ? next : s));
        if (totalBars(arrangement) > MAX_BARS) return false;
        set((s) => ({ ...update(s, { arrangement }), sectionHighlight: null }));
        return true;
      },
      toggleSectionPart: (index, part) => {
        const s = get().project.arrangement[index];
        if (!s) return;
        const on = s.tracks.includes(part);
        get().updateSection(index, { tracks: PART_IDS.filter((t) => (t === part ? !on : s.tracks.includes(t))) });
      },
      duplicateSection: (index) => {
        const arr = get().project.arrangement;
        if (!arr[index] || arr.length >= MAX_SECTIONS || totalBars(arr) + arr[index].bars > MAX_BARS) return false;
        const copy = { ...arr[index], tracks: [...arr[index].tracks] };
        set((s) => ({ ...update(s, { arrangement: [...arr.slice(0, index + 1), copy, ...arr.slice(index + 1)] }), sectionHighlight: null }));
        return true;
      },
      removeSection: (index) =>
        set((s) =>
          s.project.arrangement.length <= 1
            ? {}
            : { ...update(s, { arrangement: s.project.arrangement.filter((_, i) => i !== index) }), sectionHighlight: null },
        ),
      moveSection: (index, delta) =>
        set((s) => {
          const arr = [...s.project.arrangement];
          const j = index + delta;
          if (!arr[index] || !arr[j]) return {};
          [arr[index], arr[j]] = [arr[j], arr[index]];
          return { ...update(s, { arrangement: arr }), sectionHighlight: null };
        }),
      resetArrangement: () => set((s) => ({ ...update(s, { arrangement: cloneArrangement(DJ_TOOL) }), sectionHighlight: null })),
    }),
    {
      name: 'loopwise-project',
      version: 2,
      partialize: (s) => ({
        project: s.project,
        lessonId: s.lessonId,
        trackFolder: s.trackFolder,
        view: s.view,
        lessonsDone: s.lessonsDone,
        welcomed: s.welcomed,
        guideOpen: s.guideOpen,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        const project = normalizeProject(p.project);
        // Saves from before stages existed: open the beat if there is one, else the lessons.
        const started = TRACK_IDS.some((t) => project.pattern[t].some((v) => v > 0));
        return {
          ...current,
          project,
          view: isViewId(p.view) ? p.view : started ? 'beat' : 'lessons',
          lessonId: typeof p.lessonId === 'string' && LESSONS.some((l) => l.id === p.lessonId) ? p.lessonId : null,
          trackFolder: typeof p.trackFolder === 'string' ? p.trackFolder : '',
          lessonsDone: normalizeMarks(p.lessonsDone),
          // Anyone with a saved project has been here before.
          welcomed: p.welcomed === true || started,
          guideOpen: p.guideOpen !== false,
        };
      },
    },
  ),
);

function normalizeMarks(v: unknown): Record<string, LessonMark> {
  const out: Record<string, LessonMark> = {};
  if (v && typeof v === 'object')
    for (const [id, m] of Object.entries(v)) if ((m === 'done' || m === 'known') && LESSONS.some((l) => l.id === id)) out[id] = m;
  return out;
}

/** The latest measurement, only while it still matches the project. */
export function useFreshFinish(): FinishReport | null {
  return useStore((s) => (s.finish && s.finish.key === finishKey(s.project) ? s.finish.report : null));
}
