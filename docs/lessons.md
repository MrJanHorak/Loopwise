# Lessons

Lessons live in `src/lessons/index.ts`. Each one loads a starting project, then walks the learner through steps that tick off on their own as the project changes: there is no "next" button to press. Every step says what to do, **why** it matters, and gives a hint. Many highlight the exact cells to click.

Starting a lesson replaces the current project; if there is work in it, the app asks first. **Exit** leaves the lesson and keeps the project as it is.

## Lessons are optional

Nothing in the studio is locked behind a lesson. Lessons guide; they don't gate.

- **First visit.** The Lessons page asks once: *I'm new* starts Lesson 1, *I make music already* opens the studio. A link marks every lesson as known, for someone who did them on another device or account. Anyone who already has a saved project skips the question.
- **Progress.** A lesson you finish is marked **Done**, and stays done even if you change the project afterwards. **I know this** on a lesson card marks it **Known**, which skips it; **Unmark** undoes that. The progress is saved in the browser with the project (`lessonsDone` in the store).
- **Next up.** The Lessons page suggests the first lesson, in order, that is neither done nor known. A finished lesson offers it too, next to *Keep working on this*.
- **All done.** Once every lesson is done or known, the page says so and offers to hide the guide. The coach score in the top bar shows and hides the guide (lesson step, coach and recipe) at any time, so the workspace can use the full width.

## All seventeen lessons

| Level | Skill | Lesson | Style | Steps |
|---|---|---|---|---|
| 1 | Beat | Your first house groove | House | Four on the floor · Add the backbeat · Off-beat hats · Set a house tempo · A bass that dodges the kick · Make it human |
| 1 | Beat | Trap: half-time and the 808 | Trap | Kick on the 1, plus a surprise · One clap, on beat 3 · Fill the hats · Make the hats talk · Add the 808 · Coach check |
| 1 | Beat | Techno: the rolling drive | Techno | The kick never stops · Faster than house · The "tss" between kicks · A rolling bassline · Hypnotic shimmer · A kick that punches · Coach check |
| 2 | Groove | Make the robot beat human | Boom bap | Free the kick · Add swing · Accent the hats · A ghost note · Lock the bass to the kick · Coach check |
| 2 | Groove | UK garage: the 2-step shuffle | UK garage | Skip beats 2 and 4 · The late kick · Hats on the 8ths · Swing it · A bass that bounces · Coach check |
| 2 | Groove | Drum & bass: fast breaks, slow sub | Drum & bass | Speed up · Snare on 2 and 4 · The two-step kick · Ghost notes · Racing hats · The sub under the kick · Coach check |
| 2 | Groove | Amapiano: shakers and the log drum | Amapiano | Slow it down · Shakers everywhere · Accent the shaker · A soft kick and clap · Find the log drum · Make it bounce · Coach check |
| 2 | Groove | Afrobeats: the 3-3-2 bounce | Afrobeats | Lay back the tempo · Count 3-3-2 · A kick that leaves room · Claps on 2 and 4 · Rolling shakers · A bass on the 3-3-2 · Coach check |
| 3 | Bass & harmony | Chords that feel like R&B | R&B | The home chord · A four-chord loop · Make them 7ths · Bring in the bass · Add colour with a 9th · Coach check |
| 4 | Melody & hooks | Write a hook people remember | House | A two-bar motif · Start on a chord note · Repeat it with a twist · Coach check |
| 5 | Arrangement | Turn a loop into a 3-minute DJ tool | House | An intro for the DJ · An outro too · Drop the kick: a break · Build the tension · Count the phrases |
| 6 | Sound design | Shape your own sounds | House | Give the kick punch · Shorten the boom · Tune the kick to the key · Make the bass audible everywhere · Turn the melody into a pluck · Coach check |
| 6 | Sound design | Chop your own sample | House | Resample your chords · Chop it · Play the chops · Flip it · Let the chops lead · Coach check |
| 7 | Mixing | Fix a muddy mix | House | Low end in the middle · Keep the low end dry · Cut the mud · Let the kick push: sidechain · Balance the levels · Add space and width |
| 7 | Mixing | Carve space with EQ | House | Take the boom out of the chords · Cut the mud · Let the melody through · Tame the hats · Give the kick its click · Coach check |
| 8 | Finishing | Finish it and match a reference | House | Measure the track · Fill out the low end · Clear the mud · Tame the hats · Loud, but not squashed · Compare with a reference · Coach check |
| 9 | Pro | Take it to a DAW | House | Put your name on it · Bounce a reference · Export the stems · Export the MIDI |

The Level 9 lesson checks real exports: the `exported` list in `LessonContext` holds the kinds of file exported since the lesson started (`djTool`, `loop`, `midi`, `stems`, `loopStems`, `rekordbox`). Its outro walks through setting up the DAW session.

The UK garage, amapiano and Afrobeats lessons start with the style's chords already placed, so they stay about the groove. The mixing, EQ and finishing lessons start from a finished arrangement with problems built in, for the learner to fix.

## How a lesson works

A lesson is a `Lesson` object:

- `start()` returns the starting project.
- `steps` is a list of `LessonStep`s. Each has a title, instruction, why and hint, optional `highlight` cells, an optional `stage`, and a `check`.
- The guide on the right shows the current step with a **Go to…** button for the stage it is done in. `stageForStep()` in `src/ui/stages.ts` picks that stage: the step's own `stage` if it has one, else Chords & melody for highlighted keys or lead cells, Beat for other highlighted cells, else the lesson's skill (Groove → Beat, Mixing → Mix…). Set `stage` when a step leaves the lesson's usual stage, such as a groove lesson's step that is done in Sound design. Starting a lesson opens its first step's stage.
- `outro` is shown when every step is done.

`check(project, context)` is a pure function that returns `true` once the step is done. `progress()` counts how many steps pass **in order**: step 3 only counts once steps 1 and 2 pass, so undoing an early step sends the learner back to it.

Most checks read the project, for example `p.bpm` or the hits in `p.pattern.kick`. Steps that need audio use the `LessonContext`:

- `finish`: the last measurement from Finish & compare. It is kept even after the project changes, so nudging a fader doesn't undo progress.
- `fresh`: whether that measurement still matches the project. Final checks require it.
- `reference`: whether a reference track has been loaded and measured.
- `exported`: the kinds of file exported since the lesson started.

Most lessons end with a **Coach check** (score 85 or more). That makes the learner read and act on the coach, and it means a finished lesson is a loop the coach is happy with.

## Adding a lesson

1. **Write a `Lesson`** in `src/lessons/index.ts` and add it to `LESSONS`, next to the other lessons of its level. The list in the app follows that order.
2. **Write the text the way the others do:**
   - an instruction that names the exact steps or controls;
   - a *why* that teaches the idea, not the button;
   - a hint for when the learner is stuck.

   Step numbers in the text are 1-based, as in the grid; in code they are 0-based. Name stages as the stage list does (Beat, Chords & melody, Sound, Arrange, Mix, Finish & export), not by where they are on screen.
3. **Keep checks forgiving.** Accept any reasonable way to get there: "a snare or a clap on step 5", "Punch 220 Hz or more", not one exact value.
4. **Walk it through in a test**, as `tests/genreLessons.test.ts` does. Apply one move per step, check that each move unlocks exactly the next step, and check that the end passes the coach check.
5. **Click through it in the browser** with the real controls, on a dev server where you don't mind losing the saved project. This catches hints that name the wrong control.
