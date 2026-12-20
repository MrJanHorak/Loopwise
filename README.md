# Loopwise

**Learn it → Build it → Get coached → Make it DJ-ready.**

Loopwise is a browser studio for people learning to make tracks that DJs can mix: house, hip-hop, R&B, techno, garage, drum & bass, amapiano and Afrobeats. It teaches each style hands-on, coaches you on *your* project (down to the exact step), and exports files that drop straight into Rekordbox, Serato, Traktor or Mixxx with BPM and key already tagged.

![Lesson 1 in the studio: the Beat stage in the middle, the lesson step and the coach on the right](docs/images/studio-lesson.png)

## Screenshots

| | |
|---|---|
| ![The Mix stage after "Show me": the coach points at the bass, panned off-centre](docs/images/mix-show-me.png) | ![Chords & melody: an R&B progression placed from the chord palette](docs/images/chords.png) |
| **Mix.** "Show me" on a coach tip opens the stage and highlights the bass, which is panned off-centre. | **Chords & melody.** Every chord on the palette comes from your key, with Roman numerals and proper names. |
| ![Finish & compare: loudness, true peak and six-band balance against the built-in reference](docs/images/finish-compare.png) | ![The Lessons page, grouped by level, with Next up and two lessons marked as known](docs/images/lessons.png) |
| **Finish & compare.** Your track measured against the built-in reference, band by band. | **Lessons.** Grouped by level, with a suggestion for what's next. "I know this" skips a lesson. |

<p>
  <img src="docs/images/phone.png" width="260" alt="On a phone: the Beat stage, the current lesson step peeking above the stage tabs" />
  &nbsp;
  <img src="docs/images/phone-guide.png" width="260" alt="On a phone: the guide sheet pulled up over the studio" />
</p>

On a phone the stages are tabs along the bottom, and the guide is a sheet that always shows the next step.

## What works today (v0.19)

- **One stage at a time.** The studio is split into the stages of making a track: Beat, Chords & melody, Sound, Arrange, Mix, and Finish & export. Pick one from the list on the left. Play, tempo, swing, key and the coach score stay at the top. The current lesson step and the coach stay on the right while you work. Starting a lesson, pressing **Go to…** on a lesson step, or pressing **Show me** on a coach tip opens the right stage. Each stage shows how many coach tips point at it. Click the coach score to hide the guide and give the studio the full width. On a phone the stages are tabs along the bottom, and the guide is a sheet that always peeks out with your current lesson step or the coach's top tip.

- **Nine Style Guides:** House, Techno, UK garage, Drum & bass, Amapiano, Afrobeats, Boom bap, Trap and R&B. Each covers tempo, drums, swing, bass and chords with the *why* behind every choice, plus an example loop and listening homework; some bring a signature sound (a punchy techno kick, a log-drum bass). The coach judges your beat against the current style, including its signature groove: off-beat hats in techno, the 2-step kick in garage, kick and snare taking turns in drum & bass, a syncopated log drum in amapiano, the 3-3-2 bounce in Afrobeats. [More about the styles](docs/styles.md).
- **Seventeen lessons, Levels 1 to 9,** at least one for every style. Each step says what to do and why, highlights the cells to click, and ticks off by itself as you work. Lessons are optional: the whole studio is open from the start. A first visit asks whether you're new or already make music, and **I know this** skips any lesson. Finished and skipped lessons are saved, and the Lessons page suggests what's next. [All lessons, step by step](docs/lessons.md).
  - **Beat and groove (Levels 1–2):** house, trap, techno, boom bap, UK garage, drum & bass, amapiano and Afrobeats.
  - **Harmony and melody (Levels 3–4):** R&B chords with 7ths and 9ths, then a hook people remember.
  - **Arrangement and sound (Levels 5–6):** turn a loop into a 3-minute DJ tool, shape your own sounds, then chop your own sample.
  - **Mixing and finishing (Levels 7–8):** fix a muddy mix, carve space with EQ, then master to club loudness and match a reference.
  - **Pro (Level 9):** export a reference bounce, stems and MIDI, and set up a DAW session to finish the track with your own sounds.
- **Ear training.** Short A/B listening quizzes that train the hearing behind every lesson:
  - Which is louder?
  - Which one has sidechain?
  - Which one swings?
  - Which one has more reverb?
  - Where is the EQ boost?

  Two right answers in a row make the next question more subtle, and a miss makes it easier. Levels are matched, so you judge the effect and not the volume. Your levels and a day streak are saved. Use the style's loop or your own project. [How it works](docs/ear-training.md).
- **Piano roll with a chord palette.** A 1-, 2- or 4-bar chord loop over the one-bar drums.
  - The palette lists every chord in your key as triads, 7ths or 9ths, with Roman numerals and proper names (Fm7, Dbmaj7…), so any chord you pick fits.
  - Click a column to place a chord, or switch to single notes. Out-of-key notes turn red.
  - The sub bass automatically plays the root of whichever chord is sounding.
  - **Edit notes by dragging:** move a note (a whole chord moves together in time), drag its right edge to change its length, click to delete.
  - **Melody part:** switch the piano roll to Melody to write a hook on a bright lead synth. The chords show faintly behind, so you can aim for their notes.
