import { test, expect } from "vitest";
import { IdeaSchema, extractJson, generatePlan } from "./llm";

test("IdeaSchema rejects input shorter than 5 chars", () => {
  expect(() => IdeaSchema.parse("hi")).toThrow();
});

test("IdeaSchema rejects input longer than 500 chars", () => {
  expect(() => IdeaSchema.parse("x".repeat(501))).toThrow();
});

test("IdeaSchema accepts valid-length input", () => {
  expect(IdeaSchema.parse("A habit tracker for students")).toBe("A habit tracker for students");
});

test("extractJson parses unfenced JSON", () => {
  expect(extractJson('{"a": 1}')).toEqual({ a: 1 });
});

test("extractJson parses fenced JSON block", () => {
  expect(extractJson('```json\n{"a": 1}\n```')).toEqual({ a: 1 });
});

test("extractJson parses fenced block without json tag", () => {
  expect(extractJson('```\n{"a": 2}\n```')).toEqual({ a: 2 });
});

test("extractJson throws on invalid JSON", () => {
  expect(() => extractJson("not json")).toThrow();
});

test("generatePlan returns a valid plan from mocked model", async () => {
  const plan = await generatePlan("A habit tracker for students");
  expect(plan.name).toBeDefined();
  expect(plan.features.length).toBeGreaterThanOrEqual(4);
  expect(plan.tests.length).toBeGreaterThanOrEqual(5);
  expect(plan.schema_sql.toUpperCase()).toContain("CREATE TABLE");
});

test("generatePlan retries once after invalid JSON then succeeds", async () => {
  let calls = 0;
  const modelFn = async (_idea: string) => {
    calls++;
    if (calls === 1) return "not valid json at all";
    return JSON.stringify({
      name: "Retry App",
      pitch: "A retry",
      features: [
        { title: "F1", priority: "MVP", story: "S1", acceptance: ["A1"] },
        { title: "F2", priority: "MVP", story: "S2", acceptance: ["A2"] },
        { title: "F3", priority: "MVP", story: "S3", acceptance: ["A3"] },
        { title: "F4", priority: "Next", story: "S4", acceptance: ["A4"] }
      ],
      stack: [
        { layer: "Frontend", choice: "Next.js", why: "w" },
        { layer: "Database", choice: "Supabase", why: "w" }
      ],
      api: [{ method: "POST", path: "/api/x", purpose: "p" }],
      ai: { model_task: "t", system_prompt: "s", output_json_example: "{}", failure_modes: [] },
      tests: [
        { type: "unit", case: "T1" },
        { type: "unit", case: "T2" },
        { type: "integration", case: "T3" },
        { type: "prompt-eval", case: "T4" },
        { type: "manual", case: "T5" }
      ],
      deploy: ["d1"],
      risks: ["r1"],
      cursor_prompt: "build it",
      schema_sql: "CREATE TABLE foo (id int);"
    });
  };

  const plan = await generatePlan("An idea", modelFn);
  expect(plan.name).toBe("Retry App");
  expect(calls).toBe(2);
});

test("generatePlan throws after two invalid JSON attempts", async () => {
  const modelFn = async () => "still invalid";
  await expect(generatePlan("An idea", modelFn)).rejects.toThrow();
});
