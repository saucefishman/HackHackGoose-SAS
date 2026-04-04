import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import sharp from "sharp";

/**
 * Style reference for all generated goose portraits.
 * Add your sample goose art here (repo root):
 *   public/goose-style-reference.png
 * Or: goose-style-reference.jpg | .jpeg | .webp (first file found wins).
 */
const STYLE_REFERENCE_CANDIDATES: { filename: string; mimeType: string }[] = [
  { filename: "goose-style-reference.png", mimeType: "image/png" },
  { filename: "goose-style-reference.jpg", mimeType: "image/jpeg" },
  { filename: "goose-style-reference.jpeg", mimeType: "image/jpeg" },
  { filename: "goose-style-reference.webp", mimeType: "image/webp" },
];

/** Fast vision model for “is a human visible?” before spending image-gen tokens. Override with GEMINI_VISION_MODEL. */
const DEFAULT_VISION_MODEL = "gemini-2.0-flash";

/** Image models that accept image+text and return generated images (AI Studio). Override with GEMINI_IMAGE_MODEL. */
const DEFAULT_IMAGE_MODEL = "gemini-2.5-flash-image";

const NO_HUMAN_FALLBACK_MESSAGE =
  "We couldn’t detect a clear face in this photo. Improve lighting, face the camera, move closer, and keep your face visible—then rescan with the camera. You must rescan your face to continue.";

const BLANK_OR_BLACK_MESSAGE =
  "This looks like a dark or blank frame (lens covered, camera pointed away, or lights off). Turn on lighting, unblock the camera, point it at your face, then rescan.";

const VISION_UNCERTAIN_MESSAGE =
  "We couldn’t verify a clear person in this photo. Use bright, even lighting, face the camera, and rescan your face.";

const HUMAN_CHECK_PROMPT = `You verify photos for an app that turns people into cartoon geese. Be STRICT.

humanVisible must be FALSE unless you can clearly see a real human as the main subject with identifiable face or upper-body detail you could describe.

ALWAYS answer FALSE for: solid black, solid white, or nearly uniform color frames; corrupted/empty-looking captures; lens cap / pitch-black room with no visible features; only noise/static; no person; person a tiny speck; only back of head; statues, paintings, or screens showing people; mirrors where the person is not clearly visible; only pets/objects/landscape.

Answer FALSE if too dark or too blurry to make out eyes/nose OR face region.

Only TRUE if a live human is clearly present and well enough lit to create a portrait.

Respond with ONLY valid JSON, no markdown fences:
{"humanVisible":true or false,"message":"If false: one short sentence with concrete tips, ending with rescanning with the camera. If true, use an empty string."}`;

/** Blocks plain black screens and near-uniform dark frames before calling Gemini vision. */
async function rejectIfNearlyBlankOrBlack(imageBuffer: Buffer): Promise<string | null> {
  try {
    const meta = await sharp(imageBuffer).metadata();
    const pipeline =
      meta.hasAlpha === true
        ? sharp(imageBuffer).flatten({ background: { r: 255, g: 255, b: 255 } })
        : sharp(imageBuffer);

    const { data, info } = await pipeline
      .resize(64, 64, { fit: "cover" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const channels = info.channels;
    const pixelCount = data.length / channels;
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < data.length; i += channels) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? r;
      const b = data[i + 2] ?? r;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      sum += lum;
      sumSq += lum * lum;
    }
    const mean = sum / pixelCount;
    const variance = Math.max(0, sumSq / pixelCount - mean * mean);

    // Uniform near-black (#000 screen, covered lens, closed shutter)
    if (mean < 32 && variance < 220) {
      return BLANK_OR_BLACK_MESSAGE;
    }
    // Uniform near-white empty frame
    if (mean > 245 && variance < 180) {
      return "This photo looks like a blank or empty frame. Center your face in the camera and rescan.";
    }
    return null;
  } catch (e) {
    console.warn("[goose-portrait] blank/dark heuristic failed", e);
    return null;
  }
}

const GOOSE_PROMPT_WITH_STYLE = `The FIRST image above is a style reference only: copy its art style as closely as you can (line weight, colors, shading, proportions, how cartoon/simple it is, background treatment). Do not redraw that exact goose as the final answer—it is only the look & feel to match.

The SECOND image is a photograph of a real person.

Generate ONE new image: a single goose character in that reference art style, with a clear goose silhouette (beak, webbed feet, feathery body). Translate the person's visible traits into goose form:
- Hair color, length, and style → analogous feather colors, crest, or head feathers
- Skin tone → tasteful feather shading (not a human face on a goose)
- Clothing colors, patterns, and accessories → scarf, bow, vest, hat, glasses frames, jewelry, etc. on the goose
- Overall vibe (sporty, formal, playful, minimalist, etc.)

Rules: family-friendly; anthropomorphic goose only; no text or watermarks.

Output the image.`;

const GOOSE_PROMPT_NO_STYLE = `You are given a photograph of a real person.

Generate ONE new image: a friendly, stylized cartoon goose character (clear goose silhouette: beak, webbed feet, feathery body) that translates as many of this person's visible traits as possible into goose form:
- Hair color, length, and style → analogous feather colors, crest, or head feathers
- Skin tone → tasteful feather shading (not human face on a goose)
- Clothing colors, patterns, logos (generic shapes only), and accessories → scarf, bow, vest, hat, glasses frames, jewelry, etc. on the goose
- Overall vibe (sporty, formal, playful, minimalist, etc.)

Rules: family-friendly mascot illustration; bold clean outlines; soft flat or gentle gradient shading; simple background (solid color or very soft gradient). Do not depict a human head—only an anthropomorphic goose. Do not include text or watermarks.

Output the image.`;

