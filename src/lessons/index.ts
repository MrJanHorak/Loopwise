import { analyze } from '../coach/analyze';
import { emptyPattern, hitSteps, newProject, patternFrom, type PartId, type Project, type TrackId } from '../project/schema';
import { AFROBEATS, AMAPIANO, getStyle, HOUSE, RNB, UK_GARAGE } from '../styles';
import { chordGroups, diatonicChord, soundingPitchClasses } from '../music/chords';
import { hasKick, isDrop, isDrumsOnly, totalBars, type Section } from '../engine/arrangement';
import { flatMix } from '../project/mix';
import { cloneSound } from '../project/sound';
import { pitchClassOf } from '../coach/analyze';
import { finishFindings, type FinishReport } from '../coach/finish';
import { SQUASH_DB } from '../export/master';

export interface LessonStep {
  title: string;
  instruction: string;
  /** The reason behind the step. Loopwise always teaches why, not just which button to press. */
  why: string;
  hint: string;
  highlight?: { track: PartId; steps: number[] }[];
  /** The studio stage this step is done in, when it isn't the lesson's usual one (see src/ui/stages.ts). */
  stage?: 'beat' | 'chords' | 'sound' | 'arrange' | 'mix' | 'finish';
  check: (p: Project, ctx: LessonContext) => boolean;
}

/** What lessons can see besides the project: the finishing measurements. */
export interface LessonContext {
  /** The last measurement, even if the project changed since (so tweaking a fader does not undo progress). */
  finish: FinishReport | null;
  /** Whether that measurement still matches the project. */
  fresh: boolean;
  /** A reference track has been loaded and measured. */
  reference: boolean;
  /** Kinds of file exported since the lesson started: djTool, loop, midi, stems, loopStems, rekordbox. */
  exported: string[];
}

export const NO_CONTEXT: LessonContext = { finish: null, fresh: false, reference: false, exported: [] };

/** 'done': finished in Loopwise. 'known': marked as already known, to skip it. */
export type LessonMark = 'done' | 'known';

export interface Lesson {
  id: string;
  level: number;
  skill: string;
  title: string;
  styleId: string;
  summary: string;
  start: () => Project;
  steps: LessonStep[];
  /** Shown when every step is done. */
  outro: string;
}

const has = (p: Project, id: TrackId, steps: number[]) => {
  const on = hitSteps(p.pattern[id]);
  return steps.every((s) => on.includes(s));
};

const OFFBEATS = [2, 6, 10, 14];

export const HOUSE_LESSON_1: Lesson = {
  id: 'house-1-four-on-the-floor',
  level: 1,
  skill: 'Beat',
  title: 'Your first house groove',
  styleId: 'house',
  summary: 'Build the classic house beat one sound at a time, then export it as a track a DJ can play.',
  start: () => newProject({ title: 'My first house groove', bpm: 100, styleId: 'house' }),
  steps: [
    {
      title: 'Four on the floor',
      instruction: 'Click steps 1, 5, 9 and 13 on the Kick row, then press Play.',
      why: 'Each numbered column is a 16th note, and every 4 columns make one beat. A kick on every beat is called "four-on-the-floor". It is the heartbeat of house, and the sound DJs lock on to when they beatmatch.',
      hint: 'The highlighted cells on the Kick row are steps 1, 5, 9 and 13.',
      highlight: [{ track: 'kick', steps: [0, 4, 8, 12] }],
      check: (p) => has(p, 'kick', [0, 4, 8, 12]),
    },
    {
      title: 'Add the backbeat',
      instruction: 'Add claps on steps 5 and 13: beats 2 and 4.',
      why: 'Layering a clap on beats 2 and 4 creates the "backbeat". It turns a pulse into a groove and gives people something to clap along to.',
      hint: 'Clap row, steps 5 and 13, right on top of the kicks.',
      highlight: [{ track: 'clap', steps: [4, 12] }],
      check: (p) => [4, 12].every((s) => p.pattern.clap[s] > 0 || p.pattern.snare[s] > 0),
    },
    {
      title: 'Off-beat hats',
      instruction: 'Put hats on steps 3, 7, 11 and 15. Use the Closed hat or Open hat row.',
      why: 'These steps sit exactly halfway between kicks (the "and" of each beat). A hat there makes the famous "boom-tss, boom-tss" bounce that pushes the groove forward.',
      hint: 'Try the Open hat row for a classic disco-house sound.',
      highlight: [{ track: 'openHat', steps: OFFBEATS }],
      check: (p) => OFFBEATS.every((s) => p.pattern.closedHat[s] > 0 || p.pattern.openHat[s] > 0),
    },
    {
      title: 'Set a house tempo',
      instruction: 'The tempo is 100 BPM, which is too slow for house. Set it between 118 and 128 BPM. 124 is a classic.',
      why: 'DJs mix records at similar tempos. Staying in the genre range means your track blends with other house records without the DJ stretching it.',
      hint: 'Use the BPM box at the top.',
      check: (p) => p.bpm >= 118 && p.bpm <= 128,
    },
    {
      title: 'A bass that dodges the kick',
      instruction: 'Add Sub bass notes on the off-beats (steps 3, 7, 11, 15). Keep them off the kick steps.',
      why: 'Kick and bass both live in the low end. If they hit together they blur into mud on a club system. Taking turns ("kick, bass, kick, bass") is the classic house bounce and keeps both punchy.',
      hint: 'Same columns as your off-beat hats. The bass plays the root note of the key at the top (A minor by default).',
      highlight: [{ track: 'bass', steps: OFFBEATS }],
      check: (p) => {
        const bass = hitSteps(p.pattern.bass);
        const kicks = new Set(hitSteps(p.pattern.kick));
        return bass.length >= 2 && bass.every((s) => !kicks.has(s));
      },
    },
    {
      title: 'Make it human',
      instruction:
        'Add closed hats on the other even steps (1, 5, 9, 13) and make them quieter, so you have at least 6 hats at mixed volumes. Then check the Coach: aim for 80 or more.',
      why: 'Real drummers never hit every note at the same volume. Loud off-beats with soft notes in between ("dynamics") are what separate a robotic loop from a groove.',
      hint: 'Right-click (or Shift-click) a step to cycle its volume: loud, medium, soft. Fainter cells are quieter.',
      highlight: [{ track: 'closedHat', steps: [0, 4, 8, 12] }],
      check: (p) => {
        const vels = [...hitSteps(p.pattern.closedHat).map((s) => p.pattern.closedHat[s]), ...hitSteps(p.pattern.openHat).map((s) => p.pattern.openHat[s])];
        const varied = vels.length >= 6 && new Set(vels).size > 1;
        return varied && analyze(p, getStyle(p.styleId)).score >= 80;
      },
    },
  ],
  outro:
    'You built a real house groove. Export it as a DJ tool: Loopwise turns your one-bar loop into a 104-bar track with drum-only intro and outro and the BPM and key tagged, ready for Rekordbox, Serato or Mixxx.',
};

const velocities = (p: Project, id: TrackId) => hitSteps(p.pattern[id]).map((s) => p.pattern[id][s]);
const score = (p: Project) => analyze(p, getStyle(p.styleId)).score;

export const TRAP_LESSON_1: Lesson = {
  id: 'trap-1-half-time',
  level: 1,
  skill: 'Beat',
  title: 'Trap: half-time and the 808',
  styleId: 'trap',
  summary: 'Learn the half-time feel, busy hi-hats and an 808 that rings out with the kick.',
  start: () => newProject({ title: 'My first trap beat', bpm: 140, styleId: 'trap', key: { tonic: 4, mode: 'minor' } }),
  steps: [
    {
      title: 'Kick on the 1, plus a surprise',
      instruction: 'Put a kick on step 1, then one more kick off the beat. Step 11 is a classic.',
      why: 'Trap kicks are sparse and syncopated: they land between beats as often as on them. That unpredictability gives trap its bounce.',
      hint: 'Kick row: step 1 and step 11.',
      highlight: [{ track: 'kick', steps: [0, 10] }],
      check: (p) => p.pattern.kick[0] > 0 && hitSteps(p.pattern.kick).length >= 2,
    },
    {
      title: 'One clap, on beat 3',
      instruction: 'Add a single clap on step 9, and none on steps 5 or 13.',
      why: 'This is "half-time". The tempo is 140, but one clap per bar makes it feel like 70. That is why trap feels heavy and fast at the same time.',
      hint: 'Clap row, step 9: the start of the third beat.',
      highlight: [{ track: 'clap', steps: [8] }],
      check: (p) => {
        const back = (s: number) => p.pattern.clap[s] > 0 || p.pattern.snare[s] > 0;
        return back(8) && !back(4) && !back(12);
      },
    },
    {
      title: 'Fill the hats',
      instruction: 'Put closed hats on at least 12 of the 16 steps.',
      why: 'Hats are the motor of trap. Moving at the full 140 BPM, they keep the energy up while the clap keeps it heavy.',
      hint: 'Fill the whole row, then remove a couple to make gaps.',
      highlight: [{ track: 'closedHat', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] }],
      check: (p) => hitSteps(p.pattern.closedHat).length >= 12,
    },
    {
      title: 'Make the hats talk',
      instruction: 'Right-click at least 4 hats to make them quieter.',
      why: 'Sixteen hats at the same volume sound like a machine gun. Loud and soft hats create a rhythm inside the rhythm, which is where trap producers show their style.',
      hint: 'Try loud on every 4th step, soft in between.',
      check: (p) => velocities(p, 'closedHat').filter((v) => v < 1).length >= 4,
    },
    {
      title: 'Add the 808',
      instruction: 'Put Sub bass notes on the same steps as your kicks.',
      why: 'In trap the 808 is the long, pitched tail of the kick. They hit together on purpose. Each 808 note rings until the next one, so fewer notes sound bigger.',
      hint: 'Copy your kick pattern onto the Sub bass row.',
      check: (p) => {
        const kicks = new Set(hitSteps(p.pattern.kick));
        const bass = hitSteps(p.pattern.bass);
        return bass.length >= 2 && bass.every((s) => kicks.has(s));
      },
    },
    {
      title: 'Coach check',
      instruction: 'Get your Coach score to 85 or more. Try a different key at the top and listen to how the 808 changes.',
      why: 'The 808 plays the root note of your key. Producers pick the key so the 808 hits hard on club speakers, roughly 40–60 Hz.',
      hint: 'Open the Coach panel and fix the top tip first.',
      check: (p) => score(p) >= 85,
    },
  ],
  outro: 'That is a real trap groove: half-time clap, talking hats and an 808 locked to the kick. Export it as a DJ tool or a loop to use under a vocal.',
};

