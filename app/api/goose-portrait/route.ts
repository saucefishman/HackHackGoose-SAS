import { NextResponse } from "next/server";

/** Image models that accept image+text and return generated images (AI Studio). Override with GEMINI_IMAGE_MODEL. */
const DEFAULT_IMAGE_MODEL = "gemini-2.5-flash-image";

const GOOSE_PROMPT = `You are given a photograph of a real person.

Generate ONE new image: a friendly, stylized cartoon goose character (clear goose silhouette: beak, webbed feet, feathery body) that translates as many of this person's visible traits as possible into goose form:
- Hair color, length, and style → analogous feather colors, crest, or head feathers
- Skin tone → tasteful feather shading (not human face on a goose)
- Clothing colors, patterns, logos (generic shapes only), and accessories → scarf, bow, vest, hat, glasses frames, jewelry, etc. on the goose
- Overall vibe (sporty, formal, playful, minimalist, etc.)

Rules: family-friendly mascot illustration; bold clean outlines; soft flat or gentle gradient shading; simple background (solid color or very soft gradient). Do not depict a human head—only an anthropomorphic goose. Do not include text or watermarks.

Output the image.`;

type GeminiPart = {
  text?: string;
  inlineData?: { mimeType?: string; data?: string };
  inline_data?: { mime_type?: string; data?: string };
};

type GeminiResponse = {
  error?: { message?: string; code?: number; status?: string };
  candidates?: Array<{
    content?: { parts?: GeminiPart[] };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
};

function stripDataUrl(dataUrlOrBase64: string): { mime: string; base64: string } {
  const m = /^data:([^;]+);base64,([\s\S]+)$/.exec(dataUrlOrBase64.trim());
  if (m) {
    return { mime: m[1] || "image/jpeg", base64: m[2] };
  }
  return { mime: "image/jpeg", base64: dataUrlOrBase64.trim() };
}

function extractGeneratedImage(data: GeminiResponse): { dataUrl: string } | null {
  const parts = data.candidates?.[0]?.content?.parts;
  if (!parts?.length) return null;
  for (const part of parts) {
    const inline = part.inlineData ?? part.inline_data;
    if (!inline?.data) continue;
    const mime =
      ("mimeType" in inline && inline.mimeType) ||
      ("mime_type" in inline && inline.mime_type) ||
      "image/png";
    return { dataUrl: `data:${mime};base64,${inline.data}` };
  }
  return null;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Missing GEMINI_API_KEY on the server." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const imageField =
    typeof body === "object" &&
    body !== null &&
    "image" in body &&
    typeof (body as { image: unknown }).image === "string"
      ? (body as { image: string }).image
      : null;

  if (!imageField || imageField.length < 100) {
    return NextResponse.json({ error: "Missing or invalid \"image\" (base64 or data URL)." }, { status: 400 });
  }

  const { mime, base64 } = stripDataUrl(imageField);
  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const contents = [
    {
      role: "user" as const,
      parts: [
        {
          inlineData: {
            mimeType: mime,
            data: base64,
          },
        },
        { text: GOOSE_PROMPT },
      ],
    },
  ];

  const withImageConfig = {
    contents,
    generationConfig: {
      responseModalities: ["TEXT", "IMAGE"] as const,
      imageConfig: {
        aspectRatio: "1:1",
        imageSize: "1K",
      },
    },
  };

  const minimalConfig = {
    contents,
    generationConfig: {
      responseModalities: ["TEXT", "IMAGE"] as const,
    },
  };

  let geminiRes: Response;
  let rawText: string;
  try {
    geminiRes = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(withImageConfig),
    });
    rawText = await geminiRes.text();
    if (geminiRes.status === 400 && rawText.toLowerCase().includes("imageconfig")) {
      geminiRes = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(minimalConfig),
      });
      rawText = await geminiRes.text();
    }
  } catch (e) {
    console.error("[goose-portrait] fetch failed", e);
    return NextResponse.json({ error: "Could not reach Gemini." }, { status: 502 });
  }
  let data: GeminiResponse;
  try {
    data = JSON.parse(rawText) as GeminiResponse;
  } catch {
    console.error("[goose-portrait] non-JSON response", rawText.slice(0, 500));
    return NextResponse.json({ error: "Invalid response from Gemini." }, { status: 502 });
  }

  if (!geminiRes.ok) {
    const msg = data.error?.message || rawText.slice(0, 200) || `HTTP ${geminiRes.status}`;
    console.error("[goose-portrait] API error", geminiRes.status, msg);
    return NextResponse.json(
      {
        error: msg,
        hint:
          geminiRes.status === 404
            ? `Try GEMINI_IMAGE_MODEL=gemini-2.5-flash-image or gemini-3.1-flash-image-preview in .env.local`
            : undefined,
      },
      { status: geminiRes.status >= 400 && geminiRes.status < 600 ? geminiRes.status : 502 },
    );
  }

  if (data.promptFeedback?.blockReason) {
    return NextResponse.json(
      { error: `Prompt blocked: ${data.promptFeedback.blockReason}` },
      { status: 422 },
    );
  }

  const extracted = extractGeneratedImage(data);
  if (!extracted) {
    const finish = data.candidates?.[0]?.finishReason;
    console.error("[goose-portrait] no image in response", finish, rawText.slice(0, 800));
    return NextResponse.json(
      {
        error: "Model did not return an image. Try again or switch GEMINI_IMAGE_MODEL.",
        finishReason: finish,
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ imageDataUrl: extracted.dataUrl });
}
