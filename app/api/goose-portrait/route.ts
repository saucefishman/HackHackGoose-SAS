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

const HUMAN_CHECK_PROMPT = `You verify photos for an app that turns people into cartoon geese.

Set humanVisible to TRUE if you can see a real human who is clearly the subject — including normal selfies in dim or warm lighting, darker skin tones, or partial face (as long as you can tell it is a person’s face or upper body). Moderate blur or shadows are OK if a person is still recognizable.

Set humanVisible to FALSE only when there is clearly NO usable human subject, for example:
- Solid black, solid white, or almost perfectly uniform color (blank screen, lens cap, empty wall)
- No person at all, or only tiny distant figures, pets, objects, or scenery
- Statues, cartoons, or TV/phone screens as the only “person”
- So dark or so blurry that you cannot tell a human is present at all

When unsure between “dim but I see a face” vs “no person”, choose TRUE.

Respond with ONLY valid JSON, no markdown fences:
{"humanVisible":true or false,"message":"If false: one short sentence with tips and ask them to rescan. If true, use an empty string."}`;

/**
 * Only rejects obviously blank frames: nearly uniform black/white (not dimly lit faces — those have texture = higher variance).
 */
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

    const nearlyUniform = variance < 90;

    // True blank / #000 / lens cap: very dark AND almost no variation across the frame
    if (nearlyUniform && mean < 14) {
      return BLANK_OR_BLACK_MESSAGE;
    }
    // Extremely dark flat card only (stricter than above for edge JPEG noise)
    if (mean < 6 && variance < 120) {
      return BLANK_OR_BLACK_MESSAGE;
    }
    // Blown-out empty frame: very bright AND almost no variation
    if (nearlyUniform && mean > 249) {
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

  const tryParse = (s: string): { humanVisible: boolean; message: string } | null => {
    try {
      const j = JSON.parse(s) as {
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
  };

  let result = tryParse(cleaned);
  if (!result) {
    const start = cleaned.indexOf("{");
    if (start >= 0) {
      let depth = 0;
      for (let i = start; i < cleaned.length; i++) {
        if (cleaned[i] === "{") depth++;
        if (cleaned[i] === "}") {
          depth--;
          if (depth === 0) {
            result = tryParse(cleaned.slice(start, i + 1));
            break;
          }
        }
      }
    }
  }
  if (!result) {
    const loose = cleaned.match(/"human_?visible"\s*:\s*(true|false)/i);
    if (loose) {
      const humanVisible = loose[1].toLowerCase() === "true";
      return { humanVisible, message: "" };
    }
  }
  return result;
}

/**
 * If the vision call fails or the model returns non-JSON, allow generation (fail open).
 * Only block when the model explicitly returns humanVisible: false.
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
    console.warn("[goose-portrait] human check fetch failed, allowing portrait", e);
    return { humanVisible: true, message: "" };
  }
  const rawText = await res.text();
  let data: GeminiResponse;
  try {
    data = JSON.parse(rawText) as GeminiResponse;
  } catch {
    console.warn("[goose-portrait] human check bad JSON envelope, allowing portrait");
    return { humanVisible: true, message: "" };
  }
  if (!res.ok) {
    console.warn("[goose-portrait] human check API error, allowing portrait", res.status, data.error?.message);
    return { humanVisible: true, message: "" };
  }
  const text = extractTextFromResponse(data);
  const parsed = parseHumanCheck(text);
  if (!parsed) {
    console.warn("[goose-portrait] human check unparseable, allowing portrait:", text.slice(0, 200));
    return { humanVisible: true, message: "" };
  }
  if (!parsed.humanVisible) {
    return {
      humanVisible: false,
      message: parsed.message.length > 0 ? parsed.message : NO_HUMAN_FALLBACK_MESSAGE,
    };
  }
  return { humanVisible: true, message: "" };
}

const STRICT_PERSON_PROMPT = `This photo was sent to an app that needs a real person in the frame.

Is there at least ONE clearly visible real human (face, or obvious head-and-shoulders / upper body) in this image?

Answer FALSE for: only a wall, room corner, ceiling, floor, furniture, outdoor scenery, sky, grass, pets, vehicles, food, or objects with NO person visible. FALSE if the frame is scenery/background only.

Answer TRUE only if an actual human is clearly present.

Respond with ONLY valid JSON, no markdown:
{"personVisible":true or false}`;

function parseStrictPersonVisible(raw: string): boolean | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const tryParse = (s: string): boolean | null => {
    try {
      const j = JSON.parse(s) as {
        personVisible?: unknown;
        person_visible?: unknown;
      };
      const v = j.personVisible ?? j.person_visible;
      if (typeof v !== "boolean") return null;
      return v;
    } catch {
      return null;
    }
  };

  let result = tryParse(cleaned);
  if (result === null) {
    const start = cleaned.indexOf("{");
    if (start >= 0) {
      let depth = 0;
      for (let i = start; i < cleaned.length; i++) {
        if (cleaned[i] === "{") depth++;
        if (cleaned[i] === "}") {
          depth--;
          if (depth === 0) {
            result = tryParse(cleaned.slice(start, i + 1));
            break;
          }
        }
      }
    }
  }
  if (result === null) {
    const m = cleaned.match(/"person_?visible"\s*:\s*(true|false)/i);
    if (m) return m[1].toLowerCase() === "true";
  }
  return result;
}

/**
 * Stricter check for “is a person actually in the photo?” — used when the image model returns no image
 * (common when there is no human for it to stylize).
 */
async function checkPersonVisibleStrict(
  apiKey: string,
  mimeType: string,
  base64: string,
): Promise<boolean | null> {
  const visionModel = process.env.GEMINI_VISION_MODEL?.trim() || DEFAULT_VISION_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${visionModel}:generateContent`;
  const payload = {
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: mimeType, data: base64 } },
          { text: STRICT_PERSON_PROMPT },
        ],
      },
    ],
  };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
    });
    const rawText = await res.text();
    let data: GeminiResponse;
    try {
      data = JSON.parse(rawText) as GeminiResponse;
    } catch {
      return null;
    }
    if (!res.ok) return null;
    const text = extractTextFromResponse(data);
    return parseStrictPersonVisible(text);
  } catch {
    return null;
  }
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

const NO_IMAGE_NO_PERSON_MESSAGE =
  "There’s no clear person in this photo—only background or objects. Step into the frame, face the camera with good lighting, then rescan so we can make your goose.";

const NO_IMAGE_TRY_AGAIN_MESSAGE =
  "We couldn’t get a goose picture back from the generator. Your face may not have been clear enough—try rescanning—or wait a moment and try again.";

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
    const textParts = extractTextFromResponse(data);
    console.error(
      "[goose-portrait] no image in response",
      finish,
      textParts.slice(0, 300),
      rawText.slice(0, 600),
    );

    const strictPerson = await checkPersonVisibleStrict(apiKey, mime, base64);
    if (strictPerson === false) {
      return NextResponse.json(
        { code: "NO_HUMAN" as const, error: NO_IMAGE_NO_PERSON_MESSAGE },
        { status: 422 },
      );
    }

    return NextResponse.json(
      {
        error:
          strictPerson === true
            ? `The image model didn’t return a picture (finish: ${finish ?? "unknown"}). Try again, or set GEMINI_IMAGE_MODEL to another image-capable model in .env.local.`
            : NO_IMAGE_TRY_AGAIN_MESSAGE,
        finishReason: finish,
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ imageDataUrl: extracted.dataUrl });
}
