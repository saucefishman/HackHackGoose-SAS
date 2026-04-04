import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

// Shape of the personality profile we extract from audio
export interface GoosePersonality {
  interests: string[];
  personalityTraits: string[];
  vibe: string;
  voiceCharacteristics: {
    tone: string;       // e.g. "warm", "bold", "nervous", "chill"
    pitch: string;      // "high" | "medium" | "low"
    speed: string;      // "fast" | "moderate" | "slow"
    energy: string;     // "high" | "medium" | "low"
    confidence: string; // "high" | "medium" | "low"
  };
  gooseAdjectives: string[];  // descriptive words to feed into image generation
  colorPalette: string[];     // suggested colors reflecting personality
  accessories: string[];      // rainbow flag, mic, book, etc. — for the gay goose
}

const ANALYSIS_PROMPT = `
You are analyzing a voice recording to build a personality profile that will be used to generate a personalized "gay goose" illustration.

Listen carefully to BOTH the content (what is said) AND the delivery (how it is said). Extract the following in strict JSON format:

{
  "interests": [
    // 3-6 specific interests or hobbies mentioned or implied by the speaker
  ],
  "personalityTraits": [
    // 3-6 personality traits (e.g. "adventurous", "introverted", "creative", "empathetic")
  ],
  "vibe": "one short phrase capturing the overall vibe (e.g. 'chaotic cottagecore energy', 'loud theater kid')",
  "voiceCharacteristics": {
    "tone": "one word describing tonal quality (e.g. warm, bold, breathy, dry, playful, nervous, chill)",
    "pitch": "high | medium | low",
    "speed": "fast | moderate | slow",
    "energy": "high | medium | low",
    "confidence": "high | medium | low"
  },
  "gooseAdjectives": [
    // 5-8 adjectives that describe this person's goose alter-ego (will go into image generation prompt)
  ],
  "colorPalette": [
    // 3-5 color names that match the personality (e.g. "deep teal", "hot pink", "earthy brown")
  ],
  "accessories": [
    // 2-4 accessories the gay goose should wear or carry (e.g. "rainbow scarf", "vintage camera", "coffee cup")
    // Always include at least one pride-related accessory since this is a gay goose
  ]
}

Base your analysis entirely on the audio. If something is unclear, make a creative but reasonable inference. Return ONLY the raw JSON object. No markdown, no code fences, no explanation — just the JSON.
`.trim();

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "GEMINI_API_KEY not configured" }, { status: 500 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Invalid form data" }, { status: 400 });
  }

  const audioFile = formData.get("audio");
  const accessToken = (formData.get("accessToken") as string | null) ?? "";

  if (!audioFile || !(audioFile instanceof Blob)) {
    return Response.json({ error: "Missing audio field" }, { status: 400 });
  }

  // Convert blob to base64
  const arrayBuffer = await audioFile.arrayBuffer();
  const base64Audio = Buffer.from(arrayBuffer).toString("base64");

  // Normalize MIME type — MediaRecorder may emit "audio/webm;codecs=opus"
  // Gemini only accepts the base type without codec parameters
  const rawMime = audioFile.type || "audio/webm";
  const mimeType = rawMime.split(";")[0].trim() || "audio/webm";

  const geminiPayload = {
    contents: [
      {
        parts: [
          {
            inline_data: {
              mime_type: mimeType,
              data: base64Audio,
            },
          },
          {
            text: ANALYSIS_PROMPT,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.7,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 4096,
      responseMimeType: "application/json",
    },
  };

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  let geminiResponse: Response;
  try {
    geminiResponse = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(geminiPayload),
    });
  } catch (err) {
    return Response.json(
      { error: "Failed to reach Gemini API", detail: String(err) },
      { status: 502 }
    );
  }

  if (!geminiResponse.ok) {
    const errBody = await geminiResponse.text();
    return Response.json(
      { error: "Gemini API error", detail: errBody },
      { status: geminiResponse.status }
    );
  }

  const geminiData = await geminiResponse.json();

  // Extract the text from the first candidate
  const rawText: string | undefined =
    geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText) {
    return Response.json(
      { error: "No response from Gemini", raw: geminiData },
      { status: 502 }
    );
  }

  // Parse the JSON that Gemini returns
  let personality: GoosePersonality;
  try {
    // Slice to the first { and last } — handles any prefix/suffix Gemini adds
    const start = rawText.indexOf("{");
    const end = rawText.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("No JSON object found in response");
    personality = JSON.parse(rawText.slice(start, end + 1));
  } catch {
    console.error("Raw Gemini text that failed to parse:\n", rawText);
    return Response.json(
      { error: "Failed to parse Gemini response as JSON", raw: rawText },
      { status: 502 }
    );
  }

  // Authenticate as the calling user so RLS allows the write
  const supabase = await createClient();
  if (accessToken) {
    await supabase.auth.setSession({ access_token: accessToken, refresh_token: "" });
  }

  const { data: { user } } = await supabase.auth.getUser();

  const { error: dbError } = await supabase.from("profiles").upsert(
    {
      user_id: user?.id ?? null,
      personality,
    },
    { onConflict: "user_id" }
  );

  if (dbError) {
    console.error("Supabase upsert failed:", dbError.message, dbError.details, dbError.hint);
    return Response.json({ personality, dbError: dbError.message });
  }

  console.log("Supabase upsert succeeded for user:", user?.id ?? "(unauthenticated)");
  return Response.json({ personality });
}
