import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { z } from "zod";

const apiKey = process.env.GOOGLE_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey || "");

// Try each model in order. Override with GEMINI_MODEL env var.
const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL || "gemini-2.0-flash-exp",
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
  "gemini-1.5-pro-latest",
  "gemini-pro",
].filter(Boolean) as string[];

const responseSchema = z.object({
  summary: z.string(),
  sentiment: z.enum(["positive", "neutral", "negative"]),
  confidence: z.number().min(0).max(1),
});

// Pass the full Google API GenerationConfig (Zod-parsed)
const makeGenerationConfig = (): Record<string, any> => ({
  responseMimeType: "application/json",
  responseSchema: {
    type: "OBJECT" as const,
    properties: {
      summary: { type: "STRING" },
      sentiment: { type: "STRING", enum: ["positive", "neutral", "negative"] },
      confidence: { type: "NUMBER" },
    },
    required: ["summary", "sentiment", "confidence"],
  },
});

async function tryModel(modelName: string, prompt: string) {
  const model = genAI.getGenerativeModel({ model: modelName });
  const result = await model.generateContent(prompt);
  const text = result.response.text();
  return responseSchema.parse(JSON.parse(text));
}

export async function POST(req: Request) {
  if (!apiKey) {
    return NextResponse.json(
      { error: "GOOGLE_API_KEY is not set in this environment" },
      { status: 500 }
    );
  }

  let body: { prompt?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const prompt = body?.prompt;
  if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
    return NextResponse.json({ error: "Missing prompt" }, { status: 400 });
  }

  // Try each model; give each one attempt attempts
  for (const modelName of MODEL_CANDIDATES) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const result = await tryModel(modelName, prompt);
        return NextResponse.json(result);
      } catch (error: any) {
        const msg = String(error?.message || error || "").toLowerCase();

        // 404/not found -> skip to next model
        if (msg.includes("404") || msg.includes("not found")) {
          console.error(
            `[analyze] model=${modelName} attempt=${attempt} got 404, trying next`
          );
          break;
        }

        // quota/exhausted -> might succeed on retry
        if (msg.includes("quota") || msg.includes("resourceExhausted")) {
          console.error(
            `[analyze] quota hit on ${modelName} attempt=${attempt}, retrying`
          );
          // fall through to retry loop
        }

        // invalid API key -> stop entirely
        if (msg.includes("api key") || msg.includes("invalidkey")) {
          return NextResponse.json(
            {
              error:
                "GOOGLE_API_KEY is invalid. Create a new key at https://aistudio.google.com/app/apikey (keys start with 'AIza').",
            },
            { status: 500 }
          );
        }

        // unknown error -> log and retry or try next model
        console.error(
          `[analyze] model=${modelName} attempt=${attempt} unexpected error:`,
          error
        );
      }
    }
  }

  return NextResponse.json(
    {
      error:
        "No Gemini model was available for this API key. Check the model name and API key permissions.",
    },
    { status: 502 }
  );
}
