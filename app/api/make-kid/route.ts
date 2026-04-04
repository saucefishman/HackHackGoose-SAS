import { NextRequest } from "next/server";

const PROMPT = `You are given two parent goose illustrations. Generate ONE new image: a baby goose (gosling) that is clearly the offspring of both parents.

Rules:
- Combine feather colors, markings, and accessories from both parents into the baby
- Make it visibly a baby/gosling — small, fluffy, round, big eyes
- Include at least one pride-related accessory inherited from the parents (tiny rainbow pin, mini scarf, etc.)
- Same art style as the parents: bold outlines, flat/soft shading, simple background
- It should be unmistakably the child of these two specific geese
- Do not include text or watermarks
- Output the image only`;

function stripDataUrl(dataUrl: string): { mime: string; base64: string } {
  const m = /^data:([^;]+);base64,([\s\S]+)$/.exec(dataUrl.trim());
  if (m) return { mime: m[1], base64: m[2] };
  return { mime: "image/png", base64: dataUrl.trim() };
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json({ error: "GEMINI_API_KEY not configured" }, { status: 500 });
  }

  let body: { parentA: string; parentB: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.parentA || !body.parentB) {
    return Response.json({ error: "Missing parentA or parentB image" }, { status: 400 });
  }

  const a = stripDataUrl(body.parentA);
  const b = stripDataUrl(body.parentB);

  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-2.5-flash-image";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const payload = {
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: a.mime, data: a.base64 } },
          { inlineData: { mimeType: b.mime, data: b.base64 } },
          { text: PROMPT },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ["TEXT", "IMAGE"],
    },
  };

  let geminiRes: Response;
  try {
    geminiRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    return Response.json({ error: "Failed to reach Gemini", detail: String(err) }, { status: 502 });
  }

  const rawText = await geminiRes.text();
  if (!geminiRes.ok) {
    console.error("[make-kid] Gemini error:", rawText.slice(0, 500));
    return Response.json({ error: `Gemini API error: ${rawText.slice(0, 200)}` }, { status: geminiRes.status });
  }

  let data: { candidates?: { content?: { parts?: { text?: string; inlineData?: { mimeType?: string; data?: string }; inline_data?: { mime_type?: string; data?: string } }[] } }[] };
  try {
    data = JSON.parse(rawText);
  } catch {
    return Response.json({ error: "Invalid response from Gemini" }, { status: 502 });
  }

  const parts = data.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    const inline = part.inlineData ?? part.inline_data;
    if (!inline?.data) continue;
    const mime = (part.inlineData?.mimeType ?? part.inline_data?.mime_type) || "image/png";
    return Response.json({ imageDataUrl: `data:${mime};base64,${inline.data}` });
  }

  return Response.json({ error: "No image returned from Gemini" }, { status: 502 });
}
