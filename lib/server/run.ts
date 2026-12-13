import "server-only";
import {
  ANALYSIS_SYSTEM,
  ANSWER_SYSTEM,
  buildAnalysisPrompt,
  buildAnswerPrompt,
  processAnalysis,
  processAnswer,
  validateModelAnalysis,
  validateModelAnswer,
  type AnswerReview,
} from "../analysis-core";
import { maskText } from "../privacy";
import type { Analysis, AnalyzeRequest, AnswerRequest } from "../schemas";
import { ruleBasedAnalysis } from "../rules-analysis";
import { buildDriftPrompt, DRIFT_SYSTEM, processDrift, ruleBasedDrift, validateModelDrift } from "../drift";
import type { DriftCheck, DriftRequest } from "../schemas";
import { GeminiError, geminiConfig, generateWithGemini, parseModelJson, type Generate } from "./gemini";

/**
 * Ask the model, validate with Zod, and retry ONCE with the validation errors
 * if the output is malformed. Never returns an unvalidated result.
 */
async function askValidated<T>(
  generate: Generate,
  system: string,
  prompt: string,
  validate: (raw: unknown) => { ok: true; value: T } | { ok: false; issues: string },
  hooks: Pick<Parameters<Generate>[0], "onModel" | "onRetry"> = {},
): Promise<T> {
  let lastIssues = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const p = attempt === 0 ? prompt : `${prompt}\n\nYour previous answer did not match the required JSON shape (${lastIssues}). Return corrected JSON only.`;
    const text = await generate({ system, prompt: p, ...hooks });
    let raw: unknown;
    try {
      raw = parseModelJson(text);
    } catch (err) {
      lastIssues = "invalid JSON";
      if (attempt === 1) throw err;
      continue;
    }
    const v = validate(raw);
    if (v.ok) return v.value;
    lastIssues = v.issues;
  }
  throw new GeminiError("malformed_output", "The AI response did not pass validation twice in a row, so nothing from it is shown.", true);
}

export type StageEvent =
  | { type: "stage"; stage: "reading"; masked: number }
  | { type: "stage"; stage: "extracting" }
  | { type: "stage"; stage: "busy"; attempt: number }
  | { type: "stage"; stage: "fallback"; reason: string }
  | { type: "stage"; stage: "vague"; flags: number }
  | { type: "stage"; stage: "validating"; proposed: number; verified: number; rejected: number };

export async function analyzeRequest(
  input: AnalyzeRequest,
  generate: Generate = generateWithGemini,
  onStage: (e: StageEvent) => void = () => {},
): Promise<Analysis> {
  const mask = maskText(input.text, input.maskEnabled);
  onStage({ type: "stage", stage: "reading", masked: mask.items.length });
  onStage({ type: "stage", stage: "extracting" });
  try {
    let usedModel = geminiConfig().model;
    const modelOut = await askValidated(generate, ANALYSIS_SYSTEM, buildAnalysisPrompt(mask.masked, input.projectType), validateModelAnalysis, {
      onModel: (m) => { usedModel = m; },
      onRetry: ({ attempt }) => onStage({ type: "stage", stage: "busy", attempt }),
    });
    const analysis = processAnalysis(input.text, input.maskEnabled, input.projectType, modelOut, usedModel);
    const evidenceFindings = analysis.findings.filter((f) => f.status === "confirmed" || f.status === "unclear");
    if (evidenceFindings.length > 0 && evidenceFindings.every((f) => f.verification !== "verified")) {
      throw new GeminiError(
        "no_verified_evidence",
        "None of the quotes the AI proposed could be found in your request, so the result was rejected. Please try again.",
        true,
      );
    }
    onStage({ type: "stage", stage: "vague", flags: analysis.vagueFlags.length });
    onStage({ type: "stage", stage: "validating", ...analysis.guard });
    return { ...analysis, engine: "ai" };
  } catch (err) {
    // Temporary AI failures (busy, timeouts, rate limits, unusable output) fall back to a labelled rule-based draft,
    // so the user is never left with nothing. A rejected key, missing configuration or a refusal still shows its error.
    if (!(err instanceof GeminiError) || !err.retryable || !rulesFallbackEnabled()) throw err;
    onStage({ type: "stage", stage: "fallback", reason: err.message });
    const draft = processAnalysis(input.text, input.maskEnabled, input.projectType, ruleBasedAnalysis(mask.masked, input.projectType), "built-in rules");
    onStage({ type: "stage", stage: "vague", flags: draft.vagueFlags.length });
    onStage({ type: "stage", stage: "validating", ...draft.guard });
    return { ...draft, engine: "rules", engineNote: err.message };
  }
}

/** The rule-based draft is on by default. Set BRIEFREADY_RULES_FALLBACK=off to show the AI error instead. */
function rulesFallbackEnabled() {
  return process.env.BRIEFREADY_RULES_FALLBACK?.trim().toLowerCase() !== "off";
}

export async function reviewAnswer(input: AnswerRequest, generate: Generate = generateWithGemini): Promise<AnswerReview> {
  const mask = maskText(input.answer, input.maskEnabled);
  const modelOut = await askValidated(generate, ANSWER_SYSTEM, buildAnswerPrompt(input.question, input.findingTitle, mask.masked), validateModelAnswer);
  return processAnswer(input.answer, input.maskEnabled, modelOut);
}

/**
 * Scope Drift check of a later client message. Same safeguards as analysis: masked text, validated output,
 * Quote Guard on every point, and a labelled rule-based check only when Gemini is temporarily unavailable.
 */
export async function checkDrift(input: DriftRequest, generate: Generate = generateWithGemini): Promise<DriftCheck> {
  const mask = maskText(input.message, input.maskEnabled);
  try {
    let usedModel = geminiConfig().model;
    const out = await askValidated(generate, DRIFT_SYSTEM, buildDriftPrompt(input.scope, mask.masked, input.projectType), validateModelDrift, {
      onModel: (m) => { usedModel = m; },
    });
    const check = processDrift(input, out, usedModel);
    if (out.items.length > 0 && check.items.length === 0) {
      throw new GeminiError("no_verified_evidence", "None of the quotes the AI proposed could be found in the message, so the result was rejected. Please try again.", true);
    }
    return check;
  } catch (err) {
    if (!(err instanceof GeminiError) || !err.retryable || !rulesFallbackEnabled()) throw err;
    return processDrift(input, ruleBasedDrift(input), "built-in rules", "rules", err.message);
  }
}
