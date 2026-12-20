# Coach

The coach reads the project itself (every step, note, mixer setting and sound) and, once you measure, the rendered audio. Because it knows exactly what you wrote, a tip can say "bass and kick hit together on step 5", not just "the low end is muddy". All the rules are pure functions:
- project, groove, sound and mix rules are in `src/coach/analyze.ts`;
- measured rules are in `src/coach/finish.ts`.

## Score, tips and strengths

- **Severity.** Every finding has one: **Fix first** (−22 points), **Important** (−12) or **Polish** (−5). The score is 100 minus the total, never below 0. An empty grid scores 0.
- **Top three.** The panel shows the three most severe tips at a time, each with:
  - **why** it matters;
  - **what to try**;
  - a **Show me** button. It opens the stage that fixes the tip, then highlights the steps, opens the mixer channel or its EQ, or opens the instrument in Sound design. `stageForFinding()` in `src/ui/stages.ts` picks the stage from the fields below.
- **Strengths.** The panel also lists what you got right, so learners see progress, not only problems.
- **Style-aware.** Every rule is judged against the current style (see [Styles](styles.md)). Switching style re-judges the same beat.

## When each group of checks runs

The coach stays quiet about things the learner hasn't reached yet:

| Group | Runs |
|---|---|
| Groove, harmony, melody, arrangement | always |
| Sound | once any sound differs from the defaults |
| Mix | once anything in the mixer differs from flat |
| Measured | after **Measure** in Finish & compare, and only while that measurement still matches the project |

## The rules

The id in brackets is what tests and lessons refer to.

### Groove

- **Nothing yet** (`empty`): no hits at all.
- **Tempo** (`tempo`): outside the style's range.
- **No kick on the "1"** (`downbeat`): there are kicks, but none on step 1.
- **Four-on-the-floor** (`fourOnTheFloor`): house and techno expect a kick on every beat.
- **Backbeat** (`backbeat`): no snare or clap where the style puts it. Trap expects only step 9.
- **Swing** (`swing`): outside the style's range, too straight or too heavy.
- **Signature groove** (`sig-<id>`): the one check that defines each style, such as the 2-step kick or the 3-3-2. See [Styles](styles.md).
- **No hats** (`noHats`): a kick, but no hats at all.
- **Kick and bass clash** (`kickBassClash`): in styles where they take turns. Fix first when two or more steps clash.
- **Hat choke** (`hatChoke`): an open and a closed hat on the same step.
- **Robotic** (`robotic-<part>`): every hit at the same volume.
- **Busy** (`busy-<part>`): the kick, clap, snare or bass fills more than 10 of 16 steps. Techno basslines may roll on 12.

### Harmony and melody

- **Out of key** (`outOfKey`): chord or melody notes outside the key.
- **No chords** (`noChords`): R&B, UK garage, amapiano and Afrobeats are built on chords.
- **Plain triads** (`plainTriads`): only 3-note chords where 7ths and 9ths are the sound.
- **One chord** (`oneChord`): the loop never changes chord. This is fine in techno.
- **Off the chord** (`chordTones`): on-beat melody notes that miss the chord under them.
- **No space** (`leadBusy`): the melody covers more than 85% of the loop.
- **Too wide** (`leadRange`): the melody spans more than an octave and a half.

### Arrangement

- **Off the phrase** (`arrPhrase`): a section isn't a multiple of 8 bars.
- **No DJ intro** (`arrIntro`) and **no DJ outro** (`arrOutro`): the first and last sections should be drums only, with a kick, for 16 bars or more.
- **No break** (`arrNoBreak`): a track of 64 bars or more where the kick never drops out.
- **Build-up to nowhere** (`arrBuild`): a build-up not followed by a drop.

### Sound

- **Kick tail runs into the bass** (`soundKickTail`): only in styles where kick and bass take turns.
- **Dull kick** (`soundKickDull`): Punch below 130 Hz, in styles where kick and bass take turns.
- **Sub only** (`soundSubOnly`): a pure sine bass with almost no harmonics, which disappears on phones and laptops.
- **Fizzy bass** (`soundBassFizz`): a saw or square bass with its cutoff above 1.5 kHz.
- **Slow lead** (`soundLeadSlow`): an attack longer than 40% of a typical melody note.
- **Empty sampler** (`sampleEmpty`): hits on the Sample row with no sample loaded, so they are silent. It runs whether or not you have shaped a sound, and Show me opens Sound.

### Mix

- **Low end off-centre** (`mixLowCentre`): the kick or bass is panned.
- **Reverb on the low end** (`mixLowReverb`): a reverb send above 10% on the kick or bass.
- **Mud** (`mixMud`): chords or melody without a low cut of 100 Hz or more, or a −6 dB low-shelf cut.
- **Low EQ boost** (`mixEqLowBoost`): a low-shelf boost above +2 dB on anything but the kick and bass.
- **Cut before you boost** (`mixEqBoostOnly`): several parts boosted by 3 dB or more, and nothing cut.
- **No sidechain** (`mixSidechain`): four-on-the-floor styles with nothing ducking to the kick.
- **Harsh hats** (`mixHarsh`): hats above +2 dB.
- **Buried** (`mixBuried`): chords or melody below −9 dB.
- **Washed out** (`mixWash`): reverb sends above 60% on two or more parts.

### Measured (Finish & compare)

These are judged on the loudest part of the track, rendered exactly as it will be exported.

- **Thin** (`finishThin`): the sub and low bands together hold less than half the energy (below −3 dB), while the bass plays.
- **Muddy** (`finishMud`): low mids as loud as the lows, while chords or melody play.
- **Bright** (`finishBright`): the air band above the mids by more than the style allows (0–8 dB, see [Styles](styles.md)).
- **Squashed** (`finishSquashed`): the limiter needs more than 8 dB to reach the target, or can't reach it within its 9 dB cap.
- **Quiet** (`finishQuiet`): quieter than −13 LUFS.

## Adding a rule

1. **Add a function to `RULES`** in `src/coach/analyze.ts`. It returns `null`, one finding or several. Give the finding:
   - an `id`;
   - a severity (1–3);
   - a title, a `why` and a `fix` in plain language;
   - whatever **Show me** needs: `highlight`, `mix`, `eq`, `sound` or `sections`.
2. **Gate it so it only fires when it applies:**
   - `mixing(p)` or `designing(p)` for mix and sound rules;
   - `sounding(p, part)` so muted or empty parts don't trigger it.
3. **Test it** in `tests/coach.test.ts`: once on a project built to break it, and once on a clean one. Check that every style's example still scores 100 (`tests/styles.test.ts`).
