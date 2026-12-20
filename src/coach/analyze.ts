import { DRUM_IDS, hitSteps, PART_IDS, PART_LABELS, TRACKS, type PartId, type Project, type TrackId } from '../project/schema';
import { chordGroups, inKey, nameChord, soundingPitchClasses } from '../music/chords';
import { spell } from '../music/keys';
import type { StyleGuide } from '../styles';
import { hasKick, isDrop, isDrumsOnly, totalBars } from '../engine/arrangement';
import { isFlatMix } from '../project/mix';
import { isDefaultSound, type Instrument } from '../project/sound';
import { stepDuration } from '../engine/timing';
import { finishFindings, finishStrengths, type FinishReport } from './finish';

/**
 * The coach reads the project itself (not just audio), so it can point at exact steps.
 * Each rule is a pure function: (project, style) -> findings. Add a rule by adding to RULES.
 */

export type Severity = 1 | 2 | 3;

export interface Finding {
  id: string;
  severity: Severity;
  title: string;
  /** Why this matters, in plain language. */
  why: string;
  /** What to try. */
  fix: string;
  /** Cells to highlight when the learner presses "Show me". */
  highlight?: { track: PartId; steps: number[] }[];
  /** Arrangement sections (by index) to highlight when the learner presses "Show me". */
  sections?: number[];
  /** Mixer channels to highlight when the learner presses "Show me". */
  mix?: PartId[];
  /** Instruments to open in the sound design panel when the learner presses "Show me". */
  sound?: Instrument[];
  /** Comes from measuring the rendered audio (Finish & compare). */
  finish?: boolean;
  /** A channel whose EQ "Show me" opens. */
  eq?: PartId;
}

export interface Strength {
  id: string;
  text: string;
}

export interface CoachReport {
  score: number;
  findings: Finding[];
  top: Finding[];
  strengths: Strength[];
}

type Rule = (p: Project, s: StyleGuide) => Finding | Finding[] | null;

const stepList = (steps: number[]) => steps.map((s) => s + 1).join(', ');
const label = (id: TrackId) => TRACKS.find((t) => t.id === id)?.label ?? id;
const active = (p: Project, id: TrackId) => (p.mutes[id] ? [] : hitSteps(p.pattern[id]));

/** Mix checks wait until the learner starts mixing: a flat mix is how every project begins. */
const mixing = (p: Project) => !isFlatMix(p.mix);
const MIX_FIX = 'Open the Mixer and change the highlighted channels.';
/** Parts that actually make sound in this project (not muted, with hits or notes). */
const sounding = (p: Project, id: PartId) =>
  !p.mutes[id] &&
  (id === 'keys' ? p.notes.length > 0 : id === 'lead' ? p.lead.length > 0 : hitSteps(p.pattern[id]).length > 0 && (id !== 'sample' || !!p.sampler.sampleId));

/** Sound checks wait until the learner starts shaping sounds, like the mix checks. */
const designing = (p: Project) => !isDefaultSound(p.sound);
const SOUND_FIX = 'Open Sound design and adjust the highlighted instrument.';
const NOTE_NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Nearest pitch class to a frequency, and how far off it is in semitones. */
export function pitchClassOf(hz: number): { pc: number; cents: number } {
  const midi = 69 + 12 * Math.log2(hz / 440);
  const nearest = Math.round(midi);
  return { pc: ((nearest % 12) + 12) % 12, cents: Math.round((midi - nearest) * 100) };
}
/** The frequency of a pitch class in the kick's range (about 35-70 Hz). */
export function kickHzFor(pc: number): number {
  let hz = 440 * Math.pow(2, (pc + 12 * 2 - 69) / 12); // octave 1
  if (hz < 35) hz *= 2;
  return Math.round(hz * 10) / 10;
}

const ARR_FIX = 'Edit it in Arrange: click the section, then switch parts on or off or change its length.';