- **Step sequencer.** Kick, clap, snare, closed and open hats, and a sub bass / 808 that follows the project key (trap 808s ring longer). Click to add hits, right-click or Shift-click to change volume, click a track name to mute it, Space to play.
- **Sound design.** Every synthesized instrument is editable: kick punch, tune, decay and click; snare tone, snap and decay; hat decay and brightness; bass wave, harmonics and cutoff; chord brightness and release; lead wave, attack, pluck, brightness and release. Presets per instrument, "Hear it", and a one-click "tune the kick to your key". Defaults are the original sounds.
- **Sampler.** A Sample row in the step grid plays a sample: a sound from the built-in pack, a file of your own (WAV, MP3 and the rest; it stays in this browser and is never uploaded) or a resample of your own chords and melody. Set the region and pitch, chop it into 2 to 16 slices, and choose which slice each step plays; each hit rings until the next, as on a hardware sampler. The Sample part has its own mixer channel, arrangement switch, stem and MIDI track (slices from C1 up).
- **Sound pack.** 55 one-shots made entirely in code, released as CC0, so they're free to use in your releases: kicks, snares, claps, hats, congas, cowbell, a log drum, an 808, stabs, an electric piano, risers, impacts, vinyl crackle and more. Pitched sounds load tuned to your key. A project only saves the sound's name, and the sound is rebuilt when you load it. See [the sound pack](docs/sound-pack.md).
- **Mixer.** Every part has a fader, pan, low cut (Butterworth high-pass), reverb send, sidechain (dips on each kick) and a 3-band EQ: a low shelf at 120 Hz, a sweepable bell from 150 Hz to 6 kHz with buttons for where mud, boxiness, bite and click live, and a high shelf at 6 kHz (−12 to +6 dB: more room to cut than to boost). Click a part's name to open its EQ. It applies live and to every export; a flat mix sounds exactly like the raw instruments.
- **Arrangement editor** (the Arrange stage). The DJ tool is made of sections you can rename, resize, reorder, duplicate and delete, each switching parts on or off. Tick *Build-up* on a section for a snare roll that speeds up and a rising noise sweep. "Hear the way in" renders the transition into any section.
- **Coach.** Updates live with a score, your strengths and the top 3 fixes, each with a **Show me** button that opens the right stage and highlights the exact steps, mixer channel, EQ or sound. Its checks cover groove, harmony, melody and arrangement. Sound checks start once you shape a sound, and mix checks once you touch the mixer. Measured checks of balance, mud, brightness and loudness run on the rendered audio. It is style-aware, so a kick and bass hitting together is flagged in house but expected in hip-hop. [Every rule](docs/coach.md).
- **Stems.** One WAV per group (kick, drums, bass, chords, melody, sample, build-up FX) for the full arrangement or the 4-bar loop, in a ZIP. They line up at bar 1 and add up to the mix (before mastering), with a fixed 6 dB of headroom.
- **Rekordbox XML.** Tempo, key, a beat grid from 0:00, and a memory cue plus a coloured hot cue (A–H) at every section start. Tell Loopwise the folder you keep the WAV in once; import the XML in Rekordbox and the cues come with the track.
- **Finish & compare.** Measures the drop as it will be exported: integrated loudness (ITU-R BS.1770), true peak (4× oversampling), peak-to-loudness ratio, whether the low end is mono, and the share of energy in six bands from sub to air. Load a reference track (decoded in the browser, never uploaded; its loudest 30 seconds are measured) or use the built-in one for your style, see where the bands differ, and play A/B with levels matched.
- **Mastering.** On export, a true-peak-aware look-ahead limiter brings the track to a loudness target (Streaming −14, Balanced −11 by default, or Club −9 LUFS) with true peaks held at −1 dBTP. It limits by at most 9 dB: a beat too sparse to reach the target stops short and the coach explains why, instead of crushing the drums.
- **DJ export.**
  - **DJ tool:** your loop becomes an arrangement you edit. The template is 112 bars (Intro 16 · Groove 16 · Main 32 · Break 8 · Build 8 · Main 2 16 · Outro 16): every section a clean phrase, the intro and outro drums only.
  - **Seamless 4-bar loop.**
  - **Format:** WAV 24-bit / 44.1 kHz, true peak at most −1 dBTP.
  - **Tags:** ID3 (title, artist, BPM, key, Camelot code, and section times in the comment) and RIFF INFO. Set the artist name in Export.
  - **File names** carry the BPM and key, e.g. `My_Groove_124bpm_Am_8A_DJ-Tool.wav`.
  - **Chords in the arrangement:** they arrive in the Main section and carry the Break; the intro and outro stay drums-only for clean DJ mixing.
- **MIDI export (4 bars).** Drums on channel 10 with the General MIDI drum map, plus separate bass, keys and lead tracks, with tempo, key signature and swing. Drag it into FL Studio, Ableton, Logic or Reaper to keep going.

All built-in sounds, the sound pack included, are synthesized in code, so there are no sample licences to worry about. If you load someone else's record into the sampler, it reminds you to clear the sample before you release.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (vitest)
npm run build    # type-check + production build
```

To refresh the screenshots, run the dev server on port 5183 (`npm run dev -- --port 5183`), then `npm run screenshots`. The script drives headless Chrome or Edge through the real UI, starting from a fresh profile each time.

## Docs

- [Styles](docs/styles.md): the nine Style Guides, what the coach expects from each, and how to add a style.
- [Lessons](docs/lessons.md): every lesson step by step, how lesson checks work, and how to add a lesson.
- [Ear training](docs/ear-training.md): the listening quizzes, levels and level matching, and how to add a quiz.
- [Coach](docs/coach.md): scoring, when each group of checks runs, and every rule.
- [How it's built](docs/architecture.md): audio engine, mixer, mastering, exports, project data and the code layout.

## Roadmap

1. **MVP (done):** everything in the first plan except MP3 export, which waits on a licence decision (the common encoders are LGPL).
2. **Grow (done):** mixer, sound design, finishing, stems, MIDI, Rekordbox cues, nine styles, ear training, a sampler and a CC0 sound pack.
3. **Public launch:** accounts and cloud saves, sharing, a Claude-powered coach chat, community challenges.
4. **Pro:** analysis of tracks made elsewhere, Serato/Engine cue tags, a desktop app, collaboration.