export const BOOMBAP_LESSON_2: Lesson = {
  id: 'boombap-2-human-groove',
  level: 2,
  skill: 'Groove',
  title: 'Make the robot beat human',
  styleId: 'boombap',
  summary: 'Turn a stiff, machine-straight beat into a head-nodding boom bap groove with swing, accents and ghost notes.',
  start: () =>
    newProject({
      title: 'Robot to human',
      bpm: 90,
      styleId: 'boombap',
      key: { tonic: 2, mode: 'minor' },
      pattern: patternFrom({ kick: [0, 4, 8, 12], snare: [4, 12], closedHat: [0, 2, 4, 6, 8, 10, 12, 14] }),
    }),
  steps: [
    {
      title: 'Free the kick',
      instruction: 'Press Play and hear how stiff it is. Remove the kicks under the snares (steps 5 and 13), then add a kick off the beat, like step 8 or 11.',
      why: 'A kick on every beat marches. Hip-hop kicks dodge the snare and land in unexpected places, and that is what makes your head nod.',
      hint: 'Kick row: click steps 5 and 13 to remove them, then click step 11.',
      highlight: [{ track: 'kick', steps: [4, 12, 10] }],
      check: (p) => {
        const k = hitSteps(p.pattern.kick);
        return k.includes(0) && !k.includes(4) && !k.includes(12) && k.some((s) => s % 4 !== 0);
      },
    },
    {
      title: 'Add swing',
      instruction: 'Move the Swing slider to between 10% and 40%. Listen while you drag it.',
      why: 'Swing pushes every second 16th a little late. It is the "lazy" feel of classic drum machines like the MPC and SP-1200, and the sound of boom bap.',
      hint: 'The Swing slider is at the top, next to BPM. Around 25% is a good start.',
      check: (p) => p.swing >= 0.1 && p.swing <= 0.4,
    },
    {
      title: 'Accent the hats',
      instruction: 'Right-click every other hat to make it quieter, so loud and soft hats alternate.',
      why: 'Drummers hit some notes harder than others. Loud-soft patterns ("accents") are a big part of what makes a groove feel played instead of programmed.',
      hint: 'Make steps 3, 7, 11 and 15 quieter.',
      highlight: [{ track: 'closedHat', steps: [2, 6, 10, 14] }],
      check: (p) => {
        const v = velocities(p, 'closedHat');
        return v.length >= 6 && new Set(v).size > 1;
      },
    },
    {
      title: 'A ghost note',
      instruction: 'Add a quiet snare somewhere other than steps 5 and 13, e.g. step 16. Right-click it until it is soft.',
      why: 'Ghost notes are soft snare hits between the main ones. You barely hear them, but you feel the extra movement.',
      hint: 'Snare row, step 16, then right-click it twice so it is faint.',
      highlight: [{ track: 'snare', steps: [15] }],
      check: (p) => hitSteps(p.pattern.snare).some((s) => s !== 4 && s !== 12 && p.pattern.snare[s] < 1),
    },
    {
      title: 'Lock the bass to the kick',
      instruction: 'Add Sub bass notes on some of your kick steps.',
      why: 'In hip-hop the bass usually doubles the kick, so they hit as one fat low note. (House does the opposite. Styles have different rules!)',
      hint: 'Copy two or three of your kicks onto the Sub bass row.',
      check: (p) => {
        const kicks = new Set(hitSteps(p.pattern.kick));
        const bass = hitSteps(p.pattern.bass);
        return bass.length >= 2 && bass.every((s) => kicks.has(s));
      },
    },
    {
      title: 'Coach check',
      instruction: 'Get your Coach score to 85 or more.',
      why: 'The coach now checks your beat against the boom bap recipe instead of the house one, so the same pattern can be "right" in one style and "wrong" in another.',
      hint: 'Fix the top tip first.',
      check: (p) => score(p) >= 85,
    },
  ],
  outro: 'You took a robotic beat and gave it feel: a free kick, swing, accents and a ghost note. Those four tools work in every style. Export a 4-bar loop to rap or sing over.',
};

const chordsOf = (p: Project) => chordGroups(p.notes).filter((g) => g.pitches.length >= 3);
const BAR_STARTS = [0, 16, 32, 48];

export const RNB_LESSON_3: Lesson = {
  id: 'rnb-3-chords',
  level: 3,
  skill: 'Bass & harmony',
  title: 'Chords that feel like R&B',
  styleId: 'rnb',
  summary: 'Build a four-chord R&B loop with 7ths and 9ths, and hear the bass follow every chord change.',
  start: () =>
    newProject({
      title: 'Late night chords',
      bpm: 90,
      swing: 0.2,
      styleId: 'rnb',
      key: { tonic: 5, mode: 'minor' },
      harmonyBars: 4,
      // R&B drums from the style example, but no bass yet: the learner adds it in step 4.
      pattern: { ...structuredClone(RNB.example), bass: emptyPattern().bass },
    }),
  steps: [
    {
      title: 'The home chord',
      instruction: 'In Chords & melody, pick the "i" chord (Fm) on the palette and click the first column of bar 1.',
      why: 'Every key has a home chord, built on its first note. It feels like rest. Songs leave home and come back, and that journey is what moves people.',
      hint: 'The highlighted column is bar 1, beat 1. Any row works: the palette places the whole chord.',
      highlight: [{ track: 'keys', steps: [0] }],
      check: (p) => chordsOf(p).some((g) => g.step === 0 && g.pitches[0] % 12 === p.key.tonic),
    },
    {
      title: 'A four-chord loop',
      instruction: 'Place a chord at the start of bars 2, 3 and 4. Try VI, III, then VII.',
      why: 'Chords built from the same key always fit together. "i – VI – III – VII" is a classic minor loop: it drifts away from home and the last chord pulls you back to the start.',
      hint: 'One chord per bar, each one bar long. Listen to how the mood changes on each.',
      highlight: [{ track: 'keys', steps: BAR_STARTS }],
      check: (p) => {
        const c = chordsOf(p).filter((g) => BAR_STARTS.includes(g.step));
        return c.length === 4 && new Set(c.map((g) => g.pitches[0] % 12)).size >= 3;
      },
    },
    {
      title: 'Make them 7ths',
      instruction: 'Switch the palette to 7ths and place all four chords again over the old ones.',
      why: 'A 7th chord adds a fourth note on top. It softens the chord and makes it sound warm and a little wistful: the sound of R&B and neo-soul.',
      hint: 'Placing a chord where one already starts replaces it.',
      check: (p) => {
        const c = chordsOf(p);
        return c.length >= 4 && c.every((g) => g.pitches.length >= 4);
      },
    },
    {
      title: 'Bring in the bass',
      instruction: 'Add Sub bass notes on steps 1 and 11 in the step sequencer, then press Play.',
      why: 'The sub bass plays the root of whichever chord is sounding, so one bass pattern follows all four chords. Bass on the root makes each chord change land with weight.',
      hint: 'Sub bass row, steps 1 and 11 (with the kicks).',
      highlight: [{ track: 'bass', steps: [0, 10] }],
      check: (p) => p.pattern.bass[0] > 0 && hitSteps(p.pattern.bass).length >= 2,
    },
    {
      title: 'Add colour with a 9th',
      instruction: 'Switch to 9ths and replace one chord, for example the last one.',
      why: 'A 9th adds a fifth note that floats above the chord. Used on one or two chords it adds colour without getting cluttered.',
      hint: 'Pick a chord on the 9ths palette and click the start of bar 4.',
      check: (p) => chordsOf(p).some((g) => g.pitches.length >= 5),
    },
    {
      title: 'Coach check',
      instruction: 'Get your Coach score to 85 or more, with every note in the key.',
      why: 'Notes outside the key clash with the bass. The palette keeps you in key, but single notes can stray. Out-of-key notes show up red.',
      hint: 'Open the Coach and fix the top tip first.',
      check: (p) => score(p) >= 85 && !analyze(p, getStyle(p.styleId)).findings.some((f) => f.id === 'outOfKey'),
    },
  ],
  outro: 'You wrote a real R&B progression with 7ths and 9ths, and a bass that follows it. In the DJ tool export, the chords arrive in the Main section and carry the Break.',
};

const MOTIF_END = 32; // bars 1-2

