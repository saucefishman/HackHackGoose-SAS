import { NextRequest } from "next/server";

export interface SurvivalScore {
  overall: number; // 0–100
  verdict: string; // e.g. "Critically Endangered 🦺"
  summary: string; // 1-2 sentence narrative
  traits: {
    name: string;       // e.g. "Territorial Aggression"
    score: number;      // 0–100
    emoji: string;
    reason: string;     // one sentence
  }[];
}

const PROMPT = `
You are a wildlife biologist specializing in Canadian Geese. You have been given a psychological and personality profile of a domesticated goose. Your job is to assess how well this goose would survive in the wild based on natural selection principles.

Analyze the personality data and return a JSON survival assessment in this exact format:

{
  "overall": <number 0-100, overall survival probability>,
  "verdict": "<one of: 'Apex Predator 🦅', 'Thriving 🌿', 'Holding On 😤', 'At Risk ⚠️', 'Critically Endangered 🦺', 'Functionally Extinct 💀'>",
  "summary": "<max 20 words of dramatic wildlife documentary narration>",
  "traits": [
    {
      "name": "<survival trait name, e.g. 'Territorial Aggression', 'Foraging Instinct', 'Predator Evasion', 'Flock Diplomacy', 'Migration Stamina', 'Bread Dependency'>",
      "score": <0-100>,
      "emoji": "<one relevant emoji>",
      "reason": "<max 10 words roasting this score>"
    }
  ]
}

Rules:
- Include exactly 5 traits
- Be creative and funny but grounded in real goose survival logic
- High energy/confidence = good territorial score
- Lots of food interests (especially human food like boba, brownies) = terrible foraging instinct, high bread dependency
- Fast speech/chaotic vibe = good predator evasion (erratic = hard to catch)
- Introverted traits = poor flock diplomacy
- Match trait scores to the personality data — don't just make them all high
- The overall score should feel earned and reflect the traits
- Return ONLY valid JSON, no markdown
`.trim();

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "GEMINI_API_KEY not configured" }, { status: 500 });
  }

  let body: { personality: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.personality) {
    return Response.json({ error: "Missing personality data" }, { status: 400 });
  }

  const geminiPayload = {
    contents: [
      {
        parts: [
          { text: PROMPT },
          { text: `\n\nGoose personality data:\n${JSON.stringify(body.personality)}` },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.9,
      maxOutputTokens: 4096,
    },
  };

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  let geminiRes: Response;
  try {
    geminiRes = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(geminiPayload),
    });
  } catch (err) {
    return Response.json({ error: "Failed to reach Gemini", detail: String(err) }, { status: 502 });
  }

  if (!geminiRes.ok) {
    const text = await geminiRes.text();
    return Response.json({ error: "Gemini API error", detail: text }, { status: geminiRes.status });
  }

  const geminiData = await geminiRes.json();
  console.log("Gemini survival response:", JSON.stringify(geminiData).slice(0, 1000));

  const rawText: string | undefined = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText) {
    return Response.json({ error: `No text in Gemini response: ${JSON.stringify(geminiData).slice(0, 300)}` }, { status: 502 });
  }

  let score: SurvivalScore;
  try {
    const start = rawText.indexOf("{");
    const end = rawText.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("No JSON object found");
    score = JSON.parse(rawText.slice(start, end + 1));
  } catch {
    console.error("Raw survival score text:\n", rawText);
    return Response.json({ error: `Failed to parse: ${rawText.slice(0, 300)}` }, { status: 502 });
  }

  return Response.json({ score });
}
