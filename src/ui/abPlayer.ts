import type { PcmSource } from '../export/wav';

/**
 * Plays your track and a reference in sync, looping, and flips between them without a gap, so
 * the ear compares the same moment of both. Separate from the main player, which stops while this plays.
 */

let ctx: AudioContext | null = null;
let voices: { src: AudioBufferSourceNode; gain: GainNode; level: number }[] = [];
let onStopped: (() => void) | null = null;

export function abContext(): AudioContext {
  ctx ??= new AudioContext();
  return ctx;
}

function toBuffer(c: AudioContext, pcm: PcmSource): AudioBuffer {
  const b = c.createBuffer(pcm.numberOfChannels, pcm.length, pcm.sampleRate);
  for (let ch = 0; ch < pcm.numberOfChannels; ch++) b.copyToChannel(pcm.getChannelData(ch) as Float32Array<ArrayBuffer>, ch);
  return b;
}

export const abPlaying = () => voices.length > 0;

/** Start both, looping. `levels` are linear gains (for level matching); `which` is the one you hear. */
export async function playAB(a: PcmSource, b: PcmSource, levels: [number, number], which: 0 | 1, stopped: () => void) {
  stopAB();
  const c = abContext();
  await c.resume();
  const t = c.currentTime + 0.05;
  voices = [a, b].map((pcm, i) => {
    const src = c.createBufferSource();
    src.buffer = toBuffer(c, pcm);
    src.loop = true;
    const gain = c.createGain();
    gain.gain.value = i === which ? levels[i] : 0;
    src.connect(gain).connect(c.destination);
    src.start(t);
    return { src, gain, level: levels[i] };
  });
  onStopped = stopped;
}

/** Crossfade over 30 ms: fast enough to compare, slow enough not to click. */
export function switchAB(which: 0 | 1, levels?: [number, number]) {
  if (!ctx) return;
  const t = ctx.currentTime;
  voices.forEach((v, i) => {
    if (levels) v.level = levels[i];
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.linearRampToValueAtTime(i === which ? v.level : 0, t + 0.03);
  });
}

export function stopAB() {
  for (const v of voices) {
    try {
      v.src.stop();
    } catch {
      /* already stopped */
    }
    v.src.disconnect();
  }
  voices = [];
  const cb = onStopped;
  onStopped = null;
  cb?.();
}
