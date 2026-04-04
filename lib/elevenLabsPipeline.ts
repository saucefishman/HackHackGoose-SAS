/**
 * Server-side audio pipeline using ElevenLabs speech-to-speech API.
 * Takes a WAV/WebM audio buffer and returns a goosified MP3 buffer.
 *
 * Requires ELEVENLABS_API_KEY in environment.
 * Default voice ID is "pNInz6obpgDQGcFmaJgB" (Adam) — override via voiceId param.
 */

const ELEVENLABS_STS_ENDPOINT = "https://api.elevenlabs.io/v1/speech-to-speech";

export interface GoosifyOptions {
  /** ElevenLabs voice ID. Defaults to Adam ("pNInz6obpgDQGcFmaJgB"). */
  voiceId?: string;
}

/**
 * Sends audio through ElevenLabs speech-to-speech and returns the MP3 as a Buffer.
 * Call this from an API route — never from client components (exposes the API key).
 */
export async function goosifyWithElevenLabs(
  audioBuffer: Buffer,
  audioMimeType: string,
  options: GoosifyOptions = {},
): Promise<Buffer> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is not set in environment variables.");
  }

  const voiceId = options.voiceId ?? "mlpjixvxid0bzMXSgXQc";
  const url = `${ELEVENLABS_STS_ENDPOINT}/${voiceId}/stream`;

  const form = new FormData();
  form.append(
    "audio",
    new Blob([audioBuffer.buffer as ArrayBuffer], { type: audioMimeType }),
    "input.wav",
  );
  form.append("model_id", "eleven_english_sts_v2");
  form.append("output_format", "mp3_44100_128");
  form.append("optimize_streaming_latency", "3");

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
    },
    body: form,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => response.statusText);
    throw new Error(
      `ElevenLabs API error ${response.status}: ${errorText}`,
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
