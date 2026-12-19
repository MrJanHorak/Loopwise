# Loopwise

**Learn it → Build it → Get coached → Make it DJ-ready.**

Loopwise is a browser studio for people learning to make tracks that DJs can mix: house, hip-hop, R&B, techno, garage and more. It teaches each style hands-on, coaches you on *your* project (down to the exact step), and exports files that drop straight into Rekordbox, Serato, Traktor or Mixxx with BPM and key already tagged.

## What works today (v0.1)

- **Lesson 1: "Your first house groove".** Six guided steps: four-on-the-floor kick, backbeat, off-beat hats, house tempo, a bass that dodges the kick, and human dynamics. Every step explains *why*, and the cells it is about are highlighted.
- **Step sequencer.** Kick, clap, snare, closed and open hats, and a sub bass that follows the project key. Click to add hits, right-click or Shift-click to change volume, click a track name to mute it, Space to play.
- **House Style Guide.** Tempo, kick, backbeat, hats, bass and arrangement, each with the reasoning behind it, plus listening homework.
- **Coach.** Updates live with a score, your strengths and the top 3 fixes, each with a **Show me** button. It checks kick/bass clashes, a missing downbeat, missing four-on-the-floor kicks, the backbeat, tempo range, robotic hat velocities, hats choking each other and overcrowded parts.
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

1. **MVP (in progress):** piano roll, more lessons for levels 1–5, Style Guides for boom bap, trap and R&B, MP3 export, loudness (LUFS) checks.
2. **Grow:** mixer and FX lessons, frequency balance and mono checks, stems, MIDI and Rekordbox XML cue export, a CC0 sample library, more genres, ear training.
3. **Public launch:** accounts and cloud saves, sharing, a Claude-powered coach chat, community challenges.
4. **Pro:** analysis of tracks made elsewhere, Serato/Engine cue tags, a desktop app, collaboration.
