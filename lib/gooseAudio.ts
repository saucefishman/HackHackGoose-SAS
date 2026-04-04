/**
 * Analyses the user's voice (pitch + speech rate), picks a random real goose
 * sound, and warps it to match their vocal characteristics.
 *
 * Returns a WAV Blob ready for URL.createObjectURL().
 */

import { SOUNDS } from "./sounds";

const GOOSE_SOUND = SOUNDS.gooseHonk;

/**
 * Full pipeline: ElevenLabs speech-to-speech → old pitch/rate warp algorithm.
 * Call this from client components instead of goosifyAudio() directly.
 *
 * @param userBlob  The raw audio recorded by the user.
 * @param voiceId   ElevenLabs voice ID (defaults to server-side default).
 */
export async function goosifyAudioFull(userBlob: Blob, voiceId?: string): Promise<Blob> {
  // Step 1: ElevenLabs speech-to-speech via API route
  const form = new FormData();
  const ext = userBlob.type.includes("webm") ? "webm" : userBlob.type.includes("mp4") ? "mp4" : "wav";
  form.append("audio", userBlob, `input.${ext}`);
  if (voiceId) form.append("voiceId", voiceId);

  const res = await fetch("/api/goosify-audio", { method: "POST", body: form });
  if (!res.ok) {
    const msg = await res.text().catch(() => res.statusText);
    throw new Error(`ElevenLabs step failed (${res.status}): ${msg}`);
  }

  const elevenLabsBlob = await res.blob();

  // Step 2: old pitch/rate warp using the ElevenLabs output as the source
  return goosifyAudio(elevenLabsBlob);
}

export async function goosifyAudio(userBlob: Blob): Promise<Blob> {
  // --- decode user audio ---
  const userAb = await userBlob.arrayBuffer();
  const decodeCtx = new AudioContext();
  const userBuffer = await decodeCtx.decodeAudioData(userAb);

  // --- analyse voice characteristics ---
  const userPitch = detectPitch(userBuffer);      // Hz
  const userRate  = detectSpeechRate(userBuffer); // onsets/sec

  // --- load the goose sound ---
  const gooseRes    = await fetch(GOOSE_SOUND);
  const gooseAb     = await gooseRes.arrayBuffer();
  const gooseBuffer = await decodeCtx.decodeAudioData(gooseAb);
  await decodeCtx.close();

  // --- map user traits → playback rate ---
  // Baselines: 150 Hz average pitch, 4 onsets/sec average speech rate.
  // Square the ratios so deep → much deeper, high → much higher (exaggerated extremes).
  const pitchRatio = Math.max(0.25, Math.min(4.0, userPitch / 150));
  const rateRatio  = Math.max(0.25, Math.min(4.0, userRate  / 4.0));
  const exaggerated = Math.sqrt(pitchRatio * rateRatio) ** 2; // squaring pushes away from 1
  const playRate   = Math.max(0.2, Math.min(4.5, exaggerated));

  // --- extract a chunk matching user recording length (max 15 s) ---
  const sr         = gooseBuffer.sampleRate;
  const targetSecs = Math.min(userBuffer.duration, 15);
  const chunkStart = Math.floor(gooseBuffer.length * 0.1); // skip first 10% (fade-in)
  const chunkLen   = Math.min(Math.ceil(targetSecs * sr), gooseBuffer.length - chunkStart);
  const numCh      = gooseBuffer.numberOfChannels;

  const chunk = new AudioBuffer({ numberOfChannels: numCh, length: chunkLen, sampleRate: sr });
  for (let ch = 0; ch < numCh; ch++) {
    chunk.getChannelData(ch).set(
      gooseBuffer.getChannelData(ch).subarray(chunkStart, chunkStart + chunkLen),
    );
  }

  // --- offline render ---
  const outputLen = Math.ceil(chunkLen / playRate);
  const offCtx    = new OfflineAudioContext(numCh, outputLen, sr);
  const srcNode   = offCtx.createBufferSource();
  srcNode.buffer          = chunk;
  srcNode.playbackRate.value = playRate;
  srcNode.connect(offCtx.destination);
  srcNode.start(0);

  const rendered = await offCtx.startRendering();
  return audioBufferToWav(rendered);
}

