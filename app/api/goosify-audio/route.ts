import { NextResponse } from "next/server";
import { goosifyWithElevenLabs } from "@/lib/elevenLabsPipeline";

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
  }

  const audioField = formData.get("audio");
  if (!audioField || !(audioField instanceof Blob)) {
    return NextResponse.json({ error: 'Missing "audio" field.' }, { status: 400 });
  }

  const voiceId = formData.get("voiceId");

  const audioBuffer = Buffer.from(await audioField.arrayBuffer());
  const mimeType = audioField.type || "audio/wav";

  let mp3Buffer: Buffer;
  try {
    mp3Buffer = await goosifyWithElevenLabs(audioBuffer, mimeType, {
      voiceId: typeof voiceId === "string" ? voiceId : undefined,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[goosify-audio]", msg);
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  return new Response(mp3Buffer.buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(mp3Buffer.length),
    },
  });
}
