import { STEPS, type Project, type TrackId } from '../project/schema';
import { createMaster, scheduleStep } from './schedule';
import { barDuration, stepDuration } from './timing';
import type { Section } from './arrangement';

export const SAMPLE_RATE = 44100;

/** Render a DJ arrangement offline. The file length is exactly the arrangement, so the grid stays perfect. */
export async function renderArrangement(project: Project, sections: Section[]): Promise<AudioBuffer> {
  const bars = sections.reduce((n, s) => n + s.bars, 0);
  const length = Math.round(bars * barDuration(project.bpm) * SAMPLE_RATE);
  const ctx = new OfflineAudioContext(2, length, SAMPLE_RATE);
  const { input } = createMaster(ctx);
  const sd = stepDuration(project.bpm);
  let bar = 0;
  for (const section of sections) {
    const allowed = new Set<TrackId>(section.tracks);
    for (let b = 0; b < section.bars; b++, bar++) {
      for (let s = 0; s < STEPS; s++) {
        scheduleStep(ctx, input, project, s, (bar * STEPS + s) * sd, allowed);
      }
    }
  }
  return ctx.startRendering();
}

/**
 * Render a seamless loop: play it twice and keep the second pass, which already contains the
 * tails ringing over from the end of the first pass. Drop it into any DAW or sampler and it loops cleanly.
 */
export async function renderLoop(project: Project, bars: number): Promise<AudioBuffer> {
  const loopLen = Math.round(bars * barDuration(project.bpm) * SAMPLE_RATE);
  const ctx = new OfflineAudioContext(2, loopLen * 2, SAMPLE_RATE);
  const { input } = createMaster(ctx);
  const sd = stepDuration(project.bpm);
  for (let i = 0; i < bars * 2 * STEPS; i++) {
    scheduleStep(ctx, input, project, i % STEPS, i * sd);
  }
  const full = await ctx.startRendering();
  const out = new AudioBuffer({ numberOfChannels: 2, length: loopLen, sampleRate: SAMPLE_RATE });
  for (let c = 0; c < 2; c++) out.copyToChannel(full.getChannelData(c).subarray(loopLen, loopLen * 2), c);
  return out;
}