export const RULES: Record<string, Rule> = {
  soundKickTail(p, s) {
    if (!designing(p) || s.kickBass !== 'separate' || !sounding(p, 'kick') || !sounding(p, 'bass')) return null;
    const kicks = hitSteps(p.pattern.kick);
    const bass = hitSteps(p.pattern.bass);
    // Shortest time from a kick to the next bass note.
    const gapSteps = Math.min(...kicks.map((k) => Math.min(...bass.map((b) => (b - k + 16) % 16 || 16))));
    const gap = gapSteps * stepDuration(p.bpm);
    // The audible part of the boom is about the first half of the decay.
    const tail = p.sound.kick.decay * 0.5;
    if (tail <= gap) return null;
    return {
      id: 'soundKickTail',
      severity: 2,
      title: 'The kick\'s boom runs into the bass',
      why: `The kick keeps ringing for about ${Math.round(tail * 1000)} ms, but the bass comes in ${Math.round(gap * 1000)} ms after it. Two low sounds on top of each other fight for the same speaker space and turn to mud.`,
      fix: `Shorten the kick's Decay to about ${(gap * 2).toFixed(2)} s or less. ` + SOUND_FIX,
      sound: ['kick'],
    };
  },

  soundKickDull(p, s) {
    if (!designing(p) || s.kickBass !== 'separate' || !sounding(p, 'kick') || p.sound.kick.punch >= 130) return null;
    return {
      id: 'soundKickDull',
      severity: 1,
      title: 'The kick has no punch',
      why: 'A club kick gets its punch from a fast pitch drop at the start. Starting low makes it a soft thud that disappears on a big system.',
      fix: 'Raise Punch to 180 Hz or more. ' + SOUND_FIX,
      sound: ['kick'],
    };
  },

  soundSubOnly(p) {
    if (!designing(p) || !sounding(p, 'bass')) return null;
    const b = p.sound.bass;
    if (b.wave !== 'sine' || b.harmonics >= 0.08) return null;
    return {
      id: 'soundSubOnly',
      severity: 1,
      title: 'The bass is pure sub',
      why: 'A pure sine bass sits below what phones, laptops and many headphones can play. On those the bassline simply vanishes. Club systems are fine, but people preview tracks on small speakers first.',
      fix: 'Turn up Harmonics (about 15-25%), or try the Triangle wave. ' + SOUND_FIX,
      sound: ['bass'],
    };
  },

  soundBassFizz(p) {
    if (!designing(p) || !sounding(p, 'bass')) return null;
    const b = p.sound.bass;
    if ((b.wave !== 'sawtooth' && b.wave !== 'square') || b.cutoff <= 1500) return null;
    return {
      id: 'soundBassFizz',
      severity: 1,
      title: 'The bass is fizzy',
      why: 'A saw or square bass with the filter wide open fills the mids and highs too, where the chords and hats live. It sounds aggressive on its own and messy in the mix.',
      fix: 'Bring the bass Cutoff down to 600-1200 Hz. ' + SOUND_FIX,
      sound: ['bass'],
    };
  },

  soundLeadSlow(p) {
    if (!designing(p) || !sounding(p, 'lead')) return null;
    const lens = p.lead.map((n) => n.length).sort((a, b) => a - b);
    const typical = lens[Math.floor(lens.length / 2)] * stepDuration(p.bpm);
    if (p.sound.lead.attack <= typical * 0.4) return null;
    return {
      id: 'soundLeadSlow',
      severity: 2,
      title: 'Melody notes fade in too slowly',
      why: `Your melody notes last about ${Math.round(typical * 1000)} ms, but each takes ${Math.round(p.sound.lead.attack * 1000)} ms to fade in. They end before they get loud, so the hook loses its rhythm.`,
      fix: 'Shorten the lead\'s Attack (under 20 ms for a pluck), or use longer notes. ' + SOUND_FIX,
      sound: ['lead'],
    };
  },

  mixLowCentre(p) {
    if (!mixing(p)) return null;
    const off = (['kick', 'bass'] as const).filter((id) => sounding(p, id) && Math.abs(p.mix[id].pan) > 0.1);
    if (!off.length) return null;
    return {
      id: 'mixLowCentre',
      severity: 2,
      title: `${off.map((id) => (id === 'kick' ? 'Kick' : 'Bass')).join(' and ')} panned off-centre`,
      why: 'Club systems often play the low end in mono, and a DJ\'s booth monitor may be one speaker. Kick and bass belong dead centre, where both speakers push them together.',
      fix: 'Set Pan to centre for the kick and bass. Pan hats or percussion instead if you want width. ' + MIX_FIX,
      mix: [...off],
    };
  },

  mixLowReverb(p) {
    if (!mixing(p)) return null;
    const wet = (['kick', 'bass'] as const).filter((id) => sounding(p, id) && p.mix[id].reverb > 0.1);
    if (!wet.length) return null;
    return {
      id: 'mixLowReverb',
      severity: 2,
      title: 'Reverb on the kick or bass',
      why: 'Reverb on low sounds smears them: the kick loses its punch and the bass turns into a rumble. Producers keep the low end dry and put space on the higher parts.',
      fix: 'Turn Reverb down to zero on the kick and bass. Try it on the clap, chords or melody instead. ' + MIX_FIX,
      mix: [...wet],
    };
  },

  mixMud(p) {
    if (!mixing(p)) return null;
    if (!sounding(p, 'bass')) return null;
    // A low cut of 100 Hz or more, or a deep low-shelf cut, both clear the lows.
    const muddy = (['keys', 'lead'] as const).filter((id) => sounding(p, id) && p.mix[id].lowCut < 100 && p.mix[id].eqLow > -6);
    if (!muddy.length) return null;
    return {
      id: 'mixMud',
      severity: 1,
      title: `Low cut ${muddy.length > 1 ? 'chords and melody' : muddy[0] === 'keys' ? 'the chords' : 'the melody'} to make room for the bass`,
      why: 'Chords and melodies carry low frequencies you barely notice on their own. Stacked on the bass they turn into mud. Cutting them below about 120 Hz leaves the low end to the kick and bass.',
      fix: 'Set Low cut to 120 Hz or higher on the highlighted channels. ' + MIX_FIX,
      mix: [...muddy],
    };
  },

  /** Boosting the lows of anything but kick and bass stacks low end on top of the bass. */
  mixEqLowBoost(p) {
    if (!mixing(p) || !sounding(p, 'bass')) return null;
    const boosted = PART_IDS.filter((id) => id !== 'kick' && id !== 'bass' && sounding(p, id) && p.mix[id].eqLow > 2);
    if (!boosted.length) return null;
    const names = boosted.map((id) => PART_LABELS[id].toLowerCase()).join(' and ');
    return {
      id: 'mixEqLowBoost',
      severity: 1,
      title: `Low boost on the ${names}`,
      why: 'Boosting below 120 Hz on anything but the kick and bass piles more low end on top of them. On a club system that is boom and mud, not weight.',
      fix: 'Bring the Low EQ back to 0 or below. If the part sounds thin, boost its Mid a little instead, or turn the whole channel up.',
      mix: boosted,
      eq: boosted[0],
    };
  },

  /** "Cut before you boost": several boosts and no cuts usually means fighting the mix instead of making room. */
  mixEqBoostOnly(p) {
    if (!mixing(p)) return null;
    const live = PART_IDS.filter((id) => sounding(p, id));
    const bands = live.flatMap((id) => [p.mix[id].eqLow, p.mix[id].eqMid, p.mix[id].eqHigh]);
    const boosts = live.filter((id) => Math.max(p.mix[id].eqLow, p.mix[id].eqMid, p.mix[id].eqHigh) >= 3);
    if (boosts.length < 2 || bands.some((g) => g < 0)) return null;
    return {
      id: 'mixEqBoostOnly',
      severity: 1,
      title: 'Cut before you boost',
      why: 'Every EQ here is boosting. Boosts make each part louder in its range until they all fight for space, and the limiter has to work harder. Cutting what one part does not need makes room for another.',
      fix: 'Find what is in the way and cut it instead: the chords around 300 Hz to make room for the bass, or the chords around 2.5 kHz to make room for the melody.',
      mix: boosts,
      eq: boosts[0],
    };
  },

  mixSidechain(p, s) {
    if (!mixing(p)) return null;
    // Four-on-the-floor styles (house, techno) pump: everything ducks on the kick.
    if ((s.kickSteps?.length ?? 0) < 4 || !sounding(p, 'kick')) return null;
    const parts = (['bass', 'keys'] as const).filter((id) => sounding(p, id));
    if (!parts.length || parts.some((id) => p.mix[id].duck > 0)) return null;
    return {
      id: 'mixSidechain',
      severity: 1,
      title: 'Try sidechain: let the kick push the rest out of the way',
      why: `In ${s.name} the bass and chords dip for a moment every time the kick hits, then swell back. It makes room for the kick and gives the track its "pumping" bounce.`,
      fix: 'Turn up Sidechain on the bass and chords (about 40-60% is a good start), then press Play. ' + MIX_FIX,
      mix: [...parts],
    };
  },

  mixBalance(p) {
    if (!mixing(p)) return null;
    const harsh = (['closedHat', 'openHat'] as const).filter((id) => sounding(p, id) && p.mix[id].level > 2);
    const buried = (['keys', 'lead'] as const).filter((id) => sounding(p, id) && p.mix[id].level < -9);
    const out: Finding[] = [];
    if (harsh.length)
      out.push({
        id: 'mixHarsh',
        severity: 2,
        title: 'Hats are pushed too loud',
        why: 'Hats sit where ears are most sensitive. Turned up, they sound harsh on a club system long before the rest feels loud.',
        fix: 'Bring the hats back to 0 dB or below. ' + MIX_FIX,
        mix: [...harsh],
      });
    if (buried.length)
      out.push({
        id: 'mixBuried',
        severity: 2,
        title: `The ${buried.includes('lead') ? 'melody' : 'chords'} ${buried.length > 1 ? 'and chords are' : 'is'} buried`,
        why: 'If people can\'t hear the hook or the chords, they can\'t remember the track. The musical parts need to sit clearly on top of the drums.',
        fix: 'Raise the highlighted faders until you can hear every note while the drums play, usually somewhere between -6 and 0 dB. ' + MIX_FIX,
        mix: [...buried],
      });
    return out;
  },

  mixWash(p) {
    if (!mixing(p)) return null;
    const soaked = (Object.keys(p.mix) as PartId[]).filter((id) => sounding(p, id) && p.mix[id].reverb > 0.6);
    if (soaked.length < 2) return null;
    return {
      id: 'mixWash',
      severity: 1,
      title: 'Too much reverb',
      why: 'Lots of reverb on many parts makes everything sound far away and blurs the groove, especially in a big room that adds its own echo.',
      fix: 'Keep heavy reverb for one or two parts and use a little (10-30%) on the rest. ' + MIX_FIX,
      mix: soaked,
    };
  },

  arrPhrase(p) {
    const off = p.arrangement.flatMap((s, i) => (s.bars % 8 === 0 ? [] : [i]));
    if (off.length === 0) return null;
    return {
      id: 'arrPhrase',
      severity: 2,
      title: `${off.length === 1 ? 'A section is' : `${off.length} sections are`} not a multiple of 8 bars`,
      why: 'DJs count music in 8-bar phrases and start the next track on a phrase. A section that ends halfway through a phrase throws their count off.',
      fix: 'Make the highlighted sections 8, 16 or 32 bars long. Two 4-bar sections in a row together make a phrase too.',
      sections: off,
    };
  },

  arrIntro(p) {
    const first = p.arrangement[0];
    if (isDrumsOnly(first) && first.bars >= 16 && hasKick(first)) return null;
    return {
      id: 'arrIntro',
      severity: 2,
      title: 'The intro is not DJ-friendly',
      why: 'DJs mix a new track in over the end of the last one. If bass, chords or melody play from bar 1, they clash with the other track. If there is no kick, there is nothing to beatmatch to.',
      fix: 'Make the first section at least 16 bars with only drums (kick and hats are enough). ' + ARR_FIX,
      sections: [0],
    };
  },

  arrOutro(p) {
    const i = p.arrangement.length - 1;
    const last = p.arrangement[i];
    if (i === 0 || (isDrumsOnly(last) && last.bars >= 16 && hasKick(last))) return null;
    return {
      id: 'arrOutro',
      severity: 2,
      title: 'The outro is not DJ-friendly',
      why: 'The DJ brings the next track in during your outro. Drums only, for 16 bars or more, gives them room without two basslines fighting.',
      fix: 'Make the last section at least 16 bars of drums only. ' + ARR_FIX,
      sections: [i],
    };
  },

  arrNoBreak(p) {
    const arr = p.arrangement;
    if (totalBars(arr) < 64 || arr.slice(1, -1).some((s) => !hasKick(s))) return null;
    return {
      id: 'arrNoBreak',
      severity: 1,
      title: 'The kick never takes a break',
      why: 'A long track with the kick going all the way through feels flat. Dropping the kick for a few bars builds tension, and its return is the moment the crowd waits for.',
      fix: 'Add a section in the middle without the kick (a "break"), 8 or 16 bars long, followed by the full groove.',
    };
  },

  arrBuild(p) {
    const arr = p.arrangement;
    const bad = arr.flatMap((s, i) => (s.build && !isDrop(arr[i + 1]) ? [i] : []));
    if (bad.length === 0) return null;
    return {
      id: 'arrBuild',
      severity: 1,
      title: 'A build-up leads nowhere',
      why: 'A build-up promises a drop. If the kick and bass do not come back right after it, the tension just fizzles out.',
      fix: 'Put a section with the kick and bass (or chords) straight after each build-up, or untick Build-up.',
      sections: bad,
    };
  },

  /** Hits on the Sample row with nothing loaded play silence, which is confusing rather than wrong. */
  sampleEmpty(p) {
    const steps = hitSteps(p.pattern.sample);
    if (!steps.length || p.sampler.sampleId || p.mutes.sample) return null;
    return {
      id: 'sampleEmpty',
      severity: 2,
      title: 'The Sample row has nothing to play',
      why: 'The Sample row plays whatever is loaded in the sampler, and nothing is loaded yet, so these hits are silent.',
      fix: 'In Sound, load a sample or resample your chords and melody, or clear the Sample row.',
      highlight: [{ track: 'sample', steps }],
    };
  },

  empty(p) {
    const any = [...DRUM_IDS, 'bass' as const].some((id) => active(p, id).length > 0);
    if (any) return null;
    return {
      id: 'empty',
      severity: 3,
      title: 'Start with a kick',
      why: 'Every dance track is built on the kick drum. Get it right first and everything else sits on top of it.',
      fix: 'Click step 1 on the Kick row, then steps 5, 9 and 13.',
      highlight: [{ track: 'kick', steps: [0, 4, 8, 12] }],
    };
  },

  tempo(p, s) {
    if (p.bpm >= s.tempo.min && p.bpm <= s.tempo.max) return null;
    return {
      id: 'tempo',
      severity: 2,
      title: `${p.bpm} BPM is outside the ${s.name} range`,
      why: `${s.name} usually sits between ${s.tempo.min} and ${s.tempo.max} BPM. DJs mix tracks at similar tempos. Far outside the range, your track won't blend with other ${s.name} records.`,
      fix: `Set the tempo to around ${s.tempo.typical} BPM.`,
    };
  },

  downbeat(p) {
    const kicks = active(p, 'kick');
    if (kicks.length === 0 || kicks.includes(0)) return null;
    return {
      id: 'downbeat',
      severity: 3,
      title: 'No kick on the "1"',
      why: 'The first beat of the bar is where DJs line up the beatgrid and where dancers feel the loop restart. Without it the groove feels like it starts in the wrong place.',
      fix: 'Add a kick on step 1.',
      highlight: [{ track: 'kick', steps: [0] }],
    };
  },

  fourOnTheFloor(p, s) {
    if (!s.kickSteps) return null;
    const kicks = active(p, 'kick');
    if (kicks.length === 0) return null;
    const missing = s.kickSteps.filter((x) => !kicks.includes(x));
    if (missing.length === 0 || missing.includes(0)) return null; // downbeat rule covers step 1
    return {
      id: 'fourOnTheFloor',
      severity: 2,
      title: `Kick missing on step ${stepList(missing)}`,
      why: `${s.name} keeps one kick on every beat. A missing kick makes the groove stumble, and it is hard to beatmatch.`,
      fix: `Add kicks on steps ${stepList(missing)}.`,
      highlight: [{ track: 'kick', steps: missing }],
    };
  },

  backbeat(p, s) {
    if (!s.backbeatSteps) return null;
    if (active(p, 'kick').length === 0) return null;
    const hits = new Set([...active(p, 'clap'), ...active(p, 'snare')]);
    const missing = s.backbeatSteps.filter((x) => !hits.has(x));
    if (missing.length === 0) return null;
    const beats = s.backbeatSteps.map((x) => x / 4 + 1).join(' and ');
    const halfTime = s.backbeatSteps.length === 1;
    return {
      id: 'backbeat',
      severity: 2,
      title: `No backbeat on beat${halfTime ? '' : 's'} ${beats}`,
      why: halfTime
        ? `${s.name} is "half-time": one big clap or snare per bar, on beat ${beats}. It makes a fast tempo feel slow and heavy.`
        : `A clap or snare on beats ${beats} is the "backbeat". It gives the groove its bounce and something to clap along to.`,
      fix: `Put a clap or snare on step ${stepList(missing)}.`,
      highlight: [{ track: 'clap', steps: missing }],
    };
  },

  swing(p, s) {
    if (active(p, 'kick').length === 0) return null;
    const pct = (x: number) => `${Math.round(x * 100)}%`;
    if (p.swing < s.swing.min) {
      return {
        id: 'swing',
        severity: 1,
        title: `${s.name} usually swings (try ${pct(s.swing.min)}–${pct(s.swing.max)})`,
        why: 'Swing pushes every second 16th slightly late, like a drummer playing "lazy". Straight timing sounds stiff in this style.',
        fix: `Move the Swing slider to around ${pct((s.swing.min + s.swing.max) / 2)} and listen to the hats loosen up.`,
      };
    }
    if (p.swing > s.swing.max) {
      return {
        id: 'swing',
        severity: 1,
        title: `Swing ${pct(p.swing)} is heavy for ${s.name}`,
        why: `${s.name} usually stays under ${pct(s.swing.max)} swing. Too much makes the groove sound drunk, and DJs find it harder to blend with straighter tracks.`,
        fix: `Bring the Swing slider down to ${pct(s.swing.max)} or less.`,
      };
    }
    return null;
  },

  /** The grooves that define a style beyond kick, backbeat and swing (2-step's skipping kick, a syncopated log drum…). */
  signature(p, s) {
    if (!s.signatures || active(p, 'kick').length === 0) return null;
    // Muted parts don't count: judge what the learner actually hears.
    const heard = Object.fromEntries(Object.entries(p.pattern).map(([id, row]) => [id, p.mutes[id as TrackId] ? row.map(() => 0) : row])) as Project['pattern'];
    return s.signatures.flatMap((sig) => {
      const steps = sig.broken(heard);
      if (!steps) return [];
      return [{ id: `sig-${sig.id}`, severity: sig.severity, title: sig.title, why: sig.why, fix: sig.fix, highlight: [{ track: sig.track, steps }] }];
    });
  },

  noHats(p) {
    if (active(p, 'kick').length === 0) return null;
    if (active(p, 'closedHat').length + active(p, 'openHat').length > 0) return null;
    return {
      id: 'noHats',
      severity: 1,
      title: 'Add some hats for drive',
      why: 'Hi-hats fill the space between kicks and give the track forward motion. Without them the beat feels empty.',
      fix: 'Try closed hats on the off-beats: steps 3, 7, 11 and 15.',
      highlight: [{ track: 'closedHat', steps: [2, 6, 10, 14] }],
    };
  },

  kickBassClash(p, s) {
    if (s.kickBass === 'layer') return null; // hip-hop and R&B lock the bass to the kick on purpose
    const kicks = new Set(active(p, 'kick'));
    const clashes = active(p, 'bass').filter((s) => kicks.has(s));
    if (clashes.length === 0) return null;
    return {
      id: 'kickBassClash',
      severity: clashes.length >= 2 ? 3 : 2,
      title: `Bass and kick hit together on step ${stepList(clashes)}`,
      why: 'Kick and bass both live in the low end (below ~120 Hz). When they hit at the same moment they fight for the same space and the mix turns muddy, especially on club systems.',
      fix: 'Move those bass notes to the off-beats (steps 3, 7, 11, 15), so kick and bass take turns. Later you will learn sidechain compression for the same job.',
      highlight: [
        { track: 'bass', steps: clashes },
        { track: 'kick', steps: clashes },
      ],
    };
  },

  hatChoke(p) {
    const closed = new Set(active(p, 'closedHat'));
    const both = active(p, 'openHat').filter((s) => closed.has(s));
    if (both.length === 0) return null;
    return {
      id: 'hatChoke',
      severity: 1,
      title: `Open and closed hat on the same step (${stepList(both)})`,
      why: 'On a real drum kit they are the same cymbal. Playing both at once sounds unnatural and smears the groove.',
      fix: 'Pick one per step: open hats on the off-beats, closed hats elsewhere.',
      highlight: [
        { track: 'openHat', steps: both },
        { track: 'closedHat', steps: both },
      ],
    };
  },

  robotic(p) {
    const out: Finding[] = [];
    for (const id of ['closedHat', 'openHat'] as const) {
      const vels = active(p, id).map((s) => p.pattern[id][s]);
      if (vels.length >= 6 && vels.every((v) => v === vels[0])) {
        out.push({
          id: `robotic-${id}`,
          severity: 1,
          title: `Every ${label(id).toLowerCase()} hits at the same volume`,
          why: 'Drummers never hit every note equally. Identical velocities sound robotic. Accents make a groove feel human.',
          fix: 'Right-click (or Shift-click) some hats to make them quieter. Try loud off-beats and soft notes in between.',
          highlight: [{ track: id, steps: active(p, id) }],
        });
      }
    }
    return out;
  },

  outOfKey(p) {
    const keys = p.notes.filter((n) => !inKey(n.pitch, p.key));
    const lead = p.lead.filter((n) => !inKey(n.pitch, p.key));
    const out = [...keys, ...lead];
    if (out.length === 0) return null;
    const names = [...new Set(out.map((n) => spell(n.pitch, p.key)))].join(', ');
    const where = keys.length && lead.length ? 'chords and melody' : keys.length ? 'chords' : 'melody';
    return {
      id: 'outOfKey',
      severity: 2,
      title: `${out.length} note${out.length > 1 ? 's' : ''} outside the key (${names})`,
      why: `Notes outside the key clash with the bass and the chords unless you use them on purpose. They show up red in the piano roll (${where}).`,
      fix: 'Delete the red notes or move them to a row that is not darkened. Every chord on the palette is already in your key.',
      highlight: [
        ...(keys.length ? [{ track: 'keys' as const, steps: [...new Set(keys.map((n) => n.step))] }] : []),
        ...(lead.length ? [{ track: 'lead' as const, steps: [...new Set(lead.map((n) => n.step))] }] : []),
      ],
    };
  },

  chordTones(p) {
    if (!p.notes.length) return null;
    // Melody notes on the beat are the ones the ear hears against the chord.
    const strong = p.lead.filter((n) => n.step % 4 === 0);
    if (strong.length < 2) return null;
    const misses = strong.filter((n) => {
      const chord = soundingPitchClasses(p.notes, n.step);
      return chord.size > 0 && !chord.has(n.pitch % 12);
    });
    if (misses.length / strong.length <= 0.5) return null;
    return {
      id: 'chordTones',
      severity: 1,
      title: 'Melody notes on the beat miss the chord',
      why: 'A melody feels "right" when the notes on the beat belong to the chord underneath. Notes between beats can wander. That contrast is what makes a hook feel both safe and interesting.',
      fix: 'Move the highlighted notes onto a note of the chord: the faint purple notes behind the melody show which ones.',
      highlight: [{ track: 'lead', steps: misses.map((n) => n.step) }],
    };
  },

  leadBusy(p) {
    if (p.lead.length < 4) return null;
    const total = p.harmonyBars * 16;
    const covered = new Set<number>();
    for (const n of p.lead) for (let i = n.step; i < Math.min(total, n.step + n.length); i++) covered.add(i);
    if (covered.size / total <= 0.85) return null;
    return {
      id: 'leadBusy',
      severity: 1,
      title: 'The melody never takes a breath',
      why: 'Hooks people remember have space in them: the gaps give the listener time to sing back what they just heard. Constant notes become background.',
      fix: 'Delete a few notes, especially at the end of each 2-bar phrase, or use shorter note lengths.',
    };
  },

  leadRange(p) {
    if (p.lead.length < 3) return null;
    const pitches = p.lead.map((n) => n.pitch);
    const span = Math.max(...pitches) - Math.min(...pitches);
    if (span <= 19) return null;
    return {
      id: 'leadRange',
      severity: 1,
      title: `The melody spans ${span} semitones`,
      why: 'Most memorable hooks stay within about an octave and a half, the range a person can comfortably sing. Wide jumps are harder to remember.',
      fix: 'Bring the highest and lowest notes closer together, or move some notes by an octave.',
    };
  },

  noChords(p, s) {
    if (!s.harmony?.wantsChords || p.notes.length > 0 || active(p, 'kick').length === 0) return null;
    return {
      id: 'noChords',
      severity: 1,
      title: `${s.name} needs chords`,
      why: `${s.name} lives in its chords: they carry the mood and give the vocal something to sit on. Drums alone sound like a sketch.`,
      fix: `Pick a chord from the palette in Chords & melody and place one per bar. Try ${s.harmony.progression}.`,
      highlight: [{ track: 'keys', steps: [0, 16, 32, 48] }],
    };
  },

  plainTriads(p, s) {
    if (!s.harmony?.extended) return null;
    const chords = chordGroups(p.notes).filter((g) => g.pitches.length >= 3);
    if (chords.length === 0 || chords.some((g) => g.pitches.length >= 4)) return null;
    return {
      id: 'plainTriads',
      severity: 1,
      title: 'Try 7th chords for a smoother sound',
      why: `${s.name} uses 7th and 9th chords: four or five notes instead of three. The extra notes make chords sound warmer and more emotional.`,
      fix: 'Switch the palette to 7ths and place your chords again over the old ones.',
      highlight: [{ track: 'keys', steps: chords.map((g) => g.step) }],
    };
  },

  oneChord(p, s) {
    if (p.harmonyBars < 2 || s.harmony?.staticOk) return null;
    const chords = chordGroups(p.notes).filter((g) => g.pitches.length >= 3);
    if (chords.length < 2) return null;
    if (new Set(chords.map((g) => nameChord(g.pitches, p.key))).size > 1) return null;
    return {
      id: 'oneChord',
      severity: 1,
      title: 'The same chord repeats all the way through',
      why: 'Moving between chords creates tension and release, the feeling of going somewhere and coming home. One repeated chord can work in techno, but it sounds static in most styles.',
      fix: 'Change some of the chords. Start and end the loop on the home chord (i or I) for a sense of resolution.',
      highlight: [{ track: 'keys', steps: chords.map((g) => g.step) }],
    };
  },

  busy(p, s) {
    const out: Finding[] = [];
    for (const id of ['kick', 'clap', 'snare', 'bass'] as const) {
      const n = active(p, id).length;
      if (n > (s.maxHits?.[id] ?? 10)) {
        out.push({
          id: `busy-${id}`,
          severity: 1,
          title: `The ${label(id).toLowerCase()} is very busy (${n} of 16 steps)`,
          why: 'Space is part of the groove. When a part plays almost every step, nothing stands out and the low end gets crowded.',
          fix: 'Remove some hits and listen for which ones you miss. Keep those.',
          highlight: [{ track: id, steps: active(p, id) }],
        });
      }
    }
    return out;
  },
};

