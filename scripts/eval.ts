import { readFileSync } from "fs";
import { join } from "path";
import { generatePlan } from "../lib/llm";
import { PlanSchema, hasCreateTable } from "../lib/plan-schema";

type Result = { idea: string; pass: boolean; reason: string };

const MIN_FEATURES = 4;
const MIN_TESTS = 5;

function evaluate(plan: unknown): Result["reason"] | null {
  const parsed = PlanSchema.safeParse(plan);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const path = first.path.length ? first.path.join(".") + ": " : "";
    return `Schema invalid — ${path}${first.message}`;
  }
  if (parsed.data.features.length < MIN_FEATURES) {
    return `Only ${parsed.data.features.length} features (need ${MIN_FEATURES})`;
  }
  if (parsed.data.tests.length < MIN_TESTS) {
    return `Only ${parsed.data.tests.length} tests (need ${MIN_TESTS})`;
  }
  if (!hasCreateTable(parsed.data.schema_sql)) {
    return "schema_sql missing CREATE TABLE";
  }
  return null;
}

async function main() {
  const ideasPath = join(process.cwd(), "scripts", "ideas.json");
  const ideas: string[] = JSON.parse(readFileSync(ideasPath, "utf-8"));

  console.log(`\nEvaluating ${ideas.length} ideas...\n`);

  const results: Result[] = [];
  for (const [i, idea] of ideas.entries()) {
    console.log(`[${i + 1}/${ideas.length}] ${idea.slice(0, 60)}`);
    try {
      const plan = await generatePlan(idea);
      const reason = evaluate(plan);
      results.push({ idea, pass: reason === null, reason: reason ?? "ok" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      results.push({ idea, pass: false, reason: `Threw: ${msg}` });
    }
  }

  const wIdea = 42;
  const wPass = 4;
  const wReason = 40;
  const line = `+${"-".repeat(wIdea + 2)}+${"-".repeat(wPass + 2)}+${"-".repeat(wReason + 2)}+`;
  const row = (a: string, b: string, c: string) =>
    `| ${a.padEnd(wIdea)} | ${b.padEnd(wPass)} | ${c.padEnd(wReason)} |`;

  console.log("\n" + line);
  console.log(row("Idea", "Pass", "Reason"));
  console.log(line);
  for (const r of results) {
    const idea = r.idea.length > wIdea ? r.idea.slice(0, wIdea - 1) + "…" : r.idea;
    const reason = r.reason.length > wReason ? r.reason.slice(0, wReason - 1) + "…" : r.reason;
    console.log(row(idea, r.pass ? "PASS" : "FAIL", reason));
  }
  console.log(line);

  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed}/${results.length} passed.`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
