import { z } from "zod";

// PlanSchema validates a single generated plan from an LLM call
// It must have: name, pitch, features (array with title+priority+story+acceptance),
// stack (layer+choice+why), api (method+path+purpose), ai (model_task+system_prompt+output_json_example+failure_modes),
// tests (type+case), deploy (steps), risks (strings), cursor_prompt, schema_sql containing CREATE TABLE

export const PlanSchema = z.object({
  name: z.string().min(1),
  pitch: z.string().min(1),
  features: z.array(
    z.object({
      title: z.string().min(1),
      priority: z.enum(["MVP", "Next", "Later"]),
      story: z.string().min(1),
      acceptance: z.array(z.string().min(1)),
    })
  ).min(4), // At least 4 features required
  stack: z.array(
    z.object({
      layer: z.string().min(1),
      choice: z.string().min(1),
      why: z.string().min(1),
    })
  ),
  api: z.array(
    z.object({
      method: z.string().min(1),
      path: z.string().min(1),
      purpose: z.string().min(1),
    })
  ),
  ai: z.object({
    model_task: z.string().min(1),
    system_prompt: z.string().min(1),
    output_json_example: z.string().min(1),
    failure_modes: z.array(z.string().min(1)),
  }),
  tests: z.array(
    z.object({
      type: z.enum(["unit", "integration", "prompt-eval", "manual"]),
      case: z.string().min(1),
    })
  ).min(5), // At least 5 tests required
  deploy: z.array(z.string().min(1)),
  risks: z.array(z.string().min(1)),
  cursor_prompt: z.string().min(1),
  schema_sql: z.string().min(1), // Must contain valid PostgreSQL CREATE TABLE
});

// Type for the plan output
export type Plan = z.infer<typeof PlanSchema>;

// Check if schema_sql contains a CREATE TABLE statement
export function hasCreateTable(schemaSql: string): boolean {
  const upper = schemaSql.toUpperCase();
  return upper.includes("CREATE TABLE");
}