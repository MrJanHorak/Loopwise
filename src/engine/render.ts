import { STEPS, type PartId, type Project } from '../project/schema';
import { createMixer, scheduleStep } from './schedule';
import { REVERB_SECONDS } from './mixer';
import { buildRollSteps, triggerDrum, triggerRiser } from './voices';
import { barDuration, stepDuration } from './timing';
import type { Section } from './arrangement';

export const SAMPLE_RATE = 44100;

/** Bars per offline render pass. Browsers slow down sharply when thousands of nodes are scheduled at once. */
const CHUNK_BARS = 2;
/** Extra time rendered after each chunk so ringing tails carry into the next chunk. */
const TAIL_SECONDS = REVERB_SECONDS + 0.2;

/**
 * Render a DJ arrangement offline. The file length is exactly the arrangement, so the grid stays perfect.
 * It renders a couple of bars at a time (with their tails) and sums them into the output buffer.
 */
export interface RenderOptions {
  /** Render only these parts (a stem). Default: all. */
  solo?: ReadonlySet<PartId>;
  /** Include build-up snare rolls and risers. Default: true. */
  buildFx?: boolean;
  /** Use the master compressor. Stems turn it off so they add up to the mix. Default: true. */
  compress?: boolean;
}

export async function renderArrangement(
  project: Project,
  sections: Section[],
  onProgress?: (fraction: number) => void,
  opts: RenderOptions = {},
): Promise<AudioBuffer> {
  const buildFx = opts.buildFx ?? true;
  const barTracks: ReadonlySet<PartId>[] = [];
  /** For bars inside a build-up: how far through the build-up the bar starts and ends (0-1). */
  const barBuild: ({ from: number; to: number } | null)[] = [];
  for (const s of sections) {
    const allowed = new Set<PartId>(s.tracks);
    for (let b = 0; b < s.bars; b++) {
      barTracks.push(allowed);
      barBuild.push(s.build ? { from: b / s.bars, to: (b + 1) / s.bars } : null);
    }
  }
  const bars = barTracks.length;
  const barLen = barDuration(project.bpm);
  const length = Math.round(bars * barLen * SAMPLE_RATE);
  const out = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: SAMPLE_RATE });
  const outData = [out.getChannelData(0), out.getChannelData(1)];
  const sd = stepDuration(project.bpm);

  for (let first = 0; first < bars; first += CHUNK_BARS) {
    const n = Math.min(CHUNK_BARS, bars - first);
    const offset = Math.round(first * barLen * SAMPLE_RATE);
    const chunkLen = Math.min(length - offset, Math.round((n * barLen + TAIL_SECONDS) * SAMPLE_RATE));
    const ctx = new OfflineAudioContext(2, chunkLen, SAMPLE_RATE);
    const mixer = createMixer(ctx, project, opts.compress ?? true);
    for (let b = 0; b < n; b++) {
      // The global step keeps the chord loop in time across chunks.
      for (let s = 0; s < STEPS; s++) scheduleStep(ctx, mixer, project, (first + b) * STEPS + s, (b * STEPS + s) * sd, barTracks[first + b], opts.solo);
      const build = barBuild[first + b];
      if (build && buildFx) {
        const t0 = b * STEPS * sd;
        triggerRiser(ctx, mixer.out, t0, barLen, build.from, build.to);
        for (const h of buildRollSteps(build.from, build.to)) triggerDrum(ctx, mixer.input('snare'), 'snare', t0 + h.step * sd, h.velocity, project.sound);
      }
    }
    const chunk = await ctx.startRendering();
    for (let c = 0; c < 2; c++) {
      const src = chunk.getChannelData(c);
      const dst = outData[c];
      for (let i = 0; i < src.length; i++) dst[offset + i] += src[i];
    }
    onProgress?.(Math.min(1, (first + n) / bars));
  }
  return out;
}

/**
 * Render a seamless loop: play it twice and keep the second pass, which already contains the
 * tails ringing over from the end of the first pass. Drop it into any DAW or sampler and it loops cleanly.
 */
export async function renderLoop(project: Project, bars: number, opts: RenderOptions = {}): Promise<AudioBuffer> {
  const loopLen = Math.round(bars * barDuration(project.bpm) * SAMPLE_RATE);
  const ctx = new OfflineAudioContext(2, loopLen * 2, SAMPLE_RATE);
  const mixer = createMixer(ctx, project, opts.compress ?? true);
  const sd = stepDuration(project.bpm);
  for (let i = 0; i < bars * 2 * STEPS; i++) {
    scheduleStep(ctx, mixer, project, i, i * sd, undefined, opts.solo);
  }
  const full = await ctx.startRendering();
  const out = new AudioBuffer({ numberOfChannels: 2, length: loopLen, sampleRate: SAMPLE_RATE });
  for (let c = 0; c < 2; c++) out.copyToChannel(full.getChannelData(c).subarray(loopLen, loopLen * 2), c);
  return out;
}
