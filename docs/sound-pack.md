# The Loopwise sound pack

55 one-shots you can load into the sampler: drums, percussion, pitched sounds, FX and textures. Pick one in **Sound → Sampler → Loopwise sound pack**. Picking a sound loads it and plays it.

## Free to use, with no strings (CC0)

Every sound in the pack is made by code in this repository ([`src/engine/pack.ts`](../src/engine/pack.ts)). Nothing was recorded, sampled, downloaded or traced from another sound. We release the pack under **[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)**, which puts it in the public domain:

- You can use these sounds in anything, including tracks you sell, stream or play out.
- You don't need to credit Loopwise.
- You can't owe anyone a royalty or a clearance for them.

**What CC0 can't do:** the pack is shared, so other people's tracks can contain the same sounds. That's normal for a sample pack. Chop, pitch, layer and process them to make them yours. Content-ID matching works on whole recordings, so a single one-shot in a full track is very unlikely to trigger it. Long loops are where matches happen, and the pack has none.

**Samples of other people's records are different.** If you load someone else's record into the sampler, you need permission from its rights holders (a sample clearance) before you release a track that uses it. The sampler reminds you about this when you load a file. Resampling your own chords and melody is always yours.

## The sounds

♪ marks a pitched sound. These are recorded on C and load tuned to your project's key, the nearest way (up to 6 semitones up or 5 down). After a key change, **Tune to …** moves the sound to the new key. To play other notes, change Pitch.

| Group | Sounds |
|---|---|
| Drums | Kick: punchy · Kick: deep · Kick: tight · Kick: dusty · Snare: crack · Snare: lo-fi · Clap: wide · Clap: tight · Hat: closed · Hat: open · Ride · Crash |
| Percussion | Rimshot · Finger snap · Shaker · Tambourine · Conga: high · Conga: low · Conga: slap · Bongo · Cowbell · Clave · Woodblock · Tom: low · Tom: high · Triangle · Log drum ♪ |
| Tonal | 808 bass ♪ · Sub hit ♪ · Reese bass ♪ · Stab: fifths ♪ · Stab: house organ ♪ · Stab: brass ♪ · Pluck ♪ · Bell ♪ · Electric piano ♪ · Synth voice: "ah" ♪ · Pad: air ♪ |
| FX | Riser: noise · Riser: tone · Downlifter · Impact · Reverse cymbal · Sweep down · Zap · Dub siren · Tape stop ♪ · Laser · Echo stab ♪ |
| Texture | Vinyl crackle · Tape hiss · Rain · Wind · Radio static · Room tone |

**Chords that fit any key.** The stabs play root, fifth and octave, with no third, so they sit in major and minor keys alike. The synth voice is a synthesized vowel made from filtered oscillators. It is not a recording of a person.

## How it works

- **A recipe per sound.** Each sound is a few lines of Web Audio: oscillators, noise, filters, envelopes, a little drive or delay. `renderPackSound` renders the recipe in an `OfflineAudioContext` at 44.1 kHz in stereo and normalizes the peak to −1 dBFS.
- **Seeded noise.** Noise comes from a generator seeded by the sound's id, so a sound renders the same every time. Chrome's oscillators can differ by float rounding between renders, at −129 dB or lower, which is far below anything audible.
- **Nothing is stored.** A project saves only the sampler id, `pack:<id>` (for example `pack:808`). When you load the project, the sound is rendered again. Pack sounds therefore never take space in the browser's sample store, and a project that uses one works in any browser.
- **Fast.** The whole pack renders in under a second in Chrome. The longest sound is 4 seconds.
- **Exports** treat a pack sound like any other sample: it gets the Sample stem and the Sample MIDI track.

## Adding a sound

1. Add an entry to `PACK` in `src/engine/pack.ts` with:
   - a unique `id` and `name`;
   - a `group`;
   - `seconds`, the length including the tail, up to 4;
   - `tonal: true` if it is pitched on C.
2. Write `build` with the `Synth` helpers: `osc`, `noise`, `env`, `filter`, `drive`, `pan`, `delay`, `supersaw`.
3. Make sure the sound fades to silence before `seconds` ends.
4. Add it to the table above.
5. `tests/pack.test.ts` checks that ids and names are unique and lengths are sane.
6. In the browser console, render it to check it:

   ```js
   const { PACK, renderPackSound } = await import('/src/engine/pack.ts');
   await renderPackSound(PACK.find((p) => p.id === 'your-id'));
   ```

Only add sounds made from code. Never add a recording, or a sound traced from one, to the pack: that would break the CC0 promise.
