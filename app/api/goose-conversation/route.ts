import { NextRequest } from "next/server";
import type { GoosePersonality } from "@/app/api/analyze-audio/route";

export const runtime = "nodejs";

interface GooseInput {
  name: string;
  personality: GoosePersonality | null;
}

function buildPrompt(a: GooseInput, b: GooseInput): string {
  const pA = a.personality;
  const pB = b.personality;
  return `Two fabulous gay geese just bumped into each other at a party. Write a short, fun 4-line conversation (2 lines each). Make it personality-driven and specific to their interests.

${a.name}: vibe="${pA?.vibe ?? "mysterious"}", traits=[${pA?.personalityTraits?.join(", ") ?? "unknown"}], interests=[${pA?.interests?.join(", ") ?? "honking"}]
${b.name}: vibe="${pB?.vibe ?? "mysterious"}", traits=[${pB?.personalityTraits?.join(", ") ?? "unknown"}], interests=[${pB?.interests?.join(", ") ?? "honking"}]
Give one of these traits a negative spin. 

Format your response EXACTLY like this, with no other text, no markdown, no extra lines:
${a.name}: [opening line, under 15 words]
${b.name}: [response, under 15 words]
${a.name}: [follow-up, under 15 words]
${b.name}: [closing line, under 15 words]
OUTCOME: positive
SUMMARY: [one sentence describing how it went]

The OUTCOME must reflect the actual vibe of the conversation:
- negative: clashing personalities, incompatible interests, awkward tension, or one goose being dismissive — aim for this ~30% of the time
- neutral: polite but forgettable, no real spark — aim for this ~10% of the time
- positive: genuine connection, shared interests, good chemistry — aim for this ~60% of the time

Be honest. Most party encounters are not magical. Let the personalities clash.`.trim();
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return new Response("No API key", { status: 500 });

  const { gooseA, gooseB } = (await request.json()) as {
    gooseA: GooseInput;
    gooseB: GooseInput;
  };

  const payload = {
    contents: [{ parts: [{ text: buildPrompt(gooseA, gooseB) }] }],
    generationConfig: {
      temperature: 0.9,
      maxOutputTokens: 2400,
    },
  };

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:streamGenerateContent?key=${apiKey}&alt=sse`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    if (!geminiRes.ok) throw new Error(`Gemini ${geminiRes.status}`);

    const stream = new ReadableStream({
      async start(controller) {
        const reader = geminiRes.body!.getReader();
        const decoder = new TextDecoder();

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            for (const line of chunk.split("\n")) {
              if (!line.startsWith("data: ")) continue;
              const json = line.slice(6).trim();
              if (!json || json === "[DONE]") continue;
              try {
                const data = JSON.parse(json);
                const text: string =
                  data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
                if (text) controller.enqueue(new TextEncoder().encode(text));
              } catch {
                // malformed SSE chunk — skip
              }
            }
          }
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch (err) {
    console.error("Goose conversation error:", err);
    // Fallback as plain text in the expected format
    const fallback = `${gooseA.name}: HONK!\n${gooseB.name}: ...honk.\nOUTCOME: neutral\nSUMMARY: They exchanged polite honks.`;
    return new Response(fallback, {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
