import { NextResponse } from "next/server";
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { z } from "zod";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY!);

const responseSchema = z.object({
  summary: z.string(),
  sentiment: z.enum(["positive", "neutral", "negative"]),
  confidence: z.number().min(0).max(1),
});

async function callLLMWithRetry(prompt: string, retries = 3): Promise<any> {
  const model = genAI.getGenerativeModel({
    model: "gemini-1.5-flash",
    generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
            type: SchemaType.OBJECT,
            properties: {
                summary: { type: SchemaType.STRING },
                sentiment: { type: SchemaType.STRING, enum: ["positive", "neutral", "negative"] } as any,
                confidence: { type: SchemaType.NUMBER }
            },
            required: ["summary", "sentiment", "confidence"]
        }
    }
  });

  for (let i = 0; i < retries; i++) {
    try {
      const result = await model.generateContent(prompt);
      const text = result.response.text();
      const parsed = JSON.parse(text);
      return responseSchema.parse(parsed);
    } catch (error) {
      console.error(`Attempt ${i + 1} failed:`, error);
      if (i === retries - 1) throw error;
    }
  }
}

export async function POST(req: Request) {
  const { prompt } = await req.json();

  try {
    const result = await callLLMWithRetry(prompt);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: "Failed to process request" }, { status: 500 });
  }
}
