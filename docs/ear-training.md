# Ear training

The **Ear training** panel (left column, under the lessons) has short A/B listening quizzes. Each question renders two versions of the same loop. You flip between them while they play in sync, then say which one has the change, or, for EQ, where the boost is.

## The quizzes

| Quiz | The change | Level 1 → Level 5 |
|---|---|---|
| Which is louder? | The whole loop turned up | 3 dB → 0.5 dB |
| Which one has sidechain? | Bass, chords, melody and open hat dip on every kick | 85% → 20% |
| Which one swings? | Every second 16th note played late | 45% → 8% |
| Which one has more reverb? | A reverb send on drums and music (not kick or bass) | 70% → 12% |
| Where is the EQ boost? | A bell boost on the whole mix, compared with Flat | +9 dB → +3 dB |

The EQ quiz's answers name a frequency and how it sounds:

| Frequency | Sound |
|---|---|
| 200 Hz | warmth, boom |
| 500 Hz | boxy, honky |
| 1.2 kHz | nasal, telephone |
| 3 kHz | bite, presence |
| 6 kHz | fizz, air |

Levels 1 and 2 offer only three of them, far apart.

## How it works

- **Levels.** Two right answers in a row move you up a level, and a wrong answer moves you down one, so the questions settle at the edge of what you can hear.
- **Saved progress.** Each quiz's level and score, and your practice streak in days, are saved in the browser (`localStorage`, key `loopwise-ear`). This is separate from the project.
- **Levels are matched.** In every quiz except "Which is louder?", both versions play at the same loudness (BS.1770), so you judge the effect and not the volume. Louder usually sounds "better", which is why fair comparisons match levels.
- **What you listen to:**
  - By default, a 2-bar loop of the current style's example. Styles without chords get sustained 7th chords, because sidechain and reverb are hard to hear without them.
  - Tick **Use my project** to quiz on your own beat instead. The quiz first resets whatever it tests, such as all sidechain or all swing, so the two versions differ only by the quiz's change.
- **Swing needs 16th notes.** If the loop's hats are only on 8ths, swing changes nothing, so the swing quiz adds soft 16th-note hats in between.
- **Playback** uses the same A/B player as Finish & compare. Starting either one stops the other, and starting the main loop stops both.

The logic is pure functions in `src/ear/quiz.ts`, tested in `tests/ear.test.ts`. The panel is `src/ui/EarTrainingPanel.tsx`.

## Measured

Each quiz was checked by rendering both versions in the browser.

- **Sidechain:** the music just after each kick dips 8 dB more than in the flat version at level 1, and 1.3 dB more at level 5.
- **Swing:** at 45% the in-between hats land at step 1.50 instead of 1.05, and at 8% at step 1.13.
- **EQ:** each boost frequency lifts a different band of the six-band balance.
- **Level matching:** the matched pairs play within 0.01 LU of each other, and "louder" differs by exactly the amount stated.

## Adding a quiz

1. **Add an entry to `QUIZZES`** in `src/ear/quiz.ts`. It needs:
   - a title;
   - a blurb;
   - what to listen for;
   - five amounts, from obvious to subtle;
   - how to show an amount.
2. **Teach `neutral` and `apply` the change**, and handle it in `makeQuestion` if it isn't a plain A/B.
3. **Test it.** Unit-test the question in `tests/ear.test.ts`. Then render both versions in the browser and measure that the difference is really there at level 5. The swing bug above was only caught that way.
