import { z } from "zod";

// IdeaSchema validates user-submitted product ideas: not too short, not too long.
export const IdeaSchema = z.string().min(5, "Idea is too short").max(500, "Idea is too long");

export const PlanSchema = z.object({
  name: z.string(),
  pitch: z.string(),
  features: z.array(
    z.object({
      title: z.string(),
      priority: z.enum(["MVP", "Next", "Later"]),
      story: z.string(),
      acceptance: z.array(z.string()),
    })
  ).min(4),
  stack: z.array(
    z.object({
      layer: z.string(),
      choice: z.string(),
      why: z.string(),
    })
  ),
  api: z.array(
    z.object({
      method: z.string(),
      path: z.string(),
      purpose: z.string(),
    })
  ),
  ai: z.object({
    model_task: z.string(),
    system_prompt: z.string(),
    output_json_example: z.string(),
    failure_modes: z.array(z.string()),
  }),
  tests: z.array(
    z.object({
      type: z.enum(["unit", "integration", "prompt-eval", "manual"]),
      case: z.string(),
    })
  ).min(5),
  deploy: z.array(z.string()),
  risks: z.array(z.string()),
  cursor_prompt: z.string(),
  schema_sql: z.string(),
});

export type Plan = z.infer<typeof PlanSchema>;

// extractJson parses JSON from LLM output, tolerating fenced ```json ... ``` blocks.
export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*\n([\s\S]*?)\n```\s*$/);
  const jsonText = fenced ? fenced[1] : trimmed;
  return JSON.parse(jsonText);
}

type ModelFn = (idea: string) => Promise<string>;

// Default mock model: returns a valid JSON plan string.
const defaultModelFn: ModelFn = async (_idea) => {
  return JSON.stringify({
    name: "Mock App",
    pitch: "An automated solution",
    features: [
      { title: "Dashboard", priority: "MVP", story: "As a user I want a dashboard", acceptance: ["Loads fast"] },
      { title: "Auth", priority: "MVP", story: "As a user I want login", acceptance: ["OAuth works"] },
      { title: "Core feature", priority: "MVP", story: "As a user I want core processing", acceptance: ["Returns results"] },
      { title: "Export", priority: "Next", story: "As a user I want to export data", acceptance: ["Downloads CSV"] }
    ],
    stack: [
      { layer: "Frontend", choice: "Next.js", why: "SSR support" },
      { layer: "Database", choice: "Supabase", why: "Postgres + Auth" }
    ],
    api: [
      { method: "POST", path: "/api/process", purpose: "Process input" }
    ],
    ai: {
      model_task: "Text analysis",
      system_prompt: "You are an assistant",
      output_json_example: "{}",
      failure_modes: ["Timeout"]
    },
    tests: [
      { type: "unit", case: "Test 1" },
      { type: "unit", case: "Test 2" },
      { type: "integration", case: "Test 3" },
      { type: "prompt-eval", case: "Test 4" },
      { type: "manual", case: "Test 5" }
    ],
    deploy: ["Push to Vercel", "Configure Supabase"],
    risks: ["API rate limits"],
    cursor_prompt: "Build this app with Next.js and Supabase",
    schema_sql: "CREATE TABLE plans (id uuid primary key, name text not null); -- RLS enabled"
  });
};

// generatePlan calls the model, parses the JSON, validates against PlanSchema,
// and retries once after invalid JSON.
export async function generatePlan(idea: string, modelFn?: ModelFn): Promise<Plan> {
  const fn = modelFn ?? defaultModelFn;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await fn(idea);
      const parsed = extractJson(raw);
      return PlanSchema.parse(parsed);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}
