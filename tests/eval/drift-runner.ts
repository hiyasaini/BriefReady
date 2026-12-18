import fs from "node:fs";
import path from "node:path";
import { processDrift, ruleBasedDrift } from "@/lib/drift";
import { failedDriftCase, scoreDriftCase, summariseDrift, validateDriftDataset, type DriftCaseResult, type DriftDataset } from "@/lib/eval-drift";
import { isGeminiConfigured } from "@/lib/server/gemini";
import { checkDrift } from "@/lib/server/run";
import { loadEnvLocal } from "./runner";

const say = (msg: string) => process.stdout.write(msg + "\n");
const pct = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);

export async function runDriftEval(engine: "ai" | "rules") {
  loadEnvLocal();
  const dataset = JSON.parse(fs.readFileSync(path.resolve("src/data/eval-drift.json"), "utf8")) as DriftDataset;
  const problems = validateDriftDataset(dataset);
  if (problems.length) throw new Error("The drift test set has label problems:\n" + problems.join("\n"));
  if (engine === "ai" && !isGeminiConfigured()) throw new Error("No Gemini key. Run npm run set-key, or add GEMINI_API_KEY to .env.local.");
  process.env.BRIEFREADY_RULES_FALLBACK = "off";
  const delay = Number(process.env.EVAL_DELAY_MS ?? 4000);
  const results: DriftCaseResult[] = [];
  let model = engine === "rules" ? "built-in rules" : "";
  for (const [i, c] of dataset.cases.entries()) {
    const input = { message: c.message, projectType: c.projectType, maskEnabled: true, scope: c.scope };
    try {
      const check = engine === "rules" ? processDrift(input, ruleBasedDrift(input), "built-in rules", "rules") : await checkDrift(input);
      if (engine === "ai") model = check.model;
      const r = scoreDriftCase(c, check);
      results.push(r);
      say(`  ${String(i + 1).padStart(2)}/${dataset.cases.length} ${c.id.padEnd(9)} ${r.points.filter((p) => p.got === p.expected).length}/${c.expected.length} points right · ${r.extra.length} extra`);
    } catch (err) {
      results.push(failedDriftCase(c, (err as Error).message));
      say(`  ${String(i + 1).padStart(2)}/${dataset.cases.length} ${c.id.padEnd(9)} FAILED: ${(err as Error).message}`);
    }
    if (engine === "ai" && i < dataset.cases.length - 1) await new Promise((ok) => setTimeout(ok, delay));
  }
  const s = summariseDrift(dataset, results, engine, model);
  say(`
Scope Drift benchmark · ${engine === "ai" ? `AI (${s.model})` : "built-in rules"} · ${s.cases - s.failed}/${s.cases} messages checked
  Points found:                       ${s.points.found}/${s.points.labelled}
  Points sorted correctly:            ${pct(s.points.kindCorrect / (s.points.labelled || 1))}  (${s.points.kindCorrect}/${s.points.labelled})
  Extra work (new or change)
    precision (flags that are right): ${pct(s.beyond.precision)}  (${s.beyond.correct}/${s.beyond.flagged})
    recall (extra work caught):       ${pct(s.beyond.recall)}  (${s.beyond.correct}/${s.beyond.labelled})
  Linked to the right scope item:     ${s.links.correct}/${s.links.total}
  Hinglish points sorted correctly:   ${s.hinglish.kindCorrect}/${s.hinglish.labelled}
  Quotes not in the message:          ${s.quotes.notInMessage}
Labels: ${s.labelledBy}`);
  fs.writeFileSync(path.resolve(`src/data/eval-drift-${engine}.json`), JSON.stringify(s, null, 1) + "\n");
  return s;
}
