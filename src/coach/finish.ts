import type { Project } from '../project/schema';
import type { MixMeasurement } from './spectrum';
import { BANDS } from './spectrum';
import type { Finding, Strength } from './analyze';
import type { StyleGuide } from '../styles';
import { SQUASH_DB } from '../export/master';

/**
 * Coach checks that need the rendered audio: tonal balance, loudness and how hard the limiter works.
 * They run on the last measurement, and only while it still matches the project.
 */

export interface FinishReport extends MixMeasurement {
  /** The most the mastering limiter turned down any moment, dB. */
  maxReductionDb: number;
  /** Mastering target when measured (null = off). */
  masterTarget: number | null;
  /** False when mastering stopped short of the target to avoid crushing the drums. */
  targetReached: boolean;
}

/** Everything that changes the sound. Title, artist and the export folder don't. */
export const finishKey = (p: Project) => JSON.stringify({ ...p, title: '', artist: '' });

const band = (r: MixMeasurement, id: (typeof BANDS)[number]['id']) => r.bands[BANDS.findIndex((b) => b.id === id)];
const pct = (dbShare: number) => `${Math.max(0, Math.round(Math.pow(10, dbShare / 10) * 100))}%`;
const sounding = (p: Project, part: 'keys' | 'lead' | 'bass') =>
  !p.mutes[part] && (part === 'keys' ? p.notes.length > 0 : part === 'lead' ? p.lead.length > 0 : p.pattern.bass.some((v) => v > 0));
const FIX_MEASURE = ' Then press Measure again.';

/**
 * Thresholds come from measuring Loopwise renders with deliberate faults (see tests/finish.test.ts):
 * they catch a clear problem and stay quiet on the style examples. They are a rough guide; a reference
 * track in the same style is the real target.
 */
export function finishFindings(r: FinishReport, p: Project, already: Finding[], style?: StyleGuide): Finding[] {
  if (!Number.isFinite(r.lufs)) return [];
  const out: Finding[] = [];
  const has = (id: string) => already.some((f) => f.id === id);
  const sub = band(r, 'sub');
  const low = band(r, 'low');
  const lowMid = band(r, 'lowMid');
  const mid = band(r, 'mid');
  const air = band(r, 'air');
  const music = sounding(p, 'keys') || sounding(p, 'lead');

  // Sub and bass together: the bass root moves between about 41 and 82 Hz with the key, across the 60 Hz line.
  const lowEnd = 10 * Math.log10(Math.pow(10, sub / 10) + Math.pow(10, low / 10));
  // Without a bassline a beat is thin by design; the groove rules already suggest adding one.
  if (lowEnd < -3 && sounding(p, 'bass')) {
    out.push({
      id: 'finishThin',
      severity: 2,
      title: `Thin low end: only ${pct(lowEnd)} of the energy is below 250 Hz`,
      why: 'On a club system the kick and bass are what people feel in their chest. In dance and hip-hop they usually carry more than half of all the energy. Without that the track sounds small next to the record before it.',
      fix: 'Raise the kick and bass faders, or lower everything else. Check the bass has no low cut and its notes are not too high.' + FIX_MEASURE,
      mix: ['kick', 'bass'],
      finish: true,
    });
  }
  if (music && lowMid >= low - 0.5 && !has('mixMud')) {
    out.push({
      id: 'finishMud',
      severity: 1,
      title: 'Muddy low mids',
      why: 'The low mids (250–800 Hz) are as strong as the bass itself. That is usually chords or melody stacking up under the bass: the mix sounds boxy and the bass loses definition.',
      fix: 'Turn the chords down, or open their EQ and cut the Mid around 300 Hz by 3–6 dB. A low cut of 200 Hz on chords and melody helps too.' + FIX_MEASURE,
      mix: ['keys', 'lead'],
      eq: 'keys',
      finish: true,
    });
  }
  // Hat-heavy styles (techno, drum & bass) sit brighter than the others by design.
  if (music && air > mid + (style?.airAllowance ?? 0)) {
    out.push({
      id: 'finishBright',
      severity: 1,
      title: 'The top end is louder than the music',
      why: 'The air band (above 6 kHz, mostly hats) has more energy than the mids, where chords and melody live. On a big system that sounds hissy and tiring, and it gets worse when DJs boost the highs.',
      fix: 'Turn the hats down, cut their High EQ, or lower their Brightness in Sound design.' + FIX_MEASURE,
      mix: ['closedHat', 'openHat'],
      eq: 'closedHat',
      sound: ['hats'],
      finish: true,
    });
  }
  if (r.masterTarget !== null && (!r.targetReached || r.maxReductionDb > SQUASH_DB)) {
    out.push({
      id: 'finishSquashed',
      severity: 2,
      title: r.targetReached
        ? `The limiter is working hard (${r.maxReductionDb.toFixed(1)} dB)`
        : `Too peaky to reach ${r.masterTarget} LUFS without crushing it`,
      why: r.targetReached
        ? `Past about ${SQUASH_DB} dB of limiting, kicks and snares lose their snap: the track gets louder but less punchy. DJs can always turn a track up; nobody can undo squashing.`
        : `Mastering stopped at ${r.lufs.toFixed(1)} LUFS, because going further needed more than 9 dB of limiting. Short, loud hits with a lot of space between them have peaks far above their average level.`,
      fix: r.targetReached
        ? 'Pick a lower Mastering target, or turn down the loudest hits (kick, clap, snare) so their peaks sit closer to the rest.' + FIX_MEASURE
        : 'Fill the space: a bassline, chords or longer hats raise the average level without raising the peaks. Or pick a lower target.' + FIX_MEASURE,
      mix: ['kick', 'clap', 'snare'],
      finish: true,
    });
  } else if (r.lufs < -13) {
    out.push({
      id: 'finishQuiet',
      severity: 1,
      title: `Quieter than club tracks (${r.lufs.toFixed(1)} LUFS)`,
      why: 'Most dance and hip-hop releases sit between about −11 and −7 LUFS. A much quieter track makes the DJ grab the gain knob mid-mix, and it sounds weaker in an A/B.',
      fix: 'Set Mastering to Balanced (−11) in Finish & compare.' + FIX_MEASURE,
      finish: true,
    });
  }
  return out;
}

export function finishStrengths(r: FinishReport, findings: Finding[]): Strength[] {
  if (!Number.isFinite(r.lufs) || findings.some((f) => f.id.startsWith('finish'))) return [];
  return [
    {
      id: 'finished',
      text: `Finished: ${r.lufs.toFixed(1)} LUFS with ${r.plr.toFixed(1)} dB between peaks and loudness, and peaks under ${Math.ceil(r.truePeakDb)} dBTP.`,
    },
  ];
}