export const HOOK_LESSON_4: Lesson = {
  id: 'hook-4-melody',
  level: 4,
  skill: 'Melody & hooks',
  title: 'Write a hook people remember',
  styleId: 'house',
  summary: 'Write a two-bar motif over house chords, land it on chord notes, then repeat it with a twist: the recipe behind most hooks.',
  start: () => {
    const key = { tonic: 9, mode: 'minor' as const };
    // Am7 - Fmaj7 - G7 - Am7, one chord per bar
    const notes = [0, 5, 6, 0].flatMap((degree, bar) =>
      diatonicChord(key, degree, 4).pitches.map((pitch) => ({ step: bar * 16, pitch, length: 16, velocity: 0.7 })),
    );
    return newProject({ title: 'My first hook', bpm: 124, styleId: 'house', key, harmonyBars: 4, pattern: structuredClone(HOUSE.example), notes });
  },
  steps: [
    {
      title: 'A two-bar motif',
      instruction: 'In Chords & melody, switch to Melody. Place 3 to 8 short notes in bars 1 and 2.',
      why: 'A hook starts as a "motif": a tiny musical idea, short enough to remember after one listen. Fewer notes with space between them is easier to remember than a long run.',
      hint: 'Length 1/8 is a good start. Stay on the lighter rows: those notes are in the key.',
      highlight: [{ track: 'lead', steps: [0, 4, 8, 12, 16, 20, 24, 28] }],
      check: (p) => {
        const n = p.lead.filter((x) => x.step < MOTIF_END).length;
        return n >= 3 && n <= 8;
      },
    },
    {
      title: 'Start on a chord note',
      instruction: 'Make sure there is a melody note on the very first step that is also a note of the Am7 chord (A, C, E or G).',
      why: 'Notes that belong to the chord underneath sound stable and "right", especially on the beat. Starting there anchors the hook, so the notes that follow can wander more freely.',
      hint: 'The faint purple notes behind the melody are the chord. Put a melody note on step 1 on one of their rows, an octave higher if you like.',
      highlight: [{ track: 'lead', steps: [0] }],
      check: (p) => {
        const first = p.lead.find((n) => n.step === 0);
        return !!first && soundingPitchClasses(p.notes, 0).has(first.pitch % 12);
      },
    },
    {
      title: 'Repeat it with a twist',
      instruction: 'Copy your motif\'s rhythm into bars 3 and 4, but change at least one note, usually the last one.',
      why: 'Repetition makes a hook stick; a small change keeps it interesting. Musicians call it "call and response" or a question and an answer. Bar 3 asks again, the changed ending answers.',
      hint: 'Place notes at the same positions in bars 3–4 as in bars 1–2, then move one of them up or down.',
      highlight: [{ track: 'lead', steps: [32, 36, 40, 44, 48, 52, 56, 60] }],
      check: (p) => {
        const first = p.lead.filter((n) => n.step < MOTIF_END);
        const second = p.lead.filter((n) => n.step >= MOTIF_END);
        if (first.length === 0 || second.length === 0) return false;
        const pitchAt = new Map(second.map((n) => [n.step - MOTIF_END, n.pitch]));
        const repeated = first.filter((n) => pitchAt.has(n.step)).length;
        const changed = first.some((n) => pitchAt.has(n.step) && pitchAt.get(n.step) !== n.pitch) || second.length !== first.length;
        return repeated / first.length >= 0.75 && changed;
      },
    },
    {
      title: 'Coach check',
      instruction: 'Get your Coach score to 85 or more. Press Play and sing the hook back. If you can, it works.',
      why: 'The coach checks that melody notes on the beat fit the chords, the melody has space to breathe, and it stays in a singable range.',
      hint: 'Fix the top tip first. "Show me" highlights the notes it means.',
      check: (p) => score(p) >= 85 && p.lead.length >= 4,
    },
  ],
  outro: 'You wrote a real hook: a motif, anchored on a chord note, repeated with a twist. In the DJ tool export the hook plays in Main and Main 2 but stays out of the Break, so it feels like a payoff when it comes back.',
};

const djEnd = (s: Section | undefined) => !!s && isDrumsOnly(s) && hasKick(s) && s.bars >= 16;
const ARRANGEMENT_FINDINGS = ['arrPhrase', 'arrIntro', 'arrOutro', 'arrBuild', 'arrNoBreak'];

export const ARRANGE_LESSON_5: Lesson = {
  id: 'arrange-5-dj-tool',
  level: 5,
  skill: 'Arrangement',
  title: 'Turn a loop into a 3-minute DJ tool',
  styleId: 'house',
  summary: 'Your loop plays for 64 bars with everything on. Shape it into intro, break, build-up, drop and outro, the way club tracks are built.',
  start: () => {
    const key = { tonic: 9, mode: 'minor' as const };
    const notes = [0, 5, 6, 0].flatMap((degree, bar) =>
      diatonicChord(key, degree, 4).pitches.map((pitch) => ({ step: bar * 16, pitch, length: 16, velocity: 0.7 })),
    );
    const hook: [number, number][] = [[0, 69], [4, 72], [10, 71], [16, 65], [32, 69], [36, 72], [42, 71], [48, 67]];
    const lead = hook.map(([step, pitch]) => ({ step, pitch, length: 2, velocity: 0.9 }));
    const all: Section['tracks'] = ['kick', 'snare', 'clap', 'closedHat', 'openHat', 'bass', 'keys', 'lead'];
    return newProject({
      title: 'My DJ tool',
      bpm: 124,
      styleId: 'house',
      key,
      harmonyBars: 4,
      pattern: structuredClone(HOUSE.example),
      notes,
      lead,
      arrangement: [{ name: 'Loop', bars: 64, tracks: all }],
    });
  },
  steps: [
    {
      title: 'An intro for the DJ',
      instruction: 'In Arrange, press Duplicate on the Loop section. Then click the first one, name it Intro, make it 16 bars and switch off Bass, Chords and Melody.',
      why: 'A DJ mixes your track in over the end of another one. For those first 16 bars both tracks play at once: if yours has a bassline or chords, they clash with the other track\'s. Drums alone blend with anything.',
      hint: 'Keep the Kick on: the DJ needs it to line up the beats.',
      check: (p) => djEnd(p.arrangement[0]) && p.arrangement.length >= 2,
    },
    {
      title: 'An outro too',
      instruction: 'Make the last section drums only as well, at least 16 bars. Duplicate the Intro and move the copy to the end, or edit the last section.',
      why: 'The outro is where the DJ brings the next track in. Same idea as the intro, in reverse.',
      hint: 'Duplicate the Intro, then press "Move →" until the copy is last. The Loop section should stay in the middle.',
      check: (p) => p.arrangement.length >= 3 && djEnd(p.arrangement[p.arrangement.length - 1]),
    },
    {
      title: 'Drop the kick: a break',
      instruction: 'Somewhere in the middle, add a section without the kick: a "break". 8 or 16 bars is typical.',
      why: 'When the kick stops, the floor feels it. Chords and melody take over, tension rises, and everyone waits for the kick to come back. That return is the biggest moment in a club track.',
      hint: 'Duplicate the Loop section, then switch Kick off on one of the copies. Leave Chords on so the break still has music.',
      check: (p) => p.arrangement.slice(1, -1).some((s) => !hasKick(s)),
    },
    {
      title: 'Build the tension',
      instruction: 'Add an 8-bar build-up right before the drop: a section with the kick and bass back in. Tick "Build-up" on it.',
      why: 'A snare roll that speeds up and a rising noise sweep are the classic build-up. They tell the crowd exactly when the drop lands. The bigger the contrast before the drop, the harder it hits.',
      hint: 'You need a full section after the break: duplicate Loop and move the copy after it. Then tick Build-up on the break (or an 8-bar copy of it). "Hear the way in" on the drop plays the transition.',
      check: (p) => p.arrangement.some((s, i) => s.build && isDrop(p.arrangement[i + 1])),
    },
    {
      title: 'Count the phrases',
      instruction: 'Make every section a multiple of 8 bars and the whole track at least 96 bars (about 3 minutes). Clear every arrangement tip in the Coach.',
      why: 'DJs count in 8-bar phrases and change tracks on phrase boundaries. When every section lands on a phrase, your cue points line up with how they count.',
      hint: 'The time under the arrangement shows the total. "Show me" on a coach tip points at the section it means.',
      check: (p) =>
        totalBars(p.arrangement) >= 96 &&
        !analyze(p, getStyle(p.styleId)).findings.some((f) => ARRANGEMENT_FINDINGS.includes(f.id)),
    },
  ],
  outro: 'That is a real DJ tool: a mixable intro, a break, a build-up, a drop and a clean outro, all on 8-bar phrases. Export it: the section start times go in the file\'s comment, so DJs can set cue points straight away.',
};

const MIX_FINDINGS = ['mixLowCentre', 'mixLowReverb', 'mixMud', 'mixSidechain', 'mixHarsh', 'mixBuried', 'mixWash'];

const findings = (p: Project) => analyze(p, getStyle(p.styleId)).findings.map((f) => f.id);
const SOUND_FINDINGS = ['soundKickTail', 'soundKickDull', 'soundSubOnly', 'soundBassFizz', 'soundLeadSlow'];

const sampleHits = (p: Project) => hitSteps(p.pattern.sample);
/** Different slices the Sample row plays, and whether any hit plays a slice other than its in-order one. */
const chopUse = (p: Project) => {
  const hits = sampleHits(p);
  const slices = new Set(hits.map((s) => p.sampler.stepSlices[s]));
  return { different: p.sampler.slices > 1 ? slices.size : 0, flipped: hits.some((s) => p.sampler.stepSlices[s] !== s % p.sampler.slices) };
};