async function loadStyleReference(): Promise<{ mimeType: string; base64: string } | null> {
  const publicDir = path.join(process.cwd(), "public");
  for (const { filename, mimeType } of STYLE_REFERENCE_CANDIDATES) {
    try {
      const buf = await readFile(path.join(publicDir, filename));
      if (buf.length > 0) {
        return { mimeType, base64: buf.toString("base64") };
      }
    } catch {
      /* try next candidate */
    }
  }
  return null;
}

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

function extractTextFromResponse(data: GeminiResponse): string {
  const parts = data.candidates?.[0]?.content?.parts;
  if (!parts?.length) return "";
  return parts.map((p) => p.text ?? "").join("").trim();
}

function parseHumanCheck(raw: string): { humanVisible: boolean; message: string } | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const j = JSON.parse(cleaned) as {
      humanVisible?: unknown;
      human_visible?: unknown;
      message?: unknown;
    };
    const vis = j.humanVisible ?? j.human_visible;
    if (typeof vis !== "boolean") return null;
    const message = typeof j.message === "string" ? j.message.trim() : "";
    return { humanVisible: vis, message };
  } catch {
    return null;
  }
}

/**
 * Fail closed: any network/parse/API issue → treat as no human (no goose from junk frames).
 */
async function checkHumanVisible(
  apiKey: string,
  mimeType: string,
  base64: string,
): Promise<{ humanVisible: boolean; message: string }> {
  const visionModel = process.env.GEMINI_VISION_MODEL?.trim() || DEFAULT_VISION_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${visionModel}:generateContent`;
  const payload = {
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: mimeType, data: base64 } },
          { text: HUMAN_CHECK_PROMPT },
        ],
      },
    ],
  };
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    console.warn("[goose-portrait] human check fetch failed", e);
    return { humanVisible: false, message: VISION_UNCERTAIN_MESSAGE };
  }
  const rawText = await res.text();
  let data: GeminiResponse;
  try {
    data = JSON.parse(rawText) as GeminiResponse;
  } catch {
    console.warn("[goose-portrait] human check bad JSON");
    return { humanVisible: false, message: VISION_UNCERTAIN_MESSAGE };
  }
  if (!res.ok) {
    console.warn("[goose-portrait] human check API error", res.status, data.error?.message);
    return { humanVisible: false, message: VISION_UNCERTAIN_MESSAGE };
  }
  const text = extractTextFromResponse(data);
  const parsed = parseHumanCheck(text);
  if (!parsed) {
    console.warn("[goose-portrait] human check unparseable:", text.slice(0, 200));
    return { humanVisible: false, message: VISION_UNCERTAIN_MESSAGE };
  }
  if (!parsed.humanVisible) {
    return {
      humanVisible: false,
      message: parsed.message.length > 0 ? parsed.message : NO_HUMAN_FALLBACK_MESSAGE,
    };
  }
  return { humanVisible: true, message: "" };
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

  let imageBuffer: Buffer;
  try {
    imageBuffer = Buffer.from(base64, "base64");
  } catch {
    return NextResponse.json({ error: "Invalid image encoding." }, { status: 400 });
  }
  if (imageBuffer.length < 200) {
    return NextResponse.json(
      { code: "NO_HUMAN" as const, error: BLANK_OR_BLACK_MESSAGE },
      { status: 422 },
    );
  }

  const blankMsg = await rejectIfNearlyBlankOrBlack(imageBuffer);
  if (blankMsg) {
    return NextResponse.json({ code: "NO_HUMAN" as const, error: blankMsg }, { status: 422 });
  }

  const humanResult = await checkHumanVisible(apiKey, mime, base64);
  if (!humanResult.humanVisible) {
    return NextResponse.json(
      { code: "NO_HUMAN" as const, error: humanResult.message || NO_HUMAN_FALLBACK_MESSAGE },
      { status: 422 },
    );
  }

  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const styleRef = await loadStyleReference();
  if (!styleRef) {
    console.warn(
      "[goose-portrait] No style reference in public/ (goose-style-reference.png|jpg|jpeg|webp). Using generic art direction.",
    );
  }

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = styleRef
    ? [
        {
          text: "Reference art style — the next image is a sample goose. Match this visual style for the generated portrait (not the same pose/character unless it fits the person).",
        },
        {
          inlineData: {
            mimeType: styleRef.mimeType,
            data: styleRef.base64,
          },
        },
        {
          text: "Person to turn into a goose — the next image is a photo of a human. Use only their traits; use the FIRST image only for how the drawing should look.",
        },
        {
          inlineData: {
            mimeType: mime,
            data: base64,
          },
        },
        { text: GOOSE_PROMPT_WITH_STYLE },
      ]
    : [
        {
          inlineData: {
            mimeType: mime,
            data: base64,
          },
        },
        { text: GOOSE_PROMPT_NO_STYLE },
      ];

  const contents = [
    {
      role: "user" as const,
      parts,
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
