import fs from "node:fs";
import path from "node:path";
import { processAnalysis } from "@/lib/analysis-core";
import { scoreRequest, summarise, type EvalDataset, type RequestResult } from "@/lib/eval";
import { maskText } from "@/lib/privacy";
import { ruleBasedAnalysis } from "@/lib/rules-analysis";
import { analyzeRequest } from "@/lib/server/run";
import { isGeminiConfigured } from "@/lib/server/gemini";

/** Loads .env.local so `npm run eval` uses the same Gemini key as the app. Prints no secrets. */
export function loadEnvLocal() {
  try {
    for (const line of fs.readFileSync(path.resolve(".env.local"), "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  } catch { /* no .env.local */ }
}

/** Written straight to the terminal so the results always show, whatever the test reporter does with logs. */
const say = (msg: string) => process.stdout.write(msg + "\n");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

export async function runEval(engine: "ai" | "rules") {
  loadEnvLocal();
  const dataset = JSON.parse(fs.readFileSync(path.resolve("src/data/eval-requests.json"), "utf8")) as EvalDataset;
  if (engine === "ai" && !isGeminiConfigured()) throw new Error("No Gemini key. Run npm run set-key, or add GEMINI_API_KEY to .env.local.");
  process.env.BRIEFREADY_RULES_FALLBACK = "off"; // measure the AI itself; a failure is recorded, never replaced by rules
  const results: RequestResult[] = [];
  let model = engine === "rules" ? "built-in rules" : "";
  for (const [i, req] of dataset.requests.entries()) {
    try {
      const analysis = engine === "rules"
        ? processAnalysis(req.text, true, req.projectType, ruleBasedAnalysis(maskText(req.text, true).masked, req.projectType), "built-in rules")
        : await analyzeRequest({ text: req.text, projectType: req.projectType, maskEnabled: true });
      if (engine === "ai") model = analysis.model;
      const r = scoreRequest(req, analysis);
      results.push(r);
      say(`  ${String(i + 1).padStart(2)}/${dataset.requests.length} ${req.id.padEnd(9)} ${13 - r.mismatches.length}/13 decisions match · vague ${r.vagueFound.length}/${req.vague.length}`);
    } catch (err) {
      results.push({ id: req.id, language: req.language, ok: false, error: (err as Error).message, mismatches: [], vagueFound: [], vagueMissed: [], quotes: { proposed: 0, verified: 0, rejected: 0, shownNotInRequest: 0 } });
      say(`  ${String(i + 1).padStart(2)}/${dataset.requests.length} ${req.id.padEnd(9)} FAILED: ${(err as Error).message}`);
    }
    const pause = Number(process.env.EVAL_DELAY_MS ?? 4000); // stay under free-tier limits
    if (engine === "ai" && pause > 0 && i < dataset.requests.length - 1) await new Promise((r) => setTimeout(r, pause));
  }
  const s = summarise(dataset, results, engine, model || "gemini");
  const file = path.resolve(`src/data/eval-${engine}.json`);
  fs.writeFileSync(file, JSON.stringify(s, null, 1));
  const nq = s.needsQuestion;
  say(`
BriefReady accuracy · ${engine === "ai" ? `AI (${s.model})` : "built-in rules"} · ${s.requests - s.failed}/${s.requests} requests analysed
  Exact agreement (Confirmed/Unclear/Missing): ${pct(s.agreement.correct, s.agreement.total)}  (${s.agreement.correct}/${s.agreement.total} decisions)
  "Needs a question" decided correctly:        ${pct(nq.correct, nq.total)}
  Open points caught (should ask → asked):     ${pct(nq.caught, nq.shouldAsk)}  (${nq.caught}/${nq.shouldAsk})
  False alarms (clear points asked again):      ${nq.falseAlarms}
  Vague phrases caught:                         ${pct(s.vague.found, s.vague.total)}  (${s.vague.found}/${s.vague.total})
  Hinglish requests, exact agreement:          ${pct(s.hinglish.correct, s.hinglish.total)}
  Hinglish vague phrases caught:                ${pct(s.hinglish.vagueFound ?? 0, s.hinglish.vagueTotal ?? 0)}  (${s.hinglish.vagueFound}/${s.hinglish.vagueTotal} in ${s.hinglish.requests} requests)
  Quotes: ${s.quotes.proposed} proposed, ${s.quotes.rejected} rejected by Quote Guard, ${s.quotes.shownNotInRequest} shown that are not in the request
Saved to ${path.relative(process.cwd(), file)}. Restart or redeploy the app to see it on the Accuracy page.
Labels: ${dataset.labelledBy}
`);
  return s;
}