export const CHOP_LESSON_6: Lesson = {
  id: 'chop-6-flip-it',
  level: 6,
  skill: 'Sound design',
  title: 'Chop your own sample',
  styleId: 'house',
  summary: 'Resample your chords, chop them into slices and play them back in a new order: the classic way to flip a sample into a new idea.',
  start: () => {
    const style = getStyle('house');
    const key = style.defaultKey;
    // Four 7th chords, one per bar (i7, VImaj7, IIImaj7, VII7): rich material to chop.
    const notes = [0, 5, 2, 6].flatMap((degree, bar) =>
      diatonicChord(key, degree, 4).pitches.map((pitch) => ({ step: bar * 16, pitch, length: 16, velocity: 0.7 })),
    );
    return newProject({ title: 'Chop it up', styleId: 'house', bpm: style.tempo.typical, key, pattern: structuredClone(style.example), notes, harmonyBars: 4 });
  },
  steps: [
    {
      title: 'Resample your chords',
      instruction: 'In Sound, find the Sampler and press "Resample my chords & melody".',
      why: 'Resampling means recording your own parts to audio and treating that audio as raw material. A lot of house, hip-hop and garage is built from chopped samples. Using your own chords means there is nothing to clear: it is all yours.',
      hint: 'The Sampler is below the instrument tabs in Sound. You can also load a file of your own instead.',
      stage: 'sound',
      check: (p) => !!p.sampler.sampleId,
    },
    {
      title: 'Chop it',
      instruction: 'Set Chop to 8. Then click the slice pads to hear each piece on its own.',
      why: 'The four bars of chords split into 8 slices of half a bar each. Cutting on the beat grid keeps every slice in time, so any slice can land on any step and still groove.',
      hint: 'Chop is the row of buttons next to Pitch: Off, 2, 4, 8, 16. 4 or 16 work too.',
      stage: 'sound',
      check: (p) => p.sampler.slices >= 4,
    },
    {
      title: 'Play the chops',
      instruction: 'In Beat, put at least 4 hits on the Sample row. Steps 1, 4, 7 and 11 make a good bounce.',
      why: 'Each hit plays its slice until the next hit on the row cuts it off, just like the pads of a hardware sampler. Hits placed off the beat turn long chords into short, rhythmic stabs.',
      hint: 'The Sample row is the pink one at the bottom of the grid.',
      highlight: [{ track: 'sample', steps: [0, 3, 6, 10] }],
      stage: 'beat',
      check: (p) => sampleHits(p).length >= 4,
    },
    {
      title: 'Flip it',
      instruction: 'Back in Sound, change which slice your hits play: click the step numbers under "Which slice each step plays". Use at least 3 different slices, out of order.',
      why: 'This is the flip: the same chords in a new order make a progression and a rhythm that were never in the original. Producers often take one chord stab from one place and the next from somewhere else entirely.',
      hint: 'The bright steps are the ones with hits. Each click moves a step to the next slice and plays it.',
      stage: 'sound',
      check: (p) => chopUse(p).different >= 3 && chopUse(p).flipped,
    },
    {
      title: 'Let the chops lead',
      instruction: 'In Chords & melody, press "Mute chords" so the chopped version takes over.',
      why: 'The chops and the original chords play the same notes in a different order, so together they clash. Muting the original lets the flip carry the harmony; the bass still follows the key.',
      hint: 'The Mute chords button is at the top of the piano roll, with the Chords tab selected.',
      stage: 'chords',
      check: (p) => p.mutes.keys,
    },
    {
      title: 'Coach check',
      instruction: 'Get your Coach score to 85 or more.',
      why: 'The coach checks the groove around your chops: the kick, the backbeat and the bass still have to work.',
      hint: 'Open the coach for the top tip. If the score is low, look at the bass and the kick first.',
      check: (p) => score(p) >= 85,
    },
  ],
  outro: 'You flipped a sample. Try it on a file of your own, or chop at 16 and play single slices as drum hits. In Mix, the Sample channel takes EQ, reverb and sidechain like any other part.',
};

export const SOUND_LESSON_6: Lesson = {
  id: 'sound-6-design',
  level: 6,
  skill: 'Sound design',
  title: 'Shape your own sounds',
  styleId: 'house',
  summary: 'The parts are right but the sounds are weak: a dull, boomy kick, a bass that vanishes on phones and a melody that fades in too slowly. Fix each one with envelopes, pitch and filters.',
  start: () => {
    const p = ARRANGE_LESSON_5.start();
    const sound = cloneSound();
    sound.kick = { ...sound.kick, punch: 100, tune: 62, decay: 0.9 };
    sound.bass = { ...sound.bass, wave: 'sine', harmonics: 0 };
    sound.lead = { ...sound.lead, attack: 0.2, decay: 0.9 };
    return { ...p, title: 'Weak sounds', arrangement: newProject().arrangement, mix: flatMix(), sound };
  },
  steps: [
    {
      title: 'Give the kick punch',
      instruction: 'In Sound design, open Kick and raise Punch to 180 Hz or more. Press Hear it after each change.',
      why: 'A synth kick is a sine wave whose pitch drops very fast. The higher it starts, the harder the "knock" at the front. That knock is what you feel on a club system.',
      hint: 'Try the "Punchy techno" preset to hear an extreme version, then find your own.',
      check: (p) => p.sound.kick.punch >= 180,
    },
    {
      title: 'Shorten the boom',
      instruction: 'Lower the kick\'s Decay until the coach stops saying the boom runs into the bass.',
      why: 'In house the bass plays between the kicks. If the kick still rings when the bass starts, two low sounds pile up and the low end turns to mud. Shorter kick, cleaner bass.',
      hint: 'Press Play and listen to the bass notes: they get clearer as the kick gets shorter. Around 0.4 s works at 124 BPM.',
      check: (p) => !findings(p).includes('soundKickTail'),
    },
    {
      title: 'Tune the kick to the key',
      instruction: 'Set the kick\'s Tune to A, the root of this track\'s key (55 Hz). The "Tune to A" button does it for you.',
      why: 'A kick has a pitch. Tuned to the key, it rings in harmony with the bass instead of clashing with it, and the low end sounds fuller.',
      hint: 'Watch the note name next to Tune: it should read A.',
      check: (p) => {
        const k = pitchClassOf(p.sound.kick.tune);
        return k.pc === p.key.tonic && Math.abs(k.cents) <= 50;
      },
    },
    {
      title: 'Make the bass audible everywhere',
      instruction: 'Open Bass and turn up Harmonics to about 20%, or try the Triangle or Saw wave with the Cutoff below 1,500 Hz.',
      why: 'Phones and laptops can\'t play a pure sub. Harmonics are higher copies of the note that those speakers can play, so your brain still "hears" the bassline even when the sub is missing.',
      hint: 'Listen on your laptop speakers: with harmonics on, the bassline appears.',
      check: (p) => !findings(p).some((id) => id === 'soundSubOnly' || id === 'soundBassFizz'),
    },
    {
      title: 'Turn the melody into a pluck',
      instruction: 'Open Melody: bring Attack under 20 ms and Pluck under 0.35 s.',
      why: 'Every synth note has an envelope: how fast it starts (attack) and how its tone and volume change after. A fast attack and a quick filter close make a "pluck" that keeps the rhythm of short notes. A slow attack is for long pads.',
      hint: 'The "Short pluck" preset is a good starting point.',
      check: (p) => !findings(p).includes('soundLeadSlow') && p.sound.lead.decay <= 0.35,
    },
    {
      title: 'Coach check',
      instruction: 'Clear every sound tip in the Coach and get the score to 85 or more.',
      why: 'The coach checks the sounds against the groove: kick length against the bass, attack against note length, and whether the bass survives small speakers.',
      hint: '"Show me" opens the instrument a tip is about.',
      check: (p) => !findings(p).some((id) => SOUND_FINDINGS.includes(id)) && analyze(p, getStyle(p.styleId)).score >= 85,
    },
  ],
  outro: 'You designed a punchy, tuned kick, a bass that works on any speaker and a plucky lead. These three ideas (pitch envelopes, filters and attack) are behind almost every synth sound you will ever make.',
};

