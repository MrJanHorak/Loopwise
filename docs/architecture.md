# How it's built

Loopwise is a static web app: Vite, React 19 and TypeScript, with zustand for state. There is no server. Everything, including the audio and the measuring, runs in the browser.

## Project data

- **The project is one JSON document** (`src/project/schema.ts`):
  - tempo, swing and key;
  - a one-bar, 16-step drum and bass pattern with a velocity per hit;
  - chord notes (a 1-, 2- or 4-bar loop) and melody notes;
  - mutes;
  - the arrangement sections;
  - the mixer (`src/project/mix.ts`) and the sound settings (`src/project/sound.ts`);
  - the mastering target.
- **Saving.** The project is saved to `localStorage` under `loopwise-project` by zustand's `persist`, together with the open lesson and the DJ track folder.
- **Old saves keep working.** `normalizeProject`, `normalizeMix` and `normalizeSound` repair anything saved by an older version or edited by hand. Missing fields get their defaults, so an old project sounds exactly as it did.

## Audio engine (`src/engine/`)

- **Voices (`voices.ts`):** every instrument is synthesized from oscillators and noise. There are no samples, so there are no sample licences. The sound settings shape each voice, and the defaults are the original sounds.
- **Scheduling.** `schedule.ts` turns the pattern, notes and arrangement into timed events. `player.ts` plays them live with a look-ahead scheduler.
- **Offline rendering.** `render.ts` renders the same events offline, in 2-bar chunks, with enough tail kept for the reverb to ring out. Because live play and export share one code path, what you hear is what you export.
- **Mixer (`mixer.ts`).** One strip per part:
  1. input gain;
  2. low cut;
  3. three EQ bands (low shelf, bell, high shelf);
  4. pan;
  5. sidechain duck;
  6. out to the master.

  A reverb send feeds a shared convolver whose input is high-passed at 250 Hz.
- **A flat strip changes nothing.** An unused low cut or EQ band becomes a low-pass at the Nyquist frequency, which Web Audio defines as an exact pass-through. The graph never changes shape, and a flat mix renders identically to the raw instruments.
- **Measuring.** `measure.ts` renders the loudest section and measures it with `src/coach/`:
  - BS.1770 loudness (`loudness.ts`);
  - true peak, the six-band balance and low-end stereo (`spectrum.ts`).

## Mastering and export (`src/export/`)

- **Mastering (`master.ts`).** A look-ahead limiter that knows about true peaks. It brings the render to the loudness target with true peaks held at −1 dBTP.
  - It limits by at most 9 dB (`MAX_REDUCTION_DB`). Past that it stops short of the target and reports it, instead of crushing the drums.
  - The coach warns above 8 dB (`SQUASH_DB`).
  - With mastering off, exports are normalized to −1 dBTP.
- **WAV (`wav.ts`).** 24-bit, 44.1 kHz, with ID3 tags (`id3.ts`: BPM, key, Camelot code, section times) and RIFF INFO.
- **Stems (`stems.ts`, `zip.ts`).** One WAV per group, rendered solo with 6 dB of headroom, in a store-only ZIP.
- **MIDI (`midi.ts`).** Drums on channel 10 using the General MIDI map, plus bass, keys and lead tracks.
- **Rekordbox XML (`rekordbox.ts`).** Tempo, key, a beat grid, and memory and hot cues at each section.

## Code layout

```
src/engine/    voices, scheduler, live player, offline renderer, mixer, measuring, DJ arrangement
src/project/   project schema, mixer and sound data, zustand store
src/music/     keys, Camelot wheel, scales, diatonic chords and chord naming, note dragging
src/styles/    Style Guides: recipes, example loops, signature grooves and sounds
src/lessons/   lessons and their step checks
src/ear/       ear training quizzes, levels and progress
src/coach/     rule-based coach, loudness, spectrum and finishing checks
src/export/    WAV, ID3, MIDI, stems and ZIP, mastering, Rekordbox XML, DJ export naming
src/ui/        React components; App.tsx lays out the top bar, stage list, workspace and guide rail;
               stages.ts lists the stages and maps lesson steps and coach tips to them
tests/         vitest unit tests (node environment)
docs/          these pages
```

## Screen layout

- **Top bar** (sticky): play, title, style, tempo, swing, key, and the coach score.
- **Stage list** (left, sticky): Beat, Chords & melody, Sound, Arrange, Mix, Finish & export, then Lessons and Ear training. The store's `view` holds the one on screen and is saved with the project.
- **Workspace** (middle): only the current stage. Every stage stays mounted and the others are hidden, so switching never stops an export, a measurement or an A/B comparison.
- **Guide rail** (right, sticky, scrolls on its own): the current lesson step, the coach and the style's recipe card.

Below 1180 px the stage list becomes a row of tabs above the workspace.

**Phones (820 px and below)** get their own layout (`usePhone()` in `src/ui/usePhone.ts` matches the same breakpoint):
- The top bar stays at the top with only play, tempo, a **Track ▾** button that folds out title, style, swing and key, and the coach score.
- The stages are a tab bar along the bottom: an icon and a short name each, with a red dot on stages that have coach tips.
- The guide is a sheet above the tabs. Collapsed, it peeks out with the current lesson step (or the coach's top tip) so you always see what to do next (`GuidePeek.tsx`). Tap it, or the coach score, to pull it up; tap outside, press Escape, or switch stage to put it away. Switching stage closes it (`setView` does), so **Show me** and **Go to…** land on the stage itself.

## Testing

- `npm test` runs the unit tests (vitest).
- `npm run build` type-checks and builds.

Audio rendering needs a browser, so changes to the engine are measured in the browser. For example:
- render the same project on `main` and on a branch and compare the result;
- play sine tones through one channel strip to confirm an EQ band does what its label says.

Lessons are also clicked through in the browser before merging.
