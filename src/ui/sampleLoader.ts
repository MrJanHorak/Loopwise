import { isPackId, PACK_PREFIX, packIdOf, packSound, renderPackSound, tuneToKey } from '../engine/pack';
import { getSample, putSample } from '../engine/samples';
import { renderLoop } from '../engine/render';
import { encodeWav } from '../export/wav';
import { inOrder, MAX_SAMPLE_BYTES, MAX_SAMPLE_SECONDS } from '../project/sampler';
import { loadSample, sampleIdFor, saveSample } from '../project/sampleStore';
import { useStore } from '../project/store';

const SAMPLE_RATE = 44100;

/** Decode audio bytes at the export sample rate. Works on a copy: decoding detaches the buffer it is given. */
async function decode(bytes: ArrayBuffer): Promise<AudioBuffer> {
  return new OfflineAudioContext(2, 1, SAMPLE_RATE).decodeAudioData(bytes.slice(0));
}

/** Keep the audio, decode it, and point the sampler at it, starting from the whole sample as one hit. */
async function adopt(bytes: ArrayBuffer, name: string): Promise<void> {
  const buffer = await decode(bytes);
  if (buffer.duration > MAX_SAMPLE_SECONDS) throw new Error(`That is ${Math.round(buffer.duration)} seconds long. Samples can be up to ${MAX_SAMPLE_SECONDS} seconds: trim it first.`);
  const id = await sampleIdFor(bytes);
  await saveSample({ id, name, bytes, added: Date.now() });
  putSample(id, buffer);
  const d = Math.round(buffer.duration * 1000) / 1000;
  useStore.getState().setSampler({ sampleId: id, name, duration: d, start: 0, end: d, slices: 1, stepSlices: inOrder(1), pitch: 0 });
}

/** Load an audio file the user picked. It stays in this browser. */
export async function loadSampleFile(file: File): Promise<void> {
  if (file.size > MAX_SAMPLE_BYTES) throw new Error(`That file is ${Math.round(file.size / 1e6)} MB. Samples can be up to ${MAX_SAMPLE_BYTES / 1024 / 1024} MB.`);
  try {
    await adopt(await file.arrayBuffer(), file.name);
  } catch (e) {
    if (e instanceof DOMException || (e instanceof Error && e.name === 'EncodingError')) throw new Error('This browser could not read that file as audio. Try a WAV or MP3.');
    throw e;
  }
}

/**
 * Resample: render your own chords and melody (as mixed, without the master compressor) for one pass of the
 * chord loop, and load that as the sample. Your own material, so there is nothing to clear.
 */
export async function resampleMusic(): Promise<void> {
  const { project } = useStore.getState();
  if (!project.notes.length && !project.lead.length) throw new Error('There are no chords or melody to resample yet. Add some in Chords & melody first.');
  const unmuted = { ...project, mutes: { ...project.mutes, keys: false, lead: false } };
  const buffer = await renderLoop(unmuted, project.harmonyBars, { solo: new Set(['keys', 'lead']), compress: false });
  const wav = encodeWav(buffer, { bitDepth: 16 });
  const bytes = wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength) as ArrayBuffer;
  await adopt(bytes, `Resampled chords & melody (${project.harmonyBars} bar${project.harmonyBars > 1 ? 's' : ''} at ${project.bpm} BPM)`);
}

/** Load a sound from the built-in pack. Tonal sounds are tuned to the project's key. */
export async function loadPackSound(packId: string): Promise<void> {
  const sound = packSound(packId);
  if (!sound) throw new Error('That sound is not in the pack.');
  const id = PACK_PREFIX + packId;
  if (!getSample(id)) putSample(id, await renderPackSound(sound));
  const d = Math.round(getSample(id)!.duration * 1000) / 1000;
  const pitch = sound.tonal ? tuneToKey(useStore.getState().project.key.tonic) : 0;
  useStore.getState().setSampler({ sampleId: id, name: sound.name, duration: d, start: 0, end: d, slices: 1, stepSlices: inOrder(1), pitch });
}

/** Make sure the project's sample is decoded and in the bank. Returns false if this browser doesn't have it. */
export async function ensureSample(id: string | null): Promise<boolean> {
  if (!id || getSample(id)) return true;
  // Pack sounds are made in code, so every browser has them.
  if (isPackId(id)) {
    const sound = packSound(packIdOf(id));
    if (!sound) return false;
    putSample(id, await renderPackSound(sound));
    return true;
  }
  const stored = await loadSample(id).catch(() => undefined);
  if (!stored) return false;
  putSample(id, await decode(stored.bytes));
  return true;
}