export const MIX_LESSON_7: Lesson = {
  id: 'mix-7-muddy',
  level: 7,
  skill: 'Mixing',
  title: 'Fix a muddy mix',
  styleId: 'house',
  summary: 'This house track has good parts but a bad mix: a wobbly, washed-out low end, harsh hats and a buried hook. Fix it one move at a time, the way engineers do.',
  start: () => {
    const p = ARRANGE_LESSON_5.start();
    const mix = flatMix();
    mix.bass = { ...mix.bass, pan: 0.6, reverb: 0.5 };
    mix.kick = { ...mix.kick, reverb: 0.35 };
    mix.closedHat = { ...mix.closedHat, level: 5 };
    mix.lead = { ...mix.lead, level: -14 };
    return { ...p, title: 'Muddy mix', arrangement: newProject().arrangement, mix };
  },
  steps: [
    {
      title: 'Low end in the middle',
      instruction: 'In the Mixer, set the Bass pan back to centre (C). Double-click the slider to snap it.',
      why: 'Many club systems play bass in mono, and a DJ booth monitor may be a single speaker. A panned bass gets weaker or vanishes there. Kick and bass always sit dead centre.',
      hint: 'Press Play first, then move the slider: you will hear the bass jump into the middle.',
      check: (p) => !findings(p).includes('mixLowCentre'),
    },
    {
      title: 'Keep the low end dry',
      instruction: 'Turn Reverb down to 0% on the Kick and the Bass.',
      why: 'Reverb makes a sound ring on after it stops. On the kick and bass that blurs every hit into a rumble, and the punch is gone. Low end stays dry; space goes on higher sounds.',
      hint: 'Listen to the kick while you turn its reverb down: it gets tighter and harder.',
      check: (p) => !findings(p).includes('mixLowReverb'),
    },
    {
      title: 'Cut the mud',
      instruction: 'Set Low cut to 120 Hz or higher on Chords and Melody.',
      why: 'Chords and leads carry low frequencies you do not need from them. On top of the bass, those pile up into "mud". A low cut (high-pass filter) removes them, so each part owns its own range.',
      hint: 'Toggle the low cut on and off with the loop playing: the chords barely change on their own, but the bass gets clearer.',
      check: (p) => !findings(p).includes('mixMud'),
    },
    {
      title: 'Let the kick push: sidechain',
      instruction: 'Turn up Sidechain on the Bass and Chords to about 40-60%.',
      why: 'Every time the kick hits, the bass and chords now dip for a moment and swell back. The kick gets room to punch through, and the track gets the pumping feel of house and techno.',
      hint: 'Try 100% on the chords for a moment to hear the pump clearly, then back it off.',
      check: (p) => !findings(p).includes('mixSidechain') && p.mix.bass.duck >= 0.3,
    },
    {
      title: 'Balance the levels',
      instruction: 'Bring the Closed hat down to 0 dB or lower, and the Melody up to between −6 and 0 dB.',
      why: 'Mixing is mostly about levels. Harsh hats tire ears on a loud system, and a hook nobody can hear is no hook. Aim for every part being clear while the kick stays the loudest thing.',
      hint: 'Close your eyes and listen: can you hum the melody? Are the hats poking your ears?',
      check: (p) => !findings(p).some((id) => id === 'mixHarsh' || id === 'mixBuried'),
    },
    {
      title: 'Add space and width',
      instruction: 'Give the Clap or Chords some reverb (15-40%), and pan the Closed hat a little left or right. Then clear every mix tip in the Coach.',
      why: 'A little reverb on the clap and chords puts them in a room. Panning a hat spreads the groove across the speakers. The low end stays centred and dry, so the mix gets wide without getting weak.',
      hint: 'Small moves: 20-30% pan is plenty for a hat.',
      check: (p) =>
        (['clap', 'keys'] as const).some((id) => p.mix[id].reverb >= 0.15) &&
        (['closedHat', 'clap'] as const).some((id) => Math.abs(p.mix[id].pan) >= 0.2) &&
        !findings(p).some((id) => MIX_FINDINGS.includes(id)),
    },
  ],
  outro: 'Clean low end, a pumping sidechain, balanced levels and some space: that is the core of every mix. Export it and compare it with the muddy version in Check loudness: a clean mix can usually go louder before the limiter has to squash it.',
};

const measuredIds = (p: Project, r: FinishReport | null) => (r ? finishFindings(r, p, [], getStyle(p.styleId)).map((f) => f.id) : null);

const eqOk = (lo: number, hi: number) => (f: number) => f >= lo && f <= hi;
const hatsSounding = (p: Project) => (['closedHat', 'openHat'] as const).filter((id) => !p.mutes[id] && hitSteps(p.pattern[id]).length > 0);

export const EQ_LESSON_7: Lesson = {
  id: 'eq-7-carve',
  level: 7,
  skill: 'Mixing',
  title: 'Carve space with EQ',
  styleId: 'house',
  summary: 'Every part is in, but they fight: boomy chords, fizzy hats, a melody you can\'t quite hear and a kick with no click. Give each part its own frequency range.',
  start: () => {
    const p = ARRANGE_LESSON_5.start();
    const mix = flatMix();
    mix.keys = { ...mix.keys, level: 2, eqLow: 5 };
    mix.lead = { ...mix.lead, eqMid: -5, eqMidFreq: 2500 };
    mix.closedHat = { ...mix.closedHat, eqHigh: 6 };
    mix.openHat = { ...mix.openHat, eqHigh: 6 };
    mix.bass = { ...mix.bass, duck: 0.5 };
    return { ...p, title: 'Crowded mix', arrangement: newProject().arrangement, mix, sound: cloneSound() };
  },
  steps: [
    {
      title: 'Take the boom out of the chords',
      instruction: 'In the Mixer, click "Chords" at the start of its row to open its EQ, and bring Low back to 0 dB or below.',
      why: 'An EQ turns ranges of frequencies up or down. The Low band (below 120 Hz) is the bass\'s home. Chords boosted there stack boom on top of the bassline.',
      hint: 'Double-click a slider to snap it back to 0.',
      check: (p) => p.mix.keys.eqLow <= 0,
    },
    {
      title: 'Cut the mud',
      instruction: 'Still on the Chords EQ: set the Mid frequency to around 300 Hz (the "Mud 300" button) and cut it by 3 dB or more.',
      why: 'Chords, bass and kick all have energy around 200–500 Hz. Too much there sounds boxy and muddy. A small cut on the chords lets the bass speak without making the chords any quieter where they matter.',
      hint: 'Listen while you sweep the cut: the chords get a little thinner on their own, but the whole mix gets clearer.',
      check: (p) => p.mix.keys.eqMid <= -3 && eqOk(200, 600)(p.mix.keys.eqMidFreq),
    },
    {
      title: 'Let the melody through',
      instruction: 'Someone cut the melody right where it lives. Open the Melody EQ and boost its Mid by 2–4 dB somewhere between 1.5 and 4 kHz.',
      why: 'The ear is most sensitive between 2 and 5 kHz. A small boost there makes a part "come forward" without turning it up, which is how a hook cuts through a busy mix.',
      hint: 'The "Bite 2.5k" button puts the band in the right place.',
      check: (p) => p.mix.lead.eqMid >= 2 && eqOk(1500, 4000)(p.mix.lead.eqMidFreq),
    },
    {
      title: 'Tame the hats',
      instruction: 'The hats have a big high boost. Bring their High EQ back to 0 dB or below.',
      why: 'Above 6 kHz is "air": a little is exciting, too much is tiring, and club systems play it loud. Hats already live up there, so they rarely need a boost.',
      hint: 'Do it on every hat that plays.',
      check: (p) => hatsSounding(p).every((id) => p.mix[id].eqHigh <= 0),
    },
    {
      title: 'Give the kick its click',
      instruction: 'Open the Kick EQ and boost its Mid by 2 dB or more between 2.5 and 5 kHz.',
      why: 'A kick is a low boom plus a short click at the start. On small speakers you only hear the click, so a little boost there keeps the kick audible everywhere without adding any low end.',
      hint: 'Try the "Click 4k" button.',
      check: (p) => p.mix.kick.eqMid >= 2 && eqOk(2500, 5000)(p.mix.kick.eqMidFreq),
    },
    {
      title: 'Coach check',
      instruction: 'In "Finish & compare", press Measure. Clear every mixing and finishing tip and get the score to 85 or more.',
      why: 'EQ moves interact: cutting one part makes room for another. Measuring checks the result as a whole, the way a club system will play it.',
      hint: '"Show me" on an EQ tip opens the right channel\'s EQ.',
      stage: 'finish',
      check: (p, c) =>
        c.fresh &&
        !!c.finish &&
        !(measuredIds(p, c.finish) ?? ['x']).length &&
        !analyze(p, getStyle(p.styleId), c.finish).findings.some((f) => f.id.startsWith('mix')) &&
        analyze(p, getStyle(p.styleId), c.finish).score >= 85,
    },
  ],
  outro: 'You cut what was in the way, boosted only where a part needed to come forward, and checked it by measuring. That is how mixes are carved: each part gets its own frequency range, like instruments in a band.',
};

export const FINISH_LESSON_8: Lesson = {
  id: 'finish-8-reference',
  level: 8,
  skill: 'Finishing',
  title: 'Finish it and match a reference',
  styleId: 'house',
  summary: 'The track is written and arranged, but it sounds small, muddy and hissy next to a real record. Measure it, fix the balance, master it to club loudness and compare it with a reference.',
  start: () => {
    const p = ARRANGE_LESSON_5.start();
    const mix = flatMix();
    mix.kick = { ...mix.kick, level: -12 };
    mix.bass = { ...mix.bass, level: -18 };
    mix.keys = { ...mix.keys, level: 6 };
    mix.closedHat = { ...mix.closedHat, level: 6 };
    mix.openHat = { ...mix.openHat, level: 6 };
    return { ...p, title: 'Almost finished', arrangement: newProject().arrangement, mix, sound: cloneSound(), masterTarget: null };
  },
  steps: [
    {
      title: 'Measure the track',
      instruction: 'In "Finish & compare", press Measure. Loopwise renders the drop as it would be exported and reads its loudness and tonal balance.',
      why: 'Ears get used to a sound within minutes, and small speakers hide the low end. Measuring gives you a second opinion that does not get tired.',
      hint: 'The bars show how the energy spreads from sub to air.',
      check: (_p, c) => c.finish !== null,
    },
    {
      title: 'Fill out the low end',
      instruction: 'The coach says the low end is thin. Raise the kick and bass faders in the Mixer, then measure again.',
      why: 'In dance music the sub carries more energy than anything else: it is what moves people on a club system. On laptop speakers you can barely hear it, which is why tracks made on laptops often come out thin.',
      hint: 'Try putting both back near 0 dB. Watch the Sub and Bass bars grow.',
      stage: 'mix',
      check: (p, c) => { const ids = measuredIds(p, c.finish); return !!ids && !ids.includes('finishThin'); },
    },
    {
      title: 'Clear the mud',
      instruction: 'The chords are 6 dB too loud and pile up in the low mids. Turn them down toward 0 dB (a low cut of 200 Hz on chords and melody helps too), then measure again.',
      why: 'Chords played low pile energy into 250–800 Hz, right above the bass. Clearing that range lets the bassline speak and makes the whole mix sound more open.',
      hint: 'The Low mids bar should sit clearly below the Bass bar.',
      stage: 'mix',
      check: (p, c) => { const ids = measuredIds(p, c.finish); return !!ids && !ids.includes('finishThin') && !ids.includes('finishMud'); },
    },
    {
      title: 'Tame the hats',
      instruction: 'The hats are louder than the music. Turn them down (or lower their Brightness), then measure again.',
      why: 'The ear is very sensitive to high frequencies, and a club system plays them loud. Too much air sounds exciting for a minute and tiring after that, and DJs often boost highs, which makes it worse.',
      hint: 'The Air bar should end up below the Mids bar.',
      stage: 'mix',
      check: (p, c) => { const ids = measuredIds(p, c.finish); return !!ids && !['finishThin', 'finishMud', 'finishBright'].some((id) => ids.includes(id)); },
    },
    {
      title: 'Loud, but not squashed',
      instruction: 'Mastering is off, so the track is quieter than club records. Pick a Mastering target and measure. Aim for −12 LUFS or louder with no more than 8 dB of limiting.',
      why: 'A limiter turns the loudest moments down so the whole track can be turned up. A little is invisible. Too much flattens every kick, and a DJ can always turn a track up but can never undo squashing.',
      hint: 'Try Club (−9) and look at the limiter number. Then compare with Balanced (−11).',
      check: (p, c) => !!c.finish && c.finish.masterTarget !== null && c.finish.lufs >= -12 && c.finish.targetReached && c.finish.maxReductionDb <= SQUASH_DB && p.masterTarget !== null,
    },
    {
      title: 'Compare with a reference',
      instruction: 'Load a reference: a finished house track you like (it stays on your computer), or the built-in house reference. Play A/B with levels matched.',
      why: 'Every producer checks against a record they trust. Matching levels matters: louder always sounds better for a moment, so without it you compare loudness, not the mix.',
      hint: 'Look at where the bars differ by more than about 3 dB.',
      check: (_p, c) => c.reference,
    },
    {
      title: 'Coach check',
      instruction: 'Measure one last time with everything fixed: no finishing tips left and a score of 85 or more.',
      why: 'This is the version you export. The coach now checks it as a DJ would hear it.',
      hint: 'If a tip came back, the last change moved something else. That is normal: mixing is going round the loop a few times.',
      check: (p, c) =>
        c.fresh && !!c.finish && analyze(p, getStyle(p.styleId), c.finish).score >= 85 && !(measuredIds(p, c.finish) ?? ['x']).length,
    },
  ],
  outro: 'You measured, balanced, mastered and referenced a track: the finishing loop every producer goes round before a release. Export the DJ tool now: it is club loud, true-peak safe and ready to play.',
};

