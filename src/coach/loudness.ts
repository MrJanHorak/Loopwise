import type { PcmSource } from '../export/wav';

/**
 * Integrated loudness in LUFS, following ITU-R BS.1770-4: K-weighting filter, 400 ms blocks
 * with 75% overlap, an absolute gate at -70 LUFS and a relative gate 10 LU below the ungated level.
 * Filter design matches pyloudnorm's (high shelf +4 dB at 1.5 kHz, high-pass at 38 Hz).
 */

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function design(type: 'shelf' | 'highpass', gainDb: number, q: number, fc: number, fs: number): Biquad {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * fc) / fs;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
  if (type === 'shelf') {
    const sq = 2 * Math.sqrt(A) * alpha;
    b0 = A * (A + 1 + (A - 1) * cos + sq);
    b1 = -2 * A * (A - 1 + (A + 1) * cos);
    b2 = A * (A + 1 + (A - 1) * cos - sq);
    a0 = A + 1 - (A - 1) * cos + sq;
    a1 = 2 * (A - 1 - (A + 1) * cos);
    a2 = A + 1 - (A - 1) * cos - sq;
  } else {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = (1 + cos) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function filter(x: Float32Array, f: Biquad): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = f.b0 * x[i] + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

const toLufs = (meanSquare: number) => -0.691 + 10 * Math.log10(meanSquare);

/** Integrated loudness (LUFS). Returns -Infinity for silence or audio shorter than one 400 ms block. */
export function integratedLoudness(src: PcmSource): number {
  const fs = src.sampleRate;
  const shelf = design('shelf', 4, 1 / Math.SQRT2, 1500, fs);
  const hp = design('highpass', 0, 0.5, 38, fs);
  const channels = Math.min(src.numberOfChannels, 2); // L and R, weight 1.0 each
  const weighted = Array.from({ length: channels }, (_, c) => filter(filter(src.getChannelData(c), shelf), hp));

  const block = Math.round(0.4 * fs);
  const hop = Math.round(0.1 * fs);
  if (src.length < block) return -Infinity;

  // Prefix sums of squares make each block O(1).
  const prefix = weighted.map((w) => {
    const p = new Float64Array(w.length + 1);
    for (let i = 0; i < w.length; i++) p[i + 1] = p[i] + w[i] * w[i];
    return p;
  });

  const blocks: number[] = []; // channel-summed mean square per block
  for (let start = 0; start + block <= src.length; start += hop) {
    let z = 0;
    for (const p of prefix) z += (p[start + block] - p[start]) / block;
    blocks.push(z);
  }

  const aboveAbs = blocks.filter((z) => z > 0 && toLufs(z) > -70);
  if (aboveAbs.length === 0) return -Infinity;
  const relGate = toLufs(aboveAbs.reduce((a, b) => a + b, 0) / aboveAbs.length) - 10;
  const gated = aboveAbs.filter((z) => toLufs(z) > relGate);
  return toLufs(gated.reduce((a, b) => a + b, 0) / gated.length);
}

/** What a loudness reading means for a DJ, in plain language. */
export function describeLoudness(lufs: number): { label: string; advice: string } {
  if (lufs >= -7) {
    return {
      label: 'Very loud',
      advice: 'Louder than most club tracks. Push further and the kick loses punch. DJs can always turn up; they can\'t undo squashing.',
    };
  }
  if (lufs >= -11.5) {
    return { label: 'Club loud', advice: 'Right where most dance and hip-hop releases sit (about −11 to −7 LUFS). It will match other tracks in a DJ set.' };
  }
  if (lufs >= -15) {
    return {
      label: 'Moderate',
      advice: 'Quieter than most club tracks (about −11 to −7 LUFS), so DJs will need to turn it up. Set Mastering to Balanced or Club to close the gap.',
    };
  }
  return {
    label: 'Quiet',
    advice: 'Much quieter than club tracks. Set Mastering to Club or Balanced, or check that your parts are not muted.',
  };
}