const WEIGHT: Record<Severity, number> = { 3: 22, 2: 12, 1: 5 };

function strengths(p: Project, s: StyleGuide, findings: Finding[]): Strength[] {
  const has = (id: string) => findings.some((f) => f.id === id || f.id.startsWith(id + '-'));
  const out: Strength[] = [];
  if (has('empty')) return out;
  if (!has('tempo')) out.push({ id: 'tempo', text: `Tempo sits in the ${s.name} range.` });
  if (s.kickSteps && !has('downbeat') && !has('fourOnTheFloor') && active(p, 'kick').length > 0)
    out.push({ id: 'kick', text: 'Solid four-on-the-floor kick.' });
  if (s.kickBass === 'separate' && active(p, 'bass').length > 0 && !has('kickBassClash'))
    out.push({ id: 'bass', text: 'Bass and kick take turns: clean low end.' });
  if (s.kickBass === 'layer' && active(p, 'bass').some((x) => active(p, 'kick').includes(x)))
    out.push({ id: 'bass', text: 'Bass locks to the kick: one big low hit.' });
  if (designing(p) && sounding(p, 'kick')) {
    const k = pitchClassOf(p.sound.kick.tune);
    if (k.pc === p.key.tonic && Math.abs(k.cents) <= 50)
      out.push({ id: 'kickTuned', text: `The kick is tuned to ${NOTE_NAMES_SHARP[k.pc]}, the key's root.` });
  }
  const panned = (['closedHat', 'openHat', 'clap', 'snare', 'lead'] as const).some((id) => sounding(p, id) && Math.abs(p.mix[id].pan) >= 0.2);
  if (panned && mixing(p) && !has('mixLowCentre')) out.push({ id: 'mixWidth', text: 'Width from panned parts, with the low end in the centre.' });
  if (mixing(p) && (['keys', 'lead'] as const).some((id) => sounding(p, id)) && !has('mixMud') && sounding(p, 'bass'))
    out.push({ id: 'mixClean', text: 'Low cut keeps chords and melody out of the bass\'s way.' });
  if (!has('arrPhrase') && !has('arrIntro') && !has('arrOutro') && p.arrangement.length > 2)
    out.push({ id: 'arrDj', text: 'The arrangement is DJ-friendly: 8-bar phrases with drums-only ends.' });
  if (p.notes.length + p.lead.length > 0 && !has('outOfKey')) out.push({ id: 'inKey', text: 'Every chord and melody note is in the key.' });
  if (p.notes.length && p.lead.filter((n) => n.step % 4 === 0).length >= 2 && !has('chordTones'))
    out.push({ id: 'chordTones', text: 'The melody lands on chord notes on the beat.' });
  if (!has('robotic') && active(p, 'closedHat').length + active(p, 'openHat').length >= 4)
    out.push({ id: 'dynamics', text: 'Hat velocities vary, so the groove feels human.' });
  return out;
}

/**
 * @param measured The latest audio measurement, only if it still matches the project (see finishKey).
 */
export function analyze(project: Project, style: StyleGuide, measured?: FinishReport | null): CoachReport {
  const findings: Finding[] = [];
  for (const rule of Object.values(RULES)) {
    const r = rule(project, style);
    if (Array.isArray(r)) findings.push(...r);
    else if (r) findings.push(r);
  }
  if (measured && !findings.some((f) => f.id === 'empty')) findings.push(...finishFindings(measured, project, findings, style));
  findings.sort((a, b) => b.severity - a.severity);
  const penalty = findings.reduce((n, f) => n + WEIGHT[f.severity], 0);
  return {
    // Nothing to judge yet: an empty grid scores 0, not "mostly fine".
    score: findings.some((f) => f.id === 'empty') ? 0 : Math.max(0, 100 - penalty),
    findings,
    top: findings.slice(0, 3),
    strengths: [...strengths(project, style, findings), ...(measured ? finishStrengths(measured, findings) : [])],
  };
}