// ---------------------------------------------------------------------------
// Pitch detection via autocorrelation (averaged over 5 windows)
// ---------------------------------------------------------------------------
function detectPitch(buf: AudioBuffer): number {
  const data = buf.getChannelData(0);
  const sr   = buf.sampleRate;
  const WIN  = 2048;
  const minP = Math.floor(sr / 800); // max 800 Hz
  const maxP = Math.floor(sr / 60);  // min  60 Hz

  const pitches: number[] = [];
  for (let w = 1; w <= 5; w++) {
    const start = Math.floor((data.length / 6) * w) - WIN / 2;
    if (start < 0 || start + WIN + maxP >= data.length) continue;

    let rms = 0;
    for (let i = start; i < start + WIN; i++) rms += data[i] * data[i];
    if (Math.sqrt(rms / WIN) < 0.01) continue; // skip silent windows

    let bestCorr = -Infinity;
    let bestLag  = minP;
    for (let lag = minP; lag <= maxP; lag++) {
      let corr = 0;
      for (let i = 0; i < WIN; i++) corr += data[start + i] * data[start + i + lag];
      if (corr > bestCorr) { bestCorr = corr; bestLag = lag; }
    }
    if (bestCorr > 0) pitches.push(sr / bestLag);
  }

  if (pitches.length === 0) return 150; // fallback: average human voice
  // Median: majority voice wins — outlier windows can't skew the result
  pitches.sort((a, b) => a - b);
  const mid = Math.floor(pitches.length / 2);
  return pitches.length % 2 === 1
    ? pitches[mid]
    : (pitches[mid - 1] + pitches[mid]) / 2;
}

// ---------------------------------------------------------------------------
// Speech rate detection: RMS energy onset peaks per second
// ---------------------------------------------------------------------------
function detectSpeechRate(buf: AudioBuffer): number {
  const data    = buf.getChannelData(0);
  const sr      = buf.sampleRate;
  const hopSize = Math.floor(sr * 0.02); // 20 ms hops

  const energies: number[] = [];
  for (let i = 0; i + hopSize < data.length; i += hopSize) {
    let sum = 0;
    for (let j = i; j < i + hopSize; j++) sum += data[j] * data[j];
    energies.push(Math.sqrt(sum / hopSize));
  }

  const maxE = Math.max(...energies);
  if (maxE === 0) return 4;
  const threshold = maxE * 0.3;

  let peaks = 0;
  for (let i = 1; i < energies.length - 1; i++) {
    if (energies[i] > energies[i - 1] &&
        energies[i] > energies[i + 1] &&
        energies[i] > threshold) peaks++;
  }

  return peaks / buf.duration || 4;
}

// ---------------------------------------------------------------------------
// Minimal WAV encoder (16-bit PCM, interleaved channels)
// ---------------------------------------------------------------------------
function audioBufferToWav(buf: AudioBuffer): Blob {
  const numCh        = buf.numberOfChannels;
  const sr           = buf.sampleRate;
  const len          = buf.length;
  const bytesPerSample = 2;
  const dataBytes    = len * numCh * bytesPerSample;
  const ab           = new ArrayBuffer(44 + dataBytes);
  const v            = new DataView(ab);

  const str = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };

  str(0, "RIFF");
  v.setUint32(4, 36 + dataBytes, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, numCh, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * numCh * bytesPerSample, true);
  v.setUint16(32, numCh * bytesPerSample, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, dataBytes, true);

  let off = 44;
  for (let i = 0; i < len; i++) {
    for (let ch = 0; ch < numCh; ch++) {
      const s = Math.max(-1, Math.min(1, buf.getChannelData(ch)[i]));
      v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      off += 2;
    }
  }

  return new Blob([ab], { type: "audio/wav" });
}