const NOT_ON_KICK = (p: Project) => {
  const kicks = new Set(hitSteps(p.pattern.kick));
  return hitSteps(p.pattern.bass).every((s) => !kicks.has(s));
};
const inRange = (lo: number, hi: number) => (v: number) => v >= lo && v <= hi;

export const TECHNO_LESSON_1: Lesson = {
  id: 'techno-1-rolling',
  level: 1,
  skill: 'Beat',
  title: 'Techno: the rolling drive',
  styleId: 'techno',
  summary: 'A relentless kick, an off-beat hat and a bassline that never stops moving. Then shape the kick so it punches.',
  start: () => newProject({ title: 'My first techno loop', bpm: 118, styleId: 'techno', key: { tonic: 7, mode: 'minor' } }),
  steps: [
    {
      title: 'The kick never stops',
      instruction: 'Put a kick on steps 1, 5, 9 and 13.',
      why: 'Techno is built around the kick. It plays on every beat, all the way through the main sections, and it is usually the loudest thing in the track.',
      hint: 'Kick row, the highlighted cells.',
      highlight: [{ track: 'kick', steps: [0, 4, 8, 12] }],
      check: (p) => has(p, 'kick', [0, 4, 8, 12]),
    },
    {
      title: 'Faster than house',
      instruction: 'Set the tempo between 125 and 140 BPM. 130 is a good start.',
      why: 'A few BPM more than house changes the feel from bouncy to driving. Techno DJs blend for minutes at a time, so staying in the range matters.',
      hint: 'Use the BPM box at the top.',
      check: (p) => inRange(125, 140)(p.bpm),
    },
    {
      title: 'The "tss" between kicks',
      instruction: 'Put open hats on the off-beats: steps 3, 7, 11 and 15.',
      why: 'An open hat halfway between every kick pulls against it. That push and pull is what makes a four-on-the-floor kick drive instead of march.',
      hint: 'Open hat row, the highlighted cells.',
      highlight: [{ track: 'openHat', steps: OFFBEATS }],
      check: (p) => OFFBEATS.every((s) => p.pattern.openHat[s] > 0),
    },
    {
      title: 'A rolling bassline',
      instruction: 'Add Sub bass notes right after each kick: on the off-beat and the 16th after it (steps 3–4, 7–8, 11–12, 15–16). Use at least 6, none on a kick.',
      why: 'The bass fills every gap the kick leaves, so the low end keeps rolling. Starting on the off-beat gives the kick a moment to itself, so the two never blur into mud.',
      hint: 'Two notes after every kick. Leave steps 1, 5, 9 and 13 empty on the bass row.',
      highlight: [{ track: 'bass', steps: [2, 3, 6, 7, 10, 11, 14, 15] }],
      check: (p) => hitSteps(p.pattern.bass).length >= 6 && NOT_ON_KICK(p),
    },
    {
      title: 'Hypnotic shimmer',
      instruction: 'Add at least 6 closed hats on the 16ths around the open hats, and make at least 4 of them quiet.',
      why: 'Quiet 16th hats add a constant shimmer under the groove. Techno hypnotises with small, repeated details like this rather than big changes.',
      hint: 'Right-click (or Shift-click) a step to make it quieter. Leave the off-beats to the open hat.',
      highlight: [{ track: 'closedHat', steps: [0, 1, 4, 5, 8, 9, 12, 13] }],
      check: (p) => velocities(p, 'closedHat').length >= 6 && velocities(p, 'closedHat').filter((v) => v < 1).length >= 4,
    },
    {
      title: 'A kick that punches',
      instruction: 'In Sound design, open the Kick tab and press "Punchy techno", or set Punch to 220 Hz or more and Decay to 0.35 s or less.',
      why: 'A higher starting pitch gives the kick a hard attack, and a short decay leaves room for the rolling bass. Techno kicks hit hard and get out of the way.',
      hint: 'Sound is in the list of stages on the left. Press Play while you turn the knobs.',
      stage: 'sound',
      check: (p) => p.sound.kick.punch >= 220 && p.sound.kick.decay <= 0.35,
    },
    {
      title: 'Coach check',
      instruction: 'Get your Coach score to 85 or more.',
      why: 'The coach knows what techno expects: the off-beat hat, a bass that dodges the kick, the tempo range. Clearing its tips means a DJ can play your loop next to real techno.',
      hint: 'A clap on steps 5 and 13 is common in techno too.',
      check: (p) => score(p) >= 85,
    },
  ],
  outro: 'That is techno: a kick that never stops, a hat that pushes against it and a bass that keeps rolling. Next, try changing one sound slowly over 32 bars instead of adding notes.',
};

const EIGHTHS = [0, 2, 4, 6, 8, 10, 12, 14];

export const UKG_LESSON_2: Lesson = {
  id: 'ukg-2-two-step',
  level: 2,
  skill: 'Groove',
  title: 'UK garage: the 2-step shuffle',
  styleId: 'ukg',
  summary: 'Turn a straight four-on-the-floor beat into a skipping 2-step garage groove, with swung hats and a bass that bounces between the kicks.',
  start: () =>
    newProject({
      title: 'My first 2-step',
      bpm: 132,
      styleId: 'ukg',
      key: { ...UK_GARAGE.defaultKey },
      // The chord stabs are already in: this lesson is about the drums.
      notes: UK_GARAGE.exampleNotes?.() ?? [],
      pattern: patternFrom({ kick: [0, 4, 8, 12], clap: [4, 12] }),
    }),
  steps: [
    {
      title: 'Skip beats 2 and 4',
      instruction: 'This is a house beat. Remove the kicks on steps 5 and 13 and keep the one on step 1.',
      why: 'In 2-step the kick skips the beats where the clap lands. With fewer kicks, the groove stops marching and starts to skip.',
      hint: 'Click a lit cell to clear it.',
      highlight: [{ track: 'kick', steps: [4, 12] }],
      check: (p) => p.pattern.kick[0] > 0 && !p.pattern.kick[4] && !p.pattern.kick[12],
    },
    {
      title: 'The late kick',
      instruction: 'Add a kick on step 11, just after beat 3.',
      why: 'A kick that lands a 16th late is the "2-step" signature. It trips the groove forward, and the dancefloor feels it in the hips.',
      hint: 'Kick row, step 11. You can keep or remove the one on step 9.',
      highlight: [{ track: 'kick', steps: [10] }],
      check: (p) => p.pattern.kick[10] > 0,
    },
    {
      title: 'Hats on the 8ths',
      instruction: 'Put closed hats on every 8th note (steps 1, 3, 5, 7, 9, 11, 13 and 15), and make the ones on the beat (1, 5, 9, 13) quieter.',
      why: 'Loud off-beats and soft on-beats make the hats lean forward. That is half of the garage shuffle; swing is the other half.',
      hint: 'Right-click (or Shift-click) a hat to make it quieter.',
      highlight: [{ track: 'closedHat', steps: EIGHTHS }],
      check: (p) => EIGHTHS.every((s) => p.pattern.closedHat[s] > 0) && [0, 4, 8, 12].every((s) => p.pattern.closedHat[s] < p.pattern.closedHat[s + 2]),
    },
    {
      title: 'Swing it',
      instruction: 'Set Swing between 20% and 50%. Listen to the hats start to shuffle.',
      why: 'Swing delays every second 16th note. Garage swings hard: it is what makes it sound like garage and not house at the same tempo.',
      hint: 'The Swing slider is next to the BPM box. Try around 35%.',
      check: (p) => inRange(0.2, 0.5)(p.swing),
    },
    {
      title: 'A bass that bounces',
      instruction: 'Add at least 3 Sub bass notes in the gaps between the kicks. Steps 3, 8 and 14 work well.',
      why: 'With only two kicks per bar, the bass has room to bounce around them. Keeping it off the kick steps keeps both punchy.',
      hint: 'Any step without a kick. Listen for a bassline that answers the kick.',
      highlight: [{ track: 'bass', steps: [2, 7, 13] }],
      check: (p) => hitSteps(p.pattern.bass).length >= 3 && NOT_ON_KICK(p),
    },
    {
      title: 'Coach check',
      instruction: 'Get your Coach score to 85 or more.',
      why: 'The coach checks the 2-step kick, the swing range and the backbeat for garage. A score of 85 means the groove is right for the style.',
      hint: 'Fix the top tip first. An open hat on step 16 is a classic garage touch.',
      check: (p) => score(p) >= 85,
    },
  ],
  outro: 'You turned a straight beat into a 2-step: fewer kicks, a late one on 11, leaning hats and swing. The same tricks power speed garage, grime and bassline.',
};

