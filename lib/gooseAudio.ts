/**
 * Transforms a human voice recording into a goose honk.
 *
 * Pipeline:
 *   source (playbackRate ×2.83 = +1.5 octaves)
 *     → bandpass filter  (centre 1500 Hz, Q=2)  — nasal formant
 *     → ring modulation  (carrier 120 Hz)        — abrasive HONK quality
 *     → tremolo          (10 Hz, depth 0.18)     — honking pulse
 *     → output gain
 *     → OfflineAudioContext destination
 *
 * Returns a WAV Blob ready for URL.createObjectURL().
 */
export async function goosifyAudio(inputBlob: Blob): Promise<Blob> {
  // --- decode source ---
  const arrayBuffer = await inputBlob.arrayBuffer();
  const decodeCtx = new AudioContext();
  const sourceBuffer = await decodeCtx.decodeAudioData(arrayBuffer);
  await decodeCtx.close();

  const { sampleRate, numberOfChannels, duration } = sourceBuffer;
  const PITCH = 2.83; // ~1.5 octaves up
  const outputLength = Math.ceil((duration / PITCH) * sampleRate);

  // --- offline render ---
  const offlineCtx = new OfflineAudioContext(numberOfChannels, outputLength, sampleRate);

  // Source — speed up = pitch up
  const src = offlineCtx.createBufferSource();
  src.buffer = sourceBuffer;
  src.playbackRate.value = PITCH;

  // Bandpass — nasal honk formant (1–2 kHz sweet spot)
  const bandpass = offlineCtx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = 1000;
  bandpass.Q.value = 2.0;

  // High-shelf boost above 800 Hz for extra nasality
  const shelf = offlineCtx.createBiquadFilter();
  shelf.type = "highshelf";
  shelf.frequency.value = 800;
  shelf.gain.value = 6;

  // Ring modulation: multiply by 120 Hz sine → abrasive "HONK"
  const ringGain = offlineCtx.createGain();
  ringGain.gain.value = 0; // DC=0; oscillator swings ±1 → full ring mod

  const ringOsc = offlineCtx.createOscillator();
  ringOsc.type = "sine";
  ringOsc.frequency.value = 120;

  const ringOscScale = offlineCtx.createGain();
  ringOscScale.gain.value = 1;
  ringOsc.connect(ringOscScale);
  ringOscScale.connect(ringGain.gain);

  // Tremolo: gain wobble at 10 Hz, base 0.82 ± 0.18
  const tremoloGain = offlineCtx.createGain();
  tremoloGain.gain.value = 0.82;

  const tremoloOsc = offlineCtx.createOscillator();
  tremoloOsc.type = "sine";
  tremoloOsc.frequency.value = 10;

  const tremoloDepth = offlineCtx.createGain();
  tremoloDepth.gain.value = 0.18;
  tremoloOsc.connect(tremoloDepth);
  tremoloDepth.connect(tremoloGain.gain);

  // Output gain (headroom)
  const outGain = offlineCtx.createGain();
  outGain.gain.value = 0.85;

  // Connect chain
  src.connect(bandpass);
  bandpass.connect(shelf);
  shelf.connect(ringGain);
  ringGain.connect(tremoloGain);
  tremoloGain.connect(outGain);
  outGain.connect(offlineCtx.destination);

  src.start(0);
  ringOsc.start(0);
  tremoloOsc.start(0);

  const rendered = await offlineCtx.startRendering();
  return audioBufferToWav(rendered);
}

// ---------------------------------------------------------------------------
// Minimal WAV encoder (16-bit PCM, interleaved channels)
// ---------------------------------------------------------------------------
function audioBufferToWav(buf: AudioBuffer): Blob {
  const numCh = buf.numberOfChannels;
  const sr = buf.sampleRate;
  const len = buf.length;
  const bytesPerSample = 2; // 16-bit
  const dataBytes = len * numCh * bytesPerSample;
  const ab = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(ab);

  const str = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };

  str(0, "RIFF");
  v.setUint32(4, 36 + dataBytes, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);       // chunk size
  v.setUint16(20, 1, true);        // PCM
  v.setUint16(22, numCh, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * numCh * bytesPerSample, true);
  v.setUint16(32, numCh * bytesPerSample, true);
  v.setUint16(34, 16, true);       // bit depth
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
