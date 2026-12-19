# Loopwise

**Learn it → Build it → Get coached → Make it DJ-ready.**

Loopwise is a browser studio for people learning to make tracks that DJs can mix: house, hip-hop, R&B, techno, garage and more. It teaches each style hands-on, coaches you on *your* project (down to the exact step), and exports files that drop straight into Rekordbox, Serato, Traktor or Mixxx with BPM and key already tagged.

## What works today (v0.2)

- **Four Style Guides:** House, Boom bap, Trap and R&B. Each covers tempo, drums, swing and bass with the *why* behind every choice, plus an example loop and listening homework. Switch style at any time; the coach re-judges your beat against the new recipe.
- **Three lessons:**
  - *Your first house groove* (Level 1): four-on-the-floor, backbeat, off-beat hats, tempo, a bass that dodges the kick, dynamics.
  - *Trap: half-time and the 808* (Level 1): half-time clap, busy hats, accents, an 808 locked to the kick.
  - *Make the robot beat human* (Level 2, boom bap): free the kick, swing, accents, ghost notes, bass on the kick.
- **Step sequencer.** Kick, clap, snare, closed and open hats, and a sub bass / 808 that follows the project key (trap 808s ring longer). Click to add hits, right-click or Shift-click to change volume, click a track name to mute it, Space to play.
- **Coach.** Updates live with a score, your strengths and the top 3 fixes, each with a **Show me** button. It is style-aware: kick/bass clashes are flagged in house but expected in hip-hop, trap expects a half-time backbeat, and swing is checked against each style's range. It also checks the downbeat, four-on-the-floor, tempo range, robotic hats, hat choke and overcrowding.
- **Loudness meter.** Integrated LUFS (ITU-R BS.1770) of what you export, with plain-language advice compared to club levels.
- **DJ export.**
  - **DJ tool:** your loop becomes a 104-bar arrangement (Intro 16 · Groove 16 · Main 32 · Break 8 · Main 2 16 · Outro 16). Every section is a clean phrase, and the intro and outro are drums only.
  - **Seamless 4-bar loop.**
  - **Format:** WAV 24-bit / 44.1 kHz, peak −1 dBFS.
  - **Tags:** ID3 (BPM, key, Camelot code, and section times in the comment) and RIFF INFO.
  - **File names** carry the BPM and key, e.g. `My_Groove_124bpm_Am_8A_DJ-Tool.wav`.

All sounds are synthesized in code, so there are no sample licences to worry about.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (vitest)
npm run build    # type-check + production build
```

## Project layout

```
src/engine/    Web Audio voices, scheduler, live player, offline renderer, DJ arrangement
src/project/   versioned project schema + zustand store (saved to localStorage)
src/music/     keys, Camelot wheel, note maths
src/styles/    genre Style Guides (house now; more listed as coming soon)
src/lessons/   lesson definitions with per-step checks
src/coach/     rule-based coach: pure (project, style) -> findings
src/export/    WAV encoder, ID3 writer, DJ export naming/tags
src/ui/        React components
tests/         vitest unit tests
```

## Roadmap

1. **MVP (in progress):** piano roll with chords (R&B harmony lesson), melody and arrangement lessons (levels 3–5), a limiter/mastering step, MP3 export.
2. **Grow:** mixer and FX lessons, frequency balance and mono checks, stems, MIDI and Rekordbox XML cue export, a CC0 sample library, more genres, ear training.
3. **Public launch:** accounts and cloud saves, sharing, a Claude-powered coach chat, community challenges.
4. **Pro:** analysis of tracks made elsewhere, Serato/Engine cue tags, a desktop app, collaboration.