export const DNB_LESSON_2: Lesson = {
  id: 'dnb-2-breakbeat',
  level: 2,
  skill: 'Groove',
  title: 'Drum & bass: fast breaks, slow sub',
  styleId: 'dnb',
  summary: 'Build a two-step breakbeat at 174 BPM, add ghost snares that make it roll, and put a sub bass under the kick.',
  start: () => newProject({ title: 'My first DnB loop', bpm: 140, styleId: 'dnb', key: { tonic: 9, mode: 'minor' } }),
  steps: [
    {
      title: 'Speed up',
      instruction: 'Set the tempo between 170 and 176 BPM. 174 is the standard.',
      why: 'Drum & bass lives at around 174 BPM. The drums race, but the bass and chords move at half that speed, which is why DnB feels fast and calm at once.',
      hint: 'Use the BPM box at the top.',
      check: (p) => inRange(170, 176)(p.bpm),
    },
    {
      title: 'Snare on 2 and 4',
      instruction: 'Put a loud snare on steps 5 and 13.',
      why: 'The snare on beats 2 and 4 is the backbone. At 174 BPM it is what the crowd nods to.',
      hint: 'Snare row, the highlighted cells.',
      highlight: [{ track: 'snare', steps: [4, 12] }],
      check: (p) => p.pattern.snare[4] > 0 && p.pattern.snare[12] > 0,
    },
    {
      title: 'The two-step kick',
      instruction: 'Put kicks on steps 1 and 11, and keep them off the snares.',
      why: 'One kick on the 1 and one just before beat 4 is the classic DnB "two-step". The kick never lands with the snare, so each hit has its own moment.',
      hint: 'Kick row, steps 1 and 11.',
      highlight: [{ track: 'kick', steps: [0, 10] }],
      check: (p) => p.pattern.kick[0] > 0 && p.pattern.kick[10] > 0 && !p.pattern.kick[4] && !p.pattern.kick[12],
    },
    {
      title: 'Ghost notes',
      instruction: 'Add at least 2 quiet snares between the main ones. Steps 8 and 16 are good places.',
      why: 'Ghost notes are soft hits a drummer barely touches. They fill the gaps and make a break roll instead of tick, which is what the old breakbeat samples were full of.',
      hint: 'Add a snare, then right-click it twice to make it soft.',
      highlight: [{ track: 'snare', steps: [7, 15] }],
      check: (p) => hitSteps(p.pattern.snare).filter((s) => s !== 4 && s !== 12 && p.pattern.snare[s] < 0.7).length >= 2,
    },
    {
      title: 'Racing hats',
      instruction: 'Put closed hats on at least 8 steps, with some quieter than others.',
      why: 'Hats on the 8ths move at the full 174 BPM and carry the energy. Mixed volumes stop them sounding like a ticking clock.',
      hint: 'Every second step, then right-click a few.',
      highlight: [{ track: 'closedHat', steps: EIGHTHS }],
      check: (p) => velocities(p, 'closedHat').length >= 8 && new Set(velocities(p, 'closedHat')).size > 1,
    },
    {
      title: 'The sub under the kick',
      instruction: 'Add Sub bass notes on the same steps as your kicks (1 and 11).',
      why: 'In DnB the sub lands with the kick and rings underneath the drums. It moves slowly, so the fast break sits on a calm, heavy floor.',
      hint: 'Copy your kick pattern onto the Sub bass row.',
      highlight: [{ track: 'bass', steps: [0, 10] }],
      check: (p) => p.pattern.bass[0] > 0 && p.pattern.bass[10] > 0,
    },
    {
      title: 'Coach check',
      instruction: 'Get your Coach score to 85 or more.',
      why: 'The coach checks the tempo, the backbeat and that kick and snare do not collide. 85 or more means the break is ready to roll.',
      hint: 'Open the Coach panel and fix the top tip first.',
      check: (p) => score(p) >= 85,
    },
  ],
  outro: 'That is the drum & bass engine: a two-step break at 174 with ghost notes, over a sub that barely moves. Liquid, jump-up and neuro all start here.',
};

export const AMAPIANO_LESSON_2: Lesson = {
  id: 'amapiano-2-log-drum',
  level: 2,
  skill: 'Groove',
  title: 'Amapiano: shakers and the log drum',
  styleId: 'amapiano',
  summary: 'Build the laid-back amapiano groove: busy shakers, a soft kick and the woody, bouncing log drum bass.',
  start: () =>
    newProject({
      title: 'My first amapiano groove',
      bpm: 124,
      styleId: 'amapiano',
      key: { ...AMAPIANO.defaultKey },
      // The jazzy chords are already in: this lesson is about the groove.
      notes: AMAPIANO.exampleNotes?.() ?? [],
    }),
  steps: [
    {
      title: 'Slow it down',
      instruction: 'Set the tempo between 108 and 118 BPM. 113 is typical.',
      why: 'Amapiano is slower than house. The relaxed tempo leaves room for long chords and a bass that bounces instead of drives.',
      hint: 'Use the BPM box at the top.',
      check: (p) => inRange(108, 118)(p.bpm),
    },
    {
      title: 'Shakers everywhere',
      instruction: 'Fill the Closed hat row: at least 14 of the 16 steps.',
      why: 'A constant 16th-note shaker runs under every amapiano track. It keeps the groove moving while everything else stays relaxed.',
      hint: 'Fill the whole row, then take out one or two.',
      highlight: [{ track: 'closedHat', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] }],
      check: (p) => hitSteps(p.pattern.closedHat).length >= 14,
    },
    {
      title: 'Accent the shaker',
      instruction: 'Keep the off-beats (steps 3, 7, 11 and 15) loud and make at least 6 of the other shakers quieter.',
      why: 'A shaker played by hand is loud on some hits and soft on others. Accents on the off-beats give it that rocking, hand-played feel.',
      hint: 'Right-click (or Shift-click) a step to make it quieter.',
      highlight: [{ track: 'closedHat', steps: OFFBEATS }],
      check: (p) => OFFBEATS.every((s) => p.pattern.closedHat[s] === 1) && velocities(p, 'closedHat').filter((v) => v < 1).length >= 6,
    },
    {
      title: 'A soft kick and clap',
      instruction: 'Put kicks on steps 1 and 9 and claps on steps 5 and 13. Make the kicks a little quieter.',
      why: 'Amapiano kicks are soft compared with house: the log drum carries the low end, so the kick just marks the beat.',
      hint: 'Right-click each kick once to make it medium.',
      highlight: [
        { track: 'kick', steps: [0, 8] },
        { track: 'clap', steps: [4, 12] },
      ],
      check: (p) =>
        p.pattern.kick[0] > 0 && p.pattern.kick[8] > 0 && p.pattern.kick[0] < 1 && p.pattern.kick[8] < 1 && (p.pattern.clap[4] > 0 || p.pattern.snare[4] > 0) && (p.pattern.clap[12] > 0 || p.pattern.snare[12] > 0),
    },
    {
      title: 'Find the log drum',
      instruction: 'In Sound design, open the Bass tab and press "Log drum".',
      why: 'The log drum is a short, woody, pitched bass: the sound of amapiano. It started as a sound in FL Studio and became the heart of a whole genre.',
      hint: 'Sound is in the list of stages on the left. Press "Hear it" to try the sound on its own.',
      stage: 'sound',
      check: (p) => p.sound.bass.wave === 'square' && p.sound.bass.cutoff <= 1000,
    },
    {
      title: 'Make it bounce',
      instruction: 'Add at least 4 log drum (Sub bass) notes, with at least 3 of them between the beats. Steps 3, 6, 8, 12 and 15 work well.',
      why: 'The log drum dodges the beat: it lands just before and after the kick, like a bass player answering the drummer. That syncopation is what makes amapiano bounce.',
      hint: 'Avoid steps 1, 5, 9 and 13 for most notes.',
      highlight: [{ track: 'bass', steps: [2, 5, 7, 11, 14] }],
      check: (p) => hitSteps(p.pattern.bass).length >= 4 && hitSteps(p.pattern.bass).filter((s) => s % 4 !== 0).length >= 3,
    },
    {
      title: 'Coach check',
      instruction: 'Add a little swing (5–25%) and get your Coach score to 85 or more.',
      why: 'A touch of swing loosens the shakers, the way a real percussionist plays. The coach checks the swing range and the syncopated log drum for amapiano.',
      hint: 'The Swing slider is next to the BPM box. Try around 15%.',
      check: (p) => inRange(0.05, 0.25)(p.swing) && score(p) >= 85,
    },
  ],
  outro: 'You built an amapiano groove: rolling shakers, a soft kick and a log drum that bounces off the beat. Try moving one log drum note and listen to how much the groove changes.',
};

