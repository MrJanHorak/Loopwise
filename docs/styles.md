# Styles

Each style is a **Style Guide** in `src/styles/index.ts`: a recipe card that teaches the style and the targets the coach judges against. Pick one from the Style menu at the top. **Load example** puts its example loop, chords and signature sounds into the project.

## The nine styles

| Style | Family | Tempo (typical) | Swing | Default key | Kick and bass | Chords |
|---|---|---|---|---|---|---|
| House | Dance / EDM | 118–128 (124) | 0–20% | A minor · 8A | take turns | optional |
| Boom bap | Hip-hop | 84–96 (90) | 10–40% | D minor · 7A | together | optional |
| Trap | Hip-hop | 130–150 (140) | 0–15% | E minor · 9A | together (808) | optional |
| R&B | R&B | 64–100 (90) | 5–35% | F minor · 4A | together | expected, 7ths and 9ths |
| Techno | Dance / EDM | 125–140 (130) | 0–10% | G minor · 6A | take turns | optional, one chord is fine |
| UK garage | Dance / EDM | 128–136 (132) | 20–50% | C minor · 5A | take turns | expected, 7ths |
| Drum & bass | Dance / EDM | 170–176 (174) | 0–10% | A minor · 8A | together | optional |
| Amapiano | Afro | 108–118 (113) | 5–25% | F minor · 4A | together | expected, 7ths and 9ths |
| Afrobeats | Afro | 95–115 (104) | 10–30% | G major · 9B | together | expected, simple major chords |

"Take turns" means the coach flags a bass note on the same step as a kick (`kickBassClash`); "together" means the bass is meant to land with the kick.

## What the coach checks per style

- **Kick:** house and techno expect four-on-the-floor (steps 1, 5, 9, 13).
- **Backbeat:** a snare or clap on steps 5 and 13 in house, boom bap, R&B, UK garage, drum & bass and amapiano; trap expects only step 9 (half-time). Techno and Afrobeats don't require one.
- **Swing** must sit inside the style's range above.
- **Busy parts:** the kick, clap, snare or bass may fill at most 10 of 16 steps, except the techno bass, which may roll on 12. Hats are exempt.
- **Bright top end** (measured): the air band may sit above the mids by 0 dB in most styles, 3 dB in Afrobeats, 4 dB in techno and 8 dB in drum & bass, where the hats and shakers run all the way through.
- **Signature grooves:** one check per style that defines its feel.

| Style | Signature check | Fires when |
|---|---|---|
| Techno | Put a hat on every off-beat | two or more off-beats (steps 3, 7, 11, 15) have no hat |
| UK garage | Try a 2-step kick | kicks on both steps 5 and 13 |
| Drum & bass | Kick and snare hit together | a kick on the snare at step 5 or 13 |
| Amapiano | Syncopate the log drum | every bass note is on a beat |
| Afrobeats | Add the 3-3-2 bounce | nothing (rim, bass or kick) on step 4 or 7 |

## Signature sounds

Some examples load a sound preset with them, set in `exampleSound`:

- **Techno:** the "Punchy techno" kick.
- **Amapiano:** the "Log drum" bass.
- **Afrobeats:** the "Tight trap" snare, which works as a rimshot for the 3-3-2.

## Adding a style

1. **Write a `StyleGuide`** in `src/styles/index.ts`. The fields are documented in `src/styles/types.ts`. Give it:
   - a tempo and swing range and a default key;
   - `kickBass` and `bassMaxSteps`;
   - a recipe, with a *why* for every item;
   - an example pattern, plus `exampleNotes` if the style needs chords;
   - listening homework.
2. **Add only the checks the style really has:**
   - `kickSteps` and `backbeatSteps` if it has a fixed kick or backbeat;
   - `harmony` for its chord habits;
   - `maxHits` or `airAllowance` if it is busier or brighter than house;
   - a `signatures` entry for its defining groove. `broken` returns the steps to highlight, or `null`.
3. **Add it to `STYLES`.**
4. **Test it:**
   - Run `npm test`. `tests/styles.test.ts` checks that the example scores 100 against its own recipe.
   - Add a test in `tests/genres.test.ts` that its signature check fires when the groove is broken.
5. **Measure the example in the browser** (Finish & compare). It should get no measured warnings at the default −11 LUFS target.
6. **Add a lesson** (see [Lessons](lessons.md)). A test fails while any style has none.