export const AFROBEATS_LESSON_2: Lesson = {
  id: 'afrobeats-2-three-three-two',
  level: 2,
  skill: 'Groove',
  title: 'Afrobeats: the 3-3-2 bounce',
  styleId: 'afrobeats',
  summary: 'Learn the 3-3-2 rhythm under Afrobeats, then build the groove around it: a kick that leaves room, rolling shakers and a bass that bounces.',
  start: () =>
    newProject({
      title: 'My first Afrobeats groove',
      bpm: 124,
      styleId: 'afrobeats',
      key: { ...AFROBEATS.defaultKey },
      // The bright plucked chords are already in: this lesson is about the rhythm.
      notes: AFROBEATS.exampleNotes?.() ?? [],
    }),
  steps: [
    {
      title: 'Lay back the tempo',
      instruction: 'Set the tempo between 95 and 115 BPM. 104 is a good start.',
      why: 'Afrobeats is slower than house. Its energy comes from where the hits land, so it can afford to relax.',
      hint: 'Use the BPM box at the top.',
      check: (p) => inRange(95, 115)(p.bpm),
    },
    {
      title: 'Count 3-3-2',
      instruction: 'Put quiet snares on steps 1, 4 and 7, and one more on step 11. Right-click each to make it softer, like a rimshot.',
      why: 'Group the 16 steps as 3 + 3 + 2 and hit the first of each group: steps 1, 4 and 7. This "tresillo" rhythm runs under most Afro and Latin music. It pulls against the beat, and that pull is the bounce.',
      hint: 'Count "1-2-3, 1-2-3, 1-2" while the loop plays and click on every "1".',
      highlight: [{ track: 'snare', steps: [0, 3, 6, 10] }],
      check: (p) => [0, 3, 6, 10].every((s) => p.pattern.snare[s] > 0 && p.pattern.snare[s] < 1),
    },
    {
      title: 'A kick that leaves room',
      instruction: 'Put kicks on steps 1 and 9, and a pickup kick on step 8. Leave steps 5 and 13 without a kick.',
      why: 'Unlike house, the kick does not hit every beat. Leaving gaps gives the percussion and bass room to bounce, and the pickup on step 8 pushes into the second half of the bar.',
      hint: 'Kick row: steps 1, 8 and 9.',
      highlight: [{ track: 'kick', steps: [0, 7, 8] }],
      check: (p) => [0, 7, 8].every((s) => p.pattern.kick[s] > 0) && !p.pattern.kick[4] && !p.pattern.kick[12],
    },
    {
      title: 'Claps on 2 and 4',
      instruction: 'Add claps on steps 5 and 13.',
      why: 'Claps on beats 2 and 4 are what the crowd dances to. Against the 3-3-2 snares, they make the rhythm feel like two grooves at once.',
      hint: 'Clap row, the highlighted cells.',
      highlight: [{ track: 'clap', steps: [4, 12] }],
      check: (p) => p.pattern.clap[4] > 0 && p.pattern.clap[12] > 0,
    },
    {
      title: 'Rolling shakers',
      instruction: 'Put closed hats on at least 12 steps, loud on the off-beats (3, 7, 11, 15) and quieter on at least 6 others.',
      why: 'A shaker played by hand never hits every note the same. Loud off-beats and soft notes in between make it roll.',
      hint: 'Fill the row, then right-click the ones you want quieter.',
      highlight: [{ track: 'closedHat', steps: OFFBEATS }],
      check: (p) => hitSteps(p.pattern.closedHat).length >= 12 && OFFBEATS.every((s) => p.pattern.closedHat[s] === 1) && velocities(p, 'closedHat').filter((v) => v < 1).length >= 6,
    },
    {
      title: 'A bass on the 3-3-2',
      instruction: 'Add Sub bass notes on steps 1, 4 and 7, the same 3-3-2 as the snares. One more on step 11 is a nice answer.',
      why: 'When the bass plays the 3-3-2 too, the whole groove locks together. The bass becomes part of the rhythm section, which is how Afrobeats basslines work.',
      hint: 'Same columns as your quiet snares.',
      highlight: [{ track: 'bass', steps: [0, 3, 6, 10] }],
      check: (p) => [0, 3, 6].every((s) => p.pattern.bass[s] > 0),
    },
    {
      title: 'Coach check',
      instruction: 'Add some swing (10–30%) and get your Coach score to 85 or more.',
      why: 'Afrobeats is never fully straight: a little swing makes the shakers and rims feel relaxed and human. The coach checks the swing range and the 3-3-2 for this style.',
      hint: 'The Swing slider is next to the BPM box. Try around 20%.',
      check: (p) => inRange(0.1, 0.3)(p.swing) && score(p) >= 85,
    },
  ],
  outro: 'You built an Afrobeats groove on the 3-3-2: rims, bass and kick all bounce against the claps on 2 and 4. Try moving one bass note off the 3-3-2 and hear how the groove changes.',
};

const DEFAULT_TITLE = 'Untitled groove';
const DEFAULT_ARTIST = newProject().artist;
const exportedKind = (kind: string) => (_p: Project, ctx: LessonContext) => ctx.exported.includes(kind);

export const DAW_LESSON_9: Lesson = {
  id: 'daw-9-take-it-further',
  level: 9,
  skill: 'Pro',
  title: 'Take it to a DAW',
  styleId: 'house',
  summary: 'Export a reference bounce, stems and MIDI, so you can finish the track in any DAW with your own sounds.',
  start: () => {
    const style = getStyle('house');
    return newProject({
      title: DEFAULT_TITLE,
      styleId: 'house',
      bpm: style.tempo.typical,
      key: style.defaultKey,
      pattern: structuredClone(style.example),
      notes: style.exampleNotes ? style.exampleNotes() : [],
      harmonyBars: 4,
    });
  },
  steps: [
    {
      title: 'Put your name on it',
      instruction: 'Give the track a title in the top bar, and type your artist name in Export (in Finish & export).',
      why: 'Every file Loopwise exports carries the title, artist, BPM and key. DJ software and DAWs show them, and file names use them, so a folder of stems called "Untitled groove" a month from now tells you nothing.',
      hint: 'Anything but "Untitled groove" works as a title, and anything but "Loopwise producer" as an artist. The artist field is just above the export buttons.',
      stage: 'finish',
      check: (p) => ![DEFAULT_TITLE, ''].includes(p.title.trim()) && ![DEFAULT_ARTIST, ''].includes(p.artist.trim()),
    },
    {
      title: 'Bounce a reference',
      instruction: 'Press "Export DJ tool (WAV)". This is the finished, mastered track as it sounds now.',
      why: 'Once you start swapping sounds in a DAW it is easy to lose what made the track work. Keep this bounce on a muted track in the DAW and switch to it now and then: if your new version sounds worse, you will hear it at once.',
      hint: 'Wait for the progress to reach 100%. The file lands in your downloads folder.',
      check: exportedKind('djTool'),
    },
    {
      title: 'Export the stems',
      instruction: 'Press "Export stems (ZIP)". You get one WAV per part: kick, drums, bass, chords, melody and the build-up effects.',
      why: 'Stems let you keep the parts you like and replace the rest. They all start at bar 1 and run the full length, so dropped in at the start of a DAW project set to the same BPM, they line up exactly. They are left unmastered with 6 dB of headroom, so you mix and master them in the DAW instead of fighting a limiter.',
      hint: 'Stems render one part at a time, so this takes a little longer than the WAV.',
      check: exportedKind('stems'),
    },
    {
      title: 'Export the MIDI',
      instruction: 'Press "Export MIDI (4 bars)".',
      why: 'MIDI is the notes, not the sound. Drop it on any synth or sampler in a DAW and the same chords, bass and drums play through new sounds: try a free synth like Vital or Surge XT on the chords. The drums use the General MIDI map, so they land on the right pads of most drum kits.',
      hint: 'The MIDI is the 4-bar loop. Copy it along the timeline in the DAW to cover the arrangement.',
      check: exportedKind('midi'),
    },
  ],
  outro:
    'You have everything to finish the track anywhere. In the DAW (Reaper, Waveform Free and LMMS cost nothing to start): set the tempo to this BPM, drop the stems at bar 1, put the MIDI on new instruments, and mute the stem each one replaces. Keep the reference bounce on a muted track to compare. Then come back to Loopwise to sketch the next idea.',
};

export const LESSONS: Lesson[] = [
  HOUSE_LESSON_1,
  TRAP_LESSON_1,
  TECHNO_LESSON_1,
  BOOMBAP_LESSON_2,
  UKG_LESSON_2,
  DNB_LESSON_2,
  AMAPIANO_LESSON_2,
  AFROBEATS_LESSON_2,
  RNB_LESSON_3,
  HOOK_LESSON_4,
  ARRANGE_LESSON_5,
  SOUND_LESSON_6,
  CHOP_LESSON_6,
  MIX_LESSON_7,
  EQ_LESSON_7,
  FINISH_LESSON_8,
  DAW_LESSON_9,
];

/** Levels on the skill tree that have no lesson yet, shown as "coming soon" in the lesson list. */
export const COMING_SOON: { level: number; skill: string; title: string; summary: string }[] = [];

/** Index of the first step not yet completed (steps must be done in order). */
export function progress(lesson: Lesson, p: Project, ctx: LessonContext = NO_CONTEXT): number {
  let i = 0;
  while (i < lesson.steps.length && lesson.steps[i].check(p, ctx)) i++;
  return i;
}
